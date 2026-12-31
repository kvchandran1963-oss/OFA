import { CommonModule } from '@angular/common';
import { Component, Input, computed, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

export interface TableColumn<T> {
  key: keyof T & string;
  label: string;
  align?: 'left' | 'right' | 'center';
}

/**
 * Pure Signal-based Angular data table (eliminates jQuery & DataTables bloat from Strucrure).
 */
@Component({
  selector: 'ofa-data-table',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="ofa-card">
      <div class="table-toolbar">
        <input
          type="search"
          class="search-input"
          placeholder="Search records..."
          [ngModel]="searchTerm()"
          (ngModelChange)="onSearch($event)" />
        <span class="record-count">{{ filteredRows().length }} records</span>
      </div>

      <div class="table-scroll">
        <table class="ofa-table">
          <thead>
            <tr>
              @for (col of columns; track col.key) {
                <th [style.text-align]="col.align ?? 'left'">{{ col.label }}</th>
              }
            </tr>
          </thead>
          <tbody>
            @for (row of pagedRows(); track $index) {
              <tr>
                @for (col of columns; track col.key) {
                  <td [style.text-align]="col.align ?? 'left'">{{ row[col.key] }}</td>
                }
              </tr>
            } @empty {
              <tr>
                <td [attr.colspan]="columns.length" class="empty-cell">No records found.</td>
              </tr>
            }
          </tbody>
        </table>
      </div>

      @if (totalPages() > 1) {
        <div class="table-pager">
          <button class="ofa-btn ofa-btn-outline" [disabled]="page() <= 1" (click)="page.set(page() - 1)">Prev</button>
          <span>Page {{ page() }} of {{ totalPages() }}</span>
          <button class="ofa-btn ofa-btn-outline" [disabled]="page() >= totalPages()" (click)="page.set(page() + 1)">Next</button>
        </div>
      }
    </div>
  `,
  styles: [`
    .table-toolbar { display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.75rem; gap: 0.75rem; }
    .search-input { padding: 0.45rem 0.75rem; border: 1px solid var(--ofa-border); border-radius: 7px; min-width: 240px; }
    .record-count { color: var(--ofa-muted); font-size: 0.8rem; }
    .table-scroll { overflow-x: auto; }
    .ofa-table { width: 100%; border-collapse: collapse; }
    .ofa-table th, .ofa-table td { padding: 0.65rem 0.75rem; border-bottom: 1px solid var(--ofa-border); font-size: 0.875rem; }
    .ofa-table th { background: #f8fafc; font-weight: 600; color: #334155; }
    .empty-cell { text-align: center; padding: 2rem; color: var(--ofa-muted); }
    .table-pager { display: flex; justify-content: flex-end; align-items: center; gap: 0.75rem; margin-top: 0.75rem; }
  `]
})
export class OfaDataTableComponent<T extends Record<string, unknown>> {
  private readonly _rows = signal<T[]>([]);

  @Input({ required: true }) columns: TableColumn<T>[] = [];
  @Input() pageSize = 15;
  @Input() set rows(value: T[]) {
    this._rows.set(value ?? []);
    this.page.set(1);
  }

  readonly searchTerm = signal('');
  readonly page = signal(1);

  readonly filteredRows = computed(() => {
    const q = this.searchTerm().trim().toLowerCase();
    const list = this._rows();
    if (!q) return list;
    return list.filter(row =>
      this.columns.some(col => String(row[col.key] ?? '').toLowerCase().includes(q)));
  });

  readonly totalPages = computed(() => Math.max(1, Math.ceil(this.filteredRows().length / this.pageSize)));

  readonly pagedRows = computed(() => {
    const start = (this.page() - 1) * this.pageSize;
    return this.filteredRows().slice(start, start + this.pageSize);
  });

  onSearch(term: string): void {
    this.searchTerm.set(term);
    this.page.set(1);
  }
}
