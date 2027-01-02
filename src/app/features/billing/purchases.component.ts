import { CommonModule } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { MasterCacheStore } from '../../core/cache/master-cache.store';
import { CalcLineResult, TransactionCalculatorService } from '../../core/calculation/transaction-calculator.service';
import { WorkContextStore } from '../../core/context/work-context.store';
import {
  BarcodeTemplateRecord,
  InvoicePrintService,
  PrintTemplateRecord,
  PrintableBarcodeBatch,
  PrintablePurchase
} from '../../core/print/invoice-print.service';
import {
  OfaApiService,
  ParsedPdfCandidateItem,
  ParsedPurchasePdfResponse
} from '../../core/services/ofa-api.service';
import { ExcelExchangeService } from '../../core/services/excel-exchange.service';
import { SettingsStore } from '../../core/settings/settings.store';
import { ErpAutocompleteComponent } from '../../shared/ui/erp-autocomplete.component';
import { ExcelImportModalComponent } from '../../shared/ui/excel-import-modal.component';
import { PagerComponent } from '../../shared/ui/pager.component';

interface PurchaseEntryLine {
  itemId: number;
  colourId: number | null;
  sizeId: number | null;
  designId: number | null;
  batchNo: string;
  expiryDate: string;
  quantity: number;
  freeQuantity: number;
  purchaseRate: number;
  mrp: number;
  salesRate: number;
  discountPercent: number;
  marginPercent: number;
  serialOrChassisNo?: string;
  extraDetails?: string;
  pdfExtractedName?: string;
  pdfExtractedCode?: string | null;
  pdfExtractedBarcode?: string | null;
  pdfHsnCode?: string | null;
  pdfGstPercent?: number;
  pdfMatchConfidence?: string;
  pdfCandidates?: ParsedPdfCandidateItem[];
}

interface ExtraLedgerRow {
  ledgerId: number;
  ledgerName: string;
  serviceAmount: number;
  gstPercent: number;
  gstAmount: number;
  totalAmount: number;
}

interface PurchaseBarcodeStageRow {
  include: boolean;
  itemId: number;
  itemCode: string;
  itemName: string;
  categoryId: number | null;
  existingBarcode: string | null;
  symbology: string;
  batchNo: string | null;
  expiryDate: string | null;
  mrp: number;
  salesRate: number;
  qtyOnly: number;
  qtyWithFree: number;
  copies: number;
}

