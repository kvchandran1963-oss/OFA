import { Injectable, inject } from '@angular/core';
import { SettingsStore } from '../settings/settings.store';
import { renderBarcodeSvg, renderQrSvg } from './barcode-encoder';

export interface PrintableInvoice {
  id: number;
  branchName: string;
  branchStateCode: string;
  branchGstin?: string | null;
  companyName: string;
  currencySymbol: string;
  companyTerms?: string | null;
  companyDeclaration?: string | null;
  bankName?: string | null;
  bankAccountNo?: string | null;
  bankIfscCode?: string | null;
  documentTypeName: string;
  printFormatCode?: string | null;
  isReturn: boolean;
  invoiceNumber: string;
  invoiceDate: string;
  customerName: string;
  customerStateCode: string;
  customerGstin?: string | null;
  customerPhone?: string | null;
  customerAddress?: string | null;
  godownName: string;
  paymentMode: string;
  taxableTotal: number;
  cgstTotal: number;
  sgstTotal: number;
  igstTotal: number;
  cessTotal: number;
  cigaretteCessTotal: number;
  otherCharges: number;
  roundOff: number;
  grandTotal: number;
  narration?: string | null;
  lines: {
    itemCode: string;
    itemName: string;
    hsnCode?: string | null;
    batchNo?: string | null;
    quantity: number;
    freeQuantity: number;
    unitPrice: number;
    discountAmount: number;
    taxableValue: number;
    gstPercent: number;
    cgstAmount: number;
    sgstAmount: number;
    igstAmount: number;
    additionalCessAmount: number;
    cigaretteCessAmount: number;
    lineTotal: number;
  }[];
}

export interface PrintablePurchase {
  id: number;
  branchName: string;
  branchStateCode: string;
  branchGstin?: string | null;
  companyName: string;
  currencySymbol: string;
  companyTerms?: string | null;
  companyDeclaration?: string | null;
  documentTypeName: string;
  printFormatCode?: string | null;
  isReturn: boolean;
  billNumber: string;
  supplierInvoiceNo?: string | null;
  billDate: string;
  supplierName: string;
  supplierStateCode: string;
  supplierGstin?: string | null;
  supplierPhone?: string | null;
  supplierAddress?: string | null;
  godownName: string;
  paymentMode: string;
  taxableTotal: number;
  cgstTotal: number;
  sgstTotal: number;
  igstTotal: number;
  cessTotal: number;
  cigaretteCessTotal: number;
  otherCharges: number;
  roundOff: number;
  grandTotal: number;
  narration?: string | null;
  lines: {
    itemCode: string;
    itemName: string;
    hsnCode?: string | null;
    batchNo?: string | null;
    expiryDate?: string | null;
    quantity: number;
    freeQuantity: number;
    purchaseRate: number;
    discountAmount: number;
    landingCostPerUnit: number;
    mrp: number;
    salesRate: number;
    taxableValue: number;
    gstPercent: number;
    cgstAmount: number;
    sgstAmount: number;
    igstAmount: number;
    additionalCessAmount: number;
    cigaretteCessAmount: number;
    lineTotal: number;
  }[];
}

export interface PrintableBarcodeBatch {
  batchNumber: string;
  totalLabels: number;
  barcodeTemplateId?: number | null;
  items: {
    itemCode: string;
    itemName: string;
    barcodeValue: string;
    symbology?: string;
    batchNo?: string | null;
    expiryDate?: string | null;
    mrp: number;
    salesRate: number;
    quantity: number;
    variantText?: string | null;
  }[];
}

export interface BillPrintLayoutConfig {
  headerTitle: string;
  showLogo: boolean;
  logoText: string;
  showCompanyAddress: boolean;
  showGstin: boolean;
  showCustomerGstin: boolean;
  showCustomerAddress: boolean;
  showCustomerPhone: boolean;
  showItemCode: boolean;
  showHsn: boolean;
  showBatchNo: boolean;
  showExpiry: boolean;
  showMrp: boolean;
  showDiscount: boolean;
  showTaxable: boolean;
  showTaxSplit: boolean;
  showCess: boolean;
  showCigCess: boolean;
  showFreeQty: boolean;
  showDescription: boolean;
  showBankDetails: boolean;
  showUpiQr: boolean;
  upiId: string;
  showAmountInWords: boolean;
  showTerms: boolean;
  showDeclaration: boolean;
  showSignature: boolean;
  footerNote: string;
}

export interface PrintTemplateRecord {
  id?: number;
  branchId?: number | null;
  code: string;
  name: string;
  documentKind: 'Sales' | 'Purchase' | 'SalesReturn' | 'Quotation' | 'All' | string;
  paperSize: 'A4' | 'A5' | 'THERMAL_80' | 'THERMAL_58' | string;
  orientation: 'P' | 'L' | string;
  layoutStyle: 'CLASSIC' | 'MODERN' | 'TALLY' | 'POS' | string;
  accentColor: string;
  fontSizePx: number;
  layoutConfigJson: string;
  isDefault: boolean;
  isActive: boolean;
}

