import { CommonModule } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { SettingCatalogueItem, TenantSettingPolicyItem } from '../../../core/models/api-response.model';
import { OfaApiService } from '../../../core/services/ofa-api.service';
import { PageHeaderComponent } from '../../../shared/ui/page-header.component';

interface TenantSummaryRow {
  id: number;
  tenantKey: string;
  companyName: string;
  countryCode: string;
  currencyCode: string;
  status: number;
  entitlementsVersion: number;
  settingsVersion: number;
  packageId?: number | null;
  packageCode?: string | null;
  packageName?: string | null;
}

interface PackageOption {
  id: number;
  code: string;
  name: string;
  moduleKeys: string[];
  allowedSettingKeys?: string[];
  initialSettingValues?: Record<string, unknown>;
}

interface PolicyDraft {
  isAllowed: boolean;
  initialValue: unknown;
}

const SECTION_TITLES: Record<string, { title: string; icon: string }> = {
  company: { title: 'Company & Appearance', icon: 'fa-solid fa-building' },
  inventory: { title: 'Inventory, Attributes & Barcodes', icon: 'fa-solid fa-boxes-stacked' },
  partners: { title: 'Customers, Suppliers, Geo & Credit', icon: 'fa-solid fa-address-book' },
  sales: { title: 'Sales & Billing', icon: 'fa-solid fa-cart-shopping' },
  purchase: { title: 'Purchase & Costing', icon: 'fa-solid fa-bag-shopping' },
  accounting: { title: 'Accounting & Vouchers', icon: 'fa-solid fa-scale-balanced' },
  tax: { title: 'GST, Cess & E-Compliance', icon: 'fa-solid fa-percent' },
  documents: { title: 'Bill Types & Printing', icon: 'fa-solid fa-file-invoice' },
  production: { title: 'Production (BOM)', icon: 'fa-solid fa-industry' },
  branchSync: { title: 'Multi-Branch Auto-Sync', icon: 'fa-solid fa-code-branch' }
};

