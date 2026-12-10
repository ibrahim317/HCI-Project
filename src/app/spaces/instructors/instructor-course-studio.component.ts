import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, EventEmitter, inject, Input, OnInit, Output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import type {
  ApiErrorResponse,
  Category,
  InstructorAssignment,
  InstructorAssessment,
  InstructorCourseDetail,
  InstructorCourseLesson,
  InstructorDashboardCourse,
} from '../../core/models/lms.models';
import { CatalogService } from '../../core/services/catalog.service';
import { InstructorService } from '../../core/services/instructor.service';

type MaterialType = InstructorCourseLesson['materialType'];

interface CourseDraft {
  title: string;
  categoryId: number | null;
  level: 'beginner' | 'intermediate' | 'advanced' | 'all';
  description: string;
  durationWeeks: number;
  price: number;
}

interface MaterialDraft {
  title: string;
  materialType: MaterialType;
  moduleId: number | null;
  content: string;
  mediaUrl: string;
  durationMinutes: number;
  isPreview: boolean;
}

interface AssignmentDraft {
  title: string;
  moduleId: number | null;
  instructions: string;
  dueDate: string;
  maxPoints: number;
  allowedFileTypes: string;
}

interface AssessmentDraft {
  title: string;
  moduleId: number | null;
  description: string;
  dueDate: string;
  timeLimitMinutes: number;
  passingScore: number;
  questions: AssessmentQuestionDraft[];
}

interface AssessmentQuestionDraft {
  prompt: string;
  questionType: 'mcq' | 'true_false' | 'short_answer';
  options: string;
  correctAnswer: string;
  points: number;
}

type StudioForm = 'module' | 'material' | 'assignment' | 'assessment' | null;

const emptyCourseDraft = (): CourseDraft => ({
  title: '',
  categoryId: null,
  level: 'intermediate',
  description: '',
  durationWeeks: 4,
  price: 0,
});

const emptyMaterialDraft = (): MaterialDraft => ({
  title: '',
  materialType: 'video',
  moduleId: null,
  content: '',
  mediaUrl: '',
  durationMinutes: 10,
  isPreview: false,
});

const emptyAssignmentDraft = (): AssignmentDraft => ({
  title: '',
  moduleId: null,
  instructions: '',
  dueDate: '',
  maxPoints: 20,
  allowedFileTypes: 'pdf,zip,docx',
});

const emptyAssessmentQuestion = (): AssessmentQuestionDraft => ({
  prompt: '',
  questionType: 'mcq',
  options: '',
  correctAnswer: '',
  points: 2,
});

const emptyAssessmentDraft = (): AssessmentDraft => ({
  title: '',
  moduleId: null,
  description: '',
  dueDate: '',
  timeLimitMinutes: 30,
  passingScore: 60,
  questions: [emptyAssessmentQuestion()],
});

