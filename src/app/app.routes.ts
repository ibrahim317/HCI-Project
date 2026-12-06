import { Routes } from '@angular/router';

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
    path: 'students',
    loadComponent: () =>
      import('./spaces/students/students.page').then(
        ({ StudentsPage }) => StudentsPage,
      ),
  },
  {
    path: 'instructors',
    loadComponent: () =>
      import('./spaces/instructors/instructors.page').then(
        ({ InstructorsPage }) => InstructorsPage,
      ),
  },
  {
    path: 'admins',
    loadComponent: () =>
      import('./spaces/admins/admins.page').then(({ AdminsPage }) => AdminsPage),
  },
  { path: '**', redirectTo: '' },
];
