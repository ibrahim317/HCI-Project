import { CommonModule } from '@angular/common';
import { Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';

import {
  AdminService,
  AdminDashboard,
  AdminCourse,
  AdminEnrollment,
} from '../../core/services/admin.service';
import { AuthService } from '../../core/services/auth.service';

import type {
  User,
  UserRole,
  UserStatus,
} from '../../core/models/lms.models';

@Component({
  selector: 'app-admins-page',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  template: `
    <main class="admin-page">
      @if (!auth.isAuthenticated()) {
        <section class="panel state-panel">
          <h1>Sign in to access System Administration</h1>
          <p>Manage user approvals, courses, and student course enrollments.</p>
          <a routerLink="/auth" class="primary-button state-link">Login / Register</a>
        </section>
      } @else if (auth.user()?.role !== 'admin') {
        <section class="panel state-panel">
          <h1>Admin access required</h1>
          <p>
            You are currently signed in as {{ auth.user()?.name }} ({{ auth.user()?.role | titlecase }}).
            Sign out and log in with an administrator account to access this space.
          </p>
          <button class="primary-button state-link" type="button" (click)="switchAccount()">
            Logout &amp; Switch Account
          </button>
        </section>
      } @else {
        <section class="page-heading">
          <div>
            <h1>System Administration</h1>
            <p>Manage user approvals, courses, and student course enrollments.</p>
          </div>
          <button class="primary-button heading-button" type="button" (click)="openCreateCourse()">
            + Add New Course
          </button>
        </section>

        <!-- Dashboard statistics -->
        <section class="stats-grid" aria-label="Platform overview">
          <article class="stat-card">
            <p>Total Users</p>
            <strong class="stat-number orange">{{ (stats()?.totalUsers ?? 0) | number }}</strong>
            <small>{{ (stats()?.studentsCount ?? 0) | number }} Students · {{ (stats()?.instructorsCount ?? 0) | number }} Instructors</small>
          </article>
          <article class="stat-card">
            <p>Pending Approvals</p>
            <strong class="stat-number yellow">{{ (stats()?.pendingApprovals ?? 0) | number }}</strong>
            <small>Awaiting admin review</small>
          </article>
          <article class="stat-card">
            <p>Active Courses</p>
            <strong class="stat-number blue">{{ (stats()?.activeCourses ?? 0) | number }}</strong>
            <small>{{ stats()?.archivedCourses ?? 0 }} Archived courses</small>
          </article>
          <article class="stat-card">
            <p>Total Enrollments</p>
            <strong class="stat-number green">{{ (stats()?.totalEnrollments ?? 0) | number }}</strong>
            <small>Across all active terms</small>
          </article>
        </section>

        @if (dashboardError()) {
          <div class="inline-error">
            {{ dashboardError() }}
            <button class="link-button" type="button" (click)="loadDashboard()">Try again</button>
          </div>
        }

        <!-- User management -->
        <section class="panel user-panel">
          <div class="panel-heading user-panel-heading">
            <h2>User Management (Approve, Deactivate, Delete)</h2>
            <div class="compact-filters">
              <label>Filter:
                <select aria-label="Filter users by role" [value]="roleFilter()" (change)="onRoleChange($event)">
                  <option value="">All Roles</option>
                  <option value="student">Students</option>
                  <option value="instructor">Instructors</option>
                  <option value="admin">Admins</option>
                </select>
              </label>
              <span class="filter-divider">|</span>
              <label>Status:
                <select aria-label="Filter users by status" [value]="statusFilter()" (change)="onStatusChange($event)">
                  <option value="">All</option>
                  <option value="pending">Pending</option>
                  <option value="active">Active</option>
                  <option value="deactivated">Deactivated</option>
                </select>
              </label>
            </div>
          </div>

          <div class="user-search">
            <input type="search" placeholder="Search users..." [value]="search()" (input)="onSearch($event)" />
            <button type="button" class="small-add-button" (click)="openCreateUser()">+ Add User</button>
          </div>

          @if (usersLoading()) {
            <div class="loading-row">Loading users...</div>
          } @else if (usersError()) {
            <div class="inline-error">{{ usersError() }} <button class="link-button" type="button" (click)="loadUsers()">Try again</button></div>
          } @else {
            <div class="user-list">
              @for (user of users(); track user.id) {
                <article class="user-row">
                  <div class="user-details">
                    <strong>{{ user.name }} <span>({{ user.role | titlecase }})</span></strong>
                    <small>{{ user.email }}</small>
                  </div>
                  <div class="user-row-actions">
                    <span class="user-status" [ngClass]="user.status">{{ user.status | titlecase }}</span>
                    @if (user.status === 'pending') {
                      <button class="pill-button approve" [disabled]="busyUserId() === user.id" (click)="approveUser(user)">Approve</button>
                    } @else if (user.status === 'active') {
                      <button class="pill-button deactivate" [disabled]="busyUserId() === user.id" (click)="changeUserStatus(user, 'deactivated')">Deactivate</button>
                    } @else {
                      <button class="pill-button activate" [disabled]="busyUserId() === user.id" (click)="changeUserStatus(user, 'active')">Activate</button>
                    }
                    <button class="pill-button delete" [disabled]="busyUserId() === user.id" (click)="deleteUser(user)">Delete</button>
                  </div>
                </article>
              } @empty {
                <div class="empty-row">No users found.</div>
              }
            </div>
          }
        </section>

        <!-- Lower two-column section -->
        <section class="bottom-grid">
          <section class="panel course-panel">
            <div class="panel-heading">
              <h2>Course Management</h2>
              <button class="small-add-button" type="button" (click)="openCreateCourse()">+ Add Course</button>
            </div>

            <div class="mini-filter">
              <input type="search" placeholder="Search courses..." [value]="courseSearch()" (input)="onCourseSearch($event)" />
              <select aria-label="Filter courses" [value]="courseStatusFilter()" (change)="onCourseStatusChange($event)">
                <option value="">All</option>
                <option value="published">Active</option>
                <option value="draft">Draft</option>
                <option value="archived">Archived</option>
              </select>
            </div>

            @if (coursesLoading()) {
              <div class="loading-row">Loading courses...</div>
            } @else if (coursesError()) {
              <div class="inline-error">{{ coursesError() }} <button class="link-button" type="button" (click)="loadCourses()">Try again</button></div>
            } @else {
              <div class="course-list">
                @for (course of courses(); track course.id) {
                  <article class="course-row">
                    <div class="course-details">
                      <strong>{{ course.title }}</strong>
                      <small>{{ course.instructorName || ('Instructor #' + course.instructorId) }} · {{ course.studentCount ?? 0 }} Students · {{ course.status === 'published' ? 'Active' : (course.status | titlecase) }}</small>
                    </div>
                    <div class="course-actions">
                      <button class="pill-button edit" (click)="openEditCourse(course)" [disabled]="busyCourseId() === course.id">Edit</button>
                      @if (course.status === 'archived') {
                        <button class="pill-button restore" (click)="restoreCourse(course)" [disabled]="busyCourseId() === course.id">Restore</button>
                      } @else {
                        <button class="pill-button archive" (click)="archiveCourse(course)" [disabled]="busyCourseId() === course.id">Archive</button>
                      }
                    </div>
                  </article>
                } @empty {
                  <div class="empty-row">No courses found.</div>
                }
              </div>
            }
          </section>

          <section class="panel enrollment-panel">
            <div class="panel-heading">
              <h2>Assign Students To Courses</h2>
            </div>
            <p class="panel-description">Manage student enrollment and access to course materials.</p>

            <div class="assign-controls">
              <select aria-label="Select course" [(ngModel)]="selectedCourseId" name="selectedCourseId" (ngModelChange)="loadEnrollments()">
                <option [ngValue]="null">Course: Select Course</option>
                @for (course of courses(); track course.id) {
                  <option [ngValue]="course.id">Course: {{ course.title }}</option>
                }
              </select>
              <select aria-label="Select student" [(ngModel)]="selectedStudentId" name="selectedStudentId">
                <option [ngValue]="null">Student: Select Student</option>
                @for (student of studentOptions(); track student.id) {
                  <option [ngValue]="student.id">Student: {{ student.name }}</option>
                }
              </select>
              <button class="assign-button" type="button" (click)="assignStudent()" [disabled]="assigning()">Assign</button>
            </div>

            @if (enrollmentsLoading()) {
              <div class="loading-row">Loading enrollments...</div>
            } @else if (enrollmentsError()) {
              <div class="inline-error">{{ enrollmentsError() }} <button class="link-button" type="button" (click)="loadEnrollments()">Try again</button></div>
            } @else {
              <div class="enrollment-list">
                @for (enrollment of enrollments(); track enrollment.courseId + '-' + enrollment.studentId) {
                  <article class="enrollment-row">
                    <div>
                      <strong>{{ enrollment.studentName }}</strong>
                      <small>Enrolled {{ enrollment.enrolledAt | date:'MMM dd, yyyy' }} · {{ enrollment.progress >= 100 ? 'Completed' : 'Full Access' }}</small>
                    </div>
                    <button class="pill-button remove" type="button" (click)="removeStudent(enrollment)" [disabled]="removingEnrollmentKey() === enrollment.courseId + '-' + enrollment.studentId">Remove</button>
                  </article>
                } @empty {
                  <div class="empty-row">No students assigned to this course yet.</div>
                }
              </div>
            }
          </section>
        </section>

        @if (actionMessage()) {
          <div class="toast-message">{{ actionMessage() }}</div>
        }

        <!-- Add user modal -->
        @if (showCreateUser()) {
          <div class="modal-backdrop" (click)="closeCreateUser()">
            <section class="modal" (click)="$event.stopPropagation()">
              <div class="modal-heading">
                <h2>Add New User</h2>
                <button class="close-button" type="button" (click)="closeCreateUser()">×</button>
              </div>
              @if (createError()) { <div class="inline-error">{{ createError() }}</div> }
              <form (ngSubmit)="createUser()">
                <label>Full Name</label>
                <input name="name" [(ngModel)]="newUser.name" required minlength="2" />
                <label>Username</label>
                <input name="username" [(ngModel)]="newUser.username" required />
                <label>Email Address</label>
                <input name="email" type="email" [(ngModel)]="newUser.email" required />
                <label>Password</label>
                <input name="password" type="password" [(ngModel)]="newUser.password" required minlength="8" />
                <label>Role</label>
                <select name="role" [(ngModel)]="newUser.role">
                  <option value="student">Student</option><option value="instructor">Instructor</option><option value="admin">Admin</option>
                </select>
                <label>Status</label>
                <select name="status" [(ngModel)]="newUser.status">
                  <option value="active">Active</option><option value="pending">Pending</option><option value="deactivated">Deactivated</option>
                </select>
                <label>Bio (Optional)</label>
                <textarea name="bio" [(ngModel)]="newUser.bio" rows="2"></textarea>
                <div class="modal-actions">
                  <button class="cancel-button" type="button" (click)="closeCreateUser()">Cancel</button>
                  <button class="primary-button" type="submit" [disabled]="creatingUser()">{{ creatingUser() ? 'Creating...' : 'Create User' }}</button>
                </div>
              </form>
            </section>
          </div>
        }

        <!-- Add/edit course modal -->
        @if (showCourseModal()) {
          <div class="modal-backdrop" (click)="closeCourseModal()">
            <section class="modal" (click)="$event.stopPropagation()">
              <div class="modal-heading">
                <h2>{{ editingCourseId() !== null ? 'Edit Course' : 'Add Course' }}</h2>
                <button class="close-button" type="button" (click)="closeCourseModal()">×</button>
              </div>
              @if (courseFormError()) { <div class="inline-error">{{ courseFormError() }}</div> }
              <form (ngSubmit)="saveCourse()">
                <label>Course Title *</label>
                <input name="courseTitle" [(ngModel)]="newCourse.title" required />
                <label>Description</label>
                <textarea name="courseDescription" [(ngModel)]="newCourse.description" rows="3"></textarea>
                <div class="form-grid">
                  <div><label>Category ID</label><input name="categoryId" type="number" min="1" [(ngModel)]="newCourse.categoryId" /></div>
                  <div><label>Instructor ID *</label><input name="instructorId" type="number" min="1" [(ngModel)]="newCourse.instructorId" required /></div>
                </div>
                <div class="form-grid">
                  <div>
                    <label>Course Level</label>
                    <select name="courseLevel" [(ngModel)]="newCourse.level">
                      <option value="beginner">Beginner</option><option value="intermediate">Intermediate</option><option value="advanced">Advanced</option><option value="all">All Levels</option>
                    </select>
                  </div>
                  <div><label>Duration (Weeks)</label><input name="durationWeeks" type="number" min="1" [(ngModel)]="newCourse.durationWeeks" required /></div>
                </div>
                <label>Price (USD)</label>
                <input name="coursePrice" type="number" min="0" step="0.01" [(ngModel)]="newCourse.price" />
                <label>Thumbnail Image URL</label>
                <input name="thumbnailUrl" type="url" [(ngModel)]="newCourse.thumbnailUrl" />
                <label>Course Status</label>
                <select name="courseStatus" [(ngModel)]="newCourse.status">
                  <option value="draft">Draft</option><option value="published">Published</option>
                </select>
                <div class="modal-actions">
                  <button class="cancel-button" type="button" (click)="closeCourseModal()">Cancel</button>
                  <button class="primary-button" type="submit" [disabled]="savingCourse()">{{ savingCourse() ? 'Saving...' : editingCourseId() !== null ? 'Save Changes' : 'Create Course' }}</button>
                </div>
              </form>
            </section>
          </div>
        }
      }
    </main>
  `,
  styles: [`
    :host { display:block; background:#fff; color:#171717; font-family:Arial,Helvetica,sans-serif; }
    .admin-page { width:min(70%,1120px); margin:0 auto; padding:28px 0 54px; }
    .state-panel { text-align:center; padding:34px 20px; }
    .state-panel p { margin:8px 0 18px; color:#666; font-size:12px; }
    .state-link { display:inline-block; text-decoration:none; padding:9px 18px; font-size:11px; }
    .page-heading { display:flex; align-items:center; justify-content:space-between; gap:16px; margin-bottom:20px; }
    h1 { margin:0 0 5px; font-size:17px; line-height:1.25; font-weight:700; color:#161616; }
    .page-heading p { margin:0; color:#777; font-size:9px; }
    button, input, select, textarea { font:inherit; }
    button { cursor:pointer; }
    button:disabled { opacity:.5; cursor:not-allowed; }
    .primary-button,.assign-button,.small-add-button { border:0; border-radius:18px; background:#f47c32; color:#fff; font-size:9px; padding:7px 13px; white-space:nowrap; }
    .primary-button:hover,.assign-button:hover,.small-add-button:hover { background:#e96d25; }
    .heading-button { padding:8px 15px; }
    .stats-grid { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); gap:13px; margin-bottom:19px; }
    .stat-card { min-height:78px; box-sizing:border-box; padding:13px 12px 10px; border:1px solid #ededed; border-radius:9px; background:#fff; box-shadow:0 2px 7px rgba(0,0,0,.045); }
    .stat-card p { margin:0 0 4px; color:#777; font-size:8px; }
    .stat-number { display:block; font-size:23px; line-height:1.05; font-weight:700; margin-bottom:5px; }
    .stat-card small { display:block; color:#aaa; font-size:7px; white-space:nowrap; }
    .orange { color:#f07832; } .yellow { color:#e7b900; } .blue { color:#3c88c8; } .green { color:#54ae39; }
    .panel { min-width:0; border:1px solid #ededed; border-radius:11px; background:#fff; box-shadow:0 3px 9px rgba(0,0,0,.075); padding:13px; }
    .user-panel { margin-bottom:19px; }
    .panel-heading { display:flex; justify-content:space-between; align-items:center; gap:8px; }
    .panel-heading h2 { margin:0; font-size:13px; line-height:1.25; font-weight:700; }
    .compact-filters { display:flex; align-items:center; gap:6px; color:#666; font-size:8px; white-space:nowrap; }
    .compact-filters label { display:flex; align-items:center; gap:3px; }
    .compact-filters select { width:auto; max-width:75px; border:0; outline:0; color:#555; background:transparent; padding:2px 0; font-size:8px; }
    .filter-divider { color:#bbb; }
    .user-search { display:none; gap:7px; margin-top:9px; }
    .user-search input,.mini-filter input,.mini-filter select { min-width:0; border:1px solid #e6e6e6; border-radius:5px; padding:6px 8px; font-size:9px; }
    .user-search input { flex:1; }
    .user-list { display:grid; gap:5px; margin-top:9px; }
    .user-row { min-height:36px; display:flex; align-items:center; justify-content:space-between; gap:10px; border-radius:6px; background:#f6f6f6; padding:6px 9px; box-sizing:border-box; }
    .user-details { min-width:0; }
    .user-details strong,.course-details strong,.enrollment-row strong { display:block; color:#222; font-size:8px; font-weight:700; }
    .user-details strong span { font-weight:400; }
    .user-details small,.course-details small,.enrollment-row small { display:block; color:#777; font-size:7px; margin-top:3px; }
    .user-row-actions { display:flex; align-items:center; gap:6px; flex-shrink:0; }
    .user-status { min-width:65px; text-align:right; font-size:7px; }
    .user-status.pending { color:#d6a900; } .user-status.active { color:#62ae45; } .user-status.deactivated { color:#999; }
    .pill-button { border:1px solid currentColor; border-radius:14px; padding:4px 9px; background:#fff; font-size:8px; line-height:1.2; white-space:nowrap; }
    .approve { color:#4da44c; } .deactivate { color:#e58a42; } .activate { color:#e58a42; } .delete,.remove { color:#d94e4e; } .edit { color:#e58a42; } .archive { color:#777; } .restore { color:#5ca34a; }
    .bottom-grid { display:grid; grid-template-columns:1fr 1fr; align-items:start; gap:13px; }
    .course-panel,.enrollment-panel { padding:13px; }
    .course-panel .panel-heading h2,.enrollment-panel .panel-heading h2 { font-size:13px; }
    .course-list { display:grid; gap:5px; margin-top:9px; }
    .course-row,.enrollment-row { display:flex; align-items:center; justify-content:space-between; gap:7px; min-height:34px; padding:6px 8px; border-radius:6px; background:#f6f6f6; }
    .course-details { min-width:0; }
    .course-details strong { overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
    .course-details small { white-space:nowrap; }
    .course-actions { display:flex; gap:5px; flex-shrink:0; }
    .course-actions .pill-button { padding:4px 8px; }
    .panel-description { margin:7px 0 9px; color:#777; font-size:8px; }
    .assign-controls { display:grid; grid-template-columns:1fr 1fr auto; gap:5px; }
    .assign-controls select { min-width:0; width:100%; border:1px solid #ddd; border-radius:5px; background:#fff; color:#444; padding:5px 6px; font-size:8px; }
    .assign-button { padding:5px 10px; font-size:8px; }
    .enrollment-list { display:grid; gap:5px; margin-top:9px; }
    .enrollment-row { min-height:35px; }
    .enrollment-row > div { min-width:0; }
    .enrollment-row strong { font-size:8px; }
    .enrollment-row small { font-size:7px; }
    .enrollment-row .pill-button { padding:4px 9px; }
    .loading-row,.empty-row { padding:13px 8px; color:#888; text-align:center; font-size:9px; }
    .inline-error { margin:8px 0; padding:8px; border-radius:5px; background:#fff2f2; color:#b84242; font-size:9px; }
    .link-button { border:0; background:none; color:#d96d2d; text-decoration:underline; font-size:9px; }
    .toast-message { position:fixed; right:20px; bottom:20px; z-index:30; padding:10px 15px; border-radius:7px; background:#eaf6e7; color:#347c2b; box-shadow:0 3px 12px #0002; font-size:12px; }
    .modal-backdrop { position:fixed; inset:0; z-index:50; display:grid; place-items:center; padding:18px; background:#0006; overflow:auto; }
    .modal { width:min(100%,480px); max-height:90vh; overflow:auto; box-sizing:border-box; padding:22px; border-radius:10px; background:#fff; box-shadow:0 10px 35px #0003; }
    .modal-heading { display:flex; align-items:center; justify-content:space-between; margin-bottom:15px; }
    .modal-heading h2 { margin:0; font-size:17px; }
    .close-button { border:0; background:#f3f3f3; border-radius:5px; padding:3px 9px; font-size:20px; }
    .modal form label { display:block; margin:10px 0 5px; color:#555; font-size:11px; font-weight:600; }
    .modal form input,.modal form select,.modal form textarea { width:100%; box-sizing:border-box; border:1px solid #ddd; border-radius:5px; padding:9px; background:#fff; font-size:11px; }
    .form-grid { display:grid; grid-template-columns:1fr 1fr; gap:10px; }
    .modal-actions { display:flex; justify-content:flex-end; gap:8px; margin-top:18px; }
    .cancel-button { border:0; border-radius:18px; padding:8px 14px; background:#eee; color:#555; font-size:10px; }
    @media (min-width:1400px) { .admin-page { width:min(70%,1120px); } }
    @media (max-width:760px) {
      .admin-page { width:calc(100% - 30px); padding-top:22px; }
      .stats-grid { grid-template-columns:repeat(2,minmax(0,1fr)); }
      .bottom-grid { grid-template-columns:1fr; }
      .user-panel-heading { align-items:flex-start; flex-direction:column; }
      .compact-filters { align-self:flex-end; }
      .user-search { display:flex; }
    }
    @media (max-width:430px) {
      .page-heading { align-items:flex-start; flex-direction:column; }
      .heading-button { align-self:flex-end; }
      .stat-card { padding:11px 9px; }
      .stat-card small { white-space:normal; }
      .user-row { align-items:flex-start; flex-direction:column; }
      .user-row-actions { width:100%; justify-content:flex-end; }
      .user-status { margin-right:auto; text-align:left; }
      .assign-controls { grid-template-columns:1fr 1fr; }
      .assign-button { grid-column:1/-1; }
    }
  `],
})
export class AdminsPage implements OnInit {
  private readonly adminService = inject(AdminService);
  private readonly router = inject(Router);
  readonly auth = inject(AuthService);

  readonly stats = signal<AdminDashboard['kpis'] | null>(null);
  readonly dashboardLoading = signal(true);
  readonly dashboardError = signal('');

  readonly users = signal<User[]>([]);
  readonly activeStudents = signal<User[]>([]);
  readonly usersLoading = signal(true);
  readonly usersError = signal('');
  readonly search = signal('');
  readonly roleFilter = signal('');
  readonly statusFilter = signal('');
  readonly busyUserId = signal<number | null>(null);
  readonly showCreateUser = signal(false);
  readonly creatingUser = signal(false);
  readonly createError = signal('');
  readonly actionMessage = signal('');

  readonly courses = signal<AdminCourse[]>([]);
  readonly coursesLoading = signal(true);
  readonly coursesError = signal('');
  readonly courseSearch = signal('');
  readonly courseStatusFilter = signal('');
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
  selectedCourseId: number | null = null;
  selectedStudentId: number | null = null;

  newUser = {
    name: '', username: '', email: '', password: '',
    role: 'student' as UserRole, status: 'active' as UserStatus, bio: '',
  };

  newCourse = {
    title: '', description: '', categoryId: null as number | null,
    instructorId: 0,
    level: 'beginner' as 'beginner' | 'intermediate' | 'advanced' | 'all',
    durationWeeks: 1, price: 0, thumbnailUrl: '',
    status: 'draft' as 'draft' | 'published' | 'archived',
  };

  private toastTimer?: ReturnType<typeof setTimeout>;

  ngOnInit(): void {
    if (!this.auth.isAuthenticated() || this.auth.user()?.role !== 'admin') {
      return;
    }
    this.loadDashboard();
    this.loadUsers();
    this.loadCourses();
  }

  switchAccount(): void {
    this.auth.logout();
    void this.router.navigateByUrl('/auth');
  }

  studentOptions(): User[] {
    return this.activeStudents();
  }

  private showToast(message: string): void {
    this.actionMessage.set(message);
    if (this.toastTimer) clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => this.actionMessage.set(''), 4000);
  }

  private extractErrorMessage(err: unknown, fallback: string): string {
    const httpErr = err as { error?: { error?: { message?: string }; message?: string } };
    return httpErr?.error?.error?.message || httpErr?.error?.message || fallback;
  }

  loadDashboard(): void {
    this.dashboardLoading.set(true);
    this.dashboardError.set('');
    this.adminService.getDashboard().subscribe({
      next: response => { this.stats.set(response.kpis); this.dashboardLoading.set(false); },
      error: err => {
        console.error('Admin dashboard error:', err);
        this.dashboardError.set(this.extractErrorMessage(err, 'Dashboard API is unavailable.'));
        this.dashboardLoading.set(false);
      },
    });
  }

  loadUsers(): void {
    this.usersLoading.set(true);
    this.usersError.set('');
    const searchTerm = this.search().trim() || undefined;
    const role = (this.roleFilter() || undefined) as UserRole | undefined;
    const status = (this.statusFilter() || undefined) as UserStatus | undefined;

    this.adminService.getUsers({ search: searchTerm, role, status }).subscribe({
      next: response => {
        this.users.set(response.users);
        if (!searchTerm && !role && !status) {
          this.activeStudents.set(response.users.filter(u => u.role === 'student' && u.status === 'active'));
        }
        this.usersLoading.set(false);
      },
      error: err => {
        console.error('Admin users error:', err);
        this.usersError.set(this.extractErrorMessage(err, 'Users API is unavailable.'));
        this.usersLoading.set(false);
      },
    });
  }

  onSearch(event: Event): void { this.search.set((event.target as HTMLInputElement).value); this.loadUsers(); }
  onRoleChange(event: Event): void { this.roleFilter.set((event.target as HTMLSelectElement).value); this.loadUsers(); }
  onStatusChange(event: Event): void { this.statusFilter.set((event.target as HTMLSelectElement).value); this.loadUsers(); }

  approveUser(user: User): void {
    this.busyUserId.set(user.id);
    this.adminService.approveUser(user.id).subscribe({
      next: () => this.finishUserAction('User approved successfully.'),
      error: err => this.handleUserActionError(err),
    });
  }

  changeUserStatus(user: User, status: 'active' | 'deactivated'): void {
    this.busyUserId.set(user.id);
    this.adminService.updateUserStatus(user.id, status).subscribe({
      next: () => this.finishUserAction(status === 'active' ? 'User activated successfully.' : 'User deactivated successfully.'),
      error: err => this.handleUserActionError(err),
    });
  }

  deleteUser(user: User): void {
    if (!window.confirm('Are you sure you want to delete ' + user.name + '?')) return;
    this.busyUserId.set(user.id);
    this.adminService.deleteUser(user.id).subscribe({
      next: () => this.finishUserAction('User deleted successfully.'),
      error: err => this.handleUserActionError(err),
    });
  }

  private finishUserAction(message: string): void {
    this.busyUserId.set(null);
    this.showToast(message);
    this.refreshActiveStudents();
    this.loadUsers();
    this.loadDashboard();
  }

  private refreshActiveStudents(): void {
    this.adminService.getUsers({ role: 'student', status: 'active' }).subscribe({
      next: res => this.activeStudents.set(res.users),
      error: () => undefined,
    });
  }

  private handleUserActionError(err: unknown): void {
    console.error('User action error:', err);
    this.busyUserId.set(null);
    window.alert(this.extractErrorMessage(err, 'The action could not be completed.'));
  }

  openCreateUser(): void { this.createError.set(''); this.showCreateUser.set(true); }
  closeCreateUser(): void { this.showCreateUser.set(false); this.createError.set(''); }

  createUser(): void {
    this.creatingUser.set(true);
    this.createError.set('');
    this.adminService.createUser(this.newUser).subscribe({
      next: () => {
        this.creatingUser.set(false); this.closeCreateUser();
        this.newUser = { name: '', username: '', email: '', password: '', role: 'student', status: 'active', bio: '' };
        this.finishUserAction('User created successfully.');
      },
      error: err => {
        console.error('Create user error:', err);
        this.creatingUser.set(false);
        this.createError.set(this.extractErrorMessage(err, 'Could not create user. Please try again.'));
      },
    });
  }

  loadCourses(): void {
    this.coursesLoading.set(true);
    this.coursesError.set('');
    this.adminService.getCourses({
      search: this.courseSearch().trim() || undefined,
      status: (this.courseStatusFilter() || undefined) as 'draft' | 'published' | 'archived' | undefined,
    }).subscribe({
      next: response => {
        this.courses.set(response.courses);
        if (this.selectedCourseId === null && this.courses().length) this.selectedCourseId = this.courses()[0].id;
        this.coursesLoading.set(false);
        this.loadEnrollments();
      },
      error: err => {
        console.error('Admin courses error:', err);
        this.coursesError.set(this.extractErrorMessage(err, 'Courses API is unavailable.'));
        this.coursesLoading.set(false);
      },
    });
  }

  onCourseSearch(event: Event): void { this.courseSearch.set((event.target as HTMLInputElement).value); this.loadCourses(); }
  onCourseStatusChange(event: Event): void { this.courseStatusFilter.set((event.target as HTMLSelectElement).value); this.loadCourses(); }

  openCreateCourse(): void {
    this.editingCourseId.set(null); this.courseFormError.set('');
    this.newCourse = {
      title: '', description: '', categoryId: null, instructorId: 0,
      level: 'beginner', durationWeeks: 1, price: 0, thumbnailUrl: '', status: 'draft',
    };
    this.showCourseModal.set(true);
  }

  openEditCourse(course: AdminCourse): void {
    this.editingCourseId.set(course.id); this.courseFormError.set('');
    this.newCourse = {
      title: course.title, description: course.description || '',
      categoryId: course.categoryId, instructorId: course.instructorId,
      level: course.level, durationWeeks: course.durationWeeks,
      price: course.price, thumbnailUrl: course.thumbnailUrl || '',
      status: course.status === 'archived' ? 'draft' : course.status,
    };
    this.showCourseModal.set(true);
  }

  closeCourseModal(): void { this.showCourseModal.set(false); this.courseFormError.set(''); }

  saveCourse(): void {
    if (!this.newCourse.title.trim()) { this.courseFormError.set('Please enter the course title.'); return; }
    if (!this.newCourse.instructorId || this.newCourse.instructorId < 1) { this.courseFormError.set('Please enter a valid Instructor ID.'); return; }
    if (this.newCourse.durationWeeks < 1 || this.newCourse.price < 0) { this.courseFormError.set('Please enter valid duration and price values.'); return; }

    this.savingCourse.set(true);
    this.courseFormError.set('');
    const payload = {
      ...this.newCourse,
      title: this.newCourse.title.trim(),
      categoryId: this.newCourse.categoryId || null,
      thumbnailUrl: this.newCourse.thumbnailUrl.trim(),
    };

    const request = this.editingCourseId() !== null
      ? this.adminService.updateCourse(this.editingCourseId()!, payload)
      : this.adminService.createCourse(payload);
    request.subscribe({
      next: () => {
        this.savingCourse.set(false); this.closeCourseModal();
        this.loadCourses(); this.loadDashboard();
      },
      error: err => {
        console.error('Save course error:', err);
        this.savingCourse.set(false);
        this.courseFormError.set(this.extractErrorMessage(err, 'Could not save course. Please try again.'));
      },
    });
  }

  archiveCourse(course: AdminCourse): void {
    if (!window.confirm('Archive "' + course.title + '"?')) return;
    this.busyCourseId.set(course.id);
    this.adminService.archiveCourse(course.id).subscribe({
      next: () => { this.busyCourseId.set(null); this.loadCourses(); this.loadDashboard(); },
      error: err => { this.busyCourseId.set(null); window.alert(this.extractErrorMessage(err, 'Could not archive this course.')); },
    });
  }

  restoreCourse(course: AdminCourse): void {
    this.busyCourseId.set(course.id);
    this.adminService.restoreCourse(course.id).subscribe({
      next: () => { this.busyCourseId.set(null); this.loadCourses(); this.loadDashboard(); },
      error: err => { this.busyCourseId.set(null); window.alert(this.extractErrorMessage(err, 'Could not restore this course.')); },
    });
  }

  loadEnrollments(): void {
    this.enrollmentsLoading.set(true);
    this.enrollmentsError.set('');
    if (this.selectedCourseId === null) {
      this.enrollments.set([]);
      this.enrollmentsLoading.set(false);
      return;
    }
    this.adminService.getEnrollments({ courseId: this.selectedCourseId }).subscribe({
      next: response => { this.enrollments.set(response.enrollments); this.enrollmentsLoading.set(false); },
      error: err => {
        console.error('Admin enrollments error:', err);
        this.enrollmentsError.set(this.extractErrorMessage(err, 'Enrollments API is unavailable.'));
        this.enrollmentsLoading.set(false);
      },
    });
  }

  assignStudent(): void {
    if (this.selectedCourseId === null) {
      window.alert('Please select a course.');
      return;
    }
    if (this.selectedStudentId === null) {
      window.alert('Please select a student.');
      return;
    }
    this.assigning.set(true);
    this.adminService.assignStudents({
      courseId: this.selectedCourseId,
      studentId: this.selectedStudentId,
    }).subscribe({
      next: () => {
        this.assigning.set(false); this.selectedStudentId = null;
        this.loadEnrollments(); this.loadDashboard();
        this.showToast('Student assigned successfully.');
      },
      error: err => {
        this.assigning.set(false);
        window.alert(this.extractErrorMessage(err, 'Could not assign this student.'));
      },
    });
  }

  removeStudent(enrollment: AdminEnrollment): void {
    if (!window.confirm('Remove ' + enrollment.studentName + ' from this course?')) return;
    const key = enrollment.courseId + '-' + enrollment.studentId;
    this.removingEnrollmentKey.set(key);
    this.adminService.removeStudentFromCourse(enrollment.courseId, enrollment.studentId).subscribe({
      next: () => {
        this.removingEnrollmentKey.set('');
        this.loadEnrollments(); this.loadDashboard();
        this.showToast('Student removed from course.');
      },
      error: err => {
        this.removingEnrollmentKey.set('');
        window.alert(this.extractErrorMessage(err, 'Could not remove this enrollment.'));
      },
    });
  }
}