export interface BarcodeFaceFields {
  showCompany: boolean;
  showItemName: boolean;
  showItemCode: boolean;
  showBarcode: boolean;
  showQr: boolean;
  showMrp: boolean;
  showSalesRate: boolean;
  showBatch: boolean;
  showExpiry: boolean;
  showVariant: boolean;
  customText: string;
}

export interface BarcodeLayoutConfig {
  printMode: 'ONE_SIDE' | 'TWO_SIDE_FOLD_H' | 'TWO_SIDE_FOLD_V' | 'TWO_SIDE_DUPLEX';
  showBorder: boolean;
  fontScale: number;
  barcodeHeightMm: number;
  side1: BarcodeFaceFields;
  side2: BarcodeFaceFields;
}

export interface BarcodeTemplateRecord {
  id?: number;
  code: string;
  name: string;
  symbology: 'CODE128' | 'EAN13' | 'CODE39' | 'QR' | 'CODE128+QR' | string;
  labelsPerRow: number;
  widthMm: number;
  heightMm: number;
  layoutConfigJson: string;
  isDefault: boolean;
}

export const DEFAULT_BILL_CONFIG: BillPrintLayoutConfig = {
  headerTitle: 'TAX INVOICE',
  showLogo: true,
  logoText: 'OFA',
  showCompanyAddress: true,
  showGstin: true,
  showCustomerGstin: true,
  showCustomerAddress: true,
  showCustomerPhone: true,
  showItemCode: true,
  showHsn: true,
  showBatchNo: true,
  showExpiry: false,
  showMrp: true,
  showDiscount: true,
  showTaxable: true,
  showTaxSplit: true,
  showCess: true,
  showCigCess: true,
  showFreeQty: true,
  showDescription: false,
  showBankDetails: true,
  showUpiQr: true,
  upiId: '',
  showAmountInWords: true,
  showTerms: true,
  showDeclaration: true,
  showSignature: true,
  footerNote: 'Thank you for your business!'
};

export const DEFAULT_BARCODE_CONFIG: BarcodeLayoutConfig = {
  printMode: 'ONE_SIDE',
  showBorder: true,
  fontScale: 1,
  barcodeHeightMm: 8,
  side1: {
    showCompany: true,
    showItemName: true,
    showItemCode: false,
    showBarcode: true,
    showQr: false,
    showMrp: true,
    showSalesRate: true,
    showBatch: true,
    showExpiry: false,
    showVariant: false,
    customText: ''
  },
  side2: {
    showCompany: false,
    showItemName: false,
    showItemCode: false,
    showBarcode: false,
    showQr: false,
    showMrp: false,
    showSalesRate: false,
    showBatch: false,
    showExpiry: false,
    showVariant: false,
    customText: ''
  }
};

@Injectable({ providedIn: 'root' })
export class InvoicePrintService {
  private readonly settings = inject(SettingsStore);

  parseBillConfig(json?: string | null): BillPrintLayoutConfig {
    if (!json || json === '{}') return { ...DEFAULT_BILL_CONFIG };
    try {
      return { ...DEFAULT_BILL_CONFIG, ...(JSON.parse(json) as Partial<BillPrintLayoutConfig>) };
    } catch {
      return { ...DEFAULT_BILL_CONFIG };
    }
  }

  parseBarcodeConfig(json?: string | null): BarcodeLayoutConfig {
    if (!json || json === '{}') {
      return {
        ...DEFAULT_BARCODE_CONFIG,
        side1: { ...DEFAULT_BARCODE_CONFIG.side1 },
        side2: { ...DEFAULT_BARCODE_CONFIG.side2 }
      };
    }
    try {
      const parsed = JSON.parse(json) as Partial<BarcodeLayoutConfig>;
      return {
        ...DEFAULT_BARCODE_CONFIG,
        ...parsed,
        side1: { ...DEFAULT_BARCODE_CONFIG.side1, ...(parsed.side1 ?? {}) },
        side2: { ...DEFAULT_BARCODE_CONFIG.side2, ...(parsed.side2 ?? {}) }
      };
    } catch {
      return {
        ...DEFAULT_BARCODE_CONFIG,
        side1: { ...DEFAULT_BARCODE_CONFIG.side1 },
        side2: { ...DEFAULT_BARCODE_CONFIG.side2 }
      };
    }
  }

  printInvoice(
    inv: PrintableInvoice,
    mode: 'INVOICE' | 'PACKAGE_LIST' | 'CARTON_SLIP' = 'INVOICE',
    template?: PrintTemplateRecord | null
  ): void {
    const html = this.buildInvoiceHtml(inv, { kind: 'Sales', mode, template });
    this.openPrintWindow(html);
  }

