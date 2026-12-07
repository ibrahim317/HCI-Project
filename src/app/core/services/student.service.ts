import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import type {
  AssessmentSubmitResponse,
  CourseLearningPayload,
  EnrolledCourseItem,
  LessonCompleteResponse,
  StudentAssessmentDetailPayload,
  StudentAssessmentSummary,
  StudentAssignmentDetailPayload,
  StudentAssignmentSummary,
  StudentDashboardPayload,
  StudentGradesPayload,
} from '../models/lms.models';
import { AuthService } from './auth.service';

@Injectable({ providedIn: 'root' })
export class StudentService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);

  getDashboard(): Observable<StudentDashboardPayload> {
    return this.http.get<StudentDashboardPayload>('/api/students/dashboard', {
      headers: this.authHeaders(),
    });
  }

  getEnrolledCourses(
    status?: 'all' | 'in_progress' | 'completed',
  ): Observable<{ courses: EnrolledCourseItem[] }> {
    let params = new HttpParams();
    if (status && status !== 'all') {
      params = params.set('status', status);
    }
    return this.http.get<{ courses: EnrolledCourseItem[] }>('/api/students/courses', {
      headers: this.authHeaders(),
      params,
    });
  }

  enrollInCourse(courseId: number): Observable<{
    enrollment: {
      studentId: number;
      courseId: number;
      progress: number;
      status: 'in_progress' | 'completed';
      enrolledAt: string;
    };
  }> {
    return this.http.post<{
      enrollment: {
        studentId: number;
        courseId: number;
        progress: number;
        status: 'in_progress' | 'completed';
        enrolledAt: string;
      };
    }>(`/api/students/courses/${courseId}/enroll`, {}, { headers: this.authHeaders() });
  }

  getCourseLearning(courseId: number): Observable<CourseLearningPayload> {
    return this.http.get<CourseLearningPayload>(`/api/students/courses/${courseId}/learning`, {
      headers: this.authHeaders(),
    });
  }

  toggleLessonComplete(lessonId: number, completed: boolean): Observable<LessonCompleteResponse> {
    return this.http.post<LessonCompleteResponse>(
      `/api/students/lessons/${lessonId}/complete`,
      { completed },
      { headers: this.authHeaders() },
    );
  }

  getAssignments(): Observable<{ assignments: StudentAssignmentSummary[] }> {
    return this.http.get<{ assignments: StudentAssignmentSummary[] }>('/api/students/assignments', {
      headers: this.authHeaders(),
    });
  }

  getAssignmentDetail(assignmentId: number): Observable<StudentAssignmentDetailPayload> {
    return this.http.get<StudentAssignmentDetailPayload>(
      `/api/students/assignments/${assignmentId}`,
      { headers: this.authHeaders() },
    );
  }

  submitAssignment(
    assignmentId: number,
    formData: FormData,
  ): Observable<{ submission: StudentAssignmentDetailPayload['submission'] }> {
    return this.http.post<{ submission: StudentAssignmentDetailPayload['submission'] }>(
      `/api/students/assignments/${assignmentId}/submit`,
      formData,
      { headers: this.authHeaders() },
    );
  }

  getAssessments(): Observable<{ assessments: StudentAssessmentSummary[] }> {
    return this.http.get<{ assessments: StudentAssessmentSummary[] }>('/api/students/assessments', {
      headers: this.authHeaders(),
    });
  }

  getAssessmentDetail(assessmentId: number): Observable<StudentAssessmentDetailPayload> {
    return this.http.get<StudentAssessmentDetailPayload>(
      `/api/students/assessments/${assessmentId}`,
      { headers: this.authHeaders() },
    );
  }

  submitAssessment(
    assessmentId: number,
    answers: Record<string, string>,
  ): Observable<AssessmentSubmitResponse> {
    return this.http.post<AssessmentSubmitResponse>(
      `/api/students/assessments/${assessmentId}/submit`,
      { answers },
      { headers: this.authHeaders() },
    );
  }

  getGrades(): Observable<StudentGradesPayload> {
    return this.http.get<StudentGradesPayload>('/api/students/grades', {
      headers: this.authHeaders(),
    });
  }

  private authHeaders(): HttpHeaders {
    const token = this.auth.token();
    return token ? new HttpHeaders({ Authorization: `Bearer ${token}` }) : new HttpHeaders();
  }
}