@Component({
  selector: 'app-instructor-course-studio',
  standalone: true,
  imports: [DatePipe, FormsModule],
  template: `
    <div class="studio-grid">
      <section class="studio-card card-surface">
        <div class="studio-heading">
          <div>
            <h2>{{ courseId() ? 'Edit Course & Materials' : 'Create Course & Materials' }}</h2>
            <p>Set up your course, learning materials, assignments, and assessments.</p>
          </div>
          @if (courseId()) {
            <button type="button" class="reset-button" (click)="startNewCourse()">New course</button>
          }
        </div>

        @if (successMessage()) {
          <div class="notice success" role="status">{{ successMessage() }}</div>
        }
        @if (errorMessage()) {
          <div class="notice error" role="alert">{{ errorMessage() }}</div>
        }

        <form class="course-form" (ngSubmit)="saveCourse('draft')">
          <label class="field full-field">
            Course title*
            <input name="courseTitle" required minlength="3" maxlength="200" [(ngModel)]="courseDraft.title" placeholder="e.g., Human-Computer Interaction & UX Prototyping" />
          </label>
          <div class="field-row">
            <label class="field">
              Category*
              <select name="categoryId" required [(ngModel)]="courseDraft.categoryId">
                <option [ngValue]="null" disabled>Select a category</option>
                @for (category of categories(); track category.id) {
                  <option [ngValue]="category.id">{{ category.name }}</option>
                }
              </select>
            </label>
            <label class="field">
              Difficulty level*
              <select name="level" required [(ngModel)]="courseDraft.level">
                <option value="beginner">Beginner</option>
                <option value="intermediate">Intermediate</option>
                <option value="advanced">Advanced</option>
                <option value="all">All levels</option>
              </select>
            </label>
          </div>
          <label class="field full-field">
            Course description*
            <textarea name="courseDescription" required rows="3" maxlength="4000" [(ngModel)]="courseDraft.description" placeholder="Describe learning objectives, prerequisites, and outcomes..."></textarea>
          </label>
          <div class="field-row compact-fields">
            <label class="field">Duration (weeks)
              <input name="durationWeeks" type="number" min="1" max="104" required [(ngModel)]="courseDraft.durationWeeks" />
            </label>
            <label class="field">Price
              <input name="price" type="number" min="0" max="10000" step="0.01" required [(ngModel)]="courseDraft.price" />
            </label>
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
              <div><h3>Modules, Materials & Assessments</h3><p>{{ detail.course.title }}</p></div>
              <div class="material-actions">
                <button type="button" class="btn-outline-primary" (click)="openForm('module')">+ Add Module</button>
                <button type="button" class="btn-outline-primary" (click)="openForm('material')">+ Add Material</button>
                <button type="button" class="btn-outline-primary" (click)="openForm('assignment')">+ Add Assignment</button>
                <button type="button" class="btn-outline-primary" (click)="openForm('assessment')">+ Add Assessment</button>
              </div>
            </div>

            @if (activeForm() === 'module') {
              <form class="resource-form" (ngSubmit)="createModule()">
                <h4>Add course module</h4>
                <label class="field">Module title*<input name="moduleTitle" required minlength="2" [(ngModel)]="moduleDraft.title" /></label>
                <label class="field">Description<textarea name="moduleDescription" rows="2" [(ngModel)]="moduleDraft.description"></textarea></label>
                <div class="form-actions"><button type="button" class="reset-button" (click)="closeForm()">Cancel</button><button type="submit" class="btn-primary" [disabled]="savingResource()">Save module</button></div>
              </form>
            }

            @if (activeForm() === 'material') {
              <form class="resource-form" (ngSubmit)="saveMaterial()">
                <h4>{{ editingLessonId() ? 'Edit learning material' : 'Add learning material' }}</h4>
                <div class="field-row">
                  <label class="field">Material title*<input name="materialTitle" required minlength="2" [(ngModel)]="materialDraft.title" /></label>
                  <label class="field">Type*
                    <select name="materialType" [(ngModel)]="materialDraft.materialType">
                      <option value="video">Video</option><option value="reading">Reading</option><option value="multimedia">Multimedia</option><option value="attachment">Attachment</option>
                    </select>
                  </label>
                </div>
                <label class="field">Module
                  <select name="materialModuleId" [(ngModel)]="materialDraft.moduleId">
                    <option [ngValue]="null">Ungrouped</option>
                    @for (module of detail.modules; track module.id) { <option [ngValue]="module.id">{{ module.title }}</option> }
                  </select>
                </label>
                <label class="field">Learning content<textarea name="materialContent" rows="3" maxlength="20000" [(ngModel)]="materialDraft.content" placeholder="Lesson text, notes, or a short description"></textarea></label>
                <div class="field-row">
                  <label class="field">Media URL<input name="mediaUrl" maxlength="500" [(ngModel)]="materialDraft.mediaUrl" placeholder="https://..." /></label>
                  <label class="field">Duration (minutes)<input name="durationMinutes" type="number" min="0" max="600" [(ngModel)]="materialDraft.durationMinutes" /></label>
                </div>
                @if (!editingLessonId()) {
                  <label class="field">Upload material file<input type="file" (change)="chooseMaterialFile($event)" /></label>
                }
                <label class="checkbox-field"><input name="isPreview" type="checkbox" [(ngModel)]="materialDraft.isPreview" /> Make this lesson available as a course preview</label>
                <div class="form-actions"><button type="button" class="reset-button" (click)="closeForm()">Cancel</button><button type="submit" class="btn-primary" [disabled]="savingResource()">{{ editingLessonId() ? 'Save changes' : 'Add material' }}</button></div>
              </form>
            }

            @if (activeForm() === 'assignment') {
              <form class="resource-form" (ngSubmit)="createAssignment()">
                <h4>{{ editingAssignmentId() ? 'Edit assignment' : 'Add assignment' }}</h4>
                <label class="field">Assignment title*<input name="assignmentTitle" required minlength="2" [(ngModel)]="assignmentDraft.title" /></label>
                <label class="field">Instructions<textarea name="assignmentInstructions" rows="3" maxlength="10000" [(ngModel)]="assignmentDraft.instructions"></textarea></label>
                <div class="field-row">
                  <label class="field">Module
                    <select name="assignmentModuleId" [(ngModel)]="assignmentDraft.moduleId">
                      <option [ngValue]="null">Course-wide</option>
                      @for (module of detail.modules; track module.id) { <option [ngValue]="module.id">{{ module.title }}</option> }
                    </select>
                  </label>
                  <label class="field">Due date<input name="assignmentDueDate" type="date" [(ngModel)]="assignmentDraft.dueDate" /></label>
                </div>
                <div class="field-row">
                  <label class="field">Maximum points<input name="maxPoints" type="number" min="1" max="1000" required [(ngModel)]="assignmentDraft.maxPoints" /></label>
                  <label class="field">Allowed file types<input name="allowedFileTypes" maxlength="200" [(ngModel)]="assignmentDraft.allowedFileTypes" /></label>
                </div>
                <div class="form-actions"><button type="button" class="reset-button" (click)="closeForm()">Cancel</button><button type="submit" class="btn-primary" [disabled]="savingResource()">{{ editingAssignmentId() ? 'Save assignment' : 'Create assignment' }}</button></div>
              </form>
            }

            @if (activeForm() === 'assessment') {
              <form class="resource-form" (ngSubmit)="createAssessment()">
                <h4>{{ editingAssessmentId() ? 'Edit assessment' : 'Add assessment' }}</h4>
                <label class="field">Assessment title*<input name="assessmentTitle" required minlength="2" [(ngModel)]="assessmentDraft.title" /></label>
                <label class="field">Description<textarea name="assessmentDescription" rows="2" [(ngModel)]="assessmentDraft.description"></textarea></label>
                <div class="field-row">
                  <label class="field">Module
                    <select name="assessmentModuleId" [(ngModel)]="assessmentDraft.moduleId">
                      <option [ngValue]="null">Course-wide</option>
                      @for (module of detail.modules; track module.id) { <option [ngValue]="module.id">{{ module.title }}</option> }
                    </select>
                  </label>
                  <label class="field">Due date<input name="assessmentDueDate" type="date" [(ngModel)]="assessmentDraft.dueDate" /></label>
                </div>
                <div class="field-row">
                  <label class="field">Time limit (minutes)<input name="timeLimit" type="number" min="1" max="360" [(ngModel)]="assessmentDraft.timeLimitMinutes" /></label>
                  <label class="field">Passing score (%)<input name="passingScore" type="number" min="0" max="100" [(ngModel)]="assessmentDraft.passingScore" /></label>
                </div>
                @for (question of assessmentDraft.questions; track $index; let index = $index) {
                  <div class="question-fields">
                    <div class="question-heading">
                      <h5>Question {{ index + 1 }}</h5>
                      @if (assessmentDraft.questions.length > 1) {
                        <button type="button" class="remove-question" (click)="removeQuestion(index)">Remove</button>
                      }
                    </div>
                    <label class="field">Question prompt*<textarea name="questionPrompt-{{ index }}" required minlength="2" [(ngModel)]="question.prompt"></textarea></label>
                    <div class="field-row">
                      <label class="field">Question type
                        <select name="questionType-{{ index }}" [(ngModel)]="question.questionType">
                          <option value="mcq">Multiple choice</option><option value="true_false">True / False</option><option value="short_answer">Short answer</option>
                        </select>
                      </label>
                      <label class="field">Points<input name="questionPoints-{{ index }}" type="number" min="1" max="100" [(ngModel)]="question.points" /></label>
                    </div>
                    @if (question.questionType === 'mcq') {
                      <label class="field">Options (comma separated)<input name="questionOptions-{{ index }}" [(ngModel)]="question.options" placeholder="Option A, Option B, Option C" /></label>
                    }
                    <label class="field">Correct answer*<input name="correctAnswer-{{ index }}" required [(ngModel)]="question.correctAnswer" /></label>
                  </div>
                }
                <button type="button" class="add-question" (click)="addQuestion()">+ Add Question</button>
                <div class="form-actions"><button type="button" class="reset-button" (click)="closeForm()">Cancel</button><button type="submit" class="btn-primary" [disabled]="savingResource()">{{ editingAssessmentId() ? 'Save assessment' : 'Create assessment' }}</button></div>
              </form>
            }

            @if (detail.modules.length || detail.ungroupedLessons.length || detail.assignments.length || detail.assessments.length) {
              <div class="resource-list">
                @for (module of detail.modules; track module.id) {
                  <section class="module-block">
                    <div class="module-heading">
                      <h4><i class="pi pi-folder" aria-hidden="true"></i> {{ module.title }}</h4>
                      <div class="module-actions">
                        <button type="button" class="module-action" (click)="openForm('assignment', module.id)">+ Assignment</button>
                        <button type="button" class="module-action" (click)="openForm('assessment', module.id)">+ Assessment</button>
                      </div>
                    </div>
                    @for (lesson of module.lessons; track lesson.id) {
                      <div class="resource-row">
                        <span class="resource-symbol"><i class="pi" [class.pi-play-circle]="lesson.materialType === 'video'" [class.pi-file]="lesson.materialType !== 'video'" aria-hidden="true"></i></span>
                        <div class="resource-label"><strong>{{ lesson.title }}</strong><small>{{ lesson.materialType }} · {{ lesson.durationMinutes }} min</small></div>
                        @if (lesson.mediaUrl) { <a [href]="lesson.mediaUrl" target="_blank" rel="noopener noreferrer">Open</a> }
                        <button type="button" class="edit-resource" (click)="editMaterial(lesson)">Edit</button>
                      </div>
                    }
                    @for (assignment of assignmentsForModule(module.id); track assignment.id) {
                      <div class="resource-row">
                        <span class="resource-symbol assignment"><i class="pi pi-file-edit" aria-hidden="true"></i></span>
                        <div class="resource-label"><strong>{{ assignment.title }}</strong><small>Assignment · {{ assignment.maxPoints }} points @if (assignment.dueDate) { · Due {{ assignment.dueDate | date: 'mediumDate' }} }</small></div>
                        <button type="button" class="edit-resource" (click)="editAssignment(assignment)">Edit</button>
                        <button type="button" class="delete-resource" [disabled]="savingResource()" (click)="deleteAssignment(assignment)">Delete</button>
                      </div>
                    }
                    @for (assessment of assessmentsForModule(module.id); track assessment.id) {
                      <div class="resource-row">
                        <span class="resource-symbol quiz"><i class="pi pi-check-square" aria-hidden="true"></i></span>
                        <div class="resource-label"><strong>{{ assessment.title }}</strong><small>{{ assessment.questions.length }} questions · {{ assessment.timeLimitMinutes }} min @if (!assessment.published) { · Draft }</small></div>
                        <button type="button" class="edit-resource" (click)="editAssessment(assessment)">Edit</button>
                        <button type="button" class="delete-resource" [disabled]="savingResource()" (click)="deleteAssessment(assessment)">Delete</button>
                      </div>
                    }
                    @if (!moduleHasResources(module.id)) { <p class="no-module-lessons">No resources in this module yet.</p> }
                  </section>
                }
                @if (detail.ungroupedLessons.length || assignmentsForModule(null).length || assessmentsForModule(null).length) {
                  <section class="module-block ungrouped-block">
                    <h4><i class="pi pi-folder-open" aria-hidden="true"></i> Course-wide resources</h4>
                    @for (lesson of detail.ungroupedLessons; track lesson.id) {
                      <div class="resource-row">
                        <span class="resource-symbol"><i class="pi pi-file" aria-hidden="true"></i></span>
                        <div class="resource-label"><strong>{{ lesson.title }}</strong><small>{{ lesson.materialType }} · {{ lesson.durationMinutes }} min</small></div>
                        <button type="button" class="edit-resource" (click)="editMaterial(lesson)">Edit</button>
                      </div>
                    }
                    @for (assignment of assignmentsForModule(null); track assignment.id) {
                      <div class="resource-row">
                        <span class="resource-symbol assignment"><i class="pi pi-file-edit" aria-hidden="true"></i></span>
                        <div class="resource-label"><strong>{{ assignment.title }}</strong><small>Assignment · {{ assignment.maxPoints }} points @if (assignment.dueDate) { · Due {{ assignment.dueDate | date: 'mediumDate' }} }</small></div>
                        <button type="button" class="edit-resource" (click)="editAssignment(assignment)">Edit</button>
                        <button type="button" class="delete-resource" [disabled]="savingResource()" (click)="deleteAssignment(assignment)">Delete</button>
                      </div>
                    }
                    @for (assessment of assessmentsForModule(null); track assessment.id) {
                      <div class="resource-row">
                        <span class="resource-symbol quiz"><i class="pi pi-check-square" aria-hidden="true"></i></span>
                        <div class="resource-label"><strong>{{ assessment.title }}</strong><small>{{ assessment.questions.length }} questions · {{ assessment.timeLimitMinutes }} min @if (!assessment.published) { · Draft }</small></div>
                        <button type="button" class="edit-resource" (click)="editAssessment(assessment)">Edit</button>
                        <button type="button" class="delete-resource" [disabled]="savingResource()" (click)="deleteAssessment(assessment)">Delete</button>
                      </div>
                    }
                  </section>
                }
              </div>
            } @else {
              <div class="resource-empty">No materials added yet. Create a module, lesson, assignment, or assessment to get started.</div>
            }
          </div>
        } @else if (courseId() && detailsLoading()) {
          <div class="loading-note">Loading course materials...</div>
        }
      </section>

      <section class="managed-card card-surface">
        <div class="managed-heading">
          <div><h2>My Managed Courses</h2><p>Course activity and student completion at a glance.</p></div>
          <span>{{ courses.length }} total</span>
        </div>
        @if (courses.length === 0) {
          <div class="managed-empty"><i class="pi pi-book" aria-hidden="true"></i><p>Your created courses will appear here.</p></div>
        } @else {
          <div class="managed-list">
            @for (course of courses; track course.id) {
              <article class="managed-course" [class.selected]="courseId() === course.id">
                <div class="managed-title">
                  <h3>{{ course.title }}</h3>
                  <span class="managed-pending" [class.all-graded]="course.pendingCount === 0">
                    {{ course.pendingCount ? course.pendingCount + ' Pending' : 'All Graded' }}
                  </span>
                </div>
                <p>{{ course.studentCount }} Students <span>·</span> Avg. Completion: {{ course.averageProgress }}%</p>
                <div class="progress-track"><span [style.width.%]="course.averageProgress"></span></div>
                <div class="managed-actions">
                  <button type="button" class="btn-outline-primary" (click)="editCourse(course.id)">Edit Materials</button>
                  <button type="button" class="btn-primary" (click)="monitorProgress.emit(course.id)">Monitor Progress</button>
                </div>
              </article>
            }
          </div>
        }
      </section>
    </div>
  `,
  styles: `
    .studio-grid { display: grid; grid-template-columns: minmax(0, 1.08fr) minmax(320px, .92fr); align-items: start; gap: 20px; }
    .studio-card, .managed-card { min-width: 0; padding: 22px; border-radius: 16px; }
    .studio-heading, .managed-heading, .materials-heading { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; }
    h2 { font-size: 22px; }
    .studio-heading p, .managed-heading p, .materials-heading p { margin-top: 5px; color: var(--dark-gray); font-size: 13px; }
    .reset-button { padding: 8px 12px; border: 1px solid var(--primary); border-radius: 20px; background: var(--white); color: var(--primary); font-size: 13px; cursor: pointer; }
    .course-form { display: grid; gap: 13px; margin-top: 20px; }
    .field-row { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
    .field { display: flex; flex-direction: column; gap: 6px; min-width: 0; color: var(--black); font-size: 13px; font-weight: 500; }
    .field input, .field select, .field textarea { width: 100%; min-height: 39px; padding: 9px 11px; border: 1px solid #d5d5d5; border-radius: 7px; background: var(--white); color: var(--black); font: inherit; font-weight: 400; }
    .field textarea { min-height: 75px; resize: vertical; }
    .field input:focus, .field select:focus, .field textarea:focus { outline: 2px solid rgba(255, 120, 45, .2); border-color: var(--primary); }
    .compact-fields .field input { min-height: 37px; }
    .course-actions, .form-actions { display: flex; justify-content: flex-end; gap: 10px; margin-top: 3px; }
    .course-actions .btn-primary, .course-actions .btn-outline-primary { height: 40px; padding: 7px 17px; font-size: 14px; }
    .notice { margin-top: 12px; padding: 9px 11px; border-radius: 7px; font-size: 13px; }
    .notice.success { background: #eff9e9; color: #398616; }
    .notice.error { background: #fff0ef; color: #b42318; }
    .materials-section { margin-top: 24px; padding-top: 20px; border-top: 1px solid var(--light-grey); }
    .materials-heading { align-items: center; flex-wrap: wrap; }
    .materials-heading h3 { font-size: 18px; }
    .material-actions { display: flex; flex-wrap: wrap; gap: 7px; }
    .material-actions .btn-outline-primary { height: 34px; padding: 5px 10px; border-width: 1px; border-radius: 18px; font-size: 12px; }
    .resource-form { display: grid; gap: 12px; margin-top: 15px; padding: 16px; border: 1px solid #ffe0cf; border-radius: 11px; background: #fffaf7; }
    .resource-form h4 { font-size: 16px; }
    .resource-form .field-row { gap: 10px; }
    .form-actions { align-items: center; }
    .form-actions .btn-primary { height: 38px; padding: 6px 15px; font-size: 13px; }
    .checkbox-field { display: flex; align-items: center; gap: 8px; color: var(--dark-gray); font-size: 13px; }
    .checkbox-field input { accent-color: var(--primary); }
    .question-fields { display: grid; gap: 11px; padding: 13px; border-radius: 9px; background: var(--white); }
    .question-heading { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
    .question-fields h5 { font-size: 14px; }
    .add-question, .remove-question { width: fit-content; padding: 7px 10px; border: 1px solid #ffd1b7; border-radius: 18px; background: #fff; color: var(--pressed); font-size: 12px; cursor: pointer; }
    .resource-list { display: grid; gap: 8px; margin-top: 15px; }
    .module-block { display: grid; gap: 7px; padding: 10px; border-radius: 9px; background: #f7f7f7; }
    .module-heading { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 1px; }
    .module-heading h4, .ungrouped-block > h4 { margin: 0; font-size: 14px; }
    .module-heading h4 i, .ungrouped-block > h4 i { margin-right: 5px; color: var(--primary); }
    .module-actions { display: flex; flex-wrap: wrap; gap: 5px; }
    .module-action { padding: 5px 8px; border: 1px solid var(--primary); border-radius: 14px; background: var(--white); color: var(--primary); font-size: 11px; cursor: pointer; }
    .resource-row { display: flex; align-items: center; gap: 9px; min-width: 0; padding: 9px; border: 1px solid #eeeeee; border-radius: 8px; background: var(--white); }
    .resource-symbol { display: inline-flex; width: 32px; height: 32px; flex: 0 0 32px; align-items: center; justify-content: center; border-radius: 8px; background: #fff2ea; color: var(--primary); }
    .resource-symbol.assignment { background: #eef6ff; color: var(--blue); }
    .resource-symbol.quiz { background: #fff8e8; color: #c98500; }
    .resource-label { display: flex; flex: 1; flex-direction: column; min-width: 0; }
    .resource-label strong { overflow: hidden; font-size: 12px; text-overflow: ellipsis; white-space: nowrap; }
    .resource-label small { overflow: hidden; margin-top: 2px; color: var(--grey); font-size: 11px; text-overflow: ellipsis; white-space: nowrap; }
    .resource-row a, .edit-resource, .delete-resource { flex: 0 0 auto; padding: 5px 8px; border: 1px solid var(--primary); border-radius: 14px; background: var(--white); color: var(--primary); font-size: 11px; text-decoration: none; cursor: pointer; }
    .delete-resource { border-color: #e4a5a5; color: #b42318; }
    .delete-resource:disabled { opacity: .55; cursor: wait; }
    .resource-kind { color: var(--primary); font-size: 11px; }
    .no-module-lessons, .resource-empty { padding: 12px; color: var(--grey); font-size: 12px; }
    .managed-heading { align-items: center; margin-bottom: 15px; }
    .managed-heading > span { flex: 0 0 auto; color: var(--grey); font-size: 12px; }
    .managed-list { display: grid; gap: 12px; }
    .managed-course { padding: 14px; border: 1px solid transparent; border-radius: 12px; background: #f6f6f6; }
    .managed-course.selected { border-color: #ffbf9b; background: #fffaf7; }
    .managed-title { display: flex; align-items: flex-start; justify-content: space-between; gap: 10px; }
    .managed-title h3 { font-size: 14px; line-height: 1.35; }
    .managed-pending { flex: 0 0 auto; color: #d78a00; font-size: 11px; }
    .managed-pending.all-graded { color: var(--green); }
    .managed-course > p { margin: 8px 0; color: var(--dark-gray); font-size: 11px; }
    .managed-course > p span { padding: 0 4px; }
    .managed-course .progress-track { height: 5px; }
    .managed-actions { display: flex; flex-wrap: wrap; gap: 7px; margin-top: 9px; }
    .managed-actions .btn-primary, .managed-actions .btn-outline-primary { height: 30px; padding: 4px 11px; border-width: 1px; border-radius: 16px; font-size: 11px; }
    .managed-empty { padding: 50px 15px; color: var(--grey); text-align: center; }
    .managed-empty i { display: block; margin-bottom: 7px; color: var(--primary); font-size: 24px; }
    .managed-empty p, .loading-note { font-size: 13px; }
    .loading-note { padding: 14px 0; color: var(--dark-gray); }
    @media (max-width: 1000px) { .studio-grid { grid-template-columns: 1fr; } }
    @media (max-width: 620px) {
      .studio-card, .managed-card { padding: 16px 13px; }
      .field-row { grid-template-columns: 1fr; }
      .materials-heading { align-items: flex-start; }
      .material-actions { width: 100%; }
      .course-actions { justify-content: stretch; }
      .course-actions button { flex: 1; padding-inline: 8px; }
    }
  `,
})
export class InstructorCourseStudioComponent implements OnInit {
  @Input() courses: InstructorDashboardCourse[] = [];
  @Input()
  set resetRequest(value: number) {
    if (value > this.lastResetRequest) {
      this.lastResetRequest = value;
      this.startNewCourse();
    }
  }
  @Output() readonly dashboardChanged = new EventEmitter<void>();
  @Output() readonly monitorProgress = new EventEmitter<number>();

