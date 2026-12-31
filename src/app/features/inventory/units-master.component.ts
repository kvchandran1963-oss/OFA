import { CommonModule } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MasterCacheStore } from '../../core/cache/master-cache.store';
import { OfaApiService } from '../../core/services/ofa-api.service';
import { PageHeaderComponent } from '../../shared/ui/page-header.component';

const GST_UQC_LIST = [
  { code: 'NOS', label: 'NOS - Numbers' },
  { code: 'PCS', label: 'PCS - Pieces' },
  { code: 'KGS', label: 'KGS - Kilograms' },
  { code: 'GMS', label: 'GMS - Grams' },
  { code: 'LTR', label: 'LTR - Litres' },
  { code: 'MLT', label: 'MLT - Millilitres' },
  { code: 'MTR', label: 'MTR - Metres' },
  { code: 'BOX', label: 'BOX - Box' },
  { code: 'BAG', label: 'BAG - Bags' },
  { code: 'DOZ', label: 'DOZ - Dozens' },
  { code: 'PAC', label: 'PAC - Packs' },
  { code: 'SET', label: 'SET - Sets' },
  { code: 'SQF', label: 'SQF - Square Feet' },
  { code: 'SQM', label: 'SQM - Square Metres' },
  { code: 'CTN', label: 'CTN - Cartons' },
  { code: 'BTL', label: 'BTL - Bottles' },
  { code: 'ROL', label: 'ROL - Rolls' },
  { code: 'OTH', label: 'OTH - Others' }
];

