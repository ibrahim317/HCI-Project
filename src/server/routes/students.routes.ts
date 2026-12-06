import type Database from 'better-sqlite3';
import { Router } from 'express';
import { z } from 'zod';
import { createAuthMiddleware } from '../middleware/auth';
import { AppError } from '../middleware/error-handler';
import { uploadMiddleware } from '../middleware/upload';
import { parseId } from '../utils/http';

const completeLessonSchema = z.object({
  completed: z.boolean().default(true),
});

const submitAssessmentSchema = z.object({
  answers: z.record(z.string(), z.string()),
});

export function createStudentsRouter(db: Database.Database): Router {
  const router = Router();
  const { authenticate, requireRole } = createAuthMiddleware(db);

  router.use(authenticate, requireRole('student', 'admin'));

  function assertEnrolled(studentId: number, courseId: number) {
    const enr = db
      .prepare('SELECT student_id, course_id, progress, status, enrolled_at, completed_at FROM enrollments WHERE student_id = ? AND course_id = ?')
      .get(studentId, courseId) as
      | {
          student_id: number;
          course_id: number;
          progress: number;
          status: 'in_progress' | 'completed';
          enrolled_at: string;
          completed_at: string | null;
        }
      | undefined;

    if (!enr) {
      throw new AppError(403, 'NOT_ENROLLED', 'You are not enrolled in this course.');
    }
    return enr;
  }

  function computeCourseAverageGrade(studentId: number, courseId: number): number | null {
    const assignRows = db.prepare(`
      SELECT s.score, a.max_points
      FROM assignment_submissions s
      JOIN assignments a ON a.id = s.assignment_id
      WHERE s.student_id = ? AND a.course_id = ? AND s.status = 'graded' AND s.score IS NOT NULL AND a.max_points > 0
    `).all(studentId, courseId) as Array<{ score: number; max_points: number }>;

    const quizRows = db.prepare(`
      SELECT att.score, att.max_score
      FROM assessment_attempts att
      JOIN assessments q ON q.id = att.assessment_id
      WHERE att.student_id = ? AND q.course_id = ? AND att.status = 'graded' AND att.score IS NOT NULL AND att.max_score > 0
    `).all(studentId, courseId) as Array<{ score: number; max_score: number }>;

    const percentages: number[] = [];
    for (const r of assignRows) percentages.push((r.score / r.max_points) * 100);
    for (const q of quizRows) percentages.push((q.score / q.max_score) * 100);
    if (percentages.length === 0) return null;
    return Number((percentages.reduce((a, b) => a + b, 0) / percentages.length).toFixed(1));
  }

  router.get('/dashboard', (req, res) => {
    const studentId = req.user!.id;

    const enrolledRows = db.prepare(`
      SELECT c.id, c.title, c.slug, c.thumbnail_url AS thumbnailUrl, c.level, c.duration_weeks AS durationWeeks,
        cat.name AS categoryName, u.name AS instructorName,
        e.progress, e.status, e.enrolled_at AS enrolledAt, e.completed_at AS completedAt
      FROM enrollments e
      JOIN courses c ON c.id = e.course_id
      LEFT JOIN categories cat ON cat.id = c.category_id
      JOIN users u ON u.id = c.instructor_id
      WHERE e.student_id = ?
      ORDER BY e.enrolled_at DESC, c.id ASC
    `).all(studentId) as Array<{
      id: number;
      title: string;
      slug: string;
      thumbnailUrl: string;
      level: string;
      durationWeeks: number;
      categoryName: string | null;
      instructorName: string;
      progress: number;
      status: 'in_progress' | 'completed';
      enrolledAt: string;
      completedAt: string | null;
    }>;

    const enrolledCourses = enrolledRows.map((c) => ({
      ...c,
      categoryName: c.categoryName ?? 'Uncategorized',
      averageGrade: computeCourseAverageGrade(studentId, c.id),
    }));

    const courseGrades = enrolledCourses
      .map((c) => c.averageGrade)
      .filter((g): g is number => g !== null);

    const averageGrade = courseGrades.length
      ? Number((courseGrades.reduce((a, b) => a + b, 0) / courseGrades.length).toFixed(1))
      : null;

    const upcomingAssignments = db.prepare(`
      SELECT a.id, 'assignment' AS type, a.title, a.due_date AS dueDate, a.max_points AS maxPoints,
        c.id AS courseId, c.title AS courseTitle
      FROM assignments a
      JOIN enrollments e ON e.course_id = a.course_id AND e.student_id = ?
      JOIN courses c ON c.id = a.course_id
      LEFT JOIN assignment_submissions s ON s.assignment_id = a.id AND s.student_id = ?
      WHERE s.id IS NULL
      ORDER BY a.due_date ASC NULLS LAST
    `).all(studentId, studentId) as Array<{
      id: number;
      type: string;
      title: string;
      dueDate: string | null;
      maxPoints: number;
      courseId: number;
      courseTitle: string;
    }>;

    const upcomingAssessments = db.prepare(`
      SELECT q.id, 'assessment' AS type, q.title, q.due_date AS dueDate,
        COALESCE((SELECT SUM(points) FROM assessment_questions aq WHERE aq.assessment_id = q.id), 0) AS maxPoints,
        c.id AS courseId, c.title AS courseTitle
      FROM assessments q
      JOIN enrollments e ON e.course_id = q.course_id AND e.student_id = ?
      JOIN courses c ON c.id = q.course_id
      LEFT JOIN assessment_attempts att ON att.assessment_id = q.id AND att.student_id = ?
      WHERE q.published = 1 AND att.id IS NULL
      ORDER BY q.due_date ASC NULLS LAST
    `).all(studentId, studentId) as Array<{
      id: number;
      type: string;
      title: string;
      dueDate: string | null;
      maxPoints: number;
      courseId: number;
      courseTitle: string;
    }>;

    const upcomingDeadlines = [...upcomingAssignments, ...upcomingAssessments].sort((a, b) => {
      if (!a.dueDate) return 1;
      if (!b.dueDate) return -1;
      return a.dueDate.localeCompare(b.dueDate);
    });

    const gradedAssignments = db.prepare(`
      SELECT s.id, 'assignment' AS type, a.title, c.title AS courseTitle,
        s.score, a.max_points AS maxScore, s.feedback, s.graded_at AS gradedAt
      FROM assignment_submissions s
      JOIN assignments a ON a.id = s.assignment_id
      JOIN courses c ON c.id = a.course_id
      WHERE s.student_id = ? AND s.status = 'graded'
      ORDER BY s.graded_at DESC
      LIMIT 5
    `).all(studentId) as Array<{
      id: number;
      type: string;
      title: string;
      courseTitle: string;
      score: number;
      maxScore: number;
      feedback: string;
      gradedAt: string;
    }>;

    const gradedAssessments = db.prepare(`
      SELECT att.id, 'assessment' AS type, q.title, c.title AS courseTitle,
        att.score, att.max_score AS maxScore, att.feedback, att.graded_at AS gradedAt
      FROM assessment_attempts att
      JOIN assessments q ON q.id = att.assessment_id
      JOIN courses c ON c.id = q.course_id
      WHERE att.student_id = ? AND att.status = 'graded'
      ORDER BY att.graded_at DESC
      LIMIT 5
    `).all(studentId) as Array<{
      id: number;
      type: string;
      title: string;
      courseTitle: string;
      score: number;
      maxScore: number;
      feedback: string;
      gradedAt: string;
    }>;

    const recentGrades = [...gradedAssignments, ...gradedAssessments]
      .sort((a, b) => (b.gradedAt ?? '').localeCompare(a.gradedAt ?? ''))
      .slice(0, 6);

    res.json({
      kpis: {
        enrolledCount: enrolledCourses.length,
        inProgressCount: enrolledCourses.filter((c) => c.status === 'in_progress').length,
        completedCount: enrolledCourses.filter((c) => c.status === 'completed').length,
        averageGrade,
      },
      enrolledCourses,
      upcomingDeadlines,
      recentGrades,
    });
  });

  router.get('/courses', (req, res) => {
    const studentId = req.user!.id;
    const statusFilter = typeof req.query['status'] === 'string' ? req.query['status'].trim() : 'all';

    let filterSql = '';
    const params: unknown[] = [studentId];
    if (statusFilter === 'in_progress' || statusFilter === 'completed') {
      filterSql = 'AND e.status = ?';
      params.push(statusFilter);
    }

    const rows = db.prepare(`
      SELECT c.id, c.title, c.slug, c.description, c.level, c.duration_weeks AS durationWeeks,
        c.thumbnail_url AS thumbnailUrl, cat.name AS categoryName, u.name AS instructorName,
        e.progress, e.status, e.enrolled_at AS enrolledAt, e.completed_at AS completedAt
      FROM enrollments e
      JOIN courses c ON c.id = e.course_id
      LEFT JOIN categories cat ON cat.id = c.category_id
      JOIN users u ON u.id = c.instructor_id
      WHERE e.student_id = ? ${filterSql}
      ORDER BY e.enrolled_at DESC
    `).all(...params) as Array<{ id: number } & Record<string, unknown>>;

    res.json({
      courses: rows.map((r) => ({
        ...r,
        averageGrade: computeCourseAverageGrade(studentId, r.id),
      })),
    });
  });

  router.post('/courses/:courseId/enroll', (req, res) => {
    const courseId = parseId(req.params['courseId'], 'courseId');
    const studentId = req.user!.id;

    const course = db
      .prepare("SELECT id, title FROM courses WHERE id = ? AND status = 'published' AND published = 1")
      .get(courseId) as { id: number; title: string } | undefined;

    if (!course) {
      throw new AppError(404, 'COURSE_NOT_FOUND', 'Published course not found.');
    }

    const existing = db
      .prepare('SELECT student_id, course_id, progress, status, enrolled_at FROM enrollments WHERE student_id = ? AND course_id = ?')
      .get(studentId, courseId);

    if (existing) {
      throw new AppError(409, 'ALREADY_ENROLLED', 'You are already enrolled in this course.');
    }

    db.prepare(`
      INSERT INTO enrollments (student_id, course_id, progress, status)
      VALUES (?, ?, 0, 'in_progress')
    `).run(studentId, courseId);

    const enrollment = db
      .prepare('SELECT student_id AS studentId, course_id AS courseId, progress, status, enrolled_at AS enrolledAt FROM enrollments WHERE student_id = ? AND course_id = ?')
      .get(studentId, courseId);

    res.status(201).json({ enrollment });
  });

  router.get('/courses/:courseId/learning', (req, res) => {
    const courseId = parseId(req.params['courseId'], 'courseId');
    const studentId = req.user!.id;
    const enrollment = assertEnrolled(studentId, courseId);

    const course = db.prepare(`
      SELECT c.id, c.title, c.slug, c.description, c.level, c.duration_weeks AS durationWeeks,
        u.name AS instructorName, cat.name AS categoryName
      FROM courses c
      JOIN users u ON u.id = c.instructor_id
      LEFT JOIN categories cat ON cat.id = c.category_id
      WHERE c.id = ?
    `).get(courseId);

    if (!course) throw new AppError(404, 'COURSE_NOT_FOUND', 'Course not found.');

    const modules = db.prepare(`
      SELECT id, course_id AS courseId, title, description, position
      FROM modules WHERE course_id = ? ORDER BY position ASC, id ASC
    `).all(courseId) as Array<{ id: number; courseId: number; title: string; description: string; position: number }>;

    const lessons = db.prepare(`
      SELECT l.id, l.course_id AS courseId, l.module_id AS moduleId, l.title,
        l.material_type AS materialType, l.content, l.media_url AS mediaUrl,
        l.duration_minutes AS durationMinutes, l.position,
        COALESCE(lp.completed, 0) AS completed
      FROM lessons l
      LEFT JOIN lesson_progress lp ON lp.lesson_id = l.id AND lp.student_id = ?
      WHERE l.course_id = ?
      ORDER BY l.position ASC, l.id ASC
    `).all(studentId, courseId) as Array<{
      id: number;
      courseId: number;
      moduleId: number | null;
      title: string;
      materialType: string;
      content: string;
      mediaUrl: string;
      durationMinutes: number;
      position: number;
      completed: number;
    }>;

    const attachments = db.prepare(`
      SELECT la.id, la.lesson_id AS lessonId, la.file_name AS fileName, la.file_url AS fileUrl,
        la.file_size_bytes AS fileSizeBytes, la.mime_type AS mimeType
      FROM lesson_attachments la
      JOIN lessons l ON l.id = la.lesson_id
      WHERE l.course_id = ?
      ORDER BY la.id ASC
    `).all(courseId) as Array<{ lessonId: number } & Record<string, unknown>>;

    const enrichedLessons = lessons.map((l) => ({
      ...l,
      completed: Boolean(l.completed),
      attachments: attachments.filter((a) => a.lessonId === l.id),
    }));

    const assignments = db.prepare(`
      SELECT a.id, a.module_id AS moduleId, a.title, a.instructions, a.due_date AS dueDate,
        a.max_points AS maxPoints, a.allowed_file_types AS allowedFileTypes,
        s.id AS submissionId, s.status AS submissionStatus, s.score AS submissionScore
      FROM assignments a
      LEFT JOIN assignment_submissions s ON s.assignment_id = a.id AND s.student_id = ?
      WHERE a.course_id = ?
      ORDER BY a.id ASC
    `).all(studentId, courseId);

    const assessments = db.prepare(`
      SELECT q.id, q.module_id AS moduleId, q.title, q.description, q.time_limit_minutes AS timeLimitMinutes,
        q.passing_score AS passingScore, q.due_date AS dueDate,
        (SELECT att.status FROM assessment_attempts att WHERE att.assessment_id = q.id AND att.student_id = ? ORDER BY att.id DESC LIMIT 1) AS latestStatus,
        (SELECT att.score FROM assessment_attempts att WHERE att.assessment_id = q.id AND att.student_id = ? ORDER BY att.id DESC LIMIT 1) AS latestScore,
        (SELECT att.max_score FROM assessment_attempts att WHERE att.assessment_id = q.id AND att.student_id = ? ORDER BY att.id DESC LIMIT 1) AS latestMaxScore
      FROM assessments q
      WHERE q.course_id = ? AND q.published = 1
      ORDER BY q.id ASC
    `).all(studentId, studentId, studentId, courseId);

    const completedLessons = enrichedLessons.filter((l) => l.completed).length;

    res.json({
      course,
      enrollment: {
        progress: enrollment.progress,
        status: enrollment.status,
        completedLessons,
        totalLessons: enrichedLessons.length,
        enrolledAt: enrollment.enrolled_at,
        completedAt: enrollment.completed_at,
      },
      modules: modules.map((m) => ({
        ...m,
        lessons: enrichedLessons.filter((l) => l.moduleId === m.id),
      })),
      ungroupedLessons: enrichedLessons.filter((l) => l.moduleId === null),
      assignments,
      assessments,
    });
  });

  router.post('/lessons/:lessonId/complete', (req, res) => {
    const lessonId = parseId(req.params['lessonId'], 'lessonId');
    const parsed = completeLessonSchema.parse(req.body ?? {});
    const studentId = req.user!.id;

    const lesson = db.prepare('SELECT id, course_id FROM lessons WHERE id = ?').get(lessonId) as
      | { id: number; course_id: number }
      | undefined;

    if (!lesson) throw new AppError(404, 'LESSON_NOT_FOUND', 'Lesson not found.');
    assertEnrolled(studentId, lesson.course_id);

    if (parsed.completed) {
      db.prepare(`
        INSERT INTO lesson_progress (student_id, lesson_id, completed, completed_at)
        VALUES (?, ?, 1, CURRENT_TIMESTAMP)
        ON CONFLICT(student_id, lesson_id) DO UPDATE SET completed = 1, completed_at = CURRENT_TIMESTAMP
      `).run(studentId, lessonId);
    } else {
      db.prepare('DELETE FROM lesson_progress WHERE student_id = ? AND lesson_id = ?').run(studentId, lessonId);
    }

    const totalLessons = (db.prepare('SELECT COUNT(*) AS count FROM lessons WHERE course_id = ?').get(lesson.course_id) as { count: number }).count;
    const completedLessons = (db.prepare(`
      SELECT COUNT(*) AS count
      FROM lesson_progress lp
      JOIN lessons l ON l.id = lp.lesson_id
      WHERE lp.student_id = ? AND l.course_id = ? AND lp.completed = 1
    `).get(studentId, lesson.course_id) as { count: number }).count;

    const progress = totalLessons > 0 ? Math.round((completedLessons / totalLessons) * 100) : 0;
    const status = progress === 100 ? 'completed' : 'in_progress';

    db.prepare(`
      UPDATE enrollments
      SET progress = ?, status = ?, completed_at = CASE WHEN ? = 'completed' THEN COALESCE(completed_at, CURRENT_TIMESTAMP) ELSE NULL END
      WHERE student_id = ? AND course_id = ?
    `).run(progress, status, status, studentId, lesson.course_id);

    res.json({
      lessonId,
      courseId: lesson.course_id,
      completed: parsed.completed,
      completedLessons,
      totalLessons,
      courseProgress: progress,
      enrollmentStatus: status,
    });
  });

  router.get('/assignments', (req, res) => {
    const studentId = req.user!.id;
    const assignments = db.prepare(`
      SELECT a.id, a.course_id AS courseId, c.title AS courseTitle, a.module_id AS moduleId,
        a.title, a.instructions, a.due_date AS dueDate, a.max_points AS maxPoints,
        a.allowed_file_types AS allowedFileTypes,
        s.id AS submissionId, s.status AS submissionStatus, s.score, s.feedback,
        s.file_name AS fileName, s.file_url AS fileUrl, s.submitted_at AS submittedAt, s.graded_at AS gradedAt
      FROM assignments a
      JOIN enrollments e ON e.course_id = a.course_id AND e.student_id = ?
      JOIN courses c ON c.id = a.course_id
      LEFT JOIN assignment_submissions s ON s.assignment_id = a.id AND s.student_id = ?
      ORDER BY a.due_date ASC NULLS LAST, a.id DESC
    `).all(studentId, studentId);

    res.json({ assignments });
  });

  router.get('/assignments/:assignmentId', (req, res) => {
    const assignmentId = parseId(req.params['assignmentId'], 'assignmentId');
    const studentId = req.user!.id;

    const assignment = db.prepare(`
      SELECT a.id, a.course_id AS courseId, c.title AS courseTitle, a.module_id AS moduleId,
        a.title, a.instructions, a.due_date AS dueDate, a.max_points AS maxPoints,
        a.allowed_file_types AS allowedFileTypes, a.created_at AS createdAt
      FROM assignments a
      JOIN courses c ON c.id = a.course_id
      WHERE a.id = ?
    `).get(assignmentId) as { courseId: number } & Record<string, unknown> | undefined;

    if (!assignment) throw new AppError(404, 'ASSIGNMENT_NOT_FOUND', 'Assignment not found.');
    assertEnrolled(studentId, assignment.courseId);

    const submission = db.prepare(`
      SELECT id, assignment_id AS assignmentId, student_id AS studentId,
        submission_text AS submissionText, file_name AS fileName, file_url AS fileUrl,
        status, score, feedback, submitted_at AS submittedAt, graded_at AS gradedAt
      FROM assignment_submissions
      WHERE assignment_id = ? AND student_id = ?
    `).get(assignmentId, studentId) ?? null;

    res.json({ assignment, submission });
  });

  router.post(
    '/assignments/:assignmentId/submit',
    uploadMiddleware.single('file'),
    (req, res) => {
      const assignmentId = parseId(req.params['assignmentId'], 'assignmentId');
      const studentId = req.user!.id;

      const assignment = db.prepare('SELECT id, course_id FROM assignments WHERE id = ?').get(assignmentId) as
        | { id: number; course_id: number }
        | undefined;
      if (!assignment) throw new AppError(404, 'ASSIGNMENT_NOT_FOUND', 'Assignment not found.');
      assertEnrolled(studentId, assignment.course_id);

      const bodyObj = (req.body ?? {}) as Record<string, unknown>;
      const submissionText = typeof bodyObj['submissionText'] === 'string' ? bodyObj['submissionText'].trim() : '';
      const fileName = req.file?.originalname ?? (typeof bodyObj['fileName'] === 'string' ? bodyObj['fileName'].trim() : '');
      const fileUrl = req.file ? `/uploads/${req.file.filename}` : (typeof bodyObj['fileUrl'] === 'string' ? bodyObj['fileUrl'].trim() : '');

      if (!submissionText && !fileName && !fileUrl) {
        throw new AppError(400, 'VALIDATION_ERROR', 'Provide submissionText or upload a file.');
      }

      db.prepare(`
        INSERT INTO assignment_submissions (assignment_id, student_id, submission_text, file_name, file_url, status, score, feedback, graded_by, graded_at)
        VALUES (?, ?, ?, ?, ?, 'submitted', NULL, '', NULL, NULL)
        ON CONFLICT(assignment_id, student_id) DO UPDATE SET
          submission_text = excluded.submission_text,
          file_name = excluded.file_name,
          file_url = excluded.file_url,
          status = 'submitted',
          score = NULL,
          feedback = '',
          graded_by = NULL,
          graded_at = NULL,
          submitted_at = CURRENT_TIMESTAMP
      `).run(assignmentId, studentId, submissionText, fileName, fileUrl);

      const submission = db.prepare(`
        SELECT id, assignment_id AS assignmentId, student_id AS studentId,
          submission_text AS submissionText, file_name AS fileName, file_url AS fileUrl,
          status, score, feedback, submitted_at AS submittedAt, graded_at AS gradedAt
        FROM assignment_submissions
        WHERE assignment_id = ? AND student_id = ?
      `).get(assignmentId, studentId);

      res.status(201).json({ submission });
    },
  );

  router.get('/assessments', (req, res) => {
    const studentId = req.user!.id;
    const assessments = db.prepare(`
      SELECT q.id, q.course_id AS courseId, c.title AS courseTitle, q.module_id AS moduleId,
        q.title, q.description, q.time_limit_minutes AS timeLimitMinutes, q.passing_score AS passingScore,
        q.due_date AS dueDate,
        (SELECT COUNT(*) FROM assessment_questions aq WHERE aq.assessment_id = q.id) AS questionCount,
        (SELECT COALESCE(SUM(points), 0) FROM assessment_questions aq WHERE aq.assessment_id = q.id) AS totalPoints,
        (SELECT att.status FROM assessment_attempts att WHERE att.assessment_id = q.id AND att.student_id = ? ORDER BY att.id DESC LIMIT 1) AS latestStatus,
        (SELECT att.score FROM assessment_attempts att WHERE att.assessment_id = q.id AND att.student_id = ? ORDER BY att.id DESC LIMIT 1) AS latestScore,
        (SELECT att.max_score FROM assessment_attempts att WHERE att.assessment_id = q.id AND att.student_id = ? ORDER BY att.id DESC LIMIT 1) AS latestMaxScore
      FROM assessments q
      JOIN enrollments e ON e.course_id = q.course_id AND e.student_id = ?
      JOIN courses c ON c.id = q.course_id
      WHERE q.published = 1
      ORDER BY q.due_date ASC NULLS LAST, q.id DESC
    `).all(studentId, studentId, studentId, studentId);

    res.json({ assessments });
  });

  router.get('/assessments/:assessmentId', (req, res) => {
    const assessmentId = parseId(req.params['assessmentId'], 'assessmentId');
    const studentId = req.user!.id;

    const assessment = db.prepare(`
      SELECT q.id, q.course_id AS courseId, c.title AS courseTitle, q.module_id AS moduleId,
        q.title, q.description, q.time_limit_minutes AS timeLimitMinutes, q.passing_score AS passingScore,
        q.due_date AS dueDate, q.published
      FROM assessments q
      JOIN courses c ON c.id = q.course_id
      WHERE q.id = ? AND q.published = 1
    `).get(assessmentId) as { courseId: number } & Record<string, unknown> | undefined;

    if (!assessment) throw new AppError(404, 'ASSESSMENT_NOT_FOUND', 'Assessment not found.');
    assertEnrolled(studentId, assessment.courseId);

    const questions = db.prepare(`
      SELECT id, prompt, question_type AS questionType, options_json AS optionsJson, points, position
      FROM assessment_questions
      WHERE assessment_id = ?
      ORDER BY position ASC, id ASC
    `).all(assessmentId) as Array<{
      id: number;
      prompt: string;
      questionType: string;
      optionsJson: string;
      points: number;
      position: number;
    }>;

    const attempts = db.prepare(`
      SELECT id, score, max_score AS maxScore, status, feedback, started_at AS startedAt,
        submitted_at AS submittedAt, graded_at AS gradedAt
      FROM assessment_attempts
      WHERE assessment_id = ? AND student_id = ?
      ORDER BY id DESC
    `).all(assessmentId, studentId);

    res.json({
      assessment,
      questions: questions.map((q) => ({
        id: q.id,
        prompt: q.prompt,
        questionType: q.questionType,
        options: JSON.parse(q.optionsJson) as string[],
        points: q.points,
        position: q.position,
      })),
      attempts,
    });
  });

  router.post('/assessments/:assessmentId/submit', (req, res) => {
    const assessmentId = parseId(req.params['assessmentId'], 'assessmentId');
    const parsed = submitAssessmentSchema.parse(req.body);
    const studentId = req.user!.id;

    const assessment = db.prepare(`
      SELECT id, course_id AS courseId, passing_score AS passingScore
      FROM assessments WHERE id = ? AND published = 1
    `).get(assessmentId) as { id: number; courseId: number; passingScore: number } | undefined;

    if (!assessment) throw new AppError(404, 'ASSESSMENT_NOT_FOUND', 'Assessment not found.');
    assertEnrolled(studentId, assessment.courseId);

    const questions = db.prepare(`
      SELECT id, prompt, question_type AS questionType, correct_answer AS correctAnswer, points
      FROM assessment_questions
      WHERE assessment_id = ?
      ORDER BY position ASC, id ASC
    `).all(assessmentId) as Array<{
      id: number;
      prompt: string;
      questionType: 'mcq' | 'true_false' | 'short_answer';
      correctAnswer: string;
      points: number;
    }>;

    let score = 0;
    let maxScore = 0;
    let hasManualQuestion = false;

    const breakdown = questions.map((q) => {
      maxScore += q.points;
      const submitted = (parsed.answers[String(q.id)] ?? '').trim();
      if (q.questionType === 'short_answer') {
        hasManualQuestion = true;
        return {
          questionId: q.id,
          prompt: q.prompt,
          submittedAnswer: submitted,
          isCorrect: null as boolean | null,
          pointsEarned: null as number | null,
          maxPoints: q.points,
        };
      }
      const isCorrect =
        submitted.length > 0 &&
        submitted.toLowerCase() === q.correctAnswer.trim().toLowerCase();
      const earned = isCorrect ? q.points : 0;
      score += earned;
      return {
        questionId: q.id,
        prompt: q.prompt,
        submittedAnswer: submitted,
        isCorrect,
        pointsEarned: earned,
        maxPoints: q.points,
      };
    });

    const attemptStatus = hasManualQuestion ? 'submitted' : 'graded';
    const percentage = maxScore > 0 ? Math.round((score / maxScore) * 100) : 0;
    const passed = !hasManualQuestion && percentage >= assessment.passingScore;

    const result = db.prepare(`
      INSERT INTO assessment_attempts (assessment_id, student_id, answers_json, score, max_score, status, feedback, submitted_at, graded_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CASE WHEN ? = 'graded' THEN CURRENT_TIMESTAMP ELSE NULL END)
    `).run(
      assessmentId,
      studentId,
      JSON.stringify(parsed.answers),
      hasManualQuestion ? null : score,
      maxScore,
      attemptStatus,
      hasManualQuestion ? 'Awaiting instructor review for short-answer questions.' : (passed ? 'Passed assessment.' : 'Score below passing threshold.'),
      attemptStatus,
    );

    const attempt = db.prepare(`
      SELECT id, assessment_id AS assessmentId, student_id AS studentId, score, max_score AS maxScore,
        status, feedback, started_at AS startedAt, submitted_at AS submittedAt, graded_at AS gradedAt
      FROM assessment_attempts
      WHERE id = ?
    `).get(Number(result.lastInsertRowid));

    res.status(201).json({
      attempt,
      percentage: hasManualQuestion ? null : percentage,
      passed: hasManualQuestion ? null : passed,
      breakdown,
    });
  });

  router.get('/grades', (req, res) => {
    const studentId = req.user!.id;

    const enrolledCourses = db.prepare(`
      SELECT c.id AS courseId, c.title AS courseTitle, e.progress, e.status
      FROM enrollments e
      JOIN courses c ON c.id = e.course_id
      WHERE e.student_id = ?
      ORDER BY c.title ASC
    `).all(studentId) as Array<{
      courseId: number;
      courseTitle: string;
      progress: number;
      status: string;
    }>;

    const courses = enrolledCourses.map((c) => {
      const assignments = db.prepare(`
        SELECT a.id AS assignmentId, a.title, a.max_points AS maxPoints,
          s.status, s.score, s.feedback, s.graded_at AS gradedAt
        FROM assignments a
        LEFT JOIN assignment_submissions s ON s.assignment_id = a.id AND s.student_id = ?
        WHERE a.course_id = ?
        ORDER BY a.id ASC
      `).all(studentId, c.courseId);

      const assessments = db.prepare(`
        SELECT q.id AS assessmentId, q.title,
          att.status, att.score, att.max_score AS maxScore, att.feedback, att.graded_at AS gradedAt
        FROM assessments q
        LEFT JOIN assessment_attempts att ON att.id = (
          SELECT id FROM assessment_attempts WHERE assessment_id = q.id AND student_id = ? ORDER BY id DESC LIMIT 1
        )
        WHERE q.course_id = ? AND q.published = 1
        ORDER BY q.id ASC
      `).all(studentId, c.courseId);

      return {
        ...c,
        courseAverage: computeCourseAverageGrade(studentId, c.courseId),
        assignments,
        assessments,
      };
    });

    const gradedAverages = courses
      .map((c) => c.courseAverage)
      .filter((v): v is number => v !== null);
    const overallAverage = gradedAverages.length
      ? Number((gradedAverages.reduce((a, b) => a + b, 0) / gradedAverages.length).toFixed(1))
      : null;

    res.json({ overallAverage, courses });
  });

  return router;
}
