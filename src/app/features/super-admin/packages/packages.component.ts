import { CommonModule } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { SettingCatalogueItem } from '../../../core/models/api-response.model';
import { OfaApiService } from '../../../core/services/ofa-api.service';
import { PageHeaderComponent } from '../../../shared/ui/page-header.component';

interface PackageRow {
  id: number;
  code: string;
  name: string;
  description?: string;
  kind: number;
  monthlyPrice: number;
  yearlyPrice: number;
  isActive: boolean;
  moduleKeys: string[];
  featureKeys: string[];
  limits: Record<string, number | undefined>;
  allowedSettingKeys?: string[];
  initialSettingValues?: Record<string, unknown>;
}

interface ModuleMeta {
  id: number;
  key: string;
  name: string;
  description?: string;
}

const SECTION_LABELS: Record<string, string> = {
  company: 'Company & Theme',
  inventory: 'Inventory, Tabs & Variants',
  partners: 'Customers, Suppliers, Geo & Credit',
  sales: 'Sales, POS, Orders & Tabs',
  purchase: 'Purchase & Costing',
  accounting: 'Accounting, Ageing & Journals',
  tax: 'GST, Cess & E-Compliance',
  documents: 'Bill Series & Printing',
  production: 'Production / BOM',
  branchSync: 'Branch Auto-Sync'
};

