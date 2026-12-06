import type Database from 'better-sqlite3';
import { Router } from 'express';
import { z } from 'zod';
import { signToken } from '../auth/jwt';
import { hashPassword, verifyPassword } from '../auth/password';
import { createAuthMiddleware } from '../middleware/auth';
import { AppError } from '../middleware/error-handler';
import { serializeUser, type UserDbRow } from '../utils/http';

const registerSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  username: z.string().trim().min(3).max(60).regex(/^[a-zA-Z0-9._-]+$/, 'Username may only contain letters, numbers, dots, underscores, and hyphens'),
  email: z.string().trim().email(),
  password: z.string().min(6).max(128),
  role: z.enum(['student', 'instructor']),
  bio: z.string().trim().max(500).optional(),
});

const loginSchema = z.object({
  identifier: z.string().trim().min(1).optional(),
  email: z.string().trim().min(1).optional(),
  username: z.string().trim().min(1).optional(),
  password: z.string().min(1),
}).refine((d) => Boolean(d.identifier || d.email || d.username), {
  message: 'Provide identifier, email, or username',
});

const updateProfileSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  bio: z.string().trim().max(500).optional(),
  avatarUrl: z.string().trim().max(500).optional(),
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(6).max(128),
});

interface FullUserRow extends UserDbRow {
  password_hash: string;
}

export function createAuthRouter(db: Database.Database): Router {
  const router = Router();
  const { authenticate } = createAuthMiddleware(db);

  router.post('/register', (req, res) => {
    const parsed = registerSchema.parse(req.body);
    const displayName = parsed.name ?? parsed.username;
    const passwordHash = hashPassword(parsed.password);

    const existing = db
      .prepare('SELECT id FROM users WHERE LOWER(email) = LOWER(?) OR LOWER(username) = LOWER(?)')
      .get(parsed.email, parsed.username) as { id: number } | undefined;

    if (existing) {
      throw new AppError(409, 'CONFLICT', 'An account with this email or username already exists.');
    }

    const result = db
      .prepare(`
        INSERT INTO users (name, username, email, password_hash, role, status, bio)
        VALUES (@name, @username, @email, @password_hash, @role, 'pending', @bio)
      `)
      .run({
        name: displayName,
        username: parsed.username,
        email: parsed.email.toLowerCase(),
        password_hash: passwordHash,
        role: parsed.role,
        bio: parsed.bio ?? '',
      });

    const created = db
      .prepare('SELECT id, name, username, email, role, status, avatar_url, bio, created_at FROM users WHERE id = ?')
      .get(Number(result.lastInsertRowid)) as UserDbRow;

    res.status(201).json({
      message: 'Registration successful. Your account is pending administrator approval.',
      user: serializeUser(created),
    });
  });

  router.post('/login', (req, res) => {
    const parsed = loginSchema.parse(req.body);
    const identifier = (parsed.identifier ?? parsed.email ?? parsed.username ?? '').trim();

    const row = db
      .prepare(`
        SELECT id, name, username, email, password_hash, role, status, avatar_url, bio, created_at
        FROM users
        WHERE LOWER(email) = LOWER(?) OR LOWER(username) = LOWER(?)
      `)
      .get(identifier, identifier) as FullUserRow | undefined;

    if (!row || !verifyPassword(parsed.password, row.password_hash)) {
      throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email/username or password.');
    }

    if (row.status === 'pending') {
      throw new AppError(403, 'ACCOUNT_PENDING', 'Your account is pending administrator approval.');
    }
    if (row.status === 'deactivated') {
      throw new AppError(403, 'ACCOUNT_DEACTIVATED', 'Your account has been deactivated by an administrator.');
    }

    const token = signToken({
      sub: row.id,
      role: row.role,
      email: row.email,
      username: row.username,
    });

    res.json({
      token,
      user: serializeUser(row),
    });
  });

  router.post('/logout', (_req, res) => {
    res.json({ message: 'Logged out successfully.' });
  });

  router.get('/me', authenticate, (req, res) => {
    res.json({ user: req.user });
  });

  router.patch('/me', authenticate, (req, res) => {
    const parsed = updateProfileSchema.parse(req.body);
    const userId = req.user!.id;

    const current = db
      .prepare('SELECT id, name, username, email, role, status, avatar_url, bio, created_at FROM users WHERE id = ?')
      .get(userId) as UserDbRow;

    const nextName = parsed.name ?? current.name;
    const nextBio = parsed.bio ?? current.bio;
    const nextAvatar = parsed.avatarUrl ?? current.avatar_url;

    db.prepare(`
      UPDATE users
      SET name = ?, bio = ?, avatar_url = ?, updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `).run(nextName, nextBio, nextAvatar, userId);

    const updated = db
      .prepare('SELECT id, name, username, email, role, status, avatar_url, bio, created_at, updated_at FROM users WHERE id = ?')
      .get(userId) as UserDbRow;

    res.json({ user: serializeUser(updated) });
  });

  router.post('/change-password', authenticate, (req, res) => {
    const parsed = changePasswordSchema.parse(req.body);
    const userId = req.user!.id;

    const row = db
      .prepare('SELECT password_hash FROM users WHERE id = ?')
      .get(userId) as { password_hash: string } | undefined;

    if (!row || !verifyPassword(parsed.currentPassword, row.password_hash)) {
      throw new AppError(400, 'INVALID_PASSWORD', 'Current password is incorrect.');
    }

    const newHash = hashPassword(parsed.newPassword);
    db.prepare('UPDATE users SET password_hash = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(newHash, userId);

    res.json({ message: 'Password updated successfully.' });
  });

  return router;
}