  private lastResetRequest = 0;
  private readonly instructorService = inject(InstructorService);
  private readonly catalogService = inject(CatalogService);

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
  readonly successMessage = signal('');
  readonly errorMessage = signal('');
  readonly selectedFile = signal<File | null>(null);

  courseDraft = emptyCourseDraft();
  materialDraft = emptyMaterialDraft();
  assignmentDraft = emptyAssignmentDraft();
  assessmentDraft = emptyAssessmentDraft();
  moduleDraft = { title: '', description: '' };

  ngOnInit(): void {
    this.catalogService.getCategories().subscribe({
      next: (response) => this.categories.set(response.categories),
      error: (error: unknown) => this.setError(error, 'Could not load course categories.'),
    });
  }

  startNewCourse(): void {
    this.courseId.set(null);
    this.courseDetail.set(null);
    this.courseDraft = emptyCourseDraft();
    this.activeForm.set(null);
    this.editingLessonId.set(null);
    this.editingAssignmentId.set(null);
    this.editingAssessmentId.set(null);
    this.selectedFile.set(null);
    this.clearMessages();
  }

  editCourse(courseId: number): void {
    this.clearMessages();
    this.courseId.set(courseId);
    this.courseDetail.set(null);
    this.detailsLoading.set(true);
    this.activeForm.set(null);
    this.instructorService.getCourse(courseId).subscribe({
      next: (detail) => {
        this.setCourseDetail(detail);
        this.detailsLoading.set(false);
      },
      error: (error: unknown) => {
        this.detailsLoading.set(false);
        this.setError(error, 'Could not load this course.');
      },
    });
  }

