import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import type {
  CourseDetailPayload,
  CourseDiscussion,
  CourseReviewsPayload,
} from '../../core/models/lms.models';
import { CatalogService } from '../../core/services/catalog.service';
import { StudentService } from '../../core/services/student.service';
import { extractApiError, getInitials } from '../../core/utils/ui.utils';
import { BreadcrumbComponent } from '../../shared/components/breadcrumb/breadcrumb.component';
import { DiscussionPanelComponent } from '../../shared/components/discussion-panel/discussion-panel.component';
import { StateCardComponent } from '../../shared/components/state-card/state-card.component';
import { CourseCurriculumTabComponent } from './components/course-curriculum-tab/course-curriculum-tab.component';
import { CourseHeroComponent } from './components/course-hero/course-hero.component';
import { CourseReviewsTabComponent } from './components/course-reviews-tab/course-reviews-tab.component';

type CourseTab = 'overview' | 'curriculum' | 'instructor' | 'faqs' | 'reviews';

@Component({
  selector: 'app-course-single-page',
  standalone: true,
  imports: [
    RouterLink,
    BreadcrumbComponent,
    StateCardComponent,
    CourseHeroComponent,
    CourseCurriculumTabComponent,
    CourseReviewsTabComponent,
    DiscussionPanelComponent,
  ],
  templateUrl: './course-single.page.html',
  styleUrl: './course-single.page.css',
})
export class CourseSinglePage implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly catalog = inject(CatalogService);
  private readonly studentService = inject(StudentService);

  readonly loading = signal(true);
  readonly errorMessage = signal('');
  readonly detail = signal<CourseDetailPayload | null>(null);
  readonly reviewsPayload = signal<CourseReviewsPayload | null>(null);
  readonly discussions = signal<CourseDiscussion[]>([]);

  readonly activeTab = signal<CourseTab>('overview');
  readonly openFaqIndex = signal<number | null>(0);
  readonly enrollLoading = signal(false);
  readonly enrollError = signal('');
  readonly enrollSuccess = signal('');

  readonly tabItems: Array<{ key: CourseTab; label: string }> = [
    { key: 'overview', label: 'Overview' },
    { key: 'curriculum', label: 'Curriculum' },
    { key: 'instructor', label: 'Instructor' },
    { key: 'faqs', label: 'FAQs' },
    { key: 'reviews', label: 'Reviews' },
  ];

  readonly faqs = [
    {
      question: 'What Does Royalty Free Mean?',
      answer:
        'All downloadable templates, starter kits, and UI assets included in this course can be used freely across your academic and portfolio projects without extra licensing fees.',
    },
    {
      question: 'How do assignments and online assessments work?',
      answer:
        'Once enrolled, you can upload assignment deliverables and complete timed quizzes directly from your Student Dashboard or the Course Learning workspace.',
    },
    {
      question: 'Can I track my lesson completion and grades?',
      answer:
        'Yes. Marking lessons complete updates your course progress bar automatically, and graded submissions appear in your Student Dashboard.',
    },
  ];

  readonly coverUrl = computed(() => {
    const c = this.detail()?.course;
    return c ? this.catalog.getCourseCover(c) : '/assets/course-1.png';
  });

  readonly instructorInitials = computed(() =>
    getInitials(this.detail()?.course.instructor.name ?? 'EP', 'EP'),
  );

  ngOnInit(): void {
    this.route.paramMap.subscribe((params) => {
      const id = Number(params.get('courseId'));
      if (!Number.isInteger(id) || id <= 0) {
        this.loading.set(false);
        this.errorMessage.set('Invalid course identifier.');
        return;
      }
      this.loadCourse(id);
    });
  }

  toggleFaq(idx: number): void {
    this.openFaqIndex.update((curr) => (curr === idx ? null : idx));
  }

  goToAuth(): void {
    void this.router.navigate(['/login']);
  }

  enrollNow(courseId: number): void {
    this.enrollError.set('');
    this.enrollSuccess.set('');
    this.enrollLoading.set(true);
    this.studentService.enrollInCourse(courseId).subscribe({
      next: (res) => {
        this.enrollLoading.set(false);
        this.enrollSuccess.set('Successfully enrolled! Ready to begin learning.');
        this.detail.update((curr) =>
          curr
            ? {
                ...curr,
                isEnrolled: true,
                enrollment: {
                  progress: res.enrollment.progress,
                  status: res.enrollment.status,
                  enrolledAt: res.enrollment.enrolledAt,
                  completedAt: null,
                },
                course: {
                  ...curr.course,
                  studentCount: curr.course.studentCount + 1,
                },
              }
            : curr,
        );
      },
      error: (err: unknown) => {
        this.enrollLoading.set(false);
        this.enrollError.set(extractApiError(err, 'Could not enroll in this course.'));
      },
    });
  }

  private loadCourse(courseId: number): void {
    this.loading.set(true);
    this.errorMessage.set('');
    this.catalog.getCourseDetail(courseId).subscribe({
      next: (res) => {
        this.detail.set(res);
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
        this.errorMessage.set('This course could not be found or is no longer published.');
      },
    });

    this.catalog.getCourseReviews(courseId).subscribe({
      next: (res) => this.reviewsPayload.set(res),
      error: () => undefined,
    });

    this.catalog.getCourseDiscussions(courseId).subscribe({
      next: (res) => this.discussions.set(res.discussions),
      error: () => undefined,
    });
  }
}