  printPurchase(bill: PrintablePurchase, template?: PrintTemplateRecord | null): void {
    const html = this.buildInvoiceHtml(bill, { kind: 'Purchase', mode: 'INVOICE', template });
    this.openPrintWindow(html);
  }

  buildInvoiceHtml(
    doc: PrintableInvoice | PrintablePurchase,
    options?: {
      kind?: 'Sales' | 'Purchase';
      mode?: 'INVOICE' | 'PACKAGE_LIST' | 'CARTON_SLIP';
      template?: PrintTemplateRecord | null;
      embedPreview?: boolean;
    }
  ): string {
    const kind = options?.kind ?? 'Sales';
    const mode = options?.mode ?? 'INVOICE';
    const tpl = options?.template;
    const cfg = this.parseBillConfig(tpl?.layoutConfigJson);

    const paper = tpl?.paperSize ?? this.settings.getString('documents.defaultPaperSize', 'A4');
    const orient = tpl?.orientation ?? this.settings.getString('documents.paperOrientation', 'P');
    const style = tpl?.layoutStyle ?? 'CLASSIC';
    const accent = tpl?.accentColor || '#1e293b';
    const baseFont = tpl?.fontSizePx ?? (paper === 'THERMAL_80' || paper === 'THERMAL_58' ? 10 : 12);
    const showCode = tpl ? cfg.showItemCode : this.settings.getBool('documents.showItemCode', cfg.showItemCode);

    const isThermal = paper === 'THERMAL_80' || paper === 'THERMAL_58';
    const widthCss = paper === 'THERMAL_58' ? '56mm' : paper === 'THERMAL_80' ? '78mm' : '100%';
    const sym = this.esc(doc.currencySymbol || '₹');

    const isSales = kind === 'Sales';
    const salesDoc = doc as PrintableInvoice;
    const purDoc = doc as PrintablePurchase;

    const docNumber = isSales ? salesDoc.invoiceNumber : purDoc.billNumber;
    const docDate = isSales ? salesDoc.invoiceDate : purDoc.billDate;
    const partyLabel = isSales ? 'Bill To (Customer)' : 'Supplier (Vendor)';
    const partyName = isSales ? salesDoc.customerName : purDoc.supplierName;
    const partyAddress = isSales ? salesDoc.customerAddress : purDoc.supplierAddress;
    const partyGstin = isSales ? salesDoc.customerGstin : purDoc.supplierGstin;
    const partyState = isSales ? salesDoc.customerStateCode : purDoc.supplierStateCode;
    const partyPhone = isSales ? salesDoc.customerPhone : purDoc.supplierPhone;

    const isVat = this.settings.getString('company.taxSystem', 'GST') === 'VAT'
      || this.settings.getString('company.regionProfile', '').startsWith('Gulf');
    const isArabic = this.settings.getString('company.language.secondary') === 'Arabic' || isVat;
    const zatcaQr = this.settings.getBool('tax.zatcaQrEnabled', false) || isVat;
    const vatTotal = doc.cgstTotal + doc.sgstTotal + doc.igstTotal;
    const zatcaQrSvg = (zatcaQr && isSales)
      ? renderQrSvg(this.buildZatcaTlvBase64(doc.companyName, doc.branchGstin || '300000000000003', `${docDate}T12:00:00Z`, doc.grandTotal, vatTotal), 86)
      : '';

    const title = mode === 'PACKAGE_LIST'
      ? 'PACKING LIST'
      : mode === 'CARTON_SLIP'
        ? 'CARTON SLIP'
        : doc.isReturn
          ? (isSales ? (isArabic ? 'إشعار دائن · CREDIT NOTE' : 'CREDIT NOTE / SALES RETURN') : 'DEBIT NOTE / PURCHASE RETURN')
          : isVat
            ? (isArabic ? 'فاتورة ضريبية · TAX INVOICE' : 'VAT TAX INVOICE')
            : (cfg.headerTitle || doc.documentTypeName.toUpperCase());

    const rowsHtml = doc.lines.map((l, idx) => {
      const rate = isSales ? (l as PrintableInvoice['lines'][number]).unitPrice : (l as PrintablePurchase['lines'][number]).purchaseRate;
      const expiry = !isSales ? (l as PrintablePurchase['lines'][number]).expiryDate : null;
      const mrp = !isSales ? (l as PrintablePurchase['lines'][number]).mrp : 0;
      const gstTotal = l.cgstAmount + l.sgstAmount + l.igstAmount;
      const extraMeta: string[] = [];
      if (cfg.showHsn && l.hsnCode) extraMeta.push(`HSN: ${this.esc(l.hsnCode)}`);
      if (cfg.showBatchNo && l.batchNo) extraMeta.push(`Batch: ${this.esc(l.batchNo)}`);
      if (cfg.showExpiry && expiry) extraMeta.push(`Exp: ${this.esc(expiry)}`);
      if (cfg.showMrp && mrp > 0) extraMeta.push(`MRP: ${sym}${mrp.toFixed(2)}`);

      return `
        <tr>
          <td>${idx + 1}</td>
          <td>
            ${showCode ? `<small style="color:#64748b;">[${this.esc(l.itemCode)}]</small> ` : ''}
            <strong>${this.esc(l.itemName)}</strong>
            ${extraMeta.length > 0 ? `<br><small style="color:#475569;">${extraMeta.join(' · ')}</small>` : ''}
          </td>
          <td class="num">${l.quantity}${cfg.showFreeQty && l.freeQuantity > 0 ? ` (+${l.freeQuantity})` : ''}</td>
          ${mode === 'INVOICE' ? `
            <td class="num">${rate.toFixed(2)}</td>
            ${!isThermal && cfg.showDiscount ? `<td class="num">${l.discountAmount.toFixed(2)}</td>` : ''}
            ${!isThermal && cfg.showTaxable ? `<td class="num">${l.taxableValue.toFixed(2)}</td>` : ''}
            ${cfg.showTaxSplit ? `<td class="num">${l.gstPercent.toFixed(1)}%${!isThermal ? `<br><small>${gstTotal.toFixed(2)}</small>` : ''}</td>` : ''}
            <td class="num"><strong>${l.lineTotal.toFixed(2)}</strong></td>
          ` : ''}
        </tr>
      `;
    }).join('');

    const upiPayload = cfg.showUpiQr && !isSales === false
      ? `upi://pay?pa=${encodeURIComponent(cfg.upiId || 'merchant@upi')}&pn=${encodeURIComponent(doc.companyName)}&am=${doc.grandTotal.toFixed(2)}&tn=${encodeURIComponent(docNumber)}&cu=INR`
      : '';
    const upiQrSvg = upiPayload ? renderQrSvg(upiPayload, isThermal ? 64 : 74, accent) : '';

    const hdrBannerClass = style === 'MODERN'
      ? `background:${accent};color:#fff;padding:12px 14px;border-radius:6px;text-align:left;display:flex;justify-content:space-between;align-items:center;`
      : style === 'TALLY'
        ? `border:1.5px solid ${accent};padding:8px;text-align:center;`
        : `border-bottom:2px solid ${accent};padding-bottom:8px;text-align:center;`;

    return `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>${this.esc(docNumber)}</title>
  <style>
    @page { size: ${isThermal ? `${widthCss} auto` : `${paper} ${orient === 'L' ? 'landscape' : 'portrait'}`}; margin: ${isThermal ? '2mm' : '10mm'}; }
    body { font-family: ${style === 'TALLY' ? "'Courier New', monospace" : "'Segoe UI', Arial, sans-serif"}; color: #111827; margin: 0; font-size: ${baseFont}px; width: ${widthCss}; background: #fff; }
    .wrap { ${style === 'TALLY' && !isThermal ? `border:1px solid ${accent};padding:10px;` : ''} }
    .hdr { ${hdrBannerClass} margin-bottom: 10px; }
    .hdr h1 { margin: 0; font-size: ${isThermal ? baseFont + 2 : baseFont + 6}px; }
    .logo-pill { display:inline-flex;align-items:center;justify-content:center;padding:4px 10px;border-radius:6px;font-weight:800;letter-spacing:1px;border:1.5px solid currentColor;margin-bottom:4px;font-size:${baseFont}px; }
    .title-tag { display:inline-block;margin-top:4px;padding:2px 8px;border-radius:4px;font-weight:700;font-size:${baseFont - 1}px;background:${style === 'MODERN' ? 'rgba(255,255,255,0.2)' : accent};color:#fff; }
    .meta { display: flex; justify-content: space-between; gap: 12px; margin-bottom: 10px; flex-wrap: wrap; border: ${style === 'TALLY' ? `1px solid ${accent}` : 'none'}; padding: ${style === 'TALLY' ? '6px' : '0'}; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 10px; }
    th, td { border-bottom: 1px solid #e2e8f0; padding: ${isThermal ? '3px 2px' : '5px 6px'}; text-align: left; vertical-align: top; }
    th { background: ${style === 'MODERN' ? '#eff6ff' : '#f1f5f9'}; color: #0f172a; border-top: 1px solid ${accent}; border-bottom: 1.5px solid ${accent}; font-weight: 700; }
    .num { text-align: right; white-space: nowrap; }
    .bottom-grid { display: flex; justify-content: space-between; gap: 14px; flex-wrap: wrap; align-items: flex-start; border-top: 1.5px solid ${accent}; padding-top: 8px; }
    .words-box { flex: 1; min-width: 180px; font-size: ${Math.max(9, baseFont - 1)}px; }
    .totals { margin-left: auto; width: ${isThermal ? '100%' : '265px'}; }
    .tot-row { display: flex; justify-content: space-between; padding: 2px 0; }
    .grand { font-weight: 800; font-size: ${baseFont + 2}px; color: ${accent}; border-top: 1.5px dashed ${accent}; margin-top: 4px; padding-top: 4px; }
    .ftr { margin-top: 12px; font-size: ${Math.max(9, baseFont - 1)}px; color: #334155; border-top: 1px solid #cbd5e1; padding-top: 8px; display: flex; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
    .sign-box { text-align: right; min-width: 150px; margin-top: 14px; }
    .sign-line { border-top: 1px solid #334155; padding-top: 3px; font-weight: 600; }
  </style>
</head>
<body>
  <div class="wrap">
    <div class="hdr">
      <div>
        ${cfg.showLogo && cfg.logoText ? `<div class="logo-pill">${this.esc(cfg.logoText)}</div>` : ''}
        <h1>${this.esc(doc.companyName)}</h1>
        ${cfg.showCompanyAddress ? `<div>${this.esc(doc.branchName)} (State: ${this.esc(doc.branchStateCode)})</div>` : ''}
        ${cfg.showGstin && doc.branchGstin ? `<div><strong>${isVat ? (isArabic ? 'VAT TRN / الرقم الضريبي:' : 'VAT TRN:') : 'GSTIN:'}</strong> ${this.esc(doc.branchGstin)}</div>` : ''}
      </div>
      <div>
        <span class="title-tag">${this.esc(title)}</span>
      </div>
    </div>

    <div class="meta">
      <div>
        <div><strong>${partyLabel}:</strong> ${this.esc(partyName)}</div>
        ${cfg.showCustomerAddress && partyAddress ? `<div>${this.esc(partyAddress)}</div>` : ''}
        ${cfg.showCustomerGstin && partyGstin ? `<div>GSTIN: ${this.esc(partyGstin)} (State: ${this.esc(partyState)})</div>` : ''}
        ${cfg.showCustomerPhone && partyPhone ? `<div>Ph: ${this.esc(partyPhone)}</div>` : ''}
      </div>
      <div style="text-align:right;">
        <div><strong>No:</strong> ${this.esc(docNumber)}</div>
        ${!isSales && purDoc.supplierInvoiceNo ? `<div><strong>Sup. Inv:</strong> ${this.esc(purDoc.supplierInvoiceNo)}</div>` : ''}
        <div><strong>Date:</strong> ${this.esc(docDate)}</div>
        <div><strong>Godown:</strong> ${this.esc(doc.godownName)}</div>
        <div><strong>Mode:</strong> ${this.esc(doc.paymentMode)}</div>
      </div>
    </div>

    <table>
      <thead>
        <tr>
          <th>#</th>
          <th>Item Description</th>
          <th class="num">Qty</th>
          ${mode === 'INVOICE' ? `
            <th class="num">Rate</th>
            ${!isThermal && cfg.showDiscount ? '<th class="num">Disc</th>' : ''}
            ${!isThermal && cfg.showTaxable ? '<th class="num">Taxable</th>' : ''}
            ${cfg.showTaxSplit ? '<th class="num">GST</th>' : ''}
            <th class="num">Total</th>
          ` : ''}
        </tr>
      </thead>
      <tbody>${rowsHtml}</tbody>
    </table>

    ${mode === 'INVOICE' ? `
      <div class="bottom-grid">
        <div class="words-box">
          ${cfg.showAmountInWords ? `<div><strong>Amount in Words:</strong><br>${this.esc(this.amountToWords(doc.grandTotal))}</div>` : ''}
          ${doc.narration ? `<div style="margin-top:4px;"><strong>Note:</strong> ${this.esc(doc.narration)}</div>` : ''}
          ${upiQrSvg ? `<div style="margin-top:8px;display:flex;align-items:center;gap:8px;">${upiQrSvg}<div><small><strong>Scan &amp; Pay (UPI)</strong><br>${this.esc(cfg.upiId || 'Instant UPI')}</small></div></div>` : ''}
        </div>
        <div class="totals">
          <div class="tot-row"><span>${isArabic ? 'Taxable / الخاضع للضريبة' : 'Taxable Value'}</span><span>${sym}${doc.taxableTotal.toFixed(2)}</span></div>
          ${!isVat && cfg.showTaxSplit && doc.cgstTotal > 0 ? `<div class="tot-row"><span>CGST</span><span>${sym}${doc.cgstTotal.toFixed(2)}</span></div>` : ''}
          ${!isVat && cfg.showTaxSplit && doc.sgstTotal > 0 ? `<div class="tot-row"><span>SGST</span><span>${sym}${doc.sgstTotal.toFixed(2)}</span></div>` : ''}
          ${!isVat && cfg.showTaxSplit && doc.igstTotal > 0 ? `<div class="tot-row"><span>IGST</span><span>${sym}${doc.igstTotal.toFixed(2)}</span></div>` : ''}
          ${(isVat || !cfg.showTaxSplit) && vatTotal > 0 ? `<div class="tot-row"><span>${isVat ? (isArabic ? 'VAT / ضريبة القيمة المضافة' : 'Total VAT') : 'Total GST'}</span><span>${sym}${vatTotal.toFixed(2)}</span></div>` : ''}
          ${cfg.showCess && doc.cessTotal > 0 ? `<div class="tot-row"><span>Cess</span><span>${sym}${doc.cessTotal.toFixed(2)}</span></div>` : ''}
          ${cfg.showCigCess && doc.cigaretteCessTotal > 0 ? `<div class="tot-row"><span>Cigarette Cess</span><span>${sym}${doc.cigaretteCessTotal.toFixed(2)}</span></div>` : ''}
          ${doc.otherCharges !== 0 ? `<div class="tot-row"><span>Other Charges</span><span>${sym}${doc.otherCharges.toFixed(2)}</span></div>` : ''}
          ${doc.roundOff !== 0 ? `<div class="tot-row"><span>Round Off</span><span>${doc.roundOff.toFixed(2)}</span></div>` : ''}
          <div class="tot-row grand"><span>${isArabic ? 'Grand Total / الإجمالي' : 'Grand Total'}</span><span>${sym}${doc.grandTotal.toFixed(2)}</span></div>
        </div>
      </div>
    ` : ''}

    <div class="ftr">
      <div style="flex:1;min-width:200px;">
        ${isSales && cfg.showBankDetails && salesDoc.bankName ? `<div><strong>Bank:</strong> ${this.esc(salesDoc.bankName)} · A/C: ${this.esc(salesDoc.bankAccountNo || '')} · IFSC: ${this.esc(salesDoc.bankIfscCode || '')}</div>` : ''}
        ${cfg.showTerms && doc.companyTerms ? `<div><strong>Terms:</strong> ${this.esc(doc.companyTerms)}</div>` : ''}
        ${cfg.showDeclaration && doc.companyDeclaration ? `<div>${this.esc(doc.companyDeclaration)}</div>` : ''}
        ${cfg.footerNote ? `<div style="margin-top:4px;font-style:italic;">${this.esc(cfg.footerNote)}</div>` : ''}
      </div>
      ${zatcaQrSvg ? `
        <div style="display:flex;align-items:center;gap:8px;">
          ${zatcaQrSvg}
          <div style="font-size:9px;color:#334155;"><strong>ZATCA QR</strong><br>فاتورة إلكترونية</div>
        </div>
      ` : ''}
      ${cfg.showSignature && !isThermal ? `
        <div class="sign-box">
          <div style="height:26px;"></div>
          <div class="sign-line">For ${this.esc(doc.companyName)}<br><small>Authorised Signatory</small></div>
        </div>
      ` : ''}
    </div>
  </div>
  ${options?.embedPreview ? '' : '<script>window.onload = function(){ window.print(); };</script>'}
</body>
</html>`;
  }

