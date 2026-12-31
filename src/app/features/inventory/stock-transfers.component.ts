import { CommonModule } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { MasterCacheStore } from '../../core/cache/master-cache.store';
import { WorkContextStore } from '../../core/context/work-context.store';
import { OfaApiService } from '../../core/services/ofa-api.service';
import { ErpAutocompleteComponent } from '../../shared/ui/erp-autocomplete.component';

interface TransferLine {
  itemId: number;
  batchNo: string;
  quantity: number;
  transferRate: number;
}

@Component({
  selector: 'ofa-stock-transfers',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, ErpAutocompleteComponent],
  template: `
    @if (mode() === 'list') {
      <div class="tx-page">
        <div class="tx-top-bar">
          <div class="tx-head-left">
            <div class="tx-icon-badge"><i class="fa-solid fa-right-left"></i></div>
            <div class="tx-top-title">
              <small>Inventory &gt; Inter-Branch &amp; Godown Transfers</small>
              <h2>Stock Transfers Register</h2>
            </div>
          </div>
          <div class="tx-top-actions">
            <button type="button" class="ofa-btn ofa-btn-outline" (click)="load()">
              <i class="fa-solid fa-rotate"></i> Refresh
            </button>
            <a routerLink="/inv/transfers/new" class="ofa-btn ofa-btn-primary">
              <i class="fa-solid fa-plus"></i> New Stock Transfer
            </a>
          </div>
        </div>

        <div class="ofa-card">
          <div style="overflow-x:auto;">
            <table class="erp-table">
              <thead><tr><th>Transfer #</th><th>Date</th><th>From Godown</th><th>To Branch / Godown</th><th class="num">Total Value (₹)</th></tr></thead>
              <tbody>
                @for (t of rows(); track $index) {
                  <tr>
                    <td><strong>{{ t['transferNumber'] }}</strong></td>
                    <td>{{ t['transferDate'] }}</td>
                    <td>{{ godownName(t['sourceGodownId']) }}</td>
                    <td>{{ branchName(t['targetBranchId']) }} → {{ godownName(t['targetGodownId']) }}</td>
                    <td class="num"><strong>₹{{ $any(t['totalValue']) | number:'1.2-2' }}</strong></td>
                  </tr>
                } @empty {
                  <tr><td colspan="5" style="text-align:center;color:var(--ofa-muted);padding:1.8rem;">No stock transfers posted yet.</td></tr>
                }
              </tbody>
            </table>
          </div>
        </div>
      </div>
    } @else {
      <form class="tx-page" (ngSubmit)="submit()">
        <div class="tx-top-bar">
          <div class="tx-head-left">
            <div class="tx-icon-badge"><i class="fa-solid fa-right-left"></i></div>
            <div class="tx-top-title">
              <small>Inventory &gt; Stock Transfers &gt; Create New</small>
              <h2>New Stock Transfer ({{ lines().length }} Items · ₹{{ totalTransferValue() | number:'1.2-2' }})</h2>
            </div>
          </div>
          <div class="tx-top-actions">
            <a routerLink="/inv/transfers" class="ofa-btn ofa-btn-outline"><i class="fa-solid fa-arrow-left"></i> Transfers List</a>
            <button type="submit" class="ofa-btn ofa-btn-primary tx-cta-save"><i class="fa-solid fa-paper-plane"></i> Post Transfer ({{ lines().length }})</button>
          </div>
        </div>

        @if (errMsg()) { <div class="err-box"><i class="fa-solid fa-circle-exclamation"></i> {{ errMsg() }}</div> }
        @if (okMsg()) { <div class="ok-box"><i class="fa-solid fa-circle-check"></i> {{ okMsg() }}</div> }

        <div class="tx-accordion" [class.collapsed]="!headerExpanded()">
          <button type="button" class="tx-acc-bar" (click)="headerExpanded.set(!headerExpanded())">
            <div class="tx-acc-left">
              <span class="tx-acc-title"><i class="fa-solid fa-warehouse"></i> Route, Branches &amp; Godowns</span>
              <div class="tx-acc-chips">
                <span class="tx-chip">Date: {{ form.transferDate }}</span>
                <span class="tx-chip">From: {{ godownName(form.sourceGodownId) }}</span>
                <span class="tx-chip">To: {{ godownName(form.targetGodownId) }}</span>
              </div>
            </div>
            <span class="tx-acc-toggle">{{ headerExpanded() ? 'Collapse' : 'Expand' }} <i class="fa-solid" [class.fa-chevron-up]="headerExpanded()" [class.fa-chevron-down]="!headerExpanded()"></i></span>
          </button>

          @if (headerExpanded()) {
            <div class="tx-acc-body">
              <div class="tx-grid">
                <div class="ofa-field tx-c2"><label class="ofa-field-req">Transfer Date</label><input type="date" class="tx-date-in" [(ngModel)]="form.transferDate" name="date" required /></div>
                <div class="ofa-field tx-c2">
                  <label>Transfer Series</label>
                  <select [(ngModel)]="form.documentTypeId" name="tDoc">
                    @for (dt of transferDocTypes(); track dt['id']) { <option [ngValue]="dt['id']">{{ dt['name'] }} ({{ dt['prefix'] }})</option> }
                    @if (transferDocTypes().length === 0) { <option [ngValue]="1">Stock Transfer (TRF/)</option> }
                  </select>
                </div>
                <div class="ofa-field tx-c2">
                  <label class="ofa-field-req">Source Branch</label>
                  <select [(ngModel)]="form.sourceBranchId" name="srcBr" (ngModelChange)="onSourceBranchChange($event)" required>
                    @for (b of branches(); track b['id']) { <option [ngValue]="b['id']">{{ b['name'] }} ({{ b['code'] }})</option> }
                  </select>
                </div>
                <div class="ofa-field tx-c2">
                  <label class="ofa-field-req">Source Godown</label>
                  <select [(ngModel)]="form.sourceGodownId" name="srcGd" required>
                    <option [ngValue]="0">Select Source...</option>
                    @for (g of sourceGodowns(); track g['id']) { <option [ngValue]="g['id']">{{ g['name'] }} ({{ g['code'] }})</option> }
                  </select>
                </div>
                <div class="ofa-field tx-c2">
                  <label class="ofa-field-req">Target Branch</label>
                  <select [(ngModel)]="form.targetBranchId" name="tgtBr" (ngModelChange)="onTargetBranchChange($event)" required>
                    <option [ngValue]="0">Select Target...</option>
                    @for (b of branches(); track b['id']) { <option [ngValue]="b['id']">{{ b['name'] }} ({{ b['code'] }})</option> }
                  </select>
                </div>
                <div class="ofa-field tx-c2">
                  <label class="ofa-field-req">Target Godown</label>
                  <select [(ngModel)]="form.targetGodownId" name="tgtGd" required>
                    <option [ngValue]="0">Select Target...</option>
                    @for (g of targetGodowns(); track g['id']) { <option [ngValue]="g['id']">{{ g['name'] }} ({{ g['code'] }})</option> }
                  </select>
                </div>
                <div class="ofa-field tx-c12"><label>Transfer Notes / Vehicle / Remarks</label><input [(ngModel)]="form.notes" name="tNotes" placeholder="Transfer slip / driver remarks..." /></div>
              </div>
            </div>
          }
        </div>

        <div class="tx-items-card">
          <div class="tx-items-head">
            <h3><i class="fa-solid fa-boxes-stacked"></i> Transfer Items ({{ lines().length }}) <small style="font-weight:500;color:var(--ofa-muted);font-size:0.75rem;">Newest added item appears at top</small></h3>
            <div style="display:flex;gap:0.45rem;">
              <button type="button" class="ofa-btn ofa-btn-primary" (click)="addLines(1)"><i class="fa-solid fa-plus"></i> Add Item Row</button>
              <button type="button" class="ofa-btn ofa-btn-outline" (click)="addLines(5)">+ Add 5 Rows</button>
            </div>
          </div>

          <div style="overflow-x:auto;">
            <table class="erp-table">
              <thead><tr><th>#</th><th style="min-width:250px;">Item (Autocomplete) *</th><th>Batch #</th><th class="num">Transfer Qty *</th><th class="num">Rate (₹)</th><th class="num">Value (₹)</th><th></th></tr></thead>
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
                        placeholder="Type item code, barcode, name..."
                        (ngModelChange)="onItemPicked(l, $event)"></ofa-erp-autocomplete>
                    </td>
                    <td><input [(ngModel)]="l.batchNo" [ngModelOptions]="{standalone: true}" placeholder="Optional Batch #" style="width:120px;height:32px;" /></td>
                    <td class="num"><input type="number" step="0.01" min="0.01" [(ngModel)]="l.quantity" [ngModelOptions]="{standalone: true}" (ngModelChange)="touch()" class="tx-num-in" /></td>
                    <td class="num"><input type="number" step="0.01" min="0" [(ngModel)]="l.transferRate" [ngModelOptions]="{standalone: true}" (ngModelChange)="touch()" class="tx-num-in" style="width:96px;" /></td>
                    <td class="num"><strong>₹{{ (l.quantity * l.transferRate) | number:'1.2-2' }}</strong></td>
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
export class StockTransfersComponent implements OnInit {
  readonly cache = inject(MasterCacheStore);
  private readonly api = inject(OfaApiService);
  private readonly context = inject(WorkContextStore);
  private readonly route = inject(ActivatedRoute);

  readonly mode = signal<'list' | 'editor'>('list');
  readonly headerExpanded = signal(true);
  readonly rows = signal<Record<string, unknown>[]>([]);
  readonly branches = signal<Record<string, any>[]>([]);
  readonly allGodowns = signal<Record<string, any>[]>([]);
  readonly transferDocTypes = signal<Record<string, any>[]>([]);
  readonly errMsg = signal('');
  readonly okMsg = signal('');

  private readonly tick = signal(0);
  form: any = {
    sourceBranchId: 1, documentTypeId: 1, financialYearId: 1,
    transferDate: new Date().toISOString().slice(0, 10),
    sourceGodownId: 0, targetBranchId: 0, targetGodownId: 0, notes: ''
  };
  readonly lines = signal<TransferLine[]>([this.emptyLine()]);

  readonly sourceGodowns = computed(() => {
    const list = this.allGodowns().filter(g => Number(g['branchId']) === Number(this.form.sourceBranchId));
    return list.length > 0 ? list : this.allGodowns();
  });
  readonly targetGodowns = computed(() => {
    const list = this.allGodowns().filter(g => Number(g['branchId']) === Number(this.form.targetBranchId));
    return list.length > 0 ? list : this.allGodowns();
  });
  readonly totalTransferValue = computed(() => {
    this.tick();
    return this.lines().reduce((s, l) => s + Number(l.quantity || 0) * Number(l.transferRate || 0), 0);
  });

  ngOnInit(): void {
    this.mode.set(this.route.snapshot.data['mode'] === 'editor' ? 'editor' : 'list');
    this.form.sourceBranchId = this.context.branchId() ?? 1;
    this.load();
    this.api.getList('organization/branches').subscribe({
      next: r => {
        if (r.success && r.data) {
          this.branches.set(r.data);
          if (!this.form.targetBranchId && r.data.length > 0) {
            const alt = r.data.find((b: any) => Number(b['id']) !== Number(this.form.sourceBranchId)) ?? r.data[0];
            this.form.targetBranchId = Number(alt['id']);
          }
        }
      },
      error: () => {}
    });
    this.api.getList('organization/godowns').subscribe({
      next: r => {
        if (r.success && r.data) {
          this.allGodowns.set(r.data);
          this.pickDefaultGodowns();
        }
      },
      error: () => {}
    });
    this.api.getDocumentTypes(this.form.sourceBranchId).subscribe({
      next: r => {
        if (r.success && r.data) {
          const docs = (r.data as Record<string, any>[]).filter(d => d['transactionKind'] === 15);
          this.transferDocTypes.set(docs);
          if (docs.length > 0) this.form.documentTypeId = Number(docs[0]['id']);
        }
      },
      error: () => {}
    });
  }

  private pickDefaultGodowns(): void {
    const src = this.sourceGodowns()[0];
    if (src && !this.form.sourceGodownId) this.form.sourceGodownId = Number(src['id']);
    const tgt = this.targetGodowns().find(g => Number(g['id']) !== Number(this.form.sourceGodownId)) ?? this.targetGodowns()[0];
    if (tgt && !this.form.targetGodownId) this.form.targetGodownId = Number(tgt['id']);
  }

  onSourceBranchChange(branchId: number): void {
    const g = this.allGodowns().find(x => Number(x['branchId']) === Number(branchId));
    this.form.sourceGodownId = g ? Number(g['id']) : 0;
  }
  onTargetBranchChange(branchId: number): void {
    const g = this.allGodowns().find(x => Number(x['branchId']) === Number(branchId) && Number(x['id']) !== Number(this.form.sourceGodownId))
      ?? this.allGodowns().find(x => Number(x['branchId']) === Number(branchId));
    this.form.targetGodownId = g ? Number(g['id']) : 0;
  }

  branchName(id: unknown): string { return String(this.branches().find(b => Number(b['id']) === Number(id))?.['name'] ?? `Branch #${id}`); }
  godownName(id: unknown): string { return String(this.allGodowns().find(g => Number(g['id']) === Number(id))?.['name'] ?? `Godown #${id}`); }

  load(): void {
    this.api.getStockTransfers().subscribe({ next: res => res.success && res.data && this.rows.set(res.data as Record<string, unknown>[]), error: () => {} });
  }

  onItemPicked(line: TransferLine, itemId: number): void {
    const it = this.cache.items().find(i => Number(i['id']) === Number(itemId));
    if (it) line.transferRate = Number(it['landingCost'] || it['purchaseRate'] || it['salesRate'] || 0);
    this.touch();
  }
  addLines(n: number): void { this.lines.update(a => [...Array.from({ length: n }, () => this.emptyLine()), ...a]); this.touch(); }
  removeLine(i: number): void { this.lines.update(a => a.filter((_, idx) => idx !== i)); this.touch(); }
  touch(): void { this.tick.update(v => v + 1); }

  submit(): void {
    this.errMsg.set(''); this.okMsg.set('');
    if (!this.form.sourceGodownId || !this.form.targetBranchId || !this.form.targetGodownId) {
      this.errMsg.set('Select Source Godown, Target Branch, and Target Godown.');
      return;
    }
    if (this.form.sourceGodownId === this.form.targetGodownId) {
      this.errMsg.set('Source and Target Godowns cannot be the same.');
      return;
    }
    const valid = this.lines().filter(l => l.itemId > 0 && l.quantity > 0);
    if (valid.length === 0) {
      this.errMsg.set('Add at least one item with Transfer Qty > 0.');
      return;
    }

    this.api.createStockTransfer({
      ...this.form,
      lines: valid.map(l => ({ itemId: l.itemId, batchNo: l.batchNo || null, quantity: l.quantity, transferRate: l.transferRate }))
    }).subscribe({
      next: res => {
        if (res.success) {
          this.okMsg.set(`Stock transfer posted with ${valid.length} item(s).`);
          this.lines.set([this.emptyLine()]);
          this.load();
        } else this.errMsg.set(res.message || 'Transfer failed.');
      },
      error: e => this.errMsg.set(e?.error?.message ?? 'Error posting stock transfer.')
    });
  }

  private emptyLine(): TransferLine { return { itemId: 0, batchNo: '', quantity: 1, transferRate: 0 }; }
}
