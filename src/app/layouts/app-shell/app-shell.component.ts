import { CommonModule } from '@angular/common';
import { Component, ElementRef, HostListener, OnInit, ViewChild, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { SessionStore } from '../../core/auth/session.store';
import { MasterCacheStore } from '../../core/cache/master-cache.store';
import { WorkContextStore } from '../../core/context/work-context.store';
import { EntitlementsStore } from '../../core/entitlements/entitlements.store';
import { OfaApiService } from '../../core/services/ofa-api.service';
import { SettingsStore } from '../../core/settings/settings.store';
import { ThemeStore, UiDesignStyle } from '../../core/theme/theme.store';

interface NavLinkItem {
  label: string;
  route: string;
  icon: string;
  moduleKey?: string;
  settingKey?: string;
  defaultSetting?: boolean;
  superAdminOnly?: boolean;
  tenantOnly?: boolean;
}

interface NavGroup {
  key: string;
  title: string;
  icon: string;
  moduleArea: 'billing' | 'inventory' | 'accounting' | 'masters' | 'admin' | 'clinic';
  items: NavLinkItem[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    key: 'overview', title: 'Overview', icon: 'fa-solid fa-gauge-high', moduleArea: 'billing',
    items: [
      { label: 'Dashboard', route: '/dashboard', icon: 'fa-solid fa-chart-line' }
    ]
  },
  {
    key: 'sa', title: 'Platform SaaS', icon: 'fa-solid fa-building-shield', moduleArea: 'admin',
    items: [
      { label: 'Tenants', route: '/sa/tenants', icon: 'fa-solid fa-city', superAdminOnly: true },
      { label: 'Packages & Pricing', route: '/sa/packages', icon: 'fa-solid fa-cubes', superAdminOnly: true }
    ]
  },
  {
    key: 'partners', title: 'Partners & Geography', icon: 'fa-solid fa-address-book', moduleArea: 'masters',
    items: [
      { label: 'Customers (Debtors)', route: '/partners/customers', icon: 'fa-solid fa-users', tenantOnly: true },
      { label: 'Suppliers (Creditors)', route: '/partners/suppliers', icon: 'fa-solid fa-truck-field', tenantOnly: true },
      { label: 'Salesmen & Agents', route: '/partners/agents', icon: 'fa-solid fa-user-tie', settingKey: 'partners.salesmanTrackingEnabled', defaultSetting: true, tenantOnly: true },
      { label: 'Customer Types', route: '/partners/customer-types', icon: 'fa-solid fa-tags', settingKey: 'partners.creditControlEnabled', defaultSetting: true, tenantOnly: true },
      { label: 'States', route: '/geo/states', icon: 'fa-solid fa-map', settingKey: 'partners.territoryRoutingEnabled', defaultSetting: true, tenantOnly: true },
      { label: 'Districts', route: '/geo/districts', icon: 'fa-solid fa-map-pin', settingKey: 'partners.territoryRoutingEnabled', defaultSetting: true, tenantOnly: true },
      { label: 'Areas / Zones', route: '/geo/areas', icon: 'fa-solid fa-location-dot', settingKey: 'partners.territoryRoutingEnabled', defaultSetting: true, tenantOnly: true },
      { label: 'Delivery Routes', route: '/geo/routes', icon: 'fa-solid fa-route', settingKey: 'partners.territoryRoutingEnabled', defaultSetting: true, tenantOnly: true }
    ]
  },
  {
    key: 'accMasters', title: 'Accounts Master', icon: 'fa-solid fa-anchor', moduleArea: 'accounting',
    items: [
      { label: 'Ledgers & Chart of A/C', route: '/acc/ledgers', icon: 'fa-solid fa-book', moduleKey: 'accounting', tenantOnly: true },
      { label: 'Bank Accounts', route: '/acc/banks', icon: 'fa-solid fa-building-columns', moduleKey: 'accounting', settingKey: 'accounting.bankAccountingEnabled', defaultSetting: true, tenantOnly: true },
      { label: 'Financial Years', route: '/acc/financial-years', icon: 'fa-solid fa-calendar-days', tenantOnly: true },
      { label: 'Cost Centres', route: '/acc/cost-centres', icon: 'fa-solid fa-sitemap', moduleKey: 'accounting', settingKey: 'accounting.costCentreEnabled', tenantOnly: true },
      { label: 'Analytics Centres', route: '/acc/analytics-centres', icon: 'fa-solid fa-chart-pie', moduleKey: 'accounting', settingKey: 'accounting.analyticsCentreEnabled', tenantOnly: true }
    ]
  },
  {
    key: 'invMasters', title: 'Inventory Masters', icon: 'fa-solid fa-boxes-stacked', moduleArea: 'inventory',
    items: [
      { label: 'Item Master', route: '/inv/items', icon: 'fa-solid fa-box-open', moduleKey: 'inventory', tenantOnly: true },
      { label: 'Godowns / Stores', route: '/inv/godowns', icon: 'fa-solid fa-warehouse', moduleKey: 'inventory', settingKey: 'inventory.godownEnabled', defaultSetting: true, tenantOnly: true },
      { label: 'Item Categories', route: '/inv/categories', icon: 'fa-solid fa-folder-tree', moduleKey: 'inventory', tenantOnly: true },
      { label: 'Sub-Categories', route: '/inv/sub-categories', icon: 'fa-solid fa-folder-open', moduleKey: 'inventory', settingKey: 'inventory.subCategoryEnabled', tenantOnly: true },
      { label: 'Units (Compound UOM)', route: '/inv/units', icon: 'fa-solid fa-ruler-combined', moduleKey: 'inventory', tenantOnly: true },
      { label: 'Item Types', route: '/inv/item-types', icon: 'fa-solid fa-shapes', moduleKey: 'inventory', settingKey: 'inventory.itemTypeEnabled', defaultSetting: true, tenantOnly: true },
      { label: 'Discount Groups', route: '/inv/discount-groups', icon: 'fa-solid fa-percent', moduleKey: 'inventory', settingKey: 'sales.groupDiscountEnabled', tenantOnly: true },
      { label: 'Material Types', route: '/inv/material-types', icon: 'fa-solid fa-layer-group', moduleKey: 'inventory', settingKey: 'inventory.advancedItemFieldsEnabled', defaultSetting: true, tenantOnly: true },
      { label: 'Brands', route: '/inv/brands', icon: 'fa-solid fa-award', moduleKey: 'inventory', settingKey: 'inventory.brandEnabled', defaultSetting: true, tenantOnly: true },
      { label: 'Colours', route: '/inv/colours', icon: 'fa-solid fa-palette', moduleKey: 'inventory', settingKey: 'inventory.itemColourEnabled', tenantOnly: true },
      { label: 'Sizes', route: '/inv/sizes', icon: 'fa-solid fa-up-right-and-down-left-from-center', moduleKey: 'inventory', settingKey: 'inventory.itemSizeEnabled', tenantOnly: true },
      { label: 'Designs', route: '/inv/designs', icon: 'fa-solid fa-compass-drafting', moduleKey: 'inventory', settingKey: 'inventory.itemDesignEnabled', tenantOnly: true },
      { label: 'Racks & Bins', route: '/inv/racks', icon: 'fa-solid fa-table-cells', moduleKey: 'inventory', settingKey: 'inventory.itemRackEnabled', tenantOnly: true },
      { label: 'HSN / SAC Codes', route: '/inv/hsn-codes', icon: 'fa-solid fa-hashtag', moduleKey: 'inventory', tenantOnly: true },
      { label: 'GST / VAT Tax Slabs', route: '/inv/taxes', icon: 'fa-solid fa-scale-balanced', moduleKey: 'inventory', tenantOnly: true },
      { label: 'Cess Masters', route: '/inv/cesses', icon: 'fa-solid fa-coins', moduleKey: 'inventory', settingKey: 'tax.cessEnabled', tenantOnly: true },
      { label: 'Price Lists & Kits', route: '/inv/pricing-kits', icon: 'fa-solid fa-tags', moduleKey: 'inventory', settingKey: 'inventory.multiPriceTiersEnabled', defaultSetting: true, tenantOnly: true },
      { label: 'Batches & Expiry', route: '/inv/batches', icon: 'fa-solid fa-layer-group', moduleKey: 'inventory', settingKey: 'inventory.batchTrackingEnabled', tenantOnly: true }
    ]
  },
  {
    key: 'logistics', title: 'Logistics & Fleet', icon: 'fa-solid fa-truck-fast', moduleArea: 'masters',
    items: [
      { label: 'Transporters', route: '/logistics/transporters', icon: 'fa-solid fa-dolly', settingKey: 'billing.transportAndShippingEnabled', defaultSetting: true, tenantOnly: true },
      { label: 'Vehicles', route: '/logistics/vehicles', icon: 'fa-solid fa-truck', settingKey: 'billing.transportAndShippingEnabled', defaultSetting: true, tenantOnly: true },
      { label: 'Drivers', route: '/logistics/drivers', icon: 'fa-solid fa-id-badge', settingKey: 'billing.transportAndShippingEnabled', defaultSetting: true, tenantOnly: true }
    ]
  },
  {
    key: 'tx', title: 'Sales, Purchase & Stock', icon: 'fa-solid fa-cash-register', moduleArea: 'billing',
    items: [
      { label: 'Fast POS Counter', route: '/bill/pos', icon: 'fa-solid fa-tablet-screen-button', moduleKey: 'billing', settingKey: 'sales.posEnabled', defaultSetting: true, tenantOnly: true },
      { label: '6-Floor Token Billing', route: '/bill/tokens', icon: 'fa-solid fa-basket-shopping', moduleKey: 'billing', settingKey: 'sales.tokensEnabled', tenantOnly: true },
      { label: 'Sales Orders', route: '/bill/sales-orders', icon: 'fa-solid fa-clipboard-list', moduleKey: 'billing', settingKey: 'sales.salesOrdersEnabled', defaultSetting: true, tenantOnly: true },
      { label: 'Quotations, DN & Loadsheet', route: '/bill/quotations-loadsheets', icon: 'fa-solid fa-file-signature', moduleKey: 'billing', settingKey: 'sales.quotationsEnabled', defaultSetting: true, tenantOnly: true },
      { label: 'Sales Invoices List', route: '/bill/sales', icon: 'fa-solid fa-file-invoice-dollar', moduleKey: 'billing', tenantOnly: true },
      { label: 'New Sales Invoice', route: '/bill/sales/new', icon: 'fa-solid fa-plus-circle', moduleKey: 'billing', tenantOnly: true },
      { label: 'Purchase & Returns', route: '/bill/purchases', icon: 'fa-solid fa-cart-flatbed', moduleKey: 'billing', tenantOnly: true },
      { label: 'Stock Transfers', route: '/inv/transfers', icon: 'fa-solid fa-right-left', moduleKey: 'inventory', settingKey: 'inventory.godownEnabled', defaultSetting: true, tenantOnly: true },
      { label: 'Stock Journal & Physical', route: '/inv/stock-journal', icon: 'fa-solid fa-boxes-packing', moduleKey: 'inventory', tenantOnly: true },
      { label: 'Production, BOM & Job Cards', route: '/pm', icon: 'fa-solid fa-industry', moduleKey: 'production', tenantOnly: true }
    ]
  },
  {
    key: 'reports', title: 'Vouchers, Reports & GST', icon: 'fa-solid fa-chart-pie', moduleArea: 'accounting',
    items: [
      { label: 'Accounting Vouchers', route: '/acc/vouchers', icon: 'fa-solid fa-receipt', moduleKey: 'accounting', tenantOnly: true },
      { label: 'Daybook, Bank & Cheques', route: '/acc/daybook-cheques', icon: 'fa-solid fa-money-check-dollar', moduleKey: 'accounting', tenantOnly: true },
      { label: 'Bill-by-Bill Ageing', route: '/acc/ageing', icon: 'fa-solid fa-hourglass-half', moduleKey: 'accounting', settingKey: 'accounting.billByBillAgeingEnabled', defaultSetting: true, tenantOnly: true },
      { label: 'Trial Bal / P&L / BS', route: '/acc/reports', icon: 'fa-solid fa-scale-balanced', moduleKey: 'reports', tenantOnly: true },
      { label: 'BRS & Item Profit', route: '/acc/brs-profit', icon: 'fa-solid fa-magnifying-glass-chart', moduleKey: 'reports', settingKey: 'accounting.journalAndContraEnabled', defaultSetting: true, tenantOnly: true },
      { label: 'Financial Year Split', route: '/acc/financial-year', icon: 'fa-solid fa-calendar-check', moduleKey: 'accounting', settingKey: 'fy.includeOpeningBalancesOnSplit', tenantOnly: true },
      { label: 'E-Invoice & GSTR-1/2B', route: '/gst', icon: 'fa-solid fa-shield-halved', moduleKey: 'gst', tenantOnly: true }
    ]
  },
  {
    key: 'clinic', title: 'Clinic & EMR', icon: 'fa-solid fa-stethoscope', moduleArea: 'clinic',
    items: [
      { label: 'Appointments Calendar', route: '/clinic/appointments', icon: 'fa-solid fa-calendar-days', tenantOnly: true },
      { label: 'Patients & History', route: '/clinic/patients', icon: 'fa-solid fa-hospital-user', tenantOnly: true },
      { label: 'Doctor Consultation & Rx', route: '/clinic/consultation', icon: 'fa-solid fa-stethoscope', tenantOnly: true },
      { label: 'Lab Tests & Results', route: '/clinic/lab', icon: 'fa-solid fa-flask-vial', tenantOnly: true },
      { label: 'Doctors & Schedules', route: '/clinic/doctors', icon: 'fa-solid fa-user-doctor', tenantOnly: true }
    ]
  },
  {
    key: 'admin', title: 'Company, Devices & Settings', icon: 'fa-solid fa-gear', moduleArea: 'admin',
    items: [
      { label: 'Company Profile & Terms', route: '/gen/company', icon: 'fa-solid fa-building', tenantOnly: true },
      { label: 'Branches / Outlets', route: '/gen/branches', icon: 'fa-solid fa-code-branch', tenantOnly: true },
      { label: 'Bill Types & Series', route: '/gen/document-types', icon: 'fa-solid fa-list-ol', settingKey: 'documents.billTypesEnabled', defaultSetting: true, tenantOnly: true },
      { label: 'Print & Barcode Studio', route: '/gen/print-designer', icon: 'fa-solid fa-print', tenantOnly: true },
      { label: 'Currencies', route: '/gen/currencies', icon: 'fa-solid fa-coins', settingKey: 'partners.multiCurrencyEnabled', tenantOnly: true },
      { label: 'Promo Coupons', route: '/gen/coupons', icon: 'fa-solid fa-ticket', settingKey: 'billing.additionalLedgersEnabled', defaultSetting: true, tenantOnly: true },
      { label: 'POS Devices', route: '/gen/devices', icon: 'fa-solid fa-desktop', settingKey: 'sales.posEnabled', defaultSetting: true, tenantOnly: true },
      { label: 'Mobile GPS & EOD Route', route: '/gen/mobile-tracking', icon: 'fa-solid fa-route', tenantOnly: true },
      { label: 'Printers Config', route: '/gen/printers', icon: 'fa-solid fa-print', tenantOnly: true },
      { label: 'Branch Auto-Sync Rules', route: '/gen/branch-sync-rules', icon: 'fa-solid fa-arrows-rotate', moduleKey: 'branchSync', tenantOnly: true },
      { label: 'Menu Permissions', route: '/gen/menu-permissions', icon: 'fa-solid fa-user-lock', tenantOnly: true },
      { label: 'Approval Settings', route: '/gen/approval-settings', icon: 'fa-solid fa-stamp', settingKey: 'documents.twoFactorPaymentApproval', tenantOnly: true },
      { label: 'Excel Import & Templates', route: '/gen/data-import', icon: 'fa-solid fa-file-excel', tenantOnly: true },
      { label: 'Settings Hub', route: '/settings', icon: 'fa-solid fa-sliders', tenantOnly: true }
    ]
  }
];

@Component({
  selector: 'ofa-app-shell',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterOutlet, RouterLink, RouterLinkActive],
  template: `
    <div class="ofa-shell">
      <header class="ofa-topbar">
        <div class="top-left">
          <button class="top-icon-btn" type="button" (click)="toggleSidebar()" title="Toggle Navigation Menu">
            <i class="fa-solid fa-bars"></i>
          </button>

          <a class="top-brand" routerLink="/dashboard">
            <span class="top-brand-logo">OFA</span>
            <span class="top-brand-text">
              <strong>OFA ERP</strong>
              <small class="brand-sub">Accounting, Inventory &amp; Production</small>
            </span>
          </a>

          @if (!session.isSuperAdmin()) {
            <select
              class="top-select ctx-select"
              [ngModel]="context.branchId()"
              (ngModelChange)="context.switchBranch(+$event)"
              title="Active Branch">
              @for (b of context.availableBranches(); track b.id) {
                <option [value]="b.id">{{ b.name }} ({{ b.code }})</option>
              } @empty {
                <option [value]="1">Head Office (BR-01)</option>
              }
            </select>
          }
        </div>

        <div class="top-search-wrap">
          <i class="fa-solid fa-magnifying-glass"></i>
          <input
            #menuSearchInput
            type="search"
            placeholder="Search screens or press Ctrl+K (Sales, Item, Customer, POS...)"
            [ngModel]="searchTerm()"
            (ngModelChange)="searchTerm.set($event)"
            (keydown.enter)="jumpToFirstMatch()" />
          <kbd>Ctrl+K</kbd>

          @if (searchTerm().trim() && searchResults().length > 0) {
            <div class="search-dropdown">
              @for (item of searchResults(); track item.route) {
                <button type="button" (click)="navigateSearch(item.route)">
                  <i [class]="item.icon"></i>
                  <span>{{ item.label }}</span>
                  <small>{{ item.route }}</small>
                </button>
              }
            </div>
          }
        </div>

        <div class="top-right">
          @if (!session.isSuperAdmin()) {
            <button
              class="top-pill-btn sync-btn"
              type="button"
              [class.dirty]="cache.hasPendingSync()"
              (click)="refreshWorkspace()"
              title="Sync In-Memory Master Cache">
              <i class="fa-solid fa-rotate"></i>
              <span>{{ cache.hasPendingSync() ? 'Sync' : 'v' + cache.globalVersion() }}</span>
            </button>
          }

          <label class="theme-picker-wrap" title="Switch UI Design Theme">
            <i class="fa-solid fa-palette"></i>
            <select
              [ngModel]="theme.style()"
              (ngModelChange)="setStyle($event)"
              class="top-select style-picker">
              @for (opt of theme.options; track opt.id) {
                <option [value]="opt.id">{{ opt.name }}</option>
              }
            </select>
          </label>

          <div class="user-pill">
            <span class="avatar">{{ (session.session()?.fullName || 'U').slice(0, 1) }}</span>
            <span class="user-name">{{ session.session()?.fullName }}</span>
          </div>

          <button class="top-icon-btn" type="button" (click)="logout()" title="Sign Out">
            <i class="fa-solid fa-right-from-bracket"></i>
          </button>
        </div>
      </header>

      <div class="ofa-body">
        @if (mobileOpen()) {
          <div class="mobile-backdrop" (click)="mobileOpen.set(false)"></div>
        }

        <aside class="ofa-sidebar" [class.collapsed]="collapsed()" [class.mobile-open]="mobileOpen()">
          <div class="brand-area">
            <div class="brand-badge">OFA</div>
            <div class="brand-meta">
              <strong>{{ session.session()?.tenantKey | uppercase }}</strong>
              <small>{{ theme.currentMeta().name }}</small>
            </div>
            <button type="button" class="drawer-close-btn" (click)="mobileOpen.set(false)" title="Close Menu">
              <i class="fa-solid fa-xmark"></i>
            </button>
          </div>

          <div class="module-box">
            <label>WORKSPACE MODULE</label>
            <select [ngModel]="activeModule()" (ngModelChange)="activeModule.set($event)" name="modSel">
              <option value="all">All Modules</option>
              <option value="billing">Sales, POS &amp; Billing</option>
              <option value="inventory">Inventory &amp; Items</option>
              <option value="masters">Partners, Geo &amp; Fleet</option>
              <option value="accounting">Accounting &amp; Reports</option>
              <option value="admin">Company &amp; Settings</option>
            </select>
          </div>

          <nav class="nav-list">
            @for (group of visibleGroups(); track group.key) {
              <button type="button" class="nav-group-title" (click)="toggleSection(group.key)">
                <span><i [class]="group.icon" style="width:16px;"></i> {{ group.title }}</span>
                <span class="grp-meta">
                  <small>{{ group.items.length }}</small>
                  <i class="fa-solid" [class.fa-chevron-down]="!isSectionClosed(group.key)" [class.fa-chevron-right]="isSectionClosed(group.key)"></i>
                </span>
              </button>
              @if (!isSectionClosed(group.key)) {
                <div class="nav-sub">
                  @for (item of group.items; track item.route) {
                    <a [routerLink]="item.route" routerLinkActive="active" (click)="closeMobileNav()">
                      <i [class]="item.icon"></i><span>{{ item.label }}</span>
                    </a>
                  }
                </div>
              }
            }
          </nav>

          <div class="sidebar-footer">
            <span>v2.0.0</span>
            <span class="online-pill"><i class="fa-solid fa-circle"></i> Online</span>
          </div>
        </aside>

        <main class="ofa-content">
          <router-outlet></router-outlet>
        </main>

        @if (theme.style() === 'tally') {
          <aside class="tally-keybar">
            <div class="tally-keybar-title">GATEWAY KEYS</div>
            <a routerLink="/bill/sales/new"><span>F8</span><span>Sales</span></a>
            <a routerLink="/bill/sales"><span>F8L</span><span>Sales List</span></a>
            <a routerLink="/acc/vouchers"><span>F5</span><span>Voucher</span></a>
            <a routerLink="/partners/customers"><span>F2</span><span>Customers</span></a>
            <a routerLink="/inv/items"><span>Alt+I</span><span>Items</span></a>
            <a routerLink="/inv/units"><span>Alt+U</span><span>Units</span></a>
            <a routerLink="/pm"><span>Alt+M</span><span>Production</span></a>
            <a routerLink="/settings"><span>F11</span><span>Settings</span></a>
          </aside>
        }
      </div>
    </div>
  `,
  styles: [`
    .ofa-shell { display: flex; flex-direction: column; min-height: 100vh; background: var(--ofa-bg); }

    .ofa-topbar {
      background: var(--ofa-topbar-bg);
      color: var(--ofa-topbar-text);
      padding: 0.52rem 1rem;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 0.75rem;
      position: sticky;
      top: 0;
      z-index: 60;
      box-shadow: 0 2px 12px rgba(15, 23, 42, 0.12);
    }
    .top-left, .top-right { display: flex; align-items: center; gap: 0.5rem; flex-wrap: wrap; min-width: 0; }
    .top-brand { display: inline-flex; align-items: center; gap: 0.55rem; color: inherit; text-decoration: none; margin-right: 0.25rem; }
    .top-brand-logo {
      width: 34px; height: 34px; border-radius: 10px;
      background: rgba(255, 255, 255, 0.18); border: 1px solid rgba(255, 255, 255, 0.26);
      display: grid; place-items: center; font-weight: 800; font-size: 0.8rem; color: inherit; flex-shrink: 0;
    }
    .top-brand-text { display: flex; flex-direction: column; line-height: 1.15; }
    .top-brand-text strong { font-size: 0.96rem; font-weight: 800; letter-spacing: -0.01em; }
    .top-brand-text small { font-size: 0.67rem; opacity: 0.78; font-weight: 500; }

    .top-icon-btn, .top-pill-btn {
      display: inline-flex; align-items: center; gap: 0.35rem;
      height: 34px; padding: 0 0.68rem; border-radius: 9px;
      border: 1px solid rgba(148, 163, 184, 0.28);
      background: var(--ofa-topbar-pill-bg, rgba(255, 255, 255, 0.12));
      color: inherit; font-weight: 600; font-size: 0.81rem; cursor: pointer;
    }
    .top-icon-btn:hover, .top-pill-btn:hover { background: rgba(255, 255, 255, 0.22); }

    .top-select {
      height: 34px; border-radius: 9px; padding: 0 0.55rem; font-size: 0.81rem; font-weight: 600;
      border: 1px solid rgba(148, 163, 184, 0.32);
      background: var(--ofa-topbar-pill-bg, rgba(255, 255, 255, 0.14));
      color: inherit;
    }
    .top-select option { background: #1e293b; color: #f8fafc; }
    .theme-picker-wrap {
      display: inline-flex; align-items: center; gap: 0.35rem;
      padding: 0 0.45rem 0 0.6rem; height: 34px; border-radius: 9px;
      border: 1px solid rgba(148, 163, 184, 0.32);
      background: var(--ofa-topbar-pill-bg, rgba(255, 255, 255, 0.14));
    }
    .theme-picker-wrap .top-select { border: none; background: transparent; padding-left: 0; height: 30px; }

    .top-search-wrap {
      position: relative; flex: 1; max-width: 440px; display: flex; align-items: center;
      background: var(--ofa-topbar-search-bg, #ffffff);
      color: var(--ofa-topbar-search-text, #0f172a);
      border: 1px solid rgba(255, 255, 255, 0.22);
      border-radius: 999px; padding: 0.26rem 0.72rem; gap: 0.45rem;
      box-shadow: 0 2px 6px rgba(15, 23, 42, 0.08);
    }
    .top-search-wrap input { border: none; background: transparent; width: 100%; font-size: 0.82rem; color: inherit; outline: none; padding: 0.15rem 0; }
    .top-search-wrap input::placeholder { color: inherit; opacity: 0.65; }
    .top-search-wrap kbd {
      font-size: 0.68rem; color: inherit; opacity: 0.75;
      background: rgba(148, 163, 184, 0.18); border: 1px solid rgba(148, 163, 184, 0.3);
      border-radius: 5px; padding: 0.06rem 0.35rem; white-space: nowrap;
    }
    .search-dropdown {
      position: absolute; top: calc(100% + 6px); left: 0; right: 0; z-index: 900;
      background: var(--ofa-surface); border: 1px solid var(--ofa-border); border-radius: 12px;
      box-shadow: 0 14px 32px rgba(15, 23, 42, 0.18); max-height: 360px; overflow-y: auto; padding: 0.35rem;
    }
    .search-dropdown button { width: 100%; display: flex; align-items: center; gap: 0.6rem; padding: 0.48rem 0.65rem; border: none; background: transparent; text-align: left; border-radius: 8px; cursor: pointer; font-size: 0.84rem; color: var(--ofa-text); }
    .search-dropdown button small { margin-left: auto; color: var(--ofa-muted); font-size: 0.72rem; }
    .search-dropdown button:hover { background: var(--ofa-soft-tile, #e2e8f0); color: var(--ofa-primary); }

    .ctx-select, .style-picker { max-width: 190px; }
    .sync-btn.dirty { border-color: #f59e0b; background: rgba(245, 158, 11, 0.22); }
    .user-pill {
      display: flex; align-items: center; gap: 0.45rem; font-size: 0.81rem; font-weight: 600;
      padding: 0.2rem 0.65rem 0.2rem 0.28rem; height: 34px;
      border: 1px solid rgba(148, 163, 184, 0.3); border-radius: 999px;
      background: var(--ofa-topbar-pill-bg, rgba(255, 255, 255, 0.12)); color: inherit;
    }
    .avatar { width: 24px; height: 24px; border-radius: 999px; background: var(--ofa-primary); color: #fff; font-size: 0.75rem; font-weight: 700; display: grid; place-items: center; }

    .ofa-body {
      flex: 1; display: flex; align-items: flex-start; gap: 0.9rem; padding: 0.85rem; min-width: 0;
    }
    .ofa-sidebar {
      width: 256px; flex-shrink: 0;
      background: var(--ofa-sidebar-bg); color: var(--ofa-sidebar-text);
      display: flex; flex-direction: column;
      border: 1px solid var(--ofa-border);
      border-radius: 16px;
      height: calc(100vh - 82px);
      position: sticky; top: 68px;
      box-shadow: var(--ofa-card-shadow, 0 4px 18px rgba(15, 23, 42, 0.06));
      transition: width 0.18s ease, opacity 0.16s ease, transform 0.22s ease;
      overflow: hidden;
    }
    .ofa-sidebar.collapsed { width: 0; border: none; padding: 0; opacity: 0; pointer-events: none; box-shadow: none; }
    .drawer-close-btn { display: none; margin-left: auto; background: transparent; border: none; color: inherit; font-size: 1rem; cursor: pointer; padding: 0.25rem; }

    .brand-area { display: flex; align-items: center; gap: 0.65rem; padding: 0.82rem 0.95rem 0.72rem; border-bottom: 1px solid rgba(148, 163, 184, 0.18); }
    .brand-badge { width: 32px; height: 32px; border-radius: 9px; background: var(--ofa-primary-grad, var(--ofa-primary)); color: #fff; font-weight: 800; font-size: 0.8rem; display: grid; place-items: center; flex-shrink: 0; }
    .brand-meta { display: flex; flex-direction: column; line-height: 1.22; min-width: 0; }
    .brand-meta strong { font-size: 0.86rem; font-weight: 700; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .brand-meta small { font-size: 0.67rem; opacity: 0.74; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }

    .module-box { padding: 0.65rem 0.85rem 0.5rem; border-bottom: 1px solid rgba(148, 163, 184, 0.14); }
    .module-box label { display: block; font-size: 0.62rem; font-weight: 700; opacity: 0.66; letter-spacing: 0.08em; margin-bottom: 0.28rem; }
    .module-box select { width: 100%; background: rgba(148, 163, 184, 0.12); color: inherit; border: 1px solid rgba(148, 163, 184, 0.26); border-radius: 9px; padding: 0.38rem 0.55rem; font-size: 0.8rem; font-weight: 600; }
    .module-box select option { background: #1e293b; color: #f8fafc; }

    .nav-list { flex: 1; padding: 0.55rem 0.68rem 1rem; overflow-y: auto; display: flex; flex-direction: column; gap: 0.4rem; }
    .nav-list::-webkit-scrollbar { width: 5px; }
    .nav-list::-webkit-scrollbar-thumb { background: rgba(148, 163, 184, 0.3); border-radius: 999px; }
    .nav-group-title {
      width: 100%; background: rgba(148, 163, 184, 0.07); border: 1px solid transparent; border-radius: 9px; color: inherit; opacity: 0.92;
      font-size: 0.71rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.055em;
      padding: 0.5rem 0.65rem; display: flex; justify-content: space-between; align-items: center; cursor: pointer;
    }
    .nav-group-title:hover { opacity: 1; background: rgba(148, 163, 184, 0.14); }
    .grp-meta { display: inline-flex; align-items: center; gap: 0.35rem; opacity: 0.72; }
    .grp-meta small { font-size: 0.66rem; background: rgba(148, 163, 184, 0.18); padding: 0.05rem 0.36rem; border-radius: 999px; }
    .nav-sub { display: flex; flex-direction: column; gap: 0.22rem; padding: 0.18rem 0 0.28rem 0.35rem; margin: 0.05rem 0 0.12rem 0.35rem; border-left: 1.5px solid rgba(148, 163, 184, 0.2); }
    .nav-sub a {
      display: flex; align-items: center; gap: 0.6rem; color: inherit; text-decoration: none;
      padding: 0.48rem 0.72rem; border-radius: 10px; font-size: 0.82rem; font-weight: 500; opacity: 0.86;
      transition: background-color 0.14s ease, transform 0.1s ease;
    }
    .nav-sub a i { width: 16px; text-align: center; font-size: 0.82rem; opacity: 0.85; }
    .nav-sub a:hover { opacity: 1; background: rgba(148, 163, 184, 0.14); transform: translateX(2px); }
    .nav-sub a.active {
      opacity: 1;
      background: var(--ofa-sidebar-active-bg);
      color: var(--ofa-sidebar-active-text);
      font-weight: 700;
      box-shadow: 0 4px 10px rgba(15, 23, 42, 0.16);
    }
    .nav-sub a.active i { opacity: 1; }

    .sidebar-footer {
      padding: 0.58rem 0.9rem; border-top: 1px solid rgba(148, 163, 184, 0.18);
      font-size: 0.71rem; display: flex; justify-content: space-between; align-items: center; font-weight: 600;
    }
    .online-pill { display: inline-flex; align-items: center; gap: 0.32rem; color: #10b981; font-weight: 700; }
    .online-pill i { font-size: 0.52rem; }

    .ofa-content { flex: 1; min-width: 0; padding: 0.05rem 0.1rem; }

    .tally-keybar {
      width: 112px; flex-shrink: 0; background: #0f766e; color: #fff; border-radius: 12px;
      padding: 0.6rem 0.45rem; display: flex; flex-direction: column; gap: 0.35rem;
      position: sticky; top: 68px; box-shadow: var(--ofa-card-shadow);
    }
    .tally-keybar-title { font-size: 0.64rem; font-weight: 800; letter-spacing: 0.08em; text-align: center; opacity: 0.85; padding-bottom: 0.3rem; border-bottom: 1px solid rgba(255,255,255,0.2); }
    .tally-keybar a { display: flex; flex-direction: column; align-items: flex-start; padding: 0.35rem 0.45rem; border-radius: 6px; background: rgba(255,255,255,0.1); color: #fff; text-decoration: none; font-size: 0.72rem; }
    .tally-keybar a span:first-child { font-weight: 800; color: #fde047; font-size: 0.68rem; }

    .mobile-backdrop { display: none; }

    @media (max-width: 960px) {
      .mobile-backdrop { display: block; position: fixed; inset: 0; background: rgba(15, 23, 42, 0.55); z-index: 1350; backdrop-filter: blur(2px); }
      .ofa-sidebar,
      .ofa-sidebar.collapsed {
        position: fixed; left: 0.55rem; top: 0.55rem; bottom: 0.55rem;
        width: 274px !important; height: auto; z-index: 1400;
        opacity: 1 !important; pointer-events: auto !important;
        transform: translateX(-120%);
        border: 1px solid var(--ofa-border);
      }
      .ofa-sidebar.mobile-open { transform: translateX(0); }
      .drawer-close-btn { display: inline-flex; }
      .tally-keybar { display: none; }
    }

    @media (max-width: 780px) {
      .ofa-body { padding: 0.55rem; gap: 0; }
      .ofa-topbar { flex-wrap: wrap; padding: 0.5rem 0.68rem; gap: 0.45rem; }
      .top-search-wrap { order: 3; flex: 1 0 100%; max-width: none; }
      .brand-sub, .user-name, .top-search-wrap kbd { display: none; }
      .ctx-select { max-width: 130px; }
      .style-picker { max-width: 145px; }
    }
  `]
})
export class AppShellComponent implements OnInit {
  @ViewChild('menuSearchInput') menuSearchInput?: ElementRef<HTMLInputElement>;

