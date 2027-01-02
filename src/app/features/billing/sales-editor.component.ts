import { CommonModule } from '@angular/common';
import { Component, HostListener, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { MasterCacheStore } from '../../core/cache/master-cache.store';
import { CalcLineResult, TransactionCalculatorService } from '../../core/calculation/transaction-calculator.service';
import { WorkContextStore } from '../../core/context/work-context.store';
import { InvoicePrintService, PrintableInvoice, PrintTemplateRecord } from '../../core/print/invoice-print.service';
import { OfaApiService } from '../../core/services/ofa-api.service';
import { SettingsStore } from '../../core/settings/settings.store';
import { ThemeStore } from '../../core/theme/theme.store';
import { ErpAutocompleteComponent } from '../../shared/ui/erp-autocomplete.component';

interface SalesLine {
  itemId: number;
  itemName: string;
  batchNo: string;
  colourId: number | null;
  sizeId: number | null;
  designId: number | null;
  length: number;
  width: number;
  qty: number;
  freeQty: number;
  price: number;
  mrp: number;
  minSalesRate: number;
  discountPercent: number;
  gstPercent: number;
  cigCessPercent: number;
  cigCessPerUnit: number;
  serialOrChassisNo?: string;
  extraDetails?: string;
}

interface ExtraLedgerRow {
  ledgerId: number;
  ledgerName: string;
  serviceAmount: number;
  gstPercent: number;
  gstAmount: number;
  totalAmount: number;
}

type EditorTab = 'sales' | 'other' | 'extra';

@Component({
  selector: 'ofa-sales-editor',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, ErpAutocompleteComponent],
  template: `
    @if (showQuickCust()) {
      <div class="ofa-modal-backdrop" (click)="showQuickCust.set(false)">
        <form class="ofa-modal" style="max-width:560px;" (click)="$event.stopPropagation()" (ngSubmit)="saveQuickCustomer()">
          <div class="ofa-modal-head">
            <h3><i class="fa-solid fa-user-plus"></i> Quick Add Customer</h3>
            <button type="button" class="ofa-btn ofa-btn-outline" (click)="showQuickCust.set(false)">×</button>
          </div>
          @if (quickCustErr()) {
            <div style="color:#b91c1c;margin-bottom:0.65rem;font-size:0.84rem;">{{ quickCustErr() }}</div>
          }
          <div class="ofa-form-grid">
            <div class="ofa-field">
              <label class="ofa-field-req">Customer Name</label>
              <input [(ngModel)]="quickCust.name" name="qcName" placeholder="Full / Company Name" required />
            </div>
            <div class="ofa-field">
              <label>Mobile / WhatsApp</label>
              <input [(ngModel)]="quickCust.phone" name="qcPhone" placeholder="Mobile #" />
            </div>
            <div class="ofa-field">
              <label>GSTIN</label>
              <input [(ngModel)]="quickCust.gstin" name="qcGstin" placeholder="Blank = URP" />
            </div>
            <div class="ofa-field">
              <label class="ofa-field-req">State Code</label>
              <input [(ngModel)]="quickCust.stateCode" name="qcState" placeholder="32" required />
            </div>
          </div>
          <div style="display:flex;justify-content:flex-end;gap:0.5rem;margin-top:1rem;">
            <button type="button" class="ofa-btn ofa-btn-outline" (click)="showQuickCust.set(false)">Cancel</button>
            <button type="submit" class="ofa-btn ofa-btn-primary">Save &amp; Select Customer</button>
          </div>
        </form>
      </div>
    }

    <div class="tx-page" [class.tally-mode]="theme.style() === 'tally'">
      <div class="tx-top-bar">
        <div class="tx-head-left">
          <div class="tx-icon-badge"><i class="fa-solid fa-file-invoice-dollar"></i></div>
          <div class="tx-top-title">
            <small>Transactions &gt; Sales &gt; {{ loadedInvoice() ? loadedInvoice()!.invoiceNumber : 'Create Invoice' }}</small>
            <h2>{{ loadedInvoice() ? 'Sales Invoice: ' + loadedInvoice()!.invoiceNumber : 'Enterprise Sales Invoice' }}</h2>
            @if (saveMessage()) { <small class="saved-badge"><i class="fa-solid fa-circle-check"></i> {{ saveMessage() }}</small> }
            @if (errorMessage()) { <small class="err-badge"><i class="fa-solid fa-circle-exclamation"></i> {{ errorMessage() }}</small> }
          </div>
        </div>
        <div class="tx-top-actions">
          @if (settings.getBool('company.taxSystem.isGst', true)) {
            <select [(ngModel)]="taxMode" title="Tax Mode">
              <option value="Excluded">GST Excluded</option>
              <option value="Included">GST Included</option>
            </select>
            <select [(ngModel)]="supplyType" title="Supply Mode">
              <option value="B2C">B2C</option>
              <option value="B2B">B2B</option>
              <option value="Export">Export</option>
            </select>
          }
          @if (settings.getBool('inventory.multiPriceTiersEnabled')) {
            <select [(ngModel)]="priceTier" (ngModelChange)="applyRateTierToLines()" title="Default Rate Tier">
              <option value="SalesRate">Sales Rate</option>
              <option value="MRP">MRP</option>
              <option value="WholesaleRate">Wholesale Rate</option>
              <option value="SpecialRate">Special Rate</option>
            </select>
          }
          <select [(ngModel)]="selectedFormatCode" title="Print Format">
            <option value="">Auto Print Format</option>
            @for (pf of printFormats(); track pf.code) { <option [value]="pf.code">{{ pf.name }}</option> }
          </select>
          <button type="button" class="ofa-btn ofa-btn-primary" [disabled]="!loadedInvoice()" (click)="printSaved('INVOICE')">
            <i class="fa-solid fa-print"></i> Print Bill
          </button>
          @if (settings.getBool('billing.transportAndShippingEnabled')) {
            <button type="button" class="ofa-btn ofa-btn-outline" [disabled]="!loadedInvoice()" (click)="printSaved('PACKAGE_LIST')">Pkg List</button>
            <button type="button" class="ofa-btn ofa-btn-outline" [disabled]="!loadedInvoice()" (click)="printSaved('CARTON_SLIP')">Carton</button>
          }
          <a routerLink="/bill/sales" class="ofa-btn ofa-btn-outline"><i class="fa-solid fa-arrow-left"></i> Sales List</a>
        </div>
      </div>

      <div class="tx-editor-split">
        <div class="tx-editor-main">
          <!-- Collapsible Accordion Document & Party Header -->
          <div class="tx-accordion" [class.collapsed]="!headerExpanded()">
            <button type="button" class="tx-acc-bar" (click)="headerExpanded.set(!headerExpanded())">
              <div class="tx-acc-left">
                <span class="tx-acc-title"><i class="fa-solid fa-id-card"></i> Customer &amp; Invoice Details</span>
                <div class="tx-acc-chips">
                  <span class="tx-chip">Date: {{ invoiceDate }}</span>
                  <span class="tx-chip">Customer: {{ billingName || 'Not selected' }}</span>
                  <span class="tx-chip">Type: {{ isReturn ? 'Sales Return' : 'Tax Invoice' }}</span>
                  <span class="tx-chip">Items: {{ lines().length }}</span>
                </div>
              </div>
              <span class="tx-acc-toggle">
                {{ headerExpanded() ? 'Collapse' : 'Expand' }}
                <i class="fa-solid" [class.fa-chevron-up]="headerExpanded()" [class.fa-chevron-down]="!headerExpanded()"></i>
              </span>
            </button>

            @if (headerExpanded()) {
              <div class="tx-acc-body">
                @if (settings.getBool('billing.transportAndShippingEnabled') || settings.getBool('billing.additionalLedgersEnabled')) {
                  <div class="ofa-tab-underline" style="margin-bottom:0.65rem;">
                    <button type="button" [class.active]="editorTab() === 'sales'" (click)="editorTab.set('sales')">1. Invoice &amp; Party</button>
                    @if (settings.getBool('billing.transportAndShippingEnabled')) {
                      <button type="button" [class.active]="editorTab() === 'other'" (click)="editorTab.set('other')">2. E-Way, Shipping &amp; Transport</button>
                    }
                    @if (settings.getBool('billing.additionalLedgersEnabled')) {
                      <button type="button" [class.active]="editorTab() === 'extra'" (click)="editorTab.set('extra')">3. Additional Ledgers &amp; Coupons ({{ extraLedgers().length }})</button>
                    }
                  </div>
                }

                @if (editorTab() === 'sales') {
                  <div class="tx-grid">
                    <div class="ofa-field tx-c2">
                      <label class="ofa-field-req">Invoice Date</label>
                      <input type="date" class="tx-date-in" [(ngModel)]="invoiceDate" />
                    </div>
                    <div class="ofa-field tx-c4">
                      <label class="ofa-field-req">Customer <button type="button" class="mini-plus" (click)="openQuickCustomer()">+ New</button></label>
                      <ofa-erp-autocomplete
                        [(ngModel)]="customerId"
                        name="sCust"
                        [items]="cache.customers()"
                        [searchKeys]="['name', 'code', 'phone', 'gstin']"
                        subKey="stateCode"
                        subPrefix="State: "
                        [required]="true"
                        placeholder="Search customer name, code, phone..."
                        (ngModelChange)="onCustomerChanged($event)"></ofa-erp-autocomplete>
                    </div>
                    @if (settings.getBool('documents.billTypesEnabled')) {
                      <div class="ofa-field tx-c2">
                        <label>Bill Type</label>
                        <select [(ngModel)]="documentTypeId">
                          @for (dt of billTypes(); track dt['id']) { <option [ngValue]="dt['id']">{{ dt['name'] }} ({{ dt['prefix'] }})</option> }
                          @if (billTypes().length === 0) { <option [ngValue]="1">Tax Invoice (INV/)</option> }
                        </select>
                      </div>
                    }
                    @if (settings.getBool('inventory.godownEnabled')) {
                      <div class="ofa-field tx-c2">
                        <label class="ofa-field-req">Godown</label>
                        <select [(ngModel)]="godownId">
                          @for (g of godowns(); track g['id']) { <option [ngValue]="g['id']">{{ g['name'] }}</option> }
                          @if (godowns().length === 0) { <option [ngValue]="1">Main Store</option> }
                        </select>
                      </div>
                    }
                    <div class="ofa-field tx-c3">
                      <label>Return Mode</label>
                      <label class="tx-toggle-card">
                        <input type="checkbox" [(ngModel)]="isReturn" (ngModelChange)="onReturnToggled()" />
                        <span class="tx-toggle-meta">
                          <strong>Sales Return</strong>
                          <small>Credit note &amp; stock inward</small>
                        </span>
                      </label>
                    </div>

                    <div class="ofa-field tx-c3">
                      <label>Billing Display Name</label>
                      <input [(ngModel)]="billingName" placeholder="Override print name" />
                    </div>
                    <div class="ofa-field tx-c2">
                      <label>Customer Phone</label>
                      <input [(ngModel)]="customerPhone" placeholder="Phone #" />
                    </div>
                    @if (settings.getBool('company.taxSystem.isGst', true)) {
                      <div class="ofa-field tx-c2">
                        <label>Tax Scope</label>
                        <label class="tx-toggle-card">
                          <input type="checkbox" [(ngModel)]="isInterstate" (ngModelChange)="touch()" />
                          <span class="tx-toggle-meta">
                            <strong>Interstate IGST</strong>
                            <small>Outside home state</small>
                          </span>
                        </label>
                      </div>
                    }
                    @if (settings.getBool('branchSync.autoReplicationEnabled')) {
                      <div class="ofa-field tx-c2">
                        <label>Branch Sync</label>
                        <label class="tx-toggle-card">
                          <input type="checkbox" [(ngModel)]="syncBranches" />
                          <span class="tx-toggle-meta">
                            <strong>Auto-Sync</strong>
                            <small>Mirror to linked hubs</small>
                          </span>
                        </label>
                      </div>
                    }
                    @if (settings.getBool('sales.globalDiscountEnabled')) {
                      <div class="ofa-field tx-c2">
                        <label>Global Disc %</label>
                        <input type="number" step="0.01" [(ngModel)]="globalDiscountPercent" (ngModelChange)="touch()" />
                      </div>
                    }
                  </div>

                  @if (partySnap()) {
                    <div class="party-snap" style="margin-top:0.65rem;margin-bottom:0;">
                      <span>Code: <strong>{{ partySnap()!.code }}</strong></span>
                      <span>Outstanding: <strong>₹{{ partySnap()!.outstanding | number:'1.2-2' }}</strong></span>
                      <span>Open Bills: <strong>{{ partySnap()!.openBillCount }}</strong></span>
                      <span>Loyalty Points: <strong>{{ partySnap()!.redeemablePoints }}</strong></span>
                    </div>
                  }

                  @if (calcResult().warnings.length > 0) {
                    <div class="warn-strip">@for (w of calcResult().warnings; track $index) { <div>{{ w }}</div> }</div>
                  }
                }

                @if (editorTab() === 'other') {
                  <div class="tx-grid">
                    <div class="ofa-field tx-c2"><label>Delivery Date</label><input type="date" class="tx-date-in" [(ngModel)]="deliveryDate" /></div>
                    <div class="ofa-field tx-c2"><label>Due Date</label><input type="date" class="tx-date-in" [(ngModel)]="dueDate" /></div>
                    <div class="ofa-field tx-c2"><label>Ref / PO #</label><input [(ngModel)]="referenceNumber" placeholder="Customer PO #" /></div>
                    @if (settings.getBool('partners.salesmanTrackingEnabled')) {
                      <div class="ofa-field tx-c3">
                        <label>Salesman</label>
                        <select [(ngModel)]="salesmanId"><option [ngValue]="null">None</option>@for (a of agents(); track a['id']) { <option [ngValue]="a['id']">{{ a['name'] }}</option> }</select>
                      </div>
                      <div class="ofa-field tx-c3">
                        <label>Agent</label>
                        <select [(ngModel)]="agentId"><option [ngValue]="null">None</option>@for (a of agents(); track a['id']) { <option [ngValue]="a['id']">{{ a['name'] }}</option> }</select>
                      </div>
                    }
                    @if (settings.getBool('partners.territoryRoutingEnabled')) {
                      <div class="ofa-field tx-c2"><label>Area</label><select [(ngModel)]="areaId"><option [ngValue]="null">Default</option>@for (ar of areas(); track ar['id']) { <option [ngValue]="ar['id']">{{ ar['name'] }}</option> }</select></div>
                      <div class="ofa-field tx-c2"><label>Route</label><select [(ngModel)]="routeId"><option [ngValue]="null">Default</option>@for (rt of routes(); track rt['id']) { <option [ngValue]="rt['id']">{{ rt['name'] }}</option> }</select></div>
                    }
                    <div class="ofa-field tx-c3"><label>Transporter</label><select [(ngModel)]="transporterId"><option [ngValue]="null">Self</option>@for (tr of transporters(); track tr['id']) { <option [ngValue]="tr['id']">{{ tr['name'] }}</option> }</select></div>
                    <div class="ofa-field tx-c3"><label>Vehicle No</label><input [(ngModel)]="vehicleNumber" placeholder="KL-07-XX-0000" /></div>
                    <div class="ofa-field tx-c2"><label>Mode</label><input [(ngModel)]="transportMode" placeholder="Road / Van" /></div>
                    <div class="ofa-field tx-c2"><label>Coolie (₹)</label><input type="number" step="0.01" [(ngModel)]="coolieAmount" (ngModelChange)="touch()" /></div>
                    <div class="ofa-field tx-c2"><label>Freight (₹)</label><input type="number" step="0.01" [(ngModel)]="freightAmount" (ngModelChange)="touch()" /></div>
                    <div class="ofa-field tx-c3"><label>E-Way Bill No</label><input [(ngModel)]="eWayBillNumber" placeholder="12-digit EWB" /></div>
                    <div class="ofa-field tx-c2"><label>EWB Date</label><input type="date" class="tx-date-in" [(ngModel)]="eWayBillDate" /></div>
                    <div class="ofa-field tx-c3"><label>Packed By</label><input [(ngModel)]="packedBy" /></div>
                    <div class="ofa-field tx-c3"><label>Packing Details</label><input [(ngModel)]="packingDetails" placeholder="e.g. 4 Cartons" /></div>
                    <div class="ofa-field tx-c3"><label>Recipient Name</label><input [(ngModel)]="shippingName" /></div>
                    <div class="ofa-field tx-c3"><label>Recipient GSTIN</label><input [(ngModel)]="shippingGstin" /></div>
                    <div class="ofa-field tx-c2"><label>Ship State</label><input [(ngModel)]="shippingStateCode" maxlength="2" /></div>
                    <div class="ofa-field tx-c4"><label>Shipping Address</label><input [(ngModel)]="shippingAddress" /></div>
                    <div class="ofa-field tx-c6"><label>Payment &amp; Delivery Terms</label><input [(ngModel)]="paymentTerms" /></div>
                    <div class="ofa-field tx-c6"><label>Narration</label><input [(ngModel)]="narration" /></div>
                  </div>
                }

                @if (editorTab() === 'extra') {
                  <div class="tx-grid" style="margin-bottom:0.65rem;">
                    <div class="ofa-field tx-c4">
                      <label>Promo Coupon</label>
                      <select [(ngModel)]="couponCode" (ngModelChange)="onCouponSelected($event)">
                        <option value="">No Coupon Applied</option>
                        @for (cp of coupons(); track cp['id']) {
                          <option [value]="cp['code']">{{ cp['code'] }} — {{ cp['name'] }} ({{ cp['discountPercent'] }}% / ₹{{ cp['discountAmount'] }})</option>
                        }
                      </select>
                    </div>
                    <div class="ofa-field tx-c2"><label>Coupon Disc (₹)</label><input type="number" step="0.01" [(ngModel)]="couponDiscount" /></div>
                    <div class="ofa-field tx-c2"><label>Redeem Points</label><input type="number" step="1" [(ngModel)]="redeemPoints" /></div>
                    <div class="ofa-field tx-c2"><label>Redeem Disc (₹)</label><input type="number" step="0.01" [(ngModel)]="redeemAmount" /></div>
                    <div class="ofa-field tx-c2"><label>Old Exchange (₹)</label><input type="number" step="0.01" [(ngModel)]="exchangeAmount" /></div>
                  </div>
                  <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:0.5rem;">
                    <strong>Additional Service / Packing / Delivery Ledgers</strong>
                    <button type="button" class="ofa-btn ofa-btn-outline" (click)="addExtraLedger()">+ Add Additional Ledger</button>
                  </div>
                  <table class="erp-table">
                    <thead><tr><th>Ledger Account</th><th>Service Amount (₹)</th><th>GST %</th><th>GST Amt (₹)</th><th>Total (₹)</th><th></th></tr></thead>
                    <tbody>
                      @for (ex of extraLedgers(); track $index) {
                        <tr>
                          <td><ofa-erp-autocomplete [(ngModel)]="ex.ledgerId" [name]="'exLed_' + $index" [items]="cache.ledgers()" [searchKeys]="['name', 'code']" subKey="code" placeholder="Search ledger..." (ngModelChange)="recalcExtra(ex)"></ofa-erp-autocomplete></td>
                          <td><input type="number" step="0.01" [(ngModel)]="ex.serviceAmount" (ngModelChange)="recalcExtra(ex)" class="tx-num-in" style="width:110px;" /></td>
                          <td><input type="number" step="0.01" [(ngModel)]="ex.gstPercent" (ngModelChange)="recalcExtra(ex)" class="tx-num-in" style="width:80px;" /></td>
                          <td>{{ ex.gstAmount | number:'1.2-2' }}</td>
                          <td><strong>{{ ex.totalAmount | number:'1.2-2' }}</strong></td>
                          <td><button type="button" class="del-btn" (click)="removeExtraLedger($index)">×</button></td>
                        </tr>
                      }
                    </tbody>
                  </table>
                }
              </div>
            }
          </div>

          <!-- Always-visible Item Lines Card (Newest Added Item First) -->
          <div class="tx-items-card">
            <div class="tx-items-head">
              <h3>
                <i class="fa-solid fa-boxes-stacked"></i> Invoice Items ({{ lines().length }})
                <small style="font-weight:500;color:var(--ofa-muted);font-size:0.75rem;">Newest added item appears at top</small>
              </h3>
              <div style="display:flex;gap:0.45rem;flex-wrap:wrap;align-items:center;">
                <input
                  type="search"
                  class="tx-item-search"
                  [ngModel]="lineFilter()"
                  (ngModelChange)="lineFilter.set($event)"
                  placeholder="Filter added rows..." />
                <button type="button" class="ofa-btn ofa-btn-primary" (click)="addLine()"><i class="fa-solid fa-plus"></i> Add Item Row</button>
                <button type="button" class="ofa-btn ofa-btn-outline" (click)="addLines(5)">+ Add 5 Rows</button>
              </div>
            </div>

            <div class="table-scroll">
              <table class="line-table">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Item *</th>
                    @if (settings.getBool('inventory.batchTrackingEnabled')) { <th>Batch #</th> }
                    @if (settings.getBool('inventory.itemColourEnabled')) { <th>Colour</th> }
                    @if (settings.getBool('inventory.itemSizeEnabled')) { <th>Size</th> }
                    @if (settings.getBool('inventory.itemDesignEnabled')) { <th>Design</th> }
                    @if (settings.getBool('sales.sqftCalculationEnabled')) { <th class="num">Len</th><th class="num">Wid</th> }
                    <th class="num">Qty</th>
                    @if (settings.getBool('sales.freeQuantityEnabled')) { <th class="num">Free</th> }
                    <th class="num">Price</th>
                    @if (settings.getBool('sales.lineDiscountEnabled', true)) { <th class="num">Dis (%)</th> }
                    <th class="num">Taxable</th>
                    @if (!settings.getBool('sales.isCompositionDealer')) { <th class="num">GST (%)</th><th class="num">GST Amt</th> }
                    @if (settings.getBool('tax.cigaretteCessEnabled')) { <th class="num">CigCess</th> }
                    <th class="num">Total (₹)</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  @for (line of lines(); track $index) {
                    <tr [hidden]="!matchesLineFilter(line)">
                      <td>
                        {{ lines().length - $index }}
                        @if ($index === 0 && lines().length > 1) { <span class="tx-new-pill">NEW</span> }
                      </td>
                      <td style="min-width:240px;">
                        <ofa-erp-autocomplete
                          [(ngModel)]="line.itemId"
                          [name]="'sItem_' + $index"
                          [items]="cache.items()"
                          remoteEndpoint="masters/items"
                          subKey="salesRate"
                          subPrefix="₹"
                          placeholder="Scan barcode or type item..."
                          (ngModelChange)="onItemSelected($index, $event)"></ofa-erp-autocomplete>
                        @if (itemProfile(line.itemId); as prof) {
                          @if (prof.kind === 'Vehicle') {
                            <div style="display:flex;gap:0.35rem;margin-top:0.3rem;flex-wrap:wrap;">
                              <input [(ngModel)]="line.serialOrChassisNo" [name]="'sVehCh_' + $index" placeholder="Chassis / Reg No" style="flex:1;min-width:110px;height:28px;font-size:0.75rem;" />
                              <input [(ngModel)]="line.extraDetails" [name]="'sVehEx_' + $index" placeholder="Model Year / Engine" style="flex:1;min-width:110px;height:28px;font-size:0.75rem;" />
                            </div>
                          } @else if (prof.kind === 'Electronics') {
                            <div style="margin-top:0.3rem;">
                              <input [(ngModel)]="line.serialOrChassisNo" [name]="'sImei_' + $index" placeholder="IMEI / Serial No" style="width:100%;height:28px;font-size:0.75rem;" />
                            </div>
                          } @else if (prof.kind === 'Medicine') {
                            <div style="display:flex;gap:0.35rem;margin-top:0.25rem;flex-wrap:wrap;font-size:0.72rem;color:#0369a1;">
                              <span style="background:#e0f2fe;padding:0.1rem 0.4rem;border-radius:4px;">{{ prof.attrs['storageTemp'] || 'Room Temp' }} · {{ prof.attrs['scheduleType'] || 'OTC' }}</span>
                              @if (!settings.getBool('inventory.batchTrackingEnabled')) {
                                <input [(ngModel)]="line.batchNo" [name]="'sMedBat_' + $index" placeholder="Batch #" style="width:85px;height:26px;font-size:0.74rem;" />
                              }
                            </div>
                          }
                        }
                      </td>
                      @if (settings.getBool('inventory.batchTrackingEnabled')) {
                        <td><input type="text" class="batch-in" [(ngModel)]="line.batchNo" placeholder="Auto FEFO" /></td>
                      }
                      @if (settings.getBool('inventory.itemColourEnabled')) {
                        <td><select [(ngModel)]="line.colourId"><option [ngValue]="null">-</option>@for (c of cache.colours(); track c['id']) { <option [ngValue]="c['id']">{{ c['name'] }}</option> }</select></td>
                      }
                      @if (settings.getBool('inventory.itemSizeEnabled')) {
                        <td><select [(ngModel)]="line.sizeId"><option [ngValue]="null">-</option>@for (s of cache.sizes(); track s['id']) { <option [ngValue]="s['id']">{{ s['name'] }}</option> }</select></td>
                      }
                      @if (settings.getBool('inventory.itemDesignEnabled')) {
                        <td><select [(ngModel)]="line.designId"><option [ngValue]="null">-</option>@for (d of cache.designs(); track d['id']) { <option [ngValue]="d['id']">{{ d['name'] }}</option> }</select></td>
                      }
                      @if (settings.getBool('sales.sqftCalculationEnabled')) {
                        <td><input type="number" class="tx-num-in" [(ngModel)]="line.length" (ngModelChange)="touch()" /></td>
                        <td><input type="number" class="tx-num-in" [(ngModel)]="line.width" (ngModelChange)="touch()" /></td>
                        <td class="num">{{ calcLine($index)?.effectiveQty ?? line.qty | number:'1.2-3' }}</td>
                      } @else {
                        <td><input type="number" class="tx-num-in" [(ngModel)]="line.qty" (ngModelChange)="touch()" /></td>
                      }
                      @if (settings.getBool('sales.freeQuantityEnabled')) {
                        <td><input type="number" class="tx-num-in" [(ngModel)]="line.freeQty" (ngModelChange)="touch()" /></td>
                      }
                      <td><input type="number" class="tx-num-in" [(ngModel)]="line.price" (ngModelChange)="touch()" /></td>
                      @if (settings.getBool('sales.lineDiscountEnabled', true)) {
                        <td><input type="number" class="tx-num-in" [(ngModel)]="line.discountPercent" (ngModelChange)="touch()" /></td>
                      }
                      <td class="num">{{ calcLine($index)?.taxableValue ?? 0 | number:'1.2-2' }}</td>
                      @if (!settings.getBool('sales.isCompositionDealer')) {
                        <td><input type="number" class="tx-num-in" [(ngModel)]="line.gstPercent" (ngModelChange)="touch()" /></td>
                        <td class="num">{{ lineGstTotal($index) | number:'1.2-2' }}</td>
                      }
                      @if (settings.getBool('tax.cigaretteCessEnabled')) {
                        <td><input type="number" class="tx-num-in" [(ngModel)]="line.cigCessPerUnit" (ngModelChange)="touch()" /></td>
                      }
                      <td class="num"><strong>{{ calcLine($index)?.lineTotal ?? 0 | number:'1.2-2' }}</strong></td>
                      <td>@if (lines().length > 1) { <button type="button" class="del-btn" (click)="removeLine($index)">×</button> }</td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <aside class="tx-rail">
        <div class="tx-summary-head">
          <h3><i class="fa-solid fa-calculator"></i> Invoice Summary</h3>
          <span class="ofa-status-dot" [class.ok]="!!loadedInvoice()" [class.warn]="!loadedInvoice()">
            {{ loadedInvoice() ? 'Saved' : 'Draft' }}
          </span>
        </div>

        @if (settings.getBool('sales.billDiscountEnabled') && !settings.getBool('sales.globalDiscountEnabled')) {
          <label><span>Bill Discount %</span><input type="number" step="0.01" [(ngModel)]="billDiscountPercent" (ngModelChange)="touch()" /></label>
        }
        <label><span>{{ settings.getBool('billing.transportAndShippingEnabled') ? 'Other Charges / Coolie+Freight' : 'Other Charges (₹)' }}</span><input type="number" step="0.01" [(ngModel)]="otherCharges" (ngModelChange)="touch()" /></label>
        @if (settings.getBool('sales.adjustmentEnabled')) {
          <label><span>Adjustment (+/-)</span><input type="number" step="0.01" [(ngModel)]="adjustmentAmount" (ngModelChange)="touch()" /></label>
        }

        <div class="totals-box">
          <div class="tot-row"><span>Gross Total</span><span>{{ calcResult().grossTotal | number:'1.2-2' }}</span></div>
          <div class="tot-row"><span><i class="tx-dot disc"></i>Total Discount</span><span>-{{ calcResult().discountTotal | number:'1.2-2' }}</span></div>
          <div class="tot-row"><span>Taxable Value</span><span>{{ calcResult().taxableTotal | number:'1.2-2' }}</span></div>
          <div class="tot-row"><span><i class="tx-dot cgst"></i>CGST</span><span>{{ calcResult().cgstTotal | number:'1.2-2' }}</span></div>
          <div class="tot-row"><span><i class="tx-dot sgst"></i>SGST</span><span>{{ calcResult().sgstTotal | number:'1.2-2' }}</span></div>
          <div class="tot-row"><span><i class="tx-dot igst"></i>IGST</span><span>{{ calcResult().igstTotal | number:'1.2-2' }}</span></div>
          @if (calcResult().cessTotal > 0) { <div class="tot-row"><span>Cess</span><span>{{ calcResult().cessTotal | number:'1.2-2' }}</span></div> }
          @if (extraLedgersTotal() > 0) { <div class="tot-row"><span>Additional Ledgers</span><span>{{ extraLedgersTotal() | number:'1.2-2' }}</span></div> }
          <div class="tot-row"><span>Round Off</span><span>{{ calcResult().roundOff | number:'1.2-2' }}</span></div>
        </div>

        <div class="tx-net-highlight">
          <span style="font-weight:700;font-size:0.9rem;">Net Total (₹)</span>
          <strong style="font-size:1.18rem;color:var(--ofa-primary);font-variant-numeric:tabular-nums;">{{ netPayableTotal() | number:'1.2-2' }}</strong>
        </div>

        <div class="split-box">
          <label>
            <span>Payment Settlement Mode</span>
            <select [(ngModel)]="cashType" (ngModelChange)="onPaymentModeChanged()">
              <option value="Credit">Credit</option>
              <option value="Cash">Cash</option>
              <option value="Bank">Bank / UPI / Card</option>
              @if (settings.getBool('sales.splitPaymentEnabled')) {
                <option value="Split">Cash + Bank + Credit Split</option>
              }
            </select>
          </label>
          @if (settings.getBool('sales.splitPaymentEnabled')) {
            <div class="split-grid">
              <label><span>Cash ₹</span><input type="number" step="0.01" [(ngModel)]="cashAmount" /></label>
              <label><span>Bank ₹</span><input type="number" step="0.01" [(ngModel)]="bankAmount" /></label>
              <label><span>Credit ₹</span><input type="number" step="0.01" [(ngModel)]="creditAmount" /></label>
              <label><span>Tendered ₹</span><input type="number" step="0.01" [(ngModel)]="cashTendered" /></label>
            </div>
            @if (cashTendered > netPayableTotal()) {
              <div style="font-size:0.8rem;color:#15803d;font-weight:700;">Change Return: ₹{{ (cashTendered - netPayableTotal()) | number:'1.2-2' }}</div>
            }
          }
        </div>

        <button type="button" class="ofa-btn ofa-btn-primary tx-cta-save save-btn" [disabled]="saving()" (click)="saveInvoice()">
          <i class="fa-solid fa-floppy-disk"></i> {{ saving() ? 'Saving...' : 'Save Invoice (Ctrl+A)' }}
        </button>
        </aside>
      </div>
    </div>
  `,
  styles: [`
    .saved-badge { color: #16a34a; font-weight: 600; display: block; margin-top: 0.15rem; }
    .err-badge { color: #dc2626; font-weight: 600; display: block; margin-top: 0.15rem; }
    .mini-plus { margin-left: 0.35rem; font-size: 0.68rem; padding: 0.06rem 0.36rem; border: 1px solid var(--ofa-primary); color: var(--ofa-primary); background: transparent; border-radius: 4px; cursor: pointer; }
    .party-snap { display: flex; gap: 1.1rem; flex-wrap: wrap; background: var(--ofa-surface-alt); border: 1px solid var(--ofa-border); border-left: 3px solid var(--ofa-primary); border-radius: 7px; padding: 0.45rem 0.75rem; font-size: 0.82rem; }
    .warn-strip { margin-top: 0.65rem; padding: 0.5rem 0.75rem; background: #fffbeb; border: 1px solid #f59e0b; border-radius: 7px; color: #b45309; font-size: 0.82rem; }
    .table-scroll { overflow-x: auto; }
    .line-table { width: 100%; border-collapse: collapse; }
    .line-table th, .line-table td { padding: var(--ofa-density-pad) 0.4rem; border-bottom: 1px solid var(--ofa-border); }
    .line-table thead th { background: var(--ofa-surface-alt); color: var(--ofa-muted); font-size: 0.74rem; text-transform: uppercase; letter-spacing: 0.04em; text-align: left; }
    .num { text-align: right !important; }
    .batch-in { width: 88px; height: 32px; }
    .del-btn { border: none; background: transparent; color: #dc2626; font-size: 1.1rem; cursor: pointer; }
    .tx-rail label { display: flex; flex-direction: column; gap: 0.22rem; font-size: 0.78rem; font-weight: 600; color: var(--ofa-muted); }
    .totals-box { border-top: 1px solid var(--ofa-border); border-bottom: 1px solid var(--ofa-border); padding: 0.55rem 0; display: flex; flex-direction: column; gap: 0.3rem; }
    .tot-row { display: flex; justify-content: space-between; font-size: 0.83rem; }
    .tot-row.grand { font-weight: 700; font-size: 1.05rem; padding-top: 0.35rem; border-top: 1px dashed var(--ofa-border); color: var(--ofa-primary); }
    .split-box { background: var(--ofa-surface-alt); border: 1px solid var(--ofa-border); border-radius: 8px; padding: 0.6rem; display: flex; flex-direction: column; gap: 0.45rem; }
    .split-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 0.4rem; }
    .save-btn { justify-content: center; padding: 0.62rem; }
  `]
})
export class SalesEditorComponent implements OnInit {
  readonly theme = inject(ThemeStore);
  readonly settings = inject(SettingsStore);
  readonly cache = inject(MasterCacheStore);
  private readonly calculator = inject(TransactionCalculatorService);
  private readonly api = inject(OfaApiService);
  private readonly context = inject(WorkContextStore);
  private readonly printSvc = inject(InvoicePrintService);
  private readonly route = inject(ActivatedRoute);

