import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { MasterCacheStore } from '../../core/cache/master-cache.store';
import { WorkContextStore } from '../../core/context/work-context.store';
import { OfaApiService } from '../../core/services/ofa-api.service';
import { ErpAutocompleteComponent } from '../../shared/ui/erp-autocomplete.component';

interface JournalItemLine {
  itemId: number;
  batchNo: string;
  countedOrDeltaQuantity: number;
}

@Component({
  selector: 'ofa-stock-journal',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, ErpAutocompleteComponent],
  template: `
    @if (mode() === 'list') {
      <div class="tx-page">
        <div class="tx-top-bar">
          <div class="tx-head-left">
            <div class="tx-icon-badge"><i class="fa-solid fa-sliders"></i></div>
            <div class="tx-top-title">
              <small>Inventory &gt; Stock Journal &amp; Physical Verification</small>
              <h2>Stock Adjustments Register</h2>
            </div>
          </div>
          <div class="tx-top-actions">
            <button type="button" class="ofa-btn ofa-btn-outline" (click)="load()">
              <i class="fa-solid fa-rotate"></i> Refresh
            </button>
            <a routerLink="/inv/stock-journal/new" class="ofa-btn ofa-btn-primary">
              <i class="fa-solid fa-plus"></i> New Stock Adjustment
            </a>
          </div>
        </div>

        <div class="ofa-card">
          <div style="overflow-x:auto;">
            <table class="erp-table">
              <thead><tr><th>Doc #</th><th>Date</th><th>Type</th><th class="num">Total Value (₹)</th><th>Remarks</th></tr></thead>
              <tbody>
                @for (a of adjustments(); track $index) {
                  <tr>
                    <td><strong>{{ a['adjustmentNumber'] }}</strong></td>
                    <td>{{ a['adjustmentDate'] }}</td>
                    <td><span class="ofa-badge">{{ kindName(+$any(a)['kind']) }}</span></td>
                    <td class="num"><strong>₹{{ $any(a)['totalValue'] | number:'1.2-2' }}</strong></td>
                    <td>{{ a['remarks'] || '-' }}</td>
                  </tr>
                } @empty {
                  <tr><td colspan="5" style="text-align:center;color:var(--ofa-muted);padding:1.8rem;">No stock adjustments posted yet.</td></tr>
                }
              </tbody>
            </table>
          </div>
        </div>
      </div>
    } @else {
      <form class="tx-page" (ngSubmit)="save()">
        <div class="tx-top-bar">
          <div class="tx-head-left">
            <div class="tx-icon-badge"><i class="fa-solid fa-sliders"></i></div>
            <div class="tx-top-title">
              <small>Inventory &gt; Stock Journal &gt; Create New</small>
              <h2>Post Multi-Item Stock Adjustment ({{ lines().length }} Rows)</h2>
            </div>
          </div>
          <div class="tx-top-actions">
            <a routerLink="/inv/stock-journal" class="ofa-btn ofa-btn-outline"><i class="fa-solid fa-arrow-left"></i> Adjustments List</a>
            <button type="submit" class="ofa-btn ofa-btn-primary tx-cta-save"><i class="fa-solid fa-floppy-disk"></i> Post Adjustment</button>
          </div>
        </div>

        @if (errMsg()) { <div class="err-box"><i class="fa-solid fa-circle-exclamation"></i> {{ errMsg() }}</div> }
        @if (okMsg()) { <div class="ok-box"><i class="fa-solid fa-circle-check"></i> {{ okMsg() }}</div> }

        <div class="tx-accordion" [class.collapsed]="!headerExpanded()">
          <button type="button" class="tx-acc-bar" (click)="headerExpanded.set(!headerExpanded())">
            <div class="tx-acc-left">
              <span class="tx-acc-title"><i class="fa-solid fa-warehouse"></i> Adjustment Type &amp; Store Details</span>
              <div class="tx-acc-chips">
                <span class="tx-chip">Date: {{ form.adjustmentDate }}</span>
                <span class="tx-chip">{{ kindName(form.kind) }}</span>
              </div>
            </div>
            <span class="tx-acc-toggle">{{ headerExpanded() ? 'Collapse' : 'Expand' }} <i class="fa-solid" [class.fa-chevron-up]="headerExpanded()" [class.fa-chevron-down]="!headerExpanded()"></i></span>
          </button>

          @if (headerExpanded()) {
            <div class="tx-acc-body">
              <div class="tx-grid">
                <div class="ofa-field tx-c4">
                  <label class="ofa-field-req">Adjustment Type</label>
                  <select [(ngModel)]="form.kind" name="kind">
                    <option [ngValue]="1">Physical Stock Verification (Count vs System)</option>
                    <option [ngValue]="2">Stock Increase (Opening / Found Stock)</option>
                    <option [ngValue]="3">Stock Decrease (Internal Consumption)</option>
                    <option [ngValue]="4">Damage / Expiry Write-Off</option>
                  </select>
                </div>
                <div class="ofa-field tx-c3">
                  <label class="ofa-field-req">Godown / Store</label>
                  <select [(ngModel)]="form.godownId" name="jGodown" required>
                    @for (g of godowns(); track g['id']) { <option [ngValue]="g['id']">{{ g['name'] }}</option> }
                    @if (godowns().length === 0) { <option [ngValue]="1">Main Store</option> }
                  </select>
                </div>
                <div class="ofa-field tx-c2">
                  <label class="ofa-field-req">Date</label>
                  <input type="date" class="tx-date-in" [(ngModel)]="form.adjustmentDate" name="adjDate" required />
                </div>
                <div class="ofa-field tx-c3">
                  <label>Reason / Remarks</label>
                  <input [(ngModel)]="form.remarks" name="remarks" placeholder="Audit / Damage notes" />
                </div>
              </div>
            </div>
          }
        </div>

        <div class="tx-items-card">
          <div class="tx-items-head">
            <h3><i class="fa-solid fa-boxes-stacked"></i> Adjustment Items ({{ lines().length }}) <small style="font-weight:500;color:var(--ofa-muted);font-size:0.75rem;">Newest added item appears at top</small></h3>
            <div style="display:flex;gap:0.45rem;">
              <button type="button" class="ofa-btn ofa-btn-primary" (click)="addLines(1)"><i class="fa-solid fa-plus"></i> Add Item Row</button>
              <button type="button" class="ofa-btn ofa-btn-outline" (click)="addLines(5)">+ Add 5 Rows</button>
            </div>
          </div>

          <div style="overflow-x:auto;">
            <table class="erp-table">
              <thead><tr><th>#</th><th style="min-width:250px;">Item (Autocomplete) *</th><th>Batch #</th><th class="num">Counted / Delta Qty *</th><th></th></tr></thead>
              <tbody>
                @for (l of lines(); track $index) {
                  <tr>
                    <td>{{ lines().length - $index }} @if ($index === 0 && lines().length > 1) { <span class="tx-new-pill">NEW</span> }</td>
                    <td>
                      <ofa-erp-autocomplete
                        [(ngModel)]="l.itemId"
                        [ngModelOptions]="{standalone: true}"
                        [items]="cache.items()"
                        remoteEndpoint="masters/items"
                        subKey="purchaseRate"
                        subPrefix="Cost ₹"
                        placeholder="Type item code, barcode, name..."></ofa-erp-autocomplete>
                    </td>
                    <td><input [(ngModel)]="l.batchNo" [ngModelOptions]="{standalone: true}" placeholder="Batch #" style="width:120px;height:32px;" /></td>
                    <td class="num"><input type="number" step="0.001" [(ngModel)]="l.countedOrDeltaQuantity" [ngModelOptions]="{standalone: true}" class="tx-num-in" style="width:120px;" required /></td>
                    <td>@if (lines().length > 1) { <button type="button" class="del-btn" (click)="removeLine($index)">×</button> }</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </div>
      </form>
    }
  `,
  styles: [`
    .del-btn { border: none; background: transparent; color: #dc2626; font-size: 1.1rem; cursor: pointer; }
    .err-box { background: #fef2f2; color: #b91c1c; border: 1px solid #fecaca; padding: 0.52rem 0.8rem; border-radius: 8px; font-size: 0.84rem; font-weight: 600; }
    .ok-box { background: #f0fdf4; color: #166534; border: 1px solid #bbf7d0; padding: 0.52rem 0.8rem; border-radius: 8px; font-size: 0.84rem; font-weight: 600; }
  `]
})
export class StockJournalComponent implements OnInit {
  private readonly api = inject(OfaApiService);
  private readonly context = inject(WorkContextStore);
  private readonly route = inject(ActivatedRoute);
  readonly cache = inject(MasterCacheStore);

