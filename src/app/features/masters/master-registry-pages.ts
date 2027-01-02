import { Component } from '@angular/core';
import { ErpMasterCrudComponent, ErpMasterSchema } from '../../shared/ui/erp-master-crud.component';

// ---------------- 1. ORGANIZATION & COMPANY SETUP ----------------
@Component({ selector: 'ofa-branches-page', standalone: true, imports: [ErpMasterCrudComponent], template: '<ofa-erp-master-crud [schema]="schema"></ofa-erp-master-crud>' })
export class BranchesMasterPage {
  readonly schema: ErpMasterSchema = {
  title: 'Branches / Outlets',
  breadcrumb: 'Masters > Organization > Branches',
  subtitle: 'Manage company outlets, GSTIN per branch, state codes, and Head Office assignment',
  singular: 'Branch',
  endpoint: 'organization/branches',
  deleteEndpoint: 'organization/branches',
  fields: [
    { key: 'code', label: 'Branch Code', required: true, uppercase: true, placeholder: 'BR-01', section: '1. Branch Identity' },
    { key: 'name', label: 'Branch Name', required: true, placeholder: 'Head Office / Ernakulam', section: '1. Branch Identity' },
    { key: 'stateCode', label: 'GST State Code', required: true, defaultValue: '32', placeholder: '32', hint: '2-digit GST State Code (32 = Kerala)', section: '1. Branch Identity' },
    { key: 'gstin', label: 'Branch GSTIN', maxLength: 15, uppercase: true, placeholder: '32AABCU9603R1ZM', section: '1. Branch Identity' },
    { key: 'phone', label: 'Phone', placeholder: '+91 484 ...', section: '2. Contact & Address' },
    { key: 'email', label: 'Email', placeholder: 'branch@company.com', section: '2. Contact & Address' },
    { key: 'addressLine1', label: 'Address Line 1', placeholder: 'Building / Street', section: '2. Contact & Address' },
    { key: 'city', label: 'City', placeholder: 'Kochi', section: '2. Contact & Address' },
    { key: 'pinCode', label: 'PIN Code', placeholder: '682001', section: '2. Contact & Address' },
    { key: 'isHeadOffice', label: 'Head Office Branch', type: 'checkbox', defaultValue: false, section: '3. Flags' },
    { key: 'isActive', label: 'Active', type: 'checkbox', defaultValue: true, section: '3. Flags' }
  ],
  columns: [
    { key: 'code', label: 'Code', type: 'badge' },
    { key: 'name', label: 'Branch Name' },
    { key: 'stateCode', label: 'State' },
    { key: 'gstin', label: 'GSTIN' },
    { key: 'phone', label: 'Phone' },
    { key: 'city', label: 'City' },
    { key: 'isHeadOffice', label: 'HO', type: 'bool', align: 'center' },
    { key: 'isActive', label: 'Active', type: 'bool', align: 'center' }
  ]
};
}

@Component({ selector: 'ofa-godowns-page', standalone: true, imports: [ErpMasterCrudComponent], template: '<ofa-erp-master-crud [schema]="schema"></ofa-erp-master-crud>' })
export class GodownsMasterPage {
  readonly schema: ErpMasterSchema = {
  title: 'Godowns / Warehouses',
  breadcrumb: 'Masters > Inventory > Godowns',
  subtitle: 'Branch-linked stores, production warehouses, retail floors, and damaged goods locations',
  singular: 'Godown',
  endpoint: 'organization/godowns',
  deleteEndpoint: 'organization/godowns',
  filterFieldKey: 'branchId',
  filterLabel: 'Branch',
  fields: [
    { key: 'branchId', label: 'Branch', type: 'select', required: true, lookupEndpoint: 'organization/branches', defaultValue: 1, section: '1. Store Identity' },
    { key: 'code', label: 'Godown Code', required: true, uppercase: true, placeholder: 'GD-01', section: '1. Store Identity' },
    { key: 'name', label: 'Godown / Store Name', required: true, placeholder: 'Main Store', section: '1. Store Identity' },
    {
      key: 'godownType', label: 'Store Type', type: 'select', defaultValue: 'Main', section: '1. Store Identity',
      staticOptions: [
        { value: 'Main', label: 'Main Warehouse' },
        { value: 'Retail', label: 'Retail Showroom / Floor' },
        { value: 'Production', label: 'Production Store' },
        { value: 'Damaged', label: 'Damaged / Scrap Store' },
        { value: 'ColdStorage', label: 'Cold Storage' }
      ]
    },
    { key: 'contactPerson', label: 'Store Incharge', placeholder: 'Manager / Keeper', section: '2. Contact & Flags' },
    { key: 'contactPhone', label: 'Contact Phone', placeholder: 'Mobile #', section: '2. Contact & Flags' },
    { key: 'address', label: 'Store Location / Address', type: 'textarea', fullWidth: true, section: '2. Contact & Flags' },
    { key: 'isDefault', label: 'Default Store', type: 'checkbox', defaultValue: false, section: '2. Contact & Flags' },
    { key: 'isProductionStore', label: 'Production Store', type: 'checkbox', defaultValue: false, section: '2. Contact & Flags' },
    { key: 'isActive', label: 'Active', type: 'checkbox', defaultValue: true, section: '2. Contact & Flags' }
  ],
  columns: [
    { key: 'code', label: 'Code', type: 'badge' },
    { key: 'name', label: 'Godown Name' },
    { key: 'branchId', label: 'Branch', type: 'lookup' },
    { key: 'godownType', label: 'Type' },
    { key: 'contactPerson', label: 'Incharge' },
    { key: 'contactPhone', label: 'Phone' },
    { key: 'isProductionStore', label: 'Prod Store', type: 'bool', align: 'center' },
    { key: 'isActive', label: 'Active', type: 'bool', align: 'center' }
  ]
};
}

@Component({ selector: 'ofa-fy-page', standalone: true, imports: [ErpMasterCrudComponent], template: '<ofa-erp-master-crud [schema]="schema"></ofa-erp-master-crud>' })
export class FinancialYearsMasterPage {
  readonly schema: ErpMasterSchema = {
  title: 'Financial Years',
  breadcrumb: 'Masters > Accounts > Financial Years',
  subtitle: 'Accounting period definitions, current year switch, and invoice prefix mapping',
  singular: 'Financial Year',
  endpoint: 'organization/financial-years',
  fields: [
    { key: 'code', label: 'FY Code', required: true, uppercase: true, placeholder: '2026-27', section: 'Accounting Period' },
    { key: 'invoicePrefixCode', label: 'Invoice FY Prefix', placeholder: '26-27', section: 'Accounting Period' },
    { key: 'startDate', label: 'Start Date', type: 'date', required: true, section: 'Accounting Period' },
    { key: 'endDate', label: 'End Date', type: 'date', required: true, section: 'Accounting Period' },
    { key: 'isCurrent', label: 'Set as Current Active FY', type: 'checkbox', defaultValue: false, section: 'Accounting Period' },
    { key: 'isClosed', label: 'Books Closed / Locked', type: 'checkbox', defaultValue: false, section: 'Accounting Period' }
  ],
  columns: [
    { key: 'code', label: 'FY Code', type: 'badge' },
    { key: 'startDate', label: 'Start Date' },
    { key: 'endDate', label: 'End Date' },
    { key: 'invoicePrefixCode', label: 'Bill Prefix' },
    { key: 'isCurrent', label: 'Current', type: 'bool', align: 'center' },
    { key: 'isClosed', label: 'Closed', type: 'bool', align: 'center' }
  ]
};
}

