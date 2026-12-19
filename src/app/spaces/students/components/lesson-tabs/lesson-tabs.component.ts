import { DatePipe } from '@angular/common';
import { Component, EventEmitter, Input, Output, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import type {
  CourseDiscussion,
  CourseLearningPayload,
  LearningLesson,
} from '../../../../core/models/lms.models';
import { FileSizePipe } from '../../../../core/pipes/file-size.pipe';
import { DiscussionPanelComponent } from '../../../../shared/components/discussion-panel/discussion-panel.component';

type LearningTab = 'overview' | 'materials' | 'work' | 'qa';

@Component({
  selector: 'app-lesson-tabs',
  standalone: true,
  imports: [DatePipe, RouterLink, FileSizePipe, DiscussionPanelComponent],
  templateUrl: './lesson-tabs.component.html',
  styleUrl: './lesson-tabs.component.css',
})
export class LessonTabsComponent {
  @Input({ required: true }) courseId!: number;
  @Input() courseDescription = '';
  @Input({ required: true }) lesson!: LearningLesson;
  @Input() assignments: CourseLearningPayload['assignments'] = [];
  @Input() assessments: CourseLearningPayload['assessments'] = [];
  @Input() discussions: CourseDiscussion[] = [];

  @Output() discussionsChange = new EventEmitter<CourseDiscussion[]>();

  readonly activeTab = signal<LearningTab>('overview');
}
