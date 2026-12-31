export interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
  errorCode?: string | null;
  validationErrors?: Record<string, string[]> | null;
}

export interface BranchSummary {
  id: number;
  code: string;
  name: string;
  isHeadOffice: boolean;
  stateCode: string;
}

export interface AuthSession {
  accessToken: string;
  accessTokenExpiresAtUtc: string;
  refreshToken: string;
  tenantKey: string;
  isSuperAdmin: boolean;
  userId: number;
  username: string;
  fullName: string;
  roleCode: string;
  defaultBranchId: number | null;
  defaultGodownId: number | null;
  accessibleBranches: BranchSummary[];
}

export interface TenantEntitlements {
  tenantKey: string;
  entitlementsVersion: number;
  modules: string[];
  features: string[];
  limits: Record<string, number>;
}

export interface ResolvedSetting {
  key: string;
  section: string;
  group: string;
  dataType: number;
  icon: string;
  label: string;
  labelMl: string;
  description: string;
  descriptionMl: string;
  value: unknown;
  resolvedFromScope: number | null;
  isOverridden: boolean;
  legacyPhpKey?: string | null;
  options?: string[] | null;
  allowedScopes: number[];
  min?: number | null;
  max?: number | null;
  requiredModule?: string | null;
  lockAfterFirstPosting?: boolean;
}

export interface SettingCatalogueItem {
  key: string;
  section: string;
  group: string;
  dataType: number;
  icon: string;
  label: string;
  labelMl: string;
  description: string;
  descriptionMl: string;
  defaultValue: unknown;
  allowedScopes: number[];
  options?: string[] | null;
  min?: number | null;
  max?: number | null;
  requiredModule?: string | null;
  legacyPhpKey?: string | null;
}

export interface TenantSettingPolicyItem {
  settingKey: string;
  isAllowed: boolean;
  initialValue: unknown;
}

export interface ResolvedSettingsResponse {
  settingsVersion: number;
  settings: ResolvedSetting[];
}
