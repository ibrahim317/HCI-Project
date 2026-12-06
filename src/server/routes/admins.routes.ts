import type Database from 'better-sqlite3';
import { Router } from 'express';
import { z } from 'zod';
import { hashPassword } from '../auth/password';
import { createAuthMiddleware } from '../middleware/auth';
import { AppError } from '../middleware/error-handler';
import { parseId, serializeUser, slugify, type UserDbRow } from '../utils/http';

const createUserSchema = z.object({
  name: z.string().trim().min(2).max(120),
  username: z.string().trim().min(3).max(60).regex(/^[a-zA-Z0-9._-]+$/),
  email: z.string().trim().email(),
  password: z.string().min(6).max(128),
  role: z.enum(['student', 'instructor', 'admin']),
  status: z.enum(['pending', 'active', 'deactivated']).default('active'),
  bio: z.string().trim().max(500).default(''),
});

const updateUserSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  email: z.string().trim().email().optional(),
  role: z.enum(['student', 'instructor', 'admin']).optional(),
  status: z.enum(['pending', 'active', 'deactivated']).optional(),
  bio: z.string().trim().max(500).optional(),
});

const userStatusSchema = z.object({
  status: z.enum(['active', 'deactivated']),
});

const adminCourseCreateSchema = z.object({
  title: z.string().trim().min(3).max(200),
  description: z.string().trim().max(4000).default(''),
  categoryId: z.number().int().positive().nullable().optional(),
  instructorId: z.number().int().positive(),
  level: z.enum(['beginner', 'intermediate', 'advanced', 'all']).default('all'),
  durationWeeks: z.number().int().min(1).max(104).default(4),
  price: z.number().min(0).max(10000).default(0),
  thumbnailUrl: z.string().trim().max(500).default(''),
  status: z.enum(['draft', 'published', 'archived']).default('published'),
});

const adminCourseUpdateSchema = adminCourseCreateSchema.partial();

const assignEnrollmentsSchema = z.object({
  courseId: z.number().int().positive(),
  studentId: z.number().int().positive().optional(),
  studentIds: z.array(z.number().int().positive()).optional(),
}).refine((d) => Boolean(d.studentId || (d.studentIds && d.studentIds.length > 0)), {
  message: 'Provide studentId or non-empty studentIds array.',
});