  printBarcodeStickers(
    batch: PrintableBarcodeBatch,
    companyName = 'OFA Retail',
    template?: BarcodeTemplateRecord | null
  ): void {
    const html = this.buildBarcodeSheetHtml(batch, { companyName, template });
    this.openPrintWindow(html);
  }

  buildZatcaTlvBase64(sellerName: string, vatTrn: string, isoTimestamp: string, totalWithVat: number, vatAmount: number): string {
    const enc = new TextEncoder();
    const fields: [number, string][] = [
      [1, sellerName || 'Company'],
      [2, vatTrn || '300000000000003'],
      [3, isoTimestamp],
      [4, totalWithVat.toFixed(2)],
      [5, vatAmount.toFixed(2)]
    ];
    const chunks: number[] = [];
    for (const [tag, val] of fields) {
      const bytes = enc.encode(val);
      chunks.push(tag, bytes.length, ...bytes);
    }
    let bin = '';
    for (const b of chunks) bin += String.fromCharCode(b);
    return btoa(bin);
  }

  buildBarcodeSheetHtml(
    batch: PrintableBarcodeBatch,
    options?: { companyName?: string; template?: BarcodeTemplateRecord | null; embedPreview?: boolean }
  ): string {
    const companyName = options?.companyName || 'OFA Retail';
    const tpl = options?.template;
    const cfg = this.parseBarcodeConfig(tpl?.layoutConfigJson);
    const cols = Math.max(1, Math.min(6, tpl?.labelsPerRow ?? 3));
    const widthMm = tpl?.widthMm ?? 38;
    const heightMm = tpl?.heightMm ?? 25;
    const defaultSym = tpl?.symbology ?? 'CODE128';
    const fontScale = cfg.fontScale || 1;
    const barcodePx = Math.max(18, Math.round((cfg.barcodeHeightMm || 8) * 3.4));
    const borderCss = cfg.showBorder ? '1px dashed #94a3b8' : '1px solid transparent';

    const expandedItems: PrintableBarcodeBatch['items'] = [];
    for (const item of batch.items) {
      const copies = Math.max(1, Math.min(200, item.quantity));
      for (let i = 0; i < copies; i++) expandedItems.push(item);
    }

    const renderFace = (item: PrintableBarcodeBatch['items'][number], face: BarcodeFaceFields): string => {
      const sym = (item.symbology || defaultSym).toUpperCase();
      const showCombinedQr = sym === 'CODE128+QR' || face.showQr;
      const lineSym = sym === 'CODE128+QR' ? 'CODE128' : (sym === 'QR' && !face.showBarcode ? 'QR' : sym);
      const qrPayload = `${item.barcodeValue}|${item.itemName}|MRP:${item.mrp}|RATE:${item.salesRate}${item.batchNo ? `|B:${item.batchNo}` : ''}`;

      return `
        <div class="face">
          ${face.showCompany ? `<div class="comp">${this.esc(companyName)}</div>` : ''}
          ${face.showItemName ? `<div class="name">${this.esc(item.itemName)}</div>` : ''}
          ${face.showItemCode ? `<div class="meta">Code: ${this.esc(item.itemCode)}</div>` : ''}
          ${face.showVariant && item.variantText ? `<div class="meta">${this.esc(item.variantText)}</div>` : ''}
          <div class="code-zone">
            ${face.showBarcode ? `<div class="bar-wrap">${renderBarcodeSvg(item.barcodeValue, lineSym === 'QR' ? 'CODE128' : lineSym, { heightPx: barcodePx, showText: true })}</div>` : ''}
            ${showCombinedQr ? `<div class="qr-wrap">${renderQrSvg(qrPayload, Math.max(26, barcodePx + 4))}</div>` : ''}
          </div>
          ${(face.showMrp || face.showSalesRate) ? `
            <div class="price-row">
              ${face.showMrp ? `<span>MRP: ₹${item.mrp.toFixed(2)}</span>` : '<span></span>'}
              ${face.showSalesRate ? `<strong>Sale: ₹${item.salesRate.toFixed(2)}</strong>` : ''}
            </div>
          ` : ''}
          ${(face.showBatch && item.batchNo) || (face.showExpiry && item.expiryDate)
            ? `<div class="meta">${face.showBatch && item.batchNo ? `B:${this.esc(item.batchNo)} ` : ''}${face.showExpiry && item.expiryDate ? `Exp:${this.esc(item.expiryDate)}` : ''}</div>`
            : ''}
          ${face.customText ? `<div class="meta">${this.esc(face.customText)}</div>` : ''}
        </div>
      `;
    };

    let bodyContent = '';
    if (cfg.printMode === 'TWO_SIDE_DUPLEX') {
      const frontCards = expandedItems.map(item => `<div class="sticker">${renderFace(item, cfg.side1)}</div>`);
      // Mirror each row horizontally so 2-sided duplex printing aligns Front & Back cleanly!
      const backCards: string[] = [];
      for (let r = 0; r < expandedItems.length; r += cols) {
        const row = expandedItems.slice(r, r + cols);
        while (row.length < cols) row.push(row[row.length - 1]); // keep row symmetry
        const reversed = [...expandedItems.slice(r, r + cols)];
        const empties = cols - reversed.length;
        for (let e = 0; e < empties; e++) backCards.push('<div class="sticker empty"></div>');
        for (let k = reversed.length - 1; k >= 0; k--) {
          backCards.push(`<div class="sticker">${renderFace(reversed[k], cfg.side2)}</div>`);
        }
      }
      bodyContent = `
        <div class="duplex-hdr">SIDE 1 — FRONT FACES (${expandedItems.length} tags)</div>
        <div class="sheet">${frontCards.join('')}</div>
        <div class="page-break"></div>
        <div class="duplex-hdr">SIDE 2 — BACK FACES (Mirrored Horizontally for Duplex Alignment)</div>
        <div class="sheet">${backCards.join('')}</div>
      `;
    } else if (cfg.printMode === 'TWO_SIDE_FOLD_V') {
      const cards = expandedItems.map(item => `
        <div class="sticker fold-v">
          <div class="fold-half">${renderFace(item, cfg.side1)}</div>
          <div class="crease-v"></div>
          <div class="fold-half">${renderFace(item, cfg.side2)}</div>
        </div>
      `);
      bodyContent = `<div class="sheet">${cards.join('')}</div>`;
    } else if (cfg.printMode === 'TWO_SIDE_FOLD_H') {
      const cards = expandedItems.map(item => `
        <div class="sticker fold-h">
          <div class="fold-half">${renderFace(item, cfg.side1)}</div>
          <div class="crease-h"><span>✂ FOLD</span></div>
          <div class="fold-half">${renderFace(item, cfg.side2)}</div>
        </div>
      `);
      bodyContent = `<div class="sheet">${cards.join('')}</div>`;
    } else {
      const cards = expandedItems.map(item => `<div class="sticker">${renderFace(item, cfg.side1)}</div>`);
      bodyContent = `<div class="sheet">${cards.join('')}</div>`;
    }

    return `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Barcode Batch ${this.esc(batch.batchNumber)}</title>
  <style>
    @page { margin: 4mm; }
    body { font-family: 'Segoe UI', Arial, sans-serif; margin: 0; background: #fff; color: #0f172a; }
    .sheet { display: grid; grid-template-columns: repeat(${cols}, ${widthMm}mm); gap: 2mm; }
    .sticker { width: ${widthMm}mm; height: ${heightMm}mm; border: ${borderCss}; padding: 1.4mm; box-sizing: border-box; overflow: hidden; display: flex; flex-direction: column; justify-content: space-between; page-break-inside: avoid; background: #fff; }
    .sticker.empty { border-color: transparent; }
    .sticker.fold-v { flex-direction: row; align-items: stretch; gap: 1mm; }
    .sticker.fold-h { flex-direction: column; align-items: stretch; }
    .fold-half { flex: 1; display: flex; min-width: 0; min-height: 0; }
    .crease-v { border-left: 1px dashed #64748b; width: 0; }
    .crease-h { border-top: 1px dashed #64748b; text-align: center; line-height: 1; font-size: 6px; color: #64748b; margin: 0.4mm 0; }
    .face { width: 100%; display: flex; flex-direction: column; justify-content: space-between; text-align: center; gap: 0.5mm; }
    .comp { font-size: ${(7 * fontScale).toFixed(1)}px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.3px; }
    .name { font-size: ${(8.5 * fontScale).toFixed(1)}px; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .code-zone { display: flex; align-items: center; justify-content: center; gap: 1.5mm; min-height: ${Math.max(12, (cfg.barcodeHeightMm || 8))}mm; }
    .bar-wrap { flex: 1; min-width: 0; }
    .qr-wrap { flex-shrink: 0; }
    .price-row { display: flex; justify-content: space-between; font-size: ${(8 * fontScale).toFixed(1)}px; padding: 0 1mm; }
    .meta { font-size: ${(6.5 * fontScale).toFixed(1)}px; color: #475569; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .duplex-hdr { font-size: 10px; font-weight: 700; color: #475569; margin: 4px 0; }
    .page-break { page-break-before: always; border-top: 2px dashed #cbd5e1; margin: 10px 0; }
    @media print {
      .duplex-hdr { display: none; }
      .page-break { border: none; margin: 0; }
    }
  </style>
</head>
<body>
  ${bodyContent}
  ${options?.embedPreview ? '' : '<script>window.onload = function(){ window.print(); };</script>'}
</body>
</html>`;
  }