@Component({
  selector: 'ofa-purchases',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, ErpAutocompleteComponent, ExcelImportModalComponent, PagerComponent],
  template: `
    @if (mode() === 'list') {
      <div class="tx-page">
        <div class="tx-top-bar">
          <div class="tx-head-left">
            <div class="tx-icon-badge"><i class="fa-solid fa-cart-flatbed"></i></div>
            <div class="tx-top-title">
              <small>Transactions &gt; Purchasing &gt; Purchase &amp; Returns</small>
              <h2>Purchase Bills &amp; GRN Register</h2>
            </div>
          </div>
          <div class="tx-top-actions">
            @if (settings.getBool('documents.billTypesEnabled')) {
              <select [(ngModel)]="selectedPurchaseFormatCode" title="Purchase Bill Print Format">
                <option value="">Default Purchase Format</option>
                @for (pf of purchasePrintFormats(); track pf.code) { <option [value]="pf.code">{{ pf.name }} ({{ pf.paperSize }})</option> }
              </select>
            }
            <button type="button" class="ofa-btn ofa-btn-outline" (click)="showImportModal.set(true)">
              <i class="fa-solid fa-file-import"></i> Import Excel
            </button>
            <button type="button" class="ofa-btn ofa-btn-outline" (click)="excel.exportWholeDataset('purchases')">
              <i class="fa-solid fa-file-excel" style="color:#15803d;"></i> Export Excel
            </button>
            <button type="button" class="ofa-btn ofa-btn-outline" (click)="load()">
              <i class="fa-solid fa-rotate"></i> Refresh
            </button>
            <a [routerLink]="['/bill/purchases/new']" [queryParams]="{ importPdf: '1' }" class="ofa-btn ofa-btn-outline">
              <i class="fa-solid fa-file-pdf"></i> Import Purchase PDF
            </a>
            <a routerLink="/bill/purchases/new" class="ofa-btn ofa-btn-primary">
              <i class="fa-solid fa-plus"></i> New Purchase Bill
            </a>
          </div>
        </div>

        @if (stagingBillNumber()) {
          <div class="ofa-card stage-card">
            <div class="stage-hdr">
              <div>
                <h3 style="margin:0;">Barcode Print Queue — {{ stagingBillNumber() }}</h3>
                <small>Select items, choose symbology (Code-128 / EAN-13 / Code-39 / QR), and print 1-Side or 2-Side stickers</small>
              </div>
              <div class="stage-actions">
                <select [(ngModel)]="selectedBcTemplateId">
                  @for (bt of barcodeTemplates(); track bt.id) { <option [ngValue]="bt.id">{{ bt.name }} ({{ bt.symbology }})</option> }
                </select>
                <button type="button" class="ofa-btn ofa-btn-outline" (click)="applyQtyCopies(false)">Use Qty Only</button>
                <button type="button" class="ofa-btn ofa-btn-outline" (click)="applyQtyCopies(true)">Use Qty + Free</button>
                <button type="button" class="ofa-btn ofa-btn-primary" (click)="printStagedBarcodes()">
                  <i class="fa-solid fa-print"></i> Print Stickers ({{ totalStagedStickers() }})
                </button>
                <button type="button" class="ofa-btn ofa-btn-outline" (click)="stagingBillNumber.set(null)">Close</button>
              </div>
            </div>
            <div style="overflow-x:auto;">
              <table class="erp-table">
                <thead><tr><th>Print?</th><th>Item</th><th>Barcode</th><th>Symbology</th><th>Batch</th><th class="num">MRP</th><th class="num">Sale Rate</th><th class="num">Copies</th></tr></thead>
                <tbody>
                  @for (r of stagedRows(); track $index) {
                    <tr>
                      <td><input type="checkbox" [(ngModel)]="r.include" /></td>
                      <td><strong>{{ r.itemName }}</strong> <small>({{ r.itemCode }})</small></td>
                      <td>{{ r.existingBarcode || 'Auto Sequence' }}</td>
                      <td>
                        <select [(ngModel)]="r.symbology">
                          <option value="CODE128">CODE128</option><option value="EAN13">EAN13</option><option value="CODE39">CODE39</option><option value="QR">QR</option><option value="CODE128+QR">CODE128+QR</option>
                        </select>
                      </td>
                      <td>{{ r.batchNo || '-' }}</td>
                      <td class="num"><input type="number" step="0.01" [(ngModel)]="r.mrp" class="tx-num-in" /></td>
                      <td class="num"><input type="number" step="0.01" [(ngModel)]="r.salesRate" class="tx-num-in" /></td>
                      <td class="num"><input type="number" min="0" max="200" [(ngModel)]="r.copies" class="tx-num-in" /></td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          </div>
        }

        <ofa-excel-import-modal
          kind="purchases"
          [open]="showImportModal()"
          (closed)="showImportModal.set(false)"
          (imported)="load()">
        </ofa-excel-import-modal>

        <div class="ofa-card">
          <div class="tx-list-toolbar">
            <div class="tx-list-filters">
              <input type="search" [(ngModel)]="listSearch" placeholder="Search Bill #, supplier..." style="min-width:240px;" />
              <select [(ngModel)]="typeFilter">
                <option value="">All Types</option>
                <option value="pur">Purchase</option>
                <option value="ret">Purchase Return</option>
              </select>
            </div>
            <span class="ofa-badge">{{ filteredBills().length }} Bills</span>
          </div>

          <div style="overflow-x:auto;">
            <table class="erp-table">
              <thead><tr><th>Bill #</th><th>Date</th><th>Supplier</th><th>Type</th><th class="num">Grand Total (₹)</th><th>Posted</th><th>Actions</th></tr></thead>
              <tbody>
                @for (p of filteredBills(); track p['id']) {
                  <tr>
                    <td><strong>{{ p['billNumber'] }}</strong></td>
                    <td>{{ p['billDate'] }}</td>
                    <td>{{ p['supplierName'] || supplierName(p['supplierId']) }}</td>
                    <td><span class="ofa-badge">{{ p['isReturn'] ? 'Return' : 'Purchase' }}</span></td>
                    <td class="num"><strong>₹{{ $any(p['grandTotal']) | number:'1.2-2' }}</strong></td>
                    <td>{{ p['isPosted'] ? 'Yes' : 'Pending Approval' }}</td>
                    <td class="actions-cell">
                      <a [routerLink]="['/bill/purchases', p['id']]" class="ofa-btn ofa-btn-outline">Open</a>
                      <button type="button" class="ofa-btn ofa-btn-primary" (click)="printPurchaseBill(p)"><i class="fa-solid fa-print"></i> Print</button>
                      <button type="button" class="ofa-btn ofa-btn-outline" (click)="openBarcodeStaging(p)"><i class="fa-solid fa-barcode"></i> Barcodes</button>
                    </td>
                  </tr>
                } @empty {
                  <tr><td colspan="7" style="text-align:center;color:var(--ofa-muted);padding:1.8rem;">No purchase bills found.</td></tr>
                }
              </tbody>
            </table>
          </div>
          <ofa-pager
            [totalCount]="totalBills()"
            [page]="billPage()"
            [pageSize]="billPageSize()"
            (pageChange)="goToBillPage($event)"
            (pageSizeChange)="onBillPageSizeChange($event)">
          </ofa-pager>
        </div>
      </div>
    } @else {
      <form class="tx-page" (ngSubmit)="create()">
        <div class="tx-top-bar">
          <div class="tx-head-left">
            <div class="tx-icon-badge"><i class="fa-solid fa-cart-flatbed"></i></div>
            <div class="tx-top-title">
              <small>Transactions &gt; Purchasing &gt; {{ loadedBillNumber() || 'New Entry' }}</small>
              <h2>{{ loadedBillNumber() ? 'Purchase Bill: ' + loadedBillNumber() : 'Create Purchase / GRN' }}</h2>
            </div>
          </div>
          <div class="tx-top-actions">
            @if (settings.getBool('partners.multiCurrencyEnabled')) {
              <select [(ngModel)]="form.currencyId" (ngModelChange)="onCurrencyChange($event)" name="pCurr" title="Currency">
                <option [ngValue]="null">INR (₹)</option>
                @for (c of currencies(); track c['id']) { <option [ngValue]="c['id']">{{ c['code'] }} ({{ c['symbol'] }})</option> }
              </select>
              <input type="number" step="0.0001" [(ngModel)]="form.exchangeRate" name="exRate" style="width:72px;" title="Exchange Rate" />
            }
            @if (settings.getBool('company.taxSystem.isGst', true)) {
              <select [(ngModel)]="form.taxMode" name="pTaxMode" title="Tax Mode">
                <option value="Excluded">GST Excluded</option>
                <option value="Included">GST Included</option>
              </select>
            }
            <label class="ofa-check-pill"><input type="checkbox" [(ngModel)]="form.isReturn" (ngModelChange)="onPurchaseReturnToggle()" name="isReturn" /> Return</label>
            <button type="button" class="ofa-btn ofa-btn-outline" (click)="pdfPanelOpen.set(!pdfPanelOpen())">
              <i class="fa-solid fa-file-pdf"></i> {{ pdfPanelOpen() ? 'Hide PDF Import' : 'Import PDF Bill' }}
            </button>
            <a routerLink="/bill/purchases" class="ofa-btn ofa-btn-outline"><i class="fa-solid fa-arrow-left"></i> Purchases List</a>
          </div>
        </div>

        @if (pdfPanelOpen()) {
          <div class="ofa-card pdf-import-card"
               [class.drag-over]="pdfDragging()"
               (dragover)="onPdfDragOver($event)"
               (dragleave)="pdfDragging.set(false)"
               (drop)="onPdfDrop($event)">
            <div class="pdf-head-row">
              <div>
                <h3 style="margin:0;display:flex;align-items:center;gap:0.45rem;">
                  <i class="fa-solid fa-file-import" style="color:var(--ofa-primary);"></i>
                  Import Supplier Purchase Bill (PDF)
                </h3>
                <small style="color:var(--ofa-muted);">
                  Upload a digital GST/Purchase PDF bill to auto-fill supplier, invoice #, date, items, rates &amp; tax. Unmatched items can be mapped or created inline.
                </small>
              </div>
              <div style="display:flex;gap:0.5rem;align-items:center;flex-wrap:wrap;">
                <label class="ofa-btn ofa-btn-primary" style="cursor:pointer;">
                  <i class="fa-solid" [class.fa-spinner]="pdfLoading()" [class.fa-spin]="pdfLoading()" [class.fa-upload]="!pdfLoading()"></i>
                  {{ pdfLoading() ? 'Reading PDF...' : 'Choose Purchase PDF' }}
                  <input type="file" accept=".pdf,application/pdf" (change)="onPdfFileSelected($event)" hidden [disabled]="pdfLoading()" />
                </label>
                @if (parsedPdf()) {
                  <button type="button" class="ofa-btn ofa-btn-outline" (click)="showRawPdfText.set(!showRawPdfText())">
                    <i class="fa-solid fa-align-left"></i> {{ showRawPdfText() ? 'Hide' : 'View' }} PDF Text ({{ parsedPdf()!.rawTextLines.length }} lines)
                  </button>
                }
              </div>
            </div>

            @if (parsedPdf(); as pdf) {
              <div class="pdf-summary-strip">
                <span class="ofa-badge"><i class="fa-regular fa-file-pdf"></i> {{ pdf.fileName }} ({{ pdf.pageCount }}p)</span>
                <span class="ofa-badge" [class.badge-ok]="matchedLineCount() === lines().length" [class.badge-warn]="unmatchedLineCount() > 0">
                  {{ matchedLineCount() }} Matched / {{ unmatchedLineCount() }} Need Item Selection
                </span>
                @if (pdf.extractedSupplierGstin) {
                  <span class="ofa-badge">PDF GSTIN: {{ pdf.extractedSupplierGstin }}</span>
                }
                @if (pdf.extractedGrandTotal !== null && pdf.extractedGrandTotal !== undefined) {
                  <span class="ofa-badge">PDF Total: ₹{{ pdf.extractedGrandTotal | number:'1.2-2' }}</span>
                }
              </div>

              @if (pdf.warningMessage) {
                <div class="warn-box"><i class="fa-solid fa-triangle-exclamation"></i> {{ pdf.warningMessage }}</div>
              }

              @if (!form.supplierId || (pdf.extractedSupplierName && !pdf.supplierId)) {
                <div class="pdf-sup-banner">
                  <div style="display:flex;align-items:center;gap:0.5rem;flex-wrap:wrap;">
                    <strong><i class="fa-solid fa-building"></i> PDF Supplier:</strong>
                    <span>{{ pdf.extractedSupplierName || 'Unknown Supplier' }}</span>
                    @if (pdf.extractedSupplierGstin) { <code>{{ pdf.extractedSupplierGstin }}</code> }
                    @for (sc of pdf.supplierCandidates; track sc.id) {
                      <button type="button" class="pick-chip" (click)="pickPdfSupplier(sc.id)">
                        Use: {{ sc.name }} ({{ sc.score }}%)
                      </button>
                    }
                  </div>
                  <button type="button" class="ofa-btn ofa-btn-primary" style="padding:0.28rem 0.65rem;font-size:0.78rem;" (click)="openQuickSupplierModal()">
                    <i class="fa-solid fa-plus"></i> Quick Create Supplier
                  </button>
                </div>
              }

              @if (showRawPdfText()) {
                <pre class="pdf-raw-box">{{ pdf.rawTextLines.join('\n') }}</pre>
              }
            }
          </div>
        }

        @if (errMsg()) { <div class="err-box"><i class="fa-solid fa-circle-exclamation"></i> {{ errMsg() }}</div> }
        @if (okMsg()) { <div class="ok-box"><i class="fa-solid fa-circle-check"></i> {{ okMsg() }}</div> }

        <div class="tx-editor-split">
          <div class="tx-editor-main">
            <!-- Collapsible Accordion Header Section -->
            <div class="tx-accordion" [class.collapsed]="!headerExpanded()">
              <button type="button" class="tx-acc-bar" (click)="headerExpanded.set(!headerExpanded())">
                <div class="tx-acc-left">
                  <span class="tx-acc-title"><i class="fa-solid fa-file-invoice"></i> Supplier &amp; Purchase Details</span>
                  <div class="tx-acc-chips">
                    <span class="tx-chip">Date: {{ form.billDate }}</span>
                    <span class="tx-chip">Supplier: {{ selectedSupplierName() }}</span>
                    <span class="tx-chip">Godown: {{ selectedGodownName() }}</span>
                    <span class="tx-chip">Mode: {{ form.paymentMode }}</span>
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
                      <button type="button" [class.active]="tab() === 'purchase'" (click)="tab.set('purchase')">1. Supplier &amp; Series</button>
                      @if (settings.getBool('billing.transportAndShippingEnabled')) {
                        <button type="button" [class.active]="tab() === 'other'" (click)="tab.set('other')">2. E-Way, Logistics &amp; Shipping</button>
                      }
                      @if (settings.getBool('billing.additionalLedgersEnabled')) {
                        <button type="button" [class.active]="tab() === 'extra'" (click)="tab.set('extra')">3. Additional Ledgers ({{ extraLedgers().length }})</button>
                      }
                    </div>
                  }

                  @if (tab() === 'purchase') {
                    <div class="tx-grid">
                      <div class="ofa-field tx-c2">
                        <label class="ofa-field-req">Bill Date</label>
                        <input type="date" class="tx-date-in" [(ngModel)]="form.billDate" name="billDate" required />
                      </div>
                      <div class="ofa-field tx-c2">
                        <label>Supplier Inv #</label>
                        <input [(ngModel)]="form.supplierInvoiceNo" name="supInv" placeholder="SUP-901" />
                      </div>
                      <div class="ofa-field tx-c4">
                        <label class="ofa-field-req">Supplier (Autocomplete)</label>
                        <ofa-erp-autocomplete
                          [(ngModel)]="form.supplierId"
                          name="supplierId"
                          [items]="cache.suppliers()"
                          [searchKeys]="['name', 'code', 'phone', 'gstin']"
                          subKey="stateCode"
                          subPrefix="State: "
                          [required]="true"
                          placeholder="Search supplier name, code, GSTIN..."
                          (ngModelChange)="onSupplierChanged($event)"></ofa-erp-autocomplete>
                      </div>
                      @if (settings.getBool('documents.billTypesEnabled')) {
                        <div class="ofa-field tx-c2">
                          <label>Bill Series</label>
                          <select [(ngModel)]="form.documentTypeId" name="pDoc">
                            @for (dt of purchaseDocTypes(); track dt['id']) { <option [ngValue]="dt['id']">{{ dt['name'] }} ({{ dt['prefix'] }})</option> }
                            @if (purchaseDocTypes().length === 0) { <option [ngValue]="2">Purchase Bill (PUR/)</option> }
                          </select>
                        </div>
                      }
                      @if (settings.getBool('inventory.godownEnabled')) {
                        <div class="ofa-field tx-c2">
                          <label class="ofa-field-req">Godown</label>
                          <select [(ngModel)]="form.godownId" name="pGodown">
                            @for (g of godowns(); track g['id']) { <option [ngValue]="g['id']">{{ g['name'] }}</option> }
                            @if (godowns().length === 0) { <option [ngValue]="1">Main Store</option> }
                          </select>
                        </div>
                      }
                      <div class="ofa-field tx-c3">
                        <label>Payment Type</label>
                        <select [(ngModel)]="form.paymentMode" name="pMode">
                          <option value="Credit">Credit</option>
                          <option value="Cash">Cash</option>
                          <option value="Bank">Bank / NEFT</option>
                        </select>
                      </div>
                      <div class="ofa-field tx-c3">
                        <label>PO / Ref #</label>
                        <input [(ngModel)]="form.referenceNumber" name="pRef" placeholder="Ref #" />
                      </div>
                      <div class="ofa-field tx-c3">
                        <label>Due Date</label>
                        <input type="date" class="tx-date-in" [(ngModel)]="form.dueDate" name="dueDt" />
                      </div>
                      @if (settings.getBool('company.taxSystem.isGst', true)) {
                        <div class="ofa-field tx-c3">
                          <label>Tax Scope</label>
                          <label class="tx-toggle-card">
                            <input type="checkbox" [(ngModel)]="isInterstate" name="pIgst" (ngModelChange)="touch()" />
                            <span class="tx-toggle-meta">
                              <strong>Interstate IGST</strong>
                              <small>Outside home state</small>
                            </span>
                          </label>
                        </div>
                      }
                    </div>
                  }

                  @if (tab() === 'other') {
                    <div class="tx-grid">
                      <div class="ofa-field tx-c2"><label>Delivery Date</label><input type="date" class="tx-date-in" [(ngModel)]="form.deliveryDate" name="delivDt" /></div>
                      <div class="ofa-field tx-c3"><label>E-Way Bill No</label><input [(ngModel)]="form.eWayBillNumber" name="ewbNo" placeholder="12-digit EWB" /></div>
                      <div class="ofa-field tx-c2"><label>EWB Date</label><input type="date" class="tx-date-in" [(ngModel)]="form.eWayBillDate" name="ewbDt" /></div>
                      @if (settings.getBool('partners.salesmanTrackingEnabled')) {
                        <div class="ofa-field tx-c3">
                          <label>Salesman / Buyer</label>
                          <select [(ngModel)]="form.salesmanId" name="pSm"><option [ngValue]="null">None</option>@for (a of agents(); track a['id']) { <option [ngValue]="a['id']">{{ a['name'] }}</option> }</select>
                        </div>
                      }
                      @if (settings.getBool('accounting.costCentreEnabled')) {
                        <div class="ofa-field tx-c2">
                          <label>Cost Centre</label>
                          <select [(ngModel)]="form.costCentreId" name="pCc"><option [ngValue]="null">None</option>@for (c of costCentres(); track c['id']) { <option [ngValue]="c['id']">{{ c['name'] }}</option> }</select>
                        </div>
                      }
                      <div class="ofa-field tx-c3">
                        <label>Transporter</label>
                        <select [(ngModel)]="form.transporterId" name="pTr"><option [ngValue]="null">Self</option>@for (t of transporters(); track t['id']) { <option [ngValue]="t['id']">{{ t['name'] }}</option> }</select>
                      </div>
                      <div class="ofa-field tx-c3"><label>Vehicle No</label><input [(ngModel)]="form.vehicleNumber" name="pVeh" placeholder="KL-07-..." /></div>
                      <div class="ofa-field tx-c2"><label>Coolie (₹)</label><input type="number" [(ngModel)]="form.coolieAmount" (ngModelChange)="touch()" name="coolie" step="0.01" /></div>
                      <div class="ofa-field tx-c2"><label>Freight (₹)</label><input type="number" [(ngModel)]="form.freightAmount" (ngModelChange)="touch()" name="freight" step="0.01" /></div>
                      <div class="ofa-field tx-c2"><label>Other Charges</label><input type="number" [(ngModel)]="form.otherCharges" (ngModelChange)="touch()" name="otherC" step="0.01" /></div>
                      <div class="ofa-field tx-c4"><label>Recipient Name</label><input [(ngModel)]="form.shippingName" name="shName" /></div>
                      <div class="ofa-field tx-c4"><label>Recipient GSTIN</label><input [(ngModel)]="form.shippingGstin" name="shGstin" /></div>
                      <div class="ofa-field tx-c2"><label>State Code</label><input [(ngModel)]="form.shippingStateCode" name="shState" maxlength="2" /></div>
                      <div class="ofa-field tx-c6"><label>Shipping Address</label><input [(ngModel)]="form.shippingAddress" name="shAddr" /></div>
                      <div class="ofa-field tx-c6"><label>Payment Terms / Narration</label><input [(ngModel)]="form.narration" name="pNar" /></div>
                    </div>
                  }

                  @if (tab() === 'extra') {
                    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:0.55rem;">
                      <strong>Additional Purchase Expense Ledgers (Transport / Unloading / Customs)</strong>
                      <button type="button" class="ofa-btn ofa-btn-outline" (click)="addExtraLedger()">+ Add Additional Ledger</button>
                    </div>
                    <table class="erp-table">
                      <thead><tr><th>Additional Ledger</th><th>Service Amt (₹)</th><th>GST %</th><th>GST Amt (₹)</th><th>Total (₹)</th><th></th></tr></thead>
                      <tbody>
                        @for (ex of extraLedgers(); track $index) {
                          <tr>
                            <td style="min-width:220px;"><ofa-erp-autocomplete [(ngModel)]="ex.ledgerId" [ngModelOptions]="{standalone: true}" [items]="cache.ledgers()" subKey="code" (ngModelChange)="recalcExtra(ex)"></ofa-erp-autocomplete></td>
                            <td><input type="number" step="0.01" [(ngModel)]="ex.serviceAmount" [ngModelOptions]="{standalone: true}" (ngModelChange)="recalcExtra(ex)" class="tx-num-in" style="width:110px;" /></td>
                            <td><input type="number" step="0.01" [(ngModel)]="ex.gstPercent" [ngModelOptions]="{standalone: true}" (ngModelChange)="recalcExtra(ex)" class="tx-num-in" style="width:80px;" /></td>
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

            <!-- Item Entry Table (Newest Row Always First) -->
            <div class="tx-items-card">
              <div class="tx-items-head">
                <h3>
                  <i class="fa-solid fa-boxes-stacked"></i> Purchase Items ({{ lines().length }})
                  <small style="font-weight:500;color:var(--ofa-muted);font-size:0.75rem;">Newest added item appears at top</small>
                </h3>
                <div style="display:flex;gap:0.45rem;">
                  <button type="button" class="ofa-btn ofa-btn-primary" (click)="addLine()"><i class="fa-solid fa-plus"></i> Add Item Row</button>
                  <button type="button" class="ofa-btn ofa-btn-outline" (click)="addLines(5)">+ Add 5 Rows</button>
                </div>
              </div>

              <div style="overflow-x:auto;">
                <table class="erp-table">
                  <thead>
                    <tr>
                      <th>#</th>
                      <th style="min-width:250px;">Item (Autocomplete) *</th>
                      @if (settings.getBool('inventory.batchTrackingEnabled')) { <th>Batch</th> }
                      @if (settings.getBool('inventory.itemColourEnabled')) { <th>Colour</th> }
                      @if (settings.getBool('inventory.itemSizeEnabled')) { <th>Size</th> }
                      @if (settings.getBool('inventory.itemDesignEnabled')) { <th>Design</th> }
                      <th class="num">Qty</th>
                      @if (settings.getBool('purchase.freeQuantityEnabled')) { <th class="num">Free</th> }
                      <th class="num">Rate (₹)</th>
                      @if (settings.getBool('sales.lineDiscountEnabled')) { <th class="num">Dis %</th> }
                      <th class="num">MRP (₹)</th>
                      <th></th>
                    </tr>
                  </thead>
                  <tbody>
                    @for (l of lines(); track $index) {
                      <tr [class.pdf-unmatched-row]="l.pdfExtractedName && !l.itemId">
                        <td>
                          {{ lines().length - $index }}
                          @if ($index === 0 && lines().length > 1) { <span class="tx-new-pill">NEW</span> }
                        </td>
                        <td>
                          <ofa-erp-autocomplete
                            [(ngModel)]="l.itemId"
                            [ngModelOptions]="{standalone: true}"
                            [items]="cache.items()"
                            remoteEndpoint="masters/items"
                            subKey="purchaseRate"
                            subPrefix="Pur ₹"
                            placeholder="Scan barcode or type item..."
                            (ngModelChange)="onLineItemPicked(l, $event)"></ofa-erp-autocomplete>
                          @if (itemProfile(l.itemId); as prof) {
                            @if (prof.kind === 'Vehicle') {
                              <div style="display:flex;gap:0.35rem;margin-top:0.3rem;flex-wrap:wrap;">
                                <input [(ngModel)]="l.serialOrChassisNo" [ngModelOptions]="{standalone: true}" placeholder="Chassis / Reg No" style="flex:1;min-width:120px;height:28px;font-size:0.75rem;" />
                                <input [(ngModel)]="l.extraDetails" [ngModelOptions]="{standalone: true}" placeholder="Model Year / Engine No" style="flex:1;min-width:120px;height:28px;font-size:0.75rem;" />
                              </div>
                            } @else if (prof.kind === 'Electronics') {
                              <div style="margin-top:0.3rem;">
                                <input [(ngModel)]="l.serialOrChassisNo" [ngModelOptions]="{standalone: true}" placeholder="IMEI / Serial No" style="width:100%;height:28px;font-size:0.75rem;" />
                              </div>
                            } @else if (prof.kind === 'Medicine') {
                              <div style="display:flex;gap:0.35rem;margin-top:0.25rem;flex-wrap:wrap;font-size:0.72rem;color:#0369a1;">
                                <span style="background:#e0f2fe;padding:0.1rem 0.4rem;border-radius:4px;">{{ prof.attrs['storageTemp'] || 'Room Temp' }} · {{ prof.attrs['scheduleType'] || 'OTC' }}</span>
                                @if (!settings.getBool('inventory.batchTrackingEnabled')) {
                                  <input [(ngModel)]="l.batchNo" [ngModelOptions]="{standalone: true}" placeholder="Batch #" style="width:80px;height:26px;font-size:0.74rem;" />
                                  <input type="date" [(ngModel)]="l.expiryDate" [ngModelOptions]="{standalone: true}" style="width:120px;height:26px;font-size:0.74rem;" />
                                }
                              </div>
                            }
                          }
                          @if (l.pdfExtractedName) {
                            <div class="pdf-line-meta">
                              @if (l.itemId > 0) {
                                <span class="pdf-pill ok"><i class="fa-solid fa-check"></i> PDF: {{ l.pdfExtractedName }} ({{ l.pdfMatchConfidence }})</span>
                              } @else {
                                <div class="pdf-unmatched-box">
                                  <div class="pdf-unmatched-top">
                                    <span class="pdf-pill warn"><i class="fa-solid fa-magnifying-glass"></i> Unmatched PDF Item: <strong>{{ l.pdfExtractedName }}</strong></span>
                                    @if (l.pdfHsnCode) { <span class="pdf-mini-tag">HSN {{ l.pdfHsnCode }}</span> }
                                    @if (l.pdfGstPercent) { <span class="pdf-mini-tag">{{ l.pdfGstPercent }}% GST</span> }
                                    <button type="button" class="quick-add-btn" (click)="openQuickItemModal($index)">
                                      <i class="fa-solid fa-plus"></i> Create New Item
                                    </button>
                                  </div>
                                  @if (l.pdfCandidates && l.pdfCandidates.length > 0) {
                                    <div class="pdf-cand-list">
                                      <small>Options:</small>
                                      @for (cand of l.pdfCandidates; track cand.id) {
                                        <button type="button" class="pick-chip" (click)="pickPdfCandidate(l, cand)">
                                          {{ cand.code }} · {{ cand.name }} (₹{{ cand.purchaseRate }}) [{{ cand.score }}%]
                                        </button>
                                      }
                                    </div>
                                  }
                                </div>
                              }
                            </div>
                          }
                        </td>
                        @if (settings.getBool('inventory.batchTrackingEnabled')) {
                          <td><input [(ngModel)]="l.batchNo" [ngModelOptions]="{standalone: true}" placeholder="Batch #" style="width:90px;height:32px;" /></td>
                        }
                        @if (settings.getBool('inventory.itemColourEnabled')) {
                          <td><select [(ngModel)]="l.colourId" [ngModelOptions]="{standalone: true}"><option [ngValue]="null">-</option>@for (c of cache.colours(); track c['id']) { <option [ngValue]="c['id']">{{ c['name'] }}</option> }</select></td>
                        }
                        @if (settings.getBool('inventory.itemSizeEnabled')) {
                          <td><select [(ngModel)]="l.sizeId" [ngModelOptions]="{standalone: true}"><option [ngValue]="null">-</option>@for (s of cache.sizes(); track s['id']) { <option [ngValue]="s['id']">{{ s['name'] }}</option> }</select></td>
                        }
                        @if (settings.getBool('inventory.itemDesignEnabled')) {
                          <td><select [(ngModel)]="l.designId" [ngModelOptions]="{standalone: true}"><option [ngValue]="null">-</option>@for (d of cache.designs(); track d['id']) { <option [ngValue]="d['id']">{{ d['name'] }}</option> }</select></td>
                        }
                        <td class="num"><input type="number" [(ngModel)]="l.quantity" [ngModelOptions]="{standalone: true}" (ngModelChange)="touch()" min="0.01" step="0.01" class="tx-num-in" /></td>
                        @if (settings.getBool('purchase.freeQuantityEnabled')) {
                          <td class="num"><input type="number" [(ngModel)]="l.freeQuantity" [ngModelOptions]="{standalone: true}" (ngModelChange)="touch()" min="0" class="tx-num-in" /></td>
                        }
                        <td class="num"><input type="number" [(ngModel)]="l.purchaseRate" [ngModelOptions]="{standalone: true}" (ngModelChange)="touch()" step="0.01" class="tx-num-in" style="width:86px;" /></td>
                        @if (settings.getBool('sales.lineDiscountEnabled')) {
                          <td class="num"><input type="number" [(ngModel)]="l.discountPercent" [ngModelOptions]="{standalone: true}" (ngModelChange)="touch()" step="0.01" class="tx-num-in" /></td>
                        }
                        <td class="num"><input type="number" [(ngModel)]="l.mrp" [ngModelOptions]="{standalone: true}" (ngModelChange)="touch()" step="0.01" class="tx-num-in" style="width:86px;" /></td>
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
              <h3><i class="fa-solid fa-calculator"></i> Purchase Summary</h3>
              <span class="ofa-status-dot" [class.ok]="!!loadedBillNumber()" [class.warn]="!loadedBillNumber()">
                {{ loadedBillNumber() ? 'Saved' : 'Draft' }}
              </span>
            </div>
            <div class="totals-box">
              <div class="tot-row"><span>Taxable</span><span>₹{{ preview().taxableTotal | number:'1.2-2' }}</span></div>
              <div class="tot-row"><span><i class="tx-dot cgst"></i>GST</span><span>₹{{ (preview().cgstTotal + preview().sgstTotal + preview().igstTotal) | number:'1.2-2' }}</span></div>
              @if (settings.getBool('purchase.landingCostAutoUpdate')) {
                <div class="tot-row"><span>Top Landing/Unit</span><span>₹{{ firstLine()?.landingCostPerUnit ?? 0 | number:'1.2-2' }}</span></div>
              }
              @if (extraTotal() > 0) { <div class="tot-row"><span>Extra Ledgers</span><span>₹{{ extraTotal() | number:'1.2-2' }}</span></div> }
              @if (form.exchangeRate && form.exchangeRate !== 1) {
                <div class="tot-row"><span>Currency Total</span><span>{{ ((preview().grandTotal + extraTotal()) * form.exchangeRate) | number:'1.2-2' }}</span></div>
              }
            </div>
            <div class="tx-net-highlight">
              <span style="font-weight:700;font-size:0.9rem;">Grand Total</span>
              <strong style="font-size:1.15rem;color:var(--ofa-primary);font-variant-numeric:tabular-nums;">₹{{ (preview().grandTotal + extraTotal()) | number:'1.2-2' }}</strong>
            </div>
            <button type="submit" class="ofa-btn ofa-btn-primary tx-cta-save save-btn"><i class="fa-solid fa-floppy-disk"></i> Save Purchase ({{ lines().length }})</button>
          </aside>
        </div>
      </form>
    }

    @if (quickItemModalOpen()) {
      <div class="ofa-modal-backdrop" (click)="quickItemModalOpen.set(false)">
        <div class="ofa-modal-card" (click)="$event.stopPropagation()">
          <div class="ofa-modal-head">
            <h3><i class="fa-solid fa-box-open"></i> Quick Create Item &amp; Link to Purchase</h3>
            <button type="button" class="del-btn" (click)="quickItemModalOpen.set(false)">×</button>
          </div>
          @if (quickItemErr()) { <div class="err-box" style="margin-bottom:0.6rem;">{{ quickItemErr() }}</div> }
          <div class="tx-grid">
            <div class="ofa-field tx-c4">
              <label class="ofa-field-req">Item Code / SKU</label>
              <input [(ngModel)]="quickItem.code" [ngModelOptions]="{standalone: true}" placeholder="ITEM-001" />
            </div>
            <div class="ofa-field tx-c8">
              <label class="ofa-field-req">Item Name</label>
              <input [(ngModel)]="quickItem.name" [ngModelOptions]="{standalone: true}" placeholder="Product Name" />
            </div>
            <div class="ofa-field tx-c4">
              <label>HSN Code</label>
              <input [(ngModel)]="quickItem.hsnCode" [ngModelOptions]="{standalone: true}" placeholder="e.g. 3004" />
            </div>
            <div class="ofa-field tx-c4">
              <label>Category</label>
              <select [(ngModel)]="quickItem.categoryId" [ngModelOptions]="{standalone: true}">
                @for (cat of cache.categories(); track cat['id']) { <option [ngValue]="cat['id']">{{ cat['name'] }}</option> }
                @if (cache.categories().length === 0) { <option [ngValue]="1">General</option> }
              </select>
            </div>
            <div class="ofa-field tx-c4">
              <label>Base Unit</label>
              <select [(ngModel)]="quickItem.baseUnitId" [ngModelOptions]="{standalone: true}">
                @for (u of cache.units(); track u['id']) { <option [ngValue]="u['id']">{{ u['name'] }}</option> }
                @if (cache.units().length === 0) { <option [ngValue]="1">Numbers</option> }
              </select>
            </div>
            <div class="ofa-field tx-c4">
              <label>GST Tax Slab</label>
              <select [(ngModel)]="quickItem.taxMasterId" [ngModelOptions]="{standalone: true}">
                @for (t of cache.taxes(); track t['id']) { <option [ngValue]="t['id']">{{ t['name'] }} ({{ t['totalRatePercent'] }}%)</option> }
                @if (cache.taxes().length === 0) { <option [ngValue]="null">Default Tax</option> }
              </select>
            </div>
            <div class="ofa-field tx-c4">
              <label>Barcode</label>
              <div style="display:flex;gap:0.35rem;align-items:center;">
                <input [(ngModel)]="quickItem.barcode" [ngModelOptions]="{standalone: true}" [disabled]="quickItem.isAutoBarcode" [placeholder]="quickItem.isAutoBarcode ? 'Auto generated' : 'Enter barcode'" style="flex:1;" />
                <label style="font-size:0.75rem;white-space:nowrap;display:flex;gap:0.2rem;align-items:center;">
                  <input type="checkbox" [(ngModel)]="quickItem.isAutoBarcode" [ngModelOptions]="{standalone: true}" /> Auto
                </label>
              </div>
            </div>
            <div class="ofa-field tx-c4">
              <label>Batch Tracking</label>
              <label class="tx-toggle-card">
                <input type="checkbox" [(ngModel)]="quickItem.trackBatch" [ngModelOptions]="{standalone: true}" />
                <span class="tx-toggle-meta"><strong>Track Batch</strong></span>
              </label>
            </div>
            <div class="ofa-field tx-c4">
              <label>Purchase Rate (₹)</label>
              <input type="number" step="0.01" [(ngModel)]="quickItem.purchaseRate" [ngModelOptions]="{standalone: true}" />
            </div>
            <div class="ofa-field tx-c4">
              <label>Sales Rate (₹)</label>
              <input type="number" step="0.01" [(ngModel)]="quickItem.salesRate" [ngModelOptions]="{standalone: true}" />
            </div>
            <div class="ofa-field tx-c4">
              <label>MRP (₹)</label>
              <input type="number" step="0.01" [(ngModel)]="quickItem.mrp" [ngModelOptions]="{standalone: true}" />
            </div>
          </div>
          <div class="ofa-modal-foot">
            <button type="button" class="ofa-btn ofa-btn-outline" (click)="quickItemModalOpen.set(false)">Cancel</button>
            <button type="button" class="ofa-btn ofa-btn-primary" [disabled]="quickItemSaving()" (click)="saveQuickItem()">
              <i class="fa-solid fa-check"></i> {{ quickItemSaving() ? 'Creating...' : 'Save Item &amp; Bind to Row' }}
            </button>
          </div>
        </div>
      </div>
    }

    @if (quickSupplierModalOpen()) {
      <div class="ofa-modal-backdrop" (click)="quickSupplierModalOpen.set(false)">
        <div class="ofa-modal-card" style="max-width:540px;" (click)="$event.stopPropagation()">
          <div class="ofa-modal-head">
            <h3><i class="fa-solid fa-truck-field"></i> Quick Create Supplier</h3>
            <button type="button" class="del-btn" (click)="quickSupplierModalOpen.set(false)">×</button>
          </div>
          @if (quickSupErr()) { <div class="err-box" style="margin-bottom:0.6rem;">{{ quickSupErr() }}</div> }
          <div class="tx-grid">
            <div class="ofa-field tx-c4">
              <label class="ofa-field-req">Code</label>
              <input [(ngModel)]="quickSup.code" [ngModelOptions]="{standalone: true}" />
            </div>
            <div class="ofa-field tx-c8">
              <label class="ofa-field-req">Supplier Name</label>
              <input [(ngModel)]="quickSup.name" [ngModelOptions]="{standalone: true}" />
            </div>
            <div class="ofa-field tx-c6">
              <label>GSTIN</label>
              <input [(ngModel)]="quickSup.gstin" [ngModelOptions]="{standalone: true}" maxlength="15" />
            </div>
            <div class="ofa-field tx-c3">
              <label>State Code</label>
              <input [(ngModel)]="quickSup.stateCode" [ngModelOptions]="{standalone: true}" maxlength="2" />
            </div>
            <div class="ofa-field tx-c3">
              <label>Phone</label>
              <input [(ngModel)]="quickSup.phone" [ngModelOptions]="{standalone: true}" />
            </div>
          </div>
          <div class="ofa-modal-foot">
            <button type="button" class="ofa-btn ofa-btn-outline" (click)="quickSupplierModalOpen.set(false)">Cancel</button>
            <button type="button" class="ofa-btn ofa-btn-primary" [disabled]="quickSupSaving()" (click)="saveQuickSupplier()">
              <i class="fa-solid fa-check"></i> {{ quickSupSaving() ? 'Saving...' : 'Save &amp; Select Supplier' }}
            </button>
          </div>
        </div>
      </div>
    }
  `,
  styles: [`
    .stage-card { border: 2px solid var(--ofa-primary); }
    .stage-hdr { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 0.75rem; margin-bottom: 0.75rem; }
    .stage-actions, .actions-cell { display: flex; gap: 0.4rem; flex-wrap: wrap; }
    .totals-box { border-top: 1px solid var(--ofa-border); border-bottom: 1px solid var(--ofa-border); padding: 0.55rem 0; display: flex; flex-direction: column; gap: 0.35rem; }
    .tot-row { display: flex; justify-content: space-between; font-size: 0.84rem; }
    .tot-row.grand { font-weight: 700; font-size: 1.06rem; padding-top: 0.35rem; border-top: 1px dashed var(--ofa-border); color: var(--ofa-primary); }
    .save-btn { justify-content: center; padding: 0.62rem; }
    .del-btn { border: none; background: transparent; color: #dc2626; font-size: 1.1rem; cursor: pointer; }
    .err-box { background: #fef2f2; color: #b91c1c; border: 1px solid #fecaca; padding: 0.52rem 0.8rem; border-radius: 8px; font-size: 0.84rem; font-weight: 600; }
    .ok-box { background: #f0fdf4; color: #166534; border: 1px solid #bbf7d0; padding: 0.52rem 0.8rem; border-radius: 8px; font-size: 0.84rem; font-weight: 600; }
    .warn-box { background: #fffbeb; color: #92400e; border: 1px solid #fde68a; padding: 0.48rem 0.75rem; border-radius: 8px; font-size: 0.82rem; font-weight: 600; margin-top: 0.5rem; }
    .pdf-import-card { border: 2px dashed var(--ofa-border); transition: border-color .15s, background .15s; margin-bottom: 0.75rem; }
    .pdf-import-card.drag-over { border-color: var(--ofa-primary); background: color-mix(in srgb, var(--ofa-primary) 6%, var(--ofa-card)); }
    .pdf-head-row { display: flex; justify-content: space-between; align-items: center; gap: 0.75rem; flex-wrap: wrap; }
    .pdf-summary-strip { display: flex; gap: 0.45rem; flex-wrap: wrap; margin-top: 0.6rem; }
    .badge-ok { background: #dcfce7; color: #166534; }
    .badge-warn { background: #fef3c7; color: #92400e; }
    .pdf-sup-banner { margin-top: 0.55rem; padding: 0.5rem 0.7rem; background: #fffbeb; border: 1px solid #fde68a; border-radius: 8px; display: flex; justify-content: space-between; align-items: center; gap: 0.6rem; flex-wrap: wrap; font-size: 0.82rem; }
    .pdf-raw-box { margin-top: 0.6rem; max-height: 190px; overflow: auto; background: #0f172a; color: #e2e8f0; padding: 0.65rem; border-radius: 8px; font-size: 0.74rem; line-height: 1.4; }
    .pdf-unmatched-row { background: #fffdf5; }
    .pdf-line-meta { margin-top: 0.3rem; }
    .pdf-pill { display: inline-flex; align-items: center; gap: 0.3rem; font-size: 0.72rem; padding: 0.14rem 0.45rem; border-radius: 999px; font-weight: 600; }
    .pdf-pill.ok { background: #dcfce7; color: #166534; }
    .pdf-pill.warn { background: #fef3c7; color: #92400e; }
    .pdf-unmatched-box { padding: 0.35rem 0.45rem; border: 1px solid #fde68a; background: #fffbeb; border-radius: 6px; display: flex; flex-direction: column; gap: 0.28rem; }
    .pdf-unmatched-top { display: flex; align-items: center; gap: 0.35rem; flex-wrap: wrap; }
    .pdf-mini-tag { font-size: 0.7rem; background: #e2e8f0; color: #334155; padding: 0.08rem 0.35rem; border-radius: 4px; font-weight: 600; }
    .pdf-cand-list { display: flex; align-items: center; gap: 0.3rem; flex-wrap: wrap; }
    .pick-chip { border: 1px solid var(--ofa-primary); background: #fff; color: var(--ofa-primary); border-radius: 999px; padding: 0.14rem 0.5rem; font-size: 0.72rem; font-weight: 600; cursor: pointer; }
    .pick-chip:hover { background: var(--ofa-primary); color: #fff; }
    .quick-add-btn { border: none; background: var(--ofa-primary); color: #fff; border-radius: 6px; padding: 0.18rem 0.55rem; font-size: 0.73rem; font-weight: 600; cursor: pointer; margin-left: auto; }
    .ofa-modal-backdrop { position: fixed; inset: 0; background: rgba(15, 23, 42, 0.55); display: flex; align-items: center; justify-content: center; z-index: 1200; padding: 1rem; }
    .ofa-modal-card { background: var(--ofa-card, #fff); border: 1px solid var(--ofa-border); border-radius: 12px; width: 100%; max-width: 720px; max-height: 90vh; overflow-y: auto; padding: 1.1rem; box-shadow: 0 20px 50px rgba(0,0,0,0.25); }
    .ofa-modal-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.85rem; padding-bottom: 0.55rem; border-bottom: 1px solid var(--ofa-border); }
    .ofa-modal-head h3 { margin: 0; font-size: 1rem; display: flex; align-items: center; gap: 0.45rem; }
    .ofa-modal-foot { display: flex; justify-content: flex-end; gap: 0.5rem; margin-top: 1rem; padding-top: 0.75rem; border-top: 1px solid var(--ofa-border); }
  `]
})
export class PurchasesComponent implements OnInit {
  readonly cache = inject(MasterCacheStore);
  readonly settings = inject(SettingsStore);
  readonly excel = inject(ExcelExchangeService);
  readonly showImportModal = signal(false);
  private readonly calculator = inject(TransactionCalculatorService);
  private readonly api = inject(OfaApiService);
  private readonly context = inject(WorkContextStore);
  private readonly printSvc = inject(InvoicePrintService);
  private readonly route = inject(ActivatedRoute);

