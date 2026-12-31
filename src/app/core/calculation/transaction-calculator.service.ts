import { Injectable, inject } from '@angular/core';
import { SettingsStore } from '../settings/settings.store';

export type CalcDocKind = 'sales' | 'salesOrder' | 'purchase';

export interface CalcLineInput {
  itemId?: number;
  itemName?: string;
  qty: number;
  freeQty?: number;
  length?: number;
  width?: number;
  pieceCount?: number;
  unitPrice: number;
  mrp?: number;
  minSalesRate?: number;
  marginPercent?: number;
  discountPercent?: number;
  discountAmount?: number;
  groupDiscountPercent?: number;
  gstPercent: number;
  additionalCessPercent?: number;
  additionalCessPerUnit?: number;
  cigCessPercent?: number;
  cigCessPerUnit?: number;
  isTaxInclusive?: boolean;
  taxOnMrp?: boolean;
}

export interface CalcLineResult {
  effectiveQty: number;
  effectiveFreeQty: number;
  effectiveUnitPrice: number;
  grossBeforeDiscount: number;
  lineDiscountAmount: number;
  allocatedBillDiscount: number;
  totalDiscountAmount: number;
  taxableValue: number;
  effectiveGstPercent: number;
  cgstAmount: number;
  sgstAmount: number;
  igstAmount: number;
  cessAmount: number;
  cigCessAmount: number;
  lineTotal: number;
  allocatedFreight: number;
  landingCostPerUnit: number;
  suggestedSalesRate: number;
}

export interface CalcDocumentInput {
  kind: CalcDocKind;
  isReturn?: boolean;
  isInterstate: boolean;
  globalDiscountPercent?: number;
  billDiscountPercent?: number;
  billDiscountAmount?: number;
  otherCharges?: number;
  adjustmentAmount?: number;
  explicitRoundOff?: number | null;
  defaultTaxPercent?: number;
  lines: CalcLineInput[];
}

export interface CalcDocumentResult {
  lines: CalcLineResult[];
  warnings: string[];
  grossTotal: number;
  discountTotal: number;
  taxableTotal: number;
  cgstTotal: number;
  sgstTotal: number;
  igstTotal: number;
  cessTotal: number;
  cigCessTotal: number;
  otherCharges: number;
  adjustmentAmount: number;
  roundOff: number;
  grandTotal: number;
}

/**
 * Single Angular-side transaction calculation engine mirroring backend DocumentCalculationEngine.
 * Uses integer-scaled AwayFromZero rounding and obeys every active tenant Setting from SettingsStore.
 * Client screens use this ONLY for instant live preview; server TransactionService re-runs DocumentCalculationEngine before saving/posting.
 */
@Injectable({ providedIn: 'root' })
export class TransactionCalculatorService {
  private readonly settings = inject(SettingsStore);

