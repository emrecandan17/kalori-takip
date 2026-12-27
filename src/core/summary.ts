import { computePlan, KCAL_PER_KG } from './calc';
import { addDays, localDate, weekDates } from './dates';
import type { Entry, Profile, TargetRecord, Weight } from './types';

export interface DaySummary {
  date: string;
  kcal: number;
  protein: number;
  target: number;
  deficit: number | null;
}

export interface WeekSummary {
  days: DaySummary[];
  budget: number;
  eaten: number;
  remaining: number;
  deficit: number;
}

export function targetFor(date: string, targets: TargetRecord[]): TargetRecord | null {
  const sorted = [...targets].sort((a, b) => a.from.localeCompare(b.from));
  return sorted.filter((t) => t.from <= date).pop() ?? sorted[0] ?? null;
}

const sum = (numbers: number[]) => numbers.reduce((a, b) => a + b, 0);

export function daySummary(date: string, entries: Entry[], targets: TargetRecord[]): DaySummary {
  const items = entries.filter((e) => e.date === date).flatMap((e) => e.items);
  const kcal = Math.round(sum(items.map((i) => i.kcal)));
  const protein = Math.round(sum(items.map((i) => i.protein)) * 10) / 10;
  const record = targetFor(date, targets);
  return {
    date, kcal, protein,
    target: record?.target ?? 0,
    deficit: items.length && record ? record.tdee - kcal : null,
  };
}

export function weekSummary(
  date: string, entries: Entry[], targets: TargetRecord[], today: string = localDate(),
): WeekSummary {
  const days = weekDates(date).map((d) => daySummary(d, entries, targets));
  const budget = sum(days.map((d) => d.target));
  const eaten = sum(days.map((d) => d.kcal));
  // Bitmemiş gün açık sayılmaz; yoksa sabah kahvaltısı büyük açık gösterir.
  const deficit = sum(days.filter((d) => d.date < today).map((d) => d.deficit ?? 0));
  return { days, budget, eaten, remaining: budget - eaten, deficit };
}

/** Gerçek kilo değişiminden günlük harcamayı tahmin eder (son 28 gün, bugün hariç). */
export function suggestAdjustment(
  today: string, profile: Profile, entries: Entry[], weights: Weight[],
): { tdee: number; adjustment: number } | null {
  const from = addDays(today, -28);
  const points = weights.filter((w) => w.date >= from && w.date < today).sort((a, b) => a.date.localeCompare(b.date));
  if (points.length < 4) return null;

  const first = points[0].date;
  const last = points[points.length - 1].date;
  const dayNumber = (date: string) => Math.round((Date.parse(date) - Date.parse(first)) / 86_400_000);
  const span = dayNumber(last);
  if (span < 21) return null;

  const inRange = entries.filter((e) => e.date >= first && e.date <= last);
  const loggedDays = new Set(inRange.map((e) => e.date)).size;
  if (loggedDays < 0.8 * (span + 1)) return null;

  const xs = points.map((p) => dayNumber(p.date));
  const meanX = sum(xs) / xs.length;
  const meanY = sum(points.map((p) => p.kg)) / points.length;
  const slope =
    sum(points.map((p, i) => (xs[i] - meanX) * (p.kg - meanY))) / sum(xs.map((x) => (x - meanX) ** 2));

  const intake = sum(inRange.flatMap((e) => e.items).map((i) => i.kcal)) / loggedDays;
  const formula = computePlan({ ...profile, tdeeAdjustment: 0 }).tdee;
  const raw = Math.round(intake - slope * KCAL_PER_KG - formula);
  const adjustment = Math.max(-500, Math.min(500, raw));
  if (Math.abs(adjustment - profile.tdeeAdjustment) < 100) return null;
  return { tdee: formula + adjustment, adjustment };
}
