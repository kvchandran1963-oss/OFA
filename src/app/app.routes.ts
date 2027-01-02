import { Routes } from '@angular/router';
import { authChildGuard, authMatchGuard, featureGuard, superAdminGuard } from './core/auth/auth.guards';
import { AppShellComponent } from './layouts/app-shell/app-shell.component';

export const routes: Routes = [
  {
    path: 'auth/login',
    loadComponent: () => import('./features/auth/login.component').then(m => m.LoginComponent)
  },
  {
    path: '',
    component: AppShellComponent,
    canMatch: [authMatchGuard],
    canActivateChild: [authChildGuard, featureGuard],
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
      {
        path: 'dashboard',
        loadComponent: () => import('./features/dashboard/dashboard.component').then(m => m.DashboardComponent)
      },
      {
        path: 'sa/tenants',
        canMatch: [superAdminGuard],
        loadComponent: () => import('./features/super-admin/tenants/tenants.component').then(m => m.TenantsComponent)
      },
      {
        path: 'sa/packages',
        canMatch: [superAdminGuard],
        loadComponent: () => import('./features/super-admin/packages/packages.component').then(m => m.PackagesComponent)
      },
      {
        path: 'settings',
        data: { module: 'general' },
        loadComponent: () => import('./features/settings/settings-hub.component').then(m => m.SettingsHubComponent)
      },
      // Dedicated General & Partner Master Routes (Separate Link Per Master)
      {
        path: 'partners/customers',
        data: { module: 'general' },
        loadComponent: () => import('./features/partners/customers-page.component').then(m => m.CustomersPageComponent)
      },
      {
        path: 'partners/suppliers',
        data: { module: 'general' },
        loadComponent: () => import('./features/partners/suppliers-page.component').then(m => m.SuppliersPageComponent)
      },
      {
        path: 'partners/agents',
        data: { module: 'general' },
        loadComponent: () => import('./features/masters/master-registry-pages').then(m => m.SalesAgentsMasterPage)
      },
      {
        path: 'partners/customer-types',
        data: { module: 'general' },
        loadComponent: () => import('./features/masters/master-registry-pages').then(m => m.CustomerTypesMasterPage)
      },
      {
        path: 'geo/states',
        data: { module: 'general' },
        loadComponent: () => import('./features/masters/master-registry-pages').then(m => m.StatesMasterPage)
      },
      {
        path: 'geo/districts',
        data: { module: 'general' },
        loadComponent: () => import('./features/masters/master-registry-pages').then(m => m.DistrictsMasterPage)
      },
      {
        path: 'geo/areas',
        data: { module: 'general' },
        loadComponent: () => import('./features/masters/master-registry-pages').then(m => m.AreasMasterPage)
      },
      {
        path: 'geo/routes',
        data: { module: 'general' },
        loadComponent: () => import('./features/masters/master-registry-pages').then(m => m.RoutesMasterPage)
      },
      {
        path: 'logistics/transporters',
        data: { module: 'general' },
        loadComponent: () => import('./features/masters/master-registry-pages').then(m => m.TransportersMasterPage)
      },
      {
        path: 'logistics/drivers',
        data: { module: 'general' },
        loadComponent: () => import('./features/masters/master-registry-pages').then(m => m.DriversMasterPage)
      },
      {
        path: 'logistics/vehicles',
        data: { module: 'general' },
        loadComponent: () => import('./features/masters/master-registry-pages').then(m => m.VehiclesMasterPage)
      },
      {
        path: 'gen/company',
        data: { module: 'general' },
        loadComponent: () => import('./features/general/company-profile.component').then(m => m.CompanyProfileComponent)
      },
      {
        path: 'gen/branches',
        data: { module: 'general' },
        loadComponent: () => import('./features/masters/master-registry-pages').then(m => m.BranchesMasterPage)
      },
      {
        path: 'gen/currencies',
        data: { module: 'general' },
        loadComponent: () => import('./features/masters/master-registry-pages').then(m => m.CurrenciesMasterPage)
      },
      {
        path: 'gen/coupons',
        data: { module: 'general' },
        loadComponent: () => import('./features/masters/master-registry-pages').then(m => m.CouponsMasterPage)
      },
      {
        path: 'gen/devices',
        data: { module: 'general' },
        loadComponent: () => import('./features/masters/master-registry-pages').then(m => m.DevicesMasterPage)
      },
      {
        path: 'gen/printers',
        data: { module: 'general' },
        loadComponent: () => import('./features/masters/master-registry-pages').then(m => m.PrintersMasterPage)
      },
      { path: 'gen/parties', redirectTo: 'partners/customers', pathMatch: 'full' },
      { path: 'gen/organization', redirectTo: 'gen/branches', pathMatch: 'full' },
      {
        path: 'gen/menu-permissions',
        data: { module: 'general' },
        loadComponent: () => import('./features/general/menu-permissions.component').then(m => m.MenuPermissionsComponent)
      },
      {
        path: 'gen/approval-settings',
        data: { module: 'general' },
        loadComponent: () => import('./features/general/approval-settings.component').then(m => m.ApprovalSettingsComponent)
      },
      {
        path: 'gen/document-types',
        data: { module: 'general' },
        loadComponent: () => import('./features/general/document-types.component').then(m => m.DocumentTypesComponent)
      },
      {
        path: 'gen/print-designer',
        data: { module: 'general' },
        loadComponent: () => import('./features/general/print-designer.component').then(m => m.PrintDesignerComponent)
      },
      {
        path: 'gen/branch-sync-rules',
        data: { module: 'branchSync' },
        loadComponent: () => import('./features/general/branch-sync-rules.component').then(m => m.BranchSyncRulesComponent)
      },
      {
        path: 'gen/data-import',
        data: { module: 'general' },
        loadComponent: () => import('./features/general/data-import-hub.component').then(m => m.DataImportHubComponent)
      },
      {
        path: 'gen/mobile-tracking',
        data: { module: 'general' },
        loadComponent: () => import('./features/general/mobile-tracking.component').then(m => m.MobileTrackingComponent)
      },
      {
        path: 'clinic',
        data: { module: 'general' },
        children: [
          { path: '', pathMatch: 'full', redirectTo: 'appointments' },
          { path: 'appointments', data: { tab: 'calendar' }, loadComponent: () => import('./features/clinic/clinic-workspace.component').then(m => m.ClinicWorkspaceComponent) },
          { path: 'patients', data: { tab: 'patients' }, loadComponent: () => import('./features/clinic/clinic-workspace.component').then(m => m.ClinicWorkspaceComponent) },
          { path: 'consultation', data: { tab: 'consult' }, loadComponent: () => import('./features/clinic/clinic-workspace.component').then(m => m.ClinicWorkspaceComponent) },
          { path: 'lab', data: { tab: 'lab' }, loadComponent: () => import('./features/clinic/clinic-workspace.component').then(m => m.ClinicWorkspaceComponent) },
          { path: 'doctors', data: { tab: 'doctors' }, loadComponent: () => import('./features/clinic/clinic-workspace.component').then(m => m.ClinicWorkspaceComponent) }
        ]
      },
      // Dedicated Accounting Masters & Operations
      {
        path: 'acc',
        data: { module: 'accounting' },
        children: [
          { path: '', pathMatch: 'full', redirectTo: 'vouchers' },
          {
            path: 'ledgers',
            loadComponent: () => import('./features/accounting/accounts-master.component').then(m => m.AccountsMasterComponent)
          },
          {
            path: 'banks',
            loadComponent: () => import('./features/masters/master-registry-pages').then(m => m.BanksMasterPage)
          },
          {
            path: 'financial-years',
            loadComponent: () => import('./features/masters/master-registry-pages').then(m => m.FinancialYearsMasterPage)
          },
          {
            path: 'cost-centres',
            loadComponent: () => import('./features/masters/master-registry-pages').then(m => m.CostCentresMasterPage)
          },
          {
            path: 'analytics-centres',
            loadComponent: () => import('./features/masters/master-registry-pages').then(m => m.AnalyticsCentresMasterPage)
          },
          {
            path: 'vouchers',
            data: { mode: 'list' },
            loadComponent: () => import('./features/accounting/vouchers.component').then(m => m.VouchersComponent)
          },
          {
            path: 'vouchers/new',
            data: { mode: 'editor' },
            loadComponent: () => import('./features/accounting/vouchers.component').then(m => m.VouchersComponent)
          },
          {
            path: 'ageing',
            loadComponent: () => import('./features/accounting/ageing-report.component').then(m => m.AgeingReportComponent)
          },
          {
            path: 'reports',
            loadComponent: () => import('./features/accounting/financial-reports.component').then(m => m.FinancialReportsComponent)
          },
          {
            path: 'brs-profit',
            loadComponent: () => import('./features/accounting/brs-and-profit.component').then(m => m.BrsAndProfitComponent)
          },
          {
            path: 'daybook-cheques',
            loadComponent: () => import('./features/accounting/daybook-cheques.component').then(m => m.DaybookChequesComponent)
          },
          {
            path: 'financial-year',
            loadComponent: () => import('./features/accounting/financial-year-control.component').then(m => m.FinancialYearControlComponent)
          }
        ]
      },
      // Dedicated Inventory Masters (Each with its OWN Route & Page)
      {
        path: 'inv',
        data: { module: 'inventory' },
        children: [
          { path: '', pathMatch: 'full', redirectTo: 'items' },
          {
            path: 'items',
            loadComponent: () => import('./features/inventory/items-master.component').then(m => m.ItemsMasterComponent)
          },
          {
            path: 'godowns',
            loadComponent: () => import('./features/masters/master-registry-pages').then(m => m.GodownsMasterPage)
          },
          {
            path: 'categories',
            loadComponent: () => import('./features/masters/master-registry-pages').then(m => m.CategoriesMasterPage)
          },
          {
            path: 'sub-categories',
            loadComponent: () => import('./features/masters/master-registry-pages').then(m => m.SubCategoriesMasterPage)
          },
          {
            path: 'units',
            loadComponent: () => import('./features/inventory/units-master.component').then(m => m.UnitsMasterComponent)
          },
          {
            path: 'item-types',
            loadComponent: () => import('./features/masters/master-registry-pages').then(m => m.ItemTypesMasterPage)
          },
          {
            path: 'discount-groups',
            loadComponent: () => import('./features/masters/master-registry-pages').then(m => m.DiscountGroupsMasterPage)
          },
          {
            path: 'material-types',
            loadComponent: () => import('./features/masters/master-registry-pages').then(m => m.MaterialTypesMasterPage)
          },
          {
            path: 'brands',
            loadComponent: () => import('./features/masters/master-registry-pages').then(m => m.BrandsMasterPage)
          },
          {
            path: 'colours',
            loadComponent: () => import('./features/masters/master-registry-pages').then(m => m.ColoursMasterPage)
          },
          {
            path: 'sizes',
            loadComponent: () => import('./features/masters/master-registry-pages').then(m => m.SizesMasterPage)
          },
          {
            path: 'designs',
            loadComponent: () => import('./features/masters/master-registry-pages').then(m => m.DesignsMasterPage)
          },
          {
            path: 'racks',
            loadComponent: () => import('./features/masters/master-registry-pages').then(m => m.RacksMasterPage)
          },
          {
            path: 'hsn-codes',
            loadComponent: () => import('./features/masters/master-registry-pages').then(m => m.HsnCodesMasterPage)
          },
          {
            path: 'taxes',
            loadComponent: () => import('./features/masters/master-registry-pages').then(m => m.TaxesMasterPage)
          },
          {
            path: 'cesses',
            loadComponent: () => import('./features/masters/master-registry-pages').then(m => m.CessMasterPage)
          },
          { path: 'masters', redirectTo: 'taxes', pathMatch: 'full' },
          {
            path: 'transfers',
            data: { mode: 'list', settingKey: 'inventory.godownEnabled', defaultSetting: true },
            loadComponent: () => import('./features/inventory/stock-transfers.component').then(m => m.StockTransfersComponent)
          },
          {
            path: 'transfers/new',
            data: { mode: 'editor', settingKey: 'inventory.godownEnabled', defaultSetting: true },
            loadComponent: () => import('./features/inventory/stock-transfers.component').then(m => m.StockTransfersComponent)
          },
          {
            path: 'batches',
            data: { settingKey: 'inventory.batchTrackingEnabled' },
            loadComponent: () => import('./features/inventory/batch-management.component').then(m => m.BatchManagementComponent)
          },
          {
            path: 'stock-journal',
            data: { mode: 'list' },
            loadComponent: () => import('./features/inventory/stock-journal.component').then(m => m.StockJournalComponent)
          },
          {
            path: 'stock-journal/new',
            data: { mode: 'editor' },
            loadComponent: () => import('./features/inventory/stock-journal.component').then(m => m.StockJournalComponent)
          },
          {
            path: 'pricing-kits',
            loadComponent: () => import('./features/inventory/pricing-kits.component').then(m => m.PricingKitsComponent)
          },
          {
            path: 'settings',
            data: { defaultSection: 'inventory' },
            loadComponent: () => import('./features/settings/settings-hub.component').then(m => m.SettingsHubComponent)
          }
        ]
      },
      {
        path: 'pm',
        data: { module: 'production' },
        loadComponent: () => import('./features/production/production-workspace.component').then(m => m.ProductionWorkspaceComponent)
      },
      {
        path: 'bill',
        data: { module: 'billing' },
        children: [
          { path: '', pathMatch: 'full', redirectTo: 'sales' },
          {
            path: 'sales-orders',
            data: { mode: 'list', settingKey: 'sales.salesOrdersEnabled', defaultSetting: true },
            loadComponent: () => import('./features/billing/sales-orders.component').then(m => m.SalesOrdersComponent)
          },
          {
            path: 'sales-orders/new',
            data: { mode: 'editor', settingKey: 'sales.salesOrdersEnabled', defaultSetting: true },
            loadComponent: () => import('./features/billing/sales-orders.component').then(m => m.SalesOrdersComponent)
          },
          {
            path: 'sales-orders/:id',
            data: { mode: 'editor', settingKey: 'sales.salesOrdersEnabled', defaultSetting: true },
            loadComponent: () => import('./features/billing/sales-orders.component').then(m => m.SalesOrdersComponent)
          },
          {
            path: 'sales',
            loadComponent: () => import('./features/billing/sales-list.component').then(m => m.SalesListComponent)
          },
          {
            path: 'sales/new',
            loadComponent: () => import('./features/billing/sales-editor.component').then(m => m.SalesEditorComponent)
          },
          {
            path: 'sales/:id',
            loadComponent: () => import('./features/billing/sales-editor.component').then(m => m.SalesEditorComponent)
          },
          {
            path: 'purchases',
            data: { mode: 'list' },
            loadComponent: () => import('./features/billing/purchases.component').then(m => m.PurchasesComponent)
          },
          {
            path: 'purchases/new',
            data: { mode: 'editor' },
            loadComponent: () => import('./features/billing/purchases.component').then(m => m.PurchasesComponent)
          },
          {
            path: 'purchases/:id',
            data: { mode: 'editor' },
            loadComponent: () => import('./features/billing/purchases.component').then(m => m.PurchasesComponent)
          },
          {
            path: 'tokens',
            data: { settingKey: 'sales.tokensEnabled' },
            loadComponent: () => import('./features/billing/supermarket-tokens.component').then(m => m.SupermarketTokensComponent)
          },
          {
            path: 'pos',
            data: { settingKey: 'sales.posEnabled', defaultSetting: true },
            loadComponent: () => import('./features/billing/pos-counter.component').then(m => m.PosCounterComponent)
          },
          {
            path: 'quotations-loadsheets',
            data: { mode: 'list', settingKey: 'sales.quotationsEnabled', defaultSetting: true },
            loadComponent: () => import('./features/billing/quotations-loadsheets.component').then(m => m.QuotationsLoadsheetsComponent)
          },
          {
            path: 'quotations-loadsheets/new',
            data: { mode: 'editor', settingKey: 'sales.quotationsEnabled', defaultSetting: true },
            loadComponent: () => import('./features/billing/quotations-loadsheets.component').then(m => m.QuotationsLoadsheetsComponent)
          }
        ]
      },
      {
        path: 'gst',
        data: { module: 'gst' },
        loadComponent: () => import('./features/gst/gst-compliance.component').then(m => m.GstComplianceComponent)
      },
      {
        path: 'not-entitled',
        loadComponent: () => import('./features/shared-modules/module-workspace.component').then(m => m.ModuleWorkspaceComponent),
        data: { sectionTitle: 'Module Not Included', legacyRef: 'Upgrade your tenant package to enable this module.' }
      }
    ]
  },
  { path: '**', redirectTo: 'dashboard' }
];
