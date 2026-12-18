import type Database from 'better-sqlite3';
import { Router } from 'express';
import { z } from 'zod';
import { createAuthMiddleware } from '../middleware/auth';
import { AppError } from '../middleware/error-handler';
import { uploadMiddleware } from '../middleware/upload';
import { parseId, slugify } from '../utils/http';

const courseCreateSchema = z.object({
  title: z.string().trim().min(3).max(200),
  description: z.string().trim().max(4000).default(''),
  categoryId: z.number().int().positive().nullable().optional(),
  instructorId: z.number().int().positive().optional(),
  level: z.enum(['beginner', 'intermediate', 'advanced', 'all']).default('all'),
  durationWeeks: z.number().int().min(1).max(104).default(4),
  price: z.number().min(0).max(10000).default(0),
  thumbnailUrl: z.string().trim().max(500).default(''),
  status: z.enum(['draft', 'published', 'archived']).default('draft'),
});

const courseUpdateSchema = courseCreateSchema.partial();

const moduleSchema = z.object({
  title: z.string().trim().min(2).max(200),
  description: z.string().trim().max(2000).default(''),
  position: z.number().int().min(1).optional(),
});

const moduleUpdateSchema = moduleSchema.partial();

const lessonSchema = z.object({
  moduleId: z.number().int().positive().nullable().optional(),
  title: z.string().trim().min(2).max(200),
  materialType: z.enum(['video', 'reading', 'multimedia', 'attachment']).default('video'),
  content: z.string().trim().max(20000).default(''),
  mediaUrl: z.string().trim().max(500).default(''),
  durationMinutes: z.number().int().min(0).max(600).default(10),
  position: z.number().int().min(1).optional(),
  isPreview: z.boolean().default(false),
});

const lessonUpdateSchema = lessonSchema.partial();

const assignmentSchema = z.object({
  moduleId: z.number().int().positive().nullable().optional(),
  title: z.string().trim().min(2).max(200),
  instructions: z.string().trim().max(10000).default(''),
  dueDate: z.string().trim().nullable().optional(),
  maxPoints: z.number().int().min(1).max(1000).default(20),
  allowedFileTypes: z.string().trim().max(200).default('pdf,zip,docx'),
});

const assignmentUpdateSchema = assignmentSchema.partial();

const questionSchema = z.object({
  prompt: z.string().trim().min(2).max(2000),
  questionType: z.enum(['mcq', 'true_false', 'short_answer']).default('mcq'),
  options: z.array(z.string()).default([]),
  correctAnswer: z.string().trim().max(1000).default(''),
  points: z.number().int().min(1).max(100).default(2),
  position: z.number().int().min(1).optional(),
});

const assessmentCreateSchema = z.object({
  moduleId: z.number().int().positive().nullable().optional(),
  title: z.string().trim().min(2).max(200),
  description: z.string().trim().max(4000).default(''),
  timeLimitMinutes: z.number().int().min(1).max(360).default(30),
  passingScore: z.number().int().min(0).max(100).default(60),
  dueDate: z.string().trim().nullable().optional(),
  published: z.boolean().default(true),
  questions: z.array(questionSchema).default([]),
});

const assessmentUpdateSchema = assessmentCreateSchema.partial();

const gradeSchema = z.object({
  score: z.number().min(0),
  feedback: z.string().trim().max(4000).default(''),
});