@Component({
  selector: 'ofa-packages',
  standalone: true,
  imports: [CommonModule, FormsModule, PageHeaderComponent],
  template: `
    <ofa-page-header
      breadcrumb="SuperAdmin > Platform SaaS"
      title="Packages, Screen Levels & Module Entitlements"
      subtitle="Configure subscription plans (Essential Retail -> Growth -> Pro -> Prime) including active modules, screen field settings & tenant syncing">
      <button type="button" class="ofa-btn ofa-btn-primary" (click)="openNew()">
        <i class="fa-solid fa-plus"></i> Create Custom Package
      </button>
    </ofa-page-header>

    @if (msg()) {
      <div class="ofa-card" style="margin-bottom:0.85rem;color:#15803d;font-weight:600;">
        <i class="fa-solid fa-circle-check"></i> {{ msg() }}
      </div>
    }

    @if (showModal()) {
      <div class="ofa-modal-backdrop" (click)="showModal.set(false)">
        <form class="ofa-modal" style="max-width:1020px;" (click)="$event.stopPropagation()" (ngSubmit)="save()">
          <div class="ofa-modal-head">
            <h3>
              <i class="fa-solid fa-cubes"></i>
              {{ editingId() > 0 ? 'Edit Package: ' + form.name + ' (' + form.code + ')' : 'Create New SaaS Package' }}
            </h3>
            <button type="button" class="ofa-btn ofa-btn-outline" (click)="showModal.set(false)">×</button>
          </div>

          <div class="ofa-form-grid">
            <div class="ofa-field">
              <label class="ofa-field-req">Package Code</label>
              <input [(ngModel)]="form.code" name="pCode" [disabled]="editingId() > 0" placeholder="e.g. RETAIL_PRO" required />
            </div>
            <div class="ofa-field" style="grid-column:span 2;">
              <label class="ofa-field-req">Package Name</label>
              <input [(ngModel)]="form.name" name="pName" placeholder="e.g. Advanced Distribution Suite" required />
            </div>
            <div class="ofa-field">
              <label>Monthly Price (₹)</label>
              <input type="number" [(ngModel)]="form.monthlyPrice" name="pMon" />
            </div>
            <div class="ofa-field">
              <label>Yearly Price (₹)</label>
              <input type="number" [(ngModel)]="form.yearlyPrice" name="pYr" />
            </div>
            <div class="ofa-field">
              <label>Max Branches</label>
              <input type="number" [(ngModel)]="form.maxBranches" name="pBr" />
            </div>
            <div class="ofa-field">
              <label>Max Godowns</label>
              <input type="number" [(ngModel)]="form.maxGodowns" name="pGd" />
            </div>
            <div class="ofa-field">
              <label>Max Users</label>
              <input type="number" [(ngModel)]="form.maxUsers" name="pUs" />
            </div>
            <div class="ofa-field" style="grid-column:1 / -1;">
              <label>Description</label>
              <input [(ngModel)]="form.description" name="pDesc" placeholder="Brief summary of who this plan is for..." />
            </div>
          </div>

          <div class="ofa-form-section">1. Included Application Modules (Controls Navigation Menus &amp; API Guards)</div>
          <div class="mod-grid">
            @for (m of modules(); track m.key) {
              <label class="tx-toggle-card" style="height:44px;">
                <input type="checkbox" [checked]="selectedModules().has(m.key)" (change)="toggleModule(m.key, $any($event.target).checked)" />
                <span class="tx-toggle-meta">
                  <strong>{{ m.name }}</strong>
                  <small>{{ m.key }}</small>
                </span>
              </label>
            }
          </div>

          <div class="ofa-form-section" style="display:flex;justify-content:space-between;align-items:center;">
            <span>2. Screen &amp; Transaction Visibility Settings ({{ selectedSettings().size }} / {{ catalogue().length }} Enabled)</span>
            <div style="display:flex;gap:0.4rem;">
              <button type="button" class="mini-btn" (click)="selectAllSettings(true)">Allow All</button>
              <button type="button" class="mini-btn" (click)="selectAllSettings(false)">Clear All</button>
            </div>
          </div>

          <div class="sec-tabs">
            @for (sec of sections(); track sec) {
              <button type="button" class="sec-pill" [class.active]="activeSec() === sec" (click)="activeSec.set(sec)">
                {{ sectionTitle(sec) }} ({{ countSelectedInSec(sec) }}/{{ countTotalInSec(sec) }})
              </button>
            }
          </div>

          <div class="set-list">
            @for (s of settingsInActiveSec(); track s.key) {
              <div class="set-row">
                <label class="chk">
                  <input type="checkbox" [checked]="selectedSettings().has(s.key)" (change)="toggleSetting(s.key, $any($event.target).checked)" />
                  <span>Allow</span>
                </label>
                <div class="info">
                  <strong><i [class]="s.icon"></i> {{ s.label }} <small style="color:var(--ofa-muted);font-weight:500;">({{ s.key }})</small></strong>
                  <small>{{ s.description }}</small>
                </div>
                @if (s.dataType === 1) {
                  <label class="def-bool">
                    <input
                      type="checkbox"
                      [checked]="getInitialVal(s) === true"
                      (change)="setInitialVal(s.key, $any($event.target).checked)" />
                    <span>Default: {{ getInitialVal(s) === true ? 'ON' : 'OFF' }}</span>
                  </label>
                }
              </div>
            }
          </div>

          <div style="display:flex;justify-content:space-between;align-items:center;margin-top:1rem;flex-wrap:wrap;gap:0.75rem;">
            @if (editingId() > 0) {
              <label class="ofa-check-pill">
                <input type="checkbox" [(ngModel)]="form.syncSubscribedTenants" name="pSync" />
                <span>Immediately sync menus &amp; settings to all tenants subscribed to this package</span>
              </label>
            } @else {
              <span></span>
            }
            <div style="display:flex;gap:0.5rem;">
              <button type="button" class="ofa-btn ofa-btn-outline" (click)="showModal.set(false)">Cancel</button>
              <button type="submit" class="ofa-btn ofa-btn-primary tx-cta-save">
                <i class="fa-solid fa-floppy-disk"></i> {{ editingId() > 0 ? 'Update Package & Sync' : 'Create Package' }}
              </button>
            </div>
          </div>
        </form>
      </div>
    }

    <div class="pkg-grid">
      @for (p of packages(); track p.id) {
        <div class="ofa-card pkg-card" [class.prime-card]="p.code === 'PRIME'">
          <div class="pkg-head">
            <div>
              <span class="tier-badge">{{ p.code }}</span>
              <h3>{{ p.name }}</h3>
            </div>
            <div class="pkg-price">
              <strong>₹{{ p.monthlyPrice | number:'1.0-0' }}</strong><small>/mo</small>
            </div>
          </div>
          <p class="pkg-desc">{{ p.description || 'Custom ERP package' }}</p>

          <div class="pkg-meta">
            <span><i class="fa-solid fa-code-branch"></i> {{ p.limits['maxBranches'] ?? 1 }} Branches</span>
            <span><i class="fa-solid fa-warehouse"></i> {{ p.limits['maxGodowns'] ?? 1 }} Godowns</span>
            <span><i class="fa-solid fa-users"></i> {{ p.limits['maxUsers'] ?? 2 }} Users</span>
          </div>

          <div class="pkg-mods">
            @for (m of p.moduleKeys; track m) {
              <span class="ofa-badge">{{ m }}</span>
            }
          </div>

          <div class="pkg-foot">
            <small>{{ p.allowedSettingKeys?.length ?? 0 }} screen settings unlocked</small>
            <button type="button" class="ofa-btn ofa-btn-outline" (click)="openEdit(p)">
              <i class="fa-solid fa-pen-to-square"></i> Edit Plan &amp; Menus
            </button>
          </div>
        </div>
      }
    </div>
  `,
  styles: [`
    .pkg-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); gap: 1rem; }
    .pkg-card { display: flex; flex-direction: column; gap: 0.75rem; justify-content: space-between; }
    .prime-card { border-color: var(--ofa-primary); box-shadow: 0 6px 20px rgba(15, 23, 42, 0.08); }
    .pkg-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 0.75rem; }
    .pkg-head h3 { margin: 0.25rem 0 0; font-size: 1.06rem; }
    .tier-badge { font-size: 0.7rem; font-weight: 800; padding: 0.14rem 0.5rem; border-radius: 999px; background: var(--ofa-soft-tile, #e0f2fe); color: var(--ofa-primary); letter-spacing: 0.06em; }
    .pkg-price strong { font-size: 1.35rem; color: var(--ofa-primary); }
    .pkg-desc { margin: 0; font-size: 0.83rem; color: var(--ofa-muted); min-height: 2.3rem; }
    .pkg-meta { display: flex; gap: 0.9rem; font-size: 0.8rem; font-weight: 600; color: var(--ofa-text); flex-wrap: wrap; }
    .pkg-mods { display: flex; gap: 0.35rem; flex-wrap: wrap; }
    .pkg-foot { display: flex; justify-content: space-between; align-items: center; padding-top: 0.65rem; border-top: 1px solid var(--ofa-border); }
    .mod-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(195px, 1fr)); gap: 0.55rem; margin-bottom: 0.75rem; }
    .sec-tabs { display: flex; flex-wrap: wrap; gap: 0.4rem; margin: 0.55rem 0; }
    .sec-pill { padding: 0.35rem 0.65rem; border: 1px solid var(--ofa-border); border-radius: 999px; background: var(--ofa-surface); cursor: pointer; font-size: 0.78rem; font-weight: 600; }
    .sec-pill.active { background: var(--ofa-primary); color: #fff; border-color: var(--ofa-primary); }
    .mini-btn { padding: 0.25rem 0.6rem; border: 1px solid var(--ofa-border); border-radius: 6px; background: var(--ofa-surface); cursor: pointer; font-size: 0.76rem; }
    .set-list { border: 1px solid var(--ofa-border); border-radius: 10px; max-height: 290px; overflow-y: auto; }
    .set-row { display: grid; grid-template-columns: 76px 1fr 140px; gap: 0.75rem; align-items: center; padding: 0.55rem 0.75rem; border-bottom: 1px solid var(--ofa-border); }
    .set-row:last-child { border-bottom: none; }
    .set-row .chk, .set-row .def-bool { display: inline-flex; align-items: center; gap: 0.35rem; font-size: 0.8rem; font-weight: 600; cursor: pointer; }
    .set-row .info { display: flex; flex-direction: column; gap: 0.1rem; }
    .set-row .info small { color: var(--ofa-muted); font-size: 0.77rem; }
  `]
})
export class PackagesComponent implements OnInit {
  private readonly api = inject(OfaApiService);

