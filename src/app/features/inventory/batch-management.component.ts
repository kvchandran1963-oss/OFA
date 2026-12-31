import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MasterCacheStore } from '../../core/cache/master-cache.store';
import { WorkContextStore } from '../../core/context/work-context.store';
import { OfaApiService } from '../../core/services/ofa-api.service';
import { ErpAutocompleteComponent } from '../../shared/ui/erp-autocomplete.component';
import { PageHeaderComponent } from '../../shared/ui/page-header.component';

@Component({
  selector: 'ofa-batch-management',
  standalone: true,
  imports: [CommonModule, FormsModule, PageHeaderComponent, ErpAutocompleteComponent],
  template: `
    <ofa-page-header
      breadcrumb="Inventory > Batches & Expiry"
      title="Batch Stock &amp; Expiry Control"
      subtitle="FEFO auto-allocation across Batch ON/OFF transitions + one-click Unbatched Stock reconciliation">
      <div class="tab-bar">
        <button type="button" class="ofa-btn" [class.ofa-btn-primary]="mode() === 'all'" (click)="switchMode('all')">All Batches</button>
        <button type="button" class="ofa-btn" [class.ofa-btn-primary]="mode() === 'expiring'" (click)="switchMode('expiring')">Expiring (30d)</button>
      </div>
    </ofa-page-header>

    <form class="ofa-card" style="margin-bottom:1rem;" (ngSubmit)="reconcile()">
      <div class="ofa-card-head">
        <h3><i class="fa-solid fa-boxes-packing"></i> Assign Unbatched Stock to a Batch</h3>
        <button type="submit" class="ofa-btn ofa-btn-primary">Reconcile Unbatched → Batch</button>
      </div>
      <div class="ofa-form-grid">
        <div class="ofa-field">
          <label class="ofa-field-req">Godown / Store</label>
          <select [(ngModel)]="recon.godownId" name="gdId" required>
            @for (g of godowns(); track g['id']) { <option [ngValue]="g['id']">{{ g['name'] }}</option> }
            @if (godowns().length === 0) { <option [ngValue]="1">Main Store</option> }
          </select>
        </div>
        <div class="ofa-field">
          <label class="ofa-field-req">Unbatched Item (Autocomplete)</label>
          <ofa-erp-autocomplete
            [(ngModel)]="recon.itemId"
            name="itemId"
            [items]="cache.items()"
            remoteEndpoint="masters/items"
            subKey="salesRate"
            subPrefix="₹"
            [required]="true"
            placeholder="Type item name or code..."></ofa-erp-autocomplete>
        </div>
        <div class="ofa-field">
          <label class="ofa-field-req">Target Batch #</label>
          <input [(ngModel)]="recon.targetBatchNo" name="batch" placeholder="e.g. B-2026" required />
        </div>
        <div class="ofa-field">
          <label>Expiry Date</label>
          <input type="date" [(ngModel)]="recon.expiryDate" name="exp" />
        </div>
      </div>
    </form>

    <div class="ofa-card">
      <table class="erp-table">
        <thead>
          <tr>
            <th>Item</th><th>Batch #</th><th>Godown</th><th>Expiry</th><th>Status</th>
            <th class="num">Available Qty</th><th class="num">Avg Cost</th><th class="num">MRP</th><th class="num">Sales Rate</th>
          </tr>
        </thead>
        <tbody>
          @for (b of rows(); track b['id']) {
            <tr>
              <td><strong>{{ b['itemName'] }}</strong></td>
              <td>{{ b['batchNo'] }}</td>
              <td>{{ b['godownId'] }}</td>
              <td>{{ b['expiryDate'] || '-' }}</td>
              <td>
                @if (b['isExpired']) {
                  <span class="ofa-badge err">Expired</span>
                } @else if (b['daysToExpiry'] !== null && Number(b['daysToExpiry']) <= 30) {
                  <span class="ofa-badge warn">{{ b['daysToExpiry'] }}d left</span>
                } @else {
                  <span class="ofa-badge">OK</span>
                }
              </td>
              <td class="num"><strong>{{ b['availableQuantity'] }}</strong></td>
              <td class="num">{{ b['averageCost'] }}</td>
              <td class="num">{{ b['batchMrp'] }}</td>
              <td class="num">{{ b['batchSalesRate'] }}</td>
            </tr>
          } @empty {
            <tr><td colspan="9" class="empty">No batch stock records found.</td></tr>
          }
        </tbody>
      </table>
    </div>
  `,
  styles: [`
    .tab-bar { display: flex; gap: 0.5rem; }
    .form-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(170px, 1fr)); gap: 0.65rem; margin-bottom: 1rem; }
    input, select { padding: 0.42rem 0.6rem; border: 1px solid var(--ofa-border); border-radius: var(--ofa-radius); }
    .erp-table { width: 100%; border-collapse: collapse; }
    .erp-table th, .erp-table td { padding: var(--ofa-density-pad) 0.6rem; border-bottom: 1px solid var(--ofa-border); text-align: left; }
    .erp-table th.num, .erp-table td.num { text-align: right; }
    .ofa-badge.err { background: #fee2e2; color: #991b1b; }
    .ofa-badge.warn { background: #fef3c7; color: #92400e; }
    .empty { text-align: center; padding: 1.5rem; color: var(--ofa-muted); }
  `]
})
export class BatchManagementComponent implements OnInit {
  readonly cache = inject(MasterCacheStore);
  private readonly api = inject(OfaApiService);
  private readonly context = inject(WorkContextStore);
  readonly Number = Number;

  readonly mode = signal<'all' | 'expiring'>('all');
  readonly rows = signal<Record<string, unknown>[]>([]);
  readonly godowns = signal<Record<string, any>[]>([]);
  recon = { branchId: 1, godownId: 1, financialYearId: 1, itemId: 0, targetBatchNo: '', expiryDate: null as string | null };

  ngOnInit(): void {
    this.load();
    this.api.getGodowns(this.context.branchId()).subscribe(r => {
      if (r.success && r.data) {
        this.godowns.set(r.data as Record<string, any>[]);
        if (r.data.length > 0) this.recon.godownId = Number((r.data[0] as any)['id']);
      }
    });
  }

  switchMode(m: 'all' | 'expiring'): void {
    this.mode.set(m);
    this.load();
  }

  load(): void {
    const bid = this.context.branchId();
    const obs = this.mode() === 'all' ? this.api.getAvailableBatches(bid) : this.api.getExpiringBatches(bid, 30);
    obs.subscribe(res => { if (res.success && res.data) this.rows.set(res.data as Record<string, unknown>[]); });
  }

  reconcile(): void {
    if (!this.recon.itemId || !this.recon.targetBatchNo) return;
    this.recon.branchId = this.context.branchId() ?? 1;
    this.api.reconcileUnbatched(this.recon).subscribe(() => {
      this.recon.targetBatchNo = '';
      this.load();
    });
  }
}