  readonly editorTab = signal<EditorTab>('sales');
  readonly headerExpanded = signal(true);
  readonly lineFilter = signal('');
  readonly godowns = signal<Record<string, unknown>[]>([]);
  readonly allBillTypes = signal<Record<string, unknown>[]>([]);
  readonly billTypes = signal<Record<string, unknown>[]>([]);
  readonly agents = signal<Record<string, any>[]>([]);
  readonly areas = signal<Record<string, any>[]>([]);
  readonly routes = signal<Record<string, any>[]>([]);
  readonly transporters = signal<Record<string, any>[]>([]);
  readonly coupons = signal<Record<string, any>[]>([]);
  readonly partySnap = signal<{ code: string; outstanding: number; openBillCount: number; redeemablePoints: number } | null>(null);

  readonly loadedInvoice = signal<PrintableInvoice | null>(null);
  readonly printFormats = signal<PrintTemplateRecord[]>([]);
  readonly itemTypes = signal<Record<string, any>[]>([]);
  selectedFormatCode = '';
  readonly saving = signal(false);
  readonly showQuickCust = signal(false);
  readonly quickCustErr = signal('');
  quickCust = { name: '', phone: '', gstin: '', stateCode: '32' };
  readonly saveMessage = signal('');
  readonly errorMessage = signal('');

