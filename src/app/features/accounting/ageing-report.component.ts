import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { OfaApiService } from '../../core/services/ofa-api.service';
import { PageHeaderComponent } from '../../shared/ui/page-header.component';

@Component({
  selector: 'ofa-ageing-report',
  standalone: true,
  imports: [CommonModule, FormsModule, PageHeaderComponent],
  template: `
    <ofa-page-header
      title="Bill-by-Bill Ageing Report"
      subtitle="Track pending Receivables & Payables, due dates, and overdue days">
      <label class="chk"><input type="checkbox" [(ngModel)]="pendingOnly" (ngModelChange)="load()" /> Pending Only</label>
    </ofa-page-header>

    <div class="ofa-card">
      <table class="erp-table">
        <thead>
          <tr>
            <th>Bill #</th><th>Type</th><th>Party Ledger</th><th>Bill Date</th><th>Due Date</th>
            <th class="num">Bill Amt</th><th class="num">Settled</th><th class="num">Pending</th><th class="num">Overdue Days</th>
          </tr>
        </thead>
        <tbody>
          @for (row of rows(); track row['id']) {
            <tr>
              <td><strong>{{ row['billNumber'] }}</strong></td>
              <td>{{ row['ageingType'] }}</td>
              <td>{{ row['partyName'] }}</td>
              <td>{{ row['billDate'] }}</td>
              <td>{{ row['dueDate'] }}</td>
              <td class="num">{{ row['billAmount'] }}</td>
              <td class="num">{{ row['settledAmount'] }}</td>
              <td class="num"><strong>{{ row['pendingAmount'] }}</strong></td>
              <td class="num">{{ row['daysOverdue'] }}</td>
            </tr>
          } @empty {
            <tr><td colspan="9" class="empty">No ageing bills found.</td></tr>
          }
        </tbody>
      </table>
    </div>
  `,
  styles: [`
    .chk { display: flex; align-items: center; gap: 0.4rem; }
    .erp-table { width: 100%; border-collapse: collapse; }
    .erp-table th, .erp-table td { padding: var(--ofa-density-pad) 0.6rem; border-bottom: 1px solid var(--ofa-border); text-align: left; }
    .erp-table th.num, .erp-table td.num { text-align: right; }
    .empty { text-align: center; padding: 1.5rem; color: var(--ofa-muted); }
  `]
})
export class AgeingReportComponent implements OnInit {
  private readonly api = inject(OfaApiService);
  readonly rows = signal<Record<string, unknown>[]>([]);
  pendingOnly = true;

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.api.getAgeing(this.pendingOnly).subscribe(res => {
      if (res.success && res.data) this.rows.set(res.data as Record<string, unknown>[]);
    });
  }
}
