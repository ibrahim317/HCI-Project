import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import type {
  Category,
  CourseQueryParams,
  CourseSummary,
  HomePayload,
  PaginatedCourses,
} from '../models/lms.models';

@Injectable({ providedIn: 'root' })
export class CatalogService {
  private readonly http = inject(HttpClient);

  getHome(): Observable<HomePayload> {
    return this.http.get<HomePayload>('/api/home');
  }

  getCategories(): Observable<{ categories: Category[] }> {
    return this.http.get<{ categories: Category[] }>('/api/categories');
  }

  getCourses(query: CourseQueryParams = {}): Observable<PaginatedCourses> {
    let params = new HttpParams();
    if (query.search) params = params.set('search', query.search);
    if (query.category) params = params.set('category', query.category);
    if (query.level && query.level !== 'all') params = params.set('level', query.level);
    if (query.instructorId) params = params.set('instructorId', String(query.instructorId));
    if (query.sort) params = params.set('sort', query.sort);
    if (query.page) params = params.set('page', String(query.page));
    if (query.limit) params = params.set('limit', String(query.limit));

    return this.http.get<PaginatedCourses>('/api/courses', { params });
  }

  getCourseCover(course: Pick<CourseSummary, 'id' | 'thumbnailUrl'>): string {
    if (course.thumbnailUrl) return course.thumbnailUrl;
    const idx = ((Math.max(1, course.id) - 1) % 6) + 1;
    return `/assets/course-${idx}.png`;
  }
}
