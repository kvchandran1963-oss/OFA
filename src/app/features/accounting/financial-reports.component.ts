import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { WorkContextStore } from '../../core/context/work-context.store';
import { OfaApiService } from '../../core/services/ofa-api.service';
import { PageHeaderComponent } from '../../shared/ui/page-header.component';

interface FlatTreeRow {
  label: string;
  amount: number;
  depth: number;
  isLedger: boolean;
}

@Component({
  selector: 'ofa-financial-reports',
  standalone: true,
  imports: [CommonModule, FormsModule, PageHeaderComponent],
  template: `
    <ofa-page-header
      title="Financial Statements (Hierarchical Tree &amp; Ratios)"
      subtitle="Multi-layer Group Rollup · Trading Gross Profit, Indirect P&amp;L, Balance Sheet &amp; Ratios">
      <div class="tab-bar">
        <button type="button" class="ofa-btn" [class.ofa-btn-primary]="tab() === 'tb'" (click)="switchTab('tb')">Trial Balance</button>
        <button type="button" class="ofa-btn" [class.ofa-btn-primary]="tab() === 'pl'" (click)="switchTab('pl')">Profit &amp; Loss</button>
        <button type="button" class="ofa-btn" [class.ofa-btn-primary]="tab() === 'bs'" (click)="switchTab('bs')">Balance Sheet</button>
      </div>
    </ofa-page-header>

    <div class="ofa-card filter-bar">
      <label>From: <input type="date" [(ngModel)]="fromDate" /></label>
      <label>To / As Of: <input type="date" [(ngModel)]="toDate" /></label>
      <label class="chk"><input type="checkbox" [(ngModel)]="detailedView" /> Detailed (Show Sub-Groups &amp; Ledgers)</label>
      <button type="button" class="ofa-btn ofa-btn-primary" (click)="load()">Refresh Report</button>
    </div>

    @if (tab() === 'tb' && tb(); as r) {
      <div class="ofa-card">
        <div class="status-banner" [class.ok]="r['isBalanced']" [class.err]="!r['isBalanced']">
          {{ r['isBalanced'] ? 'Trial Balance Verified: Total Debit = Total Credit' : 'Mismatch Detected (Opening Diff: ' + r['openingDifference'] + ')' }}
        </div>
        <table class="erp-table">
          <thead>
            <tr>
              <th>Ledger</th><th>Group</th>
              <th class="num">Open Dr</th><th class="num">Open Cr</th>
              <th class="num">Period Dr</th><th class="num">Period Cr</th>
              <th class="num">Close Dr</th><th class="num">Close Cr</th>
            </tr>
          </thead>
          <tbody>
            @for (row of asList(r['rows']); track row['ledgerId']) {
              <tr>
                <td><strong>{{ row['ledgerName'] }}</strong></td>
                <td>{{ row['groupName'] }}</td>
                <td class="num">{{ row['openingDebit'] | number:'1.2-2' }}</td>
                <td class="num">{{ row['openingCredit'] | number:'1.2-2' }}</td>
                <td class="num">{{ row['periodDebit'] | number:'1.2-2' }}</td>
                <td class="num">{{ row['periodCredit'] | number:'1.2-2' }}</td>
                <td class="num"><strong>{{ row['closingDebit'] | number:'1.2-2' }}</strong></td>
                <td class="num"><strong>{{ row['closingCredit'] | number:'1.2-2' }}</strong></td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    }

    @if (tab() === 'pl' && pl(); as r) {
      <div class="ofa-card kpi-strip">
        <span>Gross Profit: <strong>₹{{ r['grossProfit'] | number:'1.2-2' }}</strong> ({{ r['grossMarginPercent'] }}%)</span>
        <span>Net Profit: <strong>₹{{ r['netProfit'] | number:'1.2-2' }}</strong> ({{ r['netMarginPercent'] }}%)</span>
      </div>
      <div class="split-2">
        <div class="ofa-card">
          <h3>Trading &amp; Indirect Expenses (Dr)</h3>
          <div class="line-item"><span>Opening Stock</span><strong>{{ r['openingStockValue'] | number:'1.2-2' }}</strong></div>
          @for (row of flattenNodes(r['directExpenseTree']); track $index) {
            <div class="line-item" [style.padding-left.rem]="row.depth * 1.1" [class.ledger-row]="row.isLedger">
              <span>{{ row.label }}</span><strong>{{ row.amount | number:'1.2-2' }}</strong>
            </div>
          }
          <div class="line-item highlight"><span>Gross Profit c/d</span><strong>{{ r['grossProfit'] | number:'1.2-2' }}</strong></div>
          @for (row of flattenNodes(r['indirectExpenseTree']); track $index) {
            <div class="line-item" [style.padding-left.rem]="row.depth * 1.1" [class.ledger-row]="row.isLedger">
              <span>{{ row.label }}</span><strong>{{ row.amount | number:'1.2-2' }}</strong>
            </div>
          }
          <div class="line-item highlight"><span>Net Profit</span><strong>{{ r['netProfit'] | number:'1.2-2' }}</strong></div>
        </div>
        <div class="ofa-card">
          <h3>Trading &amp; Indirect Income (Cr)</h3>
          @for (row of flattenNodes(r['directIncomeTree']); track $index) {
            <div class="line-item" [style.padding-left.rem]="row.depth * 1.1" [class.ledger-row]="row.isLedger">
              <span>{{ row.label }}</span><strong>{{ row.amount | number:'1.2-2' }}</strong>
            </div>
          }
          <div class="line-item"><span>Closing Stock</span><strong>{{ r['closingStockValue'] | number:'1.2-2' }}</strong></div>
          @for (row of flattenNodes(r['indirectIncomeTree']); track $index) {
            <div class="line-item" [style.padding-left.rem]="row.depth * 1.1" [class.ledger-row]="row.isLedger">
              <span>{{ row.label }}</span><strong>{{ row.amount | number:'1.2-2' }}</strong>
            </div>
          }
        </div>
      </div>
    }

    @if (tab() === 'bs' && bs(); as r) {
      <div class="ofa-card status-banner" [class.ok]="r['isBalanced']" [class.err]="!r['isBalanced']">
        {{ r['isBalanced'] ? 'Balance Sheet Tallied (Difference: ₹0.00)' : 'Difference: ₹' + r['difference'] }}
        · Working Capital: ₹{{ r['workingCapital'] | number:'1.2-2' }}
        @if (r['currentRatio'] !== null) { · Current Ratio: {{ r['currentRatio'] }} }
      </div>
      <div class="split-2">
        <div class="ofa-card">
          <h3>Equity &amp; Liabilities</h3>
          @for (row of flattenNodes(r['liabilityAndEquityTree']); track $index) {
            <div class="line-item" [style.padding-left.rem]="row.depth * 1.1" [class.ledger-row]="row.isLedger">
              <span>{{ row.label }}</span><strong>{{ row.amount | number:'1.2-2' }}</strong>
            </div>
          }
          <div class="line-item"><span>Current Period Profit / (Loss)</span><strong>{{ r['netProfitOrLoss'] | number:'1.2-2' }}</strong></div>
          <div class="line-item tot-row"><span>Total Equity &amp; Liabilities</span><strong>{{ r['totalLiabilitiesAndEquity'] | number:'1.2-2' }}</strong></div>
        </div>
        <div class="ofa-card">
          <h3>Assets</h3>
          @for (row of flattenNodes(r['assetTree']); track $index) {
            <div class="line-item" [style.padding-left.rem]="row.depth * 1.1" [class.ledger-row]="row.isLedger">
              <span>{{ row.label }}</span><strong>{{ row.amount | number:'1.2-2' }}</strong>
            </div>
          }
          <div class="line-item"><span>Closing Stock</span><strong>{{ r['closingStockValue'] | number:'1.2-2' }}</strong></div>
          <div class="line-item tot-row"><span>Total Assets</span><strong>{{ r['totalAssets'] | number:'1.2-2' }}</strong></div>
        </div>
      </div>
    }
  `,
  styles: [`
    .tab-bar, .filter-bar, .kpi-strip { display: flex; gap: 0.75rem; align-items: center; flex-wrap: wrap; }
    .filter-bar, .kpi-strip { margin-bottom: 1rem; }
    .filter-bar input[type="date"] { padding: 0.38rem 0.6rem; border: 1px solid var(--ofa-border); border-radius: var(--ofa-radius); }
    .chk { display: inline-flex; align-items: center; gap: 0.35rem; font-size: 0.85rem; }
    .status-banner { padding: 0.6rem 0.85rem; border-radius: var(--ofa-radius); font-weight: 600; margin-bottom: 0.85rem; }
    .status-banner.ok { background: #dcfce7; color: #166534; }
    .status-banner.err { background: #fee2e2; color: #991b1b; }
    .erp-table { width: 100%; border-collapse: collapse; }
    .erp-table th, .erp-table td { padding: var(--ofa-density-pad) 0.6rem; border-bottom: 1px solid var(--ofa-border); text-align: left; }
    .erp-table th.num, .erp-table td.num { text-align: right; }
    .tot-row { font-weight: 700; border-top: 2px solid var(--ofa-border); }
    .split-2 { display: grid; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); gap: 1rem; }
    .line-item { display: flex; justify-content: space-between; padding: 0.4rem 0; border-bottom: 1px dashed var(--ofa-border); }
    .line-item.ledger-row { color: var(--ofa-muted); font-size: 0.85em; }
    .line-item.highlight { color: var(--ofa-primary); font-weight: 700; }
  `]
})
export class FinancialReportsComponent implements OnInit {
  private readonly api = inject(OfaApiService);
  private readonly context = inject(WorkContextStore);

