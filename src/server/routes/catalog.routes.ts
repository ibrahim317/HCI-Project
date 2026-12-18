import type Database from 'better-sqlite3';
import { Router } from 'express';
import { z } from 'zod';
import { createAuthMiddleware } from '../middleware/auth';
import { AppError } from '../middleware/error-handler';
import { parseId } from '../utils/http';

const reviewSchema = z.object({
  rating: z.number().int().min(1).max(5),
  comment: z.string().trim().max(2000).default(''),
});

const discussionSchema = z.object({
  lessonId: z.number().int().positive().nullable().optional(),
  parentId: z.number().int().positive().nullable().optional(),
  content: z.string().trim().min(1).max(4000),
});

interface CourseSummaryRow {
  id: number;
  title: string;
  slug: string;
  description: string;
  category_id: number | null;
  category_name: string | null;
  category_slug: string | null;
  instructor_id: number;
  instructor_name: string;
  instructor_bio: string;
  level: string;
  duration_weeks: number;
  price: number;
  thumbnail_url: string;
  published: number;
  status: string;
  created_at: string;
  updated_at: string;
  lesson_count: number;
  student_count: number;
  average_rating: number;
  review_count: number;
}

function mapCourseSummary(row: CourseSummaryRow) {
  return {
    id: row.id,
    title: row.title,
    slug: row.slug,
    description: row.description,
    categoryId: row.category_id,
    categoryName: row.category_name ?? 'Uncategorized',
    categorySlug: row.category_slug ?? 'uncategorized',
    instructorId: row.instructor_id,
    instructorName: row.instructor_name,
    level: row.level,
    durationWeeks: row.duration_weeks,
    price: row.price,
    thumbnailUrl: row.thumbnail_url,
    published: Boolean(row.published),
    status: row.status,
    lessonCount: row.lesson_count,
    studentCount: row.student_count,
    averageRating: Number((row.average_rating ?? 0).toFixed(2)),
    reviewCount: row.review_count,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

const COURSE_SUMMARY_SELECT = `
  SELECT
    c.*,
    cat.name AS category_name,
    cat.slug AS category_slug,
    u.name AS instructor_name,
    u.bio AS instructor_bio,
    (SELECT COUNT(*) FROM lessons l WHERE l.course_id = c.id) AS lesson_count,
    (SELECT COUNT(*) FROM enrollments e WHERE e.course_id = c.id) AS student_count,
    COALESCE((SELECT AVG(r.rating) FROM course_reviews r WHERE r.course_id = c.id), 0) AS average_rating,
    (SELECT COUNT(*) FROM course_reviews r WHERE r.course_id = c.id) AS review_count
  FROM courses c
  LEFT JOIN categories cat ON cat.id = c.category_id
  JOIN users u ON u.id = c.instructor_id
`;

export function createCatalogRouter(db: Database.Database): Router {
  const router = Router();
  const { authenticate, optionalAuth, requireRole } = createAuthMiddleware(db);

  router.get('/home', (_req, res) => {
    const totalStudents = (db.prepare("SELECT COUNT(*) AS count FROM users WHERE role = 'student' AND status = 'active'").get() as { count: number }).count;
    const totalCourses = (db.prepare("SELECT COUNT(*) AS count FROM courses WHERE status = 'published' AND published = 1").get() as { count: number }).count;
    const totalInstructors = (db.prepare("SELECT COUNT(*) AS count FROM users WHERE role = 'instructor' AND status = 'active'").get() as { count: number }).count;

    const categories = db.prepare(`
      SELECT cat.id, cat.name, cat.slug, cat.icon, cat.description,
        (SELECT COUNT(*) FROM courses c WHERE c.category_id = cat.id AND c.status = 'published' AND c.published = 1) AS courseCount
      FROM categories cat
      ORDER BY cat.id ASC
    `).all();

    const featuredRows = db.prepare(`
      ${COURSE_SUMMARY_SELECT}
      WHERE c.status = 'published' AND c.published = 1
      ORDER BY student_count DESC, c.id ASC
      LIMIT 6
    `).all() as CourseSummaryRow[];

    const recentReviews = db.prepare(`
      SELECT r.id, r.course_id AS courseId, c.title AS courseTitle, r.rating, r.comment, r.created_at AS createdAt,
        u.id AS studentId, u.name AS studentName
      FROM course_reviews r
      JOIN courses c ON c.id = r.course_id
      JOIN users u ON u.id = r.student_id
      WHERE c.status = 'published'
      ORDER BY r.created_at DESC, r.id DESC
      LIMIT 6
    `).all();

    res.json({
      stats: {
        totalStudents,
        totalCourses,
        totalInstructors,
        satisfactionRate: 100,
      },
      categories,
      featuredCourses: featuredRows.map(mapCourseSummary),
      recentReviews,
    });
  });

  router.get('/categories', (_req, res) => {
    const categories = db.prepare(`
      SELECT cat.id, cat.name, cat.slug, cat.icon, cat.description,
        (SELECT COUNT(*) FROM courses c WHERE c.category_id = cat.id AND c.status = 'published' AND c.published = 1) AS courseCount
      FROM categories cat
      ORDER BY cat.name ASC
    `).all();
    res.json({ categories });
  });

  router.get('/courses', (req, res) => {
    const search = typeof req.query['search'] === 'string' ? req.query['search'].trim() : '';
    const category = typeof req.query['category'] === 'string' ? req.query['category'].trim() : '';
    const level = typeof req.query['level'] === 'string' ? req.query['level'].trim() : '';
    const price = typeof req.query['price'] === 'string' ? req.query['price'].trim() : '';
    const minRatingRaw = typeof req.query['minRating'] === 'string' ? req.query['minRating'].trim() : '';
    const instructorIdRaw = typeof req.query['instructorId'] === 'string' ? req.query['instructorId'].trim() : '';
    const sort = typeof req.query['sort'] === 'string' ? req.query['sort'].trim() : 'newest';
    const page = Math.max(1, Number.parseInt(String(req.query['page'] ?? '1'), 10) || 1);
    const limit = Math.min(50, Math.max(1, Number.parseInt(String(req.query['limit'] ?? '12'), 10) || 12));
    const offset = (page - 1) * limit;

    const conditions: string[] = ["c.status = 'published'", 'c.published = 1'];
    const params: unknown[] = [];

    if (search) {
      conditions.push('(LOWER(c.title) LIKE LOWER(?) OR LOWER(c.description) LIKE LOWER(?) OR LOWER(u.name) LIKE LOWER(?))');
      const like = `%${search}%`;
      params.push(like, like, like);
    }

    if (category) {
      if (/^\d+$/.test(category)) {
        conditions.push('c.category_id = ?');
        params.push(Number(category));
      } else {
        conditions.push('cat.slug = ?');
        params.push(category);
      }
    }

    if (level && ['beginner', 'intermediate', 'advanced', 'all'].includes(level)) {
      conditions.push('c.level = ?');
      params.push(level);
    }

    if (price === 'free') {
      conditions.push('c.price <= 0');
    } else if (price === 'paid') {
      conditions.push('c.price > 0');
    }

    const minRating = Number(minRatingRaw);
    if (minRatingRaw && Number.isFinite(minRating) && minRating > 0) {
      conditions.push('COALESCE((SELECT AVG(r.rating) FROM course_reviews r WHERE r.course_id = c.id), 0) >= ?');
      params.push(minRating);
    }

    if (instructorIdRaw && /^\d+$/.test(instructorIdRaw)) {
      conditions.push('c.instructor_id = ?');
      params.push(Number(instructorIdRaw));
    }

    const whereClause = `WHERE ${conditions.join(' AND ')}`;

    const orderMap: Record<string, string> = {
      newest: 'c.created_at DESC, c.id DESC',
      popular: 'student_count DESC, c.id DESC',
      rating: 'average_rating DESC, review_count DESC',
      price_asc: 'c.price ASC, c.id DESC',
      price_desc: 'c.price DESC, c.id DESC',
    };
    const orderBy = orderMap[sort] ?? orderMap['newest'];

    const total = (db.prepare(`
      SELECT COUNT(*) AS count
      FROM courses c
      LEFT JOIN categories cat ON cat.id = c.category_id
      JOIN users u ON u.id = c.instructor_id
      ${whereClause}
    `).get(...params) as { count: number }).count;

    const rows = db.prepare(`
      ${COURSE_SUMMARY_SELECT}
      ${whereClause}
      ORDER BY ${orderBy}
      LIMIT ? OFFSET ?
    `).all(...params, limit, offset) as CourseSummaryRow[];

    res.json({
      items: rows.map(mapCourseSummary),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  });

  router.get('/courses/:courseId', optionalAuth, (req, res) => {
    const courseId = parseId(req.params['courseId'], 'courseId');
    const row = db.prepare(`
      ${COURSE_SUMMARY_SELECT}
      WHERE c.id = ? AND c.status = 'published' AND c.published = 1
    `).get(courseId) as CourseSummaryRow | undefined;

    if (!row) {
      throw new AppError(404, 'COURSE_NOT_FOUND', 'Course not found.');
    }

    const modules = db.prepare(`
      SELECT id, course_id AS courseId, title, description, position
      FROM modules
      WHERE course_id = ?
      ORDER BY position ASC, id ASC
    `).all(courseId) as Array<{ id: number; courseId: number; title: string; description: string; position: number }>;

    const lessons = db.prepare(`
      SELECT id, course_id AS courseId, module_id AS moduleId, title, material_type AS materialType,
        duration_minutes AS durationMinutes, position, is_preview AS isPreview
      FROM lessons
      WHERE course_id = ?
      ORDER BY position ASC, id ASC
    `).all(courseId) as Array<{
      id: number;
      courseId: number;
      moduleId: number | null;
      title: string;
      materialType: string;
      durationMinutes: number;
      position: number;
      isPreview: number;
    }>;

    const curriculum = modules.map((mod) => ({
      ...mod,
      lessons: lessons
        .filter((l) => l.moduleId === mod.id)
        .map((l) => ({ ...l, isPreview: Boolean(l.isPreview) })),
    }));

    const ungroupedLessons = lessons
      .filter((l) => l.moduleId === null)
      .map((l) => ({ ...l, isPreview: Boolean(l.isPreview) }));

    const reviews = db.prepare(`
      SELECT r.id, r.course_id AS courseId, r.student_id AS studentId, u.name AS studentName,
        r.rating, r.comment, r.created_at AS createdAt
      FROM course_reviews r
      JOIN users u ON u.id = r.student_id
      WHERE r.course_id = ?
      ORDER BY r.created_at DESC, r.id DESC
    `).all(courseId);

    let enrollment: { progress: number; status: string; enrolledAt: string; completedAt: string | null } | null = null;
    if (req.user) {
      const enr = db.prepare(`
        SELECT progress, status, enrolled_at AS enrolledAt, completed_at AS completedAt
        FROM enrollments
        WHERE student_id = ? AND course_id = ?
      `).get(req.user.id, courseId) as typeof enrollment | undefined;
      if (enr) enrollment = enr;
    }

    const instructorCourseCount = (db.prepare(`
      SELECT COUNT(*) AS count FROM courses WHERE instructor_id = ? AND status = 'published'
    `).get(row.instructor_id) as { count: number }).count;

    res.json({
      course: {
        ...mapCourseSummary(row),
        instructor: {
          id: row.instructor_id,
          name: row.instructor_name,
          bio: row.instructor_bio,
          courseCount: instructorCourseCount,
        },
      },
      curriculum,
      ungroupedLessons,
      reviews,
      isEnrolled: enrollment !== null,
      enrollment,
    });
  });

  router.get('/courses/:courseId/reviews', (req, res) => {
    const courseId = parseId(req.params['courseId'], 'courseId');
    const course = db.prepare('SELECT id FROM courses WHERE id = ?').get(courseId);
    if (!course) throw new AppError(404, 'COURSE_NOT_FOUND', 'Course not found.');

    const reviews = db.prepare(`
      SELECT r.id, r.course_id AS courseId, r.student_id AS studentId, u.name AS studentName,
        r.rating, r.comment, r.created_at AS createdAt
      FROM course_reviews r
      JOIN users u ON u.id = r.student_id
      WHERE r.course_id = ?
      ORDER BY r.created_at DESC, r.id DESC
    `).all(courseId) as Array<{ rating: number }>;

    const breakdown: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    let sum = 0;
    for (const r of reviews) {
      breakdown[r.rating] = (breakdown[r.rating] ?? 0) + 1;
      sum += r.rating;
    }

    res.json({
      averageRating: reviews.length ? Number((sum / reviews.length).toFixed(2)) : 0,
      totalReviews: reviews.length,
      breakdown,
      reviews,
    });
  });

  router.post('/courses/:courseId/reviews', authenticate, requireRole('student'), (req, res) => {
    const courseId = parseId(req.params['courseId'], 'courseId');
    const parsed = reviewSchema.parse(req.body);

    const enrolled = db
      .prepare('SELECT 1 FROM enrollments WHERE student_id = ? AND course_id = ?')
      .get(req.user!.id, courseId);
    if (!enrolled) {
      throw new AppError(403, 'NOT_ENROLLED', 'You must be enrolled in this course to submit a review.');
    }

    db.prepare(`
      INSERT INTO course_reviews (course_id, student_id, rating, comment)
      VALUES (?, ?, ?, ?)
      ON CONFLICT(course_id, student_id) DO UPDATE SET
        rating = excluded.rating,
        comment = excluded.comment,
        created_at = CURRENT_TIMESTAMP
    `).run(courseId, req.user!.id, parsed.rating, parsed.comment);

    const review = db.prepare(`
      SELECT r.id, r.course_id AS courseId, r.student_id AS studentId, u.name AS studentName,
        r.rating, r.comment, r.created_at AS createdAt
      FROM course_reviews r
      JOIN users u ON u.id = r.student_id
      WHERE r.course_id = ? AND r.student_id = ?
    `).get(courseId, req.user!.id);

    res.status(201).json({ review });
  });

  router.get('/courses/:courseId/discussions', (req, res) => {
    const courseId = parseId(req.params['courseId'], 'courseId');
    const course = db.prepare('SELECT id FROM courses WHERE id = ?').get(courseId);
    if (!course) throw new AppError(404, 'COURSE_NOT_FOUND', 'Course not found.');

    const lessonIdRaw = req.query['lessonId'];
    const params: unknown[] = [courseId];
    let lessonFilter = '';
    if (typeof lessonIdRaw === 'string' && /^\d+$/.test(lessonIdRaw)) {
      lessonFilter = 'AND d.lesson_id = ?';
      params.push(Number(lessonIdRaw));
    }

    const discussions = db.prepare(`
      SELECT d.id, d.course_id AS courseId, d.lesson_id AS lessonId, d.user_id AS userId,
        u.name AS userName, u.role AS userRole, d.parent_id AS parentId, d.content, d.created_at AS createdAt
      FROM course_discussions d
      JOIN users u ON u.id = d.user_id
      WHERE d.course_id = ? ${lessonFilter}
      ORDER BY d.created_at ASC, d.id ASC
    `).all(...params);

    res.json({ discussions });
  });

  router.post('/courses/:courseId/discussions', authenticate, (req, res) => {
    const courseId = parseId(req.params['courseId'], 'courseId');
    const parsed = discussionSchema.parse(req.body);

    const course = db.prepare('SELECT id FROM courses WHERE id = ?').get(courseId);
    if (!course) throw new AppError(404, 'COURSE_NOT_FOUND', 'Course not found.');

    if (parsed.lessonId) {
      const lesson = db.prepare('SELECT id FROM lessons WHERE id = ? AND course_id = ?').get(parsed.lessonId, courseId);
      if (!lesson) throw new AppError(404, 'LESSON_NOT_FOUND', 'Lesson does not belong to this course.');
    }

    if (parsed.parentId) {
      const parent = db.prepare('SELECT id FROM course_discussions WHERE id = ? AND course_id = ?').get(parsed.parentId, courseId);
      if (!parent) throw new AppError(404, 'DISCUSSION_NOT_FOUND', 'Parent discussion not found.');
    }

    const result = db.prepare(`
      INSERT INTO course_discussions (course_id, lesson_id, user_id, parent_id, content)
      VALUES (?, ?, ?, ?, ?)
    `).run(courseId, parsed.lessonId ?? null, req.user!.id, parsed.parentId ?? null, parsed.content);

    const created = db.prepare(`
      SELECT d.id, d.course_id AS courseId, d.lesson_id AS lessonId, d.user_id AS userId,
        u.name AS userName, u.role AS userRole, d.parent_id AS parentId, d.content, d.created_at AS createdAt
      FROM course_discussions d
      JOIN users u ON u.id = d.user_id
      WHERE d.id = ?
    `).get(Number(result.lastInsertRowid));

    res.status(201).json({ discussion: created });
  });

  router.patch('/courses/:courseId/discussions/:discussionId', authenticate, (req, res) => {
    const courseId = parseId(req.params['courseId'], 'courseId');
    const discussionId = parseId(req.params['discussionId'], 'discussionId');
    const parsed = z.object({ content: z.string().trim().min(2).max(2000) }).parse(req.body);

    const existing = db
      .prepare('SELECT id, user_id AS userId FROM course_discussions WHERE id = ? AND course_id = ?')
      .get(discussionId, courseId) as { id: number; userId: number } | undefined;
    if (!existing) {
      throw new AppError(404, 'DISCUSSION_NOT_FOUND', 'Comment not found.');
    }

    if (existing.userId !== req.user!.id && req.user!.role !== 'admin') {
      throw new AppError(403, 'FORBIDDEN', 'You can only edit your own comments.');
    }

    db.prepare('UPDATE course_discussions SET content = ? WHERE id = ?').run(parsed.content, discussionId);

    const updated = db.prepare(`
      SELECT d.id, d.course_id AS courseId, d.lesson_id AS lessonId, d.user_id AS userId,
        u.name AS userName, u.role AS userRole, d.parent_id AS parentId, d.content, d.created_at AS createdAt
      FROM course_discussions d
      JOIN users u ON u.id = d.user_id
      WHERE d.id = ?
    `).get(discussionId);

    res.json({ discussion: updated });
  });

  router.delete('/courses/:courseId/discussions/:discussionId', authenticate, (req, res) => {
    const courseId = parseId(req.params['courseId'], 'courseId');
    const discussionId = parseId(req.params['discussionId'], 'discussionId');

    const existing = db
      .prepare('SELECT id, user_id AS userId FROM course_discussions WHERE id = ? AND course_id = ?')
      .get(discussionId, courseId) as { id: number; userId: number } | undefined;
    if (!existing) {
      throw new AppError(404, 'DISCUSSION_NOT_FOUND', 'Comment not found.');
    }

    if (existing.userId !== req.user!.id && req.user!.role !== 'admin') {
      throw new AppError(403, 'FORBIDDEN', 'You can only delete your own comments.');
    }

    db.prepare('DELETE FROM course_discussions WHERE id = ? OR parent_id = ?').run(discussionId, discussionId);
    res.json({ deleted: true, id: discussionId });
  });

  return router;
}
