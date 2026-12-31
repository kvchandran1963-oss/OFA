import { CommonModule } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import { MasterCacheStore } from '../../core/cache/master-cache.store';
import { WorkContextStore } from '../../core/context/work-context.store';
import {
  BarcodeFaceFields,
  BarcodeLayoutConfig,
  BarcodeTemplateRecord,
  BillPrintLayoutConfig,
  DEFAULT_BARCODE_CONFIG,
  DEFAULT_BILL_CONFIG,
  InvoicePrintService,
  PrintTemplateRecord,
  PrintableBarcodeBatch,
  PrintableInvoice,
  PrintablePurchase
} from '../../core/print/invoice-print.service';
import { OfaApiService } from '../../core/services/ofa-api.service';
import { ErpAutocompleteComponent } from '../../shared/ui/erp-autocomplete.component';
import { PageHeaderComponent } from '../../shared/ui/page-header.component';

interface QueueBarcodeLine {
  itemId: number;
  itemCode: string;
  itemName: string;
  categoryId: number | null;
  existingBarcode: string | null;
  symbology: string;
  batchNo: string;
  expiryDate: string;
  mrp: number;
  salesRate: number;
  quantity: number;
}

@Component({
  selector: 'ofa-print-designer',
  standalone: true,
  imports: [CommonModule, FormsModule, PageHeaderComponent, ErpAutocompleteComponent],
  template: `
    <ofa-page-header
      title="Print & Barcode Format Studio"
      subtitle="Customize Sales/Purchase Bill Layouts, Choose Code-128 / EAN-13 / Code-39 / QR Symbologies &amp; Design 1-Side or 2-Side Tags With Live Preview">
    </ofa-page-header>

    <div class="ofa-card tab-bar">
      <button type="button" class="ofa-btn" [class.ofa-btn-primary]="tab() === 'bills'" (click)="tab.set('bills')">
        <i class="fa-solid fa-file-invoice"></i> Bill Print Designer (Sales / Purchase)
      </button>
      <button type="button" class="ofa-btn" [class.ofa-btn-primary]="tab() === 'barcodes'" (click)="tab.set('barcodes')">
        <i class="fa-solid fa-barcode"></i> Barcode Label &amp; 2-Side Tag Designer
      </button>
      <button type="button" class="ofa-btn" [class.ofa-btn-primary]="tab() === 'queue'" (click)="tab.set('queue')">
        <i class="fa-solid fa-tags"></i> Multi-Item Barcode Queue ({{ queueLines().length }})
      </button>
      @if (statusMsg()) {
        <span class="status-pill"><i class="fa-solid fa-circle-check"></i> {{ statusMsg() }}</span>
      }
    </div>

    <!-- ================================================================
         TAB 1: SALES & PURCHASE BILL FORMAT DESIGNER + LIVE PREVIEW
         ================================================================ -->
    @if (tab() === 'bills') {
      <div class="ofa-card preset-bar">
        <div class="preset-top">
          <div class="seg-group">
            <button type="button" class="ofa-btn" [class.ofa-btn-primary]="billPreviewKind() === 'Sales'" (click)="switchBillKind('Sales')">Sales Invoice</button>
            <button type="button" class="ofa-btn" [class.ofa-btn-primary]="billPreviewKind() === 'Purchase'" (click)="switchBillKind('Purchase')">Purchase / GRN</button>
          </div>
          <div class="preset-actions">
            <button type="button" class="ofa-btn ofa-btn-outline" (click)="newBillTemplate()">+ New Custom Format</button>
            <button type="button" class="ofa-btn ofa-btn-outline" (click)="testPrintBill()"><i class="fa-solid fa-print"></i> Test Print</button>
            <button type="button" class="ofa-btn ofa-btn-primary" (click)="saveBillTemplate()"><i class="fa-solid fa-floppy-disk"></i> Save &amp; Apply</button>
          </div>
        </div>
        <div class="preset-chips">
          @for (tpl of filteredBillTemplates(); track tpl.code) {
            <button
              type="button"
              class="chip-btn"
              [class.active]="billForm().code === tpl.code"
              (click)="selectBillTemplate(tpl)">
              <span>{{ tpl.name }}</span>
              <small>{{ tpl.paperSize }}</small>
              @if (tpl.isDefault) { <span class="def-badge">DEFAULT</span> }
            </button>
          }
        </div>
      </div>

      <div class="studio-grid">
        <div class="ofa-card controls-col">
          <h3>Layout &amp; Field Toggles</h3>
          <div class="form-grid-2">
            <label><span>Format Code</span><input [(ngModel)]="billForm().code" (ngModelChange)="bumpBill()" /></label>
            <label><span>Format Name</span><input [(ngModel)]="billForm().name" (ngModelChange)="bumpBill()" /></label>
            <label>
              <span>Paper Size</span>
              <select [(ngModel)]="billForm().paperSize" (ngModelChange)="bumpBill()">
                <option value="A4">A4 Full Sheet</option>
                <option value="A5">A5 Half Sheet</option>
                <option value="THERMAL_80">80mm Thermal POS</option>
                <option value="THERMAL_58">58mm Compact Thermal</option>
              </select>
            </label>
            <label>
              <span>Orientation</span>
              <select [(ngModel)]="billForm().orientation" (ngModelChange)="bumpBill()">
                <option value="P">Portrait</option>
                <option value="L">Landscape</option>
              </select>
            </label>
            <label>
              <span>Theme Style</span>
              <select [(ngModel)]="billForm().layoutStyle" (ngModelChange)="bumpBill()">
                <option value="CLASSIC">GST Classic</option>
                <option value="MODERN">Modern Clean</option>
                <option value="TALLY">Tally Voucher</option>
                <option value="POS">Retail Thermal POS</option>
              </select>
            </label>
            <label><span>Accent Color</span><input type="color" [(ngModel)]="billForm().accentColor" (ngModelChange)="bumpBill()" /></label>
            <label><span>Font Size (px)</span><input type="number" min="8" max="16" [(ngModel)]="billForm().fontSizePx" (ngModelChange)="bumpBill()" /></label>
            <label><span>Header Title</span><input [(ngModel)]="billCfg().headerTitle" (ngModelChange)="bumpBill()" /></label>
            <label><span>Logo Badge Text</span><input [(ngModel)]="billCfg().logoText" (ngModelChange)="bumpBill()" /></label>
            <label><span>UPI ID (for Pay QR)</span><input [(ngModel)]="billCfg().upiId" placeholder="shop&#64;okaxis" (ngModelChange)="bumpBill()" /></label>
          </div>

          <label class="full-field">
            <span>Footer Note</span>
            <input [(ngModel)]="billCfg().footerNote" (ngModelChange)="bumpBill()" />
          </label>

          <label class="chk-strong">
            <input type="checkbox" [(ngModel)]="billForm().isDefault" (ngModelChange)="bumpBill()" />
            <span>Set as Default Format for all {{ billForm().documentKind }} printouts</span>
          </label>

          <div class="toggle-sections">
            <div>
              <h4>Header &amp; Party Info</h4>
              <div class="chk-grid">
                <label><input type="checkbox" [(ngModel)]="billCfg().showLogo" (ngModelChange)="bumpBill()" /> Logo Badge</label>
                <label><input type="checkbox" [(ngModel)]="billCfg().showCompanyAddress" (ngModelChange)="bumpBill()" /> Branch / State</label>
                <label><input type="checkbox" [(ngModel)]="billCfg().showGstin" (ngModelChange)="bumpBill()" /> Company GSTIN</label>
                <label><input type="checkbox" [(ngModel)]="billCfg().showCustomerGstin" (ngModelChange)="bumpBill()" /> Party GSTIN</label>
                <label><input type="checkbox" [(ngModel)]="billCfg().showCustomerAddress" (ngModelChange)="bumpBill()" /> Party Address</label>
                <label><input type="checkbox" [(ngModel)]="billCfg().showCustomerPhone" (ngModelChange)="bumpBill()" /> Party Phone</label>
              </div>
            </div>

            <div>
              <h4>Line Item Columns</h4>
              <div class="chk-grid">
                <label><input type="checkbox" [(ngModel)]="billCfg().showItemCode" (ngModelChange)="bumpBill()" /> Item Code</label>
                <label><input type="checkbox" [(ngModel)]="billCfg().showHsn" (ngModelChange)="bumpBill()" /> HSN Code</label>
                <label><input type="checkbox" [(ngModel)]="billCfg().showBatchNo" (ngModelChange)="bumpBill()" /> Batch #</label>
                <label><input type="checkbox" [(ngModel)]="billCfg().showExpiry" (ngModelChange)="bumpBill()" /> Expiry Date</label>
                <label><input type="checkbox" [(ngModel)]="billCfg().showMrp" (ngModelChange)="bumpBill()" /> MRP</label>
                <label><input type="checkbox" [(ngModel)]="billCfg().showFreeQty" (ngModelChange)="bumpBill()" /> Free Qty</label>
                <label><input type="checkbox" [(ngModel)]="billCfg().showDiscount" (ngModelChange)="bumpBill()" /> Discount Col</label>
                <label><input type="checkbox" [(ngModel)]="billCfg().showTaxable" (ngModelChange)="bumpBill()" /> Taxable Col</label>
                <label><input type="checkbox" [(ngModel)]="billCfg().showTaxSplit" (ngModelChange)="bumpBill()" /> CGST / SGST Split</label>
                <label><input type="checkbox" [(ngModel)]="billCfg().showCess" (ngModelChange)="bumpBill()" /> Additional Cess</label>
                <label><input type="checkbox" [(ngModel)]="billCfg().showCigCess" (ngModelChange)="bumpBill()" /> Cigarette Cess</label>
              </div>
            </div>

            <div>
              <h4>Totals, UPI QR &amp; Footer</h4>
              <div class="chk-grid">
                <label><input type="checkbox" [(ngModel)]="billCfg().showAmountInWords" (ngModelChange)="bumpBill()" /> Amount in Words</label>
                <label><input type="checkbox" [(ngModel)]="billCfg().showBankDetails" (ngModelChange)="bumpBill()" /> Bank Details</label>
                <label><input type="checkbox" [(ngModel)]="billCfg().showUpiQr" (ngModelChange)="bumpBill()" /> Instant UPI QR</label>
                <label><input type="checkbox" [(ngModel)]="billCfg().showTerms" (ngModelChange)="bumpBill()" /> Terms &amp; Conditions</label>
                <label><input type="checkbox" [(ngModel)]="billCfg().showDeclaration" (ngModelChange)="bumpBill()" /> Legal Declaration</label>
                <label><input type="checkbox" [(ngModel)]="billCfg().showSignature" (ngModelChange)="bumpBill()" /> Authorised Signature</label>
              </div>
            </div>
          </div>

          <div class="assign-box">
            <h4>Assign Print Format per Bill Type</h4>
            <div class="assign-row">
              <select [(ngModel)]="assignDocTypeId">
                <option [ngValue]="0">Select Bill Type...</option>
                @for (dt of docTypes(); track dt['id']) {
                  <option [ngValue]="dt['id']">{{ dt['name'] }} ({{ dt['printFormatCode'] || 'Default' }})</option>
                }
              </select>
              <button type="button" class="ofa-btn ofa-btn-outline" (click)="assignCurrentFormatToDocType()">Link {{ billForm().code }}</button>
            </div>
          </div>
        </div>

        <div class="ofa-card preview-col">
          <div class="preview-hdr">
            <h3>Live Bill Print Preview ({{ billForm().paperSize }})</h3>
            <small>Updates instantly as you toggle fields</small>
          </div>
          <div class="iframe-stage" [class.thermal]="billForm().paperSize.startsWith('THERMAL')">
            <iframe class="preview-frame" [srcdoc]="billPreviewHtml()"></iframe>
          </div>
        </div>
      </div>
    }

    <!-- ================================================================
         TAB 2: BARCODE LABEL & 2-SIDE HANG TAG DESIGNER
         ================================================================ -->
    @if (tab() === 'barcodes') {
      <div class="ofa-card preset-bar">
        <div class="preset-top">
          <h3>One-Side Stickers, Two-Side Fold Tags &amp; Symbology Presets</h3>
          <div class="preset-actions">
            <button type="button" class="ofa-btn ofa-btn-outline" (click)="newBarcodeTemplate()">+ New Barcode Preset</button>
            <button type="button" class="ofa-btn ofa-btn-outline" (click)="testPrintBarcode()"><i class="fa-solid fa-print"></i> Test Print Stickers</button>
            <button type="button" class="ofa-btn ofa-btn-primary" (click)="saveBarcodeTemplate()"><i class="fa-solid fa-floppy-disk"></i> Save Barcode Template</button>
          </div>
        </div>
        <div class="preset-chips">
          @for (bt of barcodeTemplates(); track bt.code) {
            <button type="button" class="chip-btn" [class.active]="bcForm().code === bt.code" (click)="selectBarcodeTemplate(bt)">
              <span>{{ bt.name }}</span>
              <small>{{ bt.symbology }}</small>
              @if (bt.isDefault) { <span class="def-badge">DEFAULT</span> }
            </button>
          }
        </div>
      </div>

      <div class="studio-grid">
        <div class="ofa-card controls-col">
          <h3>Symbology, Dimensions &amp; Side Layout</h3>
          <div class="form-grid-2">
            <label><span>Template Code</span><input [(ngModel)]="bcForm().code" (ngModelChange)="bumpBc()" /></label>
            <label><span>Template Name</span><input [(ngModel)]="bcForm().name" (ngModelChange)="bumpBc()" /></label>
            <label>
              <span>Barcode Symbology</span>
              <select [(ngModel)]="bcForm().symbology" (ngModelChange)="bumpBc()">
                <option value="CODE128">Code-128 (Universal SKU / Batch)</option>
                <option value="EAN13">EAN-13 (Supermarket 13-Digit)</option>
                <option value="CODE39">Code-39 (Industrial / Warehouse)</option>
                <option value="QR">QR Code (2D Matrix + Batch/MRP)</option>
                <option value="CODE128+QR">Dual Code-128 + QR Sticker</option>
              </select>
            </label>
            <label>
              <span>Sticker Print Side Mode</span>
              <select [(ngModel)]="bcCfg().printMode" (ngModelChange)="bumpBc()">
                <option value="ONE_SIDE">One-Side Adhesive Sticker</option>
                <option value="TWO_SIDE_FOLD_V">Two-Side Vertical Fold (Apparel Hang Tag)</option>
                <option value="TWO_SIDE_FOLD_H">Two-Side Horizontal Butterfly Fold (Jewellery)</option>
                <option value="TWO_SIDE_DUPLEX">Two-Side Duplex Sheet (Front + Mirrored Back)</option>
              </select>
            </label>
            <label><span>Labels Per Row</span><input type="number" min="1" max="6" [(ngModel)]="bcForm().labelsPerRow" (ngModelChange)="bumpBc()" /></label>
            <label><span>Tag Width (mm)</span><input type="number" min="15" max="200" [(ngModel)]="bcForm().widthMm" (ngModelChange)="bumpBc()" /></label>
            <label><span>Tag Height (mm)</span><input type="number" min="10" max="200" [(ngModel)]="bcForm().heightMm" (ngModelChange)="bumpBc()" /></label>
            <label><span>Bar Height (mm)</span><input type="number" min="4" max="20" [(ngModel)]="bcCfg().barcodeHeightMm" (ngModelChange)="bumpBc()" /></label>
            <label><span>Font Scale</span><input type="number" step="0.1" min="0.7" max="1.6" [(ngModel)]="bcCfg().fontScale" (ngModelChange)="bumpBc()" /></label>
            <label class="chk-strong" style="margin-top:1.2rem;">
              <input type="checkbox" [(ngModel)]="bcCfg().showBorder" (ngModelChange)="bumpBc()" />
              <span>Show Cut Border</span>
            </label>
          </div>

          <label class="chk-strong">
            <input type="checkbox" [(ngModel)]="bcForm().isDefault" (ngModelChange)="bumpBc()" />
            <span>Set as Default Barcode Template</span>
          </label>

          <div class="faces-grid">
            <div class="face-box">
              <h4>Side 1 (Front Face)</h4>
              <div class="chk-col">
                <label><input type="checkbox" [(ngModel)]="bcCfg().side1.showCompany" (ngModelChange)="bumpBc()" /> Company / Brand</label>
                <label><input type="checkbox" [(ngModel)]="bcCfg().side1.showItemName" (ngModelChange)="bumpBc()" /> Item Name</label>
                <label><input type="checkbox" [(ngModel)]="bcCfg().side1.showItemCode" (ngModelChange)="bumpBc()" /> Item Code / SKU</label>
                <label><input type="checkbox" [(ngModel)]="bcCfg().side1.showBarcode" (ngModelChange)="bumpBc()" /> Linear Barcode SVG</label>
                <label><input type="checkbox" [(ngModel)]="bcCfg().side1.showQr" (ngModelChange)="bumpBc()" /> QR Matrix SVG</label>
                <label><input type="checkbox" [(ngModel)]="bcCfg().side1.showMrp" (ngModelChange)="bumpBc()" /> MRP</label>
                <label><input type="checkbox" [(ngModel)]="bcCfg().side1.showSalesRate" (ngModelChange)="bumpBc()" /> Sale Price</label>
                <label><input type="checkbox" [(ngModel)]="bcCfg().side1.showBatch" (ngModelChange)="bumpBc()" /> Batch #</label>
                <label><input type="checkbox" [(ngModel)]="bcCfg().side1.showExpiry" (ngModelChange)="bumpBc()" /> Expiry Date</label>
                <label><input type="checkbox" [(ngModel)]="bcCfg().side1.showVariant" (ngModelChange)="bumpBc()" /> Size / Colour / Design</label>
                <input [(ngModel)]="bcCfg().side1.customText" placeholder="Side 1 footer note..." (ngModelChange)="bumpBc()" />
              </div>
            </div>

            @if (bcCfg().printMode !== 'ONE_SIDE') {
              <div class="face-box side2">
                <h4>Side 2 (Back / Folded Face)</h4>
                <div class="chk-col">
                  <label><input type="checkbox" [(ngModel)]="bcCfg().side2.showCompany" (ngModelChange)="bumpBc()" /> Company / Brand</label>
                  <label><input type="checkbox" [(ngModel)]="bcCfg().side2.showItemName" (ngModelChange)="bumpBc()" /> Item Name</label>
                  <label><input type="checkbox" [(ngModel)]="bcCfg().side2.showItemCode" (ngModelChange)="bumpBc()" /> Item Code / SKU</label>
                  <label><input type="checkbox" [(ngModel)]="bcCfg().side2.showBarcode" (ngModelChange)="bumpBc()" /> Linear Barcode SVG</label>
                  <label><input type="checkbox" [(ngModel)]="bcCfg().side2.showQr" (ngModelChange)="bumpBc()" /> QR Matrix SVG</label>
                  <label><input type="checkbox" [(ngModel)]="bcCfg().side2.showMrp" (ngModelChange)="bumpBc()" /> MRP</label>
                  <label><input type="checkbox" [(ngModel)]="bcCfg().side2.showSalesRate" (ngModelChange)="bumpBc()" /> Sale Price</label>
                  <label><input type="checkbox" [(ngModel)]="bcCfg().side2.showBatch" (ngModelChange)="bumpBc()" /> Batch #</label>
                  <label><input type="checkbox" [(ngModel)]="bcCfg().side2.showExpiry" (ngModelChange)="bumpBc()" /> Expiry Date</label>
                  <label><input type="checkbox" [(ngModel)]="bcCfg().side2.showVariant" (ngModelChange)="bumpBc()" /> Size / Colour / Design</label>
                  <input [(ngModel)]="bcCfg().side2.customText" placeholder="Care / Exchange note..." (ngModelChange)="bumpBc()" />
                </div>
              </div>
            }
          </div>

          <div class="assign-box">
            <h4>Different Code Symbology &amp; Prefix per Category / Type</h4>
            <div class="seq-form">
              <select [(ngModel)]="seqForm.categoryId">
                <option [ngValue]="null">All Categories (Branch Default)</option>
                @for (c of cache.categories(); track c['id']) {
                  <option [ngValue]="c['id']">{{ c['name'] }}</option>
                }
              </select>
              <input [(ngModel)]="seqForm.prefix" placeholder="Prefix (e.g. GRM or 89012)" />
              <select [(ngModel)]="seqForm.symbology">
                <option value="CODE128">CODE128</option>
                <option value="EAN13">EAN13 (13-Digit)</option>
                <option value="CODE39">CODE39</option>
                <option value="QR">QR</option>
                <option value="CODE128+QR">CODE128+QR</option>
              </select>
              <button type="button" class="ofa-btn ofa-btn-primary" (click)="saveSequenceRule()">Add Rule</button>
            </div>
            <table class="erp-table">
              <thead><tr><th>Category</th><th>Prefix</th><th>Symbology</th><th class="num">Last #</th></tr></thead>
              <tbody>
                @for (s of sequences(); track s['id']) {
                  <tr>
                    <td>{{ categoryName(s['categoryId']) }}</td>
                    <td><strong>{{ s['prefix'] }}</strong></td>
                    <td><span class="ofa-badge">{{ s['symbology'] || 'CODE128' }}</span></td>
                    <td class="num">{{ s['lastIssuedNumber'] }}</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </div>

        <div class="ofa-card preview-col">
          <div class="preview-hdr">
            <h3>Live Barcode Preview ({{ bcCfg().printMode }})</h3>
            <small>Sample items rendered with real vector {{ bcForm().symbology }} SVG</small>
          </div>
          <div class="iframe-stage">
            <iframe class="preview-frame" [srcdoc]="barcodePreviewHtml()"></iframe>
          </div>
        </div>
      </div>
    }

    <!-- ================================================================
         TAB 3: MULTI-ITEM BARCODE PRINT QUEUE
         ================================================================ -->
    @if (tab() === 'queue') {
      <div class="studio-grid">
        <div class="ofa-card controls-col">
          <h3>Multi-Item Barcode Print Queue</h3>
          <div class="queue-add-row">
            <ofa-erp-autocomplete
              [(ngModel)]="queuePickItemId"
              [items]="cache.items()"
              remoteEndpoint="masters/items"
              subKey="salesRate"
              subPrefix="₹"
              placeholder="Search item by code, barcode, name..."
              style="flex:1;"></ofa-erp-autocomplete>
            <input type="number" min="1" max="200" [(ngModel)]="queuePickQty" style="width:85px;" placeholder="Qty" />
            <button type="button" class="ofa-btn ofa-btn-primary" (click)="addItemToQueue()">+ Add</button>
          </div>

          <div class="queue-template-row">
            <label>
              <span>Print With Template:</span>
              <select [(ngModel)]="queueTemplateCode">
                @for (bt of barcodeTemplates(); track bt.code) {
                  <option [value]="bt.code">{{ bt.name }} ({{ bt.symbology }})</option>
                }
              </select>
            </label>
            <button type="button" class="ofa-btn ofa-btn-primary" [disabled]="queueLines().length === 0" (click)="generateAndPrintQueue()">
              <i class="fa-solid fa-print"></i> Generate Batch &amp; Print All
            </button>
          </div>

          <table class="erp-table">
            <thead>
              <tr><th>Item</th><th>Symbology</th><th>Batch</th><th class="num">MRP</th><th class="num">Rate</th><th class="num">Copies</th><th></th></tr>
            </thead>
            <tbody>
              @for (q of queueLines(); track $index) {
                <tr>
                  <td><strong>{{ q.itemName }}</strong><br><small>{{ q.existingBarcode || 'Auto Generate' }}</small></td>
                  <td>
                    <select [(ngModel)]="q.symbology">
                      <option value="CODE128">CODE128</option>
                      <option value="EAN13">EAN13</option>
                      <option value="CODE39">CODE39</option>
                      <option value="QR">QR</option>
                      <option value="CODE128+QR">CODE128+QR</option>
                    </select>
                  </td>
                  <td><input [(ngModel)]="q.batchNo" style="width:75px;" placeholder="Batch" /></td>
                  <td class="num"><input type="number" [(ngModel)]="q.mrp" style="width:70px;" /></td>
                  <td class="num"><input type="number" [(ngModel)]="q.salesRate" style="width:70px;" /></td>
                  <td class="num"><input type="number" min="1" max="200" [(ngModel)]="q.quantity" style="width:65px;" /></td>
                  <td><button type="button" class="ofa-btn ofa-btn-outline" (click)="removeQueueLine($index)">×</button></td>
                </tr>
              }
              @if (queueLines().length === 0) {
                <tr><td colspan="7" style="text-align:center;color:var(--ofa-muted);padding:1rem;">Add items above to queue multiple barcode labels.</td></tr>
              }
            </tbody>
          </table>
        </div>

        <div class="ofa-card preview-col">
          <div class="preview-hdr">
            <h3>Live Queue Sticker Sheet Preview</h3>
            <small>{{ totalQueueStickers() }} total stickers</small>
          </div>
          <div class="iframe-stage">
            <iframe class="preview-frame" [srcdoc]="queuePreviewHtml()"></iframe>
          </div>
        </div>
      </div>
    }
  `,
  styles: [`
    .tab-bar { display: flex; gap: 0.6rem; flex-wrap: wrap; align-items: center; margin-bottom: 1rem; }
    .status-pill { margin-left: auto; background: #dcfce7; color: #166534; padding: 0.3rem 0.7rem; border-radius: 999px; font-size: 0.82rem; font-weight: 600; }
    .preset-bar { margin-bottom: 1rem; }
    .preset-top { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 0.75rem; margin-bottom: 0.7rem; }
    .preset-top h3 { margin: 0; font-size: 1rem; }
    .seg-group, .preset-actions { display: flex; gap: 0.5rem; flex-wrap: wrap; }
    .preset-chips { display: flex; gap: 0.5rem; flex-wrap: wrap; }
    .chip-btn { display: inline-flex; align-items: center; gap: 0.45rem; padding: 0.42rem 0.75rem; border: 1px solid var(--ofa-border); border-radius: 8px; background: var(--ofa-surface); cursor: pointer; font-size: 0.84rem; color: inherit; }
    .chip-btn.active { border-color: var(--ofa-primary); background: rgba(37, 99, 235, 0.1); font-weight: 600; }
    .chip-btn small { color: var(--ofa-muted); font-size: 0.72rem; }
    .def-badge { background: #16a34a; color: #fff; font-size: 0.65rem; padding: 0.1rem 0.35rem; border-radius: 999px; font-weight: 700; }
    .studio-grid { display: grid; grid-template-columns: minmax(360px, 1.05fr) minmax(360px, 1fr); gap: 1rem; align-items: start; }
    @media (max-width: 1050px) { .studio-grid { grid-template-columns: 1fr; } }
    .controls-col h3, .preview-col h3 { margin-top: 0; }
    .form-grid-2 { display: grid; grid-template-columns: repeat(auto-fit, minmax(170px, 1fr)); gap: 0.6rem; margin-bottom: 0.7rem; }
    .form-grid-2 label, .full-field, .queue-template-row label { display: flex; flex-direction: column; gap: 0.25rem; font-size: 0.8rem; color: var(--ofa-muted); }
    .full-field { margin-bottom: 0.7rem; }
    input, select { padding: 0.38rem 0.55rem; border: 1px solid var(--ofa-border); border-radius: var(--ofa-radius); background: var(--ofa-surface); color: inherit; }
    input[type="color"] { padding: 0.12rem; height: 34px; width: 100%; }
    .chk-strong { display: inline-flex; align-items: center; gap: 0.45rem; font-size: 0.85rem; font-weight: 600; margin-bottom: 0.75rem; cursor: pointer; }
    .toggle-sections h4, .face-box h4, .assign-box h4 { margin: 0.65rem 0 0.4rem; font-size: 0.84rem; color: var(--ofa-primary); }
    .chk-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 0.35rem; font-size: 0.82rem; }
    .chk-grid label, .chk-col label { display: inline-flex; align-items: center; gap: 0.35rem; cursor: pointer; }
    .faces-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(210px, 1fr)); gap: 0.75rem; margin-top: 0.5rem; }
    .face-box { border: 1px solid var(--ofa-border); border-radius: 8px; padding: 0.6rem; }
    .face-box.side2 { border-style: dashed; background: rgba(37, 99, 235, 0.03); }
    .chk-col { display: flex; flex-direction: column; gap: 0.32rem; font-size: 0.82rem; }
    .assign-box { margin-top: 0.85rem; border-top: 1px solid var(--ofa-border); padding-top: 0.6rem; }
    .assign-row, .seq-form, .queue-add-row, .queue-template-row { display: flex; gap: 0.5rem; flex-wrap: wrap; align-items: flex-end; margin-bottom: 0.6rem; }
    .preview-hdr { display: flex; justify-content: space-between; align-items: baseline; margin-bottom: 0.6rem; }
    .iframe-stage { background: #e2e8f0; padding: 0.75rem; border-radius: 8px; display: flex; justify-content: center; }
    .iframe-stage.thermal .preview-frame { max-width: 340px; }
    .preview-frame { width: 100%; height: 640px; border: 1px solid #cbd5e1; border-radius: 6px; background: #fff; }
    .erp-table { width: 100%; border-collapse: collapse; margin-top: 0.4rem; font-size: 0.84rem; }
    .erp-table th, .erp-table td { padding: 0.4rem 0.5rem; border-bottom: 1px solid var(--ofa-border); text-align: left; }
    .erp-table th.num, .erp-table td.num { text-align: right; }
  `]
})
export class PrintDesignerComponent implements OnInit {
  private readonly api = inject(OfaApiService);
  private readonly context = inject(WorkContextStore);
  private readonly printSvc = inject(InvoicePrintService);
  private readonly sanitizer = inject(DomSanitizer);
  readonly cache = inject(MasterCacheStore);

