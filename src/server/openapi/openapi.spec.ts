import { existsSync, readFileSync } from 'node:fs';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import { createApp } from '../app';
import { createDatabase, initializeSchema } from '../db/database';
import { buildCollectionSpec, buildMasterSpec, COLLECTION_NAMES } from './collections';

function collectRefs(node: unknown, refs: string[] = []): string[] {
  if (!node || typeof node !== 'object') return refs;
  if (Array.isArray(node)) {
    for (const item of node) collectRefs(item, refs);
    return refs;
  }
  const obj = node as Record<string, unknown>;
  if (typeof obj['$ref'] === 'string') refs.push(obj['$ref']);
  for (const val of Object.values(obj)) collectRefs(val, refs);
  return refs;
}

describe('Split OpenAPI 3.1.0 collections and Swagger UI', () => {
  let db: ReturnType<typeof createDatabase>;
  let server: Server;
  let baseUrl: string;

  beforeEach(async () => {
    db = createDatabase(':memory:');
    initializeSchema(db);
    const app = createApp(db);
    await new Promise<void>((resolveListen) => {
      server = app.listen(0, () => resolveListen());
    });
    const addr = server.address() as AddressInfo;
    baseUrl = `http://127.0.0.1:${addr.port}`;
  });

  afterEach(async () => {
    await new Promise<void>((resolveClose) => server.close(() => resolveClose()));
    db.close();
  });

  it('validates all 5 split collections and the master spec have valid 3.1.0 structure and resolving $refs', () => {
    const specs = [buildMasterSpec(), ...COLLECTION_NAMES.map((name) => buildCollectionSpec(name))];
    for (const spec of specs) {
      expect(spec.openapi).toBe('3.1.0');
      expect(Object.keys(spec.paths).length).toBeGreaterThan(0);

      const refs = collectRefs(spec.paths);
      for (const ref of refs) {
        expect(ref.startsWith('#/components/schemas/')).toBe(true);
        const schemaName = ref.replace('#/components/schemas/', '');
        expect((spec.components.schemas as Record<string, unknown>)[schemaName]).toBeDefined();
      }
    }
  });

  it('has generated YAML files on disk matching the live /api/openapi endpoints', async () => {
    const masterYamlPath = resolve('openapi/openapi.yaml');
    expect(existsSync(masterYamlPath)).toBe(true);
    const diskMaster = parse(readFileSync(masterYamlPath, 'utf8'));

    const liveMasterRes = await fetch(`${baseUrl}/api/openapi.json`);
    expect(liveMasterRes.status).toBe(200);
    const liveMaster = await liveMasterRes.json();
    expect(diskMaster).toEqual(liveMaster);

    for (const name of COLLECTION_NAMES) {
      const colPath = resolve(`openapi/collections/${name}.openapi.yaml`);
      expect(existsSync(colPath)).toBe(true);
      const diskCol = parse(readFileSync(colPath, 'utf8'));

      const liveColRes = await fetch(`${baseUrl}/api/openapi/${name}.json`);
      expect(liveColRes.status).toBe(200);
      const liveCol = await liveColRes.json();
      expect(diskCol).toEqual(liveCol);
    }

    const unknownRes = await fetch(`${baseUrl}/api/openapi/nonexistent.json`);
    expect(unknownRes.status).toBe(404);

    const docsRes = await fetch(`${baseUrl}/api/docs/`);
    expect(docsRes.status).toBe(200);
    const docsHtml = await docsRes.text();
    expect(docsHtml).toContain('LearnSphere LMS API Docs');
    expect(docsHtml).toContain('swagger-ui');
  });

  it('documents every mounted API route in the master OpenAPI spec', () => {
    const master = buildMasterSpec();
    const documentedPaths = new Set(Object.keys(master.paths));

    const requiredPaths = [
      '/api/health',
      '/api/auth/register',
      '/api/auth/login',
      '/api/auth/logout',
      '/api/auth/me',
      '/api/auth/change-password',
      '/api/home',
      '/api/categories',
      '/api/courses',
      '/api/courses/{courseId}',
      '/api/courses/{courseId}/reviews',
      '/api/courses/{courseId}/discussions',
      '/api/students/dashboard',
      '/api/students/courses',
      '/api/students/courses/{courseId}/enroll',
      '/api/students/courses/{courseId}/learning',
      '/api/students/lessons/{lessonId}/complete',
      '/api/students/assignments',
      '/api/students/assignments/{assignmentId}',
      '/api/students/assignments/{assignmentId}/submit',
      '/api/students/assessments',
      '/api/students/assessments/{assessmentId}',
      '/api/students/assessments/{assessmentId}/submit',
      '/api/students/grades',
      '/api/instructors/dashboard',
      '/api/instructors/courses',
      '/api/instructors/courses/{courseId}',
      '/api/instructors/courses/{courseId}/modules',
      '/api/instructors/modules/{moduleId}',
      '/api/instructors/courses/{courseId}/lessons',
      '/api/instructors/lessons/{lessonId}',
      '/api/instructors/lessons/{lessonId}/attachments',
      '/api/instructors/attachments/{attachmentId}',
      '/api/instructors/courses/{courseId}/assignments',
      '/api/instructors/assignments/{assignmentId}',
      '/api/instructors/courses/{courseId}/assessments',
      '/api/instructors/assessments/{assessmentId}',
      '/api/instructors/submissions',
      '/api/instructors/submissions/assignments/{submissionId}/grade',
      '/api/instructors/submissions/assessments/{attemptId}/grade',
      '/api/instructors/courses/{courseId}/progress',
      '/api/admins/dashboard',
      '/api/admins/users',
      '/api/admins/users/{userId}/approve',
      '/api/admins/users/{userId}/status',
      '/api/admins/users/{userId}',
      '/api/admins/courses',
      '/api/admins/courses/{courseId}',
      '/api/admins/courses/{courseId}/archive',
      '/api/admins/courses/{courseId}/restore',
      '/api/admins/enrollments',
      '/api/admins/enrollments/{courseId}/{studentId}',
    ];

    for (const p of requiredPaths) {
      expect(documentedPaths.has(p)).toBe(true);
    }
  });
});
