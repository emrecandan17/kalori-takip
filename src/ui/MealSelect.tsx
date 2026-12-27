import { MEALS } from '../core/meals';
import type { Meal } from '../core/types';

export function MealSelect({ value, onChange }: { value: Meal | undefined; onChange(meal: Meal): void }) {
  return (
    <label>
      Öğün
      <select value={value ?? ''} onChange={(e) => onChange(e.currentTarget.value as Meal)}>
        {value === undefined && <option value="">Seç</option>}
        {Object.entries(MEALS).map(([id, name]) => <option key={id} value={id}>{name}</option>)}
      </select>
    </label>
  );
}
