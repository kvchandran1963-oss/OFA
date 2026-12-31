import { CommonModule } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { catchError, forkJoin, of } from 'rxjs';
import { SessionStore } from '../../core/auth/session.store';
import { EntitlementsStore } from '../../core/entitlements/entitlements.store';
import { OfaApiService } from '../../core/services/ofa-api.service';
import { SettingsStore } from '../../core/settings/settings.store';

@Component({
  selector: 'ofa-login',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="login-page">
      <div class="login-shell">
        <section class="brand-panel">
          <div class="brand-badge">OFA ENTERPRISE SUITE v2.0</div>
          <h1>Accounting, Inventory, Production &amp; GST Compliance</h1>
          <p class="lead">
            Multi-tenant isolated architecture with real-time Trial Balance, P&amp;L, Balance Sheet,
            FEFO batch tracking, multi-branch rate scaling, and smart print &amp; barcode studio.
          </p>
          <ul class="highlights">
            <li><i class="fa-solid fa-database"></i> Isolated Tenant Databases with Zero-Lag Indexing</li>
            <li><i class="fa-solid fa-calculator"></i> Authoritative GST, Cess, CigCess &amp; SqFt Pipeline</li>
            <li><i class="fa-solid fa-barcode"></i> Code-128, EAN-13, Code-39, QR &amp; 2-Side Tags</li>
            <li><i class="fa-solid fa-sliders"></i> 4 Switchable ERP Styles (ABM4 / Tally / SaaS / Pro Grid)</li>
          </ul>
        </section>

        <form class="login-box" (ngSubmit)="submit()">
          <div class="login-head">
            <div class="logo-mark">OFA</div>
            <div>
              <h2>Sign In</h2>
              <p class="subtitle">Company workspace or SuperAdmin console</p>
            </div>
          </div>

          @if (error()) {
            <div class="error-banner"><i class="fa-solid fa-circle-exclamation"></i> {{ error() }}</div>
          }

          <div class="ofa-field">
            <label class="ofa-field-req">Tenant / Company Key</label>
            <input type="text" [(ngModel)]="tenantKey" name="tenantKey" placeholder="e.g. abm_retail or superadmin" required />
          </div>

          <div class="ofa-field">
            <label class="ofa-field-req">Username</label>
            <input type="text" [(ngModel)]="username" name="username" placeholder="Enter username" required />
          </div>

          <div class="ofa-field">
            <label class="ofa-field-req">Password</label>
            <input type="password" [(ngModel)]="password" name="password" placeholder="Enter password" required />
          </div>

          <button type="submit" class="ofa-btn ofa-btn-primary submit-btn" [disabled]="loading()">
            <i class="fa-solid fa-right-to-bracket"></i>
            {{ loading() ? 'Authenticating...' : 'Sign In to Workspace' }}
          </button>

          <div class="quick-hint">
            <span>Quick Fill:</span>
            <button type="button" class="hint-chip" (click)="fillDemo('superadmin', 'superadmin', 'ChangeMe@123')">SuperAdmin</button>
            <button type="button" class="hint-chip" (click)="fillDemo('abm_retail', 'admin', 'Admin@123')">ABM Retail</button>
          </div>
        </form>
      </div>
    </div>
  `,
  styles: [`
    .login-page {
      min-height: 100vh;
      display: grid;
      place-items: center;
      padding: 1.5rem;
      background: radial-gradient(circle at top left, #0369a1 0%, #0f172a 55%, #020617 100%);
    }
    .login-shell {
      width: 100%;
      max-width: 920px;
      display: grid;
      grid-template-columns: 1.1fr 0.9fr;
      background: #ffffff;
      border-radius: 16px;
      overflow: hidden;
      box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.5);
    }
    @media (max-width: 820px) {
      .login-shell { grid-template-columns: 1fr; }
      .brand-panel { display: none; }
    }
    .brand-panel {
      background: linear-gradient(155deg, #0f172a 0%, #1e293b 65%, #0c4a6e 100%);
      color: #f8fafc;
      padding: 2.5rem;
      display: flex;
      flex-direction: column;
      justify-content: center;
      gap: 1.1rem;
    }
    .brand-badge {
      align-self: flex-start;
      background: rgba(56, 189, 248, 0.16);
      color: #7dd3fc;
      border: 1px solid rgba(56, 189, 248, 0.35);
      padding: 0.25rem 0.65rem;
      border-radius: 999px;
      font-size: 0.72rem;
      font-weight: 700;
      letter-spacing: 0.06em;
    }
    .brand-panel h1 { margin: 0; font-size: 1.6rem; line-height: 1.25; }
    .lead { margin: 0; color: #cbd5e1; font-size: 0.9rem; line-height: 1.55; }
    .highlights { list-style: none; padding: 0; margin: 0.5rem 0 0; display: flex; flex-direction: column; gap: 0.65rem; font-size: 0.85rem; color: #e2e8f0; }
    .highlights li { display: flex; align-items: center; gap: 0.65rem; }
    .highlights i { color: #38bdf8; width: 1rem; text-align: center; }
    .login-box { padding: 2.5rem 2.25rem; display: flex; flex-direction: column; gap: 1rem; justify-content: center; }
    .login-head { display: flex; align-items: center; gap: 0.85rem; margin-bottom: 0.25rem; }
    .logo-mark {
      width: 44px;
      height: 44px;
      border-radius: 10px;
      background: #0284c7;
      color: #fff;
      font-weight: 800;
      display: grid;
      place-items: center;
      font-size: 1rem;
      letter-spacing: 0.04em;
    }
    .login-head h2 { margin: 0; font-size: 1.35rem; color: #0f172a; }
    .subtitle { margin: 0.1rem 0 0; color: #64748b; font-size: 0.84rem; }
    .submit-btn { padding: 0.68rem; font-size: 0.92rem; margin-top: 0.25rem; }
    .error-banner { background: #fef2f2; color: #b91c1c; border: 1px solid #fecaca; padding: 0.6rem 0.75rem; border-radius: 8px; font-size: 0.84rem; display: flex; align-items: center; gap: 0.45rem; }
    .quick-hint { display: flex; align-items: center; gap: 0.45rem; font-size: 0.78rem; color: #64748b; padding-top: 0.5rem; border-top: 1px solid #e2e8f0; }
    .hint-chip { background: #f1f5f9; border: 1px solid #cbd5e1; color: #334155; padding: 0.2rem 0.55rem; border-radius: 6px; font-size: 0.75rem; cursor: pointer; font-weight: 600; }
    .hint-chip:hover { background: #e0f2fe; border-color: #0284c7; color: #0369a1; }
  `]
})
export class LoginComponent {
  private readonly api = inject(OfaApiService);
  private readonly session = inject(SessionStore);
  private readonly entitlements = inject(EntitlementsStore);
  private readonly settings = inject(SettingsStore);
  private readonly router = inject(Router);

  tenantKey = 'superadmin';
  username = 'superadmin';
  password = '';
  readonly loading = signal(false);
  readonly error = signal('');

  fillDemo(key: string, user: string, pass: string): void {
    this.tenantKey = key;
    this.username = user;
    this.password = pass;
  }

  submit(): void {
    this.loading.set(true);
    this.error.set('');

    this.api.login({ tenantKey: this.tenantKey, username: this.username, password: this.password }).subscribe({
      next: (res) => {
        this.loading.set(false);
        if (!res.success || !res.data) {
          this.error.set(res.message || 'Sign in failed.');
          return;
        }
        this.entitlements.clear();
        this.settings.clear();
        this.session.setSession(res.data);
        if (res.data.isSuperAdmin) {
          void this.router.navigate(['/sa/tenants']);
          return;
        }
        forkJoin({
          ent: this.api.getEntitlements().pipe(catchError(() => of(null))),
          set: this.api.getSettings(res.data.defaultBranchId).pipe(catchError(() => of(null)))
        }).subscribe(({ ent, set }) => {
          if (ent?.success && ent.data) this.entitlements.setEntitlements(ent.data);
          if (set?.success && set.data) this.settings.hydrate(set.data);
          void this.router.navigate(['/dashboard']);
        });
      },
      error: (err) => {
        this.loading.set(false);
        this.error.set(err?.error?.message ?? 'Unable to sign in. Verify API connection.');
      }
    });
  }
}
