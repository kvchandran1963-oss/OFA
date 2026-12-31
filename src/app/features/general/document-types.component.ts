import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MasterCacheStore } from '../../core/cache/master-cache.store';
import { WorkContextStore } from '../../core/context/work-context.store';
import { OfaApiService } from '../../core/services/ofa-api.service';
import { PageHeaderComponent } from '../../shared/ui/page-header.component';

const TX_KINDS = [
  { id: 1, label: 'Sales Invoice' },
  { id: 2, label: 'Sales Return' },
  { id: 3, label: 'Sales Quotation' },
  { id: 4, label: 'Sales Order' },
  { id: 5, label: 'POS Retail Bill' },
  { id: 6, label: 'Purchase Bill' },
  { id: 7, label: 'Purchase Return' },
  { id: 8, label: 'Purchase Order' },
  { id: 9, label: 'Payment Voucher' },
  { id: 10, label: 'Receipt Voucher' },
  { id: 11, label: 'Journal Voucher' },
  { id: 12, label: 'Contra Voucher' },
  { id: 13, label: 'Credit Note' },
  { id: 14, label: 'Debit Note' },
  { id: 15, label: 'Stock Transfer' },
  { id: 16, label: 'Stock Journal / Physical' },
  { id: 17, label: 'Production Entry' },
  { id: 18, label: 'Delivery Note' }
];