  readonly tab = signal<'bills' | 'barcodes' | 'queue'>('bills');
  readonly statusMsg = signal('');

  readonly printTemplates = signal<PrintTemplateRecord[]>([]);
  readonly docTypes = signal<Record<string, any>[]>([]);
  readonly billPreviewKind = signal<'Sales' | 'Purchase'>('Sales');
  readonly billForm = signal<PrintTemplateRecord>({
    code: 'CUSTOM-A4',
    name: 'Custom Invoice Layout',
    documentKind: 'Sales',
    paperSize: 'A4',
    orientation: 'P',
    layoutStyle: 'CLASSIC',
    accentColor: '#1e293b',
    fontSizePx: 12,
    layoutConfigJson: JSON.stringify(DEFAULT_BILL_CONFIG),
    isDefault: false,
    isActive: true
  });
  readonly billCfg = signal<BillPrintLayoutConfig>({ ...DEFAULT_BILL_CONFIG });
  private readonly billTick = signal(0);
  assignDocTypeId = 0;

  readonly barcodeTemplates = signal<BarcodeTemplateRecord[]>([]);
  readonly sequences = signal<Record<string, any>[]>([]);
  readonly bcForm = signal<BarcodeTemplateRecord>({
    code: 'STD-3UP-C128',
    name: 'Standard 3-Up Code-128',
    symbology: 'CODE128',
    labelsPerRow: 3,
    widthMm: 38,
    heightMm: 25,
    layoutConfigJson: JSON.stringify(DEFAULT_BARCODE_CONFIG),
    isDefault: true
  });
  readonly bcCfg = signal<BarcodeLayoutConfig>({
    ...DEFAULT_BARCODE_CONFIG,
    side1: { ...DEFAULT_BARCODE_CONFIG.side1 },
    side2: { ...DEFAULT_BARCODE_CONFIG.side2 }
  });
  private readonly bcTick = signal(0);
  seqForm = { categoryId: null as number | null, prefix: 'OFA', symbology: 'CODE128', zeroPadding: 6 };

