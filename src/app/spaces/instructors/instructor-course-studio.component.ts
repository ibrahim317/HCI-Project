import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, EventEmitter, inject, Input, OnInit, Output, signal } from '@angular/core';
import {
  AbstractControl,
  FormArray,
  FormBuilder,
  FormGroup,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { ConfirmationService, MessageService } from 'primeng/api';
import { ProgressBar } from 'primeng/progressbar';
import { Tag } from 'primeng/tag';
import { FileDropzoneDirective } from '../../core/directives/file-dropzone.directive';
import type {
  ApiErrorResponse,
  Category,
  InstructorAssignment,
  InstructorAssessment,
  InstructorCourseDetail,
  InstructorCourseLesson,
  InstructorDashboardCourse,
  User,
} from '../../core/models/lms.models';
import { CatalogService } from '../../core/services/catalog.service';
import { InstructorService } from '../../core/services/instructor.service';

type MaterialType = InstructorCourseLesson['materialType'];
type StudioForm = 'module' | 'material' | 'assignment' | 'assessment' | null;

@Component({
  selector: 'app-instructor-course-studio',
  standalone: true,
  imports: [DatePipe, ReactiveFormsModule, FileDropzoneDirective, Tag, ProgressBar],
  template: `
    <div class="studio-grid" [class.single-col]="adminMode">
      <section class="studio-card card-surface">
        <div class="studio-heading">
          <div>
            <h2>{{ courseId() ? 'Edit Course & Materials' : 'Create Course & Materials' }}</h2>
            <p>Set up your course, learning materials, assignments, and assessments.</p>
          </div>
          @if (courseId() && !adminMode) {
            <button type="button" class="reset-button" (click)="startNewCourse()">New course</button>
          }
        </div>

        @if (successMessage()) {
          <div class="notice success" role="status">{{ successMessage() }}</div>
        }
        @if (errorMessage()) {
          <div class="notice error" role="alert">{{ errorMessage() }}</div>
        }

        <!-- Course Reactive Form -->
        <form [formGroup]="courseForm" class="course-form" (ngSubmit)="saveCourse('draft')" novalidate>
          <div class="field full-field">
            <label for="studio-course-title">Course title *</label>
            <input
              id="studio-course-title"
              type="text"
              formControlName="title"
              placeholder="e.g., Human-Computer Interaction & UX Prototyping"
              [class.is-invalid]="isInvalid(courseForm.controls.title)"
            />
            @if (isInvalid(courseForm.controls.title)) {
              <span class="field-error">Course title must be at least 3 characters.</span>
            }
          </div>

          <div class="field-row">
            <div class="field">
              <label for="studio-course-category">Category *</label>
              <select
                id="studio-course-category"
                formControlName="categoryId"
                [class.is-invalid]="isInvalid(courseForm.controls.categoryId)"
              >
                <option [ngValue]="null" disabled>Select a category</option>
                @for (category of categories(); track category.id) {
                  <option [ngValue]="category.id">{{ category.name }}</option>
                }
              </select>
              @if (isInvalid(courseForm.controls.categoryId)) {
                <span class="field-error">Please select a category.</span>
              }
            </div>

            <div class="field">
              <label for="studio-course-level">Difficulty level *</label>
              <select id="studio-course-level" formControlName="level">
                <option value="beginner">Beginner</option>
                <option value="intermediate">Intermediate</option>
                <option value="advanced">Advanced</option>
                <option value="all">All levels</option>
              </select>
            </div>
          </div>

          <div class="field full-field">
            <label for="studio-course-desc">Course description *</label>
            <textarea
              id="studio-course-desc"
              rows="3"
              formControlName="description"
              placeholder="Describe learning objectives, prerequisites, and outcomes..."
              [class.is-invalid]="isInvalid(courseForm.controls.description)"
            ></textarea>
            @if (isInvalid(courseForm.controls.description)) {
              <span class="field-error">Please enter a course description.</span>
            }
          </div>

          <div class="field-row compact-fields">
            <div class="field">
              <label for="studio-course-weeks">Duration (weeks) *</label>
              <input
                id="studio-course-weeks"
                type="number"
                min="1"
                max="104"
                formControlName="durationWeeks"
                [class.is-invalid]="isInvalid(courseForm.controls.durationWeeks)"
              />
              @if (isInvalid(courseForm.controls.durationWeeks)) {
                <span class="field-error">Must be 1–104 weeks.</span>
              }
            </div>

            <div class="field">
              <label for="studio-course-price">Price (USD) *</label>
              <input
                id="studio-course-price"
                type="number"
                min="0"
                max="10000"
                step="0.01"
                formControlName="price"
                [class.is-invalid]="isInvalid(courseForm.controls.price)"
              />
              @if (isInvalid(courseForm.controls.price)) {
                <span class="field-error">Must be between 0 and 10,000.</span>
              }
            </div>
          </div>

          <div class="field-row">
            @if (adminMode) {
              <div class="field">
                <label for="studio-course-instructor">Instructor *</label>
                <select id="studio-course-instructor" formControlName="instructorId">
                  <option [ngValue]="null" disabled>Select an instructor</option>
                  @for (inst of instructorOptions; track inst.id) {
                    <option [ngValue]="inst.id">{{ inst.name }} ({{ inst.email }})</option>
                  }
                </select>
              </div>
            }
            <div class="field" [class.full-field]="!adminMode">
              <label for="studio-course-thumb">Thumbnail Image Path or URL (Optional)</label>
              <input
                id="studio-course-thumb"
                type="text"
                formControlName="thumbnailUrl"
                placeholder="/assets/course-1.png or https://..."
              />
            </div>
          </div>

          <div class="course-actions">
            <button type="submit" class="btn-outline-primary" [disabled]="savingCourse()">
              {{ savingCourse() ? 'Saving...' : 'Save Draft' }}
            </button>
            <button type="button" class="btn-primary" [disabled]="savingCourse()" (click)="saveCourse('published')">
              {{ savingCourse() ? 'Saving...' : (courseId() ? 'Save & Publish' : 'Publish Course') }}
            </button>
          </div>
        </form>

        @if (courseId() && courseDetail(); as detail) {
          <div class="materials-section">
            <div class="materials-heading">
              <div>
                <h3>Modules, Materials, Assignments &amp; Quizzes</h3>
                <p>{{ detail.course.title }}</p>
              </div>
              <div class="material-actions">
                <button type="button" class="btn-outline-primary" (click)="openForm('module')">+ Add Module</button>
                <button type="button" class="btn-outline-primary" (click)="openForm('material')">+ Add Material</button>
                <button type="button" class="btn-outline-primary" (click)="openForm('assignment')">+ Add Assignment</button>
                <button type="button" class="btn-outline-primary" (click)="openForm('assessment')">+ Add Quiz</button>
              </div>
            </div>

            <!-- Module Reactive Form -->
            @if (activeForm() === 'module') {
              <form [formGroup]="moduleForm" class="resource-form" (ngSubmit)="createModule()" novalidate>
                <h4>Add course module</h4>
                <div class="field">
                  <label for="mod-title">Module title *</label>
                  <input
                    id="mod-title"
                    type="text"
                    formControlName="title"
                    [class.is-invalid]="isInvalid(moduleForm.controls.title)"
                  />
                  @if (isInvalid(moduleForm.controls.title)) {
                    <span class="field-error">Module title must be at least 2 characters.</span>
                  }
                </div>
                <div class="field">
                  <label for="mod-desc">Description</label>
                  <textarea id="mod-desc" rows="2" formControlName="description"></textarea>
                </div>
                <div class="form-actions">
                  <button type="button" class="reset-button" (click)="closeForm()">Cancel</button>
                  <button type="submit" class="btn-primary" [disabled]="savingResource()">Save module</button>
                </div>
              </form>
            }

            <!-- Learning Material Reactive Form -->
            @if (activeForm() === 'material') {
              <form [formGroup]="materialForm" class="resource-form" (ngSubmit)="saveMaterial()" novalidate>
                <h4>{{ editingLessonId() ? 'Edit learning material' : 'Add learning material' }}</h4>
                <div class="field-row">
                  <div class="field">
                    <label for="mat-title">Material title *</label>
                    <input
                      id="mat-title"
                      type="text"
                      formControlName="title"
                      [class.is-invalid]="isInvalid(materialForm.controls.title)"
                    />
                    @if (isInvalid(materialForm.controls.title)) {
                      <span class="field-error">Material title must be at least 2 characters.</span>
                    }
                  </div>
                  <div class="field">
                    <label for="mat-type">Type *</label>
                    <select id="mat-type" formControlName="materialType">
                      <option value="video">Video</option>
                      <option value="reading">Reading</option>
                      <option value="multimedia">Multimedia</option>
                      <option value="attachment">Attachment</option>
                    </select>
                  </div>
                </div>

                <div class="field">
                  <label for="mat-mod">Module</label>
                  <select id="mat-mod" formControlName="moduleId">
                    <option [ngValue]="null">Ungrouped</option>
                    @for (module of detail.modules; track module.id) {
                      <option [ngValue]="module.id">{{ module.title }}</option>
                    }
                  </select>
                </div>

                <div class="field">
                  <label for="mat-content">Learning content</label>
                  <textarea
                    id="mat-content"
                    rows="3"
                    formControlName="content"
                    placeholder="Lesson text, notes, or a short description"
                  ></textarea>
                </div>

                <div class="field-row">
                  <div class="field">
                    <label for="mat-url">Media URL</label>
                    <input id="mat-url" type="text" formControlName="mediaUrl" placeholder="https://..." />
                  </div>
                  <div class="field">
                    <label for="mat-dur">Duration (minutes)</label>
                    <input
                      id="mat-dur"
                      type="number"
                      min="0"
                      max="600"
                      formControlName="durationMinutes"
                      [class.is-invalid]="isInvalid(materialForm.controls.durationMinutes)"
                    />
                    @if (isInvalid(materialForm.controls.durationMinutes)) {
                      <span class="field-error">Duration must be 0–600 minutes.</span>
                    }
                  </div>
                </div>

                <!-- File upload using custom appFileDropzone directive (works on both create & edit!) -->
                <div class="field">
                  <label>{{ editingLessonId() ? 'Attach additional file to lesson' : 'Upload material file (Optional)' }}</label>
                  <div
                    class="mini-dropzone"
                    appFileDropzone
                    [maxFileSizeMb]="25"
                    (fileDropped)="onMaterialFileDropped($event)"
                    (fileRejected)="errorMessage.set($event)"
                  >
                    <input #materialFileInput type="file" hidden (change)="chooseMaterialFile($event)" />
                    <span>
                      @if (selectedFile(); as file) {
                        <i class="pi pi-check-circle" aria-hidden="true"></i> {{ file.name }}
                      } @else {
                        Drag &amp; drop a file here or choose from device (Max 25 MB)
                      }
                    </span>
                    <div class="dropzone-btns">
                      <button type="button" class="module-action" (click)="materialFileInput.click()">Choose File</button>
                      @if (selectedFile()) {
                        <button type="button" class="delete-resource" (click)="selectedFile.set(null)">Clear</button>
                      }
                    </div>
                  </div>
                </div>

                @if (editingLessonAttachments().length > 0) {
                  <div class="existing-attachments">
                    <strong>Current Attachments</strong>
                    @for (att of editingLessonAttachments(); track att.id) {
                      <div class="att-mini-row">
                        <a [href]="att.fileUrl" target="_blank" rel="noopener noreferrer">
                          <i class="pi pi-paperclip" aria-hidden="true"></i> {{ att.fileName }}
                        </a>
                        <button
                          type="button"
                          class="delete-resource"
                          [disabled]="savingResource()"
                          (click)="deleteAttachment(att.id, att.fileName)"
                        >
                          Remove
                        </button>
                      </div>
                    }
                  </div>
                }

                <label class="checkbox-field">
                  <input type="checkbox" formControlName="isPreview" />
                  Make this lesson available as a course preview
                </label>

                <div class="form-actions">
                  <button type="button" class="reset-button" (click)="closeForm()">Cancel</button>
                  <button type="submit" class="btn-primary" [disabled]="savingResource()">
                    {{ editingLessonId() ? 'Save changes' : 'Add material' }}
                  </button>
                </div>
              </form>
            }

            <!-- Assignment Reactive Form -->
            @if (activeForm() === 'assignment') {
              <form [formGroup]="assignmentForm" class="resource-form" (ngSubmit)="saveAssignment()" novalidate>
                <h4>{{ editingAssignmentId() ? 'Edit assignment' : 'Add assignment' }}</h4>
                <div class="field">
                  <label for="asgn-title">Assignment title *</label>
                  <input
                    id="asgn-title"
                    type="text"
                    formControlName="title"
                    [class.is-invalid]="isInvalid(assignmentForm.controls.title)"
                  />
                  @if (isInvalid(assignmentForm.controls.title)) {
                    <span class="field-error">Assignment title must be at least 2 characters.</span>
                  }
                </div>
                <div class="field">
                  <label for="asgn-inst">Instructions</label>
                  <textarea id="asgn-inst" rows="3" formControlName="instructions"></textarea>
                </div>
                <div class="field-row">
                  <div class="field">
                    <label for="asgn-mod">Module</label>
                    <select id="asgn-mod" formControlName="moduleId">
                      <option [ngValue]="null">Course-wide</option>
                      @for (module of detail.modules; track module.id) {
                        <option [ngValue]="module.id">{{ module.title }}</option>
                      }
                    </select>
                  </div>
                  <div class="field">
                    <label for="asgn-due">Due date</label>
                    <input id="asgn-due" type="date" formControlName="dueDate" />
                  </div>
                </div>
                <div class="field-row">
                  <div class="field">
                    <label for="asgn-pts">Maximum points *</label>
                    <input
                      id="asgn-pts"
                      type="number"
                      min="1"
                      max="1000"
                      formControlName="maxPoints"
                      [class.is-invalid]="isInvalid(assignmentForm.controls.maxPoints)"
                    />
                    @if (isInvalid(assignmentForm.controls.maxPoints)) {
                      <span class="field-error">Points must be 1–1000.</span>
                    }
                  </div>
                  <div class="field">
                    <label for="asgn-types">Allowed file types</label>
                    <input id="asgn-types" type="text" formControlName="allowedFileTypes" placeholder="pdf,zip,docx" />
                  </div>
                </div>
                <div class="form-actions">
                  <button type="button" class="reset-button" (click)="closeForm()">Cancel</button>
                  <button type="submit" class="btn-primary" [disabled]="savingResource()">
                    {{ editingAssignmentId() ? 'Save assignment' : 'Create assignment' }}
                  </button>
                </div>
              </form>
            }

            <!-- Assessment Reactive Form (with FormArray for Questions) -->
            @if (activeForm() === 'assessment') {
              <form [formGroup]="assessmentForm" class="resource-form" (ngSubmit)="saveAssessment()" novalidate>
                <h4>{{ editingAssessmentId() ? 'Edit Quiz' : 'Add Quiz' }}</h4>
                <div class="field">
                  <label for="quiz-title">Quiz title *</label>
                  <input
                    id="quiz-title"
                    type="text"
                    formControlName="title"
                    [class.is-invalid]="isInvalid(assessmentForm.controls.title)"
                  />
                  @if (isInvalid(assessmentForm.controls.title)) {
                    <span class="field-error">Quiz title must be at least 2 characters.</span>
                  }
                </div>
                <div class="field">
                  <label for="quiz-desc">Description</label>
                  <textarea id="quiz-desc" rows="2" formControlName="description"></textarea>
                </div>
                <div class="field-row">
                  <div class="field">
                    <label for="quiz-mod">Module</label>
                    <select id="quiz-mod" formControlName="moduleId">
                      <option [ngValue]="null">Course-wide</option>
                      @for (module of detail.modules; track module.id) {
                        <option [ngValue]="module.id">{{ module.title }}</option>
                      }
                    </select>
                  </div>
                  <div class="field">
                    <label for="quiz-due">Due date</label>
                    <input id="quiz-due" type="date" formControlName="dueDate" />
                  </div>
                </div>
                <div class="field-row">
                  <div class="field">
                    <label for="quiz-limit">Time limit (minutes) *</label>
                    <input
                      id="quiz-limit"
                      type="number"
                      min="1"
                      max="360"
                      formControlName="timeLimitMinutes"
                      [class.is-invalid]="isInvalid(assessmentForm.controls.timeLimitMinutes)"
                    />
                  </div>
                  <div class="field">
                    <label for="quiz-pass">Passing score (%) *</label>
                    <input
                      id="quiz-pass"
                      type="number"
                      min="0"
                      max="100"
                      formControlName="passingScore"
                      [class.is-invalid]="isInvalid(assessmentForm.controls.passingScore)"
                    />
                  </div>
                </div>

                <div formArrayName="questions" class="questions-array">
                  @for (qCtrl of questionControls(); track $index; let index = $index) {
                    <div [formGroupName]="index" class="question-fields">
                      <div class="question-heading">
                        <h5>Question {{ index + 1 }}</h5>
                        @if (questionControls().length > 1) {
                          <button type="button" class="remove-question" (click)="removeQuestion(index)">Remove</button>
                        }
                      </div>

                      <div class="field">
                        <label>Question prompt *</label>
                        <textarea
                          rows="2"
                          formControlName="prompt"
                          [class.is-invalid]="isInvalid(qCtrl.controls['prompt'])"
                        ></textarea>
                        @if (isInvalid(qCtrl.controls['prompt'])) {
                          <span class="field-error">Prompt must be at least 2 characters.</span>
                        }
                      </div>

                      <div class="field-row">
                        <div class="field">
                          <label>Question type</label>
                          <select formControlName="questionType">
                            <option value="mcq">Multiple choice</option>
                            <option value="true_false">True / False</option>
                            <option value="short_answer">Short answer</option>
                          </select>
                        </div>
                        <div class="field">
                          <label>Points</label>
                          <input type="number" min="1" max="100" formControlName="points" />
                        </div>
                      </div>

                      @if (qCtrl.controls['questionType'].value === 'mcq') {
                        <div class="field">
                          <label>Options (comma separated) *</label>
                          <input
                            type="text"
                            formControlName="options"
                            placeholder="Option A, Option B, Option C"
                          />
                        </div>
                      }

                      <div class="field">
                        <label>Correct answer *</label>
                        <input
                          type="text"
                          formControlName="correctAnswer"
                          [class.is-invalid]="isInvalid(qCtrl.controls['correctAnswer'])"
                        />
                        @if (isInvalid(qCtrl.controls['correctAnswer'])) {
                          <span class="field-error">Correct answer is required.</span>
                        }
                      </div>
                    </div>
                  }
                </div>

                <button type="button" class="add-question" (click)="addQuestion()">+ Add Question</button>
                <div class="form-actions">
                  <button type="button" class="reset-button" (click)="closeForm()">Cancel</button>
                  <button type="submit" class="btn-primary" [disabled]="savingResource()">
                    {{ editingAssessmentId() ? 'Save Quiz' : 'Create Quiz' }}
                  </button>
                </div>
              </form>
            }

            <!-- Curriculum & Resources List -->
            @if (detail.modules.length || detail.ungroupedLessons.length || detail.assignments.length || detail.assessments.length) {
              <div class="resource-list">
                @for (module of detail.modules; track module.id) {
                  <section class="module-block">
                    <div class="module-heading">
                      <h4><i class="pi pi-folder" aria-hidden="true"></i> {{ module.title }}</h4>
                      <div class="module-actions">
                        <button type="button" class="module-action" (click)="openForm('assignment', module.id)">+ Assignment</button>
                        <button type="button" class="module-action" (click)="openForm('assessment', module.id)">+ Assessment</button>
                        <button type="button" class="delete-resource" [disabled]="savingResource()" (click)="deleteModule(module)">Delete Module</button>
                      </div>
                    </div>

                    @for (lesson of module.lessons; track lesson.id) {
                      <div class="resource-row">
                        <span class="resource-symbol">
                          <i class="pi" [class.pi-play-circle]="lesson.materialType === 'video'" [class.pi-file]="lesson.materialType !== 'video'" aria-hidden="true"></i>
                        </span>
                        <div class="resource-label">
                          <strong>{{ lesson.title }}</strong>
                          <small>
                            {{ lesson.materialType }} &middot; {{ lesson.durationMinutes }} min
                            @if (lesson.attachments.length) {
                              &middot; {{ lesson.attachments.length }} attachment(s)
                            }
                          </small>
                        </div>
                        @if (lesson.mediaUrl) {
                          <a [href]="lesson.mediaUrl" target="_blank" rel="noopener noreferrer">Open</a>
                        }
                        <button type="button" class="edit-resource" (click)="editMaterial(lesson)">Edit</button>
                        <button type="button" class="delete-resource" [disabled]="savingResource()" (click)="deleteLesson(lesson)">Delete</button>
                      </div>
                    }

                    @for (assignment of assignmentsForModule(module.id); track assignment.id) {
                      <div class="resource-row">
                        <span class="resource-symbol assignment"><i class="pi pi-file-edit" aria-hidden="true"></i></span>
                        <div class="resource-label">
                          <strong>{{ assignment.title }}</strong>
                          <small>
                            Assignment &middot; {{ assignment.maxPoints }} points
                            @if (assignment.dueDate) { &middot; Due {{ assignment.dueDate | date: 'mediumDate' }} }
                          </small>
                        </div>
                        <button type="button" class="edit-resource" (click)="editAssignment(assignment)">Edit</button>
                        <button type="button" class="delete-resource" [disabled]="savingResource()" (click)="deleteAssignment(assignment)">Delete</button>
                      </div>
                    }

                    @for (assessment of assessmentsForModule(module.id); track assessment.id) {
                      <div class="resource-row">
                        <span class="resource-symbol quiz"><i class="pi pi-check-square" aria-hidden="true"></i></span>
                        <div class="resource-label">
                          <strong>{{ assessment.title }}</strong>
                          <small>
                            {{ assessment.questions.length }} questions &middot; {{ assessment.timeLimitMinutes }} min
                            @if (!assessment.published) { &middot; Draft }
                          </small>
                        </div>
                        <button type="button" class="edit-resource" (click)="editAssessment(assessment)">Edit</button>
                        <button type="button" class="delete-resource" [disabled]="savingResource()" (click)="deleteAssessment(assessment)">Delete</button>
                      </div>
                    }

                    @if (!moduleHasResources(module.id)) {
                      <p class="no-module-lessons">No resources in this module yet.</p>
                    }
                  </section>
                }

                @if (detail.ungroupedLessons.length || assignmentsForModule(null).length || assessmentsForModule(null).length) {
                  <section class="module-block ungrouped-block">
                    <h4><i class="pi pi-folder-open" aria-hidden="true"></i> Course-wide resources</h4>
                    @for (lesson of detail.ungroupedLessons; track lesson.id) {
                      <div class="resource-row">
                        <span class="resource-symbol"><i class="pi pi-file" aria-hidden="true"></i></span>
                        <div class="resource-label">
                          <strong>{{ lesson.title }}</strong>
                          <small>{{ lesson.materialType }} &middot; {{ lesson.durationMinutes }} min</small>
                        </div>
                        <button type="button" class="edit-resource" (click)="editMaterial(lesson)">Edit</button>
                        <button type="button" class="delete-resource" [disabled]="savingResource()" (click)="deleteLesson(lesson)">Delete</button>
                      </div>
                    }
                    @for (assignment of assignmentsForModule(null); track assignment.id) {
                      <div class="resource-row">
                        <span class="resource-symbol assignment"><i class="pi pi-file-edit" aria-hidden="true"></i></span>
                        <div class="resource-label">
                          <strong>{{ assignment.title }}</strong>
                          <small>
                            Assignment &middot; {{ assignment.maxPoints }} points
                            @if (assignment.dueDate) { &middot; Due {{ assignment.dueDate | date: 'mediumDate' }} }
                          </small>
                        </div>
                        <button type="button" class="edit-resource" (click)="editAssignment(assignment)">Edit</button>
                        <button type="button" class="delete-resource" [disabled]="savingResource()" (click)="deleteAssignment(assignment)">Delete</button>
                      </div>
                    }
                    @for (assessment of assessmentsForModule(null); track assessment.id) {
                      <div class="resource-row">
                        <span class="resource-symbol quiz"><i class="pi pi-check-square" aria-hidden="true"></i></span>
                        <div class="resource-label">
                          <strong>{{ assessment.title }}</strong>
                          <small>
                            {{ assessment.questions.length }} questions &middot; {{ assessment.timeLimitMinutes }} min
                            @if (!assessment.published) { &middot; Draft }
                          </small>
                        </div>
                        <button type="button" class="edit-resource" (click)="editAssessment(assessment)">Edit</button>
                        <button type="button" class="delete-resource" [disabled]="savingResource()" (click)="deleteAssessment(assessment)">Delete</button>
                      </div>
                    }
                  </section>
                }
              </div>
            } @else {
              <div class="resource-empty">
                No materials added yet. Create a module, lesson, assignment, or assessment to get started.
              </div>
            }
          </div>
        } @else if (courseId() && detailsLoading()) {
          <div class="loading-note">Loading course materials...</div>
        }
      </section>

      <!-- Managed Courses List -->
      @if (!adminMode) {
        <section class="managed-card card-surface">
        <div class="managed-heading">
          <div>
            <h2>My Managed Courses</h2>
            <p>Course activity and student completion at a glance.</p>
          </div>
          <span>{{ courses.length }} total</span>
        </div>

        @if (courses.length === 0) {
          <div class="managed-empty">
            <i class="pi pi-book" aria-hidden="true"></i>
            <p>Your created courses will appear here.</p>
          </div>
        } @else {
          <div class="managed-list">
            @for (course of courses; track course.id) {
              <article class="managed-course" [class.selected]="courseId() === course.id">
                <div class="managed-title">
                  <h3>{{ course.title }}</h3>
                  <p-tag
                    [value]="course.pendingCount ? course.pendingCount + ' Pending' : 'All Graded'"
                    [severity]="course.pendingCount ? 'warn' : 'success'"
                  />
                </div>
                <p>
                  {{ course.studentCount }} {{ course.studentCount === 1 ? 'Student' : 'Students' }} <span>&middot;</span>
                  Avg. Completion: {{ course.averageProgress }}%
                  <span>&middot;</span> {{ course.status }}
                </p>
                <p-progressbar [value]="course.averageProgress" [showValue]="false" />
                <div class="managed-actions">
                  <button type="button" class="btn-outline-primary" (click)="editCourse(course.id)">Edit Materials</button>
                  <button type="button" class="btn-primary" (click)="monitorProgress.emit(course.id)">Monitor Progress</button>
                  <button type="button" class="delete-course-btn" (click)="deleteCourse(course)">
                    <i class="pi pi-trash" aria-hidden="true"></i>
                  </button>
                </div>
              </article>
            }
          </div>
        }
      </section>
      }
    </div>
  `,
  styles: `
    .studio-grid { display: grid; grid-template-columns: minmax(0, 1.08fr) minmax(320px, .92fr); align-items: start; gap: 24px; }
    .studio-grid.single-col { grid-template-columns: minmax(0, 1fr); }
    .studio-card, .managed-card { min-width: 0; padding: 24px; border-radius: 18px; }
    .studio-heading, .managed-heading, .materials-heading { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
    h2 { font-size: 24px; }
    .studio-heading p, .managed-heading p, .materials-heading p { margin-top: 5px; color: var(--dark-gray); font-size: 14px; }
    .reset-button { padding: 8px 14px; border: 1px solid var(--primary); border-radius: 20px; background: var(--white); color: var(--primary); font-size: 14px; cursor: pointer; }
    .course-form { display: grid; gap: 14px; margin-top: 20px; }
    .field-row { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
    .field { display: flex; flex-direction: column; gap: 6px; min-width: 0; color: var(--black); font-size: 14px; font-weight: 500; }
    .field label { font-size: 14px; font-weight: 600; color: var(--black); }
    .field input, .field select, .field textarea { width: 100%; min-height: 42px; padding: 9px 12px; border: 1px solid #d5d5d5; border-radius: 8px; background: var(--white); color: var(--black); font: inherit; font-weight: 400; outline: none; }
    .field input:focus, .field select:focus, .field textarea:focus { border-color: var(--primary); }
    .field input.is-invalid, .field select.is-invalid, .field textarea.is-invalid { border-color: var(--red); }
    .field textarea { min-height: 75px; resize: vertical; }
    .field-error { color: var(--red); font-size: 13px; font-weight: 400; }
    .course-actions, .form-actions, .material-actions, .managed-actions { display: flex; flex-wrap: wrap; gap: 10px; align-items: center; }
    .course-actions .btn-primary, .course-actions .btn-outline-primary { height: 42px; padding: 8px 18px; font-size: 15px; }
    .notice { margin-top: 14px; padding: 12px 14px; border-radius: 10px; font-size: 14px; }
    .notice.success { background: #eff9e9; border: 1px solid var(--green); color: #2c6d0d; }
    .notice.error { background: #fff1f1; border: 1px solid var(--red); color: #b42318; }
    .materials-section { margin-top: 26px; padding-top: 22px; border-top: 1px solid var(--light-grey); }
    .materials-heading h3 { font-size: 20px; }
    .material-actions .btn-outline-primary { height: 36px; padding: 6px 12px; font-size: 13px; }
    .resource-form { margin-top: 18px; padding: 18px; border: 1px solid var(--light-grey); border-radius: 14px; background: #fafafa; display: grid; gap: 14px; }
    .resource-form h4 { font-size: 17px; }
    .checkbox-field { display: flex; align-items: center; gap: 8px; font-size: 14px; color: var(--dark-gray); cursor: pointer; }
    .checkbox-field input { width: 16px; height: 16px; accent-color: var(--primary); }
    .mini-dropzone { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; padding: 14px; border: 2px dashed var(--grey); border-radius: 10px; background: var(--white); font-size: 14px; color: var(--dark-gray); transition: border-color 0.2s ease, background-color 0.2s ease; }
    .mini-dropzone.is-dragging { border-color: var(--primary); background: #fff8f4; }
    .dropzone-btns { display: flex; gap: 8px; }
    .existing-attachments { display: flex; flex-direction: column; gap: 6px; padding: 12px; border-radius: 10px; background: var(--white); border: 1px solid var(--light-grey); font-size: 14px; }
    .att-mini-row { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
    .att-mini-row a { color: var(--blue); text-decoration: underline; }
    .questions-array { display: grid; gap: 12px; }
    .question-fields { padding: 14px; border: 1px solid var(--light-grey); border-radius: 12px; background: var(--white); display: grid; gap: 10px; }
    .question-heading { display: flex; align-items: center; justify-content: space-between; }
    .question-heading h5 { font-size: 15px; }
    .remove-question, .add-question { border: 1px solid var(--light-grey); border-radius: 16px; background: var(--white); padding: 6px 12px; font-size: 13px; cursor: pointer; }
    .add-question { justify-self: start; border-color: var(--primary); color: var(--primary); font-weight: 600; }
    .remove-question { color: #b42318; border-color: #f3c4c4; }
    .resource-list { display: grid; gap: 16px; margin-top: 18px; }
    .module-block { padding: 14px; border: 1px solid var(--light-grey); border-radius: 14px; background: #fcfcfc; display: grid; gap: 10px; }
    .module-heading { display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap; }
    .module-heading h4, .ungrouped-block h4 { display: inline-flex; align-items: center; gap: 8px; font-size: 16px; }
    .module-actions { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
    .module-action, .edit-resource, .delete-resource { padding: 5px 11px; border-radius: 14px; border: 1px solid var(--light-grey); background: var(--white); font-size: 12px; font-weight: 600; cursor: pointer; }
    .module-action:hover, .edit-resource:hover { border-color: var(--primary); color: var(--primary); }
    .delete-resource { color: #b42318; border-color: #f2b8b5; }
    .delete-resource:hover { background: var(--red); border-color: var(--red); color: var(--white); }
    .resource-row { display: flex; align-items: center; gap: 12px; padding: 10px 12px; border-radius: 10px; background: var(--white); border: 1px solid var(--light-grey); flex-wrap: wrap; }
    .resource-symbol { width: 34px; height: 34px; border-radius: 10px; display: inline-flex; align-items: center; justify-content: center; background: #fff2ea; color: var(--primary); flex-shrink: 0; }
    .resource-symbol.assignment { background: #eef6ff; color: var(--blue); }
    .resource-symbol.quiz { background: #eff9e9; color: var(--green); }
    .resource-label { flex: 1; min-width: 160px; display: flex; flex-direction: column; gap: 2px; }
    .resource-label strong { font-size: 14px; }
    .resource-label small { color: var(--dark-gray); font-size: 12px; }
    .resource-row a { color: var(--blue); font-size: 13px; font-weight: 600; }
    .no-module-lessons, .resource-empty, .loading-note, .managed-empty { padding: 16px; text-align: center; color: var(--dark-gray); font-size: 14px; }
    .managed-heading > span { padding: 4px 10px; border-radius: 14px; background: var(--white-grey); font-size: 13px; font-weight: 600; color: var(--dark-gray); }
    .managed-list { display: grid; gap: 14px; margin-top: 18px; }
    .managed-course { padding: 16px; border: 1px solid var(--light-grey); border-radius: 14px; display: grid; gap: 10px; transition: border-color 0.2s ease; }
    .managed-course.selected { border-color: var(--primary); background: #fffaf7; }
    .managed-title { display: flex; align-items: flex-start; justify-content: space-between; gap: 10px; }
    .managed-title h3 { font-size: 17px; }
    .managed-course p { color: var(--dark-gray); font-size: 13px; text-transform: capitalize; }
    .managed-actions .btn-primary, .managed-actions .btn-outline-primary { height: 38px; padding: 6px 14px; font-size: 13px; }
    .delete-course-btn { width: 38px; height: 38px; border-radius: 50%; border: 1px solid #f2b8b5; background: var(--white); color: #b42318; cursor: pointer; display: inline-flex; align-items: center; justify-content: center; margin-left: auto; }
    .delete-course-btn:hover { background: var(--red); border-color: var(--red); color: var(--white); }

    @media (max-width: 1020px) {
      .studio-grid { grid-template-columns: 1fr; }
    }

    @media (max-width: 600px) {
      .field-row { grid-template-columns: 1fr; }
    }
  `,
})
export class InstructorCourseStudioComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly catalogService = inject(CatalogService);
  private readonly instructorService = inject(InstructorService);
  private readonly confirmationService = inject(ConfirmationService);
  private readonly messageService = inject(MessageService);

  private _courses: InstructorDashboardCourse[] = [];
  private lastResetRequest = 0;

  @Input() adminMode = false;
  @Input() instructorOptions: User[] = [];

  @Input() set initialCourseId(value: number | null) {
    if (value && value !== this.courseId()) {
      this.editCourse(value);
    } else if (value === null && this.adminMode && !this.courseId()) {
      this.startNewCourse();
    }
  }

  @Input() set courses(value: InstructorDashboardCourse[]) {
    this._courses = value;
    if (this.adminMode) return;
    const currentId = this.courseId();
    if (currentId && !value.some((c) => c.id === currentId)) {
      this.startNewCourse();
    } else if (!currentId && value.length > 0 && !this.userStartedNew) {
      this.editCourse(value[0].id);
    }
  }
  get courses(): InstructorDashboardCourse[] {
    return this._courses;
  }

  @Input() set resetRequest(value: number) {
    if (value > this.lastResetRequest) {
      this.lastResetRequest = value;
      this.startNewCourse();
    }
  }

  @Output() dashboardChanged = new EventEmitter<void>();
  @Output() monitorProgress = new EventEmitter<number>();

  readonly categories = signal<Category[]>([]);
  readonly courseId = signal<number | null>(null);
  readonly courseDetail = signal<InstructorCourseDetail | null>(null);
  readonly detailsLoading = signal(false);
  readonly savingCourse = signal(false);
  readonly savingResource = signal(false);
  readonly activeForm = signal<StudioForm>(null);
  readonly editingLessonId = signal<number | null>(null);
  readonly editingAssignmentId = signal<number | null>(null);
  readonly editingAssessmentId = signal<number | null>(null);
  readonly selectedFile = signal<File | null>(null);
  readonly successMessage = signal('');
  readonly errorMessage = signal('');

  private userStartedNew = false;

  readonly courseForm = this.fb.group({
    title: this.fb.nonNullable.control('', [
      Validators.required,
      Validators.minLength(3),
      Validators.maxLength(200),
    ]),
    categoryId: this.fb.control<number | null>(null, Validators.required),
    level: this.fb.nonNullable.control<'beginner' | 'intermediate' | 'advanced' | 'all'>(
      'intermediate',
      Validators.required,
    ),
    description: this.fb.nonNullable.control('', [
      Validators.required,
      Validators.maxLength(4000),
    ]),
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
    instructorId: this.fb.control<number | null>(null),
    thumbnailUrl: this.fb.nonNullable.control(''),
  });

  readonly moduleForm = this.fb.nonNullable.group({
    title: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(200)]],
    description: ['', Validators.maxLength(2000)],
  });

  readonly materialForm = this.fb.group({
    title: this.fb.nonNullable.control('', [
      Validators.required,
      Validators.minLength(2),
      Validators.maxLength(200),
    ]),
    materialType: this.fb.nonNullable.control<MaterialType>('video', Validators.required),
    moduleId: this.fb.control<number | null>(null),
    content: this.fb.nonNullable.control('', Validators.maxLength(20000)),
    mediaUrl: this.fb.nonNullable.control('', Validators.maxLength(500)),
    durationMinutes: this.fb.nonNullable.control(10, [
      Validators.required,
      Validators.min(0),
      Validators.max(600),
    ]),
    isPreview: this.fb.nonNullable.control(false),
  });

  readonly assignmentForm = this.fb.group({
    title: this.fb.nonNullable.control('', [
      Validators.required,
      Validators.minLength(2),
      Validators.maxLength(200),
    ]),
    moduleId: this.fb.control<number | null>(null),
    instructions: this.fb.nonNullable.control('', Validators.maxLength(10000)),
    dueDate: this.fb.nonNullable.control(''),
    maxPoints: this.fb.nonNullable.control(20, [
      Validators.required,
      Validators.min(1),
      Validators.max(1000),
    ]),
    allowedFileTypes: this.fb.nonNullable.control('pdf,zip,docx', Validators.maxLength(200)),
  });

  readonly assessmentForm = this.fb.group({
    title: this.fb.nonNullable.control('', [
      Validators.required,
      Validators.minLength(2),
      Validators.maxLength(200),
    ]),
    moduleId: this.fb.control<number | null>(null),
    description: this.fb.nonNullable.control('', Validators.maxLength(4000)),
    dueDate: this.fb.nonNullable.control(''),
    timeLimitMinutes: this.fb.nonNullable.control(30, [
      Validators.required,
      Validators.min(1),
      Validators.max(360),
    ]),
    passingScore: this.fb.nonNullable.control(60, [
      Validators.required,
      Validators.min(0),
      Validators.max(100),
    ]),
    questions: this.fb.array<FormGroup>([this.createQuestionGroup()]),
  });

  ngOnInit(): void {
    this.catalogService.getCategories().subscribe({
      next: (res) => this.categories.set(res.categories),
      error: (err: unknown) => this.setError(err, 'Could not load course categories.'),
    });
  }

  isInvalid(control: AbstractControl | null | undefined): boolean {
    return Boolean(control && control.invalid && (control.dirty || control.touched));
  }

  questionControls(): FormGroup[] {
    return this.assessmentForm.controls.questions.controls;
  }

  editingLessonAttachments() {
    const lessonId = this.editingLessonId();
    const detail = this.courseDetail();
    if (!lessonId || !detail) return [];
    const allLessons = [
      ...detail.modules.flatMap((m) => m.lessons),
      ...detail.ungroupedLessons,
    ];
    return allLessons.find((l) => l.id === lessonId)?.attachments ?? [];
  }

  startNewCourse(): void {
    this.userStartedNew = true;
    this.courseId.set(null);
    this.courseDetail.set(null);
    this.courseForm.reset({
      title: '',
      categoryId: this.categories()[0]?.id ?? null,
      level: 'intermediate',
      description: '',
      durationWeeks: 4,
      price: 0,
      instructorId: this.instructorOptions[0]?.id ?? null,
      thumbnailUrl: '',
    });
    this.closeForm();
    this.clearMessages();
  }

  editCourse(courseId: number): void {
    this.userStartedNew = false;
    this.clearMessages();
    this.courseId.set(courseId);
    this.courseDetail.set(null);
    this.detailsLoading.set(true);
    this.closeForm();
    this.instructorService.getCourse(courseId).subscribe({
      next: (detail) => {
        this.setCourseDetail(detail);
        this.detailsLoading.set(false);
      },
      error: (err: unknown) => {
        this.detailsLoading.set(false);
        this.setError(err, 'Could not load this course.');
      },
    });
  }

  saveCourse(status: 'draft' | 'published'): void {
    this.clearMessages();
    if (this.courseForm.invalid) {
      this.courseForm.markAllAsTouched();
      this.errorMessage.set('Please complete all required course fields.');
      return;
    }

    const raw = this.courseForm.getRawValue();
    const payload = {
      title: raw.title.trim(),
      description: raw.description.trim(),
      categoryId: raw.categoryId,
      ...(this.adminMode && raw.instructorId ? { instructorId: raw.instructorId } : {}),
      level: raw.level,
      durationWeeks: Math.round(Number(raw.durationWeeks)),
      price: Number(raw.price),
      thumbnailUrl: raw.thumbnailUrl.trim(),
      status,
    };

    this.savingCourse.set(true);
    const selectedId = this.courseId();
    const request = selectedId
      ? this.instructorService.updateCourse(selectedId, payload)
      : this.instructorService.createCourse(payload);

    request.subscribe({
      next: (res) => {
        const savedId = res.course.id;
        this.courseId.set(savedId);
        this.savingCourse.set(false);
        this.dashboardChanged.emit();
        this.editCourse(savedId);
        const msg = status === 'published' ? 'Course published successfully.' : 'Course draft saved.';
        this.successMessage.set(msg);
        this.toast('success', 'Course Saved', msg);
      },
      error: (err: unknown) => {
        this.savingCourse.set(false);
        this.setError(err, 'Could not save this course.');
      },
    });
  }

  deleteCourse(course: InstructorDashboardCourse): void {
    this.confirmationService.confirm({
      header: 'Delete Course',
      message: `Permanently delete "${course.title}" and all its modules, lessons, assignments, and submissions?`,
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Delete',
      rejectLabel: 'Cancel',
      acceptButtonStyleClass: 'p-button-danger',
      rejectButtonStyleClass: 'p-button-secondary p-button-outlined',
      accept: () => {
        this.instructorService.deleteCourse(course.id).subscribe({
          next: () => {
            if (this.courseId() === course.id) {
              this.startNewCourse();
            }
            this.dashboardChanged.emit();
            this.toast('success', 'Course Deleted', `"${course.title}" was deleted.`);
          },
          error: (err: unknown) => this.setError(err, 'Could not delete this course.'),
        });
      },
    });
  }

  openForm(form: Exclude<StudioForm, null>, moduleId: number | null = null): void {
    if (!this.courseId() || !this.courseDetail()) return;
    this.clearMessages();
    this.activeForm.set(form);
    this.editingLessonId.set(null);
    this.editingAssignmentId.set(null);
    this.editingAssessmentId.set(null);
    this.selectedFile.set(null);

    if (form === 'module') {
      this.moduleForm.reset({ title: '', description: '' });
    } else if (form === 'material') {
      this.materialForm.reset({
        title: '',
        materialType: 'video',
        moduleId,
        content: '',
        mediaUrl: '',
        durationMinutes: 10,
        isPreview: false,
      });
    } else if (form === 'assignment') {
      this.assignmentForm.reset({
        title: '',
        moduleId,
        instructions: '',
        dueDate: '',
        maxPoints: 20,
        allowedFileTypes: 'pdf,zip,docx',
      });
    } else if (form === 'assessment') {
      this.resetAssessmentForm(moduleId);
    }
  }

  closeForm(): void {
    this.activeForm.set(null);
    this.editingLessonId.set(null);
    this.editingAssignmentId.set(null);
    this.editingAssessmentId.set(null);
    this.selectedFile.set(null);
  }

  createModule(): void {
    const courseId = this.courseId();
    if (!courseId) return;
    this.clearMessages();
    if (this.moduleForm.invalid) {
      this.moduleForm.markAllAsTouched();
      return;
    }

    this.savingResource.set(true);
    const { title, description } = this.moduleForm.getRawValue();
    this.instructorService
      .createModule(courseId, { title: title.trim(), description: description.trim() })
      .subscribe({
        next: () => this.refreshCourseDetail(courseId, 'Module added.'),
        error: (err: unknown) => this.resourceFailed(err, 'Could not add this module.'),
      });
  }

  deleteModule(module: { id: number; title: string }): void {
    const courseId = this.courseId();
    if (!courseId) return;
    this.confirmationService.confirm({
      header: 'Delete Module',
      message: `Delete module "${module.title}"? Lessons inside it will become course-wide resources.`,
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Delete',
      rejectLabel: 'Cancel',
      acceptButtonStyleClass: 'p-button-danger',
      rejectButtonStyleClass: 'p-button-secondary p-button-outlined',
      accept: () => {
        this.savingResource.set(true);
        this.instructorService.deleteModule(module.id).subscribe({
          next: () => this.refreshCourseDetail(courseId, 'Module deleted.'),
          error: (err: unknown) => this.resourceFailed(err, 'Could not delete this module.'),
        });
      },
    });
  }

  chooseMaterialFile(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0] ?? null;
    if (file) {
      if (file.size > 25 * 1024 * 1024) {
        this.errorMessage.set(`File "${file.name}" exceeds the 25 MB limit.`);
      } else {
        this.selectedFile.set(file);
        this.errorMessage.set('');
      }
    }
    input.value = '';
  }

  onMaterialFileDropped(file: File): void {
    this.selectedFile.set(file);
    this.errorMessage.set('');
  }

  editMaterial(lesson: InstructorCourseLesson): void {
    this.clearMessages();
    this.activeForm.set('material');
    this.editingLessonId.set(lesson.id);
    this.selectedFile.set(null);
    this.materialForm.reset({
      title: lesson.title,
      materialType: lesson.materialType,
      moduleId: lesson.moduleId,
      content: lesson.content,
      mediaUrl: lesson.mediaUrl,
      durationMinutes: lesson.durationMinutes,
      isPreview: lesson.isPreview,
    });
  }

  saveMaterial(): void {
    const courseId = this.courseId();
    if (!courseId) return;
    this.clearMessages();
    if (this.materialForm.invalid) {
      this.materialForm.markAllAsTouched();
      return;
    }

    this.savingResource.set(true);
    const raw = this.materialForm.getRawValue();
    const lessonId = this.editingLessonId();
    const file = this.selectedFile();

    if (lessonId) {
      this.instructorService
        .updateLesson(lessonId, {
          title: raw.title.trim(),
          materialType: raw.materialType,
          moduleId: raw.moduleId,
          content: raw.content,
          mediaUrl: raw.mediaUrl.trim(),
          durationMinutes: Number(raw.durationMinutes),
          isPreview: raw.isPreview,
        })
        .subscribe({
          next: () => {
            if (file) {
              this.instructorService.uploadLessonAttachment(lessonId, file).subscribe({
                next: () =>
                  this.refreshCourseDetail(courseId, 'Learning material & attachment saved.'),
                error: (err: unknown) =>
                  this.resourceFailed(err, 'Lesson updated, but attachment upload failed.'),
              });
            } else {
              this.refreshCourseDetail(courseId, 'Learning material updated.');
            }
          },
          error: (err: unknown) => this.resourceFailed(err, 'Could not update this material.'),
        });
      return;
    }

    const formData = new FormData();
    formData.set('title', raw.title.trim());
    formData.set('materialType', raw.materialType);
    formData.set('content', raw.content);
    formData.set('mediaUrl', raw.mediaUrl.trim());
    formData.set('durationMinutes', String(raw.durationMinutes));
    if (raw.moduleId !== null) {
      formData.set('moduleId', String(raw.moduleId));
    }
    formData.set('isPreview', String(raw.isPreview));
    if (file) formData.set('file', file);

    this.instructorService.createLesson(courseId, formData).subscribe({
      next: () => this.refreshCourseDetail(courseId, 'Learning material added.'),
      error: (err: unknown) => this.resourceFailed(err, 'Could not add this material.'),
    });
  }

  deleteLesson(lesson: InstructorCourseLesson): void {
    const courseId = this.courseId();
    if (!courseId) return;
    this.confirmationService.confirm({
      header: 'Delete Material',
      message: `Delete lesson "${lesson.title}" and its attachments?`,
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Delete',
      rejectLabel: 'Cancel',
      acceptButtonStyleClass: 'p-button-danger',
      rejectButtonStyleClass: 'p-button-secondary p-button-outlined',
      accept: () => {
        this.savingResource.set(true);
        this.instructorService.deleteLesson(lesson.id).subscribe({
          next: () => {
            this.dashboardChanged.emit();
            this.refreshCourseDetail(courseId, 'Learning material deleted.');
          },
          error: (err: unknown) => this.resourceFailed(err, 'Could not delete this lesson.'),
        });
      },
    });
  }

  deleteAttachment(attachmentId: number, fileName: string): void {
    const courseId = this.courseId();
    if (!courseId) return;
    this.confirmationService.confirm({
      header: 'Remove Attachment',
      message: `Remove attachment "${fileName}" from this lesson?`,
      icon: 'pi pi-paperclip',
      acceptLabel: 'Remove',
      rejectLabel: 'Cancel',
      acceptButtonStyleClass: 'p-button-danger',
      rejectButtonStyleClass: 'p-button-secondary p-button-outlined',
      accept: () => {
        this.savingResource.set(true);
        this.instructorService.deleteAttachment(attachmentId).subscribe({
          next: () => {
            this.instructorService.getCourse(courseId).subscribe({
              next: (detail) => {
                this.setCourseDetail(detail);
                this.savingResource.set(false);
                this.toast('success', 'Attachment Removed', `"${fileName}" was removed.`);
              },
              error: (err: unknown) =>
                this.resourceFailed(err, 'Attachment removed, but failed to refresh course.'),
            });
          },
          error: (err: unknown) => this.resourceFailed(err, 'Could not remove attachment.'),
        });
      },
    });
  }

  editAssignment(assignment: InstructorAssignment): void {
    this.clearMessages();
    this.activeForm.set('assignment');
    this.editingAssignmentId.set(assignment.id);
    this.assignmentForm.reset({
      title: assignment.title,
      moduleId: assignment.moduleId,
      instructions: assignment.instructions,
      dueDate: assignment.dueDate ? assignment.dueDate.slice(0, 10) : '',
      maxPoints: assignment.maxPoints,
      allowedFileTypes: assignment.allowedFileTypes,
    });
  }

  saveAssignment(): void {
    const courseId = this.courseId();
    if (!courseId) return;
    this.clearMessages();
    if (this.assignmentForm.invalid) {
      this.assignmentForm.markAllAsTouched();
      return;
    }

    this.savingResource.set(true);
    const raw = this.assignmentForm.getRawValue();
    const dueDate = raw.dueDate ? new Date(`${raw.dueDate}T23:59:00`).toISOString() : null;
    const payload = {
      moduleId: raw.moduleId,
      title: raw.title.trim(),
      instructions: raw.instructions.trim(),
      dueDate,
      maxPoints: Number(raw.maxPoints),
      allowedFileTypes: raw.allowedFileTypes.trim() || 'pdf,zip,docx',
    };

    const assignmentId = this.editingAssignmentId();
    const request = assignmentId
      ? this.instructorService.updateAssignment(assignmentId, payload)
      : this.instructorService.createAssignment(courseId, payload);

    request.subscribe({
      next: () => {
        this.dashboardChanged.emit();
        this.refreshCourseDetail(
          courseId,
          assignmentId ? 'Assignment updated.' : 'Assignment added to the course.',
        );
      },
      error: (err: unknown) =>
        this.resourceFailed(
          err,
          assignmentId ? 'Could not update this assignment.' : 'Could not add this assignment.',
        ),
    });
  }

  deleteAssignment(assignment: InstructorAssignment): void {
    const courseId = this.courseId();
    if (!courseId) return;
    this.confirmationService.confirm({
      header: 'Delete Assignment',
      message: `Delete "${assignment.title}"? This permanently removes all student submissions and grades for this assignment.`,
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Delete',
      rejectLabel: 'Cancel',
      acceptButtonStyleClass: 'p-button-danger',
      rejectButtonStyleClass: 'p-button-secondary p-button-outlined',
      accept: () => {
        this.savingResource.set(true);
        this.clearMessages();
        this.instructorService.deleteAssignment(assignment.id).subscribe({
          next: () => {
            this.dashboardChanged.emit();
            this.refreshCourseDetail(courseId, 'Assignment deleted.');
          },
          error: (err: unknown) => this.resourceFailed(err, 'Could not delete this assignment.'),
        });
      },
    });
  }

  editAssessment(assessment: InstructorAssessment): void {
    this.clearMessages();
    this.activeForm.set('assessment');
    this.editingAssessmentId.set(assessment.id);

    const arr = this.assessmentForm.controls.questions;
    arr.clear();
    if (assessment.questions.length > 0) {
      for (const q of assessment.questions) {
        arr.push(
          this.createQuestionGroup({
            prompt: q.prompt,
            questionType: q.questionType,
            options: q.options.join(', '),
            correctAnswer: q.correctAnswer,
            points: q.points,
          }),
        );
      }
    } else {
      arr.push(this.createQuestionGroup());
    }

    this.assessmentForm.patchValue({
      title: assessment.title,
      moduleId: assessment.moduleId,
      description: assessment.description,
      dueDate: assessment.dueDate ? assessment.dueDate.slice(0, 10) : '',
      timeLimitMinutes: assessment.timeLimitMinutes,
      passingScore: assessment.passingScore,
    });
  }

  addQuestion(): void {
    this.assessmentForm.controls.questions.push(this.createQuestionGroup());
  }

  removeQuestion(index: number): void {
    if (this.assessmentForm.controls.questions.length > 1) {
      this.assessmentForm.controls.questions.removeAt(index);
    }
  }

  saveAssessment(): void {
    const courseId = this.courseId();
    if (!courseId) return;
    this.clearMessages();
    if (this.assessmentForm.invalid) {
      this.assessmentForm.markAllAsTouched();
      this.errorMessage.set('Please complete all required assessment and question fields.');
      return;
    }

    const raw = this.assessmentForm.getRawValue();
    const questions = raw.questions.map((q, index) => {
      const qType = q['questionType'] as 'mcq' | 'true_false' | 'short_answer';
      const options =
        qType === 'mcq'
          ? String(q['options'] ?? '')
              .split(',')
              .map((opt) => opt.trim())
              .filter(Boolean)
          : qType === 'true_false'
            ? ['True', 'False']
            : [];
      return {
        prompt: String(q['prompt'] ?? '').trim(),
        questionType: qType,
        options,
        correctAnswer: String(q['correctAnswer'] ?? '').trim(),
        points: Number(q['points'] ?? 2),
        position: index + 1,
      };
    });

    const invalidIdx = questions.findIndex(
      (q) =>
        q.prompt.length < 2 ||
        !q.correctAnswer ||
        (q.questionType === 'mcq' &&
          (q.options.length < 2 ||
            !q.options.some((opt) => opt.toLowerCase() === q.correctAnswer.toLowerCase()))),
    );
    if (invalidIdx >= 0) {
      this.errorMessage.set(
        `Check question ${invalidIdx + 1}: enter a prompt, at least 2 MCQ options, and a matching correct answer.`,
      );
      return;
    }

    this.savingResource.set(true);
    const dueDate = raw.dueDate ? new Date(`${raw.dueDate}T23:59:00`).toISOString() : null;
    const payload = {
      moduleId: raw.moduleId,
      title: raw.title.trim(),
      description: raw.description.trim(),
      timeLimitMinutes: Number(raw.timeLimitMinutes),
      passingScore: Number(raw.passingScore),
      dueDate,
      published: true,
      questions,
    };

    const assessmentId = this.editingAssessmentId();
    const request = assessmentId
      ? this.instructorService.updateAssessment(assessmentId, payload)
      : this.instructorService.createAssessment(courseId, payload);

    request.subscribe({
      next: () => {
        this.dashboardChanged.emit();
        this.refreshCourseDetail(
          courseId,
          assessmentId ? 'Assessment updated.' : 'Assessment published successfully.',
        );
      },
      error: (err: unknown) =>
        this.resourceFailed(
          err,
          assessmentId ? 'Could not update this assessment.' : 'Could not add this assessment.',
        ),
    });
  }

  deleteAssessment(assessment: InstructorAssessment): void {
    const courseId = this.courseId();
    if (!courseId) return;
    this.confirmationService.confirm({
      header: 'Delete Assessment',
      message: `Delete "${assessment.title}"? This permanently removes all student attempts and grades for this assessment.`,
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Delete',
      rejectLabel: 'Cancel',
      acceptButtonStyleClass: 'p-button-danger',
      rejectButtonStyleClass: 'p-button-secondary p-button-outlined',
      accept: () => {
        this.savingResource.set(true);
        this.clearMessages();
        this.instructorService.deleteAssessment(assessment.id).subscribe({
          next: () => {
            this.dashboardChanged.emit();
            this.refreshCourseDetail(courseId, 'Assessment deleted.');
          },
          error: (err: unknown) => this.resourceFailed(err, 'Could not delete this assessment.'),
        });
      },
    });
  }

  assignmentsForModule(moduleId: number | null): InstructorAssignment[] {
    return this.courseDetail()?.assignments.filter((a) => a.moduleId === moduleId) ?? [];
  }

  assessmentsForModule(moduleId: number | null): InstructorAssessment[] {
    return this.courseDetail()?.assessments.filter((a) => a.moduleId === moduleId) ?? [];
  }

  moduleHasResources(moduleId: number): boolean {
    const mod = this.courseDetail()?.modules.find((item) => item.id === moduleId);
    return Boolean(
      mod?.lessons.length ||
        this.assignmentsForModule(moduleId).length ||
        this.assessmentsForModule(moduleId).length,
    );
  }

  private createQuestionGroup(initial?: {
    prompt: string;
    questionType: 'mcq' | 'true_false' | 'short_answer';
    options: string;
    correctAnswer: string;
    points: number;
  }): FormGroup {
    return this.fb.nonNullable.group({
      prompt: [initial?.prompt ?? '', [Validators.required, Validators.minLength(2)]],
      questionType: [initial?.questionType ?? 'mcq', Validators.required],
      options: [initial?.options ?? ''],
      correctAnswer: [initial?.correctAnswer ?? '', Validators.required],
      points: [initial?.points ?? 2, [Validators.required, Validators.min(1), Validators.max(100)]],
    });
  }

  private resetAssessmentForm(moduleId: number | null): void {
    const arr = this.assessmentForm.controls.questions;
    arr.clear();
    arr.push(this.createQuestionGroup());
    this.assessmentForm.patchValue({
      title: '',
      moduleId,
      description: '',
      dueDate: '',
      timeLimitMinutes: 30,
      passingScore: 60,
    });
    this.assessmentForm.markAsPristine();
    this.assessmentForm.markAsUntouched();
  }

  private setCourseDetail(detail: InstructorCourseDetail): void {
    this.courseDetail.set(detail);
    this.courseId.set(detail.course.id);
    this.courseForm.reset({
      title: detail.course.title,
      categoryId: detail.course.categoryId,
      level: detail.course.level,
      description: detail.course.description,
      durationWeeks: detail.course.durationWeeks,
      price: detail.course.price,
      instructorId: detail.course.instructorId,
      thumbnailUrl: detail.course.thumbnailUrl ?? '',
    });
  }

  private refreshCourseDetail(courseId: number, message: string): void {
    this.instructorService.getCourse(courseId).subscribe({
      next: (detail) => {
        this.setCourseDetail(detail);
        this.savingResource.set(false);
        this.closeForm();
        this.successMessage.set(message);
        this.toast('success', 'Course Studio', message);
      },
      error: (err: unknown) =>
        this.resourceFailed(err, 'Saved successfully, but could not refresh course materials.'),
    });
  }

  private resourceFailed(error: unknown, fallback: string): void {
    this.savingResource.set(false);
    this.setError(error, fallback);
  }

  private setError(error: unknown, fallback: string): void {
    let msg = fallback;
    if (error instanceof HttpErrorResponse) {
      const body = error.error as ApiErrorResponse | undefined;
      msg = body?.error?.message ?? fallback;
    }
    this.errorMessage.set(msg);
    this.toast('error', 'Action Failed', msg);
  }

  private toast(severity: 'success' | 'error' | 'info' | 'warn', summary: string, detail: string): void {
    this.messageService.add({ severity, summary, detail, life: 3500 });
  }

  private clearMessages(): void {
    this.errorMessage.set('');
    this.successMessage.set('');
  }
}
