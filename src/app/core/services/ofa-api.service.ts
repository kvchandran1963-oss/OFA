import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ApiResponse, AuthSession, ResolvedSettingsResponse, TenantEntitlements } from '../models/api-response.model';

export interface ParsedPdfCandidateItem {
  id: number;
  code: string;
  name: string;
  barcode?: string | null;
  hsnCode?: string | null;
  purchaseRate: number;
  salesRate: number;
  mrp: number;
  gstPercent: number;
  score: number;
  matchReason: string;
}

export interface ParsedPdfCandidateSupplier {
  id: number;
  code: string;
  name: string;
  gstin?: string | null;
  stateCode: string;
  score: number;
  matchReason: string;
}

export interface ParsedPdfPurchaseLine {
  lineNumber: number;
  rawLine: string;
  extractedName: string;
  extractedCode?: string | null;
  extractedBarcode?: string | null;
  hsnCode?: string | null;
  batchNo?: string | null;
  quantity: number;
  freeQuantity: number;
  purchaseRate: number;
  discountPercent: number;
  mrp: number;
  gstPercent: number;
  lineAmount: number;
  matchedItemId?: number | null;
  matchedItemCode?: string | null;
  matchedItemName?: string | null;
  matchConfidence: string;
  matchScore: number;
  candidates: ParsedPdfCandidateItem[];
}

export interface ParsedPurchasePdfResponse {
  fileName: string;
  pageCount: number;
  isScannedOrEmpty: boolean;
  warningMessage?: string | null;
  supplierId?: number | null;
  supplierName?: string | null;
  extractedSupplierName?: string | null;
  extractedSupplierGstin?: string | null;
  supplierInvoiceNo?: string | null;
  billDate?: string | null;
  isInterstate?: boolean | null;
  extractedSubTotal?: number | null;
  extractedTaxTotal?: number | null;
  extractedGrandTotal?: number | null;
  supplierCandidates: ParsedPdfCandidateSupplier[];
  lines: ParsedPdfPurchaseLine[];
  rawTextLines: string[];
}

