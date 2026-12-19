import { Component, Input } from '@angular/core';

@Component({
  selector: 'app-state-card',
  standalone: true,
  templateUrl: './state-card.component.html',
  styleUrl: './state-card.component.css',
})
export class StateCardComponent {
  @Input() title = '';
  @Input() message = '';
  @Input() icon = '';
  @Input() headingLevel: 'h1' | 'h2' | 'h3' = 'h2';
  @Input() tone: 'default' | 'error' = 'default';
}
