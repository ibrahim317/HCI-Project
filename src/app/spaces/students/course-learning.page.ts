import { DatePipe } from '@angular/common';
import { Component, computed, inject, OnDestroy, OnInit, signal } from '@angular/core';
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { MessageService } from 'primeng/api';
import { ProgressBar } from 'primeng/progressbar';
import { Tag } from 'primeng/tag';
import { FileDropzoneDirective } from '../../core/directives/file-dropzone.directive';
import type {
  ApiErrorResponse,
  AssessmentSubmitResult,
  CourseDiscussion,
  CourseLearningPayload,
  LearningLesson,
  StudentAssignmentDetail,
  StudentAssessmentDetail,
} from '../../core/models/lms.models';
import { AuthService } from '../../core/services/auth.service';
import { CatalogService } from '../../core/services/catalog.service';
import { StudentService } from '../../core/services/student.service';
import { BreadcrumbComponent } from '../../shared/components/breadcrumb/breadcrumb.component';

type LearningTab = 'overview' | 'materials' | 'work' | 'qa';

@Component({
  selector: 'app-course-learning-page',
  standalone: true,
  imports: [
    RouterLink,
    ReactiveFormsModule,
    DatePipe,
    BreadcrumbComponent,
    ProgressBar,
    Tag,
    FileDropzoneDirective,
  ],
  template: `
    <app-breadcrumb
      [items]="[
        { label: 'Homepage', link: '/' },
        { label: 'Student Dashboard', link: '/students' },
        { label: learning()?.course?.title ?? 'Course Learning' },
        { label: activeLesson()?.title ?? 'Lesson' },
      ]"
    />

    <section class="learning-section">
      <div class="learnsphere-container">
        @if (!auth.isAuthenticated()) {
          <div class="state-card card-surface">
            <h2>Sign in to access course materials</h2>
            <p>You need to be signed in as an enrolled student to open the course player.</p>
            <a routerLink="/login" class="btn-primary">Login</a>
          </div>
        } @else if (auth.user()?.role === 'instructor') {
          <div class="state-card card-surface">
            <h2>Signed in as Instructor</h2>
            <p>Edit course modules and materials directly from the Instructor Space.</p>
            <a routerLink="/instructors" class="btn-primary">Go to Instructor Space</a>
          </div>
        } @else if (loading()) {
          <div class="state-card card-surface">Loading learning workspace...</div>
        } @else if (errorMessage()) {
          <div class="state-card card-surface">
            <h2>Course Access Unavailable</h2>
            <p>{{ errorMessage() }}</p>
            <div class="state-actions">
              <a [routerLink]="['/courses', courseId()]" class="btn-primary">View Course Details</a>
              <a routerLink="/students" class="btn-outline">Student Dashboard</a>
            </div>
          </div>
        } @else if (learning(); as data) {
          <div class="workspace-grid">
            <!-- Main Column -->
            <div class="workspace-main">
              @if (activeView() === 'assignment') {
                <div class="work-stage-card card-surface">
                  @if (loadingAssignment()) {
                    <div class="state-card">Loading assignment...</div>
                  } @else if (assignmentDetail(); as detail) {
                    <div class="work-stage-head">
                      <span class="module-badge">Assignment</span>
                      <p-tag
                        [value]="
                          detail.submission?.status === 'graded'
                            ? detail.submission!.score + ' / ' + detail.assignment.maxPoints
                            : detail.submission?.status === 'submitted'
                              ? 'Submitted'
                              : 'Pending'
                        "
                        [severity]="
                          detail.submission?.status === 'graded'
                            ? 'success'
                            : detail.submission?.status === 'submitted'
                              ? 'info'
                              : 'warn'
                        "
                      />
                    </div>

                    <h1 class="work-stage-title">{{ detail.assignment.title }}</h1>
                    <p class="work-stage-meta">
                      {{ data.course.title }}
                      @if (detail.assignment.dueDate) {
                        &bull; Due {{ detail.assignment.dueDate | date: 'mediumDate' }}
                      }
                      &bull; Max Score: {{ detail.assignment.maxPoints }} pts
                    </p>

                    <div class="instructions-box">
                      <h3>Instructions</h3>
                      <p>{{ detail.assignment.instructions }}</p>
                    </div>

                    @if (detail.submission; as sub) {
                      <div class="submission-banner" [class.is-graded]="sub.status === 'graded'">
                        <div class="sub-banner-head">
                          <strong>
                            {{
                              sub.status === 'graded'
                                ? 'Your assignment got ' + sub.score + ' out of ' + detail.assignment.maxPoints
                                : 'Submitted — Waiting for Instructor Review'
                            }}
                          </strong>
                          <span>{{ sub.submittedAt | date: 'medium' }}</span>
                        </div>
                        @if (sub.fileName) {
                          <div class="sub-file-row">
                            <i class="pi pi-paperclip" aria-hidden="true"></i>
                            @if (sub.fileUrl) {
                              <a [href]="sub.fileUrl" target="_blank" rel="noopener noreferrer">{{ sub.fileName }}</a>
                            } @else {
                              <span>{{ sub.fileName }}</span>
                            }
                          </div>
                        }
                        @if (sub.feedback) {
                          <p class="feedback-line">
                            <strong>Instructor feedback:</strong> {{ sub.feedback }}
                          </p>
                        }
                      </div>
                    }

                    <form
                      [formGroup]="assignmentForm"
                      (ngSubmit)="submitAssignment(detail.assignment.id)"
                      class="work-upload-form"
                      novalidate
                    >
                      <div
                        class="dropzone-box"
                        appFileDropzone
                        [allowedExtensions]="detail.assignment.allowedFileTypes"
                        (filesDropped)="onFilesDropped($event)"
                        (fileRejected)="onFileRejected($event)"
                        (click)="fileInput.click()"
                      >
                        <input
                          #fileInput
                          type="file"
                          class="hidden-file-input"
                          (change)="onFileSelected($event, detail.assignment.allowedFileTypes)"
                        />
                        <i class="pi pi-cloud-upload drop-icon" aria-hidden="true"></i>
                        <p class="drop-title">Drag &amp; drop your file here, or click to browse</p>
                        <span class="drop-hint">
                          Allowed: {{ detail.assignment.allowedFileTypes.toUpperCase() }} (max 15 MB)
                        </span>
                      </div>

                      @if (selectedFile(); as file) {
                        <div class="selected-file-chip">
                          <span><i class="pi pi-file" aria-hidden="true"></i> {{ file.name }} ({{ formatFileSize(file.size) }})</span>
                          <button type="button" class="remove-file-btn" (click)="clearSelectedFile()">Remove</button>
                        </div>
                      }

                      <div class="field-group">
                        <label for="course-assign-notes">Submission Notes (optional)</label>
                        <textarea
                          id="course-assign-notes"
                          rows="3"
                          formControlName="submissionText"
                          placeholder="Add notes or links for your instructor..."
                        ></textarea>
                      </div>

                      @if (assignmentError()) {
                        <div class="inline-alert is-error" role="alert">{{ assignmentError() }}</div>
                      }
                      @if (assignmentSuccess()) {
                        <div class="inline-alert is-success" role="status">{{ assignmentSuccess() }}</div>
                      }

                      <button type="submit" class="btn-primary" [disabled]="assignmentSubmitting()">
                        {{
                          assignmentSubmitting()
                            ? 'Uploading...'
                            : detail.submission
                              ? 'Resubmit Assignment'
                              : 'Submit Assignment'
                        }}
                      </button>
                    </form>
                  }
                </div>
              } @else if (activeView() === 'assessment') {
                <div class="work-stage-card card-surface">
                  @if (loadingAssessment()) {
                    <div class="state-card">Loading quiz...</div>
                  } @else if (assessmentDetail(); as qData) {
                    <div class="work-stage-head">
                      <span class="module-badge">Timed Quiz</span>
                      @if (quizStarted() && !assessmentResult()) {
                        <span class="timer-pill">
                          <i class="pi pi-clock" aria-hidden="true"></i>
                          {{ formattedTimer() }} Remaining
                        </span>
                      }
                    </div>

                    <h1 class="work-stage-title">{{ qData.assessment.title }}</h1>
                    <p class="work-stage-meta">
                      {{ data.course.title }}
                      &bull; {{ qData.questions.length }} Questions
                      &bull; {{ qData.assessment.timeLimitMinutes }} min
                      &bull; Passing Score: {{ qData.assessment.passingScore }}%
                    </p>

                    @if (assessmentResult(); as result) {
                      <div class="quiz-result-box" [class.is-pass]="result.passed">
                        <div class="qr-score">
                          <strong>{{ result.attempt.score }} / {{ result.attempt.maxScore }}</strong>
                          <span>{{ result.percentage }}%</span>
                        </div>
                        <div class="qr-meta">
                          <h4>
                            {{
                              result.passed
                                ? 'Quiz Passed!'
                                : result.attempt.status === 'submitted'
                                  ? 'Submitted for Review'
                                  : 'Keep Practicing'
                            }}
                          </h4>
                          <p>Passing score is {{ result.passingScore }}%.</p>
                        </div>
                        <button
                          type="button"
                          class="btn-outline"
                          (click)="startQuiz(qData.assessment.timeLimitMinutes)"
                        >
                          Retake Quiz
                        </button>
                      </div>
                    } @else if (!quizStarted()) {
                      <div class="instructions-box">
                        <h3>Quiz Instructions</h3>
                        <p>{{ qData.assessment.description || 'Answer all questions before the timer ends. Multiple-choice and true/false questions are graded immediately on submit.' }}</p>
                      </div>

                      <button
                        type="button"
                        class="btn-primary"
                        [disabled]="qData.questions.length === 0"
                        (click)="startQuiz(qData.assessment.timeLimitMinutes)"
                      >
                        <i class="pi pi-play" aria-hidden="true"></i>
                        Start Quiz ({{ qData.assessment.timeLimitMinutes }} min)
                      </button>
                    } @else {
                      @if (activeQuestion(); as question) {
                        <div class="quiz-question-box">
                          <div class="qq-head">
                            <span>Question {{ currentQuestionIndex() + 1 }} of {{ qData.questions.length }}</span>
                            <span>{{ question.points }} pts</span>
                          </div>
                          <h3>{{ question.prompt }}</h3>

                          @if (question.questionType === 'short_answer') {
                            <textarea
                              rows="3"
                              class="short-answer-input"
                              [value]="answerFor(question.id)"
                              (input)="setAnswer(question.id, $any($event.target).value)"
                              placeholder="Type your answer..."
                            ></textarea>
                          } @else {
                            <div class="options-stack">
                              @for (opt of quizOptions(question); track opt; let idx = $index) {
                                <button
                                  type="button"
                                  class="option-btn"
                                  [class.is-selected]="answerFor(question.id) === opt"
                                  (click)="setAnswer(question.id, opt)"
                                >
                                  <span class="opt-letter">{{ optionLetter(idx) }}</span>
                                  <span>{{ opt }}</span>
                                </button>
                              }
                            </div>
                          }

                          @if (assessmentError()) {
                            <div class="inline-alert is-error" role="alert">{{ assessmentError() }}</div>
                          }

                          <div class="quiz-nav-row">
                            <button
                              type="button"
                              class="btn-outline"
                              [disabled]="currentQuestionIndex() === 0"
                              (click)="prevQuestion()"
                            >
                              Previous
                            </button>
                            @if (currentQuestionIndex() < qData.questions.length - 1) {
                              <button type="button" class="btn-primary" (click)="nextQuestion()">
                                Next Question
                              </button>
                            } @else {
                              <button
                                type="button"
                                class="btn-primary"
                                [disabled]="assessmentSubmitting()"
                                (click)="submitAssessment(qData.assessment.id)"
                              >
                                {{ assessmentSubmitting() ? 'Submitting...' : 'Submit Quiz' }}
                              </button>
                            }
                          </div>
                        </div>
                      }
                    }

                    @if (qData.attempts.length > 0) {
                      <div class="attempts-box">
                        <h4>Previous Attempts ({{ qData.attempts.length }})</h4>
                        <div class="attempts-list">
                          @for (att of qData.attempts; track att.id) {
                            <div class="attempt-row">
                              <span>Attempt #{{ att.id }} &bull; {{ att.submittedAt | date: 'medium' }}</span>
                              <strong>
                                {{ att.score !== null ? att.score + ' / ' + att.maxScore : 'Pending' }}
                              </strong>
                            </div>
                          }
                        </div>
                      </div>
                    }
                  }
                </div>
              } @else if (activeLesson(); as lesson) {
                <!-- Media Stage -->
                <div class="player-card card-surface">
                  <div class="player-top-bar">
                    <span class="module-badge">
                      {{ activeModuleLabel() }} &bull; {{ lesson.materialType }}
                    </span>
                    <span class="duration-badge">
                      <i class="pi pi-clock" aria-hidden="true"></i>
                      {{ lesson.durationMinutes }} min
                    </span>
                  </div>

                  @if (lesson.materialType === 'video' && isDirectVideo(lesson.mediaUrl) && !videoError()) {
                    <video
                      class="video-element"
                      controls
                      [src]="lesson.mediaUrl"
                      (error)="videoError.set(true)"
                    ></video>
                  } @else {
                    <div class="stage-placeholder">
                      <div class="stage-icon">
                        <i class="pi" [class]="materialIcon(lesson.materialType)" aria-hidden="true"></i>
                      </div>
                      <h2>{{ lesson.title }}</h2>
                      <p>
                        {{
                          lesson.materialType === 'reading'
                            ? 'Reading material — review the full notes and attachments below.'
                            : 'Interactive lesson stage — track progress and download resources below.'
                        }}
                      </p>
                      @if (lesson.mediaUrl) {
                        <a
                          [href]="lesson.mediaUrl"
                          target="_blank"
                          rel="noopener noreferrer"
                          class="btn-primary stage-link"
                        >
                          <i class="pi pi-external-link" aria-hidden="true"></i>
                          Open External Resource
                        </a>
                      }
                    </div>
                  }
                </div>

                <!-- Lesson Action Header -->
                <div class="lesson-action-bar card-surface">
                  <div class="lesson-meta-block">
                    <h1>{{ lesson.title }}</h1>
                    <p>
                      Instructor: <strong>{{ data.course.instructorName }}</strong>
                      @if (data.course.categoryName) {
                        &bull; {{ data.course.categoryName }}
                      }
                    </p>
                  </div>

                  <div class="lesson-actions">
                    <button
                      type="button"
                      class="complete-btn"
                      [class.is-completed]="lesson.completed"
                      [disabled]="toggleLoading()"
                      (click)="toggleComplete(lesson)"
                    >
                      <i
                        class="pi"
                        [class.pi-check-circle]="lesson.completed"
                        [class.pi-circle]="!lesson.completed"
                        aria-hidden="true"
                      ></i>
                      {{ lesson.completed ? 'Completed ✓' : 'Mark Complete' }}
                    </button>

                    @if (hasNextLesson()) {
                      <button type="button" class="btn-primary next-btn" (click)="goToNextLesson()">
                        Next Lesson &rarr;
                      </button>
                    }
                  </div>
                </div>
              } @else {
                <div class="state-card card-surface">
                  <h3>No lessons available yet</h3>
                  <p>Check back soon or review your course assignments and assessments.</p>
                </div>
              }

              <!-- Lesson Content Tabs -->
              @if (activeLesson(); as lesson) {
                <div class="content-tabs card-surface">
                  <div class="tabs-bar" role="tablist" aria-label="Lesson materials tabs">
                    <button
                      type="button"
                      class="tab-btn"
                      [class.is-active]="activeTab() === 'overview'"
                      (click)="activeTab.set('overview')"
                    >
                      Overview &amp; Readings
                    </button>
                    <button
                      type="button"
                      class="tab-btn"
                      [class.is-active]="activeTab() === 'materials'"
                      (click)="activeTab.set('materials')"
                    >
                      Downloadable Materials ({{ lesson.attachments.length }})
                    </button>
                    <button
                      type="button"
                      class="tab-btn"
                      [class.is-active]="activeTab() === 'work'"
                      (click)="activeTab.set('work')"
                    >
                      Assignments &amp; Quizzes
                    </button>
                    <button
                      type="button"
                      class="tab-btn"
                      [class.is-active]="activeTab() === 'qa'"
                      (click)="activeTab.set('qa')"
                    >
                      Q&amp;A Discussion ({{ discussions().length }})
                    </button>
                  </div>

                  <div class="tab-panel">
                    @if (activeTab() === 'overview') {
                      <div class="reading-panel">
                        <h3>Lesson Reading &amp; Key Concepts</h3>
                        <p class="reading-body">
                          {{ lesson.content || data.course.description || 'Review the lesson media above and download attached materials for practice.' }}
                        </p>
                      </div>
                    } @else if (activeTab() === 'materials') {
                      <div class="materials-panel">
                        <h3>Course Materials &amp; Attachments</h3>
                        @if (lesson.attachments.length === 0) {
                          <p class="muted-text">No downloadable attachments for this lesson.</p>
                        } @else {
                          <div class="attachment-list">
                            @for (att of lesson.attachments; track att.id) {
                              <div class="attachment-row">
                                <div class="att-info">
                                  <span class="att-icon"><i class="pi pi-file" aria-hidden="true"></i></span>
                                  <div>
                                    <strong>{{ att.fileName }}</strong>
                                    <span>{{ formatFileSize(att.fileSizeBytes) }} &bull; {{ att.mimeType }}</span>
                                  </div>
                                </div>
                                <a
                                  [href]="att.fileUrl"
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  download
                                  class="btn-outline att-dl-btn"
                                >
                                  <i class="pi pi-download" aria-hidden="true"></i>
                                  Download
                                </a>
                              </div>
                            }
                          </div>
                        }
                      </div>
                    } @else if (activeTab() === 'work') {
                      <div class="work-panel">
                        <h3>Assignments &amp; Assessments</h3>
                        @if (data.assignments.length === 0 && data.assessments.length === 0) {
                          <p class="muted-text">No assignments or quizzes assigned to this course yet.</p>
                        } @else {
                          <div class="work-cards">
                            @for (a of data.assignments; track a.id) {
                              <div class="work-item-row">
                                <div>
                                  <span class="work-kind">Assignment</span>
                                  <strong>{{ a.title }}</strong>
                                  <span class="work-sub">
                                    Max {{ a.maxPoints }} pts
                                    @if (a.dueDate) {
                                      &bull; Due {{ a.dueDate | date: 'mediumDate' }}
                                    }
                                    @if (a.submissionScore !== null) {
                                      &bull; Score: {{ a.submissionScore }}/{{ a.maxPoints }}
                                    }
                                  </span>
                                </div>
                                <a
                                  routerLink="/students/work"
                                  [queryParams]="{ assignmentId: a.id }"
                                  class="btn-primary work-open-btn"
                                >
                                  {{ a.submissionId ? 'View Submission' : 'Submit Assignment' }}
                                </a>
                              </div>
                            }
                            @for (q of data.assessments; track q.id) {
                              <div class="work-item-row">
                                <div>
                                  <span class="work-kind is-quiz">Assessment Quiz</span>
                                  <strong>{{ q.title }}</strong>
                                  <span class="work-sub">
                                    {{ q.timeLimitMinutes }} min &bull; Passing {{ q.passingScore }}%
                                    @if (q.latestScore !== null && q.latestMaxScore !== null) {
                                      &bull; Latest: {{ q.latestScore }}/{{ q.latestMaxScore }}
                                    }
                                  </span>
                                </div>
                                <a
                                  routerLink="/students/work"
                                  [queryParams]="{ assessmentId: q.id }"
                                  class="btn-primary work-open-btn"
                                >
                                  {{ q.latestStatus ? 'Retake / Results' : 'Take Quiz' }}
                                </a>
                              </div>
                            }
                          </div>
                        }
                      </div>
                    } @else {
                      <div class="qa-panel">
                        <h3>Lesson Q&amp;A Discussion</h3>

                        @if (discussions().length === 0) {
                          <p class="muted-text">No questions for this lesson yet. Ask the first one below!</p>
                        } @else {
                          <div class="qa-list">
                            @for (item of discussions(); track item.id) {
                              <article class="qa-item">
                                <div class="qa-head">
                                  <div>
                                    <strong>{{ item.userName }}</strong>
                                    <span class="qa-role">{{ item.userRole }}</span>
                                  </div>
                                  <div class="qa-meta-actions">
                                    <span class="qa-date">{{ item.createdAt | date: 'mediumDate' }}</span>
                                    @if (canModifyComment(item)) {
                                      <button
                                        type="button"
                                        class="qa-action-btn"
                                        aria-label="Edit comment"
                                        (click)="startEditComment(item)"
                                      >
                                        <i class="pi pi-pencil"></i>
                                      </button>
                                      <button
                                        type="button"
                                        class="qa-action-btn is-danger"
                                        aria-label="Delete comment"
                                        (click)="deleteComment(data.course.id, item.id)"
                                      >
                                        <i class="pi pi-trash"></i>
                                      </button>
                                    }
                                  </div>
                                </div>
                                @if (editingCommentId() === item.id) {
                                  <div class="qa-edit-box">
                                    <textarea
                                      rows="3"
                                      [formControl]="editCommentControl"
                                      aria-label="Edit comment"
                                    ></textarea>
                                    <div class="qa-edit-actions">
                                      <button
                                        type="button"
                                        class="btn-primary btn-sm"
                                        [disabled]="discussionLoading()"
                                        (click)="saveEditComment(data.course.id, item.id)"
                                      >
                                        Save
                                      </button>
                                      <button
                                        type="button"
                                        class="btn-outline btn-sm"
                                        (click)="cancelEditComment()"
                                      >
                                        Cancel
                                      </button>
                                    </div>
                                  </div>
                                } @else {
                                  <p>{{ item.content }}</p>
                                }
                              </article>
                            }
                          </div>
                        }

                        <form [formGroup]="qaForm" (ngSubmit)="submitQuestion(data.course.id, lesson.id)" class="qa-form" novalidate>
                          <textarea
                            rows="3"
                            formControlName="content"
                            placeholder="Ask a question about this lesson..."
                            [class.is-invalid]="isInvalid(qaForm.controls.content)"
                          ></textarea>
                          @if (isInvalid(qaForm.controls.content)) {
                            <span class="field-error">Please type your question first.</span>
                          }
                          @if (discussionError()) {
                            <span class="field-error">{{ discussionError() }}</span>
                          }
                          <button type="submit" class="btn-primary" [disabled]="discussionLoading()">
                            {{ discussionLoading() ? 'Posting...' : 'Post Question' }}
                          </button>
                        </form>
                      </div>
                    }
                  </div>
                </div>
              }
            </div>

            <!-- Curriculum Sidebar -->
            <aside class="workspace-sidebar">
              <!-- Course Progress -->
              <div class="sidebar-card card-surface">
                <div class="progress-head">
                  <h3>Course Progress</h3>
                  <span class="progress-pct" [class.is-done]="data.enrollment.progress === 100">
                    {{ data.enrollment.progress }}%
                  </span>
                </div>
                <p class="progress-sub">
                  {{ data.enrollment.completedLessons }} of {{ data.enrollment.totalLessons }} Lessons Completed
                </p>
                <p-progressbar
                  [value]="data.enrollment.progress"
                  [showValue]="false"
                  [styleClass]="data.enrollment.progress === 100 ? 'is-complete' : ''"
                />
              </div>

              <!-- Course Curriculum Accordion -->
              <div class="sidebar-card card-surface">
                <h3 class="sidebar-title">Course Curriculum</h3>

                <div class="module-list">
                  @for (mod of data.modules; track mod.id) {
                    <div class="mod-box">
                      <button
                        type="button"
                        class="mod-header"
                        [attr.aria-expanded]="isModuleOpen(mod.id)"
                        (click)="toggleModule(mod.id)"
                      >
                        <span class="mod-title">
                          <i
                            class="pi"
                            [class.pi-angle-down]="isModuleOpen(mod.id)"
                            [class.pi-angle-right]="!isModuleOpen(mod.id)"
                            aria-hidden="true"
                          ></i>
                          {{ mod.title }}
                        </span>
                        <span class="mod-count">
                          {{ completedCount(mod.lessons) }}/{{ mod.lessons.length }}
                        </span>
                      </button>

                      @if (isModuleOpen(mod.id)) {
                        <div class="mod-lessons">
                          @for (lesson of mod.lessons; track lesson.id) {
                            <button
                              type="button"
                              class="curr-lesson-btn"
                              [class.is-active]="activeLesson()?.id === lesson.id"
                              (click)="selectLesson(lesson)"
                            >
                              <div class="cl-left">
                                <span
                                  class="cl-status-dot"
                                  [class.is-done]="lesson.completed"
                                  [class.is-playing]="activeLesson()?.id === lesson.id && !lesson.completed"
                                >
                                  @if (lesson.completed) {
                                    <i class="pi pi-check" aria-hidden="true"></i>
                                  } @else if (activeLesson()?.id === lesson.id) {
                                    <i class="pi pi-play" aria-hidden="true"></i>
                                  }
                                </span>
                                <div class="cl-text">
                                  <strong>{{ lesson.title }}</strong>
                                  <span>{{ lesson.materialType }} &bull; {{ lesson.durationMinutes }} min</span>
                                </div>
                              </div>
                              <p-tag
                                [value]="
                                  lesson.completed
                                    ? 'Done'
                                    : activeLesson()?.id === lesson.id
                                      ? 'Playing'
                                      : 'Pending'
                                "
                                [severity]="
                                  lesson.completed
                                    ? 'success'
                                    : activeLesson()?.id === lesson.id
                                      ? 'warn'
                                      : 'secondary'
                                "
                              />
                            </button>
                          }

                          @for (a of assignmentsForModule(mod.id); track a.id) {
                            <button
                              type="button"
                              class="curr-lesson-btn"
                              [class.is-active]="activeView() === 'assignment' && selectedAssignmentId() === a.id"
                              (click)="selectAssignment(a.id)"
                            >
                              <div class="cl-left">
                                <span class="cl-status-dot" [class.is-done]="a.submissionStatus === 'graded'">
                                  <i class="pi pi-file-edit" aria-hidden="true"></i>
                                </span>
                                <div class="cl-text">
                                  <strong>{{ a.title }}</strong>
                                  <span>Assignment &bull; {{ a.maxPoints }} pts</span>
                                </div>
                              </div>
                              <p-tag
                                [value]="
                                  a.submissionStatus === 'graded' && a.submissionScore !== null
                                    ? a.submissionScore + '/' + a.maxPoints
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
                            </button>
                          }

                          @for (q of assessmentsForModule(mod.id); track q.id) {
                            <button
                              type="button"
                              class="curr-lesson-btn"
                              [class.is-active]="activeView() === 'assessment' && selectedAssessmentId() === q.id"
                              (click)="selectAssessment(q.id)"
                            >
                              <div class="cl-left">
                                <span class="cl-status-dot" [class.is-done]="q.latestStatus === 'graded'">
                                  <i class="pi pi-check-square" aria-hidden="true"></i>
                                </span>
                                <div class="cl-text">
                                  <strong>{{ q.title }}</strong>
                                  <span>Quiz &bull; {{ q.timeLimitMinutes }} min</span>
                                </div>
                              </div>
                              <p-tag
                                [value]="
                                  q.latestStatus === 'graded' && q.latestScore !== null
                                    ? q.latestScore + '/' + (q.latestMaxScore ?? 100)
                                    : 'Quiz'
                                "
                                [severity]="q.latestStatus === 'graded' ? 'success' : 'secondary'"
                              />
                            </button>
                          }
                        </div>
                      }
                    </div>
                  }

                  @if (data.ungroupedLessons.length > 0) {
                    <div class="mod-box">
                      <div class="mod-header static">
                        <span class="mod-title">Additional Lessons</span>
                        <span class="mod-count">
                          {{ completedCount(data.ungroupedLessons) }}/{{ data.ungroupedLessons.length }}
                        </span>
                      </div>
                      <div class="mod-lessons">
                        @for (lesson of data.ungroupedLessons; track lesson.id) {
                          <button
                            type="button"
                            class="curr-lesson-btn"
                            [class.is-active]="activeLesson()?.id === lesson.id"
                            (click)="selectLesson(lesson)"
                          >
                            <div class="cl-left">
                              <span class="cl-status-dot" [class.is-done]="lesson.completed">
                                @if (lesson.completed) {
                                  <i class="pi pi-check" aria-hidden="true"></i>
                                }
                              </span>
                              <div class="cl-text">
                                <strong>{{ lesson.title }}</strong>
                                <span>{{ lesson.materialType }} &bull; {{ lesson.durationMinutes }} min</span>
                              </div>
                            </div>
                            <span class="cl-badge" [class.is-done]="lesson.completed">
                              {{ lesson.completed ? 'Done' : activeLesson()?.id === lesson.id ? 'Playing' : 'Pending' }}
                            </span>
                          </button>
                        }
                      </div>
                    </div>
                  }
                </div>

                @if (ungroupedAssignments().length > 0 || ungroupedAssessments().length > 0) {
                  <div class="quick-work-list">
                    <h4>Additional Coursework</h4>
                    @for (a of ungroupedAssignments(); track a.id) {
                      <button
                        type="button"
                        class="work-jump-link"
                        [class.is-active]="activeView() === 'assignment' && selectedAssignmentId() === a.id"
                        (click)="selectAssignment(a.id)"
                      >
                        <div>
                          <strong>{{ a.title }}</strong>
                          <span>Assignment &bull; {{ a.maxPoints }} pts</span>
                        </div>
                        <span class="work-pill" [class.is-done]="a.submissionStatus === 'graded'">
                          {{ a.submissionStatus ?? 'Pending' }}
                        </span>
                      </button>
                    }
                    @for (q of ungroupedAssessments(); track q.id) {
                      <button
                        type="button"
                        class="work-jump-link"
                        [class.is-active]="activeView() === 'assessment' && selectedAssessmentId() === q.id"
                        (click)="selectAssessment(q.id)"
                      >
                        <div>
                          <strong>{{ q.title }}</strong>
                          <span>Quiz &bull; {{ q.timeLimitMinutes }} min</span>
                        </div>
                        <span class="work-pill" [class.is-done]="q.latestStatus === 'graded'">
                          {{ q.latestStatus ?? 'Start' }}
                        </span>
                      </button>
                    }
                  </div>
                }
              </div>
            </aside>
          </div>
        }
      </div>
    </section>
  `,
  styles: `
    .learning-section {
      padding: 40px 0 60px;
    }

    .state-card {
      padding: 40px 28px;
      text-align: center;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 14px;
      color: var(--dark-gray);
    }

    .state-actions {
      display: flex;
      gap: 12px;
      flex-wrap: wrap;
      justify-content: center;
    }

    .workspace-grid {
      display: grid;
      grid-template-columns: minmax(0, 1fr) 400px;
      gap: 30px;
      align-items: start;
    }

    .workspace-main {
      display: flex;
      flex-direction: column;
      gap: 24px;
    }

    .player-card {
      overflow: hidden;
      background: #141414;
      color: var(--white);
      border-color: #242424;
    }

    .player-top-bar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 14px 20px;
      background: #1d1d1d;
      border-bottom: 1px solid #2b2b2b;
      font-size: 14px;
    }

    .module-badge {
      padding: 4px 12px;
      border-radius: 16px;
      background: var(--primary);
      color: var(--white);
      font-weight: 500;
      text-transform: capitalize;
    }

    .duration-badge {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      color: var(--light-grey);
    }

    .video-element {
      width: 100%;
      aspect-ratio: 16 / 9;
      display: block;
      background: #000000;
    }

    .stage-placeholder {
      min-height: 360px;
      padding: 40px 28px;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      text-align: center;
      gap: 14px;
      background: radial-gradient(circle at top right, rgba(255, 120, 45, 0.16), transparent 60%), #141414;
    }

    .stage-icon {
      width: 68px;
      height: 68px;
      border-radius: 50%;
      background: rgba(255, 120, 45, 0.18);
      color: var(--primary);
      display: inline-flex;
      align-items: center;
      justify-content: center;
      font-size: 28px;
    }

    .stage-placeholder h2 {
      color: var(--white);
      font-size: 24px;
    }

    .stage-placeholder p {
      color: var(--grey);
      font-size: 16px;
      max-width: 520px;
    }

    .stage-link {
      margin-top: 6px;
    }

    .lesson-action-bar {
      padding: 22px 24px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 18px;
      flex-wrap: wrap;
    }

    .lesson-meta-block h1 {
      font-size: 26px;
    }

    .lesson-meta-block p {
      margin-top: 6px;
      font-size: 15px;
      color: var(--dark-gray);
    }

    .lesson-meta-block strong {
      color: var(--black);
      font-weight: 500;
    }

    .lesson-actions {
      display: flex;
      align-items: center;
      gap: 12px;
      flex-wrap: wrap;
    }

    .complete-btn {
      height: 46px;
      padding: 0 20px;
      border-radius: 24px;
      border: 2px solid var(--grey);
      background: var(--white);
      color: var(--black);
      font-size: 16px;
      font-weight: 500;
      display: inline-flex;
      align-items: center;
      gap: 8px;
      cursor: pointer;
      transition: all 0.2s ease;
    }

    .complete-btn:hover:not(:disabled) {
      border-color: var(--green);
      color: var(--green);
    }

    .complete-btn.is-completed {
      border-color: var(--green);
      background: #f0fbe9;
      color: #2c6d0d;
    }

    .next-btn {
      height: 46px;
      padding: 0 22px;
      font-size: 16px;
    }

    .workspace-sidebar {
      display: flex;
      flex-direction: column;
      gap: 20px;
      position: sticky;
      top: 92px;
    }

    .sidebar-card {
      padding: 22px;
      display: flex;
      flex-direction: column;
      gap: 14px;
    }

    .progress-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
    }

    .progress-head h3,
    .sidebar-title {
      font-size: 20px;
    }

    .progress-pct {
      font-family: var(--font-heading);
      font-size: 20px;
      font-weight: 700;
      color: var(--primary);
    }

    .progress-pct.is-done {
      color: var(--green);
    }

    .progress-sub {
      font-size: 14px;
      color: var(--dark-gray);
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

    .module-list {
      display: flex;
      flex-direction: column;
      gap: 12px;
    }

    .mod-box {
      border: 1px solid var(--light-grey);
      border-radius: 12px;
      overflow: hidden;
    }

    .mod-header {
      width: 100%;
      padding: 12px 14px;
      border: none;
      background: var(--white-grey);
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      font-size: 15px;
      font-weight: 600;
      color: var(--black);
      cursor: pointer;
      text-align: left;
    }

    .mod-header.static {
      cursor: default;
    }

    .mod-title {
      display: inline-flex;
      align-items: center;
      gap: 8px;
    }

    .mod-count {
      font-size: 13px;
      color: var(--dark-gray);
      white-space: nowrap;
    }

    .mod-lessons {
      display: flex;
      flex-direction: column;
    }

    .curr-lesson-btn {
      width: 100%;
      padding: 12px 14px;
      border: none;
      border-top: 1px solid var(--white-grey);
      background: var(--white);
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      text-align: left;
      cursor: pointer;
      transition: background-color 0.15s ease;
    }

    .curr-lesson-btn:hover {
      background: #fff9f5;
    }

    .curr-lesson-btn.is-active {
      background: #fff2ea;
    }

    .cl-left {
      display: flex;
      align-items: center;
      gap: 10px;
      min-width: 0;
    }

    .cl-status-dot {
      width: 24px;
      height: 24px;
      border-radius: 50%;
      border: 1px solid var(--light-grey);
      background: var(--white);
      color: var(--grey);
      display: inline-flex;
      align-items: center;
      justify-content: center;
      font-size: 11px;
      flex-shrink: 0;
    }

    .cl-status-dot.is-done {
      border-color: var(--green);
      background: var(--green);
      color: var(--white);
    }

    .cl-status-dot.is-playing {
      border-color: var(--primary);
      background: var(--primary);
      color: var(--white);
    }

    .cl-text {
      display: flex;
      flex-direction: column;
      gap: 2px;
      min-width: 0;
    }

    .cl-text strong {
      font-size: 14px;
      color: var(--black);
      font-weight: 500;
    }

    .cl-text span {
      font-size: 12px;
      color: var(--dark-gray);
      text-transform: capitalize;
    }

    .cl-badge {
      padding: 3px 9px;
      border-radius: 12px;
      background: var(--white-grey);
      color: var(--dark-gray);
      font-size: 12px;
      font-weight: 500;
      flex-shrink: 0;
    }

    .cl-badge.is-done {
      background: #f0fbe9;
      color: #2c6d0d;
    }

    .cl-badge.is-playing {
      background: var(--primary);
      color: var(--white);
    }

    .quick-work-list {
      border-top: 1px solid var(--light-grey);
      padding-top: 14px;
      display: flex;
      flex-direction: column;
      gap: 10px;
    }

    .quick-work-list h4 {
      font-size: 16px;
    }

    .work-jump-link {
      padding: 10px 12px;
      border: 1px solid var(--light-grey);
      border-radius: 10px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      transition: border-color 0.2s ease;
    }

    .work-jump-link:hover {
      border-color: var(--primary);
    }

    .work-jump-link strong {
      display: block;
      font-size: 14px;
      color: var(--black);
    }

    .work-jump-link span {
      font-size: 12px;
      color: var(--dark-gray);
    }

    .work-pill {
      padding: 3px 10px;
      border-radius: 12px;
      background: #fff2ea;
      color: var(--primary);
      font-size: 12px;
      font-weight: 500;
      text-transform: capitalize;
      white-space: nowrap;
    }

    .work-pill.is-done {
      background: #f0fbe9;
      color: #2c6d0d;
    }

    .content-tabs {
      overflow: hidden;
    }

    .tabs-bar {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      border-bottom: 1px solid var(--light-grey);
    }

    .tab-btn {
      padding: 16px 10px;
      border: none;
      border-right: 1px solid var(--light-grey);
      background: var(--white);
      font-family: var(--font-heading);
      font-size: 15px;
      font-weight: 600;
      color: var(--black);
      cursor: pointer;
      transition: background-color 0.2s ease, color 0.2s ease;
    }

    .tab-btn:last-child {
      border-right: none;
    }

    .tab-btn.is-active {
      background: var(--white-grey);
      color: var(--primary);
    }

    .tab-panel {
      padding: 26px;
      background: var(--white-grey);
    }

    .reading-panel,
    .materials-panel,
    .work-panel,
    .qa-panel {
      display: flex;
      flex-direction: column;
      gap: 16px;
    }

    .tab-panel h3 {
      font-size: 20px;
    }

    .reading-body,
    .muted-text {
      color: var(--dark-gray);
      font-size: 16px;
      line-height: 1.7;
      white-space: pre-line;
    }

    .attachment-list,
    .work-cards,
    .qa-list {
      display: flex;
      flex-direction: column;
      gap: 12px;
    }

    .attachment-row,
    .work-item-row,
    .qa-item {
      background: var(--white);
      border: 1px solid var(--light-grey);
      border-radius: 12px;
      padding: 16px 18px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 14px;
      flex-wrap: wrap;
    }

    .qa-item {
      flex-direction: column;
      align-items: stretch;
      gap: 8px;
    }

    .att-info {
      display: flex;
      align-items: center;
      gap: 12px;
    }

    .att-icon {
      width: 40px;
      height: 40px;
      border-radius: 10px;
      background: #fff2ea;
      color: var(--primary);
      display: inline-flex;
      align-items: center;
      justify-content: center;
    }

    .att-info strong,
    .work-item-row strong {
      display: block;
      font-size: 16px;
      color: var(--black);
    }

    .att-info span,
    .work-sub {
      display: block;
      font-size: 14px;
      color: var(--dark-gray);
    }

    .att-dl-btn,
    .work-open-btn {
      height: 40px;
      padding: 0 16px;
      font-size: 15px;
    }

    .work-kind {
      display: inline-block;
      margin-bottom: 4px;
      padding: 2px 10px;
      border-radius: 12px;
      background: #fff2ea;
      color: var(--primary);
      font-size: 12px;
      font-weight: 600;
    }

    .work-kind.is-quiz {
      background: #eef6ff;
      color: var(--blue);
    }

    .qa-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
    }

    .qa-meta-actions {
      display: inline-flex;
      align-items: center;
      gap: 8px;
    }

    .qa-action-btn {
      border: 1px solid var(--light-grey);
      background: var(--white);
      color: var(--dark-gray);
      border-radius: 6px;
      padding: 4px 8px;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      font-size: 13px;
    }

    .qa-action-btn:hover {
      border-color: var(--primary);
      color: var(--primary);
    }

    .qa-action-btn.is-danger:hover {
      border-color: var(--red);
      color: var(--red);
    }

    .qa-edit-box {
      display: flex;
      flex-direction: column;
      gap: 10px;
      margin-top: 8px;
    }

    .qa-edit-box textarea {
      width: 100%;
      padding: 10px 12px;
      border: 1px solid var(--grey);
      border-radius: 8px;
      font-family: inherit;
      font-size: 15px;
    }

    .qa-edit-actions {
      display: flex;
      gap: 8px;
    }

    .btn-sm {
      padding: 6px 14px;
      font-size: 14px;
    }

    .qa-head > div {
      display: flex;
      align-items: center;
      gap: 8px;
    }

    .qa-role {
      padding: 2px 9px;
      border-radius: 12px;
      background: var(--white-grey);
      color: var(--dark-gray);
      font-size: 12px;
      text-transform: capitalize;
    }

    .qa-date {
      font-size: 13px;
      color: var(--grey);
    }

    .qa-item p {
      color: var(--dark-gray);
      font-size: 15px;
      line-height: 1.6;
    }

    .qa-form {
      display: flex;
      flex-direction: column;
      gap: 10px;
      align-items: flex-start;
      background: var(--white);
      border: 1px solid var(--light-grey);
      border-radius: 12px;
      padding: 18px;
    }

    .qa-form textarea {
      width: 100%;
      padding: 12px 14px;
      border: 1px solid var(--grey);
      border-radius: 8px;
      font-size: 15px;
      resize: vertical;
      outline: none;
    }

    .qa-form textarea:focus {
      border-color: var(--primary);
    }

    .qa-form textarea.is-invalid {
      border-color: var(--red);
    }

    .field-error {
      color: var(--red);
      font-size: 14px;
    }

    .work-stage-card {
      padding: 28px;
      display: flex;
      flex-direction: column;
      gap: 18px;
    }

    .work-stage-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
    }

    .work-stage-title {
      font-size: 26px;
      line-height: 1.3;
    }

    .work-stage-meta {
      color: var(--dark-gray);
      font-size: 14px;
    }

    .instructions-box {
      padding: 16px 18px;
      border-radius: 12px;
      background: var(--white-grey);
      display: flex;
      flex-direction: column;
      gap: 6px;
    }

    .instructions-box p {
      color: var(--dark-gray);
      font-size: 15px;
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
      justify-content: space-between;
      gap: 12px;
      flex-wrap: wrap;
    }

    .sub-file-row {
      display: inline-flex;
      align-items: center;
      gap: 6px;
    }

    .work-upload-form {
      display: flex;
      flex-direction: column;
      gap: 14px;
      align-items: flex-start;
    }

    .work-upload-form .field-group {
      width: 100%;
      display: flex;
      flex-direction: column;
      gap: 6px;
    }

    .work-upload-form textarea,
    .short-answer-input {
      width: 100%;
      padding: 12px 14px;
      border: 1px solid var(--grey);
      border-radius: 8px;
      font-size: 15px;
      font-family: inherit;
    }

    .dropzone-box {
      width: 100%;
      padding: 28px 18px;
      border: 2px dashed var(--light-grey);
      border-radius: 12px;
      background: var(--white-grey);
      text-align: center;
      cursor: pointer;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 6px;
    }

    .dropzone-box:hover {
      border-color: var(--primary);
    }

    .drop-icon {
      font-size: 28px;
      color: var(--primary);
    }

    .hidden-file-input {
      display: none;
    }

    .selected-file-chip {
      display: inline-flex;
      align-items: center;
      gap: 12px;
      padding: 8px 14px;
      border-radius: 8px;
      background: var(--white-grey);
      border: 1px solid var(--light-grey);
      font-size: 14px;
    }

    .remove-file-btn {
      border: none;
      background: transparent;
      color: var(--red);
      cursor: pointer;
      font-weight: 600;
    }

    .inline-alert {
      width: 100%;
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

    .quiz-question-box {
      display: flex;
      flex-direction: column;
      gap: 14px;
    }

    .qq-head {
      display: flex;
      justify-content: space-between;
      font-size: 14px;
      color: var(--dark-gray);
      font-weight: 600;
    }

    .options-stack {
      display: flex;
      flex-direction: column;
      gap: 10px;
    }

    .option-btn {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 12px 16px;
      border: 1px solid var(--light-grey);
      border-radius: 10px;
      background: var(--white);
      text-align: left;
      cursor: pointer;
      font-size: 15px;
    }

    .option-btn.is-selected {
      border-color: var(--primary);
      background: #fff5ef;
      font-weight: 600;
    }

    .opt-letter {
      width: 28px;
      height: 28px;
      border-radius: 50%;
      background: var(--white-grey);
      display: inline-flex;
      align-items: center;
      justify-content: center;
      font-weight: 700;
      font-size: 13px;
    }

    .quiz-nav-row {
      display: flex;
      justify-content: space-between;
      gap: 12px;
      padding-top: 8px;
    }

    .quiz-result-box {
      padding: 18px;
      border-radius: 12px;
      border: 1px solid var(--light-grey);
      background: var(--white-grey);
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
      flex-wrap: wrap;
    }

    .quiz-result-box.is-pass {
      border-color: var(--green);
      background: #f0fbe9;
    }

    .qr-score {
      display: flex;
      flex-direction: column;
    }

    .qr-score strong {
      font-size: 24px;
    }

    .attempts-box {
      padding-top: 12px;
      border-top: 1px solid var(--light-grey);
      display: flex;
      flex-direction: column;
      gap: 8px;
    }

    .attempts-list {
      display: flex;
      flex-direction: column;
      gap: 6px;
    }

    .attempt-row {
      display: flex;
      justify-content: space-between;
      padding: 8px 12px;
      border-radius: 8px;
      background: var(--white-grey);
      font-size: 14px;
    }

    @media (max-width: 1024px) {
      .workspace-grid {
        grid-template-columns: 1fr;
      }

      .workspace-sidebar {
        position: static;
      }
    }

    @media (max-width: 700px) {
      .tabs-bar {
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }
    }
  `,
})
export class CourseLearningPage implements OnInit, OnDestroy {
  private readonly route = inject(ActivatedRoute);
  private readonly fb = inject(FormBuilder);
  private readonly studentService = inject(StudentService);
  private readonly catalog = inject(CatalogService);
  readonly auth = inject(AuthService);

