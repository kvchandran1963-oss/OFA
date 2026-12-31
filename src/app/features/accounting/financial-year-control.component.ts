import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { WorkContextStore } from '../../core/context/work-context.store';
import { OfaApiService } from '../../core/services/ofa-api.service';
import { PageHeaderComponent } from '../../shared/ui/page-header.component';

@Component({
  selector: 'ofa-financial-year-control',
  standalone: true,
  imports: [CommonModule, FormsModule, PageHeaderComponent],
  template: `
    <ofa-page-header
      title="Financial Year Split, Continue & Delayed Opening Sync"
      subtitle="Choose Continue Without Split, Split Per Year, or Cutoff Date Split — with optional delayed post-audit Opening Balance & Stock Sync">
    </ofa-page-header>

    <div class="ofa-card explain-box">
      <div class="explain-col">
        <strong><i class="fa-solid fa-layer-group"></i> 3 Transition Options</strong>
        <ul>
          <li><strong>Continue Without Split:</strong> Continuous books and continuous invoice numbering across years.</li>
          <li><strong>Split Per Financial Year:</strong> Closes or starts new FY, resets bill numbers if enabled, and carries forward Assets/Liabilities/Equity, Net Profit &amp; Closing Stock.</li>
          <li><strong>Split By Cutoff Date + Delayed Sync:</strong> Start billing in new FY from any date with provisional books, finish previous-year audit later, and click <strong>Sync Opening Now</strong> when ready (or skip Opening Balances/Stock if not wanted).</li>
        </ul>
      </div>
    </div>

    <div class="grid-two">
      <form class="ofa-card form-stack" (ngSubmit)="startTransition()">
        <h3><i class="fa-solid fa-calendar-plus"></i> Start Next Financial Year / Split</h3>

        @if (msg()) { <div class="ok-msg">{{ msg() }}</div> }
        @if (err()) { <div class="err-msg">{{ err() }}</div> }

        <label>
          <span>Transition Mode</span>
          <select [(ngModel)]="form.splitMode" name="splitMode">
            <option [ngValue]="1">1. Continue Without Split (Single Continuous Books)</option>
            <option [ngValue]="2">2. Split Per Financial Year (Standard April-March)</option>
            <option [ngValue]="3">3. Split By Cutoff Date (Custom Date + Delayed Sync)</option>
          </select>
        </label>

        <div class="two-col">
          <label>
            <span>New FY Code *</span>
            <input [(ngModel)]="form.newCode" name="newCode" placeholder="e.g. 2027-28" required />
          </label>
          <label>
            <span>Invoice Year Prefix Code</span>
            <input [(ngModel)]="form.invoicePrefixCode" name="prefixCode" placeholder="e.g. 27-28" />
          </label>
        </div>

        <div class="two-col">
          <label>
            <span>Start Date</span>
            <input type="date" [(ngModel)]="form.startDate" name="startDate" required />
          </label>
          <label>
            <span>End Date</span>
            <input type="date" [(ngModel)]="form.endDate" name="endDate" required />
          </label>
        </div>

        @if (form.splitMode === 3) {
          <label>
            <span>Cutoff Date (Transactions from this date belong to new period)</span>
            <input type="date" [(ngModel)]="form.cutoffDate" name="cutoffDate" />
          </label>
        }

        @if (form.splitMode !== 1) {
          <div class="checks-stack">
            <label class="chk">
              <input type="checkbox" [(ngModel)]="form.deferOpeningSync" name="deferOpeningSync" />
              <span><strong>Defer Opening Sync (Provisional Start):</strong> Start new year now &amp; sync previous closing balances/stock later after audit</span>
            </label>
            <label class="chk">
              <input type="checkbox" [(ngModel)]="form.includeOpeningBalances" name="incBal" />
              <span>Carry Forward Ledger Opening Balances &amp; Net Profit/Loss</span>
            </label>
            <label class="chk">
              <input type="checkbox" [(ngModel)]="form.includeOpeningStock" name="incStk" />
              <span>Carry Forward Closing Stock (Batch &amp; Godown) as Opening Stock</span>
            </label>
            <label class="chk">
              <input type="checkbox" [(ngModel)]="form.resetDocumentNumbers" name="resetNum" />
              <span>Reset Invoice &amp; Voucher numbers back to 1 in the new Financial Year</span>
            </label>
            <label class="chk">
              <input type="checkbox" [(ngModel)]="form.lockPriorYear" name="lockPrev" />
              <span>Lock previous Financial Year against new entries</span>
            </label>
          </div>
        } @else {
          <label class="chk">
            <input type="checkbox" [(ngModel)]="form.resetDocumentNumbers" name="resetNumCont" />
            <span>Reset Invoice numbers per year (leave unticked for continuous numbering 101, 102...)</span>
          </label>
        }

        <button type="submit" class="ofa-btn ofa-btn-primary">Execute Financial Year Transition</button>
      </form>

      <section class="ofa-card">
        <h3><i class="fa-solid fa-rotate"></i> Financial Years &amp; Delayed Opening Sync</h3>
        <div class="sync-opts">
          <label class="chk"><input type="checkbox" [(ngModel)]="syncOpts.includeOpeningBalances" /> <span>Sync Balances</span></label>
          <label class="chk"><input type="checkbox" [(ngModel)]="syncOpts.includeOpeningStock" /> <span>Sync Stock</span></label>
          <label class="chk"><input type="checkbox" [(ngModel)]="syncOpts.lockPriorYear" /> <span>Lock Prior Year</span></label>
        </div>

        <table class="erp-table">
          <thead>
            <tr>
              <th>Code</th>
              <th>Period</th>
              <th>Mode</th>
              <th>Opening Sync</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            @for (fy of years(); track fy['id']) {
              <tr>
                <td>
                  <strong>{{ fy['code'] }}</strong>
                  @if (fy['isCurrent']) { <span class="badge-curr">CURRENT</span> }
                  @if (fy['isClosed']) { <span class="badge-lock">LOCKED</span> }
                </td>
                <td>{{ fy['startDate'] }} to {{ fy['endDate'] }}</td>
                <td>{{ modeLabel(+$any(fy)['splitMode']) }}</td>
                <td>
                  <span class="sync-pill" [class.pending]="+$any(fy)['openingSyncStatus'] === 1" [class.done]="+$any(fy)['openingSyncStatus'] === 2">
                    {{ syncLabel(+$any(fy)['openingSyncStatus']) }}
                  </span>
                </td>
                <td>
                  @if (fy['previousFinancialYearId']) {
                    <button type="button" class="ofa-btn ofa-btn-outline" (click)="syncNow(+$any(fy)['id'])">
                      <i class="fa-solid fa-arrows-rotate"></i> Sync Opening Now
                    </button>
                  }
                </td>
              </tr>
            }
          </tbody>
        </table>
      </section>
    </div>
  `,
  styles: [`
    .explain-box { margin-bottom: 1rem; border-left: 4px solid var(--ofa-primary); }
    .explain-box ul { margin: 0.4rem 0 0; padding-left: 1.25rem; font-size: 0.85rem; color: var(--ofa-muted); }
    .grid-two { display: grid; grid-template-columns: 1fr 1fr; gap: 1rem; align-items: start; }
    .form-stack { display: flex; flex-direction: column; gap: 0.75rem; }
    .two-col { display: grid; grid-template-columns: 1fr 1fr; gap: 0.65rem; }
    label { display: flex; flex-direction: column; gap: 0.25rem; font-size: 0.82rem; font-weight: 600; }
    input, select { padding: 0.42rem 0.6rem; border: 1px solid var(--ofa-border); border-radius: 7px; }
    .checks-stack { display: flex; flex-direction: column; gap: 0.45rem; padding: 0.5rem 0; }
    .chk { flex-direction: row; align-items: center; gap: 0.45rem; font-weight: 500; cursor: pointer; }
    .sync-opts { display: flex; gap: 1rem; flex-wrap: wrap; margin-bottom: 0.65rem; }
    .ok-msg { color: #166534; background: #dcfce7; padding: 0.45rem 0.65rem; border-radius: 7px; font-size: 0.85rem; }
    .err-msg { color: #991b1b; background: #fee2e2; padding: 0.45rem 0.65rem; border-radius: 7px; font-size: 0.85rem; }
    .erp-table { width: 100%; border-collapse: collapse; font-size: 0.84rem; }
    .erp-table th, .erp-table td { padding: 0.5rem; border-bottom: 1px solid var(--ofa-border); text-align: left; }
    .badge-curr { font-size: 0.7rem; background: #dbeafe; color: #1d4ed8; padding: 0.1rem 0.35rem; border-radius: 999px; margin-left: 0.3rem; }
    .badge-lock { font-size: 0.7rem; background: #fee2e2; color: #b91c1c; padding: 0.1rem 0.35rem; border-radius: 999px; margin-left: 0.3rem; }
    .sync-pill { font-size: 0.74rem; padding: 0.12rem 0.45rem; border-radius: 999px; background: #f1f5f9; }
    .sync-pill.pending { background: #fef3c7; color: #b45309; font-weight: 600; }
    .sync-pill.done { background: #dcfce7; color: #166534; font-weight: 600; }
    @media (max-width: 960px) { .grid-two, .two-col { grid-template-columns: 1fr; } }
  `]
})
export class FinancialYearControlComponent implements OnInit {
  private readonly api = inject(OfaApiService);
  readonly context = inject(WorkContextStore);

