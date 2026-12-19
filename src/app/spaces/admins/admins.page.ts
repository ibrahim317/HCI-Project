import { DecimalPipe, TitleCasePipe } from '@angular/common';
import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { MessageService } from 'primeng/api';
import type { Category, User } from '../../core/models/lms.models';
import { AdminCourse, AdminDashboard, AdminService } from '../../core/services/admin.service';
import { AuthService } from '../../core/services/auth.service';
import { CatalogService } from '../../core/services/catalog.service';
import { extractApiError } from '../../core/utils/ui.utils';
import { BreadcrumbComponent } from '../../shared/components/breadcrumb/breadcrumb.component';
import { KpiCardComponent } from '../../shared/components/kpi-card/kpi-card.component';
import { StateCardComponent } from '../../shared/components/state-card/state-card.component';
import { AdminCoursesPanelComponent } from './components/admin-courses-panel/admin-courses-panel.component';
import { AdminEnrollmentsPanelComponent } from './components/admin-enrollments-panel/admin-enrollments-panel.component';
import { AdminUsersPanelComponent } from './components/admin-users-panel/admin-users-panel.component';
import { CourseModalDialogComponent } from './components/course-modal-dialog/course-modal-dialog.component';
import { CreateUserDialogComponent } from './components/create-user-dialog/create-user-dialog.component';

@Component({
  selector: 'app-admins-page',
  standalone: true,
  imports: [
    DecimalPipe,
    TitleCasePipe,
    RouterLink,
    BreadcrumbComponent,
    KpiCardComponent,
    StateCardComponent,
    AdminUsersPanelComponent,
    AdminCoursesPanelComponent,
    AdminEnrollmentsPanelComponent,
    CreateUserDialogComponent,
    CourseModalDialogComponent,
  ],
  templateUrl: './admins.page.html',
  styleUrl: './admins.page.css',
})
export class AdminsPage implements OnInit {
  private readonly adminService = inject(AdminService);
  private readonly catalogService = inject(CatalogService);
  private readonly router = inject(Router);
  private readonly messageService = inject(MessageService);
  readonly auth = inject(AuthService);

  readonly stats = signal<AdminDashboard['kpis'] | null>(null);
  readonly dashboardError = signal('');

  readonly activeStudents = signal<User[]>([]);
  readonly instructorOptions = signal<User[]>([]);
  readonly categories = signal<Category[]>([]);
  readonly allCourses = signal<AdminCourse[]>([]);

  readonly usersRefresh = signal(0);
  readonly coursesRefresh = signal(0);
  readonly enrollmentsRefresh = signal(0);

  readonly showCreateUser = signal(false);
  readonly showCourseModal = signal(false);
  readonly editingCourse = signal<AdminCourse | null>(null);

  readonly assignableCourseOptions = computed(() =>
    this.allCourses()
      .filter((c) => c.status === 'published')
      .map((c) => ({ label: c.title, value: c.id })),
  );

  readonly activeStudentOptions = computed(() =>
    this.activeStudents().map((s) => ({ label: `${s.name} (${s.email})`, value: s.id })),
  );

  ngOnInit(): void {
    if (!this.auth.isAuthenticated() || this.auth.user()?.role !== 'admin') {
      return;
    }
    this.loadDashboard();
    this.loadReferenceData();
    this.loadAllCoursesForAssign();
  }

  switchAccount(): void {
    this.auth.logout();
    void this.router.navigateByUrl('/login');
  }

  loadDashboard(): void {
    this.dashboardError.set('');
    this.adminService.getDashboard().subscribe({
      next: (res) => this.stats.set(res.kpis),
      error: (err: unknown) => {
        this.dashboardError.set(extractApiError(err, 'Dashboard API is unavailable.'));
      },
    });
  }

  openCreateCourse(): void {
    this.editingCourse.set(null);
    this.showCourseModal.set(true);
  }

  onUsersChanged(): void {
    this.refreshUserDropdowns();
    this.loadDashboard();
  }

  onUserCreated(user: User): void {
    this.messageService.add({
      severity: 'success',
      summary: 'Users Updated',
      detail: `Account for ${user.name} created.`,
      life: 3500,
    });
    this.usersRefresh.update((v) => v + 1);
    this.onUsersChanged();
  }

  onCoursesChanged(): void {
    this.loadAllCoursesForAssign();
    this.loadDashboard();
  }

  onCourseSaved(detail: string): void {
    this.messageService.add({
      severity: 'success',
      summary: 'Courses Updated',
      detail,
      life: 3500,
    });
    this.coursesRefresh.update((v) => v + 1);
    this.onCoursesChanged();
  }

  onEnrollmentsChanged(): void {
    this.coursesRefresh.update((v) => v + 1);
    this.loadDashboard();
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
      next: (res) => this.allCourses.set(res.courses),
      error: () => undefined,
    });
  }
}
