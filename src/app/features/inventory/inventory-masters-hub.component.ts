import { CommonModule } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { MasterCacheStore } from '../../core/cache/master-cache.store';
import { OfaApiService } from '../../core/services/ofa-api.service';
import { SettingsStore } from '../../core/settings/settings.store';
import { PageHeaderComponent } from '../../shared/ui/page-header.component';

type MasterTab = 'hsn' | 'tax' | 'brand' | 'colour' | 'size' | 'design';

@Component({
  selector: 'ofa-inventory-masters-hub',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, PageHeaderComponent],
  template: `
    <ofa-page-header
      breadcrumb="Masters > Inventory > HSN, Tax & Attributes"
      title="HSN, Tax &amp; Inventory Attribute Masters"
      subtitle="Colour, Size &amp; Design appear across Items, Purchases, Sales, and Reports only when ticked in Inventory Settings">
      <a routerLink="/settings" class="ofa-btn ofa-btn-outline">Configure Inventory Ticks</a>
    </ofa-page-header>

    <div class="ofa-card tab-bar">
      <button type="button" class="ofa-btn" [class.ofa-btn-primary]="tab() === 'hsn'" (click)="tab.set('hsn')">HSN Codes ({{ cache.hsnCodes().length }})</button>
      <button type="button" class="ofa-btn" [class.ofa-btn-primary]="tab() === 'tax'" (click)="tab.set('tax')">Tax Slabs ({{ cache.taxes().length }})</button>
      @if (settings.getBool('inventory.brandEnabled', true)) {
        <button type="button" class="ofa-btn" [class.ofa-btn-primary]="tab() === 'brand'" (click)="tab.set('brand')">Brands ({{ cache.brands().length }})</button>
      }
      @if (settings.getBool('inventory.itemColourEnabled')) {
        <button type="button" class="ofa-btn" [class.ofa-btn-primary]="tab() === 'colour'" (click)="tab.set('colour')">Colours ({{ cache.colours().length }})</button>
      }
      @if (settings.getBool('inventory.itemSizeEnabled')) {
        <button type="button" class="ofa-btn" [class.ofa-btn-primary]="tab() === 'size'" (click)="tab.set('size')">Sizes ({{ cache.sizes().length }})</button>
      }
      @if (settings.getBool('inventory.itemDesignEnabled')) {
        <button type="button" class="ofa-btn" [class.ofa-btn-primary]="tab() === 'design'" (click)="tab.set('design')">Designs ({{ cache.designs().length }})</button>
      }
    </div>

    <form class="ofa-card" style="margin-bottom:1rem;" (ngSubmit)="addEntry()">
      <div class="ofa-form-grid">
        <div class="ofa-field">
          <label class="ofa-field-req">Code</label>
          <input [(ngModel)]="code" name="code" placeholder="e.g. 6109 / RED / XL" required />
        </div>
        <div class="ofa-field">
          <label class="ofa-field-req">{{ tab() === 'hsn' ? 'HSN Description' : 'Display Name' }}</label>
          <input [(ngModel)]="name" name="name" placeholder="Name or description" required />
        </div>
        @if (tab() === 'tax') {
          <div class="ofa-field">
            <label>GST Rate (%)</label>
            <input [(ngModel)]="gstPercent" name="gst" type="number" step="0.01" placeholder="18" />
          </div>
        }
        <button type="submit" class="ofa-btn ofa-btn-primary">+ Add Entry</button>
      </div>
    </form>

    <div class="ofa-card">
      <table class="erp-table">
        <thead><tr><th>Code</th><th>Name / Description</th></tr></thead>
        <tbody>
          @for (row of currentRows(); track row['id']) {
            <tr>
              <td><strong>{{ row['code'] }}</strong></td>
              <td>{{ row['name'] || row['description'] }}</td>
            </tr>
          }
        </tbody>
      </table>
    </div>
  `,
  styles: [`
    .tab-bar { display: flex; gap: 0.5rem; flex-wrap: wrap; margin-bottom: 1rem; }
    .form-row { display: flex; gap: 0.65rem; flex-wrap: wrap; margin-bottom: 1rem; }
    input { padding: 0.42rem 0.6rem; border: 1px solid var(--ofa-border); border-radius: var(--ofa-radius); }
    .erp-table { width: 100%; border-collapse: collapse; }
    .erp-table th, .erp-table td { padding: var(--ofa-density-pad) 0.6rem; border-bottom: 1px solid var(--ofa-border); text-align: left; }
  `]
})
export class InventoryMastersHubComponent {
  readonly cache = inject(MasterCacheStore);
  readonly settings = inject(SettingsStore);
  private readonly api = inject(OfaApiService);

  readonly tab = signal<MasterTab>('hsn');
  code = '';
  name = '';
  gstPercent = 18;

  currentRows(): Record<string, unknown>[] {
    switch (this.tab()) {
      case 'hsn': return this.cache.hsnCodes();
      case 'tax': return this.cache.taxes();
      case 'brand': return this.cache.brands();
      case 'colour': return this.cache.colours();
      case 'size': return this.cache.sizes();
      case 'design': return this.cache.designs();
    }
  }

  addEntry(): void {
    const t = this.tab();
    const obs = t === 'hsn'
      ? this.api.createHsnCode({ code: this.code, description: this.name, isActive: true })
      : t === 'tax'
        ? this.api.createTaxMaster({ code: this.code, name: this.name, totalRatePercent: this.gstPercent, cgstPercent: this.gstPercent / 2, sgstPercent: this.gstPercent / 2, igstPercent: this.gstPercent, isActive: true })
        : t === 'brand'
          ? this.api.createBrand({ code: this.code, name: this.name, isActive: true })
          : t === 'colour'
            ? this.api.createColour({ code: this.code, name: this.name, isActive: true })
            : t === 'size'
              ? this.api.createSize({ code: this.code, name: this.name, sortOrder: 1, isActive: true })
              : this.api.createDesign({ code: this.code, name: this.name, isActive: true });

    obs.subscribe(async () => {
      await this.cache.syncNow();
      this.code = '';
      this.name = '';
    });
  }
}
