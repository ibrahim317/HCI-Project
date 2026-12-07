import { Pipe, PipeTransform } from '@angular/core';

@Pipe({
  name: 'gradeLetter',
  standalone: true,
})
export class GradeLetterPipe implements PipeTransform {
  transform(percentage: number | null | undefined): string {
    if (percentage === null || percentage === undefined || Number.isNaN(percentage)) {
      return '—';
    }
    if (percentage >= 95) return 'A+';
    if (percentage >= 90) return 'A';
    if (percentage >= 85) return 'B+';
    if (percentage >= 80) return 'B';
    if (percentage >= 75) return 'C+';
    if (percentage >= 70) return 'C';
    if (percentage >= 60) return 'D';
    return 'F';
  }
}
