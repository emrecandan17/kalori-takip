import { validateProfile } from '../core/calc';
import { MEALS } from '../core/meals';
import type { Entry, FoodItem, Profile, TargetRecord, Water, Weight } from '../core/types';
import { listEntries, listTargets, listWater, listWeights, getProfile, replaceAll, type UserData } from './db';

export async function exportBackup(): Promise<string> {
  return JSON.stringify({
    app: 'kalori',
    version: 1,
    exportedAt: new Date().toISOString(),
    profile: await getProfile(),
    entries: await listEntries('0000-00-00', '9999-99-99'),
    weights: await listWeights(),
    targets: await listTargets(),
    water: await listWater(),
  });
}

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null;
const isDate = (v: unknown) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);
const isAmount = (v: unknown) => typeof v === 'number' && Number.isFinite(v) && v >= 0;

const isItem = (v: unknown): v is FoodItem =>
  isObj(v) && typeof v.name === 'string' && (v.grams === null || isAmount(v.grams)) &&
  isAmount(v.kcal) && isAmount(v.protein);

const isEntry = (v: unknown): v is Entry =>
  isObj(v) && typeof v.id === 'string' && isDate(v.date) && isAmount(v.createdAt) &&
  ['text', 'photo', 'manual'].includes(v.source as string) &&
  (v.meal === undefined || Object.keys(MEALS).includes(v.meal as string)) && Array.isArray(v.items) && v.items.every(isItem);

const isWeight = (v: unknown): v is Weight => isObj(v) && isDate(v.date) && isAmount(v.kg);

const isTarget = (v: unknown): v is TargetRecord =>
  isObj(v) && isDate(v.from) && isAmount(v.tdee) && isAmount(v.target);

const isWater = (v: unknown): v is Water =>
  isObj(v) && isDate(v.date) && Array.isArray(v.sips) && v.sips.every(isAmount);

const isProfile = (v: unknown): v is Profile =>
  isObj(v) && ['female', 'male'].includes(v.sex as string) &&
  ['low', 'light', 'moderate', 'high'].includes(v.activity as string) &&
  [0.25, 0.5, 0.75].includes(v.rate as number) && Number.isFinite(v.tdeeAdjustment) &&
  validateProfile(v as unknown as Profile).length === 0;

export async function importBackup(json: string): Promise<void> {
  let data: unknown;
  try {
    data = JSON.parse(json);
  } catch {
    throw new Error('Dosya okunamadı: geçerli bir yedek değil.');
  }
  const valid =
    isObj(data) && data.app === 'kalori' && data.version === 1 &&
    (data.profile === null || isProfile(data.profile)) &&
    Array.isArray(data.entries) && data.entries.every(isEntry) &&
    Array.isArray(data.weights) && data.weights.every(isWeight) &&
    Array.isArray(data.targets) && data.targets.every(isTarget) &&
    // Su kaydı eklenmeden önce alınan yedeklerde alan yoktur.
    (data.water === undefined || (Array.isArray(data.water) && data.water.every(isWater)));
  if (!valid) throw new Error('Bu dosya geçerli bir Kalori Takip yedeği değil.');
  await replaceAll({ water: [], ...(data as object) } as unknown as UserData);
}