@Component({
  selector: 'ofa-tenants',
  standalone: true,
  imports: [CommonModule, FormsModule, PageHeaderComponent],
  template: `
    <ofa-page-header
      title="Tenant Provisioning & Settings Policy"
      subtitle="Create isolated tenant databases, assign subscription packages, and choose which settings each tenant can use and configure">
      <button class="ofa-btn ofa-btn-primary" (click)="toggleCreateForm()">
        <i class="fa-solid" [class.fa-plus]="!showForm()" [class.fa-xmark]="showForm()"></i>
        {{ showForm() ? ' Close Form' : ' + Create Tenant' }}
      </button>
    </ofa-page-header>

    @if (statusMessage()) {
      <div class="ofa-card banner-msg">
        <i class="fa-solid fa-circle-check"></i>
        <span>{{ statusMessage() }}</span>
      </div>
    }

    @if (showForm()) {
      <form class="ofa-card create-panel" (ngSubmit)="createTenant()">
        <h3 class="panel-title">
          <i class="fa-solid fa-server"></i> Step 1: Tenant Identity, Database & Package
        </h3>
        <div class="form-grid">
          <label>
            <span>Tenant Key *</span>
            <input [(ngModel)]="form.tenantKey" name="tenantKey" placeholder="e.g. msa2026" required />
          </label>
          <label>
            <span>Company Legal Name *</span>
            <input [(ngModel)]="form.companyName" name="companyName" placeholder="e.g. MSA Traders Pvt Ltd" required />
          </label>
          <label>
            <span>Subscription Package *</span>
            <select [(ngModel)]="form.packageId" (ngModelChange)="applyPackagePresetToDraft(+$event)" name="packageId" required>
              @for (pkg of packages(); track pkg.id) {
                <option [ngValue]="pkg.id">{{ pkg.name }} ({{ pkg.code }})</option>
              }
              @if (packages().length === 0) {
                <option [ngValue]="1">Default Package #1</option>
              }
            </select>
          </label>
          <label>
            <span>Country / Currency</span>
            <div class="inline-pair">
              <input [(ngModel)]="form.countryCode" name="countryCode" placeholder="IN" required />
              <input [(ngModel)]="form.currencyCode" name="currencyCode" placeholder="INR" required />
            </div>
          </label>
          <label>
            <span>Admin Username *</span>
            <input [(ngModel)]="form.adminUsername" name="adminUsername" required />
          </label>
          <label>
            <span>Admin Full Name *</span>
            <input [(ngModel)]="form.adminFullName" name="adminFullName" required />
          </label>
          <label>
            <span>Admin Email *</span>
            <input [(ngModel)]="form.adminEmail" name="adminEmail" required />
          </label>
          <label>
            <span>Admin Password *</span>
            <input [(ngModel)]="form.adminPassword" name="adminPassword" type="password" placeholder="Min 8 chars" required />
          </label>
        </div>

        <div class="policy-header">
          <div>
            <h3 class="panel-title">
              <i class="fa-solid fa-sliders"></i> Step 2: Select Allowed Settings & Initial Defaults for This Tenant
            </h3>
            <p class="muted-note">
              Ticked settings appear in the tenant's login Settings Hub so their admin can turn features ON/OFF. Unticked settings stay hidden and locked for this tenant.
            </p>
          </div>
          <div class="policy-actions">
            <input type="search" [(ngModel)]="catalogueSearch" name="catalogueSearch" placeholder="Search settings..." />
            <button type="button" class="ofa-btn" (click)="setAllDraftAllowed(true)">Allow All</button>
            <button type="button" class="ofa-btn" (click)="setAllDraftAllowed(false)">Hide All</button>
          </div>
        </div>

        <div class="section-pills">
          @for (sec of sectionKeys(); track sec) {
            <button
              type="button"
              class="sec-pill"
              [class.active]="activeSection() === sec"
              (click)="activeSection.set(sec)">
              <i [class]="sectionMeta(sec).icon"></i>
              <span>{{ sectionMeta(sec).title }}</span>
              <span class="count-chip">{{ countAllowedInSection(sec) }}/{{ countTotalInSection(sec) }}</span>
            </button>
          }
        </div>

        <div class="policy-table-wrap">
          <div class="sec-bar">
            <strong>
              <i [class]="sectionMeta(activeSection()).icon"></i>
              {{ sectionMeta(activeSection()).title }}
            </strong>
            <div class="sec-bar-btns">
              <button type="button" class="mini-btn" (click)="setSectionAllowed(activeSection(), true)">Enable Section</button>
              <button type="button" class="mini-btn" (click)="setSectionAllowed(activeSection(), false)">Hide Section</button>
            </div>
          </div>

          @for (item of visibleCatalogueItems(); track item.key) {
            <div class="policy-row">
              <label class="allow-check">
                <input
                  type="checkbox"
                  [checked]="getDraft(item).isAllowed"
                  (change)="toggleDraftAllowed(item, $any($event.target).checked)" />
                <span>Allow</span>
              </label>

              <div class="item-info">
                <div class="item-title">
                  <i [class]="item.icon" class="item-icon"></i>
                  <span>{{ item.label }}</span>
                  <span class="ml-sub">{{ item.labelMl }}</span>
                </div>
                <div class="item-desc">{{ item.description }}</div>
              </div>

              <div class="initial-ctrl">
                <small>Initial Default</small>
                @switch (item.dataType) {
                  @case (1) {
                    <label class="bool-inline">
                      <input
                        type="checkbox"
                        [checked]="getDraft(item).initialValue === true"
                        (change)="setDraftInitial(item, $any($event.target).checked)" />
                      <span>{{ getDraft(item).initialValue === true ? 'ON' : 'OFF' }}</span>
                    </label>
                  }
                  @case (7) {
                    <select
                      [ngModel]="getDraft(item).initialValue"
                      [ngModelOptions]="{ standalone: true }"
                      (ngModelChange)="setDraftInitial(item, $event)">
                      @for (opt of item.options ?? []; track opt) {
                        <option [value]="opt">{{ opt }}</option>
                      }
                    </select>
                  }
                  @case (2) {
                    <input
                      type="number"
                      [ngModel]="getDraft(item).initialValue"
                      [ngModelOptions]="{ standalone: true }"
                      (ngModelChange)="setDraftInitial(item, +$event)" />
                  }
                  @case (3) {
                    <input
                      type="number"
                      step="0.01"
                      [ngModel]="getDraft(item).initialValue"
                      [ngModelOptions]="{ standalone: true }"
                      (ngModelChange)="setDraftInitial(item, +$event)" />
                  }
                  @default {
                    <input
                      type="text"
                      [ngModel]="getDraft(item).initialValue"
                      [ngModelOptions]="{ standalone: true }"
                      (ngModelChange)="setDraftInitial(item, $event)" />
                  }
                }
              </div>
            </div>
          }
        </div>

        <div class="submit-row">
          <button type="submit" class="ofa-btn ofa-btn-primary">
            <i class="fa-solid fa-rocket"></i> Provision Tenant with Selected Settings
          </button>
        </div>
      </form>
    }

    @if (editingTenant()) {
      <div class="ofa-card create-panel">
        <div class="policy-header">
          <div>
            <h3 class="panel-title">
              <i class="fa-solid fa-user-gear"></i>
              Settings Policy for: {{ editingTenant()!.companyName }} ({{ editingTenant()!.tenantKey }})
            </h3>
            <p class="muted-note">Control which settings are visible to this tenant after login.</p>
          </div>
          <div class="policy-actions">
            <button type="button" class="ofa-btn" (click)="editingTenant.set(null)">Close</button>
            <button type="button" class="ofa-btn ofa-btn-primary" (click)="saveExistingPolicy()">
              <i class="fa-solid fa-floppy-disk"></i> Save Policy
            </button>
          </div>
        </div>

        <div class="section-pills">
          @for (sec of sectionKeys(); track sec) {
            <button
              type="button"
              class="sec-pill"
              [class.active]="activeSection() === sec"
              (click)="activeSection.set(sec)">
              <i [class]="sectionMeta(sec).icon"></i>
              <span>{{ sectionMeta(sec).title }}</span>
              <span class="count-chip">{{ countAllowedInSection(sec) }}/{{ countTotalInSection(sec) }}</span>
            </button>
          }
        </div>

        <div class="policy-table-wrap">
          @for (item of visibleCatalogueItems(); track item.key) {
            <div class="policy-row">
              <label class="allow-check">
                <input
                  type="checkbox"
                  [checked]="getDraft(item).isAllowed"
                  (change)="toggleDraftAllowed(item, $any($event.target).checked)" />
                <span>Allow</span>
              </label>
              <div class="item-info">
                <div class="item-title">
                  <i [class]="item.icon" class="item-icon"></i>
                  <span>{{ item.label }}</span>
                  <span class="ml-sub">{{ item.labelMl }}</span>
                </div>
                <div class="item-desc">{{ item.description }}</div>
              </div>
              <div class="initial-ctrl">
                <small>Seeded Default</small>
                <span class="ofa-badge">{{ getDraft(item).initialValue }}</span>
              </div>
            </div>
          }
        </div>
      </div>
    }

    <div class="ofa-card">
      <table class="tenants-table">
        <thead>
          <tr>
            <th>ID</th>
            <th>Tenant Key</th>
            <th>Company Name</th>
            <th>Subscription Package</th>
            <th>Country</th>
            <th>Status</th>
            <th>Settings Ver</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          @for (t of tenants(); track t.id) {
            <tr>
              <td>#{{ t.id }}</td>
              <td><code>{{ t.tenantKey }}</code></td>
              <td><strong>{{ t.companyName }}</strong></td>
              <td>
                <select
                  class="pkg-inline-sel"
                  [ngModel]="t.packageId"
                  (ngModelChange)="onChangeTenantPackage(t, +$event)"
                  title="Switch Tenant Package & Auto-Sync Menus / Features">
                  @for (pkg of packages(); track pkg.id) {
                    <option [ngValue]="pkg.id">{{ pkg.name }} ({{ pkg.code }})</option>
                  }
                </select>
              </td>
              <td>
                <div>{{ t.countryCode }} · {{ t.currencyCode }}</div>
                <select class="pkg-inline-sel" style="margin-top:0.25rem;" [ngModel]="regionFor(t)" (ngModelChange)="onChangeRegionPreset(t, $event)" title="Apply Country / Tax / Language Preset">
                  <option value="India_GST">🇮🇳 India (GST · INR · Malayalam)</option>
                  <option value="Gulf_VAT_KSA">🇸🇦 KSA (15% VAT · SAR · Arabic + ZATCA QR)</option>
                  <option value="Gulf_VAT_UAE">🇦🇪 UAE (5% VAT · AED · Arabic + QR)</option>
                  <option value="Gulf_VAT_OMN">🇴🇲 Oman (5% VAT · OMR · Arabic)</option>
                  <option value="Gulf_VAT_BHR">🇧🇭 Bahrain (10% VAT · BHD · Arabic)</option>
                </select>
              </td>
              <td><span class="ofa-badge">{{ statusLabel(t.status) }}</span></td>
              <td>v{{ t.settingsVersion }}</td>
              <td>
                <div style="display:flex;gap:0.4rem;flex-wrap:wrap;">
                  <button type="button" class="mini-btn" (click)="openPolicyEditor(t)">
                    <i class="fa-solid fa-sliders"></i> Settings Policy
                  </button>
                  <button type="button" class="mini-btn" style="border-color:var(--ofa-primary);color:var(--ofa-primary);" [disabled]="seedingId() === t.id" (click)="seedFullDemo(t)">
                    <i class="fa-solid fa-database"></i> {{ seedingId() === t.id ? 'Seeding...' : 'Seed 6k Demo Data' }}
                  </button>
                </div>
              </td>
            </tr>
          }
          @if (tenants().length === 0) {
            <tr>
              <td colspan="8" class="empty-cell">No tenants created yet. Click "+ Create Tenant" to provision one.</td>
            </tr>
          }
        </tbody>
      </table>
    </div>
  `,
  styles: [`
    .banner-msg { display: flex; align-items: center; gap: 0.5rem; margin-bottom: 1rem; color: var(--ofa-primary); font-weight: 600; }
    .create-panel { margin-bottom: 1.15rem; }
    .panel-title { margin: 0 0 0.75rem; font-size: 1rem; display: flex; align-items: center; gap: 0.5rem; }
    .muted-note { margin: 0 0 0.75rem; font-size: 0.84rem; color: var(--ofa-muted); }
    .form-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(210px, 1fr)); gap: 0.75rem; margin-bottom: 1.25rem; }
    .form-grid label { display: flex; flex-direction: column; gap: 0.25rem; font-size: 0.82rem; font-weight: 600; }
    .form-grid input, .form-grid select, .policy-actions input, .initial-ctrl input, .initial-ctrl select {
      padding: 0.45rem 0.65rem; border: 1px solid var(--ofa-border); border-radius: 7px; font-size: 0.88rem;
    }
    .inline-pair { display: grid; grid-template-columns: 1fr 1fr; gap: 0.4rem; }
    .policy-header { display: flex; justify-content: space-between; align-items: flex-start; gap: 1rem; flex-wrap: wrap; border-top: 1px solid var(--ofa-border); padding-top: 1rem; }
    .policy-actions { display: flex; gap: 0.5rem; align-items: center; flex-wrap: wrap; }
    .section-pills { display: flex; flex-wrap: wrap; gap: 0.45rem; margin: 0.75rem 0; }
    .sec-pill { display: inline-flex; align-items: center; gap: 0.4rem; padding: 0.4rem 0.7rem; border: 1px solid var(--ofa-border); border-radius: 999px; background: var(--ofa-surface); cursor: pointer; font-size: 0.82rem; }
    .sec-pill.active { background: var(--ofa-primary); color: #fff; border-color: var(--ofa-primary); }
    .count-chip { font-size: 0.72rem; opacity: 0.85; padding: 0.05rem 0.35rem; border-radius: 999px; background: rgba(0,0,0,0.08); }
    .policy-table-wrap { border: 1px solid var(--ofa-border); border-radius: 10px; overflow: hidden; }
    .sec-bar { display: flex; justify-content: space-between; align-items: center; padding: 0.6rem 0.85rem; background: var(--ofa-bg-subtle, #f8fafc); border-bottom: 1px solid var(--ofa-border); }
    .sec-bar-btns { display: flex; gap: 0.4rem; }
    .mini-btn { padding: 0.3rem 0.65rem; border: 1px solid var(--ofa-border); border-radius: 6px; background: var(--ofa-surface); cursor: pointer; font-size: 0.8rem; display: inline-flex; align-items: center; gap: 0.35rem; }
    .policy-row { display: grid; grid-template-columns: 82px 1fr 180px; gap: 0.85rem; align-items: center; padding: 0.65rem 0.85rem; border-bottom: 1px solid var(--ofa-border); }
    .policy-row:last-child { border-bottom: none; }
    .allow-check { display: inline-flex; align-items: center; gap: 0.4rem; font-weight: 600; font-size: 0.82rem; cursor: pointer; }
    .item-title { font-weight: 600; display: flex; align-items: center; gap: 0.45rem; flex-wrap: wrap; }
    .item-icon { color: var(--ofa-primary); width: 1.1rem; text-align: center; }
    .ml-sub { font-size: 0.8rem; font-weight: 500; color: var(--ofa-muted); }
    .item-desc { font-size: 0.8rem; color: var(--ofa-muted); margin-top: 0.15rem; }
    .initial-ctrl { display: flex; flex-direction: column; gap: 0.2rem; font-size: 0.78rem; }
    .bool-inline { display: inline-flex; align-items: center; gap: 0.4rem; font-weight: 600; cursor: pointer; }
    .submit-row { display: flex; justify-content: flex-end; margin-top: 1rem; }
    .tenants-table { width: 100%; border-collapse: collapse; font-size: 0.88rem; }
    .tenants-table th, .tenants-table td { text-align: left; padding: 0.6rem 0.75rem; border-bottom: 1px solid var(--ofa-border); }
    .pkg-inline-sel { padding: 0.28rem 0.45rem; font-size: 0.81rem; border-radius: 6px; border: 1px solid var(--ofa-border); max-width: 220px; }
    .empty-cell { text-align: center; color: var(--ofa-muted); padding: 1.5rem; }
    @media (max-width: 780px) { .policy-row { grid-template-columns: 1fr; } }
  `]
})
export class TenantsComponent implements OnInit {
  private readonly api = inject(OfaApiService);

