import { expect, test } from 'vitest';
import { validateProfile } from '../src/core/calc';
import type { Profile } from '../src/core/types';
import { waterGoalMl } from '../src/core/water';

const profile: Profile = {
  sex: 'female', age: 28, heightCm: 165, weightKg: 70, goalKg: 60,
  activity: 'light', rate: 0.5, tdeeAdjustment: 0,
};

test('su hedefi kilo başına 35 ml, en çok 3,5 L', () => {
  expect(waterGoalMl(profile)).toBe(2500);
  expect(waterGoalMl({ ...profile, weightKg: 130 })).toBe(3500);
  expect(waterGoalMl({ ...profile, waterMl: 1500 })).toBe(1500);
});

test('elle girilen su hedefi sınır içinde olmalı', () => {
  expect(validateProfile({ ...profile, waterMl: 2000 })).toEqual([]);
  for (const waterMl of [100, 20000, NaN]) expect(validateProfile({ ...profile, waterMl })).not.toEqual([]);
});
