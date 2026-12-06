import { Pipe, PipeTransform } from '@angular/core';

@Pipe({
  name: 'durationWeeks',
  standalone: true,
})
export class DurationWeeksPipe implements PipeTransform {
  transform(weeks: number | null | undefined): string {
    const count = Math.max(1, weeks ?? 1);
    return count === 1 ? '1 Week' : `${count} Weeks`;
  }
}
