import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MasterCacheStore } from '../../core/cache/master-cache.store';
import { WorkContextStore } from '../../core/context/work-context.store';
import { BarcodeTemplateRecord, InvoicePrintService, PrintableBarcodeBatch } from '../../core/print/invoice-print.service';
import { OfaApiService } from '../../core/services/ofa-api.service';
import { SettingsStore } from '../../core/settings/settings.store';
import { ErpAutocompleteComponent } from '../../shared/ui/erp-autocomplete.component';
import { PageHeaderComponent } from '../../shared/ui/page-header.component';

type ItemTab = 'details' | 'margin' | 'autoupdate' | 'stock' | 'qtyprice' | 'attributes' | 'features' | 'media' | 'alternates';

@Component({
  selector: 'ofa-items-master',
  standalone: true,
  imports: [CommonModule, FormsModule, PageHeaderComponent, ErpAutocompleteComponent],
  template: `
    <ofa-page-header
      breadcrumb="Masters > Inventory > Item Master"
      title="Item Master"
      [subtitle]="settings.getBool('inventory.multiPriceTiersEnabled')
        ? 'Server-backed filterable item catalog with Margin Matrix, Godown Stock, Qty Slabs & Barcodes (' + totalCount() + ' items)'
        : 'Fast single-page Item Catalog with Auto Barcodes & GST Tax Slabs (' + totalCount() + ' items)'">
      @if (settings.getBool('inventory.multiPriceTiersEnabled') || settings.getBool('inventory.advancedItemFieldsEnabled')) {
        <button type="button" class="ofa-btn ofa-btn-outline" (click)="showBulkModal.set(true)">
          <i class="fa-solid fa-percent"></i> Bulk Rate Update
        </button>
      }
      <button type="button" class="ofa-btn ofa-btn-outline" (click)="exportCsv()">
        <i class="fa-solid fa-file-csv"></i> Export CSV
      </button>
      <button type="button" class="ofa-btn ofa-btn-primary" (click)="openNew()">
        <i class="fa-solid fa-plus"></i> New Item
      </button>
    </ofa-page-header>

    <!-- Bulk Rate Update Modal -->
    @if (showBulkModal()) {
      <div class="ofa-modal-backdrop" (click)="showBulkModal.set(false)">
        <form class="ofa-modal" style="max-width:520px;" (click)="$event.stopPropagation()" (ngSubmit)="runBulkRateUpdate()">
          <div class="ofa-modal-head">
            <h3><i class="fa-solid fa-percent"></i> Bulk Item Rate Update</h3>
            <button type="button" class="ofa-btn ofa-btn-outline" (click)="showBulkModal.set(false)">×</button>
          </div>
          <div class="ofa-form-grid">
            <div class="ofa-field">
              <label>Filter Category</label>
              <select [(ngModel)]="bulk.categoryId" name="bCat">
                <option [ngValue]="null">All Categories</option>
                @for (c of cache.categories(); track c['id']) { <option [ngValue]="c['id']">{{ c['name'] }}</option> }
              </select>
            </div>
            <div class="ofa-field">
              <label>Filter Brand</label>
              <select [(ngModel)]="bulk.brandId" name="bBrnd">
                <option [ngValue]="null">All Brands</option>
                @for (b of cache.brands(); track b['id']) { <option [ngValue]="b['id']">{{ b['name'] }}</option> }
              </select>
            </div>
            <div class="ofa-field">
              <label>Target Price Field</label>
              <select [(ngModel)]="bulk.targetField" name="bFld">
                <option value="SalesRate">Sales Rate</option>
                <option value="WholesaleRate">Wholesale Rate</option>
                <option value="SpecialRate">Special Rate</option>
                <option value="Mrp">MRP</option>
              </select>
            </div>
            <div class="ofa-field">
              <label>Adjustment Mode</label>
              <select [(ngModel)]="bulk.mode" name="bMode">
                <option value="Increase">Increase (+%)</option>
                <option value="Decrease">Decrease (-%)</option>
              </select>
            </div>
            <div class="ofa-field">
              <label class="ofa-field-req">Percentage (%)</label>
              <input type="number" step="0.01" min="0.01" [(ngModel)]="bulk.percentage" name="bPct" required />
            </div>
          </div>
          <div class="modal-actions">
            <button type="button" class="ofa-btn ofa-btn-outline" (click)="showBulkModal.set(false)">Cancel</button>
            <button type="submit" class="ofa-btn ofa-btn-primary">Apply Bulk Update</button>
          </div>
        </form>
      </div>
    }

    <!-- 9-Tab Enterprise Item Editor Modal -->
    @if (showForm()) {
      <div class="ofa-modal-backdrop" (click)="showForm.set(false)">
        <form class="ofa-modal" style="max-width:1060px;" (click)="$event.stopPropagation()" (ngSubmit)="save()">
          <div class="ofa-modal-head">
            <h3>
              <i class="fa-solid fa-box-open"></i>
              {{ editingId() > 0 ? 'Edit Item: ' + form['name'] : 'Create Inventory Item' }}
            </h3>
            <button type="button" class="ofa-btn ofa-btn-outline" (click)="showForm.set(false)">×</button>
          </div>

          @if (hasExtraItemTabs()) {
            <div class="ofa-tab-underline">
              <button type="button" [class.active]="activeTab() === 'details'" (click)="activeTab.set('details')">1. Item Details</button>
              @if (settings.getBool('inventory.multiPriceTiersEnabled')) {
                <button type="button" [class.active]="activeTab() === 'margin'" (click)="activeTab.set('margin')">2. Price Margin</button>
                @if (settings.getBool('purchase.autoRateCalculation')) {
                  <button type="button" [class.active]="activeTab() === 'autoupdate'" (click)="activeTab.set('autoupdate')">3. Rate Auto Update</button>
                }
              }
              @if (settings.getBool('inventory.godownEnabled')) {
                <button type="button" [class.active]="activeTab() === 'stock'" (click)="activeTab.set('stock')">4. Item Stock (Godowns)</button>
              }
              @if (settings.getBool('inventory.multiPriceTiersEnabled') && settings.getBool('inventory.qtyWisePricingEnabled')) {
                <button type="button" [class.active]="activeTab() === 'qtyprice'" (click)="activeTab.set('qtyprice')">5. Quantity Wise Price</button>
              }
              @if (hasVariantTab()) {
                <button type="button" [class.active]="activeTab() === 'attributes'" (click)="activeTab.set('attributes')">6. Variants &amp; Tracking</button>
              }
              @if (settings.getBool('inventory.itemSpecsEnabled')) {
                <button type="button" [class.active]="activeTab() === 'features'" (click)="activeTab.set('features')">7. Features / Specs</button>
              }
              @if (settings.getBool('inventory.itemImagesEnabled')) {
                <button type="button" [class.active]="activeTab() === 'media'" (click)="activeTab.set('media')">8. Images &amp; Videos</button>
              }
              @if (settings.getBool('inventory.itemAlternateEnabled')) {
                <button type="button" [class.active]="activeTab() === 'alternates'" (click)="activeTab.set('alternates')">9. Alternate Items</button>
              }
            </div>
          }

          @if (errorMsg()) {
            <div class="err-box"><i class="fa-solid fa-circle-exclamation"></i> {{ errorMsg() }}</div>
          }

          @if (activeTab() === 'details') {
            <div class="ofa-form-grid">
              <div class="ofa-field">
                <label class="ofa-field-req">Item Code / SKU</label>
                <input [(ngModel)]="form['code']" name="iCode" placeholder="e.g. ITM-101" required />
              </div>
              <div class="ofa-field">
                <label class="ofa-field-req">Item Name</label>
                <input [(ngModel)]="form['name']" name="iName" placeholder="Product description" required />
              </div>
              @if (settings.getBool('inventory.advancedItemFieldsEnabled')) {
                <div class="ofa-field">
                  <label>Language / Regional Name</label>
                  <input [(ngModel)]="form['regionalName']" name="iRegName" placeholder="Malayalam / Local name" />
                </div>
              }
              <div class="ofa-field">
                <label [class.ofa-field-req]="!form['isAutoBarcode']">
                  Barcode {{ form['isAutoBarcode'] ? '(Auto-Generated · Locked)' : '(Manual Entry)' }}
                </label>
                <div style="display:flex;gap:0.4rem;">
                  <input
                    [(ngModel)]="form['barcode']"
                    name="iBar"
                    [disabled]="!!form['isAutoBarcode']"
                    [readonly]="!!form['isAutoBarcode']"
                    [required]="!form['isAutoBarcode']"
                    [placeholder]="form['isAutoBarcode'] ? (editingId() > 0 ? form['barcode'] : 'Auto-generated on save') : 'Scan or type manual barcode'"
                    style="flex:1;" />
                  <label class="ofa-check-pill"><input type="checkbox" [(ngModel)]="form['isAutoBarcode']" (ngModelChange)="onAutoBarcodeChanged($event)" name="iAutoBar" /> Auto</label>
                </div>
              </div>
              @if (settings.getBool('inventory.advancedItemFieldsEnabled')) {
                <div class="ofa-field"><label>Part No 1</label><input [(ngModel)]="form['partNumber1']" name="iP1" placeholder="OEM Part #" /></div>
                <div class="ofa-field"><label>Part No 2</label><input [(ngModel)]="form['partNumber2']" name="iP2" placeholder="Alt Part #" /></div>
              }
              @if (settings.getBool('inventory.makeModelEnabled')) {
                <div class="ofa-field"><label>Make / Model</label><input [(ngModel)]="form['makeModel']" name="iMake" placeholder="Vehicle / Hardware Model" /></div>
              }
              <div class="ofa-field">
                <label class="ofa-field-req">Category</label>
                <select [(ngModel)]="form['categoryId']" name="iCat" required>
                  @for (c of cache.categories(); track c['id']) { <option [ngValue]="c['id']">{{ c['name'] }}</option> }
                </select>
              </div>
              @if (settings.getBool('inventory.subCategoryEnabled')) {
                <div class="ofa-field">
                  <label>Sub-Category</label>
                  <select [(ngModel)]="form['subCategoryId']" name="iSubCat">
                    <option [ngValue]="null">None</option>
                    @for (sc of subCategories(); track sc['id']) { <option [ngValue]="sc['id']">{{ sc['name'] }}</option> }
                  </select>
                </div>
              }
              @if (settings.getBool('inventory.itemTypeEnabled')) {
                <div class="ofa-field">
                  <label>Item Type</label>
                  <select [(ngModel)]="form['itemTypeId']" name="iType">
                    <option [ngValue]="null">Select Type...</option>
                    @for (t of itemTypes(); track t['id']) { <option [ngValue]="t['id']">{{ t['name'] }}</option> }
                  </select>
                </div>
              }
              @if (settings.getBool('inventory.advancedItemFieldsEnabled') && settings.getBool('sales.groupDiscountEnabled')) {
                <div class="ofa-field">
                  <label>Discount Group</label>
                  <select [(ngModel)]="form['discountGroupId']" name="iDiscGrp">
                    <option [ngValue]="null">None (0%)</option>
                    @for (dg of discountGroups(); track dg['id']) { <option [ngValue]="dg['id']">{{ dg['name'] }} ({{ dg['discountPercent'] }}%)</option> }
                  </select>
                </div>
              }
              @if (settings.getBool('inventory.advancedItemFieldsEnabled')) {
                <div class="ofa-field">
                  <label>Material Type</label>
                  <select [(ngModel)]="form['materialTypeId']" name="iMatType">
                    <option [ngValue]="null">Select Material Type...</option>
                    @for (mt of materialTypes(); track mt['id']) { <option [ngValue]="mt['id']">{{ mt['name'] }}</option> }
                  </select>
                </div>
              }
              @if (settings.getBool('inventory.brandEnabled', true)) {
                <div class="ofa-field">
                  <label>Brand</label>
                  <select [(ngModel)]="form['brandId']" name="iBrand">
                    <option [ngValue]="null">Generic / Unbranded</option>
                    @for (b of cache.brands(); track b['id']) { <option [ngValue]="b['id']">{{ b['name'] }}</option> }
                  </select>
                </div>
              }
              <div class="ofa-field">
                <label class="ofa-field-req">Base Unit (UOM)</label>
                <select [(ngModel)]="form['baseUnitId']" name="iUom" required>
                  @for (u of cache.units(); track u['id']) { <option [ngValue]="u['id']">{{ u['name'] }} ({{ u['code'] }})</option> }
                </select>
              </div>
              @if (settings.getBool('inventory.multiUnitEnabled')) {
                <div class="ofa-field">
                  <label>Sub Unit 1</label>
                  <select [(ngModel)]="form['subUnit1Id']" name="iSubU1">
                    <option [ngValue]="null">None</option>
                    @for (u of cache.units(); track u['id']) { <option [ngValue]="u['id']">{{ u['name'] }}</option> }
                  </select>
                </div>
                <div class="ofa-field">
                  <label>Sub Unit 2</label>
                  <select [(ngModel)]="form['subUnit2Id']" name="iSubU2">
                    <option [ngValue]="null">None</option>
                    @for (u of cache.units(); track u['id']) { <option [ngValue]="u['id']">{{ u['name'] }}</option> }
                  </select>
                </div>
              }
              @if (settings.getBool('inventory.advancedItemFieldsEnabled')) {
                <div class="ofa-field"><label>Item Weight (KG)</label><input type="number" step="0.001" [(ngModel)]="form['weightInKg']" name="iWt" /></div>
              }
              @if (settings.getBool('company.taxSystem.isGst', true)) {
                <div class="ofa-field"><label>HSN / SAC Code</label><input [(ngModel)]="form['hsnCode']" name="iHsn" placeholder="e.g. 6205" /></div>
                <div class="ofa-field">
                  <label>GST Tax Slab</label>
                  <select [(ngModel)]="form['taxMasterId']" name="iTax">
                    @for (t of cache.taxes(); track t['id']) { <option [ngValue]="t['id']">{{ t['name'] }}</option> }
                  </select>
                </div>
              }
              @if (settings.getBool('tax.cessEnabled') || settings.getBool('tax.additionalItemCessEnabled')) {
                <div class="ofa-field">
                  <label>Additional Cess</label>
                  <select [(ngModel)]="form['cessMasterId']" name="iCess">
                    <option [ngValue]="null">No Extra Cess</option>
                    @for (cs of cesses(); track cs['id']) { <option [ngValue]="cs['id']">{{ cs['name'] }}</option> }
                  </select>
                </div>
              }
              @if (!settings.getBool('inventory.multiPriceTiersEnabled')) {
                <div class="ofa-field"><label>Purchase Rate (₹)</label><input type="number" step="0.01" [(ngModel)]="form['purchaseRate']" name="bPrate" /></div>
                <div class="ofa-field"><label class="ofa-field-req">Sales Rate (₹)</label><input type="number" step="0.01" [(ngModel)]="form['salesRate']" name="bSrate" required /></div>
                <div class="ofa-field"><label>MRP (₹)</label><input type="number" step="0.01" [(ngModel)]="form['mrp']" name="bMrp" /></div>
              }
              @if (!settings.getBool('inventory.godownEnabled')) {
                <div class="ofa-field"><label>Opening Stock Qty</label><input type="number" step="0.01" [(ngModel)]="form['openingStockQty']" name="bOpQty" /></div>
              }
              @if (settings.getBool('inventory.itemRackEnabled')) {
                <div class="ofa-field">
                  <label>Rack</label>
                  <select [(ngModel)]="form['rackId']" name="iRack">
                    <option [ngValue]="null">None</option>
                    @for (rk of racks(); track rk['id']) { <option [ngValue]="rk['id']">{{ rk['name'] }}</option> }
                  </select>
                </div>
                <div class="ofa-field"><label>Rack Row #</label><input type="number" min="1" [(ngModel)]="form['rackRowNumber']" name="iRow" /></div>
              }
              @if (settings.getBool('inventory.advancedItemFieldsEnabled')) {
                <div class="ofa-field">
                  <label>Preferred Supplier</label>
                  <ofa-erp-autocomplete
                    [(ngModel)]="form['preferredSupplierId']"
                    name="iSup"
                    [items]="cache.suppliers()"
                    [searchKeys]="['name', 'code', 'phone', 'gstin']"
                    subKey="phone"
                    placeholder="Type supplier name or code..."></ofa-erp-autocomplete>
                </div>
                <div class="ofa-field">
                  <label>Analytics Centre</label>
                  <select [(ngModel)]="form['analyticsCentreId']" name="iAn">
                    <option [ngValue]="null">Default</option>
                    @for (a of analyticsCentres(); track a['id']) { <option [ngValue]="a['id']">{{ a['name'] }}</option> }
                  </select>
                </div>
                <div class="ofa-field"><label>Warranty Period</label><input [(ngModel)]="form['warrantyPeriod']" name="iWar" placeholder="e.g. 12 Months" /></div>
              }
              @if (settings.getBool('partners.salesmanTrackingEnabled')) {
                <div class="ofa-field"><label>Sales Commission (%)</label><input type="number" step="0.01" [(ngModel)]="form['commissionPercent']" name="iComm" /></div>
              }
              @if (settings.getBool('inventory.advancedItemFieldsEnabled')) {
                <div class="ofa-field" style="grid-column:1 / -1;"><label>Description / Notes</label><textarea rows="2" [(ngModel)]="form['description']" name="iDesc"></textarea></div>
              }
              <div class="ofa-field" style="justify-content:end;"><label class="ofa-check-pill"><input type="checkbox" [(ngModel)]="form['isActive']" name="iAct" /> Active Item</label></div>
              <div class="ofa-field" style="justify-content:end;"><label class="ofa-check-pill"><input type="checkbox" [(ngModel)]="form['taxIncludedInSalesRate']" name="iTaxInc" /> Tax Included in Rate</label></div>
              @if (settings.getBool('tax.salesTaxOnMrp') || settings.getBool('tax.purchaseTaxOnMrp')) {
                <div class="ofa-field" style="justify-content:end;"><label class="ofa-check-pill"><input type="checkbox" [(ngModel)]="form['taxOnMrp']" name="iTaxMrp" /> Calculate Tax on MRP</label></div>
              }
            </div>
          }

          @if (activeTab() === 'margin') {
            <div class="ofa-form-grid">
              <div class="ofa-field"><label>Purchase / Stock Rate (₹)</label><input type="number" step="0.01" [(ngModel)]="form['purchaseRate']" name="mPrate" /></div>
              <div class="ofa-field"><label>Landing Cost (₹)</label><input type="number" step="0.01" [(ngModel)]="form['landingCost']" name="mLc" /></div>
              <div class="ofa-field"><label>Opening Stock Rate (₹)</label><input type="number" step="0.01" [(ngModel)]="form['openingStockRate']" name="mOpRate" /></div>
              <div class="ofa-field"><label class="ofa-field-req">Sales Rate (₹)</label><input type="number" step="0.01" [(ngModel)]="form['salesRate']" name="mSrate" required /></div>
              <div class="ofa-field"><label>MRP (₹)</label><input type="number" step="0.01" [(ngModel)]="form['mrp']" name="mMrp" /></div>
              <div class="ofa-field"><label>Wholesale Rate (₹)</label><input type="number" step="0.01" [(ngModel)]="form['wholesaleRate']" name="mWh" /></div>
              <div class="ofa-field"><label>Special Rate (₹)</label><input type="number" step="0.01" [(ngModel)]="form['specialRate']" name="mSpc" /></div>
              <div class="ofa-field"><label>Minimum Floor Rate (₹)</label><input type="number" step="0.01" [(ngModel)]="form['minimumRate']" name="mMin" /></div>
            </div>

            <div class="ofa-form-section">Purchase Rate Margin Analysis</div>
            <table class="erp-table">
              <thead><tr><th>Tier</th><th style="text-align:right;">Selling Rate (₹)</th><th style="text-align:right;">Purchase Rate (₹)</th><th style="text-align:right;">Margin (₹)</th><th style="text-align:right;">Margin %</th></tr></thead>
              <tbody>
                <tr><td>Sales Rate</td><td style="text-align:right;">{{ form['salesRate'] | number:'1.2-2' }}</td><td style="text-align:right;">{{ form['purchaseRate'] | number:'1.2-2' }}</td><td style="text-align:right;">{{ (form['salesRate'] - form['purchaseRate']) | number:'1.2-2' }}</td><td style="text-align:right;"><strong>{{ marginPct(form['salesRate'], form['purchaseRate']) | number:'1.2-2' }}%</strong></td></tr>
                <tr><td>MRP</td><td style="text-align:right;">{{ form['mrp'] | number:'1.2-2' }}</td><td style="text-align:right;">{{ form['purchaseRate'] | number:'1.2-2' }}</td><td style="text-align:right;">{{ (form['mrp'] - form['purchaseRate']) | number:'1.2-2' }}</td><td style="text-align:right;"><strong>{{ marginPct(form['mrp'], form['purchaseRate']) | number:'1.2-2' }}%</strong></td></tr>
                <tr><td>Wholesale Rate</td><td style="text-align:right;">{{ form['wholesaleRate'] | number:'1.2-2' }}</td><td style="text-align:right;">{{ form['purchaseRate'] | number:'1.2-2' }}</td><td style="text-align:right;">{{ (form['wholesaleRate'] - form['purchaseRate']) | number:'1.2-2' }}</td><td style="text-align:right;"><strong>{{ marginPct(form['wholesaleRate'], form['purchaseRate']) | number:'1.2-2' }}%</strong></td></tr>
                <tr><td>Special Rate</td><td style="text-align:right;">{{ form['specialRate'] | number:'1.2-2' }}</td><td style="text-align:right;">{{ form['purchaseRate'] | number:'1.2-2' }}</td><td style="text-align:right;">{{ (form['specialRate'] - form['purchaseRate']) | number:'1.2-2' }}</td><td style="text-align:right;"><strong>{{ marginPct(form['specialRate'], form['purchaseRate']) | number:'1.2-2' }}%</strong></td></tr>
              </tbody>
            </table>

            <div class="ofa-form-section">Landing Cost Margin Analysis</div>
            <table class="erp-table">
              <thead><tr><th>Tier</th><th style="text-align:right;">Selling Rate (₹)</th><th style="text-align:right;">Landing Cost (₹)</th><th style="text-align:right;">Margin (₹)</th><th style="text-align:right;">Margin %</th></tr></thead>
              <tbody>
                <tr><td>Sales Rate</td><td style="text-align:right;">{{ form['salesRate'] | number:'1.2-2' }}</td><td style="text-align:right;">{{ effectiveLc() | number:'1.2-2' }}</td><td style="text-align:right;">{{ (form['salesRate'] - effectiveLc()) | number:'1.2-2' }}</td><td style="text-align:right;"><strong>{{ marginPct(form['salesRate'], effectiveLc()) | number:'1.2-2' }}%</strong></td></tr>
                <tr><td>MRP</td><td style="text-align:right;">{{ form['mrp'] | number:'1.2-2' }}</td><td style="text-align:right;">{{ effectiveLc() | number:'1.2-2' }}</td><td style="text-align:right;">{{ (form['mrp'] - effectiveLc()) | number:'1.2-2' }}</td><td style="text-align:right;"><strong>{{ marginPct(form['mrp'], effectiveLc()) | number:'1.2-2' }}%</strong></td></tr>
                <tr><td>Wholesale Rate</td><td style="text-align:right;">{{ form['wholesaleRate'] | number:'1.2-2' }}</td><td style="text-align:right;">{{ effectiveLc() | number:'1.2-2' }}</td><td style="text-align:right;">{{ (form['wholesaleRate'] - effectiveLc()) | number:'1.2-2' }}</td><td style="text-align:right;"><strong>{{ marginPct(form['wholesaleRate'], effectiveLc()) | number:'1.2-2' }}%</strong></td></tr>
              </tbody>
            </table>
          }

          @if (activeTab() === 'autoupdate') {
            <div class="ofa-form-grid">
              <div class="ofa-field">
                <label>Select Target Rate to Update</label>
                <select [(ngModel)]="autoRule.target" name="arTgt">
                  <option value="salesRate">Sales Rate</option>
                  <option value="wholesaleRate">Wholesale Rate</option>
                  <option value="specialRate">Special Rate</option>
                  <option value="mrp">MRP</option>
                </select>
              </div>
              <div class="ofa-field">
                <label>Base Cost Rate</label>
                <select [(ngModel)]="autoRule.base" name="arBase">
                  <option value="purchaseRate">Purchase Rate (₹{{ form['purchaseRate'] }})</option>
                  <option value="landingCost">Landing Cost (₹{{ effectiveLc() }})</option>
                  <option value="mrp">MRP (₹{{ form['mrp'] }})</option>
                </select>
              </div>
              <div class="ofa-field">
                <label>Markup / Add Percentage (%)</label>
                <input type="number" step="0.01" [(ngModel)]="autoRule.pct" name="arPct" />
              </div>
              <div class="ofa-field" style="justify-content:end;">
                <button type="button" class="ofa-btn ofa-btn-primary" (click)="applyRateAutoRule()">
                  <i class="fa-solid fa-calculator"></i> Apply Calculated Rate
                </button>
              </div>
            </div>
          }

          @if (activeTab() === 'stock') {
            <div class="ofa-form-grid">
              <div class="ofa-field"><label>Total Opening Qty</label><input type="number" step="0.01" [(ngModel)]="form['openingStockQty']" name="stOpQ" /></div>
              <div class="ofa-field"><label>Reorder Point Level</label><input type="number" step="0.01" [(ngModel)]="form['reorderLevel']" name="stReo" /></div>
              <div class="ofa-field"><label>Minimum Stock Level</label><input type="number" step="0.01" [(ngModel)]="form['minStockLevel']" name="stMin" /></div>
              <div class="ofa-field"><label>Maximum Stock Level</label><input type="number" step="0.01" [(ngModel)]="form['maxStockLevel']" name="stMax" /></div>
            </div>
            <div class="ofa-form-section">Opening Stock Breakdown Across Godowns</div>
            <table class="erp-table">
              <thead><tr><th>Godown / Warehouse</th><th>Opening Qty</th><th>Unit Cost (₹)</th><th>MRP (₹)</th><th>Sales Rate (₹)</th></tr></thead>
              <tbody>
                @for (g of godownStocks(); track g.godownId) {
                  <tr>
                    <td><strong>{{ g.godownName }}</strong></td>
                    <td><input type="number" step="0.01" [(ngModel)]="g.openingQuantity" [name]="'gq_' + g.godownId" style="width:110px;" /></td>
                    <td><input type="number" step="0.01" [(ngModel)]="g.unitCost" [name]="'gc_' + g.godownId" style="width:110px;" /></td>
                    <td><input type="number" step="0.01" [(ngModel)]="g.mrp" [name]="'gm_' + g.godownId" style="width:110px;" /></td>
                    <td><input type="number" step="0.01" [(ngModel)]="g.salesRate" [name]="'gs_' + g.godownId" style="width:110px;" /></td>
                  </tr>
                }
              </tbody>
            </table>
          }

          @if (activeTab() === 'qtyprice') {
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:0.6rem;">
              <small style="color:var(--ofa-muted);">Configure tiered wholesale rates when billed quantity meets Above / Below / Between rules</small>
              <button type="button" class="ofa-btn ofa-btn-outline" (click)="addQtySlab()">+ Add Qty Slab</button>
            </div>
            <table class="erp-table">
              <thead><tr><th>Slab Rule</th><th>Min Qty</th><th>Max Qty</th><th>Slab Rate (₹)</th><th>Disc %</th><th></th></tr></thead>
              <tbody>
                @for (s of qtySlabs(); track $index) {
                  <tr>
                    <td>
                      <select [(ngModel)]="s.slabType" [name]="'st_' + $index">
                        <option value="Above">Above (&gt;=)</option>
                        <option value="Below">Below (&lt;=)</option>
                        <option value="Between">Between Min &amp; Max</option>
                      </select>
                    </td>
                    <td><input type="number" step="0.01" [(ngModel)]="s.minQuantity" [name]="'smin_' + $index" style="width:95px;" /></td>
                    <td><input type="number" step="0.01" [(ngModel)]="s.maxQuantity" [name]="'smax_' + $index" style="width:95px;" /></td>
                    <td><input type="number" step="0.01" [(ngModel)]="s.rate" [name]="'sr_' + $index" style="width:105px;" /></td>
                    <td><input type="number" step="0.01" [(ngModel)]="s.discountPercent" [name]="'sd_' + $index" style="width:85px;" /></td>
                    <td><button type="button" class="act-btn del" (click)="removeQtySlab($index)">×</button></td>
                  </tr>
                }
              </tbody>
            </table>
          }

          @if (activeTab() === 'attributes') {
            <div class="ofa-form-grid">
              @if (settings.getBool('inventory.itemColourEnabled')) {
                <div class="ofa-field">
                  <label>Colour Variant</label>
                  <select [(ngModel)]="form['colourId']" name="aCol">
                    <option [ngValue]="null">None</option>
                    @for (c of cache.colours(); track c['id']) { <option [ngValue]="c['id']">{{ c['name'] }}</option> }
                  </select>
                </div>
              }
              @if (settings.getBool('inventory.itemSizeEnabled')) {
                <div class="ofa-field">
                  <label>Size Variant</label>
                  <select [(ngModel)]="form['sizeId']" name="aSize">
                    <option [ngValue]="null">None</option>
                    @for (s of cache.sizes(); track s['id']) { <option [ngValue]="s['id']">{{ s['name'] }}</option> }
                  </select>
                </div>
              }
              @if (settings.getBool('inventory.itemDesignEnabled')) {
                <div class="ofa-field">
                  <label>Design / Pattern</label>
                  <select [(ngModel)]="form['designId']" name="aDes">
                    <option [ngValue]="null">None</option>
                    @for (d of cache.designs(); track d['id']) { <option [ngValue]="d['id']">{{ d['name'] }}</option> }
                  </select>
                </div>
              }
              @if (settings.getBool('tax.cigaretteCessEnabled')) {
                <div class="ofa-field"><label>Cigarette Cess / Unit (₹)</label><input type="number" step="0.01" [(ngModel)]="form['cigaretteCessPerUnit']" name="aCigU" /></div>
                <div class="ofa-field"><label>Cigarette Cess (%)</label><input type="number" step="0.01" [(ngModel)]="form['cigaretteCessPercent']" name="aCigP" /></div>
              }
              @if (settings.getBool('inventory.batchTrackingEnabled')) {
                <div class="ofa-field" style="justify-content:end;"><label class="ofa-check-pill"><input type="checkbox" [(ngModel)]="form['trackBatch']" name="aBat" /> Track Batch Numbers</label></div>
                <div class="ofa-field" style="justify-content:end;"><label class="ofa-check-pill"><input type="checkbox" [(ngModel)]="form['trackExpiry']" name="aExp" /> Track Expiry Dates</label></div>
              }
              @if (settings.getBool('branchSync.autoReplicationEnabled')) {
                <div class="ofa-field" style="justify-content:end;"><label class="ofa-check-pill"><input type="checkbox" [(ngModel)]="form['isBranchSyncEligible']" name="aSyncE" /> Eligible for Branch Sync</label></div>
              }
            </div>
          }

          @if (activeTab() === 'features') {
            <div style="display:flex;justify-content:space-between;margin-bottom:0.6rem;">
              <small style="color:var(--ofa-muted);">Custom item specifications (e.g. RAM: 8GB, Display: OLED, Fabric: 100% Cotton)</small>
              <button type="button" class="ofa-btn ofa-btn-outline" (click)="addFeature()">+ Add Specification</button>
            </div>
            <table class="erp-table">
              <thead><tr><th>Feature / Attribute</th><th>Value</th><th></th></tr></thead>
              <tbody>
                @for (f of features(); track $index) {
                  <tr>
                    <td><input [(ngModel)]="f.featureName" [name]="'fn_' + $index" placeholder="e.g. RAM / Fabric" style="width:100%;" /></td>
                    <td><input [(ngModel)]="f.featureValue" [name]="'fv_' + $index" placeholder="e.g. 16 GB DDR5" style="width:100%;" /></td>
                    <td><button type="button" class="act-btn del" (click)="removeFeature($index)">×</button></td>
                  </tr>
                }
              </tbody>
            </table>
          }

          @if (activeTab() === 'media') {
            <div style="display:flex;justify-content:space-between;margin-bottom:0.6rem;">
              <small style="color:var(--ofa-muted);">Attach image URLs or product video URLs</small>
              <button type="button" class="ofa-btn ofa-btn-outline" (click)="addMedia()">+ Add Media Link</button>
            </div>
            <table class="erp-table">
              <thead><tr><th>Kind</th><th>Title</th><th>Image / Video URL</th><th></th></tr></thead>
              <tbody>
                @for (m of medias(); track $index) {
                  <tr>
                    <td>
                      <select [(ngModel)]="m.mediaKind" [name]="'mk_' + $index">
                        <option value="Image">Image</option>
                        <option value="Video">Video</option>
                        <option value="Url">External URL</option>
                      </select>
                    </td>
                    <td><input [(ngModel)]="m.title" [name]="'mt_' + $index" placeholder="Front view" /></td>
                    <td><input [(ngModel)]="m.urlOrData" [name]="'mu_' + $index" placeholder="https://..." style="width:100%;" /></td>
                    <td><button type="button" class="act-btn del" (click)="removeMedia($index)">×</button></td>
                  </tr>
                }
              </tbody>
            </table>
          }

          @if (activeTab() === 'alternates') {
            <div style="display:flex;justify-content:space-between;margin-bottom:0.6rem;">
              <small style="color:var(--ofa-muted);">Map equivalent substitute products or bundled accessory items</small>
              <button type="button" class="ofa-btn ofa-btn-outline" (click)="addAlternate()">+ Add Alternate Item</button>
            </div>
            <table class="erp-table">
              <thead><tr><th>Mapping Type</th><th>Linked Item</th><th>Qty</th><th>Rate (₹)</th><th></th></tr></thead>
              <tbody>
                @for (a of alternates(); track $index) {
                  <tr>
                    <td>
                      <select [(ngModel)]="a.mappingType" [name]="'amt_' + $index">
                        <option value="Alternate">Alternate / Substitute</option>
                        <option value="Accessory">Companion Accessory</option>
                      </select>
                    </td>
                    <td>
                      <ofa-erp-autocomplete
                        [(ngModel)]="a.alternateItemId"
                        [name]="'ami_' + $index"
                        [items]="cache.items()"
                        remoteEndpoint="masters/items"
                        subKey="salesRate"
                        subPrefix="₹"
                        placeholder="Search alternate item..."></ofa-erp-autocomplete>
                    </td>
                    <td><input type="number" step="0.01" [(ngModel)]="a.quantity" [name]="'amq_' + $index" style="width:90px;" /></td>
                    <td><input type="number" step="0.01" [(ngModel)]="a.rate" [name]="'amr_' + $index" style="width:100px;" /></td>
                    <td><button type="button" class="act-btn del" (click)="removeAlternate($index)">×</button></td>
                  </tr>
                }
              </tbody>
            </table>
          }

          <div class="modal-actions">
            <button type="button" class="ofa-btn ofa-btn-outline" (click)="showForm.set(false)">Cancel</button>
            <button type="submit" class="ofa-btn ofa-btn-primary">
              <i class="fa-solid fa-floppy-disk"></i> {{ editingId() > 0 ? 'Update' : 'Save' }} Item &amp; Sync Branch
            </button>
          </div>
        </form>
      </div>
    }

    <div class="ofa-card">
      <div class="filter-strip">
        <div class="ofa-field">
          <label>Tax Slab</label>
          <select [(ngModel)]="flt.taxMasterId" (ngModelChange)="loadItems()" name="fltTax">
            <option [ngValue]="null">All Taxes</option>
            @for (t of cache.taxes(); track t['id']) { <option [ngValue]="t['id']">{{ t['name'] }}</option> }
          </select>
        </div>
        @if (settings.getBool('inventory.advancedItemFieldsEnabled')) {
          <div class="ofa-field">
            <label>Material Type</label>
            <select [(ngModel)]="flt.materialTypeId" (ngModelChange)="loadItems()" name="fltMat">
              <option [ngValue]="null">All Types</option>
              @for (m of materialTypes(); track m['id']) { <option [ngValue]="m['id']">{{ m['name'] }}</option> }
            </select>
          </div>
        }
        <div class="ofa-field">
          <label>Status</label>
          <select [(ngModel)]="flt.isActive" (ngModelChange)="loadItems()" name="fltAct">
            <option [ngValue]="null">All Status</option>
            <option [ngValue]="true">Active</option>
            <option [ngValue]="false">Inactive</option>
          </select>
        </div>
        <div class="ofa-field">
          <label>Category</label>
          <select [(ngModel)]="flt.categoryId" (ngModelChange)="loadItems()" name="fltCat">
            <option [ngValue]="null">All Categories</option>
            @for (c of cache.categories(); track c['id']) { <option [ngValue]="c['id']">{{ c['name'] }}</option> }
          </select>
        </div>
        <div class="ofa-field">
          <label>Brand</label>
          <select [(ngModel)]="flt.brandId" (ngModelChange)="loadItems()" name="fltBrnd">
            <option [ngValue]="null">All Brands</option>
            @for (b of cache.brands(); track b['id']) { <option [ngValue]="b['id']">{{ b['name'] }}</option> }
          </select>
        </div>
        <div class="ofa-field">
          <label>Barcode / Name / Part #</label>
          <input type="search" [(ngModel)]="flt.search" (keyup.enter)="loadItems()" name="fltSrch" placeholder="Search any part..." />
        </div>
        <div class="ofa-field" style="justify-content:end;">
          <div style="display:flex;gap:0.4rem;">
            <button type="button" class="ofa-btn ofa-btn-primary" (click)="loadItems()"><i class="fa-solid fa-magnifying-glass"></i></button>
            <button type="button" class="ofa-btn ofa-btn-outline" (click)="clearFilters()">Clear</button>
          </div>
        </div>
      </div>

      <div class="toolbar">
        <div style="display:flex;gap:0.65rem;align-items:center;">
          <span class="badge">{{ totalCount() }} items</span>
          <select [(ngModel)]="selectedTemplateId" name="tplSel" title="Barcode Sticker Template">
            @for (tpl of barcodeTemplates(); track tpl.id) {
              <option [ngValue]="tpl.id">{{ tpl.name }} ({{ tpl.symbology }})</option>
            }
          </select>
          <button type="button" class="ofa-btn ofa-btn-primary" [disabled]="selectedIds().length === 0" (click)="printSelectedBarcodes()">
            <i class="fa-solid fa-barcode"></i> Print Barcodes ({{ selectedIds().length }})
          </button>
        </div>
        @if (toastMsg()) {
          <span style="color:#15803d;font-weight:600;font-size:0.84rem;"><i class="fa-solid fa-circle-check"></i> {{ toastMsg() }}</span>
        }
      </div>

      <div style="overflow-x:auto;">
        <table class="erp-table">
          <thead>
            <tr>
              <th><input type="checkbox" (change)="toggleAll($any($event.target).checked)" /></th>
              <th>Code</th>
              <th>HSN</th>
              <th>Product Name</th>
              <th>Barcode</th>
              <th>Category</th>
              <th style="text-align:right;">Pur Rate</th>
              <th style="text-align:right;">Landing</th>
              <th style="text-align:right;">Sales Rate</th>
              <th style="text-align:right;">MRP</th>
              <th style="text-align:center;">Copies</th>
              <th style="text-align:right;">Actions</th>
            </tr>
          </thead>
          <tbody>
            @for (it of items(); track it['id']) {
              <tr>
                <td><input type="checkbox" [checked]="isSelected(it['id'])" (change)="toggleItem(it['id'], $any($event.target).checked)" /></td>
                <td><code>{{ it['code'] }}</code></td>
                <td>{{ it['hsnCode'] || '-' }}</td>
                <td>
                  <strong>{{ it['name'] }}</strong>
                  @if (it['partNumber1']) { <div style="font-size:0.74rem;color:var(--ofa-muted);">Part: {{ it['partNumber1'] }}</div> }
                </td>
                <td><code>{{ it['barcode'] }}</code></td>
                <td>{{ categoryName(it['categoryId']) }}</td>
                <td style="text-align:right;">₹{{ (it['purchaseRate'] ?? 0) | number:'1.2-2' }}</td>
                <td style="text-align:right;">₹{{ (it['landingCost'] ?? 0) | number:'1.2-2' }}</td>
                <td style="text-align:right;"><strong>₹{{ (it['salesRate'] ?? 0) | number:'1.2-2' }}</strong></td>
                <td style="text-align:right;">₹{{ (it['mrp'] ?? 0) | number:'1.2-2' }}</td>
                <td style="text-align:center;">
                  <input type="number" min="1" max="200" [ngModel]="copiesFor(it['id'])" (ngModelChange)="setCopies(it['id'], $event)" name="cp_{{ it['id'] }}" style="width:54px;padding:0.2rem;" />
                </td>
                <td style="text-align:right;white-space:nowrap;">
                  <button type="button" class="act-btn edit" title="Edit Item (9 Tabs)" (click)="openEdit(it)"><i class="fa-solid fa-pen-to-square"></i></button>
                  <button type="button" class="act-btn" title="Print Barcode Label" (click)="printSingleBarcode(it)"><i class="fa-solid fa-barcode"></i></button>
                  <button type="button" class="act-btn del" title="Delete Item" (click)="deleteItem(it)"><i class="fa-solid fa-trash-can"></i></button>
                </td>
              </tr>
            } @empty {
              <tr><td colspan="12" style="text-align:center;padding:2rem;color:var(--ofa-muted);">No items matching current filters. Click "+ New Item" to add your first SKU.</td></tr>
            }
          </tbody>
        </table>
      </div>
    </div>
  `,
  styles: [`
    .filter-strip { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 0.65rem; padding-bottom: 0.9rem; border-bottom: 1px solid var(--ofa-border); margin-bottom: 0.9rem; }
    .toolbar { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 0.75rem; margin-bottom: 0.85rem; }
    .badge { background: var(--ofa-primary-soft); color: var(--ofa-primary); padding: 0.28rem 0.65rem; border-radius: 999px; font-size: 0.78rem; font-weight: 700; }
    .modal-actions { display: flex; justify-content: flex-end; gap: 0.55rem; margin-top: 1.2rem; border-top: 1px solid var(--ofa-border); padding-top: 0.85rem; }
    .err-box { background: #fef2f2; color: #b91c1c; border: 1px solid #fecaca; padding: 0.55rem 0.8rem; border-radius: 8px; margin-bottom: 0.75rem; font-size: 0.84rem; }
    .act-btn { border: 1px solid var(--ofa-border); background: #fff; border-radius: 6px; padding: 0.28rem 0.5rem; cursor: pointer; margin-left: 0.2rem; font-size: 0.82rem; color: #334155; }
    .act-btn.edit { color: #2563eb; }
    .act-btn.del { color: #dc2626; }
  `]
})
export class ItemsMasterComponent implements OnInit {
  readonly cache = inject(MasterCacheStore);
  readonly settings = inject(SettingsStore);
  private readonly api = inject(OfaApiService);
  private readonly context = inject(WorkContextStore);
  private readonly printSvc = inject(InvoicePrintService);

