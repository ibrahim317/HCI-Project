import { DatePipe } from '@angular/common';
import { Component, EventEmitter, inject, Input, Output, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import type { CourseDetailPayload, CourseReviewsPayload } from '../../../../core/models/lms.models';
import { CatalogService } from '../../../../core/services/catalog.service';
import { extractApiError } from '../../../../core/utils/ui.utils';

@Component({
  selector: 'app-course-reviews-tab',
  standalone: true,
  imports: [DatePipe, ReactiveFormsModule],
  templateUrl: './course-reviews-tab.component.html',
  styleUrl: './course-reviews-tab.component.css',
})
export class CourseReviewsTabComponent {
  private readonly fb = inject(FormBuilder);
  private readonly catalog = inject(CatalogService);

  @Input({ required: true }) detail!: CourseDetailPayload;
  @Input() reviewsPayload: CourseReviewsPayload | null = null;
  @Output() reviewsUpdated = new EventEmitter<CourseReviewsPayload>();

  readonly starLevels = [1, 2, 3, 4, 5];
  readonly Math = Math;

  readonly reviewLoading = signal(false);
  readonly reviewError = signal('');
  readonly reviewSuccess = signal('');

  readonly reviewForm = this.fb.nonNullable.group({
    rating: [5, [Validators.required, Validators.min(1), Validators.max(5)]],
    comment: ['', [Validators.required, Validators.minLength(3)]],
  });

  ratingPercent(star: number): number {
    if (!this.reviewsPayload || this.reviewsPayload.totalReviews === 0) return 0;
    const count = this.reviewsPayload.breakdown[star] ?? 0;
    return Math.round((count / this.reviewsPayload.totalReviews) * 100);
  }

  submitReview(courseId: number): void {
    this.reviewError.set('');
    this.reviewSuccess.set('');
    if (this.reviewForm.invalid) {
      this.reviewForm.markAllAsTouched();
      this.reviewError.set('Please choose a rating and write at least 3 characters.');
      return;
    }

    this.reviewLoading.set(true);
    const { rating, comment } = this.reviewForm.getRawValue();
    this.catalog.submitCourseReview(courseId, { rating, comment }).subscribe({
      next: () => {
        this.reviewLoading.set(false);
        this.reviewSuccess.set('Your review has been saved.');
        this.reviewForm.reset({ rating: 5, comment: '' });
        this.catalog.getCourseReviews(courseId).subscribe({
          next: (res) => this.reviewsUpdated.emit(res),
          error: () => undefined,
        });
      },
      error: (err: unknown) => {
        this.reviewLoading.set(false);
        this.reviewError.set(extractApiError(err, 'Could not submit review.'));
      },
    });
  }
}
