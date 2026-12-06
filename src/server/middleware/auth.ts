import type Database from 'better-sqlite3';
import type { NextFunction, Request, Response } from 'express';
import { verifyToken, type UserRole } from '../auth/jwt';
import { AppError } from './error-handler';

export interface AuthenticatedUser {
  id: number;
  name: string;
  username: string;
  email: string;
  role: UserRole;
  status: 'pending' | 'active' | 'deactivated';
  avatarUrl: string;
  bio: string;
  createdAt: string;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthenticatedUser;
    }
  }
}

interface UserRow {
  id: number;
  name: string;
  username: string;
  email: string;
  role: UserRole;
  status: 'pending' | 'active' | 'deactivated';
  avatar_url: string;
  bio: string;
  created_at: string;
}

function mapAuthUser(row: UserRow): AuthenticatedUser {
  return {
    id: row.id,
    name: row.name,
    username: row.username,
    email: row.email,
    role: row.role,
    status: row.status,
    avatarUrl: row.avatar_url,
    bio: row.bio,
    createdAt: row.created_at,
  };
}

function extractBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  const token = header.slice('Bearer '.length).trim();
  return token || null;
}

export function createAuthMiddleware(db: Database.Database) {
  const findUserStmt = db.prepare(`
    SELECT id, name, username, email, role, status, avatar_url, bio, created_at
    FROM users
    WHERE id = ?
  `);

  const authenticate = (req: Request, _res: Response, next: NextFunction): void => {
    const token = extractBearerToken(req);
    if (!token) {
      throw new AppError(401, 'UNAUTHORIZED', 'Authentication token is required.');
    }

    const payload = verifyToken(token);
    if (!payload) {
      throw new AppError(401, 'INVALID_TOKEN', 'Authentication token is invalid or expired.');
    }

    const row = findUserStmt.get(payload.sub) as UserRow | undefined;
    if (!row) {
      throw new AppError(401, 'UNAUTHORIZED', 'User account no longer exists.');
    }
    if (row.status === 'pending') {
      throw new AppError(403, 'ACCOUNT_PENDING', 'Account is pending administrator approval.');
    }
    if (row.status === 'deactivated') {
      throw new AppError(403, 'ACCOUNT_DEACTIVATED', 'Account has been deactivated.');
    }

    req.user = mapAuthUser(row);
    next();
  };

  const optionalAuth = (req: Request, _res: Response, next: NextFunction): void => {
    const token = extractBearerToken(req);
    if (!token) {
      next();
      return;
    }
    const payload = verifyToken(token);
    if (!payload) {
      next();
      return;
    }
    const row = findUserStmt.get(payload.sub) as UserRow | undefined;
    if (row && row.status === 'active') {
      req.user = mapAuthUser(row);
    }
    next();
  };

  const requireRole = (...roles: UserRole[]) => {
    return (req: Request, _res: Response, next: NextFunction): void => {
      if (!req.user) {
        throw new AppError(401, 'UNAUTHORIZED', 'Authentication required.');
      }
      if (!roles.includes(req.user.role)) {
        throw new AppError(403, 'FORBIDDEN', `Requires role: ${roles.join(' or ')}.`);
      }
      next();
    };
  };

  return { authenticate, optionalAuth, requireRole };
}
