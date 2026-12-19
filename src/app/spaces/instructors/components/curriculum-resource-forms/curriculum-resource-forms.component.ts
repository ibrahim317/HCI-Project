import { Component, EventEmitter, Input, Output } from '@angular/core';
import { FormGroup, ReactiveFormsModule } from '@angular/forms';
import { FileDropzoneDirective } from '../../../../core/directives/file-dropzone.directive';
import type {
  InstructorCourseLesson,
  InstructorCourseModule,
} from '../../../../core/models/lms.models';
import { isControlInvalid } from '../../../../core/utils/ui.utils';
import { AssessmentBuilderFormComponent } from '../assessment-builder-form/assessment-builder-form.component';

@Component({
  selector: 'app-curriculum-resource-forms',
  standalone: true,
  imports: [ReactiveFormsModule, FileDropzoneDirective, AssessmentBuilderFormComponent],
  templateUrl: './curriculum-resource-forms.component.html',
  styleUrl: './curriculum-resource-forms.component.css',
})
export class CurriculumResourceFormsComponent {
  @Input() activeForm: 'module' | 'material' | 'assignment' | 'assessment' | null = null;
  @Input() modules: InstructorCourseModule[] = [];
  @Input({ required: true }) moduleForm!: FormGroup;
  @Input({ required: true }) materialForm!: FormGroup;
  @Input({ required: true }) assignmentForm!: FormGroup;
  @Input({ required: true }) assessmentForm!: FormGroup;
  @Input() questionControls: FormGroup[] = [];
  @Input() editingLessonId: number | null = null;
  @Input() editingLessonAttachments: InstructorCourseLesson['attachments'] = [];
  @Input() editingAssignmentId: number | null = null;
  @Input() editingAssessmentId: number | null = null;
  @Input() selectedFile: File | null = null;
  @Input() savingResource = false;

  @Output() closeForm = new EventEmitter<void>();
  @Output() createModule = new EventEmitter<void>();
  @Output() saveMaterial = new EventEmitter<void>();
  @Output() saveAssignment = new EventEmitter<void>();
  @Output() saveAssessment = new EventEmitter<void>();
  @Output() addQuestion = new EventEmitter<void>();
  @Output() removeQuestion = new EventEmitter<number>();
  @Output() fileDropped = new EventEmitter<File>();
  @Output() fileRejected = new EventEmitter<string>();
  @Output() fileChosen = new EventEmitter<Event>();
  @Output() clearSelectedFile = new EventEmitter<void>();
  @Output() deleteAttachment = new EventEmitter<{ id: number; fileName: string }>();

  readonly isInvalid = isControlInvalid;
}
