import { DatePipe } from '@angular/common';
import { Component, computed, inject, OnDestroy, OnInit, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { MessageService } from 'primeng/api';
import { ProgressBar } from 'primeng/progressbar';
import { Tag } from 'primeng/tag';
import { FileDropzoneDirective } from '../../core/directives/file-dropzone.directive';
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
  imports: [
    RouterLink,
    ReactiveFormsModule,
    DatePipe,
    BreadcrumbComponent,
    FileDropzoneDirective,
    Tag,
    ProgressBar,
  ],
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
        } @else if (auth.user()?.role === 'instructor') {
          <div class="gate-card card-surface">
            <h2>Signed in as Instructor</h2>
            <p>Manage assignments, quizzes, and student grading from the Instructor Space.</p>
            <a routerLink="/instructors/grading" class="btn-primary">Go to Instructor Grading</a>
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
                  <p-tag
                    [value]="
                      ad.submission?.status === 'graded'
                        ? 'Graded'
                        : ad.submission?.status === 'submitted'
                          ? 'Submitted'
                          : 'Pending Submission'
                    "
                    [severity]="
                      ad.submission?.status === 'graded'
                        ? 'success'
                        : ad.submission?.status === 'submitted'
                          ? 'info'
                          : 'warn'
                    "
                  />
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
                    appFileDropzone
                    [allowedExtensions]="ad.assignment.allowedFileTypes"
                    [maxFileSizeMb]="25"
                    (fileDropped)="onFileDropped($event)"
                    (fileRejected)="onFileRejected($event)"
                  >
                    <input
                      #fileInput
                      type="file"
                      hidden
                      [accept]="acceptExtensions(ad.assignment.allowedFileTypes)"
                      (change)="onFilePicked($event, ad.assignment.allowedFileTypes)"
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

                @if (assessmentResult(); as result) {
                  <!-- Results Breakdown View -->
                  <div class="result-banner" [class.is-passed]="result.passed === true" [class.is-failed]="result.passed === false">
                    <div class="result-top">
                      <strong>
                        {{
                          result.passed === true
                            ? 'Passed Assessment!'
                            : result.passed === false
                              ? 'Score Below Passing Threshold'
                              : 'Submitted for Instructor Review'
                        }}
                      </strong>
                      @if (result.percentage !== null) {
                        <span class="result-pct">
                          {{ result.attempt.score }} / {{ result.attempt.maxScore }} ({{ result.percentage }}%)
                        </span>
                      }
                    </div>
                    <p>{{ result.attempt.feedback }}</p>
                  </div>

                  <div class="breakdown-list">
                    @for (b of result.breakdown; track b.questionId; let idx = $index) {
                      <div class="breakdown-row">
                        <div class="bd-head">
                          <strong>Q{{ idx + 1 }}. {{ b.prompt }}</strong>
                          <span
                            class="bd-badge"
                            [class.is-correct]="b.isCorrect === true"
                            [class.is-wrong]="b.isCorrect === false"
                          >
                            @if (b.isCorrect === true) {
                              +{{ b.pointsEarned }} pts
                            } @else if (b.isCorrect === false) {
                              0 / {{ b.maxPoints }} pts
                            } @else {
                              Pending Review
                            }
                          </span>
                        </div>
                        <span class="bd-answer">Your answer: {{ b.submittedAnswer || 'No answer' }}</span>
                      </div>
                    }
                  </div>

                  <button type="button" class="btn-outline submit-full" (click)="retakeAssessment(qd.assessment.timeLimitMinutes)">
                    Retake Assessment
                  </button>
                } @else if (qd.questions.length === 0) {
                  <div class="empty-panel">
                    <p>This assessment does not have any questions yet.</p>
                  </div>
                } @else if (currentQuestion(); as q) {
                  <div class="quiz-progress-row">
                    <span>
                      Question {{ currentQuestionIndex() + 1 }} of {{ qd.questions.length }}
                      &bull; {{ formatQuestionType(q.questionType) }} &bull; {{ q.points }} pts
                    </span>
                    <span>{{ answeredCount() }} / {{ qd.questions.length }} answered</span>
                  </div>

                  <p-progressbar
                    [value]="Math.round(((currentQuestionIndex() + 1) / qd.questions.length) * 100)"
                    [showValue]="false"
                    [style]="{ height: '8px' }"
                  />

                  <div class="question-box">
                    <h3>Q{{ currentQuestionIndex() + 1 }}. {{ q.prompt }}</h3>

                    @if (q.questionType === 'short_answer') {
                      <textarea
                        rows="4"
                        class="short-answer-input"
                        [value]="answerFor(q.id)"
                        (input)="setAnswer(q.id, $any($event.target).value)"
                        placeholder="Type your answer here..."
                      ></textarea>
                    } @else {
                      <div class="options-list">
                        @for (opt of quizOptions(q); track opt; let optIdx = $index) {
                          <button
                            type="button"
                            class="option-btn"
                            [class.is-selected]="answerFor(q.id) === opt"
                            (click)="setAnswer(q.id, opt)"
                          >
                            <span class="opt-letter">{{ optionLetter(optIdx) }}</span>
                            <span class="opt-text">{{ opt }}</span>
                          </button>
                        }
                      </div>
                    }
                  </div>

                  @if (assessmentError()) {
                    <div class="inline-alert is-error">{{ assessmentError() }}</div>
                  }

                  <div class="quiz-nav-row">
                    <button
                      type="button"
                      class="btn-outline nav-btn"
                      [disabled]="currentQuestionIndex() <= 0"
                      (click)="prevQuestion()"
                    >
                      &larr; Previous
                    </button>

                    @if (currentQuestionIndex() < qd.questions.length - 1) {
                      <button type="button" class="btn-primary nav-btn" (click)="nextQuestion()">
                        Next Question &rarr;
                      </button>
                    } @else {
                      <button
                        type="button"
                        class="btn-primary nav-btn"
                        [disabled]="assessmentSubmitting()"
                        (click)="submitAssessment(qd.assessment.id)"
                      >
                        {{ assessmentSubmitting() ? 'Submitting...' : 'Submit Assessment' }}
                      </button>
                    }
                  </div>

                  @if (currentQuestionIndex() < qd.questions.length - 1) {
                    <button
                      type="button"
                      class="btn-outline submit-full"
                      [disabled]="assessmentSubmitting()"
                      (click)="submitAssessment(qd.assessment.id)"
                    >
                      {{ assessmentSubmitting() ? 'Submitting...' : 'Submit Assessment Early' }}
                    </button>
                  }
                }

                @if (qd.attempts.length > 0 && !assessmentResult()) {
                  <div class="attempts-box">
                    <h4>Previous Attempts ({{ qd.attempts.length }})</h4>
                    @for (att of qd.attempts.slice(0, 3); track att.id) {
                      <div class="attempt-row">
                        <span>{{ att.submittedAt | date: 'short' }}</span>
                        <span>
                          {{ att.score !== null ? att.score + ' / ' + att.maxScore : att.status }}
                        </span>
                      </div>
                    }
                  </div>
                }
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

    .quiz-progress-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      flex-wrap: wrap;
      font-size: 14px;
      color: var(--dark-gray);
    }

    .quiz-progress-track {
      height: 8px;
      border-radius: 8px;
      background: var(--light-grey);
      overflow: hidden;
    }

    .quiz-progress-fill {
      height: 100%;
      border-radius: 8px;
      background: var(--primary);
      transition: width 0.25s ease;
    }

    .question-box {
      display: flex;
      flex-direction: column;
      gap: 14px;
    }

    .question-box h3 {
      font-size: 19px;
      line-height: 1.45;
    }

    .options-list {
      display: flex;
      flex-direction: column;
      gap: 10px;
    }

    .option-btn {
      width: 100%;
      padding: 13px 16px;
      border: 1px solid var(--light-grey);
      border-radius: 12px;
      background: var(--white);
      display: flex;
      align-items: center;
      gap: 12px;
      text-align: left;
      font-size: 15px;
      color: var(--black);
      cursor: pointer;
      transition: border-color 0.15s ease, background-color 0.15s ease;
    }

    .option-btn:hover {
      border-color: var(--primary);
    }

    .option-btn.is-selected {
      border-color: var(--primary);
      background: #fff2ea;
    }

    .opt-letter {
      width: 28px;
      height: 28px;
      border-radius: 50%;
      background: var(--white-grey);
      color: var(--black);
      font-weight: 600;
      font-size: 13px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }

    .option-btn.is-selected .opt-letter {
      background: var(--primary);
      color: var(--white);
    }

    .short-answer-input {
      width: 100%;
      padding: 12px 14px;
      border: 1px solid var(--grey);
      border-radius: 8px;
      font-size: 15px;
      resize: vertical;
      outline: none;
    }

    .short-answer-input:focus {
      border-color: var(--primary);
    }

    .quiz-nav-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
    }

    .nav-btn {
      height: 44px;
      padding: 0 20px;
      font-size: 15px;
    }

    .result-banner {
      padding: 16px 18px;
      border-radius: 12px;
      border: 1px solid var(--blue);
      background: #eef6ff;
      display: flex;
      flex-direction: column;
      gap: 6px;
      font-size: 15px;
    }

    .result-banner.is-passed {
      border-color: var(--green);
      background: #f0fbe9;
    }

    .result-banner.is-failed {
      border-color: var(--red);
      background: #fff1f1;
    }

    .result-top {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      flex-wrap: wrap;
    }

    .result-pct {
      font-weight: 700;
    }

    .breakdown-list {
      display: flex;
      flex-direction: column;
      gap: 10px;
    }

    .breakdown-row {
      padding: 12px 14px;
      border: 1px solid var(--light-grey);
      border-radius: 10px;
      display: flex;
      flex-direction: column;
      gap: 4px;
      font-size: 14px;
    }

    .bd-head {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 10px;
    }

    .bd-badge {
      padding: 2px 9px;
      border-radius: 12px;
      background: var(--white-grey);
      color: var(--dark-gray);
      font-size: 12px;
      font-weight: 600;
      white-space: nowrap;
    }

    .bd-badge.is-correct {
      background: #f0fbe9;
      color: #2c6d0d;
    }

    .bd-badge.is-wrong {
      background: #fff1f1;
      color: #a11212;
    }

    .bd-answer {
      color: var(--dark-gray);
    }

    .attempts-box {
      border-top: 1px solid var(--light-grey);
      padding-top: 14px;
      display: flex;
      flex-direction: column;
      gap: 8px;
    }

    .attempts-box h4 {
      font-size: 15px;
    }

    .attempt-row {
      display: flex;
      justify-content: space-between;
      font-size: 14px;
      color: var(--dark-gray);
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
  private readonly messageService = inject(MessageService);
  readonly auth = inject(AuthService);
  readonly Math = Math;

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

  readonly currentQuestion = computed(() => {
    const questions = this.assessmentDetail()?.questions ?? [];
    if (questions.length === 0) return null;
    const idx = Math.min(Math.max(0, this.currentQuestionIndex()), questions.length - 1);
    return questions[idx];
  });

  readonly answeredCount = computed(() => {
    const answers = this.answersMap();
    return Object.values(answers).filter((val) => val.trim().length > 0).length;
  });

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

  acceptExtensions(allowedFileTypes: string): string {
    return allowedFileTypes
      .split(',')
      .map((ext) => ext.trim().toLowerCase().replace(/^\./, ''))
      .filter(Boolean)
      .map((ext) => `.${ext}`)
      .join(',');
  }

  onFileDropped(file: File): void {
    this.selectedFile.set(file);
    this.assignmentError.set('');
  }

  onFileRejected(message: string): void {
    this.assignmentError.set(message);
    this.messageService.add({
      severity: 'warn',
      summary: 'Invalid File',
      detail: message,
      life: 4000,
    });
  }

  onFilePicked(event: Event, allowedFileTypes: string): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0] ?? null;
    if (file) {
      const maxBytes = 25 * 1024 * 1024;
      if (file.size > maxBytes) {
        this.onFileRejected(`File "${file.name}" exceeds the 25 MB limit.`);
      } else {
        const allowed = allowedFileTypes
          .split(',')
          .map((e) => e.trim().toLowerCase().replace(/^\./, ''))
          .filter(Boolean);
        const ext = file.name.includes('.') ? file.name.split('.').pop()?.trim().toLowerCase() ?? '' : '';
        if (allowed.length > 0 && (!ext || !allowed.includes(ext))) {
          this.onFileRejected(
            `File type ".${ext || 'unknown'}" is not allowed. Accepted types: ${allowed.map((e) => e.toUpperCase()).join(', ')}.`,
          );
        } else {
          this.selectedFile.set(file);
          this.assignmentError.set('');
        }
      }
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
        this.messageService.add({
          severity: 'success',
          summary: 'Assignment Submitted',
          detail: 'Your deliverable was uploaded for instructor review.',
          life: 3500,
        });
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

  formatQuestionType(qType: string): string {
    switch (qType) {
      case 'mcq':
        return 'Multiple Choice';
      case 'true_false':
        return 'True / False';
      default:
        return 'Short Answer';
    }
  }

  quizOptions(q: { questionType: string; options: string[] }): string[] {
    if (q.options && q.options.length > 0) return q.options;
    if (q.questionType === 'true_false') return ['True', 'False'];
    return [];
  }

  optionLetter(idx: number): string {
    return String.fromCharCode(65 + idx);
  }

  answerFor(questionId: number): string {
    return this.answersMap()[String(questionId)] ?? '';
  }

  setAnswer(questionId: number, value: string): void {
    this.answersMap.update((curr) => ({ ...curr, [String(questionId)]: value }));
  }

  prevQuestion(): void {
    this.currentQuestionIndex.update((i) => Math.max(0, i - 1));
  }

  nextQuestion(): void {
    const total = this.assessmentDetail()?.questions.length ?? 0;
    this.currentQuestionIndex.update((i) => Math.min(Math.max(0, total - 1), i + 1));
  }

  submitAssessment(assessmentId: number): void {
    this.assessmentError.set('');
    this.assessmentSubmitting.set(true);
    this.studentService.submitAssessment(assessmentId, this.answersMap()).subscribe({
      next: (res) => {
        this.assessmentSubmitting.set(false);
        this.assessmentResult.set(res);
        this.stopTimer();
        this.assessmentDetail.update((curr) =>
          curr ? { ...curr, attempts: [res.attempt, ...curr.attempts] } : curr,
        );
      },
      error: (err: { error?: ApiErrorResponse }) => {
        this.assessmentSubmitting.set(false);
        this.assessmentError.set(
          err?.error?.error?.message ?? 'Could not submit assessment. Please try again.',
        );
      },
    });
  }

  retakeAssessment(timeLimitMinutes: number): void {
    this.assessmentResult.set(null);
    this.assessmentError.set('');
    this.answersMap.set({});
    this.currentQuestionIndex.set(0);
    this.startTimer(timeLimitMinutes);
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
          this.handleTimerExpired();
          return 0;
        }
        return secs - 1;
      });
    }, 1000);
  }

  private handleTimerExpired(): void {
    const detail = this.assessmentDetail();
    if (!detail || this.assessmentResult() || this.assessmentSubmitting()) return;
    this.messageService.add({
      severity: 'warn',
      summary: 'Time Expired',
      detail: 'The quiz timer reached 00:00. Your answers are being submitted automatically.',
      life: 4500,
    });
    this.submitAssessment(detail.assessment.id);
  }

  private stopTimer(): void {
    if (this.timerHandle !== null) {
      clearInterval(this.timerHandle);
      this.timerHandle = null;
    }
  }
}