  readonly queueLines = signal<QueueBarcodeLine[]>([]);
  queuePickItemId = 0;
  queuePickQty = 2;
  queueTemplateCode = 'STD-3UP-C128';

  readonly filteredBillTemplates = computed(() =>
    this.printTemplates().filter(t => t.documentKind === this.billPreviewKind() || t.documentKind === 'All')
  );

  readonly billPreviewHtml = computed<SafeHtml>(() => {
    this.billTick();
    const tpl: PrintTemplateRecord = {
      ...this.billForm(),
      layoutConfigJson: JSON.stringify(this.billCfg())
    };
    const branchName = this.context.activeBranch().name || 'Head Office';
    if (this.billPreviewKind() === 'Purchase') {
      const samplePur: PrintablePurchase = {
        id: 1,
        branchName,
        branchStateCode: '32',
        branchGstin: '32AABCU9603R1ZM',
        companyName: 'OFA Enterprise Pvt Ltd',
        currencySymbol: '₹',
        companyTerms: 'Checked & received in good condition.',
        companyDeclaration: 'Purchase verified against physical stock.',
        documentTypeName: 'Purchase Invoice / GRN',
        isReturn: false,
        billNumber: 'PUR/26-27/00148',
        supplierInvoiceNo: 'SUP-INV-9921',
        billDate: '2026-12-28',
        supplierName: 'Malabar Wholesale Traders',
        supplierStateCode: '32',
        supplierGstin: '32AAACM4421E1Z5',
        supplierPhone: '9847012345',
        supplierAddress: 'MG Road, Ernakulam, Kerala',
        godownName: 'Main Store',
        paymentMode: 'Credit',
        taxableTotal: 14500,
        cgstTotal: 1305,
        sgstTotal: 1305,
        igstTotal: 0,
        cessTotal: 145,
        cigaretteCessTotal: 0,
        otherCharges: 250,
        roundOff: 0,
        grandTotal: 17505,
        narration: 'Sample live purchase invoice preview',
        lines: [
          {
            itemCode: 'SKU-101', itemName: 'Premium Linen Shirt (L / Blue)', hsnCode: '6205',
            batchNo: 'B-2612', expiryDate: '2028-12-31', quantity: 10, freeQuantity: 1,
            purchaseRate: 950, discountAmount: 500, landingCostPerUnit: 963.64, mrp: 1699, salesRate: 1499,
            taxableValue: 9000, gstPercent: 18, cgstAmount: 810, sgstAmount: 810, igstAmount: 0,
            additionalCessAmount: 90, cigaretteCessAmount: 0, lineTotal: 10710
          },
          {
            itemCode: 'SKU-204', itemName: 'Cotton Chino Trousers (32 / Olive)', hsnCode: '6203',
            batchNo: 'B-2614', expiryDate: null, quantity: 5, freeQuantity: 0,
            purchaseRate: 1100, discountAmount: 0, landingCostPerUnit: 1309, mrp: 1999, salesRate: 1799,
            taxableValue: 5500, gstPercent: 18, cgstAmount: 495, sgstAmount: 495, igstAmount: 0,
            additionalCessAmount: 55, cigaretteCessAmount: 0, lineTotal: 6545
          }
        ]
      };
      return this.sanitizer.bypassSecurityTrustHtml(
        this.printSvc.buildInvoiceHtml(samplePur, { kind: 'Purchase', mode: 'INVOICE', template: tpl, embedPreview: true })
      );
    }

    const sampleSales: PrintableInvoice = {
      id: 1,
      branchName,
      branchStateCode: '32',
      branchGstin: '32AABCU9603R1ZM',
      companyName: 'OFA Enterprise Pvt Ltd',
      currencySymbol: '₹',
      companyTerms: 'Goods once sold will be exchanged within 7 days.',
      companyDeclaration: 'Certified that particulars are true and correct.',
      bankName: 'HDFC Bank Ltd',
      bankAccountNo: '50200044112233',
      bankIfscCode: 'HDFC0000412',
      documentTypeName: 'Tax Invoice',
      isReturn: false,
      invoiceNumber: 'INV/26-27/01042',
      invoiceDate: '2026-12-28',
      customerName: 'Apex Retail & Co.',
      customerStateCode: '32',
      customerGstin: '32AAACR5512D1ZK',
      customerPhone: '9895012345',
      customerAddress: 'Bypass Junction, Kozhikode, Kerala',
      godownName: 'Main Showroom',
      paymentMode: 'UPI + Cash',
      taxableTotal: 4250,
      cgstTotal: 382.5,
      sgstTotal: 382.5,
      igstTotal: 0,
      cessTotal: 42.5,
      cigaretteCessTotal: 0,
      otherCharges: 0,
      roundOff: -0.5,
      grandTotal: 5057,
      narration: 'Sample live invoice preview',
      lines: [
        {
          itemCode: 'SKU-101', itemName: 'Premium Linen Shirt (L / Blue)', hsnCode: '6205',
          batchNo: 'B-2612', quantity: 2, freeQuantity: 0, unitPrice: 1499, discountAmount: 198,
          taxableValue: 2800, gstPercent: 18, cgstAmount: 252, sgstAmount: 252, igstAmount: 0,
          additionalCessAmount: 28, cigaretteCessAmount: 0, lineTotal: 3332
        },
        {
          itemCode: 'SKU-204', itemName: 'Classic Belt Genuine Leather', hsnCode: '4203',
          batchNo: 'B-9901', quantity: 1, freeQuantity: 1, unitPrice: 1450, discountAmount: 0,
          taxableValue: 1450, gstPercent: 18, cgstAmount: 130.5, sgstAmount: 130.5, igstAmount: 0,
          additionalCessAmount: 14.5, cigaretteCessAmount: 0, lineTotal: 1725
        }
      ]
    };
    return this.sanitizer.bypassSecurityTrustHtml(
      this.printSvc.buildInvoiceHtml(sampleSales, { kind: 'Sales', mode: 'INVOICE', template: tpl, embedPreview: true })
    );
  });

