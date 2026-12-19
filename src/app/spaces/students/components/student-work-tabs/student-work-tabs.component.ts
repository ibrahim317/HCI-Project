import { DatePipe } from '@angular/common';
import { Component, Input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Tag } from 'primeng/tag';
import type {
  StudentAssessmentSummary,
  StudentAssignmentSummary,
  StudentGradesPayload,
} from '../../../../core/models/lms.models';
import { GradeLetterPipe } from '../../../../core/pipes/grade-letter.pipe';

@Component({
  selector: 'app-student-work-tabs',
  standalone: true,
  imports: [DatePipe, RouterLink, Tag, GradeLetterPipe],
  templateUrl: './student-work-tabs.component.html',
  styleUrl: './student-work-tabs.component.css',
})
export class StudentWorkTabsComponent {
  @Input({ required: true }) activeTab!: 'assignments' | 'quizzes' | 'grades';
  @Input() workLoading = false;
  @Input() assignmentsList: StudentAssignmentSummary[] = [];
  @Input() assessmentsList: StudentAssessmentSummary[] = [];
  @Input() gradesLoading = false;
  @Input() gradesPayload: StudentGradesPayload | null = null;
}
