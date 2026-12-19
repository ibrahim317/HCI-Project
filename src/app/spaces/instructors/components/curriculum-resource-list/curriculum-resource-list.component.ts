import { DatePipe } from '@angular/common';
import { Component, EventEmitter, Input, Output } from '@angular/core';
import type {
  InstructorAssessment,
  InstructorAssignment,
  InstructorCourseDetail,
  InstructorCourseLesson,
} from '../../../../core/models/lms.models';

@Component({
  selector: 'app-curriculum-resource-list',
  standalone: true,
  imports: [DatePipe],
  templateUrl: './curriculum-resource-list.component.html',
  styleUrl: './curriculum-resource-list.component.css',
})
export class CurriculumResourceListComponent {
  @Input({ required: true }) detail!: InstructorCourseDetail;
  @Input() savingResource = false;

  @Output() openForm = new EventEmitter<{
    form: 'module' | 'material' | 'assignment' | 'assessment';
    moduleId: number | null;
  }>();
  @Output() deleteModule = new EventEmitter<{ id: number; title: string }>();
  @Output() editMaterial = new EventEmitter<InstructorCourseLesson>();
  @Output() deleteLesson = new EventEmitter<InstructorCourseLesson>();
  @Output() editAssignment = new EventEmitter<InstructorAssignment>();
  @Output() deleteAssignment = new EventEmitter<InstructorAssignment>();
  @Output() editAssessment = new EventEmitter<InstructorAssessment>();
  @Output() deleteAssessment = new EventEmitter<InstructorAssessment>();

  assignmentsForModule(moduleId: number | null): InstructorAssignment[] {
    return this.detail.assignments.filter((a) => a.moduleId === moduleId);
  }

  assessmentsForModule(moduleId: number | null): InstructorAssessment[] {
    return this.detail.assessments.filter((a) => a.moduleId === moduleId);
  }

  moduleHasResources(moduleId: number): boolean {
    const mod = this.detail.modules.find((item) => item.id === moduleId);
    return Boolean(
      mod?.lessons.length ||
        this.assignmentsForModule(moduleId).length ||
        this.assessmentsForModule(moduleId).length,
    );
  }
}
