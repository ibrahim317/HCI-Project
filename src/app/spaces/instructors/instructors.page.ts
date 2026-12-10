import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { InstructorCourseStudioComponent } from './instructor-course-studio.component';
import type {
  ApiErrorResponse,
  InstructorCourseProgress,
  InstructorDashboardPayload,
  InstructorSubmission,
} from '../../core/models/lms.models';
import { AuthService } from '../../core/services/auth.service';
import { InstructorService } from '../../core/services/instructor.service';
import { BreadcrumbComponent } from '../../shared/components/breadcrumb/breadcrumb.component';

type InstructorTab = 'overview' | 'grading' | 'progress';

@Component({
  selector: 'app-instructors-page',
  standalone: true,
  imports: [RouterLink, DatePipe, BreadcrumbComponent, InstructorCourseStudioComponent],
  template: `
    <app-breadcrumb [items]="[{ label: 'Homepage', link: '/' }, { label: 'Instructor Dashboard' }]" />

    <section class="instructor-section">
      <div class="edupress-container">
        @if (!auth.isAuthenticated()) {
          <div class="state-card card-surface">
            <h1>Sign in to access your Instructor Dashboard</h1>
            <p>Manage your courses, grade student work, and follow learner progress.</p>
            <a routerLink="/auth" class="btn-primary">Login / Register</a>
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
              <p>Manage your courses, support your students, and keep learning on track.</p>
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
            <div class="kpi-grid">
              <article class="kpi-card card-surface">
                <span class="kpi-icon"><i class="pi pi-book" aria-hidden="true"></i></span>
                <div><p>Active courses</p><strong>{{ data.kpis.activeCourses }}</strong></div>
                <small>{{ data.kpis.draftCourses }} draft courses</small>
              </article>
              <article class="kpi-card card-surface">
                <span class="kpi-icon blue"><i class="pi pi-users" aria-hidden="true"></i></span>
                <div><p>Total students</p><strong>{{ data.kpis.totalStudents }}</strong></div>
                <small>Across your courses</small>
              </article>
              <article class="kpi-card card-surface">
                <span class="kpi-icon orange"><i class="pi pi-file-edit" aria-hidden="true"></i></span>
                <div><p>To be graded</p><strong>{{ data.kpis.pendingGrading }}</strong></div>
                <small>{{ pendingAssignments() }} Assignments · {{ pendingAssessments() }} Quizzes</small>
              </article>
              <article class="kpi-card card-surface">
                <span class="kpi-icon green"><i class="pi pi-chart-line" aria-hidden="true"></i></span>
                <div><p>Average engagement</p><strong>{{ data.kpis.averageEngagement }}%</strong></div>
                <small>Average course completion</small>
              </article>
            </div>

            <nav class="dashboard-tabs" aria-label="Instructor dashboard sections">
              <button type="button" [class.active]="activeTab() === 'overview'" (click)="setTab('overview')">
                <i class="pi pi-th-large" aria-hidden="true"></i> Overview
              </button>
              <button type="button" [class.active]="activeTab() === 'grading'" (click)="setTab('grading')">
                <i class="pi pi-file-edit" aria-hidden="true"></i> Grading
                @if (data.kpis.pendingGrading > 0) {
                  <span class="tab-count">{{ data.kpis.pendingGrading }}</span>
                }
              </button>
              <button type="button" [class.active]="activeTab() === 'progress'" (click)="setTab('progress')">
                <i class="pi pi-chart-bar" aria-hidden="true"></i> Student progress
              </button>
            </nav>

            @if (activeTab() === 'overview') {
              <app-instructor-course-studio
                [courses]="data.courses"
                [resetRequest]="newCourseRequest()"
                (dashboardChanged)="refreshDashboard()"
                (monitorProgress)="openCourseProgress($event)"
              />
            } @else if (activeTab() === 'grading') {
              <section class="grading-panel">
                <div class="grading-toolbar">
                  <label class="grading-select">Course
                    <select [value]="courseFilter()" (change)="setCourseFilter($event)">
                      <option value="all">All courses</option>
                      @for (course of data.courses; track course.id) { <option [value]="course.id">{{ course.title }}</option> }
                    </select>
                  </label>
                  <label class="grading-select">Filter
                    <select [value]="statusFilter()" (change)="setStatusFilter($event)">
                      <option value="pending">Pending Grading ({{ pendingCount() }})</option>
                      <option value="all">All submissions</option>
                      <option value="graded">Graded</option>
                    </select>
                  </label>
                  <label class="grading-search">
                    <span class="sr-only">Search student or assignment</span>
                    <i class="pi pi-search" aria-hidden="true"></i>
                    <input #searchInput type="search" placeholder="Search student by name..." (keydown.enter)="searchSubmissions(searchInput.value)" />
                    <button type="button" aria-label="Search" (click)="searchSubmissions(searchInput.value)">Search</button>
                  </label>
                </div>

                @if (submissionError()) { <div class="inline-error" role="alert">{{ submissionError() }}</div> }
                @if (gradeSuccess()) { <div class="grade-success" role="status">{{ gradeSuccess() }}</div> }
                @if (submissionsLoading()) {
                  <div class="loading-note">Loading submissions...</div>
                } @else if (submissions().length === 0) {
                  <div class="empty-state">
                    <span><i class="pi pi-check-circle" aria-hidden="true"></i></span>
                    <h3>Nothing to review</h3>
                    <p>There are no submissions matching these filters.</p>
                  </div>
                } @else {
                  <div class="grading-columns">
                    <section class="submission-queue">
                      <div class="queue-heading">
                        <div><h2>Student Submissions &amp; Course Progress</h2><p>{{ pendingCount() }} pending grading</p></div>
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
                            <span class="queue-grade" [class.graded]="submission.status === 'graded'">
                              {{ submission.score !== null ? submission.score + ' / ' + submission.maxScore : 'Pending' }}
                            </span>
                            <span class="queue-action">{{ submission.status === 'graded' ? 'View' : 'Grade' }}</span>
                          </button>
                        }
                      </div>
                    </section>

                    <section class="grade-detail">
                      @if (selectedSubmission(); as submission) {
                        <div class="grade-detail-heading">
                          <h2>{{ submission.status === 'graded' ? 'Graded Submission' : 'Grade Submission' }}</h2>
                          <span class="submission-type">{{ submission.submissionType }}</span>
                        </div>
                        <div class="student-submission-meta">
                          <strong>Student: {{ submission.studentName }} (ID: {{ submission.studentId }})</strong>
                          <span>Submitted: {{ submission.submittedAt | date: 'mediumDate' }} · {{ submission.courseTitle }} · Progress: {{ submission.studentProgress }}%</span>
                          <span>{{ submission.studentEmail }}</span>
                        </div>

                        @if (submission.fileUrl) {
                          <a class="submission-download" [href]="submission.fileUrl" target="_blank" rel="noopener noreferrer">
                            <span><i class="pi pi-paperclip" aria-hidden="true"></i> {{ submission.fileName || 'Submitted file' }}</span>
                            <span>Download <i class="pi pi-download" aria-hidden="true"></i></span>
                          </a>
                        }
                        @if (submission.submissionText) {
                          <div class="submitted-response"><strong>Student response</strong><p>{{ submission.submissionText }}</p></div>
                        }
                        @if (submission.answersJson) {
                          <details class="submitted-response"><summary>View submitted answers</summary><pre>{{ submission.answersJson }}</pre></details>
                        }

                        <form class="grade-form" (submit)="saveGrade($event, submission)">
                          <label class="score-label">Score (Out Of {{ submission.maxScore }})*
                            <span class="score-input-wrap">
                              <input type="number" min="0" [max]="submission.maxScore" step="0.5" required [value]="gradeScore()" (input)="setGradeScore($event)" />
                              <span>/ {{ submission.maxScore }}</span>
                            </span>
                          </label>
                          <label class="feedback-label">Instructor Feedback
                            <textarea rows="4" maxlength="4000" [value]="gradeFeedback()" (input)="setGradeFeedback($event)" placeholder="Share clear, constructive feedback with the student"></textarea>
                          </label>
                          @if (gradeError()) { <p class="inline-error" role="alert">{{ gradeError() }}</p> }
                          <div class="grade-form-actions">
                            <button type="submit" class="btn-primary" [disabled]="gradeSaving()">
                              {{ gradeSaving() ? 'Saving...' : (submission.status === 'graded' ? 'Update Grade' : 'Save & Publish Grade') }}
                            </button>
                            <button type="button" class="btn-outline-primary" [disabled]="submissions().length < 2" (click)="selectNextSubmission()">
                              Next Student <i class="pi pi-arrow-right" aria-hidden="true"></i>
                            </button>
                          </div>
                        </form>
                      } @else {
                        <div class="grade-empty"><i class="pi pi-file-edit" aria-hidden="true"></i><h3>Select a submission</h3><p>Choose a student from the list to review their work and enter a grade.</p></div>
                      }
                    </section>
                  </div>
                }
              </section>
            } @else {
              <section class="content-panel">
                <div class="section-heading">
                  <div>
                    <h2>Student progress</h2>
                    <p>Monitor completion and participation for each course.</p>
                  </div>
                  <label class="progress-course-select">
                    <span>Select course</span>
                    <select [value]="courseProgress()?.courseId ?? selectedCourseId() ?? ''" (change)="changeProgressCourse($event)">
                      @for (course of data.courses; track course.id) {
                        <option [value]="course.id" [selected]="course.id === (courseProgress()?.courseId ?? selectedCourseId())">{{ course.title }}</option>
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
                    <article><span><i class="pi pi-users" aria-hidden="true"></i></span><div><small>Enrolled students</small><strong>{{ progress.totalStudents }}</strong></div></article>
                    <article><span><i class="pi pi-chart-line" aria-hidden="true"></i></span><div><small>Average completion</small><strong>{{ progress.averageProgress }}%</strong></div></article>
                    <article><span><i class="pi pi-check-circle" aria-hidden="true"></i></span><div><small>Course completed</small><strong>{{ progress.completedStudents }}</strong></div></article>
                    <article><span><i class="pi pi-list" aria-hidden="true"></i></span><div><small>Total lessons</small><strong>{{ progress.totalLessons }}</strong></div></article>
                  </div>

                  @if (progress.students.length === 0) {
                    <div class="empty-state">
                      <span><i class="pi pi-users" aria-hidden="true"></i></span>
                      <h3>No enrolled students</h3>
                      <p>Student progress will appear here after learners enroll.</p>
                    </div>
                  } @else {
                    <div class="table-wrap">
                      <table>
                        <thead><tr><th>Student</th><th>Course completion</th><th>Lessons</th><th>Assignments</th><th>Status</th><th>Enrolled</th></tr></thead>
                        <tbody>
                          @for (student of progress.students; track student.studentId) {
                            <tr>
                              <td><div class="table-person"><span class="student-avatar">{{ initials(student.name) }}</span><div><strong>{{ student.name }}</strong><small>{{ student.email }}</small></div></div></td>
                              <td><div class="table-progress"><div class="progress-track"><span [style.width.%]="student.progress"></span></div><strong>{{ student.progress }}%</strong></div></td>
                              <td>{{ student.completedLessons }} / {{ progress.totalLessons }}</td>
                              <td>{{ student.assignmentsSubmitted }}</td>
                              <td><span class="course-status" [class.published]="student.status === 'completed'">{{ student.status === 'completed' ? 'Completed' : 'In progress' }}</span></td>
                              <td>{{ student.enrolledAt | date: 'mediumDate' }}</td>
                            </tr>
                          }
                        </tbody>
                      </table>
                    </div>
                  }
                } @else if (data.courses.length === 0) {
                  <div class="empty-state"><h3>No courses to monitor</h3><p>Progress appears here once you have courses with enrolled students.</p></div>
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
    .heading-actions .btn-primary, .heading-actions .btn-outline-primary { height: 42px; padding: 7px 15px; font-size: 14px; }
    .eyebrow { color: var(--primary); font-size: 14px; font-weight: 600; letter-spacing: .08em; text-transform: uppercase; }
    .state-card { padding: 42px 28px; display: flex; flex-direction: column; align-items: center; gap: 14px; text-align: center; color: var(--dark-gray); }
    .state-card h1, .state-card h2 { color: var(--black); }
    .error-state p, .inline-error { color: #b42318; }
    .kpi-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 18px; margin-bottom: 30px; }
    .kpi-card { min-height: 150px; padding: 20px; display: grid; grid-template-columns: 44px 1fr; align-content: start; column-gap: 13px; row-gap: 8px; }
    .kpi-icon, .course-icon { width: 42px; height: 42px; display: inline-flex; align-items: center; justify-content: center; border-radius: 12px; background: #fff2ea; color: var(--primary); }
    .kpi-icon.blue { background: #eef6ff; color: var(--blue); }
    .kpi-icon.orange { background: #fff8e8; color: #c98500; }
    .kpi-icon.green { background: #eff9e9; color: var(--green); }
    .kpi-card p { color: var(--dark-gray); font-size: 14px; }
    .kpi-card strong { display: block; margin-top: 4px; font-family: var(--font-heading); font-size: 30px; line-height: 1.1; }
    .kpi-card small { grid-column: 2; color: var(--grey); font-size: 13px; }
    .dashboard-tabs { display: flex; gap: 8px; overflow-x: auto; border-bottom: 1px solid var(--light-grey); margin-bottom: 24px; }
    .dashboard-tabs button { display: inline-flex; align-items: center; gap: 9px; flex-shrink: 0; padding: 15px 18px; border: 0; border-bottom: 3px solid transparent; background: transparent; color: var(--dark-gray); font-size: 16px; cursor: pointer; }
    .dashboard-tabs button.active { border-bottom-color: var(--primary); color: var(--primary); font-weight: 600; }
    .tab-count { min-width: 22px; padding: 1px 6px; border-radius: 12px; background: #fff2ea; color: var(--pressed); font-size: 12px; text-align: center; }
    .content-panel { padding: 26px; border: 1px solid var(--light-grey); border-radius: 18px; background: var(--white); }
    .section-heading { display: flex; align-items: flex-end; justify-content: space-between; gap: 18px; flex-wrap: wrap; margin-bottom: 24px; }
    .section-heading h2 { font-size: 25px; }
    .section-heading p { margin-top: 5px; color: var(--dark-gray); font-size: 15px; }
    .section-heading .btn-outline-primary { height: 42px; padding: 8px 16px; font-size: 15px; }
    .course-list { border-top: 1px solid var(--light-grey); }
    .course-row { display: grid; grid-template-columns: minmax(220px, 1.5fr) 100px minmax(150px, 1fr) 110px; align-items: center; gap: 20px; padding: 19px 0; border-bottom: 1px solid var(--light-grey); }
    .course-main { display: flex; align-items: center; gap: 13px; min-width: 0; }
    .course-main h3 { overflow: hidden; font-size: 17px; text-overflow: ellipsis; white-space: nowrap; }
    .course-main p { margin-top: 5px; color: var(--grey); font-size: 13px; }
    .course-main p span, .submission-details p span { padding: 0 4px; }
    .course-status, .submission-status, .submission-type { display: inline-flex; align-items: center; width: fit-content; padding: 5px 10px; border-radius: 16px; background: #f2f3f5; color: #60656f; font-size: 12px; text-transform: capitalize; }
    .course-status.published, .submission-status.graded { background: #eff9e9; color: #398616; }
    .course-progress { min-width: 0; }
    .progress-label { display: flex; justify-content: space-between; margin-bottom: 7px; color: var(--dark-gray); font-size: 12px; }
    .progress-label strong { color: var(--black); }
    .progress-track { height: 7px; overflow: hidden; border-radius: 8px; background: #f0f0f0; }
    .progress-track span { display: block; height: 100%; border-radius: inherit; background: var(--primary); }
    .pending-link { display: inline-flex; align-items: center; justify-content: flex-end; gap: 7px; padding: 6px 0; border: 0; background: transparent; color: var(--primary); font-size: 13px; cursor: pointer; white-space: nowrap; }
    .queue-total { padding: 8px 12px; border-radius: 18px; background: #fff2ea; color: var(--pressed); font-size: 13px; font-weight: 600; }
    .filters { display: grid; grid-template-columns: minmax(160px, .8fr) minmax(160px, .8fr) minmax(240px, 1.4fr); gap: 14px; margin-bottom: 20px; }
    .filters label, .progress-course-select { display: flex; flex-direction: column; gap: 6px; color: var(--dark-gray); font-size: 13px; }
    .filters select, .progress-course-select select { width: 100%; height: 42px; padding: 0 12px; border: 1px solid var(--light-grey); border-radius: 8px; background: var(--white); color: var(--black); font-size: 14px; }
    .search-input { display: flex; align-items: center; height: 42px; padding-left: 11px; border: 1px solid var(--light-grey); border-radius: 8px; }
    .search-input i { color: var(--grey); }
    .search-input input { width: 100%; min-width: 0; height: 38px; padding: 0 8px; border: 0; outline: 0; font-size: 14px; }
    .search-input button { align-self: stretch; padding: 0 12px; border: 0; border-left: 1px solid var(--light-grey); border-radius: 0 7px 7px 0; background: #fff8f4; color: var(--pressed); cursor: pointer; }
    .submission-list { display: grid; gap: 14px; }
    .submission-card { padding: 18px; border: 1px solid var(--light-grey); border-radius: 13px; }
    .submission-top { display: flex; align-items: center; gap: 11px; padding-bottom: 14px; border-bottom: 1px solid #f0f0f0; }
    .student-avatar { display: inline-flex; width: 38px; height: 38px; flex: 0 0 38px; align-items: center; justify-content: center; border-radius: 50%; background: #fff2ea; color: var(--pressed); font-size: 13px; font-weight: 600; }
    .submission-person { display: flex; flex: 1; flex-direction: column; min-width: 0; }
    .submission-person strong { font-size: 14px; }
    .submission-person span { overflow: hidden; color: var(--grey); font-size: 12px; text-overflow: ellipsis; }
    .submission-type { background: #eef6ff; color: var(--blue); }
    .submission-status { background: #fff8e8; color: #a56b00; }
    .submission-details { display: flex; justify-content: space-between; gap: 18px; padding: 15px 0 2px; }
    .submission-details small { color: var(--grey); font-size: 12px; }
    .submission-details h3 { margin-top: 2px; font-size: 17px; }
    .submission-details p { margin-top: 5px; color: var(--dark-gray); font-size: 12px; }
    .submission-score { display: flex; flex: 0 0 auto; align-items: center; gap: 15px; }
    .submission-score > strong { min-width: 48px; font-size: 19px; text-align: right; }
    .submission-score > strong small { font-size: 13px; font-weight: 400; }
    .submission-score .btn-outline-primary { height: 38px; padding: 6px 13px; font-size: 14px; }
    .work-preview { margin-top: 14px; padding: 13px; border-radius: 9px; background: #fafafa; color: var(--dark-gray); font-size: 13px; }
    .work-preview strong { color: var(--black); }
    .work-preview p { margin-top: 5px; white-space: pre-wrap; overflow-wrap: anywhere; }
    .answer-preview summary { cursor: pointer; font-weight: 600; }
    .answer-preview pre { max-height: 220px; overflow: auto; white-space: pre-wrap; overflow-wrap: anywhere; }
    .attachment-link { display: inline-flex; align-items: center; gap: 7px; margin-top: 12px; color: var(--blue); font-size: 13px; }
    .grade-editor { margin-top: 18px; padding: 18px; border-radius: 12px; background: #fff9f5; }
    .grade-editor-heading, .grade-actions { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
    .grade-editor-heading h4 { font-size: 17px; }
    .grade-editor-heading p { margin-top: 3px; color: var(--dark-gray); font-size: 13px; }
    .icon-button { width: 34px; height: 34px; border: 0; border-radius: 50%; background: var(--white); color: var(--dark-gray); cursor: pointer; }
    .grade-fields { display: grid; grid-template-columns: minmax(130px, .4fr) 1fr; gap: 14px; margin-top: 16px; }
    .grade-fields label { display: flex; flex-direction: column; gap: 6px; color: var(--dark-gray); font-size: 13px; font-weight: 500; }
    .grade-fields input, .grade-fields textarea { width: 100%; padding: 10px 12px; border: 1px solid var(--light-grey); border-radius: 8px; background: var(--white); color: var(--black); font-size: 14px; resize: vertical; }
    .grade-fields input { height: 42px; }
    .grade-actions { justify-content: flex-end; margin-top: 14px; }
    .grade-actions .btn-primary { height: 40px; padding: 7px 17px; font-size: 14px; }
    .btn-text { padding: 8px 12px; border: 0; background: transparent; color: var(--dark-gray); cursor: pointer; }
    .progress-course-select { width: min(320px, 100%); }
    .progress-summary { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 14px; margin-bottom: 22px; }
    .progress-summary article { display: flex; align-items: center; gap: 12px; padding: 16px; border: 1px solid var(--light-grey); border-radius: 12px; }
    .progress-summary article > span { display: inline-flex; width: 38px; height: 38px; align-items: center; justify-content: center; border-radius: 10px; background: #fff2ea; color: var(--primary); }
    .progress-summary small, .progress-summary strong { display: block; }
    .progress-summary small { color: var(--dark-gray); font-size: 12px; }
    .progress-summary strong { margin-top: 3px; font-size: 21px; }
    .table-wrap { overflow-x: auto; }
    table { width: 100%; border-collapse: collapse; text-align: left; }
    th { padding: 12px 10px; background: #fafafa; color: var(--dark-gray); font-size: 12px; font-weight: 600; white-space: nowrap; }
    td { padding: 14px 10px; border-bottom: 1px solid var(--light-grey); color: var(--dark-gray); font-size: 13px; white-space: nowrap; }
    .table-person { display: flex; align-items: center; gap: 9px; }
    .table-person strong, .table-person small { display: block; }
    .table-person strong { color: var(--black); font-size: 13px; }
    .table-person small { margin-top: 2px; color: var(--grey); font-size: 11px; }
    .table-progress { display: flex; align-items: center; gap: 9px; min-width: 130px; }
    .table-progress .progress-track { width: 80px; }
    .table-progress strong { color: var(--black); font-size: 12px; }
    .empty-state { padding: 42px 20px; text-align: center; color: var(--dark-gray); }
    .empty-state > span { display: inline-flex; width: 48px; height: 48px; align-items: center; justify-content: center; margin-bottom: 12px; border-radius: 50%; background: #fff2ea; color: var(--primary); }
    .empty-state h3 { margin-bottom: 5px; color: var(--black); font-size: 18px; }
    .empty-state p { font-size: 14px; }
    .loading-note { padding: 30px; color: var(--dark-gray); text-align: center; }
    .inline-error { margin: 10px 0; font-size: 14px; }
    .grading-panel { padding: 20px; border: 1px solid var(--light-grey); border-radius: 16px; background: #fff; }
    .grading-toolbar { display: grid; grid-template-columns: minmax(210px, .9fr) minmax(210px, .8fr) minmax(240px, 1fr); align-items: end; gap: 12px; margin-bottom: 18px; padding: 12px 14px; border-radius: 11px; background: #f5f5f5; }
    .grading-select { display: flex; flex-direction: column; gap: 5px; color: var(--dark-gray); font-size: 12px; }
    .grading-select select { width: 100%; height: 38px; padding: 0 9px; border: 1px solid #dedede; border-radius: 7px; background: #fff; color: var(--black); font-size: 13px; }
    .grading-search { display: flex; align-items: center; gap: 8px; height: 38px; padding: 0 8px; border: 1px solid #e0e0e0; border-radius: 7px; background: #fff; color: var(--grey); }
    .grading-search input { width: 100%; min-width: 0; border: 0; outline: 0; font-size: 12px; }
    .grading-search button { height: 30px; padding: 4px 10px; border: 0; border-radius: 5px; background: #fff2ea; color: var(--pressed); font-size: 12px; cursor: pointer; }
    .grading-columns { display: grid; grid-template-columns: minmax(0, 1.15fr) minmax(300px, .85fr); align-items: start; gap: 16px; }
    .submission-queue, .grade-detail { min-width: 0; padding: 17px; border: 1px solid #ededed; border-radius: 13px; background: #fff; box-shadow: 0 3px 12px rgba(0, 0, 0, .04); }
    .queue-heading { margin-bottom: 12px; }
    .queue-heading h2, .grade-detail-heading h2 { font-size: 18px; }
    .queue-heading p { margin-top: 4px; color: var(--grey); font-size: 12px; }
    .queue-items { display: grid; gap: 8px; }
    .queue-item { display: grid; grid-template-columns: minmax(120px, 1fr) auto auto auto; align-items: center; gap: 10px; width: 100%; min-height: 52px; padding: 8px 10px; border: 1px solid #ededed; border-radius: 9px; background: #fff; text-align: left; cursor: pointer; }
    .queue-item:hover, .queue-item.selected { border-color: #ff9a61; background: #fffaf7; }
    .queue-student { display: flex; flex-direction: column; min-width: 0; }
    .queue-student strong { overflow: hidden; color: var(--black); font-size: 12px; text-overflow: ellipsis; white-space: nowrap; }
    .queue-student small { overflow: hidden; margin-top: 3px; color: var(--dark-gray); font-size: 11px; text-overflow: ellipsis; white-space: nowrap; }
    .queue-progress { color: var(--dark-gray); font-size: 11px; white-space: nowrap; }
    .queue-grade { color: #d78a00; font-size: 11px; white-space: nowrap; }
    .queue-grade.graded { color: var(--green); }
    .queue-action { min-width: 42px; padding: 4px 8px; border: 1px solid var(--primary); border-radius: 16px; color: var(--primary); font-size: 11px; text-align: center; }
    .grade-detail-heading { display: flex; align-items: center; justify-content: space-between; gap: 9px; margin-bottom: 11px; }
    .grade-detail-heading .submission-type { flex: 0 0 auto; padding: 3px 8px; font-size: 10px; }
    .student-submission-meta { display: flex; flex-direction: column; gap: 4px; padding: 10px; border-radius: 8px; background: #f7f7f7; }
    .student-submission-meta strong { color: var(--black); font-size: 11px; }
    .student-submission-meta span { color: var(--dark-gray); font-size: 10px; }
    .submission-download { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-top: 10px; padding: 10px; border: 1px solid #ededed; border-radius: 8px; color: var(--dark-gray); font-size: 11px; text-decoration: none; }
    .submission-download > span:last-child { flex: 0 0 auto; color: var(--pressed); }
    .submitted-response { margin-top: 10px; padding: 10px; border-radius: 8px; background: #fafafa; color: var(--dark-gray); font-size: 11px; }
    .submitted-response p { margin-top: 5px; white-space: pre-wrap; overflow-wrap: anywhere; }
    .submitted-response summary { cursor: pointer; font-weight: 600; }
    .submitted-response pre { max-height: 160px; overflow: auto; white-space: pre-wrap; overflow-wrap: anywhere; }
    .grade-form { display: grid; gap: 12px; margin-top: 14px; }
    .score-label, .feedback-label { display: flex; flex-direction: column; gap: 5px; color: var(--black); font-size: 11px; font-weight: 600; }
    .score-input-wrap { display: flex; align-items: center; gap: 8px; height: 39px; padding: 0 10px; border: 1px solid var(--primary); border-radius: 7px; color: var(--grey); font-weight: 400; }
    .score-input-wrap input { width: 100%; border: 0; outline: 0; color: var(--black); font: inherit; font-size: 14px; }
    .score-input-wrap > span { flex: 0 0 auto; }
    .feedback-label textarea { width: 100%; padding: 9px; border: 1px solid #d5d5d5; border-radius: 7px; color: var(--black); font: inherit; font-size: 11px; font-weight: 400; resize: vertical; }
    .grade-form-actions { display: flex; flex-wrap: wrap; gap: 8px; }
    .grade-form-actions .btn-primary, .grade-form-actions .btn-outline-primary { height: 36px; padding: 6px 11px; border-width: 1px; border-radius: 18px; font-size: 11px; }
    .grade-success { margin-bottom: 12px; padding: 9px 12px; border-radius: 8px; background: #eff9e9; color: #398616; font-size: 13px; }
    .grade-empty { display: flex; min-height: 270px; flex-direction: column; align-items: center; justify-content: center; color: var(--grey); text-align: center; }
    .grade-empty i { margin-bottom: 12px; color: var(--primary); font-size: 28px; }
    .grade-empty h3 { margin-bottom: 5px; color: var(--black); font-size: 16px; }
    .grade-empty p { max-width: 250px; font-size: 12px; }
    .sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0, 0, 0, 0); white-space: nowrap; clip-path: inset(50%); }
    @media (max-width: 900px) {
      .kpi-grid, .progress-summary { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      .course-row { grid-template-columns: minmax(200px, 1fr) 100px; }
      .course-progress { grid-column: 1; }
      .pending-link { grid-column: 2; grid-row: 2; }
      .filters { grid-template-columns: 1fr 1fr; }
      .search-field { grid-column: 1 / -1; }
    }
    @media (max-width: 600px) {
      .instructor-section { padding: 30px 0 42px; }
      .dashboard-heading h1 { font-size: 29px; }
      .heading-actions { width: 100%; }
      .heading-actions button { flex: 1; padding-inline: 8px; }
      .kpi-grid { gap: 10px; }
      .kpi-card { min-height: 135px; padding: 14px; grid-template-columns: 36px 1fr; column-gap: 9px; }
      .kpi-icon { width: 36px; height: 36px; }
      .kpi-card strong { font-size: 25px; }
      .kpi-card small { font-size: 11px; }
      .content-panel { padding: 17px 13px; }
      .section-heading h2 { font-size: 22px; }
      .course-row { gap: 12px; grid-template-columns: minmax(0, 1fr) auto; }
      .course-status { justify-self: end; }
      .filters { grid-template-columns: 1fr; }
      .search-field { grid-column: auto; }
      .submission-card { padding: 13px; }
      .submission-top { flex-wrap: wrap; }
      .submission-type { margin-left: 48px; }
      .submission-details { align-items: flex-start; flex-direction: column; }
      .submission-score { width: 100%; justify-content: space-between; }
      .grade-fields { grid-template-columns: 1fr; }
      .grading-panel { padding: 12px; }
      .grading-toolbar { grid-template-columns: 1fr; padding: 10px; }
      .grading-search { grid-column: auto; }
      .submission-queue, .grade-detail { padding: 12px; }
      .queue-item { grid-template-columns: minmax(110px, 1fr) auto; gap: 6px; }
      .queue-progress { grid-column: 1; grid-row: 2; }
      .queue-grade { grid-column: 2; grid-row: 1; justify-self: end; }
      .queue-action { grid-column: 2; grid-row: 2; justify-self: end; }
      .progress-summary { gap: 8px; }
      .progress-summary article { padding: 11px 8px; gap: 8px; }
      .progress-summary article > span { width: 32px; height: 32px; flex: 0 0 32px; }
      .progress-summary small { font-size: 10px; }
      .progress-summary strong { font-size: 18px; }
    }
    @media (max-width: 760px) {
      .grading-toolbar { grid-template-columns: 1fr 1fr; }
      .grading-search { grid-column: 1 / -1; }
    }
    @media (max-width: 680px) {
      .grading-columns { grid-template-columns: 1fr; }
    }
    @media (max-width: 520px) {
      .grading-toolbar { grid-template-columns: 1fr; }
      .grading-search { grid-column: auto; }
    }
  `,
})
export class InstructorsPage implements OnInit {
  readonly auth = inject(AuthService);
  private readonly instructorService = inject(InstructorService);