  private queryAssignmentId: number | null = null;
  private queryAssessmentId: number | null = null;
  private timerHandle: ReturnType<typeof setInterval> | null = null;

  readonly courseId = signal(0);
  readonly loading = signal(true);
  readonly errorMessage = signal('');
  readonly learning = signal<CourseLearningPayload | null>(null);
  readonly activeLessonId = signal<number | null>(null);
  readonly activeTab = signal<LearningTab>('overview');
  readonly openModuleIds = signal<number[]>([]);
  readonly toggleLoading = signal(false);
  readonly videoError = signal(false);

  readonly discussions = signal<CourseDiscussion[]>([]);
  readonly discussionLoading = signal(false);
  readonly discussionError = signal('');

  readonly activeView = signal<'lesson' | 'assignment' | 'assessment'>('lesson');
  readonly selectedAssignmentId = signal<number | null>(null);
  readonly loadingAssignment = signal(false);
  readonly assignmentDetail = signal<StudentAssignmentDetail | null>(null);
  readonly selectedFile = signal<File | null>(null);
  readonly assignmentSubmitting = signal(false);
  readonly assignmentError = signal('');
  readonly assignmentSuccess = signal('');
  readonly assignmentForm = this.fb.nonNullable.group({
    submissionText: [''],
  });

