import pg from 'pg';
import { config } from './config.js';

export const pool = new pg.Pool({ connectionString: config.databaseUrl, max: Number(process.env.DB_POOL_MAX ?? 10) });

export const query = <T extends pg.QueryResultRow = any>(text: string, params: unknown[] = []) =>
  pool.query<T>(text, params);

export async function withTransaction<T>(fn: (client: pg.PoolClient) => Promise<T>): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

export const slugify = (s: string) =>
  s
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'module';

/** Return a slug that does not collide with an existing module (optionally ignoring one id). */
export async function uniqueSlug(base: string, ignoreId?: number, client: { query: typeof pool.query } = pool) {
  let slug = slugify(base);
  let n = 1;
  for (;;) {
    const { rowCount } = await client.query('SELECT 1 FROM modules WHERE slug = $1 AND id <> $2', [slug, ignoreId ?? 0]);
    if (!rowCount) return slug;
    n += 1;
    slug = `${slugify(base)}-${n}`;
  }
}

export const mapQuestion = (r: any) => ({
  id: r.id,
  moduleId: r.module_id,
  moduleSlug: r.module_slug,
  moduleName: r.module_name,
  title: r.title,
  shortAnswer: r.short_answer,
  detailedAnswer: r.detailed_answer,
  category: r.category,
  difficulty: r.difficulty,
  importance: r.importance,
  codeExample: r.code_example,
  codeLanguage: r.code_language,
  output: r.output,
  tags: r.tags ?? [],
  position: r.position,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

export const mapModule = (r: any) => ({
  id: r.id,
  name: r.name,
  slug: r.slug,
  icon: r.icon,
  color: r.color,
  description: r.description,
  position: r.position,
  questionCount: Number(r.question_count ?? 0),
});

export const QUESTION_SELECT = `
  SELECT q.*, m.slug AS module_slug, m.name AS module_name
  FROM questions q JOIN modules m ON m.id = q.module_id`;
