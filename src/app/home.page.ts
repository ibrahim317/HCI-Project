import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CardModule } from 'primeng/card';

@Component({
  imports: [RouterLink, CardModule],
  template: `
    <section class="hero">
      <p class="eyebrow">One platform, three spaces</p>
      <h1>Learn, teach, and grow together.</h1>
      <p>Choose the workspace that matches your role.</p>
    </section>
    <section class="space-grid" aria-label="Learning spaces">
      @for (space of spaces; track space.path) {
        <p-card [header]="space.title">
          <p>{{ space.description }}</p>
          <a [routerLink]="space.path">Enter {{ space.title }} →</a>
        </p-card>
      }
    </section>
  `,
})
export class HomePage {
  readonly spaces = [
    { path: '/students', title: 'Students', description: 'Learn at your own pace and track your progress.' },
    { path: '/instructors', title: 'Instructors', description: 'Build engaging courses and support your learners.' },
    { path: '/admins', title: 'Admins', description: 'Keep users, courses, and platform settings organized.' },
  ];
}