  saveCourse(status: 'draft' | 'published'): void {
    this.clearMessages();
    const payload = {
      title: this.courseDraft.title.trim(),
      description: this.courseDraft.description.trim(),
      categoryId: this.courseDraft.categoryId,
      level: this.courseDraft.level,
      durationWeeks: Number(this.courseDraft.durationWeeks),
      price: Number(this.courseDraft.price),
      status,
    };
    if (payload.title.length < 3 || !payload.description || !payload.categoryId) {
      this.errorMessage.set('Enter a course title, category, and description before saving.');
      return;
    }
    if (!Number.isInteger(payload.durationWeeks) || payload.durationWeeks < 1 || payload.durationWeeks > 104) {
      this.errorMessage.set('Course duration must be between 1 and 104 weeks.');
      return;
    }
    if (!Number.isFinite(payload.price) || payload.price < 0 || payload.price > 10000) {
      this.errorMessage.set('Course price must be between 0 and 10,000.');
      return;
    }

    this.savingCourse.set(true);
    const selectedId = this.courseId();
    const request = selectedId
      ? this.instructorService.updateCourse(selectedId, payload)
      : this.instructorService.createCourse(payload);
    request.subscribe({
      next: (response) => {
        const savedId = response.course.id;
        this.courseId.set(savedId);
        this.savingCourse.set(false);
        this.dashboardChanged.emit();
        this.editCourse(savedId);
        this.successMessage.set(status === 'published' ? 'Course published successfully.' : 'Course draft saved.');
      },
      error: (error: unknown) => {
        this.savingCourse.set(false);
        this.setError(error, 'Could not save this course.');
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
    this.materialDraft = emptyMaterialDraft();
    this.assignmentDraft = emptyAssignmentDraft();
    this.assessmentDraft = emptyAssessmentDraft();
    if (form === 'assignment') this.assignmentDraft.moduleId = moduleId;
    if (form === 'assessment') this.assessmentDraft.moduleId = moduleId;
    this.moduleDraft = { title: '', description: '' };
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
    this.savingResource.set(true);
    this.clearMessages();
    this.instructorService.createModule(courseId, {
      title: this.moduleDraft.title.trim(),
      description: this.moduleDraft.description.trim(),
    }).subscribe({
      next: () => this.refreshCourseDetail(courseId, 'Module added.'),
      error: (error: unknown) => this.resourceFailed(error, 'Could not add this module.'),
    });
  }

  chooseMaterialFile(event: Event): void {
    const file = (event.target as HTMLInputElement).files?.[0] ?? null;
    this.selectedFile.set(file);
  }

  editMaterial(lesson: InstructorCourseLesson): void {
    this.clearMessages();
    this.activeForm.set('material');
    this.editingLessonId.set(lesson.id);
    this.selectedFile.set(null);
    this.materialDraft = {
      title: lesson.title,
      materialType: lesson.materialType,
      moduleId: lesson.moduleId,
      content: lesson.content,
      mediaUrl: lesson.mediaUrl,
      durationMinutes: lesson.durationMinutes,
      isPreview: lesson.isPreview,
    };
  }

  editAssignment(assignment: InstructorAssignment): void {
    this.clearMessages();
    this.activeForm.set('assignment');
    this.editingAssignmentId.set(assignment.id);
    this.assignmentDraft = {
      title: assignment.title,
      moduleId: assignment.moduleId,
      instructions: assignment.instructions,
      dueDate: assignment.dueDate ? assignment.dueDate.slice(0, 10) : '',
      maxPoints: assignment.maxPoints,
      allowedFileTypes: assignment.allowedFileTypes,
    };
  }

  editAssessment(assessment: InstructorAssessment): void {
    this.clearMessages();
    this.activeForm.set('assessment');
    this.editingAssessmentId.set(assessment.id);
    this.assessmentDraft = {
      title: assessment.title,
      moduleId: assessment.moduleId,
      description: assessment.description,
      dueDate: assessment.dueDate ? assessment.dueDate.slice(0, 10) : '',
      timeLimitMinutes: assessment.timeLimitMinutes,
      passingScore: assessment.passingScore,
      questions: assessment.questions.map((question) => ({
        prompt: question.prompt,
        questionType: question.questionType,
        options: question.options.join(', '),
        correctAnswer: question.correctAnswer,
        points: question.points,
      })),
    };
  }

  assignmentsForModule(moduleId: number | null): InstructorAssignment[] {
    return this.courseDetail()?.assignments.filter((assignment) => assignment.moduleId === moduleId) ?? [];
  }

  assessmentsForModule(moduleId: number | null): InstructorAssessment[] {
    return this.courseDetail()?.assessments.filter((assessment) => assessment.moduleId === moduleId) ?? [];
  }

  moduleHasResources(moduleId: number): boolean {
    const module = this.courseDetail()?.modules.find((item) => item.id === moduleId);
    return Boolean(
      module?.lessons.length
      || this.assignmentsForModule(moduleId).length
      || this.assessmentsForModule(moduleId).length,
    );
  }

  deleteAssignment(assignment: InstructorAssignment): void {
    const courseId = this.courseId();
    if (!courseId || !window.confirm(
      `Delete "${assignment.title}"? This permanently removes all student submissions and grades for this assignment.`,
    )) return;

    this.savingResource.set(true);
    this.clearMessages();
    this.instructorService.deleteAssignment(assignment.id).subscribe({
      next: () => {
        this.dashboardChanged.emit();
        this.refreshCourseDetail(courseId, 'Assignment deleted.');
      },
      error: (error: unknown) => this.resourceFailed(error, 'Could not delete this assignment.'),
    });
  }

  deleteAssessment(assessment: InstructorAssessment): void {
    const courseId = this.courseId();
    if (!courseId || !window.confirm(
      `Delete "${assessment.title}"? This permanently removes all student attempts and grades for this assessment.`,
    )) return;

    this.savingResource.set(true);
    this.clearMessages();
    this.instructorService.deleteAssessment(assessment.id).subscribe({
      next: () => {
        this.dashboardChanged.emit();
        this.refreshCourseDetail(courseId, 'Assessment deleted.');
      },
      error: (error: unknown) => this.resourceFailed(error, 'Could not delete this assessment.'),
    });
  }

  addQuestion(): void {
    this.assessmentDraft.questions.push(emptyAssessmentQuestion());
  }

  removeQuestion(index: number): void {
    if (this.assessmentDraft.questions.length > 1) {
      this.assessmentDraft.questions.splice(index, 1);
    }
  }

  saveMaterial(): void {
    const courseId = this.courseId();
    if (!courseId) return;
    this.savingResource.set(true);
    this.clearMessages();
    const lessonId = this.editingLessonId();
    if (lessonId) {
      this.instructorService.updateLesson(lessonId, {
        ...this.materialDraft,
        title: this.materialDraft.title.trim(),
        moduleId: this.materialDraft.moduleId,
        mediaUrl: this.materialDraft.mediaUrl.trim(),
      }).subscribe({
        next: () => this.refreshCourseDetail(courseId, 'Learning material updated.'),
        error: (error: unknown) => this.resourceFailed(error, 'Could not update this material.'),
      });
      return;
    }

    const formData = new FormData();
    formData.set('title', this.materialDraft.title.trim());
    formData.set('materialType', this.materialDraft.materialType);
    formData.set('content', this.materialDraft.content);
    formData.set('mediaUrl', this.materialDraft.mediaUrl.trim());
    formData.set('durationMinutes', String(this.materialDraft.durationMinutes));
    if (this.materialDraft.moduleId !== null) {
      formData.set('moduleId', String(this.materialDraft.moduleId));
    }
    formData.set('isPreview', String(this.materialDraft.isPreview));
    const file = this.selectedFile();
    if (file) formData.set('file', file);

    this.instructorService.createLesson(courseId, formData).subscribe({
      next: () => this.refreshCourseDetail(courseId, 'Learning material added.'),
      error: (error: unknown) => this.resourceFailed(error, 'Could not add this material.'),
    });
  }

  createAssignment(): void {
    const courseId = this.courseId();
    if (!courseId) return;
    this.savingResource.set(true);
    this.clearMessages();
    const dueDate = this.assignmentDraft.dueDate
      ? new Date(`${this.assignmentDraft.dueDate}T23:59:00`).toISOString()
      : null;
    const payload = {
      ...this.assignmentDraft,
      title: this.assignmentDraft.title.trim(),
      instructions: this.assignmentDraft.instructions.trim(),
      dueDate,
    };
    const assignmentId = this.editingAssignmentId();
    const request = assignmentId
      ? this.instructorService.updateAssignment(assignmentId, payload)
      : this.instructorService.createAssignment(courseId, payload);
    request.subscribe({
      next: () => {
        this.dashboardChanged.emit();
        this.refreshCourseDetail(courseId, assignmentId ? 'Assignment updated.' : 'Assignment added to the course.');
      },
      error: (error: unknown) => this.resourceFailed(error, assignmentId ? 'Could not update this assignment.' : 'Could not add this assignment.'),
    });
  }

  createAssessment(): void {
    const courseId = this.courseId();
    if (!courseId) return;
    this.savingResource.set(true);
    this.clearMessages();
    const questions = this.assessmentDraft.questions.map((question, index) => {
      const options = question.questionType === 'mcq'
        ? question.options.split(',').map((option) => option.trim()).filter(Boolean)
        : question.questionType === 'true_false' ? ['True', 'False'] : [];
      return {
        prompt: question.prompt.trim(),
        questionType: question.questionType,
        options,
        correctAnswer: question.correctAnswer.trim(),
        points: Number(question.points),
        position: index + 1,
      };
    });
    const invalidQuestionIndex = questions.findIndex((question) =>
      question.prompt.length < 2
      || !question.correctAnswer
      || (question.questionType === 'mcq' && (
        question.options.length < 2
        || !question.options.some((option) => option.toLowerCase() === question.correctAnswer.toLowerCase())
      )),
    );
    if (invalidQuestionIndex >= 0) {
      this.savingResource.set(false);
      this.errorMessage.set(`Check question ${invalidQuestionIndex + 1}: enter a prompt, valid options, and a matching correct answer.`);
      return;
    }
    const dueDate = this.assessmentDraft.dueDate
      ? new Date(`${this.assessmentDraft.dueDate}T23:59:00`).toISOString()
      : null;
    const payload = {
      moduleId: this.assessmentDraft.moduleId,
      title: this.assessmentDraft.title.trim(),
      description: this.assessmentDraft.description.trim(),
      timeLimitMinutes: Number(this.assessmentDraft.timeLimitMinutes),
      passingScore: Number(this.assessmentDraft.passingScore),
      dueDate,
      published: true,
      questions,
    };
    const assessmentId = this.editingAssessmentId();
    const request = assessmentId
      ? this.instructorService.updateAssessment(assessmentId, payload)
      : this.instructorService.createAssessment(courseId, payload);
    request.subscribe({
      next: () => this.refreshCourseDetail(
        courseId,
        assessmentId ? 'Assessment updated.' : 'Assessment published successfully.',
      ),
      error: (error: unknown) => this.resourceFailed(
        error,
        assessmentId ? 'Could not update this assessment.' : 'Could not add this assessment.',
      ),
    });
  }

  private setCourseDetail(detail: InstructorCourseDetail): void {
    this.courseDetail.set(detail);
    this.courseId.set(detail.course.id);
    this.courseDraft = {
      title: detail.course.title,
      categoryId: detail.course.categoryId,
      level: detail.course.level,
      description: detail.course.description,
      durationWeeks: detail.course.durationWeeks,
      price: detail.course.price,
    };
  }

  private refreshCourseDetail(courseId: number, message: string): void {
    this.instructorService.getCourse(courseId).subscribe({
      next: (detail) => {
        this.setCourseDetail(detail);
        this.savingResource.set(false);
        this.closeForm();
        this.successMessage.set(message);
      },
      error: (error: unknown) => this.resourceFailed(error, 'Saved successfully, but could not refresh course materials.'),
    });
  }

  private resourceFailed(error: unknown, fallback: string): void {
    this.savingResource.set(false);
    this.setError(error, fallback);
  }

  private setError(error: unknown, fallback: string): void {
    if (error instanceof HttpErrorResponse) {
      const body = error.error as ApiErrorResponse | undefined;
      this.errorMessage.set(body?.error?.message ?? fallback);
      return;
    }
    this.errorMessage.set(fallback);
  }

  private clearMessages(): void {
    this.errorMessage.set('');
    this.successMessage.set('');
  }
}