  readonly session = inject(SessionStore);
  readonly theme = inject(ThemeStore);
  readonly context = inject(WorkContextStore);
  readonly cache = inject(MasterCacheStore);
  private readonly api = inject(OfaApiService);
  private readonly entitlements = inject(EntitlementsStore);
  private readonly settings = inject(SettingsStore);
  private readonly router = inject(Router);

  readonly collapsed = signal(false);
  readonly mobileOpen = signal(false);
  readonly searchTerm = signal('');
  readonly activeModule = signal<'all' | 'billing' | 'inventory' | 'accounting' | 'masters' | 'admin'>('all');
  // Start with only essential sections expanded cleanly; users open other accordions on click!
  private readonly closedSections = signal<Set<string>>(new Set(['geo', 'logistics', 'partners', 'accMasters', 'admin']));

  @HostListener('window:keydown', ['$event'])
  onGlobalKey(event: KeyboardEvent): void {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault();
      this.menuSearchInput?.nativeElement.focus();
    }
  }

  private canShow(item: NavLinkItem): boolean {
    if (item.superAdminOnly && !this.session.isSuperAdmin()) return false;
    if (item.tenantOnly && this.session.isSuperAdmin()) return false;
    if (item.moduleKey && !this.entitlements.hasModule(item.moduleKey)) return false;
    if (item.settingKey && !this.settings.getBool(item.settingKey, item.defaultSetting ?? false)) return false;
    return true;
  }

  readonly visibleGroups = computed(() => {
    const mod = this.activeModule();
    return NAV_GROUPS
      .filter(g => mod === 'all' || g.moduleArea === mod)
      .map(g => ({ ...g, items: g.items.filter(i => this.canShow(i)) }))
      .filter(g => g.items.length > 0);
  });

  readonly searchResults = computed(() => {
    const q = this.searchTerm().trim().toLowerCase();
    if (!q) return [];
    const all = NAV_GROUPS.flatMap(g => g.items).filter(i => this.canShow(i));
    return all.filter(i => i.label.toLowerCase().includes(q) || i.route.toLowerCase().includes(q)).slice(0, 12);
  });

  toggleSection(key: string): void {
    const next = new Set(this.closedSections());
    if (next.has(key)) next.delete(key);
    else next.add(key);
    this.closedSections.set(next);
  }

  isSectionClosed(key: string): boolean {
    return this.closedSections().has(key);
  }

  toggleSidebar(): void {
    if (typeof window !== 'undefined' && window.innerWidth <= 960) {
      this.mobileOpen.update((v) => !v);
    } else {
      this.collapsed.update((v) => !v);
    }
  }

  closeMobileNav(): void {
    this.mobileOpen.set(false);
  }

  navigateSearch(route: string): void {
    this.searchTerm.set('');
    this.mobileOpen.set(false);
    void this.router.navigateByUrl(route);
  }

  jumpToFirstMatch(): void {
    const first = this.searchResults()[0];
    if (first) this.navigateSearch(first.route);
  }

  async ngOnInit(): Promise<void> {
    if (this.session.isAuthenticated() && !this.session.isSuperAdmin()) {
      this.api.getEntitlements().subscribe(r => r.success && r.data && this.entitlements.setEntitlements(r.data));
      this.api.getSettings(this.context.branchId()).subscribe(r => r.success && r.data && this.settings.hydrate(r.data));
      await this.cache.ensureInitialized();
    }
  }

  async refreshWorkspace(): Promise<void> {
    if (this.session.isAuthenticated() && !this.session.isSuperAdmin()) {
      this.api.getEntitlements().subscribe(r => r.success && r.data && this.entitlements.setEntitlements(r.data));
      this.api.getSettings(this.context.branchId()).subscribe(r => r.success && r.data && this.settings.hydrate(r.data));
    }
    await this.cache.syncNow();
  }

  setStyle(value: string): void {
    this.theme.setStyle(value as UiDesignStyle);
  }

  logout(): void {
    this.session.clear();
    this.entitlements.clear();
    this.settings.clear();
    void this.router.navigateByUrl('/auth/login');
  }
}
