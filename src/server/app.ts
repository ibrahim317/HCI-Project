import type Database from 'better-sqlite3';
import cors from 'cors';
import express, { type Express } from 'express';
import swaggerUi from 'swagger-ui-express';
import { AppError, errorHandler } from './middleware/error-handler';
import { getUploadDir } from './middleware/upload';
import { buildCollectionSpec, buildMasterSpec, COLLECTION_NAMES, type CollectionName } from './openapi/collections';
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
    res.json({ status: 'ok', service: 'learnsphere-lms-api', timestamp: new Date().toISOString() });
  });

  app.get('/api/openapi.json', (_req, res) => {
    res.json(buildMasterSpec());
  });

  app.get('/api/openapi/:collection.json', (req, res) => {
    const raw = Array.isArray(req.params['collection'])
      ? req.params['collection'][0]
      : req.params['collection'];
    if (!raw || !COLLECTION_NAMES.includes(raw as CollectionName)) {
      throw new AppError(
        404,
        'COLLECTION_NOT_FOUND',
        `Unknown OpenAPI collection '${raw}'. Available: ${COLLECTION_NAMES.join(', ')}`,
      );
    }
    res.json(buildCollectionSpec(raw as CollectionName));
  });

  app.use(
    '/api/docs',
    swaggerUi.serve,
    swaggerUi.setup(undefined, {
      explorer: true,
      customSiteTitle: 'LearnSphere LMS API Docs',
      swaggerOptions: {
        urls: [
          { url: '/api/openapi.json', name: 'All APIs (Master)' },
          { url: '/api/openapi/auth.json', name: 'Auth & Profile' },
          { url: '/api/openapi/catalog.json', name: 'Public Catalog' },
          { url: '/api/openapi/students.json', name: 'Student Space' },
          { url: '/api/openapi/instructors.json', name: 'Instructor Space' },
          { url: '/api/openapi/admins.json', name: 'Admin Space' },
        ],
      },
    }),
  );

  app.use('/api/auth', createAuthRouter(db));
  app.use('/api', createCatalogRouter(db));
  app.use('/api/students', createStudentsRouter(db));
  app.use('/api/instructors', createInstructorsRouter(db));
  app.use('/api/admins', createAdminsRouter(db));

  app.use(errorHandler);
  return app;
}
