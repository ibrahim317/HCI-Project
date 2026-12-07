import { DatePipe } from '@angular/common';
import { Component, computed, inject, OnDestroy, OnInit, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import type {
  ApiErrorResponse,
  AssessmentSubmitResponse,
  StudentAssessmentDetailPayload,
  StudentAssessmentSummary,
  StudentAssignmentDetailPayload,
  StudentAssignmentSummary,
} from '../../core/models/lms.models';
import { AuthService } from '../../core/services/auth.service';
import { StudentService } from '../../core/services/student.service';
import { BreadcrumbComponent } from '../../shared/components/breadcrumb/breadcrumb.component';

@Component({
  selector: 'app-assignment-assessment-page',
  standalone: true,
  imports: [RouterLink, ReactiveFormsModule, DatePipe, BreadcrumbComponent],
  template: `
    <app-breadcrumb
      [items]="[
        { label: 'Homepage', link: '/' },
        { label: 'Student Dashboard', link: '/students' },
        { label: 'Assignment & Assessment' },
      ]"
    />

    <section class="work-section">
      <div class="edupress-container">
        @if (!auth.isAuthenticated()) {
          <div class="gate-card card-surface">
            <h2>Sign in to submit assignments and take assessments</h2>
            <p>Access your enrolled coursework, file submissions, and timed online quizzes.</p>
            <a routerLink="/auth" class="btn-primary">Login / Register</a>
          </div>
        } @else if (loadingLists()) {
          <div class="gate-card card-surface">Loading your assignments and assessments...</div>
        } @else {
          <!-- Top Selector Bar -->
          <div class="selector-bar card-surface">
            <div class="selector-group">
              <label for="assignment-picker">Assignment</label>
              <select
                id="assignment-picker"
                [value]="selectedAssignmentId() ?? ''"
                (change)="onSelectAssignment($any($event.target).value)"
              >
                @if (assignments().length === 0) {
                  <option value="">No assignments available</option>
                }
                @for (item of assignments(); track item.id) {
                  <option [value]="item.id">
                    {{ item.title }} ({{ item.courseTitle }})
                  </option>
                }
              </select>
            </div>

            <div class="selector-group">
              <label for="assessment-picker">Online Assessment</label>
              <select
                id="assessment-picker"
                [value]="selectedAssessmentId() ?? ''"
                (change)="onSelectAssessment($any($event.target).value)"
              >
                @if (assessments().length === 0) {
                  <option value="">No assessments available</option>
                }
                @for (item of assessments(); track item.id) {
                  <option [value]="item.id">
                    {{ item.title }} ({{ item.courseTitle }})
                  </option>
                }
              </select>
            </div>
          </div>

          <!-- Two-Column Workspace -->
          <div class="work-grid">
            <!-- Left: Assignment Submission Card -->
            <section class="work-card card-surface">
              @if (!selectedAssignmentId()) {
                <div class="empty-panel">
                  <h3>No Assignments Found</h3>
                  <p>Enroll in a course to see assignments here.</p>
                  <a routerLink="/courses" class="btn-outline">Browse Courses</a>
                </div>
              } @else if (loadingAssignment()) {
                <div class="empty-panel">Loading assignment details...</div>
              } @else if (assignmentDetail(); as ad) {
                <div class="card-head-row">
                  <span class="section-label">Assignment Submission</span>
                  <span class="status-pill" [class.is-graded]="ad.submission?.status === 'graded'" [class.is-submitted]="ad.submission?.status === 'submitted'">
                    {{
                      ad.submission?.status === 'graded'
                        ? 'Graded'
                        : ad.submission?.status === 'submitted'
                          ? 'Submitted'
                          : 'Pending Submission'
                    }}
                  </span>
                </div>
                <h2>{{ ad.assignment.title }}</h2>
                <p class="meta-line">
                  {{ ad.assignment.courseTitle }}
                  @if (ad.assignment.dueDate) {
                    &bull; Due {{ ad.assignment.dueDate | date: 'mediumDate' }}
                  }
                  &bull; Max Points: {{ ad.assignment.maxPoints }} pts &bull; Allowed:
                  {{ ad.assignment.allowedFileTypes }}
                </p>

                <div class="instructions-box">
                  <h3>Instructions</h3>
                  <p>{{ ad.assignment.instructions || 'Upload your deliverable or submit notes below.' }}</p>
                </div>

                @if (ad.submission; as sub) {
                  <div class="submission-banner" [class.is-graded]="sub.status === 'graded'">
                    <div class="sub-banner-head">
                      <strong>
                        {{ sub.status === 'graded' ? 'Graded Submission' : 'Latest Submission Received' }}
                      </strong>
                      <span>{{ sub.submittedAt | date: 'medium' }}</span>
                    </div>
                    @if (sub.fileName) {
                      <a
                        [href]="sub.fileUrl"
                        target="_blank"
                        rel="noopener noreferrer"
                        class="sub-file-link"
                      >
                        <i class="pi pi-paperclip" aria-hidden="true"></i>
                        {{ sub.fileName }}
                      </a>
                    }
                    @if (sub.score !== null) {
                      <p class="sub-score">
                        Score: <strong>{{ sub.score }} / {{ ad.assignment.maxPoints }}</strong>
                      </p>
                    }
                    @if (sub.feedback) {
                      <p class="sub-feedback">Instructor Feedback: {{ sub.feedback }}</p>
                    }
                  </div>
                }

                <form [formGroup]="assignmentForm" (ngSubmit)="submitAssignment(ad.assignment.id)" class="assign-form" novalidate>
                  <div
                    class="dropzone"
                    [class.is-dragging]="isDragging()"
                    (dragover)="onDragOver($event)"
                    (dragleave)="onDragLeave($event)"
                    (drop)="onDrop($event)"
                  >
                    <input
                      #fileInput
                      type="file"
                      hidden
                      (change)="onFilePicked($event)"
                    />
                    <span class="drop-icon"><i class="pi pi-cloud-upload" aria-hidden="true"></i></span>
                    <strong>Drag &amp; drop your assignment file here</strong>
                    <span class="drop-sub">Allowed: {{ ad.assignment.allowedFileTypes }} (Max 25 MB)</span>
                    <button type="button" class="btn-outline choose-btn" (click)="fileInput.click()">
                      Choose File
                    </button>
                  </div>

                  @if (selectedFile(); as file) {
                    <div class="file-chip">
                      <span class="file-chip-name">
                        <i class="pi pi-check-circle" aria-hidden="true"></i>
                        {{ file.name }} ({{ formatFileSize(file.size) }})
                      </span>
                      <button type="button" class="remove-file-btn" (click)="clearSelectedFile()">
                        Remove
                      </button>
                    </div>
                  }

                  <div class="field-group">
                    <label for="assign-notes">Submission Comments / Notes</label>
                    <textarea
                      id="assign-notes"
                      rows="3"
                      formControlName="submissionText"
                      placeholder="Add submission comments or notes for the instructor..."
                    ></textarea>
                  </div>

                  @if (assignmentError()) {
                    <div class="inline-alert is-error">{{ assignmentError() }}</div>
                  }
                  @if (assignmentSuccess()) {
                    <div class="inline-alert is-success">{{ assignmentSuccess() }}</div>
                  }

                  <button type="submit" class="btn-primary submit-full" [disabled]="assignmentSubmitting()">
                    {{ assignmentSubmitting() ? 'Submitting...' : (ad.submission ? 'Resubmit Assignment' : 'Submit Assignment') }}
                  </button>
                </form>
              }
            </section>

            <!-- Right: Assessment Quiz Card -->
            <section class="work-card card-surface">
              @if (!selectedAssessmentId()) {
                <div class="empty-panel">
                  <h3>No Assessments Found</h3>
                  <p>Published quizzes for your enrolled courses will appear here.</p>
                  <a routerLink="/courses" class="btn-outline">Browse Courses</a>
                </div>
              } @else if (loadingAssessment()) {
                <div class="empty-panel">Loading assessment questions...</div>
              } @else if (assessmentDetail(); as qd) {
                <div class="card-head-row">
                  <span class="section-label">Online Assessment</span>
                  <span class="timer-pill">
                    <i class="pi pi-clock" aria-hidden="true"></i>
                    {{ formattedTimer() }} Remaining
                  </span>
                </div>
                <h2>{{ qd.assessment.title }}</h2>
                <p class="meta-line">
                  {{ qd.assessment.courseTitle }} &bull; {{ qd.questions.length }} Questions &bull; Passing {{ qd.assessment.passingScore }}%
                </p>
              }
            </section>
          </div>
        }
      </div>
    </section>
  `,
  styles: `
    .work-section {
      padding: 44px 0 60px;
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

    .selector-bar {
      padding: 20px 24px;
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 20px;
      margin-bottom: 28px;
    }

    .selector-group {
      display: flex;
      flex-direction: column;
      gap: 6px;
    }

    .selector-group label {
      font-size: 14px;
      font-weight: 600;
      color: var(--dark-gray);
    }

    .selector-group select {
      height: 44px;
      padding: 0 14px;
      border: 1px solid var(--light-grey);
      border-radius: 10px;
      background: var(--white);
      color: var(--black);
      font-size: 15px;
      outline: none;
    }

    .selector-group select:focus {
      border-color: var(--primary);
    }

    .work-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 30px;
      align-items: start;
    }

    .work-card {
      padding: 28px;
      display: flex;
      flex-direction: column;
      gap: 18px;
    }

    .empty-panel {
      padding: 28px 16px;
      text-align: center;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 12px;
      color: var(--dark-gray);
    }

    .card-head-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      flex-wrap: wrap;
    }

    .section-label {
      font-family: var(--font-heading);
      font-size: 15px;
      font-weight: 700;
      color: var(--primary);
      text-transform: uppercase;
      letter-spacing: 0.04em;
    }

    .status-pill {
      padding: 4px 12px;
      border-radius: 16px;
      background: #fff2ea;
      color: var(--primary);
      font-size: 13px;
      font-weight: 600;
    }

    .status-pill.is-submitted {
      background: #eef6ff;
      color: var(--blue);
    }

    .status-pill.is-graded {
      background: #f0fbe9;
      color: #2c6d0d;
    }

    .timer-pill {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 4px 12px;
      border-radius: 16px;
      background: #fff2ea;
      color: var(--primary);
      font-size: 13px;
      font-weight: 600;
    }

    .work-card h2 {
      font-size: 24px;
      line-height: 1.3;
    }

    .meta-line {
      font-size: 14px;
      color: var(--dark-gray);
    }

    .instructions-box {
      padding: 16px 18px;
      border-radius: 12px;
      background: var(--white-grey);
      display: flex;
      flex-direction: column;
      gap: 6px;
    }

    .instructions-box h3 {
      font-size: 16px;
    }

    .instructions-box p {
      font-size: 15px;
      color: var(--dark-gray);
      line-height: 1.6;
    }

    .submission-banner {
      padding: 14px 16px;
      border-radius: 12px;
      border: 1px solid var(--blue);
      background: #eef6ff;
      display: flex;
      flex-direction: column;
      gap: 6px;
      font-size: 14px;
    }

    .submission-banner.is-graded {
      border-color: var(--green);
      background: #f0fbe9;
    }

    .sub-banner-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      flex-wrap: wrap;
    }

    .sub-file-link {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      color: var(--primary);
      font-weight: 500;
    }

    .sub-score,
    .sub-feedback {
      color: var(--black);
    }

    .assign-form {
      display: flex;
      flex-direction: column;
      gap: 16px;
    }

    .dropzone {
      border: 2px dashed var(--grey);
      border-radius: 14px;
      padding: 26px 18px;
      background: var(--white-grey);
      display: flex;
      flex-direction: column;
      align-items: center;
      text-align: center;
      gap: 8px;
      transition: border-color 0.2s ease, background-color 0.2s ease;
    }

    .dropzone.is-dragging {
      border-color: var(--primary);
      background: #fff2ea;
    }

    .drop-icon {
      width: 46px;
      height: 46px;
      border-radius: 50%;
      background: var(--white);
      color: var(--primary);
      display: inline-flex;
      align-items: center;
      justify-content: center;
      font-size: 20px;
    }

    .drop-sub {
      font-size: 13px;
      color: var(--dark-gray);
    }

    .choose-btn {
      margin-top: 4px;
      height: 40px;
      padding: 0 18px;
      font-size: 15px;
    }

    .file-chip {
      padding: 10px 14px;
      border-radius: 10px;
      border: 1px solid var(--green);
      background: #f0fbe9;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      font-size: 14px;
      color: #2c6d0d;
    }

    .file-chip-name {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      font-weight: 500;
    }

    .remove-file-btn {
      border: none;
      background: transparent;
      color: var(--red);
      font-size: 14px;
      font-weight: 600;
      cursor: pointer;
    }

    .field-group {
      display: flex;
      flex-direction: column;
      gap: 6px;
    }

    .field-group label {
      font-size: 14px;
      font-weight: 600;
      color: var(--dark-gray);
    }

    .field-group textarea {
      width: 100%;
      padding: 12px 14px;
      border: 1px solid var(--grey);
      border-radius: 8px;
      font-size: 15px;
      resize: vertical;
      outline: none;
    }

    .field-group textarea:focus {
      border-color: var(--primary);
    }

    .inline-alert {
      padding: 10px 14px;
      border-radius: 8px;
      font-size: 14px;
    }

    .inline-alert.is-error {
      background: #fff1f1;
      border: 1px solid var(--red);
      color: #a11212;
    }

    .inline-alert.is-success {
      background: #f0fbe9;
      border: 1px solid var(--green);
      color: #2c6d0d;
    }

    .submit-full {
      width: 100%;
    }

    @media (max-width: 960px) {
      .selector-bar,
      .work-grid {
        grid-template-columns: 1fr;
      }
    }
  `,
})
export class AssignmentAssessmentPage implements OnInit, OnDestroy {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly fb = inject(FormBuilder);
  private readonly studentService = inject(StudentService);
  readonly auth = inject(AuthService);

  readonly loadingLists = signal(true);
  readonly assignments = signal<StudentAssignmentSummary[]>([]);
  readonly assessments = signal<StudentAssessmentSummary[]>([]);

  readonly selectedAssignmentId = signal<number | null>(null);
  readonly selectedAssessmentId = signal<number | null>(null);

  readonly loadingAssignment = signal(false);
  readonly assignmentDetail = signal<StudentAssignmentDetailPayload | null>(null);
  readonly selectedFile = signal<File | null>(null);
  readonly isDragging = signal(false);
  readonly assignmentSubmitting = signal(false);
  readonly assignmentError = signal('');
  readonly assignmentSuccess = signal('');

  readonly loadingAssessment = signal(false);
  readonly assessmentDetail = signal<StudentAssessmentDetailPayload | null>(null);
  readonly currentQuestionIndex = signal(0);
  readonly answersMap = signal<Record<string, string>>({});
  readonly assessmentSubmitting = signal(false);
  readonly assessmentError = signal('');
  readonly assessmentResult = signal<AssessmentSubmitResponse | null>(null);
  readonly remainingSeconds = signal(0);

  private timerHandle: ReturnType<typeof setInterval> | null = null;
  private queryAssignmentId: number | null = null;
  private queryAssessmentId: number | null = null;

  readonly assignmentForm = this.fb.nonNullable.group({
    submissionText: [''],
  });

  readonly formattedTimer = computed(() => {
    const secs = Math.max(0, this.remainingSeconds());
    const mins = Math.floor(secs / 60);
    const rem = secs % 60;
    return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  });

  ngOnInit(): void {
    if (!this.auth.isAuthenticated()) {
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

  ngOnDestroy(): void {
    this.stopTimer();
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

  onDragOver(event: DragEvent): void {
    event.preventDefault();
    this.isDragging.set(true);
  }

  onDragLeave(event: DragEvent): void {
    event.preventDefault();
    this.isDragging.set(false);
  }

  onDrop(event: DragEvent): void {
    event.preventDefault();
    this.isDragging.set(false);
    const file = event.dataTransfer?.files?.[0] ?? null;
    if (file) {
      this.selectedFile.set(file);
      this.assignmentError.set('');
    }
  }

  onFilePicked(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0] ?? null;
    if (file) {
      this.selectedFile.set(file);
      this.assignmentError.set('');
    }
    input.value = '';
  }

  clearSelectedFile(): void {
    this.selectedFile.set(null);
  }

  formatFileSize(bytes: number): string {
    if (!bytes || bytes <= 0) return '0 B';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }

  submitAssignment(assignmentId: number): void {
    this.assignmentError.set('');
    this.assignmentSuccess.set('');
    const notes = this.assignmentForm.controls.submissionText.value.trim();
    const file = this.selectedFile();

    if (!file && !notes) {
      this.assignmentError.set('Please attach a file or add submission notes before submitting.');
      return;
    }

    const formData = new FormData();
    if (notes) {
      formData.append('submissionText', notes);
    }
    if (file) {
      formData.append('file', file);
    }

    this.assignmentSubmitting.set(true);
    this.studentService.submitAssignment(assignmentId, formData).subscribe({
      next: (res) => {
        this.assignmentSubmitting.set(false);
        this.assignmentSuccess.set('Assignment submitted successfully!');
        this.selectedFile.set(null);
        this.assignmentDetail.update((curr) =>
          curr ? { ...curr, submission: res.submission } : curr,
        );
      },
      error: (err: { error?: ApiErrorResponse }) => {
        this.assignmentSubmitting.set(false);
        this.assignmentError.set(
          err?.error?.error?.message ?? 'Could not submit assignment. Please try again.',
        );
      },
    });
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
    this.assignmentError.set('');
    this.assignmentSuccess.set('');
    this.selectedFile.set(null);
    this.studentService.getAssignmentDetail(id).subscribe({
      next: (res) => {
        this.assignmentDetail.set(res);
        this.assignmentForm.patchValue({
          submissionText: res.submission?.submissionText ?? '',
        });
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
    this.assessmentError.set('');
    this.assessmentResult.set(null);
    this.currentQuestionIndex.set(0);
    this.answersMap.set({});
    this.stopTimer();

    this.studentService.getAssessmentDetail(id).subscribe({
      next: (res) => {
        this.assessmentDetail.set(res);
        this.loadingAssessment.set(false);
        this.startTimer(res.assessment.timeLimitMinutes);
      },
      error: () => {
        this.loadingAssessment.set(false);
      },
    });
  }

  private startTimer(minutes: number): void {
    this.stopTimer();
    this.remainingSeconds.set(Math.max(1, minutes) * 60);
    this.timerHandle = setInterval(() => {
      this.remainingSeconds.update((secs) => {
        if (secs <= 1) {
          this.stopTimer();
          return 0;
        }
        return secs - 1;
      });
    }, 1000);
  }

  private stopTimer(): void {
    if (this.timerHandle !== null) {
      clearInterval(this.timerHandle);
      this.timerHandle = null;
    }
  }
}
