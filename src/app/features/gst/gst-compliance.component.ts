import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { WorkContextStore } from '../../core/context/work-context.store';
import { OfaApiService } from '../../core/services/ofa-api.service';
import { PageHeaderComponent } from '../../shared/ui/page-header.component';

interface GstConfigSummary {
  id: number;
  branchId?: number | null;
  gspProvider: string;
  environment: string;
  gstin: string;
  hasApiKey: boolean;
  maskedApiKey?: string | null;
  hasApiSecret: boolean;
  hasPortalCredentials: boolean;
  maskedUsername?: string | null;
  isActive: boolean;
}

interface GstPermissionStatus {
  eInvoiceEntitled: boolean;
  eWayEntitled: boolean;
  eInvoiceSettingEnabled: boolean;
  eWaySettingEnabled: boolean;
  canConfigureKeys: boolean;
  canGenerateIrn: boolean;
  canView: boolean;
  config?: GstConfigSummary | null;
}

@Component({
  selector: 'ofa-gst-compliance',
  standalone: true,
  imports: [CommonModule, FormsModule, PageHeaderComponent],
  template: `
    <ofa-page-header
      title="GST, E-Invoice (API Key / IRN) & GSTR-1 Compliance"
      subtitle="Permission-gated GSP API Key & Secret vault, IRN generation, and live GSTR-1 / HSN / Cess reports">
    </ofa-page-header>

    <div class="tab-bar">
      <button type="button" [class.active]="tab() === 'einvoice'" (click)="tab.set('einvoice')">
        <i class="fa-solid fa-qrcode"></i> E-Invoice &amp; API Keys
        @if (status() && !status()!.eInvoiceEntitled) {
          <span class="lock-tag"><i class="fa-solid fa-lock"></i> Locked Add-On</span>
        }
      </button>
      <button type="button" [class.active]="tab() === 'gstr1'" (click)="tab.set('gstr1'); loadGstr1()">
        <i class="fa-solid fa-file-lines"></i> GSTR-1 &amp; HSN Summary
      </button>
      <button type="button" [class.active]="tab() === 'gstr2b'" (click)="tab.set('gstr2b')">
        <i class="fa-solid fa-scale-balanced"></i> GSTR-2B Purchase Matching
      </button>
    </div>

    @if (tab() === 'einvoice') {
      @if (status(); as st) {
        @if (!st.eInvoiceEntitled) {
          <div class="ofa-card locked-card">
            <div class="locked-icon"><i class="fa-solid fa-lock"></i></div>
            <div>
              <h3>E-Invoice API &amp; NIC IRN Feature Available as Permissioned Add-On</h3>
              <p>
                Your company subscription does not currently include <strong>E-Invoice (API Key / Secret &amp; IRN QR)</strong>.
                Ask your Platform SuperAdmin to enable the <code>gst.einvoice</code> entitlement on your package or tenant override
                when you are ready to connect your GSP/NIC credentials.
              </p>
            </div>
          </div>
        } @else {
          <div class="grid-two">
            <!-- Left: Encrypted GSP API Key / Secret Vault -->
            <section class="ofa-card">
              <div class="sec-head">
                <h3><i class="fa-solid fa-key"></i> GSP / NIC API Key &amp; Secret</h3>
                @if (st.config) {
                  <span class="status-pill ok">Configured ({{ st.config.environment }})</span>
                } @else {
                  <span class="status-pill warn">Not Configured</span>
                }
              </div>

              @if (st.config) {
                <div class="vault-summary">
                  <div><strong>Provider:</strong> {{ st.config.gspProvider }} · <strong>GSTIN:</strong> {{ st.config.gstin }}</div>
                  <div>
                    <strong>API Key:</strong> <code>{{ st.config.maskedApiKey || 'Set' }}</code>
                    · <strong>API Secret:</strong> <code>{{ st.config.hasApiSecret ? '******** (AES-256 Encrypted)' : 'Missing' }}</code>
                  </div>
                </div>
              }

              @if (!st.canConfigureKeys) {
                <div class="perm-lock">
                  <i class="fa-solid fa-user-shield"></i>
                  <div>
                    <strong>Restricted Permission:</strong> API Key &amp; Secret setup is available only to Company Admins or users granted
                    <code>gst.einvoice : configure_keys</code> in <em>Menu &amp; Action Permissions</em>.
                  </div>
                </div>
              } @else {
                @if (configMessage()) {
                  <div class="ok-msg">{{ configMessage() }}</div>
                }
                @if (configError()) {
                  <div class="err-msg">{{ configError() }}</div>
                }

                <form class="form-stack" (ngSubmit)="saveConfig()">
                  <div class="two-col">
                    <label>
                      <span>GSP Provider</span>
                      <select [(ngModel)]="cfgForm.gspProvider" name="gspProvider">
                        <option value="NIC">NIC Direct / IRP</option>
                        <option value="ClearTax">ClearTax GSP</option>
                        <option value="Adaequare">Adaequare GSP</option>
                        <option value="GSP_IRP">Other GSP</option>
                      </select>
                    </label>
                    <label>
                      <span>Environment</span>
                      <select [(ngModel)]="cfgForm.environment" name="env">
                        <option value="Sandbox">Sandbox (Testing)</option>
                        <option value="Production">Production (Live IRP)</option>
                      </select>
                    </label>
                  </div>

                  <div class="two-col">
                    <label>
                      <span>Company / Branch GSTIN *</span>
                      <input [(ngModel)]="cfgForm.gstin" name="gstin" placeholder="e.g. 32AABCU9603R1ZM" required />
                    </label>
                    <label>
                      <span>Apply Scope</span>
                      <select [(ngModel)]="cfgForm.branchScoped" name="branchScoped">
                        <option [ngValue]="false">Company-Wide Default</option>
                        <option [ngValue]="true">Current Branch Only</option>
                      </select>
                    </label>
                  </div>

                  <div class="two-col">
                    <label>
                      <span>API Key (Client ID) *</span>
                      <input [(ngModel)]="cfgForm.apiKey" name="apiKey" type="password" placeholder="Enter GSP Client ID / API Key" />
                    </label>
                    <label>
                      <span>API Secret (Client Secret) *</span>
                      <input [(ngModel)]="cfgForm.apiSecret" name="apiSecret" type="password" placeholder="Enter GSP Client Secret" />
                    </label>
                  </div>

                  <div class="two-col">
                    <label>
                      <span>NIC Portal Username (Optional)</span>
                      <input [(ngModel)]="cfgForm.portalUsername" name="portalUsername" placeholder="IRP API Username" />
                    </label>
                    <label>
                      <span>NIC Portal Password (Optional)</span>
                      <input [(ngModel)]="cfgForm.portalPassword" name="portalPassword" type="password" placeholder="IRP API Password" />
                    </label>
                  </div>

                  <button type="submit" class="ofa-btn ofa-btn-primary">
                    <i class="fa-solid fa-shield-halved"></i> Encrypt &amp; Save API Credentials
                  </button>
                </form>
              }
            </section>

            <!-- Right: Generate IRN from Sales Invoice -->
            <section class="ofa-card">
              <h3><i class="fa-solid fa-bolt"></i> Generate E-Invoice (IRN &amp; QR)</h3>

              @if (!st.canGenerateIrn) {
                <div class="perm-lock">
                  <i class="fa-solid fa-lock"></i>
                  <div>
                    <strong>Action Restricted:</strong> Ask your Admin to grant <code>gst.einvoice : generate_irn</code> to generate IRNs.
                  </div>
                </div>
              } @else {
                <div class="gen-form">
                  <label>
                    <span>Select Sales Invoice</span>
                    <select [(ngModel)]="selectedSalesId">
                      <option [ngValue]="0">Choose an invoice...</option>
                      @for (s of salesRows(); track s['id']) {
                        <option [ngValue]="s['id']">{{ s['invoiceNumber'] }} · {{ s['customerName'] }} (₹{{ s['grandTotal'] }})</option>
                      }
                    </select>
                  </label>
                  <label>
                    <span>Supply Type</span>
                    <select [(ngModel)]="supplyType">
                      <option [ngValue]="1">B2B</option>
                      <option [ngValue]="2">SEZ with Payment</option>
                      <option [ngValue]="3">SEZ without Payment</option>
                      <option [ngValue]="4">Export with Payment</option>
                      <option [ngValue]="5">Export without Payment</option>
                      <option [ngValue]="6">Deemed Export</option>
                    </select>
                  </label>
                  <button type="button" class="ofa-btn ofa-btn-primary" [disabled]="!selectedSalesId" (click)="generateIrn()">
                    Generate NIC IRN
                  </button>
                </div>

                @if (irnError()) {
                  <div class="err-msg">{{ irnError() }}</div>
                }
              }

              <h4 style="margin:1rem 0 0.5rem;">Recent E-Invoice IRN Log</h4>
              <table class="erp-table">
                <thead>
                  <tr><th>Inv #</th><th>Status</th><th>IRN / Ack</th></tr>
                </thead>
                <tbody>
                  @for (r of eInvoiceRecords(); track r['id']) {
                    <tr>
                      <td><strong>{{ r['sourceDocumentNumber'] }}</strong></td>
                      <td><span class="status-pill ok">{{ r['status'] }}</span></td>
                      <td><code>{{ r['irn'] }}</code><br><small>Ack: {{ r['ackNumber'] }}</small></td>
                    </tr>
                  }
                  @if (eInvoiceRecords().length === 0) {
                    <tr><td colspan="3" class="muted">No E-Invoices generated yet.</td></tr>
                  }
                </tbody>
              </table>
            </section>
          </div>
        }
      }
    }

    @if (tab() === 'gstr1') {
      <div class="ofa-card filter-row">
        <input type="date" [(ngModel)]="fromDate" />
        <input type="date" [(ngModel)]="toDate" />
        <button type="button" class="ofa-btn ofa-btn-primary" (click)="loadGstr1()">Refresh GSTR-1</button>
      </div>

      @if (gstr1(); as g) {
        <div class="kpi-grid">
          <div class="ofa-card"><strong>B2B Invoices ({{ g['b2BCount'] }})</strong><div class="kpi-val">₹{{ $any(g)['b2BTotal'] | number:'1.2-2' }}</div></div>
          <div class="ofa-card"><strong>B2C Invoices ({{ g['b2CCount'] }})</strong><div class="kpi-val">₹{{ $any(g)['b2CTotal'] | number:'1.2-2' }}</div></div>
          <div class="ofa-card"><strong>Credit Notes / CDNR ({{ g['cdnrCount'] }})</strong><div class="kpi-val">₹{{ $any(g)['cdnrTotal'] | number:'1.2-2' }}</div></div>
          <div class="ofa-card"><strong>Total Cess + CigCess</strong><div class="kpi-val">₹{{ ((+$any(g['totalCess'])) + (+$any(g['totalCigaretteCess']))) | number:'1.2-2' }}</div></div>
        </div>

        <div class="ofa-card">
          <h3>HSN-Wise GST &amp; Cess Summary</h3>
          <table class="erp-table">
            <thead>
              <tr>
                <th>HSN Code</th>
                <th class="num">Qty</th>
                <th class="num">Taxable</th>
                <th class="num">CGST</th>
                <th class="num">SGST</th>
                <th class="num">IGST</th>
                <th class="num">Cess</th>
                <th class="num">Total Value</th>
              </tr>
            </thead>
            <tbody>
              @for (h of $any(g['hsnSummary']); track h['hsnCode']) {
                <tr>
                  <td><code>{{ h['hsnCode'] }}</code></td>
                  <td class="num">{{ h['totalQuantity'] | number:'1.2-2' }}</td>
                  <td class="num">{{ h['taxableValue'] | number:'1.2-2' }}</td>
                  <td class="num">{{ h['cgstAmount'] | number:'1.2-2' }}</td>
                  <td class="num">{{ h['sgstAmount'] | number:'1.2-2' }}</td>
                  <td class="num">{{ h['igstAmount'] | number:'1.2-2' }}</td>
                  <td class="num">{{ h['cessAmount'] | number:'1.2-2' }}</td>
                  <td class="num"><strong>{{ h['totalValue'] | number:'1.2-2' }}</strong></td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      }
    }

    @if (tab() === 'gstr2b') {
      <div class="ofa-card">
        <div class="filter-row" style="flex-wrap:wrap;">
          <input type="date" [(ngModel)]="fromDate" />
          <input type="date" [(ngModel)]="toDate" />
          <input type="file" accept=".csv,.json" (change)="onGstr2bFilePicked($event)" />
          <button type="button" class="ofa-btn ofa-btn-outline" (click)="loadSampleGstr2b()">Load Sample Portal Rows</button>
          <button type="button" class="ofa-btn ofa-btn-primary" (click)="runGstr2bMatch()">Match Against ERP Purchases</button>
        </div>
        <textarea
          rows="4"
          [(ngModel)]="gstr2bRawText"
          placeholder="Paste GSTR-2B JSON (GSTN docdata.b2b) or CSV: SupplierGSTIN,SupplierName,InvoiceNo,YYYY-MM-DD,Taxable,IGST,CGST,SGST,Cess"
          style="width:100%;font-family:monospace;font-size:0.8rem;padding:0.5rem;border:1px solid var(--ofa-border);border-radius:7px;"></textarea>
      </div>

      @if (gstr2bReport(); as rep) {
        <div class="kpi-grid" style="margin-top:0.85rem;">
          <div class="ofa-card"><strong>Matched</strong><div class="kpi-val" style="color:#16a34a;">{{ rep['matchedCount'] }}</div></div>
          <div class="ofa-card"><strong>Value Mismatch</strong><div class="kpi-val" style="color:#b45309;">{{ rep['mismatchedCount'] }}</div></div>
          <div class="ofa-card"><strong>Missing in Books / 2B</strong><div class="kpi-val">{{ rep['missingInBooksCount'] }} / {{ rep['missingInPortalCount'] }}</div></div>
          <div class="ofa-card"><strong>Matched ITC vs At-Risk ITC</strong><div class="kpi-val">₹{{ $any(rep)['matchedItcAmount'] | number:'1.2-2' }} / ₹{{ $any(rep)['atRiskItcAmount'] | number:'1.2-2' }}</div></div>
        </div>

        <div class="ofa-card">
          <table class="erp-table">
            <thead>
              <tr><th>Status</th><th>Supplier GSTIN / Name</th><th>Inv #</th><th>Date</th><th class="num">Book Tax (₹)</th><th class="num">2B Tax (₹)</th><th class="num">Variance</th><th>Notes</th></tr>
            </thead>
            <tbody>
              @for (r of $any(rep['rows']); track $index) {
                <tr>
                  <td><span class="status-pill" [class.ok]="r['status'] === 'MATCHED'" [class.warn]="r['status'] !== 'MATCHED'">{{ r['status'] }}</span></td>
                  <td><strong>{{ r['supplierName'] }}</strong><br><small>{{ r['supplierGstin'] }}</small></td>
                  <td>{{ r['invoiceNumber'] }}</td>
                  <td>{{ r['invoiceDate'] }}</td>
                  <td class="num">{{ r['bookTax'] | number:'1.2-2' }}</td>
                  <td class="num">{{ r['portalTax'] | number:'1.2-2' }}</td>
                  <td class="num"><strong>{{ r['varianceAmount'] | number:'1.2-2' }}</strong></td>
                  <td>{{ r['notes'] }}</td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      }
    }
  `,
  styles: [`
    .tab-bar { display: flex; gap: 0.5rem; margin-bottom: 1rem; }
    .tab-bar button { padding: 0.5rem 0.9rem; border: 1px solid var(--ofa-border); border-radius: 8px; background: var(--ofa-surface); cursor: pointer; font-weight: 600; display: inline-flex; align-items: center; gap: 0.45rem; }
    .tab-bar button.active { background: var(--ofa-primary); color: #fff; border-color: var(--ofa-primary); }
    .lock-tag { font-size: 0.72rem; background: #fef3c7; color: #b45309; padding: 0.1rem 0.45rem; border-radius: 999px; }
    .locked-card { display: flex; gap: 1rem; align-items: center; border-left: 4px solid #f59e0b; background: #fffbeb; }
    .locked-icon { width: 3rem; height: 3rem; border-radius: 12px; display: grid; place-items: center; background: #fef3c7; color: #b45309; font-size: 1.35rem; flex-shrink: 0; }
    .grid-two { display: grid; grid-template-columns: 1fr 1fr; gap: 1rem; align-items: start; }
    .sec-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.75rem; }
    .sec-head h3, h3 { margin: 0; font-size: 1rem; display: flex; align-items: center; gap: 0.45rem; }
    .status-pill { font-size: 0.75rem; padding: 0.15rem 0.5rem; border-radius: 999px; font-weight: 600; }
    .status-pill.ok { background: #dcfce7; color: #166534; }
    .status-pill.warn { background: #fef3c7; color: #b45309; }
    .vault-summary { padding: 0.65rem; border-radius: 8px; background: #f8fafc; border: 1px solid var(--ofa-border); margin-bottom: 0.85rem; font-size: 0.84rem; display: flex; flex-direction: column; gap: 0.25rem; }
    .perm-lock { display: flex; gap: 0.75rem; align-items: center; padding: 0.75rem; border-radius: 8px; background: #fef2f2; color: #991b1b; border: 1px solid #fecaca; font-size: 0.86rem; }
    .form-stack { display: flex; flex-direction: column; gap: 0.75rem; }
    .two-col { display: grid; grid-template-columns: 1fr 1fr; gap: 0.65rem; }
    label { display: flex; flex-direction: column; gap: 0.25rem; font-size: 0.8rem; font-weight: 600; }
    input, select { padding: 0.42rem 0.6rem; border: 1px solid var(--ofa-border); border-radius: 7px; }
    .gen-form { display: flex; flex-direction: column; gap: 0.65rem; margin-top: 0.65rem; }
    .ok-msg { color: #166534; background: #dcfce7; padding: 0.45rem 0.65rem; border-radius: 7px; margin-bottom: 0.5rem; font-size: 0.84rem; }
    .err-msg { color: #991b1b; background: #fee2e2; padding: 0.45rem 0.65rem; border-radius: 7px; margin: 0.5rem 0; font-size: 0.84rem; }
    .filter-row { display: flex; gap: 0.65rem; margin-bottom: 1rem; align-items: center; }
    .kpi-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 0.85rem; margin-bottom: 1rem; }
    .kpi-val { font-size: 1.25rem; font-weight: 700; margin-top: 0.25rem; }
    .erp-table { width: 100%; border-collapse: collapse; font-size: 0.84rem; margin-top: 0.5rem; }
    .erp-table th, .erp-table td { padding: 0.45rem 0.55rem; border-bottom: 1px solid var(--ofa-border); text-align: left; }
    .erp-table th.num, .erp-table td.num { text-align: right; }
    .muted { color: var(--ofa-muted); text-align: center; }
    @media (max-width: 960px) { .grid-two, .two-col { grid-template-columns: 1fr; } }
  `]
})
export class GstComplianceComponent implements OnInit {
  private readonly api = inject(OfaApiService);
  private readonly context = inject(WorkContextStore);

