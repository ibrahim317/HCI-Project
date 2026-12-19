import { DatePipe } from '@angular/common';
import { Component, EventEmitter, Input, Output } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { RecentGradeItem, UpcomingDeadlineItem } from '../../../../core/models/lms.models';
import { GradeLetterPipe } from '../../../../core/pipes/grade-letter.pipe';

@Component({
  selector: 'app-student-activity-panels',
  standalone: true,
  imports: [DatePipe, RouterLink, GradeLetterPipe],
  templateUrl: './student-activity-panels.component.html',
  styleUrl: './student-activity-panels.component.css',
})
export class StudentActivityPanelsComponent {
  @Input() upcomingDeadlines: UpcomingDeadlineItem[] = [];
  @Input() recentGrades: RecentGradeItem[] = [];
  @Output() selectTab = new EventEmitter<'assignments' | 'grades'>();

  gradePercentage(score: number, maxScore: number): number {
    if (!maxScore || maxScore <= 0) return 0;
    return Math.round((score / maxScore) * 100);
  }
}
