import type Database from 'better-sqlite3';
import cors from 'cors';
import express, { type Express } from 'express';
import { errorHandler } from './middleware/error-handler';
import { getUploadDir } from './middleware/upload';
import { createAdminsRouter } from './routes/admins.routes';
import { createAuthRouter } from './routes/auth.routes';
import { createCatalogRouter } from './routes/catalog.routes';
import { createInstructorsRouter } from './routes/instructors.routes';
import { createStudentsRouter } from './routes/students.routes';

export function createApp(db: Database.Database): Express {
  const app = express();

  app.use(cors());
  app.use(express.json({ limit: '5mb' }));
  app.use(express.urlencoded({ extended: true }));
  app.use('/uploads', express.static(getUploadDir()));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'edupress-lms-api', timestamp: new Date().toISOString() });
  });

  app.use('/api/auth', createAuthRouter(db));
  app.use('/api', createCatalogRouter(db));
  app.use('/api/students', createStudentsRouter(db));
  app.use('/api/instructors', createInstructorsRouter(db));
  app.use('/api/admins', createAdminsRouter(db));

  app.use(errorHandler);
  return app;
}
