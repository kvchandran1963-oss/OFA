import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ApiResponse } from '../models/api-response.model';

export type MasterEntityName =
  | 'items' | 'customers' | 'suppliers' | 'ledgers' | 'units' | 'categories' | 'taxes'
  | 'colours' | 'sizes' | 'designs' | 'brands' | 'hsnCodes';

export interface MasterEntityManifestItem {
  entityName: MasterEntityName;
  currentVersion: number;
  activeCount: number;
  isSafeToCacheFull: boolean;
  cacheThreshold: number;
}

export interface MasterManifestResponse {
  globalMastersVersion: number;
  entities: MasterEntityManifestItem[];
}

export interface MasterDeltaResponse<T = Record<string, unknown>> {
  entityName: MasterEntityName;
  fromVersion: number;
  currentVersion: number;
  requiresFullReload: boolean;
  upserted: T[];
  deletedIds: number[];
}

interface EntityCacheBucket {
  version: number;
  remoteOnly: boolean;
  totalCount: number;
  records: Record<string, unknown>[];
}

const IDB_NAME = 'ofa_master_cache_db';
const IDB_STORE = 'master_buckets';

/**
 * Intelligent multi-tier master cache:
 * - Stores slim lookup masters in Signal RAM + IndexedDB (never re-fetched on page switches).
 * - Checks server manifest count: if an entity exceeds SafeCacheThreshold (5,000 rows),
 *   automatically disables full caching and uses remote search + LRU memory.
 * - Watches X-Masters-Version header to flag or auto-pull only incremental deltas.
 */
@Injectable({ providedIn: 'root' })
export class MasterCacheStore {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = environment.apiBaseUrl;

  private readonly _globalVersion = signal(0);
  private readonly _serverLatestVersion = signal(0);
  private readonly _isSyncing = signal(false);
  private readonly _lastSyncedAt = signal<string | null>(null);
  private readonly _buckets = signal<Partial<Record<MasterEntityName, EntityCacheBucket>>>({});
  private initialized = false;

  readonly globalVersion = this._globalVersion.asReadonly();
  readonly serverLatestVersion = this._serverLatestVersion.asReadonly();
  readonly isSyncing = this._isSyncing.asReadonly();
  readonly lastSyncedAt = this._lastSyncedAt.asReadonly();
  readonly hasPendingSync = computed(() =>
    this._serverLatestVersion() > 0 && this._serverLatestVersion() > this._globalVersion()
  );

  readonly items = computed(() => this._buckets().items?.records ?? []);
  readonly customers = computed(() => this._buckets().customers?.records ?? []);
  readonly suppliers = computed(() => this._buckets().suppliers?.records ?? []);
  readonly ledgers = computed(() => this._buckets().ledgers?.records ?? []);
  readonly units = computed(() => this._buckets().units?.records ?? []);
  readonly categories = computed(() => this._buckets().categories?.records ?? []);
  readonly taxes = computed(() => this._buckets().taxes?.records ?? []);
  readonly colours = computed(() => this._buckets().colours?.records ?? []);
  readonly sizes = computed(() => this._buckets().sizes?.records ?? []);
  readonly designs = computed(() => this._buckets().designs?.records ?? []);
  readonly brands = computed(() => this._buckets().brands?.records ?? []);
  readonly hsnCodes = computed(() => this._buckets().hsnCodes?.records ?? []);

  readonly itemsRemoteSearchOnly = computed(() => this._buckets().items?.remoteOnly === true);

  async ensureInitialized(): Promise<void> {
    if (this.initialized) return;
    this.initialized = true;
    await this.hydrateFromIndexedDb();
    await this.syncNow();
  }

  noteServerMastersVersion(serverVer: number): void {
    if (serverVer > this._serverLatestVersion()) {
      this._serverLatestVersion.set(serverVer);
    }
  }