@Component({
  selector: 'ofa-units-master',
  standalone: true,
  imports: [CommonModule, FormsModule, PageHeaderComponent],
  template: `
    <ofa-page-header
      breadcrumb="Masters > Inventory > Units (UOM)"
      title="Units of Measure &amp; Compound UOM Hierarchy"
      subtitle="GST UQC codes, decimal precision, and multi-level Parent Unit conversions (e.g. 1 Carton = 12 Boxes = 144 Nos)">
      <button type="button" class="ofa-btn ofa-btn-primary" (click)="openNew()">
        <i class="fa-solid fa-plus"></i> New Unit (UOM)
      </button>
    </ofa-page-header>

    @if (showModal()) {
      <div class="ofa-modal-backdrop" (click)="showModal.set(false)">
        <form class="ofa-modal" style="max-width:680px;" (click)="$event.stopPropagation()" (ngSubmit)="save()">
          <div class="ofa-modal-head">
            <h3><i class="fa-solid fa-ruler-combined"></i> {{ editingId() > 0 ? 'Edit' : 'Add' }} Unit of Measure</h3>
            <button type="button" class="ofa-btn ofa-btn-outline" (click)="showModal.set(false)">×</button>
          </div>

          @if (errorMsg()) {
            <div class="err-box"><i class="fa-solid fa-circle-exclamation"></i> {{ errorMsg() }}</div>
          }

          <div class="ofa-form-grid">
            <div class="ofa-field">
              <label class="ofa-field-req">Unit Code (Short Symbol)</label>
              <input [(ngModel)]="form.code" name="uCode" maxlength="12" placeholder="e.g. BOX / PCS / KGS" required />
            </div>
            <div class="ofa-field">
              <label class="ofa-field-req">Unit Name</label>
              <input [(ngModel)]="form.name" name="uName" placeholder="e.g. Carton Box (12s)" required />
            </div>
            <div class="ofa-field">
              <label>Regional / Language Name</label>
              <input [(ngModel)]="form.regionalName" name="uReg" placeholder="e.g. ബോക്സ്" />
            </div>
            <div class="ofa-field">
              <label class="ofa-field-req">GST UQC Code</label>
              <select [(ngModel)]="form.uqcCode" name="uUqc" required>
                @for (u of uqcOptions; track u.code) {
                  <option [value]="u.code">{{ u.label }}</option>
                }
              </select>
            </div>
            <div class="ofa-field">
              <label>Parent (Smaller) Unit (for Compound UOM)</label>
              <select [(ngModel)]="form.parentUnitId" name="uParent">
                <option [ngValue]="null">None (Base Root Unit)</option>
                @for (u of parentCandidates(); track u['id']) {
                  <option [ngValue]="u['id']">{{ u['name'] }} ({{ u['code'] }} · Base: {{ u['baseUnitCount'] ?? 1 }}x)</option>
                }
              </select>
            </div>
            <div class="ofa-field">
              <label class="ofa-field-req">Units Inside 1 "{{ form.code || 'Unit' }}"</label>
              <input type="number" step="0.001" min="0.001" [(ngModel)]="form.conversionCount" name="uCount" [disabled]="!form.parentUnitId" required />
            </div>
            <div class="ofa-field">
              <label>Decimal Precision Places</label>
              <select [(ngModel)]="form.decimalPlaces" name="uDec">
                <option [ngValue]="0">0 (Whole Integers e.g. Nos)</option>
                <option [ngValue]="2">2 (Standard e.g. 1.50 Mtr)</option>
                <option [ngValue]="3">3 (Weighed e.g. 0.250 Kg)</option>
              </select>
            </div>
            <div class="ofa-field" style="justify-content:end;">
              <label class="ofa-check-pill"><input type="checkbox" [(ngModel)]="form.isActive" name="uAct" /> Active Unit</label>
            </div>
          </div>

          <div class="conv-preview">
            <strong>Compound Conversion Preview:</strong>
            @if (form.parentUnitId) {
              1 <code>{{ form.code || 'UNIT' }}</code> = <strong>{{ form.conversionCount || 1 }}</strong> × {{ parentName(form.parentUnitId) }}
              (Total Base Multiplier: <strong>{{ computedBasePreview() }}x</strong>)
            } @else {
              Root Base Unit (1 {{ form.code || 'UNIT' }} = 1x base)
            }
          </div>

          <div class="modal-actions">
            <button type="button" class="ofa-btn ofa-btn-outline" (click)="showModal.set(false)">Cancel</button>
            <button type="submit" class="ofa-btn ofa-btn-primary"><i class="fa-solid fa-floppy-disk"></i> Save Unit</button>
          </div>
        </form>
      </div>
    }

    <div class="ofa-card">
      <div class="toolbar">
        <input type="search" [ngModel]="search()" (ngModelChange)="search.set($event)" name="uSrch" placeholder="Search unit code, name, or GST UQC..." style="min-width:260px;" />
        <span class="badge">{{ filtered().length }} units</span>
      </div>

      <table class="erp-table">
        <thead>
          <tr>
            <th>Code</th>
            <th>Unit Name</th>
            <th>GST UQC</th>
            <th>Parent Unit &amp; Ratio</th>
            <th style="text-align:right;">Base Unit Count</th>
            <th style="text-align:center;">Decimals</th>
            <th style="text-align:center;">Status</th>
            <th style="text-align:right;">Actions</th>
          </tr>
        </thead>
        <tbody>
          @for (u of filtered(); track u['id']) {
            <tr>
              <td><code>{{ u['code'] }}</code></td>
              <td><strong>{{ u['name'] }}</strong> @if (u['regionalName']) { <small style="color:var(--ofa-muted);">({{ u['regionalName'] }})</small> }</td>
              <td><code>{{ u['uqcCode'] || u['code'] }}</code></td>
              <td>
                @if (u['parentUnitId']) {
                  <span>{{ u['conversionCount'] ?? 1 }} × {{ parentName(u['parentUnitId']) }}</span>
                } @else {
                  <span style="color:var(--ofa-muted);">Root Base Unit</span>
                }
              </td>
              <td style="text-align:right;"><strong>{{ u['baseUnitCount'] ?? 1 }}</strong></td>
              <td style="text-align:center;">{{ u['decimalPlaces'] ?? 2 }}</td>
              <td style="text-align:center;">
                <span class="ofa-status-dot" [class.ok]="u['isActive'] !== false" [class.no]="u['isActive'] === false">
                  {{ u['isActive'] !== false ? 'Active' : 'Inactive' }}
                </span>
              </td>
              <td style="text-align:right;white-space:nowrap;">
                <button type="button" class="act-btn edit" (click)="editUnit(u)"><i class="fa-solid fa-pen-to-square"></i></button>
                <button type="button" class="act-btn del" (click)="deleteUnit(u)"><i class="fa-solid fa-trash-can"></i></button>
              </td>
            </tr>
          } @empty {
            <tr><td colspan="8" style="text-align:center;padding:2rem;color:var(--ofa-muted);">No units found.</td></tr>
          }
        </tbody>
      </table>
    </div>
  `,
  styles: [`
    .toolbar { display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.85rem; }
    .badge { background: var(--ofa-primary-soft); color: var(--ofa-primary); padding: 0.28rem 0.65rem; border-radius: 999px; font-size: 0.78rem; font-weight: 700; }
    .conv-preview { margin-top: 0.9rem; background: #f8fafc; border: 1px dashed var(--ofa-border); border-radius: 8px; padding: 0.65rem 0.85rem; font-size: 0.86rem; }
    .modal-actions { display: flex; justify-content: flex-end; gap: 0.55rem; margin-top: 1.1rem; }
    .err-box { background: #fef2f2; color: #b91c1c; border: 1px solid #fecaca; padding: 0.55rem 0.8rem; border-radius: 8px; margin-bottom: 0.75rem; font-size: 0.84rem; }
    .act-btn { border: 1px solid var(--ofa-border); background: #fff; border-radius: 6px; padding: 0.28rem 0.5rem; cursor: pointer; margin-left: 0.25rem; font-size: 0.82rem; }
    .act-btn.edit { color: #2563eb; }
    .act-btn.del { color: #dc2626; }
  `]
})
export class UnitsMasterComponent implements OnInit {
  private readonly api = inject(OfaApiService);
  private readonly cache = inject(MasterCacheStore);

