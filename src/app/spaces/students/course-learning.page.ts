import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import type {
  AssessmentSubmitResponse,
  CourseDiscussion,
  CourseLearningPayload,
  LearningLesson,
  StudentAssessmentDetailPayload,
  StudentAssignmentDetailPayload,
} from '../../core/models/lms.models';
import { AuthService } from '../../core/services/auth.service';
import { CatalogService } from '../../core/services/catalog.service';
import { StudentService } from '../../core/services/student.service';
import { extractApiError } from '../../core/utils/ui.utils';
import { AssessmentQuizPanelComponent } from '../../shared/components/assessment-quiz-panel/assessment-quiz-panel.component';
import { AssignmentSubmitPanelComponent } from '../../shared/components/assignment-submit-panel/assignment-submit-panel.component';
import { BreadcrumbComponent } from '../../shared/components/breadcrumb/breadcrumb.component';
import { StateCardComponent } from '../../shared/components/state-card/state-card.component';
import { CurriculumSidebarComponent } from './components/curriculum-sidebar/curriculum-sidebar.component';
import { LessonPlayerComponent } from './components/lesson-player/lesson-player.component';
import { LessonTabsComponent } from './components/lesson-tabs/lesson-tabs.component';

@Component({
  selector: 'app-course-learning-page',
  standalone: true,
  imports: [
    RouterLink,
    BreadcrumbComponent,
    StateCardComponent,
    LessonPlayerComponent,
    LessonTabsComponent,
    CurriculumSidebarComponent,
    AssignmentSubmitPanelComponent,
    AssessmentQuizPanelComponent,
  ],
  templateUrl: './course-learning.page.html',
  styleUrl: './course-learning.page.css',
})
export class CourseLearningPage implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly studentService = inject(StudentService);
  private readonly catalog = inject(CatalogService);
  readonly auth = inject(AuthService);

  private queryAssignmentId: number | null = null;
  private queryAssessmentId: number | null = null;

  readonly courseId = signal(0);
  readonly loading = signal(true);
  readonly errorMessage = signal('');
  readonly learning = signal<CourseLearningPayload | null>(null);
  readonly activeLessonId = signal<number | null>(null);
  readonly openModuleIds = signal<number[]>([]);
  readonly toggleLoading = signal(false);
  readonly discussions = signal<CourseDiscussion[]>([]);

  readonly activeView = signal<'lesson' | 'assignment' | 'assessment'>('lesson');
  readonly selectedAssignmentId = signal<number | null>(null);
  readonly loadingAssignment = signal(false);
  readonly assignmentDetail = signal<StudentAssignmentDetailPayload | null>(null);

  readonly selectedAssessmentId = signal<number | null>(null);
  readonly loadingAssessment = signal(false);
  readonly assessmentDetail = signal<StudentAssessmentDetailPayload | null>(null);

  readonly flatLessons = computed<LearningLesson[]>(() => {
    const data = this.learning();
    if (!data) return [];
    return [...data.modules.flatMap((m) => m.lessons), ...data.ungroupedLessons];
  });

  readonly activeLesson = computed<LearningLesson | null>(() => {
    const lessons = this.flatLessons();
    if (lessons.length === 0) return null;
    const id = this.activeLessonId();
    return lessons.find((l) => l.id === id) ?? lessons[0];
  });

  readonly activeModuleLabel = computed(() => {
    const data = this.learning();
    const lesson = this.activeLesson();
    if (!data || !lesson) return 'Lesson';
    const mod = data.modules.find((m) => m.id === lesson.moduleId);
    return mod ? mod.title : 'Course Lesson';
  });

  readonly hasNextLesson = computed(() => {
    const lessons = this.flatLessons();
    const curr = this.activeLesson();
    if (!curr || lessons.length < 2) return false;
    const idx = lessons.findIndex((l) => l.id === curr.id);
    return idx >= 0 && idx < lessons.length - 1;
  });

  ngOnInit(): void {
    const qp = this.route.snapshot.queryParamMap;
    const aId = Number(qp.get('assignmentId'));
    const qId = Number(qp.get('assessmentId'));
    this.queryAssignmentId = Number.isInteger(aId) && aId > 0 ? aId : null;
    this.queryAssessmentId = Number.isInteger(qId) && qId > 0 ? qId : null;

    this.route.paramMap.subscribe((params) => {
      const id = Number(params.get('courseId'));
      this.courseId.set(id);
      if (!this.auth.isAuthenticated() || this.auth.user()?.role === 'instructor') {
        this.loading.set(false);
        return;
      }
      if (!Number.isInteger(id) || id <= 0) {
        this.loading.set(false);
        this.errorMessage.set('Invalid course identifier.');
        return;
      }
      this.loadLearning(id);
    });
  }

  selectLesson(lesson: LearningLesson): void {
    this.activeView.set('lesson');
    this.activeLessonId.set(lesson.id);
    this.loadLessonDiscussions(this.courseId(), lesson.id);
  }

  selectAssignment(assignmentId: number): void {
    this.activeView.set('assignment');
    this.selectedAssignmentId.set(assignmentId);
    this.loadingAssignment.set(true);
    this.studentService.getAssignmentDetail(assignmentId).subscribe({
      next: (res) => {
        this.assignmentDetail.set(res);
        this.loadingAssignment.set(false);
      },
      error: () => {
        this.loadingAssignment.set(false);
      },
    });
  }

  selectAssessment(assessmentId: number): void {
    this.activeView.set('assessment');
    this.selectedAssessmentId.set(assessmentId);
    this.loadingAssessment.set(true);
    this.studentService.getAssessmentDetail(assessmentId).subscribe({
      next: (res) => {
        this.assessmentDetail.set(res);
        this.loadingAssessment.set(false);
      },
      error: () => {
        this.loadingAssessment.set(false);
      },
    });
  }

  onAssignmentSubmitted(submission: StudentAssignmentDetailPayload['submission']): void {
    const assignmentId = this.selectedAssignmentId();
    this.assignmentDetail.update((curr) => (curr ? { ...curr, submission } : curr));
    if (assignmentId && submission) {
      this.learning.update((curr) =>
        curr
          ? {
              ...curr,
              assignments: curr.assignments.map((a) =>
                a.id === assignmentId
                  ? { ...a, submissionId: submission.id, submissionStatus: submission.status }
                  : a,
              ),
            }
          : curr,
      );
    }
  }

  onAssessmentSubmitted(res: AssessmentSubmitResponse): void {
    this.assessmentDetail.update((curr) =>
      curr ? { ...curr, attempts: [res.attempt, ...curr.attempts] } : curr,
    );
  }

  toggleModule(moduleId: number): void {
    this.openModuleIds.update((ids) =>
      ids.includes(moduleId) ? ids.filter((id) => id !== moduleId) : [...ids, moduleId],
    );
  }

  goToNextLesson(): void {
    const lessons = this.flatLessons();
    const curr = this.activeLesson();
    if (!curr) return;
    const idx = lessons.findIndex((l) => l.id === curr.id);
    if (idx >= 0 && idx < lessons.length - 1) {
      this.selectLesson(lessons[idx + 1]);
    }
  }

  toggleComplete(lesson: LearningLesson): void {
    this.toggleLoading.set(true);
    const nextState = !lesson.completed;
    this.studentService.toggleLessonComplete(lesson.id, nextState).subscribe({
      next: (res) => {
        this.toggleLoading.set(false);
        this.learning.update((curr) => {
          if (!curr) return curr;
          return {
            ...curr,
            enrollment: {
              ...curr.enrollment,
              progress: res.courseProgress,
              status: res.enrollmentStatus,
              completedLessons: res.completedLessons,
              totalLessons: res.totalLessons,
            },
            modules: curr.modules.map((m) => ({
              ...m,
              lessons: m.lessons.map((l) =>
                l.id === lesson.id ? { ...l, completed: res.completed } : l,
              ),
            })),
            ungroupedLessons: curr.ungroupedLessons.map((l) =>
              l.id === lesson.id ? { ...l, completed: res.completed } : l,
            ),
          };
        });
      },
      error: () => {
        this.toggleLoading.set(false);
      },
    });
  }

  private loadLearning(courseId: number): void {
    this.loading.set(true);
    this.errorMessage.set('');
    this.studentService.getCourseLearning(courseId).subscribe({
      next: (res) => {
        this.learning.set(res);
        this.openModuleIds.set(res.modules.map((m) => m.id));
        const all = [...res.modules.flatMap((m) => m.lessons), ...res.ungroupedLessons];
        const firstIncomplete = all.find((l) => !l.completed) ?? all[0] ?? null;
        if (firstIncomplete) {
          this.activeLessonId.set(firstIncomplete.id);
          this.loadLessonDiscussions(courseId, firstIncomplete.id);
        }
        if (this.queryAssignmentId && res.assignments.some((a) => a.id === this.queryAssignmentId)) {
          this.selectAssignment(this.queryAssignmentId);
        } else if (
          this.queryAssessmentId &&
          res.assessments.some((q) => q.id === this.queryAssessmentId)
        ) {
          this.selectAssessment(this.queryAssessmentId);
        }
        this.loading.set(false);
      },
      error: (err: unknown) => {
        this.loading.set(false);
        this.errorMessage.set(
          extractApiError(err, 'Enroll in this course to access learning materials.'),
        );
      },
    });
  }

  private loadLessonDiscussions(courseId: number, lessonId: number): void {
    this.catalog.getCourseDiscussions(courseId, lessonId).subscribe({
      next: (res) => this.discussions.set(res.discussions),
      error: () => undefined,
    });
  }
}
