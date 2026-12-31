import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MasterCacheStore } from '../../core/cache/master-cache.store';
import { WorkContextStore } from '../../core/context/work-context.store';
import { OfaApiService } from '../../core/services/ofa-api.service';
import { ErpAutocompleteComponent } from '../../shared/ui/erp-autocomplete.component';

@Component({
  selector: 'ofa-supermarket-tokens',
  standalone: true,
  imports: [CommonModule, FormsModule, ErpAutocompleteComponent],
  template: `
    <div class="tx-page">
      <div class="tx-top-bar">
        <div class="tx-head-left">
          <div class="tx-icon-badge"><i class="fa-solid fa-layer-group"></i></div>
          <div class="tx-top-title">
            <small>Transactions &gt; Retail Floors &gt; 6-Floor Sync &amp; Split Billing</small>
            <h2>Supermarket Multi-Floor Token Station</h2>
          </div>
        </div>
        <div class="tx-top-actions">
          @if (activeToken(); as tok) {
            <span class="ofa-status-dot ok">Active Token: {{ tok['tokenCode'] }}</span>
          } @else {
            <span class="ofa-status-dot warn">Scan or Issue Token</span>
          }
        </div>
      </div>

    <div class="split-2">
      <form class="ofa-card form-stack" (ngSubmit)="openToken()">
        <h3>1. Issue / Scan Customer Token</h3>
        <select [(ngModel)]="captureMethod" name="method">
          <option [ngValue]="1">Barcode Token Card (Low/Med Budget)</option>
          <option [ngValue]="2">QR Thermal Slip + Live Sync (Best ROI)</option>
          <option [ngValue]="3">Customer Phone Lookup</option>
          <option [ngValue]="4">UHF RFID Smart Basket (Enterprise)</option>
          <option [ngValue]="5">Offline Floor Sync</option>
        </select>
        <input [(ngModel)]="tokenCode" name="code" placeholder="Token Code (blank = auto generate)" />
        <input [(ngModel)]="customerName" name="cname" placeholder="Customer Name" />
        <input [(ngModel)]="customerPhone" name="cphone" placeholder="Phone Number" />
        <button type="submit" class="ofa-btn ofa-btn-primary">Open / Load Token</button>
      </form>

      @if (activeToken(); as tok) {
        <form class="ofa-card form-stack" (ngSubmit)="addFloorItem()">
          <h3>2. Floor Counter Entry ({{ tok['tokenCode'] }})</h3>
          <select [(ngModel)]="floorCode" name="floor">
            <option value="FL-1">Floor 1 — Groceries</option>
            <option value="FL-2">Floor 2 — Garments</option>
            <option value="FL-3">Floor 3 — Footwear</option>
            <option value="FL-4">Floor 4 — Electronics</option>
            <option value="FL-5">Floor 5 — Home &amp; Kitchen</option>
            <option value="FL-6">Floor 6 — Bakery &amp; Toys</option>
          </select>
          <ofa-erp-autocomplete
            [(ngModel)]="floorItemId"
            name="item"
            [items]="cache.items()"
            remoteEndpoint="masters/items"
            subKey="salesRate"
            subPrefix="₹"
            [required]="true"
            placeholder="Scan barcode or type item..."></ofa-erp-autocomplete>
          <input type="number" [(ngModel)]="floorQty" name="qty" min="1" placeholder="Quantity" required />
          <button type="submit" class="ofa-btn ofa-btn-primary">+ Add Floor Item to Token</button>
        </form>
      }
    </div>

    @if (activeToken(); as tok) {
      <div class="ofa-card">
        <div class="checkout-head">
          <div>
            <h3>Consolidated Cart: {{ tok['tokenCode'] }} (Remaining: ₹{{ tok['grandRemainingTotal'] | number:'1.2-2' }})</h3>
            <div class="floor-pills">
              @for (fs of asList(tok['floorSummaries']); track fs['floorCode']) {
                <span class="ofa-badge">{{ fs['floorCode'] }}: {{ fs['lineCount'] }} items (₹{{ fs['floorEstimatedAmount'] | number:'1.2-2' }})</span>
              }
            </div>
          </div>
          <div class="checkout-actions">
            <button type="button" class="ofa-btn ofa-btn-primary tx-cta-save" (click)="mergeAllToSingleBill()">Merge All → 1 Invoice</button>
            <button type="button" class="ofa-btn ofa-btn-outline" (click)="splitSelectedLines()">Split Selected → New Invoice</button>
          </div>
        </div>

        <div style="overflow-x:auto;">
          <table class="erp-table">
          <thead>
            <tr>
              <th>Split?</th><th>Floor</th><th>Item</th><th class="num">Total Qty</th><th class="num">Remaining</th><th class="num">Rate</th><th class="num">Est. Amt</th>
            </tr>
          </thead>
          <tbody>
            @for (l of asList(tok['lines']); track l['lineId']) {
              <tr>
                <td>
                  @if (Number(l['remainingQuantity']) > 0) {
                    <input type="checkbox" (change)="toggleSplitLine(Number(l['lineId']), Number(l['remainingQuantity']), $event)" />
                  }
                </td>
                <td>{{ l['floorName'] }}</td>
                <td><strong>{{ l['itemName'] }}</strong></td>
                <td class="num">{{ l['quantity'] }}</td>
                <td class="num">{{ l['remainingQuantity'] }}</td>
                <td class="num">{{ l['unitPrice'] }}</td>
                <td class="num">{{ l['estimatedLineAmount'] | number:'1.2-2' }}</td>
              </tr>
            }
          </tbody>
          </table>
        </div>
      </div>
    }
    </div>
  `,
  styles: [`
    .split-2 { display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 1rem; margin-bottom: 1rem; }
    .form-stack { display: flex; flex-direction: column; gap: 0.6rem; }
    input, select { padding: 0.42rem 0.6rem; border: 1px solid var(--ofa-border); border-radius: var(--ofa-radius); }
    .checkout-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 1rem; flex-wrap: wrap; margin-bottom: 0.85rem; }
    .floor-pills { display: flex; gap: 0.4rem; flex-wrap: wrap; margin-top: 0.35rem; }
    .checkout-actions { display: flex; gap: 0.5rem; }
    .erp-table { width: 100%; border-collapse: collapse; }
    .erp-table th, .erp-table td { padding: var(--ofa-density-pad) 0.6rem; border-bottom: 1px solid var(--ofa-border); text-align: left; }
    .erp-table th.num, .erp-table td.num { text-align: right; }
  `]
})
export class SupermarketTokensComponent implements OnInit {
  readonly cache = inject(MasterCacheStore);
  private readonly api = inject(OfaApiService);
  private readonly context = inject(WorkContextStore);
  readonly Number = Number;

