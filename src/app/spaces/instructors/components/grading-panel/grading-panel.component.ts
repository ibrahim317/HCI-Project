import { DatePipe } from '@angular/common';
import {
  Component,
  EventEmitter,
  inject,
  Input,
  OnInit,
  Output,
  signal,
} from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MessageService } from 'primeng/api';
import { Tag } from 'primeng/tag';
import { debounceTime, distinctUntilChanged } from 'rxjs';
import type {
  InstructorDashboardCourse,
  InstructorSubmission,
} from '../../../../core/models/lms.models';
import { InstructorService } from '../../../../core/services/instructor.service';
import { extractApiError, isControlInvalid } from '../../../../core/utils/ui.utils';

@Component({
  selector: 'app-instructor-grading-panel',
  standalone: true,
  imports: [DatePipe, ReactiveFormsModule, Tag],
  templateUrl: './grading-panel.component.html',
  styleUrl: './grading-panel.component.css',
})
export class GradingPanelComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly instructorService = inject(InstructorService);
  private readonly messageService = inject(MessageService);

  @Input() courses: InstructorDashboardCourse[] = [];
  @Input() pendingCount = 0;
  @Output() gradeSaved = new EventEmitter<void>();

  readonly isInvalid = isControlInvalid;

  readonly submissions = signal<InstructorSubmission[]>([]);
  readonly submissionsLoading = signal(false);
  readonly submissionError = signal('');
  readonly selectedSubmissionId = signal<number | null>(null);
  readonly selectedSubmissionType = signal<'assignment' | 'assessment' | null>(null);
  readonly gradeSaving = signal(false);
  readonly gradeError = signal('');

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

  ngOnInit(): void {
    this.gradingFilterForm.valueChanges
      .pipe(
        debounceTime(220),
        distinctUntilChanged((a, b) => JSON.stringify(a) === JSON.stringify(b)),
      )
      .subscribe(() => this.loadSubmissions());

    this.loadSubmissions();
  }

  get selectedSubmission(): InstructorSubmission | null {
    return (
      this.submissions().find(
        (item) =>
          item.id === this.selectedSubmissionId() &&
          item.submissionType === this.selectedSubmissionType(),
      ) ?? null
    );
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
          this.submissionError.set(extractApiError(err, 'Could not load submissions.'));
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
      this.gradeSaved.emit();
    };
    const onFailed = (err: unknown) => {
      this.gradeSaving.set(false);
      this.gradeError.set(extractApiError(err, 'Could not save this grade.'));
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

  private clearGradeSelection(): void {
    this.selectedSubmissionId.set(null);
    this.selectedSubmissionType.set(null);
    this.gradeError.set('');
    this.gradeForm.reset({ score: null, feedback: '' });
  }
}
