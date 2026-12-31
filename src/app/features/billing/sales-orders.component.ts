import { CommonModule } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { MasterCacheStore } from '../../core/cache/master-cache.store';
import { CalcLineResult, TransactionCalculatorService } from '../../core/calculation/transaction-calculator.service';
import { WorkContextStore } from '../../core/context/work-context.store';
import { OfaApiService } from '../../core/services/ofa-api.service';
import { SettingsStore } from '../../core/settings/settings.store';
import { ErpAutocompleteComponent } from '../../shared/ui/erp-autocomplete.component';

interface OrderLineRow {
  itemId: number;
  itemName: string;
  colourId: number | null;
  sizeId: number | null;
  designId: number | null;
  length: number;
  width: number;
  qty: number;
  unitPrice: number;
  mrp: number;
  discountPercent: number;
  gstPercent: number;
}

interface ExtraLedgerRow {
  ledgerId: number;
  ledgerName: string;
  serviceAmount: number;
  gstPercent: number;
  gstAmount: number;
  totalAmount: number;
}

type OrderTab = 'order' | 'other' | 'extra';

@Component({
  selector: 'ofa-sales-orders',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, ErpAutocompleteComponent],
  template: `
    @if (mode() === 'list') {
      <div class="tx-page">
        <div class="tx-top-bar">
          <div class="tx-head-left">
            <div class="tx-icon-badge"><i class="fa-solid fa-clipboard-list"></i></div>
            <div class="tx-top-title">
              <small>Transactions &gt; Sales &gt; Sales Orders</small>
              <h2>Sales Orders Register</h2>
            </div>
          </div>
          <div class="tx-top-actions">
            <button type="button" class="ofa-btn ofa-btn-outline" (click)="loadOrders()">
              <i class="fa-solid fa-rotate"></i> Refresh
            </button>
            <a routerLink="/bill/sales-orders/new" class="ofa-btn ofa-btn-primary">
              <i class="fa-solid fa-plus"></i> New Sales Order
            </a>
          </div>
        </div>

        <div class="ofa-card">
          <div class="tx-list-toolbar">
            <div class="tx-list-filters">
              <input type="search" [(ngModel)]="listSearch" placeholder="Search Order #, customer..." style="min-width:240px;" />
              <select [(ngModel)]="statusFilter">
                <option value="">All Statuses</option>
                <option value="Open">Open</option>
                <option value="Converted">Converted</option>
              </select>
            </div>
            <span class="ofa-badge">{{ filteredOrders().length }} Orders</span>
          </div>

          <div style="overflow-x:auto;">
            <table class="erp-table">
              <thead>
                <tr>
                  <th>Order #</th>
                  <th>Date</th>
                  <th>Customer</th>
                  <th class="num">Items</th>
                  <th class="num">Total (₹)</th>
                  <th>Status</th>
                  <th>Approval</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                @for (o of filteredOrders(); track o['id']) {
                  <tr>
                    <td><strong>{{ o['orderNumber'] }}</strong></td>
                    <td>{{ o['orderDate'] }}</td>
                    <td>{{ o['billingName'] || customerName(o['customerId']) }}</td>
                    <td class="num">{{ $any(o['lines'])?.length ?? 0 }}</td>
                    <td class="num"><strong>₹{{ $any(o['grandTotal']) | number:'1.2-2' }}</strong></td>
                    <td><span class="ofa-badge">{{ o['status'] }}</span></td>
                    <td>{{ o['approvalStatus'] }}</td>
                    <td style="display:flex;gap:0.4rem;flex-wrap:wrap;">
                      <a [routerLink]="['/bill/sales-orders', o['id']]" class="ofa-btn ofa-btn-outline">Open</a>
                      @if (o['status'] !== 'Converted') {
                        <button type="button" class="ofa-btn ofa-btn-primary" (click)="convertOrderToSale(+$any(o)['id'])">Convert → Invoice</button>
                      }
                    </td>
                  </tr>
                } @empty {
                  <tr><td colspan="8" style="text-align:center;color:var(--ofa-muted);padding:1.8rem;">No sales orders found.</td></tr>
                }
              </tbody>
            </table>
          </div>
        </div>
      </div>
    } @else {
      <div class="tx-page">
        @if (showQuickCust()) {
          <div class="ofa-modal-backdrop" (click)="showQuickCust.set(false)">
            <div class="ofa-modal" style="max-width:560px;" (click)="$event.stopPropagation()">
              <div class="ofa-modal-head">
                <h3><i class="fa-solid fa-user-plus"></i> Quick Add Customer</h3>
                <button type="button" class="ofa-btn ofa-btn-outline" (click)="showQuickCust.set(false)">×</button>
              </div>
              @if (quickCustErr()) {
                <div class="err-badge" style="margin-bottom:0.6rem;">{{ quickCustErr() }}</div>
              }
              <div class="tx-grid">
                <div class="ofa-field tx-c6"><label class="ofa-field-req">Customer Name</label><input [(ngModel)]="quickCust.name" placeholder="Full Name" /></div>
                <div class="ofa-field tx-c6"><label>Mobile / Phone</label><input [(ngModel)]="quickCust.phone" placeholder="Mobile #" /></div>
                <div class="ofa-field tx-c6"><label>GSTIN</label><input [(ngModel)]="quickCust.gstin" placeholder="Blank = URP" /></div>
                <div class="ofa-field tx-c6"><label class="ofa-field-req">State Code</label><input [(ngModel)]="quickCust.stateCode" maxlength="2" /></div>
              </div>
              <div style="display:flex;justify-content:flex-end;gap:0.5rem;margin-top:1rem;">
                <button type="button" class="ofa-btn ofa-btn-outline" (click)="showQuickCust.set(false)">Cancel</button>
                <button type="button" class="ofa-btn ofa-btn-primary" (click)="saveQuickCustomer()">Save &amp; Select</button>
              </div>
            </div>
          </div>
        }

        <div class="tx-top-bar">
          <div class="tx-head-left">
            <div class="tx-icon-badge"><i class="fa-solid fa-clipboard-list"></i></div>
            <div class="tx-top-title">
              <small>Transactions &gt; Sales Orders &gt; {{ loadedOrderNumber() || 'Create New' }}</small>
              <h2>
                {{ loadedOrderNumber() ? 'Sales Order: ' + loadedOrderNumber() : 'Create Sales Order' }}
              </h2>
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
              <select [(ngModel)]="priceTier" (ngModelChange)="applyRateTier()" title="Price Tier">
                <option value="SalesRate">Sales Rate</option>
                <option value="MRP">MRP</option>
                <option value="WholesaleRate">Wholesale Rate</option>
                <option value="SpecialRate">Special Rate</option>
              </select>
            }
            <button type="button" class="ofa-btn ofa-btn-outline" (click)="resetOrder()">
              <i class="fa-solid fa-file-circle-plus"></i> New
            </button>
            <a routerLink="/bill/sales-orders" class="ofa-btn ofa-btn-outline">
              <i class="fa-solid fa-arrow-left"></i> Orders List
            </a>
          </div>
        </div>

        @if (saveMessage()) { <div class="ok-box"><i class="fa-solid fa-circle-check"></i> {{ saveMessage() }}</div> }
        @if (errorMessage()) { <div class="err-box"><i class="fa-solid fa-circle-exclamation"></i> {{ errorMessage() }}</div> }

        <div class="tx-editor-split">
          <div class="tx-editor-main">
            <!-- Collapsible Accordion Header Section -->
            <div class="tx-accordion" [class.collapsed]="!headerExpanded()">
              <button type="button" class="tx-acc-bar" (click)="headerExpanded.set(!headerExpanded())">
                <div class="tx-acc-left">
                  <span class="tx-acc-title"><i class="fa-solid fa-id-card"></i> Document &amp; Party Details</span>
                  <div class="tx-acc-chips">
                    <span class="tx-chip">Date: {{ orderDate }}</span>
                    <span class="tx-chip">Customer: {{ billingName || 'Not selected' }}</span>
                    <span class="tx-chip">Series: {{ selectedSeriesName() }}</span>
                    <span class="tx-chip">Godown: {{ selectedGodownName() }}</span>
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
                      <button type="button" [class.active]="activeTab() === 'order'" (click)="activeTab.set('order')">1. Order &amp; Party</button>
                      @if (settings.getBool('billing.transportAndShippingEnabled')) {
                        <button type="button" [class.active]="activeTab() === 'other'" (click)="activeTab.set('other')">2. Delivery, Transport &amp; Address</button>
                      }
                      @if (settings.getBool('billing.additionalLedgersEnabled')) {
                        <button type="button" [class.active]="activeTab() === 'extra'" (click)="activeTab.set('extra')">3. Additional Ledgers ({{ extraLedgers().length }})</button>
                      }
                    </div>
                  }

                  @if (activeTab() === 'order') {
                    <div class="tx-grid">
                      <div class="ofa-field tx-c2">
                        <label class="ofa-field-req">Order Date</label>
                        <input type="date" class="tx-date-in" [(ngModel)]="orderDate" required />
                      </div>
                      <div class="ofa-field tx-c2">
                        <label>Expected Delivery</label>
                        <input type="date" class="tx-date-in" [(ngModel)]="expectedDeliveryDate" />
                      </div>
                      <div class="ofa-field tx-c4">
                        <label class="ofa-field-req">Customer <button type="button" class="mini-plus" (click)="openQuickCustomer()">+ New</button></label>
                        <ofa-erp-autocomplete
                          [(ngModel)]="customerId"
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
                          <label>Order Series</label>
                          <select [(ngModel)]="documentTypeId">
                            @for (dt of orderDocTypes(); track dt['id']) { <option [ngValue]="dt['id']">{{ dt['name'] }} ({{ dt['prefix'] }})</option> }
                            @if (orderDocTypes().length === 0) { <option [ngValue]="1">Sales Order (ORD/)</option> }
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

                      <div class="ofa-field tx-c4">
                        <label>Billing Print Name</label>
                        <input [(ngModel)]="billingName" placeholder="Override print name" />
                      </div>
                      <div class="ofa-field tx-c3">
                        <label>Customer Phone</label>
                        <input [(ngModel)]="customerPhone" placeholder="Mobile #" />
                      </div>
                      <div class="ofa-field tx-c3">
                        <label>Reference / PO #</label>
                        <input [(ngModel)]="referenceNumber" placeholder="Ref #" />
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
                    </div>
                  }

                  @if (activeTab() === 'other') {
                    <div class="tx-grid">
                      <div class="ofa-field tx-c2"><label>Due Date</label><input type="date" class="tx-date-in" [(ngModel)]="dueDate" /></div>
                      <div class="ofa-field tx-c3">
                        <label>Salesman</label>
                        <select [(ngModel)]="salesmanId"><option [ngValue]="null">None</option>@for (a of agents(); track a['id']) { <option [ngValue]="a['id']">{{ a['name'] }}</option> }</select>
                      </div>
                      <div class="ofa-field tx-c3">
                        <label>Agent</label>
                        <select [(ngModel)]="agentId"><option [ngValue]="null">None</option>@for (a of agents(); track a['id']) { <option [ngValue]="a['id']">{{ a['name'] }}</option> }</select>
                      </div>
                      <div class="ofa-field tx-c2">
                        <label>Cost Centre</label>
                        <select [(ngModel)]="costCentreId"><option [ngValue]="null">None</option>@for (c of costCentres(); track c['id']) { <option [ngValue]="c['id']">{{ c['name'] }}</option> }</select>
                      </div>
                      <div class="ofa-field tx-c2">
                        <label>Area</label>
                        <select [(ngModel)]="areaId"><option [ngValue]="null">Default</option>@for (ar of areas(); track ar['id']) { <option [ngValue]="ar['id']">{{ ar['name'] }}</option> }</select>
                      </div>
                      <div class="ofa-field tx-c3">
                        <label>Route</label>
                        <select [(ngModel)]="routeId"><option [ngValue]="null">Default</option>@for (rt of routes(); track rt['id']) { <option [ngValue]="rt['id']">{{ rt['name'] }}</option> }</select>
                      </div>
                      <div class="ofa-field tx-c3">
                        <label>Transporter</label>
                        <select [(ngModel)]="transporterId"><option [ngValue]="null">Self</option>@for (tr of transporters(); track tr['id']) { <option [ngValue]="tr['id']">{{ tr['name'] }}</option> }</select>
                      </div>
                      <div class="ofa-field tx-c2"><label>Vehicle No</label><input [(ngModel)]="vehicleNumber" placeholder="KL-07-..." /></div>
                      <div class="ofa-field tx-c2"><label>Mode</label><input [(ngModel)]="transportMode" placeholder="Road / Van" /></div>
                      <div class="ofa-field tx-c2"><label>Coolie (₹)</label><input type="number" step="0.01" [(ngModel)]="coolieAmount" (ngModelChange)="touch()" /></div>
                      <div class="ofa-field tx-c3"><label>Recipient Name</label><input [(ngModel)]="shippingName" /></div>
                      <div class="ofa-field tx-c3"><label>Recipient GSTIN</label><input [(ngModel)]="shippingGstin" /></div>
                      <div class="ofa-field tx-c2"><label>Ship State</label><input [(ngModel)]="shippingStateCode" maxlength="2" /></div>
                      <div class="ofa-field tx-c2"><label>Freight (₹)</label><input type="number" step="0.01" [(ngModel)]="freightAmount" (ngModelChange)="touch()" /></div>
                      <div class="ofa-field tx-c2"><label>Payment Terms</label><input [(ngModel)]="paymentTerms" /></div>
                      <div class="ofa-field tx-c6"><label>Shipping Address</label><input [(ngModel)]="shippingAddress" /></div>
                      <div class="ofa-field tx-c6"><label>Order Notes</label><input [(ngModel)]="notes" placeholder="Internal remarks..." /></div>
                    </div>
                  }

                  @if (activeTab() === 'extra') {
                    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:0.55rem;">
                      <strong>Additional Charges / Service Ledgers</strong>
                      <button type="button" class="ofa-btn ofa-btn-outline" (click)="addExtraLedger()">+ Add Additional Ledger</button>
                    </div>
                    <table class="erp-table">
                      <thead><tr><th>Ledger (Autocomplete)</th><th>Service Amount (₹)</th><th>GST %</th><th>GST Amt (₹)</th><th>Total (₹)</th><th></th></tr></thead>
                      <tbody>
                        @for (ex of extraLedgers(); track $index) {
                          <tr>
                            <td style="min-width:220px;">
                              <ofa-erp-autocomplete
                                [(ngModel)]="ex.ledgerId"
                                [items]="cache.ledgers()"
                                [searchKeys]="['name', 'code']"
                                subKey="code"
                                placeholder="Search ledger..."
                                (ngModelChange)="recalcExtra(ex)"></ofa-erp-autocomplete>
                            </td>
                            <td><input type="number" step="0.01" [(ngModel)]="ex.serviceAmount" (ngModelChange)="recalcExtra(ex)" class="tx-num-in" style="width:110px;" /></td>
                            <td><input type="number" step="0.01" [(ngModel)]="ex.gstPercent" (ngModelChange)="recalcExtra(ex)" class="tx-num-in" style="width:80px;" /></td>
                            <td>{{ ex.gstAmount | number:'1.2-2' }}</td>
                            <td><strong>{{ ex.totalAmount | number:'1.2-2' }}</strong></td>
                            <td><button type="button" class="del-btn" (click)="removeExtraLedger($index)">×</button></td>
                          </tr>
                        } @empty {
                          <tr><td colspan="6" style="text-align:center;color:var(--ofa-muted);padding:0.85rem;">No additional ledgers added.</td></tr>
                        }
                      </tbody>
                    </table>
                  }
                </div>
              }
            </div>

            <!-- Item Entry Grid (Newest Added Item Always First) -->
            <div class="tx-items-card">
              <div class="tx-items-head">
                <h3>
                  <i class="fa-solid fa-boxes-stacked"></i> Order Items ({{ lines().length }})
                  <small style="font-weight:500;color:var(--ofa-muted);font-size:0.75rem;">Newest added item appears at top</small>
                </h3>
                <div style="display:flex;gap:0.45rem;">
                  <button type="button" class="ofa-btn ofa-btn-primary" (click)="addLines(1)"><i class="fa-solid fa-plus"></i> Add Item Row</button>
                  <button type="button" class="ofa-btn ofa-btn-outline" (click)="addLines(5)">+ Add 5 Rows</button>
                </div>
              </div>

              <div class="table-scroll">
                <table class="erp-table">
                  <thead>
                    <tr>
                      <th>#</th>
                      <th style="min-width:250px;">Item (Autocomplete) *</th>
                      @if (settings.getBool('inventory.itemColourEnabled')) { <th>Colour</th> }
                      @if (settings.getBool('inventory.itemSizeEnabled')) { <th>Size</th> }
                      @if (settings.getBool('inventory.itemDesignEnabled')) { <th>Design</th> }
                      @if (settings.getBool('sales.sqftCalculationEnabled')) { <th class="num">Len</th><th class="num">Wid</th> }
                      <th class="num">Qty</th>
                      <th class="num">Price (₹)</th>
                      @if (settings.getBool('sales.lineDiscountEnabled', true)) { <th class="num">Dis %</th> }
                      <th class="num">Taxable</th>
                      <th class="num">GST %</th>
                      <th class="num">GST Amt</th>
                      <th class="num">Total (₹)</th>
                      <th></th>
                    </tr>
                  </thead>
                  <tbody>
                    @for (l of lines(); track $index) {
                      <tr>
                        <td>
                          {{ lines().length - $index }}
                          @if ($index === 0 && lines().length > 1) { <span class="tx-new-pill">NEW</span> }
                        </td>
                        <td>
                          <ofa-erp-autocomplete
                            [(ngModel)]="l.itemId"
                            [items]="cache.items()"
                            remoteEndpoint="masters/items"
                            subKey="salesRate"
                            subPrefix="₹"
                            placeholder="Scan barcode or type item..."
                            (ngModelChange)="onItemPicked($index, $event)"></ofa-erp-autocomplete>
                        </td>
                        @if (settings.getBool('inventory.itemColourEnabled')) {
                          <td><select [(ngModel)]="l.colourId"><option [ngValue]="null">-</option>@for (c of cache.colours(); track c['id']) { <option [ngValue]="c['id']">{{ c['name'] }}</option> }</select></td>
                        }
                        @if (settings.getBool('inventory.itemSizeEnabled')) {
                          <td><select [(ngModel)]="l.sizeId"><option [ngValue]="null">-</option>@for (s of cache.sizes(); track s['id']) { <option [ngValue]="s['id']">{{ s['name'] }}</option> }</select></td>
                        }
                        @if (settings.getBool('inventory.itemDesignEnabled')) {
                          <td><select [(ngModel)]="l.designId"><option [ngValue]="null">-</option>@for (d of cache.designs(); track d['id']) { <option [ngValue]="d['id']">{{ d['name'] }}</option> }</select></td>
                        }
                        @if (settings.getBool('sales.sqftCalculationEnabled')) {
                          <td><input type="number" class="tx-num-in" [(ngModel)]="l.length" (ngModelChange)="touch()" /></td>
                          <td><input type="number" class="tx-num-in" [(ngModel)]="l.width" (ngModelChange)="touch()" /></td>
                        }
                        <td><input type="number" step="0.01" min="0.01" class="tx-num-in" [(ngModel)]="l.qty" (ngModelChange)="touch()" /></td>
                        <td><input type="number" step="0.01" min="0" class="tx-num-in" [(ngModel)]="l.unitPrice" (ngModelChange)="touch()" /></td>
                        @if (settings.getBool('sales.lineDiscountEnabled', true)) {
                          <td><input type="number" step="0.01" min="0" max="100" class="tx-num-in" [(ngModel)]="l.discountPercent" (ngModelChange)="touch()" /></td>
                        }
                        <td class="num">{{ calcLine($index)?.taxableValue ?? 0 | number:'1.2-2' }}</td>
                        <td class="num">{{ l.gstPercent }}%</td>
                        <td class="num">{{ lineGst($index) | number:'1.2-2' }}</td>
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
              <h3><i class="fa-solid fa-calculator"></i> Order Summary</h3>
              <span class="ofa-status-dot" [class.ok]="!!loadedOrderId()" [class.warn]="!loadedOrderId()">
                {{ loadedOrderStatus() || 'Draft' }}
              </span>
            </div>
            <div class="ofa-field">
              <label>Expected Payment Mode</label>
              <select [(ngModel)]="paymentMode">
                <option value="Credit">Credit</option>
                <option value="Cash">Cash</option>
                <option value="Bank">Bank / UPI</option>
              </select>
            </div>
            <div class="ofa-field">
              <label>Bill Discount %</label>
              <input type="number" step="0.01" [(ngModel)]="billDiscountPercent" (ngModelChange)="touch()" />
            </div>
            <div class="ofa-field">
              <label>Other Charges (₹)</label>
              <input type="number" step="0.01" [(ngModel)]="otherCharges" (ngModelChange)="touch()" />
            </div>
            <div class="ofa-field">
              <label>Adjustment (+/-)</label>
              <input type="number" step="0.01" [(ngModel)]="adjustmentAmount" (ngModelChange)="touch()" />
            </div>

            <div class="totals-box">
              <div class="tot-row"><span>Taxable Total</span><span>{{ calcResult().taxableTotal | number:'1.2-2' }}</span></div>
              <div class="tot-row"><span><i class="tx-dot cgst"></i>CGST</span><span>{{ calcResult().cgstTotal | number:'1.2-2' }}</span></div>
              <div class="tot-row"><span><i class="tx-dot sgst"></i>SGST</span><span>{{ calcResult().sgstTotal | number:'1.2-2' }}</span></div>
              <div class="tot-row"><span><i class="tx-dot igst"></i>IGST</span><span>{{ calcResult().igstTotal | number:'1.2-2' }}</span></div>
              @if (extraTotal() > 0) { <div class="tot-row"><span>Additional Ledgers</span><span>{{ extraTotal() | number:'1.2-2' }}</span></div> }
              <div class="tot-row"><span>Round Off</span><span>{{ calcResult().roundOff | number:'1.2-2' }}</span></div>
            </div>

            <div class="tx-net-highlight">
              <span style="font-weight:700;font-size:0.9rem;">Order Total (₹)</span>
              <strong style="font-size:1.15rem;color:var(--ofa-primary);font-variant-numeric:tabular-nums;">{{ netOrderTotal() | number:'1.2-2' }}</strong>
            </div>

            @if (loadedOrderId() && loadedOrderStatus() !== 'Converted') {
              <button type="button" class="ofa-btn ofa-btn-outline" (click)="convertOrderToSale(loadedOrderId()!)">
                <i class="fa-solid fa-file-invoice-dollar"></i> Convert → Sales Invoice
              </button>
            }

            <button type="button" class="ofa-btn ofa-btn-primary tx-cta-save save-btn" [disabled]="saving()" (click)="saveOrder()">
              <i class="fa-solid fa-floppy-disk"></i> {{ saving() ? 'Saving...' : 'Save Sales Order' }}
            </button>
          </aside>
        </div>
      </div>
    }
  `,
  styles: [`
    .table-scroll { overflow-x: auto; }
    .del-btn { border: none; background: transparent; color: #dc2626; font-size: 1.1rem; cursor: pointer; }
    .totals-box { border-top: 1px solid var(--ofa-border); border-bottom: 1px solid var(--ofa-border); padding: 0.55rem 0; display: flex; flex-direction: column; gap: 0.3rem; }
    .tot-row { display: flex; justify-content: space-between; font-size: 0.83rem; }
    .tot-row.grand { font-weight: 700; font-size: 1.05rem; padding-top: 0.35rem; border-top: 1px dashed var(--ofa-border); color: var(--ofa-primary); }
    .save-btn { justify-content: center; padding: 0.62rem; }
    .mini-plus { margin-left: 0.3rem; font-size: 0.66rem; padding: 0.05rem 0.34rem; border: 1px solid var(--ofa-primary); color: var(--ofa-primary); background: transparent; border-radius: 4px; cursor: pointer; }
    .ok-box { background: #f0fdf4; color: #166534; border: 1px solid #bbf7d0; padding: 0.52rem 0.8rem; border-radius: 8px; font-size: 0.84rem; font-weight: 600; }
    .err-box { background: #fef2f2; color: #b91c1c; border: 1px solid #fecaca; padding: 0.52rem 0.8rem; border-radius: 8px; font-size: 0.84rem; font-weight: 600; }
    .err-badge { color: #dc2626; font-weight: 600; }
  `]
})
export class SalesOrdersComponent implements OnInit {
  readonly cache = inject(MasterCacheStore);
  readonly settings = inject(SettingsStore);
  private readonly calculator = inject(TransactionCalculatorService);
  private readonly api = inject(OfaApiService);
  private readonly context = inject(WorkContextStore);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  readonly mode = signal<'list' | 'editor'>('list');
  readonly headerExpanded = signal(true);
  readonly activeTab = signal<OrderTab>('order');
  readonly orders = signal<Record<string, unknown>[]>([]);
  readonly godowns = signal<Record<string, unknown>[]>([]);
  readonly orderDocTypes = signal<Record<string, unknown>[]>([]);
  readonly salesDocTypes = signal<Record<string, unknown>[]>([]);
  readonly agents = signal<Record<string, any>[]>([]);
  readonly areas = signal<Record<string, any>[]>([]);
  readonly routes = signal<Record<string, any>[]>([]);
  readonly transporters = signal<Record<string, any>[]>([]);
  readonly costCentres = signal<Record<string, any>[]>([]);
  readonly extraLedgers = signal<ExtraLedgerRow[]>([]);

