import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MasterCacheStore } from '../../core/cache/master-cache.store';
import { WorkContextStore } from '../../core/context/work-context.store';
import { ExcelExchangeService } from '../../core/services/excel-exchange.service';
import { OfaApiService } from '../../core/services/ofa-api.service';
import { ExcelImportModalComponent } from '../../shared/ui/excel-import-modal.component';
import { PageHeaderComponent } from '../../shared/ui/page-header.component';

@Component({
  selector: 'ofa-accounts-master',
  standalone: true,
  imports: [CommonModule, FormsModule, PageHeaderComponent, ExcelImportModalComponent],
  template: `
    <ofa-page-header
      title="Chart of Accounts (Multi-Layer Groups &amp; Ledgers)"
      subtitle="Create unlimited sub-groups inheriting parent Nature, Trading/P&amp;L section &amp; Cash Flow category">
      <button type="button" class="ofa-btn ofa-btn-outline" (click)="showImportModal.set(true)">
        <i class="fa-solid fa-file-import"></i> Import Excel
      </button>
      <button type="button" class="ofa-btn ofa-btn-outline" (click)="excel.exportWholeDataset('accounts')">
        <i class="fa-solid fa-file-excel" style="color:#15803d;"></i> Export Excel (All)
      </button>
    </ofa-page-header>

    <ofa-excel-import-modal
      kind="accounts"
      [open]="showImportModal()"
      (closed)="showImportModal.set(false)"
      (imported)="onImported()">
    </ofa-excel-import-modal>

    <div class="split-2">
      <form class="ofa-card form-stack" (ngSubmit)="saveSubGroup()">
        <h3>+ Create Sub-Group</h3>
        <select [(ngModel)]="groupForm.parentGroupId" name="parentId" required>
          @for (g of groups(); track g['id']) {
            <option [ngValue]="g['id']">{{ indent(Number(g['depth'])) }}{{ g['name'] }}</option>
          }
        </select>
        <input [(ngModel)]="groupForm.code" name="gCode" placeholder="Sub-Group Code (e.g. NORTH_DEBTORS)" required />
        <input [(ngModel)]="groupForm.name" name="gName" placeholder="Sub-Group Name" required />
        <button type="submit" class="ofa-btn ofa-btn-primary">Create Sub-Group</button>
      </form>

      <form class="ofa-card form-stack" (ngSubmit)="saveLedger()">
        <h3>+ Create Ledger</h3>
        <select [(ngModel)]="form.ledgerGroupId" name="groupId" required>
          @for (g of groups(); track g['id']) {
            <option [ngValue]="g['id']">{{ indent(Number(g['depth'])) }}{{ g['name'] }}</option>
          }
        </select>
        <input [(ngModel)]="form.code" name="code" placeholder="Ledger Code" required />
        <input [(ngModel)]="form.name" name="name" placeholder="Ledger Name" required />
        <div class="row-2">
          <input [(ngModel)]="form.openingBalance" name="opening" type="number" step="0.01" placeholder="Opening Balance" />
          <select [(ngModel)]="form.openingBalanceType" name="type">
            <option value="Dr">Dr</option>
            <option value="Cr">Cr</option>
          </select>
        </div>
        <label class="chk"><input type="checkbox" [(ngModel)]="form.enableBillByBillAgeing" name="ageing" /> Bill-by-Bill Ageing</label>
        <button type="submit" class="ofa-btn ofa-btn-primary">Create Ledger</button>
      </form>
    </div>

    <div class="ofa-card">
      <table class="erp-table">
        <thead>
          <tr><th>Code</th><th>Ledger Name</th><th>Nature</th><th>Ageing</th><th>State</th></tr>
        </thead>
        <tbody>
          @for (l of cache.ledgers(); track l['id']) {
            <tr>
              <td>{{ l['code'] }}</td>
              <td><strong>{{ l['name'] }}</strong></td>
              <td>{{ l['groupNature'] }}</td>
              <td>{{ l['enableBillByBillAgeing'] ? 'Enabled' : 'No' }}</td>
              <td>{{ l['stateCode'] }}</td>
            </tr>
          }
        </tbody>
      </table>
    </div>
  `,
  styles: [`
    .split-2 { display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 1rem; margin-bottom: 1rem; }
    .form-stack { display: flex; flex-direction: column; gap: 0.6rem; }
    .row-2 { display: grid; grid-template-columns: 1fr 90px; gap: 0.5rem; }
    input, select { padding: 0.42rem 0.6rem; border: 1px solid var(--ofa-border); border-radius: var(--ofa-radius); }
    .chk { display: flex; align-items: center; gap: 0.4rem; font-size: 0.84rem; }
    .erp-table { width: 100%; border-collapse: collapse; }
    .erp-table th, .erp-table td { padding: var(--ofa-density-pad) 0.6rem; border-bottom: 1px solid var(--ofa-border); text-align: left; }
  `]
})
export class AccountsMasterComponent implements OnInit {
  readonly cache = inject(MasterCacheStore);
  private readonly api = inject(OfaApiService);
  readonly excel = inject(ExcelExchangeService);
  private readonly context = inject(WorkContextStore);
  readonly showImportModal = signal(false);
  readonly Number = Number;

  readonly groups = signal<Record<string, unknown>[]>([]);
  groupForm = { parentGroupId: 1, code: '', name: '' };
  form = { ledgerGroupId: 1, branchId: 1, code: '', name: '', openingBalance: 0, openingBalanceType: 'Dr', enableBillByBillAgeing: false, creditDays: 0, creditLimit: 0, gstin: '', stateCode: '32' };

  ngOnInit(): void {
    this.loadGroups();
  }

  loadGroups(): void {
    this.api.getLedgerGroups().subscribe(res => {
      if (res.success && res.data) {
        const list = res.data as Record<string, unknown>[];
        this.groups.set(list);
        if (list.length > 0) {
          this.form.ledgerGroupId = Number(list[0]['id']);
          this.groupForm.parentGroupId = Number(list[0]['id']);
        }
      }
    });
  }

  indent(depth: number): string {
    return depth > 0 ? `${'— '.repeat(depth)}` : '';
  }

  saveSubGroup(): void {
    this.api.createLedgerGroup(this.groupForm).subscribe(() => {
      this.groupForm.code = '';
      this.groupForm.name = '';
      this.loadGroups();
    });
  }

  async onImported(): Promise<void> {
    this.loadGroups();
    await this.cache.syncNow();
  }

  saveLedger(): void {
    this.form.branchId = this.context.branchId() ?? 1;
    this.api.upsertLedger(this.form).subscribe(async (res) => {
      if (res.success) {
        await this.cache.syncNow();
        this.form.code = '';
        this.form.name = '';
      }
    });
  }
}
