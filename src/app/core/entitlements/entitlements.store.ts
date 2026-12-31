import { Injectable, computed, signal } from '@angular/core';
import { TenantEntitlements } from '../models/api-response.model';

@Injectable({ providedIn: 'root' })
export class EntitlementsStore {
  private readonly _entitlements = signal<TenantEntitlements | null>(null);

  readonly entitlements = this._entitlements.asReadonly();
  readonly version = computed(() => this._entitlements()?.entitlementsVersion ?? 0);

  setEntitlements(value: TenantEntitlements): void {
    this._entitlements.set(value);
  }

  hasModule(moduleKey: string): boolean {
    const current = this._entitlements();
    if (!current) return true; // unlocked until entitlements hydrate or for SuperAdmin
    return current.modules.includes(moduleKey);
  }

  hasFeature(featureKey: string): boolean {
    const current = this._entitlements();
    if (!current) return true;
    return current.features.includes(featureKey);
  }

  clear(): void {
    this._entitlements.set(null);
  }
}
