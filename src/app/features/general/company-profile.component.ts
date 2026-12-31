import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { OfaApiService } from '../../core/services/ofa-api.service';
import { PageHeaderComponent } from '../../shared/ui/page-header.component';

@Component({
  selector: 'ofa-company-profile',
  standalone: true,
  imports: [CommonModule, FormsModule, PageHeaderComponent],
  template: `
    <ofa-page-header
      breadcrumb="Settings > Company Profile"
      title="Company Profile, Bank &amp; Statutory Terms"
      subtitle="Master identity, GSTIN, PAN, FSSAI, Default Bank &amp; Invoice Terms/Declaration printed across bills">
      <button type="button" class="ofa-btn ofa-btn-primary" (click)="save()">
        <i class="fa-solid fa-floppy-disk"></i> Save Company Profile
      </button>
    </ofa-page-header>

    @if (msg()) {
      <div class="ofa-card" style="background:#f0fdf4;color:#166534;border-color:#bbf7d0;">
        <i class="fa-solid fa-circle-check"></i> {{ msg() }}
      </div>
    }

    <form class="ofa-card" (ngSubmit)="save()">
      <div class="ofa-form-section">1. Business Identity &amp; Statutory Registration</div>
      <div class="ofa-form-grid">
        <div class="ofa-field">
          <label class="ofa-field-req">Trade / Company Name</label>
          <input [(ngModel)]="form.name" name="cName" required />
        </div>
        <div class="ofa-field">
          <label>Legal Registered Name</label>
          <input [(ngModel)]="form.legalName" name="cLegal" />
        </div>
        <div class="ofa-field">
          <label>GSTIN</label>
          <input [(ngModel)]="form.gstin" name="cGstin" maxlength="15" />
        </div>
        <div class="ofa-field">
          <label>PAN Number</label>
          <input [(ngModel)]="form.pan" name="cPan" maxlength="10" />
        </div>
        <div class="ofa-field">
          <label>FSSAI Licence No</label>
          <input [(ngModel)]="form.fssaiNo" name="cFssai" />
        </div>
        <div class="ofa-field">
          <label class="ofa-field-req">State Code</label>
          <input [(ngModel)]="form.stateCode" name="cState" maxlength="2" required />
        </div>
        <div class="ofa-field">
          <label>Base Currency Code</label>
          <input [(ngModel)]="form.currencyCode" name="cCurr" />
        </div>
        <div class="ofa-field">
          <label>Currency Symbol</label>
          <input [(ngModel)]="form.currencySymbol" name="cSym" />
        </div>
      </div>

      <div class="ofa-form-section">2. Contact, Address &amp; Print Bank Account</div>
      <div class="ofa-form-grid">
        <div class="ofa-field"><label>Phone</label><input [(ngModel)]="form.phone" name="cPhone" /></div>
        <div class="ofa-field"><label>Email</label><input [(ngModel)]="form.email" name="cEmail" /></div>
        <div class="ofa-field"><label>City</label><input [(ngModel)]="form.city" name="cCity" /></div>
        <div class="ofa-field"><label>PIN Code</label><input [(ngModel)]="form.pinCode" name="cPin" /></div>
        <div class="ofa-field"><label>Address Line 1</label><input [(ngModel)]="form.addressLine1" name="cAddr1" /></div>
        <div class="ofa-field"><label>Address Line 2</label><input [(ngModel)]="form.addressLine2" name="cAddr2" /></div>
        <div class="ofa-field"><label>Invoice Bank Name</label><input [(ngModel)]="form.bankName" name="cBank" /></div>
        <div class="ofa-field"><label>Account Number</label><input [(ngModel)]="form.accountNumber" name="cAcc" /></div>
        <div class="ofa-field"><label>IFSC Code</label><input [(ngModel)]="form.ifscCode" name="cIfsc" /></div>
      </div>

      <div class="ofa-form-section">3. Default Invoice Terms, Malayalam / Bilingual Conditions &amp; Declaration</div>
      <div class="ofa-form-grid">
        <div class="ofa-field" style="grid-column:1/-1;">
          <label>Terms &amp; Conditions (English / Malayalam)</label>
          <textarea rows="3" [(ngModel)]="form.termsAndConditions" name="cTerms" placeholder="Goods once sold will not be taken back..."></textarea>
        </div>
        <div class="ofa-field" style="grid-column:1/-1;">
          <label>Statutory Invoice Declaration</label>
          <textarea rows="2" [(ngModel)]="form.declaration" name="cDecl" placeholder="We declare that this invoice shows the actual price of the goods described..."></textarea>
        </div>
      </div>
    </form>
  `
})
export class CompanyProfileComponent implements OnInit {
  private readonly api = inject(OfaApiService);
  readonly msg = signal('');
  form: any = {
    name: '', legalName: '', gstin: '', pan: '', fssaiNo: '', stateCode: '32',
    currencyCode: 'INR', currencySymbol: '₹', phone: '', email: '', city: '',
    pinCode: '', addressLine1: '', addressLine2: '', bankName: '', accountNumber: '',
    ifscCode: '', termsAndConditions: '', declaration: ''
  };

  ngOnInit(): void {
    this.api.getList<any>('organization/company').subscribe(res => {
      if (res.success && res.data) this.form = { ...this.form, ...(res.data as any) };
    });
  }

  save(): void {
    this.api.putSave('organization/company', this.form).subscribe(res => {
      this.msg.set(res.message || 'Company profile updated.');
      setTimeout(() => this.msg.set(''), 3500);
    });
  }
}