  readonly showForm = signal(false);
  readonly showBulkModal = signal(false);
  readonly editingId = signal(0);
  readonly activeTab = signal<ItemTab>('details');
  readonly errorMsg = signal('');
  readonly toastMsg = signal('');

  readonly items = signal<Record<string, any>[]>([]);
  readonly totalCount = signal(0);
  readonly subCategories = signal<Record<string, any>[]>([]);
  readonly itemTypes = signal<Record<string, any>[]>([]);
  readonly discountGroups = signal<Record<string, any>[]>([]);
  readonly materialTypes = signal<Record<string, any>[]>([]);
  readonly racks = signal<Record<string, any>[]>([]);
  readonly cesses = signal<Record<string, any>[]>([]);
  readonly analyticsCentres = signal<Record<string, any>[]>([]);
  readonly godowns = signal<Record<string, any>[]>([]);
  readonly barcodeTemplates = signal<BarcodeTemplateRecord[]>([]);
  readonly selectedIds = signal<number[]>([]);
  private readonly copyMap = new Map<number, number>();
  selectedTemplateId: number | null = null;

  readonly godownStocks = signal<{ godownId: number; godownName: string; openingQuantity: number; unitCost: number; mrp: number; salesRate: number }[]>([]);
  readonly qtySlabs = signal<{ slabType: string; minQuantity: number; maxQuantity: number; rate: number; discountPercent: number }[]>([]);
  readonly features = signal<{ featureName: string; featureValue: string }[]>([]);
  readonly medias = signal<{ mediaKind: string; title: string; urlOrData: string }[]>([]);
  readonly alternates = signal<{ alternateItemId: number; mappingType: string; quantity: number; rate: number }[]>([]);

