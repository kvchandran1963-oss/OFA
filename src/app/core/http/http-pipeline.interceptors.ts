import { HttpErrorResponse, HttpInterceptorFn, HttpResponse } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, finalize, Observable, shareReplay, tap, throwError } from 'rxjs';
import { SessionStore } from '../auth/session.store';
import { MasterCacheStore } from '../cache/master-cache.store';
import { WorkContextStore } from '../context/work-context.store';
import { EntitlementsStore } from '../entitlements/entitlements.store';
import { SettingsStore } from '../settings/settings.store';

const inflightGets = new Map<string, Observable<unknown>>();

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const sessionStore = inject(SessionStore);
  const contextStore = inject(WorkContextStore);
  const session = sessionStore.session();

  if (!session) return next(req);

  const headers: Record<string, string> = {
    Authorization: `Bearer ${session.accessToken}`,
    'X-Tenant-Key': session.tenantKey
  };
  const branchId = contextStore.branchId();
  const godownId = contextStore.godownId();
  if (branchId !== null) headers['X-Branch-Id'] = String(branchId);
  if (godownId !== null) headers['X-Godown-Id'] = String(godownId);

  return next(req.clone({ setHeaders: headers }));
};

export const inflightGetInterceptor: HttpInterceptorFn = (req, next) => {
  if (req.method !== 'GET') return next(req);

  const key = req.urlWithParams;
  const existing = inflightGets.get(key);
  if (existing) return existing as Observable<never>;

  const shared$ = next(req).pipe(
    finalize(() => inflightGets.delete(key)),
    shareReplay(1)
  );
  inflightGets.set(key, shared$);
  return shared$;
};

export const versionSyncInterceptor: HttpInterceptorFn = (req, next) => {
  const entitlements = inject(EntitlementsStore);
  const settings = inject(SettingsStore);
  const masterCache = inject(MasterCacheStore);

  return next(req).pipe(
    tap((event) => {
      if (event instanceof HttpResponse) {
        const entVer = Number(event.headers.get('X-Entitlements-Version'));
        const setVer = Number(event.headers.get('X-Settings-Version'));
        const mstVer = Number(event.headers.get('X-Masters-Version'));
        if (entVer > 0 && entitlements.version() > 0 && entVer !== entitlements.version()) {
          console.info(`Entitlements version updated: ${entitlements.version()} -> ${entVer}`);
        }
        if (setVer > 0 && settings.version() > 0 && setVer !== settings.version()) {
          console.info(`Settings version updated: ${settings.version()} -> ${setVer}`);
        }
        if (mstVer > 0) {
          masterCache.noteServerMastersVersion(mstVer);
        }
      }
    })
  );
};

export const httpErrorInterceptor: HttpInterceptorFn = (req, next) => {
  const sessionStore = inject(SessionStore);
  const router = inject(Router);

  return next(req).pipe(
    catchError((err: HttpErrorResponse) => {
      console.error(`[HTTP ${err.status}] ${req.method} ${req.urlWithParams}`, typeof err.error === 'string' ? err.error : JSON.stringify(err.error));
      if (err.status === 401 && !req.url.includes('/auth/login')) {
        sessionStore.clear();
        void router.navigate(['/auth/login']);
      }
      return throwError(() => err);
    })
  );
};