  readonly tab = signal<'einvoice' | 'gstr1' | 'gstr2b'>('einvoice');
  readonly gstr2bReport = signal<Record<string, any> | null>(null);
  gstr2bRawText = '';
  readonly status = signal<GstPermissionStatus | null>(null);
  readonly salesRows = signal<Record<string, unknown>[]>([]);
  readonly eInvoiceRecords = signal<Record<string, unknown>[]>([]);
  readonly gstr1 = signal<Record<string, unknown> | null>(null);
  readonly configMessage = signal('');
  readonly configError = signal('');
  readonly irnError = signal('');

  selectedSalesId = 0;
  supplyType = 1;
  fromDate = new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().slice(0, 10);
  toDate = new Date().toISOString().slice(0, 10);

  cfgForm = {
    gspProvider: 'NIC',
    environment: 'Sandbox',
    gstin: '',
    branchScoped: false,
    apiKey: '',
    apiSecret: '',
    portalUsername: '',
    portalPassword: ''
  };

  ngOnInit(): void {
    this.loadStatus();
  }

  loadStatus(): void {
    const branchId = this.context.branchId();
    this.api.getGstStatus(branchId).subscribe(res => {
      if (res.success && res.data) {
        const st = res.data as unknown as GstPermissionStatus;
        this.status.set(st);
        if (st.config) {
          this.cfgForm.gspProvider = st.config.gspProvider;
          this.cfgForm.environment = st.config.environment;
          this.cfgForm.gstin = st.config.gstin;
          this.cfgForm.branchScoped = st.config.branchId != null;
        }
        if (st.eInvoiceEntitled) {
          this.loadRecordsAndSales();
        }
      }
    });
  }