  flt = { categoryId: null as number | null, brandId: null as number | null, taxMasterId: null as number | null, materialTypeId: null as number | null, isActive: null as boolean | null, search: '' };
  bulk = { categoryId: null as number | null, brandId: null as number | null, targetField: 'SalesRate', mode: 'Increase', percentage: 5 };
  autoRule = { target: 'salesRate' as 'salesRate' | 'wholesaleRate' | 'specialRate' | 'mrp', base: 'purchaseRate' as 'purchaseRate' | 'landingCost' | 'mrp', pct: 20 };

  form: Record<string, any> = this.blankForm();

  ngOnInit(): void {
    this.loadLookups();
    this.loadItems();
  }

  hasVariantTab(): boolean {
    return this.settings.getBool('inventory.itemColourEnabled')
      || this.settings.getBool('inventory.itemSizeEnabled')
      || this.settings.getBool('inventory.itemDesignEnabled')
      || this.settings.getBool('inventory.batchTrackingEnabled')
      || this.settings.getBool('tax.cigaretteCessEnabled');
  }

  hasExtraItemTabs(): boolean {
    return this.settings.getBool('inventory.multiPriceTiersEnabled')
      || this.settings.getBool('inventory.godownEnabled')
      || this.hasVariantTab()
      || this.settings.getBool('inventory.itemSpecsEnabled')
      || this.settings.getBool('inventory.itemImagesEnabled')
      || this.settings.getBool('inventory.itemAlternateEnabled');
  }