@Component({
  selector: 'ofa-document-types',
  standalone: true,
  imports: [CommonModule, FormsModule, PageHeaderComponent],
  template: `
    <ofa-page-header
      breadcrumb="Company & Settings > Bill Types & Document Series"
      title="Bill Types &amp; Atomic Document Series"
      subtitle="Branch &amp; Financial-Year numbering prefixes, default Cash/Bank ledgers, POS &amp; Print Template assignment">
      <button type="button" class="ofa-btn ofa-btn-primary" (click)="openNew()">
        <i class="fa-solid fa-plus"></i> New Bill Type Series
      </button>
    </ofa-page-header>

    @if (showModal()) {
      <div class="ofa-modal-backdrop" (click)="showModal.set(false)">
        <form class="ofa-modal" style="max-width:780px;" (click)="$event.stopPropagation()" (ngSubmit)="save()">
          <div class="ofa-modal-head">
            <h3><i class="fa-solid fa-hashtag"></i> {{ editingId() > 0 ? 'Edit' : 'Create' }} Bill Type &amp; Series</h3>
            <button type="button" class="ofa-btn ofa-btn-outline" (click)="showModal.set(false)">×</button>
          </div>
          @if (errMsg()) {
            <div style="background:#fef2f2;color:#b91c1c;padding:0.5rem 0.75rem;border-radius:8px;margin-bottom:0.7rem;">{{ errMsg() }}</div>
          }
          <div class="ofa-form-grid">
            <div class="ofa-field">
              <label class="ofa-field-req">Bill Type Code</label>
              <input [(ngModel)]="form.code" name="dtCode" placeholder="e.g. SALES-B2B" required />
            </div>
            <div class="ofa-field">
              <label class="ofa-field-req">Display Name</label>
              <input [(ngModel)]="form.name" name="dtName" placeholder="e.g. B2B GST Invoice" required />
            </div>
            <div class="ofa-field">
              <label>Regional / Language Name</label>
              <input [(ngModel)]="form.regionalName" name="dtReg" />
            </div>
            <div class="ofa-field">
              <label class="ofa-field-req">Transaction Kind</label>
              <select [(ngModel)]="form.transactionKind" name="dtKind" required>
                @for (k of txKinds; track k.id) { <option [ngValue]="k.id">{{ k.label }}</option> }
              </select>
            </div>
            <div class="ofa-field">
              <label>Branch</label>
              <select [(ngModel)]="form.branchId" name="dtBr">
                <option [ngValue]="null">All Branches</option>
                @for (b of branches(); track b['id']) { <option [ngValue]="b['id']">{{ b['name'] }}</option> }
              </select>
            </div>
            <div class="ofa-field">
              <label>Default Godown</label>
              <select [(ngModel)]="form.defaultGodownId" name="dtGd">
                <option [ngValue]="null">Default Branch Store</option>
                @for (g of godowns(); track g['id']) { <option [ngValue]="g['id']">{{ g['name'] }}</option> }
              </select>
            </div>
            <div class="ofa-field"><label class="ofa-field-req">Prefix</label><input [(ngModel)]="form.prefix" name="dtPfx" required /></div>
            <div class="ofa-field"><label>Separator</label><input [(ngModel)]="form.separator" name="dtSep" maxlength="3" /></div>
            <div class="ofa-field"><label>Suffix</label><input [(ngModel)]="form.suffix" name="dtSfx" /></div>
            <div class="ofa-field"><label>Padding Digits</label><input type="number" min="2" max="10" [(ngModel)]="form.paddingLength" name="dtPad" /></div>
            <div class="ofa-field"><label>Starting Number</label><input type="number" min="1" [(ngModel)]="form.startingNumber" name="dtStart" /></div>
            <div class="ofa-field">
              <label>Default Rate Tier</label>
              <select [(ngModel)]="form.rateTier" name="dtTier">
                <option value="SalesRate">Sales Rate</option>
                <option value="MRP">MRP</option>
                <option value="WholesaleRate">Wholesale Rate</option>
              </select>
            </div>
            <div class="ofa-field">
              <label>Default Print Format</label>
              <select [(ngModel)]="form.printFormatCode" name="dtFmt">
                <option [ngValue]="null">Default Format</option>
                @for (pf of printFormats(); track pf['code']) { <option [value]="pf['code']">{{ pf['name'] }}</option> }
              </select>
            </div>
            <div class="ofa-field" style="justify-content:end;"><label class="ofa-check-pill"><input type="checkbox" [(ngModel)]="form.isPos" name="dtPos" /> POS Bill Type</label></div>
            <div class="ofa-field" style="justify-content:end;"><label class="ofa-check-pill"><input type="checkbox" [(ngModel)]="form.resetPerFinancialYear" name="dtFy" /> Reset Sequence Per FY</label></div>
            <div class="ofa-field" style="justify-content:end;"><label class="ofa-check-pill"><input type="checkbox" [(ngModel)]="form.isDefaultForBranch" name="dtDef" /> Default for Branch</label></div>
            <div class="ofa-field" style="justify-content:end;"><label class="ofa-check-pill"><input type="checkbox" [(ngModel)]="form.isActive" name="dtAct" /> Active</label></div>
          </div>

          <div style="margin-top:0.85rem;background:#f8fafc;border:1px dashed var(--ofa-border);padding:0.6rem 0.85rem;border-radius:8px;font-size:0.85rem;">
            <strong>Sample Number Preview:</strong>
            <code>{{ form.prefix }}{{ form.separator }}{{ '0'.repeat(Math.max(1, (form.paddingLength || 5) - 1)) }}{{ form.startingNumber || 1 }}{{ form.suffix }}</code>
          </div>

          <div style="display:flex;justify-content:flex-end;gap:0.5rem;margin-top:1.1rem;">
            <button type="button" class="ofa-btn ofa-btn-outline" (click)="showModal.set(false)">Cancel</button>
            <button type="submit" class="ofa-btn ofa-btn-primary"><i class="fa-solid fa-floppy-disk"></i> Save Series</button>
          </div>
        </form>
      </div>
    }

    <div class="ofa-card">
      <table class="erp-table">
        <thead>
          <tr>
            <th>Code</th>
            <th>Bill Type Name</th>
            <th>Kind</th>
            <th>Sample Format</th>
            <th>Rate Tier</th>
            <th>POS</th>
            <th>Active</th>
            <th style="text-align:right;">Actions</th>
          </tr>
        </thead>
        <tbody>
          @for (r of rows(); track r['id']) {
            <tr>
              <td><code>{{ r['code'] }}</code></td>
              <td><strong>{{ r['name'] }}</strong></td>
              <td>{{ kindName(r['transactionKind']) }}</td>
              <td><code>{{ r['prefix'] }}{{ r['separator'] }}{{ '00001' }}{{ r['suffix'] || '' }}</code></td>
              <td>{{ r['rateTier'] || 'SalesRate' }}</td>
              <td>{{ r['isPos'] ? 'POS' : '-' }}</td>
              <td>
                <span class="ofa-status-dot" [class.ok]="r['isActive'] !== false" [class.no]="r['isActive'] === false">
                  {{ r['isActive'] !== false ? 'Active' : 'Inactive' }}
                </span>
              </td>
              <td style="text-align:right;">
                <button type="button" class="ofa-btn ofa-btn-outline" style="padding:0.25rem 0.55rem;" (click)="editRow(r)">
                  <i class="fa-solid fa-pen-to-square"></i> Edit
                </button>
              </td>
            </tr>
          }
        </tbody>
      </table>
    </div>
  `
})
export class DocumentTypesComponent implements OnInit {
  private readonly api = inject(OfaApiService);
  private readonly context = inject(WorkContextStore);
  readonly cache = inject(MasterCacheStore);

