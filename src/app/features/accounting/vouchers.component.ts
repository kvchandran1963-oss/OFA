import { CommonModule } from '@angular/common';
import { Component, OnInit, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { MasterCacheStore } from '../../core/cache/master-cache.store';
import { WorkContextStore } from '../../core/context/work-context.store';
import { ExcelExchangeService } from '../../core/services/excel-exchange.service';
import { OfaApiService } from '../../core/services/ofa-api.service';
import { SettingsStore } from '../../core/settings/settings.store';
import { ErpAutocompleteComponent } from '../../shared/ui/erp-autocomplete.component';
import { ExcelImportModalComponent } from '../../shared/ui/excel-import-modal.component';
import { PagerComponent } from '../../shared/ui/pager.component';

interface JournalLine {
  ledgerId: number;
  costCentreId: number | null;
  debitAmount: number;
  creditAmount: number;
  lineNarration: string;
}

@Component({
  selector: 'ofa-vouchers',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, ErpAutocompleteComponent, ExcelImportModalComponent, PagerComponent],
  template: `
    @if (mode() === 'list') {
      <div class="tx-page">
        <div class="tx-top-bar">
          <div class="tx-head-left">
            <div class="tx-icon-badge"><i class="fa-solid fa-receipt"></i></div>
            <div class="tx-top-title">
              <small>Accounting &gt; Vouchers &amp; Settlement</small>
              <h2>Accounting Vouchers Register</h2>
            </div>
          </div>
          <div class="tx-top-actions">
            <button type="button" class="ofa-btn ofa-btn-outline" (click)="showImportModal.set(true)">
              <i class="fa-solid fa-file-import"></i> Import Excel
            </button>
            <button type="button" class="ofa-btn ofa-btn-outline" (click)="excel.exportWholeDataset('vouchers')">
              <i class="fa-solid fa-file-excel" style="color:#15803d;"></i> Export Excel
            </button>
            <button type="button" class="ofa-btn ofa-btn-outline" (click)="load()">
              <i class="fa-solid fa-rotate"></i> Refresh
            </button>
            <a routerLink="/acc/vouchers/new" class="ofa-btn ofa-btn-primary">
              <i class="fa-solid fa-plus"></i> New Accounting Voucher
            </a>
          </div>
        </div>

        <ofa-excel-import-modal
          kind="vouchers"
          [open]="showImportModal()"
          (closed)="showImportModal.set(false)"
          (imported)="load()">
        </ofa-excel-import-modal>

        <div class="ofa-card">
          <div class="tx-list-toolbar">
            <div class="tx-list-filters">
              <input type="search" [(ngModel)]="listSearch" placeholder="Search Voucher #, Ref #, Narration..." style="min-width:240px;" />
              <select [(ngModel)]="typeFilter">
                <option value="">All Voucher Types</option>
                <option value="2">Receipt</option>
                <option value="1">Payment</option>
                <option value="3">Journal</option>
                <option value="4">Contra</option>
                <option value="5">Debit Note</option>
                <option value="6">Credit Note</option>
              </select>
            </div>
            <span class="ofa-badge">{{ filteredVouchers().length }} Vouchers</span>
          </div>

          <div style="overflow-x:auto;">
            <table class="erp-table">
              <thead><tr><th>Voucher #</th><th>Type</th><th>Date</th><th>Ref #</th><th>Narration</th><th class="num">Amount (₹)</th><th>Status</th></tr></thead>
              <tbody>
                @for (v of filteredVouchers(); track v['id']) {
                  <tr>
                    <td><strong>{{ v['voucherNumber'] }}</strong></td>
                    <td><span class="ofa-badge">{{ typeLabel(+$any(v)['voucherType']) }}</span></td>
                    <td>{{ v['voucherDate'] }}</td>
                    <td>{{ v['referenceNumber'] || v['chequeNumber'] || '-' }}</td>
                    <td>{{ v['narration'] || '-' }}</td>
                    <td class="num"><strong>₹{{ $any(v)['totalAmount'] | number:'1.2-2' }}</strong></td>
                    <td>{{ v['isPosted'] ? 'Posted' : 'Pending Approval' }}</td>
                  </tr>
                } @empty {
                  <tr><td colspan="7" style="text-align:center;color:var(--ofa-muted);padding:1.8rem;">No accounting vouchers recorded yet.</td></tr>
                }
              </tbody>
            </table>
          </div>
          <ofa-pager
            [totalCount]="totalVouchers()"
            [page]="vPage()"
            [pageSize]="vPageSize()"
            (pageChange)="goToVPage($event)"
            (pageSizeChange)="onVPageSizeChange($event)">
          </ofa-pager>
        </div>
      </div>
    } @else {
      <div class="tx-page">
        <div class="tx-top-bar">
          <div class="tx-head-left">
            <div class="tx-icon-badge"><i class="fa-solid fa-receipt"></i></div>
            <div class="tx-top-title">
              <small>Accounting &gt; Vouchers &gt; Create New</small>
              <h2>New Accounting Voucher (Receipt / Payment / Journal)</h2>
            </div>
          </div>
          <div class="tx-top-actions">
            @if (entryMode() === 'journal') {
              <span class="ofa-badge">Dr: ₹{{ journalTotals().dr | number:'1.2-2' }} | Cr: ₹{{ journalTotals().cr | number:'1.2-2' }}</span>
            } @else {
              <span class="ofa-badge">Amount: ₹{{ quickAmount | number:'1.2-2' }} · Allocated: ₹{{ allocatedTotal() | number:'1.2-2' }}</span>
            }
            <a routerLink="/acc/vouchers" class="ofa-btn ofa-btn-outline"><i class="fa-solid fa-arrow-left"></i> Vouchers List</a>
            <button type="button" class="ofa-btn ofa-btn-primary tx-cta-save" (click)="saveVoucher()">
              <i class="fa-solid fa-floppy-disk"></i> Save Voucher
            </button>
          </div>
        </div>

        @if (errMsg()) { <div class="err-box"><i class="fa-solid fa-circle-exclamation"></i> {{ errMsg() }}</div> }
        @if (okMsg()) { <div class="ok-box"><i class="fa-solid fa-circle-check"></i> {{ okMsg() }}</div> }

        <div class="tx-accordion" [class.collapsed]="!headerExpanded()">
          <button type="button" class="tx-acc-bar" (click)="headerExpanded.set(!headerExpanded())">
            <div class="tx-acc-left">
              <span class="tx-acc-title"><i class="fa-solid fa-sliders"></i> Voucher Type, Date &amp; Series</span>
              <div class="tx-acc-chips">
                <span class="tx-chip">{{ typeLabel(voucherType) }}</span>
                <span class="tx-chip">Date: {{ voucherDate }}</span>
                <span class="tx-chip">Amount: ₹{{ (entryMode() === 'party' ? quickAmount : journalTotals().dr) | number:'1.2-2' }}</span>
              </div>
            </div>
            <span class="tx-acc-toggle">{{ headerExpanded() ? 'Collapse' : 'Expand' }} <i class="fa-solid" [class.fa-chevron-up]="headerExpanded()" [class.fa-chevron-down]="!headerExpanded()"></i></span>
          </button>

          @if (headerExpanded()) {
            <div class="tx-acc-body">
              @if (settings.getBool('accounting.journalAndContraEnabled')) {
                <div class="ofa-tab-underline" style="margin-bottom:0.65rem;">
                  <button type="button" [class.active]="entryMode() === 'party'" (click)="entryMode.set('party')">1. Receipt / Payment + Bill Ageing</button>
                  <button type="button" [class.active]="entryMode() === 'journal'" (click)="entryMode.set('journal')">2. Multi-Line Double-Entry (Journal / Contra / Notes)</button>
                </div>
              }
              <div class="tx-grid">
                <div class="ofa-field tx-c3">
                  <label class="ofa-field-req">Voucher Type</label>
                  <select [(ngModel)]="voucherType" (ngModelChange)="onVoucherTypeChanged($event)">
                    <option [ngValue]="2">Receipt Voucher (F6)</option>
                    <option [ngValue]="1">Payment Voucher (F5)</option>
                    @if (settings.getBool('accounting.journalAndContraEnabled')) {
                      <option [ngValue]="3">Journal Voucher (F7)</option>
                      <option [ngValue]="4">Contra Voucher (F4)</option>
                      <option [ngValue]="5">Debit Note</option>
                      <option [ngValue]="6">Credit Note</option>
                    }
                  </select>
                </div>
                <div class="ofa-field tx-c2">
                  <label class="ofa-field-req">Voucher Date</label>
                  <input type="date" class="tx-date-in" [(ngModel)]="voucherDate" required />
                </div>
                @if (settings.getBool('documents.billTypesEnabled')) {
                  <div class="ofa-field tx-c3">
                    <label>Bill Type Series</label>
                    <select [(ngModel)]="documentTypeId">
                      @for (dt of matchingDocTypes(); track dt['id']) { <option [ngValue]="dt['id']">{{ dt['name'] }} ({{ dt['prefix'] }})</option> }
                      @if (matchingDocTypes().length === 0) { <option [ngValue]="3">Default Voucher Series</option> }
                    </select>
                  </div>
                }
                <div class="ofa-field tx-c2"><label>Reference #</label><input [(ngModel)]="referenceNumber" placeholder="Ref / Slip #" /></div>
                @if (settings.getBool('accounting.bankAccountingEnabled')) {
                  <div class="ofa-field tx-c2"><label>Cheque / UTR #</label><input [(ngModel)]="chequeNumber" placeholder="UTR / Cheque #" /></div>
                }
                <div class="ofa-field tx-c12"><label>Narration</label><input [(ngModel)]="narration" placeholder="Being..." /></div>
              </div>
            </div>
          }
        </div>

        @if (entryMode() === 'party') {
          <div class="party-split" [style.gridTemplateColumns]="(settings.getBool('accounting.billByBillAgeingEnabled') && settings.getBool('accounting.ageingAdjustmentEnabled')) ? null : 'minmax(0, 620px)'">
            <div class="ofa-card">
              <div class="tx-grid">
                <div class="ofa-field tx-c12">
                  <label>Cash / Bank Account</label>
                  <ofa-erp-autocomplete
                    [(ngModel)]="cashBankLedgerId"
                    [items]="cashBankLedgers()"
                    [searchKeys]="['name', 'code']"
                    subKey="code"
                    placeholder="Select Cash / Bank Ledger..."></ofa-erp-autocomplete>
                </div>
                <div class="ofa-field tx-c12">
                  <label class="ofa-field-req">{{ voucherType === 1 ? 'To Account (Supplier / Party)' : 'From Account (Customer / Party)' }}</label>
                  <ofa-erp-autocomplete
                    [(ngModel)]="partyLedgerId"
                    [items]="cache.ledgers()"
                    [searchKeys]="['name', 'code', 'phone']"
                    subKey="code"
                    placeholder="Type party ledger name or code..."
                    (ngModelChange)="onPartyLedgerPicked($event)"></ofa-erp-autocomplete>
                </div>
                <div class="ofa-field tx-c6">
                  <label class="ofa-field-req">Amount (₹)</label>
                  <input type="number" step="0.01" min="0.01" [(ngModel)]="quickAmount" (ngModelChange)="onQuickAmountChanged()" />
                </div>
                @if (settings.getBool('partners.salesmanTrackingEnabled')) {
                  <div class="ofa-field tx-c6">
                    <label>Salesman / Collector</label>
                    <select [(ngModel)]="salesmanId">
                      <option [ngValue]="null">None / Direct</option>
                      @for (a of agents(); track a['id']) { <option [ngValue]="a['id']">{{ a['name'] }}</option> }
                    </select>
                  </div>
                }
                @if (settings.getBool('accounting.billByBillAgeingEnabled') && settings.getBool('accounting.ageingAdjustmentEnabled')) {
                  <div class="ofa-field tx-c12">
                    <label class="tx-check-box">
                      <input type="checkbox" [(ngModel)]="autoAgeing" (ngModelChange)="applyAutoAgeing()" /> Auto Ageing (FIFO Oldest Bills)
                    </label>
                  </div>
                }
              </div>
            </div>

            @if (settings.getBool('accounting.billByBillAgeingEnabled') && settings.getBool('accounting.ageingAdjustmentEnabled')) {
              <div class="ofa-card">
              <div class="age-summary">
                <div><span>Total Pending</span><strong>₹{{ totalPending() | number:'1.2-2' }}</strong></div>
                <div><span>Allocated Now</span><strong>₹{{ allocatedTotal() | number:'1.2-2' }}</strong></div>
                <div><span>Remaining After Pay</span><strong>₹{{ Math.max(0, totalPending() - allocatedTotal()) | number:'1.2-2' }}</strong></div>
              </div>
              <div style="overflow-x:auto;">
                <table class="erp-table">
                  <thead><tr><th>Settle</th><th>Bill #</th><th>Bill Date</th><th class="num">Bill Amt</th><th class="num">Pending</th><th class="num">Pay (₹)</th></tr></thead>
                  <tbody>
                    @for (b of pendingBills(); track b['id']) {
                      <tr>
                        <td><input type="checkbox" [checked]="allocFor(b['id']) > 0" (change)="toggleBillCheck(b, $any($event.target).checked)" /></td>
                        <td><strong>{{ b['billNumber'] }}</strong></td>
                        <td>{{ b['billDate'] }}</td>
                        <td class="num">₹{{ $any(b)['billAmount'] | number:'1.2-2' }}</td>
                        <td class="num"><strong>₹{{ $any(b)['pendingAmount'] | number:'1.2-2' }}</strong></td>
                        <td class="num"><input type="number" step="0.01" min="0" [max]="+$any(b)['pendingAmount']" [ngModel]="allocFor(b['id'])" (ngModelChange)="setAlloc(+$any(b)['id'], +$event)" class="tx-num-in" style="width:95px;" /></td>
                      </tr>
                    } @empty {
                      <tr><td colspan="6" style="text-align:center;color:var(--ofa-muted);padding:1.2rem;">{{ partyLedgerId > 0 ? 'No pending open bills for this party ledger.' : 'Select a party ledger to load open bill-by-bill ageing.' }}</td></tr>
                    }
                  </tbody>
                </table>
              </div>
            </div>
            }
          </div>
        } @else {
          <div class="tx-items-card">
            <div class="tx-items-head">
              <h3><i class="fa-solid fa-scale-balanced"></i> Double-Entry Lines ({{ lines().length }})</h3>
              <button type="button" class="ofa-btn ofa-btn-primary" (click)="addJournalLine()"><i class="fa-solid fa-plus"></i> Add Ledger Line</button>
            </div>
            <table class="erp-table">
              <thead><tr><th>#</th><th style="min-width:250px;">Ledger Account (Autocomplete)</th>@if (settings.getBool('accounting.costCentreEnabled')) { <th>Cost Centre</th> }<th class="num">Debit (₹)</th><th class="num">Credit (₹)</th><th>Line Narration</th><th></th></tr></thead>
              <tbody>
                @for (l of lines(); track $index) {
                  <tr>
                    <td>{{ lines().length - $index }}</td>
                    <td><ofa-erp-autocomplete [(ngModel)]="l.ledgerId" [items]="cache.ledgers()" subKey="code" placeholder="Search ledger..."></ofa-erp-autocomplete></td>
                    @if (settings.getBool('accounting.costCentreEnabled')) {
                      <td><select [(ngModel)]="l.costCentreId" style="height:34px;"><option [ngValue]="null">-</option>@for (c of costCentres(); track c['id']) { <option [ngValue]="c['id']">{{ c['name'] }}</option> }</select></td>
                    }
                    <td class="num"><input type="number" step="0.01" min="0" [(ngModel)]="l.debitAmount" (ngModelChange)="touch()" class="tx-num-in" style="width:105px;" /></td>
                    <td class="num"><input type="number" step="0.01" min="0" [(ngModel)]="l.creditAmount" (ngModelChange)="touch()" class="tx-num-in" style="width:105px;" /></td>
                    <td><input [(ngModel)]="l.lineNarration" placeholder="Optional note" style="width:100%;height:34px;" /></td>
                    <td>@if (lines().length > 2) { <button type="button" class="del-btn" (click)="removeJournalLine($index)">×</button> }</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        }
      </div>
    }
  `,
  styles: [`
    .party-split { display: grid; grid-template-columns: 370px 1fr; gap: 0.85rem; align-items: start; }
    .age-summary { display: grid; grid-template-columns: repeat(3, 1fr); gap: 0.5rem; margin-bottom: 0.65rem; background: var(--ofa-surface-alt); border: 1px solid var(--ofa-border); border-radius: 8px; padding: 0.6rem; }
    .age-summary div { display: flex; flex-direction: column; gap: 0.15rem; }
    .age-summary span { font-size: 0.72rem; color: var(--ofa-muted); font-weight: 600; }
    .age-summary strong { font-size: 0.98rem; color: var(--ofa-text); }
    .del-btn { border: none; background: transparent; color: #dc2626; font-size: 1.1rem; cursor: pointer; }
    .err-box { background: #fef2f2; color: #b91c1c; border: 1px solid #fecaca; padding: 0.52rem 0.8rem; border-radius: 8px; font-size: 0.84rem; font-weight: 600; }
    .ok-box { background: #f0fdf4; color: #166534; border: 1px solid #bbf7d0; padding: 0.52rem 0.8rem; border-radius: 8px; font-size: 0.84rem; font-weight: 600; }
    @media (max-width: 1024px) { .party-split { grid-template-columns: 1fr; } }
  `]
})
export class VouchersComponent implements OnInit {
  readonly cache = inject(MasterCacheStore);
  readonly settings = inject(SettingsStore);
  readonly excel = inject(ExcelExchangeService);
  readonly showImportModal = signal(false);
  private readonly api = inject(OfaApiService);
  private readonly context = inject(WorkContextStore);
  private readonly route = inject(ActivatedRoute);
  readonly Math = Math;

