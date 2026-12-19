import { DatePipe } from '@angular/common';
import {
  Component,
  EventEmitter,
  inject,
  Input,
  OnChanges,
  Output,
  signal,
  SimpleChanges,
} from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { MessageService } from 'primeng/api';
import { Tag } from 'primeng/tag';
import { FileDropzoneDirective } from '../../../core/directives/file-dropzone.directive';
import type { StudentAssignmentDetailPayload } from '../../../core/models/lms.models';
import { FileSizePipe } from '../../../core/pipes/file-size.pipe';
import { StudentService } from '../../../core/services/student.service';
import { extractApiError } from '../../../core/utils/ui.utils';

@Component({
  selector: 'app-assignment-submit-panel',
  standalone: true,
  imports: [DatePipe, ReactiveFormsModule, Tag, FileDropzoneDirective, FileSizePipe],
  templateUrl: './assignment-submit-panel.component.html',
  styleUrl: './assignment-submit-panel.component.css',
})
export class AssignmentSubmitPanelComponent implements OnChanges {
  private readonly fb = inject(FormBuilder);
  private readonly studentService = inject(StudentService);
  private readonly messageService = inject(MessageService);

  @Input() detail: StudentAssignmentDetailPayload | null = null;
  @Input() courseTitle = '';
  @Input() loading = false;
  @Input() variant: 'stage' | 'card' = 'card';
  @Input() maxFileSizeMb = 25;
  @Input() showToast = false;
  @Output() submitted = new EventEmitter<StudentAssignmentDetailPayload['submission']>();

  readonly selectedFile = signal<File | null>(null);
  readonly submitting = signal(false);
  readonly errorMessage = signal('');
  readonly successMessage = signal('');

  readonly assignmentForm = this.fb.nonNullable.group({
    submissionText: [''],
  });

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['detail']) {
      const prevId = changes['detail'].previousValue?.assignment?.id;
      const nextId = this.detail?.assignment?.id;
      if (prevId !== nextId || changes['detail'].firstChange) {
        this.selectedFile.set(null);
        this.errorMessage.set('');
        this.successMessage.set('');
      }
      this.assignmentForm.patchValue({
        submissionText: this.detail?.submission?.submissionText ?? '',
      });
    }
  }

  acceptExtensions(allowedFileTypes: string): string {
    return allowedFileTypes
      .split(',')
      .map((ext) => ext.trim().toLowerCase().replace(/^\./, ''))
      .filter(Boolean)
      .map((ext) => `.${ext}`)
      .join(',');
  }

  onFileDropped(file: File): void {
    this.selectedFile.set(file);
    this.errorMessage.set('');
  }

  onFileRejected(message: string): void {
    this.errorMessage.set(message);
    if (this.showToast) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Invalid File',
        detail: message,
        life: 4000,
      });
    }
  }

  onFilePicked(event: Event, allowedFileTypes: string): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0] ?? null;
    if (file) {
      const maxBytes = this.maxFileSizeMb * 1024 * 1024;
      if (this.maxFileSizeMb > 0 && file.size > maxBytes) {
        this.onFileRejected(`File "${file.name}" exceeds the ${this.maxFileSizeMb} MB limit.`);
      } else {
        const allowed = allowedFileTypes
          .split(',')
          .map((e) => e.trim().toLowerCase().replace(/^\./, ''))
          .filter(Boolean);
        const ext = file.name.includes('.')
          ? file.name.split('.').pop()?.trim().toLowerCase() ?? ''
          : '';
        if (allowed.length > 0 && (!ext || !allowed.includes(ext))) {
          this.onFileRejected(
            `File type ".${ext || 'unknown'}" is not allowed. Accepted types: ${allowed.map((e) => e.toUpperCase()).join(', ')}.`,
          );
        } else {
          this.selectedFile.set(file);
          this.errorMessage.set('');
        }
      }
    }
    input.value = '';
  }

  clearSelectedFile(): void {
    this.selectedFile.set(null);
  }

  submit(assignmentId: number): void {
    this.errorMessage.set('');
    this.successMessage.set('');
    const notes = this.assignmentForm.controls.submissionText.value.trim();
    const file = this.selectedFile();

    if (!file && !notes) {
      this.errorMessage.set('Please attach a file or add submission notes before submitting.');
      return;
    }

    const formData = new FormData();
    if (notes) {
      formData.append('submissionText', notes);
    }
    if (file) {
      formData.append('file', file);
    }

    this.submitting.set(true);
    this.studentService.submitAssignment(assignmentId, formData).subscribe({
      next: (res) => {
        this.submitting.set(false);
        this.successMessage.set('Assignment submitted successfully!');
        this.selectedFile.set(null);
        if (this.showToast) {
          this.messageService.add({
            severity: 'success',
            summary: 'Assignment Submitted',
            detail: 'Your deliverable was uploaded for instructor review.',
            life: 3500,
          });
        }
        this.submitted.emit(res.submission);
      },
      error: (err: unknown) => {
        this.submitting.set(false);
        this.errorMessage.set(
          extractApiError(err, 'Could not submit assignment. Please try again.'),
        );
      },
    });
  }
}
