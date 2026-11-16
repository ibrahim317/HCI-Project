import { afterEach, describe, expect, it } from 'vitest';
import { createDatabase } from './database';

const databases: ReturnType<typeof createDatabase>[] = [];

afterEach(() => {
  for (const database of databases.splice(0)) database.close();
});

describe('SQLite database', () => {
  it('enables foreign keys and creates the e-learning schema', async () => {
    const database = createDatabase(':memory:');
    databases.push(database);
    const schema = await import('node:fs/promises').then((fs) =>
      fs.readFile(new URL('./schema.sql', import.meta.url), 'utf8'),
    );
    database.exec(schema);

    expect(database.pragma('foreign_keys', { simple: true })).toBe(1);
    expect(database.prepare(
      "SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'enrollments'",
    ).get()).toEqual({ name: 'enrollments' });
  });
});
