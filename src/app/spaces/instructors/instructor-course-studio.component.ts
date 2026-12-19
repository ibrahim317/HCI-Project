import { Component, EventEmitter, inject, Input, OnInit, Output, signal } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { ConfirmationService, MessageService } from 'primeng/api';
import type {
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
import { extractApiError } from '../../core/utils/ui.utils';
import { CourseMetadataFormComponent } from './components/course-metadata-form/course-metadata-form.component';
import { CurriculumResourceFormsComponent } from './components/curriculum-resource-forms/curriculum-resource-forms.component';
import { CurriculumResourceListComponent } from './components/curriculum-resource-list/curriculum-resource-list.component';
import { ManagedCoursesListComponent } from './components/managed-courses-list/managed-courses-list.component';

type MaterialType = InstructorCourseLesson['materialType'];
type StudioForm = 'module' | 'material' | 'assignment' | 'assessment' | null;

@Component({
  selector: 'app-instructor-course-studio',
  standalone: true,
  imports: [
    CourseMetadataFormComponent,
    CurriculumResourceFormsComponent,
    CurriculumResourceListComponent,
    ManagedCoursesListComponent,
  ],
  templateUrl: './instructor-course-studio.component.html',
  styleUrl: './instructor-course-studio.component.css',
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
        const msg =
          status === 'published' ? 'Course published successfully.' : 'Course draft saved.';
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
    const msg = extractApiError(error, fallback);
    this.errorMessage.set(msg);
    this.toast('error', 'Action Failed', msg);
  }

  private toast(
    severity: 'success' | 'error' | 'info' | 'warn',
    summary: string,
    detail: string,
  ): void {
    this.messageService.add({ severity, summary, detail, life: 3500 });
  }

  private clearMessages(): void {
    this.errorMessage.set('');
    this.successMessage.set('');
  }
}
