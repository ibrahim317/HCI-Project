import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../app';
import { createDatabase, initializeSchema } from '../db/database';
import { seedDatabase } from '../db/seed';

describe('Auth API routes', () => {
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

  it('registers a student or instructor as pending and rejects admin registration', async () => {
    const res = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Ali Hassan',
        username: 'ali.hassan',
        email: 'ali.hassan@student.edu',
        password: 'Password123!',
        role: 'student',
      }),
    });
    expect(res.status).toBe(201);
    const body = await res.json();
    expect(body.user.status).toBe('pending');
    expect(body.user.role).toBe('student');
    expect(body.user.password_hash).toBeUndefined();

    const adminAttempt = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: 'badadmin',
        email: 'bad@learnsphere.edu',
        password: 'Password123!',
        role: 'admin',
      }),
    });
    expect(adminAttempt.status).toBe(400);
  });

  it('rejects duplicate registrations with 409', async () => {
    const res = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: 'sarah.ahmed',
        email: 'sarah.ahmed@student.edu',
        password: 'Password123!',
        role: 'student',
      }),
    });
    expect(res.status).toBe(409);
  });

  it('prevents pending users from logging in and issues JWT for active users', async () => {
    const pendingLogin = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        identifier: 'mariam.adel@student.edu',
        password: 'Student123!',
      }),
    });
    expect(pendingLogin.status).toBe(403);
    const pendingBody = await pendingLogin.json();
    expect(pendingBody.error.code).toBe('ACCOUNT_PENDING');

    const activeLogin = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        identifier: 'sarah.ahmed',
        password: 'Student123!',
      }),
    });
    expect(activeLogin.status).toBe(200);
    const loginBody = await activeLogin.json();
    expect(typeof loginBody.token).toBe('string');
    expect(loginBody.user.role).toBe('student');

    // Fetch and update /me
    const meRes = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Authorization: `Bearer ${loginBody.token}` },
    });
    expect(meRes.status).toBe(200);
    const meBody = await meRes.json();
    expect(meBody.user.email).toBe('sarah.ahmed@student.edu');

    const patchRes = await fetch(`${baseUrl}/api/auth/me`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${loginBody.token}`,
      },
      body: JSON.stringify({ name: 'Sarah A.', bio: 'Updated HCI student bio' }),
    });
    expect(patchRes.status).toBe(200);
    const patchBody = await patchRes.json();
    expect(patchBody.user.name).toBe('Sarah A.');
  });

  it('allows changing password and rejects invalid old password', async () => {
    const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier: 'sarah.ahmed@student.edu', password: 'Student123!' }),
    });
    const { token } = await loginRes.json();

    const badChange = await fetch(`${baseUrl}/api/auth/change-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ currentPassword: 'Wrong', newPassword: 'NewPassword123!' }),
    });
    expect(badChange.status).toBe(400);

    const goodChange = await fetch(`${baseUrl}/api/auth/change-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ currentPassword: 'Student123!', newPassword: 'NewPassword123!' }),
    });
    expect(goodChange.status).toBe(200);

    const reLogin = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier: 'sarah.ahmed@student.edu', password: 'NewPassword123!' }),
    });
    expect(reLogin.status).toBe(200);
  });
});
