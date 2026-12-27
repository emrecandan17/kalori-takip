import type { Activity, FoodItem, Plan, Profile, Sex } from './types';

const ACTIVITY: Record<Activity, number> = { low: 1.2, light: 1.375, moderate: 1.55, high: 1.725 };
const FLOOR: Record<Sex, number> = { female: 1200, male: 1500 };
export const KCAL_PER_KG = 7700;

export function computePlan(p: Profile): Plan {
  const bmr = 10 * p.weightKg + 6.25 * p.heightCm - 5 * p.age + (p.sex === 'male' ? 5 : -161);
  const tdee = Math.round(bmr * ACTIVITY[p.activity] + p.tdeeAdjustment);
  const maintaining = p.weightKg <= p.goalKg;
  const wanted = maintaining ? tdee : Math.round(tdee - (p.rate * KCAL_PER_KG) / 7);
  const limited = !maintaining && wanted < FLOOR[p.sex];
  const target = limited ? FLOOR[p.sex] : wanted;
  const effectiveRate = Math.round((Math.max(0, tdee - target) * 7 * 100) / KCAL_PER_KG) / 100;
  return { bmr: Math.round(bmr), tdee, target, effectiveRate, limited };
}

const within = (n: number, min: number, max: number) => Number.isFinite(n) && n >= min && n <= max;

export function validateProfile(p: Profile): string[] {
  const errors: string[] = [];
  if (!within(p.age, 18, 100)) errors.push('Yaş 18 ile 100 arasında olmalı.');
  if (!within(p.heightCm, 120, 230)) errors.push('Boy 120 ile 230 cm arasında olmalı.');
  if (!within(p.weightKg, 30, 300)) errors.push('Kilo 30 ile 300 kg arasında olmalı.');
  if (!within(p.goalKg, 30, 300)) errors.push('Hedef kilo 30 ile 300 kg arasında olmalı.');
  else if (within(p.heightCm, 120, 230) && p.goalKg / (p.heightCm / 100) ** 2 < 18.5) {
    errors.push('Bu hedef kilo boyuna göre sağlıksız derecede düşük.');
  }
  return errors;
}

export function parseNumber(text: string): number | null {
  const s = text.trim().replace(',', '.');
  return /^\d+(\.\d+)?$/.test(s) ? Number(s) : null;
}

export function scaleItem(item: FoodItem, grams: number): FoodItem {
  if (!item.grams || !(grams >= 0)) return { ...item };
  const f = grams / item.grams;
  return { ...item, grams, kcal: Math.round(item.kcal * f), protein: Math.round(item.protein * f * 10) / 10 };
}
