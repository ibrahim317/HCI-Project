import { Pipe, PipeTransform } from '@angular/core';

@Pipe({
  name: 'coursePrice',
  standalone: true,
})
export class CoursePricePipe implements PipeTransform {
  transform(price: number | null | undefined): string {
    if (price === null || price === undefined || price <= 0) {
      return 'Free';
    }
    return `$${price.toFixed(1)}`;
  }
}
