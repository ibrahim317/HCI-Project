import { TitleCasePipe } from '@angular/common';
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
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ConfirmationService, MessageService } from 'primeng/api';
import { Tag } from 'primeng/tag';
import { debounceTime, distinctUntilChanged } from 'rxjs';
import { AdminCourse, AdminService } from '../../../../core/services/admin.service';
import { extractApiError } from '../../../../core/utils/ui.utils';

@Component({
  selector: 'app-admin-courses-panel',
  standalone: true,
  imports: [TitleCasePipe, ReactiveFormsModule, RouterLink, Tag],
  templateUrl: './admin-courses-panel.component.html',
  styleUrl: './admin-courses-panel.component.css',
})
export class AdminCoursesPanelComponent implements OnInit, OnChanges {
  private readonly fb = inject(FormBuilder);
  private readonly adminService = inject(AdminService);
  private readonly messageService = inject(MessageService);
  private readonly confirmationService = inject(ConfirmationService);

  @Input() refreshTrigger = 0;
  @Output() coursesChanged = new EventEmitter<void>();

  readonly courses = signal<AdminCourse[]>([]);
  readonly coursesLoading = signal(true);
  readonly coursesError = signal('');
  readonly busyCourseId = signal<number | null>(null);

  readonly courseFilterForm = this.fb.nonNullable.group({
    search: [''],
    status: [''],
  });

  ngOnInit(): void {
    this.courseFilterForm.valueChanges
      .pipe(
        debounceTime(220),
        distinctUntilChanged((a, b) => JSON.stringify(a) === JSON.stringify(b)),
      )
      .subscribe(() => this.loadCourses());

    this.loadCourses();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['refreshTrigger'] && !changes['refreshTrigger'].firstChange) {
      this.loadCourses();
    }
  }

  courseStatusSeverity(
    status: 'draft' | 'published' | 'archived',
  ): 'success' | 'warn' | 'secondary' {
    if (status === 'published') return 'success';
    if (status === 'draft') return 'warn';
    return 'secondary';
  }

  loadCourses(): void {
    this.coursesLoading.set(true);
    this.coursesError.set('');
    const { search, status } = this.courseFilterForm.getRawValue();
    this.adminService
      .getCourses({
        search: search.trim() || undefined,
        status: (status || undefined) as 'draft' | 'published' | 'archived' | undefined,
      })
      .subscribe({
        next: (res) => {
          this.courses.set(res.courses);
          this.coursesLoading.set(false);
        },
        error: (err: unknown) => {
          this.coursesError.set(extractApiError(err, 'Courses API is unavailable.'));
          this.coursesLoading.set(false);
        },
      });
  }

  confirmArchiveCourse(course: AdminCourse): void {
    this.confirmationService.confirm({
      header: 'Archive Course',
      message: `Archive "${course.title}"? Students will no longer see it in the public catalog.`,
      icon: 'pi pi-inbox',
      acceptLabel: 'Archive',
      rejectLabel: 'Cancel',
      rejectButtonStyleClass: 'p-button-secondary p-button-outlined',
      accept: () => {
        this.busyCourseId.set(course.id);
        this.adminService.archiveCourse(course.id).subscribe({
          next: () => this.finishCourseAction(`Course "${course.title}" archived.`),
          error: (err: unknown) => this.handleActionError(err),
        });
      },
    });
  }

  restoreCourse(course: AdminCourse): void {
    this.busyCourseId.set(course.id);
    this.adminService.restoreCourse(course.id).subscribe({
      next: () => this.finishCourseAction(`Course "${course.title}" restored to active.`),
      error: (err: unknown) => this.handleActionError(err),
    });
  }

  confirmDeleteCourse(course: AdminCourse): void {
    this.confirmationService.confirm({
      header: 'Delete Course',
      message: `Permanently delete "${course.title}" and all associated lessons, enrollments, and submissions?`,
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Delete',
      rejectLabel: 'Cancel',
      acceptButtonStyleClass: 'p-button-danger',
      rejectButtonStyleClass: 'p-button-secondary p-button-outlined',
      accept: () => {
        this.busyCourseId.set(course.id);
        this.adminService.deleteCourse(course.id).subscribe({
          next: () => this.finishCourseAction(`Course "${course.title}" deleted.`),
          error: (err: unknown) => this.handleActionError(err),
        });
      },
    });
  }

  private finishCourseAction(detail: string): void {
    this.busyCourseId.set(null);
    this.messageService.add({
      severity: 'success',
      summary: 'Courses Updated',
      detail,
      life: 3500,
    });
    this.loadCourses();
    this.coursesChanged.emit();
  }

  private handleActionError(err: unknown): void {
    this.busyCourseId.set(null);
    this.messageService.add({
      severity: 'error',
      summary: 'Action Failed',
      detail: extractApiError(err, 'The requested action could not be completed.'),
      life: 3500,
    });
  }
}
