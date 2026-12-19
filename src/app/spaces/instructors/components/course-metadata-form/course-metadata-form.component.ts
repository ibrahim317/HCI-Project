import { Component, EventEmitter, Input, Output } from '@angular/core';
import { FormGroup, ReactiveFormsModule } from '@angular/forms';
import type { Category, User } from '../../../../core/models/lms.models';
import { isControlInvalid } from '../../../../core/utils/ui.utils';

@Component({
  selector: 'app-course-metadata-form',
  standalone: true,
  imports: [ReactiveFormsModule],
  templateUrl: './course-metadata-form.component.html',
  styleUrl: './course-metadata-form.component.css',
})
export class CourseMetadataFormComponent {
  @Input({ required: true }) form!: FormGroup;
  @Input() categories: Category[] = [];
  @Input() instructorOptions: User[] = [];
  @Input() adminMode = false;
  @Input() courseId: number | null = null;
  @Input() savingCourse = false;

  @Output() saveDraft = new EventEmitter<void>();
  @Output() publishCourse = new EventEmitter<void>();

  readonly isInvalid = isControlInvalid;
}
