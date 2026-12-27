import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import { computePlan } from '../core/calc';
import { localDate } from '../core/dates';
import type { Entry, Profile, TargetRecord, Weight } from '../core/types';

export interface Local {
  apiKey: string;
  model: string;
  lastBackupAt: string | null;
}

export interface UserData {
  profile: Profile | null;
  entries: Entry[];
  weights: Weight[];
  targets: TargetRecord[];
}

interface Schema extends DBSchema {
  profile: { key: string; value: Profile };
  entries: { key: string; value: Entry; indexes: { date: string } };
  weights: { key: string; value: Weight };
  targets: { key: string; value: TargetRecord };
  local: { key: string; value: Local };
}

const DEFAULT_LOCAL: Local = { apiKey: '', model: 'gemini-3.5-flash-lite', lastBackupAt: null };

let connection: Promise<IDBPDatabase<Schema>> | null = null;

function db() {
  connection ??= openDB<Schema>('kalori', 1, {
    upgrade(d) {
      d.createObjectStore('profile');
      d.createObjectStore('entries', { keyPath: 'id' }).createIndex('date', 'date');
      d.createObjectStore('weights', { keyPath: 'date' });
      d.createObjectStore('targets', { keyPath: 'from' });
      d.createObjectStore('local');
    },
  });
  return connection;
}

export async function closeDb(): Promise<void> {
  if (connection) (await connection).close();
  connection = null;
}

export async function getProfile(): Promise<Profile | null> {
  return (await (await db()).get('profile', 'me')) ?? null;
}

export async function saveProfile(p: Profile): Promise<void> {
  await (await db()).put('profile', p, 'me');
}

export async function listEntries(from: string, to: string): Promise<Entry[]> {
  const all = await (await db()).getAllFromIndex('entries', 'date', IDBKeyRange.bound(from, to));
  return all.sort((a, b) => a.date.localeCompare(b.date) || a.createdAt - b.createdAt);
}

export async function recentEntries(limit: number): Promise<Entry[]> {
  const all = await (await db()).getAll('entries');
  const seen = new Set<string>();
  const result: Entry[] = [];
  for (const e of all.sort((a, b) => b.createdAt - a.createdAt)) {
    const signature = JSON.stringify(e.items);
    if (seen.has(signature)) continue;
    seen.add(signature);
    result.push(e);
    if (result.length === limit) break;
  }
  return result;
}

export async function saveEntry(e: Entry): Promise<void> {
  await (await db()).put('entries', e);
}

export async function deleteEntry(id: string): Promise<void> {
  await (await db()).delete('entries', id);
}

export async function listWeights(): Promise<Weight[]> {
  return (await db()).getAll('weights');
}

export async function saveWeight(w: Weight): Promise<void> {
  await (await db()).put('weights', w);
}

export async function listTargets(): Promise<TargetRecord[]> {
  return (await db()).getAll('targets');
}

export async function saveTarget(t: TargetRecord): Promise<void> {
  await (await db()).put('targets', t);
}

export async function getLocal(): Promise<Local> {
  return { ...DEFAULT_LOCAL, ...(await (await db()).get('local', 'me')) };
}

export async function saveLocal(patch: Partial<Local>): Promise<void> {
  const next = { ...(await getLocal()), ...patch };
  await (await db()).put('local', next, 'me');
}

export async function replaceAll(data: UserData): Promise<void> {
  const tx = (await db()).transaction(['profile', 'entries', 'weights', 'targets'], 'readwrite');
  const profile = tx.objectStore('profile');
  const entries = tx.objectStore('entries');
  const weights = tx.objectStore('weights');
  const targets = tx.objectStore('targets');
  await Promise.all([
    profile.clear(), entries.clear(), weights.clear(), targets.clear(),
    ...(data.profile ? [profile.put(data.profile, 'me')] : []),
    ...data.entries.map((e) => entries.put(e)),
    ...data.weights.map((w) => weights.put(w)),
    ...data.targets.map((t) => targets.put(t)),
    tx.done,
  ]);
}

/** Profilden güncel hedefi hesaplayıp bugünden itibaren geçerli kılar. */
export async function refreshTarget(profile: Profile): Promise<void> {
  const { tdee, target } = computePlan(profile);
  await saveTarget({ from: localDate(), tdee, target });
}
