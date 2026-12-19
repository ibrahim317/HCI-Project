import { Component, Input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ProgressBar } from 'primeng/progressbar';
import { Tag } from 'primeng/tag';
import type { EnrolledCourseItem } from '../../../../core/models/lms.models';
import { GradeLetterPipe } from '../../../../core/pipes/grade-letter.pipe';

@Component({
  selector: 'app-enrolled-course-card',
  standalone: true,
  imports: [RouterLink, ProgressBar, Tag, GradeLetterPipe],
  templateUrl: './enrolled-course-card.component.html',
  styleUrl: './enrolled-course-card.component.css',
})
export class EnrolledCourseCardComponent {
  @Input({ required: true }) course!: EnrolledCourseItem;
  @Input({ required: true }) coverUrl!: string;
}