  readonly dashboard = signal<InstructorDashboardPayload | null>(null);
  readonly newCourseRequest = signal(0);
  readonly activeTab = signal<InstructorTab>('overview');
  readonly dashboardLoading = signal(true);
  readonly dashboardError = signal('');
  readonly dashboardRefreshError = signal('');
  readonly submissions = signal<InstructorSubmission[]>([]);
  readonly submissionsLoading = signal(false);
  readonly submissionError = signal('');
  readonly statusFilter = signal<'all' | 'pending' | 'graded'>('pending');
  readonly courseFilter = signal('all');
  readonly searchTerm = signal('');
  readonly selectedSubmissionId = signal<number | null>(null);
  readonly selectedSubmissionType = signal<'assignment' | 'assessment' | null>(null);
  readonly gradeScore = signal('');
  readonly gradeFeedback = signal('');
  readonly gradeError = signal('');
  readonly gradeSuccess = signal('');
  readonly gradeSaving = signal(false);
  readonly selectedCourseId = signal<number | null>(null);
  readonly courseProgress = signal<InstructorCourseProgress | null>(null);
  readonly progressLoading = signal(false);
  readonly progressError = signal('');
  readonly pendingCount = computed(() =>
    this.dashboard()?.kpis.pendingGrading
      ?? this.submissions().filter((item) => item.status === 'submitted').length,
  );
  readonly pendingAssignments = computed(() =>
    this.dashboard()?.courses.reduce((total, course) => total + course.pendingAssignments, 0) ?? 0,
  );
  readonly pendingAssessments = computed(() =>
    this.dashboard()?.courses.reduce((total, course) => total + course.pendingAssessments, 0) ?? 0,
  );
  readonly selectedSubmission = computed(() =>
    this.submissions().find((item) =>
      item.id === this.selectedSubmissionId()
      && item.submissionType === this.selectedSubmissionType(),
    ) ?? null,
  );

