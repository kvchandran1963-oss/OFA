import { Injectable, computed, effect, inject, signal } from '@angular/core';
import { SessionStore } from '../auth/session.store';
import { BranchSummary } from '../models/api-response.model';

const TAB_CONTEXT_KEY = 'ofa.tab.workContext.v1';

export interface WorkContextState {
  branchId: number | null;
  godownId: number | null;
  financialYearCode: string;
}

/**
 * Per-tab isolated workspace context using Signals + sessionStorage.
 * Switching branches updates reactive streams cleanly without window.location.reload().
 */
@Injectable({ providedIn: 'root' })
export class WorkContextStore {
  private readonly sessionStore = inject(SessionStore);
  private readonly _state = signal<WorkContextState>(this.loadTabState());

  readonly branchId = computed(() => this._state().branchId);
  readonly godownId = computed(() => this._state().godownId);
  readonly financialYearCode = computed(() => this._state().financialYearCode);
  readonly availableBranches = computed<BranchSummary[]>(() => this.sessionStore.session()?.accessibleBranches ?? []);
  readonly activeBranch = computed(() =>
    this.availableBranches().find(b => b.id === this._state().branchId) ?? this.availableBranches()[0] ?? null
  );

  constructor() {
    effect(() => {
      const session = this.sessionStore.session();
      if (!session) return;

      const current = this._state();
      if (current.branchId === null && session.defaultBranchId !== null) {
        this.switchBranch(session.defaultBranchId, session.defaultGodownId);
      }
    }, { allowSignalWrites: true });
  }

  switchBranch(branchId: number, godownId: number | null = null): void {
    const next: WorkContextState = {
      ...this._state(),
      branchId,
      godownId
    };
    sessionStorage.setItem(TAB_CONTEXT_KEY, JSON.stringify(next));
    this._state.set(next);
  }

  private loadTabState(): WorkContextState {
    try {
      const raw = sessionStorage.getItem(TAB_CONTEXT_KEY);
      if (raw) return JSON.parse(raw) as WorkContextState;
    } catch {
      // ignore storage errors
    }
    return { branchId: null, godownId: null, financialYearCode: '2026-27' };
  }
}