  readonly packages = signal<PackageRow[]>([]);
  readonly modules = signal<ModuleMeta[]>([]);
  readonly catalogue = signal<SettingCatalogueItem[]>([]);
  readonly showModal = signal(false);
  readonly editingId = signal(0);
  readonly activeSec = signal('inventory');
  readonly msg = signal('');

  readonly selectedModules = signal<Set<string>>(new Set(['general', 'inventory', 'billing', 'accounting', 'reports']));
  readonly selectedSettings = signal<Set<string>>(new Set());
  readonly initialDefaults = signal<Record<string, unknown>>({});
  private currentFeatureKeys: string[] = [];

  form = {
    code: '',
    name: '',
    description: '',
    monthlyPrice: 1499,
    yearlyPrice: 14990,
    maxBranches: 5,
    maxGodowns: 15,
    maxUsers: 15,
    isActive: true,
    syncSubscribedTenants: true
  };

  readonly sections = computed(() => Array.from(new Set(this.catalogue().map(c => c.section))));
  readonly settingsInActiveSec = computed(() => this.catalogue().filter(c => c.section === this.activeSec()));

  ngOnInit(): void {
    this.load();
    this.api.getPackageModules().subscribe(res => {
      if (res.success && res.data) this.modules.set(res.data as ModuleMeta[]);
    });
    this.api.getSettingCatalogue().subscribe(res => {
      if (res.success && res.data) this.catalogue.set(res.data as SettingCatalogueItem[]);
    });
  }

