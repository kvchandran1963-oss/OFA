import { inject } from '@angular/core';
import { CanActivateChildFn, CanMatchFn, Router } from '@angular/router';
import { EntitlementsStore } from '../entitlements/entitlements.store';
import { SettingsStore } from '../settings/settings.store';
import { SessionStore } from './session.store';

export const authMatchGuard: CanMatchFn = () => {
  const session = inject(SessionStore);
  const router = inject(Router);
  return session.isAuthenticated() ? true : router.createUrlTree(['/auth/login']);
};

export const authChildGuard: CanActivateChildFn = () => {
  const session = inject(SessionStore);
  const router = inject(Router);
  return session.isAuthenticated() ? true : router.createUrlTree(['/auth/login']);
};

export const superAdminGuard: CanMatchFn = () => {
  const session = inject(SessionStore);
  const router = inject(Router);
  return session.isAuthenticated() && session.isSuperAdmin()
    ? true
    : router.createUrlTree(['/']);
};

export const featureGuard: CanActivateChildFn = (route) => {
  const entitlements = inject(EntitlementsStore);
  const settings = inject(SettingsStore);
  const router = inject(Router);
  const requiredModule = route.data?.['module'] as string | undefined;
  const requiredFeature = route.data?.['feature'] as string | undefined;
  const requiredSetting = route.data?.['settingKey'] as string | undefined;
  const settingFallback = (route.data?.['defaultSetting'] as boolean | undefined) ?? false;

  if (requiredModule && !entitlements.hasModule(requiredModule)) {
    return router.createUrlTree(['/not-entitled']);
  }
  if (requiredFeature && !entitlements.hasFeature(requiredFeature)) {
    return router.createUrlTree(['/not-entitled']);
  }
  if (requiredSetting && settings.hydrated() && !settings.getBool(requiredSetting, settingFallback)) {
    return router.createUrlTree(['/not-entitled']);
  }
  return true;
};
