import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../app';
import { createDatabase, initializeSchema } from '../db/database';
import { seedDatabase } from '../db/seed';

describe('Student Space API routes', () => {
  let db: ReturnType<typeof createDatabase>;
  let server: Server;
  let baseUrl: string;
  let uploadDir: string;

  beforeEach(async () => {
    uploadDir = mkdtempSync(join(tmpdir(), 'learnsphere-uploads-'));
    process.env['UPLOAD_DIR'] = uploadDir;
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
    rmSync(uploadDir, { recursive: true, force: true });
    delete process.env['UPLOAD_DIR'];
  });

  async function loginAs(identifier: string, password: string): Promise<string> {
    const res = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier, password }),
    });
    return (await res.json()).token;
  }

  it('serves student dashboard KPIs, deadlines, and recent grades', async () => {
    const token = await loginAs('sarah.ahmed@student.edu', 'Student123!');
    const res = await fetch(`${baseUrl}/api/students/dashboard`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.kpis.enrolledCount).toBe(3);
    expect(data.kpis.completedCount).toBe(1);
    expect(data.upcomingDeadlines.length).toBeGreaterThanOrEqual(1);
    expect(data.recentGrades.length).toBeGreaterThanOrEqual(2);
  });

  it('enrolls in a published course, accesses learning workspace, and recalculates progress', async () => {
    const token = await loginAs('omar.khaled@student.edu', 'Student123!');

    // Not enrolled in course 1 yet
    const blocked = await fetch(`${baseUrl}/api/students/courses/1/learning`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(blocked.status).toBe(403);

    // Self-enroll in course 3 (Angular, which has 1 lesson)
    const enrollRes = await fetch(`${baseUrl}/api/students/courses/3/enroll`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(enrollRes.status).toBe(201);

    const learningRes = await fetch(`${baseUrl}/api/students/courses/3/learning`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(learningRes.status).toBe(200);
    const learning = await learningRes.json();
    const lessonId = learning.modules[0].lessons[0].id;

    // Mark the single lesson complete -> progress becomes 100 & completed
    const completeRes = await fetch(`${baseUrl}/api/students/lessons/${lessonId}/complete`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ completed: true }),
    });
    expect(completeRes.status).toBe(200);
    const completeData = await completeRes.json();
    expect(completeData.courseProgress).toBe(100);
    expect(completeData.enrollmentStatus).toBe('completed');
  });

  it('submits assignment via multipart file upload and auto-grades assessment', async () => {
    const token = await loginAs('sarah.ahmed@student.edu', 'Student123!');

    // Submit assignment 1 with multipart file
    const form = new FormData();
    form.append('submissionText', 'Updated submission with Figma screenshots');
    form.append('file', new Blob(['%PDF-1.4 dummy'], { type: 'application/pdf' }), 'deliverable.pdf');

    const submitRes = await fetch(`${baseUrl}/api/students/assignments/1/submit`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: form,
    });
    expect(submitRes.status).toBe(201);
    const submitData = await submitRes.json();
    expect(submitData.submission.fileName).toBe('deliverable.pdf');
    expect(submitData.submission.fileUrl).toMatch(/^\/uploads\//);

    // Fetch assessment 1 (must NOT expose correct_answer)
    const quizRes = await fetch(`${baseUrl}/api/students/assessments/1`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(quizRes.status).toBe(200);
    const quiz = await quizRes.json();
    expect(quiz.questions.length).toBe(2);
    expect(quiz.questions[0].correctAnswer).toBeUndefined();
    expect(quiz.questions[0].correct_answer).toBeUndefined();

    // Submit answers (both correct -> 10 / 10)
    const answers = {
      [String(quiz.questions[0].id)]: 'Hierarchical module accordion with completion state & progress bar',
      [String(quiz.questions[1].id)]: 'False',
    };
    const attemptRes = await fetch(`${baseUrl}/api/students/assessments/1/submit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ answers }),
    });
    expect(attemptRes.status).toBe(201);
    const attemptData = await attemptRes.json();
    expect(attemptData.attempt.score).toBe(10);
    expect(attemptData.attempt.maxScore).toBe(10);
    expect(attemptData.passed).toBe(true);

    // Check grades endpoint
    const gradesRes = await fetch(`${baseUrl}/api/students/grades`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(gradesRes.status).toBe(200);
    const grades = await gradesRes.json();
    expect(grades.overallAverage).toBeGreaterThan(0);
  });
});
