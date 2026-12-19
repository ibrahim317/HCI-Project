import { Component, EventEmitter, Input, Output } from '@angular/core';
import { ProgressBar } from 'primeng/progressbar';
import { Tag } from 'primeng/tag';
import type { CourseLearningPayload, LearningLesson } from '../../../../core/models/lms.models';

@Component({
  selector: 'app-curriculum-sidebar',
  standalone: true,
  imports: [ProgressBar, Tag],
  templateUrl: './curriculum-sidebar.component.html',
  styleUrl: './curriculum-sidebar.component.css',
})
export class CurriculumSidebarComponent {
  @Input({ required: true }) learning!: CourseLearningPayload;
  @Input() activeView: 'lesson' | 'assignment' | 'assessment' = 'lesson';
  @Input() activeLessonId: number | null = null;
  @Input() selectedAssignmentId: number | null = null;
  @Input() selectedAssessmentId: number | null = null;
  @Input() openModuleIds: number[] = [];

  @Output() toggleModule = new EventEmitter<number>();
  @Output() selectLesson = new EventEmitter<LearningLesson>();
  @Output() selectAssignment = new EventEmitter<number>();
  @Output() selectAssessment = new EventEmitter<number>();

  isModuleOpen(moduleId: number): boolean {
    return this.openModuleIds.includes(moduleId);
  }

  completedCount(lessons: LearningLesson[]): number {
    return lessons.filter((l) => l.completed).length;
  }

  assignmentsForModule(moduleId: number) {
    return this.learning.assignments.filter((a) => a.moduleId === moduleId);
  }

  assessmentsForModule(moduleId: number) {
    return this.learning.assessments.filter((q) => q.moduleId === moduleId);
  }

  get ungroupedAssignments() {
    const modIds = new Set(this.learning.modules.map((m) => m.id));
    return this.learning.assignments.filter((a) => !a.moduleId || !modIds.has(a.moduleId));
  }

  get ungroupedAssessments() {
    const modIds = new Set(this.learning.modules.map((m) => m.id));
    return this.learning.assessments.filter((q) => !q.moduleId || !modIds.has(q.moduleId));
  }
}