  readonly loadedOrderId = signal<number | null>(null);
  readonly loadedOrderNumber = signal<string | null>(null);
  readonly loadedOrderStatus = signal<string>('Open');

  readonly saving = signal(false);
  readonly showQuickCust = signal(false);
  readonly quickCustErr = signal('');
  quickCust = { name: '', phone: '', gstin: '', stateCode: '32' };
  readonly saveMessage = signal('');
  readonly errorMessage = signal('');

  listSearch = '';
  statusFilter = '';

  orderDate = new Date().toISOString().slice(0, 10);
  expectedDeliveryDate = '';
  dueDate = '';
  customerId = 0;
  billingName = '';
  customerPhone = '';
  documentTypeId = 1;
  godownId = 1;
  isInterstate = false;
  taxMode = 'Excluded';
  supplyType = 'B2C';
  priceTier = 'SalesRate';
  paymentMode = 'Credit';

  referenceNumber = '';
  salesmanId: number | null = null;
  agentId: number | null = null;
  costCentreId: number | null = null;
  areaId: number | null = null;
  routeId: number | null = null;
  transporterId: number | null = null;
  vehicleNumber = '';
  transportMode = '';
  coolieAmount = 0;
  freightAmount = 0;
  otherCharges = 0;
  adjustmentAmount = 0;
  billDiscountPercent = 0;
  shippingName = '';
  shippingGstin = '';
  shippingStateCode = '';
  shippingAddress = '';
  paymentTerms = '';
  notes = '';

