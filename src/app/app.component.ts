import { Component } from '@angular/core';
import { RouterLink, RouterOutlet } from '@angular/router';
import { ButtonModule } from 'primeng/button';

@Component({
  selector: 'app-root',
  imports: [RouterLink, RouterOutlet, ButtonModule],
  template: `
    <header class="site-header">
      <a routerLink="/" class="brand">HCI Learning</a>
      <nav aria-label="Learning spaces">
        <a routerLink="/students">Students</a>
        <a routerLink="/instructors">Instructors</a>
        <a routerLink="/admins">Admins</a>
      </nav>
    </header>
    <main><router-outlet /></main>
  `,
})
export class AppComponent {}