  readonly selectedAssessmentId = signal<number | null>(null);
  readonly loadingAssessment = signal(false);
  readonly assessmentDetail = signal<StudentAssessmentDetail | null>(null);
  readonly quizStarted = signal(false);
  readonly currentQuestionIndex = signal(0);
  readonly answersMap = signal<Record<string, string>>({});
  readonly assessmentSubmitting = signal(false);
  readonly assessmentError = signal('');
  readonly assessmentResult = signal<AssessmentSubmitResult | null>(null);
  readonly remainingSeconds = signal(0);

  readonly activeQuestion = computed(() => {
    const detail = this.assessmentDetail();
    if (!detail || detail.questions.length === 0) return null;
    return detail.questions[this.currentQuestionIndex()] ?? detail.questions[0];
  });

  readonly formattedTimer = computed(() => {
    const total = this.remainingSeconds();
    const mins = Math.floor(total / 60);
    const secs = total % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  });

  readonly ungroupedAssignments = computed(() => {
    const data = this.learning();
    if (!data) return [];
    const modIds = new Set(data.modules.map((m) => m.id));
    return data.assignments.filter((a) => !a.moduleId || !modIds.has(a.moduleId));
  });

  readonly ungroupedAssessments = computed(() => {
    const data = this.learning();
    if (!data) return [];
    const modIds = new Set(data.modules.map((m) => m.id));
    return data.assessments.filter((q) => !q.moduleId || !modIds.has(q.moduleId));
  });
  readonly editingCommentId = signal<number | null>(null);
  readonly editCommentControl = this.fb.nonNullable.control('', [
    Validators.required,
    Validators.minLength(2),
  ]);

