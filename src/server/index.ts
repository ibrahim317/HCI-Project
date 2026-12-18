import { createApp } from './app';
import { createDatabase, initializeSchema } from './db/database';
import { seedDatabase } from './db/seed';

const port = Number(process.env['PORT'] ?? 3000);
const database = createDatabase();
initializeSchema(database);

if (process.env['AUTO_SEED'] !== 'false') {
  seedDatabase(database);
}

const app = createApp(database);
const server = app.listen(port, () => {
  console.log(`LearnSphere LMS API listening on http://localhost:${port}`);
  console.log(`Swagger UI available at http://localhost:${port}/api/docs`);
});

process.on('SIGINT', () => {
  server.close(() => {
    database.close();
    process.exit(0);
  });
});

process.on('SIGTERM', () => {
  server.close(() => {
    database.close();
    process.exit(0);
  });
});
