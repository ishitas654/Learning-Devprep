import { Router, type Request } from 'express';
import { query } from '../db.js';
import { HttpError, parseId } from '../http.js';
import { progressSchema } from '../schemas.js';

export const progressRouter = Router();

export const clientId = (req: Request) => {
  const id = req.get('x-client-id') ?? '';
  if (!/^[a-zA-Z0-9-]{8,64}$/.test(id)) throw new HttpError(400, 'Missing or invalid X-Client-Id header');
  return id;
};

progressRouter.get('/', async (req, res) => {
  const { rows } = await query(
    'SELECT question_id, bookmarked, completed FROM progress WHERE client_id = $1 AND (bookmarked OR completed)',
    [clientId(req)],
  );
  res.json({
    bookmarked: rows.filter((r) => r.bookmarked).map((r) => r.question_id),
    completed: rows.filter((r) => r.completed).map((r) => r.question_id),
  });
});

progressRouter.put('/:questionId', async (req, res) => {
  const cid = clientId(req);
  const qid = parseId(req.params.questionId);
  const body = progressSchema.parse(req.body);
  const exists = await query('SELECT 1 FROM questions WHERE id = $1', [qid]);
  if (!exists.rowCount) throw new HttpError(404, 'Question not found');
  const { rows } = await query(
    `INSERT INTO progress (client_id, question_id, bookmarked, completed)
     VALUES ($1,$2,COALESCE($3,false),COALESCE($4,false))
     ON CONFLICT (client_id, question_id) DO UPDATE SET
       bookmarked = COALESCE($3, progress.bookmarked),
       completed  = COALESCE($4, progress.completed),
       updated_at = now()
     RETURNING question_id, bookmarked, completed`,
    [cid, qid, body.bookmarked ?? null, body.completed ?? null],
  );
  res.json({ questionId: rows[0].question_id, bookmarked: rows[0].bookmarked, completed: rows[0].completed });
});

progressRouter.delete('/', async (req, res) => {
  await query('DELETE FROM progress WHERE client_id = $1', [clientId(req)]);
  res.json({ ok: true });
});
