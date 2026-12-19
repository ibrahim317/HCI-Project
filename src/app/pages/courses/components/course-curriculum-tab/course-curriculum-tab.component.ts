import { Component, Input, OnChanges, signal, SimpleChanges } from '@angular/core';
import type { CourseDetailPayload } from '../../../../core/models/lms.models';

@Component({
  selector: 'app-course-curriculum-tab',
  standalone: true,
  templateUrl: './course-curriculum-tab.component.html',
  styleUrl: './course-curriculum-tab.component.css',
})
export class CourseCurriculumTabComponent implements OnChanges {
  @Input({ required: true }) detail!: CourseDetailPayload;

  readonly openModuleIds = signal<number[]>([]);

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['detail']) {
      const prevId = changes['detail'].previousValue?.course?.id;
      const nextId = this.detail?.course?.id;
      if (prevId !== nextId && this.detail?.curriculum?.length) {
        this.openModuleIds.set(this.detail.curriculum.slice(0, 1).map((m) => m.id));
      }
    }
  }

  isModuleOpen(moduleId: number): boolean {
    return this.openModuleIds().includes(moduleId);
  }

  toggleModule(moduleId: number): void {
    this.openModuleIds.update((ids) =>
      ids.includes(moduleId) ? ids.filter((id) => id !== moduleId) : [...ids, moduleId],
    );
  }

  moduleDuration(lessons: Array<{ durationMinutes: number }>): number {
    return lessons.reduce((sum, lesson) => sum + (lesson.durationMinutes || 0), 0);
  }

  lessonIcon(materialType: string): string {
    switch (materialType) {
      case 'video':
        return 'pi-play-circle';
      case 'reading':
        return 'pi-file';
      case 'multimedia':
        return 'pi-desktop';
      default:
        return 'pi-paperclip';
    }
  }
}
