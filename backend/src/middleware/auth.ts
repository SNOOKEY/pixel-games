import crypto from 'node:crypto';
import { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { PublicUser } from '../types.js';

export interface AuthenticatedRequest extends Request {
  user?: PublicUser;
}

const EPHEMERAL_FALLBACK_SECRET = crypto.randomBytes(32).toString('hex');
let warnedMissingSecret = false;

function getJwtSecret(): string {
  const secret = process.env.JWT_SECRET?.trim();
  if (!secret) {
    if (process.env.NODE_ENV === 'production') {
      if (!warnedMissingSecret) {
        warnedMissingSecret = true;
        console.warn(
          '[auth] WARNING: JWT_SECRET is not set in production. Using an ephemeral runtime secret; set JWT_SECRET in Render Environment so sessions persist across restarts.',
        );
      }
      return EPHEMERAL_FALLBACK_SECRET;
    }
    return 'dev-secret-change-in-production';
  }
  return secret;
}

export function signUserToken(user: PublicUser): string {
  return jwt.sign(
    {
      id: user.id,
      email: user.email,
      username: user.username,
      role: user.role,
      createdAt: user.createdAt,
    },
    getJwtSecret(),
    { expiresIn: '7d' },
  );
}

export function verifyUserToken(token: string): PublicUser | null {
  try {
    return jwt.verify(token, getJwtSecret()) as PublicUser;
  } catch {
    return null;
  }
}

export function optionalAuth(
  req: AuthenticatedRequest,
  _res: Response,
  next: NextFunction,
): void {
  const header = req.headers.authorization;
  if (header?.startsWith('Bearer ')) {
    const decoded = verifyUserToken(header.slice(7));
    if (decoded) {
      req.user = decoded;
    }
  }
  next();
}

export function requireAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): void {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required' });
    return;
  }
  const decoded = verifyUserToken(header.slice(7));
  if (!decoded) {
    res.status(401).json({ error: 'Invalid or expired token' });
    return;
  }
  req.user = decoded;
  next();
}

export function requireAdmin(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): void {
  if (!req.user || req.user.role !== 'admin') {
    res.status(403).json({ error: 'Admin privileges required.' });
    return;
  }
  next();
}
