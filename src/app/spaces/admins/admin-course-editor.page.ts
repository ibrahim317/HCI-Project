import { Component, inject, OnInit, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import type { User } from '../../core/models/lms.models';
import { AdminService } from '../../core/services/admin.service';
import { BreadcrumbComponent } from '../../shared/components/breadcrumb/breadcrumb.component';
import { InstructorCourseStudioComponent } from '../instructors/instructor-course-studio.component';

@Component({
  selector: 'app-admin-course-editor-page',
  standalone: true,
  imports: [RouterLink, BreadcrumbComponent, InstructorCourseStudioComponent],
  template: `
    <app-breadcrumb
      [items]="[
        { label: 'Homepage', link: '/' },
        { label: 'Admin Dashboard', link: '/admins' },
        { label: courseId() ? 'Edit Course & Content' : 'Create Course' },
      ]"
    />

    <section class="editor-section">
      <div class="learnsphere-container">
        <div class="editor-header">
          <div>
            <h1>{{ courseId() ? 'Edit Course & Manage Content' : 'Create New Course' }}</h1>
            <p>
              Configure course metadata, assign an instructor, and build modules, lessons,
              materials, assignments, and timed quizzes.
            </p>
          </div>
          <a routerLink="/admins" class="btn-outline">
            <i class="pi pi-arrow-left" aria-hidden="true"></i>
            Back to Admin Dashboard
          </a>
        </div>

        <app-instructor-course-studio
          [adminMode]="true"
          [instructorOptions]="instructorOptions()"
          [initialCourseId]="courseId()"
        />
      </div>
    </section>
  `,
  styles: `
    .editor-section {
      padding: 40px 0 60px;
    }

    .editor-header {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 16px;
      flex-wrap: wrap;
      margin-bottom: 24px;
    }

    .editor-header h1 {
      font-size: 32px;
      margin-bottom: 6px;
    }

    .editor-header p {
      color: var(--dark-gray);
      font-size: 16px;
    }

    .editor-header .btn-outline {
      display: inline-flex;
      align-items: center;
      gap: 8px;
    }
  `,
})
export class AdminCourseEditorPage implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly adminService = inject(AdminService);

  readonly courseId = signal<number | null>(null);
  readonly instructorOptions = signal<User[]>([]);

  ngOnInit(): void {
    this.route.paramMap.subscribe((params) => {
      const raw = params.get('courseId');
      const parsed = raw ? Number(raw) : null;
      this.courseId.set(parsed && Number.isInteger(parsed) && parsed > 0 ? parsed : null);
    });

    this.adminService.getUsers({ role: 'instructor', status: 'active' }).subscribe({
      next: (res) => this.instructorOptions.set(res.users),
      error: () => undefined,
    });
  }
}