// ---------------- 2. INVENTORY LOOKUP MASTERS (INDIVIDUAL PAGES) ----------------
@Component({ selector: 'ofa-categories-page', standalone: true, imports: [ErpMasterCrudComponent], template: '<ofa-erp-master-crud [schema]="schema"></ofa-erp-master-crud>' })
export class CategoriesMasterPage {
  readonly schema: ErpMasterSchema = {
  title: 'Item Categories',
  breadcrumb: 'Masters > Inventory > Item Categories',
  subtitle: 'Hierarchical product categories, barcode prefix counters, and default category discounts',
  singular: 'Item Category',
  endpoint: 'masters/categories',
  deleteEndpoint: 'masters/categories',
  syncCacheKey: 'categories',
  fields: [
    { key: 'code', label: 'Category Code', required: true, uppercase: true, placeholder: 'ELEC', section: 'Category Details' },
    { key: 'name', label: 'Category Name', required: true, placeholder: 'Electronics', section: 'Category Details' },
    { key: 'regionalName', label: 'Regional / Malayalam Name', placeholder: 'പ്രാദേശിക പേര്', section: 'Category Details' },
    { key: 'parentCategoryId', label: 'Parent Category', type: 'select', lookupEndpoint: 'masters/categories', section: 'Category Details' },
    { key: 'itemTypeId', label: 'Default Item Type', type: 'select', lookupEndpoint: 'masters/item-types', section: 'Defaults & Barcode' },
    { key: 'discountGroupId', label: 'Default Discount Group', type: 'select', lookupEndpoint: 'masters/discount-groups', section: 'Defaults & Barcode' },
    { key: 'categoryCodePrefix', label: 'Barcode Prefix (Auto)', uppercase: true, placeholder: 'ELC', section: 'Defaults & Barcode' },
    { key: 'description', label: 'Description', placeholder: 'Optional notes', section: 'Defaults & Barcode' },
    { key: 'isActive', label: 'Active', type: 'checkbox', defaultValue: true, section: 'Defaults & Barcode' }
  ],
  columns: [
    { key: 'code', label: 'Code', type: 'badge' },
    { key: 'name', label: 'Category Name' },
    { key: 'regionalName', label: 'Regional Name' },
    { key: 'categoryCodePrefix', label: 'Barcode Prefix' },
    { key: 'discountGroupId', label: 'Discount Grp', type: 'lookup' },
    { key: 'isActive', label: 'Active', type: 'bool', align: 'center' }
  ]
};
}

@Component({ selector: 'ofa-sub-categories-page', standalone: true, imports: [ErpMasterCrudComponent], template: '<ofa-erp-master-crud [schema]="schema"></ofa-erp-master-crud>' })
export class SubCategoriesMasterPage {
  readonly schema: ErpMasterSchema = {
  title: 'Item Sub-Categories',
  breadcrumb: 'Masters > Inventory > Sub-Categories',
  subtitle: 'Secondary classification linked to Parent Item Categories',
  singular: 'Sub-Category',
  endpoint: 'masters/sub-categories',
  deleteEndpoint: 'masters/sub-categories',
  filterFieldKey: 'categoryId',
  filterLabel: 'Parent Category',
  fields: [
    { key: 'categoryId', label: 'Parent Category', type: 'select', required: true, lookupEndpoint: 'masters/categories' },
    { key: 'code', label: 'Sub-Category Code', required: true, uppercase: true, placeholder: 'MOBILE' },
    { key: 'name', label: 'Sub-Category Name', required: true, placeholder: 'Smartphones' },
    { key: 'regionalName', label: 'Regional Name', placeholder: 'Optional' },
    { key: 'description', label: 'Description', fullWidth: true },
    { key: 'isActive', label: 'Active', type: 'checkbox', defaultValue: true }
  ],
  columns: [
    { key: 'code', label: 'Code', type: 'badge' },
    { key: 'name', label: 'Sub-Category Name' },
    { key: 'categoryId', label: 'Parent Category', type: 'lookup' },
    { key: 'regionalName', label: 'Regional Name' },
    { key: 'isActive', label: 'Active', type: 'bool', align: 'center' }
  ]
};
}

@Component({ selector: 'ofa-item-types-page', standalone: true, imports: [ErpMasterCrudComponent], template: '<ofa-erp-master-crud [schema]="schema"></ofa-erp-master-crud>' })
export class ItemTypesMasterPage {
  readonly schema: ErpMasterSchema = {
  title: 'Item Types',
  breadcrumb: 'Masters > Inventory > Item Types',
  subtitle: 'Classify stockable goods, raw materials, finished products, and non-stock services',
  singular: 'Item Type',
  endpoint: 'masters/item-types',
  deleteEndpoint: 'masters/item-types',
  fields: [
    { key: 'code', label: 'Type Code', required: true, uppercase: true, placeholder: 'TRADING' },
    { key: 'name', label: 'Type Name', required: true, placeholder: 'Trading Goods' },
    {
      key: 'profileKind',
      label: 'Industry Behavior Profile',
      type: 'select',
      defaultValue: 'Standard',
      staticOptions: [
        { value: 'Standard', label: 'Standard (General Retail / Wholesale)' },
        { value: 'Medicine', label: 'Medicine / Pharmacy (Batch, Expiry, Rack, Temp)' },
        { value: 'Vehicle', label: 'Vehicle Buy & Sell (Model Year, Chassis, Engine, Reg No)' },
        { value: 'Electronics', label: 'Electronics / Mobiles (IMEI / Serial & Warranty)' },
        { value: 'Grocery', label: 'Grocery / FMCG (Expiry, PLU Scale, MRP)' },
        { value: 'Service', label: 'Service / Labour (Non-Stock)' }
      ],
      hint: 'Controls which specialized fields appear in Item Master, Purchase & Sales'
    },
    { key: 'trackInventory', label: 'Track Inventory Stock', type: 'checkbox', defaultValue: true },
    { key: 'isActive', label: 'Active', type: 'checkbox', defaultValue: true }
  ],
  columns: [
    { key: 'code', label: 'Code', type: 'badge' },
    { key: 'name', label: 'Item Type Name' },
    { key: 'profileKind', label: 'Profile', type: 'badge' },
    { key: 'trackInventory', label: 'Tracks Stock', type: 'bool', align: 'center' },
    { key: 'isActive', label: 'Active', type: 'bool', align: 'center' }
  ]
};
}

@Component({ selector: 'ofa-discount-groups-page', standalone: true, imports: [ErpMasterCrudComponent], template: '<ofa-erp-master-crud [schema]="schema"></ofa-erp-master-crud>' })
export class DiscountGroupsMasterPage {
  readonly schema: ErpMasterSchema = {
  title: 'Item Discount Groups',
  breadcrumb: 'Masters > Inventory > Discount Groups',
  subtitle: 'PHP item_group discount slabs assigned to Categories, Brands, and Items',
  singular: 'Discount Group',
  endpoint: 'masters/discount-groups',
  deleteEndpoint: 'masters/discount-groups',
  fields: [
    { key: 'code', label: 'Group Code', required: true, uppercase: true, placeholder: 'STD-10' },
    { key: 'name', label: 'Group Name', required: true, placeholder: '10% Festive Discount' },
    { key: 'regionalName', label: 'Regional Name' },
    { key: 'discountPercent', label: 'Discount (%)', type: 'number', step: '0.01', min: 0, max: 100, required: true, defaultValue: 0 },
    { key: 'description', label: 'Description', fullWidth: true },
    { key: 'isActive', label: 'Active', type: 'checkbox', defaultValue: true }
  ],
  columns: [
    { key: 'code', label: 'Code', type: 'badge' },
    { key: 'name', label: 'Group Name' },
    { key: 'discountPercent', label: 'Discount %', type: 'percent', align: 'right' },
    { key: 'description', label: 'Notes' },
    { key: 'isActive', label: 'Active', type: 'bool', align: 'center' }
  ]
};
}

