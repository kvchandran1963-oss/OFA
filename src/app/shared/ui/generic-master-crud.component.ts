import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Component, Input, OnChanges, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { environment } from '../../../environments/environment';
import { ApiResponse } from '../../core/models/api-response.model';
import { MasterCacheStore, MasterEntityName } from '../../core/cache/master-cache.store';

export interface GenericFieldSpec {
  key: string;
  label: string;
  type?: 'text' | 'number' | 'checkbox' | 'date';
  required?: boolean;
  defaultValue?: unknown;
}

/**
 * Reusable CRUD component for simple ERP lookup masters (eliminates repeating 12+ identical master pages).
 */
@Component({
  selector: 'ofa-generic-master-crud',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <form class="ofa-card form-grid" (ngSubmit)="save()">
      @for (f of fields; track f.key) {
        @if (f.type === 'checkbox') {
          <label class="chk">
            <input type="checkbox" [(ngModel)]="formModel[f.key]" [name]="f.key" />
            <span>{{ f.label }}</span>
          </label>
        } @else {
          <input
            [type]="f.type ?? 'text'"
            [(ngModel)]="formModel[f.key]"
            [name]="f.key"
            [placeholder]="f.label"
            [required]="f.required === true" />
        }
      }
      <button type="submit" class="ofa-btn ofa-btn-primary">+ Save {{ singularLabel }}</button>
    </form>

    <div class="ofa-card">
      <table class="erp-table">
        <thead>
          <tr>
            @for (f of fields; track f.key) {
              <th>{{ f.label }}</th>
            }
          </tr>
        </thead>
        <tbody>
          @for (row of rows(); track $index) {
            <tr>
              @for (f of fields; track f.key) {
                <td>{{ row[f.key] }}</td>
              }
            </tr>
          } @empty {
            <tr><td [attr.colspan]="fields.length" class="empty">No records yet.</td></tr>
          }
        </tbody>
      </table>
    </div>
  `,
  styles: [`
    .form-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(160px, 1fr)); gap: 0.65rem; margin-bottom: 1rem; align-items: center; }
    input { padding: 0.42rem 0.6rem; border: 1px solid var(--ofa-border); border-radius: var(--ofa-radius); }
    .chk { display: flex; align-items: center; gap: 0.4rem; font-size: 0.85rem; }
    .erp-table { width: 100%; border-collapse: collapse; }
    .erp-table th, .erp-table td { padding: var(--ofa-density-pad) 0.6rem; border-bottom: 1px solid var(--ofa-border); text-align: left; }
    .empty { text-align: center; padding: 1.5rem; color: var(--ofa-muted); }
  `]
})
export class GenericMasterCrudComponent implements OnChanges {
  private readonly http = inject(HttpClient);
  private readonly cache = inject(MasterCacheStore);

  @Input({ required: true }) endpoint!: string;
  @Input({ required: true }) singularLabel!: string;
  @Input({ required: true }) fields: GenericFieldSpec[] = [];
  @Input() syncCacheKey?: MasterEntityName;

  readonly rows = signal<Record<string, unknown>[]>([]);
  formModel: Record<string, unknown> = {};

  ngOnChanges(): void {
    this.resetForm();
    this.load();
  }

  load(): void {
    this.http.get<ApiResponse<Record<string, unknown>[]>>(`${environment.apiBaseUrl}/${this.endpoint}`)
      .subscribe(res => {
        if (res.success && res.data) this.rows.set(res.data);
      });
  }

  save(): void {
    this.http.post<ApiResponse<Record<string, unknown>>>(`${environment.apiBaseUrl}/${this.endpoint}`, this.formModel)
      .subscribe(async () => {
        this.resetForm();
        this.load();
        if (this.syncCacheKey) await this.cache.syncNow();
      });
  }

  private resetForm(): void {
    const next: Record<string, unknown> = {};
    for (const f of this.fields) {
      next[f.key] = f.defaultValue ?? (f.type === 'checkbox' ? false : f.type === 'number' ? 0 : '');
    }
    this.formModel = next;
  }
}
