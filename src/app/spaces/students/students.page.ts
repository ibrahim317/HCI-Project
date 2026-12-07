import { DatePipe } from '@angular/common';
import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import type {
  ApiErrorResponse,
  StudentDashboardPayload,
  StudentGradesPayload,
} from '../../core/models/lms.models';
import { GradeLetterPipe } from '../../core/pipes/grade-letter.pipe';
import { AuthService } from '../../core/services/auth.service';
import { CatalogService } from '../../core/services/catalog.service';
import { StudentService } from '../../core/services/student.service';
import { BreadcrumbComponent } from '../../shared/components/breadcrumb/breadcrumb.component';

type DashboardTab = 'all' | 'in_progress' | 'completed' | 'grades';

@Component({
  selector: 'app-students-page',
  standalone: true,
  imports: [RouterLink, DatePipe, BreadcrumbComponent, GradeLetterPipe],
  template: `
    <app-breadcrumb [items]="[{ label: 'Homepage', link: '/' }, { label: 'Student Dashboard' }]" />

    <section class="dashboard-section">
      <div class="edupress-container">
        @if (!auth.isAuthenticated()) {
          <div class="gate-card card-surface">
            <h2>Sign in to access your Student Dashboard</h2>
            <p>View your enrolled courses, completion progress, grades, and upcoming deadlines.</p>
            <a routerLink="/auth" class="btn-primary">Login / Register</a>
          </div>
        } @else if (auth.user()?.role === 'instructor') {
          <div class="gate-card card-surface">
            <h2>Signed in as Instructor</h2>
            <p>Your account is registered as an instructor. Switch to a student account or visit the Instructor Space.</p>
            <div class="gate-actions">
              <a routerLink="/instructors" class="btn-primary">Go to Instructor Space</a>
              <a routerLink="/courses" class="btn-outline">Browse Courses</a>
            </div>
          </div>
        } @else if (loading()) {
          <div class="gate-card card-surface">Loading your dashboard...</div>
        } @else if (errorMessage()) {
          <div class="gate-card card-surface">
            <h2>Unable to load dashboard</h2>
            <p>{{ errorMessage() }}</p>
            <button type="button" class="btn-primary" (click)="loadDashboard()">Retry</button>
          </div>
        } @else if (dashboard(); as data) {
          <!-- Welcome Header -->
          <div class="welcome-header">
            <div>
              <h1>Welcome back, {{ auth.user()?.name }}</h1>
              <p>Track your enrolled courses, grades, and upcoming deadlines.</p>
            </div>
            <div class="header-cta">
              <a routerLink="/students/work" class="btn-outline">Assignments &amp; Quizzes</a>
              <a routerLink="/courses" class="btn-primary">Browse Courses</a>
            </div>
          </div>

          <!-- KPI Row -->
          <div class="kpi-grid">
            <article class="kpi-card card-surface">
              <div class="kpi-top">
                <span class="kpi-label">Enrolled Courses</span>
                <span class="kpi-icon"><i class="pi pi-book" aria-hidden="true"></i></span>
              </div>
              <strong class="kpi-value">{{ data.kpis.enrolledCount }}</strong>
              <span class="kpi-sub">{{ data.kpis.inProgressCount }} active this semester</span>
            </article>

            <article class="kpi-card card-surface">
              <div class="kpi-top">
                <span class="kpi-label">In Progress</span>
                <span class="kpi-icon blue"><i class="pi pi-clock" aria-hidden="true"></i></span>
              </div>
              <strong class="kpi-value">{{ data.kpis.inProgressCount }}</strong>
              <span class="kpi-sub">{{ avgCompletion() }}% avg. completion</span>
            </article>

            <article class="kpi-card card-surface">
              <div class="kpi-top">
                <span class="kpi-label">Completed Courses</span>
                <span class="kpi-icon green"><i class="pi pi-check-circle" aria-hidden="true"></i></span>
              </div>
              <strong class="kpi-value">{{ data.kpis.completedCount }}</strong>
              <span class="kpi-sub">{{ data.kpis.completedCount }} certificates earned</span>
            </article>

            <article class="kpi-card card-surface">
              <div class="kpi-top">
                <span class="kpi-label">Overall GPA / Grade</span>
                <span class="kpi-icon orange"><i class="pi pi-star-fill" aria-hidden="true"></i></span>
              </div>
              <strong class="kpi-value">
                {{ data.kpis.averageGrade !== null ? data.kpis.averageGrade + '%' : '—' }}
              </strong>
              <span class="kpi-sub">
                Letter Grade: {{ data.kpis.averageGrade | gradeLetter }}
              </span>
            </article>
          </div>
        }
      </div>
    </section>
  `,
  styles: `
    .dashboard-section {
      padding: 50px 0 60px;
    }

    .gate-card {
      padding: 48px 32px;
      text-align: center;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 16px;
      color: var(--dark-gray);
    }

    .gate-actions {
      display: flex;
      gap: 14px;
      flex-wrap: wrap;
      justify-content: center;
    }

    .welcome-header {
      display: flex;
      align-items: flex-end;
      justify-content: space-between;
      gap: 20px;
      flex-wrap: wrap;
      margin-bottom: 32px;
    }

    .welcome-header h1 {
      font-size: 36px;
    }

    .welcome-header p {
      margin-top: 8px;
      color: var(--dark-gray);
      font-size: 18px;
    }

    .header-cta {
      display: flex;
      align-items: center;
      gap: 12px;
      flex-wrap: wrap;
    }

    .kpi-grid {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 24px;
      margin-bottom: 36px;
    }

    .kpi-card {
      padding: 24px;
      display: flex;
      flex-direction: column;
      gap: 10px;
    }

    .kpi-top {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
    }

    .kpi-label {
      color: var(--dark-gray);
      font-size: 16px;
      font-weight: 500;
    }

    .kpi-icon {
      width: 38px;
      height: 38px;
      border-radius: 10px;
      background: #fff2ea;
      color: var(--primary);
      display: inline-flex;
      align-items: center;
      justify-content: center;
      font-size: 16px;
    }

    .kpi-icon.blue {
      background: #eef6ff;
      color: var(--blue);
    }

    .kpi-icon.green {
      background: #f0fbe9;
      color: var(--green);
    }

    .kpi-icon.orange {
      background: #fff9eb;
      color: var(--orange);
    }

    .kpi-value {
      font-family: var(--font-heading);
      font-size: 34px;
      line-height: 1.1;
      color: var(--black);
    }

    .kpi-sub {
      color: var(--grey);
      font-size: 14px;
    }

    @media (max-width: 1024px) {
      .kpi-grid {
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }
    }

    @media (max-width: 600px) {
      .kpi-grid {
        grid-template-columns: 1fr;
      }
    }
  `,
})
export class StudentsPage implements OnInit {
  readonly auth = inject(AuthService);
  private readonly studentService = inject(StudentService);
  private readonly catalog = inject(CatalogService);

