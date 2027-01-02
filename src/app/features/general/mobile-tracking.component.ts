import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { OfaApiService } from '../../core/services/ofa-api.service';
import { PageHeaderComponent } from '../../shared/ui/page-header.component';

@Component({
  selector: 'ofa-mobile-tracking',
  standalone: true,
  imports: [CommonModule, FormsModule, PageHeaderComponent],
  template: `
    <ofa-page-header
      breadcrumb="Company > Mobile Field Sales"
      title="Mobile GPS Travel Route &amp; EOD Reconciliation"
      subtitle="Track salesman travel coordinates, shop visits, bills created, and end-of-day cash/UPI collection per device">
      <button type="button" class="ofa-btn ofa-btn-primary" (click)="loadAll()">
        <i class="fa-solid fa-rotate"></i> Refresh
      </button>
    </ofa-page-header>

    <div class="ofa-card" style="margin-bottom:1rem;">
      <div style="display:flex;gap:0.75rem;flex-wrap:wrap;align-items:end;margin-bottom:0.9rem;">
        <div class="ofa-field">
          <label>Date</label>
          <input type="date" [(ngModel)]="filterDate" (ngModelChange)="loadAll()" />
        </div>
        <div class="ofa-field">
          <label>Mobile Device (EOD Summary)</label>
          <select [(ngModel)]="selectedDeviceId" (ngModelChange)="loadEod()">
            <option value="">Select Device...</option>
            @for (d of devices(); track d['id']) {
              <option [value]="d['deviceNumber']">{{ d['name'] }} ({{ d['deviceNumber'] }})</option>
            }
          </select>
        </div>
      </div>

      @if (eodSummary()) {
        <div class="kpi-row">
          <div class="kpi-box"><span>Bills</span><strong>{{ eodSummary()!.billCount }}</strong></div>
          <div class="kpi-box"><span>Returns</span><strong>{{ eodSummary()!.returnCount }}</strong></div>
          <div class="kpi-box"><span>Total Sales</span><strong>₹{{ eodSummary()!.totalSales | number:'1.2-2' }}</strong></div>
          <div class="kpi-box"><span>Cash</span><strong>₹{{ eodSummary()!.cashCollected | number:'1.2-2' }}</strong></div>
          <div class="kpi-box"><span>Bank / UPI</span><strong>₹{{ eodSummary()!.bankCollected | number:'1.2-2' }}</strong></div>
          <div class="kpi-box"><span>Credit</span><strong>₹{{ eodSummary()!.creditTotal | number:'1.2-2' }}</strong></div>
        </div>
      }

      <div style="overflow-x:auto;">
        <table class="erp-table">
          <thead>
            <tr><th>Time (UTC)</th><th>Device</th><th>User ID</th><th>Activity</th><th>Ref #</th><th>Notes</th><th>Coordinates</th><th>Map</th></tr>
          </thead>
          <tbody>
            @for (l of logs(); track l['id']) {
              <tr>
                <td>{{ l['capturedAtUtc'] | date:'shortTime' }}</td>
                <td><code>{{ l['deviceNumber'] }}</code></td>
                <td>#{{ l['userId'] }}</td>
                <td><span class="ofa-badge">{{ l['activityType'] }}</span></td>
                <td><code>{{ l['referenceNumber'] || '-' }}</code></td>
                <td>{{ l['notes'] || '-' }}</td>
                <td>{{ l['latitude'] | number:'1.5-5' }}, {{ l['longitude'] | number:'1.5-5' }}</td>
                <td>
                  <a [href]="'https://www.google.com/maps?q=' + l['latitude'] + ',' + l['longitude']" target="_blank" class="ofa-btn ofa-btn-outline" style="padding:0.2rem 0.5rem;font-size:0.75rem;">
                    <i class="fa-solid fa-location-dot"></i> Map
                  </a>
                </td>
              </tr>
            } @empty {
              <tr><td colspan="8" style="text-align:center;padding:1.8rem;color:var(--ofa-muted);">No mobile GPS pings or bills recorded for {{ filterDate }}.</td></tr>
            }
          </tbody>
        </table>
      </div>
    </div>
  `,
  styles: [`
    .kpi-row { display: grid; grid-template-columns: repeat(auto-fit, minmax(130px, 1fr)); gap: 0.65rem; margin-bottom: 1rem; }
    .kpi-box { border: 1px solid var(--ofa-border); border-radius: 8px; padding: 0.6rem 0.8rem; background: #f8fafc; display: flex; flex-direction: column; gap: 0.2rem; }
    .kpi-box span { font-size: 0.72rem; color: var(--ofa-muted); }
    .kpi-box strong { font-size: 1rem; color: var(--ofa-primary); }
  `]
})
export class MobileTrackingComponent implements OnInit {
  private readonly api = inject(OfaApiService);

  filterDate = new Date().toISOString().slice(0, 10);
  selectedDeviceId = '';

  readonly devices = signal<Record<string, any>[]>([]);
  readonly logs = signal<Record<string, any>[]>([]);
  readonly eodSummary = signal<any | null>(null);

  ngOnInit(): void {
    this.api.getList('general-masters/pos-devices').subscribe(r => {
      if (r.success && r.data) {
        this.devices.set(r.data);
        if (r.data.length > 0 && !this.selectedDeviceId) {
          this.selectedDeviceId = String(r.data[0]['deviceNumber'] ?? '');
          this.loadEod();
        }
      }
    });
    this.loadAll();
  }

  loadAll(): void {
    this.api.getList(`mobile/location-history?date=${this.filterDate}`).subscribe(r => {
      if (r.success && r.data) this.logs.set(r.data);
    });
    this.loadEod();
  }

  loadEod(): void {
    if (!this.selectedDeviceId) { this.eodSummary.set(null); return; }
    this.api.getList(`mobile/eod-summary?deviceId=${encodeURIComponent(this.selectedDeviceId)}&date=${this.filterDate}`).subscribe(r => {
      if (r.success && r.data) this.eodSummary.set(r.data);
    });
  }
}
