import { Injectable, computed, signal } from '@angular/core';
import { AuthSession } from '../models/api-response.model';

const SESSION_STORAGE_KEY = 'ofa.auth.session.v1';

@Injectable({ providedIn: 'root' })
export class SessionStore {
  private readonly _session = signal<AuthSession | null>(this.loadInitialSession());
  private readonly channel = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('ofa.session') : null;

  readonly session = this._session.asReadonly();
  readonly isAuthenticated = computed(() => {
    const s = this._session();
    if (!s?.accessToken) return false;
    return new Date(s.accessTokenExpiresAtUtc).getTime() > Date.now();
  });
  readonly isSuperAdmin = computed(() => this._session()?.isSuperAdmin === true);
  readonly tenantKey = computed(() => this._session()?.tenantKey ?? '');

  constructor() {
    this.channel?.addEventListener('message', (event) => {
      if (event.data?.type === 'SESSION_UPDATED') {
        this._session.set(this.loadInitialSession());
      }
    });
  }

  setSession(session: AuthSession): void {
    localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
    this._session.set(session);
    this.channel?.postMessage({ type: 'SESSION_UPDATED' });
  }

  clear(): void {
    localStorage.removeItem(SESSION_STORAGE_KEY);
    this._session.set(null);
    this.channel?.postMessage({ type: 'SESSION_UPDATED' });
  }

  private loadInitialSession(): AuthSession | null {
    try {
      const raw = localStorage.getItem(SESSION_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as AuthSession) : null;
    } catch {
      return null;
    }
  }
}
