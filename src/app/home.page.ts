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
  template: `
    <!-- Hero Banner -->
    <section class="hero-banner">
      <img
        src="/assets/hero-watermark.png"
        alt=""
        aria-hidden="true"
        class="hero-watermark"
      />
      <div class="learnsphere-container hero-inner">
        <div class="hero-content">
          <h1>Build Skills With<br />Online Course</h1>
          <p>
            Access interactive lectures, downloadable materials, assignments, and graded
            assessments inside a unified E-Learning Management System.
          </p>
          <div class="hero-cta-row">
            <a routerLink="/courses" class="btn-primary">Explore Courses</a>
            @if (auth.user(); as currentUser) {
              <a [routerLink]="auth.getDashboardRoute(currentUser.role)" class="btn-outline">
                Go to Dashboard
              </a>
            } @else {
              <a routerLink="/login" class="btn-outline">Login</a>
            }
          </div>
        </div>

        <div class="hero-visual">
          <img
            src="/assets/hero-student.png"
            alt="Student holding notebooks ready to learn"
            class="hero-student"
          />
        </div>
      </div>
    </section>

    <!-- Top Categories -->
    <section class="page-section">
      <div class="learnsphere-container">
        <div class="section-header">
          <div>
            <h2>Top Categories</h2>
            <p>Explore our popular learning categories</p>
          </div>
          <a routerLink="/courses" class="btn-outline">All Categories</a>
        </div>

        @if (loading()) {
          <div class="categories-grid">
            @for (item of [1, 2, 3, 4]; track item) {
              <div class="category-card skeleton-card"></div>
            }
          </div>
        } @else {
          <div class="categories-grid">
            @for (cat of data()?.categories ?? []; track cat.id) {
              <a
                routerLink="/courses"
                [queryParams]="{ category: cat.slug }"
                class="category-card"
              >
                <span class="cat-icon">
                  <i class="pi" [class]="iconClass(cat)"></i>
                </span>
                <h3>{{ cat.name }}</h3>
                <p>{{ cat.courseCount }} {{ cat.courseCount === 1 ? 'Course' : 'Courses' }}</p>
              </a>
            }
          </div>
        }
      </div>
    </section>

    <!-- Featured Courses -->
    <section class="page-section">
      <div class="learnsphere-container">
        <div class="section-header">
          <div>
            <h2>Featured Courses</h2>
            <p>Explore our popular courses across student, instructor, and design tracks</p>
          </div>
          <a routerLink="/courses" class="btn-outline">All Courses</a>
        </div>

        @if (errorMessage()) {
          <div class="inline-alert">{{ errorMessage() }}</div>
        }

        <div class="courses-grid">
          @for (course of data()?.featuredCourses ?? []; track course.id) {
            <app-course-card [course]="course" mode="grid" />
          }
        </div>
      </div>
    </section>

    <!-- Platform Stats Strip -->
    <section class="page-section">
      <div class="learnsphere-container stats-grid">
        <div class="stat-box">
          <strong>{{ data()?.stats?.totalStudents ?? 0 }}+</strong>
          <span>Active Students</span>
        </div>
        <div class="stat-box">
          <strong>{{ data()?.stats?.totalCourses ?? 0 }}</strong>
          <span>Published Courses</span>
        </div>
        <div class="stat-box">
          <strong>{{ data()?.stats?.totalInstructors ?? 0 }}</strong>
          <span>Instructors</span>
        </div>
        <div class="stat-box">
          <strong>{{ data()?.stats?.satisfactionRate ?? 100 }}%</strong>
          <span>Satisfaction Rate</span>
        </div>
      </div>
    </section>

    <!-- Grow Your Skill Section -->
    <section class="page-section">
      <div class="learnsphere-container grow-grid">
        <div class="grow-media">
          <img
            src="/assets/grow-skill.svg"
            alt="Students collaborating on LearnSphere LMS"
            width="644"
            height="469"
          />
        </div>
        <div class="grow-content">
          <h2>Grow Your Skill<br />With LearnSphere LMS</h2>
          <p>
            Built for Students, Instructors, and Administrators with dedicated tools for course
            delivery, assessments, and progress tracking.
          </p>
          <ul class="check-list">
            <li><i class="pi pi-check"></i> Access lectures, readings &amp; multimedia content</li>
            <li><i class="pi pi-check"></i> Submit assignments &amp; take timed assessments</li>
            <li><i class="pi pi-check"></i> Real-time grades &amp; completion tracking</li>
            <li><i class="pi pi-check"></i> Instructor course builder &amp; admin management</li>
          </ul>
          <a routerLink="/courses" class="btn-primary">Explore Courses</a>
        </div>
      </div>
    </section>

    <!-- Student Feedbacks -->
    <section class="page-section">
      <div class="learnsphere-container">
        <div class="section-header center-header">
          <div>
            <h2>Student Feedbacks</h2>
            <p>What students say about our courses</p>
          </div>
        </div>

        <div class="reviews-grid">
          @for (rev of data()?.recentReviews ?? []; track rev.id) {
            <article class="review-card card-surface">
              <span class="quote-mark" aria-hidden="true">&ldquo;</span>
              <p class="review-text">{{ rev.comment }}</p>
              <div class="review-stars" [attr.aria-label]="rev.rating + ' out of 5 stars'">
                @for (star of [1, 2, 3, 4, 5]; track star) {
                  <i
                    class="pi"
                    [class.pi-star-fill]="star <= rev.rating"
                    [class.pi-star]="star > rev.rating"
                  ></i>
                }
              </div>
              <div class="review-author">
                <strong>{{ rev.studentName }}</strong>
                <span>{{ rev.courseTitle }}</span>
              </div>
            </article>
          }
        </div>
      </div>
    </section>

    <!-- Academy CTA Banner -->
    <section class="page-section">
      <div class="learnsphere-container">
        <div class="cta-banner">
          <div class="cta-left">
            <span class="cta-badge"><i class="pi pi-graduation-cap"></i></span>
            <div>
              <h3>Let&rsquo;s Start With LearnSphere LMS</h3>
              <p>Join as a student to learn or register as an instructor to teach.</p>
            </div>
          </div>
          <div class="cta-actions">
            @if (auth.user(); as currentUser) {
              <a [routerLink]="auth.getDashboardRoute(currentUser.role)" class="btn-primary">
                Go to Dashboard
              </a>
            } @else {
              <a routerLink="/register" [queryParams]="{ role: 'student' }" class="btn-outline-primary">
                I&rsquo;m A Student
              </a>
              <a routerLink="/register" [queryParams]="{ role: 'instructor' }" class="btn-primary">
                Become An Instructor
              </a>
            }
          </div>
        </div>
      </div>
    </section>
  `,
  styles: `
    .hero-banner {
      position: relative;
      overflow: hidden;
      background: linear-gradient(110.5deg, #fff5be 0%, #d0f7ea 97.7%);
      min-height: 580px;
      display: flex;
      align-items: center;
    }

    .hero-watermark {
      position: absolute;
      right: 12%;
      top: 18%;
      width: min(680px, 60vw);
      opacity: 0.45;
      pointer-events: none;
    }

    .hero-inner {
      position: relative;
      z-index: 1;
      display: grid;
      grid-template-columns: 1.05fr 0.95fr;
      align-items: center;
      gap: 32px;
      padding-block: 48px;
    }

    .hero-content h1 {
      font-size: clamp(34px, 4vw, 48px);
      line-height: 1.2;
      margin-bottom: 20px;
    }

    .hero-content p {
      max-width: 520px;
      color: var(--dark-gray);
      font-size: 18px;
      margin-bottom: 28px;
    }

    .hero-cta-row {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 14px;
    }

    .hero-visual {
      display: flex;
      justify-content: center;
      align-items: flex-end;
    }

    .hero-student {
      max-width: 480px;
      width: 100%;
      height: auto;
      display: block;
      object-fit: contain;
    }

    .page-section {
      padding-top: 72px;
    }

    .categories-grid {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 24px;
      margin-top: 36px;
    }

    .category-card {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      text-align: center;
      gap: 12px;
      padding: 36px 24px;
      border: 1px solid var(--light-grey);
      border-radius: 20px;
      background: var(--white);
      transition: transform 0.2s ease, box-shadow 0.2s ease, border-color 0.2s ease;
    }

    .category-card:hover {
      transform: translateY(-6px);
      box-shadow: var(--shadow);
      border-color: transparent;
    }

    .category-card:hover h3 {
      color: var(--primary);
    }

    .cat-icon {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 56px;
      height: 56px;
      border-radius: 16px;
      background: var(--white-grey);
      color: var(--primary);
      font-size: 24px;
    }

    .category-card h3 {
      font-size: 20px;
      transition: color 0.2s ease;
    }

    .category-card p {
      color: var(--dark-gray);
      font-size: 16px;
    }

    .skeleton-card {
      min-height: 196px;
      background: var(--white-grey);
    }

    .courses-grid {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 30px;
      margin-top: 36px;
    }

    .inline-alert {
      margin-top: 24px;
      padding: 14px 18px;
      border-radius: 12px;
      background: #fff3ee;
      border: 1px solid var(--primary);
      color: var(--black);
      font-size: 16px;
    }

    .stats-grid {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 24px;
    }

    .stat-box {
      background: var(--white-grey);
      border-radius: 20px;
      padding: 36px 24px;
      text-align: center;
      display: flex;
      flex-direction: column;
      gap: 8px;
    }

    .stat-box strong {
      font-family: var(--font-heading);
      font-size: 36px;
      font-weight: 700;
      color: var(--primary);
      line-height: 1.1;
    }

    .stat-box span {
      color: var(--black);
      font-weight: 500;
      font-size: 17px;
    }

    .grow-grid {
      display: grid;
      grid-template-columns: 1.05fr 0.95fr;
      align-items: center;
      gap: 64px;
    }

    .grow-media img {
      width: 100%;
      height: auto;
      display: block;
    }

    .grow-content h2 {
      font-size: 32px;
      margin-bottom: 18px;
    }

    .grow-content p {
      color: var(--dark-gray);
      margin-bottom: 20px;
    }

    .check-list {
      list-style: none;
      margin: 0 0 28px;
      padding: 0;
      display: flex;
      flex-direction: column;
      gap: 12px;
    }

    .check-list li {
      display: flex;
      align-items: center;
      gap: 10px;
      font-size: 17px;
    }

    .check-list i {
      color: var(--green);
      font-weight: 700;
    }

    .center-header {
      justify-content: center;
      text-align: center;
    }

    .reviews-grid {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 24px;
      margin-top: 36px;
    }

    .review-card {
      padding: 32px 26px;
      display: flex;
      flex-direction: column;
      gap: 14px;
    }

    .quote-mark {
      font-family: Georgia, serif;
      font-size: 48px;
      line-height: 0.7;
      color: var(--grey);
    }

    .review-text {
      color: var(--black);
      font-size: 17px;
      flex: 1;
    }

    .review-stars {
      display: flex;
      gap: 4px;
      color: var(--orange);
      font-size: 14px;
    }

    .review-author {
      display: flex;
      flex-direction: column;
      gap: 2px;
    }

    .review-author strong {
      font-family: var(--font-heading);
      font-size: 18px;
    }

    .review-author span {
      font-size: 15px;
      color: var(--dark-gray);
    }

    .cta-banner {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 24px;
      flex-wrap: wrap;
      padding: 40px 44px;
      border-radius: 20px;
      background: linear-gradient(100deg, #e7f0ff 0%, #f5e6ff 100%);
    }

    .cta-left {
      display: flex;
      align-items: center;
      gap: 20px;
    }

    .cta-badge {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 68px;
      height: 68px;
      border-radius: 50%;
      background: var(--white);
      color: var(--primary);
      font-size: 28px;
      flex-shrink: 0;
    }

    .cta-left h3 {
      font-size: 24px;
    }

    .cta-left p {
      color: var(--dark-gray);
      font-size: 16px;
      margin-top: 4px;
    }

    .cta-actions {
      display: flex;
      align-items: center;
      gap: 14px;
      flex-wrap: wrap;
    }

    @media (max-width: 1024px) {
      .courses-grid,
      .reviews-grid {
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }

      .categories-grid,
      .stats-grid {
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }

      .grow-grid {
        grid-template-columns: 1fr;
        gap: 32px;
      }
    }

    @media (max-width: 760px) {
      .hero-inner {
        grid-template-columns: 1fr;
        text-align: left;
      }

      .courses-grid,
      .reviews-grid,
      .categories-grid,
      .stats-grid {
        grid-template-columns: 1fr;
      }

      .cta-banner {
        padding: 28px 22px;
      }
    }
  `,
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