  private readonly tick = signal(0);
  readonly lines = signal<OrderLineRow[]>([this.emptyLine()]);

  readonly filteredOrders = computed(() => {
    const q = this.listSearch.trim().toLowerCase();
    const st = this.statusFilter;
    return this.orders().filter(o => {
      if (st && String(o['status'] ?? '') !== st) return false;
      if (!q) return true;
      const cust = this.customerName(o['customerId']).toLowerCase();
      return String(o['orderNumber'] ?? '').toLowerCase().includes(q)
        || String(o['billingName'] ?? '').toLowerCase().includes(q)
        || cust.includes(q);
    });
  });

  readonly calcResult = computed(() => {
    this.tick();
    return this.calculator.calculateDocument({
      kind: 'sales',
      isInterstate: this.isInterstate,
      billDiscountPercent: this.billDiscountPercent,
      otherCharges: Number(this.otherCharges) + Number(this.coolieAmount) + Number(this.freightAmount),
      adjustmentAmount: this.adjustmentAmount,
      lines: this.lines().map(l => ({
        itemId: l.itemId, itemName: l.itemName, qty: l.qty, length: l.length, width: l.width,
        unitPrice: l.unitPrice, mrp: l.mrp, discountPercent: l.discountPercent, gstPercent: l.gstPercent
      }))
    });
  });