  invoiceDate = new Date().toISOString().slice(0, 10);
  customerId = 0;
  billingName = '';
  customerPhone = '';
  documentTypeId = 1;
  godownId = 1;
  isReturn = false;
  syncBranches = true;
  isInterstate = false;
  supplyType = 'B2C';
  taxMode = 'Excluded';
  priceTier = 'SalesRate';
  cashType = 'Credit';
  cashAmount = 0;
  bankAmount = 0;
  creditAmount = 0;
  cashTendered = 0;

  deliveryDate = '';
  dueDate = '';
  referenceNumber = '';
  salesmanId: number | null = null;
  agentId: number | null = null;
  areaId: number | null = null;
  routeId: number | null = null;
  transporterId: number | null = null;
  vehicleNumber = '';
  transportMode = '';
  coolieAmount = 0;
  freightAmount = 0;
  eWayBillNumber = '';
  eWayBillDate = '';
  packedBy = '';
  packingDetails = '';
  shippingName = '';
  shippingAddress = '';
  shippingGstin = '';
  shippingStateCode = '';
  paymentTerms = '';
  narration = '';
  couponCode = '';
  couponDiscount = 0;
  redeemPoints = 0;
  redeemAmount = 0;
  exchangeAmount = 0;
  exchangeReference = '';
  readonly extraLedgers = signal<ExtraLedgerRow[]>([]);