  readonly mode = signal<'list' | 'editor'>('list');
  readonly headerExpanded = signal(true);
  readonly entryMode = signal<'party' | 'journal'>('party');
  readonly errMsg = signal('');
  readonly okMsg = signal('');
  readonly vouchers = signal<Record<string, unknown>[]>([]);
  readonly totalVouchers = signal(0);
  readonly vPage = signal(1);
  readonly vPageSize = signal(25);
  readonly docTypes = signal<Record<string, any>[]>([]);
  readonly costCentres = signal<Record<string, any>[]>([]);
  readonly agents = signal<Record<string, any>[]>([]);
  readonly pendingBills = signal<Record<string, unknown>[]>([]);

  listSearch = '';
  typeFilter = '';

  voucherType = 2; // 1=Payment, 2=Receipt, 3=Journal, 4=Contra, 5=DebitNote, 6=CreditNote
  readonly voucherTypeSig = signal(2);
  voucherDate = new Date().toISOString().slice(0, 10);
  documentTypeId = 3;
  referenceNumber = '';
  chequeNumber = '';
  narration = '';

  cashBankLedgerId = 0;
  partyLedgerId = 0;
  quickAmount = 0;
  salesmanId: number | null = null;
  autoAgeing = true;

  private readonly ver = signal(0);
  private readonly allocMap = signal<Map<number, number>>(new Map());
  readonly lines = signal<JournalLine[]>([
    { ledgerId: 0, costCentreId: null, debitAmount: 0, creditAmount: 0, lineNarration: '' },
    { ledgerId: 0, costCentreId: null, debitAmount: 0, creditAmount: 0, lineNarration: '' }
  ]);

