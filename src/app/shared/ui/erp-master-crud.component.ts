import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Component, Input, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { environment } from '../../../environments/environment';
import { MasterCacheStore, MasterEntityName } from '../../core/cache/master-cache.store';
import { ApiResponse } from '../../core/models/api-response.model';
import { ExcelExchangeService, ExchangeKind } from '../../core/services/excel-exchange.service';
import { ExcelImportModalComponent } from './excel-import-modal.component';
import { PageHeaderComponent } from './page-header.component';

export interface SelectOption {
  value: unknown;
  label: string;
}

export interface ErpFieldSpec {
  key: string;
  label: string;
  type?: 'text' | 'number' | 'date' | 'checkbox' | 'select' | 'textarea' | 'color';
  required?: boolean;
  defaultValue?: unknown;
  placeholder?: string;
  pattern?: string;
  hint?: string;
  min?: number;
  max?: number;
  step?: string;
  maxLength?: number;
  section?: string;
  fullWidth?: boolean;
  uppercase?: boolean;
  staticOptions?: SelectOption[];
  lookupEndpoint?: string;
  lookupLabelKey?: string;
  lookupValueKey?: string;
}

export interface ErpColumnSpec {
  key: string;
  label: string;
  type?: 'text' | 'badge' | 'bool' | 'percent' | 'currency' | 'date' | 'color' | 'lookup';
  align?: 'left' | 'right' | 'center';
  lookupFieldKey?: string;
}

export interface ErpMasterSchema {
  title: string;
  breadcrumb: string;
  subtitle: string;
  singular: string;
  endpoint: string;
  deleteEndpoint?: string;
  syncCacheKey?: MasterEntityName;
  fields: ErpFieldSpec[];
  columns: ErpColumnSpec[];
  filterFieldKey?: string;
  filterLabel?: string;
}

