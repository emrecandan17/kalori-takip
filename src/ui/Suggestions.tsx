import { useEffect, useMemo, useState } from 'preact/hooks';
import { suggestAi } from '../ai/gemini';
import { MEALS } from '../core/meals';
import { once } from '../core/once';
import { nextMeal, suggestMeals } from '../core/suggest';
import type { Entry, FoodItem, Meal } from '../core/types';
import { getLocal, listEntries } from '../data/db';

interface Props {
  left: number;
  eaten: Meal[];
  onChoose(meal: Meal, items: FoodItem[]): void;
}

export function Suggestions({ left, eaten, onChoose }: Props) {
  const [history, setHistory] = useState<Entry[]>([]);
  const [offset, setOffset] = useState(0);
  const [ai, setAi] = useState<{ meal: Meal; options: FoodItem[][] } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const meal = nextMeal(new Date().getHours(), eaten);

  useEffect(() => {
    listEntries('0000-00-00', '9999-99-99').then(setHistory, () => {});
  }, []);
  // Kalan kalori değişince eski yapay zekâ önerisi geçersizdir.
  useEffect(() => setAi(null), [left, meal]);

  const ask = useMemo(() => once(async (forMeal: Meal, kcal: number) => {
    setError('');
    setBusy(true);
    try {
      const { apiKey, model } = await getLocal();
      if (!apiKey) {
        setError('Yapay zekâ için önce Ayarlar’dan Gemini anahtarını gir.');
        return;
      }
      setAi({ meal: forMeal, options: await suggestAi(forMeal, kcal, { apiKey, model }) });
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }), []);

  if (left < 80) {
    return (
      <section class="card">
        <h3>Öneri</h3>
        <p class="note">Bugünkü kalorin doldu. Susadıysan su ya da şekersiz bir içecek iyi gider.</p>
      </section>
    );
  }

  const options = ai?.options ?? suggestMeals(meal, left, history, offset);
  return (
    <section class="card">
      <h3>Sana öneriler</h3>
      <p class="note">{MEALS[meal]} · {left} kcal kaldı</p>
      {options.map((items, i) => (
        <button class="entry" key={i} onClick={() => onChoose(meal, items)}>
          <span>{items.map((f) => f.name).join(' + ')}</span>
          <strong>≈ {Math.round(items.reduce((s, f) => s + f.kcal, 0))}</strong>
        </button>
      ))}
      {!options.length && <p class="note">Hazır listede kalan kalorine uyan bir öğün yok.</p>}
      <div class="modes">
        <button onClick={() => { setAi(null); setOffset(offset + 3); }}>Başka öneri</button>
        <button disabled={busy} onClick={() => void ask(meal, left)}>{busy ? 'Soruluyor…' : 'Yapay zekâdan öneri al'}</button>
      </div>
      {error && <p class="error">{error}</p>}
    </section>
  );
}