  loadRecordsAndSales(): void {
    this.api.getEInvoiceRecords().subscribe(res => {
      if (res.success && res.data) this.eInvoiceRecords.set(res.data as Record<string, unknown>[]);
    });
    this.api.getSales(1, 50, { branchId: this.context.branchId() }).subscribe(res => {
      if (res.success && res.data) this.salesRows.set(res.data.items as Record<string, unknown>[]);
    });
  }

  saveConfig(): void {
    this.configMessage.set('');
    this.configError.set('');
    this.api.saveGstConfig({
      branchId: this.cfgForm.branchScoped ? this.context.branchId() : null,
      gspProvider: this.cfgForm.gspProvider,
      environment: this.cfgForm.environment,
      gstin: this.cfgForm.gstin,
      apiKey: this.cfgForm.apiKey || null,
      apiSecret: this.cfgForm.apiSecret || null,
      portalUsername: this.cfgForm.portalUsername || null,
      portalPassword: this.cfgForm.portalPassword || null,
      isActive: true
    }).subscribe({
      next: res => {
        if (res.success) {
          this.configMessage.set('Encrypted GSP API Key & Secret saved securely.');
          this.cfgForm.apiKey = '';
          this.cfgForm.apiSecret = '';
          this.cfgForm.portalPassword = '';
          this.loadStatus();
        }
      },
      error: err => {
        this.configError.set(err?.error?.message ?? 'Failed to save API credentials.');
      }
    });
  }

