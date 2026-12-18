import { Component, inject, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';

@Component({
  selector: 'app-header',
  standalone: true,
  imports: [RouterLink, RouterLinkActive, ReactiveFormsModule],
  template: `
    <header class="edu-header">
      <div class="learnsphere-container header-inner">
        <a routerLink="/" class="brand" aria-label="LearnSphere Home">
          <img src="/assets/logo.svg" alt="LearnSphere logo" width="39" height="30" />
          <span>LearnSphere</span>
        </a>

        <nav class="nav-links" aria-label="Primary navigation">
          <a
            routerLink="/"
            routerLinkActive="is-active"
            [routerLinkActiveOptions]="{ exact: true }"
            class="nav-item"
          >
            Home
          </a>
          <a routerLink="/courses" routerLinkActive="is-active" class="nav-item">Courses</a>
          @if (auth.user()?.role === 'student') {
            <a routerLink="/students" routerLinkActive="is-active" class="nav-item">Students</a>
          }
          @if (auth.user()?.role === 'instructor') {
            <a routerLink="/instructors" routerLinkActive="is-active" class="nav-item">Instructors</a>
          }
          @if (auth.user()?.role === 'admin') {
            <a routerLink="/admins" routerLinkActive="is-active" class="nav-item">Admins</a>
          }
        </nav>

        <div class="header-actions">
          @if (searchOpen()) {
            <form class="quick-search" (submit)="submitSearch($event)">
              <input
                type="search"
                [formControl]="searchControl"
                placeholder="Search courses..."
                aria-label="Search courses"
              />
            </form>
          }

          @if (auth.user(); as currentUser) {
            <a [routerLink]="auth.getDashboardRoute(currentUser.role)" class="user-pill">
              <i class="pi pi-user"></i>
              <span>{{ currentUser.name }}</span>
            </a>
            <button type="button" class="logout-link" (click)="handleLogout()">Logout</button>
          } @else {
            <a routerLink="/login" class="auth-link">Login</a>
            <span class="auth-sep" aria-hidden="true">/</span>
            <a routerLink="/register" class="auth-link">Register</a>
          }

          <button
            type="button"
            class="search-circle"
            [attr.aria-expanded]="searchOpen()"
            aria-label="Toggle course search"
            (click)="toggleSearch()"
          >
            <i class="pi" [class.pi-search]="!searchOpen()" [class.pi-times]="searchOpen()"></i>
          </button>
        </div>
      </div>
    </header>
  `,
  styles: `
    .edu-header {
      position: sticky;
      top: 0;
      z-index: 50;
      background: var(--white);
      border-bottom: 1px solid var(--light-grey);
    }

    .header-inner {
      display: flex;
      align-items: center;
      justify-content: space-between;
      min-height: 72px;
      gap: 16px;
      flex-wrap: wrap;
    }

    .brand {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      font-family: var(--font-heading);
      font-weight: 700;
      font-size: 28px;
      line-height: 1.2;
      color: var(--black);
      flex-shrink: 0;
    }

    .nav-links {
      display: flex;
      align-items: stretch;
      height: 72px;
      overflow-x: auto;
    }

    .nav-item {
      display: inline-flex;
      align-items: center;
      padding: 0 20px;
      font-family: var(--font-heading);
      font-size: 16px;
      font-weight: 600;
      color: var(--black);
      white-space: nowrap;
      transition: background-color 0.2s ease, color 0.2s ease;
    }

    .nav-item:hover {
      color: var(--primary);
    }

    .nav-item.is-active {
      background: var(--white-grey);
      color: var(--primary);
    }

    .header-actions {
      display: flex;
      align-items: center;
      gap: 16px;
      flex-shrink: 0;
    }

    .auth-link,
    .logout-link {
      font-family: var(--font-body);
      font-size: 18px;
      font-weight: 500;
      color: var(--black);
      background: transparent;
      border: none;
      cursor: pointer;
      padding: 0;
      white-space: nowrap;
      transition: color 0.2s ease;
    }

    .auth-link:hover,
    .logout-link:hover {
      color: var(--primary);
    }

    .user-pill {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      padding: 6px 14px;
      border-radius: 20px;
      background: var(--white-grey);
      color: var(--black);
      font-size: 15px;
      font-weight: 500;
    }

    .user-pill i {
      color: var(--primary);
      font-size: 14px;
    }

    .quick-search input {
      width: 210px;
      height: 40px;
      padding: 0 14px;
      border: 1px solid var(--light-grey);
      border-radius: 20px;
      font-size: 15px;
      outline: none;
    }

    .quick-search input:focus {
      border-color: var(--primary);
    }

    .search-circle {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 48px;
      height: 48px;
      border-radius: 24px;
      border: 2px solid var(--primary);
      background: var(--white);
      color: var(--primary);
      cursor: pointer;
      transition: background-color 0.2s ease, color 0.2s ease;
      flex-shrink: 0;
    }

    .search-circle:hover {
      background: var(--primary);
      color: var(--white);
    }

    @media (max-width: 960px) {
      .header-inner {
        padding-block: 10px;
      }

      .nav-links {
        order: 3;
        width: 100%;
        height: 48px;
        border-top: 1px solid var(--light-grey);
      }

      .nav-item {
        padding: 0 14px;
        font-size: 15px;
      }
    }
  `,
})
export class HeaderComponent {
  readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  readonly searchOpen = signal(false);
  readonly searchControl = new FormControl('', { nonNullable: true });

  toggleSearch(): void {
    const next = !this.searchOpen();
    this.searchOpen.set(next);
    if (!next) {
      this.searchControl.setValue('');
    }
  }

  submitSearch(event?: Event): void {
    event?.preventDefault();
    const q = this.searchControl.value.trim();
    this.searchOpen.set(false);
    void this.router.navigate(['/courses'], {
      queryParams: q ? { search: q } : {},
    });
  }

  handleLogout(): void {
    this.auth.logout();
    void this.router.navigate(['/']);
  }
}