  load(): void {
    this.api.getPackages().subscribe(res => {
      if (res.success && res.data) this.packages.set(res.data as PackageRow[]);
    });
  }

  sectionTitle(sec: string): string {
    return SECTION_LABELS[sec] ?? sec;
  }

  openNew(): void {
    this.editingId.set(0);
    this.currentFeatureKeys = ['inventory.barcodes'];
    this.form = {
      code: '', name: '', description: '', monthlyPrice: 1499, yearlyPrice: 14990,
      maxBranches: 3, maxGodowns: 10, maxUsers: 10, isActive: true, syncSubscribedTenants: true
    };
    this.selectedModules.set(new Set(['general', 'inventory', 'billing', 'accounting', 'reports']));
    this.selectedSettings.set(new Set(this.catalogue().map(c => c.key)));
    const defs: Record<string, unknown> = {};
    for (const c of this.catalogue()) defs[c.key] = c.defaultValue;
    this.initialDefaults.set(defs);
    this.showModal.set(true);
  }

  openEdit(pkg: PackageRow): void {
    this.editingId.set(pkg.id);
    this.currentFeatureKeys = [...(pkg.featureKeys ?? [])];
    this.form = {
      code: pkg.code,
      name: pkg.name,
      description: pkg.description ?? '',
      monthlyPrice: pkg.monthlyPrice,
      yearlyPrice: pkg.yearlyPrice,
      maxBranches: pkg.limits?.['maxBranches'] ?? 5,
      maxGodowns: pkg.limits?.['maxGodowns'] ?? 10,
      maxUsers: pkg.limits?.['maxUsers'] ?? 10,
      isActive: pkg.isActive,
      syncSubscribedTenants: true
    };
    this.selectedModules.set(new Set(pkg.moduleKeys ?? []));
    this.selectedSettings.set(new Set(pkg.allowedSettingKeys ?? []));
    const defs: Record<string, unknown> = {};
    for (const c of this.catalogue()) {
      defs[c.key] = pkg.initialSettingValues && c.key in pkg.initialSettingValues
        ? pkg.initialSettingValues[c.key]
        : c.defaultValue;
    }
    this.initialDefaults.set(defs);
    this.showModal.set(true);
  }

  toggleModule(key: string, on: boolean): void {
    const next = new Set(this.selectedModules());
    if (on) next.add(key);
    else next.delete(key);
    this.selectedModules.set(next);
  }

  toggleSetting(key: string, on: boolean): void {
    const next = new Set(this.selectedSettings());
    if (on) next.add(key);
    else next.delete(key);
    this.selectedSettings.set(next);
  }

  selectAllSettings(on: boolean): void {
    this.selectedSettings.set(on ? new Set(this.catalogue().map(c => c.key)) : new Set());
  }

  countTotalInSec(sec: string): number {
    return this.catalogue().filter(c => c.section === sec).length;
  }

  countSelectedInSec(sec: string): number {
    const set = this.selectedSettings();
    return this.catalogue().filter(c => c.section === sec && set.has(c.key)).length;
  }

  getInitialVal(s: SettingCatalogueItem): unknown {
    return s.key in this.initialDefaults() ? this.initialDefaults()[s.key] : s.defaultValue;
  }

  setInitialVal(key: string, val: unknown): void {
    this.initialDefaults.set({ ...this.initialDefaults(), [key]: val });
  }

  save(): void {
    const payload = {
      code: this.form.code.trim().toUpperCase(),
      name: this.form.name.trim(),
      description: this.form.description || null,
      kind: 1,
      monthlyPrice: this.form.monthlyPrice,
      yearlyPrice: this.form.yearlyPrice,
      isActive: this.form.isActive,
      moduleKeys: Array.from(this.selectedModules()),
      featureKeys: this.currentFeatureKeys,
      limits: {
        maxBranches: this.form.maxBranches,
        maxGodowns: this.form.maxGodowns,
        maxUsers: this.form.maxUsers
      },
      allowedSettingKeys: Array.from(this.selectedSettings()),
      initialSettingValues: this.initialDefaults(),
      syncSubscribedTenants: this.form.syncSubscribedTenants
    };

    const req = this.editingId() > 0
      ? this.api.updatePackage(this.editingId(), payload)
      : this.api.createPackage(payload);

    req.subscribe(res => {
      if (res.success) {
        this.msg.set(res.message || 'Package saved cleanly.');
        this.showModal.set(false);
        this.load();
      }
    });
  }
}
