import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { beforeEach, expect, test } from 'vitest';
import { exportBackup, importBackup } from '../src/data/backup';
import * as db from '../src/data/db';
import type { Entry, Profile } from '../src/core/types';

const profile: Profile = {
  sex: 'female', age: 28, heightCm: 165, weightKg: 70, goalKg: 60,
  activity: 'light', rate: 0.5, tdeeAdjustment: 0,
};
const entry = (id: string, date: string, createdAt: number, name = 'yumurta'): Entry => ({
  id, date, createdAt, source: 'manual', items: [{ name, grams: null, kcal: 150, protein: 12 }],
});

beforeEach(async () => {
  await db.closeDb();
  globalThis.indexedDB = new IDBFactory();
});

async function fill() {
  await db.saveProfile(profile);
  await db.saveEntry(entry('a', '2026-12-26', 1));
  await db.saveEntry(entry('b', '2026-12-27', 2, 'pilav'));
  await db.saveWeight({ date: '2026-12-27', kg: 70 });
  await db.saveTarget({ from: '2026-12-27', tdee: 2000, target: 1450 });
}
const snapshot = async () => ({
  profile: await db.getProfile(),
  entries: await db.listEntries('0000-00-00', '9999-99-99'),
  weights: await db.listWeights(),
  targets: await db.listTargets(),
});

test('yedek gidiş dönüş', async () => {
  await fill();
  const before = await snapshot();
  const json = await exportBackup();
  await db.closeDb();
  globalThis.indexedDB = new IDBFactory();
  await importBackup(json);
  expect(await snapshot()).toEqual(before);
});

test('anahtar yedekte yok', async () => {
  await fill();
  await db.saveLocal({ apiKey: 'SAHTE-ANAHTAR' });
  const json = await exportBackup();
  expect(json).not.toContain('SAHTE-ANAHTAR');
  await importBackup(json);
  expect((await db.getLocal()).apiKey).toBe('SAHTE-ANAHTAR');
});

test('bozuk yedek reddedilir', async () => {
  await fill();
  const good = JSON.parse(await exportBackup());
  const badEntry = { ...good, entries: [{ ...good.entries[0], items: [{ name: 'x', grams: null, kcal: 'abc', protein: 0 }] }] };
  for (const bad of ['{', '{"app":"baska"}', 'null', JSON.stringify(badEntry)]) {
    await expect(importBackup(bad)).rejects.toThrow();
  }
  expect(await db.listEntries('0000-00-00', '9999-99-99')).toHaveLength(2);
});

test('aynı gün tartı üzerine yazar', async () => {
  await db.saveWeight({ date: '2026-12-27', kg: 70 });
  await db.saveWeight({ date: '2026-12-27', kg: 69.5 });
  expect(await db.listWeights()).toEqual([{ date: '2026-12-27', kg: 69.5 }]);
});

test('tarih aralığı iki ucu da içerir', async () => {
  await fill();
  expect((await db.listEntries('2026-12-26', '2026-12-26')).map((e) => e.id)).toEqual(['a']);
});

test('öğün bilgisi yedekte korunur, geçersizi reddedilir', async () => {
  await db.saveEntry({ ...entry('a', '2026-12-27', 1), meal: 'lunch' });
  const json = await exportBackup();
  await importBackup(json);
  expect((await db.listEntries('2026-12-27', '2026-12-27'))[0].meal).toBe('lunch');
  await expect(importBackup(json.replace('"lunch"', '"brunch"'))).rejects.toThrow();
});

test('yerel ayarlar varsayılanı', async () => {
  expect(await db.getLocal()).toEqual({ apiKey: '', model: 'gemini-3.5-flash-lite', lastBackupAt: null });
});

test('tartı silinebilir', async () => {
  await db.saveWeight({ date: '2026-12-26', kg: 87 });
  await db.saveWeight({ date: '2026-12-27', kg: 70 });
  await db.deleteWeight('2026-12-26');
  expect(await db.listWeights()).toEqual([{ date: '2026-12-27', kg: 70 }]);
});

test('açılamayan bağlantı sonraki denemede yeniden açılır', async () => {
  const wait = (r: IDBRequest) => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = no; });
  ((await wait(indexedDB.open('kalori', 2))) as IDBDatabase).close();
  await expect(db.listWeights()).rejects.toThrow();
  await wait(indexedDB.deleteDatabase('kalori'));
  expect(await db.listWeights()).toEqual([]);
});

test('sistemin kapattığı bağlantı yeniden açılır', async () => {
  const factory = new IDBFactory();
  const opened: IDBOpenDBRequest[] = [];
  globalThis.indexedDB = {
    open: (name: string, version?: number) => {
      const request = factory.open(name, version);
      opened.push(request);
      return request;
    },
  } as IDBFactory;
  await db.saveWeight({ date: '2026-12-27', kg: 70 });
  opened[0].result.close();
  expect(await db.listWeights()).toEqual([{ date: '2026-12-27', kg: 70 }]);
});
