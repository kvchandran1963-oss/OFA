import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { OfaApiService } from '../../core/services/ofa-api.service';
import { PageHeaderComponent } from '../../shared/ui/page-header.component';

const ACTIONS = ['view', 'create', 'edit', 'delete', 'approve', 'print', 'configure_keys', 'generate_irn'] as const;

@Component({
  selector: 'ofa-menu-permissions',
  standalone: true,
  imports: [CommonModule, FormsModule, PageHeaderComponent],
  template: `
    <ofa-page-header
      title="Menu & Action Permissions"
      subtitle="Granular View, Create, Edit, Delete, Approve, and Print access per user">
      <button type="button" class="ofa-btn ofa-btn-primary" (click)="save()">Save Permissions</button>
    </ofa-page-header>

    <div class="ofa-card user-picker">
      <label>Select User:</label>
      <select [ngModel]="selectedUserId()" (ngModelChange)="onUserChange($event)">
        @for (u of users(); track u['id']) {
          <option [ngValue]="u['id']">{{ u['fullName'] }} ({{ u['username'] }} - {{ u['roleName'] }})</option>
        }
      </select>
    </div>

    <div class="ofa-card">
      <table class="erp-table">
        <thead>
          <tr>
            <th>Module</th>
            <th>Menu</th>
            @for (a of actions; track a) {
              <th class="center">{{ a | titlecase }}</th>
            }
          </tr>
        </thead>
        <tbody>
          @for (m of menus(); track m['key']) {
            <tr>
              <td>{{ m['moduleName'] }}</td>
              <td><strong>{{ m['title'] }}</strong></td>
              @for (a of actions; track a) {
                <td class="center">
                  <input type="checkbox" [checked]="isGranted(String(m['key']), a)" (change)="toggle(String(m['key']), a, $event)" />
                </td>
              }
            </tr>
          }
        </tbody>
      </table>
    </div>
  `,
  styles: [`
    .user-picker { display: flex; align-items: center; gap: 0.75rem; margin-bottom: 1rem; }
    .user-picker select { padding: 0.45rem 0.7rem; border: 1px solid var(--ofa-border); border-radius: var(--ofa-radius); min-width: 260px; }
    .erp-table { width: 100%; border-collapse: collapse; }
    .erp-table th, .erp-table td { padding: var(--ofa-density-pad) 0.6rem; border-bottom: 1px solid var(--ofa-border); }
    .center { text-align: center; }
  `]
})
export class MenuPermissionsComponent implements OnInit {
  private readonly api = inject(OfaApiService);
  readonly actions = ACTIONS;
  readonly String = String;

  readonly users = signal<Record<string, unknown>[]>([]);
  readonly menus = signal<Record<string, unknown>[]>([]);
  readonly selectedUserId = signal<number>(0);
  private readonly grants = signal<Set<string>>(new Set());

  ngOnInit(): void {
    this.api.getMenuCatalog().subscribe(res => {
      if (res.success && res.data) this.menus.set(res.data as Record<string, unknown>[]);
    });
    this.api.getUsers().subscribe(res => {
      if (res.success && res.data && res.data.length > 0) {
        const list = res.data as Record<string, unknown>[];
        this.users.set(list);
        this.onUserChange(Number(list[0]['id']));
      }
    });
  }

  onUserChange(userId: number): void {
    this.selectedUserId.set(userId);
    this.api.getUserPermissions(userId).subscribe(res => {
      const next = new Set<string>();
      if (res.success && res.data) {
        for (const p of res.data as { menuKey: string; actionKey: string; isGranted: boolean }[]) {
          if (p.isGranted) next.add(`${p.menuKey}::${p.actionKey}`);
        }
      }
      this.grants.set(next);
    });
  }

  isGranted(menuKey: string, actionKey: string): boolean {
    return this.grants().has(`${menuKey}::${actionKey}`);
  }

  toggle(menuKey: string, actionKey: string, ev: Event): void {
    const checked = (ev.target as HTMLInputElement).checked;
    const next = new Set(this.grants());
    const key = `${menuKey}::${actionKey}`;
    if (checked) next.add(key);
    else next.delete(key);
    this.grants.set(next);
  }

  save(): void {
    const permissions = Array.from(this.grants()).map(entry => {
      const [menuKey, actionKey] = entry.split('::');
      return { menuKey, actionKey, isGranted: true };
    });
    this.api.saveUserPermissions({ userId: this.selectedUserId(), permissions }).subscribe();
  }
}
