import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { getJwtSecret, type JwtUserPayload } from '../lib/utils.js';

declare global {
  namespace Express {
    interface Request {
      user?: JwtUserPayload;
    }
  }
}

/** Verify Bearer JWT from Authorization header and attach req.user. */
export function authenticate(req: Request, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authorization token required.' });
    return;
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    res.status(401).json({ error: 'Authorization token required.' });
    return;
  }

  try {
    const decoded = jwt.verify(token, getJwtSecret()) as Partial<JwtUserPayload>;
    if (!decoded.userId || !decoded.gymId || !decoded.role) {
      res.status(401).json({ error: 'Invalid token payload.' });
      return;
    }

    req.user = {
      userId: decoded.userId,
      gymId: decoded.gymId,
      role: decoded.role,
    };
    next();
  } catch {
    res.status(401).json({ error: 'Invalid or expired token.' });
  }
}

/** Restrict route access to authenticated gym owners. */
export function requireOwner(req: Request, res: Response, next: NextFunction): void {
  if (!req.user) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  if (req.user.role !== 'OWNER') {
    res.status(403).json({ error: 'Owner access required.' });
    return;
  }
  next();
}