  private loadLookups(): void {
    this.api.getBarcodeTemplates().subscribe(r => {
      if (r.success && r.data) {
        this.barcodeTemplates.set(r.data as unknown as BarcodeTemplateRecord[]);
        const def = r.data.find((x: any) => x['isDefault']);
        if (def) this.selectedTemplateId = Number(def['id']);
      }
    });
    this.api.getList('masters/sub-categories').subscribe(r => r.success && r.data && this.subCategories.set(r.data));
    this.api.getList('masters/item-types').subscribe(r => r.success && r.data && this.itemTypes.set(r.data));
    this.api.getList('masters/discount-groups').subscribe(r => r.success && r.data && this.discountGroups.set(r.data));
    this.api.getList('masters/material-types').subscribe(r => r.success && r.data && this.materialTypes.set(r.data));
    this.api.getList('masters/racks').subscribe(r => r.success && r.data && this.racks.set(r.data));
    this.api.getList('masters/cesses').subscribe(r => r.success && r.data && this.cesses.set(r.data));
    this.api.getList('general-masters/analytics-centres').subscribe(r => r.success && r.data && this.analyticsCentres.set(r.data));
    this.api.getList('organization/godowns').subscribe(r => r.success && r.data && this.godowns.set(r.data));
  }

  loadItems(): void {
    this.api.getItemsFiltered({ page: 1, pageSize: 100, ...this.flt }).subscribe(res => {
      if (res.success && res.data) {
        this.items.set(res.data.items);
        this.totalCount.set(res.data.totalCount);
      }
    });
  }