  readonly tenants = signal<TenantSummaryRow[]>([]);
  readonly packages = signal<PackageOption[]>([]);
  readonly catalogue = signal<SettingCatalogueItem[]>([]);
  readonly draftMap = signal<Record<string, PolicyDraft>>({});
  readonly showForm = signal(false);
  readonly activeSection = signal('inventory');
  readonly editingTenant = signal<TenantSummaryRow | null>(null);
  readonly statusMessage = signal('');

  catalogueSearch = '';

  form = {
    tenantKey: '',
    companyName: '',
    countryCode: 'IN',
    currencyCode: 'INR',
    adminUsername: 'admin',
    adminFullName: 'Tenant Admin',
    adminEmail: 'admin@company.local',
    adminPassword: '',
    packageId: 1
  };

  readonly sectionKeys = computed(() => Array.from(new Set(this.catalogue().map(c => c.section))));
  readonly seedingId = signal<number | null>(null);

  readonly visibleCatalogueItems = computed(() => {
    const sec = this.activeSection();
    const q = this.catalogueSearch.trim().toLowerCase();
    return this.catalogue().filter(item => {
      if (!q && item.section !== sec) return false;
      if (!q) return true;
      return item.key.toLowerCase().includes(q)
        || item.label.toLowerCase().includes(q)
        || item.labelMl.toLowerCase().includes(q)
        || item.description.toLowerCase().includes(q);
    });
  });

