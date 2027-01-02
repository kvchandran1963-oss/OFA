import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { WorkContextStore } from '../../core/context/work-context.store';
import { InvoicePrintService, PrintableInvoice, PrintTemplateRecord } from '../../core/print/invoice-print.service';
import { ExcelExchangeService } from '../../core/services/excel-exchange.service';
import { OfaApiService } from '../../core/services/ofa-api.service';
import { ExcelImportModalComponent } from '../../shared/ui/excel-import-modal.component';
import { PagerComponent } from '../../shared/ui/pager.component';

interface SalesRow {
  id: number;
  branchId: number;
  branchName: string;
  isReturn: boolean;
  invoiceNumber: string;
  invoiceDate: string;
  customerId: number;
  customerName: string;
  whatsAppNumber?: string | null;
  paymentMode: string;
  taxableTotal: number;
  taxTotal: number;
  cessTotal: number;
  roundOff: number;
  grandTotal: number;
  isPosted: boolean;
}

@Component({
  selector: 'ofa-sales-list',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, ExcelImportModalComponent, PagerComponent],
  template: `
    <div class="tx-page">
      <div class="tx-top-bar">
        <div class="tx-head-left">
          <div class="tx-icon-badge"><i class="fa-solid fa-file-invoice-dollar"></i></div>
          <div class="tx-top-title">
            <small>Transactions &gt; Sales &gt; Sales Invoices</small>
            <h2>Sales Invoices Register</h2>
          </div>
        </div>
        <div class="tx-top-actions">
          <button type="button" class="ofa-btn ofa-btn-outline" (click)="showImportModal.set(true)"><i class="fa-solid fa-file-import"></i> Import Excel</button>
          <button type="button" class="ofa-btn ofa-btn-outline" (click)="excel.exportWholeDataset('sales')"><i class="fa-solid fa-file-excel" style="color:#15803d;"></i> Export Excel</button>
          <button type="button" class="ofa-btn ofa-btn-outline" (click)="load()"><i class="fa-solid fa-rotate"></i> Refresh</button>
          <a routerLink="/bill/sales/new" class="ofa-btn ofa-btn-primary"><i class="fa-solid fa-plus"></i> Add Sales</a>
        </div>
      </div>

      <ofa-excel-import-modal
        kind="sales"
        [open]="showImportModal()"
        (closed)="showImportModal.set(false)"
        (imported)="load()">
      </ofa-excel-import-modal>

      <div class="ofa-card">

      <div class="filter-bar">
        <label class="chk-label">
          <input type="checkbox" [(ngModel)]="defaultDateFilter" (ngModelChange)="load()" />
          <span>Today Only</span>
        </label>
        <input type="date" [(ngModel)]="fromDate" />
        <input type="date" [(ngModel)]="toDate" />
        <button type="button" class="ofa-btn btn-whatsapp" [disabled]="selectedIds().length === 0" (click)="shareSelectedWhatsApp()">
          <i class="fa-brands fa-whatsapp"></i> Send WhatsApp ({{ selectedIds().length }})
        </button>
      </div>

      <div class="search-export-bar">
        <div class="search-group">
          <label>Search:</label>
          <input type="search" [(ngModel)]="search" (keyup.enter)="load()" placeholder="Invoice #, customer name, phone..." />
          <button type="button" class="ofa-btn ofa-btn-primary" (click)="load()">Filter</button>
          <select [(ngModel)]="selectedFormatCode" title="Bill Print Format">
            <option value="">Auto Default Format</option>
            @for (pf of printFormats(); track pf.code) {
              <option [value]="pf.code">{{ pf.name }} ({{ pf.paperSize }})</option>
            }
          </select>
        </div>
        <div class="export-icons">
          <button type="button" class="ofa-btn ofa-btn-outline" (click)="exportCsv()">
            <i class="fa-solid fa-file-excel"></i> Excel (CSV)
          </button>
          <button type="button" class="ofa-btn ofa-btn-outline" (click)="printRegister()">
            <i class="fa-solid fa-print"></i> Print List
          </button>
        </div>
      </div>

      @if (ewayPreview()) {
        <div class="eway-box">
          <strong>E-Way Bill Payload Preview:</strong>
          <pre>{{ ewayPreview() | json }}</pre>
          <button type="button" class="ofa-btn ofa-btn-outline" (click)="ewayPreview.set(null)">Close</button>
        </div>
      }

      <div class="table-wrap">
        <table class="erp-table">
          <thead>
            <tr>
              <th><input type="checkbox" (change)="toggleSelectAll($any($event.target).checked)" /></th>
              <th>Id</th>
              <th>Inv. Number</th>
              <th>Date</th>
              <th>Customer</th>
              <th>WhatsApp No.</th>
              <th>Mode</th>
              <th class="num">Taxable</th>
              <th class="num">Tax + Cess</th>
              <th class="num">Total (₹)</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            @for (row of rows(); track row.id) {
              <tr>
                <td><input type="checkbox" [checked]="isSelected(row.id)" (change)="toggleSelect(row.id, $any($event.target).checked)" /></td>
                <td>#{{ row.id }}</td>
                <td>
                  <strong>{{ row.invoiceNumber }}</strong>
                  @if (row.isReturn) { <span class="ret-pill">RETURN</span> }
                </td>
                <td>{{ row.invoiceDate }}</td>
                <td>{{ row.customerName }}</td>
                <td>{{ row.whatsAppNumber || '-' }}</td>
                <td>{{ row.paymentMode }}</td>
                <td class="num">{{ row.taxableTotal | number:'1.2-2' }}</td>
                <td class="num">{{ (row.taxTotal + row.cessTotal) | number:'1.2-2' }}</td>
                <td class="num"><strong>{{ row.grandTotal | number:'1.2-2' }}</strong></td>
                <td class="actions-cell">
                  <a [routerLink]="['/bill/sales', row.id]" title="View / Open">Open</a>
                  <button type="button" class="link-btn" (click)="printInvoice(row.id)">Print</button>
                  <button type="button" class="link-btn" (click)="previewEway(row.id)">E-Way</button>
                </td>
              </tr>
            }
            @if (rows().length === 0) {
              <tr>
                <td colspan="11" class="empty-cell">No sales invoices found for this filter. Click "+ Add Sales" to create one.</td>
              </tr>
            }
          </tbody>
        </table>
      </div>
      <ofa-pager
        [totalCount]="totalCount()"
        [page]="currentPage()"
        [pageSize]="pageSize()"
        (pageChange)="goToPage($event)"
        (pageSizeChange)="onPageSizeChange($event)">
      </ofa-pager>
    </div>
    </div>
  `,
  styles: [`
    .list-top { display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.75rem; }
    .page-h { margin: 0; font-size: 1.2rem; font-weight: 700; }
    .filter-bar { display: flex; align-items: center; gap: 0.75rem; flex-wrap: wrap; margin-bottom: 0.75rem; }
    .filter-bar input[type="date"] { padding: 0.35rem 0.55rem; border: 1px solid var(--ofa-border); border-radius: var(--ofa-radius); }
    .chk-label { display: inline-flex; align-items: center; gap: 0.4rem; font-size: 0.85rem; }
    .btn-whatsapp { background: #16a34a; color: #fff; }
    .search-export-bar { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 0.75rem; margin-bottom: 0.75rem; }
    .search-group { display: flex; align-items: center; gap: 0.5rem; flex-wrap: wrap; }
    .search-group input { padding: 0.4rem 0.65rem; border: 1px solid var(--ofa-border); border-radius: var(--ofa-radius); min-width: 190px; }
    .export-icons { display: flex; gap: 0.4rem; }
    .eway-box { background: #f8fafc; border: 1px solid var(--ofa-border); border-radius: 8px; padding: 0.75rem; margin-bottom: 0.75rem; }
    .eway-box pre { max-height: 220px; overflow: auto; font-size: 0.78rem; }
    .table-wrap { overflow-x: auto; }
    .erp-table { width: 100%; border-collapse: collapse; }
    .erp-table th, .erp-table td { padding: var(--ofa-density-pad) 0.65rem; border-bottom: 1px solid var(--ofa-border); text-align: left; }
    .erp-table th { background: rgba(148, 163, 184, 0.1); font-weight: 600; white-space: nowrap; }
    .erp-table td.num, .erp-table th.num { text-align: right; }
    .ret-pill { font-size: 0.7rem; background: #fee2e2; color: #b91c1c; padding: 0.1rem 0.35rem; border-radius: 999px; margin-left: 0.35rem; }
    .actions-cell { display: flex; gap: 0.55rem; white-space: nowrap; }
    .link-btn { background: none; border: none; color: var(--ofa-primary); cursor: pointer; padding: 0; font-size: inherit; }
    .empty-cell { text-align: center; color: var(--ofa-muted); padding: 1.5rem; }
  `]
})
export class SalesListComponent implements OnInit {
  private readonly api = inject(OfaApiService);
  private readonly context = inject(WorkContextStore);
  private readonly printSvc = inject(InvoicePrintService);
  readonly excel = inject(ExcelExchangeService);
  readonly showImportModal = signal(false);

