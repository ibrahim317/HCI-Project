import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, OnInit, signal } from '@angular/core';
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { MessageService } from 'primeng/api';
import { ProgressBar } from 'primeng/progressbar';
import { TableModule } from 'primeng/table';
import { Tag } from 'primeng/tag';
import { debounceTime, distinctUntilChanged } from 'rxjs';
import type {
  ApiErrorResponse,
  InstructorCourseProgress,
  InstructorDashboardPayload,
  InstructorSubmission,
} from '../../core/models/lms.models';
import { AuthService } from '../../core/services/auth.service';
import { InstructorService } from '../../core/services/instructor.service';
import {
  BreadcrumbComponent,
  type BreadcrumbItem,
} from '../../shared/components/breadcrumb/breadcrumb.component';
import { InstructorCourseStudioComponent } from './instructor-course-studio.component';

type InstructorTab = 'overview' | 'grading' | 'progress';

@Component({
  selector: 'app-instructors-page',
  standalone: true,
  imports: [
    RouterLink,
    DatePipe,
    ReactiveFormsModule,
    BreadcrumbComponent,
    InstructorCourseStudioComponent,
    Tag,
    ProgressBar,
    TableModule,
  ],
  template: `
    <app-breadcrumb [items]="breadcrumbItems()" />

    <section class="instructor-section">
      <div class="learnsphere-container">
        @if (!auth.isAuthenticated()) {
          <div class="state-card card-surface">
            <h1>Sign in to access your Instructor Dashboard</h1>
            <p>Manage your courses, grade student work, and follow learner progress.</p>
            <a routerLink="/login" class="btn-primary">Login</a>
          </div>
        } @else if (auth.user()?.role !== 'instructor' && auth.user()?.role !== 'admin') {
          <div class="state-card card-surface">
            <h1>Instructor access required</h1>
            <p>This space is available to instructor accounts.</p>
            <a routerLink="/students" class="btn-primary">Go to Student Dashboard</a>
          </div>
        } @else {
          <header class="dashboard-heading">
            <div>
              <p class="eyebrow">Instructor space</p>
              <h1>Welcome back, {{ auth.user()?.name }}</h1>
              <p>Create courses, upload materials, administer assessments, and monitor student engagement.</p>
            </div>
            <div class="heading-actions">
              <button type="button" class="btn-outline-primary" (click)="setTab('grading')">
                Grading Queue ({{ dashboard()?.kpis?.pendingGrading ?? 0 }})
              </button>
              <button type="button" class="btn-primary" (click)="requestNewCourse()">
                <i class="pi pi-plus" aria-hidden="true"></i> Create New Course
              </button>
            </div>
          </header>

          @if (dashboardLoading()) {
            <div class="state-card card-surface">Loading your instructor dashboard...</div>
          } @else if (dashboardError()) {
            <div class="state-card card-surface error-state">
              <h2>Unable to load your dashboard</h2>
              <p>{{ dashboardError() }}</p>
              <button type="button" class="btn-primary" (click)="loadDashboard()">Try again</button>
            </div>
          } @else if (dashboard(); as data) {
            @if (dashboardRefreshError()) {
              <div class="inline-error" role="alert">{{ dashboardRefreshError() }}</div>
            }

            <!-- KPI Cards -->
            <div class="kpi-grid">
              <article class="kpi-card card-surface">
                <span class="kpi-icon"><i class="pi pi-book" aria-hidden="true"></i></span>
                <div>
                  <p>Active courses</p>
                  <strong>{{ data.kpis.activeCourses }}</strong>
                </div>
                <small>{{ data.kpis.draftCourses }} draft courses</small>
              </article>

              <article class="kpi-card card-surface">
                <span class="kpi-icon blue"><i class="pi pi-users" aria-hidden="true"></i></span>
                <div>
                  <p>Enrolled students</p>
                  <strong>{{ data.kpis.totalStudents }}</strong>
                </div>
                <small>Across your courses</small>
              </article>

              <article class="kpi-card card-surface">
                <span class="kpi-icon orange"><i class="pi pi-file-edit" aria-hidden="true"></i></span>
                <div>
                  <p>Pending grading</p>
                  <strong>{{ data.kpis.pendingGrading }}</strong>
                </div>
                <small>{{ pendingAssignments() }} Assignments &middot; {{ pendingAssessments() }} Quizzes</small>
              </article>

              <article class="kpi-card card-surface">
                <span class="kpi-icon green"><i class="pi pi-chart-line" aria-hidden="true"></i></span>
                <div>
                  <p>Average engagement</p>
                  <strong>{{ data.kpis.averageEngagement }}%</strong>
                </div>
                <small>Lesson completion rate</small>
              </article>
            </div>

            <!-- Navigation Tabs -->
            <nav class="dashboard-tabs" aria-label="Instructor dashboard sections">
              <button type="button" [class.active]="activeTab() === 'overview'" (click)="setTab('overview')">
                <i class="pi pi-th-large" aria-hidden="true"></i> Overview &amp; Course Builder
              </button>
              <button type="button" [class.active]="activeTab() === 'grading'" (click)="setTab('grading')">
                <i class="pi pi-file-edit" aria-hidden="true"></i> Grading
                @if (data.kpis.pendingGrading > 0) {
                  <span class="tab-count">{{ data.kpis.pendingGrading }}</span>
                }
              </button>
              <button type="button" [class.active]="activeTab() === 'progress'" (click)="setTab('progress')">
                <i class="pi pi-chart-bar" aria-hidden="true"></i> Student Progress
              </button>
            </nav>

            <!-- Tab 1: Overview & Course Studio -->
            @if (activeTab() === 'overview') {
              <app-instructor-course-studio
                [courses]="data.courses"
                [resetRequest]="newCourseRequest()"
                (dashboardChanged)="refreshDashboard()"
                (monitorProgress)="openCourseProgress($event)"
              />
            } @else if (activeTab() === 'grading') {
              <!-- Tab 2: Grading Queue & Panel (Reactive Forms) -->
              <section class="grading-panel">
                <form [formGroup]="gradingFilterForm" class="grading-toolbar" (ngSubmit)="loadSubmissions()">
                  <label class="grading-select">
                    <span>Course</span>
                    <select formControlName="courseId">
                      <option value="all">All courses</option>
                      @for (course of data.courses; track course.id) {
                        <option [value]="course.id">{{ course.title }}</option>
                      }
                    </select>
                  </label>

                  <label class="grading-select">
                    <span>Type</span>
                    <select formControlName="type">
                      <option value="assignment">Assignments (Uploads)</option>
                      <option value="assessment">Quizzes (Manual Review)</option>
                      <option value="all">All Types</option>
                    </select>
                  </label>

                  <label class="grading-select">
                    <span>Filter</span>
                    <select formControlName="status">
                      <option value="pending">Pending Grading ({{ pendingCount() }})</option>
                      <option value="all">All submissions</option>
                      <option value="graded">Graded</option>
                    </select>
                  </label>

                  <label class="grading-search">
                    <span class="sr-only">Search student or assignment</span>
                    <i class="pi pi-search" aria-hidden="true"></i>
                    <input
                      type="search"
                      formControlName="search"
                      placeholder="Search student by name..."
                    />
                    <button type="submit" aria-label="Search">Search</button>
                  </label>
                </form>

                @if (submissionError()) {
                  <div class="inline-error" role="alert">{{ submissionError() }}</div>
                }

                @if (submissionsLoading()) {
                  <div class="loading-note">Loading submissions...</div>
                } @else if (submissions().length === 0) {
                  <div class="empty-state card-surface">
                    <span><i class="pi pi-check-circle" aria-hidden="true"></i></span>
                    <h3>Nothing to review</h3>
                    <p>There are no submissions matching these filters.</p>
                  </div>
                } @else {
                  <div class="grading-columns">
                    <section class="submission-queue card-surface">
                      <div class="queue-heading">
                        <h2>Student Submissions &amp; Course Progress</h2>
                        <p>{{ pendingCount() }} pending grading</p>
                      </div>
                      <div class="queue-items">
                        @for (submission of submissions(); track submission.submissionType + '-' + submission.id) {
                          <button
                            type="button"
                            class="queue-item"
                            [class.selected]="selectedSubmissionId() === submission.id && selectedSubmissionType() === submission.submissionType"
                            (click)="selectSubmission(submission)"
                          >
                            <span class="queue-student">
                              <strong>{{ submission.studentName }}</strong>
                              <small>{{ submission.itemTitle }}</small>
                            </span>
                            <span class="queue-progress">Progress: {{ submission.studentProgress }}%</span>
                            <p-tag
                              [value]="submission.score !== null ? submission.score + ' / ' + submission.maxScore : 'Pending'"
                              [severity]="submission.status === 'graded' ? 'success' : 'warn'"
                            />
                            <span class="queue-action">{{ submission.status === 'graded' ? 'View' : 'Grade' }}</span>
                          </button>
                        }
                      </div>
                    </section>

                    <section class="grade-detail card-surface">
                      @if (selectedSubmission(); as submission) {
                        <div class="grade-detail-heading">
                          <h2>{{ submission.status === 'graded' ? 'Graded Submission' : 'Grade Submission' }}</h2>
                          <p-tag [value]="submission.submissionType" severity="info" />
                        </div>

                        <div class="student-submission-meta">
                          <strong>Student: {{ submission.studentName }} (ID: {{ submission.studentId }})</strong>
                          <span>
                            Submitted: {{ submission.submittedAt | date: 'mediumDate' }}
                            &middot; {{ submission.courseTitle }}
                            &middot; Progress: {{ submission.studentProgress }}%
                          </span>
                          <span>{{ submission.studentEmail }}</span>
                        </div>

                        @if (submission.fileUrl) {
                          <a
                            class="submission-download"
                            [href]="submission.fileUrl"
                            [attr.download]="submission.fileName || 'submission'"
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            <span><i class="pi pi-paperclip" aria-hidden="true"></i> {{ submission.fileName || 'Submitted file' }}</span>
                            <span>Download <i class="pi pi-download" aria-hidden="true"></i></span>
                          </a>
                        }
                        @if (submission.submissionText) {
                          <div class="submitted-response">
                            <strong>Student response</strong>
                            <p>{{ submission.submissionText }}</p>
                          </div>
                        }
                        @if (submission.answersJson) {
                          <details class="submitted-response">
                            <summary>View submitted answers</summary>
                            <pre>{{ submission.answersJson }}</pre>
                          </details>
                        }

                        <!-- Reactive Grading Form -->
                        <form [formGroup]="gradeForm" class="grade-form" (ngSubmit)="saveGrade(submission)" novalidate>
                          <div class="field-group">
                            <label for="grade-score">Score (Out Of {{ submission.maxScore }}) *</label>
                            <div class="score-input-wrap">
                              <input
                                id="grade-score"
                                type="number"
                                min="0"
                                [max]="submission.maxScore"
                                step="0.5"
                                formControlName="score"
                                [class.is-invalid]="isInvalid(gradeForm.controls.score)"
                              />
                              <span>/ {{ submission.maxScore }}</span>
                            </div>
                            @if (isInvalid(gradeForm.controls.score)) {
                              <span class="field-error">
                                Enter a score between 0 and {{ submission.maxScore }}.
                              </span>
                            }
                          </div>

                          <div class="field-group">
                            <label for="grade-feedback">Instructor Feedback</label>
                            <textarea
                              id="grade-feedback"
                              rows="4"
                              formControlName="feedback"
                              placeholder="Share clear, constructive feedback with the student..."
                              [class.is-invalid]="isInvalid(gradeForm.controls.feedback)"
                            ></textarea>
                            @if (isInvalid(gradeForm.controls.feedback)) {
                              <span class="field-error">Feedback cannot exceed 4,000 characters.</span>
                            }
                          </div>

                          @if (gradeError()) {
                            <p class="inline-error" role="alert">{{ gradeError() }}</p>
                          }

                          <div class="grade-form-actions">
                            <button type="submit" class="btn-primary" [disabled]="gradeSaving()">
                              {{ gradeSaving() ? 'Saving...' : (submission.status === 'graded' ? 'Update Grade' : 'Save & Publish Grade') }}
                            </button>
                            <button
                              type="button"
                              class="btn-outline-primary"
                              [disabled]="submissions().length < 2"
                              (click)="selectNextSubmission()"
                            >
                              Next Student <i class="pi pi-arrow-right" aria-hidden="true"></i>
                            </button>
                          </div>
                        </form>
                      } @else {
                        <div class="grade-empty">
                          <i class="pi pi-file-edit" aria-hidden="true"></i>
                          <h3>Select a submission</h3>
                          <p>Choose a student from the list to review their work and enter a grade.</p>
                        </div>
                      }
                    </section>
                  </div>
                }
              </section>
            } @else {
              <!-- Tab 3: Student Progress Monitoring (PrimeNG DataTable + ProgressBar) -->
              <section class="content-panel card-surface">
                <div class="section-heading">
                  <div>
                    <h2>Student progress</h2>
                    <p>Monitor completion and participation for each course.</p>
                  </div>
                  <label class="progress-course-select">
                    <span>Select course</span>
                    <select [value]="courseProgress()?.courseId ?? selectedCourseId() ?? ''" (change)="changeProgressCourse($event)">
                      @for (course of data.courses; track course.id) {
                        <option [value]="course.id" [selected]="course.id === (courseProgress()?.courseId ?? selectedCourseId())">
                          {{ course.title }}
                        </option>
                      }
                    </select>
                  </label>
                </div>

                @if (progressError()) {
                  <div class="inline-error" role="alert">{{ progressError() }}</div>
                } @else if (progressLoading()) {
                  <div class="loading-note">Loading student progress...</div>
                } @else if (courseProgress(); as progress) {
                  <div class="progress-summary">
                    <article>
                      <span><i class="pi pi-users" aria-hidden="true"></i></span>
                      <div><small>Enrolled students</small><strong>{{ progress.totalStudents }}</strong></div>
                    </article>
                    <article>
                      <span><i class="pi pi-chart-line" aria-hidden="true"></i></span>
                      <div><small>Average completion</small><strong>{{ progress.averageProgress }}%</strong></div>
                    </article>
                    <article>
                      <span><i class="pi pi-check-circle" aria-hidden="true"></i></span>
                      <div><small>Course completed</small><strong>{{ progress.completedStudents }}</strong></div>
                    </article>
                    <article>
                      <span><i class="pi pi-list" aria-hidden="true"></i></span>
                      <div><small>Total lessons</small><strong>{{ progress.totalLessons }}</strong></div>
                    </article>
                  </div>

                  @if (progress.students.length === 0) {
                    <div class="empty-state">
                      <span><i class="pi pi-users" aria-hidden="true"></i></span>
                      <h3>No enrolled students</h3>
                      <p>Student progress will appear here after learners enroll.</p>
                    </div>
                  } @else {
                    <p-table [value]="progress.students" [tableStyle]="{ 'min-width': '52rem' }">
                      <ng-template #header>
                        <tr>
                          <th>Student</th>
                          <th>Course completion</th>
                          <th>Lessons</th>
                          <th>Assignments</th>
                          <th>Status</th>
                          <th>Enrolled</th>
                        </tr>
                      </ng-template>
                      <ng-template #body let-student>
                        <tr>
                          <td>
                            <div class="table-person">
                              <span class="student-avatar">{{ initials(student.name) }}</span>
                              <div>
                                <strong>{{ student.name }}</strong>
                                <small>{{ student.email }}</small>
                              </div>
                            </div>
                          </td>
                          <td>
                            <div class="table-progress">
                              <p-progressbar
                                [value]="student.progress"
                                [showValue]="false"
                                [styleClass]="student.progress === 100 ? 'is-complete' : ''"
                                [style]="{ width: '110px', height: '8px' }"
                              />
                              <strong>{{ student.progress }}%</strong>
                            </div>
                          </td>
                          <td>{{ student.completedLessons }} / {{ progress.totalLessons }}</td>
                          <td>{{ student.assignmentsSubmitted }}</td>
                          <td>
                            <p-tag
                              [value]="student.status === 'completed' ? 'Completed' : 'In Progress'"
                              [severity]="student.status === 'completed' ? 'success' : 'info'"
                            />
                          </td>
                          <td>{{ student.enrolledAt | date: 'mediumDate' }}</td>
                        </tr>
                      </ng-template>
                    </p-table>
                  }
                } @else if (data.courses.length === 0) {
                  <div class="empty-state">
                    <h3>No courses to monitor</h3>
                    <p>Progress appears here once you have courses with enrolled students.</p>
                  </div>
                }
              </section>
            }
          }
        }
      </div>
    </section>
  `,
  styles: `
    .instructor-section { padding: 46px 0 64px; }
    .dashboard-heading { display: flex; align-items: flex-end; justify-content: space-between; gap: 24px; flex-wrap: wrap; margin-bottom: 30px; }
    .dashboard-heading h1 { margin-top: 5px; font-size: 36px; }
    .dashboard-heading p:not(.eyebrow) { margin-top: 8px; color: var(--dark-gray); }
    .heading-actions { display: flex; flex-wrap: wrap; gap: 10px; }
    .heading-actions .btn-primary, .heading-actions .btn-outline-primary { height: 44px; padding: 8px 18px; font-size: 15px; }
    .eyebrow { color: var(--primary); font-size: 14px; font-weight: 600; letter-spacing: .08em; text-transform: uppercase; }
    .state-card { padding: 42px 28px; display: flex; flex-direction: column; align-items: center; gap: 14px; text-align: center; color: var(--dark-gray); }
    .state-card h1, .state-card h2 { color: var(--black); }
    .error-state p, .inline-error { color: #b42318; }
    .inline-error { margin: 10px 0; font-size: 14px; }

    .kpi-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 20px; margin-bottom: 30px; }
    .kpi-card { min-height: 150px; padding: 22px; display: grid; grid-template-columns: 44px 1fr; align-content: start; column-gap: 14px; row-gap: 8px; }
    .kpi-icon { width: 42px; height: 42px; display: inline-flex; align-items: center; justify-content: center; border-radius: 12px; background: #fff2ea; color: var(--primary); font-size: 18px; }
    .kpi-icon.blue { background: #eef6ff; color: var(--blue); }
    .kpi-icon.orange { background: #fff8e8; color: #c98500; }
    .kpi-icon.green { background: #eff9e9; color: var(--green); }
    .kpi-card p { color: var(--dark-gray); font-size: 14px; }
    .kpi-card strong { display: block; margin-top: 4px; font-family: var(--font-heading); font-size: 32px; line-height: 1.1; }
    .kpi-card small { grid-column: 2; color: var(--dark-gray); font-size: 13px; }

    .dashboard-tabs { display: flex; gap: 8px; overflow-x: auto; border-bottom: 1px solid var(--light-grey); margin-bottom: 24px; }
    .dashboard-tabs button { display: inline-flex; align-items: center; gap: 9px; flex-shrink: 0; padding: 15px 18px; border: 0; border-bottom: 3px solid transparent; background: transparent; color: var(--dark-gray); font-size: 16px; cursor: pointer; }
    .dashboard-tabs button.active { border-bottom-color: var(--primary); color: var(--primary); font-weight: 600; }
    .tab-count { min-width: 22px; padding: 1px 7px; border-radius: 12px; background: #fff2ea; color: var(--pressed); font-size: 12px; text-align: center; }

    .grading-toolbar { display: grid; grid-template-columns: minmax(180px, 1fr) minmax(180px, 1fr) minmax(240px, 1.3fr); gap: 14px; padding: 18px 20px; border: 1px solid var(--light-grey); border-radius: 16px; background: var(--white); margin-bottom: 20px; align-items: end; }
    .grading-select { display: flex; flex-direction: column; gap: 6px; font-size: 14px; color: var(--dark-gray); font-weight: 500; }
    .grading-select select, .progress-course-select select { height: 42px; padding: 0 12px; border: 1px solid var(--light-grey); border-radius: 10px; background: var(--white); color: var(--black); font-size: 14px; outline: none; }
    .grading-search { display: flex; align-items: center; height: 42px; padding-left: 12px; border: 1px solid var(--light-grey); border-radius: 10px; background: var(--white); overflow: hidden; }
    .grading-search i { color: var(--grey); }
    .grading-search input { flex: 1; min-width: 0; height: 100%; border: 0; padding: 0 10px; outline: 0; font-size: 14px; }
    .grading-search button { height: 100%; padding: 0 16px; border: 0; border-left: 1px solid var(--light-grey); background: #fff8f4; color: var(--pressed); font-weight: 600; font-size: 14px; cursor: pointer; }

    .grading-columns { display: grid; grid-template-columns: minmax(0, 1.25fr) minmax(320px, 0.95fr); gap: 24px; align-items: start; }
    .submission-queue, .grade-detail { padding: 24px; }
    .queue-heading h2, .grade-detail-heading h2 { font-size: 22px; }
    .queue-heading p { margin-top: 4px; color: var(--dark-gray); font-size: 14px; }
    .queue-items { display: grid; gap: 10px; margin-top: 18px; }
    .queue-item { display: grid; grid-template-columns: minmax(0, 1.4fr) auto auto auto; align-items: center; gap: 12px; padding: 14px 16px; border: 1px solid var(--light-grey); border-radius: 14px; background: var(--white); text-align: left; cursor: pointer; transition: border-color 0.2s ease, background-color 0.2s ease; }
    .queue-item:hover { border-color: var(--primary); }
    .queue-item.selected { border-color: var(--primary); background: #fff8f4; }
    .queue-student { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
    .queue-student strong { font-size: 15px; color: var(--black); }
    .queue-student small { color: var(--dark-gray); font-size: 13px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .queue-progress { font-size: 13px; color: var(--dark-gray); white-space: nowrap; }
    .queue-action { font-size: 13px; font-weight: 600; color: var(--primary); }

    .grade-detail-heading { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-bottom: 16px; }
    .student-submission-meta { display: flex; flex-direction: column; gap: 4px; padding: 14px; border-radius: 12px; background: var(--white-grey); font-size: 14px; color: var(--dark-gray); margin-bottom: 16px; }
    .student-submission-meta strong { color: var(--black); font-size: 15px; }
    .submission-download { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 12px 14px; border-radius: 12px; border: 1px solid var(--light-grey); background: #f8fbff; color: var(--blue); font-size: 14px; font-weight: 600; margin-bottom: 14px; }
    .submitted-response { padding: 14px; border-radius: 12px; background: #fafafa; border: 1px solid var(--light-grey); font-size: 14px; color: var(--dark-gray); margin-bottom: 14px; }
    .submitted-response strong, .submitted-response summary { color: var(--black); font-weight: 600; cursor: pointer; }
    .submitted-response p { margin-top: 6px; white-space: pre-wrap; }
    .submitted-response pre { margin: 8px 0 0; max-height: 200px; overflow: auto; font-size: 13px; white-space: pre-wrap; }

    .grade-form { display: flex; flex-direction: column; gap: 16px; margin-top: 10px; }
    .field-group { display: flex; flex-direction: column; gap: 6px; }
    .field-group label { font-size: 14px; font-weight: 600; color: var(--black); }
    .score-input-wrap { display: flex; align-items: center; gap: 10px; }
    .score-input-wrap input { width: 130px; height: 44px; padding: 0 12px; border: 1px solid var(--grey); border-radius: 10px; font-size: 16px; outline: none; }
    .score-input-wrap span { font-size: 16px; font-weight: 600; color: var(--dark-gray); }
    .grade-form textarea { width: 100%; padding: 12px; border: 1px solid var(--grey); border-radius: 10px; font-size: 15px; resize: vertical; outline: none; }
    .score-input-wrap input:focus, .grade-form textarea:focus { border-color: var(--primary); }
    .score-input-wrap input.is-invalid, .grade-form textarea.is-invalid { border-color: var(--red); }
    .field-error { color: var(--red); font-size: 13px; }
    .grade-form-actions { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
    .grade-form-actions .btn-primary, .grade-form-actions .btn-outline-primary { height: 44px; padding: 8px 18px; font-size: 15px; }
    .grade-empty { padding: 36px 16px; text-align: center; color: var(--dark-gray); display: flex; flex-direction: column; align-items: center; gap: 10px; }
    .grade-empty i { font-size: 28px; color: var(--primary); }

    .content-panel { padding: 28px; }
    .section-heading { display: flex; align-items: flex-end; justify-content: space-between; gap: 18px; flex-wrap: wrap; margin-bottom: 24px; }
    .section-heading h2 { font-size: 25px; }
    .section-heading p { margin-top: 5px; color: var(--dark-gray); font-size: 15px; }
    .progress-course-select { display: flex; flex-direction: column; gap: 6px; width: min(320px, 100%); font-size: 14px; color: var(--dark-gray); }
    .progress-summary { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 14px; margin-bottom: 22px; }
    .progress-summary article { display: flex; align-items: center; gap: 12px; padding: 16px; border: 1px solid var(--light-grey); border-radius: 12px; }
    .progress-summary article > span { display: inline-flex; width: 40px; height: 40px; align-items: center; justify-content: center; border-radius: 10px; background: #fff2ea; color: var(--primary); }
    .progress-summary small, .progress-summary strong { display: block; }
    .progress-summary small { color: var(--dark-gray); font-size: 13px; }
    .progress-summary strong { margin-top: 3px; font-size: 22px; }
    .student-avatar { display: inline-flex; width: 38px; height: 38px; flex: 0 0 38px; align-items: center; justify-content: center; border-radius: 50%; background: #fff2ea; color: var(--pressed); font-size: 13px; font-weight: 700; }
    .table-person { display: flex; align-items: center; gap: 10px; }
    .table-person strong, .table-person small { display: block; }
    .table-person strong { color: var(--black); font-size: 14px; }
    .table-person small { margin-top: 2px; color: var(--dark-gray); font-size: 12px; }
    .table-progress { display: flex; align-items: center; gap: 10px; }
    .table-progress strong { color: var(--black); font-size: 14px; }

    .empty-state { padding: 42px 20px; text-align: center; color: var(--dark-gray); }
    .empty-state > span { display: inline-flex; width: 48px; height: 48px; align-items: center; justify-content: center; margin-bottom: 12px; border-radius: 50%; background: #fff2ea; color: var(--primary); }
    .empty-state h3 { margin-bottom: 5px; color: var(--black); font-size: 18px; }
    .loading-note { padding: 30px; color: var(--dark-gray); text-align: center; }
    .sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0, 0, 0, 0); white-space: nowrap; }

    @media (max-width: 1020px) {
      .kpi-grid, .progress-summary { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      .grading-columns, .grading-toolbar { grid-template-columns: 1fr; }
    }

    @media (max-width: 640px) {
      .kpi-grid, .progress-summary { grid-template-columns: 1fr; }
      .queue-item { grid-template-columns: 1fr auto; }
    }
  `,
})
export class InstructorsPage implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly instructorService = inject(InstructorService);
  private readonly messageService = inject(MessageService);
  readonly auth = inject(AuthService);

  readonly activeTab = signal<InstructorTab>('overview');
  readonly newCourseRequest = signal(0);

  readonly dashboard = signal<InstructorDashboardPayload | null>(null);
  readonly dashboardLoading = signal(true);
  readonly dashboardError = signal('');
  readonly dashboardRefreshError = signal('');

  readonly submissions = signal<InstructorSubmission[]>([]);
  readonly submissionsLoading = signal(false);
  readonly submissionError = signal('');
  readonly selectedSubmissionId = signal<number | null>(null);
  readonly selectedSubmissionType = signal<'assignment' | 'assessment' | null>(null);
  readonly gradeSaving = signal(false);
  readonly gradeError = signal('');

  readonly selectedCourseId = signal<number | null>(null);
  readonly courseProgress = signal<InstructorCourseProgress | null>(null);
  readonly progressLoading = signal(false);
  readonly progressError = signal('');

  readonly gradingFilterForm = this.fb.nonNullable.group({
    courseId: ['all'],
    type: ['assignment' as 'assignment' | 'assessment' | 'all'],
    status: ['pending' as 'all' | 'pending' | 'graded'],
    search: [''],
  });

  readonly gradeForm = this.fb.group({
    score: this.fb.control<number | null>(null, [Validators.required, Validators.min(0)]),
    feedback: this.fb.nonNullable.control('', Validators.maxLength(4000)),
  });

  readonly pendingCount = computed(() => this.dashboard()?.kpis.pendingGrading ?? 0);
  readonly pendingAssignments = computed(
    () => this.dashboard()?.courses.reduce((sum, c) => sum + c.pendingAssignments, 0) ?? 0,
  );
  readonly pendingAssessments = computed(
    () => this.dashboard()?.courses.reduce((sum, c) => sum + c.pendingAssessments, 0) ?? 0,
  );

  readonly selectedSubmission = computed(
    () =>
      this.submissions().find(
        (item) =>
          item.id === this.selectedSubmissionId() &&
          item.submissionType === this.selectedSubmissionType(),
      ) ?? null,
  );

  readonly breadcrumbItems = computed<BreadcrumbItem[]>(() => {
    const tab = this.activeTab();
    if (tab === 'grading' || tab === 'progress') {
      return [
        { label: 'Homepage', link: '/' },
        { label: 'Instructor Dashboard', link: '/instructors' },
        { label: 'Grading & Student Progress' },
      ];
    }
    return [{ label: 'Homepage', link: '/' }, { label: 'Instructor Dashboard' }];
  });

  ngOnInit(): void {
    const initialTab = this.route.snapshot.data['initialTab'] as InstructorTab | undefined;
    if (initialTab === 'grading' || initialTab === 'progress' || initialTab === 'overview') {
      this.activeTab.set(initialTab);
    }

    this.gradingFilterForm.valueChanges
      .pipe(debounceTime(220), distinctUntilChanged((a, b) => JSON.stringify(a) === JSON.stringify(b)))
      .subscribe(() => {
        if (this.auth.isAuthenticated()) {
          this.loadSubmissions();
        }
      });

    if (
      this.auth.isAuthenticated() &&
      ['instructor', 'admin'].includes(this.auth.user()?.role ?? '')
    ) {
      this.loadDashboard();
      this.loadSubmissions();
    } else {
      this.dashboardLoading.set(false);
    }
  }

  isInvalid(control: AbstractControl | null | undefined): boolean {
    return Boolean(control && control.invalid && (control.dirty || control.touched));
  }

  setTab(tab: InstructorTab): void {
    this.activeTab.set(tab);
    const targetPath = tab === 'grading' ? '/instructors/grading' : '/instructors';
    if (this.router.url.split('?')[0] !== targetPath && tab !== 'progress') {
      void this.router.navigate([targetPath], { replaceUrl: true });
    }
    if (tab === 'grading' && this.submissions().length === 0 && !this.submissionsLoading()) {
      this.loadSubmissions();
    }
    if (tab === 'progress' && !this.courseProgress() && !this.progressLoading()) {
      const courseId = this.selectedCourseId() ?? this.dashboard()?.courses[0]?.id;
      if (courseId) this.openCourseProgress(courseId);
    }
  }

  requestNewCourse(): void {
    this.newCourseRequest.update((req) => req + 1);
    this.setTab('overview');
  }

  loadDashboard(): void {
    this.dashboardLoading.set(true);
    this.dashboardError.set('');
    this.instructorService.getDashboard().subscribe({
      next: (data) => {
        this.dashboard.set(data);
        this.dashboardLoading.set(false);
        const currentCourseId = this.selectedCourseId();
        const hasCurrent = data.courses.some((c) => c.id === currentCourseId);
        if (!hasCurrent && data.courses[0]) {
          this.selectedCourseId.set(data.courses[0].id);
          if (this.activeTab() === 'progress') {
            this.loadCourseProgress(data.courses[0].id);
          }
        }
      },
      error: (err: unknown) => {
        this.dashboardError.set(this.errorMessage(err, 'Could not load instructor dashboard.'));
        this.dashboardLoading.set(false);
      },
    });
  }

  refreshDashboard(): void {
    this.dashboardRefreshError.set('');
    this.instructorService.getDashboard().subscribe({
      next: (data) => {
        this.dashboard.set(data);
        const currentCourseId = this.selectedCourseId();
        if (!data.courses.some((c) => c.id === currentCourseId) && data.courses[0]) {
          this.selectedCourseId.set(data.courses[0].id);
          if (this.activeTab() === 'progress') this.loadCourseProgress(data.courses[0].id);
        }
      },
      error: (err: unknown) => {
        this.dashboardRefreshError.set(
          this.errorMessage(err, 'Could not refresh dashboard totals.'),
        );
      },
    });
  }

  loadSubmissions(): void {
    this.submissionsLoading.set(true);
    this.submissionError.set('');
    const { courseId, type, status, search } = this.gradingFilterForm.getRawValue();
    this.instructorService
      .getSubmissions({
        courseId: courseId === 'all' ? undefined : Number(courseId),
        type,
        status,
        search: search.trim() || undefined,
      })
      .subscribe({
        next: (res) => {
          this.submissions.set(res.submissions);
          this.submissionsLoading.set(false);
          const existing = res.submissions.find(
            (item) =>
              item.id === this.selectedSubmissionId() &&
              item.submissionType === this.selectedSubmissionType(),
          );
          if (existing) {
            this.selectSubmission(existing);
          } else if (res.submissions[0]) {
            this.selectSubmission(res.submissions[0]);
          } else {
            this.clearGradeSelection();
          }
        },
        error: (err: unknown) => {
          this.submissionError.set(this.errorMessage(err, 'Could not load submissions.'));
          this.submissionsLoading.set(false);
        },
      });
  }

  selectSubmission(submission: InstructorSubmission): void {
    this.selectedSubmissionId.set(submission.id);
    this.selectedSubmissionType.set(submission.submissionType);
    this.gradeError.set('');
    this.gradeForm.controls.score.setValidators([
      Validators.required,
      Validators.min(0),
      Validators.max(submission.maxScore),
    ]);
    this.gradeForm.controls.score.updateValueAndValidity();
    this.gradeForm.reset({
      score: submission.score,
      feedback: submission.feedback ?? '',
    });
  }

  clearGradeSelection(): void {
    this.selectedSubmissionId.set(null);
    this.selectedSubmissionType.set(null);
    this.gradeError.set('');
    this.gradeForm.reset({ score: null, feedback: '' });
  }

  selectNextSubmission(): void {
    const items = this.submissions();
    if (items.length < 2) return;
    const idx = items.findIndex(
      (item) =>
        item.id === this.selectedSubmissionId() &&
        item.submissionType === this.selectedSubmissionType(),
    );
    this.selectSubmission(items[(idx + 1 + items.length) % items.length]);
  }

  saveGrade(submission: InstructorSubmission): void {
    this.gradeError.set('');
    if (this.gradeForm.invalid) {
      this.gradeForm.markAllAsTouched();
      this.gradeError.set(`Enter a valid score between 0 and ${submission.maxScore}.`);
      return;
    }

    const raw = this.gradeForm.getRawValue();
    const score = Number(raw.score);
    if (!Number.isFinite(score) || score < 0 || score > submission.maxScore) {
      this.gradeError.set(`Enter a score between 0 and ${submission.maxScore}.`);
      return;
    }

    this.gradeSaving.set(true);
    const payload = { score, feedback: raw.feedback.trim() };

    const onSaved = () => {
      this.gradeSaving.set(false);
      this.messageService.add({
        severity: 'success',
        summary: 'Grade Published',
        detail: `Grade saved for ${submission.studentName}.`,
        life: 3500,
      });
      this.loadSubmissions();
      this.refreshDashboard();
    };
    const onFailed = (err: unknown) => {
      this.gradeSaving.set(false);
      this.gradeError.set(this.errorMessage(err, 'Could not save this grade.'));
    };

    if (submission.submissionType === 'assignment') {
      this.instructorService.gradeAssignment(submission.id, payload).subscribe({
        next: onSaved,
        error: onFailed,
      });
    } else {
      this.instructorService.gradeAssessment(submission.id, payload).subscribe({
        next: onSaved,
        error: onFailed,
      });
    }
  }

  openCourseProgress(courseId: number): void {
    this.activeTab.set('progress');
    this.selectedCourseId.set(courseId);
    this.loadCourseProgress(courseId);
  }

  changeProgressCourse(event: Event): void {
    const courseId = Number((event.target as HTMLSelectElement).value);
    if (Number.isInteger(courseId) && courseId > 0) {
      this.openCourseProgress(courseId);
    }
  }

  initials(name: string): string {
    return name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? '')
      .join('');
  }

  private loadCourseProgress(courseId: number): void {
    this.progressLoading.set(true);
    this.progressError.set('');
    this.courseProgress.set(null);
    this.instructorService.getCourseProgress(courseId).subscribe({
      next: (progress) => {
        this.courseProgress.set(progress);
        this.progressLoading.set(false);
      },
      error: (err: unknown) => {
        this.progressError.set(this.errorMessage(err, 'Could not load student progress.'));
        this.progressLoading.set(false);
      },
    });
  }

  private errorMessage(error: unknown, fallback: string): string {
    if (error instanceof HttpErrorResponse) {
      const body = error.error as ApiErrorResponse | undefined;
      return body?.error?.message ?? fallback;
    }
    return fallback;
  }
}
