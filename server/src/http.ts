import type { NextFunction, Request, RequestHandler, Response } from 'express';
import jwt from 'jsonwebtoken';
import { ZodError } from 'zod';
import { config } from './config.js';

export class HttpError extends Error {
  constructor(public status: number, message: string, public details?: unknown) {
    super(message);
  }
}

export const COOKIE_NAME = 'devprep_token';

export interface AuthUser {
  id: number;
  email: string;
  role: 'admin';
}

declare module 'express-serve-static-core' {
  interface Request {
    user?: AuthUser;
  }
}

export const signToken = (user: AuthUser) =>
  jwt.sign({ email: user.email, role: user.role }, config.jwtSecret, {
    subject: String(user.id),
    expiresIn: config.jwtExpiresIn as jwt.SignOptions['expiresIn'],
  });

export const cookieOptions = () => ({
  httpOnly: true,
  sameSite: 'strict' as const,
  secure: config.cookieSecure,
  path: '/',
});

/** Attach req.user when a valid token cookie is present. Never rejects. */
export const attachUser: RequestHandler = (req, _res, next) => {
  const token = req.cookies?.[COOKIE_NAME];
  if (token) {
    try {
      const p = jwt.verify(token, config.jwtSecret) as jwt.JwtPayload;
      if (p.role === 'admin') req.user = { id: Number(p.sub), email: String(p.email), role: 'admin' };
    } catch {
      /* invalid / expired token: treat as anonymous */
    }
  }
  next();
};

/** Backend enforcement of admin-only routes. */
export const requireAdmin: RequestHandler = (req, _res, next) => {
  if (!req.user) return next(new HttpError(401, 'Authentication required'));
  if (req.user.role !== 'admin') return next(new HttpError(403, 'Admin access required'));
  next();
};

/** CSRF defence in depth: state-changing requests must carry a custom header (cross-site forms cannot set it). */
export const csrfGuard: RequestHandler = (req, _res, next) => {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  if (req.get('x-requested-with') !== 'devprep') return next(new HttpError(403, 'Missing CSRF header'));
  next();
};

export const errorHandler = (err: any, _req: Request, res: Response, _next: NextFunction) => {
  if (err instanceof ZodError) {
    return res.status(422).json({
      error: 'Validation failed',
      details: err.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
    });
  }
  if (err instanceof HttpError) return res.status(err.status).json({ error: err.message, details: err.details });
  if (err?.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid JSON body' });
  if (err?.type === 'entity.too.large') return res.status(413).json({ error: 'Payload too large' });
  if (err?.code === '23505') return res.status(409).json({ error: 'A record with that value already exists' });
  if (err?.code === '23503') return res.status(422).json({ error: 'Referenced record does not exist' });
  if (err?.code === 'ECONNREFUSED' || err?.code === '57P03' || err?.code === '3D000' || err?.code === '42P01') {
    console.error(`[db] ${err.code} ${err.message}`);
    return res.status(503).json({ error: 'Database is not available. Start PostgreSQL and run "npm run db:setup".' });
  }
  console.error(err);
  res.status(500).json({ error: 'Internal server error' });
};

export const parseId = (v: unknown) => {
  const n = Number(v);
  if (!Number.isInteger(n) || n <= 0) throw new HttpError(400, 'Invalid id');
  return n;
};
