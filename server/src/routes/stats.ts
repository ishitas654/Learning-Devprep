import { Router } from 'express';
import { query } from '../db.js';
import { clientId } from './progress.js';

export const statsRouter = Router();

statsRouter.get('/stats', async (req, res) => {
  const cid = clientId(req);
  const perModule = await query(
    `SELECT m.id, m.name, m.slug, m.icon, m.color,
            COUNT(q.id)::int AS total,
            COUNT(p.question_id) FILTER (WHERE p.completed)::int AS completed,
            COUNT(p.question_id) FILTER (WHERE p.bookmarked)::int AS bookmarked
     FROM modules m
     LEFT JOIN questions q ON q.module_id = m.id
     LEFT JOIN progress p ON p.question_id = q.id AND p.client_id = $1
     GROUP BY m.id ORDER BY m.position, m.id`,
    [cid],
  );
  const byDifficulty = await query(
    `SELECT q.difficulty, COUNT(q.id)::int AS total,
            COUNT(p.question_id) FILTER (WHERE p.completed)::int AS completed
     FROM questions q LEFT JOIN progress p ON p.question_id = q.id AND p.client_id = $1
     GROUP BY q.difficulty`,
    [cid],
  );
  const mods = perModule.rows;
  res.json({
    totals: {
      modules: mods.length,
      questions: mods.reduce((s, m) => s + m.total, 0),
      completed: mods.reduce((s, m) => s + m.completed, 0),
      bookmarks: mods.reduce((s, m) => s + m.bookmarked, 0),
    },
    modules: mods,
    byDifficulty: byDifficulty.rows,
  });
});

statsRouter.get('/categories', async (req, res) => {
  const slug = typeof req.query.module === 'string' && req.query.module ? req.query.module : null;
  const { rows } = await query(
    `SELECT q.category, COUNT(*)::int AS count
     FROM questions q JOIN modules m ON m.id = q.module_id
     WHERE ($1::text IS NULL OR m.slug = $1)
     GROUP BY q.category ORDER BY MIN(q.position), q.category`,
    [slug],
  );
  res.json(rows);
});
