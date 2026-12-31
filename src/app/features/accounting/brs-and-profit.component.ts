import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MasterCacheStore } from '../../core/cache/master-cache.store';
import { WorkContextStore } from '../../core/context/work-context.store';
import { OfaApiService } from '../../core/services/ofa-api.service';
import { PageHeaderComponent } from '../../shared/ui/page-header.component';

@Component({
  selector: 'ofa-brs-and-profit',
  standalone: true,
  imports: [CommonModule, FormsModule, PageHeaderComponent],
  template: `
    <ofa-page-header
      title="Bank Reconciliation (BRS) &amp; Item-Wise Profit"
      subtitle="Reconcile Bank Statements against Book Entries &amp; Analyze Item-Wise Gross Profit Margins">
    </ofa-page-header>

    <div class="ofa-card tab-bar">
      <button type="button" class="ofa-btn" [class.ofa-btn-primary]="tab() === 'brs'" (click)="tab.set('brs'); loadBrs()">
        <i class="fa-solid fa-building-columns"></i> Bank Reconciliation (BRS)
      </button>
      <button type="button" class="ofa-btn" [class.ofa-btn-primary]="tab() === 'profit'" (click)="tab.set('profit'); loadProfit()">
        <i class="fa-solid fa-chart-line"></i> Item-Wise Profit &amp; Margin
      </button>
    </div>

    @if (tab() === 'brs') {
      <div class="ofa-card filter-bar">
        <label>
          <span>Bank Ledger</span>
          <select [(ngModel)]="selectedBankLedgerId" (ngModelChange)="loadBrs()">
            @for (b of bankLedgers(); track b['id']) {
              <option [ngValue]="b['id']">{{ b['name'] }} ({{ b['code'] }})</option>
            }
          </select>
        </label>
        <label>
          <span>As Of Date</span>
          <input type="date" [(ngModel)]="asOfDate" (ngModelChange)="loadBrs()" />
        </label>
        <button type="button" class="ofa-btn ofa-btn-primary" (click)="saveBrsMarks()">
          <i class="fa-solid fa-check-double"></i> Save Reconciled Dates
        </button>
        @if (brsSavedMsg()) { <span class="ok-pill">{{ brsSavedMsg() }}</span> }
      </div>

      @if (brs(); as r) {
        <div class="kpi-grid">
          <div class="ofa-card"><small>Balance as per Books</small><h3>₹{{ r['bookBalance'] | number:'1.2-2' }} ({{ r['bookBalanceType'] }})</h3></div>
          <div class="ofa-card"><small>Cleared Bank Statement Bal</small><h3 style="color:#16a34a;">₹{{ r['clearedBalance'] | number:'1.2-2' }} ({{ r['clearedBalanceType'] }})</h3></div>
          <div class="ofa-card"><small>Deposits In Transit (+)</small><h3>₹{{ r['depositsInTransitTotal'] | number:'1.2-2' }}</h3></div>
          <div class="ofa-card"><small>Uncleared Payments (-)</small><h3>₹{{ r['unclearedPaymentsTotal'] | number:'1.2-2' }}</h3></div>
        </div>

        <div class="ofa-card">
          <table class="erp-table">
            <thead>
              <tr>
                <th>Date</th><th>Voucher #</th><th>Narration</th><th class="num">Deposit (Dr)</th><th class="num">Withdrawal (Cr)</th><th>Bank Clear Date</th><th>Bank Ref #</th>
              </tr>
            </thead>
            <tbody>
              @for (e of brsRows(); track e.ledgerEntryId) {
                <tr [class.cleared-row]="!!e.bankClearedDate">
                  <td>{{ e.postingDate }}</td>
                  <td><strong>{{ e.documentNumber }}</strong><br><small>{{ e.sourceType }}</small></td>
                  <td>{{ e.narration || '-' }}</td>
                  <td class="num">{{ e.debitAmount | number:'1.2-2' }}</td>
                  <td class="num">{{ e.creditAmount | number:'1.2-2' }}</td>
                  <td><input type="date" [(ngModel)]="e.bankClearedDate" /></td>
                  <td><input [(ngModel)]="e.bankStatementRef" placeholder="UTR / Chq Ref" /></td>
                </tr>
              }
              @if (brsRows().length === 0) {
                <tr><td colspan="7" class="empty-txt">No bank postings found up to {{ asOfDate }}.</td></tr>
              }
            </tbody>
          </table>
        </div>
      }
    }

    @if (tab() === 'profit') {
      <div class="ofa-card filter-bar">
        <label><span>From</span><input type="date" [(ngModel)]="fromDate" /></label>
        <label><span>To</span><input type="date" [(ngModel)]="toDate" /></label>
        <button type="button" class="ofa-btn ofa-btn-primary" (click)="loadProfit()">Generate Report</button>
        <button type="button" class="ofa-btn ofa-btn-outline" (click)="exportProfitCsv()"><i class="fa-solid fa-file-excel"></i> Export CSV</button>
      </div>

      @if (profit(); as p) {
        <div class="kpi-grid">
          <div class="ofa-card"><small>Net Sales Revenue</small><h3>₹{{ p['totalNetSales'] | number:'1.2-2' }}</h3></div>
          <div class="ofa-card"><small>Total COGS (Cost)</small><h3>₹{{ p['totalCost'] | number:'1.2-2' }}</h3></div>
          <div class="ofa-card"><small>Gross Profit</small><h3 style="color:#16a34a;">₹{{ p['totalGrossProfit'] | number:'1.2-2' }}</h3></div>
          <div class="ofa-card"><small>Overall Margin</small><h3>{{ p['overallMarginPercent'] }}%</h3></div>
        </div>

        <div class="ofa-card">
          <table class="erp-table">
            <thead>
              <tr>
                <th>Item</th><th>Category</th><th class="num">Sold</th><th class="num">Ret</th><th class="num">Net Qty</th>
                <th class="num">Net Sales (₹)</th><th class="num">Cost (₹)</th><th class="num">Profit (₹)</th><th class="num">Margin %</th>
              </tr>
            </thead>
            <tbody>
              @for (row of asList(p['rows']); track row['itemId']) {
                <tr>
                  <td><strong>{{ row['itemName'] }}</strong><br><small>{{ row['itemCode'] }}</small></td>
                  <td>{{ row['categoryName'] }}</td>
                  <td class="num">{{ row['soldQty'] }}</td>
                  <td class="num">{{ row['returnQty'] }}</td>
                  <td class="num"><strong>{{ row['netQty'] }}</strong></td>
                  <td class="num">{{ row['netSalesValue'] | number:'1.2-2' }}</td>
                  <td class="num">{{ row['totalCost'] | number:'1.2-2' }}</td>
                  <td class="num" [style.color]="row['grossProfit'] >= 0 ? '#16a34a' : '#dc2626'"><strong>{{ row['grossProfit'] | number:'1.2-2' }}</strong></td>
                  <td class="num">{{ row['marginPercent'] }}%</td>
                </tr>
              }
              @if (asList(p['rows']).length === 0) {
                <tr><td colspan="9" class="empty-txt">No sales items found for this period.</td></tr>
              }
            </tbody>
          </table>
        </div>
      }
    }
  `,
  styles: [`
    .tab-bar, .filter-bar { display: flex; gap: 0.75rem; flex-wrap: wrap; align-items: flex-end; margin-bottom: 1rem; }
    .filter-bar label { display: flex; flex-direction: column; gap: 0.2rem; font-size: 0.78rem; color: var(--ofa-muted); }
    input, select { padding: 0.38rem 0.55rem; border: 1px solid var(--ofa-border); border-radius: var(--ofa-radius); }
    .kpi-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(190px, 1fr)); gap: 0.85rem; margin-bottom: 1rem; }
    .kpi-grid h3 { margin: 0.25rem 0 0; }
    .erp-table { width: 100%; border-collapse: collapse; font-size: 0.84rem; }
    .erp-table th, .erp-table td { padding: 0.42rem 0.55rem; border-bottom: 1px solid var(--ofa-border); text-align: left; }
    .erp-table th.num, .erp-table td.num { text-align: right; }
    .cleared-row { background: rgba(22, 163, 74, 0.06); }
    .ok-pill { background: #dcfce7; color: #166534; padding: 0.3rem 0.7rem; border-radius: 999px; font-weight: 600; font-size: 0.82rem; }
    .empty-txt { text-align: center; color: var(--ofa-muted); padding: 1.25rem; }
  `]
})
export class BrsAndProfitComponent implements OnInit {
  readonly cache = inject(MasterCacheStore);
  private readonly api = inject(OfaApiService);
  private readonly context = inject(WorkContextStore);

