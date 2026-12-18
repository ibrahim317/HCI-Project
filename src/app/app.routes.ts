import { Routes } from '@angular/router';
import { guestGuard, roleGuard } from './core/guards/role.guard';

export const routes: Routes = [
  {
    path: '',
    title: 'LearnSphere — Home',
    loadComponent: () =>
      import('./home.page').then(({ HomePage }) => HomePage),
  },
  {
    path: 'courses',
    title: 'LearnSphere — Courses',
    loadComponent: () =>
      import('./pages/courses/course-listing.page').then(
        ({ CourseListingPage }) => CourseListingPage,
      ),
  },
  {
    path: 'courses/:courseId',
    title: 'LearnSphere — Course Details',
    loadComponent: () =>
      import('./pages/courses/course-single.page').then(
        ({ CourseSinglePage }) => CourseSinglePage,
      ),
  },
  {
    path: 'login',
    title: 'LearnSphere — Login',
    canActivate: [guestGuard],
    loadComponent: () =>
      import('./pages/auth/login.page').then(({ LoginPage }) => LoginPage),
  },
  {
    path: 'register',
    title: 'LearnSphere — Register',
    canActivate: [guestGuard],
    loadComponent: () =>
      import('./pages/auth/register.page').then(({ RegisterPage }) => RegisterPage),
  },
  { path: 'auth', redirectTo: 'login', pathMatch: 'full' },
  {
    path: 'error',
    title: 'LearnSphere — Error',
    loadComponent: () =>
      import('./pages/error/error.page').then(({ ErrorPage }) => ErrorPage),
  },
  {
    path: 'students',
    title: 'LearnSphere — Student Dashboard',
    canActivate: [roleGuard('student')],
    loadComponent: () =>
      import('./spaces/students/students.page').then(
        ({ StudentsPage }) => StudentsPage,
      ),
  },
  {
    path: 'students/courses/:courseId',
    title: 'LearnSphere — Course Learning',
    canActivate: [roleGuard('student')],
    loadComponent: () =>
      import('./spaces/students/course-learning.page').then(
        ({ CourseLearningPage }) => CourseLearningPage,
      ),
  },
  {
    path: 'students/work',
    title: 'LearnSphere — Assignment & Assessment',
    canActivate: [roleGuard('student')],
    loadComponent: () =>
      import('./spaces/students/assignment-assessment.page').then(
        ({ AssignmentAssessmentPage }) => AssignmentAssessmentPage,
      ),
  },
  {
    path: 'instructors',
    title: 'LearnSphere — Instructor Dashboard',
    canActivate: [roleGuard('instructor')],
    data: { initialTab: 'overview' },
    loadComponent: () =>
      import('./spaces/instructors/instructors.page').then(
        ({ InstructorsPage }) => InstructorsPage,
      ),
  },
  {
    path: 'instructors/grading',
    title: 'LearnSphere — Grading & Student Progress',
    canActivate: [roleGuard('instructor')],
    data: { initialTab: 'grading' },
    loadComponent: () =>
      import('./spaces/instructors/instructors.page').then(
        ({ InstructorsPage }) => InstructorsPage,
      ),
  },
  {
    path: 'admins',
    title: 'LearnSphere — Admin Dashboard',
    canActivate: [roleGuard('admin')],
    loadComponent: () =>
      import('./spaces/admins/admins.page').then(({ AdminsPage }) => AdminsPage),
  },
  {
    path: 'admins/courses/new',
    title: 'LearnSphere — Create Course',
    canActivate: [roleGuard('admin')],
    loadComponent: () =>
      import('./spaces/admins/admin-course-editor.page').then(
        ({ AdminCourseEditorPage }) => AdminCourseEditorPage,
      ),
  },
  {
    path: 'admins/courses/:courseId/edit',
    title: 'LearnSphere — Edit Course & Content',
    canActivate: [roleGuard('admin')],
    loadComponent: () =>
      import('./spaces/admins/admin-course-editor.page').then(
        ({ AdminCourseEditorPage }) => AdminCourseEditorPage,
      ),
  },
  {
    path: '**',
    title: 'LearnSphere — Page Not Found',
    loadComponent: () =>
      import('./pages/error/error.page').then(({ ErrorPage }) => ErrorPage),
  },
];
