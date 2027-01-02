import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, Output, computed, inject, signal } from '@angular/core';
import { DataImportResult, EXCEL_SCHEMAS, ExcelExchangeService, ExchangeKind } from '../../core/services/excel-exchange.service';

@Component({
  selector: 'ofa-excel-import-modal',
  standalone: true,
  imports: [CommonModule],
  template: `
    @if (open) {
      <div class="ofa-modal-backdrop" (click)="close()">
        <div class="ofa-modal" style="max-width:920px;" (click)="$event.stopPropagation()">
          <div class="ofa-modal-head">
            <div>
              <h3 style="margin:0;"><i class="fa-solid fa-file-excel" style="color:#15803d;"></i> Import {{ schema().title }} from Excel</h3>
              <div style="font-size:0.78rem;color:var(--ofa-muted);margin-top:0.15rem;">{{ schema().description }}</div>
            </div>
            <button type="button" class="ofa-btn ofa-btn-outline" (click)="close()">×</button>
          </div>

          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:0.65rem;padding:0.75rem;border:1px dashed var(--ofa-border);border-radius:10px;background:#f8fafc;margin-bottom:0.85rem;">
            <div>
              <div style="font-size:0.82rem;font-weight:600;">1. Download Sample Template (.xlsx)</div>
              <div style="font-size:0.74rem;color:var(--ofa-muted);">Required: <code>{{ schema().requiredColumns.join(', ') }}</code></div>
            </div>
            <button type="button" class="ofa-btn ofa-btn-outline" (click)="excel.downloadTemplate(kind)">
              <i class="fa-solid fa-download"></i> Download Template
            </button>
          </div>

          <div style="margin-bottom:0.85rem;">
            <label style="display:block;font-size:0.82rem;font-weight:600;margin-bottom:0.35rem;">2. Upload Filled Excel / CSV File</label>
            <input type="file" accept=".xlsx,.xls,.csv" (change)="onFileSelected($event)" />
          </div>

          @if (errorMsg()) {
            <div class="err-box"><i class="fa-solid fa-circle-exclamation"></i> {{ errorMsg() }}</div>
          }

          @if (result()) {
            <div class="res-box" [class.has-err]="result()!.failedCount > 0">
              <strong>Imported {{ result()!.importedCount }} of {{ result()!.totalRows }} rows.</strong>
              @if (result()!.failedCount > 0) {
                <span> ({{ result()!.failedCount }} failed)</span>
                <ul style="margin:0.4rem 0 0 1.2rem;font-size:0.78rem;">
                  @for (e of result()!.errors.slice(0, 10); track $index) {
                    <li>Row {{ e.rowNumber }}: {{ e.message }}</li>
                  }
                </ul>
              }
            </div>
          }

          @if (rows().length > 0) {
            <div style="font-size:0.8rem;font-weight:600;margin-bottom:0.4rem;">Preview ({{ rows().length }} rows detected — showing first 8):</div>
            <div style="overflow:auto;max-height:240px;border:1px solid var(--ofa-border);border-radius:8px;margin-bottom:0.85rem;">
              <table class="erp-table">
                <thead>
                  <tr>
                    @for (col of previewCols(); track col) { <th>{{ col }}</th> }
                  </tr>
                </thead>
                <tbody>
                  @for (r of rows().slice(0, 8); track $index) {
                    <tr>
                      @for (col of previewCols(); track col) { <td>{{ r[col] }}</td> }
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          }

          <div style="display:flex;justify-content:flex-end;gap:0.5rem;border-top:1px solid var(--ofa-border);padding-top:0.8rem;">
            <button type="button" class="ofa-btn ofa-btn-outline" (click)="close()">Close</button>
            <button type="button" class="ofa-btn ofa-btn-primary" [disabled]="rows().length === 0 || busy()" (click)="runImport()">
              <i class="fa-solid fa-upload"></i> {{ busy() ? 'Importing...' : 'Import ' + rows().length + ' Rows' }}
            </button>
          </div>
        </div>
      </div>
    }
  `,
  styles: [`
    .err-box { background: #fef2f2; color: #b91c1c; border: 1px solid #fecaca; padding: 0.55rem 0.8rem; border-radius: 8px; margin-bottom: 0.75rem; font-size: 0.83rem; }
    .res-box { background: #f0fdf4; color: #166534; border: 1px solid #bbf7d0; padding: 0.6rem 0.85rem; border-radius: 8px; margin-bottom: 0.75rem; font-size: 0.83rem; }
    .res-box.has-err { background: #fffbeb; color: #92400e; border-color: #fde68a; }
  `]
})
export class ExcelImportModalComponent {
  readonly excel = inject(ExcelExchangeService);

  @Input({ required: true }) kind!: ExchangeKind;
  @Input() open = false;
  @Output() readonly closed = new EventEmitter<void>();
  @Output() readonly imported = new EventEmitter<DataImportResult>();

  readonly rows = signal<Record<string, unknown>[]>([]);
  readonly busy = signal(false);
  readonly errorMsg = signal('');
  readonly result = signal<DataImportResult | null>(null);

  readonly schema = computed(() => EXCEL_SCHEMAS[this.kind]);
  readonly previewCols = computed(() => {
    const first = this.rows()[0];
    return first ? Object.keys(first).slice(0, 8) : this.schema().columns.slice(0, 8);
  });

  async onFileSelected(ev: Event): Promise<void> {
    const input = ev.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    this.errorMsg.set('');
    this.result.set(null);
    try {
      const parsed = await this.excel.parseExcelFile(file);
      if (parsed.length === 0) {
        this.errorMsg.set('No data rows found in the selected file.');
      }
      this.rows.set(parsed);
    } catch {
      this.errorMsg.set('Could not read file. Please upload a valid .xlsx, .xls, or .csv file.');
    }
  }

  runImport(): void {
    if (this.rows().length === 0) return;
    this.busy.set(true);
    this.errorMsg.set('');
    this.excel.importRows(this.kind, this.rows()).subscribe({
      next: res => {
        this.busy.set(false);
        if (res.success && res.data) {
          this.result.set(res.data);
          this.imported.emit(res.data);
        } else {
          this.errorMsg.set(res.message || 'Import failed.');
        }
      },
      error: err => {
        this.busy.set(false);
        this.errorMsg.set(err?.error?.message ?? 'Server error during import.');
      }
    });
  }

  close(): void {
    this.rows.set([]);
    this.errorMsg.set('');
    this.result.set(null);
    this.closed.emit();
  }
}
