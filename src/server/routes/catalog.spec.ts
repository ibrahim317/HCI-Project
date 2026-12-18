import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../app';
import { createDatabase, initializeSchema } from '../db/database';
import { seedDatabase } from '../db/seed';

describe('Public Catalog, Reviews & Discussions API routes', () => {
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
    const body = await res.json();
    return body.token;
  }

  it('serves /api/home and /api/categories with published counts', async () => {
    const homeRes = await fetch(`${baseUrl}/api/home`);
    expect(homeRes.status).toBe(200);
    const home = await homeRes.json();
    expect(home.stats.totalCourses).toBe(4);
    expect(home.featuredCourses.length).toBe(4);
    expect(home.categories.length).toBe(4);

    const catRes = await fetch(`${baseUrl}/api/categories`);
    expect(catRes.status).toBe(200);
    const cats = await catRes.json();
    expect(cats.categories.length).toBe(4);
  });

  it('filters, searches, and paginates published courses only', async () => {
    const allRes = await fetch(`${baseUrl}/api/courses`);
    expect(allRes.status).toBe(200);
    const all = await allRes.json();
    expect(all.items.length).toBe(4);
    expect(all.items.every((c: { status: string }) => c.status === 'published')).toBe(true);

    const searchRes = await fetch(`${baseUrl}/api/courses?search=LearnPress&category=development`);
    expect(searchRes.status).toBe(200);
    const searched = await searchRes.json();
    expect(searched.items.length).toBe(1);
    expect(searched.items[0].title).toContain('LearnPress');

    const freeRes = await fetch(`${baseUrl}/api/courses?price=free`);
    expect(freeRes.status).toBe(200);
    const freeBody = await freeRes.json();
    expect(freeBody.items.every((c: { price: number }) => c.price <= 0)).toBe(true);

    const paidRes = await fetch(`${baseUrl}/api/courses?price=paid&minRating=4`);
    expect(paidRes.status).toBe(200);
    const paidBody = await paidRes.json();
    expect(
      paidBody.items.every(
        (c: { price: number; averageRating: number }) => c.price > 0 && c.averageRating >= 4,
      ),
    ).toBe(true);
  });

  it('returns course details with curriculum and enrollment state', async () => {
    const detailRes = await fetch(`${baseUrl}/api/courses/1`);
    expect(detailRes.status).toBe(200);
    const detail = await detailRes.json();
    expect(detail.curriculum.length).toBe(2);
    expect(detail.isEnrolled).toBe(false);

    const token = await loginAs('sarah.ahmed@student.edu', 'Student123!');
    const authedDetail = await fetch(`${baseUrl}/api/courses/1`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(authedDetail.status).toBe(200);
    const authedBody = await authedDetail.json();
    expect(authedBody.isEnrolled).toBe(true);

    // Draft course (id 5) should not be exposed in public catalog
    const draftRes = await fetch(`${baseUrl}/api/courses/5`);
    expect(draftRes.status).toBe(404);
  });

  it('enforces enrollment for reviews and supports course discussions', async () => {
    const token = await loginAs('omar.khaled@student.edu', 'Student123!');

    // Omar is enrolled in course 2, not course 1
    const unenrolledReview = await fetch(`${baseUrl}/api/courses/1/reviews`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ rating: 5, comment: 'Trying without enrollment' }),
    });
    expect(unenrolledReview.status).toBe(403);

    const enrolledReview = await fetch(`${baseUrl}/api/courses/2/reviews`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ rating: 5, comment: 'Updated review!' }),
    });
    expect(enrolledReview.status).toBe(201);

    const postDisc = await fetch(`${baseUrl}/api/courses/2/discussions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ content: 'When is Lab 4 due?' }),
    });
    expect(postDisc.status).toBe(201);

    const listDisc = await fetch(`${baseUrl}/api/courses/2/discussions`);
    expect(listDisc.status).toBe(200);
    const discBody = await listDisc.json();
    const posted = discBody.discussions.find((d: { content: string }) => d.content === 'When is Lab 4 due?');
    expect(posted).toBeTruthy();

    // Another student cannot edit or delete Omar's comment
    const sarahToken = await loginAs('sarah.ahmed@student.edu', 'Student123!');
    const forbiddenEdit = await fetch(`${baseUrl}/api/courses/2/discussions/${posted.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${sarahToken}` },
      body: JSON.stringify({ content: 'Hijacked comment' }),
    });
    expect(forbiddenEdit.status).toBe(403);

    // Owner can edit and delete their own comment
    const editRes = await fetch(`${baseUrl}/api/courses/2/discussions/${posted.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ content: 'Updated: When is Lab 4 due?' }),
    });
    expect(editRes.status).toBe(200);
    const editBody = await editRes.json();
    expect(editBody.discussion.content).toBe('Updated: When is Lab 4 due?');

    const delRes = await fetch(`${baseUrl}/api/courses/2/discussions/${posted.id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(delRes.status).toBe(200);
  });
});
