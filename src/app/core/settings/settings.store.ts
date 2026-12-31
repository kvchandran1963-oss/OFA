import { Injectable, computed, signal } from '@angular/core';
import { ResolvedSetting, ResolvedSettingsResponse } from '../models/api-response.model';

@Injectable({ providedIn: 'root' })
export class SettingsStore {
  private readonly _version = signal<number>(0);
  private readonly _hydrated = signal<boolean>(false);
  private readonly _settings = signal<ResolvedSetting[]>([]);

  readonly version = this._version.asReadonly();
  readonly hydrated = this._hydrated.asReadonly();
  readonly settings = this._settings.asReadonly();
  readonly byKey = computed(() => {
    const map = new Map<string, ResolvedSetting>();
    for (const s of this._settings()) map.set(s.key, s);
    return map;
  });

  hydrate(response: ResolvedSettingsResponse): void {
    this._version.set(response.settingsVersion);
    this._settings.set(response.settings);
    this._hydrated.set(true);
  }

  hasSetting(key: string): boolean {
    return this.byKey().has(key);
  }

  getBool(key: string, fallback = false): boolean {
    const found = this.byKey().get(key);
    if (found && typeof found.value === 'boolean') return found.value;
    // After tenant settings hydrate, any omitted/disallowed key behaves as disabled (false).
    return this._hydrated() ? false : fallback;
  }

  getString(key: string, fallback = ''): string {
    const found = this.byKey().get(key);
    return typeof found?.value === 'string' ? found.value : fallback;
  }

  getNumber(key: string, fallback = 0): number {
    const found = this.byKey().get(key);
    return typeof found?.value === 'number' ? found.value : fallback;
  }

  clear(): void {
    this._version.set(0);
    this._settings.set([]);
    this._hydrated.set(false);
  }
}
