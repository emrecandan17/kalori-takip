export type Sex = 'female' | 'male';
export type Activity = 'low' | 'light' | 'moderate' | 'high';
export type Rate = 0.25 | 0.5 | 0.75;

export interface Profile {
  sex: Sex;
  age: number;
  heightCm: number;
  weightKg: number;
  goalKg: number;
  activity: Activity;
  rate: Rate;
  tdeeAdjustment: number;
  /** Elle belirlenen günlük su hedefi; yoksa kilodan hesaplanır. */
  waterMl?: number;
}

export interface Plan {
  bmr: number;
  tdee: number;
  target: number;
  effectiveRate: number;
  limited: boolean;
}

export interface FoodItem {
  name: string;
  grams: number | null;
  kcal: number;
  protein: number;
}

export type Meal = 'breakfast' | 'lunch' | 'dinner' | 'snack';

export interface Entry {
  id: string;
  date: string;
  createdAt: number;
  source: 'text' | 'photo' | 'manual';
  /** Öğün bölümleri eklenmeden önceki kayıtlarda yoktur. */
  meal?: Meal;
  items: FoodItem[];
}

export interface Weight {
  date: string;
  kg: number;
}

export interface TargetRecord {
  from: string;
  tdee: number;
  target: number;
}

export interface Water {
  date: string;
  /** Her eklenen miktar (ml); geri alınabilsin diye ayrı tutulur. */
  sips: number[];
}
