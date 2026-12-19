import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { debounceTime, distinctUntilChanged } from 'rxjs';
import type { Category, CourseSummary } from '../../core/models/lms.models';
import { CatalogService } from '../../core/services/catalog.service';
import { BreadcrumbComponent } from '../../shared/components/breadcrumb/breadcrumb.component';
import { CourseCardComponent } from '../../shared/components/course-card/course-card.component';
import { StateCardComponent } from '../../shared/components/state-card/state-card.component';
import { CourseFiltersSidebarComponent } from './components/course-filters-sidebar/course-filters-sidebar.component';

@Component({
  selector: 'app-course-listing-page',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    BreadcrumbComponent,
    CourseCardComponent,
    StateCardComponent,
    CourseFiltersSidebarComponent,
  ],
  templateUrl: './course-listing.page.html',
  styleUrl: './course-listing.page.css',
})
export class CourseListingPage implements OnInit {
  private readonly catalog = inject(CatalogService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  readonly searchControl = new FormControl('', { nonNullable: true });
  readonly viewMode = signal<'grid' | 'list'>('grid');
  readonly categories = signal<Category[]>([]);
  readonly rawCourses = signal<CourseSummary[]>([]);
  readonly loading = signal(true);
  readonly errorMessage = signal('');

  readonly selectedCategory = signal('');
  readonly selectedLevel = signal('all');
  readonly selectedPrice = signal<'all' | 'free' | 'paid'>('all');
  readonly minRating = signal<number>(0);
  readonly sort = signal<'newest' | 'popular' | 'rating' | 'price_asc' | 'price_desc'>('newest');
  readonly page = signal(1);
  readonly totalPages = signal(1);
  readonly totalCount = signal(0);

  readonly priceOptions: Array<{ label: string; value: 'all' | 'free' | 'paid' }> = [
    { label: 'All', value: 'all' },
    { label: 'Free', value: 'free' },
    { label: 'Paid', value: 'paid' },
  ];

  readonly levelOptions = [
    { label: 'All Levels', value: 'all' },
    { label: 'Beginner', value: 'beginner' },
    { label: 'Intermediate', value: 'intermediate' },
    { label: 'Advanced', value: 'advanced' },
  ];

  readonly ratingOptions = [{ value: 0 }, { value: 4 }, { value: 3 }];

  readonly visibleCourses = computed(() => this.rawCourses());

  readonly totalCategoryCourses = computed(() =>
    this.categories().reduce((sum, cat) => sum + cat.courseCount, 0),
  );

  readonly pageNumbers = computed(() =>
    Array.from({ length: this.totalPages() }, (_, idx) => idx + 1),
  );

  readonly hasActiveFilters = computed(
    () =>
      Boolean(this.searchControl.value.trim()) ||
      Boolean(this.selectedCategory()) ||
      this.selectedLevel() !== 'all' ||
      this.selectedPrice() !== 'all' ||
      this.minRating() > 0,
  );

  ngOnInit(): void {
    this.catalog.getCategories().subscribe({
      next: (res) => this.categories.set(res.categories),
      error: () => undefined,
    });

    this.route.queryParamMap.subscribe((params) => {
      const cat = params.get('category') ?? '';
      const search = params.get('search') ?? '';
      const level = params.get('level') ?? 'all';
      const priceParam = params.get('price');
      const price: 'all' | 'free' | 'paid' =
        priceParam === 'free' || priceParam === 'paid' ? priceParam : 'all';
      const ratingNum = Math.max(0, Number(params.get('minRating') ?? '0') || 0);
      const pageNum = Math.max(1, Number(params.get('page') ?? '1') || 1);

      this.selectedCategory.set(cat);
      this.selectedLevel.set(level);
      this.selectedPrice.set(price);
      this.minRating.set(ratingNum);
      this.page.set(pageNum);
      if (this.searchControl.value !== search) {
        this.searchControl.setValue(search, { emitEvent: false });
      }
      this.fetchCourses();
    });

    this.searchControl.valueChanges
      .pipe(debounceTime(250), distinctUntilChanged())
      .subscribe((term) => {
        void this.router.navigate([], {
          relativeTo: this.route,
          queryParams: { search: term.trim() || null, page: 1 },
          queryParamsHandling: 'merge',
        });
      });
  }

  selectCategory(slug: string): void {
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { category: slug || null, page: 1 },
      queryParamsHandling: 'merge',
    });
  }

  selectLevel(level: string): void {
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { level: level === 'all' ? null : level, page: 1 },
      queryParamsHandling: 'merge',
    });
  }

  selectPrice(price: 'all' | 'free' | 'paid'): void {
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { price: price === 'all' ? null : price, page: 1 },
      queryParamsHandling: 'merge',
    });
  }

  selectRating(minRating: number): void {
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { minRating: minRating > 0 ? minRating : null, page: 1 },
      queryParamsHandling: 'merge',
    });
  }

  onSortChange(value: string): void {
    this.sort.set(value as 'newest' | 'popular' | 'rating' | 'price_asc' | 'price_desc');
    this.page.set(1);
    this.fetchCourses();
  }

  goToPage(nextPage: number): void {
    if (nextPage < 1 || nextPage > this.totalPages()) return;
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { page: nextPage },
      queryParamsHandling: 'merge',
    });
  }

  resetFilters(): void {
    this.selectedPrice.set('all');
    this.minRating.set(0);
    this.sort.set('newest');
    this.searchControl.setValue('', { emitEvent: false });
    void this.router.navigate(['/courses']);
  }

  private fetchCourses(): void {
    this.loading.set(true);
    this.errorMessage.set('');
    this.catalog
      .getCourses({
        search: this.searchControl.value.trim(),
        category: this.selectedCategory(),
        level: this.selectedLevel(),
        price: this.selectedPrice(),
        minRating: this.minRating(),
        sort: this.sort(),
        page: this.page(),
        limit: 8,
      })
      .subscribe({
        next: (res) => {
          this.rawCourses.set(res.items);
          this.totalPages.set(res.pagination.totalPages);
          this.totalCount.set(res.pagination.total);
          this.loading.set(false);
        },
        error: () => {
          this.errorMessage.set('Failed to load courses. Make sure the API server is running.');
          this.loading.set(false);
        },
      });
  }
}
