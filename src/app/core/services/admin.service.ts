import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { AuthService } from './auth.service';
import type { User, UserRole, UserStatus } from '../models/lms.models';

export interface AdminDashboard {
  kpis: {
    totalUsers: number;
    studentsCount: number;
    instructorsCount: number;
    adminsCount: number;
    pendingApprovals: number;
    activeCourses: number;
    draftCourses: number;
    archivedCourses: number;
    totalEnrollments: number;
  };
}

export interface AdminCourse {
  id: number;
  title: string;
  slug: string;
  description: string;
  categoryId: number | null;
  categoryName?: string | null;
  instructorId: number;
  instructorName?: string;
  level: 'beginner' | 'intermediate' | 'advanced' | 'all';
  durationWeeks: number;
  price: number;
  thumbnailUrl: string;
  published: boolean;
  status: 'draft' | 'published' | 'archived';
  createdAt: string;
  updatedAt: string;
  studentCount?: number;
  lessonCount?: number;
}

export interface AdminEnrollment {
  studentId: number;
  studentName: string;
  studentEmail: string;
  courseId: number;
  courseTitle: string;
  progress: number;
  status: string;
  assignedBy: number;
  enrolledAt: string;
  completedAt?: string | null;
}

@Injectable({ providedIn: 'root' })
export class AdminService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly baseUrl = '/api/admins';

  private getHeaders(): HttpHeaders {
    const token = this.auth.token();

    return token
      ? new HttpHeaders({ Authorization: `Bearer ${token}` })
      : new HttpHeaders();
  }

  getDashboard(): Observable<AdminDashboard> {
    return this.http.get<AdminDashboard>(
      `${this.baseUrl}/dashboard`,
      { headers: this.getHeaders() }
    );
  }

  getUsers(filters: {
    role?: UserRole;
    status?: UserStatus;
    search?: string;
  } = {}): Observable<{ users: User[] }> {
    let params = new HttpParams();

    if (filters.role) params = params.set('role', filters.role);
    if (filters.status) params = params.set('status', filters.status);
    if (filters.search) params = params.set('search', filters.search);

    return this.http.get<{ users: User[] }>(
      `${this.baseUrl}/users`,
      { headers: this.getHeaders(), params }
    );
  }

  createUser(payload: {
    name: string;
    username: string;
    email: string;
    password: string;
    role: UserRole;
    status?: UserStatus;
    bio?: string;
  }): Observable<{ user: User }> {
    return this.http.post<{ user: User }>(
      `${this.baseUrl}/users`,
      payload,
      { headers: this.getHeaders() }
    );
  }

  approveUser(userId: number): Observable<{ user: User }> {
    return this.http.patch<{ user: User }>(
      `${this.baseUrl}/users/${userId}/approve`,
      {},
      { headers: this.getHeaders() }
    );
  }

  updateUserStatus(
    userId: number,
    status: 'active' | 'deactivated'
  ): Observable<{ user: User }> {
    return this.http.patch<{ user: User }>(
      `${this.baseUrl}/users/${userId}/status`,
      { status },
      { headers: this.getHeaders() }
    );
  }

  updateUser(
    userId: number,
    payload: Partial<Pick<User, 'name' | 'email' | 'role' | 'status' | 'bio'>>
  ): Observable<{ user: User }> {
    return this.http.put<{ user: User }>(
      `${this.baseUrl}/users/${userId}`,
      payload,
      { headers: this.getHeaders() }
    );
  }

  deleteUser(userId: number): Observable<{ message: string; deletedId: number }> {
    return this.http.delete<{ message: string; deletedId: number }>(
      `${this.baseUrl}/users/${userId}`,
      { headers: this.getHeaders() }
    );
  }

  getCourses(filters: {
    status?: 'draft' | 'published' | 'archived';
    categoryId?: number;
    instructorId?: number;
    search?: string;
  } = {}): Observable<{ courses: AdminCourse[] }> {
    let params = new HttpParams();

    if (filters.status) params = params.set('status', filters.status);
    if (filters.categoryId) params = params.set('categoryId', String(filters.categoryId));
    if (filters.instructorId) params = params.set('instructorId', String(filters.instructorId));
    if (filters.search) params = params.set('search', filters.search);

    return this.http.get<{ courses: AdminCourse[] }>(
      `${this.baseUrl}/courses`,
      { headers: this.getHeaders(), params }
    );
  }

  createCourse(payload: {
    title: string;
    description?: string;
    categoryId?: number | null;
    instructorId: number;
    level?: 'beginner' | 'intermediate' | 'advanced' | 'all';
    durationWeeks?: number;
    price?: number;
    thumbnailUrl?: string;
    status?: 'draft' | 'published' | 'archived';
  }): Observable<{ course: AdminCourse }> {
    return this.http.post<{ course: AdminCourse }>(
      `${this.baseUrl}/courses`,
      payload,
      { headers: this.getHeaders() }
    );
  }

  updateCourse(
    courseId: number,
    payload: Partial<Parameters<AdminService['createCourse']>[0]>
  ): Observable<{ course: AdminCourse }> {
    return this.http.put<{ course: AdminCourse }>(
      `${this.baseUrl}/courses/${courseId}`,
      payload,
      { headers: this.getHeaders() }
    );
  }

  archiveCourse(courseId: number): Observable<{ course: AdminCourse }> {
    return this.http.patch<{ course: AdminCourse }>(
      `${this.baseUrl}/courses/${courseId}/archive`,
      {},
      { headers: this.getHeaders() }
    );
  }

  restoreCourse(courseId: number): Observable<{ course: AdminCourse }> {
    return this.http.patch<{ course: AdminCourse }>(
      `${this.baseUrl}/courses/${courseId}/restore`,
      {},
      { headers: this.getHeaders() }
    );
  }

  deleteCourse(courseId: number): Observable<{ message: string; deletedId: number }> {
    return this.http.delete<{ message: string; deletedId: number }>(
      `${this.baseUrl}/courses/${courseId}`,
      { headers: this.getHeaders() }
    );
  }

  getEnrollments(filters: {
    courseId?: number;
    studentId?: number;
  } = {}): Observable<{ enrollments: AdminEnrollment[] }> {
    let params = new HttpParams();

    if (filters.courseId) params = params.set('courseId', String(filters.courseId));
    if (filters.studentId) params = params.set('studentId', String(filters.studentId));

    return this.http.get<{ enrollments: AdminEnrollment[] }>(
      `${this.baseUrl}/enrollments`,
      { headers: this.getHeaders(), params }
    );
  }

  assignStudents(payload: {
    courseId: number;
    studentId?: number;
    studentIds?: number[];
  }): Observable<{ enrollments: AdminEnrollment[] }> {
    return this.http.post<{ enrollments: AdminEnrollment[] }>(
      `${this.baseUrl}/enrollments`,
      payload,
      { headers: this.getHeaders() }
    );
  }

  removeStudentFromCourse(
    courseId: number,
    studentId: number
  ): Observable<{ message: string; courseId: number; studentId: number }> {
    return this.http.delete<{ message: string; courseId: number; studentId: number }>(
      `${this.baseUrl}/enrollments/${courseId}/${studentId}`,
      { headers: this.getHeaders() }
    );
  }
}
