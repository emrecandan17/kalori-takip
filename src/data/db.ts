import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import { computePlan } from '../core/calc';
import { localDate } from '../core/dates';
import type { Entry, Profile, TargetRecord, Water, Weight } from '../core/types';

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
  water: Water[];
}

interface Schema extends DBSchema {
  profile: { key: string; value: Profile };
  entries: { key: string; value: Entry; indexes: { date: string } };
  weights: { key: string; value: Weight };
  targets: { key: string; value: TargetRecord };
  local: { key: string; value: Local };
  water: { key: string; value: Water };
}

const DEFAULT_LOCAL: Local = { apiKey: '', model: 'gemini-3.5-flash-lite', lastBackupAt: null };

let connection: Promise<IDBPDatabase<Schema>> | null = null;

function open() {
  if (connection) return connection;
  const opening = openDB<Schema>('kalori', 2, {
    upgrade(d, oldVersion) {
      if (oldVersion < 1) {
        d.createObjectStore('profile');
        d.createObjectStore('entries', { keyPath: 'id' }).createIndex('date', 'date');
        d.createObjectStore('weights', { keyPath: 'date' });
        d.createObjectStore('targets', { keyPath: 'from' });
        d.createObjectStore('local');
      }
      if (oldVersion < 2) d.createObjectStore('water', { keyPath: 'date' });
    },
    blocking() {
      // Yeni sürüm açılmak istiyor: yolu aç.
      const current = connection;
      connection = null;
      void current?.then((db) => db.close());
    },
    terminated() {
      connection = null;
    },
  });
  opening.catch(() => {
    if (connection === opening) connection = null;
  });
  return (connection = opening);
}

/** iOS askıdaki uygulamanın bağlantısını kapatabilir; bir kez yeniden açıp dener. */
async function run<T>(work: (d: IDBPDatabase<Schema>) => Promise<T>): Promise<T> {
  try {
    return await work(await open());
  } catch (error) {
    if (!['InvalidStateError', 'UnknownError'].includes((error as Error).name)) throw error;
    connection = null;
    return work(await open());
  }
}

export async function closeDb(): Promise<void> {
  const current = connection;
  connection = null;
  await current?.then((d) => d.close(), () => {});
}

export async function getProfile(): Promise<Profile | null> {
  return (await run((d) => d.get('profile', 'me'))) ?? null;
}

export async function saveProfile(p: Profile): Promise<void> {
  await run((d) => d.put('profile', p, 'me'));
}

export async function listEntries(from: string, to: string): Promise<Entry[]> {
  const all = await run((d) => d.getAllFromIndex('entries', 'date', IDBKeyRange.bound(from, to)));
  return all.sort((a, b) => a.date.localeCompare(b.date) || a.createdAt - b.createdAt);
}

export async function saveEntry(e: Entry): Promise<void> {
  await run((d) => d.put('entries', e));
}

export async function deleteEntry(id: string): Promise<void> {
  await run((d) => d.delete('entries', id));
}

export async function listWeights(): Promise<Weight[]> {
  return run((d) => d.getAll('weights'));
}

export async function saveWeight(w: Weight): Promise<void> {
  await run((d) => d.put('weights', w));
}

export async function deleteWeight(date: string): Promise<void> {
  await run((d) => d.delete('weights', date));
}

export async function listTargets(): Promise<TargetRecord[]> {
  return run((d) => d.getAll('targets'));
}

export async function saveTarget(t: TargetRecord): Promise<void> {
  await run((d) => d.put('targets', t));
}

export async function getWater(date: string): Promise<Water> {
  return (await run((d) => d.get('water', date))) ?? { date, sips: [] };
}

export async function listWater(): Promise<Water[]> {
  return run((d) => d.getAll('water'));
}

export async function saveWater(w: Water): Promise<void> {
  await run((d) => d.put('water', w));
}

/** Okuma ve yazma tek işlemde yapılır; art arda dokunuşlar birbirini ezmez. */
export async function updateWater(date: string, next: (sips: number[]) => number[]): Promise<Water> {
  return run(async (d) => {
    const tx = d.transaction('water', 'readwrite');
    const current = (await tx.store.get(date)) ?? { date, sips: [] };
    const updated = { date, sips: next(current.sips) };
    await Promise.all([tx.store.put(updated), tx.done]);
    return updated;
  });
}

export async function getLocal(): Promise<Local> {
  return { ...DEFAULT_LOCAL, ...(await run((d) => d.get('local', 'me'))) };
}

export async function saveLocal(patch: Partial<Local>): Promise<void> {
  const next = { ...(await getLocal()), ...patch };
  await run((d) => d.put('local', next, 'me'));
}

export async function replaceAll(data: UserData): Promise<void> {
  await run(async (d) => {
    const tx = d.transaction(['profile', 'entries', 'weights', 'targets', 'water'], 'readwrite');
    const profile = tx.objectStore('profile');
    const entries = tx.objectStore('entries');
    const weights = tx.objectStore('weights');
    const targets = tx.objectStore('targets');
    const water = tx.objectStore('water');
    await Promise.all([
      profile.clear(), entries.clear(), weights.clear(), targets.clear(), water.clear(),
      ...(data.profile ? [profile.put(data.profile, 'me')] : []),
      ...data.entries.map((e) => entries.put(e)),
      ...data.weights.map((w) => weights.put(w)),
      ...data.targets.map((t) => targets.put(t)),
      ...data.water.map((w) => water.put(w)),
      tx.done,
    ]);
  });
}

/** Profilden güncel hedefi hesaplayıp bugünden itibaren geçerli kılar. */
export async function refreshTarget(profile: Profile): Promise<void> {
  const { tdee, target } = computePlan(profile);
  await saveTarget({ from: localDate(), tdee, target });
}
