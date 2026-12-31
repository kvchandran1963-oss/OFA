import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MasterCacheStore } from '../../core/cache/master-cache.store';
import { OfaApiService } from '../../core/services/ofa-api.service';
import { ErpAutocompleteComponent } from '../../shared/ui/erp-autocomplete.component';
import { PageHeaderComponent } from '../../shared/ui/page-header.component';

@Component({
  selector: 'ofa-pricing-kits',
  standalone: true,
  imports: [CommonModule, FormsModule, PageHeaderComponent, ErpAutocompleteComponent],
  template: `
    <ofa-page-header
      breadcrumb="Masters > Inventory > Price Lists, UOM &amp; Kits"
      title="Price Lists, Multi-UOM Conversions &amp; Kit / Combo Bundles"
      subtitle="Multi-item Price Lists, Box-to-Piece UOM factors, and Multi-Component Combo Kits with Autocomplete search">
    </ofa-page-header>

    <div class="ofa-tab-underline">
      <button type="button" [class.active]="tab() === 'pricelists'" (click)="tab.set('pricelists'); loadPriceLists()">1. Customer / Category Price Lists</button>
      <button type="button" [class.active]="tab() === 'uom'" (click)="tab.set('uom'); loadUom()">2. Multi-UOM Conversions</button>
      <button type="button" [class.active]="tab() === 'kits'" (click)="tab.set('kits'); loadKits()">3. Kit / Combo Bundles</button>
    </div>

    @if (tab() === 'pricelists') {
      <form class="ofa-card" style="margin-bottom:1rem;" (ngSubmit)="savePriceList()">
        <div class="ofa-card-head">
          <h3>Create / Update Price List</h3>
          <button type="submit" class="ofa-btn ofa-btn-primary">Save Price List ({{ plItems().length }} Items)</button>
        </div>
        <div class="ofa-form-grid">
          <div class="ofa-field"><label class="ofa-field-req">Code</label><input [(ngModel)]="plForm.code" name="plCode" placeholder="VIP-RATE" required /></div>
          <div class="ofa-field"><label class="ofa-field-req">Price List Name</label><input [(ngModel)]="plForm.name" name="plName" placeholder="VIP Wholesale" required /></div>
          <div class="ofa-field">
            <label>Scope</label>
            <select [(ngModel)]="plForm.scopeType" name="scope">
              <option value="General">General</option>
              <option value="Customer">Customer Specific</option>
              <option value="Category">Category Specific</option>
            </select>
          </div>
          @if (plForm.scopeType === 'Customer') {
            <div class="ofa-field">
              <label>Customer (Autocomplete)</label>
              <ofa-erp-autocomplete [(ngModel)]="plForm.customerId" name="custId" [items]="cache.customers()" placeholder="Type customer..."></ofa-erp-autocomplete>
            </div>
          }
          @if (plForm.scopeType === 'Category') {
            <div class="ofa-field">
              <label>Category</label>
              <select [(ngModel)]="plForm.categoryId" name="catId"><option [ngValue]="null">Select Category...</option>@for (cat of cache.categories(); track cat['id']) { <option [ngValue]="cat['id']">{{ cat['name'] }}</option> }</select>
            </div>
          }
        </div>
        <table class="erp-table" style="margin-top:0.75rem;">
          <thead><tr><th>#</th><th style="min-width:230px;">Item (Autocomplete)</th><th>Min Qty</th><th>Special Rate (₹)</th><th>Disc %</th><th></th></tr></thead>
          <tbody>
            @for (it of plItems(); track $index) {
              <tr>
                <td>{{ $index + 1 }}</td>
                <td><ofa-erp-autocomplete [(ngModel)]="it.itemId" [ngModelOptions]="{standalone: true}" [items]="cache.items()" remoteEndpoint="masters/items" subKey="salesRate" subPrefix="₹"></ofa-erp-autocomplete></td>
                <td><input type="number" step="0.01" min="1" [(ngModel)]="it.minimumQuantity" [ngModelOptions]="{standalone: true}" style="width:90px;" /></td>
                <td><input type="number" step="0.01" min="0" [(ngModel)]="it.rate" [ngModelOptions]="{standalone: true}" style="width:105px;" /></td>
                <td><input type="number" step="0.01" min="0" max="100" [(ngModel)]="it.discountPercent" [ngModelOptions]="{standalone: true}" style="width:85px;" /></td>
                <td>@if (plItems().length > 1) { <button type="button" class="del-btn" (click)="removePlItem($index)">×</button> }</td>
              </tr>
            }
          </tbody>
        </table>
        <button type="button" class="ofa-btn ofa-btn-outline" style="margin-top:0.6rem;" (click)="addPlItem()">+ Add Item</button>
      </form>

      <div class="ofa-card">
        <table class="erp-table">
          <thead><tr><th>Code</th><th>Name</th><th>Scope</th><th>Items</th></tr></thead>
          <tbody>
            @for (p of priceLists(); track $index) {
              <tr><td><code>{{ p['code'] }}</code></td><td><strong>{{ p['name'] }}</strong></td><td>{{ p['scopeType'] }}</td><td>{{ $any(p['items'])?.length ?? 0 }}</td></tr>
            }
          </tbody>
        </table>
      </div>
    }

    @if (tab() === 'uom') {
      <form class="ofa-card form-grid" (ngSubmit)="saveUom()">
        <div class="ofa-field">
          <label class="ofa-field-req">Item (Autocomplete)</label>
          <ofa-erp-autocomplete [(ngModel)]="uomForm.itemId" name="uItem" [items]="cache.items()" remoteEndpoint="masters/items" [required]="true" placeholder="Type item..."></ofa-erp-autocomplete>
        </div>
        <div class="ofa-field">
          <label class="ofa-field-req">Secondary Unit</label>
          <select [(ngModel)]="uomForm.secondaryUnitId" name="secUnit" required>
            <option [ngValue]="0">Select Unit (e.g. BOX)...</option>
            @for (u of cache.units(); track u['id']) { <option [ngValue]="u['id']">{{ u['name'] }}</option> }
          </select>
        </div>
        <div class="ofa-field"><label class="ofa-field-req">Base Units per Pack</label><input type="number" step="0.01" [(ngModel)]="uomForm.conversionFactorToBase" name="factor" required /></div>
        <div class="ofa-field"><label>Pack Override Rate (₹)</label><input type="number" step="0.01" [(ngModel)]="uomForm.overrideSalesRate" name="ovRate" placeholder="Optional" /></div>
        <div class="ofa-field" style="justify-content:end;"><button type="submit" class="ofa-btn ofa-btn-primary">Save Conversion</button></div>
      </form>

      <div class="ofa-card">
        <table class="erp-table">
          <thead><tr><th>Item</th><th>Secondary Unit</th><th>Factor to Base</th><th>Pack Override Rate</th></tr></thead>
          <tbody>
            @for (u of uoms(); track $index) {
              <tr><td>{{ itemName(u['itemId']) }}</td><td>{{ unitName(u['secondaryUnitId']) }}</td><td>{{ u['conversionFactorToBase'] }}x</td><td>{{ u['overrideSalesRate'] ?? 'Auto' }}</td></tr>
            }
          </tbody>
        </table>
      </div>
    }

    @if (tab() === 'kits') {
      <form class="ofa-card" style="margin-bottom:1rem;" (ngSubmit)="saveKit()">
        <div class="ofa-card-head">
          <h3>Create Kit / Combo Bundle</h3>
          <button type="submit" class="ofa-btn ofa-btn-primary">Save Kit Bundle ({{ kitComps().length }} Components)</button>
        </div>
        <div class="ofa-form-grid">
          <div class="ofa-field"><label class="ofa-field-req">Kit Code</label><input [(ngModel)]="kitForm.code" name="kCode" required /></div>
          <div class="ofa-field"><label class="ofa-field-req">Combo Name</label><input [(ngModel)]="kitForm.name" name="kName" required /></div>
          <div class="ofa-field"><label class="ofa-field-req">Bundle Price (₹)</label><input type="number" step="0.01" [(ngModel)]="kitForm.bundleSalesRate" name="kRate" required /></div>
        </div>
        <table class="erp-table" style="margin-top:0.75rem;">
          <thead><tr><th>#</th><th style="min-width:230px;">Component Item (Autocomplete)</th><th>Qty per Kit</th><th></th></tr></thead>
          <tbody>
            @for (c of kitComps(); track $index) {
              <tr>
                <td>{{ $index + 1 }}</td>
                <td><ofa-erp-autocomplete [(ngModel)]="c.componentItemId" [ngModelOptions]="{standalone: true}" [items]="cache.items()" remoteEndpoint="masters/items"></ofa-erp-autocomplete></td>
                <td><input type="number" step="0.01" min="0.01" [(ngModel)]="c.quantityPerKit" [ngModelOptions]="{standalone: true}" style="width:100px;" /></td>
                <td>@if (kitComps().length > 1) { <button type="button" class="del-btn" (click)="removeKitComp($index)">×</button> }</td>
              </tr>
            }
          </tbody>
        </table>
        <button type="button" class="ofa-btn ofa-btn-outline" style="margin-top:0.6rem;" (click)="addKitComp()">+ Add Component Item</button>
      </form>

      <div class="ofa-card">
        <table class="erp-table">
          <thead><tr><th>Code</th><th>Combo Kit Name</th><th class="num">Bundle Rate</th><th>Components</th></tr></thead>
          <tbody>
            @for (k of kits(); track $index) {
              <tr><td><code>{{ k['code'] }}</code></td><td><strong>{{ k['name'] }}</strong></td><td class="num">₹{{ $any(k)['bundleSalesRate'] | number:'1.2-2' }}</td><td>{{ $any(k['components'])?.length ?? 0 }}</td></tr>
            }
          </tbody>
        </table>
      </div>
    }
  `,
  styles: [`
    .form-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(175px, 1fr)); gap: 0.65rem; margin-bottom: 1rem; align-items: end; }
    .del-btn { border: none; background: transparent; color: #dc2626; font-size: 1.1rem; cursor: pointer; }
  `]
})
export class PricingKitsComponent implements OnInit {
  private readonly api = inject(OfaApiService);
  readonly cache = inject(MasterCacheStore);