  selectedSeriesName(): string {
    return String(this.orderDocTypes().find(d => Number(d['id']) === Number(this.documentTypeId))?.['prefix'] ?? 'ORD');
  }
  selectedGodownName(): string {
    return String(this.godowns().find(g => Number(g['id']) === Number(this.godownId))?.['name'] ?? 'Main Store');
  }
  extraTotal(): number {
    return this.extraLedgers().reduce((s, x) => s + Number(x.totalAmount || 0), 0);
  }
  netOrderTotal(): number {
    return Math.max(0, this.calcResult().grandTotal + this.extraTotal());
  }

  ngOnInit(): void {
    this.mode.set(this.route.snapshot.data['mode'] === 'editor' ? 'editor' : 'list');
    const branchId = this.context.branchId();
    this.loadOrders();
    this.api.getGodowns(branchId).subscribe({
      next: res => {
        if (res.success && res.data) {
          const list = res.data as Record<string, unknown>[];
          this.godowns.set(list);
          if (list.length > 0 && !this.loadedOrderId()) this.godownId = Number(list[0]['id']);
        }
      },
      error: () => {}
    });
    this.api.getDocumentTypes(branchId).subscribe({
      next: res => {
        if (res.success && res.data) {
          const all = res.data as Record<string, unknown>[];
          const ord = all.filter(d => d['transactionKind'] === 4);
          const sal = all.filter(d => d['transactionKind'] === 1);
          this.orderDocTypes.set(ord);
          this.salesDocTypes.set(sal);
          if (ord.length > 0 && !this.loadedOrderId()) this.documentTypeId = Number(ord[0]['id']);
        }
      },
      error: () => {}
    });
    this.api.getList('general-masters/agents').subscribe({ next: r => r.success && r.data && this.agents.set(r.data), error: () => {} });
    this.api.getList('general-masters/areas').subscribe({ next: r => r.success && r.data && this.areas.set(r.data), error: () => {} });
    this.api.getList('general-masters/routes').subscribe({ next: r => r.success && r.data && this.routes.set(r.data), error: () => {} });
    this.api.getList('masters/transporters').subscribe({ next: r => r.success && r.data && this.transporters.set(r.data), error: () => {} });
    this.api.getList('masters/cost-centres').subscribe({ next: r => r.success && r.data && this.costCentres.set(r.data), error: () => {} });
  }

