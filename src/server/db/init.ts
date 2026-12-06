import { readFileSync } from 'node:fs';
import { createDatabase } from './database';

const database = createDatabase();
database.exec(readFileSync(new URL('./schema.sql', import.meta.url), 'utf8'));
database.close();
console.log('SQLite database initialized.');
