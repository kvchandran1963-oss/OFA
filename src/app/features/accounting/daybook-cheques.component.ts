import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MasterCacheStore } from '../../core/cache/master-cache.store';
import { WorkContextStore } from '../../core/context/work-context.store';
import { OfaApiService } from '../../core/services/ofa-api.service';
import { ErpAutocompleteComponent } from '../../shared/ui/erp-autocomplete.component';
import { PageHeaderComponent } from '../../shared/ui/page-header.component';

@Component({
  selector: 'ofa-daybook-cheques',
  standalone: true,
  imports: [CommonModule, FormsModule, PageHeaderComponent, ErpAutocompleteComponent],
  template: `
    <ofa-page-header
      title="Daybook, Cash/Bank Book & Cheque Register"
      subtitle="Chronological double-entry Daybook, Cash/Bank running balances, and Post-Dated Cheque Clearing / Bounce Reversals">
    </ofa-page-header>

    <div class="tab-bar">
      <button type="button" [class.active]="tab() === 'daybook'" (click)="tab.set('daybook'); loadDaybook()">Daybook</button>
      <button type="button" [class.active]="tab() === 'cashbank'" (click)="tab.set('cashbank'); loadCashBank()">Cash &amp; Bank Book</button>
      <button type="button" [class.active]="tab() === 'cheques'" (click)="tab.set('cheques'); loadCheques()">Cheque Register</button>
    </div>

    @if (tab() === 'daybook') {
      <div class="ofa-card filter-row">
        <input type="date" [(ngModel)]="fromDate" />
        <input type="date" [(ngModel)]="toDate" />
        <select [(ngModel)]="sourceFilter">
          <option value="">All Sources</option>
          <option value="Sales">Sales</option>
          <option value="Purchase">Purchase</option>
          <option value="Voucher">Voucher</option>
          <option value="ChequeClear">Cheque Clear</option>
          <option value="ChequeBounce">Cheque Bounce</option>
        </select>
        <button type="button" class="ofa-btn ofa-btn-primary" (click)="loadDaybook()">Load Daybook</button>
      </div>

      @if (daybook(); as dbk) {
        <div class="ofa-card">
          <div class="sum-strip">
            <span>Total Debit: <strong>₹{{ $any(dbk)['totalDebit'] | number:'1.2-2' }}</strong></span>
            <span>Total Credit: <strong>₹{{ $any(dbk)['totalCredit'] | number:'1.2-2' }}</strong></span>
          </div>
          <table class="erp-table">
            <thead>
              <tr><th>Date</th><th>Source</th><th>Doc #</th><th>Ledger</th><th>Narration</th><th class="num">Debit</th><th class="num">Credit</th></tr>
            </thead>
            <tbody>
              @for (e of $any(dbk['entries']); track e['id']) {
                <tr>
                  <td>{{ e['postingDate'] }}</td>
                  <td>{{ e['sourceType'] }}</td>
                  <td><strong>{{ e['documentNumber'] }}</strong></td>
                  <td>{{ e['ledgerName'] }}</td>
                  <td>{{ e['narration'] || '-' }}</td>
                  <td class="num">{{ e['debitAmount'] | number:'1.2-2' }}</td>
                  <td class="num">{{ e['creditAmount'] | number:'1.2-2' }}</td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      }
    }

    @if (tab() === 'cashbank') {
      <div class="ofa-card filter-row">
        <input type="date" [(ngModel)]="fromDate" />
        <input type="date" [(ngModel)]="toDate" />
        <button type="button" class="ofa-btn ofa-btn-primary" (click)="loadCashBank()">Refresh Balances</button>
      </div>

      @if (cashBank(); as cb) {
        <div class="ofa-card">
          <p>Total Cash &amp; Bank Net Position: <strong>₹{{ $any(cb)['totalCashAndBankClosing'] | number:'1.2-2' }}</strong></p>
          <table class="erp-table">
            <thead>
              <tr><th>Code</th><th>Cash / Bank Account</th><th class="num">Opening</th><th class="num">Inflow (Dr)</th><th class="num">Outflow (Cr)</th><th class="num">Closing</th></tr>
            </thead>
            <tbody>
              @for (a of $any(cb['accounts']); track a['ledgerId']) {
                <tr>
                  <td><code>{{ a['ledgerCode'] }}</code></td>
                  <td><strong>{{ a['ledgerName'] }}</strong></td>
                  <td class="num">{{ a['openingBalance'] | number:'1.2-2' }} {{ a['openingType'] }}</td>
                  <td class="num">{{ a['totalInflowDebit'] | number:'1.2-2' }}</td>
                  <td class="num">{{ a['totalOutflowCredit'] | number:'1.2-2' }}</td>
                  <td class="num"><strong>{{ a['closingBalance'] | number:'1.2-2' }} {{ a['closingType'] }}</strong></td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      }
    }

    @if (tab() === 'cheques') {
      <form class="ofa-card form-grid" (ngSubmit)="recordCheque()">
        <select [(ngModel)]="chq.direction" name="dir">
          <option [ngValue]="1">Received Cheque (Customer)</option>
          <option [ngValue]="2">Issued Cheque (Supplier)</option>
        </select>
        <input [(ngModel)]="chq.chequeNumber" name="cnum" placeholder="Cheque #" required />
        <input type="date" [(ngModel)]="chq.chequeDate" name="cdate" required />
        <ofa-erp-autocomplete [(ngModel)]="chq.bankLedgerId" name="bank" [items]="cache.ledgers()" subKey="code" [required]="true" placeholder="Bank Ledger (Autocomplete)..."></ofa-erp-autocomplete>
        <ofa-erp-autocomplete [(ngModel)]="chq.partyLedgerId" name="party" [items]="cache.ledgers()" subKey="code" [required]="true" placeholder="Party Ledger (Autocomplete)..."></ofa-erp-autocomplete>
        <input type="number" step="0.01" [(ngModel)]="chq.amount" name="amt" placeholder="Amount" required />
        <button type="submit" class="ofa-btn ofa-btn-primary">+ Record Cheque</button>
      </form>

      <div class="ofa-card">
        <table class="erp-table">
          <thead>
            <tr><th>Cheque #</th><th>Date</th><th>Direction</th><th class="num">Amount</th><th>Status</th><th>Actions</th></tr>
          </thead>
          <tbody>
            @for (c of cheques(); track c['id']) {
              <tr>
                <td><strong>{{ c['chequeNumber'] }}</strong></td>
                <td>{{ c['chequeDate'] }}</td>
                <td>{{ +$any(c)['direction'] === 1 ? 'Received' : 'Issued' }}</td>
                <td class="num">₹{{ $any(c)['amount'] | number:'1.2-2' }}</td>
                <td>{{ statusName(+$any(c)['status']) }}</td>
                <td class="actions-row">
                  @if (+$any(c)['status'] === 1) {
                    <button type="button" class="ofa-btn ofa-btn-outline" (click)="clearCheque(+$any(c)['id'])">Clear</button>
                  }
                  @if (+$any(c)['status'] !== 3) {
                    <button type="button" class="ofa-btn ofa-btn-outline" (click)="bounceCheque(+$any(c)['id'])">Bounce</button>
                  }
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    }
  `,
  styles: [`
    .tab-bar { display: flex; gap: 0.5rem; margin-bottom: 1rem; }
    .tab-bar button { padding: 0.45rem 0.9rem; border: 1px solid var(--ofa-border); border-radius: 8px; background: var(--ofa-surface); cursor: pointer; font-weight: 600; }
    .tab-bar button.active { background: var(--ofa-primary); color: #fff; border-color: var(--ofa-primary); }
    .filter-row { display: flex; gap: 0.6rem; flex-wrap: wrap; margin-bottom: 1rem; align-items: center; }
    .form-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(165px, 1fr)); gap: 0.6rem; margin-bottom: 1rem; }
    input, select { padding: 0.4rem 0.6rem; border: 1px solid var(--ofa-border); border-radius: 7px; }
    .sum-strip { display: flex; gap: 1.5rem; margin-bottom: 0.65rem; }
    .erp-table { width: 100%; border-collapse: collapse; font-size: 0.85rem; }
    .erp-table th, .erp-table td { padding: 0.5rem; border-bottom: 1px solid var(--ofa-border); text-align: left; }
    .erp-table th.num, .erp-table td.num { text-align: right; }
    .actions-row { display: flex; gap: 0.4rem; }
  `]
})
export class DaybookChequesComponent implements OnInit {
  private readonly api = inject(OfaApiService);
  private readonly context = inject(WorkContextStore);
  readonly cache = inject(MasterCacheStore);

