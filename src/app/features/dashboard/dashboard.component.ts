import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SessionStore } from '../../core/auth/session.store';
import { WorkContextStore } from '../../core/context/work-context.store';
import { OfaApiService } from '../../core/services/ofa-api.service';
import { PageHeaderComponent } from '../../shared/ui/page-header.component';

@Component({
  selector: 'ofa-dashboard',
  standalone: true,
  imports: [CommonModule, RouterLink, PageHeaderComponent],
  template: `
    <ofa-page-header
      title="ERP Control Center"
      subtitle="Live Sales, Cash &amp; Bank Balances, Stock/Expiry Alerts &amp; Multi-Branch Quick Actions">
      <div class="hdr-btns">
        <a routerLink="/bill/pos" class="ofa-btn ofa-btn-primary"><i class="fa-solid fa-cash-register"></i> Fast POS Counter</a>
        <a routerLink="/bill/sales/new" class="ofa-btn ofa-btn-outline"><i class="fa-solid fa-file-invoice"></i> + New Sales</a>
        <button type="button" class="ofa-btn ofa-btn-outline" (click)="loadSummary()"><i class="fa-solid fa-rotate"></i> Refresh</button>
      </div>
    </ofa-page-header>

    @if (summary(); as s) {
      <div class="kpi-grid">
        <div class="ofa-card kpi">
          <span class="kpi-lbl">Today Sales ({{ s['todaySalesCount'] }} bills)</span>
          <strong class="kpi-val primary">₹{{ s['todaySalesTotal'] | number:'1.2-2' }}</strong>
          <small>Month Total: ₹{{ s['monthSalesTotal'] | number:'1.2-2' }}</small>
        </div>
        <div class="ofa-card kpi">
          <span class="kpi-lbl">Cash vs Bank Balance</span>
          <strong class="kpi-val ok">Cash: ₹{{ s['cashBalance'] | number:'1.2-2' }}</strong>
          <small>Bank: ₹{{ s['bankBalance'] | number:'1.2-2' }}</small>
        </div>
        <div class="ofa-card kpi">
          <span class="kpi-lbl">Today Cashflow &amp; Purchases</span>
          <strong class="kpi-val">Rec: ₹{{ s['todayReceiptsTotal'] | number:'1.2-2' }}</strong>
          <small>Pay: ₹{{ s['todayPaymentsTotal'] | number:'1.2-2' }} · Pur: ₹{{ s['todayPurchasesTotal'] | number:'1.2-2' }}</small>
        </div>
        <div class="ofa-card kpi">
          <span class="kpi-lbl">Receivables &amp; Payables</span>
          <strong class="kpi-val">Dr: ₹{{ s['receivablesOutstanding'] | number:'1.2-2' }}</strong>
          <small>Cr Payable: ₹{{ s['payablesOutstanding'] | number:'1.2-2' }}</small>
        </div>
        <div class="ofa-card kpi" [class.alert-card]="s['lowStockItemsCount'] > 0 || s['expiringBatchesCount'] > 0">
          <span class="kpi-lbl">Stock &amp; Expiry Alerts</span>
          <strong class="kpi-val warn">{{ s['lowStockItemsCount'] }} Low Stock</strong>
          <small>{{ s['expiringBatchesCount'] }} Batches Expiring (&le;30d) · {{ s['pendingApprovalsCount'] }} Approvals</small>
        </div>
      </div>

      <div class="grid-3">
        <div class="ofa-card">
          <h3><i class="fa-solid fa-triangle-exclamation"></i> Low Stock Alerts</h3>
          <table class="erp-table">
            <thead><tr><th>Item</th><th class="num">Avail</th><th class="num">Min</th></tr></thead>
            <tbody>
              @for (a of asList(s['lowStockAlerts']); track a['itemId']) {
                <tr>
                  <td><strong>{{ a['itemName'] }}</strong><br><small>{{ a['itemCode'] }}</small></td>
                  <td class="num danger-txt">{{ a['availableQuantity'] }}</td>
                  <td class="num">{{ a['reorderLevel'] }}</td>
                </tr>
              }
              @if (asList(s['lowStockAlerts']).length === 0) {
                <tr><td colspan="3" class="empty-txt">All tracked items are above reorder level.</td></tr>
              }
            </tbody>
          </table>
        </div>

        <div class="ofa-card">
          <h3><i class="fa-solid fa-hourglass-half"></i> Near-Expiry Batches (&le;30 Days)</h3>
          <table class="erp-table">
            <thead><tr><th>Item &amp; Batch</th><th>Expiry</th><th class="num">Qty</th></tr></thead>
            <tbody>
              @for (b of asList(s['expiringBatches']); track b['batchNo'] + '_' + b['itemId']) {
                <tr>
                  <td><strong>{{ b['itemName'] }}</strong><br><small>Batch: {{ b['batchNo'] }}</small></td>
                  <td>{{ b['expiryDate'] }}</td>
                  <td class="num">{{ b['availableQuantity'] }}</td>
                </tr>
              }
              @if (asList(s['expiringBatches']).length === 0) {
                <tr><td colspan="3" class="empty-txt">No batches expiring within 30 days.</td></tr>
              }
            </tbody>
          </table>
        </div>

        <div class="ofa-card">
          <h3><i class="fa-solid fa-receipt"></i> Recent Sales Invoices</h3>
          <table class="erp-table">
            <thead><tr><th>Invoice</th><th>Customer</th><th class="num">Total (₹)</th></tr></thead>
            <tbody>
              @for (inv of asList(s['recentSales']); track inv['id']) {
                <tr>
                  <td><a [routerLink]="['/bill/sales', inv['id']]"><strong>{{ inv['invoiceNumber'] }}</strong></a><br><small>{{ inv['invoiceDate'] }}</small></td>
                  <td>{{ inv['customerName'] }}</td>
                  <td class="num"><strong>{{ inv['grandTotal'] | number:'1.2-2' }}</strong></td>
                </tr>
              }
              @if (asList(s['recentSales']).length === 0) {
                <tr><td colspan="3" class="empty-txt">No invoices recorded yet.</td></tr>
              }
            </tbody>
          </table>
        </div>
      </div>
    }

    <div class="grid">
      <div class="ofa-card">
        <h3>Workspace Context</h3>
        <p>Tenant: <strong>{{ session.tenantKey() }}</strong></p>
        <p>Active Branch: <strong>{{ workContext.activeBranch().name }}</strong></p>
        <p><a routerLink="/gen/approval-settings">Approval Queue</a> · <a routerLink="/gen/print-designer">Print &amp; Barcode Studio</a></p>
      </div>

      <div class="ofa-card">
        <h3>Accounting &amp; Tax Shortcuts</h3>
        <ul>
          <li><a routerLink="/acc/reports">Trial Balance, P&amp;L &amp; Balance Sheet</a></li>
          <li><a routerLink="/acc/brs-profit">Bank Reconciliation (BRS) &amp; Item Profit</a></li>
          <li><a routerLink="/gst">E-Invoice, GSTR-1 &amp; GSTR-2B Matching</a></li>
        </ul>
      </div>

      <div class="ofa-card">
        <h3>Fast Operations</h3>
        <ul>
          <li><a routerLink="/bill/pos">Fast POS Touch &amp; Scan Counter</a></li>
          <li><a routerLink="/bill/tokens">6-Floor Supermarket Token Billing</a></li>
          <li><a routerLink="/bill/purchases">Purchases &amp; Multi-Item Barcodes</a></li>
        </ul>
      </div>
    </div>
  `,
  styles: [`
    .hdr-btns { display: flex; gap: 0.5rem; flex-wrap: wrap; }
    .kpi-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(210px, 1fr)); gap: 0.85rem; margin-bottom: 1rem; }
    .kpi { display: flex; flex-direction: column; gap: 0.2rem; }
    .kpi-lbl { font-size: 0.78rem; color: var(--ofa-muted); font-weight: 600; text-transform: uppercase; }
    .kpi-val { font-size: 1.25rem; }
    .kpi-val.primary { color: var(--ofa-primary); }
    .kpi-val.ok { color: #16a34a; }
    .kpi-val.warn { color: #b45309; }
    .alert-card { border-left: 4px solid #f59e0b; }
    .grid-3 { display: grid; grid-template-columns: repeat(auto-fit, minmax(290px, 1fr)); gap: 1rem; margin-bottom: 1rem; }
    .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 1rem; }
    h3 { margin-top: 0; font-size: 0.96rem; display: flex; align-items: center; gap: 0.4rem; }
    ul { padding-left: 1.15rem; margin: 0.4rem 0 0; line-height: 1.7; }
    .erp-table { width: 100%; border-collapse: collapse; font-size: 0.83rem; }
    .erp-table th, .erp-table td { padding: 0.38rem 0.45rem; border-bottom: 1px solid var(--ofa-border); text-align: left; }
    .erp-table th.num, .erp-table td.num { text-align: right; }
    .danger-txt { color: #dc2626; font-weight: 700; }
    .empty-txt { text-align: center; color: var(--ofa-muted); padding: 0.85rem; }
  `]
})
export class DashboardComponent implements OnInit {
  readonly session = inject(SessionStore);
  readonly workContext = inject(WorkContextStore);
  private readonly api = inject(OfaApiService);

  readonly summary = signal<Record<string, any> | null>(null);

  ngOnInit(): void {
    this.loadSummary();
  }

  loadSummary(): void {
    this.api.getDashboardSummary(this.workContext.branchId()).subscribe(res => {
      if (res.success && res.data) this.summary.set(res.data);
    });
  }

  asList(val: unknown): Record<string, any>[] {
    return Array.isArray(val) ? (val as Record<string, any>[]) : [];
  }
}
