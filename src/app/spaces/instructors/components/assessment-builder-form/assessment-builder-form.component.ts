import { Component, EventEmitter, Input, Output } from '@angular/core';
import { FormGroup, ReactiveFormsModule } from '@angular/forms';
import type { InstructorCourseModule } from '../../../../core/models/lms.models';
import { isControlInvalid } from '../../../../core/utils/ui.utils';

@Component({
  selector: 'app-assessment-builder-form',
  standalone: true,
  imports: [ReactiveFormsModule],
  templateUrl: './assessment-builder-form.component.html',
  styleUrl: './assessment-builder-form.component.css',
})
export class AssessmentBuilderFormComponent {
  @Input({ required: true }) form!: FormGroup;
  @Input() modules: InstructorCourseModule[] = [];
  @Input() questionControls: FormGroup[] = [];
  @Input() editingAssessmentId: number | null = null;
  @Input() savingResource = false;

  @Output() submitForm = new EventEmitter<void>();
  @Output() cancel = new EventEmitter<void>();
  @Output() addQuestion = new EventEmitter<void>();
  @Output() removeQuestion = new EventEmitter<number>();

  readonly isInvalid = isControlInvalid;
}