  readonly tab = signal<'brs' | 'profit'>('brs');
  readonly bankLedgers = signal<Record<string, any>[]>([]);
  readonly brs = signal<Record<string, any> | null>(null);
  readonly brsRows = signal<any[]>([]);
  readonly brsSavedMsg = signal('');
  readonly profit = signal<Record<string, any> | null>(null);

  selectedBankLedgerId = 0;
  asOfDate = new Date().toISOString().slice(0, 10);
  fromDate = new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().slice(0, 10);
  toDate = new Date().toISOString().slice(0, 10);

  ngOnInit(): void {
    const banks = this.cache.ledgers().filter(l => String(l['name'] ?? '').toLowerCase().includes('bank') || String(l['code'] ?? '').toLowerCase().includes('bank'));
    const pool = banks.length > 0 ? banks : this.cache.ledgers();
    this.bankLedgers.set(pool);
    if (pool.length > 0) {
      this.selectedBankLedgerId = Number(pool[0]['id']);
      this.loadBrs();
    }
  }

  loadBrs(): void {
    if (!this.selectedBankLedgerId) return;
    this.api.getBankReconciliation(this.selectedBankLedgerId, this.asOfDate, this.context.branchId()).subscribe(res => {
      if (res.success && res.data) {
        this.brs.set(res.data);
        this.brsRows.set((res.data['entries'] as any[] | undefined) ?? []);
      }
    });
  }