  ngOnInit(): void {
    this.loadTenants();
    this.loadPackages();
    this.loadCatalogue();
  }

  sectionMeta(sec: string): { title: string; icon: string } {
    return SECTION_TITLES[sec] ?? { title: sec, icon: 'fa-solid fa-gear' };
  }

  loadTenants(): void {
    this.api.getTenants().subscribe(res => {
      if (res.success && res.data) this.tenants.set(res.data as TenantSummaryRow[]);
    });
  }

  loadPackages(): void {
    this.api.getPackages().subscribe(res => {
      if (res.success && res.data) {
        const list = res.data as PackageOption[];
        this.packages.set(list);
        if (list.length > 0 && !list.some(p => p.id === this.form.packageId)) {
          this.form.packageId = list[0].id;
        }
        if (this.catalogue().length > 0) this.applyPackagePresetToDraft(this.form.packageId);
      }
    });
  }

  loadCatalogue(): void {
    this.api.getSettingCatalogue().subscribe(res => {
      if (res.success && res.data) {
        const list = res.data as SettingCatalogueItem[];
        this.catalogue.set(list);
        this.resetDraftDefaults(list);
        if (this.packages().length > 0) this.applyPackagePresetToDraft(this.form.packageId);
      }
    });
  }

  toggleCreateForm(): void {
    this.editingTenant.set(null);
    const next = !this.showForm();
    this.showForm.set(next);
    if (next) this.applyPackagePresetToDraft(this.form.packageId);
  }