  readonly mode = signal<'list' | 'editor'>('list');
  readonly headerExpanded = signal(true);
  readonly tab = signal<'purchase' | 'other' | 'extra'>('purchase');
  readonly errMsg = signal('');
  readonly okMsg = signal('');
  readonly bills = signal<Record<string, unknown>[]>([]);
  readonly totalBills = signal(0);
  readonly billPage = signal(1);
  readonly billPageSize = signal(25);
  readonly loadedBillNumber = signal<string | null>(null);
  readonly currencies = signal<Record<string, any>[]>([]);
  readonly godowns = signal<Record<string, any>[]>([]);
  readonly allPurchaseDocTypes = signal<Record<string, any>[]>([]);
  readonly purchaseDocTypes = signal<Record<string, any>[]>([]);
  readonly agents = signal<Record<string, any>[]>([]);
  readonly costCentres = signal<Record<string, any>[]>([]);
  readonly transporters = signal<Record<string, any>[]>([]);
  readonly extraLedgers = signal<ExtraLedgerRow[]>([]);

  readonly purchasePrintFormats = signal<PrintTemplateRecord[]>([]);
  readonly itemTypes = signal<Record<string, any>[]>([]);
  readonly barcodeTemplates = signal<BarcodeTemplateRecord[]>([]);
  selectedPurchaseFormatCode = '';
  selectedBcTemplateId: number | null = null;
  isInterstate = false;
  listSearch = '';
  typeFilter = '';

