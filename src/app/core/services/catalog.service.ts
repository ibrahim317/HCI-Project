import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import type {
  Category,
  CourseDetailPayload,
  CourseDiscussion,
  CourseQueryParams,
  CourseReview,
  CourseReviewsPayload,
  CourseSummary,
  HomePayload,
  PaginatedCourses,
} from '../models/lms.models';
import { AuthService } from './auth.service';

@Injectable({ providedIn: 'root' })
export class CatalogService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);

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
    if (query.price && query.price !== 'all') params = params.set('price', query.price);
    if (query.minRating && query.minRating > 0) params = params.set('minRating', String(query.minRating));
    if (query.instructorId) params = params.set('instructorId', String(query.instructorId));
    if (query.sort) params = params.set('sort', query.sort);
    if (query.page) params = params.set('page', String(query.page));
    if (query.limit) params = params.set('limit', String(query.limit));

    return this.http.get<PaginatedCourses>('/api/courses', { params });
  }

  getCourseDetail(courseId: number): Observable<CourseDetailPayload> {
    return this.http.get<CourseDetailPayload>(`/api/courses/${courseId}`, {
      headers: this.optionalAuthHeaders(),
    });
  }

  getCourseReviews(courseId: number): Observable<CourseReviewsPayload> {
    return this.http.get<CourseReviewsPayload>(`/api/courses/${courseId}/reviews`);
  }

  submitCourseReview(
    courseId: number,
    payload: { rating: number; comment: string },
  ): Observable<{ review: CourseReview }> {
    return this.http.post<{ review: CourseReview }>(`/api/courses/${courseId}/reviews`, payload, {
      headers: this.optionalAuthHeaders(),
    });
  }

  getCourseDiscussions(
    courseId: number,
    lessonId?: number,
  ): Observable<{ discussions: CourseDiscussion[] }> {
    let params = new HttpParams();
    if (lessonId) params = params.set('lessonId', String(lessonId));
    return this.http.get<{ discussions: CourseDiscussion[] }>(
      `/api/courses/${courseId}/discussions`,
      { params },
    );
  }

  postCourseDiscussion(
    courseId: number,
    payload: { content: string; lessonId?: number | null; parentId?: number | null },
  ): Observable<{ discussion: CourseDiscussion }> {
    return this.http.post<{ discussion: CourseDiscussion }>(
      `/api/courses/${courseId}/discussions`,
      payload,
      { headers: this.optionalAuthHeaders() },
    );
  }

  updateCourseDiscussion(
    courseId: number,
    discussionId: number,
    content: string,
  ): Observable<{ discussion: CourseDiscussion }> {
    return this.http.patch<{ discussion: CourseDiscussion }>(
      `/api/courses/${courseId}/discussions/${discussionId}`,
      { content },
      { headers: this.optionalAuthHeaders() },
    );
  }

  deleteCourseDiscussion(
    courseId: number,
    discussionId: number,
  ): Observable<{ deleted: boolean; id: number }> {
    return this.http.delete<{ deleted: boolean; id: number }>(
      `/api/courses/${courseId}/discussions/${discussionId}`,
      { headers: this.optionalAuthHeaders() },
    );
  }

  getCourseCover(course: Pick<CourseSummary, 'id' | 'thumbnailUrl'>): string {
    if (course.thumbnailUrl) return course.thumbnailUrl;
    const idx = ((Math.max(1, course.id) - 1) % 6) + 1;
    return `/assets/course-${idx}.png`;
  }

  private optionalAuthHeaders(): HttpHeaders {
    const token = this.auth.token();
    return token ? new HttpHeaders({ Authorization: `Bearer ${token}` }) : new HttpHeaders();
  }
}
