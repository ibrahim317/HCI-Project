import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../app';
import { createDatabase, initializeSchema } from '../db/database';
import { seedDatabase } from '../db/seed';

describe('Admin Space API routes', () => {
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

  it('blocks non-admin users from admin routes', async () => {
    const stuToken = await loginAs('sarah.ahmed@student.edu', 'Student123!');
    const instToken = await loginAs('mona.hassan@learnsphere.edu', 'Instructor123!');

    const r1 = await fetch(`${baseUrl}/api/admins/dashboard`, {
      headers: { Authorization: `Bearer ${stuToken}` },
    });
    const r2 = await fetch(`${baseUrl}/api/admins/users`, {
      headers: { Authorization: `Bearer ${instToken}` },
    });
    expect(r1.status).toBe(403);
    expect(r2.status).toBe(403);
  });

  it('approves pending user, deactivates/deletes users, and protects self-account', async () => {
    const adminToken = await loginAs('admin@learnsphere.edu', 'Admin123!');

    const dashRes = await fetch(`${baseUrl}/api/admins/dashboard`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    expect(dashRes.status).toBe(200);
    const dash = await dashRes.json();
    expect(dash.kpis.pendingApprovals).toBe(2);

    const pendingRes = await fetch(`${baseUrl}/api/admins/users?status=pending`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    const { users } = await pendingRes.json();
    const mariam = users.find((u: { email: string }) => u.email === 'mariam.adel@student.edu');
    expect(mariam).toBeDefined();

    // Approve Mariam
    const approveRes = await fetch(`${baseUrl}/api/admins/users/${mariam.id}/approve`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    expect(approveRes.status).toBe(200);

    // Mariam can now log in!
    const mariamLogin = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier: 'mariam.adel@student.edu', password: 'Student123!' }),
    });
    expect(mariamLogin.status).toBe(200);

    // Deactivate Mariam
    const deactRes = await fetch(`${baseUrl}/api/admins/users/${mariam.id}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ status: 'deactivated' }),
    });
    expect(deactRes.status).toBe(200);

    // Admin cannot delete self
    const selfDel = await fetch(`${baseUrl}/api/admins/users/1`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    expect(selfDel.status).toBe(400);

    // Delete Mariam
    const delRes = await fetch(`${baseUrl}/api/admins/users/${mariam.id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    expect(delRes.status).toBe(200);
  });

  it('creates, edits, archives, restores courses and assigns students to courses', async () => {
    const adminToken = await loginAs('admin@learnsphere.edu', 'Admin123!');

    const createRes = await fetch(`${baseUrl}/api/admins/courses`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({
        title: 'Admin-Created Course',
        description: 'Managed centrally',
        categoryId: 2,
        instructorId: 2,
        status: 'published',
      }),
    });
    expect(createRes.status).toBe(201);
    const { course } = await createRes.json();

    // Assign multiple students (Sarah=5, Omar=6)
    const assignRes = await fetch(`${baseUrl}/api/admins/enrollments`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ courseId: course.id, studentIds: [5, 6] }),
    });
    expect(assignRes.status).toBe(201);
    const assigned = await assignRes.json();
    expect(assigned.enrollments.length).toBe(2);

    // Remove student 6
    const remRes = await fetch(`${baseUrl}/api/admins/enrollments/${course.id}/6`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    expect(remRes.status).toBe(200);

    // Archive and restore
    const archRes = await fetch(`${baseUrl}/api/admins/courses/${course.id}/archive`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    expect(archRes.status).toBe(200);
    expect((await archRes.json()).course.status).toBe('archived');

    const restRes = await fetch(`${baseUrl}/api/admins/courses/${course.id}/restore`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    expect(restRes.status).toBe(200);
    expect((await restRes.json()).course.status).toBe('published');
  });
});
