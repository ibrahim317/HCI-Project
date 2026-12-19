import { Component, EventEmitter, Input, Output } from '@angular/core';
import type { Category } from '../../../../core/models/lms.models';

@Component({
  selector: 'app-course-filters-sidebar',
  standalone: true,
  templateUrl: './course-filters-sidebar.component.html',
  styleUrl: './course-filters-sidebar.component.css',
})
export class CourseFiltersSidebarComponent {
  @Input() categories: Category[] = [];
  @Input() totalCategoryCourses = 0;
  @Input() selectedCategory = '';
  @Input() selectedPrice: 'all' | 'free' | 'paid' = 'all';
  @Input() selectedLevel = 'all';
  @Input() minRating = 0;
  @Input() priceOptions: Array<{ label: string; value: 'all' | 'free' | 'paid' }> = [];
  @Input() levelOptions: Array<{ label: string; value: string }> = [];
  @Input() ratingOptions: Array<{ value: number }> = [];

  @Output() categoryChange = new EventEmitter<string>();
  @Output() priceChange = new EventEmitter<'all' | 'free' | 'paid'>();
  @Output() levelChange = new EventEmitter<string>();
  @Output() ratingChange = new EventEmitter<number>();
}