  clearFilters(): void {
    this.flt = { categoryId: null, brandId: null, taxMasterId: null, materialTypeId: null, isActive: null, search: '' };
    this.loadItems();
  }

  categoryName(id: number): string {
    return String(this.cache.categories().find(c => c['id'] == id)?.['name'] ?? '-');
  }

  openNew(): void {
    this.editingId.set(0);
    this.errorMsg.set('');
    this.activeTab.set('details');
    this.form = this.blankForm();
    this.godownStocks.set(this.godowns().map(g => ({ godownId: Number(g['id']), godownName: String(g['name']), openingQuantity: 0, unitCost: 0, mrp: 0, salesRate: 0 })));
    this.qtySlabs.set([]);
    this.features.set([]);
    this.medias.set([]);
    this.alternates.set([]);
    this.showForm.set(true);
  }

  openEdit(it: Record<string, any>): void {
    this.editingId.set(Number(it['id']));
    this.errorMsg.set('');
    this.activeTab.set('details');
    this.form = { ...this.blankForm(), ...it };
    this.showForm.set(true);

    this.api.getItemExtras(Number(it['id'])).subscribe(res => {
      if (!res.success || !res.data) return;
      const gList: any[] = res.data['godowns'] ?? this.godowns();
      const balList: any[] = res.data['balances'] ?? [];
      this.godownStocks.set(gList.map(g => {
        const b = balList.find(x => x['godownId'] == g['id']);
        return {
          godownId: Number(g['id']),
          godownName: String(g['name']),
          openingQuantity: Number(b?.['availableQuantity'] ?? 0),
          unitCost: Number(b?.['averageCost'] ?? it['purchaseRate'] ?? 0),
          mrp: Number(b?.['batchMrp'] ?? it['mrp'] ?? 0),
          salesRate: Number(b?.['batchSalesRate'] ?? it['salesRate'] ?? 0)
        };
      }));
      this.qtySlabs.set(res.data['slabs'] ?? []);
      this.alternates.set(res.data['alternates'] ?? []);
      this.medias.set(res.data['medias'] ?? []);
      this.features.set(res.data['features'] ?? []);
    });
  }

