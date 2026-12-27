import { PRESETS } from './meals';
import type { Entry, FoodItem, Meal } from './types';

/** Hazır listeden birlikte anlamlı olan öğünler. */
export const COMBOS: Record<Meal, string[][]> = {
  breakfast: [
    ['Haşlanmış yumurta', 'Beyaz peynir', 'Domates, salatalık', 'Ekmek (1 dilim)', 'Şekersiz çay'],
    ['Menemen (1 porsiyon)', 'Ekmek (1 dilim)', 'Şekersiz çay'],
    ['Haşlanmış yumurta', 'Zeytin (5 adet)', 'Domates, salatalık'],
    ['Kaşar peyniri', 'Domates, salatalık', 'Ekmek (1 dilim)', 'Şekersiz çay'],
    ['Haşlanmış yumurta', 'Domates, salatalık'],
    ['Beyaz peynir', 'Domates, salatalık', 'Şekersiz çay'],
  ],
  lunch: [
    ['Tavuk ızgara', 'Bulgur pilavı (1 porsiyon)', 'Çoban salata'],
    ['Mercimek çorbası (1 kase)', 'Ekmek (1 dilim)', 'Yoğurt (1 kase)'],
    ['Kuru fasulye (1 porsiyon)', 'Pirinç pilavı (1 porsiyon)', 'Ayran (1 bardak)'],
    ['Tavuk döner dürüm', 'Ayran (1 bardak)'],
    ['Tavuk ızgara', 'Çoban salata'],
    ['Mercimek çorbası (1 kase)', 'Çoban salata'],
    ['Yoğurt (1 kase)', 'Çoban salata'],
  ],
  dinner: [
    ['Izgara köfte', 'Çoban salata', 'Yoğurt (1 kase)'],
    ['Izgara balık', 'Çoban salata'],
    ['Tavuk sote', 'Cacık (1 kase)', 'Ekmek (1 dilim)'],
    ['Zeytinyağlı taze fasulye', 'Yoğurt (1 kase)', 'Ekmek (1 dilim)'],
    ['Etli sebze yemeği', 'Cacık (1 kase)'],
    ['Mercimek çorbası (1 kase)', 'Çoban salata'],
    ['Yoğurt (1 kase)', 'Çoban salata'],
  ],
  snack: [
    ['Elma', 'Badem (10 adet)'],
    ['Sade yoğurt', 'Ceviz (3 adet)'],
    ['Muz', 'Süt (1 bardak)'],
    ['Elma'], ['Mandalina'], ['Sade yoğurt'], ['Badem (10 adet)'],
  ],
};

export function nextMeal(hour: number, eaten: Meal[]): Meal {
  const byHour: Meal = hour < 11 ? 'breakfast' : hour < 15 ? 'lunch' : hour < 17 ? 'snack' : hour < 22 ? 'dinner' : 'snack';
  return eaten.includes(byHour) ? 'snack' : byHour;
}

const total = (items: FoodItem[]) => items.reduce((s, i) => s + i.kcal, 0);
const SNACK_LIMIT = 250;

/** Kalan kaloriye sığan en fazla üç öğün; offset ile sıradakiler gelir. */
export function suggestMeals(meal: Meal, left: number, entries: Entry[], offset: number): FoodItem[][] {
  const limit = meal === 'snack' ? Math.min(left, SNACK_LIMIT) : left;
  const ready = COMBOS[meal].map((names) => names.map((n) => PRESETS[meal].find((f) => f.name === n)!));
  const past = entries.filter((e) => e.meal === meal).sort((a, b) => b.createdAt - a.createdAt).slice(0, 20).map((e) => e.items);
  const seen = new Set<string>();
  const fitting = [...past.slice(0, 5), ...ready].filter((items) => {
    const signature = items.map((i) => i.name).join('|');
    if (seen.has(signature) || total(items) > limit) return false;
    seen.add(signature);
    return true;
  });
  const count = Math.min(3, fitting.length);
  return Array.from({ length: count }, (_, i) => fitting[(offset + i) % fitting.length]);
}
