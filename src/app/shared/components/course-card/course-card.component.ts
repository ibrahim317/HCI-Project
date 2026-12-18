import { Component, inject, Input } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { CourseSummary } from '../../../core/models/lms.models';
import { CoursePricePipe } from '../../../core/pipes/course-price.pipe';
import { DurationWeeksPipe } from '../../../core/pipes/duration-weeks.pipe';
import { CatalogService } from '../../../core/services/catalog.service';

@Component({
  selector: 'app-course-card',
  standalone: true,
  imports: [RouterLink, CoursePricePipe, DurationWeeksPipe],
  template: `
    <article class="course-card" [class.is-list]="mode === 'list'">
      <div class="cover-wrap">
        <img [src]="coverUrl" [alt]="course.title" loading="lazy" />
        <span class="cat-badge">{{ course.categoryName }}</span>
      </div>

      <div class="card-body">
        <div class="card-top">
          <p class="instructor">
            <span>by </span>
            <strong>{{ course.instructorName }}</strong>
          </p>
          <h3 class="course-title">
            <a [routerLink]="['/courses', course.id]">{{ course.title }}</a>
          </h3>

          <div class="meta-row">
            <span class="meta-item">
              <i class="pi pi-clock" aria-hidden="true"></i>
              {{ course.durationWeeks | durationWeeks }}
            </span>
            <span class="meta-item">
              <i class="pi pi-users" aria-hidden="true"></i>
              {{ course.studentCount }} {{ course.studentCount === 1 ? 'Student' : 'Students' }}
            </span>
            @if (mode === 'list') {
              <span class="meta-item">
                <i class="pi pi-chart-bar" aria-hidden="true"></i>
                {{ course.level }}
              </span>
              <span class="meta-item">
                <i class="pi pi-book" aria-hidden="true"></i>
                {{ course.lessonCount }} Lessons
              </span>
            }
          </div>
        </div>

        <div class="card-footer">
          <span class="price" [class.is-free]="course.price <= 0">
            {{ course.price | coursePrice }}
          </span>
          <a [routerLink]="['/courses', course.id]" class="view-more">View More</a>
        </div>
      </div>
    </article>
  `,
  styles: `
    .course-card {
      display: flex;
      flex-direction: column;
      background: var(--white);
      border: 1px solid var(--light-grey);
      border-radius: 20px;
      overflow: hidden;
      transition: transform 0.22s ease, box-shadow 0.22s ease, border-color 0.22s ease;
    }

    .course-card:hover {
      transform: translateY(-6px);
      box-shadow: var(--shadow);
      border-color: transparent;
    }

    .course-card:hover .course-title {
      color: var(--primary);
    }

    .cover-wrap {
      position: relative;
      width: 100%;
      aspect-ratio: 410 / 250;
      background: var(--white-grey);
      overflow: hidden;
    }

    .cover-wrap img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      display: block;
    }

    .cat-badge {
      position: absolute;
      top: 16px;
      left: 16px;
      padding: 6px 12px;
      border-radius: 8px;
      background: var(--black);
      color: var(--white);
      font-size: 14px;
      font-weight: 500;
      line-height: 1.2;
    }

    .card-body {
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      flex: 1;
      padding: 20px;
      gap: 16px;
    }

    .card-top {
      display: flex;
      flex-direction: column;
      gap: 10px;
    }

    .instructor {
      font-size: 15px;
      color: var(--dark-gray);
    }

    .instructor strong {
      color: var(--black);
      font-weight: 500;
    }

    .course-title {
      font-size: 20px;
      line-height: 1.25;
      transition: color 0.2s ease;
    }

    .meta-row {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 18px;
      margin-top: 4px;
      color: var(--dark-gray);
      font-size: 15px;
      text-transform: capitalize;
    }

    .meta-item {
      display: inline-flex;
      align-items: center;
      gap: 6px;
    }

    .meta-item i {
      color: var(--primary);
      font-size: 14px;
    }

    .card-footer {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding-top: 14px;
      border-top: 1px solid var(--light-grey);
    }

    .price {
      font-size: 18px;
      font-weight: 600;
      color: var(--red);
    }

    .price.is-free {
      color: var(--green);
    }

    .view-more {
      font-size: 17px;
      font-weight: 500;
      color: var(--black);
      transition: color 0.2s ease;
    }

    .view-more:hover {
      color: var(--primary);
    }

    .course-card.is-list {
      flex-direction: row;
    }

    .course-card.is-list .cover-wrap {
      width: 360px;
      flex-shrink: 0;
      aspect-ratio: auto;
      min-height: 230px;
    }

    @media (max-width: 760px) {
      .course-card.is-list {
        flex-direction: column;
      }

      .course-card.is-list .cover-wrap {
        width: 100%;
        min-height: 200px;
      }
    }
  `,
})
export class CourseCardComponent {
  private readonly catalog = inject(CatalogService);

  @Input({ required: true }) course!: CourseSummary;
  @Input() mode: 'grid' | 'list' = 'grid';

  get coverUrl(): string {
    return this.catalog.getCourseCover(this.course);
  }
}
