import { DatePipe } from '@angular/common';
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
import { ProgressBar } from 'primeng/progressbar';
import { TableModule } from 'primeng/table';
import { Tag } from 'primeng/tag';
import type {
  InstructorCourseProgress,
  InstructorDashboardCourse,
} from '../../../../core/models/lms.models';
import { InstructorService } from '../../../../core/services/instructor.service';
import { extractApiError, getInitials } from '../../../../core/utils/ui.utils';

@Component({
  selector: 'app-instructor-progress-panel',
  standalone: true,
  imports: [DatePipe, ProgressBar, TableModule, Tag],
  templateUrl: './student-progress-panel.component.html',
  styleUrl: './student-progress-panel.component.css',
})
export class StudentProgressPanelComponent implements OnChanges {
  private readonly instructorService = inject(InstructorService);

  @Input() courses: InstructorDashboardCourse[] = [];
  @Input() selectedCourseId: number | null = null;
  @Output() courseIdChange = new EventEmitter<number>();

  readonly courseProgress = signal<InstructorCourseProgress | null>(null);
  readonly progressLoading = signal(false);
  readonly progressError = signal('');

  readonly initials = (name: string) => getInitials(name, 'ST');

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['selectedCourseId'] || changes['courses']) {
      const targetId = this.selectedCourseId ?? this.courses[0]?.id ?? null;
      if (targetId && targetId !== this.courseProgress()?.courseId && !this.progressLoading()) {
        this.loadCourseProgress(targetId);
      }
    }
  }

  changeProgressCourse(event: Event): void {
    const courseId = Number((event.target as HTMLSelectElement).value);
    if (Number.isInteger(courseId) && courseId > 0) {
      this.courseIdChange.emit(courseId);
      this.loadCourseProgress(courseId);
    }
  }

  private loadCourseProgress(courseId: number): void {
    this.progressLoading.set(true);
    this.progressError.set('');
    this.courseProgress.set(null);
    this.instructorService.getCourseProgress(courseId).subscribe({
      next: (progress) => {
        this.courseProgress.set(progress);
        this.progressLoading.set(false);
      },
      error: (err: unknown) => {
        this.progressError.set(extractApiError(err, 'Could not load student progress.'));
        this.progressLoading.set(false);
      },
    });
  }
}