  readonly filteredVouchers = computed(() => {
    const q = this.listSearch.trim().toLowerCase();
    const tf = this.typeFilter;
    return this.vouchers().filter(v => {
      if (tf && String(v['voucherType']) !== tf) return false;
      if (!q) return true;
      return String(v['voucherNumber'] ?? '').toLowerCase().includes(q)
        || String(v['referenceNumber'] ?? '').toLowerCase().includes(q)
        || String(v['narration'] ?? '').toLowerCase().includes(q);
    });
  });

  readonly cashBankLedgers = computed(() =>
    this.cache.ledgers().filter(l => {
      const n = String(l['name'] ?? '').toLowerCase();
      const c = String(l['code'] ?? '').toLowerCase();
      return n.includes('cash') || n.includes('bank') || c.startsWith('cash') || c.startsWith('bnk');
    })
  );

  readonly matchingDocTypes = computed(() => {
    const mapKind: Record<number, number> = { 1: 9, 2: 10, 3: 11, 4: 12, 5: 14, 6: 13 };
    const k = mapKind[this.voucherTypeSig()] ?? 10;
    const filtered = this.docTypes().filter(d => Number(d['transactionKind']) === k);
    return filtered.length > 0 ? filtered : this.docTypes().filter(d => Number(d['transactionKind']) >= 9 && Number(d['transactionKind']) <= 14);
  });

