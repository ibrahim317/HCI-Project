import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import type {
  StudentAssessmentSummary,
  StudentAssignmentSummary,
  StudentDashboardPayload,
  StudentGradesPayload,
} from '../../core/models/lms.models';
import { GradeLetterPipe } from '../../core/pipes/grade-letter.pipe';
import { AuthService } from '../../core/services/auth.service';
import { CatalogService } from '../../core/services/catalog.service';
import { StudentService } from '../../core/services/student.service';
import { extractApiError } from '../../core/utils/ui.utils';
import { BreadcrumbComponent } from '../../shared/components/breadcrumb/breadcrumb.component';
import { KpiCardComponent } from '../../shared/components/kpi-card/kpi-card.component';
import { StateCardComponent } from '../../shared/components/state-card/state-card.component';
import { EnrolledCourseCardComponent } from './components/enrolled-course-card/enrolled-course-card.component';
import { StudentActivityPanelsComponent } from './components/student-activity-panels/student-activity-panels.component';
import { StudentWorkTabsComponent } from './components/student-work-tabs/student-work-tabs.component';

type DashboardTab = 'all' | 'in_progress' | 'completed' | 'assignments' | 'quizzes' | 'grades';

@Component({
  selector: 'app-students-page',
  standalone: true,
  imports: [
    RouterLink,
    BreadcrumbComponent,
    KpiCardComponent,
    StateCardComponent,
    EnrolledCourseCardComponent,
    StudentWorkTabsComponent,
    StudentActivityPanelsComponent,
  ],
  templateUrl: './students.page.html',
  styleUrl: './students.page.css',
})
export class StudentsPage implements OnInit {
  readonly auth = inject(AuthService);
  private readonly studentService = inject(StudentService);
  private readonly catalog = inject(CatalogService);
  private readonly gradeLetter = new GradeLetterPipe();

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

  letterGradeSubtitle(avg: number | null): string {
    return `Letter Grade: ${this.gradeLetter.transform(avg)}`;
  }

  loadDashboard(): void {
    this.loading.set(true);
    this.errorMessage.set('');
    this.studentService.getDashboard().subscribe({
      next: (res) => {
        this.dashboard.set(res);
        this.loading.set(false);
      },
      error: (err: unknown) => {
        this.loading.set(false);
        this.errorMessage.set(extractApiError(err, 'Could not fetch student dashboard data.'));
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

  getCourseCover(course: { id: number; thumbnailUrl: string }): string {
    return this.catalog.getCourseCover(course);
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
}
