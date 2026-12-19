import { Component, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { Category, HomePayload } from './core/models/lms.models';
import { AuthService } from './core/services/auth.service';
import { CatalogService } from './core/services/catalog.service';
import { CourseCardComponent } from './shared/components/course-card/course-card.component';

@Component({
  selector: 'app-home-page',
  standalone: true,
  imports: [RouterLink, CourseCardComponent],
  templateUrl: './home.page.html',
  styleUrl: './home.page.css',
})
export class HomePage implements OnInit {
  private readonly catalog = inject(CatalogService);
  readonly auth = inject(AuthService);

  readonly data = signal<HomePayload | null>(null);
  readonly loading = signal(true);
  readonly errorMessage = signal('');

  ngOnInit(): void {
    this.catalog.getHome().subscribe({
      next: (payload) => {
        this.data.set(payload);
        this.loading.set(false);
      },
      error: () => {
        this.errorMessage.set('Could not reach the API server. Start it with "npm run dev:api".');
        this.loading.set(false);
      },
    });
  }

  iconClass(cat: Category): string {
    switch (cat.icon) {
      case 'palette':
        return 'pi-palette';
      case 'web-development':
        return 'pi-code';
      case 'community':
        return 'pi-comments';
      case 'finance':
        return 'pi-chart-line';
      default:
        return 'pi-book';
    }
  }
}