  globalDiscountPercent = 0;
  billDiscountPercent = 0;
  otherCharges = 0;
  adjustmentAmount = 0;

  private readonly version = signal(0);
  readonly lines = signal<SalesLine[]>([this.emptyLine()]);

  readonly calcResult = computed(() => {
    this.version();
    return this.calculator.calculateDocument({
      kind: 'sales',
      isReturn: this.isReturn,
      isInterstate: this.isInterstate,
      globalDiscountPercent: this.globalDiscountPercent,
      billDiscountPercent: this.billDiscountPercent,
      otherCharges: Number(this.otherCharges) + Number(this.coolieAmount) + Number(this.freightAmount),
      adjustmentAmount: this.adjustmentAmount,
      lines: this.lines().map(l => ({
        itemId: l.itemId, itemName: l.itemName, qty: l.qty, freeQty: l.freeQty,
        length: l.length, width: l.width, unitPrice: l.price, mrp: l.mrp,
        minSalesRate: l.minSalesRate, discountPercent: l.discountPercent,
        gstPercent: l.gstPercent, cigCessPercent: l.cigCessPercent, cigCessPerUnit: l.cigCessPerUnit
      }))
    });
  });

  extraLedgersTotal(): number {
    return this.extraLedgers().reduce((s, x) => s + Number(x.totalAmount || 0), 0);
  }