@Component({ selector: 'ofa-material-types-page', standalone: true, imports: [ErpMasterCrudComponent], template: '<ofa-erp-master-crud [schema]="schema"></ofa-erp-master-crud>' })
export class MaterialTypesMasterPage {
  readonly schema: ErpMasterSchema = {
  title: 'Material Types',
  breadcrumb: 'Masters > Inventory > Material Types',
  subtitle: 'Finished Goods vs Raw Material classification used in Manufacturing & Filtering',
  singular: 'Material Type',
  endpoint: 'masters/material-types',
  fields: [
    { key: 'code', label: 'Code', required: true, uppercase: true, placeholder: 'FG' },
    { key: 'name', label: 'Material Type Name', required: true, placeholder: 'Finished Goods' },
    { key: 'regionalName', label: 'Regional Name' },
    { key: 'isFinishedGood', label: 'Finished Good', type: 'checkbox', defaultValue: true },
    { key: 'isRawMaterial', label: 'Raw Material', type: 'checkbox', defaultValue: false },
    { key: 'isActive', label: 'Active', type: 'checkbox', defaultValue: true }
  ],
  columns: [
    { key: 'code', label: 'Code', type: 'badge' },
    { key: 'name', label: 'Name' },
    { key: 'isFinishedGood', label: 'Finished Good', type: 'bool', align: 'center' },
    { key: 'isRawMaterial', label: 'Raw Material', type: 'bool', align: 'center' },
    { key: 'isActive', label: 'Active', type: 'bool', align: 'center' }
  ]
};
}

@Component({ selector: 'ofa-brands-page', standalone: true, imports: [ErpMasterCrudComponent], template: '<ofa-erp-master-crud [schema]="schema"></ofa-erp-master-crud>' })
export class BrandsMasterPage {
  readonly schema: ErpMasterSchema = {
  title: 'Brands Master',
  breadcrumb: 'Masters > Inventory > Brands',
  subtitle: 'Manufacturers & Brands with optional default Discount Group (visible when Brand tick is ON)',
  singular: 'Brand',
  endpoint: 'masters/brands',
  deleteEndpoint: 'masters/brands',
  syncCacheKey: 'brands',
  fields: [
    { key: 'code', label: 'Brand Code', required: true, uppercase: true, placeholder: 'NIKE' },
    { key: 'name', label: 'Brand Name', required: true, placeholder: 'Nike' },
    { key: 'regionalName', label: 'Regional Name' },
    { key: 'defaultDiscountGroupId', label: 'Default Discount Group', type: 'select', lookupEndpoint: 'masters/discount-groups' },
    { key: 'description', label: 'Description', fullWidth: true },
    { key: 'isActive', label: 'Active', type: 'checkbox', defaultValue: true }
  ],
  columns: [
    { key: 'code', label: 'Code', type: 'badge' },
    { key: 'name', label: 'Brand Name' },
    { key: 'regionalName', label: 'Regional Name' },
    { key: 'defaultDiscountGroupId', label: 'Discount Grp', type: 'lookup' },
    { key: 'isActive', label: 'Active', type: 'bool', align: 'center' }
  ]
};
}

@Component({ selector: 'ofa-colours-page', standalone: true, imports: [ErpMasterCrudComponent], template: '<ofa-erp-master-crud [schema]="schema"></ofa-erp-master-crud>' })
export class ColoursMasterPage {
  readonly schema: ErpMasterSchema = {
  title: 'Item Colours',
  breadcrumb: 'Masters > Inventory > Colours',
  subtitle: 'Variant colour swatches (active across Items, Billing & Reports when Colour tick is enabled)',
  singular: 'Colour',
  endpoint: 'masters/colours',
  deleteEndpoint: 'masters/colours',
  syncCacheKey: 'colours',
  fields: [
    { key: 'code', label: 'Colour Code', required: true, uppercase: true, placeholder: 'RED' },
    { key: 'name', label: 'Colour Name', required: true, placeholder: 'Crimson Red' },
    { key: 'hexCode', label: 'Swatch Colour Picker', type: 'color', defaultValue: '#ef4444' },
    { key: 'isActive', label: 'Active', type: 'checkbox', defaultValue: true }
  ],
  columns: [
    { key: 'code', label: 'Code', type: 'badge' },
    { key: 'name', label: 'Colour Name' },
    { key: 'hexCode', label: 'Swatch', type: 'color' },
    { key: 'isActive', label: 'Active', type: 'bool', align: 'center' }
  ]
};
}

@Component({ selector: 'ofa-sizes-page', standalone: true, imports: [ErpMasterCrudComponent], template: '<ofa-erp-master-crud [schema]="schema"></ofa-erp-master-crud>' })
export class SizesMasterPage {
  readonly schema: ErpMasterSchema = {
  title: 'Item Sizes',
  breadcrumb: 'Masters > Inventory > Sizes',
  subtitle: 'Ordered size matrix (S, M, L, XL, 38-44) for apparel, footwear & industrial items',
  singular: 'Size',
  endpoint: 'masters/sizes',
  deleteEndpoint: 'masters/sizes',
  syncCacheKey: 'sizes',
  fields: [
    { key: 'code', label: 'Size Code', required: true, uppercase: true, placeholder: 'XL' },
    { key: 'name', label: 'Size Name', required: true, placeholder: 'Extra Large' },
    { key: 'sortOrder', label: 'Display Sort Order', type: 'number', defaultValue: 10 },
    { key: 'isActive', label: 'Active', type: 'checkbox', defaultValue: true }
  ],
  columns: [
    { key: 'code', label: 'Code', type: 'badge' },
    { key: 'name', label: 'Size Name' },
    { key: 'sortOrder', label: 'Sort Order', align: 'right' },
    { key: 'isActive', label: 'Active', type: 'bool', align: 'center' }
  ]
};
}

@Component({ selector: 'ofa-designs-page', standalone: true, imports: [ErpMasterCrudComponent], template: '<ofa-erp-master-crud [schema]="schema"></ofa-erp-master-crud>' })
export class DesignsMasterPage {
  readonly schema: ErpMasterSchema = {
  title: 'Item Designs / Patterns',
  breadcrumb: 'Masters > Inventory > Designs',
  subtitle: 'Pattern, style, or fabric design variants',
  singular: 'Design',
  endpoint: 'masters/designs',
  deleteEndpoint: 'masters/designs',
  syncCacheKey: 'designs',
  fields: [
    { key: 'code', label: 'Design Code', required: true, uppercase: true, placeholder: 'CHK-01' },
    { key: 'name', label: 'Design / Style Name', required: true, placeholder: 'Classic Checkered' },
    { key: 'isActive', label: 'Active', type: 'checkbox', defaultValue: true }
  ],
  columns: [
    { key: 'code', label: 'Code', type: 'badge' },
    { key: 'name', label: 'Design Name' },
    { key: 'isActive', label: 'Active', type: 'bool', align: 'center' }
  ]
};
}