export function createInstructorsRouter(db: Database.Database): Router {
  const router = Router();
  const { authenticate, requireRole } = createAuthMiddleware(db);

  router.use(authenticate, requireRole('instructor', 'admin'));

  function assertCourseOwnership(courseId: number, user: { id: number; role: string }) {
    const course = db.prepare('SELECT id, instructor_id, title, status FROM courses WHERE id = ?').get(courseId) as
      | { id: number; instructor_id: number; title: string; status: string }
      | undefined;

    if (!course) {
      throw new AppError(404, 'COURSE_NOT_FOUND', 'Course not found.');
    }
    if (user.role !== 'admin' && course.instructor_id !== user.id) {
      throw new AppError(403, 'FORBIDDEN', 'You do not have permission to manage this course.');
    }
    return course;
  }

  function uniqueCourseSlug(title: string): string {
    const base = slugify(title);
    const exists = db.prepare('SELECT id FROM courses WHERE slug = ?').get(base);
    if (!exists) return base;
    return `${base}-${Date.now().toString(36)}`;
  }

  router.get('/dashboard', (req, res) => {
    const instructorId = req.user!.id;
    const isAdmin = req.user!.role === 'admin';
    const ownerWhere = isAdmin ? '1=1' : 'c.instructor_id = ?';
    const ownerParams = isAdmin ? [] : [instructorId];

    const courses = db.prepare(`
      SELECT c.id, c.title, c.slug, c.status, c.published, c.level, c.price, c.created_at AS createdAt,
        cat.name AS categoryName,
        (SELECT COUNT(*) FROM enrollments e WHERE e.course_id = c.id) AS studentCount,
        COALESCE((SELECT AVG(e.progress) FROM enrollments e WHERE e.course_id = c.id), 0) AS averageProgress,
        (SELECT COUNT(*) FROM assignment_submissions s JOIN assignments a ON a.id = s.assignment_id WHERE a.course_id = c.id AND s.status = 'submitted') AS pendingAssignments,
        (SELECT COUNT(*) FROM assessment_attempts att JOIN assessments q ON q.id = att.assessment_id WHERE q.course_id = c.id AND att.status = 'submitted') AS pendingAssessments
      FROM courses c
      LEFT JOIN categories cat ON cat.id = c.category_id
      WHERE ${ownerWhere}
      ORDER BY c.updated_at DESC, c.id DESC
    `).all(...ownerParams) as Array<{
      id: number;
      title: string;
      slug: string;
      status: string;
      published: number;
      level: string;
      price: number;
      createdAt: string;
      categoryName: string | null;
      studentCount: number;
      averageProgress: number;
      pendingAssignments: number;
      pendingAssessments: number;
    }>;

    const totalStudents = courses.reduce((acc, c) => acc + c.studentCount, 0);
    const pendingGrading = courses.reduce((acc, c) => acc + c.pendingAssignments + c.pendingAssessments, 0);
    const activeCourses = courses.filter((c) => c.status === 'published').length;
    const draftCourses = courses.filter((c) => c.status === 'draft').length;
    const coursesWithStudents = courses.filter((c) => c.studentCount > 0);
    const averageEngagement = coursesWithStudents.length
      ? Math.round(coursesWithStudents.reduce((acc, c) => acc + c.averageProgress, 0) / coursesWithStudents.length)
      : 0;

    res.json({
      kpis: {
        activeCourses,
        draftCourses,
        totalStudents,
        pendingGrading,
        averageEngagement,
      },
      courses: courses.map((c) => ({
        ...c,
        published: Boolean(c.published),
        averageProgress: Math.round(c.averageProgress),
        pendingCount: c.pendingAssignments + c.pendingAssessments,
      })),
    });
  });

  router.get('/courses', (req, res) => {
    const statusFilter = typeof req.query['status'] === 'string' ? req.query['status'].trim() : '';
    const conditions: string[] = [];
    const params: unknown[] = [];

    if (req.user!.role !== 'admin') {
      conditions.push('c.instructor_id = ?');
      params.push(req.user!.id);
    }
    if (statusFilter && ['draft', 'published', 'archived'].includes(statusFilter)) {
      conditions.push('c.status = ?');
      params.push(statusFilter);
    }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const courses = db.prepare(`
      SELECT c.id, c.title, c.slug, c.description, c.category_id AS categoryId, cat.name AS categoryName,
        c.instructor_id AS instructorId, c.level, c.duration_weeks AS durationWeeks, c.price,
        c.thumbnail_url AS thumbnailUrl, c.published, c.status, c.created_at AS createdAt, c.updated_at AS updatedAt,
        (SELECT COUNT(*) FROM enrollments e WHERE e.course_id = c.id) AS studentCount,
        (SELECT COUNT(*) FROM lessons l WHERE l.course_id = c.id) AS lessonCount
      FROM courses c
      LEFT JOIN categories cat ON cat.id = c.category_id
      ${where}
      ORDER BY c.id DESC
    `).all(...params) as Array<{ published: number } & Record<string, unknown>>;

    res.json({ courses: courses.map((c) => ({ ...c, published: Boolean(c.published) })) });
  });

  router.post('/courses', (req, res) => {
    const parsed = courseCreateSchema.parse(req.body);
    const slug = uniqueCourseSlug(parsed.title);
    const published = parsed.status === 'published' ? 1 : 0;

    const result = db.prepare(`
      INSERT INTO courses (title, slug, description, category_id, instructor_id, level, duration_weeks, price, thumbnail_url, published, status)
      VALUES (@title, @slug, @description, @category_id, @instructor_id, @level, @duration_weeks, @price, @thumbnail_url, @published, @status)
    `).run({
      title: parsed.title,
      slug,
      description: parsed.description,
      category_id: parsed.categoryId ?? null,
      instructor_id:
        req.user!.role === 'admin' && parsed.instructorId ? parsed.instructorId : req.user!.id,
      level: parsed.level,
      duration_weeks: parsed.durationWeeks,
      price: parsed.price,
      thumbnail_url: parsed.thumbnailUrl,
      published,
      status: parsed.status,
    });

    const course = db.prepare(`
      SELECT id, title, slug, description, category_id AS categoryId, instructor_id AS instructorId,
        level, duration_weeks AS durationWeeks, price, thumbnail_url AS thumbnailUrl,
        published, status, created_at AS createdAt, updated_at AS updatedAt
      FROM courses WHERE id = ?
    `).get(Number(result.lastInsertRowid)) as { published: number } & Record<string, unknown>;

    res.status(201).json({ course: { ...course, published: Boolean(course.published) } });
  });

  router.get('/courses/:courseId', (req, res) => {
    const courseId = parseId(req.params['courseId'], 'courseId');
    assertCourseOwnership(courseId, req.user!);

    const course = db.prepare(`
      SELECT id, title, slug, description, category_id AS categoryId, instructor_id AS instructorId,
        level, duration_weeks AS durationWeeks, price, thumbnail_url AS thumbnailUrl,
        published, status, created_at AS createdAt, updated_at AS updatedAt
      FROM courses WHERE id = ?
    `).get(courseId) as { published: number } & Record<string, unknown>;

    const modules = db.prepare(`
      SELECT id, course_id AS courseId, title, description, position
      FROM modules WHERE course_id = ? ORDER BY position ASC, id ASC
    `).all(courseId) as Array<{ id: number } & Record<string, unknown>>;

    const lessons = db.prepare(`
      SELECT id, course_id AS courseId, module_id AS moduleId, title, material_type AS materialType,
        content, media_url AS mediaUrl, duration_minutes AS durationMinutes, position, is_preview AS isPreview
      FROM lessons WHERE course_id = ? ORDER BY position ASC, id ASC
    `).all(courseId) as Array<{ id: number; moduleId: number | null; isPreview: number } & Record<string, unknown>>;

    const attachments = db.prepare(`
      SELECT la.id, la.lesson_id AS lessonId, la.file_name AS fileName, la.file_url AS fileUrl,
        la.file_size_bytes AS fileSizeBytes, la.mime_type AS mimeType
      FROM lesson_attachments la
      JOIN lessons l ON l.id = la.lesson_id
      WHERE l.course_id = ?
    `).all(courseId) as Array<{ lessonId: number } & Record<string, unknown>>;

    const enrichedLessons = lessons.map((l) => ({
      ...l,
      isPreview: Boolean(l.isPreview),
      attachments: attachments.filter((a) => a.lessonId === l.id),
    }));

    const assignments = db.prepare(`
      SELECT id, course_id AS courseId, module_id AS moduleId, title, instructions,
        due_date AS dueDate, max_points AS maxPoints, allowed_file_types AS allowedFileTypes
      FROM assignments WHERE course_id = ? ORDER BY id ASC
    `).all(courseId);

    const assessments = db.prepare(`
      SELECT id, course_id AS courseId, module_id AS moduleId, title, description,
        time_limit_minutes AS timeLimitMinutes, passing_score AS passingScore, due_date AS dueDate, published
      FROM assessments WHERE course_id = ? ORDER BY id ASC
    `).all(courseId) as Array<{ id: number; published: number } & Record<string, unknown>>;

    const questions = db.prepare(`
      SELECT aq.id, aq.assessment_id AS assessmentId, aq.prompt, aq.question_type AS questionType,
        aq.options_json AS optionsJson, aq.correct_answer AS correctAnswer, aq.points, aq.position
      FROM assessment_questions aq
      JOIN assessments q ON q.id = aq.assessment_id
      WHERE q.course_id = ?
      ORDER BY aq.position ASC, aq.id ASC
    `).all(courseId) as Array<{ assessmentId: number; optionsJson: string } & Record<string, unknown>>;

    res.json({
      course: { ...course, published: Boolean(course.published) },
      modules: modules.map((m) => ({
        ...m,
        lessons: enrichedLessons.filter((l) => l.moduleId === m.id),
      })),
      ungroupedLessons: enrichedLessons.filter((l) => l.moduleId === null),
      assignments,
      assessments: assessments.map((q) => ({
        ...q,
        published: Boolean(q.published),
        questions: questions
          .filter((item) => item.assessmentId === q.id)
          .map((item) => ({
            ...item,
            options: JSON.parse(item.optionsJson) as string[],
          })),
      })),
    });
  });

  router.put('/courses/:courseId', (req, res) => {
    const courseId = parseId(req.params['courseId'], 'courseId');
    assertCourseOwnership(courseId, req.user!);
    const parsed = courseUpdateSchema.parse(req.body);

    const current = db.prepare('SELECT * FROM courses WHERE id = ?').get(courseId) as Record<string, unknown>;
    const nextStatus = parsed.status ?? String(current['status']);
    const nextPublished = nextStatus === 'published' ? 1 : 0;

    db.prepare(`
      UPDATE courses SET
        title = ?, description = ?, category_id = ?, instructor_id = ?, level = ?, duration_weeks = ?,
        price = ?, thumbnail_url = ?, status = ?, published = ?, updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `).run(
      parsed.title ?? current['title'],
      parsed.description ?? current['description'],
      parsed.categoryId !== undefined ? parsed.categoryId : current['category_id'],
      req.user!.role === 'admin' && parsed.instructorId
        ? parsed.instructorId
        : current['instructor_id'],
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

  router.delete('/courses/:courseId', (req, res) => {
    const courseId = parseId(req.params['courseId'], 'courseId');
    assertCourseOwnership(courseId, req.user!);
    db.prepare('DELETE FROM courses WHERE id = ?').run(courseId);
    res.json({ message: 'Course deleted.', deletedId: courseId });
  });

  // Modules CRUD
  router.post('/courses/:courseId/modules', (req, res) => {
    const courseId = parseId(req.params['courseId'], 'courseId');
    assertCourseOwnership(courseId, req.user!);
    const parsed = moduleSchema.parse(req.body);

    const maxPos = (db.prepare('SELECT COALESCE(MAX(position), 0) AS maxPos FROM modules WHERE course_id = ?').get(courseId) as { maxPos: number }).maxPos;
    const position = parsed.position ?? maxPos + 1;

    const result = db.prepare(`
      INSERT INTO modules (course_id, title, description, position) VALUES (?, ?, ?, ?)
    `).run(courseId, parsed.title, parsed.description, position);

    const mod = db.prepare('SELECT id, course_id AS courseId, title, description, position FROM modules WHERE id = ?')
      .get(Number(result.lastInsertRowid));
    res.status(201).json({ module: mod });
  });

  router.put('/modules/:moduleId', (req, res) => {
    const moduleId = parseId(req.params['moduleId'], 'moduleId');
    const mod = db.prepare('SELECT id, course_id, title, description, position FROM modules WHERE id = ?').get(moduleId) as
      | { id: number; course_id: number; title: string; description: string; position: number }
      | undefined;
    if (!mod) throw new AppError(404, 'MODULE_NOT_FOUND', 'Module not found.');
    assertCourseOwnership(mod.course_id, req.user!);

    const parsed = moduleUpdateSchema.parse(req.body);
    db.prepare('UPDATE modules SET title = ?, description = ?, position = ? WHERE id = ?').run(
      parsed.title ?? mod.title,
      parsed.description ?? mod.description,
      parsed.position ?? mod.position,
      moduleId,
    );

    const updated = db.prepare('SELECT id, course_id AS courseId, title, description, position FROM modules WHERE id = ?').get(moduleId);
    res.json({ module: updated });
  });

  router.delete('/modules/:moduleId', (req, res) => {
    const moduleId = parseId(req.params['moduleId'], 'moduleId');
    const mod = db.prepare('SELECT id, course_id FROM modules WHERE id = ?').get(moduleId) as
      | { id: number; course_id: number }
      | undefined;
    if (!mod) throw new AppError(404, 'MODULE_NOT_FOUND', 'Module not found.');
    assertCourseOwnership(mod.course_id, req.user!);

    db.prepare('DELETE FROM modules WHERE id = ?').run(moduleId);
    res.json({ message: 'Module deleted.', deletedId: moduleId });
  });

  // Lessons CRUD
  router.post('/courses/:courseId/lessons', uploadMiddleware.single('file'), (req, res) => {
    const courseId = parseId(req.params['courseId'], 'courseId');
    assertCourseOwnership(courseId, req.user!);

    const raw = (req.body ?? {}) as Record<string, unknown>;
    const normalized = {
      ...raw,
      ...(raw['moduleId'] !== undefined && raw['moduleId'] !== '' ? { moduleId: Number(raw['moduleId']) } : {}),
      ...(raw['durationMinutes'] !== undefined ? { durationMinutes: Number(raw['durationMinutes']) } : {}),
      ...(raw['position'] !== undefined ? { position: Number(raw['position']) } : {}),
      ...(raw['isPreview'] !== undefined ? { isPreview: raw['isPreview'] === true || raw['isPreview'] === 'true' } : {}),
      ...(req.file ? { mediaUrl: `/uploads/${req.file.filename}` } : {}),
    };

    const parsed = lessonSchema.parse(normalized);
    if (parsed.moduleId) {
      const mod = db.prepare('SELECT id FROM modules WHERE id = ? AND course_id = ?').get(parsed.moduleId, courseId);
      if (!mod) throw new AppError(400, 'INVALID_MODULE', 'Module does not belong to this course.');
    }

    const maxPos = (db.prepare('SELECT COALESCE(MAX(position), 0) AS maxPos FROM lessons WHERE course_id = ?').get(courseId) as { maxPos: number }).maxPos;
    const position = parsed.position ?? maxPos + 1;

    const result = db.prepare(`
      INSERT INTO lessons (course_id, module_id, title, material_type, content, media_url, duration_minutes, position, is_preview)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      courseId,
      parsed.moduleId ?? null,
      parsed.title,
      parsed.materialType,
      parsed.content,
      parsed.mediaUrl,
      parsed.durationMinutes,
      position,
      parsed.isPreview ? 1 : 0,
    );

    const lesson = db.prepare(`
      SELECT id, course_id AS courseId, module_id AS moduleId, title, material_type AS materialType,
        content, media_url AS mediaUrl, duration_minutes AS durationMinutes, position, is_preview AS isPreview
      FROM lessons WHERE id = ?
    `).get(Number(result.lastInsertRowid)) as { isPreview: number } & Record<string, unknown>;

    res.status(201).json({ lesson: { ...lesson, isPreview: Boolean(lesson.isPreview) } });
  });

  router.put('/lessons/:lessonId', (req, res) => {
    const lessonId = parseId(req.params['lessonId'], 'lessonId');
    const current = db.prepare('SELECT * FROM lessons WHERE id = ?').get(lessonId) as Record<string, unknown> | undefined;
    if (!current) throw new AppError(404, 'LESSON_NOT_FOUND', 'Lesson not found.');
    const courseId = Number(current['course_id']);
    assertCourseOwnership(courseId, req.user!);

    const parsed = lessonUpdateSchema.parse(req.body);
    if (parsed.moduleId) {
      const mod = db.prepare('SELECT id FROM modules WHERE id = ? AND course_id = ?').get(parsed.moduleId, courseId);
      if (!mod) throw new AppError(400, 'INVALID_MODULE', 'Module does not belong to this course.');
    }

    db.prepare(`
      UPDATE lessons SET
        module_id = ?, title = ?, material_type = ?, content = ?, media_url = ?,
        duration_minutes = ?, position = ?, is_preview = ?
      WHERE id = ?
    `).run(
      parsed.moduleId !== undefined ? parsed.moduleId : current['module_id'],
      parsed.title ?? current['title'],
      parsed.materialType ?? current['material_type'],
      parsed.content ?? current['content'],
      parsed.mediaUrl ?? current['media_url'],
      parsed.durationMinutes ?? current['duration_minutes'],
      parsed.position ?? current['position'],
      parsed.isPreview !== undefined ? (parsed.isPreview ? 1 : 0) : current['is_preview'],
      lessonId,
    );

    const lesson = db.prepare(`
      SELECT id, course_id AS courseId, module_id AS moduleId, title, material_type AS materialType,
        content, media_url AS mediaUrl, duration_minutes AS durationMinutes, position, is_preview AS isPreview
      FROM lessons WHERE id = ?
    `).get(lessonId) as { isPreview: number } & Record<string, unknown>;

    res.json({ lesson: { ...lesson, isPreview: Boolean(lesson.isPreview) } });
  });

  router.delete('/lessons/:lessonId', (req, res) => {
    const lessonId = parseId(req.params['lessonId'], 'lessonId');
    const lesson = db.prepare('SELECT id, course_id FROM lessons WHERE id = ?').get(lessonId) as
      | { id: number; course_id: number }
      | undefined;
    if (!lesson) throw new AppError(404, 'LESSON_NOT_FOUND', 'Lesson not found.');
    assertCourseOwnership(lesson.course_id, req.user!);

    db.prepare('DELETE FROM lessons WHERE id = ?').run(lessonId);
    res.json({ message: 'Lesson deleted.', deletedId: lessonId });
  });

  // Attachments CRUD
  router.post('/lessons/:lessonId/attachments', uploadMiddleware.single('file'), (req, res) => {
    const lessonId = parseId(req.params['lessonId'], 'lessonId');
    const lesson = db.prepare('SELECT id, course_id FROM lessons WHERE id = ?').get(lessonId) as
      | { id: number; course_id: number }
      | undefined;
    if (!lesson) throw new AppError(404, 'LESSON_NOT_FOUND', 'Lesson not found.');
    assertCourseOwnership(lesson.course_id, req.user!);

    const body = (req.body ?? {}) as Record<string, unknown>;
    const fileName = req.file?.originalname ?? (typeof body['fileName'] === 'string' ? body['fileName'].trim() : '');
    const fileUrl = req.file ? `/uploads/${req.file.filename}` : (typeof body['fileUrl'] === 'string' ? body['fileUrl'].trim() : '');
    const fileSizeBytes = req.file?.size ?? (Number(body['fileSizeBytes']) || 0);
    const mimeType = req.file?.mimetype ?? (typeof body['mimeType'] === 'string' ? body['mimeType'].trim() : 'application/octet-stream');

    if (!fileName || !fileUrl) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Upload a file or provide fileName and fileUrl.');
    }

    const result = db.prepare(`
      INSERT INTO lesson_attachments (lesson_id, file_name, file_url, file_size_bytes, mime_type)
      VALUES (?, ?, ?, ?, ?)
    `).run(lessonId, fileName, fileUrl, fileSizeBytes, mimeType);

    const attachment = db.prepare(`
      SELECT id, lesson_id AS lessonId, file_name AS fileName, file_url AS fileUrl,
        file_size_bytes AS fileSizeBytes, mime_type AS mimeType, created_at AS createdAt
      FROM lesson_attachments WHERE id = ?
    `).get(Number(result.lastInsertRowid));

    res.status(201).json({ attachment });
  });

  router.delete('/attachments/:attachmentId', (req, res) => {
    const attachmentId = parseId(req.params['attachmentId'], 'attachmentId');
    const row = db.prepare(`
      SELECT la.id, l.course_id
      FROM lesson_attachments la
      JOIN lessons l ON l.id = la.lesson_id
      WHERE la.id = ?
    `).get(attachmentId) as { id: number; course_id: number } | undefined;

    if (!row) throw new AppError(404, 'ATTACHMENT_NOT_FOUND', 'Attachment not found.');
    assertCourseOwnership(row.course_id, req.user!);

    db.prepare('DELETE FROM lesson_attachments WHERE id = ?').run(attachmentId);
    res.json({ message: 'Attachment deleted.', deletedId: attachmentId });
  });

  // Assignments CRUD
  router.post('/courses/:courseId/assignments', (req, res) => {
    const courseId = parseId(req.params['courseId'], 'courseId');
    assertCourseOwnership(courseId, req.user!);
    const parsed = assignmentSchema.parse(req.body);

    const result = db.prepare(`
      INSERT INTO assignments (course_id, module_id, title, instructions, due_date, max_points, allowed_file_types)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(
      courseId,
      parsed.moduleId ?? null,
      parsed.title,
      parsed.instructions,
      parsed.dueDate ?? null,
      parsed.maxPoints,
      parsed.allowedFileTypes,
    );

    const assignment = db.prepare(`
      SELECT id, course_id AS courseId, module_id AS moduleId, title, instructions,
        due_date AS dueDate, max_points AS maxPoints, allowed_file_types AS allowedFileTypes, created_at AS createdAt
      FROM assignments WHERE id = ?
    `).get(Number(result.lastInsertRowid));

    res.status(201).json({ assignment });
  });

  router.put('/assignments/:assignmentId', (req, res) => {
    const assignmentId = parseId(req.params['assignmentId'], 'assignmentId');
    const current = db.prepare('SELECT * FROM assignments WHERE id = ?').get(assignmentId) as Record<string, unknown> | undefined;
    if (!current) throw new AppError(404, 'ASSIGNMENT_NOT_FOUND', 'Assignment not found.');
    assertCourseOwnership(Number(current['course_id']), req.user!);

    const parsed = assignmentUpdateSchema.parse(req.body);
    db.prepare(`
      UPDATE assignments SET
        module_id = ?, title = ?, instructions = ?, due_date = ?, max_points = ?, allowed_file_types = ?
      WHERE id = ?
    `).run(
      parsed.moduleId !== undefined ? parsed.moduleId : current['module_id'],
      parsed.title ?? current['title'],
      parsed.instructions ?? current['instructions'],
      parsed.dueDate !== undefined ? parsed.dueDate : current['due_date'],
      parsed.maxPoints ?? current['max_points'],
      parsed.allowedFileTypes ?? current['allowed_file_types'],
      assignmentId,
    );

    const assignment = db.prepare(`
      SELECT id, course_id AS courseId, module_id AS moduleId, title, instructions,
        due_date AS dueDate, max_points AS maxPoints, allowed_file_types AS allowedFileTypes, created_at AS createdAt
      FROM assignments WHERE id = ?
    `).get(assignmentId);
    res.json({ assignment });
  });

  router.delete('/assignments/:assignmentId', (req, res) => {
    const assignmentId = parseId(req.params['assignmentId'], 'assignmentId');
    const row = db.prepare('SELECT id, course_id FROM assignments WHERE id = ?').get(assignmentId) as
      | { id: number; course_id: number }
      | undefined;
    if (!row) throw new AppError(404, 'ASSIGNMENT_NOT_FOUND', 'Assignment not found.');
    assertCourseOwnership(row.course_id, req.user!);

    db.prepare('DELETE FROM assignments WHERE id = ?').run(assignmentId);
    res.json({ message: 'Assignment deleted.', deletedId: assignmentId });
  });

  // Assessments CRUD
  router.post('/courses/:courseId/assessments', (req, res) => {
    const courseId = parseId(req.params['courseId'], 'courseId');
    assertCourseOwnership(courseId, req.user!);
    const parsed = assessmentCreateSchema.parse(req.body);

    const assessmentId = db.transaction(() => {
      const resA = db.prepare(`
        INSERT INTO assessments (course_id, module_id, title, description, time_limit_minutes, passing_score, due_date, published)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        courseId,
        parsed.moduleId ?? null,
        parsed.title,
        parsed.description,
        parsed.timeLimitMinutes,
        parsed.passingScore,
        parsed.dueDate ?? null,
        parsed.published ? 1 : 0,
      );
      const id = Number(resA.lastInsertRowid);

      const insertQ = db.prepare(`
        INSERT INTO assessment_questions (assessment_id, prompt, question_type, options_json, correct_answer, points, position)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `);
      parsed.questions.forEach((q, idx) => {
        insertQ.run(
          id,
          q.prompt,
          q.questionType,
          JSON.stringify(q.options),
          q.correctAnswer,
          q.points,
          q.position ?? idx + 1,
        );
      });

      return id;
    })();

    const assessment = db.prepare(`
      SELECT id, course_id AS courseId, module_id AS moduleId, title, description,
        time_limit_minutes AS timeLimitMinutes, passing_score AS passingScore, due_date AS dueDate, published
      FROM assessments WHERE id = ?
    `).get(assessmentId) as { published: number } & Record<string, unknown>;

    const questions = db.prepare(`
      SELECT id, prompt, question_type AS questionType, options_json AS optionsJson,
        correct_answer AS correctAnswer, points, position
      FROM assessment_questions WHERE assessment_id = ? ORDER BY position ASC, id ASC
    `).all(assessmentId) as Array<{ optionsJson: string } & Record<string, unknown>>;

    res.status(201).json({
      assessment: {
        ...assessment,
        published: Boolean(assessment.published),
        questions: questions.map((q) => ({ ...q, options: JSON.parse(q.optionsJson) as string[] })),
      },
    });
  });

  router.put('/assessments/:assessmentId', (req, res) => {
    const assessmentId = parseId(req.params['assessmentId'], 'assessmentId');
    const current = db.prepare('SELECT * FROM assessments WHERE id = ?').get(assessmentId) as Record<string, unknown> | undefined;
    if (!current) throw new AppError(404, 'ASSESSMENT_NOT_FOUND', 'Assessment not found.');
    assertCourseOwnership(Number(current['course_id']), req.user!);

    const parsed = assessmentUpdateSchema.parse(req.body);
    db.transaction(() => {
      db.prepare(`
        UPDATE assessments SET
          module_id = ?, title = ?, description = ?, time_limit_minutes = ?,
          passing_score = ?, due_date = ?, published = ?
        WHERE id = ?
      `).run(
        parsed.moduleId !== undefined ? parsed.moduleId : current['module_id'],
        parsed.title ?? current['title'],
        parsed.description ?? current['description'],
        parsed.timeLimitMinutes ?? current['time_limit_minutes'],
        parsed.passingScore ?? current['passing_score'],
        parsed.dueDate !== undefined ? parsed.dueDate : current['due_date'],
        parsed.published !== undefined ? (parsed.published ? 1 : 0) : current['published'],
        assessmentId,
      );

      if (parsed.questions) {
        db.prepare('DELETE FROM assessment_questions WHERE assessment_id = ?').run(assessmentId);
        const insertQ = db.prepare(`
          INSERT INTO assessment_questions (assessment_id, prompt, question_type, options_json, correct_answer, points, position)
          VALUES (?, ?, ?, ?, ?, ?, ?)
        `);
        parsed.questions.forEach((q, idx) => {
          insertQ.run(
            assessmentId,
            q.prompt,
            q.questionType,
            JSON.stringify(q.options),
            q.correctAnswer,
            q.points,
            q.position ?? idx + 1,
          );
        });
      }
    })();

    const assessment = db.prepare(`
      SELECT id, course_id AS courseId, module_id AS moduleId, title, description,
        time_limit_minutes AS timeLimitMinutes, passing_score AS passingScore, due_date AS dueDate, published
      FROM assessments WHERE id = ?
    `).get(assessmentId) as { published: number } & Record<string, unknown>;

    const questions = db.prepare(`
      SELECT id, prompt, question_type AS questionType, options_json AS optionsJson,
        correct_answer AS correctAnswer, points, position
      FROM assessment_questions WHERE assessment_id = ? ORDER BY position ASC, id ASC
    `).all(assessmentId) as Array<{ optionsJson: string } & Record<string, unknown>>;

    res.json({
      assessment: {
        ...assessment,
        published: Boolean(assessment.published),
        questions: questions.map((q) => ({ ...q, options: JSON.parse(q.optionsJson) as string[] })),
      },
    });
  });

  router.delete('/assessments/:assessmentId', (req, res) => {
    const assessmentId = parseId(req.params['assessmentId'], 'assessmentId');
    const row = db.prepare('SELECT id, course_id FROM assessments WHERE id = ?').get(assessmentId) as
      | { id: number; course_id: number }
      | undefined;
    if (!row) throw new AppError(404, 'ASSESSMENT_NOT_FOUND', 'Assessment not found.');
    assertCourseOwnership(row.course_id, req.user!);

    db.prepare('DELETE FROM assessments WHERE id = ?').run(assessmentId);
    res.json({ message: 'Assessment deleted.', deletedId: assessmentId });
  });

  // Submissions & Grading (Instructors only)
  router.get('/submissions', requireRole('instructor'), (req, res) => {
    const courseIdRaw = typeof req.query['courseId'] === 'string' ? req.query['courseId'].trim() : '';
    const statusFilter = typeof req.query['status'] === 'string' ? req.query['status'].trim() : 'all';
    const typeFilter = typeof req.query['type'] === 'string' ? req.query['type'].trim() : 'all';
    const search = typeof req.query['search'] === 'string' ? req.query['search'].trim().toLowerCase() : '';

    const isAdmin = req.user!.role === 'admin';
    const ownerCond = isAdmin ? '1=1' : 'c.instructor_id = ?';
    const baseParams: unknown[] = isAdmin ? [] : [req.user!.id];

    let extraCourse = '';
    if (courseIdRaw && /^\d+$/.test(courseIdRaw)) {
      extraCourse = ' AND c.id = ?';
      baseParams.push(Number(courseIdRaw));
    }

    const items: Array<Record<string, unknown>> = [];

    if (typeFilter === 'all' || typeFilter === 'assignment') {
      const assignRows = db.prepare(`
        SELECT s.id, 'assignment' AS submissionType, a.id AS itemId, a.title AS itemTitle,
          c.id AS courseId, c.title AS courseTitle,
          u.id AS studentId, u.name AS studentName, u.email AS studentEmail,
          COALESCE(e.progress, 0) AS studentProgress,
          s.submission_text AS submissionText, s.file_name AS fileName, s.file_url AS fileUrl,
          s.status, s.score, a.max_points AS maxScore, s.feedback,
          s.submitted_at AS submittedAt, s.graded_at AS gradedAt
        FROM assignment_submissions s
        JOIN assignments a ON a.id = s.assignment_id
        JOIN courses c ON c.id = a.course_id
        JOIN users u ON u.id = s.student_id
        LEFT JOIN enrollments e ON e.student_id = u.id AND e.course_id = c.id
        WHERE ${ownerCond}${extraCourse}
        ORDER BY s.submitted_at DESC
      `).all(...baseParams) as Array<Record<string, unknown>>;
      items.push(...assignRows);
    }

    if (typeFilter === 'all' || typeFilter === 'assessment') {
      const quizRows = db.prepare(`
        SELECT att.id, 'assessment' AS submissionType, q.id AS itemId, q.title AS itemTitle,
          c.id AS courseId, c.title AS courseTitle,
          u.id AS studentId, u.name AS studentName, u.email AS studentEmail,
          COALESCE(e.progress, 0) AS studentProgress,
          att.answers_json AS answersJson, '' AS fileName, '' AS fileUrl,
          att.status, att.score, att.max_score AS maxScore, att.feedback,
          att.submitted_at AS submittedAt, att.graded_at AS gradedAt
        FROM assessment_attempts att
        JOIN assessments q ON q.id = att.assessment_id
        JOIN courses c ON c.id = q.course_id
        JOIN users u ON u.id = att.student_id
        LEFT JOIN enrollments e ON e.student_id = u.id AND e.course_id = c.id
        WHERE ${ownerCond}${extraCourse}
        ORDER BY att.submitted_at DESC
      `).all(...baseParams) as Array<Record<string, unknown>>;
      items.push(...quizRows);
    }

    const filtered = items.filter((item) => {
      if (statusFilter === 'pending' && item['status'] !== 'submitted') return false;
      if (statusFilter === 'graded' && item['status'] !== 'graded') return false;
      if (search) {
        const name = String(item['studentName'] ?? '').toLowerCase();
        const email = String(item['studentEmail'] ?? '').toLowerCase();
        const title = String(item['itemTitle'] ?? '').toLowerCase();
        if (!name.includes(search) && !email.includes(search) && !title.includes(search)) return false;
      }
      return true;
    });

    res.json({ submissions: filtered });
  });

  router.patch('/submissions/assignments/:submissionId/grade', requireRole('instructor'), (req, res) => {
    const submissionId = parseId(req.params['submissionId'], 'submissionId');
    const parsed = gradeSchema.parse(req.body);

    const row = db.prepare(`
      SELECT s.id, a.course_id, a.max_points
      FROM assignment_submissions s
      JOIN assignments a ON a.id = s.assignment_id
      WHERE s.id = ?
    `).get(submissionId) as { id: number; course_id: number; max_points: number } | undefined;

    if (!row) throw new AppError(404, 'SUBMISSION_NOT_FOUND', 'Assignment submission not found.');
    assertCourseOwnership(row.course_id, req.user!);

    if (parsed.score > row.max_points) {
      throw new AppError(400, 'SCORE_OUT_OF_RANGE', `Score cannot exceed max points (${row.max_points}).`);
    }

    db.prepare(`
      UPDATE assignment_submissions
      SET score = ?, feedback = ?, status = 'graded', graded_by = ?, graded_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `).run(parsed.score, parsed.feedback, req.user!.id, submissionId);

    const updated = db.prepare(`
      SELECT id, assignment_id AS assignmentId, student_id AS studentId, status, score, feedback,
        graded_by AS gradedBy, submitted_at AS submittedAt, graded_at AS gradedAt
      FROM assignment_submissions WHERE id = ?
    `).get(submissionId);

    res.json({ submission: updated });
  });

  router.patch('/submissions/assessments/:attemptId/grade', requireRole('instructor'), (req, res) => {
    const attemptId = parseId(req.params['attemptId'], 'attemptId');
    const parsed = gradeSchema.parse(req.body);

    const row = db.prepare(`
      SELECT att.id, att.max_score, q.course_id
      FROM assessment_attempts att
      JOIN assessments q ON q.id = att.assessment_id
      WHERE att.id = ?
    `).get(attemptId) as { id: number; max_score: number; course_id: number } | undefined;

    if (!row) throw new AppError(404, 'ATTEMPT_NOT_FOUND', 'Assessment attempt not found.');
    assertCourseOwnership(row.course_id, req.user!);

    if (row.max_score > 0 && parsed.score > row.max_score) {
      throw new AppError(400, 'SCORE_OUT_OF_RANGE', `Score cannot exceed max score (${row.max_score}).`);
    }

    db.prepare(`
      UPDATE assessment_attempts
      SET score = ?, feedback = ?, status = 'graded', graded_by = ?, graded_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `).run(parsed.score, parsed.feedback, req.user!.id, attemptId);

    const updated = db.prepare(`
      SELECT id, assessment_id AS assessmentId, student_id AS studentId, status, score, max_score AS maxScore,
        feedback, graded_by AS gradedBy, submitted_at AS submittedAt, graded_at AS gradedAt
      FROM assessment_attempts WHERE id = ?
    `).get(attemptId);

    res.json({ attempt: updated });
  });

  // Student Progress Monitoring
  router.get('/courses/:courseId/progress', (req, res) => {
    const courseId = parseId(req.params['courseId'], 'courseId');
    const course = assertCourseOwnership(courseId, req.user!);

    const totalLessons = (db.prepare('SELECT COUNT(*) AS count FROM lessons WHERE course_id = ?').get(courseId) as { count: number }).count;

    const students = db.prepare(`
      SELECT u.id AS studentId, u.name, u.email, e.progress, e.status, e.enrolled_at AS enrolledAt, e.completed_at AS completedAt,
        (SELECT COUNT(*) FROM lesson_progress lp JOIN lessons l ON l.id = lp.lesson_id WHERE lp.student_id = u.id AND l.course_id = ? AND lp.completed = 1) AS completedLessons,
        (SELECT COUNT(*) FROM assignment_submissions s JOIN assignments a ON a.id = s.assignment_id WHERE s.student_id = u.id AND a.course_id = ?) AS assignmentsSubmitted
      FROM enrollments e
      JOIN users u ON u.id = e.student_id
      WHERE e.course_id = ?
      ORDER BY e.progress DESC, u.name ASC
    `).all(courseId, courseId, courseId) as Array<{
      studentId: number;
      name: string;
      email: string;
      progress: number;
      status: string;
      enrolledAt: string;
      completedAt: string | null;
      completedLessons: number;
      assignmentsSubmitted: number;
    }>;

    const avgProgress = students.length
      ? Math.round(students.reduce((acc, s) => acc + s.progress, 0) / students.length)
      : 0;

    res.json({
      courseId,
      courseTitle: course.title,
      totalStudents: students.length,
      totalLessons,
      averageProgress: avgProgress,
      completedStudents: students.filter((s) => s.status === 'completed').length,
      students,
    });
  });

  return router;
}
