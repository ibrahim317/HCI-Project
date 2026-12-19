import { Component, EventEmitter, Input, OnChanges, Output, signal, SimpleChanges } from '@angular/core';
import type { LearningLesson } from '../../../../core/models/lms.models';

@Component({
  selector: 'app-lesson-player',
  standalone: true,
  templateUrl: './lesson-player.component.html',
  styleUrl: './lesson-player.component.css',
})
export class LessonPlayerComponent implements OnChanges {
  @Input({ required: true }) lesson!: LearningLesson;
  @Input() moduleLabel = 'Lesson';
  @Input() courseInstructorName = '';
  @Input() courseCategoryName: string | null = null;
  @Input() toggleLoading = false;
  @Input() hasNextLesson = false;

  @Output() toggleComplete = new EventEmitter<LearningLesson>();
  @Output() nextLesson = new EventEmitter<void>();

  readonly videoError = signal(false);

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['lesson']) {
      const prevId = changes['lesson'].previousValue?.id;
      const nextId = this.lesson?.id;
      if (prevId !== nextId) {
        this.videoError.set(false);
      }
    }
  }

  isDirectVideo(url: string): boolean {
    return /\.(mp4|webm|ogg)(\?.*)?$/i.test(url);
  }

  materialIcon(materialType: string): string {
    switch (materialType) {
      case 'video':
        return 'pi-play-circle';
      case 'reading':
        return 'pi-book';
      case 'multimedia':
        return 'pi-desktop';
      default:
        return 'pi-file';
    }
  }
}