  readonly barcodePreviewHtml = computed<SafeHtml>(() => {
    this.bcTick();
    const tpl: BarcodeTemplateRecord = {
      ...this.bcForm(),
      layoutConfigJson: JSON.stringify(this.bcCfg())
    };
    const sampleBatch: PrintableBarcodeBatch = {
      batchNumber: 'PREVIEW-01',
      totalLabels: 6,
      items: [
        {
          itemCode: 'SKU-101',
          itemName: 'Premium Linen Shirt',
          barcodeValue: tpl.symbology === 'EAN13' ? '8901200001017' : 'GRM000101',
          symbology: tpl.symbology,
          batchNo: 'B-2612',
          expiryDate: '2028-12',
          mrp: 1699,
          salesRate: 1499,
          variantText: 'Size L · Royal Blue',
          quantity: 3
        },
        {
          itemCode: 'SKU-204',
          itemName: 'Leather Dress Belt',
          barcodeValue: tpl.symbology === 'EAN13' ? '8901200002045' : 'ACC000204',
          symbology: tpl.symbology,
          batchNo: 'B-9901',
          expiryDate: null,
          mrp: 1499,
          salesRate: 1299,
          variantText: 'Size 34 · Espresso',
          quantity: 3
        }
      ]
    };
    return this.sanitizer.bypassSecurityTrustHtml(
      this.printSvc.buildBarcodeSheetHtml(sampleBatch, {
        companyName: this.context.activeBranch().name || 'OFA Retail',
        template: tpl,
        embedPreview: true
      })
    );
  });