@Component({ selector: 'ofa-racks-page', standalone: true, imports: [ErpMasterCrudComponent], template: '<ofa-erp-master-crud [schema]="schema"></ofa-erp-master-crud>' })
export class RacksMasterPage {
  readonly schema: ErpMasterSchema = {
  title: 'Warehouse Racks & Bins',
  breadcrumb: 'Masters > Inventory > Racks',
  subtitle: 'Warehouse rack & shelf row definitions matching PHP item_racks_master',
  singular: 'Rack',
  endpoint: 'masters/racks',
  deleteEndpoint: 'masters/racks',
  filterFieldKey: 'godownId',
  filterLabel: 'Godown',
  fields: [
    { key: 'godownId', label: 'Godown / Store', type: 'select', lookupEndpoint: 'organization/godowns' },
    { key: 'code', label: 'Rack Code', required: true, uppercase: true, placeholder: 'RACK-A1' },
    { key: 'name', label: 'Rack Name', required: true, placeholder: 'Aisle A - Shelf 1' },
    { key: 'rowsCount', label: 'Number of Rows / Shelves', type: 'number', min: 1, defaultValue: 4, required: true },
    { key: 'description', label: 'Notes', fullWidth: true },
    { key: 'isActive', label: 'Active', type: 'checkbox', defaultValue: true }
  ],
  columns: [
    { key: 'code', label: 'Code', type: 'badge' },
    { key: 'name', label: 'Rack Name' },
    { key: 'godownId', label: 'Godown', type: 'lookup' },
    { key: 'rowsCount', label: 'Rows', align: 'right' },
    { key: 'isActive', label: 'Active', type: 'bool', align: 'center' }
  ]
};
}

@Component({ selector: 'ofa-hsn-page', standalone: true, imports: [ErpMasterCrudComponent], template: '<ofa-erp-master-crud [schema]="schema"></ofa-erp-master-crud>' })
export class HsnCodesMasterPage {
  readonly schema: ErpMasterSchema = {
  title: 'HSN / SAC Codes',
  breadcrumb: 'Masters > Inventory > HSN Codes',
  subtitle: 'GST HSN & SAC directory with default GST Tax Slab & Cess mapping',
  singular: 'HSN Code',
  endpoint: 'masters/hsn-codes',
  deleteEndpoint: 'masters/hsn-codes',
  syncCacheKey: 'hsnCodes',
  fields: [
    { key: 'code', label: 'HSN / SAC Code', required: true, uppercase: true, placeholder: '62052000' },
    { key: 'description', label: 'Description', required: true, placeholder: 'Mens or boys shirts of cotton' },
    { key: 'defaultTaxMasterId', label: 'Default GST Tax Slab', type: 'select', lookupEndpoint: 'masters/taxes' },
    { key: 'defaultCessMasterId', label: 'Default Cess', type: 'select', lookupEndpoint: 'masters/cesses' },
    { key: 'isActive', label: 'Active', type: 'checkbox', defaultValue: true }
  ],
  columns: [
    { key: 'code', label: 'HSN Code', type: 'badge' },
    { key: 'description', label: 'Description' },
    { key: 'defaultTaxMasterId', label: 'Default Tax', type: 'lookup' },
    { key: 'defaultCessMasterId', label: 'Default Cess', type: 'lookup' },
    { key: 'isActive', label: 'Active', type: 'bool', align: 'center' }
  ]
};
}

@Component({ selector: 'ofa-taxes-page', standalone: true, imports: [ErpMasterCrudComponent], template: '<ofa-erp-master-crud [schema]="schema"></ofa-erp-master-crud>' })
export class TaxesMasterPage {
  readonly schema: ErpMasterSchema = {
  title: 'GST / VAT Tax Slabs',
  breadcrumb: 'Masters > Inventory > Tax Slabs',
  subtitle: 'CGST, SGST, and IGST split rules (0%, 5%, 12%, 18%, 28% and custom slabs)',
  singular: 'Tax Slab',
  endpoint: 'masters/taxes',
  deleteEndpoint: 'masters/taxes',
  syncCacheKey: 'taxes',
  fields: [
    { key: 'code', label: 'Tax Code', required: true, uppercase: true, placeholder: 'GST-18' },
    { key: 'name', label: 'Tax Slab Name', required: true, placeholder: 'GST 18%' },
    { key: 'totalRatePercent', label: 'Total GST (%)', type: 'number', step: '0.01', required: true, defaultValue: 18 },
    { key: 'cgstPercent', label: 'CGST (%)', type: 'number', step: '0.01', defaultValue: 9, hint: 'Leave 0 to auto-split Total/2' },
    { key: 'sgstPercent', label: 'SGST (%)', type: 'number', step: '0.01', defaultValue: 9 },
    { key: 'igstPercent', label: 'IGST (%)', type: 'number', step: '0.01', defaultValue: 18 },
    { key: 'isActive', label: 'Active', type: 'checkbox', defaultValue: true }
  ],
  columns: [
    { key: 'code', label: 'Code', type: 'badge' },
    { key: 'name', label: 'Tax Slab' },
    { key: 'totalRatePercent', label: 'Total %', type: 'percent', align: 'right' },
    { key: 'cgstPercent', label: 'CGST %', type: 'percent', align: 'right' },
    { key: 'sgstPercent', label: 'SGST %', type: 'percent', align: 'right' },
    { key: 'igstPercent', label: 'IGST %', type: 'percent', align: 'right' },
    { key: 'isActive', label: 'Active', type: 'bool', align: 'center' }
  ]
};
}

@Component({ selector: 'ofa-cesses-page', standalone: true, imports: [ErpMasterCrudComponent], template: '<ofa-erp-master-crud [schema]="schema"></ofa-erp-master-crud>' })
export class CessMasterPage {
  readonly schema: ErpMasterSchema = {
  title: 'Cess & Cigarette Cess Masters',
  breadcrumb: 'Masters > Inventory > Cess Masters',
  subtitle: 'Percentage cess, fixed per-unit cess, and tobacco/cigarette specific cess',
  singular: 'Cess Rule',
  endpoint: 'masters/cesses',
  deleteEndpoint: 'masters/cesses',
  fields: [
    { key: 'code', label: 'Cess Code', required: true, uppercase: true, placeholder: 'CIG-CESS' },
    { key: 'name', label: 'Cess Name', required: true, placeholder: 'Tobacco Additional Cess' },
    {
      key: 'calculationType', label: 'Calculation Basis', type: 'select', defaultValue: 1,
      staticOptions: [
        { value: 1, label: 'Percentage of Taxable Value' },
        { value: 2, label: 'Fixed Amount Per Unit' },
        { value: 3, label: 'Combined (% + Per Unit)' }
      ]
    },
    { key: 'ratePercent', label: 'Cess Rate (%)', type: 'number', step: '0.01', defaultValue: 0 },
    { key: 'fixedAmountPerUnit', label: 'Fixed Amount / Unit (₹)', type: 'number', step: '0.01', defaultValue: 0 },
    { key: 'isCigaretteCess', label: 'Cigarette Cess', type: 'checkbox', defaultValue: false },
    { key: 'isActive', label: 'Active', type: 'checkbox', defaultValue: true }
  ],
  columns: [
    { key: 'code', label: 'Code', type: 'badge' },
    { key: 'name', label: 'Cess Name' },
    { key: 'ratePercent', label: 'Rate %', type: 'percent', align: 'right' },
    { key: 'fixedAmountPerUnit', label: 'Per Unit (₹)', align: 'right' },
    { key: 'isCigaretteCess', label: 'Cigarette Cess', type: 'bool', align: 'center' },
    { key: 'isActive', label: 'Active', type: 'bool', align: 'center' }
  ]
};
}

// ---------------- 3. GENERAL, GEOGRAPHIC, ACCOUNTING & LOGISTICS MASTERS ----------------
@Component({ selector: 'ofa-states-page', standalone: true, imports: [ErpMasterCrudComponent], template: '<ofa-erp-master-crud [schema]="schema"></ofa-erp-master-crud>' })
export class StatesMasterPage {
  readonly schema: ErpMasterSchema = {
  title: 'States Master',
  breadcrumb: 'Masters > Geography > States',
  subtitle: 'GST Place-of-Supply State codes determining Intra-State (CGST+SGST) vs Inter-State (IGST)',
  singular: 'State',
  endpoint: 'general-masters/states',
  deleteEndpoint: 'general-masters/states',
  fields: [
    { key: 'code', label: 'GST State Code', required: true, placeholder: '32' },
    { key: 'name', label: 'State Name', required: true, uppercase: true, placeholder: 'KERALA' },
    { key: 'regionalName', label: 'Regional Name' },
    { key: 'countryCode', label: 'Country Code', defaultValue: 'IN', uppercase: true },
    { key: 'isActive', label: 'Active', type: 'checkbox', defaultValue: true }
  ],
  columns: [
    { key: 'code', label: 'Code', type: 'badge' },
    { key: 'name', label: 'State Name' },
    { key: 'regionalName', label: 'Regional Name' },
    { key: 'countryCode', label: 'Country' },
    { key: 'isActive', label: 'Active', type: 'bool', align: 'center' }
  ]
};
}

