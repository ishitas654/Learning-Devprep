/**
 * Seeds modules, sample questions and the admin user. Safe to re-run:
 *  - modules are matched by slug,
 *  - questions are matched by (module, title) and skipped when present,
 *  - the admin password is only set when the user does not exist yet (use --reset-admin to overwrite).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import bcrypt from 'bcryptjs';
import { config } from '../src/config.js';
import { pool, withTransaction } from '../src/db.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const read = (f: string) => JSON.parse(fs.readFileSync(path.resolve(here, '../db/seed', f), 'utf8'));

const modules: any[] = read('modules.json');
const questions: any[] = [...read('questions.pdf.json'), ...read('questions.custom.json'), ...read('questions.additional.json')];

try {
  const summary = await withTransaction(async (c) => {
    const ids = new Map<string, number>();
    let pos = 0;
    for (const m of modules) {
      const r = await c.query(
        `INSERT INTO modules (name, slug, icon, color, description, position) VALUES ($1,$2,$3,$4,$5,$6)
         ON CONFLICT (slug) DO UPDATE SET slug = EXCLUDED.slug RETURNING id`,
        [m.name, m.slug, m.icon, m.color, m.description, pos++],
      );
      ids.set(m.slug, r.rows[0].id);
    }

    let inserted = 0;
    let skipped = 0;
    const nextPos = new Map<number, number>();
    for (const q of questions) {
      const moduleId = ids.get(q.module);
      if (!moduleId) throw new Error(`Unknown module slug in seed: ${q.module}`);
      const dup = await c.query('SELECT 1 FROM questions WHERE module_id = $1 AND lower(title) = lower($2)', [moduleId, q.title]);
      if (dup.rowCount) { skipped++; continue; }
      if (!nextPos.has(moduleId)) {
        const r = await c.query('SELECT COALESCE(MAX(position) + 1, 0) AS p FROM questions WHERE module_id = $1', [moduleId]);
        nextPos.set(moduleId, r.rows[0].p);
      }
      const position = nextPos.get(moduleId)!;
      nextPos.set(moduleId, position + 1);
      await c.query(
        `INSERT INTO questions (module_id, title, short_answer, detailed_answer, category, difficulty, importance,
           code_example, code_language, output, tags, position)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)`,
        [moduleId, q.title, q.shortAnswer, q.detailedAnswer || '', q.category || 'General', q.difficulty, q.importance,
         q.codeExample ?? null, q.codeLanguage ?? null, q.output ?? null, q.tags ?? [], position],
      );
      inserted++;
    }

    const email = config.adminEmail.toLowerCase();
    const hash = await bcrypt.hash(config.adminPassword, 12);
    const reset = process.argv.includes('--reset-admin');
    const u = await c.query(
      reset
        ? `INSERT INTO users (email, password_hash) VALUES ($1,$2)
           ON CONFLICT (email) DO UPDATE SET password_hash = EXCLUDED.password_hash RETURNING (xmax = 0) AS created`
        : `INSERT INTO users (email, password_hash) VALUES ($1,$2)
           ON CONFLICT (email) DO NOTHING RETURNING (xmax = 0) AS created`,
      [email, hash],
    );
    return { modules: modules.length, inserted, skipped, adminCreated: !!u.rowCount, email };
  });
  console.log(`Seeded ${summary.modules} modules, ${summary.inserted} questions added (${summary.skipped} already present).`);
  console.log(summary.adminCreated ? `Admin user ready: ${summary.email}` : `Admin user ${summary.email} already exists (use --reset-admin to reset the password).`);
} catch (e: any) {
  console.error('Seed failed:', e.message);
  process.exitCode = 1;
} finally {
  await pool.end();
}