  readonly Math = Math;
  readonly txKinds = TX_KINDS;
  readonly rows = signal<Record<string, any>[]>([]);
  readonly branches = signal<Record<string, any>[]>([]);
  readonly godowns = signal<Record<string, any>[]>([]);
  readonly printFormats = signal<Record<string, any>[]>([]);
  readonly showModal = signal(false);
  readonly editingId = signal(0);
  readonly errMsg = signal('');

  form: any = this.blank();

  ngOnInit(): void {
    this.load();
    this.api.getList('organization/branches').subscribe(r => r.success && r.data && this.branches.set(r.data));
    this.api.getGodowns(this.context.branchId()).subscribe(r => r.success && r.data && this.godowns.set(r.data as Record<string, any>[]));
    this.api.getPrintFormats().subscribe(r => r.success && r.data && this.printFormats.set(r.data as Record<string, any>[]));
  }

  load(): void {
    this.api.getDocumentTypes(this.context.branchId()).subscribe(res => {
      if (res.success && res.data) this.rows.set(res.data as Record<string, any>[]);
    });
  }

  kindName(id: number): string {
    return this.txKinds.find(k => k.id === id)?.label ?? `#${id}`;
  }

  openNew(): void {
    this.editingId.set(0);
    this.errMsg.set('');
    this.form = this.blank();
    this.showModal.set(true);
  }

  editRow(r: Record<string, any>): void {
    this.editingId.set(Number(r['id']));
    this.errMsg.set('');
    this.form = { ...this.blank(), ...r };
    this.showModal.set(true);
  }

  save(): void {
    this.errMsg.set('');
    this.api.upsertDocumentType({ ...this.form, id: this.editingId() > 0 ? this.editingId() : null }).subscribe({
      next: res => {
        if (res.success) {
          this.showModal.set(false);
          this.load();
        } else {
          this.errMsg.set(res.message || 'Save failed.');
        }
      },
      error: err => {
        this.errMsg.set(err?.error?.message ?? 'Error saving Bill Type.');
      }
    });
  }

  private blank(): any {
    return {
      code: '', name: '', regionalName: '', transactionKind: 1,
      branchId: this.context.branchId(), defaultGodownId: null,
      prefix: 'INV', separator: '/', suffix: '', paddingLength: 5, startingNumber: 1,
      printFormatCode: null, rateTier: 'SalesRate', isPos: false,
      resetPerFinancialYear: true, isDefaultForBranch: false, isActive: true
    };
  }
}
