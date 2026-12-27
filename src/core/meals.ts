import type { Entry, FoodItem, Meal } from './types';

export const MEALS: Record<Meal, string> = {
  breakfast: 'Kahvaltı',
  lunch: 'Öğle Yemeği',
  dinner: 'Akşam Yemeği',
  snack: 'Atıştırmalık',
};

const food = (name: string, grams: number, kcal: number, protein: number): FoodItem => ({ name, grams, kcal, protein });

/** Tipik porsiyon için yaklaşık değerler. */
export const PRESETS: Record<Meal, FoodItem[]> = {
  breakfast: [
    food('Haşlanmış yumurta', 50, 75, 6),
    food('Beyaz peynir', 30, 80, 5),
    food('Kaşar peyniri', 30, 105, 7),
    food('Zeytin (5 adet)', 20, 35, 0),
    food('Ekmek (1 dilim)', 30, 80, 3),
    food('Simit', 100, 290, 9),
    food('Domates, salatalık', 150, 30, 1),
    food('Bal (1 tatlı kaşığı)', 10, 30, 0),
    food('Tereyağı (1 tatlı kaşığı)', 8, 60, 0),
    food('Menemen (1 porsiyon)', 200, 220, 11),
    food('Şekersiz çay', 200, 2, 0),
  ],
  lunch: [
    food('Mercimek çorbası (1 kase)', 250, 170, 9),
    food('Tavuk ızgara', 150, 240, 45),
    food('Pirinç pilavı (1 porsiyon)', 150, 240, 4),
    food('Bulgur pilavı (1 porsiyon)', 150, 190, 6),
    food('Makarna (1 porsiyon)', 200, 310, 11),
    food('Kuru fasulye (1 porsiyon)', 200, 260, 13),
    food('Çoban salata', 200, 90, 2),
    food('Yoğurt (1 kase)', 150, 95, 5),
    food('Ayran (1 bardak)', 200, 75, 4),
    food('Ekmek (1 dilim)', 30, 80, 3),
    food('Tavuk döner dürüm', 250, 500, 28),
  ],
  dinner: [
    food('Izgara köfte', 120, 300, 22),
    food('Tavuk sote', 200, 280, 32),
    food('Izgara balık', 150, 250, 30),
    food('Etli sebze yemeği', 250, 260, 16),
    food('Zeytinyağlı taze fasulye', 200, 180, 4),
    food('Mercimek çorbası (1 kase)', 250, 170, 9),
    food('Pirinç pilavı (1 porsiyon)', 150, 240, 4),
    food('Cacık (1 kase)', 200, 90, 5),
    food('Çoban salata', 200, 90, 2),
    food('Yoğurt (1 kase)', 150, 95, 5),
    food('Ekmek (1 dilim)', 30, 80, 3),
  ],
  snack: [
    food('Elma', 180, 95, 0),
    food('Muz', 120, 105, 1),
    food('Ceviz (3 adet)', 15, 100, 2),
    food('Badem (10 adet)', 12, 70, 3),
    food('Sade yoğurt', 150, 95, 5),
    food('Süt (1 bardak)', 200, 120, 7),
    food('Bisküvi (3 adet)', 30, 140, 2),
    food('Sütlü çikolata (4 kare)', 25, 135, 2),
    food('Türk kahvesi (sade)', 70, 5, 0),
    food('Çay (1 şekerli)', 200, 20, 0),
    food('Mandalina', 90, 45, 1),
  ],
};

const key = (name: string) => name.trim().toLocaleLowerCase('tr');

/** O öğünde en çok yenenler; eşitlikte en son yenen önce. Değerler son girişten alınır. */
export function frequentFoods(entries: Entry[], meal: Meal, limit: number): FoodItem[] {
  const found = new Map<string, { item: FoodItem; count: number; last: number }>();
  for (const e of [...entries].filter((x) => x.meal === meal).sort((a, b) => a.createdAt - b.createdAt)) {
    for (const item of e.items) {
      const count = (found.get(key(item.name))?.count ?? 0) + 1;
      found.set(key(item.name), { item, count, last: e.createdAt });
    }
  }
  return [...found.values()]
    .sort((a, b) => b.count - a.count || b.last - a.last)
    .slice(0, limit)
    .map((f) => f.item);
}

export function readyFoods(meal: Meal, frequent: FoodItem[]): FoodItem[] {
  const taken = new Set(frequent.map((f) => key(f.name)));
  return PRESETS[meal].filter((f) => !taken.has(key(f.name)));
}

/** iPhone'da ana ekran uygulaması yerine tarayıcıda açıldıysa uyarılır. */
export function needsInstallHint(userAgent: string, standalone: boolean): boolean {
  return /iPhone|iPad/.test(userAgent) && !standalone;
}