  applyPackagePresetToDraft(packageId: number): void {
    const items = this.catalogue();
    if (items.length === 0) return;
    const pkg = this.packages().find(p => p.id === packageId);
    if (!pkg || !pkg.allowedSettingKeys) {
      this.resetDraftDefaults(items);
      return;
    }
    const allowedSet = new Set(pkg.allowedSettingKeys);
    const initMap = pkg.initialSettingValues ?? {};
    const next: Record<string, PolicyDraft> = {};
    for (const item of items) {
      next[item.key] = {
        isAllowed: allowedSet.has(item.key),
        initialValue: item.key in initMap ? initMap[item.key] : item.defaultValue
      };
    }
    this.draftMap.set(next);
  }

  onChangeTenantPackage(tenant: TenantSummaryRow, packageId: number): void {
    if (!packageId || tenant.packageId === packageId) return;
    this.api.changeTenantPackage(tenant.id, packageId, true).subscribe(res => {
      if (res.success) {
        this.statusMessage.set(res.message || `Updated package for '${tenant.companyName}'.`);
        this.loadTenants();
      }
    });
  }

  resetDraftDefaults(items: SettingCatalogueItem[]): void {
    const next: Record<string, PolicyDraft> = {};
    for (const item of items) {
      next[item.key] = { isAllowed: true, initialValue: item.defaultValue };
    }
    this.draftMap.set(next);
  }