@Component({ selector: 'ofa-districts-page', standalone: true, imports: [ErpMasterCrudComponent], template: '<ofa-erp-master-crud [schema]="schema"></ofa-erp-master-crud>' })
export class DistrictsMasterPage {
  readonly schema: ErpMasterSchema = {
  title: 'Districts Master',
  breadcrumb: 'Masters > Geography > Districts',
  subtitle: 'State-linked districts for Customers, Suppliers & CRM Reporting',
  singular: 'District',
  endpoint: 'general-masters/districts',
  deleteEndpoint: 'general-masters/districts',
  filterFieldKey: 'stateId',
  filterLabel: 'State',
  fields: [
    { key: 'stateId', label: 'State', type: 'select', required: true, lookupEndpoint: 'general-masters/states' },
    { key: 'code', label: 'District Code', uppercase: true, placeholder: 'EKM' },
    { key: 'name', label: 'District Name', required: true, placeholder: 'Ernakulam' },
    { key: 'isActive', label: 'Active', type: 'checkbox', defaultValue: true }
  ],
  columns: [
    { key: 'code', label: 'Code', type: 'badge' },
    { key: 'name', label: 'District Name' },
    { key: 'stateId', label: 'State', type: 'lookup' },
    { key: 'isActive', label: 'Active', type: 'bool', align: 'center' }
  ]
};
}

@Component({ selector: 'ofa-areas-page', standalone: true, imports: [ErpMasterCrudComponent], template: '<ofa-erp-master-crud [schema]="schema"></ofa-erp-master-crud>' })
export class AreasMasterPage {
  readonly schema: ErpMasterSchema = {
  title: 'Sales Areas / Zones',
  breadcrumb: 'Masters > Geography > Areas',
  subtitle: 'Territory zoning for Routes, Field Salesmen, and Area-wise Outstanding reports',
  singular: 'Area',
  endpoint: 'general-masters/areas',
  deleteEndpoint: 'general-masters/areas',
  fields: [
    { key: 'code', label: 'Area Code', uppercase: true, placeholder: 'KOCHI-N' },
    { key: 'name', label: 'Area Name', required: true, placeholder: 'North Kochi Zone' },
    { key: 'regionalName', label: 'Regional Name' },
    { key: 'description', label: 'Notes', fullWidth: true },
    { key: 'isActive', label: 'Active', type: 'checkbox', defaultValue: true }
  ],
  columns: [
    { key: 'code', label: 'Code', type: 'badge' },
    { key: 'name', label: 'Area Name' },
    { key: 'regionalName', label: 'Regional Name' },
    { key: 'description', label: 'Notes' },
    { key: 'isActive', label: 'Active', type: 'bool', align: 'center' }
  ]
};
}

@Component({ selector: 'ofa-routes-page', standalone: true, imports: [ErpMasterCrudComponent], template: '<ofa-erp-master-crud [schema]="schema"></ofa-erp-master-crud>' })
export class RoutesMasterPage {
  readonly schema: ErpMasterSchema = {
  title: 'Delivery & Van Routes',
  breadcrumb: 'Masters > Geography > Routes',
  subtitle: 'Area-mapped dispatch routes for Van Loadsheets & Delivery Collections',
  singular: 'Route',
  endpoint: 'general-masters/routes',
  deleteEndpoint: 'general-masters/routes',
  filterFieldKey: 'areaId',
  filterLabel: 'Area',
  fields: [
    { key: 'areaId', label: 'Parent Area', type: 'select', required: true, lookupEndpoint: 'general-masters/areas' },
    { key: 'code', label: 'Route Code', uppercase: true, placeholder: 'RTE-01' },
    { key: 'name', label: 'Route Name', required: true, placeholder: 'NH66 Edappally - Aluva' },
    { key: 'regionalName', label: 'Regional Name' },
    { key: 'isActive', label: 'Active', type: 'checkbox', defaultValue: true }
  ],
  columns: [
    { key: 'code', label: 'Code', type: 'badge' },
    { key: 'name', label: 'Route Name' },
    { key: 'areaId', label: 'Area', type: 'lookup' },
    { key: 'regionalName', label: 'Regional Name' },
    { key: 'isActive', label: 'Active', type: 'bool', align: 'center' }
  ]
};
}

@Component({ selector: 'ofa-customer-types-page', standalone: true, imports: [ErpMasterCrudComponent], template: '<ofa-erp-master-crud [schema]="schema"></ofa-erp-master-crud>' })
export class CustomerTypesMasterPage {
  readonly schema: ErpMasterSchema = {
  title: 'Customer Types & Tiers',
  breadcrumb: 'Masters > Partners > Customer Types',
  subtitle: 'Classify Retail, Wholesale, Distributor, Institutional buyers with default discount %',
  singular: 'Customer Type',
  endpoint: 'general-masters/customer-types',
  deleteEndpoint: 'general-masters/customer-types',
  fields: [
    { key: 'code', label: 'Code', uppercase: true, placeholder: 'VIP' },
    { key: 'name', label: 'Customer Type Name', required: true, placeholder: 'VIP Dealer' },
    { key: 'defaultDiscountPercent', label: 'Default Discount (%)', type: 'number', step: '0.01', min: 0, max: 100, defaultValue: 0 },
    { key: 'description', label: 'Description', fullWidth: true },
    { key: 'isActive', label: 'Active', type: 'checkbox', defaultValue: true }
  ],
  columns: [
    { key: 'code', label: 'Code', type: 'badge' },
    { key: 'name', label: 'Customer Type' },
    { key: 'defaultDiscountPercent', label: 'Default Disc %', type: 'percent', align: 'right' },
    { key: 'description', label: 'Notes' },
    { key: 'isActive', label: 'Active', type: 'bool', align: 'center' }
  ]
};
}

@Component({ selector: 'ofa-agents-page', standalone: true, imports: [ErpMasterCrudComponent], template: '<ofa-erp-master-crud [schema]="schema"></ofa-erp-master-crud>' })
export class SalesAgentsMasterPage {
  readonly schema: ErpMasterSchema = {
  title: 'Agents, Salesmen & Reference',
  breadcrumb: 'Masters > Partners > Agents & Salesmen',
  subtitle: 'Field Salesmen, Brokers & Telecallers with commission rules & auto-linked Expense Ledger',
  singular: 'Agent / Salesman',
  endpoint: 'general-masters/agents',
  deleteEndpoint: 'general-masters/agents',
  filterFieldKey: 'agentType',
  filterLabel: 'Role Type',
  fields: [
    { key: 'code', label: 'Code', uppercase: true, placeholder: 'SLM-01', section: 'Agent Profile' },
    { key: 'name', label: 'Full Name', required: true, placeholder: 'Abin Anilkumar', section: 'Agent Profile' },
    {
      key: 'agentType', label: 'Role Type', type: 'select', required: true, defaultValue: 'Salesman', section: 'Agent Profile',
      staticOptions: [
        { value: 'Salesman', label: 'Salesman' },
        { value: 'Agent', label: 'Reference / Broker Agent' },
        { value: 'Telecaller', label: 'Telecaller' }
      ]
    },
    { key: 'phone', label: 'Phone / WhatsApp', section: 'Contact & Commission' },
    { key: 'email', label: 'Email', section: 'Contact & Commission' },
    { key: 'commissionPercent', label: 'Commission (%)', type: 'number', step: '0.01', min: 0, max: 100, defaultValue: 0, section: 'Contact & Commission' },
    { key: 'isPercentage', label: 'Calculate as %', type: 'checkbox', defaultValue: true, section: 'Contact & Commission' },
    { key: 'address', label: 'Address', type: 'textarea', fullWidth: true, section: 'Contact & Commission' },
    { key: 'isActive', label: 'Active', type: 'checkbox', defaultValue: true, section: 'Contact & Commission' }
  ],
  columns: [
    { key: 'code', label: 'Code', type: 'badge' },
    { key: 'name', label: 'Name' },
    { key: 'agentType', label: 'Type' },
    { key: 'phone', label: 'Phone' },
    { key: 'commissionPercent', label: 'Comm %', type: 'percent', align: 'right' },
    { key: 'isActive', label: 'Active', type: 'bool', align: 'center' }
  ]
};
}

