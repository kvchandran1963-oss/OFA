import { CommonModule } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MasterCacheStore } from '../../core/cache/master-cache.store';
import { WorkContextStore } from '../../core/context/work-context.store';
import { OfaApiService } from '../../core/services/ofa-api.service';
import { PageHeaderComponent } from '../../shared/ui/page-header.component';

@Component({
  selector: 'ofa-parties-master',
  standalone: true,
  imports: [CommonModule, FormsModule, PageHeaderComponent],
  template: `
    <ofa-page-header
      breadcrumb="Partners > Customers & Suppliers"
      title="Customers &amp; Suppliers"
      subtitle="Cached party masters with automatic Sundry Debtors / Creditors ledger creation">
      <div class="tab-bar">
        <button type="button" class="ofa-btn" [class.ofa-btn-primary]="mode() === 'customers'" (click)="mode.set('customers')">
          <i class="fa-solid fa-users"></i> Customers ({{ cache.customers().length }})
        </button>
        <button type="button" class="ofa-btn" [class.ofa-btn-primary]="mode() === 'suppliers'" (click)="mode.set('suppliers')">
          <i class="fa-solid fa-truck-field"></i> Suppliers ({{ cache.suppliers().length }})
        </button>
        <button type="button" class="ofa-btn ofa-btn-primary" (click)="openNew()">
          <i class="fa-solid fa-plus"></i> New {{ mode() === 'customers' ? 'Customer' : 'Supplier' }}
        </button>
      </div>
    </ofa-page-header>

    @if (showModal()) {
      <div class="ofa-modal-backdrop" (click)="showModal.set(false)">
        <form class="ofa-modal" (click)="$event.stopPropagation()" (ngSubmit)="save()">
          <div class="ofa-modal-head">
            <h3>
              <i class="fa-solid fa-user-plus"></i>
              Add {{ mode() === 'customers' ? 'Customer' : 'Supplier (Vendor)' }}
            </h3>
            <button type="button" class="ofa-btn ofa-btn-outline" (click)="showModal.set(false)">×</button>
          </div>

          <div class="ofa-tab-underline">
            <button type="button" [class.active]="modalTab() === 'details'" (click)="modalTab.set('details')">Basic Details</button>
            <button type="button" [class.active]="modalTab() === 'financial'" (click)="modalTab.set('financial')">Tax &amp; Credit Settings</button>
          </div>

          @if (errorMsg()) {
            <div style="background:#fef2f2;color:#b91c1c;border:1px solid #fecaca;padding:0.55rem 0.75rem;border-radius:8px;margin-bottom:0.75rem;font-size:0.84rem;">
              <i class="fa-solid fa-circle-exclamation"></i> {{ errorMsg() }}
            </div>
          }

          @if (modalTab() === 'details') {
            <div class="ofa-form-grid">
              <div class="ofa-field">
                <label>Party Code (Blank = Auto)</label>
                <input [(ngModel)]="form.code" name="code" placeholder="Auto-generated if blank" />
              </div>
              <div class="ofa-field">
                <label class="ofa-field-req">Name</label>
                <input [(ngModel)]="form.name" name="name" placeholder="Trade / Legal name" required />
              </div>
              <div class="ofa-field">
                <label>Phone / Mobile</label>
                <input [(ngModel)]="form.phone" name="phone" placeholder="+91 98765 43210" />
              </div>
              <div class="ofa-field">
                <label>WhatsApp Number</label>
                <input [(ngModel)]="form.whatsappNumber" name="wa" placeholder="Same as mobile if blank" />
              </div>
              <div class="ofa-field">
                <label>Email</label>
                <input [(ngModel)]="form.email" name="email" type="email" placeholder="billing@company.com" />
              </div>
              <div class="ofa-field">
                <label class="ofa-field-req">State Code</label>
                <input [(ngModel)]="form.stateCode" name="stateCode" placeholder="32 (Kerala)" required />
              </div>
              <div class="ofa-field">
                <label>Address Line 1</label>
                <input [(ngModel)]="form.addressLine1" name="addr" placeholder="Street / Building" />
              </div>
              <div class="ofa-field">
                <label>City</label>
                <input [(ngModel)]="form.city" name="city" placeholder="City" />
              </div>
              <div class="ofa-field">
                <label>PIN Code</label>
                <input [(ngModel)]="form.pinCode" name="pin" placeholder="682001" />
              </div>
            </div>
          }

          @if (modalTab() === 'financial') {
            <div class="ofa-form-grid">
              <div class="ofa-field">
                <label>GSTIN (Blank = Unregistered)</label>
                <input [(ngModel)]="form.gstin" name="gstin" placeholder="32AABCU9603R1ZM" />
              </div>
              <div class="ofa-field">
                <label>Credit Period (Days)</label>
                <input [(ngModel)]="form.creditDays" name="creditDays" type="number" min="0" placeholder="30" />
              </div>
              <div class="ofa-field">
                <label>Credit Limit (₹)</label>
                <input [(ngModel)]="form.creditLimit" name="creditLimit" type="number" step="0.01" placeholder="0.00" />
              </div>
            </div>
          }

          <div class="modal-foot">
            <button type="button" class="ofa-btn ofa-btn-outline" (click)="showModal.set(false)">Cancel</button>
            <button type="submit" class="ofa-btn ofa-btn-primary" [disabled]="saving()">
              <i class="fa-solid fa-floppy-disk"></i> {{ saving() ? 'Saving...' : 'Save' }}
            </button>
          </div>
        </form>
      </div>
    }

    <div class="ofa-card">
      <div class="ofa-card-head">
        <input type="search" [(ngModel)]="search" placeholder="Search directory by code, name, phone or GSTIN..." style="min-width:280px;" />
        <div style="display:flex;gap:0.5rem;align-items:center;">
          @if (statusMsg()) { <span class="ofa-status-dot ok">{{ statusMsg() }}</span> }
          <span class="ofa-badge">{{ filteredRows().length }} records</span>
        </div>
      </div>
      <table class="erp-table">
        <thead>
          <tr><th>Code</th><th>Name</th><th>Phone</th><th>GSTIN</th><th>State</th><th class="num">Credit Days</th><th>Action</th></tr>
        </thead>
        <tbody>
          @for (p of filteredRows(); track p['id']) {
            <tr>
              <td><code>{{ p['code'] }}</code></td>
              <td><strong>{{ p['name'] }}</strong></td>
              <td>{{ p['phone'] || '-' }}</td>
              <td><span class="ofa-status-dot" [class.ok]="!!p['gstin']">{{ p['gstin'] || 'URP' }}</span></td>
              <td>{{ p['stateCode'] }}</td>
              <td class="num">{{ p['creditDays'] }}</td>
              <td>
                <button type="button" class="ofa-btn ofa-btn-outline" (click)="editRow(p)">
                  <i class="fa-solid fa-pen"></i> Edit
                </button>
              </td>
            </tr>
          }
          @if (filteredRows().length === 0) {
            <tr><td colspan="7"><div class="ofa-empty-state"><i class="fa-solid fa-users"></i><div>No matching partners found. Click <strong>+ New</strong> to create one.</div></div></td></tr>
          }
        </tbody>
      </table>
    </div>
  `,
  styles: [`
    .tab-bar { display: flex; gap: 0.5rem; flex-wrap: wrap; }
    .modal-foot { display: flex; justify-content: flex-end; gap: 0.6rem; margin-top: 1.15rem; padding-top: 0.85rem; border-top: 1px solid var(--ofa-border); }
  `]
})
export class PartiesMasterComponent {
  readonly cache = inject(MasterCacheStore);
  private readonly api = inject(OfaApiService);
  private readonly context = inject(WorkContextStore);

