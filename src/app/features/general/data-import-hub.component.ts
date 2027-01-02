import { CommonModule } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { MasterCacheStore } from '../../core/cache/master-cache.store';
import { EXCEL_SCHEMAS, ExcelExchangeService, ExchangeKind } from '../../core/services/excel-exchange.service';
import { ExcelImportModalComponent } from '../../shared/ui/excel-import-modal.component';
import { PageHeaderComponent } from '../../shared/ui/page-header.component';

@Component({
  selector: 'ofa-data-import-hub',
  standalone: true,
  imports: [CommonModule, PageHeaderComponent, ExcelImportModalComponent],
  template: `
    <ofa-page-header
      breadcrumb="Company > Data Exchange"
      title="Excel Import, Export & Templates Hub"
      subtitle="Download ready-to-use .xlsx templates, bulk import Masters & Transactions, or export full registers">
    </ofa-page-header>

    <div class="ofa-card" style="margin-bottom:1rem;">
      <div class="ofa-tab-underline" style="margin-bottom:0.85rem;">
        <button type="button" [class.active]="activeGroup() === 'master'" (click)="activeGroup.set('master')">
          <i class="fa-solid fa-database"></i> 1. Masters ({{ masterSchemas().length }})
        </button>
        <button type="button" [class.active]="activeGroup() === 'transaction'" (click)="activeGroup.set('transaction')">
          <i class="fa-solid fa-file-invoice-dollar"></i> 2. Transactions ({{ txSchemas().length }})
        </button>
      </div>

      @if (toastMsg()) {
        <div class="ok-box"><i class="fa-solid fa-circle-check"></i> {{ toastMsg() }}</div>
      }
      @if (errMsg()) {
        <div class="err-box"><i class="fa-solid fa-circle-exclamation"></i> {{ errMsg() }}</div>
      }

      <div class="hub-grid">
        @for (s of visibleSchemas(); track s.kind) {
          <div class="hub-card">
            <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:0.5rem;">
              <div>
                <div style="font-size:0.7rem;font-weight:700;color:var(--ofa-primary);text-transform:uppercase;">Step {{ s.order }}</div>
                <h4 style="margin:0.1rem 0 0.25rem;font-size:0.96rem;">{{ s.title }}</h4>
              </div>
              <span class="kind-pill">{{ s.group === 'master' ? 'Master' : 'Transaction' }}</span>
            </div>
            <p style="font-size:0.78rem;color:var(--ofa-muted);margin:0 0 0.7rem;">{{ s.description }}</p>
            <div style="font-size:0.72rem;color:#475569;margin-bottom:0.85rem;">
              <strong>Required:</strong> <code>{{ s.requiredColumns.join(', ') }}</code>
            </div>
            <div style="display:flex;flex-wrap:wrap;gap:0.4rem;margin-top:auto;">
              <button type="button" class="ofa-btn ofa-btn-outline" (click)="excel.downloadTemplate(s.kind)">
                <i class="fa-solid fa-file-arrow-down"></i> Template
              </button>
              <button type="button" class="ofa-btn ofa-btn-primary" (click)="openImport(s.kind)">
                <i class="fa-solid fa-file-import"></i> Import
              </button>
              <button type="button" class="ofa-btn ofa-btn-outline" (click)="exportWhole(s.kind)">
                <i class="fa-solid fa-file-excel" style="color:#15803d;"></i> Export All
              </button>
            </div>
          </div>
        }
      </div>
    </div>

    <ofa-excel-import-modal
      [kind]="importKind()"
      [open]="showImport()"
      (closed)="showImport.set(false)"
      (imported)="onImported($event)">
    </ofa-excel-import-modal>
  `,
  styles: [`
    .hub-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(290px, 1fr)); gap: 0.85rem; }
    .hub-card { border: 1px solid var(--ofa-border); border-radius: 10px; padding: 0.95rem; background: #fff; display: flex; flex-direction: column; }
    .kind-pill { font-size: 0.68rem; font-weight: 700; padding: 0.15rem 0.45rem; border-radius: 999px; background: var(--ofa-primary-soft); color: var(--ofa-primary); }
    .ok-box { background: #f0fdf4; color: #166534; border: 1px solid #bbf7d0; padding: 0.55rem 0.8rem; border-radius: 8px; margin-bottom: 0.75rem; font-size: 0.84rem; }
    .err-box { background: #fef2f2; color: #b91c1c; border: 1px solid #fecaca; padding: 0.55rem 0.8rem; border-radius: 8px; margin-bottom: 0.75rem; font-size: 0.84rem; }
  `]
})
export class DataImportHubComponent {
  readonly excel = inject(ExcelExchangeService);
  private readonly cache = inject(MasterCacheStore);

  readonly activeGroup = signal<'master' | 'transaction'>('master');
  readonly showImport = signal(false);
  readonly importKind = signal<ExchangeKind>('items');
  readonly toastMsg = signal('');
  readonly errMsg = signal('');

  private readonly allSchemas = Object.values(EXCEL_SCHEMAS).sort((a, b) => a.order - b.order);
  readonly masterSchemas = computed(() => this.allSchemas.filter(s => s.group === 'master'));
  readonly txSchemas = computed(() => this.allSchemas.filter(s => s.group === 'transaction'));
  readonly visibleSchemas = computed(() => this.activeGroup() === 'master' ? this.masterSchemas() : this.txSchemas());

  openImport(kind: ExchangeKind): void {
    this.importKind.set(kind);
    this.showImport.set(true);
  }

  exportWhole(kind: ExchangeKind): void {
    this.errMsg.set('');
    this.excel.exportWholeDataset(
      kind,
      count => {
        this.toastMsg.set(count > 0 ? `Exported ${count} ${kind} rows to Excel.` : `No records yet — downloaded empty ${kind} template.`);
        setTimeout(() => this.toastMsg.set(''), 3500);
      },
      msg => this.errMsg.set(msg)
    );
  }

  async onImported(res: { importedCount: number; totalRows: number }): Promise<void> {
    this.toastMsg.set(`Imported ${res.importedCount} of ${res.totalRows} rows.`);
    setTimeout(() => this.toastMsg.set(''), 4000);
    await this.cache.syncNow();
  }
}