  readonly qaForm = this.fb.nonNullable.group({
    content: ['', [Validators.required, Validators.minLength(2)]],
  });

  readonly flatLessons = computed<LearningLesson[]>(() => {
    const data = this.learning();
    if (!data) return [];
    return [...data.modules.flatMap((m) => m.lessons), ...data.ungroupedLessons];
  });

  readonly activeLesson = computed<LearningLesson | null>(() => {
    const lessons = this.flatLessons();
    if (lessons.length === 0) return null;
    const id = this.activeLessonId();
    return lessons.find((l) => l.id === id) ?? lessons[0];
  });

  readonly activeModuleLabel = computed(() => {
    const data = this.learning();
    const lesson = this.activeLesson();
    if (!data || !lesson) return 'Lesson';
    const mod = data.modules.find((m) => m.id === lesson.moduleId);
    return mod ? mod.title : 'Course Lesson';
  });

  readonly hasNextLesson = computed(() => {
    const lessons = this.flatLessons();
    const curr = this.activeLesson();
    if (!curr || lessons.length < 2) return false;
    const idx = lessons.findIndex((l) => l.id === curr.id);
    return idx >= 0 && idx < lessons.length - 1;
  });

  ngOnInit(): void {
    const qp = this.route.snapshot.queryParamMap;
    const aId = Number(qp.get('assignmentId'));
    const qId = Number(qp.get('assessmentId'));
    this.queryAssignmentId = Number.isInteger(aId) && aId > 0 ? aId : null;
    this.queryAssessmentId = Number.isInteger(qId) && qId > 0 ? qId : null;

    this.route.paramMap.subscribe((params) => {
      const id = Number(params.get('courseId'));
      this.courseId.set(id);
      if (!this.auth.isAuthenticated() || this.auth.user()?.role === 'instructor') {
        this.loading.set(false);
        return;
      }
      if (!Number.isInteger(id) || id <= 0) {
        this.loading.set(false);
        this.errorMessage.set('Invalid course identifier.');
        return;
      }
      this.loadLearning(id);
    });
  }

