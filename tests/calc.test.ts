import { describe, expect, test } from 'vitest';
import { carryAdjustment, computePlan, parseCalories, parseNumber, scaleItem, validateProfile } from '../src/core/calc';
import type { Profile } from '../src/core/types';

const base: Profile = {
  sex: 'male', age: 30, heightCm: 180, weightKg: 90, goalKg: 80,
  activity: 'light', rate: 0.5, tdeeAdjustment: 0,
};

describe('computePlan', () => {
  test('erkek planı', () => {
    expect(computePlan(base)).toEqual({ bmr: 1880, tdee: 2585, target: 2035, effectiveRate: 0.5, limited: false });
  });

  test('taban sınırı', () => {
    const p = computePlan({ ...base, sex: 'female', age: 40, heightCm: 155, weightKg: 55, goalKg: 50, activity: 'low', rate: 0.75 });
    expect(p.target).toBe(1200);
    expect(p.limited).toBe(true);
    expect(p.effectiveRate).toBeLessThan(0.75);
  });

  test('hedefe ulaşınca koruma', () => {
    const p = computePlan({ ...base, weightKg: 80 });
    expect(p.target).toBe(p.tdee);
    expect(p.limited).toBe(false);
  });
});

test('geçersiz profil', () => {
  for (const bad of [{ age: 17 }, { goalKg: 55 }, { weightKg: 725 }, { heightCm: 17 }, { age: NaN }]) {
    expect(validateProfile({ ...base, ...bad }).length).toBeGreaterThan(0);
  }
  expect(validateProfile(base)).toEqual([]);
});

test('sayı okuma', () => {
  expect(parseNumber('72,5')).toBe(72.5);
  expect(parseNumber('72.5')).toBe(72.5);
  expect(parseNumber(' 80 ')).toBe(80);
  for (const s of ['', 'abc', '-3', '1,2,3']) expect(parseNumber(s)).toBeNull();
});

test('gram ölçekleme', () => {
  expect(scaleItem({ name: 'pilav', grams: 100, kcal: 130, protein: 3 }, 150))
    .toMatchObject({ grams: 150, kcal: 195, protein: 4.5 });
  expect(scaleItem({ name: 'x', grams: 0, kcal: 50, protein: 1 }, 100).kcal).toBe(50);
  expect(scaleItem({ name: 'y', grams: null, kcal: 50, protein: 1 }, 100).kcal).toBe(50);
});

test('hedef kiloda da güvenlik sınırı geçerli', () => {
  const p = computePlan({ ...base, sex: 'female', age: 65, heightCm: 152, weightKg: 45, goalKg: 45, activity: 'low' });
  expect(p.target).toBe(1200);
  expect(p.limited).toBe(true);
});

test('binlik ayraçlı kalori', () => {
  expect(parseCalories('1.250')).toBe(1250);
  expect(parseCalories('250')).toBe(250);
  expect(parseCalories('12,5')).toBe(12.5);
  expect(parseCalories('abc')).toBeNull();
});

test('düzeltme yalnız hesap temeli aynıysa korunur', () => {
  const corrected = { ...base, tdeeAdjustment: -500 };
  expect(carryAdjustment(corrected, { ...base, weightKg: 85, goalKg: 78, rate: 0.25 })).toBe(-500);
  for (const changed of [{ activity: 'low' as const }, { sex: 'female' as const }, { age: 31 }, { heightCm: 181 }]) {
    expect(carryAdjustment(corrected, { ...base, ...changed })).toBe(0);
  }
  expect(carryAdjustment(null, base)).toBe(0);
});