  readonly journalTotals = computed(() => {
    this.ver();
    let dr = 0, cr = 0;
    for (const l of this.lines()) { dr += Number(l.debitAmount || 0); cr += Number(l.creditAmount || 0); }
    return { dr: +dr.toFixed(2), cr: +cr.toFixed(2) };
  });

  readonly totalPending = computed(() =>
    this.pendingBills().reduce((s, b) => s + Number(b['pendingAmount'] || 0), 0)
  );
  readonly allocatedTotal = computed(() => {
    let s = 0;
    this.allocMap().forEach(v => (s += Number(v || 0)));
    return +s.toFixed(2);
  });

  constructor() {
    effect(() => {
      const list = this.cashBankLedgers();
      if (!this.cashBankLedgerId && list.length > 0) {
        this.cashBankLedgerId = Number(list[0]['id']);
      }
    });
  }

  ngOnInit(): void {
    this.mode.set(this.route.snapshot.data['mode'] === 'editor' ? 'editor' : 'list');
    this.load();
    this.api.getDocumentTypes(this.context.branchId()).subscribe({
      next: r => {
        if (r.success && r.data) {
          this.docTypes.set(r.data as Record<string, any>[]);
          this.pickDefaultDocType();
        }
      },
      error: () => {}
    });
    this.api.getList('masters/cost-centres').subscribe({ next: r => r.success && r.data && this.costCentres.set(r.data), error: () => {} });
    this.api.getList('general-masters/agents').subscribe({ next: r => r.success && r.data && this.agents.set(r.data), error: () => {} });
  }