  calculateDocument(input: CalcDocumentInput): CalcDocumentResult {
    const precision = Math.min(4, Math.max(0, this.settings.getNumber('company.roundOffPrecision', 2)));
    const isGst = this.settings.getBool('company.taxSystem.isGst', true);
    const taxSystem = this.settings.getString('company.taxSystem', 'GST');
    const isComposition = this.settings.getBool('sales.isCompositionDealer', false);
    const pricesInclusive = this.settings.getBool('tax.pricesIncludeTaxByDefault', false);
    const multiTax = this.settings.getBool('tax.multipleTaxSlabsEnabled', true);
    const cessEnabled = this.settings.getBool('tax.cessEnabled', false);
    const addCessEnabled = this.settings.getBool('tax.additionalItemCessEnabled', false);
    const cigCessEnabled = this.settings.getBool('tax.cigaretteCessEnabled', false);
    const salesTaxOnMrp = this.settings.getBool('tax.salesTaxOnMrp', false);
    const purchaseTaxOnMrp = this.settings.getBool('tax.purchaseTaxOnMrp', false);

    const sqftEnabled = this.settings.getBool('sales.sqftCalculationEnabled', false);
    const globalMrpEnabled = this.settings.getBool('sales.globalMrpEnabled', false);
    const globalMrpMargin = this.settings.getNumber('sales.globalMrpMarginPercent', 0);
    const globalDiscEnabled = this.settings.getBool('sales.globalDiscountEnabled', false);
    const billDiscEnabled = this.settings.getBool('sales.billDiscountEnabled', false);
    const groupDiscEnabled = this.settings.getBool('sales.groupDiscountEnabled', false);
    const freeQtyKey = input.kind === 'purchase' ? 'purchase.freeQuantityEnabled' : 'sales.freeQuantityEnabled';
    const freeQtyEnabled = this.settings.getBool(freeQtyKey, false);
    const roundOffEnabled = this.settings.getBool('sales.roundOffEnabled', true);
    const adjustmentEnabled = this.settings.getBool('sales.adjustmentEnabled', false);
    const enforceMinRate = this.settings.getBool('inventory.itemMinRateEnforced', true);
    const autoRateCalc = this.settings.getBool('purchase.autoRateCalculation', false);
    const autoRateAgainst = this.settings.getString('purchase.autoRateAgainst', 'COST');
    const landingCostAuto = this.settings.getBool('purchase.landingCostAutoUpdate', true);

    const warnings: string[] = [];
    if (input.lines.length === 0) {
      return {
        lines: [], warnings, grossTotal: 0, discountTotal: 0, taxableTotal: 0,
        cgstTotal: 0, sgstTotal: 0, igstTotal: 0, cessTotal: 0, cigCessTotal: 0,
        otherCharges: 0, adjustmentAmount: 0, roundOff: 0, grandTotal: 0
      };
    }

    const applyGlobalDisc = globalDiscEnabled && (input.globalDiscountPercent ?? 0) > 0;
    const staged = input.lines.map(l => {
      const effectiveQty = sqftEnabled && (l.length ?? 0) > 0 && (l.width ?? 0) > 0
        ? this.round((l.length ?? 0) * (l.width ?? 0) * Math.max(1, l.pieceCount ?? 1), 3)
        : Math.max(0, l.qty);
      const effectiveFreeQty = freeQtyEnabled ? Math.max(0, l.freeQty ?? 0) : 0;

      let rate = Math.max(0, l.unitPrice);
      if (input.kind !== 'purchase' && globalMrpEnabled && rate === 0 && (l.mrp ?? 0) > 0) {
        rate = this.round((l.mrp ?? 0) * (1 - Math.min(100, Math.max(0, globalMrpMargin)) / 100), precision);
      }
      if (input.kind !== 'purchase' && !input.isReturn && enforceMinRate && (l.minSalesRate ?? 0) > 0 && rate < (l.minSalesRate ?? 0)) {
        warnings.push(`Rate ${rate.toFixed(precision)} is below minimum rate ${(l.minSalesRate ?? 0).toFixed(precision)} for ${l.itemName || 'item'}.`);
      }

      const gross = this.round(effectiveQty * rate, precision);
      let lineDiscAmt = 0;
      if (applyGlobalDisc) {
        lineDiscAmt = this.round(gross * (Math.min(100, Math.max(0, input.globalDiscountPercent ?? 0)) / 100), precision);
      } else if ((l.discountAmount ?? 0) > 0) {
        lineDiscAmt = Math.min(gross, this.round(l.discountAmount ?? 0, precision));
      } else {
        const pct = (l.discountPercent ?? 0) > 0
          ? (l.discountPercent ?? 0)
          : (groupDiscEnabled ? (l.groupDiscountPercent ?? 0) : 0);
        lineDiscAmt = this.round(gross * (Math.min(100, Math.max(0, pct)) / 100), precision);
      }

      const preBillNet = Math.max(0, gross - lineDiscAmt);
      return { line: l, effectiveQty, effectiveFreeQty, rate, gross, lineDiscAmt, preBillNet };
    });

    const totalPreBill = staged.reduce((s, r) => s + r.preBillNet, 0);
    let billDiscount = 0;
    if (billDiscEnabled && !applyGlobalDisc && totalPreBill > 0) {
      if ((input.billDiscountAmount ?? 0) > 0) {
        billDiscount = Math.min(totalPreBill, this.round(input.billDiscountAmount ?? 0, precision));
      } else if ((input.billDiscountPercent ?? 0) > 0) {
        billDiscount = this.round(totalPreBill * (Math.min(100, Math.max(0, input.billDiscountPercent ?? 0)) / 100), precision);
      }
    }

    const billAllocs = this.allocateProportional(staged.map(r => r.preBillNet), billDiscount, precision);
    const taxActive = isGst && taxSystem.toUpperCase() !== 'NONE' && !isComposition;
    const otherCharges = this.round(input.otherCharges ?? 0, precision);

    const interim = staged.map((r, idx) => {
      const l = r.line;
      const allocBill = billAllocs[idx];
      const net = Math.max(0, r.gross - r.lineDiscAmt - allocBill);
      const gstPct = taxActive
        ? (multiTax ? Math.max(0, l.gstPercent) : Math.max(0, (input.defaultTaxPercent ?? 0) > 0 ? (input.defaultTaxPercent ?? 0) : l.gstPercent))
        : 0;

      const addCessPct = taxActive && (cessEnabled || addCessEnabled) ? Math.max(0, l.additionalCessPercent ?? 0) : 0;
      const addCessFixed = taxActive && (cessEnabled || addCessEnabled) ? this.round(r.effectiveQty * Math.max(0, l.additionalCessPerUnit ?? 0), precision) : 0;
      const cigCessPct = taxActive && cigCessEnabled ? Math.max(0, l.cigCessPercent ?? 0) : 0;
      const cigCessFixed = taxActive && cigCessEnabled ? this.round(r.effectiveQty * Math.max(0, l.cigCessPerUnit ?? 0), precision) : 0;

      const inclusive = l.isTaxInclusive ?? pricesInclusive;
      const taxOnMrp = l.taxOnMrp ?? (input.kind === 'purchase' ? purchaseTaxOnMrp : salesTaxOnMrp);

      let taxable = 0;
      if (taxOnMrp && (l.mrp ?? 0) > 0) {
        taxable = this.round((r.effectiveQty * (l.mrp ?? 0)) / (1 + (gstPct + addCessPct) / 100), precision);
      } else if (inclusive) {
        const exFixed = Math.max(0, net - addCessFixed - cigCessFixed);
        taxable = this.round(exFixed / (1 + (gstPct + addCessPct + cigCessPct) / 100), precision);
      } else {
        taxable = net;
      }

      let cgst = 0, sgst = 0, igst = 0;
      if (input.isInterstate) {
        igst = this.round(taxable * (gstPct / 100), precision);
      } else {
        cgst = this.round(taxable * (gstPct / 200), precision);
        sgst = this.round(taxable * (gstPct / 200), precision);
      }
      const addCessAmt = this.round(taxable * (addCessPct / 100), precision) + addCessFixed;
      const cigCessAmt = this.round(taxable * (cigCessPct / 100), precision) + cigCessFixed;

      const lineTotal = inclusive && !taxOnMrp
        ? net
        : this.round(taxable + cgst + sgst + igst + addCessAmt + cigCessAmt, precision);
      if (inclusive && !taxOnMrp) {
        taxable = this.round(lineTotal - (cgst + sgst + igst) - addCessAmt - cigCessAmt, precision);
      }

      return { r, l, allocBill, gstPct, taxable, cgst, sgst, igst, addCessAmt, cigCessAmt, lineTotal };
    });

    const freightAllocs = input.kind === 'purchase' && landingCostAuto && otherCharges > 0
      ? this.allocateProportional(interim.map(x => x.taxable), otherCharges, precision)
      : interim.map(() => 0);

    const lines: CalcLineResult[] = interim.map((x, idx) => {
      const units = x.r.effectiveQty + x.r.effectiveFreeQty;
      const freight = freightAllocs[idx];
      const landingCost = units > 0 ? this.round((x.taxable + freight) / units, Math.max(2, precision)) : x.r.rate;
      let suggestedSalesRate = 0;
      if (input.kind === 'purchase' && !input.isReturn && autoRateCalc) {
        const m = Math.max(0, x.l.marginPercent ?? 0);
        suggestedSalesRate = autoRateAgainst.toUpperCase() === 'MRP' && (x.l.mrp ?? 0) > 0
          ? this.round((x.l.mrp ?? 0) * (1 - m / 100), precision)
          : this.round(landingCost * (1 + m / 100), precision);
      }

      return {
        effectiveQty: x.r.effectiveQty,
        effectiveFreeQty: x.r.effectiveFreeQty,
        effectiveUnitPrice: x.r.rate,
        grossBeforeDiscount: x.r.gross,
        lineDiscountAmount: x.r.lineDiscAmt,
        allocatedBillDiscount: x.allocBill,
        totalDiscountAmount: this.round(x.r.lineDiscAmt + x.allocBill, precision),
        taxableValue: x.taxable,
        effectiveGstPercent: x.gstPct,
        cgstAmount: x.cgst,
        sgstAmount: x.sgst,
        igstAmount: x.igst,
        cessAmount: x.addCessAmt,
        cigCessAmount: x.cigCessAmt,
        lineTotal: x.lineTotal,
        allocatedFreight: freight,
        landingCostPerUnit: landingCost,
        suggestedSalesRate
      };
    });

    const adj = adjustmentEnabled ? this.round(input.adjustmentAmount ?? 0, precision) : 0;
    const rawTotal = lines.reduce((s, l) => s + l.lineTotal, 0) + otherCharges + adj;
    const roundOff = input.explicitRoundOff != null && input.explicitRoundOff !== 0
      ? this.round(input.explicitRoundOff, precision)
      : (roundOffEnabled ? this.round(this.round(rawTotal, 0) - rawTotal, precision) : 0);

    return {
      lines,
      warnings,
      grossTotal: this.round(lines.reduce((s, l) => s + l.grossBeforeDiscount, 0), precision),
      discountTotal: this.round(lines.reduce((s, l) => s + l.totalDiscountAmount, 0), precision),
      taxableTotal: this.round(lines.reduce((s, l) => s + l.taxableValue, 0), precision),
      cgstTotal: this.round(lines.reduce((s, l) => s + l.cgstAmount, 0), precision),
      sgstTotal: this.round(lines.reduce((s, l) => s + l.sgstAmount, 0), precision),
      igstTotal: this.round(lines.reduce((s, l) => s + l.igstAmount, 0), precision),
      cessTotal: this.round(lines.reduce((s, l) => s + l.cessAmount, 0), precision),
      cigCessTotal: this.round(lines.reduce((s, l) => s + l.cigCessAmount, 0), precision),
      otherCharges,
      adjustmentAmount: adj,
      roundOff,
      grandTotal: this.round(rawTotal + roundOff, precision)
    };
  }

  private allocateProportional(weights: number[], total: number, precision: number): number[] {
    const out = new Array<number>(weights.length).fill(0);
    if (weights.length === 0 || total === 0) return out;
    const sum = weights.reduce((a, b) => a + b, 0);
    if (sum <= 0) return out;
    let allocated = 0;
    for (let i = 0; i < weights.length; i++) {
      if (i === weights.length - 1) {
        out[i] = this.round(total - allocated, precision);
      } else {
        out[i] = this.round(total * (weights[i] / sum), precision);
        allocated += out[i];
      }
    }
    return out;
  }

  private round(val: number, decimals: number): number {
    const factor = Math.pow(10, decimals);
    const sign = val < 0 ? -1 : 1;
    return (sign * Math.round((Math.abs(val) + Number.EPSILON) * factor)) / factor;
  }
}
