import { DatePipe } from '@angular/common';
import { Component, EventEmitter, inject, Input, Output, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import type { CourseDiscussion } from '../../../core/models/lms.models';
import { AuthService } from '../../../core/services/auth.service';
import { CatalogService } from '../../../core/services/catalog.service';
import { extractApiError, isControlInvalid } from '../../../core/utils/ui.utils';

@Component({
  selector: 'app-discussion-panel',
  standalone: true,
  imports: [DatePipe, ReactiveFormsModule, RouterLink],
  templateUrl: './discussion-panel.component.html',
  styleUrl: './discussion-panel.component.css',
})
export class DiscussionPanelComponent {
  private readonly fb = inject(FormBuilder);
  private readonly catalog = inject(CatalogService);
  readonly auth = inject(AuthService);

  @Input({ required: true }) courseId!: number;
  @Input() lessonId: number | null = null;
  @Input() discussions: CourseDiscussion[] = [];
  @Input() variant: 'course' | 'lesson' = 'course';
  @Output() discussionsChange = new EventEmitter<CourseDiscussion[]>();

  readonly loading = signal(false);
  readonly errorMessage = signal('');
  readonly editingCommentId = signal<number | null>(null);

  readonly isInvalid = isControlInvalid;

  readonly commentForm = this.fb.nonNullable.group({
    content: ['', [Validators.required, Validators.minLength(2)]],
  });

  readonly editCommentControl = this.fb.nonNullable.control('', [
    Validators.required,
    Validators.minLength(2),
  ]);

  canModifyComment(item: CourseDiscussion): boolean {
    const u = this.auth.user();
    return Boolean(u && (u.id === item.userId || u.role === 'admin'));
  }

  submitComment(): void {
    this.errorMessage.set('');
    if (this.commentForm.invalid) {
      this.commentForm.markAllAsTouched();
      return;
    }

    this.loading.set(true);
    const { content } = this.commentForm.getRawValue();
    const payload = this.lessonId ? { lessonId: this.lessonId, content } : { content };

    this.catalog.postCourseDiscussion(this.courseId, payload).subscribe({
      next: (res) => {
        this.loading.set(false);
        this.discussionsChange.emit([...this.discussions, res.discussion]);
        this.commentForm.reset({ content: '' });
      },
      error: (err: unknown) => {
        this.loading.set(false);
        this.errorMessage.set(
          extractApiError(
            err,
            this.variant === 'lesson' ? 'Could not post question.' : 'Could not post comment.',
          ),
        );
      },
    });
  }

  startEditComment(item: CourseDiscussion): void {
    this.editingCommentId.set(item.id);
    this.editCommentControl.setValue(item.content);
    this.errorMessage.set('');
  }

  cancelEditComment(): void {
    this.editingCommentId.set(null);
    this.editCommentControl.setValue('');
  }

  saveEditComment(discussionId: number): void {
    if (this.editCommentControl.invalid) return;
    this.loading.set(true);
    this.errorMessage.set('');

    this.catalog
      .updateCourseDiscussion(
        this.courseId,
        discussionId,
        this.editCommentControl.getRawValue().trim(),
      )
      .subscribe({
        next: (res) => {
          this.loading.set(false);
          this.discussionsChange.emit(
            this.discussions.map((d) => (d.id === discussionId ? res.discussion : d)),
          );
          this.editingCommentId.set(null);
        },
        error: (err: unknown) => {
          this.loading.set(false);
          this.errorMessage.set(extractApiError(err, 'Could not update comment.'));
        },
      });
  }

  deleteComment(discussionId: number): void {
    this.loading.set(true);
    this.errorMessage.set('');

    this.catalog.deleteCourseDiscussion(this.courseId, discussionId).subscribe({
      next: () => {
        this.loading.set(false);
        this.discussionsChange.emit(
          this.discussions.filter((d) => d.id !== discussionId && d.parentId !== discussionId),
        );
        if (this.editingCommentId() === discussionId) {
          this.editingCommentId.set(null);
        }
      },
      error: (err: unknown) => {
        this.loading.set(false);
        this.errorMessage.set(extractApiError(err, 'Could not delete comment.'));
      },
    });
  }
}