@Injectable({ providedIn: 'root' })
export class OfaApiService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = environment.apiBaseUrl;

  login(payload: { tenantKey: string; username: string; password: string }): Observable<ApiResponse<AuthSession>> {
    return this.http.post<ApiResponse<AuthSession>>(`${this.baseUrl}/auth/login`, payload);
  }

  getEntitlements(): Observable<ApiResponse<TenantEntitlements>> {
    return this.http.get<ApiResponse<TenantEntitlements>>(`${this.baseUrl}/auth/entitlements`);
  }

  getSettings(branchId?: number | null): Observable<ApiResponse<ResolvedSettingsResponse>> {
    const query = branchId ? `?branchId=${branchId}` : '';
    return this.http.get<ApiResponse<ResolvedSettingsResponse>>(`${this.baseUrl}/settings${query}`);
  }

  saveSettings(payload: unknown): Observable<ApiResponse<unknown>> {
    return this.http.put<ApiResponse<unknown>>(`${this.baseUrl}/settings`, payload);
  }

  getTenants(): Observable<ApiResponse<unknown[]>> {
    return this.http.get<ApiResponse<unknown[]>>(`${this.baseUrl}/super-admin/tenants`);
  }

  createTenant(payload: unknown): Observable<ApiResponse<{ tenantId: number }>> {
    return this.http.post<ApiResponse<{ tenantId: number }>>(`${this.baseUrl}/super-admin/tenants`, payload);
  }

  getSettingCatalogue(): Observable<ApiResponse<unknown[]>> {
    return this.http.get<ApiResponse<unknown[]>>(`${this.baseUrl}/super-admin/tenants/setting-catalogue`);
  }

  getTenantSettingPolicies(tenantId: number): Observable<ApiResponse<unknown[]>> {
    return this.http.get<ApiResponse<unknown[]>>(`${this.baseUrl}/super-admin/tenants/${tenantId}/settings-policy`);
  }

  updateTenantSettingPolicies(tenantId: number, policies: unknown[]): Observable<ApiResponse<unknown>> {
    return this.http.put<ApiResponse<unknown>>(`${this.baseUrl}/super-admin/tenants/${tenantId}/settings-policy`, { policies });
  }

  getPackages(): Observable<ApiResponse<unknown[]>> {
    return this.http.get<ApiResponse<unknown[]>>(`${this.baseUrl}/super-admin/packages`);
  }

  getPackageModules(): Observable<ApiResponse<unknown[]>> {
    return this.http.get<ApiResponse<unknown[]>>(`${this.baseUrl}/super-admin/packages/modules`);
  }

  createPackage(payload: unknown): Observable<ApiResponse<unknown>> {
    return this.http.post<ApiResponse<unknown>>(`${this.baseUrl}/super-admin/packages`, payload);
  }

  updatePackage(id: number, payload: unknown): Observable<ApiResponse<unknown>> {
    return this.http.put<ApiResponse<unknown>>(`${this.baseUrl}/super-admin/packages/${id}`, payload);
  }

  changeTenantPackage(tenantId: number, packageId: number, applyPackageSettings = true): Observable<ApiResponse<unknown>> {
    return this.http.put<ApiResponse<unknown>>(`${this.baseUrl}/super-admin/tenants/${tenantId}/package`, {
      packageId,
      applyPackageSettings
    });
  }

  getGodowns(branchId?: number | null): Observable<ApiResponse<unknown[]>> {
    const query = branchId ? `?branchId=${branchId}` : '';
    return this.http.get<ApiResponse<unknown[]>>(`${this.baseUrl}/organization/godowns${query}`);
  }

  getDocumentTypes(branchId?: number | null): Observable<ApiResponse<unknown[]>> {
    const query = branchId ? `?branchId=${branchId}` : '';
    return this.http.get<ApiResponse<unknown[]>>(`${this.baseUrl}/document-types${query}`);
  }

  upsertDocumentType(payload: unknown): Observable<ApiResponse<unknown>> {
    return this.http.post<ApiResponse<unknown>>(`${this.baseUrl}/document-types`, payload);
  }

  getBranchSyncRules(): Observable<ApiResponse<unknown[]>> {
    return this.http.get<ApiResponse<unknown[]>>(`${this.baseUrl}/branch-sync-rules`);
  }

  upsertBranchSyncRule(payload: unknown): Observable<ApiResponse<unknown>> {
    return this.http.post<ApiResponse<unknown>>(`${this.baseUrl}/branch-sync-rules`, payload);
  }

  simulateBranchSync(payload: unknown): Observable<ApiResponse<unknown[]>> {
    return this.http.post<ApiResponse<unknown[]>>(`${this.baseUrl}/branch-sync-rules/simulate`, payload);
  }

  calculateTaxLine(payload: unknown): Observable<ApiResponse<unknown>> {
    return this.http.post<ApiResponse<unknown>>(`${this.baseUrl}/tax/calculate-line`, payload);
  }

  calculateDocument(payload: unknown, branchId?: number | null): Observable<ApiResponse<unknown>> {
    const query = branchId ? `?branchId=${branchId}` : '';
    return this.http.post<ApiResponse<unknown>>(`${this.baseUrl}/tax/calculate-document${query}`, payload);
  }

  createBarcodeBatch(payload: unknown): Observable<ApiResponse<Record<string, unknown>>> {
    return this.http.post<ApiResponse<Record<string, unknown>>>(`${this.baseUrl}/barcodes/print-batches`, payload);
  }

  getBarcodeBatches(): Observable<ApiResponse<unknown[]>> {
    return this.http.get<ApiResponse<unknown[]>>(`${this.baseUrl}/barcodes/print-batches`);
  }

  getBarcodeTemplates(): Observable<ApiResponse<Record<string, any>[]>> {
    return this.http.get<ApiResponse<Record<string, any>[]>>(`${this.baseUrl}/barcodes/templates`);
  }

  upsertBarcodeTemplate(payload: unknown): Observable<ApiResponse<Record<string, any>>> {
    return this.http.post<ApiResponse<Record<string, any>>>(`${this.baseUrl}/barcodes/templates`, payload);
  }

  getBarcodeSequences(): Observable<ApiResponse<Record<string, any>[]>> {
    return this.http.get<ApiResponse<Record<string, any>[]>>(`${this.baseUrl}/barcodes/sequences`);
  }

  upsertBarcodeSequence(payload: unknown): Observable<ApiResponse<Record<string, any>>> {
    return this.http.post<ApiResponse<Record<string, any>>>(`${this.baseUrl}/barcodes/sequences`, payload);
  }

  getPrintFormats(documentKind?: string): Observable<ApiResponse<Record<string, any>[]>> {
    const q = documentKind ? `?documentKind=${encodeURIComponent(documentKind)}` : '';
    return this.http.get<ApiResponse<Record<string, any>[]>>(`${this.baseUrl}/print-formats${q}`);
  }

  upsertPrintFormat(payload: unknown): Observable<ApiResponse<Record<string, any>>> {
    return this.http.post<ApiResponse<Record<string, any>>>(`${this.baseUrl}/print-formats`, payload);
  }

  setDefaultPrintFormat(id: number): Observable<ApiResponse<Record<string, any>>> {
    return this.http.post<ApiResponse<Record<string, any>>>(`${this.baseUrl}/print-formats/${id}/set-default`, {});
  }

  deletePrintFormat(id: number): Observable<ApiResponse<Record<string, any>>> {
    return this.http.delete<ApiResponse<Record<string, any>>>(`${this.baseUrl}/print-formats/${id}`);
  }

  previewEWayBill(payload: unknown): Observable<ApiResponse<Record<string, unknown>>> {
    return this.http.post<ApiResponse<Record<string, unknown>>>(`${this.baseUrl}/gst-compliance/e-way-bill/preview`, payload);
  }

  getGstStatus(branchId?: number | null): Observable<ApiResponse<Record<string, unknown>>> {
    const q = branchId ? `?branchId=${branchId}` : '';
    return this.http.get<ApiResponse<Record<string, unknown>>>(`${this.baseUrl}/gst-compliance/status${q}`);
  }

  saveGstConfig(payload: unknown): Observable<ApiResponse<Record<string, unknown>>> {
    return this.http.put<ApiResponse<Record<string, unknown>>>(`${this.baseUrl}/gst-compliance/config`, payload);
  }

  generateEInvoiceFromSales(salesInvoiceId: number, supplyType = 1): Observable<ApiResponse<Record<string, unknown>>> {
    return this.http.post<ApiResponse<Record<string, unknown>>>(
      `${this.baseUrl}/gst-compliance/e-invoice/generate-from-sales/${salesInvoiceId}?supplyType=${supplyType}`,
      {}
    );
  }

  getEInvoiceRecords(): Observable<ApiResponse<unknown[]>> {
    return this.http.get<ApiResponse<unknown[]>>(`${this.baseUrl}/gst-compliance/e-invoice/records`);
  }

  getGstr1Summary(fromDate: string, toDate: string, branchId?: number | null): Observable<ApiResponse<Record<string, unknown>>> {
    const b = branchId ? `&branchId=${branchId}` : '';
    return this.http.get<ApiResponse<Record<string, unknown>>>(
      `${this.baseUrl}/gst-compliance/gstr1-summary?fromDate=${fromDate}&toDate=${toDate}${b}`
    );
  }

  // --- Masters ---
  getItemsPaged(page = 1, pageSize = 25, search = '', categoryId?: number): Observable<ApiResponse<{ items: unknown[]; totalCount: number }>> {
    const cat = categoryId && categoryId > 0 ? `&categoryId=${categoryId}` : '';
    return this.http.get<ApiResponse<{ items: unknown[]; totalCount: number }>>(
      `${this.baseUrl}/masters/items?page=${page}&pageSize=${pageSize}&search=${encodeURIComponent(search)}${cat}`
    );
  }
  upsertItem(payload: unknown): Observable<ApiResponse<Record<string, unknown>>> {
    return this.http.post<ApiResponse<Record<string, unknown>>>(`${this.baseUrl}/masters/items`, payload);
  }
  getCustomersPaged(page = 1, pageSize = 25, search = ''): Observable<ApiResponse<{ items: unknown[]; totalCount: number }>> {
    return this.http.get<ApiResponse<{ items: unknown[]; totalCount: number }>>(
      `${this.baseUrl}/masters/customers?page=${page}&pageSize=${pageSize}&search=${encodeURIComponent(search)}`
    );
  }
  upsertCustomer(payload: unknown): Observable<ApiResponse<Record<string, unknown>>> {
    return this.http.post<ApiResponse<Record<string, unknown>>>(`${this.baseUrl}/masters/customers`, payload);
  }
  getSuppliersPaged(page = 1, pageSize = 25, search = ''): Observable<ApiResponse<{ items: unknown[]; totalCount: number }>> {
    return this.http.get<ApiResponse<{ items: unknown[]; totalCount: number }>>(
      `${this.baseUrl}/masters/suppliers?page=${page}&pageSize=${pageSize}&search=${encodeURIComponent(search)}`
    );
  }
  upsertSupplier(payload: unknown): Observable<ApiResponse<Record<string, unknown>>> {
    return this.http.post<ApiResponse<Record<string, unknown>>>(`${this.baseUrl}/masters/suppliers`, payload);
  }
  getLedgerGroups(): Observable<ApiResponse<unknown[]>> {
    return this.http.get<ApiResponse<unknown[]>>(`${this.baseUrl}/masters/ledger-groups`);
  }
  createLedgerGroup(payload: unknown): Observable<ApiResponse<Record<string, unknown>>> {
    return this.http.post<ApiResponse<Record<string, unknown>>>(`${this.baseUrl}/masters/ledger-groups`, payload);
  }
  getLedgers(): Observable<ApiResponse<unknown[]>> {
    return this.http.get<ApiResponse<unknown[]>>(`${this.baseUrl}/masters/ledgers`);
  }
  upsertLedger(payload: unknown): Observable<ApiResponse<Record<string, unknown>>> {
    return this.http.post<ApiResponse<Record<string, unknown>>>(`${this.baseUrl}/masters/ledgers`, payload);
  }

  // --- Governance (Menu Permissions & Approvals) ---
  getUsers(): Observable<ApiResponse<unknown[]>> {
    return this.http.get<ApiResponse<unknown[]>>(`${this.baseUrl}/governance/users`);
  }
  getMenuCatalog(): Observable<ApiResponse<unknown[]>> {
    return this.http.get<ApiResponse<unknown[]>>(`${this.baseUrl}/governance/menu-catalog`);
  }
  getUserPermissions(userId: number): Observable<ApiResponse<unknown[]>> {
    return this.http.get<ApiResponse<unknown[]>>(`${this.baseUrl}/governance/menu-permissions/${userId}`);
  }
  saveUserPermissions(payload: unknown): Observable<ApiResponse<unknown>> {
    return this.http.put<ApiResponse<unknown>>(`${this.baseUrl}/governance/menu-permissions`, payload);
  }
  getApprovalRules(): Observable<ApiResponse<unknown[]>> {
    return this.http.get<ApiResponse<unknown[]>>(`${this.baseUrl}/governance/approval-rules`);
  }
  upsertApprovalRule(payload: unknown): Observable<ApiResponse<unknown>> {
    return this.http.post<ApiResponse<unknown>>(`${this.baseUrl}/governance/approval-rules`, payload);
  }
  getPendingApprovals(): Observable<ApiResponse<unknown[]>> {
    return this.http.get<ApiResponse<unknown[]>>(`${this.baseUrl}/governance/approvals/pending`);
  }
  decideApproval(payload: unknown): Observable<ApiResponse<unknown>> {
    return this.http.post<ApiResponse<unknown>>(`${this.baseUrl}/governance/approvals/decide`, payload);
  }

  // --- Transactions & Ageing ---
  getSalesOrders(page = 1, pageSize = 25): Observable<ApiResponse<{ items: unknown[]; totalCount: number }>> {
    return this.http.get<ApiResponse<{ items: unknown[]; totalCount: number }>>(`${this.baseUrl}/transactions/sales-orders?page=${page}&pageSize=${pageSize}`);
  }
  createSalesOrder(payload: unknown): Observable<ApiResponse<Record<string, unknown>>> {
    return this.http.post<ApiResponse<Record<string, unknown>>>(`${this.baseUrl}/transactions/sales-orders`, payload);
  }
  convertSalesOrder(id: number, documentTypeId = 1): Observable<ApiResponse<Record<string, unknown>>> {
    return this.http.post<ApiResponse<Record<string, unknown>>>(`${this.baseUrl}/transactions/sales-orders/${id}/convert?documentTypeId=${documentTypeId}`, {});
  }
  getSales(page = 1, pageSize = 25, filters?: { branchId?: number | null; fromDate?: string; toDate?: string; search?: string }): Observable<ApiResponse<{ items: unknown[]; totalCount: number }>> {
    const params = new URLSearchParams({ page: String(page), pageSize: String(pageSize) });
    if (filters?.branchId) params.set('branchId', String(filters.branchId));
    if (filters?.fromDate) params.set('fromDate', filters.fromDate);
    if (filters?.toDate) params.set('toDate', filters.toDate);
    if (filters?.search) params.set('search', filters.search);
    return this.http.get<ApiResponse<{ items: unknown[]; totalCount: number }>>(`${this.baseUrl}/transactions/sales?${params.toString()}`);
  }
  getSalesById(id: number): Observable<ApiResponse<Record<string, unknown>>> {
    return this.http.get<ApiResponse<Record<string, unknown>>>(`${this.baseUrl}/transactions/sales/${id}`);
  }
  createSales(payload: unknown): Observable<ApiResponse<Record<string, unknown>>> {
    return this.http.post<ApiResponse<Record<string, unknown>>>(`${this.baseUrl}/transactions/sales`, payload);
  }
  getPurchases(page = 1, pageSize = 25): Observable<ApiResponse<{ items: unknown[]; totalCount: number }>> {
    return this.http.get<ApiResponse<{ items: unknown[]; totalCount: number }>>(`${this.baseUrl}/transactions/purchases?page=${page}&pageSize=${pageSize}`);
  }
  getPurchaseById(id: number): Observable<ApiResponse<Record<string, unknown>>> {
    return this.http.get<ApiResponse<Record<string, unknown>>>(`${this.baseUrl}/transactions/purchases/${id}`);
  }
  parsePurchasePdf(file: File): Observable<ApiResponse<ParsedPurchasePdfResponse>> {
    const fd = new FormData();
    fd.append('file', file, file.name);
    return this.http.post<ApiResponse<ParsedPurchasePdfResponse>>(`${this.baseUrl}/transactions/purchases/parse-pdf`, fd);
  }
  createPurchase(payload: unknown): Observable<ApiResponse<unknown>> {
    return this.http.post<ApiResponse<unknown>>(`${this.baseUrl}/transactions/purchases`, payload);
  }
  getVouchers(page = 1, pageSize = 25): Observable<ApiResponse<{ items: unknown[]; totalCount: number }>> {
    return this.http.get<ApiResponse<{ items: unknown[]; totalCount: number }>>(`${this.baseUrl}/transactions/vouchers?page=${page}&pageSize=${pageSize}`);
  }
  createVoucher(payload: unknown): Observable<ApiResponse<unknown>> {
    return this.http.post<ApiResponse<unknown>>(`${this.baseUrl}/transactions/vouchers`, payload);
  }
  getAgeing(pendingOnly = true, partyLedgerId?: number): Observable<ApiResponse<unknown[]>> {
    const q = partyLedgerId ? `&partyLedgerId=${partyLedgerId}` : '';
    return this.http.get<ApiResponse<unknown[]>>(`${this.baseUrl}/transactions/ageing?pendingOnly=${pendingOnly}${q}`);
  }

  // --- Financial Reports ---
  getTrialBalance(fromDate: string, toDate: string, branchId?: number | null): Observable<ApiResponse<Record<string, unknown>>> {
    const b = branchId ? `&branchId=${branchId}` : '';
    return this.http.get<ApiResponse<Record<string, unknown>>>(`${this.baseUrl}/accounting-reports/trial-balance?fromDate=${fromDate}&toDate=${toDate}${b}`);
  }
  getProfitAndLoss(fromDate: string, toDate: string, branchId?: number | null): Observable<ApiResponse<Record<string, unknown>>> {
    const b = branchId ? `&branchId=${branchId}` : '';
    return this.http.get<ApiResponse<Record<string, unknown>>>(`${this.baseUrl}/accounting-reports/profit-and-loss?fromDate=${fromDate}&toDate=${toDate}${b}`);
  }
  getBalanceSheet(asOfDate: string, branchId?: number | null): Observable<ApiResponse<Record<string, unknown>>> {
    const b = branchId ? `&branchId=${branchId}` : '';
    return this.http.get<ApiResponse<Record<string, unknown>>>(`${this.baseUrl}/accounting-reports/balance-sheet?asOfDate=${asOfDate}${b}`);
  }
  getLedgerStatement(ledgerId: number, fromDate: string, toDate: string, branchId?: number | null): Observable<ApiResponse<Record<string, unknown>>> {
    const b = branchId ? `&branchId=${branchId}` : '';
    return this.http.get<ApiResponse<Record<string, unknown>>>(`${this.baseUrl}/accounting-reports/ledger-statement/${ledgerId}?fromDate=${fromDate}&toDate=${toDate}${b}`);
  }
  getDaybook(fromDate: string, toDate: string, branchId?: number | null, sourceType?: string): Observable<ApiResponse<Record<string, unknown>>> {
    const b = branchId ? `&branchId=${branchId}` : '';
    const s = sourceType ? `&sourceType=${encodeURIComponent(sourceType)}` : '';
    return this.http.get<ApiResponse<Record<string, unknown>>>(`${this.baseUrl}/accounting-reports/daybook?fromDate=${fromDate}&toDate=${toDate}${b}${s}`);
  }
  getCashBankBook(fromDate: string, toDate: string, branchId?: number | null): Observable<ApiResponse<Record<string, unknown>>> {
    const b = branchId ? `&branchId=${branchId}` : '';
    return this.http.get<ApiResponse<Record<string, unknown>>>(`${this.baseUrl}/accounting-reports/cash-bank-book?fromDate=${fromDate}&toDate=${toDate}${b}`);
  }
  getBankReconciliation(ledgerId: number, asOfDate: string, branchId?: number | null): Observable<ApiResponse<Record<string, any>>> {
    const b = branchId ? `&branchId=${branchId}` : '';
    return this.http.get<ApiResponse<Record<string, any>>>(`${this.baseUrl}/accounting-reports/bank-reconciliation?ledgerId=${ledgerId}&asOfDate=${asOfDate}${b}`);
  }
  markBankReconciled(payload: unknown): Observable<ApiResponse<Record<string, any>>> {
    return this.http.post<ApiResponse<Record<string, any>>>(`${this.baseUrl}/accounting-reports/bank-reconciliation/mark`, payload);
  }
  getItemProfit(fromDate: string, toDate: string, branchId?: number | null): Observable<ApiResponse<Record<string, any>>> {
    const b = branchId ? `&branchId=${branchId}` : '';
    return this.http.get<ApiResponse<Record<string, any>>>(`${this.baseUrl}/accounting-reports/item-profit?fromDate=${fromDate}&toDate=${toDate}${b}`);
  }
  getDashboardSummary(branchId?: number | null, expiryLookaheadDays = 30): Observable<ApiResponse<Record<string, any>>> {
    const b = branchId ? `&branchId=${branchId}` : '';
    return this.http.get<ApiResponse<Record<string, any>>>(`${this.baseUrl}/accounting-reports/dashboard-summary?expiryLookaheadDays=${expiryLookaheadDays}${b}`);
  }
  matchGstr2b(payload: unknown): Observable<ApiResponse<Record<string, any>>> {
    return this.http.post<ApiResponse<Record<string, any>>>(`${this.baseUrl}/gst-compliance/gstr2b-match`, payload);
  }

  // --- Financial Year Split / Sync, Cheque Register & Stock Journal ---
  getFinancialYears(): Observable<ApiResponse<unknown[]>> {
    return this.http.get<ApiResponse<unknown[]>>(`${this.baseUrl}/financial-control/financial-years`);
  }
  transitionFinancialYear(payload: unknown): Observable<ApiResponse<Record<string, unknown>>> {
    return this.http.post<ApiResponse<Record<string, unknown>>>(`${this.baseUrl}/financial-control/financial-years/transition`, payload);
  }
  syncFinancialYearOpening(id: number, payload: unknown): Observable<ApiResponse<Record<string, unknown>>> {
    return this.http.post<ApiResponse<Record<string, unknown>>>(`${this.baseUrl}/financial-control/financial-years/${id}/sync-opening`, payload);
  }
  getCheques(branchId?: number | null): Observable<ApiResponse<unknown[]>> {
    const q = branchId ? `?branchId=${branchId}` : '';
    return this.http.get<ApiResponse<unknown[]>>(`${this.baseUrl}/financial-control/cheques${q}`);
  }
  recordCheque(payload: unknown): Observable<ApiResponse<Record<string, unknown>>> {
    return this.http.post<ApiResponse<Record<string, unknown>>>(`${this.baseUrl}/financial-control/cheques`, payload);
  }
  clearCheque(id: number, clearedDate: string): Observable<ApiResponse<Record<string, unknown>>> {
    return this.http.post<ApiResponse<Record<string, unknown>>>(`${this.baseUrl}/financial-control/cheques/${id}/clear?clearedDate=${clearedDate}`, {});
  }
  bounceCheque(id: number, bouncedDate: string, remarks = ''): Observable<ApiResponse<Record<string, unknown>>> {
    return this.http.post<ApiResponse<Record<string, unknown>>>(`${this.baseUrl}/financial-control/cheques/${id}/bounce?bouncedDate=${bouncedDate}&remarks=${encodeURIComponent(remarks)}`, {});
  }
  getStockAdjustments(branchId?: number | null): Observable<ApiResponse<unknown[]>> {
    const q = branchId ? `?branchId=${branchId}` : '';
    return this.http.get<ApiResponse<unknown[]>>(`${this.baseUrl}/financial-control/stock-adjustments${q}`);
  }
  postStockAdjustment(payload: unknown): Observable<ApiResponse<Record<string, unknown>>> {
    return this.http.post<ApiResponse<Record<string, unknown>>>(`${this.baseUrl}/financial-control/stock-adjustments`, payload);
  }

  // --- Inventory Attribute & Tax/HSN Masters ---
  createColour(payload: unknown): Observable<ApiResponse<Record<string, unknown>>> {
    return this.http.post<ApiResponse<Record<string, unknown>>>(`${this.baseUrl}/masters/colours`, payload);
  }
  createSize(payload: unknown): Observable<ApiResponse<Record<string, unknown>>> {
    return this.http.post<ApiResponse<Record<string, unknown>>>(`${this.baseUrl}/masters/sizes`, payload);
  }
  createDesign(payload: unknown): Observable<ApiResponse<Record<string, unknown>>> {
    return this.http.post<ApiResponse<Record<string, unknown>>>(`${this.baseUrl}/masters/designs`, payload);
  }
  createBrand(payload: unknown): Observable<ApiResponse<Record<string, unknown>>> {
    return this.http.post<ApiResponse<Record<string, unknown>>>(`${this.baseUrl}/masters/brands`, payload);
  }
  createHsnCode(payload: unknown): Observable<ApiResponse<Record<string, unknown>>> {
    return this.http.post<ApiResponse<Record<string, unknown>>>(`${this.baseUrl}/masters/hsn-codes`, payload);
  }
  createTaxMaster(payload: unknown): Observable<ApiResponse<Record<string, unknown>>> {
    return this.http.post<ApiResponse<Record<string, unknown>>>(`${this.baseUrl}/masters/taxes`, payload);
  }

  // --- Operations (Transfers, BOM, Production) & Supermarket Tokens ---
  getStockTransfers(): Observable<ApiResponse<unknown[]>> {
    return this.http.get<ApiResponse<unknown[]>>(`${this.baseUrl}/operations/stock-transfers`);
  }
  createStockTransfer(payload: unknown): Observable<ApiResponse<unknown>> {
    return this.http.post<ApiResponse<unknown>>(`${this.baseUrl}/operations/stock-transfers`, payload);
  }
  getBoms(): Observable<ApiResponse<unknown[]>> {
    return this.http.get<ApiResponse<unknown[]>>(`${this.baseUrl}/operations/boms`);
  }
  createBom(payload: unknown): Observable<ApiResponse<unknown>> {
    return this.http.post<ApiResponse<unknown>>(`${this.baseUrl}/operations/boms`, payload);
  }
  getProductionEntries(): Observable<ApiResponse<unknown[]>> {
    return this.http.get<ApiResponse<unknown[]>>(`${this.baseUrl}/operations/production-entries`);
  }
  postProductionEntry(payload: unknown): Observable<ApiResponse<unknown>> {
    return this.http.post<ApiResponse<unknown>>(`${this.baseUrl}/operations/production-entries`, payload);
  }
  openSupermarketToken(payload: unknown): Observable<ApiResponse<Record<string, unknown>>> {
    return this.http.post<ApiResponse<Record<string, unknown>>>(`${this.baseUrl}/supermarket-tokens/open`, payload);
  }
  addTokenFloorItems(tokenCode: string, payload: unknown): Observable<ApiResponse<Record<string, unknown>>> {
    return this.http.post<ApiResponse<Record<string, unknown>>>(`${this.baseUrl}/supermarket-tokens/${encodeURIComponent(tokenCode)}/items`, payload);
  }
  checkoutMergeToken(tokenCode: string, payload: unknown): Observable<ApiResponse<unknown>> {
    return this.http.post<ApiResponse<unknown>>(`${this.baseUrl}/supermarket-tokens/${encodeURIComponent(tokenCode)}/checkout-merge`, payload);
  }
  checkoutSplitToken(tokenCode: string, payload: unknown): Observable<ApiResponse<unknown[]>> {
    return this.http.post<ApiResponse<unknown[]>>(`${this.baseUrl}/supermarket-tokens/${encodeURIComponent(tokenCode)}/checkout-split`, payload);
  }

  // --- Batch & Expiry Engine ---
  getAvailableBatches(branchId?: number | null, includeZero = false): Observable<ApiResponse<unknown[]>> {
    const b = branchId ? `branchId=${branchId}&` : '';
    return this.http.get<ApiResponse<unknown[]>>(`${this.baseUrl}/batches/available?${b}includeZeroStock=${includeZero}`);
  }

  // --- Batch #4: Quotations, Delivery Notes, Loadsheets, Job Cards, Price Lists, UOM & Kit Bundles ---
  getQuotations(): Observable<ApiResponse<unknown[]>> {
    return this.http.get<ApiResponse<unknown[]>>(`${this.baseUrl}/commercial-extras/quotations`);
  }
  createQuotation(payload: unknown): Observable<ApiResponse<Record<string, unknown>>> {
    return this.http.post<ApiResponse<Record<string, unknown>>>(`${this.baseUrl}/commercial-extras/quotations`, payload);
  }
  convertQuotation(id: number): Observable<ApiResponse<Record<string, unknown>>> {
    return this.http.post<ApiResponse<Record<string, unknown>>>(`${this.baseUrl}/commercial-extras/quotations/${id}/convert`, {});
  }
  getDeliveryNotes(): Observable<ApiResponse<unknown[]>> {
    return this.http.get<ApiResponse<unknown[]>>(`${this.baseUrl}/commercial-extras/delivery-notes`);
  }
  createDeliveryNote(payload: unknown): Observable<ApiResponse<Record<string, unknown>>> {
    return this.http.post<ApiResponse<Record<string, unknown>>>(`${this.baseUrl}/commercial-extras/delivery-notes`, payload);
  }
  getLoadsheets(): Observable<ApiResponse<unknown[]>> {
    return this.http.get<ApiResponse<unknown[]>>(`${this.baseUrl}/commercial-extras/loadsheets`);
  }
  createLoadsheet(payload: unknown): Observable<ApiResponse<Record<string, unknown>>> {
    return this.http.post<ApiResponse<Record<string, unknown>>>(`${this.baseUrl}/commercial-extras/loadsheets`, payload);
  }
  getProcessTypes(): Observable<ApiResponse<unknown[]>> {
    return this.http.get<ApiResponse<unknown[]>>(`${this.baseUrl}/commercial-extras/process-types`);
  }
  createProcessType(payload: unknown): Observable<ApiResponse<Record<string, unknown>>> {
    return this.http.post<ApiResponse<Record<string, unknown>>>(`${this.baseUrl}/commercial-extras/process-types`, payload);
  }
  getGrades(): Observable<ApiResponse<unknown[]>> {
    return this.http.get<ApiResponse<unknown[]>>(`${this.baseUrl}/commercial-extras/grades`);
  }
  createGrade(payload: unknown): Observable<ApiResponse<Record<string, unknown>>> {
    return this.http.post<ApiResponse<Record<string, unknown>>>(`${this.baseUrl}/commercial-extras/grades`, payload);
  }
  getJobCards(): Observable<ApiResponse<unknown[]>> {
    return this.http.get<ApiResponse<unknown[]>>(`${this.baseUrl}/commercial-extras/job-cards`);
  }
  createJobCard(payload: unknown): Observable<ApiResponse<Record<string, unknown>>> {
    return this.http.post<ApiResponse<Record<string, unknown>>>(`${this.baseUrl}/commercial-extras/job-cards`, payload);
  }
  advanceJobCard(id: number, payload: unknown): Observable<ApiResponse<Record<string, unknown>>> {
    return this.http.put<ApiResponse<Record<string, unknown>>>(`${this.baseUrl}/commercial-extras/job-cards/${id}/stage`, payload);
  }
  getMaterialIssues(): Observable<ApiResponse<unknown[]>> {
    return this.http.get<ApiResponse<unknown[]>>(`${this.baseUrl}/commercial-extras/material-issues`);
  }
  issueMaterials(payload: unknown): Observable<ApiResponse<Record<string, unknown>>> {
    return this.http.post<ApiResponse<Record<string, unknown>>>(`${this.baseUrl}/commercial-extras/material-issues`, payload);
  }
  getPriceLists(): Observable<ApiResponse<unknown[]>> {
    return this.http.get<ApiResponse<unknown[]>>(`${this.baseUrl}/commercial-extras/price-lists`);
  }
  upsertPriceList(payload: unknown): Observable<ApiResponse<Record<string, unknown>>> {
    return this.http.post<ApiResponse<Record<string, unknown>>>(`${this.baseUrl}/commercial-extras/price-lists`, payload);
  }
  getUnitConversions(itemId?: number): Observable<ApiResponse<unknown[]>> {
    const q = itemId ? `?itemId=${itemId}` : '';
    return this.http.get<ApiResponse<unknown[]>>(`${this.baseUrl}/commercial-extras/unit-conversions${q}`);
  }
  saveUnitConversion(payload: unknown): Observable<ApiResponse<Record<string, unknown>>> {
    return this.http.post<ApiResponse<Record<string, unknown>>>(`${this.baseUrl}/commercial-extras/unit-conversions`, payload);
  }
  getKitBundles(): Observable<ApiResponse<unknown[]>> {
    return this.http.get<ApiResponse<unknown[]>>(`${this.baseUrl}/commercial-extras/kit-bundles`);
  }
  createKitBundle(payload: unknown): Observable<ApiResponse<Record<string, unknown>>> {
    return this.http.post<ApiResponse<Record<string, unknown>>>(`${this.baseUrl}/commercial-extras/kit-bundles`, payload);
  }
  getExpiringBatches(branchId?: number | null, withinDays = 30): Observable<ApiResponse<unknown[]>> {
    const b = branchId ? `branchId=${branchId}&` : '';
    return this.http.get<ApiResponse<unknown[]>>(`${this.baseUrl}/batches/expiring?${b}withinDays=${withinDays}`);
  }
  reconcileUnbatched(payload: unknown): Observable<ApiResponse<unknown>> {
    return this.http.post<ApiResponse<unknown>>(`${this.baseUrl}/batches/reconcile-unbatched`, payload);
  }

  // --- Full Enterprise Masters API Helpers ---
  getList<T = Record<string, any>>(path: string): Observable<ApiResponse<T[]>> {
    return this.http.get<ApiResponse<T[]>>(`${this.baseUrl}/${path}`);
  }
  postSave<T = Record<string, any>>(path: string, payload: unknown): Observable<ApiResponse<T>> {
    return this.http.post<ApiResponse<T>>(`${this.baseUrl}/${path}`, payload);
  }
  putSave<T = Record<string, any>>(path: string, payload: unknown): Observable<ApiResponse<T>> {
    return this.http.put<ApiResponse<T>>(`${this.baseUrl}/${path}`, payload);
  }
  deleteRecord(path: string, id: number): Observable<ApiResponse<unknown>> {
    return this.http.delete<ApiResponse<unknown>>(`${this.baseUrl}/${path}/${id}`);
  }
  getItemsFiltered(params: { page?: number; pageSize?: number; search?: string; categoryId?: number | null; brandId?: number | null; taxMasterId?: number | null; materialTypeId?: number | null; isActive?: boolean | null }): Observable<ApiResponse<{ items: Record<string, any>[]; totalCount: number }>> {
    const qp = new URLSearchParams();
    qp.set('page', String(params.page ?? 1));
    qp.set('pageSize', String(params.pageSize ?? 25));
    if (params.search) qp.set('search', params.search);
    if (params.categoryId) qp.set('categoryId', String(params.categoryId));
    if (params.brandId) qp.set('brandId', String(params.brandId));
    if (params.taxMasterId) qp.set('taxMasterId', String(params.taxMasterId));
    if (params.materialTypeId) qp.set('materialTypeId', String(params.materialTypeId));
    if (params.isActive !== null && params.isActive !== undefined) qp.set('isActive', String(params.isActive));
    return this.http.get<ApiResponse<{ items: Record<string, any>[]; totalCount: number }>>(`${this.baseUrl}/masters/items?${qp.toString()}`);
  }
  getItemExtras(itemId: number): Observable<ApiResponse<Record<string, any>>> {
    return this.http.get<ApiResponse<Record<string, any>>>(`${this.baseUrl}/masters/items/${itemId}/extras`);
  }
  saveItemExtras(itemId: number, payload: unknown): Observable<ApiResponse<unknown>> {
    return this.http.put<ApiResponse<unknown>>(`${this.baseUrl}/masters/items/${itemId}/extras`, payload);
  }
  bulkUpdateItemRates(payload: unknown): Observable<ApiResponse<{ updatedCount: number }>> {
    return this.http.post<ApiResponse<{ updatedCount: number }>>(`${this.baseUrl}/masters/items/bulk-rate-update`, payload);
  }
  getCustomerSnapshot(customerId: number): Observable<ApiResponse<{ outstanding: number; openBillCount: number; redeemablePoints: number }>> {
    return this.http.get<ApiResponse<{ outstanding: number; openBillCount: number; redeemablePoints: number }>>(`${this.baseUrl}/masters/customers/${customerId}/snapshot`);
  }
}
