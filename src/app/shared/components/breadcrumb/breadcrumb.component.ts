import { Component, Input } from '@angular/core';
import { RouterLink } from '@angular/router';

export interface BreadcrumbItem {
  label: string;
  link?: string;
}

@Component({
  selector: 'app-breadcrumb',
  standalone: true,
  imports: [RouterLink],
  template: `
    <div class="breadcrumb-bar">
      <nav class="learnsphere-container breadcrumb-inner" aria-label="Breadcrumb">
        @for (item of items; track item.label; let isLast = $last) {
          @if (item.link && !isLast) {
            <a [routerLink]="item.link" class="bc-link">{{ item.label }}</a>
          } @else {
            <span class="bc-current">{{ item.label }}</span>
          }
          @if (!isLast) {
            <i class="pi pi-angle-right bc-sep" aria-hidden="true"></i>
          }
        }
      </nav>
    </div>
  `,
  styles: `
    .breadcrumb-bar {
      background: var(--white-grey);
      min-height: 60px;
      display: flex;
      align-items: center;
    }

    .breadcrumb-inner {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
      font-size: 16px;
    }

    .bc-link {
      color: var(--dark-gray);
      transition: color 0.2s ease;
    }

    .bc-link:hover {
      color: var(--primary);
    }

    .bc-sep {
      color: var(--grey);
      font-size: 13px;
    }

    .bc-current {
      color: var(--grey);
    }
  `,
})
export class BreadcrumbComponent {
  @Input({ required: true }) items: BreadcrumbItem[] = [];
}
