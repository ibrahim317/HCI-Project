import {
  Component,
  EventEmitter,
  inject,
  Input,
  OnChanges,
  Output,
  signal,
  SimpleChanges,
} from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Dialog } from 'primeng/dialog';
import type { Category, User } from '../../../../core/models/lms.models';
import { AdminCourse, AdminService } from '../../../../core/services/admin.service';
import { extractApiError, isControlInvalid } from '../../../../core/utils/ui.utils';

@Component({
  selector: 'app-course-modal-dialog',
  standalone: true,
  imports: [Dialog, ReactiveFormsModule],
  templateUrl: './course-modal-dialog.component.html',
  styleUrl: './course-modal-dialog.component.css',
})
export class CourseModalDialogComponent implements OnChanges {
  private readonly fb = inject(FormBuilder);
  private readonly adminService = inject(AdminService);

  @Input() visible = false;
  @Input() editingCourse: AdminCourse | null = null;
  @Input() categories: Category[] = [];
  @Input() instructorOptions: User[] = [];

  @Output() visibleChange = new EventEmitter<boolean>();
  @Output() courseSaved = new EventEmitter<string>();

  readonly savingCourse = signal(false);
  readonly courseFormError = signal('');
  readonly isInvalid = isControlInvalid;

  readonly courseForm = this.fb.group({
    title: this.fb.nonNullable.control('', [
      Validators.required,
      Validators.minLength(3),
      Validators.maxLength(200),
    ]),
    description: this.fb.nonNullable.control('', Validators.maxLength(4000)),
    categoryId: this.fb.control<number | null>(null),
    instructorId: this.fb.control<number | null>(null, Validators.required),
    level: this.fb.nonNullable.control<'beginner' | 'intermediate' | 'advanced' | 'all'>(
      'beginner',
      Validators.required,
    ),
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
    thumbnailUrl: this.fb.nonNullable.control('', Validators.maxLength(500)),
    status: this.fb.nonNullable.control<'draft' | 'published' | 'archived'>(
      'published',
      Validators.required,
    ),
  });

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['visible'] && this.visible) {
      this.courseFormError.set('');
      if (this.editingCourse) {
        this.courseForm.reset({
          title: this.editingCourse.title,
          description: this.editingCourse.description || '',
          categoryId: this.editingCourse.categoryId ?? null,
          instructorId: this.editingCourse.instructorId,
          level: this.editingCourse.level,
          durationWeeks: this.editingCourse.durationWeeks,
          price: this.editingCourse.price,
          thumbnailUrl: this.editingCourse.thumbnailUrl || '',
          status: this.editingCourse.status,
        });
      } else {
        this.courseForm.reset({
          title: '',
          description: '',
          categoryId: this.categories[0]?.id ?? null,
          instructorId: this.instructorOptions[0]?.id ?? null,
          level: 'beginner',
          durationWeeks: 4,
          price: 0,
          thumbnailUrl: '',
          status: 'published',
        });
      }
    }
  }

  close(): void {
    this.courseFormError.set('');
    this.visibleChange.emit(false);
  }

  saveCourse(): void {
    this.courseFormError.set('');
    if (this.courseForm.invalid) {
      this.courseForm.markAllAsTouched();
      return;
    }

    const raw = this.courseForm.getRawValue();
    if (!raw.instructorId) {
      this.courseFormError.set('Please select an instructor.');
      return;
    }

    this.savingCourse.set(true);
    const payload = {
      title: raw.title.trim(),
      description: raw.description.trim(),
      categoryId: raw.categoryId ?? null,
      instructorId: raw.instructorId,
      level: raw.level,
      durationWeeks: Number(raw.durationWeeks),
      price: Number(raw.price),
      thumbnailUrl: raw.thumbnailUrl.trim(),
      status: raw.status,
    };

    const editingId = this.editingCourse?.id ?? null;
    const request =
      editingId !== null
        ? this.adminService.updateCourse(editingId, payload)
        : this.adminService.createCourse(payload);

    request.subscribe({
      next: () => {
        this.savingCourse.set(false);
        this.visibleChange.emit(false);
        this.courseSaved.emit(editingId !== null ? 'Course updated.' : 'Course created.');
      },
      error: (err: unknown) => {
        this.savingCourse.set(false);
        this.courseFormError.set(
          extractApiError(err, 'Could not save course. Please check inputs.'),
        );
      },
    });
  }
}