@Component({
  selector: 'ofa-erp-master-crud',
  standalone: true,
  imports: [CommonModule, FormsModule, PageHeaderComponent, ExcelImportModalComponent],
  template: `
    <ofa-page-header [breadcrumb]="schema.breadcrumb" [title]="schema.title" [subtitle]="schema.subtitle">
      @if (exchangeKind(); as ek) {
        <button type="button" class="ofa-btn ofa-btn-outline" (click)="showImportModal.set(true)">
          <i class="fa-solid fa-file-import"></i> Import Excel
        </button>
      }
      <button type="button" class="ofa-btn ofa-btn-outline" (click)="exportExcel()">
        <i class="fa-solid fa-file-excel" style="color:#15803d;"></i> Export Excel
      </button>
      <button type="button" class="ofa-btn ofa-btn-primary" (click)="openNew()">
        <i class="fa-solid fa-plus"></i> New {{ schema.singular }}
      </button>
    </ofa-page-header>

    @if (exchangeKind(); as ek) {
      <ofa-excel-import-modal
        [kind]="ek"
        [open]="showImportModal()"
        (closed)="showImportModal.set(false)"
        (imported)="onImported()">
      </ofa-excel-import-modal>
    }

    @if (showModal()) {
      <div class="ofa-modal-backdrop" (click)="closeModal()">
        <form class="ofa-modal" (click)="$event.stopPropagation()" (ngSubmit)="save()">
          <div class="ofa-modal-head">
            <h3>
              <i class="fa-solid" [class.fa-pen-to-square]="editingId() > 0" [class.fa-circle-plus]="editingId() === 0"></i>
              {{ editingId() > 0 ? 'Edit' : 'Add New' }} {{ schema.singular }}
            </h3>
            <button type="button" class="ofa-btn ofa-btn-outline" (click)="closeModal()">×</button>
          </div>

          @if (errorMsg()) {
            <div class="err-box"><i class="fa-solid fa-circle-exclamation"></i> {{ errorMsg() }}</div>
          }

          @for (sec of sections(); track sec.name) {
            @if (sec.name) {
              <div class="ofa-form-section">{{ sec.name }}</div>
            }
            <div class="ofa-form-grid">
              @for (f of sec.fields; track f.key) {
                @if (f.type === 'checkbox') {
                  <div class="ofa-field" style="justify-content:end;">
                    <label class="ofa-check-pill">
                      <input type="checkbox" [(ngModel)]="formModel[f.key]" [name]="'fld_' + f.key" />
                      <span>{{ f.label }}</span>
                    </label>
                  </div>
                } @else if (f.type === 'select') {
                  <div class="ofa-field" [class.full-span]="f.fullWidth">
                    <label [class.ofa-field-req]="f.required">{{ f.label }}</label>
                    <select [(ngModel)]="formModel[f.key]" [name]="'fld_' + f.key" [required]="f.required === true">
                      <option [ngValue]="f.defaultValue ?? null">-- Select {{ f.label }} --</option>
                      @for (opt of optionsFor(f); track opt.value) {
                        <option [ngValue]="opt.value">{{ opt.label }}</option>
                      }
                    </select>
                    @if (f.hint) { <small class="fld-hint">{{ f.hint }}</small> }
                  </div>
                } @else if (f.type === 'textarea') {
                  <div class="ofa-field full-span">
                    <label [class.ofa-field-req]="f.required">{{ f.label }}</label>
                    <textarea rows="2" [(ngModel)]="formModel[f.key]" [name]="'fld_' + f.key" [placeholder]="f.placeholder ?? ''" [required]="f.required === true"></textarea>
                  </div>
                } @else {
                  <div class="ofa-field" [class.full-span]="f.fullWidth">
                    <label [class.ofa-field-req]="f.required">{{ f.label }}</label>
                    <input
                      [type]="f.type ?? 'text'"
                      [(ngModel)]="formModel[f.key]"
                      [name]="'fld_' + f.key"
                      [placeholder]="f.placeholder ?? ''"
                      [required]="f.required === true"
                      [attr.maxlength]="f.maxLength ?? null"
                      [attr.min]="f.min ?? null"
                      [attr.max]="f.max ?? null"
                      [attr.step]="f.step ?? null"
                      [attr.pattern]="f.pattern ?? null" />
                    @if (f.hint) { <small class="fld-hint">{{ f.hint }}</small> }
                  </div>
                }
              }
            </div>
          }

          <div class="modal-actions">
            <button type="button" class="ofa-btn ofa-btn-outline" (click)="closeModal()">Cancel</button>
            <button type="submit" class="ofa-btn ofa-btn-primary" [disabled]="saving()">
              <i class="fa-solid fa-floppy-disk"></i> {{ saving() ? 'Saving...' : 'Save ' + schema.singular }}
            </button>
          </div>
        </form>
      </div>
    }

    <div class="ofa-card">
      <div class="toolbar">
        <div class="left-tools">
          <input type="search" [ngModel]="search()" (ngModelChange)="search.set($event); page.set(1)" name="searchBox" placeholder="Search {{ schema.title.toLowerCase() }}..." style="min-width:260px;" />
          @if (filterField()) {
            <select [ngModel]="filterValue()" (ngModelChange)="filterValue.set($event); page.set(1)" name="filterSelect" style="min-width:190px;">
              <option [ngValue]="''">All {{ schema.filterLabel ?? filterField()!.label }}</option>
              @for (opt of optionsFor(filterField()!); track opt.value) {
                <option [ngValue]="opt.value">{{ opt.label }}</option>
              }
            </select>
          }
          <select [ngModel]="statusFilter()" (ngModelChange)="statusFilter.set($event); page.set(1)" name="statusSel">
            <option value="all">All Status</option>
            <option value="active">Active Only</option>
            <option value="inactive">Inactive Only</option>
          </select>
        </div>
        <div class="right-tools">
          <span class="badge">{{ filteredRows().length }} records</span>
          <select [ngModel]="pageSize()" (ngModelChange)="pageSize.set(+$event); page.set(1)" name="pgSz">
            <option [ngValue]="15">15 / page</option>
            <option [ngValue]="50">50 / page</option>
            <option [ngValue]="200">200 / page</option>
          </select>
          <button type="button" class="ofa-btn ofa-btn-outline" (click)="load()"><i class="fa-solid fa-rotate"></i></button>
        </div>
      </div>

      @if (toastMsg()) {
        <div class="ok-box"><i class="fa-solid fa-circle-check"></i> {{ toastMsg() }}</div>
      }
      @if (loadErr()) {
        <div class="err-box"><i class="fa-solid fa-triangle-exclamation"></i> {{ loadErr() }}</div>
      }

      <div style="overflow-x:auto;">
        <table class="erp-table">
          <thead>
            <tr>
              <th style="width:48px;">#</th>
              @for (c of schema.columns; track c.key) {
                <th [style.text-align]="c.align ?? 'left'">{{ c.label }}</th>
              }
              <th style="text-align:right;width:130px;">Actions</th>
            </tr>
          </thead>
          <tbody>
            @for (row of pagedRows(); track $index) {
              <tr>
                <td style="color:var(--ofa-muted);">{{ ((page() - 1) * pageSize()) + $index + 1 }}</td>
                @for (c of schema.columns; track c.key) {
                  <td [style.text-align]="c.align ?? 'left'">
                    @if (c.type === 'bool') {
                      <span class="ofa-status-dot" [class.ok]="row[c.key] === true" [class.no]="row[c.key] !== true">
                        {{ row[c.key] === true ? 'Yes' : 'No' }}
                      </span>
                    } @else if (c.type === 'color') {
                      <span class="swatch-cell">
                        <span class="swatch" [style.background]="row[c.key] || '#cbd5e1'"></span>
                        <code>{{ row[c.key] || '-' }}</code>
                      </span>
                    } @else if (c.type === 'badge') {
                      <code>{{ row[c.key] || '-' }}</code>
                    } @else if (c.type === 'percent') {
                      {{ row[c.key] ?? 0 }}%
                    } @else if (c.type === 'lookup') {
                      {{ resolveLookupText(c, row[c.key]) }}
                    } @else {
                      {{ row[c.key] ?? '-' }}
                    }
                  </td>
                }
                <td style="text-align:right;white-space:nowrap;">
                  <button type="button" class="act-btn edit" title="Edit" (click)="openEdit(row)"><i class="fa-solid fa-pen-to-square"></i></button>
                  @if (schema.deleteEndpoint) {
                    <button type="button" class="act-btn del" title="Delete" (click)="remove(row)"><i class="fa-solid fa-trash-can"></i></button>
                  }
                </td>
              </tr>
            } @empty {
              <tr>
                <td [attr.colspan]="schema.columns.length + 2" class="empty">
                  {{ loading() ? 'Loading records...' : 'No records found matching your filter.' }}
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>

      @if (totalPages() > 1) {
        <div class="pager">
          <button type="button" class="ofa-btn ofa-btn-outline" [disabled]="page() <= 1" (click)="page.set(page() - 1)">Prev</button>
          <span>Page {{ page() }} of {{ totalPages() }}</span>
          <button type="button" class="ofa-btn ofa-btn-outline" [disabled]="page() >= totalPages()" (click)="page.set(page() + 1)">Next</button>
        </div>
      }
    </div>
  `,
  styles: [`
    .toolbar { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 0.75rem; margin-bottom: 0.9rem; }
    .left-tools, .right-tools { display: flex; gap: 0.55rem; align-items: center; flex-wrap: wrap; }
    .badge { background: var(--ofa-primary-soft); color: var(--ofa-primary); padding: 0.28rem 0.65rem; border-radius: 999px; font-size: 0.78rem; font-weight: 700; }
    .full-span { grid-column: 1 / -1; }
    .fld-hint { color: var(--ofa-muted); font-size: 0.72rem; }
    .modal-actions { display: flex; justify-content: flex-end; gap: 0.6rem; margin-top: 1.25rem; border-top: 1px solid var(--ofa-border); padding-top: 0.9rem; }
    .err-box { background: #fef2f2; color: #b91c1c; border: 1px solid #fecaca; padding: 0.55rem 0.8rem; border-radius: 8px; margin-bottom: 0.75rem; font-size: 0.84rem; }
    .ok-box { background: #f0fdf4; color: #166534; border: 1px solid #bbf7d0; padding: 0.55rem 0.8rem; border-radius: 8px; margin-bottom: 0.75rem; font-size: 0.84rem; }
    .act-btn { border: 1px solid var(--ofa-border); background: #fff; border-radius: 6px; padding: 0.28rem 0.5rem; cursor: pointer; margin-left: 0.25rem; font-size: 0.82rem; }
    .act-btn.edit { color: #2563eb; }
    .act-btn.edit:hover { background: #eff6ff; border-color: #93c5fd; }
    .act-btn.del { color: #dc2626; }
    .act-btn.del:hover { background: #fef2f2; border-color: #fca5a5; }
    .swatch-cell { display: inline-flex; align-items: center; gap: 0.4rem; }
    .swatch { width: 16px; height: 16px; border-radius: 4px; border: 1px solid rgba(0,0,0,0.2); display: inline-block; }
    .empty { text-align: center; padding: 2rem; color: var(--ofa-muted); }
    .pager { display: flex; justify-content: flex-end; align-items: center; gap: 0.75rem; margin-top: 0.85rem; }
  `]
})
export class ErpMasterCrudComponent implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly cache = inject(MasterCacheStore);

  @Input({ required: true }) schema!: ErpMasterSchema;

  readonly rows = signal<Record<string, any>[]>([]);
  readonly lookups = signal<Record<string, SelectOption[]>>({});
  readonly search = signal('');
  readonly filterValue = signal<unknown>('');
  readonly statusFilter = signal<'all' | 'active' | 'inactive'>('all');
  readonly page = signal(1);
  readonly pageSize = signal(15);
  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly showModal = signal(false);
  readonly editingId = signal(0);
  readonly errorMsg = signal('');
  readonly loadErr = signal('');
  readonly toastMsg = signal('');

  formModel: Record<string, any> = {};

  readonly sections = computed(() => {
    const groups: { name: string; fields: ErpFieldSpec[] }[] = [];
    for (const f of this.schema?.fields ?? []) {
      const secName = f.section ?? '';
      let existing = groups.find(g => g.name === secName);
      if (!existing) {
        existing = { name: secName, fields: [] };
        groups.push(existing);
      }
      existing.fields.push(f);
    }
    return groups;
  });

  readonly filterField = computed(() =>
    this.schema.filterFieldKey ? this.schema.fields.find(f => f.key === this.schema.filterFieldKey) ?? null : null);

  readonly filteredRows = computed(() => {
    const q = this.search().trim().toLowerCase();
    const fv = this.filterValue();
    const sf = this.statusFilter();
    const fKey = this.schema.filterFieldKey;

    return this.rows().filter(r => {
      if (sf === 'active' && r['isActive'] === false) return false;
      if (sf === 'inactive' && r['isActive'] !== false) return false;
      if (fKey && fv !== '' && fv !== null && fv !== undefined && r[fKey] != fv) return false;
      if (!q) return true;
      return this.schema.columns.some(c => String(r[c.key] ?? '').toLowerCase().includes(q));
    });
  });

  readonly totalPages = computed(() => Math.max(1, Math.ceil(this.filteredRows().length / this.pageSize())));
  readonly pagedRows = computed(() => {
    const start = (this.page() - 1) * this.pageSize();
    return this.filteredRows().slice(start, start + this.pageSize());
  });

  ngOnInit(): void {
    this.loadLookups();
    this.load();
  }

  private loadLookups(): void {
    const endpoints = new Set<string>();
    for (const f of this.schema.fields) {
      if (f.lookupEndpoint) endpoints.add(f.lookupEndpoint);
    }
    for (const ep of endpoints) {
      this.http.get<ApiResponse<Record<string, any>[]>>(`${environment.apiBaseUrl}/${ep}`).subscribe({
        next: res => {
          if (!res.success || !Array.isArray(res.data)) return;
          const matchingFields = this.schema.fields.filter(f => f.lookupEndpoint === ep);
          const nextMap = { ...this.lookups() };
          for (const mf of matchingFields) {
            const vKey = mf.lookupValueKey ?? 'id';
            const lKey = mf.lookupLabelKey ?? 'name';
            nextMap[mf.key] = res.data.map(row => ({
              value: row[vKey],
              label: row['code'] && lKey !== 'code' ? `${row[lKey]} (${row['code']})` : String(row[lKey] ?? row[vKey])
            }));
          }
          this.lookups.set(nextMap);
        }
      });
    }
  }

  optionsFor(f: ErpFieldSpec): SelectOption[] {
    if (f.staticOptions) return f.staticOptions;
    return this.lookups()[f.key] ?? [];
  }

  resolveLookupText(c: ErpColumnSpec, val: unknown): string {
    if (val === null || val === undefined || val === '') return '-';
    const fk = c.lookupFieldKey ?? c.key;
    const match = (this.lookups()[fk] ?? []).find(o => o.value == val);
    return match ? match.label : `#${val}`;
  }

  load(): void {
    this.loading.set(true);
    this.loadErr.set('');
    this.http.get<ApiResponse<any>>(`${environment.apiBaseUrl}/${this.schema.endpoint}`).subscribe({
      next: res => {
        this.loading.set(false);
        const list = Array.isArray(res.data) ? res.data : res.data?.items ?? [];
        this.rows.set(list);
      },
      error: err => {
        this.loading.set(false);
        this.loadErr.set(err?.error?.message ?? 'Failed to load records.');
      }
    });
  }

  openNew(): void {
    this.editingId.set(0);
    this.errorMsg.set('');
    const next: Record<string, any> = { id: 0 };
    for (const f of this.schema.fields) {
      next[f.key] = f.defaultValue ?? (f.type === 'checkbox' ? false : f.type === 'number' ? 0 : f.type === 'select' ? null : '');
    }
    this.formModel = next;
    this.showModal.set(true);
  }

  openEdit(row: Record<string, any>): void {
    this.editingId.set(Number(row['id'] ?? 0));
    this.errorMsg.set('');
    const next: Record<string, any> = { id: row['id'] ?? 0 };
    for (const f of this.schema.fields) {
      next[f.key] = row[f.key] ?? f.defaultValue ?? (f.type === 'checkbox' ? false : f.type === 'number' ? 0 : '');
    }
    this.formModel = next;
    this.showModal.set(true);
  }

  closeModal(): void {
    this.showModal.set(false);
    this.errorMsg.set('');
  }

  save(): void {
    this.errorMsg.set('');
    const payload: Record<string, any> = { ...this.formModel };
    for (const f of this.schema.fields) {
      if (f.type === 'number' && payload[f.key] !== null && payload[f.key] !== '') {
        payload[f.key] = Number(payload[f.key]);
      }
      if (f.uppercase && typeof payload[f.key] === 'string') {
        payload[f.key] = payload[f.key].trim().toUpperCase();
      }
      if (f.required && (payload[f.key] === null || payload[f.key] === undefined || String(payload[f.key]).trim() === '')) {
        this.errorMsg.set(`${f.label} is required.`);
        return;
      }
      if (f.pattern && payload[f.key]) {
        const rx = new RegExp(f.pattern, 'i');
        if (!rx.test(String(payload[f.key]).trim())) {
          this.errorMsg.set(`${f.label} format is invalid.`);
          return;
        }
      }
      if (f.type === 'number' && f.min !== undefined && Number(payload[f.key]) < f.min) {
        this.errorMsg.set(`${f.label} must be at least ${f.min}.`);
        return;
      }
      if (f.type === 'number' && f.max !== undefined && Number(payload[f.key]) > f.max) {
        this.errorMsg.set(`${f.label} must not exceed ${f.max}.`);
        return;
      }
    }

    this.saving.set(true);
    this.http.post<ApiResponse<any>>(`${environment.apiBaseUrl}/${this.schema.endpoint}`, payload).subscribe({
      next: async res => {
        this.saving.set(false);
        this.showModal.set(false);
        this.toastMsg.set(res.message || `${this.schema.singular} saved successfully.`);
        setTimeout(() => this.toastMsg.set(''), 3500);
        this.load();
        if (this.schema.syncCacheKey) await this.cache.syncNow();
      },
      error: err => {
        this.saving.set(false);
        this.errorMsg.set(err?.error?.message ?? `Failed to save ${this.schema.singular}.`);
      }
    });
  }

  remove(row: Record<string, any>): void {
    if (!this.schema.deleteEndpoint || !row['id']) return;
    if (!confirm(`Delete ${this.schema.singular} "${row['name'] ?? row['code'] ?? row['id']}"?`)) return;
    this.http.delete<ApiResponse<any>>(`${environment.apiBaseUrl}/${this.schema.deleteEndpoint}/${row['id']}`).subscribe({
      next: async res => {
        this.toastMsg.set(res.message || `${this.schema.singular} deleted.`);
        setTimeout(() => this.toastMsg.set(''), 3000);
        this.load();
        if (this.schema.syncCacheKey) await this.cache.syncNow();
      },
      error: err => {
        this.loadErr.set(err?.error?.message ?? 'Delete failed.');
      }
    });
  }

  private readonly excel = inject(ExcelExchangeService);
  readonly showImportModal = signal(false);

  exchangeKind(): ExchangeKind | null {
    const ep = (this.schema?.endpoint ?? '').toLowerCase();
    if (ep.includes('units')) return 'units';
    if (ep.includes('taxes')) return 'taxes';
    if (ep.includes('categories')) return 'categories';
    if (ep.includes('brands')) return 'brands';
    if (ep.includes('godowns')) return 'godowns';
    return null;
  }

  async onImported(): Promise<void> {
    this.load();
    if (this.schema.syncCacheKey) await this.cache.syncNow();
  }

  exportExcel(): void {
    const ek = this.exchangeKind();
    if (ek) {
      this.excel.exportWholeDataset(ek);
      return;
    }
    const out = this.filteredRows().map(r => {
      const obj: Record<string, unknown> = {};
      for (const c of this.schema.columns) {
        obj[c.label] = c.type === 'lookup' ? this.resolveLookupText(c, r[c.key]) : (r[c.key] ?? '');
      }
      return obj;
    });
    this.excel.exportRowsToExcel(out, `${this.schema.singular.toLowerCase().replace(/\s+/g, '-')}-export.xlsx`, this.schema.singular);
  }

  exportCsv(): void {
    const headers = this.schema.columns.map(c => `"${c.label.replaceAll('"', '""')}"`).join(',');
    const body = this.filteredRows().map(r =>
      this.schema.columns.map(c => `"${String(c.type === 'lookup' ? this.resolveLookupText(c, r[c.key]) : (r[c.key] ?? '')).replaceAll('"', '""')}"`).join(',')
    ).join('\n');
    const blob = new Blob([`${headers}\n${body}`], { type: 'text/csv;charset=utf-8;' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${this.schema.singular.toLowerCase().replace(/\s+/g, '-')}-register.csv`;
    a.click();
  }
}