  onVoucherTypeChanged(t: number): void {
    const num = Number(t);
    this.voucherType = num;
    this.voucherTypeSig.set(num);
    this.entryMode.set(num === 1 || num === 2 ? 'party' : 'journal');
    this.pickDefaultDocType();
    if (this.partyLedgerId > 0) this.onPartyLedgerPicked(this.partyLedgerId);
  }

  private pickDefaultDocType(): void {
    const first = this.matchingDocTypes()[0];
    if (first) this.documentTypeId = Number(first['id']);
  }

  onPartyLedgerPicked(ledgerId: number): void {
    this.allocMap.set(new Map());
    if (!ledgerId) { this.pendingBills.set([]); return; }
    const isReceivable = this.voucherType !== 1;
    this.api.getAgeing(isReceivable, ledgerId).subscribe({
      next: res => {
        const list = (res.success && res.data ? res.data : []) as Record<string, unknown>[];
        this.pendingBills.set(list);
        if (this.autoAgeing && this.quickAmount > 0) this.applyAutoAgeing();
      },
      error: () => {}
    });
  }

  onQuickAmountChanged(): void {
    if (this.autoAgeing) this.applyAutoAgeing();
  }

  applyAutoAgeing(): void {
    if (!this.autoAgeing) return;
    let rem = Number(this.quickAmount || 0);
    const next = new Map<number, number>();
    for (const b of this.pendingBills()) {
      if (rem <= 0) break;
      const pend = Number(b['pendingAmount'] || 0);
      if (pend <= 0) continue;
      const pay = Math.min(rem, pend);
      next.set(Number(b['id']), +pay.toFixed(2));
      rem = +(rem - pay).toFixed(2);
    }
    this.allocMap.set(next);
  }