  readonly tab = signal<'pricelists' | 'uom' | 'kits'>('pricelists');
  readonly priceLists = signal<Record<string, unknown>[]>([]);
  readonly uoms = signal<Record<string, unknown>[]>([]);
  readonly kits = signal<Record<string, unknown>[]>([]);

  plForm: any = { code: '', name: '', scopeType: 'Customer', customerId: null, categoryId: null };
  readonly plItems = signal([{ itemId: 0, minimumQuantity: 1, rate: 0, discountPercent: 0 }]);

  uomForm: any = { itemId: 0, secondaryUnitId: 0, conversionFactorToBase: 12, overrideSalesRate: null, isActive: true };
  kitForm: any = { code: '', name: '', bundleSalesRate: 0, autoDeductComponentsOnSale: true };
  readonly kitComps = signal([{ componentItemId: 0, quantityPerKit: 1 }]);

  addPlItem(): void { this.plItems.update(a => [...a, { itemId: 0, minimumQuantity: 1, rate: 0, discountPercent: 0 }]); }
  removePlItem(idx: number): void { this.plItems.update(a => a.filter((_, i) => i !== idx)); }
  addKitComp(): void { this.kitComps.update(a => [...a, { componentItemId: 0, quantityPerKit: 1 }]); }
  removeKitComp(idx: number): void { this.kitComps.update(a => a.filter((_, i) => i !== idx)); }

