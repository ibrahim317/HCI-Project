# HCI Project

An e-learning application built with [Analog.js](https://analogjs.org/) and
Angular. The application is split into three independently owned spaces:

- `students` — browse courses, lessons, and learning progress
- `instructors` — create and manage courses
- `admins` — manage users and platform settings

## Requirements

- Node.js 20+
- npm 10+

## Development

```bash
npm install
npm run db:init
npm run dev
```

The application is then available at `http://localhost:5173`. Analog provides
the Vite development server and Angular SSR support.

## Project structure

```text
src/
  app/
    core/          # database-independent models and shared services
    shared/        # reusable UI components
    spaces/
      students/    # student routes and components
      instructors/ # instructor routes and components
      admins/      # administrator routes and components
  server/db/       # SQLite connection and schema
```

SQLite is intentionally kept under `src/server` so database access is never
bundled into browser code. Set `SQLITE_DATABASE_PATH` to use a different
database file (the default is `data/elearning.db`).

## Validation

```bash
npm test
npm run build
```