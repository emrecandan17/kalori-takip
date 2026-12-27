import { expect, test } from 'vitest';
import { frequentFoods, needsInstallHint, PRESETS, readyFoods } from '../src/core/meals';
import type { Entry, Meal } from '../src/core/types';

const entry = (meal: Meal, createdAt: number, ...foods: [string, number][]): Entry => ({
  id: String(createdAt), date: '2026-12-27', createdAt, source: 'manual', meal,
  items: foods.map(([name, kcal]) => ({ name, grams: null, kcal, protein: 1 })),
});

test('o öğünde en çok yenenler başta, son girilen değerle', () => {
  const entries = [
    entry('breakfast', 1, ['Yumurta', 150], ['Zeytin', 40]),
    entry('breakfast', 2, ['yumurta', 160]),
    entry('dinner', 3, ['Köfte', 300]),
    entry('breakfast', 4, ['Peynir', 90]),
  ];
  expect(frequentFoods(entries, 'breakfast', 10).map((f) => [f.name, f.kcal]))
    .toEqual([['yumurta', 160], ['Peynir', 90], ['Zeytin', 40]]);
  expect(frequentFoods(entries, 'breakfast', 1)).toHaveLength(1);
  expect(frequentFoods(entries, 'lunch', 10)).toEqual([]);
});

test('hazır listede sık yenenler tekrarlanmaz', () => {
  const first = PRESETS.breakfast[0];
  const names = readyFoods('breakfast', [{ ...first, name: first.name.toLocaleUpperCase('tr') }]).map((f) => f.name);
  expect(names).not.toContain(first.name);
  expect(names).toHaveLength(PRESETS.breakfast.length - 1);
});

test('her öğünde geçerli hazır liste var', () => {
  for (const list of Object.values(PRESETS)) {
    expect(list.length).toBeGreaterThanOrEqual(8);
    for (const f of list) expect(f.name && f.grams! > 0 && f.kcal > 0 && f.protein >= 0).toBeTruthy();
  }
});

test('ana ekran uyarısı yalnız iPhone tarayıcısında', () => {
  const iphone = 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X)';
  expect(needsInstallHint(iphone, false)).toBe(true);
  expect(needsInstallHint(iphone, true)).toBe(false);
  expect(needsInstallHint('Mozilla/5.0 (Windows NT 10.0)', false)).toBe(false);
});
