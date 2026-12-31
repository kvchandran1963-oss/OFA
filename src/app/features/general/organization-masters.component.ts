import { CommonModule } from '@angular/common';
import { Component, signal } from '@angular/core';
import { GenericFieldSpec, GenericMasterCrudComponent } from '../../shared/ui/generic-master-crud.component';
import { PageHeaderComponent } from '../../shared/ui/page-header.component';
import { MasterEntityName } from '../../core/cache/master-cache.store';

interface MasterTabConfig {
  id: string;
  label: string;
  endpoint: string;
  singular: string;
  syncKey?: MasterEntityName;
  fields: GenericFieldSpec[];
}

const TABS: MasterTabConfig[] = [
  {
    id: 'branches', label: 'Branches', endpoint: 'organization/branches', singular: 'Branch',
    fields: [
      { key: 'code', label: 'Code', required: true },
      { key: 'name', label: 'Branch Name', required: true },
      { key: 'stateCode', label: 'State Code', defaultValue: '32', required: true },
      { key: 'gstin', label: 'GSTIN' },
      { key: 'isActive', label: 'Active', type: 'checkbox', defaultValue: true }
    ]
  },
  {
    id: 'godowns', label: 'Godowns / Stores', endpoint: 'organization/godowns', singular: 'Godown',
    fields: [
      { key: 'branchId', label: 'Branch ID', type: 'number', defaultValue: 1, required: true },
      { key: 'code', label: 'Code', required: true },
      { key: 'name', label: 'Godown Name', required: true },
      { key: 'isProductionStore', label: 'Production Store', type: 'checkbox', defaultValue: false }
    ]
  },
  {
    id: 'fy', label: 'Financial Years', endpoint: 'organization/financial-years', singular: 'FY',
    fields: [
      { key: 'code', label: 'Code (e.g. 2026-27)', required: true },
      { key: 'startDate', label: 'Start Date', type: 'date', required: true },
      { key: 'endDate', label: 'End Date', type: 'date', required: true },
      { key: 'isCurrent', label: 'Current FY', type: 'checkbox', defaultValue: true }
    ]
  },
  {
    id: 'categories', label: 'Item Categories', endpoint: 'masters/categories', singular: 'Category', syncKey: 'categories',
    fields: [{ key: 'code', label: 'Code', required: true }, { key: 'name', label: 'Category Name', required: true }]
  },
  {
    id: 'units', label: 'Units (UOM)', endpoint: 'masters/units', singular: 'Unit', syncKey: 'units',
    fields: [
      { key: 'code', label: 'Code', required: true },
      { key: 'name', label: 'Unit Name', required: true },
      { key: 'uqcCode', label: 'GST UQC' },
      { key: 'decimalPlaces', label: 'Decimals', type: 'number', defaultValue: 2 }
    ]
  },
  {
    id: 'itemTypes', label: 'Item Types', endpoint: 'masters/item-types', singular: 'Item Type',
    fields: [
      { key: 'code', label: 'Code', required: true },
      { key: 'name', label: 'Type Name', required: true },
      { key: 'trackInventory', label: 'Track Stock', type: 'checkbox', defaultValue: true }
    ]
  },
  {
    id: 'costCentres', label: 'Cost Centres', endpoint: 'masters/cost-centres', singular: 'Cost Centre',
    fields: [{ key: 'code', label: 'Code', required: true }, { key: 'name', label: 'Cost Centre Name', required: true }]
  },
  {
    id: 'transporters', label: 'Transporters', endpoint: 'masters/transporters', singular: 'Transporter',
    fields: [
      { key: 'code', label: 'Code', required: true },
      { key: 'name', label: 'Transporter Name', required: true },
      { key: 'transporterGstin', label: 'Transporter ID/GSTIN' },
      { key: 'vehicleNumber', label: 'Default Vehicle #' }
    ]
  }
];

@Component({
  selector: 'ofa-organization-masters',
  standalone: true,
  imports: [CommonModule, PageHeaderComponent, GenericMasterCrudComponent],
  template: `
    <ofa-page-header
      title="All Organization &amp; Setup Masters"
      subtitle="Single reusable master engine powering Branches, Godowns, Financial Years, Categories, Units, Cost Centres &amp; Transporters">
    </ofa-page-header>

    <div class="ofa-card tab-bar">
      @for (t of tabs; track t.id) {
        <button type="button" class="ofa-btn" [class.ofa-btn-primary]="activeTab().id === t.id" (click)="activeTab.set(t)">
          {{ t.label }}
        </button>
      }
    </div>

    <ofa-generic-master-crud
      [endpoint]="activeTab().endpoint"
      [singularLabel]="activeTab().singular"
      [fields]="activeTab().fields"
      [syncCacheKey]="activeTab().syncKey">
    </ofa-generic-master-crud>
  `,
  styles: [`.tab-bar { display: flex; gap: 0.5rem; flex-wrap: wrap; margin-bottom: 1rem; }`]
})
export class OrganizationMastersComponent {
  readonly tabs = TABS;
  readonly activeTab = signal<MasterTabConfig>(TABS[0]);
}