@Component({ selector: 'ofa-banks-page', standalone: true, imports: [ErpMasterCrudComponent], template: '<ofa-erp-master-crud [schema]="schema"></ofa-erp-master-crud>' })
export class BanksMasterPage {
  readonly schema: ErpMasterSchema = {
  title: 'Bank Accounts Master',
  breadcrumb: 'Masters > Accounts > Bank Accounts',
  subtitle: 'Company bank accounts with IFSC validation & automatic Bank Account Ledger creation',
  singular: 'Bank Account',
  endpoint: 'general-masters/banks',
  deleteEndpoint: 'general-masters/banks',
  fields: [
    { key: 'code', label: 'Short Code', uppercase: true, placeholder: 'HDFC-MAIN' },
    { key: 'bankName', label: 'Bank Name', required: true, placeholder: 'HDFC Bank Ltd' },
    { key: 'branchName', label: 'Branch Name', placeholder: 'MG Road Ernakulam' },
    { key: 'accountNumber', label: 'Account Number', required: true, placeholder: '50200012345678' },
    { key: 'ifscCode', label: 'IFSC Code (11 chars)', required: true, uppercase: true, maxLength: 11, placeholder: 'HDFC0000123' },
    { key: 'phone', label: 'Bank Phone' },
    { key: 'address', label: 'Bank Address', fullWidth: true },
    { key: 'isActive', label: 'Active', type: 'checkbox', defaultValue: true }
  ],
  columns: [
    { key: 'code', label: 'Code', type: 'badge' },
    { key: 'bankName', label: 'Bank Name' },
    { key: 'branchName', label: 'Branch' },
    { key: 'accountNumber', label: 'Account No' },
    { key: 'ifscCode', label: 'IFSC', type: 'badge' },
    { key: 'isActive', label: 'Active', type: 'bool', align: 'center' }
  ]
};
}

@Component({ selector: 'ofa-cost-centres-page', standalone: true, imports: [ErpMasterCrudComponent], template: '<ofa-erp-master-crud [schema]="schema"></ofa-erp-master-crud>' })
export class CostCentresMasterPage {
  readonly schema: ErpMasterSchema = {
  title: 'Cost Centres',
  breadcrumb: 'Masters > Accounts > Cost Centres',
  subtitle: 'Hierarchical Cost Centres with parent allocation % for P&L department analysis',
  singular: 'Cost Centre',
  endpoint: 'masters/cost-centres',
  deleteEndpoint: 'masters/cost-centres',
  fields: [
    { key: 'code', label: 'Code', required: true, uppercase: true, placeholder: 'CC-SHOWROOM' },
    { key: 'name', label: 'Cost Centre Name', required: true, placeholder: 'Showroom Operations' },
    { key: 'branchId', label: 'Branch', type: 'select', lookupEndpoint: 'organization/branches' },
    { key: 'parentCostCentreId', label: 'Parent Cost Centre', type: 'select', lookupEndpoint: 'masters/cost-centres' },
    { key: 'allocationPercent', label: 'Allocation (%)', type: 'number', step: '0.01', defaultValue: 100 },
    { key: 'description', label: 'Description', fullWidth: true },
    { key: 'isActive', label: 'Active', type: 'checkbox', defaultValue: true }
  ],
  columns: [
    { key: 'code', label: 'Code', type: 'badge' },
    { key: 'name', label: 'Cost Centre Name' },
    { key: 'branchId', label: 'Branch', type: 'lookup' },
    { key: 'allocationPercent', label: 'Alloc %', type: 'percent', align: 'right' },
    { key: 'isActive', label: 'Active', type: 'bool', align: 'center' }
  ]
};
}

@Component({ selector: 'ofa-analytics-centres-page', standalone: true, imports: [ErpMasterCrudComponent], template: '<ofa-erp-master-crud [schema]="schema"></ofa-erp-master-crud>' })
export class AnalyticsCentresMasterPage {
  readonly schema: ErpMasterSchema = {
  title: 'Analytics Centres',
  breadcrumb: 'Masters > Accounts > Analytics Centres',
  subtitle: 'PHP analytics_center dimension for Item & Profitability analytics',
  singular: 'Analytics Centre',
  endpoint: 'general-masters/analytics-centres',
  deleteEndpoint: 'general-masters/analytics-centres',
  fields: [
    { key: 'code', label: 'Code', uppercase: true, placeholder: 'AN-RETAIL' },
    { key: 'name', label: 'Analytics Centre Name', required: true, placeholder: 'Retail Channel' },
    { key: 'regionalName', label: 'Regional Name' },
    { key: 'parentAnalyticsId', label: 'Parent Centre', type: 'select', lookupEndpoint: 'general-masters/analytics-centres' },
    { key: 'description', label: 'Description', fullWidth: true },
    { key: 'isActive', label: 'Active', type: 'checkbox', defaultValue: true }
  ],
  columns: [
    { key: 'code', label: 'Code', type: 'badge' },
    { key: 'name', label: 'Name' },
    { key: 'regionalName', label: 'Regional Name' },
    { key: 'description', label: 'Description' },
    { key: 'isActive', label: 'Active', type: 'bool', align: 'center' }
  ]
};
}

@Component({ selector: 'ofa-currencies-page', standalone: true, imports: [ErpMasterCrudComponent], template: '<ofa-erp-master-crud [schema]="schema"></ofa-erp-master-crud>' })
export class CurrenciesMasterPage {
  readonly schema: ErpMasterSchema = {
  title: 'Currencies & Exchange Rates',
  breadcrumb: 'Masters > General > Currencies',
  subtitle: 'Multi-currency conversion rates for Export Sales, Imports & Multi-Currency Purchase (INR, QAR, AED, USD)',
  singular: 'Currency',
  endpoint: 'general-masters/currencies',
  deleteEndpoint: 'general-masters/currencies',
  fields: [
    { key: 'code', label: 'ISO Code', required: true, uppercase: true, placeholder: 'QAR' },
    { key: 'name', label: 'Currency Name', required: true, placeholder: 'Qatari Riyal' },
    { key: 'symbol', label: 'Symbol', required: true, placeholder: 'QAR / ₹ / $' },
    { key: 'exchangeRate', label: 'Exchange Rate (to Base)', type: 'number', step: '0.0001', required: true, defaultValue: 1 },
    { key: 'majorUnit', label: 'Major Unit Word', placeholder: 'Riyals' },
    { key: 'minorUnit', label: 'Minor Unit Word', placeholder: 'Dirhams' },
    { key: 'isBaseCurrency', label: 'Base Currency', type: 'checkbox', defaultValue: false },
    { key: 'isTaxApplicable', label: 'Tax Applicable', type: 'checkbox', defaultValue: true },
    { key: 'isActive', label: 'Active', type: 'checkbox', defaultValue: true }
  ],
  columns: [
    { key: 'code', label: 'ISO', type: 'badge' },
    { key: 'name', label: 'Currency' },
    { key: 'symbol', label: 'Symbol' },
    { key: 'exchangeRate', label: 'Rate', align: 'right' },
    { key: 'isBaseCurrency', label: 'Base', type: 'bool', align: 'center' },
    { key: 'isActive', label: 'Active', type: 'bool', align: 'center' }
  ]
};
}