  readonly mode = signal<'customers' | 'suppliers'>('customers');
  readonly showModal = signal(false);
  readonly modalTab = signal<'details' | 'financial'>('details');
  readonly saving = signal(false);
  readonly errorMsg = signal('');
  readonly statusMsg = signal('');
  search = '';
  form = this.emptyForm();

  readonly filteredRows = computed(() => {
    const list = this.mode() === 'customers' ? this.cache.customers() : this.cache.suppliers();
    const q = this.search.trim().toLowerCase();
    if (!q) return list;
    return list.filter(p =>
      String(p['name'] ?? '').toLowerCase().includes(q)
      || String(p['code'] ?? '').toLowerCase().includes(q)
      || String(p['phone'] ?? '').toLowerCase().includes(q)
      || String(p['gstin'] ?? '').toLowerCase().includes(q)
    );
  });

  openNew(): void {
    this.form = this.emptyForm();
    this.errorMsg.set('');
    this.modalTab.set('details');
    this.showModal.set(true);
  }

  editRow(p: Record<string, unknown>): void {
    this.form = {
      id: Number(p['id']),
      branchId: this.context.branchId() ?? 1,
      code: String(p['code'] ?? ''),
      name: String(p['name'] ?? ''),
      phone: String(p['phone'] ?? ''),
      whatsappNumber: String(p['phone'] ?? ''),
      email: '',
      gstin: String(p['gstin'] ?? ''),
      stateCode: String(p['stateCode'] ?? '32'),
      addressLine1: '',
      city: '',
      pinCode: '',
      creditDays: Number(p['creditDays'] ?? 30),
      creditLimit: Number(p['creditLimit'] ?? 0)
    };
    this.errorMsg.set('');
    this.modalTab.set('details');
    this.showModal.set(true);
  }

  save(): void {
    const name = this.form.name.trim();
    if (!name) {
      this.errorMsg.set('Name is required.');
      return;
    }
    this.saving.set(true);
    this.errorMsg.set('');
    const autoPrefix = this.mode() === 'customers' ? 'CUST' : 'SUP';
    const payload = {
      ...this.form,
      branchId: this.context.branchId() ?? 1,
      code: this.form.code.trim() || `${autoPrefix}-${Date.now().toString().slice(-5)}`,
      name,
      stateCode: this.form.stateCode.trim() || '32',
      creditDays: Number(this.form.creditDays || 0),
      creditLimit: Number(this.form.creditLimit || 0)
    };

    const req = this.mode() === 'customers' ? this.api.upsertCustomer(payload) : this.api.upsertSupplier(payload);
    req.subscribe({
      next: async (res) => {
        this.saving.set(false);
        if (!res.success || !res.data) {
          this.errorMsg.set(res.message || 'Unable to save record.');
          return;
        }
        await this.cache.upsertLocal(this.mode(), res.data);
        await this.cache.syncNow();
        this.showModal.set(false);
        this.statusMsg.set(`${this.mode() === 'customers' ? 'Customer' : 'Supplier'} "${name}" saved`);
        setTimeout(() => this.statusMsg.set(''), 3500);
      },
      error: (err) => {
        this.saving.set(false);
        this.errorMsg.set(err?.error?.message ?? 'Failed to save record. Check fields and try again.');
      }
    });
  }

  private emptyForm() {
    return {
      id: null as number | null,
      branchId: 1,
      code: '',
      name: '',
      phone: '',
      whatsappNumber: '',
      email: '',
      gstin: '',
      stateCode: '32',
      addressLine1: '',
      city: '',
      pinCode: '',
      creditDays: 30,
      creditLimit: 0
    };
  }
}
