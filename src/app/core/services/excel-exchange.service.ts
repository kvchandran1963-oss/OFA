import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import * as XLSX from 'xlsx';
import { environment } from '../../../environments/environment';
import { ApiResponse } from '../models/api-response.model';

export type ExchangeKind =
  | 'items'
  | 'customers'
  | 'suppliers'
  | 'units'
  | 'taxes'
  | 'categories'
  | 'brands'
  | 'godowns'
  | 'accounts'
  | 'sales'
  | 'purchases'
  | 'vouchers';

export interface ExchangeSchema {
  kind: ExchangeKind;
  group: 'master' | 'transaction';
  order: number;
  title: string;
  description: string;
  requiredColumns: string[];
  columns: string[];
  sampleRow: Record<string, unknown>;
}

export interface DataImportResult {
  totalRows: number;
  importedCount: number;
  failedCount: number;
  errors: { rowNumber: number; message: string }[];
}

export const EXCEL_SCHEMAS: Record<ExchangeKind, ExchangeSchema> = {
  units: {
    kind: 'units',
    group: 'master',
    order: 1,
    title: 'Units (UOM)',
    description: 'Base measurement units used by items (PCS, KG, BOX, LTR).',
    requiredColumns: ['code', 'name'],
    columns: ['code', 'name', 'decimalPlaces', 'isActive'],
    sampleRow: { code: 'PCS', name: 'Pieces', decimalPlaces: 0, isActive: true }
  },
  taxes: {
    kind: 'taxes',
    group: 'master',
    order: 2,
    title: 'GST / Tax Slabs',
    description: 'Tax rates with automatic CGST/SGST/IGST split.',
    requiredColumns: ['name', 'ratePercent'],
    columns: ['name', 'ratePercent', 'cgstPercent', 'sgstPercent', 'igstPercent', 'isActive'],
    sampleRow: { name: 'GST 18%', ratePercent: 18, cgstPercent: 9, sgstPercent: 9, igstPercent: 18, isActive: true }
  },
  categories: {
    kind: 'categories',
    group: 'master',
    order: 3,
    title: 'Item Categories',
    description: 'Primary product categories for inventory grouping.',
    requiredColumns: ['name'],
    columns: ['code', 'name', 'isActive'],
    sampleRow: { code: 'CAT-01', name: 'General', isActive: true }
  },
  brands: {
    kind: 'brands',
    group: 'master',
    order: 4,
    title: 'Brands',
    description: 'Product brands / manufacturers.',
    requiredColumns: ['name'],
    columns: ['code', 'name', 'isActive'],
    sampleRow: { code: 'BRD-01', name: 'Generic', isActive: true }
  },
  godowns: {
    kind: 'godowns',
    group: 'master',
    order: 5,
    title: 'Godowns / Warehouses',
    description: 'Stock storage locations across branches.',
    requiredColumns: ['name'],
    columns: ['code', 'name', 'isActive'],
    sampleRow: { code: 'GDN-01', name: 'Main Store', isActive: true }
  },
  accounts: {
    kind: 'accounts',
    group: 'master',
    order: 6,
    title: 'Accounts / Ledgers',
    description: 'Chart of accounts ledgers with group mapping and opening balances.',
    requiredColumns: ['name'],
    columns: ['code', 'name', 'group', 'openingBalance', 'openingBalanceType', 'gstin', 'stateCode', 'phone', 'email'],
    sampleRow: { code: 'ACC-101', name: 'Office Rent', group: 'Indirect Expenses', openingBalance: 0, openingBalanceType: 'Dr', gstin: '', stateCode: '32', phone: '', email: '' }
  },
  customers: {
    kind: 'customers',
    group: 'master',
    order: 7,
    title: 'Customers (Sundry Debtors)',
    description: 'Customer master with GSTIN, address, credit limits & opening balance.',
    requiredColumns: ['name'],
    columns: ['code', 'name', 'phone', 'whatsappNumber', 'email', 'gstin', 'pan', 'stateCode', 'city', 'pinCode', 'addressLine1', 'openingBalance', 'openingBalanceType', 'creditDays', 'creditLimit', 'priceTier', 'isActive'],
    sampleRow: { code: 'CUST-001', name: 'Malabar Retail Mart', phone: '9847011223', whatsappNumber: '9847011223', email: 'billing@malabar.in', gstin: '32AABCM9988D1Z2', pan: 'AABCM9988D', stateCode: '32', city: 'Kochi', pinCode: '682001', addressLine1: 'MG Road', openingBalance: 0, openingBalanceType: 'Dr', creditDays: 30, creditLimit: 100000, priceTier: 'SalesRate', isActive: true }
  },
  suppliers: {
    kind: 'suppliers',
    group: 'master',
    order: 8,
    title: 'Suppliers (Sundry Creditors)',
    description: 'Supplier master with GSTIN, bank/IFSC & opening balance.',
    requiredColumns: ['name'],
    columns: ['code', 'name', 'phone', 'email', 'gstin', 'pan', 'stateCode', 'city', 'pinCode', 'addressLine1', 'bankName', 'bankAccountNo', 'ifscCode', 'openingBalance', 'openingBalanceType', 'creditDays', 'creditLimit', 'isActive'],
    sampleRow: { code: 'SUP-001', name: 'Apex Traders', phone: '9447155667', email: 'accounts@apextraders.in', gstin: '32AABCA1234F1Z5', pan: 'AABCA1234F', stateCode: '32', city: 'Ernakulam', pinCode: '682011', addressLine1: 'Broadway', bankName: 'SBI', bankAccountNo: '3099112233', ifscCode: 'SBIN0001234', openingBalance: 0, openingBalanceType: 'Cr', creditDays: 30, creditLimit: 200000, isActive: true }
  },
  items: {
    kind: 'items',
    group: 'master',
    order: 9,
    title: 'Item Master',
    description: 'Full inventory catalog with SKU, HSN, Category, Unit, Tax & Rates.',
    requiredColumns: ['code', 'name'],
    columns: ['code', 'name', 'barcode', 'hsnCode', 'category', 'brand', 'unit', 'taxSlab', 'purchaseRate', 'landingCost', 'salesRate', 'wholesaleRate', 'specialRate', 'mrp', 'openingStockQty', 'reorderLevel', 'isActive'],
    sampleRow: { code: 'ITM-101', name: 'Classic Cotton Shirt', barcode: '', hsnCode: '6205', category: 'General', brand: 'Generic', unit: 'PCS', taxSlab: 'GST 12%', purchaseRate: 420, landingCost: 435, salesRate: 699, wholesaleRate: 580, specialRate: 620, mrp: 899, openingStockQty: 50, reorderLevel: 10, isActive: true }
  },
  sales: {
    kind: 'sales',
    group: 'transaction',
    order: 10,
    title: 'Sales Invoices',
    description: 'Multi-line sales bills grouped by invoiceNumber + customer.',
    requiredColumns: ['invoiceNumber', 'customer', 'itemCode', 'quantity'],
    columns: ['invoiceNumber', 'invoiceDate', 'customer', 'paymentMode', 'itemCode', 'quantity', 'unitPrice', 'discountPercent', 'batchNo'],
    sampleRow: { invoiceNumber: 'INV-IMP-001', invoiceDate: '2027-01-02', customer: 'CUST-001', paymentMode: 'Credit', itemCode: 'ITM-101', quantity: 2, unitPrice: 699, discountPercent: 0, batchNo: '' }
  },
  purchases: {
    kind: 'purchases',
    group: 'transaction',
    order: 11,
    title: 'Purchase Bills',
    description: 'Multi-line purchase bills grouped by supplierInvoiceNo + supplier.',
    requiredColumns: ['supplierInvoiceNo', 'supplier', 'itemCode', 'quantity'],
    columns: ['supplierInvoiceNo', 'billDate', 'supplier', 'paymentMode', 'itemCode', 'quantity', 'purchaseRate', 'mrp', 'salesRate', 'discountPercent', 'batchNo', 'expiryDate'],
    sampleRow: { supplierInvoiceNo: 'PUR-IMP-001', billDate: '2027-01-02', supplier: 'SUP-001', paymentMode: 'Credit', itemCode: 'ITM-101', quantity: 10, purchaseRate: 420, mrp: 899, salesRate: 699, discountPercent: 0, batchNo: 'B-01', expiryDate: '' }
  },
  vouchers: {
    kind: 'vouchers',
    group: 'transaction',
    order: 12,
    title: 'Receipts, Payments & Vouchers',
    description: 'Receipt, Payment, Contra & Journal entries by ledger code/name.',
    requiredColumns: ['voucherType', 'debitLedger', 'creditLedger', 'amount'],
    columns: ['voucherType', 'voucherDate', 'referenceNumber', 'debitLedger', 'creditLedger', 'amount', 'narration'],
    sampleRow: { voucherType: 'Receipt', voucherDate: '2027-01-02', referenceNumber: 'RCPT-01', debitLedger: 'Cash', creditLedger: 'Malabar Retail Mart', amount: 5000, narration: 'Part payment received' }
  }
};