  readonly stagingBillId = signal<number | null>(null);
  readonly stagingBillNumber = signal<string | null>(null);
  readonly stagedRows = signal<PurchaseBarcodeStageRow[]>([]);
  readonly totalStagedStickers = computed(() =>
    this.stagedRows().filter(r => r.include).reduce((sum, r) => sum + Math.max(0, r.copies), 0)
  );

  readonly pdfPanelOpen = signal(false);
  readonly pdfDragging = signal(false);
  readonly pdfLoading = signal(false);
  readonly showRawPdfText = signal(false);
  readonly parsedPdf = signal<ParsedPurchasePdfResponse | null>(null);

  readonly quickItemModalOpen = signal(false);
  readonly quickItemSaving = signal(false);
  readonly quickItemErr = signal('');
  quickItemTargetLineIdx = -1;
  quickItem: any = this.defaultQuickItem();

  readonly quickSupplierModalOpen = signal(false);
  readonly quickSupSaving = signal(false);
  readonly quickSupErr = signal('');
  quickSup: any = { code: '', name: '', gstin: '', stateCode: '32', phone: '' };

  readonly matchedLineCount = computed(() => this.lines().filter(l => l.itemId > 0).length);
  readonly unmatchedLineCount = computed(() => this.lines().filter(l => l.pdfExtractedName && !l.itemId).length);