  saveBrsMarks(): void {
    const payload = {
      items: this.brsRows().map(r => ({
        ledgerEntryId: r.ledgerEntryId,
        bankClearedDate: r.bankClearedDate || null,
        bankStatementRef: r.bankStatementRef || null
      }))
    };
    this.api.markBankReconciled(payload).subscribe(res => {
      if (res.success) {
        this.brsSavedMsg.set('Reconciliation saved.');
        this.loadBrs();
        setTimeout(() => this.brsSavedMsg.set(''), 3000);
      }
    });
  }

  loadProfit(): void {
    this.api.getItemProfit(this.fromDate, this.toDate, this.context.branchId()).subscribe(res => {
      if (res.success && res.data) this.profit.set(res.data);
    });
  }

  exportProfitCsv(): void {
    const p = this.profit();
    if (!p) return;
    const rows = this.asList(p['rows']);
    const csv = [
      'ItemCode,ItemName,Category,SoldQty,ReturnQty,NetQty,NetSales,Cost,GrossProfit,MarginPercent',
      ...rows.map(r => `"${r['itemCode']}","${String(r['itemName']).replace(/"/g, '""')}","${r['categoryName']}",${r['soldQty']},${r['returnQty']},${r['netQty']},${r['netSalesValue']},${r['totalCost']},${r['grossProfit']},${r['marginPercent']}`)
    ].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `item-profit-${this.fromDate}-to-${this.toDate}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  asList(val: unknown): Record<string, any>[] {
    return Array.isArray(val) ? (val as Record<string, any>[]) : [];
  }
}