  allocFor(id: unknown): number { return this.allocMap().get(Number(id)) ?? 0; }

  setAlloc(billId: number, val: number): void {
    const next = new Map(this.allocMap());
    if (val > 0) next.set(billId, +val.toFixed(2));
    else next.delete(billId);
    this.allocMap.set(next);
    this.quickAmount = this.allocatedTotal();
  }

  toggleBillCheck(bill: Record<string, unknown>, checked: boolean): void {
    const id = Number(bill['id']);
    const pend = Number(bill['pendingAmount'] || 0);
    const next = new Map(this.allocMap());
    if (checked) next.set(id, pend);
    else next.delete(id);
    this.allocMap.set(next);
    this.quickAmount = this.allocatedTotal();
  }

  addJournalLine(): void {
    this.lines.update(a => [{ ledgerId: 0, costCentreId: null, debitAmount: 0, creditAmount: 0, lineNarration: '' }, ...a]);
    this.touch();
  }
  removeJournalLine(idx: number): void {
    this.lines.update(a => a.filter((_, i) => i !== idx));
    this.touch();
  }

  touch(): void { this.ver.update(v => v + 1); }
  load(resetPage = false): void {
    if (resetPage) this.vPage.set(1);
    this.api.getVouchers(this.vPage(), this.vPageSize()).subscribe({
      next: res => {
        if (res.success && res.data) {
          this.vouchers.set(res.data.items as Record<string, unknown>[]);
          this.totalVouchers.set(Number(res.data.totalCount ?? 0));
        }
      },
      error: () => {}
    });
  }
  goToVPage(p: number): void { this.vPage.set(Math.max(1, p)); this.load(false); }
  onVPageSizeChange(sz: number): void { this.vPageSize.set(sz || 25); this.load(true); }