  generateIrn(): void {
    this.irnError.set('');
    if (!this.selectedSalesId) return;
    this.api.generateEInvoiceFromSales(this.selectedSalesId, this.supplyType).subscribe({
      next: res => {
        if (res.success) this.loadRecordsAndSales();
      },
      error: err => {
        this.irnError.set(err?.error?.message ?? 'Failed to generate E-Invoice IRN.');
      }
    });
  }

  loadGstr1(): void {
    this.api.getGstr1Summary(this.fromDate, this.toDate, this.context.branchId()).subscribe(res => {
      if (res.success && res.data) this.gstr1.set(res.data);
    });
  }

  loadSampleGstr2b(): void {
    this.gstr2bRawText = [
      '32AAACS1234F1Z5,Sample Supplier Pvt Ltd,SUP-901,' + this.toDate + ',2000,0,180,180,0',
      '32AAACX9999K1Z1,Portal Vendor Co,PORTAL-55,' + this.toDate + ',1000,180,0,0,0'
    ].join('\n');
    this.runGstr2bMatch();
  }

  onGstr2bFilePicked(ev: Event): void {
    const file = (ev.target as HTMLInputElement).files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      this.gstr2bRawText = String(reader.result ?? '');
      this.runGstr2bMatch();
    };
    reader.readAsText(file);
  }

  runGstr2bMatch(): void {
    const entries = this.parseGstr2bInput(this.gstr2bRawText);
    this.api.matchGstr2b({
      branchId: this.context.branchId(),
      fromDate: this.fromDate,
      toDate: this.toDate,
      portalEntries: entries
    }).subscribe(res => {
      if (res.success && res.data) this.gstr2bReport.set(res.data);
    });
  }

  private parseGstr2bInput(raw: string): Record<string, any>[] {
    const text = (raw || '').trim();
    if (!text) return [];
    if (text.startsWith('{') || text.startsWith('[')) {
      try {
        const parsed = JSON.parse(text);
        if (Array.isArray(parsed)) return parsed;
        const b2b = parsed?.data?.docdata?.b2b ?? parsed?.docdata?.b2b ?? [];
        const out: Record<string, any>[] = [];
        for (const sup of b2b) {
          for (const inv of sup.inv ?? []) {
            out.push({
              supplierGstin: sup.ctin ?? '',
              supplierName: sup.trdnm ?? sup.ctin ?? '',
              invoiceNumber: inv.inum ?? '',
              invoiceDate: this.normalizeGstnDate(inv.dt),
              taxableValue: Number(inv.txval ?? 0),
              igstAmount: Number(inv.igst ?? 0),
              cgstAmount: Number(inv.cgst ?? 0),
              sgstAmount: Number(inv.sgst ?? 0),
              cessAmount: Number(inv.cess ?? 0)
            });
          }
        }
        return out;
      } catch {
        return [];
      }
    }
    return text.split(/\r?\n/).map(line => line.trim()).filter(Boolean).map(line => {
      const cols = line.split(',').map(c => c.trim());
      return {
        supplierGstin: cols[0] ?? '',
        supplierName: cols[1] ?? '',
        invoiceNumber: cols[2] ?? '',
        invoiceDate: cols[3] || this.toDate,
        taxableValue: Number(cols[4] ?? 0),
        igstAmount: Number(cols[5] ?? 0),
        cgstAmount: Number(cols[6] ?? 0),
        sgstAmount: Number(cols[7] ?? 0),
        cessAmount: Number(cols[8] ?? 0)
      };
    });
  }

  private normalizeGstnDate(dt?: string): string {
    if (!dt) return this.toDate;
    const m = /^(\d{2})-(\d{2})-(\d{4})$/.exec(dt.trim());
    return m ? `${m[3]}-${m[2]}-${m[1]}` : dt;
  }
}