  captureMethod = 2;
  tokenCode = '';
  customerName = 'Walk-in Customer';
  customerPhone = '';
  floorCode = 'FL-1';
  floorItemId = 0;
  floorQty = 1;

  readonly activeToken = signal<Record<string, any> | null>(null);
  private readonly selectedSplits = new Map<number, number>();

  ngOnInit(): void {}

  openToken(): void {
    this.api.openSupermarketToken({
      branchId: this.context.branchId() ?? 1,
      tokenCode: this.tokenCode || null,
      captureMethod: this.captureMethod,
      customerName: this.customerName,
      customerPhone: this.customerPhone
    }).subscribe(res => {
      if (res.success && res.data) {
        this.activeToken.set(res.data);
        this.tokenCode = String(res.data['tokenCode'] ?? '');
      }
    });
  }

  addFloorItem(): void {
    const tok = this.activeToken();
    if (!tok || !this.floorItemId) return;
    this.api.addTokenFloorItems(String(tok['tokenCode']), {
      branchId: this.context.branchId() ?? 1,
      floorCode: this.floorCode,
      floorName: this.floorCode,
      godownId: 1,
      items: [{ itemId: this.floorItemId, quantity: this.floorQty }]
    }).subscribe(res => {
      if (res.success && res.data) this.activeToken.set(res.data);
    });
  }

  toggleSplitLine(lineId: number, qty: number, ev: Event): void {
    const checked = (ev.target as HTMLInputElement).checked;
    if (checked) this.selectedSplits.set(lineId, qty);
    else this.selectedSplits.delete(lineId);
  }

  mergeAllToSingleBill(): void {
    const tok = this.activeToken();
    const cust = this.cache.customers()[0];
    if (!tok || !cust) return;
    this.api.checkoutMergeToken(String(tok['tokenCode']), {
      branchId: this.context.branchId() ?? 1,
      documentTypeId: 1,
      financialYearId: 1,
      customerId: cust['id'],
      defaultGodownId: 1,
      paymentMode: 'Cash'
    }).subscribe(() => this.openToken());
  }

  splitSelectedLines(): void {
    const tok = this.activeToken();
    const cust = this.cache.customers()[0];
    if (!tok || !cust || this.selectedSplits.size === 0) return;
    this.api.checkoutSplitToken(String(tok['tokenCode']), {
      branchId: this.context.branchId() ?? 1,
      documentTypeId: 1,
      financialYearId: 1,
      defaultGodownId: 1,
      splits: [{
        billLabel: 'Split Selection',
        customerId: cust['id'],
        paymentMode: 'Cash',
        lineSelections: Array.from(this.selectedSplits.entries()).map(([tokenLineId, quantityToBill]) => ({ tokenLineId, quantityToBill }))
      }]
    }).subscribe(() => {
      this.selectedSplits.clear();
      this.openToken();
    });
  }

  asList(val: unknown): Record<string, any>[] {
    return Array.isArray(val) ? (val as Record<string, any>[]) : [];
  }
}
