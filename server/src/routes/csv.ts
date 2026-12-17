import { Router } from 'express';
import { parse } from 'csv-parse/sync';
import { stringify } from 'csv-stringify/sync';
import { QUESTION_SELECT, query, slugify, uniqueSlug, withTransaction } from '../db.js';
import { HttpError, requireAdmin } from '../http.js';
import { questionSchema } from '../schemas.js';
import { z } from 'zod';

export const csvRouter = Router();

const COLUMNS = [
  'module', 'question', 'short_answer', 'detailed_answer', 'category', 'difficulty',
  'importance', 'code_example', 'code_language', 'output', 'tags',
] as const;

const ALIASES: Record<string, string> = {
  title: 'question', technology: 'module', module_name: 'module', topic: 'category',
  shortanswer: 'short_answer', detailedanswer: 'detailed_answer', answer: 'detailed_answer',
  code: 'code_example', codeexample: 'code_example', codelanguage: 'code_language', language: 'code_language',
};
const normaliseHeader = (h: string) => {
  const k = h.trim().toLowerCase().replace(/[\s-]+/g, '_');
  return ALIASES[k] ?? k;
};
// Undo the "'" prefix added by csv-stringify's escape_formulas on export.
const unescapeFormula = (v: string) => (/^'[=+\-@\t\r]/.test(v) ? v.slice(1) : v);

csvRouter.get('/export/csv', async (req, res) => {
  const slug = typeof req.query.module === 'string' && req.query.module ? req.query.module : null;
  const { rows } = await query(
    `${QUESTION_SELECT} WHERE ($1::text IS NULL OR m.slug = $1) ORDER BY m.position, q.position, q.id`,
    [slug],
  );
  const csv = stringify(
    rows.map((r) => [
      r.module_name, r.title, r.short_answer, r.detailed_answer, r.category, r.difficulty, r.importance,
      r.code_example ?? '', r.code_language ?? '', r.output ?? '', (r.tags ?? []).join('|'),
    ]),
    { header: true, columns: [...COLUMNS], escape_formulas: true },
  );
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="devprep-questions${slug ? '-' + slug : ''}.csv"`);
  res.send('﻿' + csv);
});

const importBody = z.object({
  csv: z.string().min(1).max(5_000_000),
  duplicates: z.enum(['skip', 'update']).default('skip'),
});

csvRouter.post('/import/csv', requireAdmin, async (req, res) => {
  const { csv, duplicates } = importBody.parse(req.body);
  let records: Record<string, string>[];
  try {
    records = parse(csv, {
      columns: (h: string[]) => h.map(normaliseHeader),
      bom: true, skip_empty_lines: true, relax_column_count: true, trim: false,
    });
  } catch (e: any) {
    throw new HttpError(400, `Could not parse CSV: ${e.message}`);
  }
  if (!records.length) throw new HttpError(400, 'The CSV file has no data rows');
  const header = Object.keys(records[0]);
  for (const need of ['module', 'question', 'short_answer']) {
    if (!header.includes(need)) throw new HttpError(400, `CSV is missing required column "${need}"`);
  }
  if (records.length > 5000) throw new HttpError(400, 'Too many rows (max 5000 per import)');

  const result = await withTransaction(async (c) => {
    const mods = new Map<string, number>();
    for (const m of (await c.query('SELECT id, name, slug FROM modules')).rows) {
      mods.set(m.name.toLowerCase(), m.id);
      mods.set(m.slug, m.id);
    }
    let created = 0, updated = 0, skipped = 0, modulesCreated = 0;
    const errors: { row: number; message: string }[] = [];

    for (let i = 0; i < records.length; i++) {
      const rec = Object.fromEntries(Object.entries(records[i]).map(([k, v]) => [k, unescapeFormula(String(v ?? ''))]));
      const rowNo = i + 2; // header is row 1
      const modName = (rec.module ?? '').trim();
      if (!modName) { errors.push({ row: rowNo, message: 'module is empty' }); continue; }

      let moduleId = mods.get(modName.toLowerCase()) ?? mods.get(slugify(modName));
      const parsed = questionSchema.safeParse({
        moduleId: moduleId ?? 1,
        title: rec.question, shortAnswer: rec.short_answer, detailedAnswer: rec.detailed_answer ?? '',
        category: rec.category?.trim() || 'General',
        difficulty: rec.difficulty?.trim() ? capitalise(rec.difficulty) : 'Intermediate',
        importance: rec.importance?.trim() ? capitalise(rec.importance) : 'Medium',
        codeExample: rec.code_example, codeLanguage: rec.code_language, output: rec.output,
        tags: (rec.tags ?? '').split(/[|;,]/).map((t) => t.trim()).filter(Boolean),
      });
      if (!parsed.success) {
        errors.push({ row: rowNo, message: parsed.error.issues.map((x) => `${x.path.join('.')}: ${x.message}`).join('; ') });
        continue;
      }
      const d = parsed.data;
      if (!moduleId) {
        const slug = await uniqueSlug(modName, undefined, c as any);
        const ins = await c.query(
          `INSERT INTO modules (name, slug, position) VALUES ($1,$2, COALESCE((SELECT MAX(position)+1 FROM modules),0)) RETURNING id`,
          [modName.slice(0, 60), slug],
        );
        moduleId = ins.rows[0].id as number;
        mods.set(modName.toLowerCase(), moduleId);
        mods.set(slug, moduleId);
        modulesCreated++;
      }
      const dup = await c.query('SELECT id FROM questions WHERE module_id = $1 AND lower(title) = lower($2)', [moduleId, d.title]);
      if (dup.rowCount) {
        if (duplicates === 'skip') { skipped++; continue; }
        await c.query(
          `UPDATE questions SET short_answer=$2, detailed_answer=$3, category=$4, difficulty=$5, importance=$6,
             code_example=$7, code_language=$8, output=$9, tags=$10, updated_at=now() WHERE id=$1`,
          [dup.rows[0].id, d.shortAnswer, d.detailedAnswer, d.category, d.difficulty, d.importance, d.codeExample, d.codeLanguage, d.output, d.tags],
        );
        updated++;
        continue;
      }
      await c.query(
        `INSERT INTO questions (module_id, title, short_answer, detailed_answer, category, difficulty, importance,
           code_example, code_language, output, tags, position)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11, COALESCE((SELECT MAX(position)+1 FROM questions WHERE module_id=$1),0))`,
        [moduleId, d.title, d.shortAnswer, d.detailedAnswer, d.category, d.difficulty, d.importance, d.codeExample, d.codeLanguage, d.output, d.tags],
      );
      created++;
    }
    return { created, updated, skipped, modulesCreated, errors: errors.slice(0, 50), errorCount: errors.length };
  });
  res.json(result);
});

const capitalise = (s: string) => s.trim().charAt(0).toUpperCase() + s.trim().slice(1).toLowerCase();