  readonly tab = signal<'daybook' | 'cashbank' | 'cheques'>('daybook');
  readonly daybook = signal<Record<string, unknown> | null>(null);
  readonly cashBank = signal<Record<string, unknown> | null>(null);
  readonly cheques = signal<Record<string, unknown>[]>([]);

  fromDate = new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().slice(0, 10);
  toDate = new Date().toISOString().slice(0, 10);
  sourceFilter = '';

  chq = {
    branchId: 1,
    financialYearId: 1,
    direction: 1,
    chequeNumber: '',
    chequeDate: new Date().toISOString().slice(0, 10),
    drawerBankName: '',
    bankLedgerId: 0,
    partyLedgerId: 0,
    amount: 0,
    remarks: ''
  };

  ngOnInit(): void {
    this.loadDaybook();
  }

  loadDaybook(): void {
    this.api.getDaybook(this.fromDate, this.toDate, this.context.branchId(), this.sourceFilter || undefined).subscribe(res => {
      if (res.success && res.data) this.daybook.set(res.data);
    });
  }

  loadCashBank(): void {
    this.api.getCashBankBook(this.fromDate, this.toDate, this.context.branchId()).subscribe(res => {
      if (res.success && res.data) this.cashBank.set(res.data);
    });
  }

  loadCheques(): void {
    this.api.getCheques(this.context.branchId()).subscribe(res => {
      if (res.success && res.data) this.cheques.set(res.data as Record<string, unknown>[]);
    });
  }

  recordCheque(): void {
    this.chq.branchId = this.context.branchId() ?? 1;
    this.api.recordCheque(this.chq).subscribe(res => {
      if (res.success) {
        this.chq.chequeNumber = '';
        this.chq.amount = 0;
        this.loadCheques();
      }
    });
  }

  clearCheque(id: number): void {
    this.api.clearCheque(id, new Date().toISOString().slice(0, 10)).subscribe(() => this.loadCheques());
  }

  bounceCheque(id: number): void {
    this.api.bounceCheque(id, new Date().toISOString().slice(0, 10), 'Returned unpaid').subscribe(() => this.loadCheques());
  }

  statusName(s: number): string {
    return s === 1 ? 'Pending' : s === 2 ? 'Cleared' : s === 3 ? 'Bounced' : 'Cancelled';
  }
}
