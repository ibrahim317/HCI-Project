import { Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';

@Component({
  selector: 'app-footer',
  standalone: true,
  imports: [RouterLink, RouterLinkActive],
  template: `
    <footer class="edu-footer">
      <div class="learnsphere-container footer-grid">
        <div class="footer-brand">
          <a routerLink="/" class="brand-lockup">
            <img src="/assets/logo.svg" alt="LearnSphere logo" width="39" height="30" />
            <span>LearnSphere</span>
          </a>
          <p>
            A unified online Learning Management System connecting students, instructors, and
            administrators with interactive materials, assessments, and real-time progress tracking.
          </p>
        </div>

        <div class="footer-col">
          <h4>GET HELP</h4>
          <ul>
            <li>
              <a
                routerLink="/courses"
                routerLinkActive="is-highlight"
                [routerLinkActiveOptions]="exactMatch"
              >
                Browse Courses
              </a>
            </li>
            @if (!auth.isAuthenticated()) {
              <li>
                <a
                  routerLink="/login"
                  routerLinkActive="is-highlight"
                  [routerLinkActiveOptions]="exactMatch"
                >
                  Login
                </a>
              </li>
              <li>
                <a
                  routerLink="/register"
                  routerLinkActive="is-highlight"
                  [routerLinkActiveOptions]="exactMatch"
                >
                  Register
                </a>
              </li>
            }
            <li>
              <a
                routerLink="/error"
                routerLinkActive="is-highlight"
                [routerLinkActiveOptions]="exactMatch"
              >
                Help &amp; 404 Demo
              </a>
            </li>
          </ul>
        </div>

        <div class="footer-col">
          <h4>PROGRAMS</h4>
          <ul>
            <li>
              <a
                routerLink="/courses"
                [queryParams]="{ category: 'art-design' }"
                routerLinkActive="is-highlight"
                [routerLinkActiveOptions]="exactMatch"
              >
                Art &amp; Design
              </a>
            </li>
            <li>
              <a
                routerLink="/courses"
                [queryParams]="{ category: 'development' }"
                routerLinkActive="is-highlight"
                [routerLinkActiveOptions]="exactMatch"
              >
                Development
              </a>
            </li>
            <li>
              <a
                routerLink="/courses"
                [queryParams]="{ category: 'communication' }"
                routerLinkActive="is-highlight"
                [routerLinkActiveOptions]="exactMatch"
              >
                Communication
              </a>
            </li>
            <li>
              <a
                routerLink="/courses"
                [queryParams]="{ category: 'finance' }"
                routerLinkActive="is-highlight"
                [routerLinkActiveOptions]="exactMatch"
              >
                Finance
              </a>
            </li>
          </ul>
        </div>

        <div class="footer-col">
          <h4>CONTACT US</h4>
          <p class="contact-line">Address: 480 Innovation Way, Austin, TX 78701</p>
          <p class="contact-line">Tel: +1 (512) 555-0194</p>
          <p class="contact-line">Mail: hello&#64;learnsphere.edu</p>
          <div class="social-row" aria-label="Social links">
            <a href="javascript:void(0)" aria-label="Facebook"><i class="pi pi-facebook"></i></a>
            <a href="javascript:void(0)" aria-label="Twitter"><i class="pi pi-twitter"></i></a>
            <a href="javascript:void(0)" aria-label="Instagram"><i class="pi pi-instagram"></i></a>
            <a href="javascript:void(0)" aria-label="YouTube"><i class="pi pi-youtube"></i></a>
          </div>
        </div>
      </div>

      <button
        type="button"
        class="scroll-top-btn"
        aria-label="Scroll to top"
        (click)="scrollToTop()"
      >
        <i class="pi pi-arrow-up"></i>
      </button>
    </footer>
  `,
  styles: `
    .edu-footer {
      position: relative;
      background: var(--white-grey);
      padding: 80px 0 64px;
      margin-top: 60px;
    }

    .footer-grid {
      display: grid;
      grid-template-columns: 1.5fr 0.8fr 0.9fr 1.2fr;
      gap: 40px;
    }

    .brand-lockup {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      font-family: var(--font-heading);
      font-weight: 700;
      font-size: 28px;
      color: var(--black);
      margin-bottom: 20px;
    }

    .footer-brand p {
      color: var(--dark-gray);
      font-size: 16px;
      line-height: 1.6;
      max-width: 360px;
    }

    .footer-col h4 {
      font-size: 20px;
      text-transform: uppercase;
      margin-bottom: 22px;
    }

    .footer-col ul {
      list-style: none;
      margin: 0;
      padding: 0;
      display: flex;
      flex-direction: column;
      gap: 12px;
    }

    .footer-col a {
      color: var(--dark-gray);
      font-size: 16px;
      font-weight: 500;
      transition: color 0.2s ease;
    }

    .footer-col a:hover,
    .footer-col a.is-highlight {
      color: var(--primary);
    }

    .contact-line {
      color: var(--dark-gray);
      font-size: 16px;
      margin-bottom: 10px;
    }

    .social-row {
      display: flex;
      align-items: center;
      gap: 14px;
      margin-top: 14px;
    }

    .social-row a {
      color: var(--dark-gray);
      font-size: 18px;
    }

    .social-row a:hover {
      color: var(--primary);
    }

    .scroll-top-btn {
      position: fixed;
      right: 24px;
      bottom: 24px;
      z-index: 40;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 48px;
      height: 48px;
      border-radius: 50%;
      border: none;
      background: var(--black);
      color: var(--white);
      cursor: pointer;
      box-shadow: var(--shadow);
      transition: background-color 0.2s ease;
    }

    .scroll-top-btn:hover {
      background: var(--primary);
    }

    @media (max-width: 960px) {
      .footer-grid {
        grid-template-columns: 1fr 1fr;
      }
    }

    @media (max-width: 600px) {
      .footer-grid {
        grid-template-columns: 1fr;
      }
    }
  `,
})
export class FooterComponent {
  readonly auth = inject(AuthService);
  readonly exactMatch = {
    paths: 'exact',
    queryParams: 'exact',
    matrixParams: 'ignored',
    fragment: 'ignored',
  } as const;

  scrollToTop(): void {
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }
}