  netPayableTotal(): number {
    return Math.max(0, this.calcResult().grandTotal + this.extraLedgersTotal() - Number(this.couponDiscount || 0) - Number(this.redeemAmount || 0) - Number(this.exchangeAmount || 0));
  }

  ngOnInit(): void {
    const defaultMode = this.settings.getString('sales.defaultPaymentMode', 'Cash');
    if (defaultMode) this.cashType = defaultMode;
    const branchId = this.context.branchId();

    this.api.getPrintFormats('Sales').subscribe(res => res.success && res.data && this.printFormats.set(res.data as unknown as PrintTemplateRecord[]));
    this.api.getList('masters/item-types').subscribe(r => r.success && r.data && this.itemTypes.set(r.data));
    this.api.getGodowns(branchId).subscribe(res => {
      if (res.success && res.data) {
        const list = res.data as Record<string, unknown>[];
        this.godowns.set(list);
        if (list.length > 0) this.godownId = Number(list[0]['id']);
      }
    });
    this.api.getDocumentTypes(branchId).subscribe(res => {
      if (res.success && res.data) {
        const list = (res.data as Record<string, unknown>[]).filter(d => d['transactionKind'] === 1 || d['transactionKind'] === 2 || d['transactionKind'] === 5);
        this.allBillTypes.set(list);
        this.syncFilteredBillTypes();
      }
    });
    this.api.getList('general-masters/agents').subscribe(r => r.success && r.data && this.agents.set(r.data));
    this.api.getList('general-masters/areas').subscribe(r => r.success && r.data && this.areas.set(r.data));
    this.api.getList('general-masters/routes').subscribe(r => r.success && r.data && this.routes.set(r.data));
    this.api.getList('masters/transporters').subscribe(r => r.success && r.data && this.transporters.set(r.data));
    this.api.getList('general-masters/coupons').subscribe(r => r.success && r.data && this.coupons.set(r.data));

    const idParam = this.route.snapshot.paramMap.get('id');
    if (idParam && Number(idParam) > 0) this.loadExistingInvoice(Number(idParam));
  }