  readonly years = signal<Record<string, unknown>[]>([]);
  readonly msg = signal('');
  readonly err = signal('');

  form = {
    splitMode: 2,
    newCode: '2027-28',
    invoicePrefixCode: '27-28',
    startDate: '2027-04-01',
    endDate: '2028-03-31',
    cutoffDate: '2027-04-01',
    deferOpeningSync: true,
    includeOpeningBalances: true,
    includeOpeningStock: true,
    resetDocumentNumbers: true,
    lockPriorYear: false
  };

  syncOpts = {
    includeOpeningBalances: true,
    includeOpeningStock: true,
    lockPriorYear: false
  };

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.api.getFinancialYears().subscribe(res => {
      if (res.success && res.data) this.years.set(res.data as Record<string, unknown>[]);
    });
  }

  startTransition(): void {
    this.msg.set('');
    this.err.set('');
    this.api.transitionFinancialYear(this.form).subscribe({
      next: res => {
        if (res.success) {
          this.msg.set('Financial Year created cleanly.');
          this.load();
        }
      },
      error: e => {
        this.err.set(e?.error?.message ?? 'Failed to transition Financial Year.');
      }
    });
  }

  syncNow(id: number): void {
    this.msg.set('');
    this.err.set('');
    this.api.syncFinancialYearOpening(id, this.syncOpts).subscribe({
      next: res => {
        if (res.success && res.data) {
          this.msg.set(`Synced ${res.data['ledgersSyncedCount']} ledgers & ${res.data['stockBatchesSyncedCount']} stock batches (Net Profit: ₹${res.data['netProfitTransferred']}).`);
          this.load();
        }
      },
      error: e => {
        this.err.set(e?.error?.message ?? 'Sync failed.');
      }
    });
  }

  modeLabel(m: number): string {
    return m === 1 ? 'Continue Without Split' : m === 3 ? 'Split By Cutoff Date' : 'Split Per FY';
  }

  syncLabel(s: number): string {
    if (s === 1) return 'Pending Delayed Sync';
    if (s === 2) return 'Synced';
    if (s === 3) return 'Skipped by Setting';
    return 'Not Required';
  }
}
