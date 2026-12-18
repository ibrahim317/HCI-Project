import { DatePipe, DecimalPipe, TitleCasePipe } from '@angular/common';
import { Component, computed, inject, OnInit, signal } from '@angular/core';
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { ConfirmationService, MessageService } from 'primeng/api';
import { Dialog } from 'primeng/dialog';
import { Select } from 'primeng/select';
import { Tag } from 'primeng/tag';
import { debounceTime, distinctUntilChanged } from 'rxjs';
import type { Category, User, UserRole, UserStatus } from '../../core/models/lms.models';
import {
  AdminCourse,
  AdminDashboard,
  AdminEnrollment,
  AdminService,
} from '../../core/services/admin.service';
import { AuthService } from '../../core/services/auth.service';
import { CatalogService } from '../../core/services/catalog.service';
import { BreadcrumbComponent } from '../../shared/components/breadcrumb/breadcrumb.component';

@Component({
  selector: 'app-admins-page',
  standalone: true,
  imports: [
    DatePipe,
    DecimalPipe,
    TitleCasePipe,
    ReactiveFormsModule,
    RouterLink,
    BreadcrumbComponent,
    Dialog,
    Select,
    Tag,
  ],
  template: `
    <app-breadcrumb [items]="[{ label: 'Homepage', link: '/' }, { label: 'Admin Dashboard' }]" />

    <section class="admin-section">
      <div class="learnsphere-container">
        @if (!auth.isAuthenticated()) {
          <div class="gate-card card-surface">
            <h1>Sign in to access System Administration</h1>
            <p>Manage user approvals, courses, and student course enrollments.</p>
            <a routerLink="/login" class="btn-primary">Login</a>
          </div>
        } @else if (auth.user()?.role !== 'admin') {
          <div class="gate-card card-surface">
            <h1>Admin access required</h1>
            <p>
              You are currently signed in as {{ auth.user()?.name }} ({{ auth.user()?.role | titlecase }}).
              Sign out and log in with an administrator account to access this space.
            </p>
            <button type="button" class="btn-primary" (click)="switchAccount()">
              Logout &amp; Switch Account
            </button>
          </div>
        } @else {
          <!-- Page Heading -->
          <header class="page-heading">
            <div>
              <p class="eyebrow">Administrator Space</p>
              <h1>System Administration</h1>
              <p>Manage user approvals, courses, and student course enrollments.</p>
            </div>
            <div class="heading-actions">
              <button type="button" class="btn-outline" (click)="openCreateUser()">
                <i class="pi pi-user-plus" aria-hidden="true"></i> Add New User
              </button>
              <button type="button" class="btn-primary" (click)="openCreateCourse()">
                <i class="pi pi-plus" aria-hidden="true"></i> Add New Course
              </button>
            </div>
          </header>

          @if (dashboardError()) {
            <div class="inline-alert is-error" role="alert">
              <span>{{ dashboardError() }}</span>
              <button type="button" class="link-btn" (click)="loadDashboard()">Try again</button>
            </div>
          }

          <!-- KPI Row -->
          <section class="kpi-grid" aria-label="Platform overview">
            <article class="kpi-card card-surface">
              <div class="kpi-top">
                <span class="kpi-label">Total Users</span>
                <span class="kpi-icon"><i class="pi pi-users" aria-hidden="true"></i></span>
              </div>
              <strong class="kpi-value orange">{{ (stats()?.totalUsers ?? 0) | number }}</strong>
              <span class="kpi-sub">
                {{ (stats()?.studentsCount ?? 0) | number }} Students &bull;
                {{ (stats()?.instructorsCount ?? 0) | number }} Instructors
              </span>
            </article>

            <article class="kpi-card card-surface">
              <div class="kpi-top">
                <span class="kpi-label">Pending Approvals</span>
                <span class="kpi-icon yellow"><i class="pi pi-clock" aria-hidden="true"></i></span>
              </div>
              <strong class="kpi-value yellow-text">{{ (stats()?.pendingApprovals ?? 0) | number }}</strong>
              <span class="kpi-sub">Awaiting admin review</span>
            </article>

            <article class="kpi-card card-surface">
              <div class="kpi-top">
                <span class="kpi-label">Active Courses</span>
                <span class="kpi-icon blue"><i class="pi pi-book" aria-hidden="true"></i></span>
              </div>
              <strong class="kpi-value blue-text">{{ (stats()?.activeCourses ?? 0) | number }}</strong>
              <span class="kpi-sub">
                {{ stats()?.draftCourses ?? 0 }} Draft &bull; {{ stats()?.archivedCourses ?? 0 }} Archived
              </span>
            </article>

            <article class="kpi-card card-surface">
              <div class="kpi-top">
                <span class="kpi-label">Total Enrollments</span>
                <span class="kpi-icon green"><i class="pi pi-check-circle" aria-hidden="true"></i></span>
              </div>
              <strong class="kpi-value green-text">{{ (stats()?.totalEnrollments ?? 0) | number }}</strong>
              <span class="kpi-sub">Across all active terms</span>
            </article>
          </section>

          <!-- User Management -->
          <section class="panel-card card-surface user-panel">
            <div class="panel-head">
              <div>
                <h2>User Management (Approve, Deactivate, Delete)</h2>
                <p>Review newly registered accounts, manage access status, or create accounts directly.</p>
              </div>
              <button type="button" class="btn-outline-primary compact-btn" (click)="openCreateUser()">
                <i class="pi pi-user-plus" aria-hidden="true"></i> Add User
              </button>
            </div>

            <form [formGroup]="userFilterForm" class="toolbar-row" aria-label="Filter users">
              <div class="search-input-wrap">
                <i class="pi pi-search" aria-hidden="true"></i>
                <input
                  type="search"
                  formControlName="search"
                  placeholder="Search users by name, username, or email..."
                  aria-label="Search users"
                />
              </div>
              <select formControlName="role" aria-label="Filter users by role">
                <option value="">All Roles</option>
                <option value="student">Students</option>
                <option value="instructor">Instructors</option>
                <option value="admin">Admins</option>
              </select>
              <select formControlName="status" aria-label="Filter users by status">
                <option value="">All Statuses</option>
                <option value="pending">Pending Approval</option>
                <option value="active">Active</option>
                <option value="deactivated">Deactivated</option>
              </select>
            </form>

            @if (usersLoading()) {
              <div class="state-row">Loading users...</div>
            } @else if (usersError()) {
              <div class="inline-alert is-error" role="alert">
                <span>{{ usersError() }}</span>
                <button type="button" class="link-btn" (click)="loadUsers()">Try again</button>
              </div>
            } @else if (users().length === 0) {
              <div class="state-row">No users match the current filter.</div>
            } @else {
              <div class="item-list">
                @for (user of users(); track user.id) {
                  <article class="list-row">
                    <div class="row-info">
                      <div class="row-title-line">
                        <strong>{{ user.name }}</strong>
                        <p-tag [value]="user.role | titlecase" severity="info" />
                      </div>
                      <span class="row-meta">{{ user.email }} &bull; &#64;{{ user.username }}</span>
                    </div>

                    <div class="row-actions">
                      <p-tag
                        [value]="user.status === 'pending' ? 'Pending Approval' : (user.status | titlecase)"
                        [severity]="userStatusSeverity(user.status)"
                      />

                      @if (user.status === 'pending') {
                        <button
                          type="button"
                          class="pill-btn approve"
                          [disabled]="busyUserId() === user.id"
                          (click)="approveUser(user)"
                        >
                          Approve
                        </button>
                      } @else if (user.status === 'active') {
                        <button
                          type="button"
                          class="pill-btn warn"
                          [disabled]="busyUserId() === user.id || user.id === auth.user()?.id"
                          (click)="changeUserStatus(user, 'deactivated')"
                        >
                          Deactivate
                        </button>
                      } @else {
                        <button
                          type="button"
                          class="pill-btn approve"
                          [disabled]="busyUserId() === user.id"
                          (click)="changeUserStatus(user, 'active')"
                        >
                          Activate
                        </button>
                      }

                      <button
                        type="button"
                        class="pill-btn danger"
                        [disabled]="busyUserId() === user.id || user.id === auth.user()?.id"
                        (click)="confirmDeleteUser(user)"
                      >
                        Delete
                      </button>
                    </div>
                  </article>
                }
              </div>
            }
          </section>

          <!-- Lower Two-Column Grid: Course Management & Assign Students -->
          <section class="bottom-grid">
            <!-- Course Management -->
            <section class="panel-card card-surface">
              <div class="panel-head">
                <div>
                  <h2>Course Management</h2>
                  <p>Add, edit, archive, or restore platform courses.</p>
                </div>
                <a routerLink="/admins/courses/new" class="btn-primary compact-btn">
                  <i class="pi pi-plus" aria-hidden="true"></i> Add Course
                </a>
              </div>

              <form [formGroup]="courseFilterForm" class="toolbar-row compact" aria-label="Filter courses">
                <div class="search-input-wrap">
                  <i class="pi pi-search" aria-hidden="true"></i>
                  <input
                    type="search"
                    formControlName="search"
                    placeholder="Search courses..."
                    aria-label="Search courses"
                  />
                </div>
                <select formControlName="status" aria-label="Filter courses by status">
                  <option value="">All Statuses</option>
                  <option value="published">Active (Published)</option>
                  <option value="draft">Draft</option>
                  <option value="archived">Archived</option>
                </select>
              </form>

              @if (coursesLoading()) {
                <div class="state-row">Loading courses...</div>
              } @else if (coursesError()) {
                <div class="inline-alert is-error" role="alert">
                  <span>{{ coursesError() }}</span>
                  <button type="button" class="link-btn" (click)="loadCourses()">Try again</button>
                </div>
              } @else if (courses().length === 0) {
                <div class="state-row">No courses match the current filter.</div>
              } @else {
                <div class="item-list">
                  @for (course of courses(); track course.id) {
                    <article class="list-row">
                      <div class="row-info">
                        <div class="row-title-line">
                          <strong>{{ course.title }}</strong>
                          <p-tag
                            [value]="course.status === 'published' ? 'Active' : (course.status | titlecase)"
                            [severity]="courseStatusSeverity(course.status)"
                          />
                        </div>
                        <span class="row-meta">
                          {{ course.instructorName || ('Instructor #' + course.instructorId) }}
                          &bull; {{ course.studentCount ?? 0 }} {{ (course.studentCount ?? 0) === 1 ? 'Student' : 'Students' }}
                          @if (course.categoryName) {
                            &bull; {{ course.categoryName }}
                          }
                        </span>
                      </div>

                      <div class="row-actions">
                        <a
                          [routerLink]="['/admins/courses', course.id, 'edit']"
                          class="pill-btn warn"
                        >
                          Edit
                        </a>
                        @if (course.status === 'archived') {
                          <button
                            type="button"
                            class="pill-btn approve"
                            [disabled]="busyCourseId() === course.id"
                            (click)="restoreCourse(course)"
                          >
                            Restore
                          </button>
                        } @else {
                          <button
                            type="button"
                            class="pill-btn neutral"
                            [disabled]="busyCourseId() === course.id"
                            (click)="confirmArchiveCourse(course)"
                          >
                            Archive
                          </button>
                        }
                        <button
                          type="button"
                          class="pill-btn danger"
                          [disabled]="busyCourseId() === course.id"
                          (click)="confirmDeleteCourse(course)"
                        >
                          Delete
                        </button>
                      </div>
                    </article>
                  }
                </div>
              }
            </section>

            <!-- Assign Students to Courses -->
            <section class="panel-card card-surface">
              <div class="panel-head">
                <div>
                  <h2>Assign Students to Courses</h2>
                  <p>Manage student enrollment and access to course materials.</p>
                </div>
              </div>

              <form [formGroup]="assignForm" (ngSubmit)="assignStudent()" class="assign-form" novalidate>
                <div class="assign-selects">
                  <div class="field-group">
                    <label for="assign-course">Course (Active Only)</label>
                    <p-select
                      inputId="assign-course"
                      formControlName="courseId"
                      [options]="assignableCourseOptions()"
                      optionLabel="label"
                      optionValue="value"
                      [filter]="true"
                      filterBy="label"
                      filterPlaceholder="Search active courses..."
                      placeholder="Select a course..."
                      appendTo="body"
                    />
                  </div>

                  <div class="field-group">
                    <label for="assign-student">Active Student</label>
                    <p-select
                      inputId="assign-student"
                      formControlName="studentId"
                      [options]="activeStudentOptions()"
                      optionLabel="label"
                      optionValue="value"
                      [filter]="true"
                      filterBy="label"
                      filterPlaceholder="Search students..."
                      placeholder="Select a student..."
                      appendTo="body"
                    />
                  </div>
                </div>

                @if (assignForm.touched && assignForm.invalid) {
                  <span class="field-error">Please select both a course and an active student.</span>
                }

                <button type="submit" class="btn-primary compact-btn assign-submit" [disabled]="assigning()">
                  <i class="pi pi-user-plus" aria-hidden="true"></i>
                  {{ assigning() ? 'Assigning...' : 'Assign Student' }}
                </button>
              </form>

              @if (enrollmentsLoading()) {
                <div class="state-row">Loading enrollments...</div>
              } @else if (enrollmentsError()) {
                <div class="inline-alert is-error" role="alert">
                  <span>{{ enrollmentsError() }}</span>
                  <button type="button" class="link-btn" (click)="loadEnrollments()">Try again</button>
                </div>
              } @else if (enrollments().length === 0) {
                <div class="state-row">No students assigned to this course yet.</div>
              } @else {
                <div class="item-list">
                  @for (enrollment of enrollments(); track enrollment.courseId + '-' + enrollment.studentId) {
                    <article class="list-row">
                      <div class="row-info">
                        <strong>{{ enrollment.studentName }}</strong>
                        <span class="row-meta">
                          Enrolled {{ enrollment.enrolledAt | date: 'MMM dd, yyyy' }}
                          &bull; {{ enrollment.progress >= 100 ? 'Completed' : 'Full Access (' + enrollment.progress + '%)' }}
                        </span>
                      </div>
                      <button
                        type="button"
                        class="pill-btn danger"
                        [disabled]="removingEnrollmentKey() === enrollment.courseId + '-' + enrollment.studentId"
                        (click)="confirmRemoveStudent(enrollment)"
                      >
                        Remove
                      </button>
                    </article>
                  }
                </div>
              }
            </section>
          </section>

          <!-- PrimeNG Add User Dialog (Reactive Form) -->
          <p-dialog
            header="Add New User"
            [visible]="showCreateUser()"
            (visibleChange)="showCreateUser.set($event)"
            [modal]="true"
            [draggable]="false"
            appendTo="body"
            [style]="{ width: '540px' }"
          >
            <form [formGroup]="createUserForm" (ngSubmit)="createUser()" class="modal-form" novalidate>
              @if (createError()) {
                <div class="inline-alert is-error" role="alert">{{ createError() }}</div>
              }

              <div class="field-group">
                <label for="new-user-name">Full Name *</label>
                <input
                  id="new-user-name"
                  type="text"
                  formControlName="name"
                  placeholder="e.g. Dr. Tarek Zaki"
                  [class.is-invalid]="isInvalid(createUserForm.controls.name)"
                />
                @if (isInvalid(createUserForm.controls.name)) {
                  <span class="field-error">Full name must be at least 2 characters.</span>
                }
              </div>

              <div class="field-row">
                <div class="field-group">
                  <label for="new-user-username">Username *</label>
                  <input
                    id="new-user-username"
                    type="text"
                    formControlName="username"
                    placeholder="tarek.zaki"
                    [class.is-invalid]="isInvalid(createUserForm.controls.username)"
                  />
                  @if (isInvalid(createUserForm.controls.username)) {
                    <span class="field-error">Min 3 chars (letters, numbers, ., _, -).</span>
                  }
                </div>

                <div class="field-group">
                  <label for="new-user-email">Email Address *</label>
                  <input
                    id="new-user-email"
                    type="email"
                    formControlName="email"
                    placeholder="tarek.zaki@learnsphere.edu"
                    [class.is-invalid]="isInvalid(createUserForm.controls.email)"
                  />
                  @if (isInvalid(createUserForm.controls.email)) {
                    <span class="field-error">Enter a valid email address.</span>
                  }
                </div>
              </div>

              <div class="field-group">
                <label for="new-user-password">Password * (min 6 chars)</label>
                <input
                  id="new-user-password"
                  type="password"
                  formControlName="password"
                  placeholder="Enter a secure password"
                  [class.is-invalid]="isInvalid(createUserForm.controls.password)"
                />
                @if (isInvalid(createUserForm.controls.password)) {
                  <span class="field-error">Password must be at least 6 characters.</span>
                }
              </div>

              <div class="field-row">
                <div class="field-group">
                  <label for="new-user-role">Role *</label>
                  <select id="new-user-role" formControlName="role">
                    <option value="student">Student</option>
                    <option value="instructor">Instructor</option>
                    <option value="admin">Admin</option>
                  </select>
                </div>

                <div class="field-group">
                  <label for="new-user-status">Initial Status *</label>
                  <select id="new-user-status" formControlName="status">
                    <option value="active">Active</option>
                    <option value="pending">Pending</option>
                    <option value="deactivated">Deactivated</option>
                  </select>
                </div>
              </div>

              <div class="field-group">
                <label for="new-user-bio">Bio (Optional)</label>
                <textarea id="new-user-bio" rows="2" formControlName="bio" placeholder="Short biography or department..."></textarea>
              </div>

              <div class="modal-footer-actions">
                <button type="button" class="btn-outline compact-btn" (click)="closeCreateUser()">Cancel</button>
                <button type="submit" class="btn-primary compact-btn" [disabled]="creatingUser()">
                  {{ creatingUser() ? 'Creating...' : 'Create User' }}
                </button>
              </div>
            </form>
          </p-dialog>

          <!-- PrimeNG Add / Edit Course Dialog (Reactive Form with Dropdowns) -->
          <p-dialog
            [header]="editingCourseId() !== null ? 'Edit Course' : 'Add New Course'"
            [visible]="showCourseModal()"
            (visibleChange)="showCourseModal.set($event)"
            [modal]="true"
            [draggable]="false"
            appendTo="body"
            [style]="{ width: '600px' }"
          >
            <form [formGroup]="courseForm" (ngSubmit)="saveCourse()" class="modal-form" novalidate>
              @if (courseFormError()) {
                <div class="inline-alert is-error" role="alert">{{ courseFormError() }}</div>
              }

              <div class="field-group">
                <label for="course-title">Course Title *</label>
                <input
                  id="course-title"
                  type="text"
                  formControlName="title"
                  placeholder="e.g., Human-Computer Interaction & UX Prototyping"
                  [class.is-invalid]="isInvalid(courseForm.controls.title)"
                />
                @if (isInvalid(courseForm.controls.title)) {
                  <span class="field-error">Course title must be at least 3 characters.</span>
                }
              </div>

              <div class="field-group">
                <label for="course-desc">Description</label>
                <textarea
                  id="course-desc"
                  rows="3"
                  formControlName="description"
                  placeholder="Course objectives, prerequisites, and key topics..."
                ></textarea>
              </div>

              <div class="field-row">
                <div class="field-group">
                  <label for="course-cat">Category</label>
                  <select id="course-cat" formControlName="categoryId">
                    <option [ngValue]="null">Uncategorized</option>
                    @for (cat of categories(); track cat.id) {
                      <option [ngValue]="cat.id">{{ cat.name }}</option>
                    }
                  </select>
                </div>

                <div class="field-group">
                  <label for="course-instructor">Instructor *</label>
                  <select
                    id="course-instructor"
                    formControlName="instructorId"
                    [class.is-invalid]="isInvalid(courseForm.controls.instructorId)"
                  >
                    <option [ngValue]="null" disabled>Select an instructor...</option>
                    @for (inst of instructorOptions(); track inst.id) {
                      <option [ngValue]="inst.id">{{ inst.name }} ({{ inst.email }})</option>
                    }
                  </select>
                  @if (isInvalid(courseForm.controls.instructorId)) {
                    <span class="field-error">Please select an instructor.</span>
                  }
                </div>
              </div>

              <div class="field-row">
                <div class="field-group">
                  <label for="course-level">Course Level</label>
                  <select id="course-level" formControlName="level">
                    <option value="beginner">Beginner</option>
                    <option value="intermediate">Intermediate</option>
                    <option value="advanced">Advanced</option>
                    <option value="all">All Levels</option>
                  </select>
                </div>

                <div class="field-group">
                  <label for="course-weeks">Duration (Weeks) *</label>
                  <input
                    id="course-weeks"
                    type="number"
                    min="1"
                    max="104"
                    formControlName="durationWeeks"
                    [class.is-invalid]="isInvalid(courseForm.controls.durationWeeks)"
                  />
                  @if (isInvalid(courseForm.controls.durationWeeks)) {
                    <span class="field-error">Duration must be between 1 and 104 weeks.</span>
                  }
                </div>
              </div>

              <div class="field-row">
                <div class="field-group">
                  <label for="course-price">Price (USD)</label>
                  <input
                    id="course-price"
                    type="number"
                    min="0"
                    max="10000"
                    step="0.01"
                    formControlName="price"
                    [class.is-invalid]="isInvalid(courseForm.controls.price)"
                  />
                  @if (isInvalid(courseForm.controls.price)) {
                    <span class="field-error">Price must be between 0 and 10,000.</span>
                  }
                </div>

                <div class="field-group">
                  <label for="course-status">Course Status</label>
                  <select id="course-status" formControlName="status">
                    <option value="draft">Draft</option>
                    <option value="published">Published (Active)</option>
                    <option value="archived">Archived</option>
                  </select>
                </div>
              </div>

              <div class="field-group">
                <label for="course-thumb">Thumbnail Image Path or URL (Optional)</label>
                <input
                  id="course-thumb"
                  type="text"
                  formControlName="thumbnailUrl"
                  placeholder="/assets/course-1.png or https://..."
                />
              </div>

              <div class="modal-footer-actions">
                <button type="button" class="btn-outline compact-btn" (click)="closeCourseModal()">Cancel</button>
                <button type="submit" class="btn-primary compact-btn" [disabled]="savingCourse()">
                  {{ savingCourse() ? 'Saving...' : editingCourseId() !== null ? 'Save Changes' : 'Create Course' }}
                </button>
              </div>
            </form>
          </p-dialog>
        }
      </div>
    </section>
  `,
  styles: `
    .admin-section {
      padding: 48px 0 64px;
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

    .page-heading {
      display: flex;
      align-items: flex-end;
      justify-content: space-between;
      gap: 20px;
      flex-wrap: wrap;
      margin-bottom: 32px;
    }

    .eyebrow {
      color: var(--primary);
      font-size: 14px;
      font-weight: 600;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      margin-bottom: 6px;
    }

    .page-heading h1 {
      font-size: 36px;
    }

    .page-heading p:not(.eyebrow) {
      margin-top: 8px;
      color: var(--dark-gray);
      font-size: 17px;
    }

    .heading-actions {
      display: flex;
      align-items: center;
      gap: 12px;
      flex-wrap: wrap;
    }

    .kpi-grid {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 24px;
      margin-bottom: 32px;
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
      font-size: 15px;
      font-weight: 500;
    }

    .kpi-icon {
      width: 42px;
      height: 42px;
      border-radius: 12px;
      background: #fff2ea;
      color: var(--primary);
      display: inline-flex;
      align-items: center;
      justify-content: center;
      font-size: 18px;
    }

    .kpi-icon.yellow {
      background: #fff8e6;
      color: #c98500;
    }

    .kpi-icon.blue {
      background: #eef6ff;
      color: var(--blue);
    }

    .kpi-icon.green {
      background: #eff9e9;
      color: var(--green);
    }

    .kpi-value {
      font-family: var(--font-heading);
      font-size: 36px;
      font-weight: 700;
      line-height: 1.1;
    }

    .kpi-value.orange { color: var(--primary); }
    .kpi-value.yellow-text { color: #c98500; }
    .kpi-value.blue-text { color: var(--blue); }
    .kpi-value.green-text { color: var(--green); }

    .kpi-sub {
      color: var(--dark-gray);
      font-size: 14px;
    }

    .panel-card {
      padding: 28px;
      display: flex;
      flex-direction: column;
      gap: 20px;
    }

    .user-panel {
      margin-bottom: 30px;
    }

    .panel-head {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 16px;
      flex-wrap: wrap;
    }

    .panel-head h2 {
      font-size: 24px;
    }

    .panel-head p {
      margin-top: 4px;
      color: var(--dark-gray);
      font-size: 15px;
    }

    .compact-btn {
      height: 42px;
      padding: 8px 18px;
      font-size: 15px;
    }

    .toolbar-row {
      display: grid;
      grid-template-columns: minmax(220px, 1fr) 180px 190px;
      gap: 12px;
      align-items: center;
    }

    .toolbar-row.compact {
      grid-template-columns: minmax(160px, 1fr) 180px;
    }

    .search-input-wrap {
      position: relative;
      display: flex;
      align-items: center;
    }

    .search-input-wrap i {
      position: absolute;
      left: 14px;
      color: var(--grey);
      font-size: 14px;
      pointer-events: none;
    }

    .search-input-wrap input {
      width: 100%;
      height: 44px;
      padding: 0 14px 0 38px;
      border: 1px solid var(--light-grey);
      border-radius: 10px;
      background: var(--white);
      color: var(--black);
      font-size: 15px;
      outline: none;
      transition: border-color 0.2s ease;
    }

    .search-input-wrap input:focus,
    .toolbar-row select:focus,
    .assign-form select:focus,
    .modal-form input:focus,
    .modal-form select:focus,
    .modal-form textarea:focus {
      border-color: var(--primary);
    }

    .toolbar-row select,
    .assign-form select {
      height: 44px;
      padding: 0 12px;
      border: 1px solid var(--light-grey);
      border-radius: 10px;
      background: var(--white);
      color: var(--black);
      font-size: 15px;
      outline: none;
      width: 100%;
    }

    .item-list {
      display: flex;
      flex-direction: column;
      gap: 12px;
    }

    .list-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
      flex-wrap: wrap;
      padding: 16px 18px;
      border-radius: 14px;
      background: var(--white-grey);
      border: 1px solid var(--light-grey);
    }

    .row-info {
      display: flex;
      flex-direction: column;
      gap: 4px;
      min-width: 0;
      flex: 1;
    }

    .row-title-line {
      display: flex;
      align-items: center;
      gap: 10px;
      flex-wrap: wrap;
    }

    .row-info strong {
      font-size: 16px;
      color: var(--black);
    }

    .row-meta {
      font-size: 14px;
      color: var(--dark-gray);
    }

    .row-actions {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
      flex-shrink: 0;
    }

    .pill-btn {
      padding: 7px 14px;
      border-radius: 20px;
      border: 1px solid currentColor;
      background: var(--white);
      font-size: 14px;
      font-weight: 600;
      cursor: pointer;
      transition: background-color 0.2s ease, color 0.2s ease;
    }

    .pill-btn:disabled {
      opacity: 0.45;
      cursor: not-allowed;
    }

    .pill-btn.approve {
      color: #2c6d0d;
      border-color: var(--green);
    }
    .pill-btn.approve:hover:not(:disabled) {
      background: var(--green);
      color: var(--white);
    }

    .pill-btn.warn {
      color: var(--pressed);
      border-color: var(--primary);
    }
    .pill-btn.warn:hover:not(:disabled) {
      background: var(--primary);
      color: var(--white);
    }

    .pill-btn.neutral {
      color: var(--dark-gray);
      border-color: var(--grey);
    }
    .pill-btn.neutral:hover:not(:disabled) {
      background: var(--dark-gray);
      color: var(--white);
    }

    .pill-btn.danger {
      color: #b42318;
      border-color: var(--red);
    }
    .pill-btn.danger:hover:not(:disabled) {
      background: var(--red);
      color: var(--white);
    }

    .bottom-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 30px;
      align-items: start;
    }

    .assign-form {
      display: flex;
      flex-direction: column;
      gap: 14px;
      padding: 18px;
      border-radius: 14px;
      background: var(--white-grey);
      border: 1px solid var(--light-grey);
    }

    .assign-selects {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 12px;
    }

    .assign-submit {
      align-self: flex-start;
    }

    .state-row {
      padding: 28px 16px;
      text-align: center;
      color: var(--dark-gray);
      font-size: 15px;
    }

    .inline-alert {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 12px 16px;
      border-radius: 12px;
      font-size: 15px;
    }

    .inline-alert.is-error {
      background: #fff1f1;
      border: 1px solid var(--red);
      color: #b42318;
    }

    .link-btn {
      border: none;
      background: transparent;
      color: var(--primary);
      font-weight: 600;
      text-decoration: underline;
      cursor: pointer;
      font-size: 14px;
    }

    .modal-form {
      display: flex;
      flex-direction: column;
      gap: 16px;
    }

    .field-row {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 14px;
    }

    .field-group {
      display: flex;
      flex-direction: column;
      gap: 6px;
      min-width: 0;
    }

    .field-group label {
      font-size: 14px;
      font-weight: 600;
      color: var(--black);
    }

    .modal-form input,
    .modal-form select,
    .modal-form textarea {
      width: 100%;
      padding: 10px 14px;
      border: 1px solid var(--grey);
      border-radius: 10px;
      background: var(--white);
      color: var(--black);
      font-size: 15px;
      outline: none;
    }

    .modal-form input.is-invalid,
    .modal-form select.is-invalid,
    .modal-form textarea.is-invalid {
      border-color: var(--red);
    }

    .field-error {
      color: var(--red);
      font-size: 13px;
    }

    .modal-footer-actions {
      display: flex;
      justify-content: flex-end;
      gap: 10px;
      padding-top: 8px;
      border-top: 1px solid var(--light-grey);
    }

    @media (max-width: 1080px) {
      .kpi-grid {
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }

      .bottom-grid {
        grid-template-columns: 1fr;
      }
    }

    @media (max-width: 720px) {
      .toolbar-row,
      .toolbar-row.compact,
      .assign-selects,
      .field-row {
        grid-template-columns: 1fr;
      }

      .kpi-grid {
        grid-template-columns: 1fr;
      }
    }
  `,
})
export class AdminsPage implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly adminService = inject(AdminService);
  private readonly catalogService = inject(CatalogService);
  private readonly router = inject(Router);
  private readonly messageService = inject(MessageService);
  private readonly confirmationService = inject(ConfirmationService);
  readonly auth = inject(AuthService);

  readonly stats = signal<AdminDashboard['kpis'] | null>(null);
  readonly dashboardError = signal('');

  readonly users = signal<User[]>([]);
  readonly activeStudents = signal<User[]>([]);
  readonly instructorOptions = signal<User[]>([]);
  readonly categories = signal<Category[]>([]);
  readonly usersLoading = signal(true);
  readonly usersError = signal('');
  readonly busyUserId = signal<number | null>(null);

  readonly showCreateUser = signal(false);
  readonly creatingUser = signal(false);
  readonly createError = signal('');

  readonly courses = signal<AdminCourse[]>([]);
  readonly allCourses = signal<AdminCourse[]>([]);
  readonly assignableCourses = computed(() =>
    this.allCourses().filter((c) => c.status === 'published'),
  );
  readonly assignableCourseOptions = computed(() =>
    this.assignableCourses().map((c) => ({ label: c.title, value: c.id })),
  );
  readonly activeStudentOptions = computed(() =>
    this.activeStudents().map((s) => ({ label: `${s.name} (${s.email})`, value: s.id })),
  );
  readonly coursesLoading = signal(true);
  readonly coursesError = signal('');
  readonly showCourseModal = signal(false);
  readonly editingCourseId = signal<number | null>(null);
  readonly savingCourse = signal(false);
  readonly courseFormError = signal('');
  readonly busyCourseId = signal<number | null>(null);

  readonly enrollments = signal<AdminEnrollment[]>([]);
  readonly enrollmentsLoading = signal(false);
  readonly enrollmentsError = signal('');
  readonly assigning = signal(false);
  readonly removingEnrollmentKey = signal('');

  readonly userFilterForm = this.fb.nonNullable.group({
    search: [''],
    role: [''],
    status: [''],
  });

  readonly courseFilterForm = this.fb.nonNullable.group({
    search: [''],
    status: [''],
  });

  readonly assignForm = this.fb.group({
    courseId: [null as number | null, Validators.required],
    studentId: [null as number | null, Validators.required],
  });

  readonly createUserForm = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(120)]],
    username: [
      '',
      [
        Validators.required,
        Validators.minLength(3),
        Validators.maxLength(60),
        Validators.pattern(/^[a-zA-Z0-9._-]+$/),
      ],
    ],
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(6), Validators.maxLength(128)]],
    role: ['student' as UserRole, Validators.required],
    status: ['active' as UserStatus, Validators.required],
    bio: ['', Validators.maxLength(500)],
  });

  readonly courseForm = this.fb.group({
    title: this.fb.nonNullable.control('', [
      Validators.required,
      Validators.minLength(3),
      Validators.maxLength(200),
    ]),
    description: this.fb.nonNullable.control('', Validators.maxLength(4000)),
    categoryId: this.fb.control<number | null>(null),
    instructorId: this.fb.control<number | null>(null, Validators.required),
    level: this.fb.nonNullable.control<'beginner' | 'intermediate' | 'advanced' | 'all'>(
      'beginner',
      Validators.required,
    ),
    durationWeeks: this.fb.nonNullable.control(4, [
      Validators.required,
      Validators.min(1),
      Validators.max(104),
    ]),
    price: this.fb.nonNullable.control(0, [
      Validators.required,
      Validators.min(0),
      Validators.max(10000),
    ]),
    thumbnailUrl: this.fb.nonNullable.control('', Validators.maxLength(500)),
    status: this.fb.nonNullable.control<'draft' | 'published' | 'archived'>(
      'published',
      Validators.required,
    ),
  });

  ngOnInit(): void {
    if (!this.auth.isAuthenticated() || this.auth.user()?.role !== 'admin') {
      return;
    }

    this.userFilterForm.valueChanges
      .pipe(debounceTime(220), distinctUntilChanged((a, b) => JSON.stringify(a) === JSON.stringify(b)))
      .subscribe(() => this.loadUsers());

    this.courseFilterForm.valueChanges
      .pipe(debounceTime(220), distinctUntilChanged((a, b) => JSON.stringify(a) === JSON.stringify(b)))
      .subscribe(() => this.loadCourses());

    this.assignForm.controls.courseId.valueChanges.subscribe(() => this.loadEnrollments());

    this.loadDashboard();
    this.loadUsers();
    this.loadReferenceData();
    this.loadAllCoursesForAssign();
    this.loadCourses();
  }

  switchAccount(): void {
    this.auth.logout();
    void this.router.navigateByUrl('/login');
  }

  isInvalid(control: AbstractControl): boolean {
    return control.invalid && (control.dirty || control.touched);
  }

  userStatusSeverity(status: UserStatus): 'success' | 'warn' | 'secondary' {
    if (status === 'active') return 'success';
    if (status === 'pending') return 'warn';
    return 'secondary';
  }

  courseStatusSeverity(status: 'draft' | 'published' | 'archived'): 'success' | 'warn' | 'secondary' {
    if (status === 'published') return 'success';
    if (status === 'draft') return 'warn';
    return 'secondary';
  }

  loadDashboard(): void {
    this.dashboardError.set('');
    this.adminService.getDashboard().subscribe({
      next: (res) => this.stats.set(res.kpis),
      error: (err) => {
        this.dashboardError.set(this.extractErrorMessage(err, 'Dashboard API is unavailable.'));
      },
    });
  }

  loadUsers(): void {
    this.usersLoading.set(true);
    this.usersError.set('');
    const { search, role, status } = this.userFilterForm.getRawValue();
    this.adminService
      .getUsers({
        search: search.trim() || undefined,
        role: (role || undefined) as UserRole | undefined,
        status: (status || undefined) as UserStatus | undefined,
      })
      .subscribe({
        next: (res) => {
          this.users.set(res.users);
          this.usersLoading.set(false);
        },
        error: (err) => {
          this.usersError.set(this.extractErrorMessage(err, 'Users API is unavailable.'));
          this.usersLoading.set(false);
        },
      });
  }

  approveUser(user: User): void {
    this.busyUserId.set(user.id);
    this.adminService.approveUser(user.id).subscribe({
      next: () => this.finishUserAction(`${user.name} approved and activated.`),
      error: (err) => this.handleActionError(err, () => this.busyUserId.set(null)),
    });
  }

  changeUserStatus(user: User, status: 'active' | 'deactivated'): void {
    this.busyUserId.set(user.id);
    this.adminService.updateUserStatus(user.id, status).subscribe({
      next: () =>
        this.finishUserAction(
          status === 'active' ? `${user.name} activated.` : `${user.name} deactivated.`,
        ),
      error: (err) => this.handleActionError(err, () => this.busyUserId.set(null)),
    });
  }

  confirmDeleteUser(user: User): void {
    this.confirmationService.confirm({
      header: 'Delete User Account',
      message: `Are you sure you want to permanently delete "${user.name}" (${user.email})?`,
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Delete',
      rejectLabel: 'Cancel',
      acceptButtonStyleClass: 'p-button-danger',
      rejectButtonStyleClass: 'p-button-secondary p-button-outlined',
      accept: () => {
        this.busyUserId.set(user.id);
        this.adminService.deleteUser(user.id).subscribe({
          next: () => this.finishUserAction(`User "${user.name}" deleted.`),
          error: (err) => this.handleActionError(err, () => this.busyUserId.set(null)),
        });
      },
    });
  }

  openCreateUser(): void {
    this.createError.set('');
    this.createUserForm.reset({
      name: '',
      username: '',
      email: '',
      password: '',
      role: 'student',
      status: 'active',
      bio: '',
    });
    this.showCreateUser.set(true);
  }

  closeCreateUser(): void {
    this.showCreateUser.set(false);
    this.createError.set('');
  }

  createUser(): void {
    this.createError.set('');
    if (this.createUserForm.invalid) {
      this.createUserForm.markAllAsTouched();
      return;
    }

    this.creatingUser.set(true);
    const val = this.createUserForm.getRawValue();
    this.adminService
      .createUser({
        name: val.name.trim(),
        username: val.username.trim(),
        email: val.email.trim(),
        password: val.password,
        role: val.role,
        status: val.status,
        bio: val.bio.trim(),
      })
      .subscribe({
        next: (res) => {
          this.creatingUser.set(false);
          this.closeCreateUser();
          this.finishUserAction(`Account for ${res.user.name} created.`);
        },
        error: (err) => {
          this.creatingUser.set(false);
          this.createError.set(
            this.extractErrorMessage(err, 'Could not create user. Please verify inputs.'),
          );
        },
      });
  }

  loadCourses(): void {
    this.coursesLoading.set(true);
    this.coursesError.set('');
    const { search, status } = this.courseFilterForm.getRawValue();
    this.adminService
      .getCourses({
        search: search.trim() || undefined,
        status: (status || undefined) as 'draft' | 'published' | 'archived' | undefined,
      })
      .subscribe({
        next: (res) => {
          this.courses.set(res.courses);
          this.coursesLoading.set(false);
        },
        error: (err) => {
          this.coursesError.set(this.extractErrorMessage(err, 'Courses API is unavailable.'));
          this.coursesLoading.set(false);
        },
      });
  }

  openCreateCourse(): void {
    this.editingCourseId.set(null);
    this.courseFormError.set('');
    const defaultInstructorId = this.instructorOptions()[0]?.id ?? null;
    this.courseForm.reset({
      title: '',
      description: '',
      categoryId: this.categories()[0]?.id ?? null,
      instructorId: defaultInstructorId,
      level: 'beginner',
      durationWeeks: 4,
      price: 0,
      thumbnailUrl: '',
      status: 'published',
    });
    this.showCourseModal.set(true);
  }

  openEditCourse(course: AdminCourse): void {
    this.editingCourseId.set(course.id);
    this.courseFormError.set('');
    this.courseForm.reset({
      title: course.title,
      description: course.description || '',
      categoryId: course.categoryId ?? null,
      instructorId: course.instructorId,
      level: course.level,
      durationWeeks: course.durationWeeks,
      price: course.price,
      thumbnailUrl: course.thumbnailUrl || '',
      status: course.status,
    });
    this.showCourseModal.set(true);
  }

  closeCourseModal(): void {
    this.showCourseModal.set(false);
    this.courseFormError.set('');
  }

  saveCourse(): void {
    this.courseFormError.set('');
    if (this.courseForm.invalid) {
      this.courseForm.markAllAsTouched();
      return;
    }

    const raw = this.courseForm.getRawValue();
    if (!raw.instructorId) {
      this.courseFormError.set('Please select an instructor.');
      return;
    }

    this.savingCourse.set(true);
    const payload = {
      title: raw.title.trim(),
      description: raw.description.trim(),
      categoryId: raw.categoryId ?? null,
      instructorId: raw.instructorId,
      level: raw.level,
      durationWeeks: Number(raw.durationWeeks),
      price: Number(raw.price),
      thumbnailUrl: raw.thumbnailUrl.trim(),
      status: raw.status,
    };

    const editingId = this.editingCourseId();
    const request =
      editingId !== null
        ? this.adminService.updateCourse(editingId, payload)
        : this.adminService.createCourse(payload);

    request.subscribe({
      next: () => {
        this.savingCourse.set(false);
        this.closeCourseModal();
        this.finishCourseAction(editingId !== null ? 'Course updated.' : 'Course created.');
      },
      error: (err) => {
        this.savingCourse.set(false);
        this.courseFormError.set(
          this.extractErrorMessage(err, 'Could not save course. Please check inputs.'),
        );
      },
    });
  }

  confirmArchiveCourse(course: AdminCourse): void {
    this.confirmationService.confirm({
      header: 'Archive Course',
      message: `Archive "${course.title}"? Students will no longer see it in the public catalog.`,
      icon: 'pi pi-inbox',
      acceptLabel: 'Archive',
      rejectLabel: 'Cancel',
      rejectButtonStyleClass: 'p-button-secondary p-button-outlined',
      accept: () => {
        this.busyCourseId.set(course.id);
        this.adminService.archiveCourse(course.id).subscribe({
          next: () => this.finishCourseAction(`Course "${course.title}" archived.`),
          error: (err) => this.handleActionError(err, () => this.busyCourseId.set(null)),
        });
      },
    });
  }

  restoreCourse(course: AdminCourse): void {
    this.busyCourseId.set(course.id);
    this.adminService.restoreCourse(course.id).subscribe({
      next: () => this.finishCourseAction(`Course "${course.title}" restored to active.`),
      error: (err) => this.handleActionError(err, () => this.busyCourseId.set(null)),
    });
  }

  confirmDeleteCourse(course: AdminCourse): void {
    this.confirmationService.confirm({
      header: 'Delete Course',
      message: `Permanently delete "${course.title}" and all associated lessons, enrollments, and submissions?`,
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Delete',
      rejectLabel: 'Cancel',
      acceptButtonStyleClass: 'p-button-danger',
      rejectButtonStyleClass: 'p-button-secondary p-button-outlined',
      accept: () => {
        this.busyCourseId.set(course.id);
        this.adminService.deleteCourse(course.id).subscribe({
          next: () => this.finishCourseAction(`Course "${course.title}" deleted.`),
          error: (err) => this.handleActionError(err, () => this.busyCourseId.set(null)),
        });
      },
    });
  }

  loadEnrollments(): void {
    const courseId = this.assignForm.controls.courseId.value;
    this.enrollmentsError.set('');
    if (!courseId) {
      this.enrollments.set([]);
      this.enrollmentsLoading.set(false);
      return;
    }

    this.enrollmentsLoading.set(true);
    this.adminService.getEnrollments({ courseId }).subscribe({
      next: (res) => {
        this.enrollments.set(res.enrollments);
        this.enrollmentsLoading.set(false);
      },
      error: (err) => {
        this.enrollmentsError.set(
          this.extractErrorMessage(err, 'Enrollments API is unavailable.'),
        );
        this.enrollmentsLoading.set(false);
      },
    });
  }

  assignStudent(): void {
    if (this.assignForm.invalid) {
      this.assignForm.markAllAsTouched();
      return;
    }
    const { courseId, studentId } = this.assignForm.getRawValue();
    if (!courseId || !studentId) return;

    this.assigning.set(true);
    this.adminService.assignStudents({ courseId, studentId }).subscribe({
      next: () => {
        this.assigning.set(false);
        this.assignForm.controls.studentId.setValue(null);
        this.assignForm.markAsUntouched();
        this.loadEnrollments();
        this.loadCourses();
        this.loadDashboard();
        this.notify('success', 'Student Assigned', 'Student now has access to the selected course.');
      },
      error: (err) => this.handleActionError(err, () => this.assigning.set(false)),
    });
  }

  confirmRemoveStudent(enrollment: AdminEnrollment): void {
    this.confirmationService.confirm({
      header: 'Remove Enrollment',
      message: `Remove "${enrollment.studentName}" from "${enrollment.courseTitle}"?`,
      icon: 'pi pi-user-minus',
      acceptLabel: 'Remove',
      rejectLabel: 'Cancel',
      acceptButtonStyleClass: 'p-button-danger',
      rejectButtonStyleClass: 'p-button-secondary p-button-outlined',
      accept: () => {
        const key = `${enrollment.courseId}-${enrollment.studentId}`;
        this.removingEnrollmentKey.set(key);
        this.adminService
          .removeStudentFromCourse(enrollment.courseId, enrollment.studentId)
          .subscribe({
            next: () => {
              this.removingEnrollmentKey.set('');
              this.loadEnrollments();
              this.loadCourses();
              this.loadDashboard();
              this.notify('success', 'Enrollment Removed', `${enrollment.studentName} removed from course.`);
            },
            error: (err) =>
              this.handleActionError(err, () => this.removingEnrollmentKey.set('')),
          });
      },
    });
  }

  private loadReferenceData(): void {
    this.catalogService.getCategories().subscribe({
      next: (res) => this.categories.set(res.categories),
      error: () => undefined,
    });
    this.refreshUserDropdowns();
  }

  private refreshUserDropdowns(): void {
    this.adminService.getUsers({ role: 'student', status: 'active' }).subscribe({
      next: (res) => this.activeStudents.set(res.users),
      error: () => undefined,
    });
    this.adminService.getUsers({ role: 'instructor' }).subscribe({
      next: (res) => this.instructorOptions.set(res.users),
      error: () => undefined,
    });
  }

  private loadAllCoursesForAssign(): void {
    this.adminService.getCourses().subscribe({
      next: (res) => {
        this.allCourses.set(res.courses);
        const active = res.courses.filter((c) => c.status === 'published');
        const current = this.assignForm.controls.courseId.value;
        const stillExists = active.some((c) => c.id === current);
        if ((!current || !stillExists) && active.length > 0) {
          this.assignForm.controls.courseId.setValue(active[0].id);
        } else if (active.length === 0) {
          this.assignForm.controls.courseId.setValue(null);
        }
      },
      error: () => undefined,
    });
  }

  private finishUserAction(detail: string): void {
    this.busyUserId.set(null);
    this.notify('success', 'Users Updated', detail);
    this.refreshUserDropdowns();
    this.loadUsers();
    this.loadDashboard();
  }

  private finishCourseAction(detail: string): void {
    this.busyCourseId.set(null);
    this.notify('success', 'Courses Updated', detail);
    this.loadAllCoursesForAssign();
    this.loadCourses();
    this.loadDashboard();
  }

  private handleActionError(err: unknown, cleanup: () => void): void {
    cleanup();
    this.notify(
      'error',
      'Action Failed',
      this.extractErrorMessage(err, 'The requested action could not be completed.'),
    );
  }

  private notify(severity: 'success' | 'info' | 'warn' | 'error', summary: string, detail: string): void {
    this.messageService.add({ severity, summary, detail, life: 3500 });
  }

  private extractErrorMessage(err: unknown, fallback: string): string {
    const httpErr = err as { error?: { error?: { message?: string }; message?: string } };
    return httpErr?.error?.error?.message || httpErr?.error?.message || fallback;
  }
}