  defaultDateFilter = false;
  fromDate = '';
  toDate = '';
  search = '';

  readonly rows = signal<SalesRow[]>([]);
  readonly totalCount = signal(0);
  readonly currentPage = signal(1);
  readonly pageSize = signal(25);
  readonly selectedIds = signal<number[]>([]);
  readonly ewayPreview = signal<Record<string, unknown> | null>(null);
  readonly printFormats = signal<PrintTemplateRecord[]>([]);
  selectedFormatCode = '';

  ngOnInit(): void {
    this.api.getPrintFormats('Sales').subscribe(res => {
      if (res.success && res.data) this.printFormats.set(res.data as unknown as PrintTemplateRecord[]);
    });
    this.load();
  }

  load(resetPage = false): void {
    if (resetPage) this.currentPage.set(1);
    const today = new Date().toISOString().slice(0, 10);
    const from = this.defaultDateFilter ? today : (this.fromDate || undefined);
    const to = this.defaultDateFilter ? today : (this.toDate || undefined);

    this.api.getSales(this.currentPage(), this.pageSize(), {
      branchId: this.context.branchId(),
      fromDate: from,
      toDate: to,
      search: this.search.trim() || undefined
    }).subscribe(res => {
      if (res.success && res.data) {
        this.rows.set(res.data.items as SalesRow[]);
        this.totalCount.set(Number(res.data.totalCount ?? 0));
      }
    });
  }