  getDraft(item: SettingCatalogueItem): PolicyDraft {
    return this.draftMap()[item.key] ?? { isAllowed: true, initialValue: item.defaultValue };
  }

  toggleDraftAllowed(item: SettingCatalogueItem, allowed: boolean): void {
    const current = { ...this.draftMap() };
    current[item.key] = { ...this.getDraft(item), isAllowed: allowed };
    this.draftMap.set(current);
  }

  setDraftInitial(item: SettingCatalogueItem, value: unknown): void {
    const current = { ...this.draftMap() };
    current[item.key] = { ...this.getDraft(item), initialValue: value };
    this.draftMap.set(current);
  }

  setAllDraftAllowed(allowed: boolean): void {
    const next: Record<string, PolicyDraft> = {};
    for (const item of this.catalogue()) {
      next[item.key] = { ...this.getDraft(item), isAllowed: allowed };
    }
    this.draftMap.set(next);
  }

  setSectionAllowed(section: string, allowed: boolean): void {
    const next = { ...this.draftMap() };
    for (const item of this.catalogue().filter(c => c.section === section)) {
      next[item.key] = { ...this.getDraft(item), isAllowed: allowed };
    }
    this.draftMap.set(next);
  }

  countTotalInSection(section: string): number {
    return this.catalogue().filter(c => c.section === section).length;
  }

