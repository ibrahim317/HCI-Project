import { afterEach, describe, expect, it } from 'vitest';
import { createDatabase, initializeSchema } from './database';
import { seedDatabase } from './seed';

const databases: ReturnType<typeof createDatabase>[] = [];

afterEach(() => {
  for (const database of databases.splice(0)) database.close();
});

describe('SQLite database', () => {
  it('enables foreign keys and creates the full e-learning schema', () => {
    const database = createDatabase(':memory:');
    databases.push(database);
    initializeSchema(database);

    expect(database.pragma('foreign_keys', { simple: true })).toBe(1);

    const expectedTables = [
      'users',
      'categories',
      'courses',
      'modules',
      'lessons',
      'lesson_attachments',
      'enrollments',
      'lesson_progress',
      'assignments',
      'assignment_submissions',
      'assessments',
      'assessment_questions',
      'assessment_attempts',
      'course_reviews',
      'course_discussions'
    ];

    for (const table of expectedTables) {
      expect(
        database.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = ?").get(table),
      ).toEqual({ name: table });
    }
  });

  it('seeds sample LMS data idempotently', () => {
    const database = createDatabase(':memory:');
    databases.push(database);
    initializeSchema(database);

    seedDatabase(database);
    seedDatabase(database);

    const userCount = (database.prepare('SELECT COUNT(*) AS count FROM users').get() as { count: number }).count;
    const courseCount = (database.prepare('SELECT COUNT(*) AS count FROM courses').get() as { count: number }).count;
    expect(userCount).toBe(8);
    expect(courseCount).toBe(6);
  });
});
