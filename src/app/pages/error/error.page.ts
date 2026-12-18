import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { BreadcrumbComponent } from '../../shared/components/breadcrumb/breadcrumb.component';

@Component({
  selector: 'app-error-page',
  standalone: true,
  imports: [RouterLink, BreadcrumbComponent],
  template: `
    <app-breadcrumb [items]="[{ label: 'Homepage', link: '/' }, { label: 'Error' }]" />

    <section class="error-section">
      <div class="learnsphere-container error-inner">
        <h1>Error</h1>

        <div class="illustration-wrap">
          <img
            src="/assets/error-404.svg"
            alt="Page not found illustration"
            width="1283"
            height="786"
          />
        </div>

        <p class="error-copy">
          The page you are looking for could not be found or has been moved.
        </p>

        <div class="error-actions">
          <a routerLink="/" class="btn-primary">Back To Homepage</a>
          <a routerLink="/courses" class="btn-outline">Browse Courses</a>
        </div>
      </div>
    </section>
  `,
  styles: `
    .error-section {
      padding: 60px 0 40px;
    }

    .error-inner {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 32px;
    }

    .error-inner h1 {
      align-self: flex-start;
      font-size: 36px;
    }

    .illustration-wrap {
      width: 100%;
      max-width: 960px;
    }

    .illustration-wrap img {
      width: 100%;
      height: auto;
      display: block;
    }

    .error-copy {
      color: var(--dark-gray);
      font-size: 18px;
      text-align: center;
    }

    .error-actions {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 16px;
      flex-wrap: wrap;
    }
  `,
})
export class ErrorPage {}