  readonly mode = signal<'list' | 'editor'>('list');
  readonly headerExpanded = signal(true);
  readonly adjustments = signal<Record<string, unknown>[]>([]);
  readonly godowns = signal<Record<string, any>[]>([]);
  readonly errMsg = signal('');
  readonly okMsg = signal('');
  form: any = { branchId: 1, documentTypeId: 1, financialYearId: 1, godownId: 1, adjustmentDate: new Date().toISOString().slice(0, 10), kind: 1, remarks: '' };
  readonly lines = signal<JournalItemLine[]>([{ itemId: 0, batchNo: '', countedOrDeltaQuantity: 0 }]);

  ngOnInit(): void {
    this.mode.set(this.route.snapshot.data['mode'] === 'editor' ? 'editor' : 'list');
    const bid = this.context.branchId();
    this.load();
    this.api.getGodowns(bid).subscribe({
      next: r => {
        if (r.success && r.data) {
          this.godowns.set(r.data as Record<string, any>[]);
          if (r.data.length > 0) this.form.godownId = Number((r.data[0] as any)['id']);
        }
      },
      error: () => {}
    });
    this.api.getDocumentTypes(bid).subscribe({
      next: r => {
        if (r.success && r.data) {
          const dt = (r.data as Record<string, any>[]).find(d => d['transactionKind'] === 16);
          if (dt) this.form.documentTypeId = Number(dt['id']);
        }
      },
      error: () => {}
    });
  }