  loadOrders(): void {
    this.api.getSalesOrders(1, 100).subscribe({
      next: res => {
        if (res.success && res.data) {
          const items = res.data.items as Record<string, unknown>[];
          this.orders.set(items);
          const idParam = Number(this.route.snapshot.paramMap.get('id') || 0);
          if (idParam > 0 && this.mode() === 'editor') {
            const match = items.find(x => Number(x['id']) === idParam);
            if (match) this.hydrateOrder(match);
          }
        }
      },
      error: () => {}
    });
  }

  private hydrateOrder(o: Record<string, unknown>): void {
    this.loadedOrderId.set(Number(o['id']));
    this.loadedOrderNumber.set(String(o['orderNumber'] ?? ''));
    this.loadedOrderStatus.set(String(o['status'] ?? 'Open'));
    this.orderDate = String(o['orderDate'] ?? this.orderDate);
    this.expectedDeliveryDate = String(o['expectedDeliveryDate'] ?? '');
    this.customerId = Number(o['customerId'] ?? 0);
    this.billingName = String(o['billingName'] ?? '');
    this.customerPhone = String(o['customerPhone'] ?? '');
    this.godownId = Number(o['godownId'] ?? 1);
    this.documentTypeId = Number(o['documentTypeId'] ?? 1);
    this.paymentMode = String(o['paymentMode'] ?? 'Credit');
    this.taxMode = String(o['taxMode'] ?? 'Excluded');
    this.supplyType = String(o['supplyType'] ?? 'B2C');
    this.priceTier = String(o['priceTier'] ?? 'SalesRate');
    this.notes = String(o['notes'] ?? '');
    this.referenceNumber = String(o['referenceNumber'] ?? '');
    this.coolieAmount = Number(o['coolieAmount'] ?? 0);
    this.freightAmount = Number(o['freightAmount'] ?? 0);
    this.otherCharges = Number(o['otherCharges'] ?? 0);

    const rawLines = (o['lines'] as Record<string, any>[] | undefined) ?? [];
    if (rawLines.length > 0) {
      this.lines.set(rawLines.map(l => {
        const it = this.cache.items().find(i => Number(i['id']) === Number(l['itemId']));
        return {
          itemId: Number(l['itemId']),
          itemName: String(it?.['name'] ?? `Item #${l['itemId']}`),
          colourId: null, sizeId: null, designId: null, length: 0, width: 0,
          qty: Number(l['quantity'] ?? 1),
          unitPrice: Number(l['unitPrice'] ?? 0),
          mrp: Number(it?.['mrp'] ?? 0),
          discountPercent: Number(l['discountPercent'] ?? 0),
          gstPercent: Number(l['gstPercent'] ?? 18)
        };
      }));
    }
    this.touch();
  }

