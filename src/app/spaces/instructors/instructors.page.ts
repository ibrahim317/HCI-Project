import { Component } from '@angular/core';
import { CardModule } from 'primeng/card';

@Component({
  imports: [CardModule],
  template: `
    <section class="page-heading">
      <p class="eyebrow">Instructor space</p>
      <h1>Teach with confidence</h1>
      <p>Create courses and guide your learners.</p>
    </section>
    <p-card header="Course studio">
      <p>Drafts, published courses, and learner feedback will appear here.</p>
    </p-card>
  `,
})
export class InstructorsPage {}
