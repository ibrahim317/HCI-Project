import { Component } from '@angular/core';
import { CardModule } from 'primeng/card';

@Component({
  imports: [CardModule],
  template: `
    <section class="page-heading">
      <p class="eyebrow">Admin space</p>
      <h1>Manage the platform</h1>
      <p>Keep the learning experience safe and organized.</p>
    </section>
    <p-card header="Administration">
      <p>User management, course moderation, and settings will appear here.</p>
    </p-card>
  `,
})
export class AdminsPage {}