  customerName(id: unknown): string {
    return String(this.cache.customers().find(c => Number(c['id']) === Number(id))?.['name'] ?? `Customer #${id}`);
  }

  onCustomerChanged(custId: number): void {
    const cust = this.cache.customers().find(c => Number(c['id']) === Number(custId));
    const branchState = this.context.activeBranch()?.stateCode ?? '32';
    if (cust) {
      this.billingName = String(cust['name'] ?? '');
      this.customerPhone = String(cust['phone'] ?? '');
      this.isInterstate = String(cust['stateCode'] ?? branchState) !== branchState;
      this.supplyType = cust['gstin'] ? 'B2B' : 'B2C';
      this.touch();
    }
  }

  applyRateTier(): void {
    this.lines.update(arr => arr.map(row => {
      const it = this.cache.items().find(i => Number(i['id']) === row.itemId);
      if (!it) return row;
      const r = this.priceTier === 'MRP' ? Number(it['mrp'] ?? row.unitPrice)
        : this.priceTier === 'WholesaleRate' ? Number(it['wholesaleRate'] ?? row.unitPrice)
        : this.priceTier === 'SpecialRate' ? Number(it['specialRate'] ?? row.unitPrice)
        : Number(it['salesRate'] ?? row.unitPrice);
      return { ...row, unitPrice: r > 0 ? r : row.unitPrice };
    }));
    this.touch();
  }