  addLines(n: number): void {
    const fresh = Array.from({ length: n }, () => ({ itemId: 0, batchNo: '', countedOrDeltaQuantity: 0 }));
    this.lines.update(a => [...fresh, ...a]);
  }
  removeLine(idx: number): void { this.lines.update(a => a.filter((_, i) => i !== idx)); }
  load(): void { this.api.getStockAdjustments(this.context.branchId()).subscribe({ next: res => res.success && res.data && this.adjustments.set(res.data as Record<string, unknown>[]), error: () => {} }); }

  save(): void {
    this.errMsg.set(''); this.okMsg.set('');
    const valid = this.lines().filter(l => l.itemId > 0);
    if (valid.length === 0) { this.errMsg.set('Select at least one item row.'); return; }
    this.form.branchId = this.context.branchId() ?? 1;
    this.api.postStockAdjustment({
      ...this.form,
      lines: valid.map(l => ({ itemId: l.itemId, batchNo: l.batchNo || null, countedOrDeltaQuantity: l.countedOrDeltaQuantity }))
    }).subscribe({
      next: res => {
        if (res.success) {
          this.okMsg.set('Stock adjustment posted.');
          this.lines.set([{ itemId: 0, batchNo: '', countedOrDeltaQuantity: 0 }]);
          this.load();
        } else this.errMsg.set(res.message || 'Adjustment failed.');
      },
      error: e => this.errMsg.set(e?.error?.message ?? 'Failed posting stock adjustment.')
    });
  }

  kindName(k: number): string {
    return k === 1 ? 'Physical Stock' : k === 2 ? 'Stock Increase' : k === 3 ? 'Stock Decrease' : 'Damage Write-Off';
  }
}