  @HostListener('window:keydown.control.a', ['$event'])
  onCtrlA(ev: KeyboardEvent): void {
    const tag = (ev.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    ev.preventDefault();
    this.saveInvoice();
  }

  onCustomerChanged(custId: number): void {
    const cust = this.cache.customers().find(c => Number(c['id']) === Number(custId));
    const branchState = this.context.activeBranch()?.stateCode ?? this.settings.getString('company.stateCode', '32');
    if (cust) {
      this.billingName = String(cust['name'] ?? '');
      this.customerPhone = String(cust['phone'] ?? '');
      const custState = String(cust['stateCode'] ?? branchState);
      this.isInterstate = custState !== branchState;
      this.supplyType = cust['gstin'] ? 'B2B' : 'B2C';
      this.touch();
      this.api.getCustomerSnapshot(custId).subscribe(res => {
        if (res.success && res.data) this.partySnap.set({ code: String(cust['code'] ?? ''), ...res.data });
      });
    } else {
      this.partySnap.set(null);
    }
  }

  applyRateTierToLines(): void {
    this.lines.update(arr => arr.map(row => {
      const it = this.cache.items().find(i => Number(i['id']) === row.itemId);
      if (!it) return row;
      const tierRate = this.priceTier === 'MRP' ? Number(it['mrp'] ?? row.price)
        : this.priceTier === 'WholesaleRate' ? Number(it['wholesaleRate'] ?? row.price)
        : this.priceTier === 'SpecialRate' ? Number(it['specialRate'] ?? row.price)
        : Number(it['salesRate'] ?? row.price);
      return { ...row, price: tierRate > 0 ? tierRate : row.price };
    }));
    this.touch();
  }

  onItemSelected(idx: number, itemId: number): void {
    const item = this.cache.items().find(i => Number(i['id']) === Number(itemId));
    if (!item) return;
    const taxId = item['taxMasterId'] ? Number(item['taxMasterId']) : 0;
    const tax = this.cache.taxes().find(t => Number(t['id']) === taxId);
    const gstPct = tax ? Number(tax['totalRatePercent'] ?? 0) : 0;
    const price = this.priceTier === 'MRP' ? Number(item['mrp'] ?? item['salesRate'] ?? 0) : Number(item['salesRate'] ?? 0);

    this.lines.update(arr => arr.map((row, i) => i === idx ? {
      ...row, itemId, itemName: String(item['name'] ?? ''), price,
      mrp: Number(item['mrp'] ?? 0), minSalesRate: Number(item['minimumRate'] ?? 0),
      gstPercent: gstPct, cigCessPercent: Number(item['cigaretteCessPercent'] ?? 0),
      cigCessPerUnit: Number(item['cigaretteCessPerUnit'] ?? 0)
    } : row));
    this.touch();
  }

  onPaymentModeChanged(): void {
    const tot = this.netPayableTotal();
    if (this.cashType === 'Cash') { this.cashAmount = tot; this.bankAmount = 0; this.creditAmount = 0; }
    else if (this.cashType === 'Bank') { this.bankAmount = tot; this.cashAmount = 0; this.creditAmount = 0; }
    else if (this.cashType === 'Credit') { this.creditAmount = tot; this.cashAmount = 0; this.bankAmount = 0; }
  }

  onCouponSelected(code: string): void {
    const cp = this.coupons().find(c => c['code'] === code);
    if (!cp) { this.couponDiscount = 0; return; }
    const gross = this.calcResult().grandTotal;
    this.couponDiscount = cp['discountPercent'] > 0 ? +(gross * cp['discountPercent'] / 100).toFixed(2) : Number(cp['discountAmount'] || 0);
  }

  addExtraLedger(): void { this.extraLedgers.update(arr => [...arr, { ledgerId: 0, ledgerName: '', serviceAmount: 0, gstPercent: 18, gstAmount: 0, totalAmount: 0 }]); }
  removeExtraLedger(i: number): void { this.extraLedgers.update(arr => arr.filter((_, idx) => idx !== i)); }
  recalcExtra(row: ExtraLedgerRow): void {
    const l = this.cache.ledgers().find(x => Number(x['id']) === row.ledgerId);
    if (l) row.ledgerName = String(l['name'] ?? '');
    row.gstAmount = +((Number(row.serviceAmount || 0) * Number(row.gstPercent || 0)) / 100).toFixed(2);
    row.totalAmount = +(Number(row.serviceAmount || 0) + row.gstAmount).toFixed(2);
  }

  calcLine(index: number): CalcLineResult | undefined { return this.calcResult().lines[index]; }
  lineGstTotal(index: number): number { const l = this.calcLine(index); return l ? (l.cgstAmount + l.sgstAmount + l.igstAmount) : 0; }
  touch(): void { this.version.update(v => v + 1); }
  addLine(): void { this.lines.update(arr => [this.emptyLine(), ...arr]); this.touch(); }
  addLines(n: number): void { this.lines.update(arr => [...Array.from({ length: n }, () => this.emptyLine()), ...arr]); this.touch(); }
  matchesLineFilter(line: SalesLine): boolean {
    const q = this.lineFilter().trim().toLowerCase();
    if (!q || !line.itemId) return true;
    const item = this.cache.items().find(i => Number(i['id']) === line.itemId);
    if (!item) return true;
    const name = String(item['name'] ?? '').toLowerCase();
    const code = String(item['code'] ?? '').toLowerCase();
    const barcode = String(item['barcode'] ?? '').toLowerCase();
    return name.includes(q) || code.includes(q) || barcode.includes(q) || (line.batchNo ?? '').toLowerCase().includes(q);
  }

  removeLine(idx: number): void { this.lines.update(arr => arr.filter((_, i) => i !== idx)); this.touch(); }

  saveInvoice(): void {
    this.errorMessage.set('');
    this.saveMessage.set('');
    if (!this.customerId) { this.errorMessage.set('Please select a Customer before saving.'); return; }
    const validLines = this.lines().filter(l => l.itemId > 0 && (l.qty > 0 || (l.length > 0 && l.width > 0)));
    if (validLines.length === 0) { this.errorMessage.set('Please add at least one item row.'); return; }

    this.saving.set(true);
    const branchId = this.context.branchId() ?? 1;

    this.api.createSales({
      branchId, documentTypeId: this.documentTypeId, financialYearId: 1, salesOrderId: null,
      isReturn: this.isReturn, invoiceDate: this.invoiceDate, customerId: this.customerId, godownId: this.godownId,
      transporterId: this.transporterId, paymentMode: this.cashType, costCentreId: null,
      otherCharges: Number(this.otherCharges) + Number(this.coolieAmount) + Number(this.freightAmount),
      roundOff: 0, triggerBranchSync: this.syncBranches, narration: this.narration,
      billDiscountPercent: this.billDiscountPercent, billDiscountAmount: 0,
      globalDiscountPercent: this.globalDiscountPercent, adjustmentAmount: this.adjustmentAmount,
      billingName: this.billingName || null, customerPhone: this.customerPhone || null,
      supplyType: this.supplyType, taxMode: this.taxMode, priceTier: this.priceTier,
      cashAmount: this.cashAmount, bankAmount: this.bankAmount, creditAmount: this.creditAmount,
      cashTendered: this.cashTendered, agentId: this.agentId, salesmanId: this.salesmanId,
      areaId: this.areaId, routeId: this.routeId, packedBy: this.packedBy || null, packingDetails: this.packingDetails || null,
      deliveryDate: this.deliveryDate || null, dueDate: this.dueDate || null, referenceNumber: this.referenceNumber || null,
      vehicleNumber: this.vehicleNumber || null, transportMode: this.transportMode || null,
      coolieAmount: this.coolieAmount, freightAmount: this.freightAmount,
      eWayBillNumber: this.eWayBillNumber || null, eWayBillDate: this.eWayBillDate || null,
      shippingName: this.shippingName || null, shippingAddress: this.shippingAddress || null,
      shippingGstin: this.shippingGstin || null, shippingStateCode: this.shippingStateCode || null,
      paymentTerms: this.paymentTerms || null, couponCode: this.couponCode || null,
      couponDiscount: this.couponDiscount, redeemPoints: this.redeemPoints, redeemAmount: this.redeemAmount,
      exchangeAmount: this.exchangeAmount, exchangeReference: this.exchangeReference || null,
      additionalLedgers: this.extraLedgers().filter(e => e.ledgerId > 0),
      lines: validLines.map(l => ({
        itemId: l.itemId, godownId: this.godownId, batchNo: l.batchNo.trim() ? l.batchNo.trim() : null,
        quantity: l.qty, freeQuantity: l.freeQty, unitPrice: l.price, discountPercent: l.discountPercent,
        length: l.length, width: l.width, pieceCount: 1, discountAmount: 0,
        serialOrChassisNo: l.serialOrChassisNo || null, extraDetails: l.extraDetails || null
      }))
    }).subscribe({
      next: res => {
        this.saving.set(false);
        if (res.success && res.data) {
          this.saveMessage.set(`Saved Invoice #${res.data['invoiceNumber']}`);
          this.loadExistingInvoice(Number(res.data['id']), this.settings.getBool('documents.backgroundPrint'));
        }
      },
      error: err => {
        this.saving.set(false);
        this.errorMessage.set(err?.error?.message ?? err?.error?.title ?? 'Failed to save invoice.');
      }
    });
  }

  onReturnToggled(): void {
    this.syncFilteredBillTypes();
    this.touch();
  }

  private syncFilteredBillTypes(): void {
    const all = this.allBillTypes();
    const targetKinds = this.isReturn ? [2] : [1, 5];
    const matching = all.filter(d => targetKinds.includes(Number(d['transactionKind'])));
    const list = matching.length > 0 ? matching : all;
    this.billTypes.set(list);
    if (list.length > 0 && !list.some(d => Number(d['id']) === this.documentTypeId)) {
      const def = list.find(d => d['transactionKind'] === (this.isReturn ? 2 : 1) && d['isDefaultForBranch'])
        ?? list.find(d => d['transactionKind'] === (this.isReturn ? 2 : 1))
        ?? list[0];
      this.documentTypeId = Number(def['id']);
    }
  }

  printSaved(mode: 'INVOICE' | 'PACKAGE_LIST' | 'CARTON_SLIP'): void {
    const inv = this.loadedInvoice();
    if (inv) this.printSvc.printInvoice(inv, mode, this.resolveTemplate(inv));
  }

  openQuickCustomer(): void { this.quickCust = { name: '', phone: '', gstin: '', stateCode: '32' }; this.quickCustErr.set(''); this.showQuickCust.set(true); }

  saveQuickCustomer(): void {
    const name = this.quickCust.name.trim();
    if (!name) { this.quickCustErr.set('Customer name is required.'); return; }
    this.api.upsertCustomer({
      branchId: this.context.branchId() ?? 1, code: `CUS-${Date.now().toString().slice(-5)}`,
      name, phone: this.quickCust.phone || null, whatsappNumber: this.quickCust.phone || null,
      gstin: this.quickCust.gstin || null, stateCode: this.quickCust.stateCode.trim() || '32', creditDays: 0, creditLimit: 0
    }).subscribe({
      next: async res => {
        if (!res.success || !res.data) { this.quickCustErr.set(res.message || 'Unable to create customer.'); return; }
        await this.cache.upsertLocal('customers', res.data);
        this.customerId = Number(res.data['id']);
        this.onCustomerChanged(this.customerId);
        this.showQuickCust.set(false);
      },
      error: err => { this.quickCustErr.set(err?.error?.message ?? 'Failed to save customer.'); }
    });
  }

  private resolveTemplate(inv: PrintableInvoice): PrintTemplateRecord | null {
    const list = this.printFormats();
    return (this.selectedFormatCode ? list.find(t => t.code === this.selectedFormatCode) : undefined)
      ?? (inv.printFormatCode ? list.find(t => t.code === inv.printFormatCode) : undefined)
      ?? list.find(t => t.isDefault) ?? null;
  }

  private loadExistingInvoice(id: number, autoPrint = false): void {
    this.api.getSalesById(id).subscribe(res => {
      if (!res.success || !res.data) return;
      const inv = res.data as unknown as PrintableInvoice & { customerId: number; godownId: number; documentTypeId: number };
      this.loadedInvoice.set(inv);
      this.invoiceDate = inv.invoiceDate;
      this.customerId = inv.customerId;
      this.godownId = inv.godownId;
      this.documentTypeId = inv.documentTypeId;
      this.isReturn = inv.isReturn;
      this.cashType = inv.paymentMode;
      this.narration = inv.narration ?? '';
      this.otherCharges = inv.otherCharges;
      this.isInterstate = inv.branchStateCode !== inv.customerStateCode;
      if (inv.lines.length > 0) {
        this.lines.set(inv.lines.map((l: any) => ({
          itemId: Number(l.itemId ?? 0), itemName: l.itemName, batchNo: l.batchNo ?? '',
          colourId: null, sizeId: null, designId: null, length: 0, width: 0,
          qty: l.quantity, freeQty: l.freeQuantity, price: l.unitPrice, mrp: 0, minSalesRate: 0,
          discountPercent: 0, gstPercent: l.gstPercent, cigCessPercent: 0, cigCessPerUnit: 0
        })));
      }
      this.touch();
      if (autoPrint) this.printSvc.printInvoice(inv, 'INVOICE', this.resolveTemplate(inv));
    });
  }

  itemProfile(itemId: number): { kind: string; attrs: Record<string, any> } {
    if (!itemId) return { kind: 'Standard', attrs: {} };
    const it = this.cache.items().find(x => Number(x['id']) === Number(itemId));
    if (!it) return { kind: 'Standard', attrs: {} };
    const t = this.itemTypes().find(x => Number(x['id']) === Number(it['itemTypeId']));
    let attrs: Record<string, any> = {};
    try {
      if (it['profileAttributesJson']) attrs = JSON.parse(String(it['profileAttributesJson']));
    } catch { attrs = {}; }
    return { kind: String(t?.['profileKind'] ?? 'Standard'), attrs };
  }

  private emptyLine(): SalesLine {
    return {
      itemId: 0, itemName: '', batchNo: '', serialOrChassisNo: '', extraDetails: '', colourId: null, sizeId: null, designId: null,
      length: 0, width: 0, qty: 1, freeQty: 0, price: 0, mrp: 0, minSalesRate: 0,
      discountPercent: 0, gstPercent: 18, cigCessPercent: 0, cigCessPerUnit: 0
    };
  }
}