  onItemPicked(idx: number, itemId: number): void {
    const it = this.cache.items().find(i => Number(i['id']) === Number(itemId));
    if (!it) return;
    const tax = this.cache.taxes().find(t => Number(t['id']) === Number(it['taxMasterId'] ?? 0));
    const rate = this.priceTier === 'MRP' ? Number(it['mrp'] ?? it['salesRate'] ?? 0) : Number(it['salesRate'] ?? 0);
    this.lines.update(arr => arr.map((r, i) => i === idx ? {
      ...r, itemId, itemName: String(it['name'] ?? ''), unitPrice: rate, mrp: Number(it['mrp'] ?? 0), gstPercent: Number(tax?.['totalRatePercent'] ?? 0)
    } : r));
    this.touch();
  }

  addLines(count: number): void {
    // Last added item appears FIRST (top of item table)
    const fresh = Array.from({ length: count }, () => this.emptyLine());
    this.lines.update(arr => [...fresh, ...arr]);
    this.touch();
  }
  removeLine(idx: number): void {
    this.lines.update(arr => arr.filter((_, i) => i !== idx));
    this.touch();
  }
  addExtraLedger(): void {
    this.extraLedgers.update(arr => [{ ledgerId: 0, ledgerName: '', serviceAmount: 0, gstPercent: 18, gstAmount: 0, totalAmount: 0 }, ...arr]);
  }
  removeExtraLedger(i: number): void {
    this.extraLedgers.update(arr => arr.filter((_, idx) => idx !== i));
  }
  recalcExtra(row: ExtraLedgerRow): void {
    const l = this.cache.ledgers().find(x => Number(x['id']) === Number(row.ledgerId));
    if (l) row.ledgerName = String(l['name'] ?? '');
    row.gstAmount = +((Number(row.serviceAmount || 0) * Number(row.gstPercent || 0)) / 100).toFixed(2);
    row.totalAmount = +(Number(row.serviceAmount || 0) + row.gstAmount).toFixed(2);
  }

