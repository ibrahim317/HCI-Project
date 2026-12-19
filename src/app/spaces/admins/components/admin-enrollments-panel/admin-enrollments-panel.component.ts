import { DatePipe } from '@angular/common';
import {
  Component,
  EventEmitter,
  inject,
  Input,
  OnChanges,
  OnInit,
  Output,
  signal,
  SimpleChanges,
} from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ConfirmationService, MessageService } from 'primeng/api';
import { Select } from 'primeng/select';
import { AdminEnrollment, AdminService } from '../../../../core/services/admin.service';
import { extractApiError } from '../../../../core/utils/ui.utils';

@Component({
  selector: 'app-admin-enrollments-panel',
  standalone: true,
  imports: [DatePipe, ReactiveFormsModule, Select],
  templateUrl: './admin-enrollments-panel.component.html',
  styleUrl: './admin-enrollments-panel.component.css',
})
export class AdminEnrollmentsPanelComponent implements OnInit, OnChanges {
  private readonly fb = inject(FormBuilder);
  private readonly adminService = inject(AdminService);
  private readonly messageService = inject(MessageService);
  private readonly confirmationService = inject(ConfirmationService);

  @Input() assignableCourseOptions: Array<{ label: string; value: number }> = [];
  @Input() activeStudentOptions: Array<{ label: string; value: number }> = [];
  @Input() refreshTrigger = 0;
  @Output() enrollmentsChanged = new EventEmitter<void>();

  readonly enrollments = signal<AdminEnrollment[]>([]);
  readonly enrollmentsLoading = signal(false);
  readonly enrollmentsError = signal('');
  readonly assigning = signal(false);
  readonly removingEnrollmentKey = signal('');

  readonly assignForm = this.fb.group({
    courseId: [null as number | null, Validators.required],
    studentId: [null as number | null, Validators.required],
  });

  ngOnInit(): void {
    this.assignForm.controls.courseId.valueChanges.subscribe(() => this.loadEnrollments());
    this.syncDefaultCourse();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['assignableCourseOptions']) {
      this.syncDefaultCourse();
    }
    if (changes['refreshTrigger'] && !changes['refreshTrigger'].firstChange) {
      this.loadEnrollments();
    }
  }

  loadEnrollments(): void {
    const courseId = this.assignForm.controls.courseId.value;
    this.enrollmentsError.set('');
    if (!courseId) {
      this.enrollments.set([]);
      this.enrollmentsLoading.set(false);
      return;
    }

    this.enrollmentsLoading.set(true);
    this.adminService.getEnrollments({ courseId }).subscribe({
      next: (res) => {
        this.enrollments.set(res.enrollments);
        this.enrollmentsLoading.set(false);
      },
      error: (err: unknown) => {
        this.enrollmentsError.set(extractApiError(err, 'Enrollments API is unavailable.'));
        this.enrollmentsLoading.set(false);
      },
    });
  }

  assignStudent(): void {
    if (this.assignForm.invalid) {
      this.assignForm.markAllAsTouched();
      return;
    }
    const { courseId, studentId } = this.assignForm.getRawValue();
    if (!courseId || !studentId) return;

    this.assigning.set(true);
    this.adminService.assignStudents({ courseId, studentId }).subscribe({
      next: () => {
        this.assigning.set(false);
        this.assignForm.controls.studentId.setValue(null);
        this.assignForm.markAsUntouched();
        this.loadEnrollments();
        this.enrollmentsChanged.emit();
        this.messageService.add({
          severity: 'success',
          summary: 'Student Assigned',
          detail: 'Student now has access to the selected course.',
          life: 3500,
        });
      },
      error: (err: unknown) => {
        this.assigning.set(false);
        this.messageService.add({
          severity: 'error',
          summary: 'Action Failed',
          detail: extractApiError(err, 'The requested action could not be completed.'),
          life: 3500,
        });
      },
    });
  }

  confirmRemoveStudent(enrollment: AdminEnrollment): void {
    this.confirmationService.confirm({
      header: 'Remove Enrollment',
      message: `Remove "${enrollment.studentName}" from "${enrollment.courseTitle}"?`,
      icon: 'pi pi-user-minus',
      acceptLabel: 'Remove',
      rejectLabel: 'Cancel',
      acceptButtonStyleClass: 'p-button-danger',
      rejectButtonStyleClass: 'p-button-secondary p-button-outlined',
      accept: () => {
        const key = `${enrollment.courseId}-${enrollment.studentId}`;
        this.removingEnrollmentKey.set(key);
        this.adminService
          .removeStudentFromCourse(enrollment.courseId, enrollment.studentId)
          .subscribe({
            next: () => {
              this.removingEnrollmentKey.set('');
              this.loadEnrollments();
              this.enrollmentsChanged.emit();
              this.messageService.add({
                severity: 'success',
                summary: 'Enrollment Removed',
                detail: `${enrollment.studentName} removed from course.`,
                life: 3500,
              });
            },
            error: (err: unknown) => {
              this.removingEnrollmentKey.set('');
              this.messageService.add({
                severity: 'error',
                summary: 'Action Failed',
                detail: extractApiError(err, 'The requested action could not be completed.'),
                life: 3500,
              });
            },
          });
      },
    });
  }

  private syncDefaultCourse(): void {
    const current = this.assignForm.controls.courseId.value;
    const stillExists = this.assignableCourseOptions.some((c) => c.value === current);
    if ((!current || !stillExists) && this.assignableCourseOptions.length > 0) {
      this.assignForm.controls.courseId.setValue(this.assignableCourseOptions[0].value);
    } else if (this.assignableCourseOptions.length === 0 && current !== null) {
      this.assignForm.controls.courseId.setValue(null);
    }
  }
}
