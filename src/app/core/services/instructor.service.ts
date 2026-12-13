import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import type {
  InstructorAssignment,
  InstructorAssessment,
  InstructorCourseProgress,
  InstructorCourseDetail,
  InstructorDashboardPayload,
  InstructorCourseWrite,
  InstructorCourseLesson,
  InstructorAssessmentWrite,
  InstructorSubmission,
} from '../models/lms.models';
import { AuthService } from './auth.service';

@Injectable({ providedIn: 'root' })
export class InstructorService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);

  getDashboard(): Observable<InstructorDashboardPayload> {
    return this.http.get<InstructorDashboardPayload>('/api/instructors/dashboard', {
      headers: this.authHeaders(),
    });
  }

  getCourse(courseId: number): Observable<InstructorCourseDetail> {
    return this.http.get<InstructorCourseDetail>(`/api/instructors/courses/${courseId}`, {
      headers: this.authHeaders(),
    });
  }

  createCourse(payload: InstructorCourseWrite): Observable<{ course: InstructorCourseDetail['course'] }> {
    return this.http.post<{ course: InstructorCourseDetail['course'] }>(
      '/api/instructors/courses',
      payload,
      { headers: this.authHeaders() },
    );
  }

  updateCourse(
    courseId: number,
    payload: Partial<InstructorCourseWrite>,
  ): Observable<{ course: InstructorCourseDetail['course'] }> {
    return this.http.put<{ course: InstructorCourseDetail['course'] }>(
      `/api/instructors/courses/${courseId}`,
      payload,
      { headers: this.authHeaders() },
    );
  }

  deleteCourse(courseId: number): Observable<{ message: string; deletedId: number }> {
    return this.http.delete<{ message: string; deletedId: number }>(
      `/api/instructors/courses/${courseId}`,
      { headers: this.authHeaders() },
    );
  }

  createModule(
    courseId: number,
    payload: { title: string; description: string },
  ): Observable<{ module: { id: number; courseId: number; title: string; description: string; position: number } }> {
    return this.http.post<{ module: { id: number; courseId: number; title: string; description: string; position: number } }>(
      `/api/instructors/courses/${courseId}/modules`,
      payload,
      { headers: this.authHeaders() },
    );
  }

  deleteModule(moduleId: number): Observable<{ message: string; deletedId: number }> {
    return this.http.delete<{ message: string; deletedId: number }>(
      `/api/instructors/modules/${moduleId}`,
      { headers: this.authHeaders() },
    );
  }

  createLesson(
    courseId: number,
    payload: FormData,
  ): Observable<{ lesson: Pick<InstructorCourseLesson, 'id' | 'courseId' | 'moduleId' | 'title' | 'materialType' | 'content' | 'mediaUrl' | 'durationMinutes' | 'position' | 'isPreview'> }> {
    return this.http.post<{ lesson: Pick<InstructorCourseLesson, 'id' | 'courseId' | 'moduleId' | 'title' | 'materialType' | 'content' | 'mediaUrl' | 'durationMinutes' | 'position' | 'isPreview'> }>(
      `/api/instructors/courses/${courseId}/lessons`,
      payload,
      { headers: this.authHeaders() },
    );
  }

  updateLesson(
    lessonId: number,
    payload: Partial<InstructorCourseLesson>,
  ): Observable<{ lesson: InstructorCourseLesson }> {
    return this.http.put<{ lesson: InstructorCourseLesson }>(
      `/api/instructors/lessons/${lessonId}`,
      payload,
      { headers: this.authHeaders() },
    );
  }

  deleteLesson(lessonId: number): Observable<{ message: string; deletedId: number }> {
    return this.http.delete<{ message: string; deletedId: number }>(
      `/api/instructors/lessons/${lessonId}`,
      { headers: this.authHeaders() },
    );
  }

  uploadLessonAttachment(
    lessonId: number,
    file: File,
  ): Observable<{ attachment: { id: number; lessonId: number; fileName: string; fileUrl: string } }> {
    const formData = new FormData();
    formData.set('file', file);
    return this.http.post<{ attachment: { id: number; lessonId: number; fileName: string; fileUrl: string } }>(
      `/api/instructors/lessons/${lessonId}/attachments`,
      formData,
      { headers: this.authHeaders() },
    );
  }

  deleteAttachment(attachmentId: number): Observable<{ message: string; deletedId: number }> {
    return this.http.delete<{ message: string; deletedId: number }>(
      `/api/instructors/attachments/${attachmentId}`,
      { headers: this.authHeaders() },
    );
  }

  createAssignment(
    courseId: number,
    payload: Omit<InstructorAssignment, 'id' | 'courseId'>,
  ): Observable<{ assignment: InstructorAssignment }> {
    return this.http.post<{ assignment: InstructorAssignment }>(
      `/api/instructors/courses/${courseId}/assignments`,
      payload,
      { headers: this.authHeaders() },
    );
  }

  updateAssignment(
    assignmentId: number,
    payload: Partial<Omit<InstructorAssignment, 'id' | 'courseId'>>,
  ): Observable<{ assignment: InstructorAssignment }> {
    return this.http.put<{ assignment: InstructorAssignment }>(
      `/api/instructors/assignments/${assignmentId}`,
      payload,
      { headers: this.authHeaders() },
    );
  }

  deleteAssignment(assignmentId: number): Observable<{ message: string; deletedId: number }> {
    return this.http.delete<{ message: string; deletedId: number }>(
      `/api/instructors/assignments/${assignmentId}`,
      { headers: this.authHeaders() },
    );
  }

  createAssessment(
    courseId: number,
    payload: InstructorAssessmentWrite,
  ): Observable<{ assessment: InstructorAssessment }> {
    return this.http.post<{ assessment: InstructorAssessment }>(
      `/api/instructors/courses/${courseId}/assessments`,
      payload,
      { headers: this.authHeaders() },
    );
  }

  updateAssessment(
    assessmentId: number,
    payload: Partial<InstructorAssessmentWrite>,
  ): Observable<{ assessment: InstructorAssessment }> {
    return this.http.put<{ assessment: InstructorAssessment }>(
      `/api/instructors/assessments/${assessmentId}`,
      payload,
      { headers: this.authHeaders() },
    );
  }

  deleteAssessment(assessmentId: number): Observable<{ message: string; deletedId: number }> {
    return this.http.delete<{ message: string; deletedId: number }>(
      `/api/instructors/assessments/${assessmentId}`,
      { headers: this.authHeaders() },
    );
  }

  getSubmissions(filters: {
    courseId?: number;
    status?: 'all' | 'pending' | 'graded';
    type?: 'all' | 'assignment' | 'assessment';
    search?: string;
  } = {}): Observable<{ submissions: InstructorSubmission[] }> {
    let params = new HttpParams();
    if (filters.courseId) params = params.set('courseId', filters.courseId);
    if (filters.status && filters.status !== 'all') params = params.set('status', filters.status);
    if (filters.type && filters.type !== 'all') params = params.set('type', filters.type);
    if (filters.search) params = params.set('search', filters.search);

    return this.http.get<{ submissions: InstructorSubmission[] }>('/api/instructors/submissions', {
      headers: this.authHeaders(),
      params,
    });
  }

  gradeAssignment(
    submissionId: number,
    payload: { score: number; feedback: string },
  ): Observable<{ submission: InstructorSubmission }> {
    return this.http.patch<{ submission: InstructorSubmission }>(
      `/api/instructors/submissions/assignments/${submissionId}/grade`,
      payload,
      { headers: this.authHeaders() },
    );
  }

  gradeAssessment(
    attemptId: number,
    payload: { score: number; feedback: string },
  ): Observable<{ attempt: InstructorSubmission }> {
    return this.http.patch<{ attempt: InstructorSubmission }>(
      `/api/instructors/submissions/assessments/${attemptId}/grade`,
      payload,
      { headers: this.authHeaders() },
    );
  }

  getCourseProgress(courseId: number): Observable<InstructorCourseProgress> {
    return this.http.get<InstructorCourseProgress>(
      `/api/instructors/courses/${courseId}/progress`,
      { headers: this.authHeaders() },
    );
  }

  private authHeaders(): HttpHeaders {
    const token = this.auth.token();
    return token ? new HttpHeaders({ Authorization: `Bearer ${token}` }) : new HttpHeaders();
  }
}