@Injectable({ providedIn: 'root' })
export class ExcelExchangeService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = environment.apiBaseUrl;

  downloadTemplate(kind: ExchangeKind): void {
    const schema = EXCEL_SCHEMAS[kind];
    const ws = XLSX.utils.json_to_sheet([schema.sampleRow], { header: schema.columns });
    const guide = XLSX.utils.aoa_to_sheet([
      ['Template', schema.title],
      ['Description', schema.description],
      ['Required Columns', schema.requiredColumns.join(', ')],
      ['All Columns', schema.columns.join(', ')],
      ['Tip', 'Keep row 1 headers unchanged. Delete the sample row or replace it with your data.']
    ]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Data');
    XLSX.utils.book_append_sheet(wb, guide, 'Instructions');
    XLSX.writeFile(wb, `${kind}-import-template.xlsx`);
  }

  exportWholeDataset(kind: ExchangeKind, onDone?: (count: number) => void, onError?: (msg: string) => void): void {
    this.http.get<ApiResponse<Record<string, unknown>[]>>(`${this.baseUrl}/data-exchange/export/${kind}`).subscribe({
      next: res => {
        if (!res.success || !res.data) {
          onError?.(res.message || 'Export failed.');
          return;
        }
        const rows = res.data;
        if (rows.length === 0) {
          this.downloadTemplate(kind);
          onDone?.(0);
          return;
        }
        this.exportRowsToExcel(rows, `${kind}-full-export.xlsx`, EXCEL_SCHEMAS[kind].title.slice(0, 31));
        onDone?.(rows.length);
      },
      error: err => onError?.(err?.error?.message ?? 'Export failed.')
    });
  }

  exportRowsToExcel(rows: Record<string, unknown>[], filename: string, sheetName = 'Export'): void {
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, sheetName.slice(0, 31));
    XLSX.writeFile(wb, filename);
  }

  async parseExcelFile(file: File): Promise<Record<string, unknown>[]> {
    const buf = await file.arrayBuffer();
    const wb = XLSX.read(buf, { type: 'array' });
    const firstSheet = wb.SheetNames[0];
    if (!firstSheet) return [];
    const ws = wb.Sheets[firstSheet];
    return XLSX.utils.sheet_to_json<Record<string, unknown>>(ws, { defval: '' });
  }

  importRows(kind: ExchangeKind, rows: Record<string, unknown>[]): Observable<ApiResponse<DataImportResult>> {
    return this.http.post<ApiResponse<DataImportResult>>(`${this.baseUrl}/data-exchange/import/${kind}`, { rows });
  }
}
