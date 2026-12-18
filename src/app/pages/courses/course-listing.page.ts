import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { debounceTime, distinctUntilChanged } from 'rxjs';
import type { Category, CourseSummary } from '../../core/models/lms.models';
import { CatalogService } from '../../core/services/catalog.service';
import { BreadcrumbComponent } from '../../shared/components/breadcrumb/breadcrumb.component';
import { CourseCardComponent } from '../../shared/components/course-card/course-card.component';

@Component({
  selector: 'app-course-listing-page',
  standalone: true,
  imports: [ReactiveFormsModule, BreadcrumbComponent, CourseCardComponent],
  template: `
    <app-breadcrumb [items]="[{ label: 'Homepage', link: '/' }, { label: 'Courses' }]" />

    <section class="courses-page">
      <div class="learnsphere-container listing-layout">
        <!-- Main Content -->
        <div class="listing-main">
          <div class="listing-toolbar">
            <h1>All Courses</h1>

            <div class="toolbar-controls">
              <div class="search-box">
                <input
                  type="search"
                  [formControl]="searchControl"
                  placeholder="Search courses..."
                  aria-label="Search courses"
                />
                <i class="pi pi-search" aria-hidden="true"></i>
              </div>

              <select
                class="sort-select"
                [value]="sort()"
                (change)="onSortChange($any($event.target).value)"
                aria-label="Sort courses"
              >
                <option value="newest">Newest</option>
                <option value="popular">Most Popular</option>
                <option value="rating">Highest Rated</option>
                <option value="price_asc">Price: Low to High</option>
                <option value="price_desc">Price: High to Low</option>
              </select>

              <div class="view-toggle" role="group" aria-label="Course layout view">
                <button
                  type="button"
                  [class.is-active]="viewMode() === 'grid'"
                  aria-label="Grid view"
                  (click)="viewMode.set('grid')"
                >
                  <i class="pi pi-th-large"></i>
                </button>
                <button
                  type="button"
                  [class.is-active]="viewMode() === 'list'"
                  aria-label="List view"
                  (click)="viewMode.set('list')"
                >
                  <i class="pi pi-bars"></i>
                </button>
              </div>
            </div>
          </div>

          @if (hasActiveFilters()) {
            <div class="active-bar">
              <span>Showing {{ totalCount() }} matching course(s)</span>
              <button type="button" class="clear-link" (click)="resetFilters()">Clear All Filters</button>
            </div>
          }

          @if (loading()) {
            <div class="loading-box">Loading courses...</div>
          } @else if (errorMessage()) {
            <div class="error-box">{{ errorMessage() }}</div>
          } @else if (visibleCourses().length === 0) {
            <div class="empty-box card-surface">
              <h3>No Courses Found</h3>
              <p>Try adjusting your search query, category, level, or price filters.</p>
              <button type="button" class="btn-primary" (click)="resetFilters()">Reset Filters</button>
            </div>
          } @else {
            <div
              class="courses-results"
              [class.grid-mode]="viewMode() === 'grid'"
              [class.list-mode]="viewMode() === 'list'"
            >
              @for (course of visibleCourses(); track course.id) {
                <app-course-card [course]="course" [mode]="viewMode()" />
              }
            </div>

            @if (totalPages() > 1) {
              <nav class="pagination" aria-label="Course pages">
                <button
                  type="button"
                  class="page-btn"
                  [disabled]="page() <= 1"
                  aria-label="Previous page"
                  (click)="goToPage(page() - 1)"
                >
                  <i class="pi pi-angle-left"></i>
                </button>

                @for (p of pageNumbers(); track p) {
                  <button
                    type="button"
                    class="page-btn"
                    [class.is-active]="p === page()"
                    (click)="goToPage(p)"
                  >
                    {{ p }}
                  </button>
                }

                <button
                  type="button"
                  class="page-btn"
                  [disabled]="page() >= totalPages()"
                  aria-label="Next page"
                  (click)="goToPage(page() + 1)"
                >
                  <i class="pi pi-angle-right"></i>
                </button>
              </nav>
            }
          }
        </div>

        <!-- Filter Sidebar -->
        <aside class="filter-sidebar" aria-label="Course filters">
          <div class="filter-group">
            <h3>Course Category</h3>
            <label class="filter-option">
              <input
                type="radio"
                name="category"
                [checked]="selectedCategory() === ''"
                (change)="selectCategory('')"
              />
              <span>All Categories</span>
              <span class="count">{{ totalCategoryCourses() }}</span>
            </label>
            @for (cat of categories(); track cat.id) {
              <label class="filter-option">
                <input
                  type="radio"
                  name="category"
                  [checked]="selectedCategory() === cat.slug"
                  (change)="selectCategory(cat.slug)"
                />
                <span>{{ cat.name }}</span>
                <span class="count">{{ cat.courseCount }}</span>
              </label>
            }
          </div>

          <div class="filter-group">
            <h3>Price</h3>
            @for (opt of priceOptions; track opt.value) {
              <label class="filter-option">
                <input
                  type="radio"
                  name="price"
                  [checked]="selectedPrice() === opt.value"
                  (change)="selectPrice(opt.value)"
                />
                <span>{{ opt.label }}</span>
              </label>
            }
          </div>

          <div class="filter-group">
            <h3>Level</h3>
            @for (lvl of levelOptions; track lvl.value) {
              <label class="filter-option">
                <input
                  type="radio"
                  name="level"
                  [checked]="selectedLevel() === lvl.value"
                  (change)="selectLevel(lvl.value)"
                />
                <span>{{ lvl.label }}</span>
              </label>
            }
          </div>

          <div class="filter-group">
            <h3>Review</h3>
            @for (r of ratingOptions; track r.value) {
              <label class="filter-option">
                <input
                  type="radio"
                  name="rating"
                  [checked]="minRating() === r.value"
                  (change)="selectRating(r.value)"
                />
                <span class="star-label">
                  @if (r.value > 0) {
                    @for (s of [1, 2, 3, 4, 5]; track s) {
                      <i
                        class="pi"
                        [class.pi-star-fill]="s <= r.value"
                        [class.pi-star]="s > r.value"
                      ></i>
                    }
                    <span>&amp; Up</span>
                  } @else {
                    <span>All Ratings</span>
                  }
                </span>
              </label>
            }
          </div>
        </aside>
      </div>
    </section>
  `,
  styles: `
    .courses-page {
      padding: 56px 0 40px;
    }

    .listing-layout {
      display: grid;
      grid-template-columns: minmax(0, 1fr) 280px;
      gap: 36px;
      align-items: start;
    }

    .listing-toolbar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 20px;
      flex-wrap: wrap;
      margin-bottom: 24px;
    }

    .listing-toolbar h1 {
      font-size: 36px;
    }

    .toolbar-controls {
      display: flex;
      align-items: center;
      gap: 16px;
      flex-wrap: wrap;
    }

    .search-box {
      position: relative;
      display: flex;
      align-items: center;
    }

    .search-box input {
      width: 240px;
      height: 40px;
      padding: 0 36px 0 12px;
      border: none;
      border-bottom: 1px solid var(--black);
      font-size: 16px;
      outline: none;
      background: transparent;
    }

    .search-box input:focus {
      border-bottom-color: var(--primary);
    }

    .search-box i {
      position: absolute;
      right: 8px;
      color: var(--black);
      pointer-events: none;
    }

    .sort-select {
      height: 40px;
      padding: 0 12px;
      border: 1px solid var(--light-grey);
      border-radius: 8px;
      background: var(--white);
      color: var(--black);
      font-size: 15px;
      cursor: pointer;
    }

    .view-toggle {
      display: inline-flex;
      align-items: center;
      gap: 8px;
    }

    .view-toggle button {
      width: 36px;
      height: 36px;
      border-radius: 8px;
      border: 1px solid var(--light-grey);
      background: var(--white);
      color: var(--black);
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      justify-content: center;
    }

    .view-toggle button.is-active {
      border-color: var(--primary);
      color: var(--primary);
      background: var(--white-grey);
    }

    .active-bar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 10px 16px;
      border-radius: 10px;
      background: var(--white-grey);
      margin-bottom: 24px;
      font-size: 15px;
      color: var(--dark-gray);
    }

    .clear-link {
      border: none;
      background: transparent;
      color: var(--primary);
      font-weight: 600;
      cursor: pointer;
    }

    .courses-results.grid-mode {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 28px;
    }

    .courses-results.list-mode {
      display: flex;
      flex-direction: column;
      gap: 24px;
    }

    .loading-box,
    .error-box,
    .empty-box {
      padding: 48px 24px;
      text-align: center;
      color: var(--dark-gray);
    }

    .empty-box {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 14px;
    }

    .error-box {
      border-radius: 16px;
      background: #fff3ee;
      border: 1px solid var(--primary);
      color: var(--black);
    }

    .pagination {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 12px;
      margin-top: 40px;
    }

    .page-btn {
      width: 48px;
      height: 48px;
      border-radius: 50%;
      border: 1px solid var(--light-grey);
      background: var(--white);
      color: var(--black);
      font-size: 17px;
      font-weight: 500;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      transition: background-color 0.2s ease, color 0.2s ease, border-color 0.2s ease;
    }

    .page-btn.is-active {
      background: var(--black);
      color: var(--white);
      border-color: var(--black);
    }

    .page-btn:hover:not(:disabled):not(.is-active) {
      border-color: var(--primary);
      color: var(--primary);
    }

    .page-btn:disabled {
      opacity: 0.45;
      cursor: not-allowed;
    }

    .filter-sidebar {
      display: flex;
      flex-direction: column;
      gap: 28px;
    }

    .filter-group h3 {
      font-size: 20px;
      margin-bottom: 14px;
    }

    .filter-option {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 6px 0;
      font-size: 16px;
      color: var(--dark-gray);
      cursor: pointer;
    }

    .filter-option input {
      accent-color: var(--primary);
      width: 16px;
      height: 16px;
      cursor: pointer;
    }

    .filter-option .count {
      margin-left: auto;
      color: var(--grey);
      font-size: 15px;
    }

    .star-label {
      display: inline-flex;
      align-items: center;
      gap: 4px;
    }

    .star-label i {
      color: var(--orange);
      font-size: 13px;
    }

    @media (max-width: 980px) {
      .listing-layout {
        grid-template-columns: 1fr;
      }

      .filter-sidebar {
        order: -1;
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        padding: 20px;
        border: 1px solid var(--light-grey);
        border-radius: 16px;
      }
    }

    @media (max-width: 680px) {
      .courses-results.grid-mode,
      .filter-sidebar {
        grid-template-columns: 1fr;
      }
    }
  `,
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

  readonly ratingOptions = [
    { value: 0 },
    { value: 4 },
    { value: 3 },
  ];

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
    this.sort.set(value as typeof this.sort extends () => infer T ? T : never);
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