  effectiveLc(): number {
    return Number(this.form['landingCost']) > 0 ? Number(this.form['landingCost']) : Number(this.form['purchaseRate'] || 0);
  }

  marginPct(sell: number, cost: number): number {
    if (!cost || cost <= 0) return 0;
    return ((sell - cost) / cost) * 100;
  }

  applyRateAutoRule(): void {
    const baseVal = this.autoRule.base === 'landingCost' ? this.effectiveLc() : Number(this.form[this.autoRule.base] || 0);
    this.form[this.autoRule.target] = +(baseVal * (1 + Number(this.autoRule.pct || 0) / 100)).toFixed(2);
  }

  addQtySlab(): void { this.qtySlabs.update(s => [...s, { slabType: 'Above', minQuantity: 10, maxQuantity: 0, rate: Number(this.form['wholesaleRate'] || 0), discountPercent: 0 }]); }
  removeQtySlab(i: number): void { this.qtySlabs.update(s => s.filter((_, idx) => idx !== i)); }
  addFeature(): void { this.features.update(f => [...f, { featureName: '', featureValue: '' }]); }
  removeFeature(i: number): void { this.features.update(f => f.filter((_, idx) => idx !== i)); }
  addMedia(): void { this.medias.update(m => [...m, { mediaKind: 'Image', title: '', urlOrData: '' }]); }
  removeMedia(i: number): void { this.medias.update(m => m.filter((_, idx) => idx !== i)); }
  addAlternate(): void { this.alternates.update(a => [...a, { alternateItemId: 0, mappingType: 'Alternate', quantity: 1, rate: 0 }]); }
  removeAlternate(i: number): void { this.alternates.update(a => a.filter((_, idx) => idx !== i)); }

