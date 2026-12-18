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
        <div class="learnsphere-container">
          <div class="state-card card-surface">Loading course details...</div>
        </div>
      </section>
    } @else if (errorMessage()) {
      <section class="state-section">
        <div class="learnsphere-container">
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
        <div class="learnsphere-container hero-grid">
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
                {{ data.course.studentCount }} {{ data.course.studentCount === 1 ? 'Student' : 'Students' }}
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
              } @else if (auth.user()?.role === 'student') {
                <button
                  type="button"
                  class="btn-primary cta-full"
                  [disabled]="enrollLoading()"
                  (click)="enrollNow(data.course.id)"
                >
                  {{ enrollLoading() ? 'Enrolling...' : 'Start Now' }}
                </button>
              } @else if (auth.user()?.role === 'admin') {
                <a routerLink="/admins" class="btn-outline cta-full">
                  Manage in Admin Dashboard
                </a>
              } @else if (auth.user()?.id === data.course.instructorId) {
                <a routerLink="/instructors" class="btn-outline cta-full">
                  Manage in Instructor Space
                </a>
              } @else {
                <div class="inline-alert">
                  Taught by another instructor &mdash; you cannot manage this course.
                </div>
              }
            </div>
          </aside>
        </div>
      </section>

      <!-- Main Body -->
      <section class="course-body-section">
        <div class="learnsphere-container body-grid">
          <div class="body-main">
            <!-- Tabs Card -->
            <div class="tabs-shell card-surface">
              <div class="tabs-bar" role="tablist" aria-label="Course information tabs">
                @for (tab of tabItems; track tab.key) {
                  <button
                    type="button"
                    role="tab"
                    class="tab-btn"
                    [class.is-active]="activeTab() === tab.key"
                    [attr.aria-selected]="activeTab() === tab.key"
                    (click)="activeTab.set(tab.key)"
                  >
                    {{ tab.label }}
                  </button>
                }
              </div>

              <div class="tab-panel">
                @if (activeTab() === 'overview') {
                  <div class="overview-panel">
                    <h3>Course Overview</h3>
                    <p class="overview-desc">{{ data.course.description }}</p>

                    <div class="overview-highlights">
                      <h4>What you'll learn in this course</h4>
                      <ul>
                        <li>
                          <i class="pi pi-check-circle" aria-hidden="true"></i>
                          Structured modules covering {{ data.course.lessonCount }} interactive lessons
                        </li>
                        <li>
                          <i class="pi pi-check-circle" aria-hidden="true"></i>
                          Hands-on assignments with instructor feedback and grading
                        </li>
                        <li>
                          <i class="pi pi-check-circle" aria-hidden="true"></i>
                          Online timed assessments and real-time completion tracking
                        </li>
                        <li>
                          <i class="pi pi-check-circle" aria-hidden="true"></i>
                          Downloadable lecture slides, starter kits, and reading guides
                        </li>
                      </ul>
                    </div>
                  </div>
                } @else if (activeTab() === 'curriculum') {
                  <div class="curriculum-panel">
                    <p class="curr-intro">
                      Explore {{ data.curriculum.length }} modules and {{ data.course.lessonCount }}
                      lessons designed for {{ data.course.level }} learners.
                    </p>

                    @if (data.curriculum.length === 0 && data.ungroupedLessons.length === 0) {
                      <p class="muted-empty">No lessons published in this course yet.</p>
                    } @else {
                      <div class="accordion-list">
                        @for (mod of data.curriculum; track mod.id) {
                          <div class="accordion-item">
                            <button
                              type="button"
                              class="accordion-header"
                              [attr.aria-expanded]="isModuleOpen(mod.id)"
                              (click)="toggleModule(mod.id)"
                            >
                              <span class="acc-title-wrap">
                                <i
                                  class="pi"
                                  [class.pi-angle-down]="isModuleOpen(mod.id)"
                                  [class.pi-angle-right]="!isModuleOpen(mod.id)"
                                  aria-hidden="true"
                                ></i>
                                <strong>{{ mod.title }}</strong>
                              </span>
                              <span class="acc-meta">
                                {{ mod.lessons.length }} Lessons &bull; {{ moduleDuration(mod.lessons) }} Mins
                              </span>
                            </button>

                            @if (isModuleOpen(mod.id)) {
                              <div class="accordion-body">
                                @for (lesson of mod.lessons; track lesson.id) {
                                  <div class="lesson-row">
                                    <div class="lesson-left">
                                      <i class="pi" [class]="lessonIcon(lesson.materialType)" aria-hidden="true"></i>
                                      <span class="lesson-name">{{ lesson.title }}</span>
                                    </div>
                                    <div class="lesson-right">
                                      @if (lesson.isPreview) {
                                        <span class="preview-pill">Preview</span>
                                      }
                                      <span class="lesson-dur">{{ lesson.durationMinutes }}:00</span>
                                    </div>
                                  </div>
                                }
                              </div>
                            }
                          </div>
                        }

                        @if (data.ungroupedLessons.length > 0) {
                          <div class="accordion-item">
                            <div class="accordion-header static-header">
                              <strong>Additional Lessons</strong>
                              <span class="acc-meta">{{ data.ungroupedLessons.length }} Lessons</span>
                            </div>
                            <div class="accordion-body">
                              @for (lesson of data.ungroupedLessons; track lesson.id) {
                                <div class="lesson-row">
                                  <div class="lesson-left">
                                    <i class="pi" [class]="lessonIcon(lesson.materialType)" aria-hidden="true"></i>
                                    <span class="lesson-name">{{ lesson.title }}</span>
                                  </div>
                                  <div class="lesson-right">
                                    @if (lesson.isPreview) {
                                      <span class="preview-pill">Preview</span>
                                    }
                                    <span class="lesson-dur">{{ lesson.durationMinutes }}:00</span>
                                  </div>
                                </div>
                              }
                            </div>
                          </div>
                        }
                      </div>
                    }
                  </div>
                } @else if (activeTab() === 'instructor') {
                  <div class="instructor-panel">
                    <div class="instructor-card">
                      <div class="instructor-avatar">{{ instructorInitials() }}</div>
                      <div class="instructor-info">
                        <h3>{{ data.course.instructor.name }}</h3>
                        <p class="instructor-role">LearnSphere Lead Instructor</p>
                        <p class="instructor-bio">
                          {{ data.course.instructor.bio || 'Experienced educator crafting structured, project-driven courses on LearnSphere.' }}
                        </p>
                        <div class="instructor-stats">
                          <span>
                            <i class="pi pi-users" aria-hidden="true"></i>
                            {{ data.course.studentCount }} {{ data.course.studentCount === 1 ? 'Student' : 'Students' }}
                          </span>
                          <span>
                            <i class="pi pi-book" aria-hidden="true"></i>
                            {{ data.course.instructor.courseCount }} Courses
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                } @else if (activeTab() === 'faqs') {
                  <div class="faqs-panel">
                    <div class="accordion-list">
                      @for (faq of faqs; track faq.question; let idx = $index) {
                        <div class="accordion-item">
                          <button
                            type="button"
                            class="accordion-header"
                            [attr.aria-expanded]="openFaqIndex() === idx"
                            (click)="toggleFaq(idx)"
                          >
                            <strong [class.is-orange]="openFaqIndex() === idx">{{ faq.question }}</strong>
                            <i
                              class="pi"
                              [class.pi-angle-up]="openFaqIndex() === idx"
                              [class.pi-angle-down]="openFaqIndex() !== idx"
                              aria-hidden="true"
                            ></i>
                          </button>
                          @if (openFaqIndex() === idx) {
                            <div class="faq-answer">{{ faq.answer }}</div>
                          }
                        </div>
                      }
                    </div>
                  </div>
                } @else {
                  <div class="reviews-panel">
                    <div class="rating-summary">
                      <div class="rating-big">
                        <strong>{{ reviewsPayload()?.averageRating ?? data.course.averageRating }}</strong>
                        <div class="stars-row" aria-label="Average rating">
                          @for (star of starLevels; track star) {
                            <i
                              class="pi"
                              [class.pi-star-fill]="star <= Math.round(reviewsPayload()?.averageRating ?? data.course.averageRating)"
                              [class.pi-star]="star > Math.round(reviewsPayload()?.averageRating ?? data.course.averageRating)"
                              aria-hidden="true"
                            ></i>
                          }
                        </div>
                        <span>based on {{ reviewsPayload()?.totalReviews ?? data.course.reviewCount }} ratings</span>
                      </div>

                      <div class="rating-bars">
                        @for (star of [5, 4, 3, 2, 1]; track star) {
                          <div class="bar-row">
                            <span class="bar-label">{{ star }} <i class="pi pi-star-fill" aria-hidden="true"></i></span>
                            <div class="bar-track">
                              <div class="bar-fill" [style.width.%]="ratingPercent(star)"></div>
                            </div>
                            <span class="bar-pct">{{ ratingPercent(star) }}%</span>
                          </div>
                        }
                      </div>
                    </div>

                    @if (data.isEnrolled) {
                      <form [formGroup]="reviewForm" (ngSubmit)="submitReview(data.course.id)" class="review-form card-surface">
                        <h4>Rate this course</h4>
                        <div class="star-picker" role="group" aria-label="Choose star rating">
                          @for (star of starLevels; track star) {
                            <button
                              type="button"
                              class="star-btn"
                              [class.is-selected]="reviewForm.controls.rating.value >= star"
                              (click)="reviewForm.controls.rating.setValue(star)"
                              [attr.aria-label]="star + ' stars'"
                            >
                              <i class="pi pi-star-fill"></i>
                            </button>
                          }
                          <span class="rating-chosen">{{ reviewForm.controls.rating.value }} / 5</span>
                        </div>
                        <textarea
                          rows="3"
                          formControlName="comment"
                          placeholder="Share your experience with this course..."
                        ></textarea>
                        @if (reviewError()) {
                          <div class="inline-alert is-error">{{ reviewError() }}</div>
                        }
                        @if (reviewSuccess()) {
                          <div class="inline-alert is-success">{{ reviewSuccess() }}</div>
                        }
                        <button type="submit" class="btn-primary" [disabled]="reviewLoading()">
                          {{ reviewLoading() ? 'Saving...' : 'Submit Review' }}
                        </button>
                      </form>
                    } @else {
                      <p class="muted-empty">Enroll in this course to submit a rating and review.</p>
                    }

                    <div class="reviews-list">
                      @if ((reviewsPayload()?.reviews ?? data.reviews).length === 0) {
                        <p class="muted-empty">No student reviews yet.</p>
                      } @else {
                        @for (rev of reviewsPayload()?.reviews ?? data.reviews; track rev.id) {
                          <article class="review-card">
                            <div class="review-head">
                              <div>
                                <strong>{{ rev.studentName }}</strong>
                                <span class="review-date">{{ rev.createdAt | date: 'mediumDate' }}</span>
                              </div>
                              <div class="stars-row small">
                                @for (star of starLevels; track star) {
                                  <i
                                    class="pi"
                                    [class.pi-star-fill]="star <= rev.rating"
                                    [class.pi-star]="star > rev.rating"
                                    aria-hidden="true"
                                  ></i>
                                }
                              </div>
                            </div>
                            <p class="review-comment">{{ rev.comment }}</p>
                          </article>
                        }
                      }
                    </div>
                  </div>
                }
              </div>
            </div>

            <!-- Leave a Comment / Course Discussion -->
            <section class="discussion-section">
              <div class="disc-head">
                <h3>Course Discussion &amp; Comments</h3>
                <span class="disc-count">{{ discussions().length }} {{ discussions().length === 1 ? 'Comment' : 'Comments' }}</span>
              </div>

              @if (discussions().length === 0) {
                <p class="muted-empty">No comments yet! You be the first to comment.</p>
              } @else {
                <div class="disc-list">
                  @for (item of discussions(); track item.id) {
                    <article class="disc-item card-surface">
                      <div class="disc-item-head">
                        <div class="disc-author">
                          <strong>{{ item.userName }}</strong>
                          <span class="role-badge">{{ item.userRole }}</span>
                        </div>
                        <div class="disc-meta-actions">
                          <span class="disc-date">{{ item.createdAt | date: 'mediumDate' }}</span>
                          @if (canModifyComment(item)) {
                            <button
                              type="button"
                              class="disc-action-btn"
                              aria-label="Edit comment"
                              (click)="startEditComment(item)"
                            >
                              <i class="pi pi-pencil"></i>
                            </button>
                            <button
                              type="button"
                              class="disc-action-btn is-danger"
                              aria-label="Delete comment"
                              (click)="deleteComment(data.course.id, item.id)"
                            >
                              <i class="pi pi-trash"></i>
                            </button>
                          }
                        </div>
                      </div>
                      @if (editingCommentId() === item.id) {
                        <div class="disc-edit-box">
                          <textarea
                            rows="3"
                            [formControl]="editCommentControl"
                            aria-label="Edit comment"
                          ></textarea>
                          <div class="disc-edit-actions">
                            <button
                              type="button"
                              class="btn-primary btn-sm"
                              [disabled]="discussionLoading()"
                              (click)="saveEditComment(data.course.id, item.id)"
                            >
                              Save
                            </button>
                            <button
                              type="button"
                              class="btn-outline btn-sm"
                              (click)="cancelEditComment()"
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      } @else {
                        <p class="disc-body">{{ item.content }}</p>
                      }
                    </article>
                  }
                </div>
              }

              <div class="leave-comment-box card-surface">
                <h4>Leave a comment</h4>
                <p class="comment-hint">
                  Ask a question about the syllabus or share feedback with classmates and instructors.
                </p>

                @if (!auth.isAuthenticated()) {
                  <div class="login-prompt">
                    <span>Sign in to post a comment in this course discussion.</span>
                    <a routerLink="/login" class="btn-primary">Login</a>
                  </div>
                } @else {
                  <form [formGroup]="discussionForm" (ngSubmit)="submitDiscussion(data.course.id)" class="comment-form" novalidate>
                    <div class="field-group">
                      <label for="course-comment" class="sr-only">Comment</label>
                      <textarea
                        id="course-comment"
                        rows="4"
                        formControlName="content"
                        placeholder="Comment*"
                        [class.is-invalid]="isInvalid(discussionForm.controls.content)"
                      ></textarea>
                      @if (isInvalid(discussionForm.controls.content)) {
                        <span class="field-error">Please enter a comment before posting.</span>
                      }
                    </div>

                    @if (discussionError()) {
                      <div class="inline-alert is-error">{{ discussionError() }}</div>
                    }

                    <button type="submit" class="btn-primary" [disabled]="discussionLoading()">
                      {{ discussionLoading() ? 'Posting...' : 'Post comment' }}
                    </button>
                  </form>
                }
              </div>
            </section>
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
      background: var(--white-grey);
      border: 1px solid var(--light-grey);
      color: var(--dark-gray);
      text-align: center;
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

    .tabs-shell {
      overflow: hidden;
    }

    .tabs-bar {
      display: grid;
      grid-template-columns: repeat(5, minmax(0, 1fr));
      border-bottom: 1px solid var(--light-grey);
      background: var(--white);
    }

    .tab-btn {
      padding: 18px 12px;
      border: none;
      border-right: 1px solid var(--light-grey);
      background: var(--white);
      font-family: var(--font-heading);
      font-size: 17px;
      font-weight: 600;
      color: var(--black);
      cursor: pointer;
      transition: background-color 0.2s ease, color 0.2s ease;
    }

    .tab-btn:last-child {
      border-right: none;
    }

    .tab-btn:hover {
      color: var(--primary);
    }

    .tab-btn.is-active {
      background: var(--white-grey);
      color: var(--primary);
    }

    .tab-panel {
      padding: 30px;
      background: var(--white-grey);
    }

    .overview-panel {
      display: flex;
      flex-direction: column;
      gap: 20px;
    }

    .overview-panel h3 {
      font-size: 24px;
    }

    .overview-desc {
      color: var(--dark-gray);
      line-height: 1.7;
    }

    .overview-highlights h4 {
      font-size: 18px;
      margin-bottom: 12px;
    }

    .overview-highlights ul {
      list-style: none;
      margin: 0;
      padding: 0;
      display: flex;
      flex-direction: column;
      gap: 10px;
    }

    .overview-highlights li {
      display: flex;
      align-items: center;
      gap: 10px;
      color: var(--dark-gray);
      font-size: 16px;
    }

    .overview-highlights i {
      color: var(--green);
      font-size: 16px;
    }

    .curr-intro {
      color: var(--dark-gray);
      margin-bottom: 18px;
      font-size: 16px;
    }

    .accordion-list {
      display: flex;
      flex-direction: column;
      gap: 14px;
    }

    .accordion-item {
      background: var(--white);
      border: 1px solid var(--light-grey);
      border-radius: 12px;
      overflow: hidden;
    }

    .accordion-header {
      width: 100%;
      padding: 16px 20px;
      border: none;
      background: var(--white);
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      text-align: left;
      font-size: 17px;
      color: var(--black);
      cursor: pointer;
    }

    .accordion-header.static-header {
      cursor: default;
    }

    .acc-title-wrap {
      display: inline-flex;
      align-items: center;
      gap: 10px;
    }

    .acc-meta {
      color: var(--dark-gray);
      font-size: 15px;
      white-space: nowrap;
    }

    .accordion-body {
      border-top: 1px solid var(--light-grey);
    }

    .lesson-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 13px 20px;
      border-bottom: 1px solid var(--white-grey);
      font-size: 16px;
    }

    .lesson-row:last-child {
      border-bottom: none;
    }

    .lesson-left {
      display: flex;
      align-items: center;
      gap: 10px;
      color: var(--black);
    }

    .lesson-left i {
      color: var(--grey);
      font-size: 15px;
    }

    .lesson-right {
      display: flex;
      align-items: center;
      gap: 12px;
      flex-shrink: 0;
    }

    .preview-pill {
      padding: 3px 10px;
      border-radius: 6px;
      background: var(--blue);
      color: var(--white);
      font-size: 13px;
      font-weight: 500;
    }

    .lesson-dur {
      color: var(--dark-gray);
      font-size: 14px;
    }

    .instructor-card {
      display: flex;
      align-items: flex-start;
      gap: 20px;
      background: var(--white);
      border: 1px solid var(--light-grey);
      border-radius: 14px;
      padding: 24px;
    }

    .instructor-avatar {
      width: 76px;
      height: 76px;
      border-radius: 50%;
      background: var(--primary);
      color: var(--white);
      font-family: var(--font-heading);
      font-size: 26px;
      font-weight: 700;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }

    .instructor-info {
      display: flex;
      flex-direction: column;
      gap: 8px;
    }

    .instructor-info h3 {
      font-size: 22px;
    }

    .instructor-role {
      font-size: 15px;
      color: var(--primary);
      font-weight: 500;
    }

    .instructor-bio {
      color: var(--dark-gray);
      font-size: 16px;
      line-height: 1.6;
    }

    .instructor-stats {
      display: flex;
      gap: 20px;
      margin-top: 4px;
      color: var(--dark-gray);
      font-size: 15px;
    }

    .instructor-stats span {
      display: inline-flex;
      align-items: center;
      gap: 6px;
    }

    .instructor-stats i {
      color: var(--primary);
    }

    .is-orange {
      color: var(--primary);
    }

    .faq-answer {
      padding: 0 20px 18px;
      color: var(--dark-gray);
      font-size: 16px;
      line-height: 1.6;
    }

    .muted-empty {
      color: var(--dark-gray);
      font-size: 16px;
    }

    .reviews-panel {
      display: flex;
      flex-direction: column;
      gap: 24px;
    }

    .rating-summary {
      display: grid;
      grid-template-columns: 220px minmax(0, 1fr);
      gap: 24px;
      background: var(--white);
      border: 1px solid var(--light-grey);
      border-radius: 14px;
      padding: 24px;
      align-items: center;
    }

    .rating-big {
      display: flex;
      flex-direction: column;
      gap: 6px;
    }

    .rating-big strong {
      font-family: var(--font-heading);
      font-size: 42px;
      line-height: 1;
      color: var(--black);
    }

    .rating-big span {
      font-size: 14px;
      color: var(--dark-gray);
    }

    .stars-row {
      display: inline-flex;
      gap: 4px;
      color: var(--orange);
      font-size: 16px;
    }

    .stars-row.small {
      font-size: 14px;
    }

    .rating-bars {
      display: flex;
      flex-direction: column;
      gap: 10px;
    }

    .bar-row {
      display: grid;
      grid-template-columns: 44px minmax(0, 1fr) 44px;
      align-items: center;
      gap: 12px;
      font-size: 14px;
      color: var(--dark-gray);
    }

    .bar-label {
      display: inline-flex;
      align-items: center;
      gap: 4px;
    }

    .bar-label i {
      color: var(--orange);
      font-size: 12px;
    }

    .bar-track {
      height: 8px;
      border-radius: 8px;
      background: var(--white-grey);
      overflow: hidden;
    }

    .bar-fill {
      height: 100%;
      background: var(--orange);
      border-radius: 8px;
    }

    .bar-pct {
      text-align: right;
    }

    .review-form,
    .leave-comment-box {
      padding: 24px;
      display: flex;
      flex-direction: column;
      gap: 16px;
      background: var(--white);
    }

    .review-form h4,
    .leave-comment-box h4 {
      font-size: 20px;
    }

    .star-picker {
      display: inline-flex;
      align-items: center;
      gap: 8px;
    }

    .star-btn {
      border: none;
      background: transparent;
      color: var(--light-grey);
      font-size: 20px;
      cursor: pointer;
      padding: 2px;
      transition: color 0.15s ease;
    }

    .star-btn.is-selected {
      color: var(--orange);
    }

    .rating-chosen {
      font-size: 14px;
      color: var(--dark-gray);
      margin-left: 6px;
    }

    .review-form textarea,
    .comment-form textarea {
      width: 100%;
      padding: 12px 14px;
      border: 1px solid var(--grey);
      border-radius: 8px;
      font-size: 16px;
      resize: vertical;
      outline: none;
    }

    .review-form textarea:focus,
    .comment-form textarea:focus {
      border-color: var(--primary);
    }

    .comment-form textarea.is-invalid {
      border-color: var(--red);
    }

    .reviews-list,
    .disc-list {
      display: flex;
      flex-direction: column;
      gap: 14px;
    }

    .review-card {
      background: var(--white);
      border: 1px solid var(--light-grey);
      border-radius: 14px;
      padding: 20px;
      display: flex;
      flex-direction: column;
      gap: 10px;
    }

    .review-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      flex-wrap: wrap;
    }

    .review-head > div {
      display: flex;
      align-items: center;
      gap: 10px;
    }

    .review-date,
    .disc-date {
      font-size: 14px;
      color: var(--grey);
    }

    .review-comment,
    .disc-body {
      color: var(--dark-gray);
      font-size: 16px;
      line-height: 1.6;
    }

    .discussion-section {
      display: flex;
      flex-direction: column;
      gap: 20px;
    }

    .disc-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
    }

    .disc-head h3 {
      font-size: 26px;
    }

    .disc-count {
      font-size: 15px;
      color: var(--dark-gray);
    }

    .disc-item {
      padding: 20px;
      display: flex;
      flex-direction: column;
      gap: 10px;
    }

    .disc-item-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      flex-wrap: wrap;
    }

    .disc-meta-actions {
      display: inline-flex;
      align-items: center;
      gap: 8px;
    }

    .disc-action-btn {
      border: 1px solid var(--light-grey);
      background: var(--white);
      color: var(--dark-gray);
      border-radius: 6px;
      padding: 4px 8px;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      font-size: 13px;
    }

    .disc-action-btn:hover {
      border-color: var(--primary);
      color: var(--primary);
    }

    .disc-action-btn.is-danger:hover {
      border-color: var(--red);
      color: var(--red);
    }

    .disc-edit-box {
      display: flex;
      flex-direction: column;
      gap: 10px;
    }

    .disc-edit-box textarea {
      width: 100%;
      padding: 10px 12px;
      border: 1px solid var(--grey);
      border-radius: 8px;
      font-family: inherit;
      font-size: 15px;
    }

    .disc-edit-actions {
      display: flex;
      gap: 8px;
    }

    .btn-sm {
      padding: 6px 14px;
      font-size: 14px;
    }

    .disc-author {
      display: inline-flex;
      align-items: center;
      gap: 10px;
    }

    .role-badge {
      padding: 2px 10px;
      border-radius: 12px;
      background: var(--white-grey);
      color: var(--dark-gray);
      font-size: 13px;
      text-transform: capitalize;
    }

    .comment-hint {
      color: var(--dark-gray);
      font-size: 15px;
    }

    .login-prompt {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
      flex-wrap: wrap;
      padding: 16px;
      border-radius: 10px;
      background: var(--white-grey);
      font-size: 16px;
      color: var(--dark-gray);
    }

    .comment-form {
      display: flex;
      flex-direction: column;
      gap: 14px;
      align-items: flex-start;
    }

    .field-group {
      width: 100%;
      display: flex;
      flex-direction: column;
      gap: 6px;
    }

    .field-error {
      color: var(--red);
      font-size: 14px;
    }

    .sr-only {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip: rect(0, 0, 0, 0);
      white-space: nowrap;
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

    @media (max-width: 680px) {
      .tabs-bar {
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }

      .instructor-card,
      .rating-summary {
        grid-template-columns: 1fr;
        flex-direction: column;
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
  readonly openModuleIds = signal<number[]>([]);
  readonly openFaqIndex = signal<number | null>(0);
  readonly enrollLoading = signal(false);
  readonly enrollError = signal('');
  readonly enrollSuccess = signal('');

  readonly reviewLoading = signal(false);
  readonly reviewError = signal('');
  readonly reviewSuccess = signal('');

  readonly discussionLoading = signal(false);
  readonly discussionError = signal('');
  readonly editingCommentId = signal<number | null>(null);
  readonly editCommentControl = this.fb.nonNullable.control('', [
    Validators.required,
    Validators.minLength(2),
  ]);

  readonly starLevels = [1, 2, 3, 4, 5];
  readonly Math = Math;

  readonly reviewForm = this.fb.nonNullable.group({
    rating: [5, [Validators.required, Validators.min(1), Validators.max(5)]],
    comment: ['', [Validators.required, Validators.minLength(3)]],
  });

  readonly discussionForm = this.fb.nonNullable.group({
    content: ['', [Validators.required, Validators.minLength(2)]],
  });

  readonly tabItems: Array<{ key: CourseTab; label: string }> = [
    { key: 'overview', label: 'Overview' },
    { key: 'curriculum', label: 'Curriculum' },
    { key: 'instructor', label: 'Instructor' },
    { key: 'faqs', label: 'FAQs' },
    { key: 'reviews', label: 'Reviews' },
  ];

  readonly faqs = [
    {
      question: 'What Does Royalty Free Mean?',
      answer:
        'All downloadable templates, starter kits, and UI assets included in this course can be used freely across your academic and portfolio projects without extra licensing fees.',
    },
    {
      question: 'How do assignments and online assessments work?',
      answer:
        'Once enrolled, you can upload assignment deliverables and complete timed quizzes directly from your Student Dashboard or the Course Learning workspace.',
    },
    {
      question: 'Can I track my lesson completion and grades?',
      answer:
        'Yes. Marking lessons complete updates your course progress bar automatically, and graded submissions appear in your Student Dashboard.',
    },
  ];

  readonly coverUrl = computed(() => {
    const c = this.detail()?.course;
    return c ? this.catalog.getCourseCover(c) : '/assets/course-1.png';
  });

  readonly instructorInitials = computed(() => {
    const name = this.detail()?.course.instructor.name ?? 'EP';
    return name
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part.charAt(0).toUpperCase())
      .join('');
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

  isModuleOpen(moduleId: number): boolean {
    return this.openModuleIds().includes(moduleId);
  }

  toggleModule(moduleId: number): void {
    this.openModuleIds.update((ids) =>
      ids.includes(moduleId) ? ids.filter((id) => id !== moduleId) : [...ids, moduleId],
    );
  }

  toggleFaq(idx: number): void {
    this.openFaqIndex.update((curr) => (curr === idx ? null : idx));
  }

  moduleDuration(lessons: Array<{ durationMinutes: number }>): number {
    return lessons.reduce((sum, lesson) => sum + (lesson.durationMinutes || 0), 0);
  }

  lessonIcon(materialType: string): string {
    switch (materialType) {
      case 'video':
        return 'pi-play-circle';
      case 'reading':
        return 'pi-file';
      case 'multimedia':
        return 'pi-desktop';
      default:
        return 'pi-paperclip';
    }
  }

  ratingPercent(star: number): number {
    const payload = this.reviewsPayload();
    if (!payload || payload.totalReviews === 0) return 0;
    const count = payload.breakdown[star] ?? 0;
    return Math.round((count / payload.totalReviews) * 100);
  }

  isInvalid(control: AbstractControl): boolean {
    return control.invalid && (control.dirty || control.touched);
  }

  submitReview(courseId: number): void {
    this.reviewError.set('');
    this.reviewSuccess.set('');
    if (this.reviewForm.invalid) {
      this.reviewForm.markAllAsTouched();
      this.reviewError.set('Please choose a rating and write at least 3 characters.');
      return;
    }

    this.reviewLoading.set(true);
    const { rating, comment } = this.reviewForm.getRawValue();
    this.catalog.submitCourseReview(courseId, { rating, comment }).subscribe({
      next: () => {
        this.reviewLoading.set(false);
        this.reviewSuccess.set('Your review has been saved.');
        this.reviewForm.reset({ rating: 5, comment: '' });
        this.catalog.getCourseReviews(courseId).subscribe({
          next: (res) => this.reviewsPayload.set(res),
          error: () => undefined,
        });
      },
      error: (err: { error?: ApiErrorResponse }) => {
        this.reviewLoading.set(false);
        this.reviewError.set(err?.error?.error?.message ?? 'Could not submit review.');
      },
    });
  }

  submitDiscussion(courseId: number): void {
    this.discussionError.set('');
    if (this.discussionForm.invalid) {
      this.discussionForm.markAllAsTouched();
      return;
    }

    this.discussionLoading.set(true);
    const { content } = this.discussionForm.getRawValue();
    this.catalog.postCourseDiscussion(courseId, { content }).subscribe({
      next: (res) => {
        this.discussionLoading.set(false);
        this.discussions.update((list) => [...list, res.discussion]);
        this.discussionForm.reset({ content: '' });
      },
      error: (err: { error?: ApiErrorResponse }) => {
        this.discussionLoading.set(false);
        this.discussionError.set(err?.error?.error?.message ?? 'Could not post comment.');
      },
    });
  }

  canModifyComment(item: CourseDiscussion): boolean {
    const u = this.auth.user();
    return Boolean(u && (u.id === item.userId || u.role === 'admin'));
  }

  startEditComment(item: CourseDiscussion): void {
    this.editingCommentId.set(item.id);
    this.editCommentControl.setValue(item.content);
    this.discussionError.set('');
  }

  cancelEditComment(): void {
    this.editingCommentId.set(null);
    this.editCommentControl.setValue('');
  }

  saveEditComment(courseId: number, discussionId: number): void {
    if (this.editCommentControl.invalid) return;
    this.discussionLoading.set(true);
    this.discussionError.set('');
    this.catalog
      .updateCourseDiscussion(courseId, discussionId, this.editCommentControl.getRawValue().trim())
      .subscribe({
        next: (res) => {
          this.discussionLoading.set(false);
          this.discussions.update((list) =>
            list.map((d) => (d.id === discussionId ? res.discussion : d)),
          );
          this.editingCommentId.set(null);
        },
        error: (err: { error?: ApiErrorResponse }) => {
          this.discussionLoading.set(false);
          this.discussionError.set(err?.error?.error?.message ?? 'Could not update comment.');
        },
      });
  }

  deleteComment(courseId: number, discussionId: number): void {
    this.discussionLoading.set(true);
    this.discussionError.set('');
    this.catalog.deleteCourseDiscussion(courseId, discussionId).subscribe({
      next: () => {
        this.discussionLoading.set(false);
        this.discussions.update((list) =>
          list.filter((d) => d.id !== discussionId && d.parentId !== discussionId),
        );
        if (this.editingCommentId() === discussionId) {
          this.editingCommentId.set(null);
        }
      },
      error: (err: { error?: ApiErrorResponse }) => {
        this.discussionLoading.set(false);
        this.discussionError.set(err?.error?.error?.message ?? 'Could not delete comment.');
      },
    });
  }

  goToAuth(): void {
    void this.router.navigate(['/login']);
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
        this.openModuleIds.set(res.curriculum.slice(0, 1).map((m) => m.id));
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
