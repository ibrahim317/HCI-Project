import { Routes } from '@angular/router';
import { roleGuard } from './core/guards/role.guard';

export const routes: Routes = [
  {
    path: '',
    title: 'EduPress — Home',
    loadComponent: () =>
      import('./home.page').then(({ HomePage }) => HomePage),
  },
  {
    path: 'courses',
    title: 'EduPress — Courses',
    loadComponent: () =>
      import('./pages/courses/course-listing.page').then(
        ({ CourseListingPage }) => CourseListingPage,
      ),
  },
  {
    path: 'courses/:courseId',
    title: 'EduPress — Course Details',
    loadComponent: () =>
      import('./pages/courses/course-single.page').then(
        ({ CourseSinglePage }) => CourseSinglePage,
      ),
  },
  {
    path: 'auth',
    title: 'EduPress — Login / Register',
    loadComponent: () =>
      import('./pages/auth/auth.page').then(({ AuthPage }) => AuthPage),
  },
  { path: 'login', redirectTo: 'auth', pathMatch: 'full' },
  { path: 'register', redirectTo: 'auth', pathMatch: 'full' },
  {
    path: 'error',
    title: 'EduPress — Error',
    loadComponent: () =>
      import('./pages/error/error.page').then(({ ErrorPage }) => ErrorPage),
  },
  {
    path: 'students',
    title: 'EduPress — Student Dashboard',
    canActivate: [roleGuard('student', 'admin')],
    loadComponent: () =>
      import('./spaces/students/students.page').then(
        ({ StudentsPage }) => StudentsPage,
      ),
  },
  {
    path: 'students/courses/:courseId',
    title: 'EduPress — Course Learning',
    canActivate: [roleGuard('student', 'admin')],
    loadComponent: () =>
      import('./spaces/students/course-learning.page').then(
        ({ CourseLearningPage }) => CourseLearningPage,
      ),
  },
  {
    path: 'students/work',
    title: 'EduPress — Assignment & Assessment',
    canActivate: [roleGuard('student', 'admin')],
    loadComponent: () =>
      import('./spaces/students/assignment-assessment.page').then(
        ({ AssignmentAssessmentPage }) => AssignmentAssessmentPage,
      ),
  },
  {
    path: 'instructors',
    title: 'EduPress — Instructor Dashboard',
    canActivate: [roleGuard('instructor', 'admin')],
    data: { initialTab: 'overview' },
    loadComponent: () =>
      import('./spaces/instructors/instructors.page').then(
        ({ InstructorsPage }) => InstructorsPage,
      ),
  },
  {
    path: 'instructors/grading',
    title: 'EduPress — Grading & Student Progress',
    canActivate: [roleGuard('instructor', 'admin')],
    data: { initialTab: 'grading' },
    loadComponent: () =>
      import('./spaces/instructors/instructors.page').then(
        ({ InstructorsPage }) => InstructorsPage,
      ),
  },
  {
    path: 'admins',
    title: 'EduPress — Admin Dashboard',
    canActivate: [roleGuard('admin')],
    loadComponent: () =>
      import('./spaces/admins/admins.page').then(({ AdminsPage }) => AdminsPage),
  },
  {
    path: '**',
    title: 'EduPress — Page Not Found',
    loadComponent: () =>
      import('./pages/error/error.page').then(({ ErrorPage }) => ErrorPage),
  },
];
