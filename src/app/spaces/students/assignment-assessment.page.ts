import { Component, inject, OnInit, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import type {
  AssessmentSubmitResponse,
  StudentAssessmentDetailPayload,
  StudentAssessmentSummary,
  StudentAssignmentDetailPayload,
  StudentAssignmentSummary,
} from '../../core/models/lms.models';
import { AuthService } from '../../core/services/auth.service';
import { StudentService } from '../../core/services/student.service';
import { AssessmentQuizPanelComponent } from '../../shared/components/assessment-quiz-panel/assessment-quiz-panel.component';
import { AssignmentSubmitPanelComponent } from '../../shared/components/assignment-submit-panel/assignment-submit-panel.component';
import { BreadcrumbComponent } from '../../shared/components/breadcrumb/breadcrumb.component';
import { StateCardComponent } from '../../shared/components/state-card/state-card.component';

@Component({
  selector: 'app-assignment-assessment-page',
  standalone: true,
  imports: [
    RouterLink,
    BreadcrumbComponent,
    StateCardComponent,
    AssignmentSubmitPanelComponent,
    AssessmentQuizPanelComponent,
  ],
  templateUrl: './assignment-assessment.page.html',
  styleUrl: './assignment-assessment.page.css',
})
export class AssignmentAssessmentPage implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly studentService = inject(StudentService);
  readonly auth = inject(AuthService);

  readonly loadingLists = signal(true);
  readonly assignments = signal<StudentAssignmentSummary[]>([]);
  readonly assessments = signal<StudentAssessmentSummary[]>([]);

  readonly selectedAssignmentId = signal<number | null>(null);
  readonly selectedAssessmentId = signal<number | null>(null);

  readonly loadingAssignment = signal(false);
  readonly assignmentDetail = signal<StudentAssignmentDetailPayload | null>(null);

  readonly loadingAssessment = signal(false);
  readonly assessmentDetail = signal<StudentAssessmentDetailPayload | null>(null);

  private queryAssignmentId: number | null = null;
  private queryAssessmentId: number | null = null;

  ngOnInit(): void {
    if (!this.auth.isAuthenticated() || this.auth.user()?.role === 'instructor') {
      this.loadingLists.set(false);
      return;
    }

    this.route.queryParamMap.subscribe((params) => {
      const aId = Number(params.get('assignmentId'));
      const qId = Number(params.get('assessmentId'));
      this.queryAssignmentId = Number.isInteger(aId) && aId > 0 ? aId : null;
      this.queryAssessmentId = Number.isInteger(qId) && qId > 0 ? qId : null;

      if (!this.loadingLists()) {
        if (this.queryAssignmentId && this.queryAssignmentId !== this.selectedAssignmentId()) {
          this.loadAssignmentDetail(this.queryAssignmentId);
        }
        if (this.queryAssessmentId && this.queryAssessmentId !== this.selectedAssessmentId()) {
          this.loadAssessmentDetail(this.queryAssessmentId);
        }
      }
    });

    this.loadWorkLists();
  }

  onSelectAssignment(rawId: string): void {
    const id = Number(rawId);
    if (!Number.isInteger(id) || id <= 0) return;
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { assignmentId: id },
      queryParamsHandling: 'merge',
    });
    this.loadAssignmentDetail(id);
  }

  onSelectAssessment(rawId: string): void {
    const id = Number(rawId);
    if (!Number.isInteger(id) || id <= 0) return;
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { assessmentId: id },
      queryParamsHandling: 'merge',
    });
    this.loadAssessmentDetail(id);
  }

  onAssignmentSubmitted(submission: StudentAssignmentDetailPayload['submission']): void {
    this.assignmentDetail.update((curr) => (curr ? { ...curr, submission } : curr));
  }

  onAssessmentSubmitted(res: AssessmentSubmitResponse): void {
    this.assessmentDetail.update((curr) =>
      curr ? { ...curr, attempts: [res.attempt, ...curr.attempts] } : curr,
    );
  }

  private loadWorkLists(): void {
    this.loadingLists.set(true);
    let doneCount = 0;
    const finishOne = () => {
      doneCount += 1;
      if (doneCount >= 2) {
        this.loadingLists.set(false);
      }
    };

    this.studentService.getAssignments().subscribe({
      next: (res) => {
        this.assignments.set(res.assignments);
        const targetId = this.queryAssignmentId ?? res.assignments[0]?.id ?? null;
        if (targetId) {
          this.loadAssignmentDetail(targetId);
        }
        finishOne();
      },
      error: () => finishOne(),
    });

    this.studentService.getAssessments().subscribe({
      next: (res) => {
        this.assessments.set(res.assessments);
        const targetId = this.queryAssessmentId ?? res.assessments[0]?.id ?? null;
        if (targetId) {
          this.loadAssessmentDetail(targetId);
        }
        finishOne();
      },
      error: () => finishOne(),
    });
  }

  private loadAssignmentDetail(id: number): void {
    this.selectedAssignmentId.set(id);
    this.loadingAssignment.set(true);
    this.studentService.getAssignmentDetail(id).subscribe({
      next: (res) => {
        this.assignmentDetail.set(res);
        this.loadingAssignment.set(false);
      },
      error: () => {
        this.loadingAssignment.set(false);
      },
    });
  }

  private loadAssessmentDetail(id: number): void {
    this.selectedAssessmentId.set(id);
    this.loadingAssessment.set(true);
    this.studentService.getAssessmentDetail(id).subscribe({
      next: (res) => {
        this.assessmentDetail.set(res);
        this.loadingAssessment.set(false);
      },
      error: () => {
        this.loadingAssessment.set(false);
      },
    });
  }
}