  goToPage(p: number): void {
    this.currentPage.set(Math.max(1, p));
    this.load(false);
  }

  onPageSizeChange(sz: number): void {
    this.pageSize.set(sz || 25);
    this.load(true);
  }

  isSelected(id: number): boolean {
    return this.selectedIds().includes(id);
  }

  toggleSelect(id: number, checked: boolean): void {
    this.selectedIds.update(ids => checked ? Array.from(new Set([...ids, id])) : ids.filter(x => x !== id));
  }

  toggleSelectAll(checked: boolean): void {
    this.selectedIds.set(checked ? this.rows().map(r => r.id) : []);
  }

  printInvoice(id: number): void {
    this.api.getSalesById(id).subscribe(res => {
      if (res.success && res.data) {
        const inv = res.data as unknown as PrintableInvoice;
        const list = this.printFormats();
        const tpl = (this.selectedFormatCode ? list.find(t => t.code === this.selectedFormatCode) : undefined)
          ?? (inv.printFormatCode ? list.find(t => t.code === inv.printFormatCode) : undefined)
          ?? list.find(t => t.isDefault)
          ?? null;
        this.printSvc.printInvoice(inv, 'INVOICE', tpl);
      }
    });
  }

  previewEway(salesInvoiceId: number): void {
    this.api.previewEWayBill({ salesInvoiceId, transportDistanceKm: 25, vehicleNumber: 'KL01AB1234' }).subscribe(res => {
      if (res.success && res.data) this.ewayPreview.set(res.data);
    });
  }

  shareSelectedWhatsApp(): void {
    const first = this.rows().find(r => this.selectedIds().includes(r.id) && r.whatsAppNumber);
    if (!first?.whatsAppNumber) return;
    const phone = first.whatsAppNumber.replace(/[^0-9]/g, '');
    const msg = encodeURIComponent(`Invoice ${first.invoiceNumber} dated ${first.invoiceDate} for Rs. ${first.grandTotal.toFixed(2)}. Thank you for your business.`);
    window.open(`https://wa.me/${phone}?text=${msg}`, '_blank', 'noopener');
  }

  exportCsv(): void {
    const headers = ['Id', 'InvoiceNumber', 'Date', 'Customer', 'Phone', 'PaymentMode', 'Taxable', 'TaxAndCess', 'GrandTotal'];
    const csvRows = [
      headers.join(','),
      ...this.rows().map(r => [
        r.id,
        `"${r.invoiceNumber}"`,
        r.invoiceDate,
        `"${r.customerName.replace(/"/g, '""')}"`,
        `"${r.whatsAppNumber ?? ''}"`,
        r.paymentMode,
        r.taxableTotal.toFixed(2),
        (r.taxTotal + r.cessTotal).toFixed(2),
        r.grandTotal.toFixed(2)
      ].join(','))
    ];
    const blob = new Blob([csvRows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sales-register-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  printRegister(): void {
    window.print();
  }
}