  countAllowedInSection(section: string): number {
    return this.catalogue().filter(c => c.section === section && this.getDraft(c).isAllowed).length;
  }

  createTenant(): void {
    const map = this.draftMap();
    const allowedSettingKeys = Object.entries(map)
      .filter(([, draft]) => draft.isAllowed)
      .map(([key]) => key);
    const initialSettingValues: Record<string, unknown> = {};
    for (const item of this.catalogue()) {
      const draft = map[item.key];
      if (draft) initialSettingValues[item.key] = draft.initialValue;
    }

    this.api.createTenant({
      ...this.form,
      allowedSettingKeys,
      initialSettingValues
    }).subscribe(res => {
      if (res.success) {
        this.statusMessage.set(`Tenant '${this.form.companyName}' queued with ${allowedSettingKeys.length} allowed settings.`);
        this.showForm.set(false);
        this.loadTenants();
      }
    });
  }

  openPolicyEditor(tenant: TenantSummaryRow): void {
    this.showForm.set(false);
    this.editingTenant.set(tenant);
    this.api.getTenantSettingPolicies(tenant.id).subscribe(res => {
      if (res.success && res.data) {
        const rows = res.data as TenantSettingPolicyItem[];
        const next: Record<string, PolicyDraft> = {};
        for (const r of rows) {
          next[r.settingKey] = { isAllowed: r.isAllowed, initialValue: r.initialValue };
        }
        this.draftMap.set(next);
      }
    });
  }

  saveExistingPolicy(): void {
    const tenant = this.editingTenant();
    if (!tenant) return;
    const policies: TenantSettingPolicyItem[] = this.catalogue().map(item => {
      const d = this.getDraft(item);
      return { settingKey: item.key, isAllowed: d.isAllowed, initialValue: d.initialValue };
    });

    this.api.updateTenantSettingPolicies(tenant.id, policies).subscribe(res => {
      if (res.success) {
        this.statusMessage.set(`Updated allowed settings policy for '${tenant.companyName}'.`);
        this.editingTenant.set(null);
        this.loadTenants();
      }
    });
  }

  regionFor(t: TenantSummaryRow): string {
    if (t.countryCode === 'SA') return 'Gulf_VAT_KSA';
    if (t.countryCode === 'AE') return 'Gulf_VAT_UAE';
    if (t.countryCode === 'OM') return 'Gulf_VAT_OMN';
    if (t.countryCode === 'BH') return 'Gulf_VAT_BHR';
    return 'India_GST';
  }

  onChangeRegionPreset(t: TenantSummaryRow, regionProfile: string): void {
    this.api.putSave(`super-admin/tenants/${t.id}/region-preset`, { regionProfile }).subscribe({
      next: res => {
        this.statusMessage.set(res.message || `Applied ${regionProfile} preset.`);
        this.loadTenants();
      },
      error: err => this.statusMessage.set(err?.error?.message ?? 'Failed to apply region preset.')
    });
  }

  seedFullDemo(t: TenantSummaryRow): void {
    if (!confirm(`Seed 6,000 items (1,000 per type), 1,000 customers, 180 suppliers & Clinic data into "${t.companyName}"?`)) return;
    this.seedingId.set(t.id);
    this.api.postSave(`super-admin/tenants/${t.id}/seed-full-demo`, {}).subscribe({
      next: res => {
        this.seedingId.set(null);
        this.statusMessage.set(res.message || `Full demo data seeded for ${t.tenantKey}.`);
      },
      error: err => {
        this.seedingId.set(null);
        this.statusMessage.set(err?.error?.message ?? 'Demo seed failed.');
      }
    });
  }

  statusLabel(status: number): string {
    switch (status) {
      case 1: return 'Provisioning';
      case 2: return 'Active';
      case 3: return 'Suspended';
      case 4: return 'Inactive';
      case 5: return 'Failed';
      default: return `Status ${status}`;
    }
  }
}