@Component({ selector: 'ofa-coupons-page', standalone: true, imports: [ErpMasterCrudComponent], template: '<ofa-erp-master-crud [schema]="schema"></ofa-erp-master-crud>' })
export class CouponsMasterPage {
  readonly schema: ErpMasterSchema = {
  title: 'Promo Coupons Master',
  breadcrumb: 'Masters > General > Coupons',
  subtitle: 'Discount coupons usable on POS & Sales Additional Ledger tab with validity dates & min-bill guards',
  singular: 'Coupon',
  endpoint: 'general-masters/coupons',
  deleteEndpoint: 'general-masters/coupons',
  fields: [
    { key: 'code', label: 'Coupon Code', required: true, uppercase: true, placeholder: 'FESTIVE25' },
    { key: 'name', label: 'Campaign Name', required: true, placeholder: 'Onam Special Offer' },
    { key: 'validFrom', label: 'Valid From', type: 'date' },
    { key: 'validTo', label: 'Valid To', type: 'date' },
    { key: 'discountPercent', label: 'Discount (%)', type: 'number', step: '0.01', defaultValue: 0 },
    { key: 'discountAmount', label: 'Flat Discount (₹)', type: 'number', step: '0.01', defaultValue: 0 },
    { key: 'minimumBillAmount', label: 'Min Bill Amount (₹)', type: 'number', step: '0.01', defaultValue: 0 },
    { key: 'isActive', label: 'Active', type: 'checkbox', defaultValue: true }
  ],
  columns: [
    { key: 'code', label: 'Code', type: 'badge' },
    { key: 'name', label: 'Campaign' },
    { key: 'validFrom', label: 'From' },
    { key: 'validTo', label: 'To' },
    { key: 'discountPercent', label: '% Off', type: 'percent', align: 'right' },
    { key: 'discountAmount', label: 'Flat ₹', align: 'right' },
    { key: 'isActive', label: 'Active', type: 'bool', align: 'center' }
  ]
};
}

@Component({ selector: 'ofa-transporters-page', standalone: true, imports: [ErpMasterCrudComponent], template: '<ofa-erp-master-crud [schema]="schema"></ofa-erp-master-crud>' })
export class TransportersMasterPage {
  readonly schema: ErpMasterSchema = {
  title: 'Transporters & Freight Agencies',
  breadcrumb: 'Masters > Logistics > Transporters',
  subtitle: 'GST Transporter IDs, E-Way Bill default carriers, PAN, and default vehicle numbers',
  singular: 'Transporter',
  endpoint: 'masters/transporters',
  deleteEndpoint: 'masters/transporters',
  fields: [
    { key: 'code', label: 'Code', uppercase: true, placeholder: 'TRN-01' },
    { key: 'name', label: 'Transporter Name', required: true, placeholder: 'VRL Logistics / BlueDart' },
    { key: 'transporterGstin', label: 'Transporter ID / GSTIN', uppercase: true, maxLength: 15 },
    { key: 'pan', label: 'PAN', uppercase: true, maxLength: 10 },
    { key: 'contactPerson', label: 'Contact Person' },
    { key: 'phone', label: 'Phone' },
    { key: 'vehicleNumber', label: 'Default Vehicle #', uppercase: true, placeholder: 'KL-07-CD-1234' },
    { key: 'creditDays', label: 'Credit Days', type: 'number', defaultValue: 0 },
    { key: 'addressLine1', label: 'Office Address', fullWidth: true },
    { key: 'isActive', label: 'Active', type: 'checkbox', defaultValue: true }
  ],
  columns: [
    { key: 'code', label: 'Code', type: 'badge' },
    { key: 'name', label: 'Transporter' },
    { key: 'transporterGstin', label: 'GSTIN / ID' },
    { key: 'vehicleNumber', label: 'Default Vehicle' },
    { key: 'phone', label: 'Phone' },
    { key: 'isActive', label: 'Active', type: 'bool', align: 'center' }
  ]
};
}

@Component({ selector: 'ofa-drivers-page', standalone: true, imports: [ErpMasterCrudComponent], template: '<ofa-erp-master-crud [schema]="schema"></ofa-erp-master-crud>' })
export class DriversMasterPage {
  readonly schema: ErpMasterSchema = {
  title: 'Drivers Master',
  breadcrumb: 'Masters > Logistics > Drivers',
  subtitle: 'Fleet & delivery drivers linked to Vehicles and Van Loadsheets',
  singular: 'Driver',
  endpoint: 'general-masters/drivers',
  deleteEndpoint: 'general-masters/drivers',
  fields: [
    { key: 'code', label: 'Driver Code', uppercase: true, placeholder: 'DRV-01' },
    { key: 'name', label: 'Driver Name', required: true, placeholder: 'Ramesh Nair' },
    { key: 'licenseNo', label: 'Driving License No', uppercase: true, placeholder: 'KL-07-20190012345' },
    { key: 'phone', label: 'Mobile Phone' },
    { key: 'address', label: 'Address', fullWidth: true },
    { key: 'isActive', label: 'Active', type: 'checkbox', defaultValue: true }
  ],
  columns: [
    { key: 'code', label: 'Code', type: 'badge' },
    { key: 'name', label: 'Driver Name' },
    { key: 'licenseNo', label: 'License #' },
    { key: 'phone', label: 'Phone' },
    { key: 'isActive', label: 'Active', type: 'bool', align: 'center' }
  ]
};
}

@Component({ selector: 'ofa-vehicles-page', standalone: true, imports: [ErpMasterCrudComponent], template: '<ofa-erp-master-crud [schema]="schema"></ofa-erp-master-crud>' })
export class VehiclesMasterPage {
  readonly schema: ErpMasterSchema = {
  title: 'Fleet Vehicles Master',
  breadcrumb: 'Masters > Logistics > Vehicles',
  subtitle: 'Delivery vans, trucks & service vehicles with insurance expiry and driver assignment',
  singular: 'Vehicle',
  endpoint: 'general-masters/vehicles',
  deleteEndpoint: 'general-masters/vehicles',
  fields: [
    { key: 'vehicleNumber', label: 'Registration No', required: true, uppercase: true, placeholder: 'KL-07-AB-4567' },
    {
      key: 'vehicleType', label: 'Vehicle Type', type: 'select', defaultValue: 'Delivery Van',
      staticOptions: [
        { value: 'Delivery Van', label: 'Delivery Van' },
        { value: 'Truck', label: 'Truck / Lorry' },
        { value: 'Two-Wheeler', label: 'Two-Wheeler' },
        { value: 'Car', label: 'Car / Service Vehicle' },
        { value: 'Other', label: 'Other' }
      ]
    },
    { key: 'brand', label: 'Manufacturer / Make', placeholder: 'Tata / Mahindra' },
    { key: 'model', label: 'Model', placeholder: 'Ace Gold' },
    { key: 'driverId', label: 'Assigned Driver', type: 'select', lookupEndpoint: 'general-masters/drivers' },
    { key: 'insuranceExpiry', label: 'Insurance Expiry', type: 'date' },
    { key: 'permitExpiry', label: 'Permit / Pollution Expiry', type: 'date' },
    { key: 'lastOdometerKm', label: 'Current Odometer (km)', type: 'number', defaultValue: 0 },
    { key: 'isActive', label: 'Active', type: 'checkbox', defaultValue: true }
  ],
  columns: [
    { key: 'vehicleNumber', label: 'Vehicle #', type: 'badge' },
    { key: 'vehicleType', label: 'Type' },
    { key: 'brand', label: 'Brand' },
    { key: 'model', label: 'Model' },
    { key: 'driverId', label: 'Driver', type: 'lookup' },
    { key: 'insuranceExpiry', label: 'Ins. Expiry' },
    { key: 'isActive', label: 'Active', type: 'bool', align: 'center' }
  ]
};
}