  readonly totalQueueStickers = computed(() =>
    this.queueLines().reduce((acc, l) => acc + Math.max(0, l.quantity), 0)
  );

  readonly queuePreviewHtml = computed<SafeHtml>(() => {
    const tpl = this.barcodeTemplates().find(t => t.code === this.queueTemplateCode) ?? this.bcForm();
    const lines = this.queueLines();
    const batch: PrintableBarcodeBatch = {
      batchNumber: 'QUEUE-PREVIEW',
      totalLabels: this.totalQueueStickers(),
      items: lines.length > 0 ? lines.map(l => ({
        itemCode: l.itemCode,
        itemName: l.itemName,
        barcodeValue: l.existingBarcode || (l.symbology === 'EAN13' ? '8901200000011' : `OFA${String(l.itemId).padStart(6, '0')}`),
        symbology: l.symbology,
        batchNo: l.batchNo || null,
        expiryDate: l.expiryDate || null,
        mrp: l.mrp,
        salesRate: l.salesRate,
        quantity: l.quantity
      })) : [{
        itemCode: 'SAMPLE', itemName: 'Sample Queued Label', barcodeValue: 'OFA000001',
        symbology: tpl.symbology, mrp: 499, salesRate: 399, quantity: 3
      }]
    };
    return this.sanitizer.bypassSecurityTrustHtml(
      this.printSvc.buildBarcodeSheetHtml(batch, {
        companyName: this.context.activeBranch().name || 'OFA Retail',
        template: tpl,
        embedPreview: true
      })
    );
  });

