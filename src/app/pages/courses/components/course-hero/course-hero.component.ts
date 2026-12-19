import { Component, EventEmitter, inject, Input, Output } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { CourseDetailPayload } from '../../../../core/models/lms.models';
import { CoursePricePipe } from '../../../../core/pipes/course-price.pipe';
import { DurationWeeksPipe } from '../../../../core/pipes/duration-weeks.pipe';
import { AuthService } from '../../../../core/services/auth.service';

@Component({
  selector: 'app-course-hero',
  standalone: true,
  imports: [RouterLink, CoursePricePipe, DurationWeeksPipe],
  templateUrl: './course-hero.component.html',
  styleUrl: './course-hero.component.css',
})
export class CourseHeroComponent {
  readonly auth = inject(AuthService);

  @Input({ required: true }) detail!: CourseDetailPayload;
  @Input({ required: true }) coverUrl!: string;
  @Input() enrollLoading = false;
  @Input() enrollError = '';
  @Input() enrollSuccess = '';

  @Output() goToAuth = new EventEmitter<void>();
  @Output() enrollNow = new EventEmitter<number>();
}
