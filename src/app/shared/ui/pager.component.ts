import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, Output } from '@angular/core';
import { FormsModule } from '@angular/forms';

@Component({
  selector: 'ofa-pager',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    @if (totalCount > 0) {
      <div class="ofa-pager-bar">
        <div class="ofa-pager-info">
          Showing <strong>{{ startRow() }}–{{ endRow() }}</strong> of <strong>{{ totalCount }}</strong>
        </div>
        <div class="ofa-pager-ctrl">
          <select [ngModel]="pageSize" (ngModelChange)="pageSizeChange.emit(+$event)" name="ofaPgSz">
            <option [ngValue]="25">25 / page</option>
            <option [ngValue]="50">50 / page</option>
            <option [ngValue]="100">100 / page</option>
            <option [ngValue]="200">200 / page</option>
          </select>
          <button type="button" class="ofa-btn ofa-btn-outline" [disabled]="page <= 1" (click)="pageChange.emit(1)">« First</button>
          <button type="button" class="ofa-btn ofa-btn-outline" [disabled]="page <= 1" (click)="pageChange.emit(page - 1)">← Prev</button>
          <span class="ofa-pager-num">Page {{ page }} of {{ totalPages() }}</span>
          <button type="button" class="ofa-btn ofa-btn-outline" [disabled]="page >= totalPages()" (click)="pageChange.emit(page + 1)">Next →</button>
          <button type="button" class="ofa-btn ofa-btn-outline" [disabled]="page >= totalPages()" (click)="pageChange.emit(totalPages())">Last »</button>
        </div>
      </div>
    }
  `,
  styles: [`
    .ofa-pager-bar { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 0.75rem; margin-top: 0.85rem; padding-top: 0.75rem; border-top: 1px solid var(--ofa-border); }
    .ofa-pager-info { font-size: 0.82rem; color: var(--ofa-muted); }
    .ofa-pager-ctrl { display: flex; align-items: center; gap: 0.4rem; flex-wrap: wrap; }
    .ofa-pager-ctrl select { padding: 0.3rem 0.5rem; border-radius: 6px; border: 1px solid var(--ofa-border); font-size: 0.82rem; }
    .ofa-pager-num { font-size: 0.82rem; font-weight: 600; padding: 0 0.35rem; }
  `]
})
export class PagerComponent {
  @Input() totalCount = 0;
  @Input() page = 1;
  @Input() pageSize = 25;
  @Output() readonly pageChange = new EventEmitter<number>();
  @Output() readonly pageSizeChange = new EventEmitter<number>();

  totalPages(): number {
    return Math.max(1, Math.ceil(this.totalCount / Math.max(1, this.pageSize)));
  }

  startRow(): number {
    return Math.min(this.totalCount, (this.page - 1) * this.pageSize + 1);
  }

  endRow(): number {
    return Math.min(this.totalCount, this.page * this.pageSize);
  }
}
