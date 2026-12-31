import { CommonModule } from '@angular/common';
import { Component, Input } from '@angular/core';
import { PageHeaderComponent } from '../../shared/ui/page-header.component';

@Component({
  selector: 'ofa-module-workspace',
  standalone: true,
  imports: [CommonModule, PageHeaderComponent],
  template: `
    <ofa-page-header [title]="sectionTitle" [subtitle]="legacyRef"></ofa-page-header>
    <div class="ofa-card">
      <p>
        This module workspace is wired into the OFA Angular 18 shell, entitlement guard, and branch work context.
        Legacy PHP screens mapped in <code>docs/02-PHP-TO-OFA-MIGRATION-MAP.md</code> will mount here incrementally.
      </p>
    </div>
  `
})
export class ModuleWorkspaceComponent {
  @Input() sectionTitle = 'Module Workspace';
  @Input() legacyRef = '';
}
