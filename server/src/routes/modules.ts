import { Router } from 'express';
import { mapModule, query, uniqueSlug, withTransaction } from '../db.js';
import { HttpError, parseId, requireAdmin } from '../http.js';
import { moduleSchema } from '../schemas.js';

export const modulesRouter = Router();

const LIST_SQL = `
  SELECT m.*, COUNT(q.id) AS question_count
  FROM modules m LEFT JOIN questions q ON q.module_id = m.id
  GROUP BY m.id ORDER BY m.position, m.id`;

modulesRouter.get('/', async (_req, res) => {
  const { rows } = await query(LIST_SQL);
  res.json(rows.map(mapModule));
});

modulesRouter.post('/', requireAdmin, async (req, res) => {
  const data = moduleSchema.parse(req.body);
  const slug = await uniqueSlug(data.name);
  const { rows } = await query(
    `INSERT INTO modules (name, slug, icon, color, description, position)
     VALUES ($1,$2,$3,$4,$5, COALESCE((SELECT MAX(position) + 1 FROM modules), 0)) RETURNING *`,
    [data.name, slug, data.icon, data.color, data.description],
  );
  res.status(201).json(mapModule({ ...rows[0], question_count: 0 }));
});

modulesRouter.put('/:id', requireAdmin, async (req, res) => {
  const id = parseId(req.params.id);
  const data = moduleSchema.parse(req.body);
  const existing = await query('SELECT slug, name FROM modules WHERE id = $1', [id]);
  if (!existing.rowCount) throw new HttpError(404, 'Module not found');
  // Keep the slug stable unless the name changed (so bookmarks/URLs keep working as long as possible).
  const slug = existing.rows[0].name === data.name ? existing.rows[0].slug : await uniqueSlug(data.name, id);
  const { rows } = await query(
    `UPDATE modules SET name=$2, slug=$3, icon=$4, color=$5, description=$6, updated_at=now()
     WHERE id=$1 RETURNING *,
     (SELECT COUNT(*) FROM questions WHERE module_id = $1) AS question_count`,
    [id, data.name, slug, data.icon, data.color, data.description],
  );
  res.json(mapModule(rows[0]));
});

/** DELETE /api/modules/:id[?moveTo=<moduleId>] - moves its questions first, otherwise deletes them too. */
modulesRouter.delete('/:id', requireAdmin, async (req, res) => {
  const id = parseId(req.params.id);
  const moveTo = req.query.moveTo ? parseId(req.query.moveTo) : null;
  if (moveTo === id) throw new HttpError(400, 'Cannot move questions into the module being deleted');
  const result = await withTransaction(async (c) => {
    const exists = await c.query('SELECT 1 FROM modules WHERE id = $1', [id]);
    if (!exists.rowCount) throw new HttpError(404, 'Module not found');
    let moved = 0;
    if (moveTo) {
      const target = await c.query('SELECT 1 FROM modules WHERE id = $1', [moveTo]);
      if (!target.rowCount) throw new HttpError(404, 'Target module not found');
      const r = await c.query(
        `UPDATE questions SET module_id = $2, updated_at = now(),
           position = position + COALESCE((SELECT MAX(position) + 1 FROM questions WHERE module_id = $2), 0)
         WHERE module_id = $1`,
        [id, moveTo],
      );
      moved = r.rowCount ?? 0;
    }
    const deleted = await c.query('DELETE FROM questions WHERE module_id = $1', [id]);
    await c.query('DELETE FROM modules WHERE id = $1', [id]);
    return { moved, deletedQuestions: deleted.rowCount ?? 0 };
  });
  res.json({ ok: true, ...result });
});