  onAutoBarcodeChanged(isAuto: boolean): void {
    if (isAuto && this.editingId() === 0) {
      this.form['barcode'] = '';
    }
  }

  save(): void {
    this.errorMsg.set('');
    if (!String(this.form['code'] ?? '').trim()) {
      this.activeTab.set('details');
      this.errorMsg.set('Item Code / SKU is required.');
      return;
    }
    if (!String(this.form['name'] ?? '').trim()) {
      this.activeTab.set('details');
      this.errorMsg.set('Item Name is required.');
      return;
    }
    if (!this.form['isAutoBarcode'] && !String(this.form['barcode'] ?? '').trim()) {
      this.activeTab.set('details');
      this.errorMsg.set('Enter a Manual Barcode or check Auto Barcode.');
      return;
    }
    if (!this.form['categoryId'] || !this.form['baseUnitId']) {
      this.activeTab.set('details');
      this.errorMsg.set('Category and Base Unit are required.');
      return;
    }
    if (Number(this.form['salesRate'] ?? 0) < 0 || Number(this.form['purchaseRate'] ?? 0) < 0 || Number(this.form['mrp'] ?? 0) < 0) {
      this.activeTab.set('margin');
      this.errorMsg.set('Rates (Purchase, Sales, MRP) cannot be negative.');
      return;
    }
    this.form['branchId'] = this.context.branchId() ?? 1;
    this.api.upsertItem({ ...this.form, id: this.editingId() > 0 ? this.editingId() : null }).subscribe({
      next: async res => {
        if (!res.success || !res.data) { this.errorMsg.set(res.message || 'Save failed.'); return; }
        const itemId = Number(res.data['id']);
        this.api.saveItemExtras(itemId, {
          godownStocks: this.godownStocks(),
          qtyPriceSlabs: this.qtySlabs(),
          alternates: this.alternates(),
          medias: this.medias(),
          features: this.features()
        }).subscribe(async () => {
          this.showForm.set(false);
          this.toastMsg.set('Item & 9-tab configuration saved.');
          setTimeout(() => this.toastMsg.set(''), 3500);
          this.loadItems();
          await this.cache.upsertLocal('items', res.data!);
        });
      },
      error: err => {
        this.errorMsg.set(err?.error?.message ?? 'Validation error saving item.');
      }
    });
  }