  readonly filteredBills = computed(() => {
    const q = this.listSearch.trim().toLowerCase();
    const tf = this.typeFilter;
    return this.bills().filter(b => {
      if (tf === 'pur' && b['isReturn']) return false;
      if (tf === 'ret' && !b['isReturn']) return false;
      if (!q) return true;
      const sup = this.supplierName(b['supplierId']).toLowerCase();
      return String(b['billNumber'] ?? '').toLowerCase().includes(q)
        || String(b['supplierName'] ?? '').toLowerCase().includes(q)
        || sup.includes(q);
    });
  });

  private readonly calcTick = signal(0);
  form: any = {
    branchId: 1, documentTypeId: 2, financialYearId: 1, isReturn: false, billDate: new Date().toISOString().slice(0, 10),
    dueDate: '', deliveryDate: '', supplierInvoiceNo: '', supplierId: 0, godownId: 1, paymentMode: 'Credit',
    taxMode: 'Excluded', currencyId: null, exchangeRate: 1, coolieAmount: 0, freightAmount: 0, otherCharges: 0,
    roundOff: 0, narration: '', transporterId: null, costCentreId: null, salesmanId: null, referenceNumber: '',
    vehicleNumber: '', eWayBillNumber: '', eWayBillDate: '', shippingName: '', shippingAddress: '', shippingGstin: '', shippingStateCode: ''
  };

