import { DatePipe } from '@angular/common';
import { Component, computed, inject, OnInit, signal } from '@angular/core';
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import type {
  ApiErrorResponse,
  CourseDetailPayload,
  CourseDiscussion,
  CourseReviewsPayload,
} from '../../core/models/lms.models';
import { CoursePricePipe } from '../../core/pipes/course-price.pipe';
import { DurationWeeksPipe } from '../../core/pipes/duration-weeks.pipe';
import { AuthService } from '../../core/services/auth.service';
import { CatalogService } from '../../core/services/catalog.service';
import { StudentService } from '../../core/services/student.service';
import { BreadcrumbComponent } from '../../shared/components/breadcrumb/breadcrumb.component';

type CourseTab = 'overview' | 'curriculum' | 'instructor' | 'faqs' | 'reviews';

@Component({
  selector: 'app-course-single-page',
  standalone: true,
  imports: [
    RouterLink,
    ReactiveFormsModule,
    DatePipe,
    BreadcrumbComponent,
    CoursePricePipe,
    DurationWeeksPipe,
  ],
  template: `
    <app-breadcrumb
      [items]="[
        { label: 'Homepage', link: '/' },
        { label: 'Courses', link: '/courses' },
        { label: detail()?.course?.title ?? 'Course Details' },
      ]"
    />

    @if (loading()) {
      <section class="state-section">
        <div class="edupress-container">
          <div class="state-card card-surface">Loading course details...</div>
        </div>
      </section>
    } @else if (errorMessage()) {
      <section class="state-section">
        <div class="edupress-container">
          <div class="state-card card-surface error-state">
            <h2>Course Unavailable</h2>
            <p>{{ errorMessage() }}</p>
            <a routerLink="/courses" class="btn-primary">Back to Courses</a>
          </div>
        </div>
      </section>
    } @else if (detail(); as data) {
      <!-- Dark Hero Banner -->
      <section class="course-hero">
        <div class="edupress-container hero-grid">
          <div class="hero-left">
            <div class="hero-top-meta">
              <span class="cat-badge">{{ data.course.categoryName }}</span>
              <span class="by-line">
                by <strong>{{ data.course.instructorName }}</strong>
              </span>
            </div>

            <h1>{{ data.course.title }}</h1>

            <div class="hero-stats">
              <span>
                <i class="pi pi-clock" aria-hidden="true"></i>
                {{ data.course.durationWeeks | durationWeeks }}
              </span>
              <span>
                <i class="pi pi-users" aria-hidden="true"></i>
                {{ data.course.studentCount }} Students
              </span>
              <span class="cap">
                <i class="pi pi-chart-bar" aria-hidden="true"></i>
                {{ data.course.level }}
              </span>
              <span>
                <i class="pi pi-book" aria-hidden="true"></i>
                {{ data.course.lessonCount }} Lessons
              </span>
              <span>
                <i class="pi pi-star-fill" aria-hidden="true"></i>
                {{ data.course.averageRating }} ({{ data.course.reviewCount }} Reviews)
              </span>
            </div>
          </div>

          <!-- Floating Enrollment Card -->
          <aside class="enroll-card card-surface">
            <div class="enroll-cover">
              <img [src]="coverUrl()" [alt]="data.course.title" />
            </div>

            <div class="enroll-body">
              <div class="price-row">
                <span class="price-value" [class.is-free]="data.course.price <= 0">
                  {{ data.course.price | coursePrice }}
                </span>
                @if (data.isEnrolled && data.enrollment) {
                  <span class="enrolled-pill">
                    <i class="pi pi-check-circle" aria-hidden="true"></i>
                    Enrolled ({{ data.enrollment.progress }}%)
                  </span>
                }
              </div>

              @if (enrollError()) {
                <div class="inline-alert is-error">{{ enrollError() }}</div>
              }
              @if (enrollSuccess()) {
                <div class="inline-alert is-success">{{ enrollSuccess() }}</div>
              }

              @if (data.isEnrolled) {
                <a [routerLink]="['/students/courses', data.course.id]" class="btn-primary cta-full">
                  Continue Learning
                </a>
              } @else if (!auth.isAuthenticated()) {
                <button type="button" class="btn-primary cta-full" (click)="goToAuth()">
                  Start Now
                </button>
              } @else if (auth.user()?.role === 'student' || auth.user()?.role === 'admin') {
                <button
                  type="button"
                  class="btn-primary cta-full"
                  [disabled]="enrollLoading()"
                  (click)="enrollNow(data.course.id)"
                >
                  {{ enrollLoading() ? 'Enrolling...' : 'Start Now' }}
                </button>
              } @else {
                <a routerLink="/instructors" class="btn-outline cta-full">
                  Manage in Instructor Space
                </a>
              }
            </div>
          </aside>
        </div>
      </section>

      <!-- Main Body -->
      <section class="course-body-section">
        <div class="edupress-container body-grid">
          <div class="body-main">
            <p class="placeholder-note">Course tabs and discussions loading...</p>
          </div>
          <div class="body-spacer" aria-hidden="true"></div>
        </div>
      </section>
    }
  `,
  styles: `
    .state-section {
      padding: 60px 0;
    }

    .state-card {
      padding: 40px;
      text-align: center;
      color: var(--dark-gray);
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 16px;
    }

    .course-hero {
      background: var(--black);
      color: var(--white);
      padding: 50px 0;
    }

    .hero-grid {
      display: grid;
      grid-template-columns: minmax(0, 1fr) 390px;
      gap: 36px;
      align-items: start;
      position: relative;
    }

    .hero-left {
      display: flex;
      flex-direction: column;
      gap: 20px;
      padding-top: 8px;
    }

    .hero-top-meta {
      display: flex;
      align-items: center;
      gap: 16px;
      flex-wrap: wrap;
    }

    .cat-badge {
      padding: 6px 14px;
      border-radius: 8px;
      background: var(--dark-gray);
      color: var(--white);
      font-size: 14px;
      font-weight: 500;
    }

    .by-line {
      color: var(--grey);
      font-size: 16px;
    }

    .by-line strong {
      color: var(--white);
      font-weight: 500;
    }

    .hero-left h1 {
      color: var(--white);
      font-size: 36px;
      line-height: 1.2;
    }

    .hero-stats {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 22px;
      color: var(--light-grey);
      font-size: 15px;
    }

    .hero-stats span {
      display: inline-flex;
      align-items: center;
      gap: 8px;
    }

    .hero-stats i {
      color: var(--primary);
      font-size: 14px;
    }

    .hero-stats .cap {
      text-transform: capitalize;
    }

    .enroll-card {
      overflow: hidden;
      box-shadow: var(--shadow);
      margin-bottom: -140px;
      position: relative;
      z-index: 10;
    }

    .enroll-cover {
      width: 100%;
      aspect-ratio: 410 / 250;
      background: var(--white-grey);
    }

    .enroll-cover img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      display: block;
    }

    .enroll-body {
      padding: 24px;
      display: flex;
      flex-direction: column;
      gap: 18px;
    }

    .price-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      flex-wrap: wrap;
    }

    .price-value {
      font-family: var(--font-heading);
      font-size: 24px;
      font-weight: 700;
      color: var(--red);
    }

    .price-value.is-free {
      color: var(--green);
    }

    .enrolled-pill {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 4px 12px;
      border-radius: 20px;
      background: #f0fbe9;
      color: #2c6d0d;
      font-size: 14px;
      font-weight: 500;
    }

    .cta-full {
      width: 100%;
    }

    .inline-alert {
      padding: 10px 12px;
      border-radius: 8px;
      font-size: 14px;
    }

    .inline-alert.is-error {
      background: #fff1f1;
      border: 1px solid var(--red);
      color: #a11212;
    }

    .inline-alert.is-success {
      background: #f0fbe9;
      border: 1px solid var(--green);
      color: #2c6d0d;
    }

    .course-body-section {
      padding: 56px 0 60px;
    }

    .body-grid {
      display: grid;
      grid-template-columns: minmax(0, 1fr) 390px;
      gap: 36px;
      align-items: start;
    }

    .body-main {
      display: flex;
      flex-direction: column;
      gap: 40px;
    }

    @media (max-width: 980px) {
      .hero-grid,
      .body-grid {
        grid-template-columns: 1fr;
      }

      .enroll-card {
        margin-bottom: 0;
      }

      .body-spacer {
        display: none;
      }
    }
  `,
})
export class CourseSinglePage implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly fb = inject(FormBuilder);
  private readonly catalog = inject(CatalogService);
  private readonly studentService = inject(StudentService);
  readonly auth = inject(AuthService);

  readonly loading = signal(true);
  readonly errorMessage = signal('');
  readonly detail = signal<CourseDetailPayload | null>(null);
  readonly reviewsPayload = signal<CourseReviewsPayload | null>(null);
  readonly discussions = signal<CourseDiscussion[]>([]);

  readonly activeTab = signal<CourseTab>('overview');
  readonly enrollLoading = signal(false);
  readonly enrollError = signal('');
  readonly enrollSuccess = signal('');

  readonly coverUrl = computed(() => {
    const c = this.detail()?.course;
    return c ? this.catalog.getCourseCover(c) : '/assets/course-1.png';
  });

  ngOnInit(): void {
    this.route.paramMap.subscribe((params) => {
      const id = Number(params.get('courseId'));
      if (!Number.isInteger(id) || id <= 0) {
        this.loading.set(false);
        this.errorMessage.set('Invalid course identifier.');
        return;
      }
      this.loadCourse(id);
    });
  }

  goToAuth(): void {
    void this.router.navigate(['/auth']);
  }

  enrollNow(courseId: number): void {
    this.enrollError.set('');
    this.enrollSuccess.set('');
    this.enrollLoading.set(true);
    this.studentService.enrollInCourse(courseId).subscribe({
      next: (res) => {
        this.enrollLoading.set(false);
        this.enrollSuccess.set('Successfully enrolled! Ready to begin learning.');
        this.detail.update((curr) =>
          curr
            ? {
                ...curr,
                isEnrolled: true,
                enrollment: {
                  progress: res.enrollment.progress,
                  status: res.enrollment.status,
                  enrolledAt: res.enrollment.enrolledAt,
                  completedAt: null,
                },
                course: {
                  ...curr.course,
                  studentCount: curr.course.studentCount + 1,
                },
              }
            : curr,
        );
      },
      error: (err: { error?: ApiErrorResponse }) => {
        this.enrollLoading.set(false);
        this.enrollError.set(err?.error?.error?.message ?? 'Could not enroll in this course.');
      },
    });
  }

  private loadCourse(courseId: number): void {
    this.loading.set(true);
    this.errorMessage.set('');
    this.catalog.getCourseDetail(courseId).subscribe({
      next: (res) => {
        this.detail.set(res);
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
        this.errorMessage.set('This course could not be found or is no longer published.');
      },
    });

    this.catalog.getCourseReviews(courseId).subscribe({
      next: (res) => this.reviewsPayload.set(res),
      error: () => undefined,
    });

    this.catalog.getCourseDiscussions(courseId).subscribe({
      next: (res) => this.discussions.set(res.discussions),
      error: () => undefined,
    });
  }
}