  typeLabel(t: number): string {
    return t === 1 ? 'Payment' : t === 2 ? 'Receipt' : t === 3 ? 'Journal' : t === 4 ? 'Contra' : t === 5 ? 'Debit Note' : 'Credit Note';
  }

  saveVoucher(): void {
    this.errMsg.set(''); this.okMsg.set('');
    let payloadLines: JournalLine[] = [];
    if (this.entryMode() === 'party') {
      if (!this.cashBankLedgerId || !this.partyLedgerId || Number(this.quickAmount || 0) <= 0) {
        this.errMsg.set('Select Cash/Bank Ledger, Party Ledger, and enter Amount > 0.');
        return;
      }
      const amt = Number(this.quickAmount);
      if (this.voucherType === 2) {
        payloadLines = [
          { ledgerId: this.cashBankLedgerId, costCentreId: null, debitAmount: amt, creditAmount: 0, lineNarration: this.narration },
          { ledgerId: this.partyLedgerId, costCentreId: null, debitAmount: 0, creditAmount: amt, lineNarration: this.narration }
        ];
      } else {
        payloadLines = [
          { ledgerId: this.partyLedgerId, costCentreId: null, debitAmount: amt, creditAmount: 0, lineNarration: this.narration },
          { ledgerId: this.cashBankLedgerId, costCentreId: null, debitAmount: 0, creditAmount: amt, lineNarration: this.narration }
        ];
      }
    } else {
      payloadLines = this.lines().filter(l => l.ledgerId > 0 && (l.debitAmount > 0 || l.creditAmount > 0));
      const { dr, cr } = this.journalTotals();
      if (payloadLines.length < 2 || dr <= 0 || dr !== cr) {
        this.errMsg.set('Journal/Contra requires at least 2 lines and Total Debit must equal Total Credit > 0.');
        return;
      }
    }

    const allocations = Array.from(this.allocMap().entries())
      .filter(([, amt]) => amt > 0)
      .map(([billAgeingId, allocatedAmount]) => ({ billAgeingId, allocatedAmount }));

    this.api.createVoucher({
      branchId: this.context.branchId() ?? 1,
      documentTypeId: this.documentTypeId,
      financialYearId: 1,
      voucherType: this.voucherType,
      voucherDate: this.voucherDate,
      referenceNumber: this.referenceNumber || null,
      chequeNumber: this.chequeNumber || null,
      narration: this.narration || null,
      lines: payloadLines,
      ageingAllocations: allocations.length > 0 ? allocations : null
    }).subscribe({
      next: res => {
        if (res.success) {
          this.okMsg.set('Voucher saved & ledger/ageing updated.');
          this.quickAmount = 0; this.allocMap.set(new Map()); this.pendingBills.set([]);
          this.load();
        } else this.errMsg.set(res.message || 'Save failed.');
      },
      error: e => this.errMsg.set(e?.error?.message ?? e?.error?.title ?? 'Error saving voucher.')
    });
  }
}