@Component({ selector: 'ofa-devices-page', standalone: true, imports: [ErpMasterCrudComponent], template: '<ofa-erp-master-crud [schema]="schema"></ofa-erp-master-crud>' })
export class DevicesMasterPage {
  readonly schema: ErpMasterSchema = {
  title: 'POS Terminals & Billing Devices',
  breadcrumb: 'Masters > General > POS Devices',
  subtitle: 'Terminal-level defaults for Branch, Godown, Rate Edit guard & Customer/Brand scoping',
  singular: 'POS Device',
  endpoint: 'general-masters/pos-devices',
  deleteEndpoint: 'general-masters/pos-devices',
  fields: [
    { key: 'code', label: 'Terminal Code', uppercase: true, placeholder: 'POS-01' },
    { key: 'name', label: 'Terminal Name', required: true, placeholder: 'Ground Floor Counter 1' },
    { key: 'deviceNumber', label: 'Hardware / Device ID', required: true, placeholder: 'TERM-GF-01' },
    { key: 'branchId', label: 'Branch', type: 'select', required: true, lookupEndpoint: 'organization/branches', defaultValue: 1 },
    { key: 'godownId', label: 'Default Godown', type: 'select', required: true, lookupEndpoint: 'organization/godowns', defaultValue: 1 },
    {
      key: 'rateTier', label: 'Default Rate Tier', type: 'select', defaultValue: 'SalesRate',
      staticOptions: [
        { value: 'SalesRate', label: 'Sales Rate' },
        { value: 'Mrp', label: 'MRP' },
        { value: 'WholesaleRate', label: 'Wholesale Rate' },
        { value: 'SpecialRate', label: 'Special Rate' }
      ]
    },
    { key: 'maxDiscountPercent', label: 'Max Discount (%)', type: 'number', defaultValue: 100 },
    { key: 'defaultSalesDocTypeId', label: 'Default Sales Bill Type', type: 'select', lookupEndpoint: 'document-types' },
    { key: 'defaultOrderDocTypeId', label: 'Default Sales Order Type', type: 'select', lookupEndpoint: 'document-types' },
    { key: 'defaultReturnDocTypeId', label: 'Default Sales Return Type', type: 'select', lookupEndpoint: 'document-types' },
    { key: 'defaultReceiptDocTypeId', label: 'Default Receipt Type', type: 'select', lookupEndpoint: 'document-types' },
    {
      key: 'itemScope', label: 'Mobile Item Allocation', type: 'select', defaultValue: 'All',
      staticOptions: [
        { value: 'All', label: 'All Items' },
        { value: 'ByCategory', label: 'Allocated Categories Only' },
        { value: 'ByBrand', label: 'Allocated Brands Only' },
        { value: 'BySupplier', label: 'Allocated Suppliers Only' }
      ]
    },
    { key: 'allocatedCategoryIds', label: 'Allocated Category IDs (CSV)', placeholder: 'e.g. 1,2,5' },
    { key: 'allocatedBrandIds', label: 'Allocated Brand IDs (CSV)', placeholder: 'e.g. 1,3' },
    { key: 'allocatedSupplierIds', label: 'Allocated Supplier IDs (CSV)', placeholder: 'e.g. 4,8' },
    {
      key: 'customerScope', label: 'Mobile Customer Allocation', type: 'select', defaultValue: 'All',
      staticOptions: [
        { value: 'All', label: 'All Customers' },
        { value: 'Own', label: 'Own / Assigned Customers Only' },
        { value: 'Allocated', label: 'Allocated Areas / Routes Only' }
      ]
    },
    { key: 'allocatedAreaIds', label: 'Allocated Area IDs (CSV)', placeholder: 'e.g. 1,2' },
    { key: 'allocatedRouteIds', label: 'Allocated Route IDs (CSV)', placeholder: 'e.g. 1,3' },
    { key: 'allowRateEdit', label: 'Allow Cashier / Mobile Rate Edit', type: 'checkbox', defaultValue: true },
    { key: 'canViewPurchaseRate', label: 'Can View Purchase Cost', type: 'checkbox', defaultValue: false },
    { key: 'allowNegativeStock', label: 'Allow Negative Stock Billing', type: 'checkbox', defaultValue: false },
    { key: 'isActive', label: 'Active', type: 'checkbox', defaultValue: true }
  ],
  columns: [
    { key: 'code', label: 'Code', type: 'badge' },
    { key: 'name', label: 'Terminal Name' },
    { key: 'deviceNumber', label: 'Device ID' },
    { key: 'branchId', label: 'Branch', type: 'lookup' },
    { key: 'godownId', label: 'Godown', type: 'lookup' },
    { key: 'allowRateEdit', label: 'Rate Edit', type: 'bool', align: 'center' },
    { key: 'isActive', label: 'Active', type: 'bool', align: 'center' }
  ]
};
}

@Component({ selector: 'ofa-printers-page', standalone: true, imports: [ErpMasterCrudComponent], template: '<ofa-erp-master-crud [schema]="schema"></ofa-erp-master-crud>' })
export class PrintersMasterPage {
  readonly schema: ErpMasterSchema = {
  title: 'Printers Configuration',
  breadcrumb: 'Masters > General > Printers',
  subtitle: 'Thermal POS, Barcode Label, Laser A4 & Dot-Matrix printer profiles',
  singular: 'Printer',
  endpoint: 'general-masters/printers',
  deleteEndpoint: 'general-masters/printers',
  fields: [
    { key: 'code', label: 'Printer Code', uppercase: true, placeholder: 'PRN-POS' },
    { key: 'name', label: 'Printer Name', required: true, placeholder: 'Epson TM-T82 Thermal' },
    {
      key: 'printerType', label: 'Printer Type', type: 'select', required: true, defaultValue: 'Thermal',
      staticOptions: [
        { value: 'Thermal', label: 'Thermal Receipt' },
        { value: 'Barcode', label: 'Barcode Sticker Printer' },
        { value: 'Laser', label: 'Laser A4 / A5' },
        { value: 'Inkjet', label: 'Inkjet' },
        { value: 'DotMatrix', label: 'Dot Matrix' }
      ]
    },
    { key: 'paperWidthMm', label: 'Paper Width (mm)', type: 'number', defaultValue: 80 },
    { key: 'connectionName', label: 'OS / Network Share Name', placeholder: '\\\\POS1\\Thermal80' },
    { key: 'isDefault', label: 'Default Printer', type: 'checkbox', defaultValue: false },
    { key: 'isActive', label: 'Active', type: 'checkbox', defaultValue: true }
  ],
  columns: [
    { key: 'code', label: 'Code', type: 'badge' },
    { key: 'name', label: 'Printer Name' },
    { key: 'printerType', label: 'Type' },
    { key: 'paperWidthMm', label: 'Width (mm)', align: 'right' },
    { key: 'isDefault', label: 'Default', type: 'bool', align: 'center' },
    { key: 'isActive', label: 'Active', type: 'bool', align: 'center' }
  ]
};
}
