import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import type { InstructorDashboardPayload } from '../../core/models/lms.models';
import { AuthService } from '../../core/services/auth.service';
import { InstructorService } from '../../core/services/instructor.service';
import { extractApiError } from '../../core/utils/ui.utils';
import {
  BreadcrumbComponent,
  type BreadcrumbItem,
} from '../../shared/components/breadcrumb/breadcrumb.component';
import { KpiCardComponent } from '../../shared/components/kpi-card/kpi-card.component';
import { StateCardComponent } from '../../shared/components/state-card/state-card.component';
import { GradingPanelComponent } from './components/grading-panel/grading-panel.component';
import { StudentProgressPanelComponent } from './components/student-progress-panel/student-progress-panel.component';
import { InstructorCourseStudioComponent } from './instructor-course-studio.component';

type InstructorTab = 'overview' | 'grading' | 'progress';

@Component({
  selector: 'app-instructors-page',
  standalone: true,
  imports: [
    RouterLink,
    BreadcrumbComponent,
    KpiCardComponent,
    StateCardComponent,
    InstructorCourseStudioComponent,
    GradingPanelComponent,
    StudentProgressPanelComponent,
  ],
  templateUrl: './instructors.page.html',
  styleUrl: './instructors.page.css',
})
export class InstructorsPage implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly instructorService = inject(InstructorService);
  readonly auth = inject(AuthService);

  readonly activeTab = signal<InstructorTab>('overview');
  readonly newCourseRequest = signal(0);
  readonly selectedCourseId = signal<number | null>(null);

  readonly dashboard = signal<InstructorDashboardPayload | null>(null);
  readonly dashboardLoading = signal(true);
  readonly dashboardError = signal('');
  readonly dashboardRefreshError = signal('');

  readonly pendingAssignments = computed(
    () => this.dashboard()?.courses.reduce((sum, c) => sum + c.pendingAssignments, 0) ?? 0,
  );
  readonly pendingAssessments = computed(
    () => this.dashboard()?.courses.reduce((sum, c) => sum + c.pendingAssessments, 0) ?? 0,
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

    if (
      this.auth.isAuthenticated() &&
      ['instructor', 'admin'].includes(this.auth.user()?.role ?? '')
    ) {
      this.loadDashboard();
    } else {
      this.dashboardLoading.set(false);
    }
  }

  setTab(tab: InstructorTab): void {
    this.activeTab.set(tab);
    const targetPath = tab === 'grading' ? '/instructors/grading' : '/instructors';
    if (this.router.url.split('?')[0] !== targetPath && tab !== 'progress') {
      void this.router.navigate([targetPath], { replaceUrl: true });
    }
  }

  requestNewCourse(): void {
    this.newCourseRequest.update((req) => req + 1);
    this.setTab('overview');
  }

  openCourseProgress(courseId: number): void {
    this.selectedCourseId.set(courseId);
    this.activeTab.set('progress');
  }

  loadDashboard(): void {
    this.dashboardLoading.set(true);
    this.dashboardError.set('');
    this.instructorService.getDashboard().subscribe({
      next: (data) => {
        this.dashboard.set(data);
        this.dashboardLoading.set(false);
        const currentCourseId = this.selectedCourseId();
        if (!data.courses.some((c) => c.id === currentCourseId) && data.courses[0]) {
          this.selectedCourseId.set(data.courses[0].id);
        }
      },
      error: (err: unknown) => {
        this.dashboardError.set(extractApiError(err, 'Could not load instructor dashboard.'));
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
        }
      },
      error: (err: unknown) => {
        this.dashboardRefreshError.set(
          extractApiError(err, 'Could not refresh dashboard totals.'),
        );
      },
    });
  }
}