  readonly loading = signal(true);
  readonly errorMessage = signal('');
  readonly dashboard = signal<StudentDashboardPayload | null>(null);
  readonly gradesPayload = signal<StudentGradesPayload | null>(null);
  readonly gradesLoading = signal(false);
  readonly activeTab = signal<DashboardTab>('all');

  readonly avgCompletion = computed(() => {
    const courses = this.dashboard()?.enrolledCourses ?? [];
    if (courses.length === 0) return 0;
    const total = courses.reduce((sum, c) => sum + c.progress, 0);
    return Math.round(total / courses.length);
  });

  readonly filteredCourses = computed(() => {
    const courses = this.dashboard()?.enrolledCourses ?? [];
    const tab = this.activeTab();
    if (tab === 'in_progress') return courses.filter((c) => c.status === 'in_progress');
    if (tab === 'completed') return courses.filter((c) => c.status === 'completed');
    return courses;
  });

  ngOnInit(): void {
    if (this.auth.isAuthenticated() && this.auth.user()?.role !== 'instructor') {
      this.loadDashboard();
    } else {
      this.loading.set(false);
    }
  }

  loadDashboard(): void {
    this.loading.set(true);
    this.errorMessage.set('');
    this.studentService.getDashboard().subscribe({
      next: (res) => {
        this.dashboard.set(res);
        this.loading.set(false);
      },
      error: (err: { error?: ApiErrorResponse }) => {
        this.loading.set(false);
        this.errorMessage.set(
          err?.error?.error?.message ?? 'Could not fetch student dashboard data.',
        );
      },
    });
  }

  selectTab(tab: DashboardTab): void {
    this.activeTab.set(tab);
    if (tab === 'grades' && !this.gradesPayload() && !this.gradesLoading()) {
      this.gradesLoading.set(true);
      this.studentService.getGrades().subscribe({
        next: (res) => {
          this.gradesPayload.set(res);
          this.gradesLoading.set(false);
        },
        error: () => {
          this.gradesLoading.set(false);
        },
      });
    }
  }

  getCourseCover(course: { id: number; thumbnailUrl: string }): string {
    return this.catalog.getCourseCover(course);
  }
}