  readonly lines = signal<PurchaseEntryLine[]>([this.emptyLine()]);

  readonly preview = computed(() => {
    this.calcTick();
    return this.calculator.calculateDocument({
      kind: 'purchase',
      isReturn: this.form.isReturn,
      isInterstate: this.isInterstate,
      otherCharges: Number(this.form.otherCharges || 0) + Number(this.form.coolieAmount || 0) + Number(this.form.freightAmount || 0),
      lines: this.lines().map(l => {
        const cachedItem = this.cache.items().find(i => Number(i['id']) === Number(l.itemId));
        const gstPct = cachedItem ? Number(cachedItem['gstPercent'] ?? l.pdfGstPercent ?? 18) : (l.pdfGstPercent ?? 18);
        return {
          itemId: l.itemId, qty: l.quantity, freeQty: l.freeQuantity, unitPrice: l.purchaseRate,
          mrp: l.mrp, marginPercent: l.marginPercent, discountPercent: l.discountPercent, gstPercent: gstPct
        };
      })
    });
  });

  selectedSupplierName(): string {
    return this.form.supplierId ? this.supplierName(this.form.supplierId) : 'Not selected';
  }
  selectedGodownName(): string {
    return String(this.godowns().find(g => Number(g['id']) === Number(this.form.godownId))?.['name'] ?? 'Main Store');
  }
  extraTotal(): number { return this.extraLedgers().reduce((s, e) => s + Number(e.totalAmount || 0), 0); }
  firstLine(): CalcLineResult | undefined { return this.preview().lines[0]; }
  touch(): void { this.calcTick.update(v => v + 1); }

  ngOnInit(): void {
    this.mode.set(this.route.snapshot.data['mode'] === 'editor' ? 'editor' : 'list');
    if (this.route.snapshot.queryParamMap.get('importPdf') === '1') {
      this.pdfPanelOpen.set(true);
    }
    const branchId = this.context.branchId();
    this.api.getList('masters/item-types').subscribe(r => r.success && r.data && this.itemTypes.set(r.data));
    this.load();
    this.api.getGodowns(branchId).subscribe({
      next: r => {
        if (r.success && r.data) {
          const list = r.data as Record<string, any>[];
          this.godowns.set(list);
          if (list.length > 0) this.form.godownId = Number(list[0]['id']);
        }
      },
      error: () => {}
    });
    this.api.getDocumentTypes(branchId).subscribe({
      next: r => {
        if (r.success && r.data) {
          const pDocs = (r.data as Record<string, any>[]).filter(d => d['transactionKind'] === 6 || d['transactionKind'] === 7);
          this.allPurchaseDocTypes.set(pDocs);
          this.syncPurchaseDocTypes();
        }
      },
      error: () => {}
    });
    this.api.getList('general-masters/currencies').subscribe({ next: r => r.success && r.data && this.currencies.set(r.data), error: () => {} });
    this.api.getList('general-masters/agents').subscribe({ next: r => r.success && r.data && this.agents.set(r.data), error: () => {} });
    this.api.getList('masters/cost-centres').subscribe({ next: r => r.success && r.data && this.costCentres.set(r.data), error: () => {} });
    this.api.getList('masters/transporters').subscribe({ next: r => r.success && r.data && this.transporters.set(r.data), error: () => {} });
    this.api.getPrintFormats('Purchase').subscribe({ next: res => res.success && res.data && this.purchasePrintFormats.set(res.data as unknown as PrintTemplateRecord[]), error: () => {} });
    this.api.getBarcodeTemplates().subscribe({
      next: res => {
        if (res.success && res.data) {
          const list = res.data as unknown as BarcodeTemplateRecord[];
          this.barcodeTemplates.set(list);
          this.selectedBcTemplateId = (list.find(t => t.isDefault) ?? list[0])?.id ?? null;
        }
      },
      error: () => {}
    });

    const idParam = Number(this.route.snapshot.paramMap.get('id') || 0);
    if (idParam > 0 && this.mode() === 'editor') {
      this.api.getPurchaseById(idParam).subscribe({
        next: res => {
          if (!res.success || !res.data) return;
          const b = res.data as Record<string, any>;
          this.loadedBillNumber.set(String(b['billNumber'] ?? ''));
          this.form.billDate = b['billDate'] ?? this.form.billDate;
          this.form.supplierId = Number(b['supplierId'] ?? 0);
          this.form.supplierInvoiceNo = b['supplierInvoiceNo'] ?? '';
          this.form.godownId = Number(b['godownId'] ?? 1);
          this.form.paymentMode = b['paymentMode'] ?? 'Credit';
          this.form.isReturn = Boolean(b['isReturn']);
          this.form.narration = b['narration'] ?? '';
          this.syncPurchaseDocTypes();
          const lines = (b['lines'] as Record<string, any>[] | undefined) ?? [];
          if (lines.length > 0) {
            this.lines.set(lines.map(l => ({
              itemId: Number(l['itemId'] ?? 0),
              colourId: null, sizeId: null, designId: null,
              batchNo: String(l['batchNo'] ?? ''),
              expiryDate: String(l['expiryDate'] ?? ''),
              quantity: Number(l['quantity'] ?? 1),
              freeQuantity: Number(l['freeQuantity'] ?? 0),
              purchaseRate: Number(l['purchaseRate'] ?? 0),
              mrp: Number(l['mrp'] ?? 0),
              salesRate: Number(l['salesRate'] ?? 0),
              discountPercent: Number(l['discountPercent'] ?? 0),
              marginPercent: 20
            })));
          }
          this.touch();
        },
        error: () => {}
      });
    }
  }

  supplierName(id: unknown): string {
    return String(this.cache.suppliers().find(s => Number(s['id']) === Number(id))?.['name'] ?? `#${id}`);
  }
  load(resetPage = false): void {
    if (resetPage) this.billPage.set(1);
    this.api.getPurchases(this.billPage(), this.billPageSize()).subscribe({
      next: res => {
        if (res.success && res.data) {
          this.bills.set(res.data.items as Record<string, unknown>[]);
          this.totalBills.set(Number(res.data.totalCount ?? 0));
        }
      },
      error: () => {}
    });
  }
  goToBillPage(p: number): void { this.billPage.set(Math.max(1, p)); this.load(false); }
  onBillPageSizeChange(sz: number): void { this.billPageSize.set(sz || 25); this.load(true); }
  addLine(): void { this.lines.update(arr => [this.emptyLine(), ...arr]); this.touch(); }
  addLines(n: number): void { this.lines.update(arr => [...Array.from({ length: n }, () => this.emptyLine()), ...arr]); this.touch(); }
  removeLine(idx: number): void { this.lines.update(arr => arr.filter((_, i) => i !== idx)); this.touch(); }

  addExtraLedger(): void { this.extraLedgers.update(a => [{ ledgerId: 0, ledgerName: '', serviceAmount: 0, gstPercent: 18, gstAmount: 0, totalAmount: 0 }, ...a]); }
  removeExtraLedger(idx: number): void { this.extraLedgers.update(a => a.filter((_, i) => i !== idx)); }
  recalcExtra(row: ExtraLedgerRow): void {
    const l = this.cache.ledgers().find(x => Number(x['id']) === Number(row.ledgerId));
    if (l) row.ledgerName = String(l['name'] ?? '');
    row.gstAmount = +((Number(row.serviceAmount || 0) * Number(row.gstPercent || 0)) / 100).toFixed(2);
    row.totalAmount = +(Number(row.serviceAmount || 0) + row.gstAmount).toFixed(2);
  }

  onSupplierChanged(supId: number): void {
    const sup = this.cache.suppliers().find(s => Number(s['id']) === Number(supId));
    if (sup) {
      const brState = this.context.activeBranch()?.stateCode ?? '32';
      this.isInterstate = String(sup['stateCode'] ?? brState) !== brState;
      this.touch();
    }
  }
  onCurrencyChange(id: number | null): void {
    const c = this.currencies().find(x => x['id'] == id);
    this.form.exchangeRate = c ? Number(c['exchangeRate'] || 1) : 1;
  }
  onLineItemPicked(line: PurchaseEntryLine, itemId: number): void {
    const it = this.cache.items().find(i => Number(i['id']) === Number(itemId));
    if (it) {
      const fromPdfWithRate = Boolean(line.pdfExtractedName) && Number(line.purchaseRate || 0) > 0;
      if (!fromPdfWithRate) {
        line.purchaseRate = Number(it['purchaseRate'] ?? 0);
      }
      if (!fromPdfWithRate || Number(line.mrp || 0) <= 0) {
        line.mrp = Number(it['mrp'] ?? 0);
      }
      if (Number(line.salesRate || 0) <= 0) {
        line.salesRate = Number(it['salesRate'] ?? 0);
      }
    }
    this.touch();
  }

