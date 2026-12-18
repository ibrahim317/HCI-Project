import { DatePipe } from '@angular/common';
import { Component, computed, inject, OnInit, signal } from '@angular/core';
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { ProgressBar } from 'primeng/progressbar';
import { Tag } from 'primeng/tag';
import type {
  ApiErrorResponse,
  CourseDiscussion,
  CourseLearningPayload,
  LearningLesson,
} from '../../core/models/lms.models';
import { AuthService } from '../../core/services/auth.service';
import { CatalogService } from '../../core/services/catalog.service';
import { StudentService } from '../../core/services/student.service';
import { BreadcrumbComponent } from '../../shared/components/breadcrumb/breadcrumb.component';

type LearningTab = 'overview' | 'materials' | 'work' | 'qa';

@Component({
  selector: 'app-course-learning-page',
  standalone: true,
  imports: [RouterLink, ReactiveFormsModule, DatePipe, BreadcrumbComponent, ProgressBar, Tag],
  template: `
    <app-breadcrumb
      [items]="[
        { label: 'Homepage', link: '/' },
        { label: 'Student Dashboard', link: '/students' },
        { label: learning()?.course?.title ?? 'Course Learning' },
        { label: activeLesson()?.title ?? 'Lesson' },
      ]"
    />

    <section class="learning-section">
      <div class="edupress-container">
        @if (!auth.isAuthenticated()) {
          <div class="state-card card-surface">
            <h2>Sign in to access course materials</h2>
            <p>You need to be signed in as an enrolled student to open the course player.</p>
            <a routerLink="/auth" class="btn-primary">Login / Register</a>
          </div>
        } @else if (auth.user()?.role === 'instructor') {
          <div class="state-card card-surface">
            <h2>Signed in as Instructor</h2>
            <p>Edit course modules and materials directly from the Instructor Space.</p>
            <a routerLink="/instructors" class="btn-primary">Go to Instructor Space</a>
          </div>
        } @else if (loading()) {
          <div class="state-card card-surface">Loading learning workspace...</div>
        } @else if (errorMessage()) {
          <div class="state-card card-surface">
            <h2>Course Access Unavailable</h2>
            <p>{{ errorMessage() }}</p>
            <div class="state-actions">
              <a [routerLink]="['/courses', courseId()]" class="btn-primary">View Course Details</a>
              <a routerLink="/students" class="btn-outline">Student Dashboard</a>
            </div>
          </div>
        } @else if (learning(); as data) {
          <div class="workspace-grid">
            <!-- Main Column -->
            <div class="workspace-main">
              @if (activeLesson(); as lesson) {
                <!-- Media Stage -->
                <div class="player-card card-surface">
                  <div class="player-top-bar">
                    <span class="module-badge">
                      {{ activeModuleLabel() }} &bull; {{ lesson.materialType }}
                    </span>
                    <span class="duration-badge">
                      <i class="pi pi-clock" aria-hidden="true"></i>
                      {{ lesson.durationMinutes }} min
                    </span>
                  </div>

                  @if (lesson.materialType === 'video' && isDirectVideo(lesson.mediaUrl) && !videoError()) {
                    <video
                      class="video-element"
                      controls
                      [src]="lesson.mediaUrl"
                      (error)="videoError.set(true)"
                    ></video>
                  } @else {
                    <div class="stage-placeholder">
                      <div class="stage-icon">
                        <i class="pi" [class]="materialIcon(lesson.materialType)" aria-hidden="true"></i>
                      </div>
                      <h2>{{ lesson.title }}</h2>
                      <p>
                        {{
                          lesson.materialType === 'reading'
                            ? 'Reading material — review the full notes and attachments below.'
                            : 'Interactive lesson stage — track progress and download resources below.'
                        }}
                      </p>
                      @if (lesson.mediaUrl) {
                        <a
                          [href]="lesson.mediaUrl"
                          target="_blank"
                          rel="noopener noreferrer"
                          class="btn-primary stage-link"
                        >
                          <i class="pi pi-external-link" aria-hidden="true"></i>
                          Open External Resource
                        </a>
                      }
                    </div>
                  }
                </div>

                <!-- Lesson Action Header -->
                <div class="lesson-action-bar card-surface">
                  <div class="lesson-meta-block">
                    <h1>{{ lesson.title }}</h1>
                    <p>
                      Instructor: <strong>{{ data.course.instructorName }}</strong>
                      @if (data.course.categoryName) {
                        &bull; {{ data.course.categoryName }}
                      }
                    </p>
                  </div>

                  <div class="lesson-actions">
                    <button
                      type="button"
                      class="complete-btn"
                      [class.is-completed]="lesson.completed"
                      [disabled]="toggleLoading()"
                      (click)="toggleComplete(lesson)"
                    >
                      <i
                        class="pi"
                        [class.pi-check-circle]="lesson.completed"
                        [class.pi-circle]="!lesson.completed"
                        aria-hidden="true"
                      ></i>
                      {{ lesson.completed ? 'Completed ✓' : 'Mark Complete' }}
                    </button>

                    @if (hasNextLesson()) {
                      <button type="button" class="btn-primary next-btn" (click)="goToNextLesson()">
                        Next Lesson &rarr;
                      </button>
                    }
                  </div>
                </div>
              } @else {
                <div class="state-card card-surface">
                  <h3>No lessons available yet</h3>
                  <p>Check back soon or review your course assignments and assessments.</p>
                </div>
              }

              <!-- Lesson Content Tabs -->
              @if (activeLesson(); as lesson) {
                <div class="content-tabs card-surface">
                  <div class="tabs-bar" role="tablist" aria-label="Lesson materials tabs">
                    <button
                      type="button"
                      class="tab-btn"
                      [class.is-active]="activeTab() === 'overview'"
                      (click)="activeTab.set('overview')"
                    >
                      Overview &amp; Readings
                    </button>
                    <button
                      type="button"
                      class="tab-btn"
                      [class.is-active]="activeTab() === 'materials'"
                      (click)="activeTab.set('materials')"
                    >
                      Downloadable Materials ({{ lesson.attachments.length }})
                    </button>
                    <button
                      type="button"
                      class="tab-btn"
                      [class.is-active]="activeTab() === 'work'"
                      (click)="activeTab.set('work')"
                    >
                      Assignments &amp; Quizzes
                    </button>
                    <button
                      type="button"
                      class="tab-btn"
                      [class.is-active]="activeTab() === 'qa'"
                      (click)="activeTab.set('qa')"
                    >
                      Q&amp;A Discussion ({{ discussions().length }})
                    </button>
                  </div>

                  <div class="tab-panel">
                    @if (activeTab() === 'overview') {
                      <div class="reading-panel">
                        <h3>Lesson Reading &amp; Key Concepts</h3>
                        <p class="reading-body">
                          {{ lesson.content || data.course.description || 'Review the lesson media above and download attached materials for practice.' }}
                        </p>
                      </div>
                    } @else if (activeTab() === 'materials') {
                      <div class="materials-panel">
                        <h3>Course Materials &amp; Attachments</h3>
                        @if (lesson.attachments.length === 0) {
                          <p class="muted-text">No downloadable attachments for this lesson.</p>
                        } @else {
                          <div class="attachment-list">
                            @for (att of lesson.attachments; track att.id) {
                              <div class="attachment-row">
                                <div class="att-info">
                                  <span class="att-icon"><i class="pi pi-file" aria-hidden="true"></i></span>
                                  <div>
                                    <strong>{{ att.fileName }}</strong>
                                    <span>{{ formatFileSize(att.fileSizeBytes) }} &bull; {{ att.mimeType }}</span>
                                  </div>
                                </div>
                                <a
                                  [href]="att.fileUrl"
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  download
                                  class="btn-outline att-dl-btn"
                                >
                                  <i class="pi pi-download" aria-hidden="true"></i>
                                  Download
                                </a>
                              </div>
                            }
                          </div>
                        }
                      </div>
                    } @else if (activeTab() === 'work') {
                      <div class="work-panel">
                        <h3>Assignments &amp; Assessments</h3>
                        @if (data.assignments.length === 0 && data.assessments.length === 0) {
                          <p class="muted-text">No assignments or quizzes assigned to this course yet.</p>
                        } @else {
                          <div class="work-cards">
                            @for (a of data.assignments; track a.id) {
                              <div class="work-item-row">
                                <div>
                                  <span class="work-kind">Assignment</span>
                                  <strong>{{ a.title }}</strong>
                                  <span class="work-sub">
                                    Max {{ a.maxPoints }} pts
                                    @if (a.dueDate) {
                                      &bull; Due {{ a.dueDate | date: 'mediumDate' }}
                                    }
                                    @if (a.submissionScore !== null) {
                                      &bull; Score: {{ a.submissionScore }}/{{ a.maxPoints }}
                                    }
                                  </span>
                                </div>
                                <a
                                  routerLink="/students/work"
                                  [queryParams]="{ assignmentId: a.id }"
                                  class="btn-primary work-open-btn"
                                >
                                  {{ a.submissionId ? 'View Submission' : 'Submit Assignment' }}
                                </a>
                              </div>
                            }
                            @for (q of data.assessments; track q.id) {
                              <div class="work-item-row">
                                <div>
                                  <span class="work-kind is-quiz">Assessment Quiz</span>
                                  <strong>{{ q.title }}</strong>
                                  <span class="work-sub">
                                    {{ q.timeLimitMinutes }} min &bull; Passing {{ q.passingScore }}%
                                    @if (q.latestScore !== null && q.latestMaxScore !== null) {
                                      &bull; Latest: {{ q.latestScore }}/{{ q.latestMaxScore }}
                                    }
                                  </span>
                                </div>
                                <a
                                  routerLink="/students/work"
                                  [queryParams]="{ assessmentId: q.id }"
                                  class="btn-primary work-open-btn"
                                >
                                  {{ q.latestStatus ? 'Retake / Results' : 'Take Quiz' }}
                                </a>
                              </div>
                            }
                          </div>
                        }
                      </div>
                    } @else {
                      <div class="qa-panel">
                        <h3>Lesson Q&amp;A Discussion</h3>

                        @if (discussions().length === 0) {
                          <p class="muted-text">No questions for this lesson yet. Ask the first one below!</p>
                        } @else {
                          <div class="qa-list">
                            @for (item of discussions(); track item.id) {
                              <article class="qa-item">
                                <div class="qa-head">
                                  <div>
                                    <strong>{{ item.userName }}</strong>
                                    <span class="qa-role">{{ item.userRole }}</span>
                                  </div>
                                  <span class="qa-date">{{ item.createdAt | date: 'mediumDate' }}</span>
                                </div>
                                <p>{{ item.content }}</p>
                              </article>
                            }
                          </div>
                        }

                        <form [formGroup]="qaForm" (ngSubmit)="submitQuestion(data.course.id, lesson.id)" class="qa-form" novalidate>
                          <textarea
                            rows="3"
                            formControlName="content"
                            placeholder="Ask a question about this lesson..."
                            [class.is-invalid]="isInvalid(qaForm.controls.content)"
                          ></textarea>
                          @if (isInvalid(qaForm.controls.content)) {
                            <span class="field-error">Please type your question first.</span>
                          }
                          @if (discussionError()) {
                            <span class="field-error">{{ discussionError() }}</span>
                          }
                          <button type="submit" class="btn-primary" [disabled]="discussionLoading()">
                            {{ discussionLoading() ? 'Posting...' : 'Post Question' }}
                          </button>
                        </form>
                      </div>
                    }
                  </div>
                </div>
              }
            </div>

            <!-- Curriculum Sidebar -->
            <aside class="workspace-sidebar">
              <!-- Course Progress -->
              <div class="sidebar-card card-surface">
                <div class="progress-head">
                  <h3>Course Progress</h3>
                  <span class="progress-pct" [class.is-done]="data.enrollment.progress === 100">
                    {{ data.enrollment.progress }}%
                  </span>
                </div>
                <p class="progress-sub">
                  {{ data.enrollment.completedLessons }} of {{ data.enrollment.totalLessons }} Lessons Completed
                </p>
                <p-progressbar
                  [value]="data.enrollment.progress"
                  [showValue]="false"
                  [styleClass]="data.enrollment.progress === 100 ? 'is-complete' : ''"
                />
              </div>

              <!-- Course Curriculum Accordion -->
              <div class="sidebar-card card-surface">
                <h3 class="sidebar-title">Course Curriculum</h3>

                <div class="module-list">
                  @for (mod of data.modules; track mod.id) {
                    <div class="mod-box">
                      <button
                        type="button"
                        class="mod-header"
                        [attr.aria-expanded]="isModuleOpen(mod.id)"
                        (click)="toggleModule(mod.id)"
                      >
                        <span class="mod-title">
                          <i
                            class="pi"
                            [class.pi-angle-down]="isModuleOpen(mod.id)"
                            [class.pi-angle-right]="!isModuleOpen(mod.id)"
                            aria-hidden="true"
                          ></i>
                          {{ mod.title }}
                        </span>
                        <span class="mod-count">
                          {{ completedCount(mod.lessons) }}/{{ mod.lessons.length }}
                        </span>
                      </button>

                      @if (isModuleOpen(mod.id)) {
                        <div class="mod-lessons">
                          @for (lesson of mod.lessons; track lesson.id) {
                            <button
                              type="button"
                              class="curr-lesson-btn"
                              [class.is-active]="activeLesson()?.id === lesson.id"
                              (click)="selectLesson(lesson)"
                            >
                              <div class="cl-left">
                                <span
                                  class="cl-status-dot"
                                  [class.is-done]="lesson.completed"
                                  [class.is-playing]="activeLesson()?.id === lesson.id && !lesson.completed"
                                >
                                  @if (lesson.completed) {
                                    <i class="pi pi-check" aria-hidden="true"></i>
                                  } @else if (activeLesson()?.id === lesson.id) {
                                    <i class="pi pi-play" aria-hidden="true"></i>
                                  }
                                </span>
                                <div class="cl-text">
                                  <strong>{{ lesson.title }}</strong>
                                  <span>{{ lesson.materialType }} &bull; {{ lesson.durationMinutes }} min</span>
                                </div>
                              </div>
                              <p-tag
                                [value]="
                                  lesson.completed
                                    ? 'Done'
                                    : activeLesson()?.id === lesson.id
                                      ? 'Playing'
                                      : 'Pending'
                                "
                                [severity]="
                                  lesson.completed
                                    ? 'success'
                                    : activeLesson()?.id === lesson.id
                                      ? 'warn'
                                      : 'secondary'
                                "
                              />
                            </button>
                          }
                        </div>
                      }
                    </div>
                  }

                  @if (data.ungroupedLessons.length > 0) {
                    <div class="mod-box">
                      <div class="mod-header static">
                        <span class="mod-title">Additional Lessons</span>
                        <span class="mod-count">
                          {{ completedCount(data.ungroupedLessons) }}/{{ data.ungroupedLessons.length }}
                        </span>
                      </div>
                      <div class="mod-lessons">
                        @for (lesson of data.ungroupedLessons; track lesson.id) {
                          <button
                            type="button"
                            class="curr-lesson-btn"
                            [class.is-active]="activeLesson()?.id === lesson.id"
                            (click)="selectLesson(lesson)"
                          >
                            <div class="cl-left">
                              <span class="cl-status-dot" [class.is-done]="lesson.completed">
                                @if (lesson.completed) {
                                  <i class="pi pi-check" aria-hidden="true"></i>
                                }
                              </span>
                              <div class="cl-text">
                                <strong>{{ lesson.title }}</strong>
                                <span>{{ lesson.materialType }} &bull; {{ lesson.durationMinutes }} min</span>
                              </div>
                            </div>
                            <span class="cl-badge" [class.is-done]="lesson.completed">
                              {{ lesson.completed ? 'Done' : activeLesson()?.id === lesson.id ? 'Playing' : 'Pending' }}
                            </span>
                          </button>
                        }
                      </div>
                    </div>
                  }
                </div>

                @if (data.assignments.length > 0 || data.assessments.length > 0) {
                  <div class="quick-work-list">
                    <h4>Coursework</h4>
                    @for (a of data.assignments; track a.id) {
                      <a
                        routerLink="/students/work"
                        [queryParams]="{ assignmentId: a.id }"
                        class="work-jump-link"
                      >
                        <div>
                          <strong>{{ a.title }}</strong>
                          <span>Assignment &bull; {{ a.maxPoints }} pts</span>
                        </div>
                        <span class="work-pill" [class.is-done]="a.submissionStatus === 'graded'">
                          {{ a.submissionStatus ?? 'Pending' }}
                        </span>
                      </a>
                    }
                    @for (q of data.assessments; track q.id) {
                      <a
                        routerLink="/students/work"
                        [queryParams]="{ assessmentId: q.id }"
                        class="work-jump-link"
                      >
                        <div>
                          <strong>{{ q.title }}</strong>
                          <span>Quiz &bull; {{ q.timeLimitMinutes }} min</span>
                        </div>
                        <span class="work-pill" [class.is-done]="q.latestStatus === 'graded'">
                          {{ q.latestStatus ?? 'Start' }}
                        </span>
                      </a>
                    }
                  </div>
                }
              </div>
            </aside>
          </div>
        }
      </div>
    </section>
  `,
  styles: `
    .learning-section {
      padding: 40px 0 60px;
    }

    .state-card {
      padding: 40px 28px;
      text-align: center;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 14px;
      color: var(--dark-gray);
    }

    .state-actions {
      display: flex;
      gap: 12px;
      flex-wrap: wrap;
      justify-content: center;
    }

    .workspace-grid {
      display: grid;
      grid-template-columns: minmax(0, 1fr) 400px;
      gap: 30px;
      align-items: start;
    }

    .workspace-main {
      display: flex;
      flex-direction: column;
      gap: 24px;
    }

    .player-card {
      overflow: hidden;
      background: #141414;
      color: var(--white);
      border-color: #242424;
    }

    .player-top-bar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 14px 20px;
      background: #1d1d1d;
      border-bottom: 1px solid #2b2b2b;
      font-size: 14px;
    }

    .module-badge {
      padding: 4px 12px;
      border-radius: 16px;
      background: var(--primary);
      color: var(--white);
      font-weight: 500;
      text-transform: capitalize;
    }

    .duration-badge {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      color: var(--light-grey);
    }

    .video-element {
      width: 100%;
      aspect-ratio: 16 / 9;
      display: block;
      background: #000000;
    }

    .stage-placeholder {
      min-height: 360px;
      padding: 40px 28px;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      text-align: center;
      gap: 14px;
      background: radial-gradient(circle at top right, rgba(255, 120, 45, 0.16), transparent 60%), #141414;
    }

    .stage-icon {
      width: 68px;
      height: 68px;
      border-radius: 50%;
      background: rgba(255, 120, 45, 0.18);
      color: var(--primary);
      display: inline-flex;
      align-items: center;
      justify-content: center;
      font-size: 28px;
    }

    .stage-placeholder h2 {
      color: var(--white);
      font-size: 24px;
    }

    .stage-placeholder p {
      color: var(--grey);
      font-size: 16px;
      max-width: 520px;
    }

    .stage-link {
      margin-top: 6px;
    }

    .lesson-action-bar {
      padding: 22px 24px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 18px;
      flex-wrap: wrap;
    }

    .lesson-meta-block h1 {
      font-size: 26px;
    }

    .lesson-meta-block p {
      margin-top: 6px;
      font-size: 15px;
      color: var(--dark-gray);
    }

    .lesson-meta-block strong {
      color: var(--black);
      font-weight: 500;
    }

    .lesson-actions {
      display: flex;
      align-items: center;
      gap: 12px;
      flex-wrap: wrap;
    }

    .complete-btn {
      height: 46px;
      padding: 0 20px;
      border-radius: 24px;
      border: 2px solid var(--grey);
      background: var(--white);
      color: var(--black);
      font-size: 16px;
      font-weight: 500;
      display: inline-flex;
      align-items: center;
      gap: 8px;
      cursor: pointer;
      transition: all 0.2s ease;
    }

    .complete-btn:hover:not(:disabled) {
      border-color: var(--green);
      color: var(--green);
    }

    .complete-btn.is-completed {
      border-color: var(--green);
      background: #f0fbe9;
      color: #2c6d0d;
    }

    .next-btn {
      height: 46px;
      padding: 0 22px;
      font-size: 16px;
    }

    .workspace-sidebar {
      display: flex;
      flex-direction: column;
      gap: 20px;
      position: sticky;
      top: 92px;
    }

    .sidebar-card {
      padding: 22px;
      display: flex;
      flex-direction: column;
      gap: 14px;
    }

    .progress-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
    }

    .progress-head h3,
    .sidebar-title {
      font-size: 20px;
    }

    .progress-pct {
      font-family: var(--font-heading);
      font-size: 20px;
      font-weight: 700;
      color: var(--primary);
    }

    .progress-pct.is-done {
      color: var(--green);
    }

    .progress-sub {
      font-size: 14px;
      color: var(--dark-gray);
    }

    .progress-track {
      height: 8px;
      border-radius: 8px;
      background: var(--light-grey);
      overflow: hidden;
    }

    .progress-fill {
      height: 100%;
      border-radius: 8px;
      background: var(--primary);
      transition: width 0.25s ease;
    }

    .progress-fill.is-done {
      background: var(--green);
    }

    .module-list {
      display: flex;
      flex-direction: column;
      gap: 12px;
    }

    .mod-box {
      border: 1px solid var(--light-grey);
      border-radius: 12px;
      overflow: hidden;
    }

    .mod-header {
      width: 100%;
      padding: 12px 14px;
      border: none;
      background: var(--white-grey);
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      font-size: 15px;
      font-weight: 600;
      color: var(--black);
      cursor: pointer;
      text-align: left;
    }

    .mod-header.static {
      cursor: default;
    }

    .mod-title {
      display: inline-flex;
      align-items: center;
      gap: 8px;
    }

    .mod-count {
      font-size: 13px;
      color: var(--dark-gray);
      white-space: nowrap;
    }

    .mod-lessons {
      display: flex;
      flex-direction: column;
    }

    .curr-lesson-btn {
      width: 100%;
      padding: 12px 14px;
      border: none;
      border-top: 1px solid var(--white-grey);
      background: var(--white);
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      text-align: left;
      cursor: pointer;
      transition: background-color 0.15s ease;
    }

    .curr-lesson-btn:hover {
      background: #fff9f5;
    }

    .curr-lesson-btn.is-active {
      background: #fff2ea;
    }

    .cl-left {
      display: flex;
      align-items: center;
      gap: 10px;
      min-width: 0;
    }

    .cl-status-dot {
      width: 24px;
      height: 24px;
      border-radius: 50%;
      border: 1px solid var(--light-grey);
      background: var(--white);
      color: var(--grey);
      display: inline-flex;
      align-items: center;
      justify-content: center;
      font-size: 11px;
      flex-shrink: 0;
    }

    .cl-status-dot.is-done {
      border-color: var(--green);
      background: var(--green);
      color: var(--white);
    }

    .cl-status-dot.is-playing {
      border-color: var(--primary);
      background: var(--primary);
      color: var(--white);
    }

    .cl-text {
      display: flex;
      flex-direction: column;
      gap: 2px;
      min-width: 0;
    }

    .cl-text strong {
      font-size: 14px;
      color: var(--black);
      font-weight: 500;
    }

    .cl-text span {
      font-size: 12px;
      color: var(--dark-gray);
      text-transform: capitalize;
    }

    .cl-badge {
      padding: 3px 9px;
      border-radius: 12px;
      background: var(--white-grey);
      color: var(--dark-gray);
      font-size: 12px;
      font-weight: 500;
      flex-shrink: 0;
    }

    .cl-badge.is-done {
      background: #f0fbe9;
      color: #2c6d0d;
    }

    .cl-badge.is-playing {
      background: var(--primary);
      color: var(--white);
    }

    .quick-work-list {
      border-top: 1px solid var(--light-grey);
      padding-top: 14px;
      display: flex;
      flex-direction: column;
      gap: 10px;
    }

    .quick-work-list h4 {
      font-size: 16px;
    }

    .work-jump-link {
      padding: 10px 12px;
      border: 1px solid var(--light-grey);
      border-radius: 10px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      transition: border-color 0.2s ease;
    }

    .work-jump-link:hover {
      border-color: var(--primary);
    }

    .work-jump-link strong {
      display: block;
      font-size: 14px;
      color: var(--black);
    }

    .work-jump-link span {
      font-size: 12px;
      color: var(--dark-gray);
    }

    .work-pill {
      padding: 3px 10px;
      border-radius: 12px;
      background: #fff2ea;
      color: var(--primary);
      font-size: 12px;
      font-weight: 500;
      text-transform: capitalize;
      white-space: nowrap;
    }

    .work-pill.is-done {
      background: #f0fbe9;
      color: #2c6d0d;
    }

    .content-tabs {
      overflow: hidden;
    }

    .tabs-bar {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      border-bottom: 1px solid var(--light-grey);
    }

    .tab-btn {
      padding: 16px 10px;
      border: none;
      border-right: 1px solid var(--light-grey);
      background: var(--white);
      font-family: var(--font-heading);
      font-size: 15px;
      font-weight: 600;
      color: var(--black);
      cursor: pointer;
      transition: background-color 0.2s ease, color 0.2s ease;
    }

    .tab-btn:last-child {
      border-right: none;
    }

    .tab-btn.is-active {
      background: var(--white-grey);
      color: var(--primary);
    }

    .tab-panel {
      padding: 26px;
      background: var(--white-grey);
    }

    .reading-panel,
    .materials-panel,
    .work-panel,
    .qa-panel {
      display: flex;
      flex-direction: column;
      gap: 16px;
    }

    .tab-panel h3 {
      font-size: 20px;
    }

    .reading-body,
    .muted-text {
      color: var(--dark-gray);
      font-size: 16px;
      line-height: 1.7;
      white-space: pre-line;
    }

    .attachment-list,
    .work-cards,
    .qa-list {
      display: flex;
      flex-direction: column;
      gap: 12px;
    }

    .attachment-row,
    .work-item-row,
    .qa-item {
      background: var(--white);
      border: 1px solid var(--light-grey);
      border-radius: 12px;
      padding: 16px 18px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 14px;
      flex-wrap: wrap;
    }

    .qa-item {
      flex-direction: column;
      align-items: stretch;
      gap: 8px;
    }

    .att-info {
      display: flex;
      align-items: center;
      gap: 12px;
    }

    .att-icon {
      width: 40px;
      height: 40px;
      border-radius: 10px;
      background: #fff2ea;
      color: var(--primary);
      display: inline-flex;
      align-items: center;
      justify-content: center;
    }

    .att-info strong,
    .work-item-row strong {
      display: block;
      font-size: 16px;
      color: var(--black);
    }

    .att-info span,
    .work-sub {
      display: block;
      font-size: 14px;
      color: var(--dark-gray);
    }

    .att-dl-btn,
    .work-open-btn {
      height: 40px;
      padding: 0 16px;
      font-size: 15px;
    }

    .work-kind {
      display: inline-block;
      margin-bottom: 4px;
      padding: 2px 10px;
      border-radius: 12px;
      background: #fff2ea;
      color: var(--primary);
      font-size: 12px;
      font-weight: 600;
    }

    .work-kind.is-quiz {
      background: #eef6ff;
      color: var(--blue);
    }

    .qa-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
    }

    .qa-head > div {
      display: flex;
      align-items: center;
      gap: 8px;
    }

    .qa-role {
      padding: 2px 9px;
      border-radius: 12px;
      background: var(--white-grey);
      color: var(--dark-gray);
      font-size: 12px;
      text-transform: capitalize;
    }

    .qa-date {
      font-size: 13px;
      color: var(--grey);
    }

    .qa-item p {
      color: var(--dark-gray);
      font-size: 15px;
      line-height: 1.6;
    }

    .qa-form {
      display: flex;
      flex-direction: column;
      gap: 10px;
      align-items: flex-start;
      background: var(--white);
      border: 1px solid var(--light-grey);
      border-radius: 12px;
      padding: 18px;
    }

    .qa-form textarea {
      width: 100%;
      padding: 12px 14px;
      border: 1px solid var(--grey);
      border-radius: 8px;
      font-size: 15px;
      resize: vertical;
      outline: none;
    }

    .qa-form textarea:focus {
      border-color: var(--primary);
    }

    .qa-form textarea.is-invalid {
      border-color: var(--red);
    }

    .field-error {
      color: var(--red);
      font-size: 14px;
    }

    @media (max-width: 1024px) {
      .workspace-grid {
        grid-template-columns: 1fr;
      }

      .workspace-sidebar {
        position: static;
      }
    }

    @media (max-width: 700px) {
      .tabs-bar {
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }
    }
  `,
})
export class CourseLearningPage implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly fb = inject(FormBuilder);
  private readonly studentService = inject(StudentService);
  private readonly catalog = inject(CatalogService);
  readonly auth = inject(AuthService);

  readonly courseId = signal(0);
  readonly loading = signal(true);
  readonly errorMessage = signal('');
  readonly learning = signal<CourseLearningPayload | null>(null);
  readonly activeLessonId = signal<number | null>(null);
  readonly activeTab = signal<LearningTab>('overview');
  readonly openModuleIds = signal<number[]>([]);
  readonly toggleLoading = signal(false);
  readonly videoError = signal(false);

  readonly discussions = signal<CourseDiscussion[]>([]);
  readonly discussionLoading = signal(false);
  readonly discussionError = signal('');

  readonly qaForm = this.fb.nonNullable.group({
    content: ['', [Validators.required, Validators.minLength(2)]],
  });

  readonly flatLessons = computed<LearningLesson[]>(() => {
    const data = this.learning();
    if (!data) return [];
    return [...data.modules.flatMap((m) => m.lessons), ...data.ungroupedLessons];
  });

  readonly activeLesson = computed<LearningLesson | null>(() => {
    const lessons = this.flatLessons();
    if (lessons.length === 0) return null;
    const id = this.activeLessonId();
    return lessons.find((l) => l.id === id) ?? lessons[0];
  });

  readonly activeModuleLabel = computed(() => {
    const data = this.learning();
    const lesson = this.activeLesson();
    if (!data || !lesson) return 'Lesson';
    const mod = data.modules.find((m) => m.id === lesson.moduleId);
    return mod ? mod.title : 'Course Lesson';
  });

  readonly hasNextLesson = computed(() => {
    const lessons = this.flatLessons();
    const curr = this.activeLesson();
    if (!curr || lessons.length < 2) return false;
    const idx = lessons.findIndex((l) => l.id === curr.id);
    return idx >= 0 && idx < lessons.length - 1;
  });

  ngOnInit(): void {
    this.route.paramMap.subscribe((params) => {
      const id = Number(params.get('courseId'));
      this.courseId.set(id);
      if (!this.auth.isAuthenticated() || this.auth.user()?.role === 'instructor') {
        this.loading.set(false);
        return;
      }
      if (!Number.isInteger(id) || id <= 0) {
        this.loading.set(false);
        this.errorMessage.set('Invalid course identifier.');
        return;
      }
      this.loadLearning(id);
    });
  }

  selectLesson(lesson: LearningLesson): void {
    this.videoError.set(false);
    this.activeLessonId.set(lesson.id);
    this.loadLessonDiscussions(this.courseId(), lesson.id);
  }

  isModuleOpen(moduleId: number): boolean {
    return this.openModuleIds().includes(moduleId);
  }

  toggleModule(moduleId: number): void {
    this.openModuleIds.update((ids) =>
      ids.includes(moduleId) ? ids.filter((id) => id !== moduleId) : [...ids, moduleId],
    );
  }

  completedCount(lessons: LearningLesson[]): number {
    return lessons.filter((l) => l.completed).length;
  }

  goToNextLesson(): void {
    const lessons = this.flatLessons();
    const curr = this.activeLesson();
    if (!curr) return;
    const idx = lessons.findIndex((l) => l.id === curr.id);
    if (idx >= 0 && idx < lessons.length - 1) {
      this.selectLesson(lessons[idx + 1]);
    }
  }

  toggleComplete(lesson: LearningLesson): void {
    this.toggleLoading.set(true);
    const nextState = !lesson.completed;
    this.studentService.toggleLessonComplete(lesson.id, nextState).subscribe({
      next: (res) => {
        this.toggleLoading.set(false);
        this.learning.update((curr) => {
          if (!curr) return curr;
          return {
            ...curr,
            enrollment: {
              ...curr.enrollment,
              progress: res.courseProgress,
              status: res.enrollmentStatus,
              completedLessons: res.completedLessons,
              totalLessons: res.totalLessons,
            },
            modules: curr.modules.map((m) => ({
              ...m,
              lessons: m.lessons.map((l) =>
                l.id === lesson.id ? { ...l, completed: res.completed } : l,
              ),
            })),
            ungroupedLessons: curr.ungroupedLessons.map((l) =>
              l.id === lesson.id ? { ...l, completed: res.completed } : l,
            ),
          };
        });
      },
      error: () => {
        this.toggleLoading.set(false);
      },
    });
  }

  isDirectVideo(url: string): boolean {
    return /\.(mp4|webm|ogg)(\?.*)?$/i.test(url);
  }

  materialIcon(materialType: string): string {
    switch (materialType) {
      case 'video':
        return 'pi-play-circle';
      case 'reading':
        return 'pi-book';
      case 'multimedia':
        return 'pi-desktop';
      default:
        return 'pi-file';
    }
  }

  isInvalid(control: AbstractControl): boolean {
    return control.invalid && (control.dirty || control.touched);
  }

  formatFileSize(bytes: number): string {
    if (!bytes || bytes <= 0) return 'File';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }

  submitQuestion(courseId: number, lessonId: number): void {
    this.discussionError.set('');
    if (this.qaForm.invalid) {
      this.qaForm.markAllAsTouched();
      return;
    }

    this.discussionLoading.set(true);
    const { content } = this.qaForm.getRawValue();
    this.catalog.postCourseDiscussion(courseId, { lessonId, content }).subscribe({
      next: (res) => {
        this.discussionLoading.set(false);
        this.discussions.update((list) => [...list, res.discussion]);
        this.qaForm.reset({ content: '' });
      },
      error: (err: { error?: ApiErrorResponse }) => {
        this.discussionLoading.set(false);
        this.discussionError.set(err?.error?.error?.message ?? 'Could not post question.');
      },
    });
  }

  private loadLearning(courseId: number): void {
    this.loading.set(true);
    this.errorMessage.set('');
    this.studentService.getCourseLearning(courseId).subscribe({
      next: (res) => {
        this.learning.set(res);
        this.openModuleIds.set(res.modules.map((m) => m.id));
        const all = [...res.modules.flatMap((m) => m.lessons), ...res.ungroupedLessons];
        const firstIncomplete = all.find((l) => !l.completed) ?? all[0] ?? null;
        if (firstIncomplete) {
          this.activeLessonId.set(firstIncomplete.id);
          this.loadLessonDiscussions(courseId, firstIncomplete.id);
        }
        this.loading.set(false);
      },
      error: (err: { error?: ApiErrorResponse }) => {
        this.loading.set(false);
        this.errorMessage.set(
          err?.error?.error?.message ?? 'Enroll in this course to access learning materials.',
        );
      },
    });
  }

  private loadLessonDiscussions(courseId: number, lessonId: number): void {
    this.catalog.getCourseDiscussions(courseId, lessonId).subscribe({
      next: (res) => this.discussions.set(res.discussions),
      error: () => undefined,
    });
  }
}
