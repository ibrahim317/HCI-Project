import { DatePipe } from '@angular/common';
import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ProgressBar } from 'primeng/progressbar';
import { Tag } from 'primeng/tag';
import type {
  ApiErrorResponse,
  StudentAssessmentSummary,
  StudentAssignmentSummary,
  StudentDashboardPayload,
  StudentGradesPayload,
} from '../../core/models/lms.models';
import { GradeLetterPipe } from '../../core/pipes/grade-letter.pipe';
import { AuthService } from '../../core/services/auth.service';
import { CatalogService } from '../../core/services/catalog.service';
import { StudentService } from '../../core/services/student.service';
import { BreadcrumbComponent } from '../../shared/components/breadcrumb/breadcrumb.component';

type DashboardTab = 'all' | 'in_progress' | 'completed' | 'assignments' | 'quizzes' | 'grades';

@Component({
  selector: 'app-students-page',
  standalone: true,
  imports: [RouterLink, DatePipe, BreadcrumbComponent, GradeLetterPipe, ProgressBar, Tag],
  template: `
    <app-breadcrumb [items]="[{ label: 'Homepage', link: '/' }, { label: 'Student Dashboard' }]" />

    <section class="dashboard-section">
      <div class="learnsphere-container">
        @if (!auth.isAuthenticated()) {
          <div class="gate-card card-surface">
            <h2>Sign in to access your Student Dashboard</h2>
            <p>View your enrolled courses, completion progress, grades, and upcoming deadlines.</p>
            <a routerLink="/login" class="btn-primary">Login</a>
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
              <button type="button" class="btn-outline" (click)="selectTab('assignments')">Assignments</button>
              <button type="button" class="btn-outline" (click)="selectTab('quizzes')">Quizzes</button>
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

          <!-- Filter Tabs -->
          <div class="filter-tabs" role="tablist" aria-label="Course filter">
            <button
              type="button"
              class="filter-pill"
              [class.is-active]="activeTab() === 'all'"
              (click)="selectTab('all')"
            >
              All Courses ({{ data.enrolledCourses.length }})
            </button>
            <button
              type="button"
              class="filter-pill"
              [class.is-active]="activeTab() === 'in_progress'"
              (click)="selectTab('in_progress')"
            >
              In Progress ({{ data.kpis.inProgressCount }})
            </button>
            <button
              type="button"
              class="filter-pill"
              [class.is-active]="activeTab() === 'completed'"
              (click)="selectTab('completed')"
            >
              Completed ({{ data.kpis.completedCount }})
            </button>
            <button
              type="button"
              class="filter-pill"
              [class.is-active]="activeTab() === 'assignments'"
              (click)="selectTab('assignments')"
            >
              Assignments
            </button>
            <button
              type="button"
              class="filter-pill"
              [class.is-active]="activeTab() === 'quizzes'"
              (click)="selectTab('quizzes')"
            >
              Quizzes
            </button>
            <button
              type="button"
              class="filter-pill"
              [class.is-active]="activeTab() === 'grades'"
              (click)="selectTab('grades')"
            >
              Grades Report
            </button>
          </div>

          @if (activeTab() === 'assignments') {
            <div class="grades-report card-surface">
              <div class="report-head">
                <div>
                  <h2>Course Assignments</h2>
                  <p class="muted-note">Open an assignment inside its course to upload your deliverable and view instructor feedback.</p>
                </div>
              </div>
              @if (workLoading()) {
                <p class="muted-note">Loading assignments...</p>
              } @else if (assignmentsList().length === 0) {
                <p class="muted-note">No assignments available in your enrolled courses yet.</p>
              } @else {
                <div class="panel-list">
                  @for (a of assignmentsList(); track a.id) {
                    <article class="grade-row">
                      <div class="gr-top">
                        <div>
                          <strong>{{ a.title }}</strong>
                          <span class="gr-course">
                            {{ a.courseTitle }}
                            @if (a.dueDate) {
                              &bull; Due {{ a.dueDate | date: 'mediumDate' }}
                            }
                          </span>
                        </div>
                        <div class="work-row-right">
                          <p-tag
                            [value]="
                              a.submissionStatus === 'graded' && a.score !== null
                                ? 'Your assignment got ' + a.score + ' out of ' + a.maxPoints
                                : a.submissionStatus === 'submitted'
                                  ? 'Submitted'
                                  : 'Pending'
                            "
                            [severity]="
                              a.submissionStatus === 'graded'
                                ? 'success'
                                : a.submissionStatus === 'submitted'
                                  ? 'info'
                                  : 'warn'
                            "
                          />
                          <a
                            [routerLink]="['/students/courses', a.courseId]"
                            [queryParams]="{ assignmentId: a.id }"
                            class="btn-outline compact-btn"
                          >
                            Open in Course
                          </a>
                        </div>
                      </div>
                      @if (a.feedback) {
                        <p class="gr-feedback">Instructor feedback: {{ a.feedback }}</p>
                      }
                    </article>
                  }
                </div>
              }
            </div>
          } @else if (activeTab() === 'quizzes') {
            <div class="grades-report card-surface">
              <div class="report-head">
                <div>
                  <h2>Available Quizzes</h2>
                  <p class="muted-note">Review your previous attempts or open a timed quiz inside its course.</p>
                </div>
              </div>
              @if (workLoading()) {
                <p class="muted-note">Loading quizzes...</p>
              } @else if (assessmentsList().length === 0) {
                <p class="muted-note">No quizzes available in your enrolled courses yet.</p>
              } @else {
                <div class="panel-list">
                  @for (q of assessmentsList(); track q.id) {
                    <article class="grade-row">
                      <div class="gr-top">
                        <div>
                          <strong>{{ q.title }}</strong>
                          <span class="gr-course">
                            {{ q.courseTitle }} &bull; {{ q.timeLimitMinutes }} min &bull; Passing: {{ q.passingScore }}% &bull; Attempts: {{ q.attemptsCount }}
                          </span>
                        </div>
                        <div class="work-row-right">
                          <p-tag
                            [value]="
                              q.latestStatus === 'graded' && q.latestScore !== null
                                ? 'Latest: ' + q.latestScore + ' / ' + (q.latestMaxScore ?? 100)
                                : q.attemptsCount > 0
                                  ? 'Submitted'
                                  : 'Not Started'
                            "
                            [severity]="q.latestStatus === 'graded' ? 'success' : 'secondary'"
                          />
                          <a
                            [routerLink]="['/students/courses', q.courseId]"
                            [queryParams]="{ assessmentId: q.id }"
                            class="btn-primary compact-btn"
                          >
                            {{ q.attemptsCount > 0 ? 'Open Quiz in Course' : 'Start in Course' }}
                          </a>
                        </div>
                      </div>
                    </article>
                  }
                </div>
              }
            </div>
          } @else if (activeTab() === 'grades') {
            <div class="grades-report card-surface">
              <div class="report-head">
                <h2>Full Course Grades Report</h2>
                <span class="overall-badge">
                  Overall: {{ gradesPayload()?.overallAverage !== null && gradesPayload()?.overallAverage !== undefined ? gradesPayload()?.overallAverage + '%' : '—' }}
                  ({{ gradesPayload()?.overallAverage | gradeLetter }})
                </span>
              </div>

              @if (gradesLoading()) {
                <p class="muted-note">Loading detailed grades...</p>
              } @else if ((gradesPayload()?.courses ?? []).length === 0) {
                <p class="muted-note">No graded courses available yet.</p>
              } @else {
                <div class="grades-course-list">
                  @for (cg of gradesPayload()?.courses ?? []; track cg.courseId) {
                    <div class="grade-course-block">
                      <div class="gc-head">
                        <div>
                          <h3>{{ cg.courseTitle }}</h3>
                          <span>Progress: {{ cg.progress }}%</span>
                        </div>
                        <span class="grade-pill">
                          {{ cg.courseAverage !== null ? cg.courseAverage + '% (' + (cg.courseAverage | gradeLetter) + ')' : 'Not graded yet' }}
                        </span>
                      </div>

                      <div class="gc-items">
                        @for (a of cg.assignments; track a.assignmentId) {
                          <div class="gc-row">
                            <span><i class="pi pi-file-edit" aria-hidden="true"></i> {{ a.title }}</span>
                            <span>{{ a.score !== null ? a.score + ' / ' + a.maxPoints : (a.status ?? 'Pending') }}</span>
                          </div>
                        }
                        @for (q of cg.assessments; track q.assessmentId) {
                          <div class="gc-row">
                            <span><i class="pi pi-check-square" aria-hidden="true"></i> {{ q.title }}</span>
                            <span>{{ q.score !== null && q.maxScore !== null ? q.score + ' / ' + q.maxScore : (q.status ?? 'Not taken') }}</span>
                          </div>
                        }
                      </div>
                    </div>
                  }
                </div>
              }
            </div>
          } @else {
            <!-- Enrolled Courses Grid -->
            <div class="section-block">
              <h2 class="block-title">My Enrolled Courses</h2>

              @if (filteredCourses().length === 0) {
                <div class="empty-courses card-surface">
                  <p>No courses match this filter yet.</p>
                  <a routerLink="/courses" class="btn-primary">Explore Catalog</a>
                </div>
              } @else {
                <div class="enrolled-grid">
                  @for (course of filteredCourses(); track course.id) {
                    <article class="enrolled-card card-surface">
                      <div class="ec-cover">
                        <img [src]="getCourseCover(course)" [alt]="course.title" loading="lazy" />
                        <span class="cat-badge">{{ course.categoryName }}</span>
                      </div>

                      <div class="ec-body">
                        <div class="ec-top">
                          <p class="ec-instructor">
                            by <strong>{{ course.instructorName }}</strong>
                          </p>
                          <h3>{{ course.title }}</h3>
                        </div>

                        <div class="progress-wrap">
                          <div class="progress-labels">
                            <span>{{ course.progress }}% Complete</span>
                            <span class="grade-tag">
                              Grade:
                              @if (course.averageGrade !== null) {
                                {{ course.averageGrade }}% ({{ course.averageGrade | gradeLetter }})
                              } @else {
                                Pending
                              }
                            </span>
                          </div>
                          <p-progressbar
                            [value]="course.progress"
                            [showValue]="false"
                            [styleClass]="course.status === 'completed' ? 'is-complete' : ''"
                          />
                        </div>

                        <div class="ec-footer">
                          <p-tag
                            [value]="course.status === 'completed' ? 'Completed' : 'In Progress'"
                            [severity]="course.status === 'completed' ? 'success' : 'info'"
                          />
                          <a
                            [routerLink]="['/students/courses', course.id]"
                            class="btn-primary ec-btn"
                          >
                            {{ course.status === 'completed' ? 'Review Course' : 'Continue Learning' }}
                          </a>
                        </div>
                      </div>
                    </article>
                  }
                </div>
              }
            </div>
          }

          <!-- Bottom Two-Column Panels: Upcoming Deadlines & Recent Grades -->
          <div class="bottom-panels">
            <section class="panel-card card-surface">
              <div class="panel-head">
                <h2>Upcoming Deadlines</h2>
                <button type="button" class="panel-link-btn" (click)="selectTab('assignments')">
                  View All
                </button>
              </div>

              @if (data.upcomingDeadlines.length === 0) {
                <p class="muted-note">You're all caught up! No pending assignments or quizzes.</p>
              } @else {
                <div class="panel-list">
                  @for (item of data.upcomingDeadlines; track item.type + '-' + item.id) {
                    <a
                      [routerLink]="['/students/courses', item.courseId]"
                      [queryParams]="item.type === 'assignment' ? { assignmentId: item.id } : { assessmentId: item.id }"
                      class="deadline-row"
                    >
                      <div class="dl-info">
                        <div class="dl-title-line">
                          <span class="type-pill" [class.is-quiz]="item.type === 'assessment'">
                            {{ item.type === 'assignment' ? 'Assignment' : 'Assessment' }}
                          </span>
                          <strong>{{ item.title }}</strong>
                        </div>
                        <span class="dl-course">{{ item.courseTitle }}</span>
                      </div>

                      <div class="dl-meta">
                        <span class="dl-due">
                          <i class="pi pi-calendar" aria-hidden="true"></i>
                          {{ item.dueDate ? (item.dueDate | date: 'mediumDate') : 'No due date' }}
                        </span>
                        <span class="dl-pts">{{ item.maxPoints }} pts</span>
                      </div>
                    </a>
                  }
                </div>
              }
            </section>

            <section class="panel-card card-surface">
              <div class="panel-head">
                <h2>Recent Grades</h2>
                <button type="button" class="panel-link-btn" (click)="selectTab('grades')">
                  View Full Report
                </button>
              </div>

              @if (data.recentGrades.length === 0) {
                <p class="muted-note">No graded submissions yet.</p>
              } @else {
                <div class="panel-list">
                  @for (grade of data.recentGrades; track grade.type + '-' + grade.id) {
                    <article class="grade-row">
                      <div class="gr-top">
                        <div>
                          <strong>{{ grade.title }}</strong>
                          <span class="gr-course">{{ grade.courseTitle }}</span>
                        </div>
                        <span class="gr-score">
                          {{ grade.score }} / {{ grade.maxScore }}
                          ({{ gradePercentage(grade.score, grade.maxScore) }}% &bull;
                          {{ gradePercentage(grade.score, grade.maxScore) | gradeLetter }})
                        </span>
                      </div>
                      @if (grade.feedback) {
                        <p class="gr-feedback">{{ grade.feedback }}</p>
                      }
                    </article>
                  }
                </div>
              }
            </section>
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

    .filter-tabs {
      display: flex;
      align-items: center;
      gap: 12px;
      flex-wrap: wrap;
      margin-bottom: 28px;
    }

    .filter-pill {
      padding: 10px 20px;
      border-radius: 24px;
      border: 1px solid var(--light-grey);
      background: var(--white);
      color: var(--dark-gray);
      font-size: 15px;
      font-weight: 500;
      cursor: pointer;
      transition: background-color 0.2s ease, color 0.2s ease, border-color 0.2s ease;
    }

    .filter-pill:hover {
      border-color: var(--primary);
      color: var(--primary);
    }

    .filter-pill.is-active {
      background: var(--primary);
      border-color: var(--primary);
      color: var(--white);
    }

    .section-block {
      margin-bottom: 40px;
    }

    .block-title {
      font-size: 26px;
      margin-bottom: 20px;
    }

    .empty-courses {
      padding: 36px;
      text-align: center;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 14px;
      color: var(--dark-gray);
    }

    .enrolled-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 28px;
    }

    .enrolled-card {
      display: flex;
      overflow: hidden;
      transition: box-shadow 0.2s ease, transform 0.2s ease;
    }

    .enrolled-card:hover {
      box-shadow: var(--shadow);
      transform: translateY(-3px);
    }

    .ec-cover {
      position: relative;
      width: 220px;
      flex-shrink: 0;
      background: var(--white-grey);
    }

    .ec-cover img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      display: block;
    }

    .cat-badge {
      position: absolute;
      top: 14px;
      left: 14px;
      padding: 5px 10px;
      border-radius: 8px;
      background: var(--black);
      color: var(--white);
      font-size: 13px;
      font-weight: 500;
    }

    .ec-body {
      flex: 1;
      padding: 20px 22px;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      gap: 16px;
    }

    .ec-top {
      display: flex;
      flex-direction: column;
      gap: 6px;
    }

    .ec-instructor {
      font-size: 14px;
      color: var(--dark-gray);
    }

    .ec-instructor strong {
      color: var(--black);
      font-weight: 500;
    }

    .ec-top h3 {
      font-size: 20px;
      line-height: 1.3;
    }

    .progress-wrap {
      display: flex;
      flex-direction: column;
      gap: 8px;
    }

    .progress-labels {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      font-size: 14px;
      color: var(--dark-gray);
    }

    .grade-tag {
      color: var(--black);
      font-weight: 500;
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

    .ec-footer {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      flex-wrap: wrap;
    }

    .status-chip {
      padding: 4px 12px;
      border-radius: 16px;
      background: #fff2ea;
      color: var(--primary);
      font-size: 13px;
      font-weight: 600;
    }

    .status-chip.is-done {
      background: #f0fbe9;
      color: #2c6d0d;
    }

    .ec-btn {
      height: 40px;
      padding: 8px 18px;
      font-size: 15px;
    }

    .grades-report {
      padding: 28px;
      margin-bottom: 40px;
      display: flex;
      flex-direction: column;
      gap: 20px;
    }

    .report-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      flex-wrap: wrap;
    }

    .report-head h2 {
      font-size: 24px;
    }

    .overall-badge,
    .grade-pill {
      padding: 6px 14px;
      border-radius: 20px;
      background: #fff2ea;
      color: var(--primary);
      font-size: 14px;
      font-weight: 600;
    }

    .grades-course-list {
      display: flex;
      flex-direction: column;
      gap: 18px;
    }

    .grade-course-block {
      border: 1px solid var(--light-grey);
      border-radius: 14px;
      padding: 18px;
      display: flex;
      flex-direction: column;
      gap: 12px;
    }

    .gc-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      flex-wrap: wrap;
    }

    .gc-head h3 {
      font-size: 19px;
    }

    .gc-head span {
      font-size: 14px;
      color: var(--dark-gray);
    }

    .gc-items {
      display: flex;
      flex-direction: column;
      gap: 8px;
      border-top: 1px solid var(--white-grey);
      padding-top: 10px;
    }

    .gc-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      font-size: 15px;
      color: var(--dark-gray);
    }

    .gc-row i {
      color: var(--primary);
      margin-right: 6px;
    }

    .muted-note {
      color: var(--dark-gray);
      font-size: 16px;
    }

    .bottom-panels {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 28px;
    }

    .panel-card {
      padding: 26px;
      display: flex;
      flex-direction: column;
      gap: 18px;
    }

    .panel-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      flex-wrap: wrap;
    }

    .panel-head h2 {
      font-size: 22px;
    }

    .panel-link,
    .panel-link-btn {
      font-size: 15px;
      font-weight: 500;
      color: var(--primary);
      background: transparent;
      border: none;
      padding: 0;
      cursor: pointer;
    }

    .panel-link:hover,
    .panel-link-btn:hover {
      text-decoration: underline;
    }

    .panel-list {
      display: flex;
      flex-direction: column;
      gap: 12px;
    }

    .deadline-row,
    .grade-row {
      padding: 14px 16px;
      border: 1px solid var(--light-grey);
      border-radius: 12px;
      background: var(--white);
      display: flex;
      flex-direction: column;
      gap: 8px;
      transition: border-color 0.2s ease;
    }

    .deadline-row:hover {
      border-color: var(--primary);
    }

    .dl-info,
    .gr-top {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 12px;
      flex-wrap: wrap;
    }

    .dl-title-line {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
    }

    .type-pill {
      padding: 2px 10px;
      border-radius: 12px;
      background: #fff2ea;
      color: var(--primary);
      font-size: 12px;
      font-weight: 600;
    }

    .type-pill.is-quiz {
      background: #eef6ff;
      color: var(--blue);
    }

    .dl-course,
    .gr-course {
      display: block;
      font-size: 14px;
      color: var(--dark-gray);
      margin-top: 2px;
    }

    .dl-meta {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      font-size: 14px;
      color: var(--dark-gray);
    }

    .dl-due {
      display: inline-flex;
      align-items: center;
      gap: 6px;
    }

    .dl-due i {
      color: var(--primary);
      font-size: 13px;
    }

    .dl-pts {
      font-weight: 600;
      color: var(--black);
    }

    .gr-score {
      padding: 4px 10px;
      border-radius: 12px;
      background: #f0fbe9;
      color: #2c6d0d;
      font-size: 13px;
      font-weight: 600;
      white-space: nowrap;
    }

    .gr-feedback {
      font-size: 14px;
      color: var(--dark-gray);
      line-height: 1.5;
    }

    .work-row-right {
      display: inline-flex;
      align-items: center;
      gap: 10px;
      flex-wrap: wrap;
    }

    .compact-btn {
      padding: 6px 14px;
      font-size: 14px;
    }

    @media (max-width: 1024px) {
      .kpi-grid {
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }

      .enrolled-grid,
      .bottom-panels {
        grid-template-columns: 1fr;
      }
    }

    @media (max-width: 600px) {
      .kpi-grid {
        grid-template-columns: 1fr;
      }

      .enrolled-card {
        flex-direction: column;
      }

      .ec-cover {
        width: 100%;
        height: 180px;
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
  readonly assignmentsList = signal<StudentAssignmentSummary[]>([]);
  readonly assessmentsList = signal<StudentAssessmentSummary[]>([]);
  readonly workLoading = signal(false);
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
    if ((tab === 'assignments' || tab === 'quizzes') && !this.workLoading()) {
      this.loadWorkSummaries();
    }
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

  private loadWorkSummaries(): void {
    if (this.assignmentsList().length > 0 && this.assessmentsList().length > 0) return;
    this.workLoading.set(true);
    let done = 0;
    const finish = () => {
      done += 1;
      if (done >= 2) this.workLoading.set(false);
    };
    this.studentService.getAssignments().subscribe({
      next: (res) => {
        this.assignmentsList.set(res.assignments);
        finish();
      },
      error: () => finish(),
    });
    this.studentService.getAssessments().subscribe({
      next: (res) => {
        this.assessmentsList.set(res.assessments);
        finish();
      },
      error: () => finish(),
    });
  }

  getCourseCover(course: { id: number; thumbnailUrl: string }): string {
    return this.catalog.getCourseCover(course);
  }

  gradePercentage(score: number, maxScore: number): number {
    if (!maxScore || maxScore <= 0) return 0;
    return Math.round((score / maxScore) * 100);
  }
}