  onPdfDragOver(ev: DragEvent): void {
    ev.preventDefault();
    this.pdfDragging.set(true);
  }

  onPdfDrop(ev: DragEvent): void {
    ev.preventDefault();
    this.pdfDragging.set(false);
    const file = ev.dataTransfer?.files?.[0];
    if (file) this.processPdfFile(file);
  }

  onPdfFileSelected(ev: Event): void {
    const input = ev.target as HTMLInputElement;
    const file = input.files?.[0];
    if (file) {
      this.processPdfFile(file);
      input.value = '';
    }
  }

  private processPdfFile(file: File): void {
    this.errMsg.set('');
    this.okMsg.set('');
    if (!file.name.toLowerCase().endsWith('.pdf')) {
      this.errMsg.set('Please select a valid .pdf purchase invoice file.');
      return;
    }
    this.pdfLoading.set(true);
    this.api.parsePurchasePdf(file).subscribe({
      next: res => {
        this.pdfLoading.set(false);
        if (!res.success || !res.data) {
          this.errMsg.set(res.message || 'Could not parse PDF invoice.');
          return;
        }
        const pdf = res.data;
        this.parsedPdf.set(pdf);
        this.pdfPanelOpen.set(true);

        if (pdf.supplierInvoiceNo) this.form.supplierInvoiceNo = pdf.supplierInvoiceNo;
        if (pdf.billDate) this.form.billDate = pdf.billDate;
        if (pdf.isInterstate !== null && pdf.isInterstate !== undefined) {
          this.isInterstate = pdf.isInterstate;
        }
        if (pdf.supplierId && pdf.supplierId > 0) {
          this.form.supplierId = pdf.supplierId;
          this.onSupplierChanged(pdf.supplierId);
        }

        if (pdf.lines && pdf.lines.length > 0) {
          this.lines.set(pdf.lines.map(pl => {
            const matched = pl.matchedItemId ? this.cache.items().find(i => Number(i['id']) === Number(pl.matchedItemId)) : undefined;
            const rate = Number(pl.purchaseRate || matched?.['purchaseRate'] || 0);
            const mrp = Number(pl.mrp || matched?.['mrp'] || 0);
            const salesRate = Number(matched?.['salesRate'] || (mrp > 0 ? mrp : +(rate * 1.2).toFixed(2)));
            return {
              itemId: pl.matchedItemId ? Number(pl.matchedItemId) : 0,
              colourId: null,
              sizeId: null,
              designId: null,
              batchNo: pl.batchNo ?? '',
              expiryDate: '',
              quantity: Number(pl.quantity || 1),
              freeQuantity: Number(pl.freeQuantity || 0),
              purchaseRate: rate,
              mrp,
              salesRate,
              discountPercent: Number(pl.discountPercent || 0),
              marginPercent: 20,
              pdfExtractedName: pl.extractedName,
              pdfExtractedCode: pl.extractedCode ?? null,
              pdfExtractedBarcode: pl.extractedBarcode ?? null,
              pdfHsnCode: pl.hsnCode ?? null,
              pdfGstPercent: Number(pl.gstPercent || 0),
              pdfMatchConfidence: pl.matchConfidence,
              pdfCandidates: pl.candidates ?? []
            };
          }));
        }

        const unmatched = this.lines().filter(l => l.pdfExtractedName && !l.itemId).length;
        this.okMsg.set(
          unmatched > 0
            ? `Loaded ${pdf.lines.length} items from ${pdf.fileName}. ${unmatched} item(s) need selection or creation.`
            : `Successfully matched all ${pdf.lines.length} items from ${pdf.fileName}. Review and click Save Purchase.`
        );
        this.touch();
      },
      error: e => {
        this.pdfLoading.set(false);
        this.errMsg.set(e?.error?.message ?? e?.error?.title ?? 'Failed to read purchase PDF.');
      }
    });
  }

  pickPdfSupplier(supplierId: number): void {
    this.form.supplierId = supplierId;
    this.onSupplierChanged(supplierId);
  }

  pickPdfCandidate(line: PurchaseEntryLine, cand: ParsedPdfCandidateItem): void {
    line.itemId = cand.id;
    line.pdfMatchConfidence = 'SELECTED';
    if (Number(line.purchaseRate || 0) <= 0) line.purchaseRate = Number(cand.purchaseRate || 0);
    if (Number(line.mrp || 0) <= 0) line.mrp = Number(cand.mrp || 0);
    if (Number(line.salesRate || 0) <= 0) line.salesRate = Number(cand.salesRate || 0);
    this.touch();
  }

  openQuickItemModal(lineIdx: number): void {
    const line = this.lines()[lineIdx];
    if (!line) return;
    this.quickItemTargetLineIdx = lineIdx;
    this.quickItemErr.set('');

    const defaultCat = Number(this.cache.categories()[0]?.['id'] ?? 1);
    const defaultUnit = Number(this.cache.units()[0]?.['id'] ?? 1);
    const pdfGst = Number(line.pdfGstPercent ?? 0);
    const matchingTax = this.cache.taxes().find(t => Math.abs(Number(t['totalRatePercent'] ?? -1) - pdfGst) < 0.01)
      ?? this.cache.taxes()[0];

    const name = (line.pdfExtractedName || '').trim();
    const fallbackCode = (name.replace(/[^A-Za-z0-9]+/g, '').toUpperCase().slice(0, 6) || 'ITEM') + '-' + Math.floor(100 + Math.random() * 899);
    const code = (line.pdfExtractedCode || fallbackCode).toUpperCase().slice(0, 24);
    const pRate = Number(line.purchaseRate || 0);
    const mrp = Number(line.mrp || 0);
    const sRate = mrp > 0 ? mrp : +(pRate * 1.2).toFixed(2);
    const hasBarcode = Boolean(line.pdfExtractedBarcode && line.pdfExtractedBarcode.length >= 6);

    this.quickItem = {
      code,
      name,
      hsnCode: line.pdfHsnCode ?? '',
      categoryId: defaultCat,
      baseUnitId: defaultUnit,
      taxMasterId: matchingTax ? Number(matchingTax['id']) : null,
      barcode: hasBarcode ? line.pdfExtractedBarcode : '',
      isAutoBarcode: !hasBarcode,
      trackBatch: Boolean(line.batchNo),
      purchaseRate: pRate,
      salesRate: sRate,
      mrp: mrp > 0 ? mrp : sRate
    };
    this.quickItemModalOpen.set(true);
  }

  saveQuickItem(): void {
    this.quickItemErr.set('');
    if (!this.quickItem.code?.trim() || !this.quickItem.name?.trim()) {
      this.quickItemErr.set('Item Code and Name are required.');
      return;
    }
    this.quickItemSaving.set(true);
    const payload = {
      id: null,
      branchId: this.context.branchId() ?? 1,
      code: this.quickItem.code.trim().toUpperCase(),
      name: this.quickItem.name.trim(),
      regionalName: null,
      barcode: this.quickItem.isAutoBarcode ? null : (this.quickItem.barcode?.trim() || null),
      isAutoBarcode: Boolean(this.quickItem.isAutoBarcode),
      partNumber1: null,
      partNumber2: null,
      makeModel: null,
      categoryId: Number(this.quickItem.categoryId || 1),
      subCategoryId: null,
      itemTypeId: null,
      discountGroupId: null,
      materialTypeId: null,
      analyticsCentreId: null,
      brandId: null,
      colourId: null,
      sizeId: null,
      designId: null,
      rackId: null,
      rackRowNumber: 1,
      preferredSupplierId: this.form.supplierId > 0 ? this.form.supplierId : null,
      baseUnitId: Number(this.quickItem.baseUnitId || 1),
      subUnit1Id: null,
      subUnit2Id: null,
      weightInKg: 0,
      hsnCode: this.quickItem.hsnCode?.trim() || null,
      taxMasterId: this.quickItem.taxMasterId ? Number(this.quickItem.taxMasterId) : null,
      cessMasterId: null,
      cigaretteCessPerUnit: 0,
      cigaretteCessPercent: 0,
      purchaseRate: Number(this.quickItem.purchaseRate || 0),
      salesRate: Number(this.quickItem.salesRate || 0),
      wholesaleRate: Number(this.quickItem.salesRate || 0),
      specialRate: 0,
      minimumRate: 0,
      mrp: Number(this.quickItem.mrp || 0),
      landingCost: Number(this.quickItem.purchaseRate || 0),
      openingStockQty: 0,
      openingStockRate: 0,
      commissionPercent: 0,
      taxIncludedInSalesRate: false,
      taxOnMrp: false,
      trackBatch: Boolean(this.quickItem.trackBatch),
      trackExpiry: false,
      isBranchSyncEligible: true,
      reorderLevel: 0,
      minStockLevel: 0,
      maxStockLevel: 0,
      warrantyPeriod: null,
      description: null,
      isActive: true,
      triggerBranchSync: false
    };

    this.api.upsertItem(payload).subscribe({
      next: async res => {
        this.quickItemSaving.set(false);
        if (!res.success || !res.data) {
          this.quickItemErr.set(res.message || 'Could not create item.');
          return;
        }
        const saved = res.data as Record<string, any>;
        const taxRec = this.cache.taxes().find(t => Number(t['id']) === Number(saved['taxMasterId']));
        await this.cache.upsertLocal('items', {
          ...saved,
          gstPercent: Number(taxRec?.['totalRatePercent'] ?? 0)
        });
        this.cache.rememberRemote('items', {
          ...saved,
          gstPercent: Number(taxRec?.['totalRatePercent'] ?? 0)
        });
        void this.cache.syncNow();

        const targetIdx = this.quickItemTargetLineIdx;
        this.lines.update(arr => arr.map((row, idx) => {
          if (idx !== targetIdx) return row;
          return {
            ...row,
            itemId: Number(saved['id']),
            purchaseRate: Number(row.purchaseRate || saved['purchaseRate'] || 0),
            mrp: Number(row.mrp || saved['mrp'] || 0),
            salesRate: Number(saved['salesRate'] || row.salesRate || 0),
            pdfMatchConfidence: 'CREATED & LINKED'
          };
        }));

        this.quickItemModalOpen.set(false);
        this.okMsg.set(`Created item "${saved['name']}" (${saved['code']}) and linked it to the purchase row.`);
        this.touch();
      },
      error: e => {
        this.quickItemSaving.set(false);
        this.quickItemErr.set(e?.error?.message ?? e?.error?.title ?? 'Failed to create item.');
      }
    });
  }

