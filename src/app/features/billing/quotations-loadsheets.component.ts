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

interface QuoteLineRow {
  itemId: number;
  itemName: string;
  qty: number;
  unitPrice: number;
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

@Component({
  selector: 'ofa-quotations-loadsheets',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, ErpAutocompleteComponent],
  template: `
    @if (mode() === 'list') {
      <div class="tx-page">
        <div class="tx-top-bar">
          <div class="tx-head-left">
            <div class="tx-icon-badge"><i class="fa-solid fa-file-signature"></i></div>
            <div class="tx-top-title">
              <small>Transactions &gt; Commercial &gt; Quotations, Delivery &amp; Van Loadsheets</small>
              <h2>Quotations, Delivery Notes &amp; Van Loadsheets</h2>
            </div>
          </div>
          <div class="tx-top-actions">
            <button type="button" class="ofa-btn ofa-btn-outline" (click)="reloadActiveTab()">
              <i class="fa-solid fa-rotate"></i> Refresh
            </button>
            <a [routerLink]="['/bill/quotations-loadsheets/new']" [queryParams]="{ tab: tab() }" class="ofa-btn ofa-btn-primary">
              <i class="fa-solid fa-plus"></i>
              {{ tab() === 'quotations' ? 'New Quotation' : tab() === 'delivery' ? 'New Delivery Note' : 'New Van Loadsheet' }}
            </a>
          </div>
        </div>

        <div class="ofa-tab-underline" style="margin-bottom:0;">
          <button type="button" [class.active]="tab() === 'quotations'" (click)="tab.set('quotations'); loadQuotations()">1. Quotations ({{ quotations().length }})</button>
          <button type="button" [class.active]="tab() === 'delivery'" (click)="tab.set('delivery'); loadDelivery()">2. Delivery Notes ({{ deliveries().length }})</button>
          <button type="button" [class.active]="tab() === 'loadsheets'" (click)="tab.set('loadsheets'); loadLoadsheets()">3. Van Loadsheets ({{ loadsheets().length }})</button>
        </div>

        @if (msg()) { <div class="ok-box"><i class="fa-solid fa-circle-check"></i> {{ msg() }}</div> }
        @if (err()) { <div class="err-box"><i class="fa-solid fa-circle-exclamation"></i> {{ err() }}</div> }

        @if (tab() === 'quotations') {
          <div class="ofa-card">
            <div style="overflow-x:auto;">
              <table class="erp-table">
                <thead><tr><th>Quotation #</th><th>Date</th><th>Customer</th><th class="num">Lines</th><th class="num">Total (₹)</th><th>Status</th><th>Action</th></tr></thead>
                <tbody>
                  @for (q of quotations(); track q['id']) {
                    <tr>
                      <td><strong>{{ q['quotationNumber'] }}</strong></td>
                      <td>{{ q['quotationDate'] }}</td>
                      <td>{{ q['billingName'] || customerName(q['customerId']) }}</td>
                      <td class="num">{{ $any(q['lines'])?.length ?? 0 }}</td>
                      <td class="num"><strong>₹{{ $any(q)['grandTotal'] | number:'1.2-2' }}</strong></td>
                      <td><span class="ofa-badge">{{ q['status'] }}</span></td>
                      <td>
                        @if (q['status'] !== 'Converted') {
                          <button type="button" class="ofa-btn ofa-btn-primary" (click)="convertQuotation(+$any(q)['id'])">Convert → Invoice</button>
                        }
                      </td>
                    </tr>
                  } @empty {
                    <tr><td colspan="7" style="text-align:center;color:var(--ofa-muted);padding:1.8rem;">No quotations created yet.</td></tr>
                  }
                </tbody>
              </table>
            </div>
          </div>
        }

        @if (tab() === 'delivery') {
          <div class="ofa-card">
            <div style="overflow-x:auto;">
              <table class="erp-table">
                <thead><tr><th>Challan #</th><th>Date</th><th>Customer</th><th>Vehicle</th><th class="num">Lines</th><th>Status</th></tr></thead>
                <tbody>
                  @for (d of deliveries(); track d['id']) {
                    <tr>
                      <td><strong>{{ d['deliveryNumber'] }}</strong></td>
                      <td>{{ d['deliveryDate'] }}</td>
                      <td>{{ customerName(d['customerId']) }}</td>
                      <td>{{ d['vehicleNumber'] || '-' }}</td>
                      <td class="num">{{ $any(d['lines'])?.length ?? 0 }}</td>
                      <td><span class="ofa-badge">{{ d['status'] }}</span></td>
                    </tr>
                  } @empty {
                    <tr><td colspan="6" style="text-align:center;color:var(--ofa-muted);padding:1.8rem;">No delivery notes posted yet.</td></tr>
                  }
                </tbody>
              </table>
            </div>
          </div>
        }

        @if (tab() === 'loadsheets') {
          <div class="ofa-card">
            <div style="overflow-x:auto;">
              <table class="erp-table">
                <thead><tr><th>Loadsheet #</th><th>Dispatch Date</th><th>Route</th><th>Driver / Vehicle</th><th class="num">Packages</th><th class="num">Total Value (₹)</th></tr></thead>
                <tbody>
                  @for (ls of loadsheets(); track ls['id']) {
                    <tr>
                      <td><strong>{{ ls['loadsheetNumber'] }}</strong></td>
                      <td>{{ ls['dispatchDate'] }}</td>
                      <td>{{ ls['routeName'] || '-' }}</td>
                      <td>{{ ls['driverName'] || '-' }} ({{ ls['vehicleNumber'] || '-' }})</td>
                      <td class="num">{{ ls['totalPackages'] }}</td>
                      <td class="num"><strong>₹{{ $any(ls)['totalLoadValue'] | number:'1.2-2' }}</strong></td>
                    </tr>
                  } @empty {
                    <tr><td colspan="6" style="text-align:center;color:var(--ofa-muted);padding:1.8rem;">No van loadsheets created yet.</td></tr>
                  }
                </tbody>
              </table>
            </div>
          </div>
        }
      </div>
    } @else {
      <div class="tx-page">
        <div class="tx-top-bar">
          <div class="tx-head-left">
            <div class="tx-icon-badge"><i class="fa-solid fa-file-signature"></i></div>
            <div class="tx-top-title">
              <small>Transactions &gt; Commercial &gt; Create Entry</small>
              <h2>
                {{ tab() === 'quotations' ? 'New Customer Quotation' : tab() === 'delivery' ? 'New Delivery Note' : 'New Van Dispatch Loadsheet' }}
              </h2>
            </div>
          </div>
          <div class="tx-top-actions">
            <div class="ofa-tab-underline" style="margin:0;border:none;">
              <button type="button" [class.active]="tab() === 'quotations'" (click)="tab.set('quotations')">Quotation</button>
              <button type="button" [class.active]="tab() === 'delivery'" (click)="tab.set('delivery')">Delivery Note</button>
              <button type="button" [class.active]="tab() === 'loadsheets'" (click)="tab.set('loadsheets')">Van Loadsheet</button>
            </div>
            <a routerLink="/bill/quotations-loadsheets" class="ofa-btn ofa-btn-outline"><i class="fa-solid fa-arrow-left"></i> Back to Register</a>
          </div>
        </div>

        @if (msg()) { <div class="ok-box"><i class="fa-solid fa-circle-check"></i> {{ msg() }}</div> }
        @if (err()) { <div class="err-box"><i class="fa-solid fa-circle-exclamation"></i> {{ err() }}</div> }

        @if (tab() === 'quotations') {
          <div class="tx-editor-split">
            <div class="tx-editor-main">
              <div class="tx-accordion" [class.collapsed]="!headerExpanded()">
                <button type="button" class="tx-acc-bar" (click)="headerExpanded.set(!headerExpanded())">
                  <div class="tx-acc-left">
                    <span class="tx-acc-title"><i class="fa-solid fa-id-card"></i> Customer &amp; Quotation Header</span>
                    <div class="tx-acc-chips">
                      <span class="tx-chip">Date: {{ qForm.quotationDate }}</span>
                      <span class="tx-chip">Customer: {{ qForm.billingName || 'Not selected' }}</span>
                      <span class="tx-chip">Items: {{ qLines().length }}</span>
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
                        <button type="button" [class.active]="qSubTab() === 'main'" (click)="qSubTab.set('main')">1. Customer &amp; Series</button>
                        @if (settings.getBool('billing.transportAndShippingEnabled')) {
                          <button type="button" [class.active]="qSubTab() === 'other'" (click)="qSubTab.set('other')">2. Shipping &amp; Transport</button>
                        }
                        @if (settings.getBool('billing.additionalLedgersEnabled')) {
                          <button type="button" [class.active]="qSubTab() === 'extra'" (click)="qSubTab.set('extra')">3. Additional Ledgers ({{ qExtras().length }})</button>
                        }
                      </div>
                    }

                    @if (qSubTab() === 'main') {
                      <div class="tx-grid">
                        <div class="ofa-field tx-c2"><label class="ofa-field-req">Quote Date</label><input type="date" class="tx-date-in" [(ngModel)]="qForm.quotationDate" required /></div>
                        <div class="ofa-field tx-c2"><label>Valid Until</label><input type="date" class="tx-date-in" [(ngModel)]="qForm.validUntilDate" /></div>
                        <div class="ofa-field tx-c4">
                          <label class="ofa-field-req">Customer (Autocomplete)</label>
                          <ofa-erp-autocomplete
                            [(ngModel)]="qForm.customerId"
                            [items]="cache.customers()"
                            [searchKeys]="['name', 'code', 'phone', 'gstin']"
                            subKey="stateCode"
                            subPrefix="State: "
                            placeholder="Search customer..."
                            (ngModelChange)="onQuoteCustomer($event)"></ofa-erp-autocomplete>
                        </div>
                        @if (settings.getBool('documents.billTypesEnabled')) {
                          <div class="ofa-field tx-c2">
                            <label>Bill Series</label>
                            <select [(ngModel)]="qForm.documentTypeId">
                              @for (dt of quoteDocTypes(); track dt['id']) { <option [ngValue]="dt['id']">{{ dt['name'] }} ({{ dt['prefix'] }})</option> }
                              @if (quoteDocTypes().length === 0) { <option [ngValue]="1">Quotation (QTN/)</option> }
                            </select>
                          </div>
                        }
                        @if (settings.getBool('inventory.godownEnabled')) {
                          <div class="ofa-field tx-c2">
                            <label>Godown</label>
                            <select [(ngModel)]="qForm.godownId">
                              @for (g of godowns(); track g['id']) { <option [ngValue]="g['id']">{{ g['name'] }}</option> }
                              @if (godowns().length === 0) { <option [ngValue]="1">Main Store</option> }
                            </select>
                          </div>
                        }
                        <div class="ofa-field tx-c4"><label>Billing Name</label><input [(ngModel)]="qForm.billingName" /></div>
                        <div class="ofa-field tx-c3"><label>Customer Phone</label><input [(ngModel)]="qForm.customerPhone" /></div>
                        <div class="ofa-field tx-c3"><label>Reference #</label><input [(ngModel)]="qForm.referenceNumber" /></div>
                        @if (settings.getBool('company.taxSystem.isGst', true)) {
                          <div class="ofa-field tx-c2">
                            <label>Tax Scope</label>
                            <label class="tx-check-box"><input type="checkbox" [(ngModel)]="qInterstate" (ngModelChange)="touch()" /> Interstate IGST</label>
                          </div>
                        }
                      </div>
                    }

                    @if (qSubTab() === 'other') {
                      <div class="tx-grid">
                        <div class="ofa-field tx-c3"><label>Salesman</label><select [(ngModel)]="qForm.salesmanId"><option [ngValue]="null">None</option>@for (a of agents(); track a['id']) { <option [ngValue]="a['id']">{{ a['name'] }}</option> }</select></div>
                        <div class="ofa-field tx-c3"><label>Transporter</label><select [(ngModel)]="qForm.transporterId"><option [ngValue]="null">None</option>@for (t of transporters(); track t['id']) { <option [ngValue]="t['id']">{{ t['name'] }}</option> }</select></div>
                        <div class="ofa-field tx-c2"><label>Vehicle #</label><input [(ngModel)]="qForm.vehicleNumber" /></div>
                        <div class="ofa-field tx-c2"><label>Coolie (₹)</label><input type="number" step="0.01" [(ngModel)]="qForm.coolieAmount" (ngModelChange)="touch()" /></div>
                        <div class="ofa-field tx-c2"><label>Freight (₹)</label><input type="number" step="0.01" [(ngModel)]="qForm.freightAmount" (ngModelChange)="touch()" /></div>
                        <div class="ofa-field tx-c6"><label>Shipping Address</label><input [(ngModel)]="qForm.shippingAddress" /></div>
                        <div class="ofa-field tx-c3"><label>Terms &amp; Conditions</label><input [(ngModel)]="qForm.paymentTerms" /></div>
                        <div class="ofa-field tx-c3"><label>Notes</label><input [(ngModel)]="qForm.notes" /></div>
                      </div>
                    }

                    @if (qSubTab() === 'extra') {
                      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:0.5rem;">
                        <strong>Additional Charges Ledgers</strong>
                        <button type="button" class="ofa-btn ofa-btn-outline" (click)="addQExtra()">+ Add Ledger</button>
                      </div>
                      <table class="erp-table">
                        <thead><tr><th>Ledger</th><th>Service Amt</th><th>GST %</th><th>Total</th><th></th></tr></thead>
                        <tbody>
                          @for (ex of qExtras(); track $index) {
                            <tr>
                              <td style="min-width:220px;"><ofa-erp-autocomplete [(ngModel)]="ex.ledgerId" [items]="cache.ledgers()" subKey="code" (ngModelChange)="recalcExtra(ex)"></ofa-erp-autocomplete></td>
                              <td><input type="number" step="0.01" [(ngModel)]="ex.serviceAmount" (ngModelChange)="recalcExtra(ex)" class="tx-num-in" style="width:100px;" /></td>
                              <td><input type="number" step="0.01" [(ngModel)]="ex.gstPercent" (ngModelChange)="recalcExtra(ex)" class="tx-num-in" style="width:75px;" /></td>
                              <td><strong>{{ ex.totalAmount | number:'1.2-2' }}</strong></td>
                              <td><button type="button" class="del-btn" (click)="removeQExtra($index)">×</button></td>
                            </tr>
                          } @empty {
                            <tr><td colspan="5" style="text-align:center;color:var(--ofa-muted);padding:0.85rem;">No additional ledgers.</td></tr>
                          }
                        </tbody>
                      </table>
                    }
                  </div>
                }
              </div>

              <div class="tx-items-card">
                <div class="tx-items-head">
                  <h3><i class="fa-solid fa-boxes-stacked"></i> Quotation Items ({{ qLines().length }}) <small style="font-weight:500;color:var(--ofa-muted);font-size:0.75rem;">Newest added item appears at top</small></h3>
                  <div style="display:flex;gap:0.45rem;">
                    <button type="button" class="ofa-btn ofa-btn-primary" (click)="addQLines(1)"><i class="fa-solid fa-plus"></i> Add Item Row</button>
                    <button type="button" class="ofa-btn ofa-btn-outline" (click)="addQLines(5)">+ Add 5 Rows</button>
                  </div>
                </div>
                <div style="overflow-x:auto;">
                  <table class="erp-table">
                    <thead><tr><th>#</th><th style="min-width:250px;">Item (Autocomplete) *</th><th class="num">Qty</th><th class="num">Rate (₹)</th>@if (settings.getBool('sales.lineDiscountEnabled', true)) { <th class="num">Dis %</th> }<th class="num">GST %</th><th class="num">Total (₹)</th><th></th></tr></thead>
                    <tbody>
                      @for (l of qLines(); track $index) {
                        <tr>
                          <td>{{ qLines().length - $index }} @if ($index === 0 && qLines().length > 1) { <span class="tx-new-pill">NEW</span> }</td>
                          <td>
                            <ofa-erp-autocomplete
                              [(ngModel)]="l.itemId"
                              [items]="cache.items()"
                              remoteEndpoint="masters/items"
                              subKey="salesRate"
                              subPrefix="₹"
                              placeholder="Type item code, barcode, name..."
                              (ngModelChange)="onQuoteItem($index, $event)"></ofa-erp-autocomplete>
                          </td>
                          <td class="num"><input type="number" step="0.01" min="0.01" [(ngModel)]="l.qty" (ngModelChange)="touch()" class="tx-num-in" /></td>
                          <td class="num"><input type="number" step="0.01" min="0" [(ngModel)]="l.unitPrice" (ngModelChange)="touch()" class="tx-num-in" style="width:90px;" /></td>
                          @if (settings.getBool('sales.lineDiscountEnabled', true)) {
                            <td class="num"><input type="number" step="0.01" min="0" max="100" [(ngModel)]="l.discountPercent" (ngModelChange)="touch()" class="tx-num-in" /></td>
                          }
                          <td class="num">{{ l.gstPercent }}%</td>
                          <td class="num"><strong>{{ quoteCalcLine($index)?.lineTotal ?? 0 | number:'1.2-2' }}</strong></td>
                          <td>@if (qLines().length > 1) { <button type="button" class="del-btn" (click)="removeQLine($index)">×</button> }</td>
                        </tr>
                      }
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            <aside class="tx-rail">
              <div class="tx-summary-head">
                <h3><i class="fa-solid fa-calculator"></i> Quotation Summary</h3>
                <span class="ofa-status-dot warn">Draft</span>
              </div>
              <div class="ofa-field"><label>Bill Discount %</label><input type="number" step="0.01" [(ngModel)]="qForm.billDiscountPercent" (ngModelChange)="touch()" /></div>
              <div class="totals-box">
                <div class="tot-row"><span>Taxable</span><span>₹{{ qCalc().taxableTotal | number:'1.2-2' }}</span></div>
                <div class="tot-row"><span><i class="tx-dot cgst"></i>GST</span><span>₹{{ (qCalc().cgstTotal + qCalc().sgstTotal + qCalc().igstTotal) | number:'1.2-2' }}</span></div>
              </div>
              <div class="tx-net-highlight">
                <span style="font-weight:700;font-size:0.9rem;">Net Total</span>
                <strong style="font-size:1.15rem;color:var(--ofa-primary);font-variant-numeric:tabular-nums;">₹{{ quoteNetTotal() | number:'1.2-2' }}</strong>
              </div>
              <button type="button" class="ofa-btn ofa-btn-primary tx-cta-save save-btn" (click)="saveQuotation()">
                <i class="fa-solid fa-floppy-disk"></i> Save Quotation ({{ qLines().length }})
              </button>
            </aside>
          </div>
        }

        @if (tab() === 'delivery') {
          <div class="tx-accordion" [class.collapsed]="!headerExpanded()">
            <button type="button" class="tx-acc-bar" (click)="headerExpanded.set(!headerExpanded())">
              <div class="tx-acc-left">
                <span class="tx-acc-title"><i class="fa-solid fa-truck-fast"></i> Delivery Note Header</span>
                <div class="tx-acc-chips">
                  <span class="tx-chip">Date: {{ dForm.deliveryDate }}</span>
                  <span class="tx-chip">Vehicle: {{ dForm.vehicleNumber || '-' }}</span>
                </div>
              </div>
              <span class="tx-acc-toggle">{{ headerExpanded() ? 'Collapse' : 'Expand' }} <i class="fa-solid" [class.fa-chevron-up]="headerExpanded()" [class.fa-chevron-down]="!headerExpanded()"></i></span>
            </button>
            @if (headerExpanded()) {
              <div class="tx-acc-body">
                <div class="tx-grid">
                  <div class="ofa-field tx-c2"><label class="ofa-field-req">Delivery Date</label><input type="date" class="tx-date-in" [(ngModel)]="dForm.deliveryDate" required /></div>
                  <div class="ofa-field tx-c4">
                    <label class="ofa-field-req">Customer (Autocomplete)</label>
                    <ofa-erp-autocomplete [(ngModel)]="dForm.customerId" [items]="cache.customers()" [searchKeys]="['name', 'code', 'phone']" placeholder="Type customer..."></ofa-erp-autocomplete>
                  </div>
                  <div class="ofa-field tx-c2"><label>Godown</label><select [(ngModel)]="dForm.godownId">@for (g of godowns(); track g['id']) { <option [ngValue]="g['id']">{{ g['name'] }}</option> } @if (godowns().length === 0) { <option [ngValue]="1">Main Store</option> }</select></div>
                  <div class="ofa-field tx-c2"><label>Transporter</label><select [(ngModel)]="dForm.transporterId"><option [ngValue]="null">Self</option>@for (t of transporters(); track t['id']) { <option [ngValue]="t['id']">{{ t['name'] }}</option> }</select></div>
                  <div class="ofa-field tx-c2"><label>Vehicle #</label><input [(ngModel)]="dForm.vehicleNumber" placeholder="KL-07-..." /></div>
                  <div class="ofa-field tx-c12"><label>Delivery Site Address</label><input [(ngModel)]="dForm.deliverySiteAddress" placeholder="Site location" /></div>
                </div>
              </div>
            }
          </div>

          <div class="tx-items-card">
            <div class="tx-items-head">
              <h3><i class="fa-solid fa-boxes-stacked"></i> Delivery Note Items ({{ dLines().length }})</h3>
              <div style="display:flex;gap:0.45rem;">
                <button type="button" class="ofa-btn ofa-btn-outline" (click)="addDLine()">+ Add Item Row</button>
                <button type="button" class="ofa-btn ofa-btn-primary" (click)="saveDelivery()"><i class="fa-solid fa-floppy-disk"></i> Save Delivery Note ({{ dLines().length }})</button>
              </div>
            </div>
            <table class="erp-table">
              <thead><tr><th>#</th><th style="min-width:250px;">Item (Autocomplete)</th><th>Batch #</th><th class="num">Qty</th><th class="num">Rate (₹)</th><th></th></tr></thead>
              <tbody>
                @for (l of dLines(); track $index) {
                  <tr>
                    <td>{{ dLines().length - $index }}</td>
                    <td><ofa-erp-autocomplete [(ngModel)]="l.itemId" [items]="cache.items()" remoteEndpoint="masters/items" subKey="salesRate" subPrefix="₹" (ngModelChange)="onDelivItem($index, $event)"></ofa-erp-autocomplete></td>
                    <td><input [(ngModel)]="l.batchNo" placeholder="Batch #" style="width:100px;height:32px;" /></td>
                    <td class="num"><input type="number" step="0.01" min="0.01" [(ngModel)]="l.quantity" class="tx-num-in" /></td>
                    <td class="num"><input type="number" step="0.01" [(ngModel)]="l.unitRate" class="tx-num-in" style="width:90px;" /></td>
                    <td>@if (dLines().length > 1) { <button type="button" class="del-btn" (click)="removeDLine($index)">×</button> }</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        }

        @if (tab() === 'loadsheets') {
          <div class="tx-accordion" [class.collapsed]="!headerExpanded()">
            <button type="button" class="tx-acc-bar" (click)="headerExpanded.set(!headerExpanded())">
              <div class="tx-acc-left">
                <span class="tx-acc-title"><i class="fa-solid fa-van-shuttle"></i> Dispatch Route &amp; Vehicle</span>
                <div class="tx-acc-chips">
                  <span class="tx-chip">Date: {{ lForm.dispatchDate }}</span>
                  <span class="tx-chip">Route: {{ lForm.routeName || 'Unassigned' }}</span>
                </div>
              </div>
              <span class="tx-acc-toggle">{{ headerExpanded() ? 'Collapse' : 'Expand' }} <i class="fa-solid" [class.fa-chevron-up]="headerExpanded()" [class.fa-chevron-down]="!headerExpanded()"></i></span>
            </button>
            @if (headerExpanded()) {
              <div class="tx-acc-body">
                <div class="tx-grid">
                  <div class="ofa-field tx-c2"><label class="ofa-field-req">Dispatch Date</label><input type="date" class="tx-date-in" [(ngModel)]="lForm.dispatchDate" required /></div>
                  <div class="ofa-field tx-c3"><label>Route</label><select [(ngModel)]="lForm.routeName"><option value="">Select Route...</option>@for (r of routes(); track r['id']) { <option [value]="r['name']">{{ r['name'] }}</option> }</select></div>
                  <div class="ofa-field tx-c3"><label>Driver</label><select [(ngModel)]="lForm.driverName"><option value="">Select Driver...</option>@for (d of drivers(); track d['id']) { <option [value]="d['name']">{{ d['name'] }} ({{ d['phone'] }})</option> }</select></div>
                  <div class="ofa-field tx-c2"><label>Vehicle</label><select [(ngModel)]="lForm.vehicleNumber"><option value="">Select Vehicle...</option>@for (v of vehicles(); track v['id']) { <option [value]="v['registrationNumber']">{{ v['registrationNumber'] }}</option> }</select></div>
                  <div class="ofa-field tx-c2"><label>Transporter</label><select [(ngModel)]="lForm.transporterId"><option [ngValue]="null">Own Fleet</option>@for (t of transporters(); track t['id']) { <option [ngValue]="t['id']">{{ t['name'] }}</option> }</select></div>
                </div>
              </div>
            }
          </div>

          <div class="tx-items-card">
            <div class="tx-items-head">
              <h3><i class="fa-solid fa-file-invoice"></i> Loadsheet Invoices ({{ lInvoices().length }})</h3>
              <div style="display:flex;gap:0.45rem;">
                <button type="button" class="ofa-btn ofa-btn-outline" (click)="addLInvoice()">+ Add Invoice to Van</button>
                <button type="button" class="ofa-btn ofa-btn-primary" (click)="saveLoadsheet()"><i class="fa-solid fa-floppy-disk"></i> Create Loadsheet</button>
              </div>
            </div>
            <table class="erp-table">
              <thead><tr><th>#</th><th style="min-width:260px;">Sales Invoice (Named Lookup)</th><th>Packages</th><th>Delivery Remarks</th><th></th></tr></thead>
              <tbody>
                @for (row of lInvoices(); track $index) {
                  <tr>
                    <td>{{ lInvoices().length - $index }}</td>
                    <td>
                      <select [(ngModel)]="row.salesInvoiceId" style="width:100%;height:34px;">
                        <option [ngValue]="0">Select Sales Invoice...</option>
                        @for (inv of salesList(); track inv['id']) {
                          <option [ngValue]="inv['id']">{{ inv['invoiceNumber'] }} — {{ inv['customerName'] }} (₹{{ inv['grandTotal'] }})</option>
                        }
                      </select>
                    </td>
                    <td><input type="number" min="1" [(ngModel)]="row.packageCount" class="tx-num-in" /></td>
                    <td><input [(ngModel)]="row.deliveryRemarks" placeholder="Optional note" style="width:100%;height:34px;" /></td>
                    <td>@if (lInvoices().length > 1) { <button type="button" class="del-btn" (click)="removeLInvoice($index)">×</button> }</td>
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
    .del-btn { border: none; background: transparent; color: #dc2626; font-size: 1.1rem; cursor: pointer; }
    .totals-box { border-top: 1px solid var(--ofa-border); border-bottom: 1px solid var(--ofa-border); padding: 0.55rem 0; display: flex; flex-direction: column; gap: 0.3rem; }
    .tot-row { display: flex; justify-content: space-between; font-size: 0.84rem; }
    .tot-row.grand { font-weight: 700; font-size: 1.05rem; padding-top: 0.35rem; border-top: 1px dashed var(--ofa-border); color: var(--ofa-primary); }
    .save-btn { justify-content: center; padding: 0.62rem; }
    .err-box { background: #fef2f2; color: #b91c1c; border: 1px solid #fecaca; padding: 0.52rem 0.8rem; border-radius: 8px; font-size: 0.84rem; font-weight: 600; }
    .ok-box { background: #f0fdf4; color: #166534; border: 1px solid #bbf7d0; padding: 0.52rem 0.8rem; border-radius: 8px; font-size: 0.84rem; font-weight: 600; }
  `]
})
export class QuotationsLoadsheetsComponent implements OnInit {
  private readonly api = inject(OfaApiService);
  private readonly context = inject(WorkContextStore);
  private readonly calculator = inject(TransactionCalculatorService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  readonly cache = inject(MasterCacheStore);
  readonly settings = inject(SettingsStore);

  readonly mode = signal<'list' | 'editor'>('list');
  readonly headerExpanded = signal(true);
  readonly tab = signal<'quotations' | 'delivery' | 'loadsheets'>('quotations');
  readonly qSubTab = signal<'main' | 'other' | 'extra'>('main');
  readonly msg = signal('');
  readonly err = signal('');

  readonly quotations = signal<Record<string, unknown>[]>([]);
  readonly deliveries = signal<Record<string, unknown>[]>([]);
  readonly loadsheets = signal<Record<string, unknown>[]>([]);
  readonly salesList = signal<Record<string, any>[]>([]);

  readonly godowns = signal<Record<string, any>[]>([]);
  readonly quoteDocTypes = signal<Record<string, any>[]>([]);
  readonly deliveryDocTypes = signal<Record<string, any>[]>([]);
  readonly salesDocTypes = signal<Record<string, any>[]>([]);
  readonly agents = signal<Record<string, any>[]>([]);
  readonly transporters = signal<Record<string, any>[]>([]);
  readonly routes = signal<Record<string, any>[]>([]);
  readonly drivers = signal<Record<string, any>[]>([]);
  readonly vehicles = signal<Record<string, any>[]>([]);

  qInterstate = false;
  qForm: any = {
    branchId: 1, documentTypeId: 1, financialYearId: 1, quotationDate: new Date().toISOString().slice(0, 10),
    validUntilDate: '', customerId: 0, billingName: '', customerPhone: '', godownId: 1,
    billDiscountPercent: 0, salesmanId: null, transporterId: null, referenceNumber: '', vehicleNumber: '',
    coolieAmount: 0, freightAmount: 0, shippingAddress: '', paymentTerms: '', notes: ''
  };
  private readonly qTick = signal(0);
  readonly qLines = signal<QuoteLineRow[]>([this.emptyQLine()]);
  readonly qExtras = signal<ExtraLedgerRow[]>([]);

  dForm: any = { branchId: 1, documentTypeId: 1, financialYearId: 1, deliveryDate: new Date().toISOString().slice(0, 10), customerId: 0, godownId: 1, transporterId: null, vehicleNumber: '', deliverySiteAddress: '', remarks: '' };
  readonly dLines = signal<{ itemId: number; batchNo: string; quantity: number; unitRate: number }[]>([{ itemId: 0, batchNo: '', quantity: 1, unitRate: 0 }]);

  lForm: any = { branchId: 1, dispatchDate: new Date().toISOString().slice(0, 10), routeName: '', driverName: '', vehicleNumber: '', transporterId: null };
  readonly lInvoices = signal<{ salesInvoiceId: number; packageCount: number; deliveryRemarks: string }[]>([{ salesInvoiceId: 0, packageCount: 1, deliveryRemarks: '' }]);

  readonly qCalc = computed(() => {
    this.qTick();
    return this.calculator.calculateDocument({
      kind: 'sales',
      isInterstate: this.qInterstate,
      billDiscountPercent: Number(this.qForm.billDiscountPercent || 0),
      otherCharges: Number(this.qForm.coolieAmount || 0) + Number(this.qForm.freightAmount || 0),
      lines: this.qLines().map(l => ({
        itemId: l.itemId, itemName: l.itemName, qty: l.qty, unitPrice: l.unitPrice, discountPercent: l.discountPercent, gstPercent: l.gstPercent
      }))
    });
  });

  quoteNetTotal(): number {
    return this.qCalc().grandTotal + this.qExtras().reduce((s, e) => s + Number(e.totalAmount || 0), 0);
  }
  quoteCalcLine(i: number): CalcLineResult | undefined { return this.qCalc().lines[i]; }
  touch(): void { this.qTick.update(v => v + 1); }

  ngOnInit(): void {
    this.mode.set(this.route.snapshot.data['mode'] === 'editor' ? 'editor' : 'list');
    const qTab = this.route.snapshot.queryParamMap.get('tab');
    if (qTab === 'delivery' || qTab === 'loadsheets' || qTab === 'quotations') {
      this.tab.set(qTab);
    }

    const branchId = this.context.branchId();
    this.loadQuotations();
    if (this.tab() === 'delivery') this.loadDelivery();
    if (this.tab() === 'loadsheets') this.loadLoadsheets();

    this.api.getGodowns(branchId).subscribe({
      next: r => {
        if (r.success && r.data) {
          const list = r.data as Record<string, any>[];
          this.godowns.set(list);
          if (list.length > 0) { this.qForm.godownId = Number(list[0]['id']); this.dForm.godownId = Number(list[0]['id']); }
        }
      },
      error: () => {}
    });
    this.api.getDocumentTypes(branchId).subscribe({
      next: r => {
        if (r.success && r.data) {
          const all = r.data as Record<string, any>[];
          const qt = all.filter(x => x['transactionKind'] === 3);
          const dl = all.filter(x => x['transactionKind'] === 18);
          const sl = all.filter(x => x['transactionKind'] === 1);
          this.quoteDocTypes.set(qt); this.deliveryDocTypes.set(dl); this.salesDocTypes.set(sl);
          if (qt.length > 0) this.qForm.documentTypeId = Number(qt[0]['id']);
          if (dl.length > 0) this.dForm.documentTypeId = Number(dl[0]['id']);
        }
      },
      error: () => {}
    });
    this.api.getList('general-masters/agents').subscribe({ next: r => r.success && r.data && this.agents.set(r.data), error: () => {} });
    this.api.getList('masters/transporters').subscribe({ next: r => r.success && r.data && this.transporters.set(r.data), error: () => {} });
    this.api.getList('general-masters/routes').subscribe({ next: r => r.success && r.data && this.routes.set(r.data), error: () => {} });
    this.api.getList('general-masters/drivers').subscribe({ next: r => r.success && r.data && this.drivers.set(r.data), error: () => {} });
    this.api.getList('general-masters/vehicles').subscribe({ next: r => r.success && r.data && this.vehicles.set(r.data), error: () => {} });
    this.api.getSales(1, 100).subscribe({ next: r => r.success && r.data && this.salesList.set(r.data.items as Record<string, any>[]), error: () => {} });
  }

  reloadActiveTab(): void {
    if (this.tab() === 'quotations') this.loadQuotations();
    else if (this.tab() === 'delivery') this.loadDelivery();
    else this.loadLoadsheets();
  }

  customerName(id: unknown): string {
    return String(this.cache.customers().find(c => Number(c['id']) === Number(id))?.['name'] ?? `Customer #${id}`);
  }
  loadQuotations(): void {
    this.api.getQuotations().subscribe({
      next: r => { if (r.success && r.data) this.quotations.set(r.data as Record<string, unknown>[]); },
      error: e => { this.err.set(e?.error?.message ?? 'Failed to load quotations.'); }
    });
  }
  loadDelivery(): void {
    this.api.getDeliveryNotes().subscribe({
      next: r => { if (r.success && r.data) this.deliveries.set(r.data as Record<string, unknown>[]); },
      error: () => {}
    });
  }
  loadLoadsheets(): void {
    this.api.getLoadsheets().subscribe({
      next: r => { if (r.success && r.data) this.loadsheets.set(r.data as Record<string, unknown>[]); },
      error: () => {}
    });
  }

  onQuoteCustomer(id: number): void {
    const c = this.cache.customers().find(x => Number(x['id']) === Number(id));
    if (c) {
      this.qForm.billingName = c['name'];
      this.qForm.customerPhone = c['phone'] || '';
      const brState = this.context.activeBranch()?.stateCode ?? '32';
      this.qInterstate = String(c['stateCode'] ?? brState) !== brState;
      this.touch();
    }
  }
  onQuoteItem(idx: number, itemId: number): void {
    const it = this.cache.items().find(x => Number(x['id']) === Number(itemId));
    if (!it) return;
    const tax = this.cache.taxes().find(t => Number(t['id']) === Number(it['taxMasterId'] ?? 0));
    this.qLines.update(arr => arr.map((r, i) => i === idx ? { ...r, itemId, itemName: String(it['name'] ?? ''), unitPrice: Number(it['salesRate'] ?? 0), gstPercent: Number(tax?.['totalRatePercent'] ?? 0) } : r));
    this.touch();
  }
  addQLines(n: number): void { this.qLines.update(arr => [...Array.from({ length: n }, () => this.emptyQLine()), ...arr]); this.touch(); }
  removeQLine(i: number): void { this.qLines.update(arr => arr.filter((_, idx) => idx !== i)); this.touch(); }
  addQExtra(): void { this.qExtras.update(a => [{ ledgerId: 0, ledgerName: '', serviceAmount: 0, gstPercent: 18, gstAmount: 0, totalAmount: 0 }, ...a]); }
  removeQExtra(i: number): void { this.qExtras.update(a => a.filter((_, idx) => idx !== i)); }
  recalcExtra(row: ExtraLedgerRow): void {
    const l = this.cache.ledgers().find(x => Number(x['id']) === Number(row.ledgerId));
    if (l) row.ledgerName = String(l['name'] ?? '');
    row.gstAmount = +((Number(row.serviceAmount || 0) * Number(row.gstPercent || 0)) / 100).toFixed(2);
    row.totalAmount = +(Number(row.serviceAmount || 0) + row.gstAmount).toFixed(2);
  }
  onDelivItem(idx: number, itemId: number): void {
    const it = this.cache.items().find(x => Number(x['id']) === Number(itemId));
    if (it) this.dLines.update(arr => arr.map((r, i) => i === idx ? { ...r, itemId, unitRate: Number(it['salesRate'] ?? 0) } : r));
  }

  saveQuotation(): void {
    this.err.set(''); this.msg.set('');
    if (!this.qForm.customerId) { this.err.set('Select a Customer for the Quotation.'); return; }
    const valid = this.qLines().filter(l => l.itemId > 0 && l.qty > 0);
    if (valid.length === 0) { this.err.set('Add at least one Quotation item.'); return; }
    this.qForm.branchId = this.context.branchId() ?? 1;
    this.api.createQuotation({
      ...this.qForm,
      validUntilDate: this.qForm.validUntilDate || null,
      additionalLedgers: this.qExtras().filter(e => e.ledgerId > 0),
      lines: valid.map(l => ({ itemId: l.itemId, quantity: l.qty, unitPrice: l.unitPrice, discountPercent: l.discountPercent }))
    }).subscribe({
      next: res => {
        if (res.success) {
          this.msg.set(`Quotation saved with ${valid.length} item(s).`);
          this.qLines.set([this.emptyQLine()]); this.qExtras.set([]); this.loadQuotations();
        } else this.err.set(res.message || 'Save failed.');
      },
      error: e => this.err.set(e?.error?.message ?? 'Error saving Quotation.')
    });
  }

  convertQuotation(id: number): void {
    this.api.convertQuotation(id).subscribe({
      next: res => {
        if (res.success) {
          this.loadQuotations();
          const invId = (res.data as any)?.id;
          if (invId) void this.router.navigate(['/bill/sales', invId]);
        }
      },
      error: e => this.err.set(e?.error?.message ?? 'Conversion failed.')
    });
  }

  saveDelivery(): void {
    this.err.set(''); this.msg.set('');
    if (!this.dForm.customerId) { this.err.set('Select a Customer.'); return; }
    const valid = this.dLines().filter(l => l.itemId > 0 && l.quantity > 0);
    if (valid.length === 0) { this.err.set('Add at least one Delivery item.'); return; }
    this.dForm.branchId = this.context.branchId() ?? 1;
    this.api.createDeliveryNote({
      ...this.dForm,
      lines: valid.map(l => ({ itemId: l.itemId, batchNo: l.batchNo || null, quantity: l.quantity, unitRate: l.unitRate }))
    }).subscribe({
      next: res => {
        if (res.success) {
          this.msg.set('Delivery Note posted.');
          this.dLines.set([{ itemId: 0, batchNo: '', quantity: 1, unitRate: 0 }]);
          this.loadDelivery();
        }
      },
      error: e => this.err.set(e?.error?.message ?? 'Error creating Delivery Note.')
    });
  }

  saveLoadsheet(): void {
    this.err.set(''); this.msg.set('');
    const valid = this.lInvoices().filter(i => i.salesInvoiceId > 0 && i.packageCount > 0);
    if (valid.length === 0) { this.err.set('Select at least one Sales Invoice for the Loadsheet.'); return; }
    this.lForm.branchId = this.context.branchId() ?? 1;
    this.api.createLoadsheet({ ...this.lForm, invoices: valid }).subscribe({
      next: res => {
        if (res.success) {
          this.msg.set('Loadsheet created.');
          this.lInvoices.set([{ salesInvoiceId: 0, packageCount: 1, deliveryRemarks: '' }]);
          this.loadLoadsheets();
        }
      },
      error: e => this.err.set(e?.error?.message ?? 'Error creating Loadsheet.')
    });
  }

  addDLine(): void { this.dLines.update(a => [{ itemId: 0, batchNo: '', quantity: 1, unitRate: 0 }, ...a]); }
  removeDLine(i: number): void { this.dLines.update(a => a.filter((_, idx) => idx !== i)); }
  addLInvoice(): void { this.lInvoices.update(a => [{ salesInvoiceId: 0, packageCount: 1, deliveryRemarks: '' }, ...a]); }
  removeLInvoice(i: number): void { this.lInvoices.update(a => a.filter((_, idx) => idx !== i)); }

  private emptyQLine(): QuoteLineRow { return { itemId: 0, itemName: '', qty: 1, unitPrice: 0, discountPercent: 0, gstPercent: 18 }; }
}
