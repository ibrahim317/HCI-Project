import { AppError } from '../middleware/error-handler';

/** Parse a positive integer route parameter safely. */
export function parseId(raw: string | string[] | undefined, label = 'id'): number {
  const value = Array.isArray(raw) ? raw[0] : raw;
  const parsed = Number(value);
  if (!value || !Number.isInteger(parsed) || parsed <= 0) {
    throw new AppError(400, 'INVALID_ID', `Invalid ${label}: must be a positive integer.`);
  }
  return parsed;
}

/** Generate a URL-friendly slug with optional random suffix when needed. */
export function slugify(text: string): string {
  const base = text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return base || 'course';
}

export interface UserDbRow {
  id: number;
  name: string;
  username: string;
  email: string;
  role: 'student' | 'instructor' | 'admin';
  status: 'pending' | 'active' | 'deactivated';
  avatar_url: string;
  bio: string;
  created_at: string;
  updated_at?: string;
}

export function serializeUser(row: UserDbRow) {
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
    ...(row.updated_at !== undefined ? { updatedAt: row.updated_at } : {}),
  };
}