  openQuickSupplierModal(): void {
    const pdf = this.parsedPdf();
    const gstin = (pdf?.extractedSupplierGstin || '').toUpperCase();
    const name = (pdf?.extractedSupplierName || '').trim();
    this.quickSupErr.set('');
    this.quickSup = {
      code: ('SUP-' + Math.floor(100 + Math.random() * 899)),
      name,
      gstin,
      stateCode: gstin.length >= 2 ? gstin.slice(0, 2) : (this.context.activeBranch()?.stateCode ?? '32'),
      phone: ''
    };
    this.quickSupplierModalOpen.set(true);
  }

  saveQuickSupplier(): void {
    this.quickSupErr.set('');
    if (!this.quickSup.code?.trim() || !this.quickSup.name?.trim()) {
      this.quickSupErr.set('Supplier Code and Name are required.');
      return;
    }
    this.quickSupSaving.set(true);
    this.api.upsertSupplier({
      id: null,
      branchId: this.context.branchId() ?? 1,
      code: this.quickSup.code.trim().toUpperCase(),
      name: this.quickSup.name.trim(),
      gstin: this.quickSup.gstin?.trim().toUpperCase() || null,
      stateCode: this.quickSup.stateCode?.trim() || '32',
      phone: this.quickSup.phone?.trim() || null,
      openingBalance: 0,
      openingBalanceType: 'Cr',
      creditDays: 0,
      creditLimit: 0,
      creditDaysExceedAction: 'Warn',
      creditAmountExceedAction: 'Warn',
      invoiceCreditDays: 0,
      singleInvoiceCreditLimit: 0,
      maxOpenCreditBills: 0,
      listedInSupplier: true,
      isActive: true
    }).subscribe({
      next: async res => {
        this.quickSupSaving.set(false);
        if (!res.success || !res.data) {
          this.quickSupErr.set(res.message || 'Could not save supplier.');
          return;
        }
        const saved = res.data as Record<string, any>;
        await this.cache.upsertLocal('suppliers', {
          id: saved['id'],
          ledgerId: saved['ledgerId'],
          code: saved['code'],
          name: saved['name'],
          phone: saved['phone'] ?? '',
          gstin: this.quickSup.gstin?.trim().toUpperCase() || '',
          stateCode: this.quickSup.stateCode?.trim() || '32',
          creditDays: 0
        });
        this.cache.rememberRemote('suppliers', {
          id: saved['id'],
          ledgerId: saved['ledgerId'],
          code: saved['code'],
          name: saved['name'],
          phone: saved['phone'] ?? '',
          gstin: this.quickSup.gstin?.trim().toUpperCase() || '',
          stateCode: this.quickSup.stateCode?.trim() || '32',
          creditDays: 0
        });
        void this.cache.syncNow();
        this.form.supplierId = Number(saved['id']);
        this.onSupplierChanged(this.form.supplierId);
        this.quickSupplierModalOpen.set(false);
        this.okMsg.set(`Created and selected supplier "${saved['name']}".`);
      },
      error: e => {
        this.quickSupSaving.set(false);
        this.quickSupErr.set(e?.error?.message ?? e?.error?.title ?? 'Failed to save supplier.');
      }
    });
  }

  private defaultQuickItem(): Record<string, any> {
    return {
      code: '', name: '', hsnCode: '', categoryId: 1, baseUnitId: 1, taxMasterId: null,
      barcode: '', isAutoBarcode: true, trackBatch: false, purchaseRate: 0, salesRate: 0, mrp: 0
    };
  }

  create(): void {
    this.errMsg.set(''); this.okMsg.set('');
    const unmatchedPdf = this.lines().filter(l => l.pdfExtractedName && !l.itemId && l.quantity > 0);
    if (unmatchedPdf.length > 0) {
      this.errMsg.set(`${unmatchedPdf.length} imported PDF line(s) have no item selected yet. Pick an existing item or click "+ Create New Item" first.`);
      return;
    }
    const valid = this.lines().filter(l => l.itemId > 0 && l.quantity > 0);
    if (!this.form.supplierId) { this.errMsg.set('Please select a Supplier.'); return; }
    if (valid.length === 0) { this.errMsg.set('Add at least one purchase item with Qty > 0.'); return; }
    this.form.branchId = this.context.branchId() ?? 1;
    this.api.createPurchase({
      ...this.form,
      dueDate: this.form.dueDate || null,
      deliveryDate: this.form.deliveryDate || null,
      eWayBillDate: this.form.eWayBillDate || null,
      otherCharges: Number(this.form.otherCharges || 0) + Number(this.form.coolieAmount || 0) + Number(this.form.freightAmount || 0),
      additionalLedgers: this.extraLedgers().filter(e => e.ledgerId > 0),
      lines: valid.map(l => ({ ...l, expiryDate: l.expiryDate || null }))
    }).subscribe({
      next: res => {
        if (res.success) {
          this.okMsg.set('Purchase bill saved successfully.');
          this.lines.set([this.emptyLine()]); this.extraLedgers.set([]); this.parsedPdf.set(null); this.load();
        } else this.errMsg.set(res.message || 'Save failed.');
      },
      error: e => this.errMsg.set(e?.error?.message ?? e?.error?.title ?? 'Error saving purchase bill.')
    });
  }

  onPurchaseReturnToggle(): void {
    this.syncPurchaseDocTypes();
    this.touch();
  }

  private syncPurchaseDocTypes(): void {
    const all = this.allPurchaseDocTypes();
    const targetKind = this.form.isReturn ? 7 : 6;
    const matching = all.filter(d => Number(d['transactionKind']) === targetKind);
    const list = matching.length > 0 ? matching : all;
    this.purchaseDocTypes.set(list);
    if (list.length > 0 && !list.some(d => Number(d['id']) === this.form.documentTypeId)) {
      const def = list.find(d => d['isDefaultForBranch']) ?? list[0];
      this.form.documentTypeId = Number(def['id']);
    }
  }

  printPurchaseBill(bill: Record<string, unknown>): void {
    const id = Number(bill['id'] ?? 0);
    if (!id) return;
    this.api.getPurchaseById(id).subscribe(res => {
      if (!res.success || !res.data) return;
      const detail = res.data as unknown as PrintablePurchase;
      const list = this.purchasePrintFormats();
      const tpl = (this.selectedPurchaseFormatCode ? list.find(t => t.code === this.selectedPurchaseFormatCode) : undefined)
        ?? (detail.printFormatCode ? list.find(t => t.code === detail.printFormatCode) : undefined)
        ?? list.find(t => t.isDefault) ?? null;
      this.printSvc.printPurchase(detail, tpl);
    });
  }

  openBarcodeStaging(bill: Record<string, unknown>): void {
    const id = Number(bill['id'] ?? 0);
    if (!id) return;
    this.api.getPurchaseById(id).subscribe(detailRes => {
      const full = detailRes.success ? detailRes.data : bill;
      const lines = (full?.['lines'] as Record<string, unknown>[] | undefined) ?? [];
      if (lines.length === 0) return;
      const defaultSym = this.barcodeTemplates().find(t => t.id === this.selectedBcTemplateId)?.symbology ?? 'CODE128';
      this.stagingBillId.set(id);
      this.stagingBillNumber.set(String(bill['billNumber'] ?? `#${id}`));
      this.stagedRows.set(lines.map(l => {
        const item = this.cache.items().find(i => Number(i['id']) === Number(l['itemId']));
        const qty = Math.max(1, Math.round(Number(l['quantity'] ?? 1)));
        const free = Math.max(0, Math.round(Number(l['freeQuantity'] ?? 0)));
        return {
          include: true, itemId: Number(l['itemId']), itemCode: String(l['itemCode'] ?? item?.['code'] ?? l['itemId']),
          itemName: String(l['itemName'] ?? item?.['name'] ?? `Item #${l['itemId']}`),
          categoryId: item?.['categoryId'] ? Number(item['categoryId']) : null,
          existingBarcode: item?.['barcode'] ? String(item['barcode']) : null,
          symbology: defaultSym, batchNo: l['batchNo'] ? String(l['batchNo']) : null,
          expiryDate: l['expiryDate'] ? String(l['expiryDate']) : null,
          mrp: Number(l['mrp'] ?? item?.['mrp'] ?? 0), salesRate: Number(l['salesRate'] ?? item?.['salesRate'] ?? 0),
          qtyOnly: qty, qtyWithFree: qty + free, copies: qty
        };
      }));
    });
  }

  applyQtyCopies(includeFree: boolean): void { this.stagedRows.update(rows => rows.map(r => ({ ...r, copies: includeFree ? r.qtyWithFree : r.qtyOnly }))); }

  printStagedBarcodes(): void {
    const id = this.stagingBillId();
    const chosen = this.stagedRows().filter(r => r.include && r.copies > 0);
    if (!id || chosen.length === 0) return;
    const tpl = this.barcodeTemplates().find(t => t.id === this.selectedBcTemplateId) ?? null;
    this.api.createBarcodeBatch({
      branchId: this.context.branchId() ?? 1, sourceType: 2, sourceDocumentId: id, barcodeTemplateId: tpl?.id ?? null,
      lines: chosen.map(r => ({
        itemId: r.itemId, itemCode: r.itemCode, itemName: r.itemName, existingBarcode: r.existingBarcode, categoryId: r.categoryId,
        batchNo: r.batchNo, expiryDate: r.expiryDate, mrp: r.mrp, salesRate: r.salesRate, quantity: r.copies, symbology: r.symbology
      }))
    }).subscribe(batchRes => {
      if (batchRes.success && batchRes.data) {
        this.printSvc.printBarcodeStickers(batchRes.data as unknown as PrintableBarcodeBatch, this.context.activeBranch().name || 'OFA Retail', tpl);
      }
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

  private emptyLine(): PurchaseEntryLine {
    return { itemId: 0, colourId: null, sizeId: null, designId: null, batchNo: '', expiryDate: '', serialOrChassisNo: '', extraDetails: '', quantity: 1, freeQuantity: 0, purchaseRate: 0, mrp: 0, salesRate: 0, discountPercent: 0, marginPercent: 20 };
  }
}
