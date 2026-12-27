import { expect, test } from 'vitest';
import { addDays, localDate, weekDates } from '../src/core/dates';
import { daySummary, suggestAdjustment, targetFor, weekSummary } from '../src/core/summary';
import type { Entry, Profile, TargetRecord, Weight } from '../src/core/types';

const entry = (date: string, kcal: number): Entry => ({
  id: `${date}-${kcal}`, date, createdAt: 0, source: 'manual',
  items: [{ name: 'x', grams: null, kcal, protein: 10 }],
});
const targets: TargetRecord[] = [{ from: '2026-12-01', tdee: 2500, target: 2000 }];
const profile: Profile = {
  sex: 'male', age: 30, heightCm: 180, weightKg: 90, goalKg: 80,
  activity: 'light', rate: 0.5, tdeeAdjustment: 0,
};

test('yerel gün', () => {
  expect(localDate(new Date(2026, 11, 28, 0, 30))).toBe('2026-12-28');
});

test('hafta pazartesi başlar', () => {
  for (const day of ['2026-12-27', '2026-12-21', '2026-12-24']) {
    const week = weekDates(day);
    expect([week[0], week[6]]).toEqual(['2026-12-21', '2026-12-27']);
  }
});

test('yıl geçişi', () => {
  expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
  expect(addDays('2027-01-01', -1)).toBe('2026-12-31');
});

test('eski gün eski hedefle', () => {
  const two = [...targets, { from: '2026-12-20', tdee: 2400, target: 1900 }];
  expect(targetFor('2026-12-19', two)?.target).toBe(2000);
  expect(targetFor('2026-12-20', two)?.target).toBe(1900);
  expect(targetFor('2026-11-01', two)?.target).toBe(2000);
  expect(targetFor('2026-12-01', [])).toBeNull();
});

test('günlük özet', () => {
  expect(daySummary('2026-12-21', [entry('2026-12-21', 800), entry('2026-12-21', 400), entry('2026-12-22', 9)], targets))
    .toEqual({ date: '2026-12-21', kcal: 1200, protein: 20, target: 2000, deficit: 1300 });
});

test('boş gün açığa katılmaz', () => {
  const week = weekSummary('2026-12-27', [entry('2026-12-21', 2000), entry('2026-12-22', 2000)], targets);
  expect(week.deficit).toBe(1000);
  expect(week.budget).toBe(14000);
  expect(week.eaten).toBe(4000);
  expect(week.remaining).toBe(10000);
  expect(week.days.map((d) => d.deficit)).toEqual([500, 500, null, null, null, null, null]);
});

function history(days: number) {
  const today = '2026-12-27';
  const entries: Entry[] = [];
  const weights: Weight[] = [];
  for (let i = 1; i <= days; i++) {
    entries.push(entry(addDays(today, -i), 2000));
    if ((i - 1) % 7 === 0) weights.push({ date: addDays(today, -i), kg: 90 });
  }
  return { today, entries, weights };
}

test('öneri', () => {
  const { today, entries, weights } = history(28);
  expect(suggestAdjustment(today, profile, entries, weights)).toEqual({ tdee: 2085, adjustment: -500 });
});

test('uygulanan öneri tekrar sorulmaz', () => {
  const { today, entries, weights } = history(28);
  expect(suggestAdjustment(today, { ...profile, tdeeAdjustment: -500 }, entries, weights)).toBeNull();
});

test('yetersiz veri', () => {
  const short = history(14);
  expect(suggestAdjustment(short.today, profile, short.entries, short.weights)).toBeNull();
  const sparse = history(28);
  expect(suggestAdjustment(sparse.today, profile, sparse.entries.slice(0, 10), sparse.weights)).toBeNull();
});

test('bitmemiş bugün haftalık açığa katılmaz', () => {
  const eaten = [entry('2026-12-21', 2000), entry('2026-12-22', 300)];
  const week = weekSummary('2026-12-22', eaten, targets, '2026-12-22');
  expect(week.deficit).toBe(500);
  expect(week.eaten).toBe(2300);
  expect(weekSummary('2026-12-22', eaten, targets, '2026-12-23').deficit).toBe(2700);
});
