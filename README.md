# HCI Project (LearnSphere LMS)

An e-learning management system built with [Analog.js](https://analogjs.org/), Angular, PrimeNG, Express, and SQLite (`better-sqlite3`). The application and backend API are organized around three spaces plus public catalog and auth:

- `students` — enrolled courses, learning materials, lesson progress, assignment submissions, online assessments, and grades
- `instructors` — course creation & materials builder, assignments/assessments authoring, submission grading, and student progress monitoring
- `admins` — user approvals & account management, course management/archiving, and assigning students to courses

## Requirements

- Node.js 20+
- npm 10+

## Development

```bash
npm install
npm run db:init
npm run db:seed
npm run dev:api   # Express API on http://localhost:3000 (Swagger UI at /api/docs)
npm run dev       # Vite + Angular frontend on http://localhost:5173 (proxies /api & /uploads to :3000)
```

### Seeded Demo Accounts

| Role | Email | Password | Status |
|---|---|---|---|
| Admin | `admin@learnsphere.edu` | `Admin123!` | `active` |
| Instructor | `mona.hassan@learnsphere.edu` | `Instructor123!` | `active` |
| Instructor | `poitras@learnsphere.edu` | `Instructor123!` | `active` |
| Student | `sarah.ahmed@student.edu` | `Student123!` | `active` |
| Student | `omar.khaled@student.edu` | `Student123!` | `active` |
| Pending Student | `mariam.adel@student.edu` | `Student123!` | `pending` (requires admin approval) |

## OpenAPI Collections & Swagger UI

When the API server is running, interactive Swagger UI with a collection switcher is available at:

- `http://localhost:3000/api/docs`

Live JSON specs and generated YAML files (`npm run openapi:generate`):

| Collection | Live JSON | Generated YAML |
|---|---|---|
| Master (All APIs) | `/api/openapi.json` | `openapi/openapi.yaml` |
| Auth & Profile | `/api/openapi/auth.json` | `openapi/collections/auth.openapi.yaml` |
| Public Catalog | `/api/openapi/catalog.json` | `openapi/collections/catalog.openapi.yaml` |
| Student Space | `/api/openapi/students.json` | `openapi/collections/students.openapi.yaml` |
| Instructor Space | `/api/openapi/instructors.json` | `openapi/collections/instructors.openapi.yaml` |
| Admin Space | `/api/openapi/admins.json` | `openapi/collections/admins.openapi.yaml` |

## Project structure

```text
openapi/
  openapi.yaml                 # Combined OpenAPI 3.1.0 master spec
  collections/                 # Split standalone OpenAPI 3.1.0 collections per space
src/
  app/
    core/                      # Database-independent models and shared services
    shared/                    # Reusable UI components
    spaces/
      students/                # Student routes and components
      instructors/             # Instructor routes and components
      admins/                  # Administrator routes and components
  server/
    auth/                      # Password hashing & HS256 JWT helpers
    db/                        # SQLite connection, schema.sql, init & seed
    middleware/                # Auth, RBAC, multer uploads, error handler
    openapi/                   # Split OpenAPI definitions & YAML generator
    routes/                    # Auth, catalog, students, instructors, admins routers
```

SQLite is intentionally kept under `src/server` so database access is never bundled into browser code. Set `SQLITE_DATABASE_PATH` to use a different database file (default: `data/elearning.db`) and `UPLOAD_DIR` for uploaded files (default: `uploads`).

## Validation

```bash
npm run openapi:generate
npm test
npm run typecheck:server
npm run build
```
