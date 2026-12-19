import { Component, EventEmitter, Input, Output } from '@angular/core';
import { ProgressBar } from 'primeng/progressbar';
import { Tag } from 'primeng/tag';
import type { InstructorDashboardCourse } from '../../../../core/models/lms.models';

@Component({
  selector: 'app-managed-courses-list',
  standalone: true,
  imports: [ProgressBar, Tag],
  templateUrl: './managed-courses-list.component.html',
  styleUrl: './managed-courses-list.component.css',
})
export class ManagedCoursesListComponent {
  @Input() courses: InstructorDashboardCourse[] = [];
  @Input() selectedCourseId: number | null = null;

  @Output() editCourse = new EventEmitter<number>();
  @Output() monitorProgress = new EventEmitter<number>();
  @Output() deleteCourse = new EventEmitter<InstructorDashboardCourse>();
}
