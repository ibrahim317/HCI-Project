import { createDatabase, initializeSchema } from './database';

const database = createDatabase();
initializeSchema(database);
database.close();
console.log('SQLite database initialized.');
