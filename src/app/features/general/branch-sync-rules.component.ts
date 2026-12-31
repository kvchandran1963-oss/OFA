import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { OfaApiService } from '../../core/services/ofa-api.service';
import { OfaDataTableComponent, TableColumn } from '../../shared/ui/ofa-data-table.component';
import { PageHeaderComponent } from '../../shared/ui/page-header.component';

@Component({
  selector: 'ofa-branch-sync-rules',
  standalone: true,
  imports: [CommonModule, PageHeaderComponent, OfaDataTableComponent],
  template: `
    <ofa-page-header
      title="Multi-Branch Auto-Sync Rules"
      subtitle="Propagate entries across branches with item/category filters and rate percentage scaling (e.g. 70%)">
    </ofa-page-header>

    <ofa-data-table [columns]="columns" [rows]="rules()"></ofa-data-table>
  `
})
export class BranchSyncRulesComponent implements OnInit {
  private readonly api = inject(OfaApiService);
  readonly rules = signal<Record<string, unknown>[]>([]);
  readonly columns: TableColumn<Record<string, unknown>>[] = [
    { key: 'name', label: 'Rule Name' },
    { key: 'sourceBranchId', label: 'Source Branch' },
    { key: 'targetBranchId', label: 'Target Branch' },
    { key: 'ratePercent', label: 'Rate %', align: 'right' },
    { key: 'isActive', label: 'Active' }
  ];

  ngOnInit(): void {
    this.api.getBranchSyncRules().subscribe(res => {
      if (res.success && res.data) this.rules.set(res.data as Record<string, unknown>[]);
    });
  }
}