  ngOnInit(): void {
    this.loadAll();
  }

  loadAll(): void {
    this.api.getPrintFormats().subscribe(res => {
      if (res.success && res.data) {
        const list = res.data as unknown as PrintTemplateRecord[];
        this.printTemplates.set(list);
        const first = list.find(t => t.documentKind === this.billPreviewKind() && t.isDefault)
          ?? list.find(t => t.documentKind === this.billPreviewKind())
          ?? list[0];
        if (first) this.selectBillTemplate(first);
      }
    });

    this.api.getBarcodeTemplates().subscribe(res => {
      if (res.success && res.data) {
        const list = res.data as unknown as BarcodeTemplateRecord[];
        this.barcodeTemplates.set(list);
        const def = list.find(t => t.isDefault) ?? list[0];
        if (def) {
          this.selectBarcodeTemplate(def);
          this.queueTemplateCode = def.code;
        }
      }
    });

    this.api.getBarcodeSequences().subscribe(res => {
      if (res.success && res.data) this.sequences.set(res.data);
    });

    this.api.getDocumentTypes(this.context.branchId()).subscribe(res => {
      if (res.success && res.data) this.docTypes.set(res.data as Record<string, any>[]);
    });
  }

  switchBillKind(kind: 'Sales' | 'Purchase'): void {
    this.billPreviewKind.set(kind);
    const match = this.printTemplates().find(t => t.documentKind === kind && t.isDefault)
      ?? this.printTemplates().find(t => t.documentKind === kind);
    if (match) this.selectBillTemplate(match);
    else {
      this.billForm.update(f => ({ ...f, documentKind: kind }));
      this.bumpBill();
    }
  }

