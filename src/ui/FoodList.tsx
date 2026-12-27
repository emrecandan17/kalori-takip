import { useEffect, useState } from 'preact/hooks';
import { frequentFoods, readyFoods } from '../core/meals';
import type { Entry, FoodItem, Meal } from '../core/types';
import { listEntries } from '../data/db';

/** Öğünün sık yenenleri ve hazır liste; birden fazla yiyecek seçilebilir. */
export function FoodList({ meal, onPick }: { meal: Meal; onPick(items: FoodItem[]): void }) {
  const [entries, setEntries] = useState<Entry[]>([]);
  const [picked, setPicked] = useState<FoodItem[]>([]);
  const [error, setError] = useState('');

  useEffect(() => {
    listEntries('0000-00-00', '9999-99-99').then(setEntries, () => setError('Kayıtlar okunamadı.'));
  }, []);
  useEffect(() => setPicked([]), [meal]);

  const frequent = frequentFoods(entries, meal, 10);
  const ready = readyFoods(meal, frequent);
  const has = (f: FoodItem) => picked.some((p) => p.name === f.name);
  const toggle = (f: FoodItem) => setPicked(has(f) ? picked.filter((p) => p.name !== f.name) : [...picked, f]);

  const group = (title: string, foods: FoodItem[]) => foods.length > 0 && (
    <>
      <h2>{title}</h2>
      {foods.map((f) => (
        <button type="button" key={f.name} class={has(f) ? 'entry picked' : 'entry'} aria-pressed={has(f)} onClick={() => toggle(f)}>
          <span>{has(f) ? '✓ ' : ''}{f.name}</span>
          <strong>{Math.round(f.kcal)}</strong>
        </button>
      ))}
    </>
  );

  return (
    <>
      {error && <p class="error">{error}</p>}
      {group('Sık yediklerin', frequent)}
      {group('Hazır liste', ready)}
      <p class="note">Kaloriler yaklaşıktır; sonraki adımda gramı değiştirebilirsin.</p>
      {picked.length > 0 && (
        <button type="button" class="primary sticky" onClick={() => onPick(picked)}>
          Seçilenleri ekle ({picked.length})
        </button>
      )}
    </>
  );
}