  deleteItem(it: Record<string, any>): void {
    if (!confirm(`Delete item "${it['name']}"?`)) return;
    this.api.deleteRecord('masters/items', it['id']).subscribe(async () => {
      this.loadItems();
      await this.cache.syncNow();
    });
  }

  runBulkRateUpdate(): void {
    this.api.bulkUpdateItemRates(this.bulk).subscribe(async res => {
      this.showBulkModal.set(false);
      this.toastMsg.set(res.message || 'Rates updated.');
      setTimeout(() => this.toastMsg.set(''), 3500);
      this.loadItems();
      await this.cache.syncNow();
    });
  }

  exportCsv(): void {
    const hdr = 'Code,HSN,Name,Barcode,PurchaseRate,LandingCost,SalesRate,MRP';
    const body = this.items().map(r => `"${r['code']}","${r['hsnCode'] ?? ''}","${r['name']}","${r['barcode'] ?? ''}",${r['purchaseRate']},${r['landingCost']},${r['salesRate']},${r['mrp']}`).join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([`${hdr}\n${body}`], { type: 'text/csv;charset=utf-8;' }));
    a.download = 'item-master-catalog.csv';
    a.click();
  }

  isSelected(id: unknown): boolean { return this.selectedIds().includes(Number(id)); }
  toggleItem(id: unknown, checked: boolean): void {
    const num = Number(id);
    this.selectedIds.update(ids => checked ? Array.from(new Set([...ids, num])) : ids.filter(x => x !== num));
  }
  toggleAll(checked: boolean): void { this.selectedIds.set(checked ? this.items().map(i => Number(i['id'])) : []); }
  copiesFor(id: unknown): number { return this.copyMap.get(Number(id)) ?? 1; }
  setCopies(id: unknown, val: number): void { this.copyMap.set(Number(id), Math.max(1, Math.min(200, Number(val || 1)))); }
  printSingleBarcode(item: Record<string, any>): void { this.printItemsBatch([item]); }
  printSelectedBarcodes(): void {
    const ids = new Set(this.selectedIds());
    const selected = this.items().filter(i => ids.has(Number(i['id'])));
    if (selected.length > 0) this.printItemsBatch(selected);
  }

  private printItemsBatch(list: Record<string, any>[]): void {
    const tpl = this.barcodeTemplates().find(t => t.id === this.selectedTemplateId) ?? null;
    this.api.createBarcodeBatch({
      branchId: this.context.branchId() ?? 1,
      sourceType: 1,
      sourceDocumentId: null,
      barcodeTemplateId: tpl?.id ?? null,
      lines: list.map(it => ({
        itemId: Number(it['id']),
        itemCode: String(it['code'] ?? ''),
        itemName: String(it['name'] ?? ''),
        existingBarcode: it['barcode'] ? String(it['barcode']) : null,
        categoryId: it['categoryId'] ? Number(it['categoryId']) : null,
        batchNo: null,
        expiryDate: null,
        mrp: Number(it['mrp'] ?? 0),
        salesRate: Number(it['salesRate'] ?? 0),
        quantity: this.copiesFor(it['id'])
      }))
    }).subscribe(res => {
      if (res.success && res.data) {
        this.printSvc.printBarcodeStickers(res.data as unknown as PrintableBarcodeBatch, this.context.activeBranch().name || 'OFA Retail', tpl);
      }
    });
  }

  private blankForm(): Record<string, any> {
    return {
      branchId: this.context.branchId() ?? 1,
      code: '', name: '', regionalName: '', barcode: '', isAutoBarcode: true,
      partNumber1: '', partNumber2: '', makeModel: '',
      categoryId: this.cache.categories()[0]?.['id'] ?? 1, subCategoryId: null,
      itemTypeId: null, discountGroupId: null, materialTypeId: null, analyticsCentreId: null,
      brandId: null, colourId: null, sizeId: null, designId: null, rackId: null, rackRowNumber: 1,
      preferredSupplierId: null, baseUnitId: this.cache.units()[0]?.['id'] ?? 1, subUnit1Id: null, subUnit2Id: null,
      weightInKg: 0, hsnCode: '', taxMasterId: this.cache.taxes()[0]?.['id'] ?? null, cessMasterId: null,
      cigaretteCessPerUnit: 0, cigaretteCessPercent: 0,
      purchaseRate: 0, salesRate: 0, wholesaleRate: 0, specialRate: 0, minimumRate: 0, mrp: 0, landingCost: 0,
      openingStockQty: 0, openingStockRate: 0, commissionPercent: 0,
      taxIncludedInSalesRate: false, taxOnMrp: false, trackBatch: false, trackExpiry: false, isBranchSyncEligible: true,
      reorderLevel: 0, minStockLevel: 0, maxStockLevel: 0, warrantyPeriod: '', description: '', isActive: true, triggerBranchSync: true
    };
  }
}
