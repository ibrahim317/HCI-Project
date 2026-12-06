import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    title: 'HCI Learning',
    loadComponent: () =>
      import('./home.page').then(({ HomePage }) => HomePage),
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