  async syncNow(): Promise<void> {
    if (this._isSyncing()) return;
    this._isSyncing.set(true);

    try {
      const manifestRes = await firstValueFrom(
        this.http.get<ApiResponse<MasterManifestResponse>>(`${this.baseUrl}/master-sync/manifest`)
      );
      if (!manifestRes.success || !manifestRes.data) return;

      const manifest = manifestRes.data;
      const nextBuckets = { ...this._buckets() };

      for (const entry of manifest.entities) {
        const existing = nextBuckets[entry.entityName];

        // Guard against huge tables ("too much data"): switch to remote search mode safely
        if (!entry.isSafeToCacheFull) {
          nextBuckets[entry.entityName] = {
            version: entry.currentVersion,
            remoteOnly: true,
            totalCount: entry.activeCount,
            records: []
          };
          await this.saveBucketToIdb(entry.entityName, nextBuckets[entry.entityName]!);
          continue;
        }

        if (existing && !existing.remoteOnly && existing.version >= entry.currentVersion && existing.records.length > 0) {
          continue;
        }

        const sinceVer = existing && !existing.remoteOnly ? existing.version : 0;
        const deltaRes = await firstValueFrom(
          this.http.get<ApiResponse<MasterDeltaResponse>>(
            `${this.baseUrl}/master-sync/delta?entity=${entry.entityName}&sinceVersion=${sinceVer}`
          )
        );
        if (!deltaRes.success || !deltaRes.data) continue;

        const delta = deltaRes.data;
        let mergedRecords: Record<string, unknown>[];

        if (delta.requiresFullReload || !existing) {
          mergedRecords = delta.upserted;
        } else {
          const map = new Map<number, Record<string, unknown>>();
          for (const rec of existing.records) {
            const id = Number(rec['id']);
            if (id > 0) map.set(id, rec);
          }
          for (const delId of delta.deletedIds) map.delete(delId);
          for (const up of delta.upserted) {
            const id = Number(up['id']);
            if (id > 0) map.set(id, up);
          }
          mergedRecords = Array.from(map.values());
        }

        const bucket: EntityCacheBucket = {
          version: delta.currentVersion,
          remoteOnly: false,
          totalCount: mergedRecords.length,
          records: mergedRecords
        };
        nextBuckets[entry.entityName] = bucket;
        await this.saveBucketToIdb(entry.entityName, bucket);
      }

      this._buckets.set(nextBuckets);
      this._globalVersion.set(manifest.globalMastersVersion);
      this._serverLatestVersion.set(manifest.globalMastersVersion);
      this._lastSyncedAt.set(new Date().toLocaleTimeString());
    } finally {
      this._isSyncing.set(false);
    }
  }

  rememberRemote(entityName: MasterEntityName, record: Record<string, unknown>): void {
    const current = this._buckets()[entityName];
    if (!current?.remoteOnly) return;
    const id = Number(record['id']);
    const nextRecords = [record, ...(current.records ?? []).filter(r => Number(r['id']) !== id)].slice(0, 250);
    this._buckets.update(b => ({ ...b, [entityName]: { ...current, records: nextRecords } }));
  }

  /**
   * Immediately updates in-memory cache + IndexedDB when the user creates/edits a master locally.
   */
  async upsertLocal(entityName: MasterEntityName, record: Record<string, unknown>): Promise<void> {
    const current = this._buckets()[entityName];
    if (current?.remoteOnly) return;

    const id = Number(record['id']);
    const existingList = current?.records ?? [];
    const filtered = existingList.filter(r => Number(r['id']) !== id);
    const updatedBucket: EntityCacheBucket = {
      version: (current?.version ?? 1) + 1,
      remoteOnly: false,
      totalCount: filtered.length + 1,
      records: [record, ...filtered]
    };

    this._buckets.update(b => ({ ...b, [entityName]: updatedBucket }));
    await this.saveBucketToIdb(entityName, updatedBucket);
  }

  private async hydrateFromIndexedDb(): Promise<void> {
    if (typeof indexedDB === 'undefined') return;
    try {
      const db = await this.openDb();
      const tx = db.transaction(IDB_STORE, 'readonly');
      const store = tx.objectStore(IDB_STORE);
      const keys: MasterEntityName[] = [
        'items', 'customers', 'suppliers', 'ledgers', 'units', 'categories', 'taxes',
        'colours', 'sizes', 'designs', 'brands', 'hsnCodes'
      ];
      const loaded: Partial<Record<MasterEntityName, EntityCacheBucket>> = {};

      await Promise.all(keys.map(k => new Promise<void>(resolve => {
        const req = store.get(k);
        req.onsuccess = () => {
          if (req.result) loaded[k] = req.result as EntityCacheBucket;
          resolve();
        };
        req.onerror = () => resolve();
      })));

      this._buckets.set(loaded);
    } catch {
      // Fallback to RAM-only if IndexedDB unavailable
    }
  }

  private async saveBucketToIdb(entityName: MasterEntityName, bucket: EntityCacheBucket): Promise<void> {
    if (typeof indexedDB === 'undefined') return;
    try {
      const db = await this.openDb();
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(bucket, entityName);
    } catch {
      // ignore storage quota errors cleanly
    }
  }

  private openDb(): Promise<IDBDatabase> {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        if (!req.result.objectStoreNames.contains(IDB_STORE)) {
          req.result.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }
}
