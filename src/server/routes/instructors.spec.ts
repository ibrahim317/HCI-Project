import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../app';
import { createDatabase, initializeSchema } from '../db/database';
import { seedDatabase } from '../db/seed';

describe('Instructor Space API routes', () => {
  let db: ReturnType<typeof createDatabase>;
  let server: Server;
  let baseUrl: string;

  beforeEach(async () => {
    db = createDatabase(':memory:');
    initializeSchema(db);
    seedDatabase(db);
    const app = createApp(db);
    await new Promise<void>((resolve) => {
      server = app.listen(0, () => resolve());
    });
    const addr = server.address() as AddressInfo;
    baseUrl = `http://127.0.0.1:${addr.port}`;
  });

  afterEach(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    db.close();
  });

  async function loginAs(identifier: string, password: string): Promise<string> {
    const res = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier, password }),
    });
    return (await res.json()).token;
  }

  it('rejects students and enforces course ownership between instructors', async () => {
    const studentToken = await loginAs('sarah.ahmed@student.edu', 'Student123!');
    const forbidden = await fetch(`${baseUrl}/api/instructors/dashboard`, {
      headers: { Authorization: `Bearer ${studentToken}` },
    });
    expect(forbidden.status).toBe(403);

    // Dr. Mona owns course 2; Determined-Poitras owns course 1
    const monaToken = await loginAs('mona.hassan@learnsphere.edu', 'Instructor123!');
    const crossOwner = await fetch(`${baseUrl}/api/instructors/courses/1`, {
      headers: { Authorization: `Bearer ${monaToken}` },
    });
    expect(crossOwner.status).toBe(403);
  });

  it('creates course, module, lesson, attachment, assignment, and assessment', async () => {
    const token = await loginAs('mona.hassan@learnsphere.edu', 'Instructor123!');

    const courseRes = await fetch(`${baseUrl}/api/instructors/courses`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        title: 'Design Systems in Practice',
        description: 'End-to-end token architecture',
        categoryId: 1,
        level: 'intermediate',
        durationWeeks: 5,
        price: 59,
        status: 'published',
      }),
    });
    expect(courseRes.status).toBe(201);
    const { course } = await courseRes.json();

    const modRes = await fetch(`${baseUrl}/api/instructors/courses/${course.id}/modules`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ title: 'Module 1: Tokens', description: 'Colors and typography' }),
    });
    expect(modRes.status).toBe(201);
    const { module: mod } = await modRes.json();

    const lessonRes = await fetch(`${baseUrl}/api/instructors/courses/${course.id}/lessons`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        moduleId: mod.id,
        title: 'Color Scales & Contrast',
        materialType: 'video',
        content: 'WCAG AA contrast guidelines',
        durationMinutes: 16,
      }),
    });
    expect(lessonRes.status).toBe(201);
    const { lesson } = await lessonRes.json();

    const attachRes = await fetch(`${baseUrl}/api/instructors/lessons/${lesson.id}/attachments`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        fileName: 'Contrast_Checklist.pdf',
        fileUrl: '/uploads/Contrast_Checklist.pdf',
        fileSizeBytes: 102400,
        mimeType: 'application/pdf',
      }),
    });
    expect(attachRes.status).toBe(201);

    const assignRes = await fetch(`${baseUrl}/api/instructors/courses/${course.id}/assignments`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        moduleId: mod.id,
        title: 'Token Audit Assignment',
        instructions: 'Audit an existing app palette.',
        maxPoints: 25,
      }),
    });
    expect(assignRes.status).toBe(201);

    const quizRes = await fetch(`${baseUrl}/api/instructors/courses/${course.id}/assessments`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        moduleId: mod.id,
        title: 'Tokens Check',
        timeLimitMinutes: 15,
        passingScore: 70,
        questions: [
          {
            prompt: 'What is the minimum WCAG AA contrast ratio for normal text?',
            questionType: 'mcq',
            options: ['2.5:1', '4.5:1', '1.5:1'],
            correctAnswer: '4.5:1',
            points: 5,
          },
        ],
      }),
    });
    expect(quizRes.status).toBe(201);
    const quizBody = await quizRes.json();
    expect(quizBody.assessment.questions.length).toBe(1);
  });

  it('lists pending submissions, grades them with range validation, and monitors progress', async () => {
    const token = await loginAs('mona.hassan@learnsphere.edu', 'Instructor123!');

    const dashRes = await fetch(`${baseUrl}/api/instructors/dashboard`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(dashRes.status).toBe(200);
    const dash = await dashRes.json();
    expect(dash.kpis.pendingGrading).toBeGreaterThanOrEqual(1);

    const queueRes = await fetch(`${baseUrl}/api/instructors/submissions?status=pending`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(queueRes.status).toBe(200);
    const queue = await queueRes.json();
    expect(queue.submissions.length).toBeGreaterThanOrEqual(1);

    const subId = queue.submissions[0].id;
    const tooHigh = await fetch(`${baseUrl}/api/instructors/submissions/assignments/${subId}/grade`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ score: 999, feedback: 'Too high' }),
    });
    expect(tooHigh.status).toBe(400);

    const gradeRes = await fetch(`${baseUrl}/api/instructors/submissions/assignments/${subId}/grade`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ score: 18, feedback: 'Strong wireframe structure!' }),
    });
    expect(gradeRes.status).toBe(200);
    const graded = await gradeRes.json();
    expect(graded.submission.status).toBe('graded');
    expect(graded.submission.score).toBe(18);

    const progressRes = await fetch(`${baseUrl}/api/instructors/courses/2/progress`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(progressRes.status).toBe(200);
    const prog = await progressRes.json();
    expect(prog.totalStudents).toBe(3);
  });
});
