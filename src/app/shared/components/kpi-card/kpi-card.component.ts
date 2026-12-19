import { Component, Input } from '@angular/core';

export type KpiTone = 'default' | 'orange' | 'blue' | 'green' | 'yellow';

@Component({
  selector: 'app-kpi-card',
  standalone: true,
  templateUrl: './kpi-card.component.html',
  styleUrl: './kpi-card.component.css',
})
export class KpiCardComponent {
  @Input({ required: true }) label!: string;
  @Input({ required: true }) value!: string | number;
  @Input() subtitle = '';
  @Input({ required: true }) icon!: string;
  @Input() layout: 'stacked' | 'inline' = 'stacked';
  @Input() iconTone: KpiTone = 'default';
  @Input() valueTone: KpiTone = 'default';
}