  ngOnInit(): void { this.loadPriceLists(); }
  itemName(id: unknown): string { return String(this.cache.items().find(i => Number(i['id']) === Number(id))?.['name'] ?? `#${id}`); }
  unitName(id: unknown): string { return String(this.cache.units().find(u => Number(u['id']) === Number(id))?.['name'] ?? `#${id}`); }
  loadPriceLists(): void { this.api.getPriceLists().subscribe(r => r.success && r.data && this.priceLists.set(r.data as Record<string, unknown>[])); }
  loadUom(): void { this.api.getUnitConversions().subscribe(r => r.success && r.data && this.uoms.set(r.data as Record<string, unknown>[])); }
  loadKits(): void { this.api.getKitBundles().subscribe(r => r.success && r.data && this.kits.set(r.data as Record<string, unknown>[])); }

  savePriceList(): void {
    const valid = this.plItems().filter(i => i.itemId > 0);
    if (!this.plForm.code || !this.plForm.name || valid.length === 0) return;
    this.api.upsertPriceList({ ...this.plForm, items: valid }).subscribe(() => this.loadPriceLists());
  }
  saveUom(): void {
    if (!this.uomForm.itemId || !this.uomForm.secondaryUnitId) return;
    this.api.saveUnitConversion(this.uomForm).subscribe(() => this.loadUom());
  }
  saveKit(): void {
    const valid = this.kitComps().filter(c => c.componentItemId > 0);
    if (!this.kitForm.code || !this.kitForm.name || valid.length === 0) return;
    this.api.createKitBundle({ ...this.kitForm, components: valid }).subscribe(() => this.loadKits());
  }
}