  selectBillTemplate(tpl: PrintTemplateRecord): void {
    this.billForm.set({ ...tpl });
    this.billCfg.set(this.printSvc.parseBillConfig(tpl.layoutConfigJson));
    this.bumpBill();
  }

  newBillTemplate(): void {
    const kind = this.billPreviewKind();
    this.billForm.set({
      code: `${kind.toUpperCase()}-CUSTOM-${Date.now().toString().slice(-4)}`,
      name: `Custom ${kind} Format`,
      documentKind: kind,
      paperSize: 'A4',
      orientation: 'P',
      layoutStyle: 'MODERN',
      accentColor: '#2563eb',
      fontSizePx: 12,
      layoutConfigJson: JSON.stringify(this.billCfg()),
      isDefault: false,
      isActive: true
    });
    this.bumpBill();
  }

  saveBillTemplate(): void {
    const payload = {
      ...this.billForm(),
      branchId: this.context.branchId(),
      layoutConfigJson: JSON.stringify(this.billCfg())
    };
    this.api.upsertPrintFormat(payload).subscribe(res => {
      if (res.success) {
        this.flash(`Saved print format "${payload.name}"`);
        this.loadAll();
      }
    });
  }

  testPrintBill(): void {
    const tpl: PrintTemplateRecord = { ...this.billForm(), layoutConfigJson: JSON.stringify(this.billCfg()) };
    const win = window.open('', '_blank', 'width=960,height=760');
    if (!win) return;
    const rawHtml = (this.billPreviewHtml() as any).changingThisBreaksApplicationSecurity as string;
    win.document.open();
    win.document.write(rawHtml + '<script>window.onload=function(){window.print();};</script>');
    win.document.close();
  }