  readonly uqcOptions = GST_UQC_LIST;
  readonly units = signal<Record<string, any>[]>([]);
  readonly showModal = signal(false);
  readonly editingId = signal(0);
  readonly search = signal('');
  readonly errorMsg = signal('');

  form: any = this.blank();

  readonly filtered = computed(() => {
    const q = this.search().trim().toLowerCase();
    return q ? this.units().filter(u => `${u['code']} ${u['name']} ${u['uqcCode'] ?? ''}`.toLowerCase().includes(q)) : this.units();
  });

  readonly parentCandidates = computed(() => this.units().filter(u => u['id'] !== this.editingId()));

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.api.getList('masters/units').subscribe(r => {
      if (r.success && r.data) this.units.set(r.data);
    });
  }

  parentName(id: number | null): string {
    return this.units().find(u => u['id'] == id)?.['name'] ?? `#${id}`;
  }

  computedBasePreview(): number {
    const cnt = Number(this.form['conversionCount'] || 1);
    const parent = this.units().find(u => u['id'] == this.form['parentUnitId']);
    const pBase = Number(parent?.['baseUnitCount'] ?? 1);
    return +(cnt * pBase).toFixed(3);
  }

  openNew(): void {
    this.editingId.set(0);
    this.errorMsg.set('');
    this.form = this.blank();
    this.showModal.set(true);
  }

  editUnit(u: Record<string, any>): void {
    this.editingId.set(Number(u['id']));
    this.errorMsg.set('');
    this.form = { ...this.blank(), ...u };
    this.showModal.set(true);
  }

  save(): void {
    this.errorMsg.set('');
    const payload = {
      ...this.form,
      id: this.editingId(),
      conversionCount: this.form['parentUnitId'] ? Number(this.form['conversionCount'] || 1) : 1,
      decimalPlaces: Number(this.form['decimalPlaces'] ?? 2)
    };
    this.api.postSave('masters/units', payload).subscribe({
      next: async () => {
        this.showModal.set(false);
        this.load();
        await this.cache.syncNow();
      },
      error: err => {
        this.errorMsg.set(err?.error?.message ?? 'Failed to save unit.');
      }
    });
  }

  deleteUnit(u: Record<string, any>): void {
    if (!confirm(`Delete unit "${u['name']}"?`)) return;
    this.api.deleteRecord('masters/units', u['id']).subscribe(async () => {
      this.load();
      await this.cache.syncNow();
    });
  }

  private blank(): any {
    return { code: '', name: '', regionalName: '', uqcCode: 'NOS', parentUnitId: null, conversionCount: 1, decimalPlaces: 2, isActive: true };
  }
}
