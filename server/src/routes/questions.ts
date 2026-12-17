import { Router } from 'express';
import { QUESTION_SELECT, mapQuestion, query, withTransaction } from '../db.js';
import { HttpError, parseId, requireAdmin } from '../http.js';
import { moveSchema, questionSchema } from '../schemas.js';

export const questionsRouter = Router();

const escapeLike = (s: string) => s.replace(/[\\%_]/g, (m) => `\\${m}`);
const list = (v: unknown) =>
  typeof v === 'string' && v.trim() ? v.split(',').map((s) => s.trim()).filter(Boolean) : [];

function buildFilters(q: Record<string, any>) {
  const where: string[] = [];
  const params: unknown[] = [];
  const add = (v: unknown) => {
    params.push(v);
    return `$${params.length}`;
  };

  if (typeof q.module === 'string' && q.module) where.push(`m.slug = ${add(q.module)}`);
  if (q.moduleId) where.push(`q.module_id = ${add(parseId(q.moduleId))}`);
  const diff = list(q.difficulty);
  if (diff.length) where.push(`q.difficulty = ANY(${add(diff)})`);
  const imp = list(q.importance);
  if (imp.length) where.push(`q.importance = ANY(${add(imp)})`);
  const cat = list(q.category);
  if (cat.length) where.push(`q.category = ANY(${add(cat)})`);
  if (typeof q.tag === 'string' && q.tag) where.push(`${add(q.tag.toLowerCase())} = ANY(q.tags)`);
  const ids = list(q.ids).map(Number).filter((n) => Number.isInteger(n) && n > 0);
  if (typeof q.ids === 'string') where.push(`q.id = ANY(${add(ids)})`);

  let searchRank = '';
  const terms = typeof q.q === 'string' ? q.q.trim().split(/\s+/).filter(Boolean).slice(0, 8) : [];
  for (const term of terms) {
    const p = add(`%${escapeLike(term)}%`);
    where.push(`(q.title ILIKE ${p} OR q.short_answer ILIKE ${p} OR q.detailed_answer ILIKE ${p}
      OR q.category ILIKE ${p} OR COALESCE(q.code_example,'') ILIKE ${p} OR array_to_string(q.tags,' ') ILIKE ${p})`);
  }
  const whereParams = [...params];
  if (terms.length) {
    const p = add(`%${escapeLike(terms.join(' '))}%`);
    searchRank = `CASE WHEN q.title ILIKE ${p} THEN 0 WHEN q.short_answer ILIKE ${p} THEN 1 ELSE 2 END,`;
  }
  return { where: where.length ? `WHERE ${where.join(' AND ')}` : '', params, whereParams, searchRank };
}

questionsRouter.get('/', async (req, res) => {
  const { where, params, whereParams, searchRank } = buildFilters(req.query);
  const limit = Math.min(Math.max(Number(req.query.limit) || 200, 1), 1000);
  const offset = Math.max(Number(req.query.offset) || 0, 0);
  const total = await query(
    `SELECT COUNT(*)::int AS n FROM questions q JOIN modules m ON m.id = q.module_id ${where}`,
    whereParams,
  );
  const { rows } = await query(
    `${QUESTION_SELECT} ${where} ORDER BY ${searchRank} m.position, q.position, q.id
     LIMIT ${limit} OFFSET ${offset}`,
    params,
  );
  res.json({ items: rows.map(mapQuestion), total: total.rows[0].n });
});

questionsRouter.get('/random', async (req, res) => {
  const { where, whereParams: params } = buildFilters(req.query);
  const count = Math.min(Math.max(Number(req.query.count) || 10, 1), 100);
  const { rows } = await query(`${QUESTION_SELECT} ${where} ORDER BY random() LIMIT ${count}`, params);
  res.json({ items: rows.map(mapQuestion), total: rows.length });
});

questionsRouter.get('/:id', async (req, res) => {
  const { rows } = await query(`${QUESTION_SELECT} WHERE q.id = $1`, [parseId(req.params.id)]);
  if (!rows.length) throw new HttpError(404, 'Question not found');
  res.json(mapQuestion(rows[0]));
});

questionsRouter.post('/', requireAdmin, async (req, res) => {
  const d = questionSchema.parse(req.body);
  const mod = await query('SELECT 1 FROM modules WHERE id = $1', [d.moduleId]);
  if (!mod.rowCount) throw new HttpError(422, 'Selected technology module does not exist');
  const { rows } = await query(
    `INSERT INTO questions (module_id, title, short_answer, detailed_answer, category, difficulty, importance,
       code_example, code_language, output, tags, position)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,
       COALESCE((SELECT MAX(position) + 1 FROM questions WHERE module_id = $1), 0))
     RETURNING id`,
    [d.moduleId, d.title, d.shortAnswer, d.detailedAnswer, d.category, d.difficulty, d.importance,
     d.codeExample, d.codeLanguage, d.output, d.tags],
  );
  const created = await query(`${QUESTION_SELECT} WHERE q.id = $1`, [rows[0].id]);
  res.status(201).json(mapQuestion(created.rows[0]));
});

questionsRouter.put('/:id', requireAdmin, async (req, res) => {
  const id = parseId(req.params.id);
  const d = questionSchema.parse(req.body);
  const mod = await query('SELECT 1 FROM modules WHERE id = $1', [d.moduleId]);
  if (!mod.rowCount) throw new HttpError(422, 'Selected technology module does not exist');
  // If the module changes, append the question to the end of the new module.
  const { rowCount } = await query(
    `UPDATE questions SET
       position = CASE WHEN module_id <> $2
         THEN COALESCE((SELECT MAX(position) + 1 FROM questions WHERE module_id = $2), 0) ELSE position END,
       module_id=$2, title=$3, short_answer=$4, detailed_answer=$5, category=$6, difficulty=$7, importance=$8,
       code_example=$9, code_language=$10, output=$11, tags=$12, updated_at=now()
     WHERE id=$1`,
    [id, d.moduleId, d.title, d.shortAnswer, d.detailedAnswer, d.category, d.difficulty, d.importance,
     d.codeExample, d.codeLanguage, d.output, d.tags],
  );
  if (!rowCount) throw new HttpError(404, 'Question not found');
  const { rows } = await query(`${QUESTION_SELECT} WHERE q.id = $1`, [id]);
  res.json(mapQuestion(rows[0]));
});

questionsRouter.delete('/:id', requireAdmin, async (req, res) => {
  const { rowCount } = await query('DELETE FROM questions WHERE id = $1', [parseId(req.params.id)]);
  if (!rowCount) throw new HttpError(404, 'Question not found');
  res.json({ ok: true });
});

/** Move one or many questions to another module. */
questionsRouter.post('/move', requireAdmin, async (req, res) => {
  const { ids, moduleId } = moveSchema.parse(req.body);
  const moved = await withTransaction(async (c) => {
    const mod = await c.query('SELECT 1 FROM modules WHERE id = $1', [moduleId]);
    if (!mod.rowCount) throw new HttpError(404, 'Target module not found');
    const { rowCount } = await c.query(
      `UPDATE questions SET module_id = $2, updated_at = now(),
         position = COALESCE((SELECT MAX(position) + 1 FROM questions WHERE module_id = $2), 0) + id
       WHERE id = ANY($1) AND module_id <> $2`,
      [ids, moduleId],
    );
    return rowCount ?? 0;
  });
  res.json({ ok: true, moved });
});