  private amountToWords(amount: number): string {
    const whole = Math.floor(Math.max(0, amount));
    const paise = Math.round((Math.max(0, amount) - whole) * 100);
    const words = this.indianNumberWords(whole);
    return paise > 0 ? `Rupees ${words} and ${this.indianNumberWords(paise)} Paise Only` : `Rupees ${words} Only`;
  }

  private indianNumberWords(n: number): string {
    if (n === 0) return 'Zero';
    const ones = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten',
      'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
    const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
    const twoDigits = (x: number) => x < 20 ? ones[x] : `${tens[Math.floor(x / 10)]}${x % 10 ? ' ' + ones[x % 10] : ''}`.trim();
    const parts: string[] = [];
    const crore = Math.floor(n / 10000000); n %= 10000000;
    const lakh = Math.floor(n / 100000); n %= 100000;
    const thousand = Math.floor(n / 1000); n %= 1000;
    const hundred = Math.floor(n / 100); n %= 100;
    if (crore) parts.push(`${this.indianNumberWords(crore)} Crore`);
    if (lakh) parts.push(`${twoDigits(lakh)} Lakh`);
    if (thousand) parts.push(`${twoDigits(thousand)} Thousand`);
    if (hundred) parts.push(`${ones[hundred]} Hundred`);
    if (n) parts.push(twoDigits(n));
    return parts.join(' ');
  }

  private openPrintWindow(html: string): void {
    const win = window.open('', '_blank', 'width=980,height=760');
    if (!win) return;
    win.document.open();
    win.document.write(html);
    win.document.close();
  }

  private esc(v: unknown): string {
    return String(v ?? '')
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;')
      .replaceAll("'", '&#39;');
  }
}
