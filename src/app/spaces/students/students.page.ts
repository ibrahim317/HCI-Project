import { Component } from '@angular/core';
import { CardModule } from 'primeng/card';

@Component({
  imports: [CardModule],
  template: `
    <section class="page-heading">
      <p class="eyebrow">Student space</p>
      <h1>Continue learning</h1>
      <p>Your courses and progress live here.</p>
    </section>
    <p-card header="My courses">
      <p>Enrollments, lessons, and completion progress will appear here.</p>
    </p-card>
  `,
})
export class StudentsPage {}