export function createAdminsRouter(db: Database.Database): Router {
  const router = Router();
  const { authenticate, requireRole } = createAuthMiddleware(db);

  router.use(authenticate, requireRole('admin'));

  function uniqueSlug(title: string): string {
    const base = slugify(title);
    const exists = db.prepare('SELECT id FROM courses WHERE slug = ?').get(base);
    return exists ? `${base}-${Date.now().toString(36)}` : base;
  }

  router.get('/dashboard', (_req, res) => {
    const totalUsers = (db.prepare('SELECT COUNT(*) AS count FROM users').get() as { count: number }).count;
    const studentsCount = (db.prepare("SELECT COUNT(*) AS count FROM users WHERE role = 'student'").get() as { count: number }).count;
    const instructorsCount = (db.prepare("SELECT COUNT(*) AS count FROM users WHERE role = 'instructor'").get() as { count: number }).count;
    const adminsCount = (db.prepare("SELECT COUNT(*) AS count FROM users WHERE role = 'admin'").get() as { count: number }).count;
    const pendingApprovals = (db.prepare("SELECT COUNT(*) AS count FROM users WHERE status = 'pending'").get() as { count: number }).count;
    const activeCourses = (db.prepare("SELECT COUNT(*) AS count FROM courses WHERE status = 'published'").get() as { count: number }).count;
    const draftCourses = (db.prepare("SELECT COUNT(*) AS count FROM courses WHERE status = 'draft'").get() as { count: number }).count;
    const archivedCourses = (db.prepare("SELECT COUNT(*) AS count FROM courses WHERE status = 'archived'").get() as { count: number }).count;
    const totalEnrollments = (db.prepare('SELECT COUNT(*) AS count FROM enrollments').get() as { count: number }).count;

    res.json({
      kpis: {
        totalUsers,
        studentsCount,
        instructorsCount,
        adminsCount,
        pendingApprovals,
        activeCourses,
        draftCourses,
        archivedCourses,
        totalEnrollments,
      },
    });
  });

  // User Management
  router.get('/users', (req, res) => {
    const role = typeof req.query['role'] === 'string' ? req.query['role'].trim() : '';
    const status = typeof req.query['status'] === 'string' ? req.query['status'].trim() : '';
    const search = typeof req.query['search'] === 'string' ? req.query['search'].trim() : '';

    const conditions: string[] = [];
    const params: unknown[] = [];

    if (role && ['student', 'instructor', 'admin'].includes(role)) {
      conditions.push('role = ?');
      params.push(role);
    }
    if (status && ['pending', 'active', 'deactivated'].includes(status)) {
      conditions.push('status = ?');
      params.push(status);
    }
    if (search) {
      conditions.push('(LOWER(name) LIKE LOWER(?) OR LOWER(email) LIKE LOWER(?) OR LOWER(username) LIKE LOWER(?))');
      const like = `%${search}%`;
      params.push(like, like, like);
    }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const rows = db.prepare(`
      SELECT id, name, username, email, role, status, avatar_url, bio, created_at, updated_at
      FROM users
      ${where}
      ORDER BY CASE WHEN status = 'pending' THEN 0 ELSE 1 END, id DESC
    `).all(...params) as UserDbRow[];

    res.json({ users: rows.map(serializeUser) });
  });

  router.post('/users', (req, res) => {
    const parsed = createUserSchema.parse(req.body);
    const existing = db
      .prepare('SELECT id FROM users WHERE LOWER(email) = LOWER(?) OR LOWER(username) = LOWER(?)')
      .get(parsed.email, parsed.username);
    if (existing) {
      throw new AppError(409, 'CONFLICT', 'A user with this email or username already exists.');
    }

    const result = db.prepare(`
      INSERT INTO users (name, username, email, password_hash, role, status, bio)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(
      parsed.name,
      parsed.username,
      parsed.email.toLowerCase(),
      hashPassword(parsed.password),
      parsed.role,
      parsed.status,
      parsed.bio,
    );

    const user = db.prepare('SELECT id, name, username, email, role, status, avatar_url, bio, created_at, updated_at FROM users WHERE id = ?')
      .get(Number(result.lastInsertRowid)) as UserDbRow;

    res.status(201).json({ user: serializeUser(user) });
  });

  router.patch('/users/:userId/approve', (req, res) => {
    const userId = parseId(req.params['userId'], 'userId');
    const row = db.prepare('SELECT id FROM users WHERE id = ?').get(userId);
    if (!row) throw new AppError(404, 'USER_NOT_FOUND', 'User not found.');

    db.prepare("UPDATE users SET status = 'active', updated_at = CURRENT_TIMESTAMP WHERE id = ?").run(userId);
    const updated = db.prepare('SELECT id, name, username, email, role, status, avatar_url, bio, created_at, updated_at FROM users WHERE id = ?')
      .get(userId) as UserDbRow;

    res.json({ user: serializeUser(updated) });
  });

  router.patch('/users/:userId/status', (req, res) => {
    const userId = parseId(req.params['userId'], 'userId');
    const parsed = userStatusSchema.parse(req.body);

    if (userId === req.user!.id && parsed.status === 'deactivated') {
      throw new AppError(400, 'SELF_ACTION_FORBIDDEN', 'You cannot deactivate your own admin account.');
    }

    const row = db.prepare('SELECT id FROM users WHERE id = ?').get(userId);
    if (!row) throw new AppError(404, 'USER_NOT_FOUND', 'User not found.');

    db.prepare('UPDATE users SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(parsed.status, userId);
    const updated = db.prepare('SELECT id, name, username, email, role, status, avatar_url, bio, created_at, updated_at FROM users WHERE id = ?')
      .get(userId) as UserDbRow;

    res.json({ user: serializeUser(updated) });
  });

  router.put('/users/:userId', (req, res) => {
    const userId = parseId(req.params['userId'], 'userId');
    const current = db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as UserDbRow | undefined;
    if (!current) throw new AppError(404, 'USER_NOT_FOUND', 'User not found.');

    const parsed = updateUserSchema.parse(req.body);
    if (userId === req.user!.id && parsed.status === 'deactivated') {
      throw new AppError(400, 'SELF_ACTION_FORBIDDEN', 'You cannot deactivate your own admin account.');
    }

    db.prepare(`
      UPDATE users SET name = ?, email = ?, role = ?, status = ?, bio = ?, updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `).run(
      parsed.name ?? current.name,
      parsed.email ? parsed.email.toLowerCase() : current.email,
      parsed.role ?? current.role,
      parsed.status ?? current.status,
      parsed.bio ?? current.bio,
      userId,
    );

    const updated = db.prepare('SELECT id, name, username, email, role, status, avatar_url, bio, created_at, updated_at FROM users WHERE id = ?')
      .get(userId) as UserDbRow;
    res.json({ user: serializeUser(updated) });
  });

  router.delete('/users/:userId', (req, res) => {
    const userId = parseId(req.params['userId'], 'userId');
    if (userId === req.user!.id) {
      throw new AppError(400, 'SELF_ACTION_FORBIDDEN', 'You cannot delete your own admin account.');
    }
    const row = db.prepare('SELECT id FROM users WHERE id = ?').get(userId);
    if (!row) throw new AppError(404, 'USER_NOT_FOUND', 'User not found.');

    db.prepare('DELETE FROM users WHERE id = ?').run(userId);
    res.json({ message: 'User deleted.', deletedId: userId });
  });

  // Course Management
  router.get('/courses', (req, res) => {
    const status = typeof req.query['status'] === 'string' ? req.query['status'].trim() : '';
    const categoryId = typeof req.query['categoryId'] === 'string' ? req.query['categoryId'].trim() : '';
    const instructorId = typeof req.query['instructorId'] === 'string' ? req.query['instructorId'].trim() : '';
    const search = typeof req.query['search'] === 'string' ? req.query['search'].trim() : '';

    const conditions: string[] = [];
    const params: unknown[] = [];

    if (status && ['draft', 'published', 'archived'].includes(status)) {
      conditions.push('c.status = ?');
      params.push(status);
    }
    if (categoryId && /^\d+$/.test(categoryId)) {
      conditions.push('c.category_id = ?');
      params.push(Number(categoryId));
    }
    if (instructorId && /^\d+$/.test(instructorId)) {
      conditions.push('c.instructor_id = ?');
      params.push(Number(instructorId));
    }
    if (search) {
      conditions.push('(LOWER(c.title) LIKE LOWER(?) OR LOWER(u.name) LIKE LOWER(?))');
      const like = `%${search}%`;
      params.push(like, like);
    }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const courses = db.prepare(`
      SELECT c.id, c.title, c.slug, c.description, c.category_id AS categoryId, cat.name AS categoryName,
        c.instructor_id AS instructorId, u.name AS instructorName, c.level, c.duration_weeks AS durationWeeks,
        c.price, c.thumbnail_url AS thumbnailUrl, c.published, c.status, c.created_at AS createdAt, c.updated_at AS updatedAt,
        (SELECT COUNT(*) FROM enrollments e WHERE e.course_id = c.id) AS studentCount,
        (SELECT COUNT(*) FROM lessons l WHERE l.course_id = c.id) AS lessonCount
      FROM courses c
      LEFT JOIN categories cat ON cat.id = c.category_id
      JOIN users u ON u.id = c.instructor_id
      ${where}
      ORDER BY c.id DESC
    `).all(...params) as Array<{ published: number } & Record<string, unknown>>;

    res.json({ courses: courses.map((c) => ({ ...c, published: Boolean(c.published) })) });
  });

  router.post('/courses', (req, res) => {
    const parsed = adminCourseCreateSchema.parse(req.body);
    const instructor = db.prepare("SELECT id FROM users WHERE id = ? AND role IN ('instructor', 'admin')").get(parsed.instructorId);
    if (!instructor) {
      throw new AppError(400, 'INVALID_INSTRUCTOR', 'Specified instructorId does not belong to an instructor or admin.');
    }

    const slug = uniqueSlug(parsed.title);
    const published = parsed.status === 'published' ? 1 : 0;

    const result = db.prepare(`
      INSERT INTO courses (title, slug, description, category_id, instructor_id, level, duration_weeks, price, thumbnail_url, published, status)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      parsed.title,
      slug,
      parsed.description,
      parsed.categoryId ?? null,
      parsed.instructorId,
      parsed.level,
      parsed.durationWeeks,
      parsed.price,
      parsed.thumbnailUrl,
      published,
      parsed.status,
    );

    const course = db.prepare(`
      SELECT id, title, slug, description, category_id AS categoryId, instructor_id AS instructorId,
        level, duration_weeks AS durationWeeks, price, thumbnail_url AS thumbnailUrl,
        published, status, created_at AS createdAt, updated_at AS updatedAt
      FROM courses WHERE id = ?
    `).get(Number(result.lastInsertRowid)) as { published: number } & Record<string, unknown>;

    res.status(201).json({ course: { ...course, published: Boolean(course.published) } });
  });

  router.put('/courses/:courseId', (req, res) => {
    const courseId = parseId(req.params['courseId'], 'courseId');
    const current = db.prepare('SELECT * FROM courses WHERE id = ?').get(courseId) as Record<string, unknown> | undefined;
    if (!current) throw new AppError(404, 'COURSE_NOT_FOUND', 'Course not found.');

    const parsed = adminCourseUpdateSchema.parse(req.body);
    if (parsed.instructorId !== undefined) {
      const instructor = db.prepare("SELECT id FROM users WHERE id = ? AND role IN ('instructor', 'admin')").get(parsed.instructorId);
      if (!instructor) {
        throw new AppError(400, 'INVALID_INSTRUCTOR', 'Specified instructorId does not belong to an instructor or admin.');
      }
    }

    const nextStatus = parsed.status ?? String(current['status']);
    const nextPublished = nextStatus === 'published' ? 1 : 0;

    db.prepare(`
      UPDATE courses SET
        title = ?, description = ?, category_id = ?, instructor_id = ?, level = ?,
        duration_weeks = ?, price = ?, thumbnail_url = ?, status = ?, published = ?, updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `).run(
      parsed.title ?? current['title'],
      parsed.description ?? current['description'],
      parsed.categoryId !== undefined ? parsed.categoryId : current['category_id'],
      parsed.instructorId ?? current['instructor_id'],
      parsed.level ?? current['level'],
      parsed.durationWeeks ?? current['duration_weeks'],
      parsed.price ?? current['price'],
      parsed.thumbnailUrl ?? current['thumbnail_url'],
      nextStatus,
      nextPublished,
      courseId,
    );

    const updated = db.prepare(`
      SELECT id, title, slug, description, category_id AS categoryId, instructor_id AS instructorId,
        level, duration_weeks AS durationWeeks, price, thumbnail_url AS thumbnailUrl,
        published, status, created_at AS createdAt, updated_at AS updatedAt
      FROM courses WHERE id = ?
    `).get(courseId) as { published: number } & Record<string, unknown>;

    res.json({ course: { ...updated, published: Boolean(updated.published) } });
  });

  router.patch('/courses/:courseId/archive', (req, res) => {
    const courseId = parseId(req.params['courseId'], 'courseId');
    const row = db.prepare('SELECT id FROM courses WHERE id = ?').get(courseId);
    if (!row) throw new AppError(404, 'COURSE_NOT_FOUND', 'Course not found.');

    db.prepare("UPDATE courses SET status = 'archived', published = 0, updated_at = CURRENT_TIMESTAMP WHERE id = ?").run(courseId);
    const updated = db.prepare('SELECT id, title, status, published FROM courses WHERE id = ?').get(courseId) as { published: number } & Record<string, unknown>;
    res.json({ course: { ...updated, published: Boolean(updated.published) } });
  });

  router.patch('/courses/:courseId/restore', (req, res) => {
    const courseId = parseId(req.params['courseId'], 'courseId');
    const row = db.prepare('SELECT id FROM courses WHERE id = ?').get(courseId);
    if (!row) throw new AppError(404, 'COURSE_NOT_FOUND', 'Course not found.');

    db.prepare("UPDATE courses SET status = 'published', published = 1, updated_at = CURRENT_TIMESTAMP WHERE id = ?").run(courseId);
    const updated = db.prepare('SELECT id, title, status, published FROM courses WHERE id = ?').get(courseId) as { published: number } & Record<string, unknown>;
    res.json({ course: { ...updated, published: Boolean(updated.published) } });
  });

  router.delete('/courses/:courseId', (req, res) => {
    const courseId = parseId(req.params['courseId'], 'courseId');
    const row = db.prepare('SELECT id FROM courses WHERE id = ?').get(courseId);
    if (!row) throw new AppError(404, 'COURSE_NOT_FOUND', 'Course not found.');

    db.prepare('DELETE FROM courses WHERE id = ?').run(courseId);
    res.json({ message: 'Course deleted.', deletedId: courseId });
  });

  // Assigning Students to Courses (Enrollment Management)
  router.get('/enrollments', (req, res) => {
    const courseId = typeof req.query['courseId'] === 'string' ? req.query['courseId'].trim() : '';
    const studentId = typeof req.query['studentId'] === 'string' ? req.query['studentId'].trim() : '';

    const conditions: string[] = [];
    const params: unknown[] = [];

    if (courseId && /^\d+$/.test(courseId)) {
      conditions.push('e.course_id = ?');
      params.push(Number(courseId));
    }
    if (studentId && /^\d+$/.test(studentId)) {
      conditions.push('e.student_id = ?');
      params.push(Number(studentId));
    }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const enrollments = db.prepare(`
      SELECT e.student_id AS studentId, u.name AS studentName, u.email AS studentEmail,
        e.course_id AS courseId, c.title AS courseTitle, e.progress, e.status,
        e.assigned_by AS assignedBy, e.enrolled_at AS enrolledAt, e.completed_at AS completedAt
      FROM enrollments e
      JOIN users u ON u.id = e.student_id
      JOIN courses c ON c.id = e.course_id
      ${where}
      ORDER BY e.enrolled_at DESC
    `).all(...params);

    res.json({ enrollments });
  });

  router.post('/enrollments', (req, res) => {
    const parsed = assignEnrollmentsSchema.parse(req.body);
    const course = db.prepare('SELECT id, title FROM courses WHERE id = ?').get(parsed.courseId);
    if (!course) throw new AppError(404, 'COURSE_NOT_FOUND', 'Course not found.');

    const targetIds = Array.from(
      new Set([...(parsed.studentId ? [parsed.studentId] : []), ...(parsed.studentIds ?? [])]),
    );

    const assigned: unknown[] = [];
    const insertStmt = db.prepare(`
      INSERT INTO enrollments (student_id, course_id, progress, status, assigned_by)
      VALUES (?, ?, 0, 'in_progress', ?)
      ON CONFLICT(student_id, course_id) DO NOTHING
    `);

    const runTx = db.transaction(() => {
      for (const sid of targetIds) {
        const stu = db.prepare("SELECT id, name, email FROM users WHERE id = ? AND role = 'student'").get(sid) as
          | { id: number; name: string; email: string }
          | undefined;
        if (!stu) {
          throw new AppError(400, 'INVALID_STUDENT', `User ${sid} is not a valid student account.`);
        }
        insertStmt.run(sid, parsed.courseId, req.user!.id);
        const enr = db.prepare(`
          SELECT e.student_id AS studentId, u.name AS studentName, u.email AS studentEmail,
            e.course_id AS courseId, c.title AS courseTitle, e.progress, e.status,
            e.assigned_by AS assignedBy, e.enrolled_at AS enrolledAt
          FROM enrollments e
          JOIN users u ON u.id = e.student_id
          JOIN courses c ON c.id = e.course_id
          WHERE e.student_id = ? AND e.course_id = ?
        `).get(sid, parsed.courseId);
        assigned.push(enr);
      }
    });

    runTx();
    res.status(201).json({ enrollments: assigned });
  });

  router.delete('/enrollments/:courseId/:studentId', (req, res) => {
    const courseId = parseId(req.params['courseId'], 'courseId');
    const studentId = parseId(req.params['studentId'], 'studentId');

    const result = db.prepare('DELETE FROM enrollments WHERE course_id = ? AND student_id = ?').run(courseId, studentId);
    if (result.changes === 0) {
      throw new AppError(404, 'ENROLLMENT_NOT_FOUND', 'Enrollment not found.');
    }

    res.json({ message: 'Student removed from course.', courseId, studentId });
  });

  return router;
}