  ngOnDestroy(): void {
    this.stopTimer();
  }

  assignmentsForModule(moduleId: number) {
    return (this.learning()?.assignments ?? []).filter((a) => a.moduleId === moduleId);
  }

  assessmentsForModule(moduleId: number) {
    return (this.learning()?.assessments ?? []).filter((q) => q.moduleId === moduleId);
  }

  selectLesson(lesson: LearningLesson): void {
    this.stopTimer();
    this.activeView.set('lesson');
    this.videoError.set(false);
    this.activeLessonId.set(lesson.id);
    this.loadLessonDiscussions(this.courseId(), lesson.id);
  }

  selectAssignment(assignmentId: number): void {
    this.stopTimer();
    this.activeView.set('assignment');
    this.selectedAssignmentId.set(assignmentId);
    this.loadingAssignment.set(true);
    this.assignmentError.set('');
    this.assignmentSuccess.set('');
    this.selectedFile.set(null);
    this.studentService.getAssignmentDetail(assignmentId).subscribe({
      next: (res) => {
        this.assignmentDetail.set(res);
        this.assignmentForm.patchValue({ submissionText: res.submission?.submissionText ?? '' });
        this.loadingAssignment.set(false);
      },
      error: () => {
        this.loadingAssignment.set(false);
      },
    });
  }

