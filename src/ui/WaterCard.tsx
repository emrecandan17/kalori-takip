import { useEffect, useState } from 'preact/hooks';
import { parseNumber } from '../core/calc';
import type { Water } from '../core/types';
import { getWater, updateWater } from '../data/db';
import { Icon } from './Icon';

const litres = (ml: number) => String(Math.round(ml / 100) / 10).replace('.', ',');

export function WaterCard({ date, goal }: { date: string; goal: number }) {
  const [water, setWater] = useState<Water>({ date, sips: [] });
  const [custom, setCustom] = useState<string | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    getWater(date).then(setWater, () => setError('Su kaydı okunamadı.'));
  }, [date]);

  async function change(next: (sips: number[]) => number[]) {
    try {
      setWater(await updateWater(date, next));
      setError('');
    } catch {
      setError('Kaydedilemedi. Tekrar dene.');
    }
  }

  function addCustom() {
    const ml = parseNumber(custom ?? '');
    if (ml === null || ml <= 0 || ml > 3000) {
      setError('1 ile 3000 ml arasında bir miktar yaz.');
      return;
    }
    setCustom(null);
    void change((s) => [...s, ml]);
  }

  const drunk = water.date === date ? water.sips.reduce((a, b) => a + b, 0) : 0;

  return (
    <section class="card">
      <div class="row">
        <Icon name="drop" />
        <h3>Su</h3>
        <p class="kcal"><strong>{litres(drunk)}</strong> / {litres(goal)} L</p>
      </div>
      <progress max={goal} value={Math.min(drunk, goal)} aria-label="İçilen su" />
      <div class="modes">
        <button onClick={() => void change((s) => [...s, 200])}>+1 bardak</button>
        <button onClick={() => void change((s) => [...s, 500])}>+500 ml</button>
        <button onClick={() => setCustom(custom === null ? '' : null)}>Miktar gir</button>
        <button disabled={!drunk} onClick={() => void change((s) => s.slice(0, -1))}>Geri al</button>
      </div>
      {custom !== null && (
        <div class="row">
          <input inputMode="numeric" placeholder="ml" aria-label="Miktar (ml)" value={custom} onInput={(e) => setCustom(e.currentTarget.value)} />
          <button class="primary" onClick={addCustom}>Ekle</button>
        </div>
      )}
      {drunk >= goal && <p class="note">Günlük su hedefine ulaştın.</p>}
      {error && <p class="error">{error}</p>}
    </section>
  );
}
