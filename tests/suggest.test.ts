import { expect, test } from 'vitest';
import { COMBOS, nextMeal, suggestMeals } from '../src/core/suggest';
import type { Entry, Meal } from '../src/core/types';

const kcal = (items: { kcal: number }[]) => items.reduce((s, i) => s + i.kcal, 0);
const entry = (meal: Meal, name: string, value: number): Entry => ({
  id: name, date: '2026-12-20', createdAt: 1, source: 'manual', meal,
  items: [{ name, grams: null, kcal: value, protein: 1 }],
});

test('saate ve girilen öğünlere göre sıradaki öğün', () => {
  expect(nextMeal(8, [])).toBe('breakfast');
  expect(nextMeal(12, [])).toBe('lunch');
  expect(nextMeal(19, [])).toBe('dinner');
  expect(nextMeal(16, [])).toBe('snack');
  expect(nextMeal(23, [])).toBe('snack');
  expect(nextMeal(8, ['breakfast'])).toBe('snack');
  expect(nextMeal(13, ['lunch'])).toBe('snack');
});

test('öneriler kalan kaloriye sığar', () => {
  for (const meal of Object.keys(COMBOS) as Meal[]) {
    for (const left of [150, 400, 900]) {
      for (const option of suggestMeals(meal, left, [], 0)) expect(kcal(option)).toBeLessThanOrEqual(left);
    }
    expect(suggestMeals(meal, 900, [], 0)).toHaveLength(3);
  }
});

test('geçmişte yenen öğün de önerilir', () => {
  const past = [entry('dinner', 'Annemin yemeği', 500)];
  const all = [0, 3, 6, 9].flatMap((offset) => suggestMeals('dinner', 900, past, offset));
  expect(all.some((o) => o[0].name === 'Annemin yemeği')).toBe(true);
});

test('başka öneri farklı seçenek getirir', () => {
  expect(suggestMeals('lunch', 900, [], 3)).not.toEqual(suggestMeals('lunch', 900, [], 0));
});

test('kalori kalmadıysa öneri yok', () => {
  expect(suggestMeals('dinner', 40, [], 0)).toEqual([]);
  expect(suggestMeals('dinner', -200, [], 0)).toEqual([]);
});