  selectAssessment(assessmentId: number): void {
    this.stopTimer();
    this.activeView.set('assessment');
    this.selectedAssessmentId.set(assessmentId);
    this.loadingAssessment.set(true);
    this.quizStarted.set(false);
    this.assessmentResult.set(null);
    this.assessmentError.set('');
    this.currentQuestionIndex.set(0);
    this.answersMap.set({});
    this.studentService.getAssessmentDetail(assessmentId).subscribe({
      next: (res) => {
        this.assessmentDetail.set(res);
        this.loadingAssessment.set(false);
      },
      error: () => {
        this.loadingAssessment.set(false);
      },
    });
  }

  onFilesDropped(files: File[]): void {
    if (files.length === 0) return;
    this.selectedFile.set(files[0]);
    this.assignmentError.set('');
  }

  onFileRejected(message: string): void {
    this.assignmentError.set(message);
  }

  onFileSelected(event: Event, allowedFileTypes: string): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (file) {
      const allowed = allowedFileTypes
        .split(',')
        .map((e) => e.trim().toLowerCase().replace(/^\./, ''))
        .filter(Boolean);
      const ext = file.name.includes('.') ? file.name.split('.').pop()?.trim().toLowerCase() ?? '' : '';
      if (allowed.length > 0 && (!ext || !allowed.includes(ext))) {
        this.onFileRejected(`File type ".${ext || 'unknown'}" is not allowed.`);
      } else {
        this.selectedFile.set(file);
        this.assignmentError.set('');
      }
    }
    input.value = '';
  }

  clearSelectedFile(): void {
    this.selectedFile.set(null);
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
    if (notes) formData.append('submissionText', notes);
    if (file) formData.append('file', file);

    this.assignmentSubmitting.set(true);
    this.studentService.submitAssignment(assignmentId, formData).subscribe({
      next: (res) => {
        this.assignmentSubmitting.set(false);
        this.assignmentSuccess.set('Assignment submitted successfully!');
        this.selectedFile.set(null);
        this.assignmentDetail.update((curr) =>
          curr ? { ...curr, submission: res.submission } : curr,
        );
        this.learning.update((curr) =>
          curr
            ? {
                ...curr,
                assignments: curr.assignments.map((a) =>
                  a.id === assignmentId
                    ? { ...a, submissionId: res.submission.id, submissionStatus: res.submission.status }
                    : a,
                ),
              }
            : curr,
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

  startQuiz(minutes: number): void {
    this.assessmentResult.set(null);
    this.assessmentError.set('');
    this.answersMap.set({});
    this.currentQuestionIndex.set(0);
    this.quizStarted.set(true);
    this.startTimer(minutes);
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
          err?.error?.error?.message ?? 'Could not submit quiz. Please try again.',
        );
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
          const detail = this.assessmentDetail();
          if (detail && !this.assessmentResult() && !this.assessmentSubmitting()) {
            this.submitAssessment(detail.assessment.id);
          }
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

  isModuleOpen(moduleId: number): boolean {
    return this.openModuleIds().includes(moduleId);
  }

  toggleModule(moduleId: number): void {
    this.openModuleIds.update((ids) =>
      ids.includes(moduleId) ? ids.filter((id) => id !== moduleId) : [...ids, moduleId],
    );
  }

  completedCount(lessons: LearningLesson[]): number {
    return lessons.filter((l) => l.completed).length;
  }

  goToNextLesson(): void {
    const lessons = this.flatLessons();
    const curr = this.activeLesson();
    if (!curr) return;
    const idx = lessons.findIndex((l) => l.id === curr.id);
    if (idx >= 0 && idx < lessons.length - 1) {
      this.selectLesson(lessons[idx + 1]);
    }
  }

  toggleComplete(lesson: LearningLesson): void {
    this.toggleLoading.set(true);
    const nextState = !lesson.completed;
    this.studentService.toggleLessonComplete(lesson.id, nextState).subscribe({
      next: (res) => {
        this.toggleLoading.set(false);
        this.learning.update((curr) => {
          if (!curr) return curr;
          return {
            ...curr,
            enrollment: {
              ...curr.enrollment,
              progress: res.courseProgress,
              status: res.enrollmentStatus,
              completedLessons: res.completedLessons,
              totalLessons: res.totalLessons,
            },
            modules: curr.modules.map((m) => ({
              ...m,
              lessons: m.lessons.map((l) =>
                l.id === lesson.id ? { ...l, completed: res.completed } : l,
              ),
            })),
            ungroupedLessons: curr.ungroupedLessons.map((l) =>
              l.id === lesson.id ? { ...l, completed: res.completed } : l,
            ),
          };
        });
      },
      error: () => {
        this.toggleLoading.set(false);
      },
    });
  }

  isDirectVideo(url: string): boolean {
    return /\.(mp4|webm|ogg)(\?.*)?$/i.test(url);
  }

  materialIcon(materialType: string): string {
    switch (materialType) {
      case 'video':
        return 'pi-play-circle';
      case 'reading':
        return 'pi-book';
      case 'multimedia':
        return 'pi-desktop';
      default:
        return 'pi-file';
    }
  }

  isInvalid(control: AbstractControl): boolean {
    return control.invalid && (control.dirty || control.touched);
  }

  formatFileSize(bytes: number): string {
    if (!bytes || bytes <= 0) return 'File';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }

  submitQuestion(courseId: number, lessonId: number): void {
    this.discussionError.set('');
    if (this.qaForm.invalid) {
      this.qaForm.markAllAsTouched();
      return;
    }

    this.discussionLoading.set(true);
    const { content } = this.qaForm.getRawValue();
    this.catalog.postCourseDiscussion(courseId, { lessonId, content }).subscribe({
      next: (res) => {
        this.discussionLoading.set(false);
        this.discussions.update((list) => [...list, res.discussion]);
        this.qaForm.reset({ content: '' });
      },
      error: (err: { error?: ApiErrorResponse }) => {
        this.discussionLoading.set(false);
        this.discussionError.set(err?.error?.error?.message ?? 'Could not post question.');
      },
    });
  }

  canModifyComment(item: CourseDiscussion): boolean {
    const u = this.auth.user();
    return Boolean(u && (u.id === item.userId || u.role === 'admin'));
  }

  startEditComment(item: CourseDiscussion): void {
    this.editingCommentId.set(item.id);
    this.editCommentControl.setValue(item.content);
    this.discussionError.set('');
  }

  cancelEditComment(): void {
    this.editingCommentId.set(null);
    this.editCommentControl.setValue('');
  }

  saveEditComment(courseId: number, discussionId: number): void {
    if (this.editCommentControl.invalid) return;
    this.discussionLoading.set(true);
    this.discussionError.set('');
    this.catalog
      .updateCourseDiscussion(courseId, discussionId, this.editCommentControl.getRawValue().trim())
      .subscribe({
        next: (res) => {
          this.discussionLoading.set(false);
          this.discussions.update((list) =>
            list.map((d) => (d.id === discussionId ? res.discussion : d)),
          );
          this.editingCommentId.set(null);
        },
        error: (err: { error?: ApiErrorResponse }) => {
          this.discussionLoading.set(false);
          this.discussionError.set(err?.error?.error?.message ?? 'Could not update comment.');
        },
      });
  }

  deleteComment(courseId: number, discussionId: number): void {
    this.discussionLoading.set(true);
    this.discussionError.set('');
    this.catalog.deleteCourseDiscussion(courseId, discussionId).subscribe({
      next: () => {
        this.discussionLoading.set(false);
        this.discussions.update((list) =>
          list.filter((d) => d.id !== discussionId && d.parentId !== discussionId),
        );
        if (this.editingCommentId() === discussionId) {
          this.editingCommentId.set(null);
        }
      },
      error: (err: { error?: ApiErrorResponse }) => {
        this.discussionLoading.set(false);
        this.discussionError.set(err?.error?.error?.message ?? 'Could not delete comment.');
      },
    });
  }

  private loadLearning(courseId: number): void {
    this.loading.set(true);
    this.errorMessage.set('');
    this.studentService.getCourseLearning(courseId).subscribe({
      next: (res) => {
        this.learning.set(res);
        this.openModuleIds.set(res.modules.map((m) => m.id));
        const all = [...res.modules.flatMap((m) => m.lessons), ...res.ungroupedLessons];
        const firstIncomplete = all.find((l) => !l.completed) ?? all[0] ?? null;
        if (firstIncomplete) {
          this.activeLessonId.set(firstIncomplete.id);
          this.loadLessonDiscussions(courseId, firstIncomplete.id);
        }
        if (this.queryAssignmentId && res.assignments.some((a) => a.id === this.queryAssignmentId)) {
          this.selectAssignment(this.queryAssignmentId);
        } else if (this.queryAssessmentId && res.assessments.some((q) => q.id === this.queryAssessmentId)) {
          this.selectAssessment(this.queryAssessmentId);
        }
        this.loading.set(false);
      },
      error: (err: { error?: ApiErrorResponse }) => {
        this.loading.set(false);
        this.errorMessage.set(
          err?.error?.error?.message ?? 'Enroll in this course to access learning materials.',
        );
      },
    });
  }

  private loadLessonDiscussions(courseId: number, lessonId: number): void {
    this.catalog.getCourseDiscussions(courseId, lessonId).subscribe({
      next: (res) => this.discussions.set(res.discussions),
      error: () => undefined,
    });
  }
}
