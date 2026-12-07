import { DatePipe } from '@angular/common';
import { Component, computed, inject, OnInit, signal } from '@angular/core';
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import type {
  ApiErrorResponse,
  CourseDiscussion,
  CourseLearningPayload,
  LearningLesson,
} from '../../core/models/lms.models';
import { AuthService } from '../../core/services/auth.service';
import { CatalogService } from '../../core/services/catalog.service';
import { StudentService } from '../../core/services/student.service';
import { BreadcrumbComponent } from '../../shared/components/breadcrumb/breadcrumb.component';

type LearningTab = 'overview' | 'materials' | 'work' | 'qa';

@Component({
  selector: 'app-course-learning-page',
  standalone: true,
  imports: [RouterLink, ReactiveFormsModule, DatePipe, BreadcrumbComponent],
  template: `
    <app-breadcrumb
      [items]="[
        { label: 'Homepage', link: '/' },
        { label: 'Student Dashboard', link: '/students' },
        { label: learning()?.course?.title ?? 'Course Learning' },
        { label: activeLesson()?.title ?? 'Lesson' },
      ]"
    />

    <section class="learning-section">
      <div class="edupress-container">
        @if (!auth.isAuthenticated()) {
          <div class="state-card card-surface">
            <h2>Sign in to access course materials</h2>
            <p>You need to be signed in as an enrolled student to open the course player.</p>
            <a routerLink="/auth" class="btn-primary">Login / Register</a>
          </div>
        } @else if (loading()) {
          <div class="state-card card-surface">Loading learning workspace...</div>
        } @else if (errorMessage()) {
          <div class="state-card card-surface">
            <h2>Course Access Unavailable</h2>
            <p>{{ errorMessage() }}</p>
            <div class="state-actions">
              <a [routerLink]="['/courses', courseId()]" class="btn-primary">View Course Details</a>
              <a routerLink="/students" class="btn-outline">Student Dashboard</a>
            </div>
          </div>
        } @else if (learning(); as data) {
          <div class="workspace-grid">
            <!-- Main Column -->
            <div class="workspace-main">
              @if (activeLesson(); as lesson) {
                <!-- Media Stage -->
                <div class="player-card card-surface">
                  <div class="player-top-bar">
                    <span class="module-badge">
                      {{ activeModuleLabel() }} &bull; {{ lesson.materialType }}
                    </span>
                    <span class="duration-badge">
                      <i class="pi pi-clock" aria-hidden="true"></i>
                      {{ lesson.durationMinutes }} min
                    </span>
                  </div>

                  @if (lesson.materialType === 'video' && isDirectVideo(lesson.mediaUrl)) {
                    <video class="video-element" controls [src]="lesson.mediaUrl"></video>
                  } @else {
                    <div class="stage-placeholder">
                      <div class="stage-icon">
                        <i class="pi" [class]="materialIcon(lesson.materialType)" aria-hidden="true"></i>
                      </div>
                      <h2>{{ lesson.title }}</h2>
                      <p>
                        {{
                          lesson.materialType === 'reading'
                            ? 'Reading material — review the full notes and attachments below.'
                            : 'Interactive lesson stage — track progress and download resources below.'
                        }}
                      </p>
                      @if (lesson.mediaUrl) {
                        <a
                          [href]="lesson.mediaUrl"
                          target="_blank"
                          rel="noopener noreferrer"
                          class="btn-primary stage-link"
                        >
                          <i class="pi pi-external-link" aria-hidden="true"></i>
                          Open External Resource
                        </a>
                      }
                    </div>
                  }
                </div>

                <!-- Lesson Action Header -->
                <div class="lesson-action-bar card-surface">
                  <div class="lesson-meta-block">
                    <h1>{{ lesson.title }}</h1>
                    <p>
                      Instructor: <strong>{{ data.course.instructorName }}</strong>
                      @if (data.course.categoryName) {
                        &bull; {{ data.course.categoryName }}
                      }
                    </p>
                  </div>

                  <div class="lesson-actions">
                    <button
                      type="button"
                      class="complete-btn"
                      [class.is-completed]="lesson.completed"
                      [disabled]="toggleLoading()"
                      (click)="toggleComplete(lesson)"
                    >
                      <i
                        class="pi"
                        [class.pi-check-circle]="lesson.completed"
                        [class.pi-circle]="!lesson.completed"
                        aria-hidden="true"
                      ></i>
                      {{ lesson.completed ? 'Completed ✓' : 'Mark Complete' }}
                    </button>

                    @if (hasNextLesson()) {
                      <button type="button" class="btn-primary next-btn" (click)="goToNextLesson()">
                        Next Lesson &rarr;
                      </button>
                    }
                  </div>
                </div>
              } @else {
                <div class="state-card card-surface">
                  <h3>No lessons available yet</h3>
                  <p>Check back soon or review your course assignments and assessments.</p>
                </div>
              }
            </div>

            <!-- Curriculum Sidebar -->
            <aside class="workspace-sidebar">
              <div class="state-card card-surface">Sidebar loading...</div>
            </aside>
          </div>
        }
      </div>
    </section>
  `,
  styles: `
    .learning-section {
      padding: 40px 0 60px;
    }

    .state-card {
      padding: 40px 28px;
      text-align: center;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 14px;
      color: var(--dark-gray);
    }

    .state-actions {
      display: flex;
      gap: 12px;
      flex-wrap: wrap;
      justify-content: center;
    }

    .workspace-grid {
      display: grid;
      grid-template-columns: minmax(0, 1fr) 400px;
      gap: 30px;
      align-items: start;
    }

    .workspace-main {
      display: flex;
      flex-direction: column;
      gap: 24px;
    }

    .player-card {
      overflow: hidden;
      background: #141414;
      color: var(--white);
      border-color: #242424;
    }

    .player-top-bar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 14px 20px;
      background: #1d1d1d;
      border-bottom: 1px solid #2b2b2b;
      font-size: 14px;
    }

    .module-badge {
      padding: 4px 12px;
      border-radius: 16px;
      background: var(--primary);
      color: var(--white);
      font-weight: 500;
      text-transform: capitalize;
    }

    .duration-badge {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      color: var(--light-grey);
    }

    .video-element {
      width: 100%;
      aspect-ratio: 16 / 9;
      display: block;
      background: #000000;
    }

    .stage-placeholder {
      min-height: 360px;
      padding: 40px 28px;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      text-align: center;
      gap: 14px;
      background: radial-gradient(circle at top right, rgba(255, 120, 45, 0.16), transparent 60%), #141414;
    }

    .stage-icon {
      width: 68px;
      height: 68px;
      border-radius: 50%;
      background: rgba(255, 120, 45, 0.18);
      color: var(--primary);
      display: inline-flex;
      align-items: center;
      justify-content: center;
      font-size: 28px;
    }

    .stage-placeholder h2 {
      color: var(--white);
      font-size: 24px;
    }

    .stage-placeholder p {
      color: var(--grey);
      font-size: 16px;
      max-width: 520px;
    }

    .stage-link {
      margin-top: 6px;
    }

    .lesson-action-bar {
      padding: 22px 24px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 18px;
      flex-wrap: wrap;
    }

    .lesson-meta-block h1 {
      font-size: 26px;
    }

    .lesson-meta-block p {
      margin-top: 6px;
      font-size: 15px;
      color: var(--dark-gray);
    }

    .lesson-meta-block strong {
      color: var(--black);
      font-weight: 500;
    }

    .lesson-actions {
      display: flex;
      align-items: center;
      gap: 12px;
      flex-wrap: wrap;
    }

    .complete-btn {
      height: 46px;
      padding: 0 20px;
      border-radius: 24px;
      border: 2px solid var(--grey);
      background: var(--white);
      color: var(--black);
      font-size: 16px;
      font-weight: 500;
      display: inline-flex;
      align-items: center;
      gap: 8px;
      cursor: pointer;
      transition: all 0.2s ease;
    }

    .complete-btn:hover:not(:disabled) {
      border-color: var(--green);
      color: var(--green);
    }

    .complete-btn.is-completed {
      border-color: var(--green);
      background: #f0fbe9;
      color: #2c6d0d;
    }

    .next-btn {
      height: 46px;
      padding: 0 22px;
      font-size: 16px;
    }

    .workspace-sidebar {
      display: flex;
      flex-direction: column;
      gap: 20px;
    }

    @media (max-width: 1024px) {
      .workspace-grid {
        grid-template-columns: 1fr;
      }
    }
  `,
})
export class CourseLearningPage implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly fb = inject(FormBuilder);
  private readonly studentService = inject(StudentService);
  private readonly catalog = inject(CatalogService);
  readonly auth = inject(AuthService);

  readonly courseId = signal(0);
  readonly loading = signal(true);
  readonly errorMessage = signal('');
  readonly learning = signal<CourseLearningPayload | null>(null);
  readonly activeLessonId = signal<number | null>(null);
  readonly activeTab = signal<LearningTab>('overview');
  readonly openModuleIds = signal<number[]>([]);
  readonly toggleLoading = signal(false);

  readonly discussions = signal<CourseDiscussion[]>([]);
  readonly discussionLoading = signal(false);
  readonly discussionError = signal('');

  readonly qaForm = this.fb.nonNullable.group({
    content: ['', [Validators.required, Validators.minLength(2)]],
  });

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
    this.route.paramMap.subscribe((params) => {
      const id = Number(params.get('courseId'));
      this.courseId.set(id);
      if (!this.auth.isAuthenticated()) {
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
    this.activeLessonId.set(lesson.id);
    this.loadLessonDiscussions(this.courseId(), lesson.id);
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

  isDirectVideo(url: string): boolean {
    return /\.(mp4|webm|ogg)(\?.*)?$/i.test(url);
  }

  materialIcon(materialType: string): string {
    switch (materialType) {
      case 'video':
        return 'pi-play-circle';
      case 'reading':
        return 'pi-book';
      case 'multimedia':
        return 'pi-desktop';
      default:
        return 'pi-file';
    }
  }

  isInvalid(control: AbstractControl): boolean {
    return control.invalid && (control.dirty || control.touched);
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
        this.loading.set(false);
      },
      error: (err: { error?: ApiErrorResponse }) => {
        this.loading.set(false);
        this.errorMessage.set(
          err?.error?.error?.message ?? 'Enroll in this course to access learning materials.',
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