  ngOnInit(): void {
    if (this.auth.isAuthenticated() && ['instructor', 'admin'].includes(this.auth.user()?.role ?? '')) {
      this.loadDashboard();
      this.loadSubmissions();
    } else {
      this.dashboardLoading.set(false);
    }
  }

  setTab(tab: InstructorTab): void {
    this.activeTab.set(tab);
    if (tab === 'grading' && this.submissions().length === 0 && !this.submissionsLoading()) {
      this.loadSubmissions();
    }
    if (tab === 'progress' && !this.courseProgress() && !this.progressLoading()) {
      const courseId = this.selectedCourseId() ?? this.dashboard()?.courses[0]?.id;
      if (courseId) this.openCourseProgress(courseId);
    }
  }

  requestNewCourse(): void {
    this.newCourseRequest.update((request) => request + 1);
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
        const hasCurrentCourse = data.courses.some((course) => course.id === currentCourseId);
        if (!hasCurrentCourse && data.courses[0]) {
          this.selectedCourseId.set(data.courses[0].id);
          if (this.activeTab() === 'progress') this.loadCourseProgress(data.courses[0].id);
        }
      },
      error: (error: unknown) => {
        this.dashboardError.set(this.errorMessage(error, 'Could not load instructor dashboard.'));
        this.dashboardLoading.set(false);
      },
    });
  }

  refreshDashboard(): void {
    this.dashboardRefreshError.set('');
    this.instructorService.getDashboard().subscribe({
      next: (data) => {
        this.dashboard.set(data);
        const selectedCourseId = this.selectedCourseId();
        if (!data.courses.some((course) => course.id === selectedCourseId) && data.courses[0]) {
          this.selectedCourseId.set(data.courses[0].id);
          if (this.activeTab() === 'progress') this.loadCourseProgress(data.courses[0].id);
        }
      },
      error: (error: unknown) => {
        this.dashboardRefreshError.set(this.errorMessage(error, 'Could not refresh dashboard totals.'));
      },
    });
  }

  loadSubmissions(search = this.searchTerm()): void {
    this.submissionsLoading.set(true);
    this.submissionError.set('');
    this.searchTerm.set(search);
    const courseId = this.courseFilter() === 'all' ? undefined : Number(this.courseFilter());
    this.instructorService.getSubmissions({
      courseId,
      status: this.statusFilter(),
      search,
    }).subscribe({
      next: (response) => {
        this.submissions.set(response.submissions);
        this.submissionsLoading.set(false);
        const selected = response.submissions.find((item) =>
          item.id === this.selectedSubmissionId()
          && item.submissionType === this.selectedSubmissionType(),
        );
        if (selected) {
          this.gradeScore.set(selected.score === null ? this.gradeScore() : String(selected.score));
          this.gradeFeedback.set(selected.feedback ?? this.gradeFeedback());
        } else if (response.submissions[0]) {
          this.selectSubmission(response.submissions[0]);
        } else {
          this.clearGradeSelection();
        }
      },
      error: (error: unknown) => {
        this.submissionError.set(this.errorMessage(error, 'Could not load submissions.'));
        this.submissionsLoading.set(false);
      },
    });
  }

  setCourseFilter(event: Event): void {
    const value = (event.target as HTMLSelectElement).value;
    this.courseFilter.set(value);
    this.loadSubmissions();
  }

  setStatusFilter(event: Event): void {
    const value = (event.target as HTMLSelectElement).value;
    if (value === 'all' || value === 'pending' || value === 'graded') {
      this.statusFilter.set(value);
      this.loadSubmissions();
    }
  }

  searchSubmissions(search: string): void {
    this.loadSubmissions(search.trim());
  }

  selectSubmission(submission: InstructorSubmission): void {
    this.selectedSubmissionId.set(submission.id);
    this.selectedSubmissionType.set(submission.submissionType);
    this.gradeScore.set(submission.score === null ? '' : String(submission.score));
    this.gradeFeedback.set(submission.feedback ?? '');
    this.gradeError.set('');
  }

  clearGradeSelection(): void {
    this.selectedSubmissionId.set(null);
    this.selectedSubmissionType.set(null);
    this.gradeError.set('');
  }

  selectNextSubmission(): void {
    const items = this.submissions();
    if (items.length < 2) return;
    const currentIndex = items.findIndex((item) =>
      item.id === this.selectedSubmissionId()
      && item.submissionType === this.selectedSubmissionType(),
    );
    this.selectSubmission(items[(currentIndex + 1 + items.length) % items.length]);
  }

  setGradeScore(event: Event): void {
    this.gradeScore.set((event.target as HTMLInputElement).value);
  }

  setGradeFeedback(event: Event): void {
    this.gradeFeedback.set((event.target as HTMLTextAreaElement).value);
  }

  saveGrade(event: Event, submission: InstructorSubmission): void {
    event.preventDefault();
    const score = Number(this.gradeScore());
    if (!Number.isFinite(score) || score < 0 || score > submission.maxScore) {
      this.gradeError.set(`Enter a score between 0 and ${submission.maxScore}.`);
      return;
    }
    this.gradeSaving.set(true);
    this.gradeError.set('');
    const payload = { score, feedback: this.gradeFeedback().trim() };
    const saved = () => {
      this.gradeSaving.set(false);
      this.gradeSuccess.set(`Grade published for ${submission.studentName}. The pending queue has been refreshed.`);
      this.loadSubmissions();
      this.refreshDashboard();
    };
    const failed = (error: unknown) => {
      this.gradeSaving.set(false);
      this.gradeError.set(this.errorMessage(error, 'Could not save this grade.'));
    };
    if (submission.submissionType === 'assignment') {
      this.instructorService.gradeAssignment(submission.id, payload).subscribe({ next: saved, error: failed });
    } else {
      this.instructorService.gradeAssessment(submission.id, payload).subscribe({ next: saved, error: failed });
    }
  }

  openCourseProgress(courseId: number): void {
    this.activeTab.set('progress');
    this.selectedCourseId.set(courseId);
    this.loadCourseProgress(courseId);
  }

  changeProgressCourse(event: Event): void {
    const courseId = Number((event.target as HTMLSelectElement).value);
    if (Number.isInteger(courseId) && courseId > 0) this.openCourseProgress(courseId);
  }

  initials(name: string): string {
    return name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]?.toUpperCase() ?? '').join('');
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
      error: (error: unknown) => {
        this.progressError.set(this.errorMessage(error, 'Could not load student progress.'));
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
