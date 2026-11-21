import jwt from 'jsonwebtoken';
import type { Request, Response, NextFunction } from 'express';
import { db } from './db.ts';

const JWT_SECRET = process.env.JWT_SECRET || 'smart-local-tourism-dev-jwt-secret-key-2026';

export interface AuthPayload {
  userId: number;
  email: string;
  role: 'tourist' | 'business' | 'guide' | 'admin';
  fullName: string;
}

export interface AuthedRequest extends Request {
  user?: AuthPayload;
}

export function signToken(payload: AuthPayload): string {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: '7d' });
}

export function verifyToken(token: string): AuthPayload | null {
  try {
    return jwt.verify(token, JWT_SECRET) as AuthPayload;
  } catch {
    return null;
  }
}

export function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }
  const token = header.slice(7);
  const decoded = verifyToken(token);
  if (!decoded) {
    res.status(401).json({ error: 'Invalid or expired session token.' });
    return;
  }
  const dbUser = db.prepare('SELECT id, is_active, role, full_name, email FROM users WHERE id = ?').get(decoded.userId) as
    | { id: number; is_active: number; role: AuthPayload['role']; full_name: string; email: string }
    | undefined;
  if (!dbUser || !dbUser.is_active) {
    res.status(403).json({ error: 'Account is inactive or no longer exists.' });
    return;
  }
  req.user = {
    userId: dbUser.id,
    email: dbUser.email,
    role: dbUser.role,
    fullName: dbUser.full_name,
  };
  next();
}

export function optionalAuth(req: AuthedRequest, _res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (header && header.startsWith('Bearer ')) {
    const decoded = verifyToken(header.slice(7));
    if (decoded) {
      req.user = decoded;
    }
  }
  next();
}

export function requireRoles(...roles: Array<AuthPayload['role']>) {
  return (req: AuthedRequest, res: Response, next: NextFunction) => {
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    if (!roles.includes(req.user.role)) {
      res.status(403).json({ error: 'You do not have permission to perform this action.' });
      return;
    }
    next();
  };
}

// Lightweight sliding-window rate limiter for sensitive auth/payment routes
const hits = new Map<string, number[]>();

export function rateLimit(maxRequests: number, windowMs: number) {
  return (req: Request, res: Response, next: NextFunction) => {
    const key = `${req.ip || 'local'}:${req.path}`;
    const now = Date.now();
    const recent = (hits.get(key) || []).filter((t) => now - t < windowMs);
    if (recent.length >= maxRequests) {
      res.status(429).json({ error: 'Too many requests. Please wait a moment and try again.' });
      return;
    }
    recent.push(now);
    hits.set(key, recent);
    next();
  };
}
