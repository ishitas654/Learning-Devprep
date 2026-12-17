import { Router } from 'express';
import bcrypt from 'bcryptjs';
import rateLimit from 'express-rate-limit';
import { query } from '../db.js';
import { COOKIE_NAME, HttpError, cookieOptions, signToken } from '../http.js';
import { loginSchema } from '../schemas.js';

export const authRouter = Router();

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many login attempts. Try again in 15 minutes.' },
});

// Pre-computed so login takes the same time whether or not the e-mail exists.
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', 12);

authRouter.post('/login', loginLimiter, async (req, res) => {
  const { email, password } = loginSchema.parse(req.body);
  const { rows } = await query('SELECT id, email, role, password_hash FROM users WHERE email = $1', [email]);
  const user = rows[0];
  const ok = await bcrypt.compare(password, user?.password_hash ?? DUMMY_HASH);
  if (!user || !ok) throw new HttpError(401, 'Invalid email or password');
  const payload = { id: user.id as number, email: user.email as string, role: 'admin' as const };
  res.cookie(COOKIE_NAME, signToken(payload), { ...cookieOptions(), maxAge: 8 * 60 * 60 * 1000 });
  res.json({ user: payload });
});

authRouter.post('/logout', (_req, res) => {
  res.clearCookie(COOKIE_NAME, cookieOptions());
  res.json({ ok: true });
});

// Always 200 so the SPA can probe the session without noisy 401s.
authRouter.get('/me', (req, res) => {
  res.json({ user: req.user ?? null });
});
