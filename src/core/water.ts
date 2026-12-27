import type { Profile } from './types';

/** Genel bir tahmin: kilo başına 35 ml, en çok 3,5 L. */
export function waterGoalMl(p: Profile): number {
  return p.waterMl ?? Math.min(3500, Math.round((p.weightKg * 35) / 100) * 100);
}