  assignCurrentFormatToDocType(): void {
    const dt = this.docTypes().find(d => Number(d['id']) === Number(this.assignDocTypeId));
    if (!dt) return;
    const payload = { ...dt, printFormatCode: this.billForm().code };
    this.api.upsertDocumentType(payload).subscribe(res => {
      if (res.success) {
        this.flash(`Linked "${this.billForm().code}" to ${dt['name']}`);
        this.loadAll();
      }
    });
  }

  selectBarcodeTemplate(bt: BarcodeTemplateRecord): void {
    this.bcForm.set({ ...bt });
    this.bcCfg.set(this.printSvc.parseBarcodeConfig(bt.layoutConfigJson));
    this.bumpBc();
  }

  newBarcodeTemplate(): void {
    this.bcForm.set({
      code: `TAG-${Date.now().toString().slice(-4)}`,
      name: 'Custom Barcode Tag',
      symbology: 'CODE128',
      labelsPerRow: 2,
      widthMm: 50,
      heightMm: 25,
      layoutConfigJson: JSON.stringify(this.bcCfg()),
      isDefault: false
    });
    this.bumpBc();
  }

  saveBarcodeTemplate(): void {
    const payload = { ...this.bcForm(), layoutConfigJson: JSON.stringify(this.bcCfg()) };
    this.api.upsertBarcodeTemplate(payload).subscribe(res => {
      if (res.success) {
        this.flash(`Saved barcode template "${payload.name}"`);
        this.loadAll();
      }
    });
  }

  testPrintBarcode(): void {
    const win = window.open('', '_blank', 'width=920,height=720');
    if (!win) return;
    const rawHtml = (this.barcodePreviewHtml() as any).changingThisBreaksApplicationSecurity as string;
    win.document.open();
    win.document.write(rawHtml + '<script>window.onload=function(){window.print();};</script>');
    win.document.close();
  }

  saveSequenceRule(): void {
    this.api.upsertBarcodeSequence({
      branchId: this.context.branchId(),
      categoryId: this.seqForm.categoryId,
      prefix: this.seqForm.prefix,
      symbology: this.seqForm.symbology,
      zeroPadding: this.seqForm.zeroPadding
    }).subscribe(res => {
      if (res.success) {
        this.flash(`Saved ${this.seqForm.symbology} rule (${this.seqForm.prefix})`);
        this.api.getBarcodeSequences().subscribe(r => { if (r.success && r.data) this.sequences.set(r.data); });
      }
    });
  }

  addItemToQueue(): void {
    const item = this.cache.items().find(i => Number(i['id']) === Number(this.queuePickItemId));
    if (!item) return;
    const catSeq = this.sequences().find(s => Number(s['categoryId']) === Number(item['categoryId']));
    const sym = String(catSeq?.['symbology'] ?? this.bcForm().symbology ?? 'CODE128');
    this.queueLines.update(lines => [...lines, {
      itemId: Number(item['id']),
      itemCode: String(item['code'] ?? ''),
      itemName: String(item['name'] ?? ''),
      categoryId: item['categoryId'] ? Number(item['categoryId']) : null,
      existingBarcode: item['barcode'] ? String(item['barcode']) : null,
      symbology: sym,
      batchNo: '',
      expiryDate: '',
      mrp: Number(item['mrp'] ?? 0),
      salesRate: Number(item['salesRate'] ?? 0),
      quantity: Math.max(1, this.queuePickQty)
    }]);
  }

  removeQueueLine(idx: number): void {
    this.queueLines.update(lines => lines.filter((_, i) => i !== idx));
  }

  generateAndPrintQueue(): void {
    const lines = this.queueLines();
    if (lines.length === 0) return;
    const tpl = this.barcodeTemplates().find(t => t.code === this.queueTemplateCode) ?? this.bcForm();
    this.api.createBarcodeBatch({
      branchId: this.context.branchId() ?? 1,
      sourceType: 1,
      sourceDocumentId: null,
      barcodeTemplateId: tpl.id ?? null,
      lines: lines.map(l => ({
        itemId: l.itemId,
        itemCode: l.itemCode,
        itemName: l.itemName,
        existingBarcode: l.existingBarcode,
        categoryId: l.categoryId,
        batchNo: l.batchNo || null,
        expiryDate: l.expiryDate || null,
        mrp: l.mrp,
        salesRate: l.salesRate,
        quantity: l.quantity,
        symbology: l.symbology
      }))
    }).subscribe(res => {
      if (res.success && res.data) {
        this.printSvc.printBarcodeStickers(
          res.data as unknown as PrintableBarcodeBatch,
          this.context.activeBranch().name || 'OFA Retail',
          tpl
        );
      }
    });
  }

  categoryName(catId: unknown): string {
    if (!catId) return 'All Categories (Default)';
    const cat = this.cache.categories().find(c => Number(c['id']) === Number(catId));
    return String(cat?.['name'] ?? `Category #${catId}`);
  }

  bumpBill(): void { this.billTick.update(v => v + 1); }
  bumpBc(): void { this.bcTick.update(v => v + 1); }

  private flash(msg: string): void {
    this.statusMsg.set(msg);
    setTimeout(() => { if (this.statusMsg() === msg) this.statusMsg.set(''); }, 4000);
  }
}
