import { CommonModule } from '@angular/common';
import { Component, Input } from '@angular/core';

@Component({
  selector: 'ofa-page-header',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="ofa-page-header">
      <div>
        @if (breadcrumb) {
          <div class="ofa-breadcrumb">{{ breadcrumb }}</div>
        }
        <h1 class="ofa-page-title">{{ title }}</h1>
        @if (subtitle) {
          <p class="ofa-page-subtitle">{{ subtitle }}</p>
        }
      </div>
      <div class="ofa-page-actions">
        <ng-content></ng-content>
      </div>
    </div>
  `,
  styles: [`
    .ofa-page-header {
      display: flex;
      align-items: flex-end;
      justify-content: space-between;
      gap: 1rem;
      margin-bottom: 1.05rem;
      flex-wrap: wrap;
    }
    .ofa-breadcrumb {
      font-size: 0.74rem;
      font-weight: 600;
      color: var(--ofa-muted);
      margin-bottom: 0.2rem;
      letter-spacing: 0.01em;
    }
    .ofa-page-title {
      margin: 0;
      font-size: 1.38rem;
      font-weight: 700;
      color: var(--ofa-text);
      letter-spacing: -0.015em;
    }
    .ofa-page-subtitle {
      margin: 0.2rem 0 0;
      color: var(--ofa-muted);
      font-size: 0.84rem;
    }
    .ofa-page-actions {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      flex-wrap: wrap;
    }
  `]
})
export class PageHeaderComponent {
  @Input({ required: true }) title!: string;
  @Input() subtitle?: string;
  @Input() breadcrumb?: string;
}