  readonly tab = signal<'tb' | 'pl' | 'bs'>('tb');
  readonly tb = signal<Record<string, any> | null>(null);
  readonly pl = signal<Record<string, any> | null>(null);
  readonly bs = signal<Record<string, any> | null>(null);

  fromDate = '2026-04-01';
  toDate = '2026-12-28';
  detailedView = true;

  ngOnInit(): void { this.load(); }

  switchTab(t: 'tb' | 'pl' | 'bs'): void {
    this.tab.set(t);
    this.load();
  }

  load(): void {
    const bid = this.context.branchId();
    if (this.tab() === 'tb') {
      this.api.getTrialBalance(this.fromDate, this.toDate, bid).subscribe(res => { if (res.success && res.data) this.tb.set(res.data); });
    } else if (this.tab() === 'pl') {
      this.api.getProfitAndLoss(this.fromDate, this.toDate, bid).subscribe(res => { if (res.success && res.data) this.pl.set(res.data); });
    } else {
      this.api.getBalanceSheet(this.toDate, bid).subscribe(res => { if (res.success && res.data) this.bs.set(res.data); });
    }
  }

  asList(val: unknown): Record<string, any>[] {
    return Array.isArray(val) ? (val as Record<string, any>[]) : [];
  }

  flattenNodes(val: unknown): FlatTreeRow[] {
    const result: FlatTreeRow[] = [];
    const walk = (nodes: Record<string, any>[]) => {
      for (const n of nodes) {
        const depth = Number(n['depth'] ?? 0);
        result.push({ label: String(n['groupName'] ?? ''), amount: Number(n['rolledUpAmount'] ?? 0), depth, isLedger: false });
        if (this.detailedView) {
          for (const l of this.asList(n['ledgers'])) {
            result.push({ label: String(l['ledgerName'] ?? ''), amount: Number(l['amount'] ?? 0), depth: depth + 1, isLedger: true });
          }
          walk(this.asList(n['children']));
        }
      }
    };
    walk(this.asList(val));
    return result;
  }
}