  calcLine(i: number): CalcLineResult | undefined { return this.calcResult().lines[i]; }
  lineGst(i: number): number { const l = this.calcLine(i); return l ? l.cgstAmount + l.sgstAmount + l.igstAmount : 0; }
  touch(): void { this.tick.update(v => v + 1); }

  saveOrder(): void {
    this.errorMessage.set('');
    this.saveMessage.set('');
    if (!this.customerId) { this.errorMessage.set('Please select a Customer.'); return; }
    const valid = this.lines().filter(l => l.itemId > 0 && l.qty > 0);
    if (valid.length === 0) { this.errorMessage.set('Please add at least one item row with Qty > 0.'); return; }

    this.saving.set(true);
    this.api.createSalesOrder({
      branchId: this.context.branchId() ?? 1,
      documentTypeId: this.documentTypeId,
      financialYearId: 1,
      orderDate: this.orderDate,
      expectedDeliveryDate: this.expectedDeliveryDate || null,
      customerId: this.customerId,
      godownId: this.godownId,
      notes: this.notes || null,
      billDiscountPercent: this.billDiscountPercent,
      billDiscountAmount: 0,
      globalDiscountPercent: 0,
      otherCharges: this.otherCharges,
      coolieAmount: this.coolieAmount,
      freightAmount: this.freightAmount,
      adjustmentAmount: this.adjustmentAmount,
      roundOff: 0,
      billingName: this.billingName || null,
      customerPhone: this.customerPhone || null,
      supplyType: this.supplyType,
      taxMode: this.taxMode,
      priceTier: this.priceTier,
      paymentMode: this.paymentMode,
      transporterId: this.transporterId,
      costCentreId: this.costCentreId,
      agentId: this.agentId,
      salesmanId: this.salesmanId,
      areaId: this.areaId,
      routeId: this.routeId,
      dueDate: this.dueDate || null,
      referenceNumber: this.referenceNumber || null,
      vehicleNumber: this.vehicleNumber || null,
      transportMode: this.transportMode || null,
      shippingName: this.shippingName || null,
      shippingAddress: this.shippingAddress || null,
      shippingGstin: this.shippingGstin || null,
      shippingStateCode: this.shippingStateCode || null,
      paymentTerms: this.paymentTerms || null,
      additionalLedgers: this.extraLedgers().filter(e => e.ledgerId > 0),
      lines: valid.map(l => ({
        itemId: l.itemId, quantity: l.qty, unitPrice: l.unitPrice, discountPercent: l.discountPercent,
        length: l.length, width: l.width, pieceCount: 1
      }))
    }).subscribe({
      next: res => {
        this.saving.set(false);
        if (res.success && res.data) {
          this.saveMessage.set(`Sales Order #${res.data['orderNumber']} saved with ${valid.length} item(s).`);
          this.resetOrder(true);
        } else {
          this.errorMessage.set(res.message || 'Save failed.');
        }
      },
      error: err => {
        this.saving.set(false);
        this.errorMessage.set(err?.error?.message ?? err?.error?.title ?? 'Error saving sales order.');
      }
    });
  }

  convertOrderToSale(orderId: number): void {
    const docId = Number(this.salesDocTypes()[0]?.['id'] ?? 1);
    this.api.convertSalesOrder(orderId, docId).subscribe({
      next: res => {
        if (res.success && res.data) {
          this.loadOrders();
          void this.router.navigate(['/bill/sales', res.data['id']]);
        }
      },
      error: err => this.errorMessage.set(err?.error?.message ?? 'Unable to convert sales order.')
    });
  }

  resetOrder(keepMessage = false): void {
    if (!keepMessage) { this.saveMessage.set(''); this.errorMessage.set(''); }
    this.loadedOrderId.set(null);
    this.loadedOrderNumber.set(null);
    this.loadedOrderStatus.set('Open');
    this.customerId = 0; this.billingName = ''; this.customerPhone = '';
    this.lines.set([this.emptyLine()]); this.extraLedgers.set([]);
    this.notes = ''; this.referenceNumber = ''; this.coolieAmount = 0; this.freightAmount = 0; this.otherCharges = 0;
    this.touch();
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
        if (!res.success || !res.data) { this.quickCustErr.set(res.message || 'Unable to save customer.'); return; }
        await this.cache.upsertLocal('customers', res.data);
        this.customerId = Number(res.data['id']);
        this.onCustomerChanged(this.customerId);
        this.showQuickCust.set(false);
      },
      error: err => { this.quickCustErr.set(err?.error?.message ?? 'Failed to save customer.'); }
    });
  }

  private emptyLine(): OrderLineRow {
    return { itemId: 0, itemName: '', colourId: null, sizeId: null, designId: null, length: 0, width: 0, qty: 1, unitPrice: 0, mrp: 0, discountPercent: 0, gstPercent: 18 };
  }
}
