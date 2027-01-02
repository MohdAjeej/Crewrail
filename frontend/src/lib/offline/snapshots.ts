/**
 * Offline continuity snapshots (read-only).
 *
 * Policy (see FRONTEND_ARCHITECTURE.md §Offline):
 *  - Disabled unless VITE_OFFLINE_SNAPSHOTS=true (an approved deployment decision).
 *  - Only users with `offline:access` may capture snapshots.
 *  - Only operational lists are stored (boards, open vacancies, own schedule) — never
 *    contact details, qualifications evidence, audit data or credentials.
 *  - Snapshots are scoped to the signed-in actor, expire after MAX_AGE_HOURS and are
 *    wiped on sign-out.
 *  - The service worker never caches API responses (NetworkOnly).
 */
import { env } from '@/lib/env';

const DB_NAME = 'crewrail-offline';
const STORE = 'snapshots';
const OUTAGE = 'outage-drafts';
export const MAX_AGE_HOURS = 24;

export type SnapshotKey = 'boards' | 'vacancies' | 'my-schedule';
export interface Snapshot<T = unknown> { key: SnapshotKey; actorId: string; savedAt: string; data: T }

export const snapshotsEnabled = () => env.offlineSnapshots && typeof indexedDB !== 'undefined';

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 2);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: 'key' });
      if (!db.objectStoreNames.contains(OUTAGE)) db.createObjectStore(OUTAGE, { keyPath: 'id' });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function tx<T>(store: string, mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  return new Promise<T>((resolve, reject) => {
    const t = db.transaction(store, mode);
    const r = fn(t.objectStore(store));
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
    t.oncomplete = () => db.close();
  });
}

export async function saveSnapshot<T>(key: SnapshotKey, actorId: string, data: T) {
  if (!snapshotsEnabled()) return;
  await tx(STORE, 'readwrite', (s) => s.put({ key, actorId, savedAt: new Date().toISOString(), data } satisfies Snapshot<T>));
}

export async function loadSnapshot<T>(key: SnapshotKey, actorId: string): Promise<Snapshot<T> | null> {
  if (!snapshotsEnabled()) return null;
  const snap = (await tx(STORE, 'readonly', (s) => s.get(key))) as Snapshot<T> | undefined;
  if (!snap || snap.actorId !== actorId) return null;
  if (Date.now() - new Date(snap.savedAt).getTime() > MAX_AGE_HOURS * 3_600_000) {
    await tx(STORE, 'readwrite', (s) => s.delete(key));
    return null;
  }
  return snap;
}

export interface OutageDraft {
  id: string;
  actorId: string;
  startedAt: string;
  endedAt?: string;
  terminal: string;
  summary: string;
  /** `entered`: the outcome has since been entered in CrewRail. */
  manualCalls: { employee: string; vacancy: string; outcome: string; at: string; entered?: boolean }[];
  /** `unknown`: sent, but the answer was lost, so it must be checked before it is sent again. */
  dutyTimes?: { employee: string; onDuty: string; offDuty: string; state?: 'saved' | 'failed' | 'unknown'; message?: string }[];
  /** Fallback steps already done. */
  steps?: string[];
  updatedAt: string;
}
export async function saveOutageDraft(d: OutageDraft) { if (typeof indexedDB !== 'undefined') await tx(OUTAGE, 'readwrite', (s) => s.put(d)); }
export async function loadOutageDraft(actorId: string): Promise<OutageDraft | null> {
  if (typeof indexedDB === 'undefined') return null;
  const all = (await tx(OUTAGE, 'readonly', (s) => s.getAll())) as OutageDraft[];
  return all.find((d) => d.actorId === actorId) ?? null;
}
export async function deleteOutageDraft(id: string) { if (typeof indexedDB !== 'undefined') await tx(OUTAGE, 'readwrite', (s) => s.delete(id)); }

/** Wipe everything (called on sign-out). */
export async function clearOfflineData() {
  if (typeof indexedDB === 'undefined') return;
  await new Promise<void>((resolve) => { const r = indexedDB.deleteDatabase(DB_NAME); r.onsuccess = r.onerror = r.onblocked = () => resolve(); });
}
