import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { WorkContextStore } from '../../core/context/work-context.store';
import { OfaApiService } from '../../core/services/ofa-api.service';
import { PageHeaderComponent } from '../../shared/ui/page-header.component';

@Component({
  selector: 'ofa-approval-settings',
  standalone: true,
  imports: [CommonModule, FormsModule, PageHeaderComponent],
  template: `
    <ofa-page-header
      title="Approval Settings & Pending Queue"
      subtitle="Enable or disable approval per transaction type & branch (turn OFF for direct posting)">
    </ofa-page-header>

    <form class="ofa-card form-grid" (ngSubmit)="saveRule()">
      <select [(ngModel)]="form.transactionKind" name="kind">
        <option [ngValue]="1">Sales</option>
        <option [ngValue]="4">Sales Order</option>
        <option [ngValue]="6">Purchase</option>
        <option [ngValue]="9">Payment Voucher</option>
        <option [ngValue]="10">Receipt Voucher</option>
        <option [ngValue]="11">Journal Voucher</option>
        <option [ngValue]="17">Production Entry</option>
      </select>
      <label class="chk"><input type="checkbox" [(ngModel)]="form.isApprovalRequired" name="req" /> Approval Required</label>
      <input [(ngModel)]="form.autoApproveBelowAmount" name="amt" type="number" placeholder="Auto-Approve Below ₹ (0 = always)" />
      <input [(ngModel)]="form.requiredLevels" name="lvl" type="number" min="1" max="3" placeholder="Levels" />
      <label class="chk"><input type="checkbox" [(ngModel)]="form.requireManagerPin" name="pin" /> Require Manager PIN</label>
      <button type="submit" class="ofa-btn ofa-btn-primary">Save Approval Rule</button>
    </form>

    <div class="ofa-card section-gap">
      <h3>Configured Rules</h3>
      <table class="erp-table">
        <thead>
          <tr><th>Tx Kind</th><th>Required?</th><th>Auto-Approve Below</th><th>Levels</th><th>Manager PIN</th></tr>
        </thead>
        <tbody>
          @for (r of rules(); track r['id']) {
            <tr>
              <td>{{ r['transactionKind'] }}</td>
              <td>{{ r['isApprovalRequired'] ? 'Yes (Approval Needed)' : 'No (Auto Post)' }}</td>
              <td>{{ r['autoApproveBelowAmount'] }}</td>
              <td>{{ r['requiredLevels'] }}</td>
              <td>{{ r['requireManagerPin'] ? 'Yes' : 'No' }}</td>
            </tr>
          }
        </tbody>
      </table>
    </div>

    <div class="ofa-card">
      <h3>Pending Approvals</h3>
      <table class="erp-table">
        <thead>
          <tr><th>Doc #</th><th>Branch</th><th>Amount</th><th>Status</th><th>Action</th></tr>
        </thead>
        <tbody>
          @for (p of pending(); track p['id']) {
            <tr>
              <td><strong>{{ p['documentNumber'] }}</strong></td>
              <td>{{ p['branchId'] }}</td>
              <td>{{ p['documentAmount'] }}</td>
              <td>Pending</td>
              <td class="actions">
                <button type="button" class="ofa-btn ofa-btn-primary" (click)="decide(Number(p['id']), true)">Approve</button>
                <button type="button" class="ofa-btn ofa-btn-outline" (click)="decide(Number(p['id']), false)">Reject</button>
              </td>
            </tr>
          }
        </tbody>
      </table>
    </div>
  `,
  styles: [`
    .form-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(175px, 1fr)); gap: 0.65rem; margin-bottom: 1rem; align-items: center; }
    input, select { padding: 0.42rem 0.6rem; border: 1px solid var(--ofa-border); border-radius: var(--ofa-radius); }
    .chk { display: flex; align-items: center; gap: 0.4rem; font-size: 0.84rem; }
    .section-gap { margin-bottom: 1rem; }
    .erp-table { width: 100%; border-collapse: collapse; }
    .erp-table th, .erp-table td { padding: var(--ofa-density-pad) 0.6rem; border-bottom: 1px solid var(--ofa-border); text-align: left; }
    .actions { display: flex; gap: 0.4rem; }
  `]
})
export class ApprovalSettingsComponent implements OnInit {
  private readonly api = inject(OfaApiService);
  private readonly context = inject(WorkContextStore);
  readonly Number = Number;

  readonly rules = signal<Record<string, unknown>[]>([]);
  readonly pending = signal<Record<string, unknown>[]>([]);

  form = { branchId: null as number | null, transactionKind: 1, isApprovalRequired: true, requiredLevels: 1, autoApproveBelowAmount: 0, approverRoleId: null, requireManagerPin: false, isActive: true };

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.api.getApprovalRules().subscribe(res => {
      if (res.success && res.data) this.rules.set(res.data as Record<string, unknown>[]);
    });
    this.api.getPendingApprovals().subscribe(res => {
      if (res.success && res.data) this.pending.set(res.data as Record<string, unknown>[]);
    });
  }

  saveRule(): void {
    this.form.branchId = this.context.branchId();
    this.api.upsertApprovalRule(this.form).subscribe(() => this.load());
  }

  decide(id: number, approve: boolean): void {
    this.api.decideApproval({ approvalRecordId: id, approve, remarks: '' }).subscribe(() => this.load());
  }
}
