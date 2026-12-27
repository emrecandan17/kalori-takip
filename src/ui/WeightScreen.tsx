import { useEffect, useState } from 'preact/hooks';
import { parseNumber } from '../core/calc';
import { addDays, localDate } from '../core/dates';
import { suggestAdjustment } from '../core/summary';
import type { Profile, Weight } from '../core/types';
import { deleteWeight, getProfile, listEntries, listWeights, refreshTarget, saveProfile, saveWeight } from '../data/db';

const text = (n: number) => String(Math.round(n * 10) / 10).replace('.', ',');

function Chart({ weights, goal }: { weights: Weight[]; goal: number }) {
  const values = [...weights.map((w) => w.kg), goal];
  const low = Math.min(...values) - 1;
  const high = Math.max(...values) + 1;
  const start = Date.parse(weights[0].date);
  const span = Date.parse(weights[weights.length - 1].date) - start;
  const x = (w: Weight) => (span ? 30 + ((Date.parse(w.date) - start) / span) * 310 : 185);
  const y = (kg: number) => 140 - ((kg - low) / (high - low)) * 130;
  return (
    <svg viewBox="0 0 350 150" role="img" aria-label="Kilo grafiği">
      <line x1="30" x2="340" y1={y(goal)} y2={y(goal)} stroke="var(--muted)" stroke-dasharray="4 3" />
      <text x="0" y={y(goal) + 4}>{text(goal)}</text>
      <polyline fill="none" stroke="var(--accent)" stroke-width="2.5" points={weights.map((w) => `${x(w)},${y(w.kg)}`).join(' ')} />
      {weights.map((w) => <circle key={w.date} cx={x(w)} cy={y(w.kg)} r="3.5" fill="var(--accent)" />)}
    </svg>
  );
}

export function WeightScreen({ onChanged }: { onChanged(): void }) {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [weights, setWeights] = useState<Weight[]>([]);
  const [suggestion, setSuggestion] = useState<{ tdee: number; adjustment: number } | null>(null);
  const [value, setValue] = useState('');
  const [date, setDate] = useState(localDate);
  const [error, setError] = useState('');
  const [version, setVersion] = useState(0);

  useEffect(() => {
    void (async () => {
      const today = localDate();
      const p = await getProfile();
      const w = await listWeights();
      const entries = await listEntries(addDays(today, -28), today);
      setProfile(p);
      setWeights(w);
      setSuggestion(p ? suggestAdjustment(today, p, entries, w) : null);
    })().catch(() => setError('Kayıtlar okunamadı. Uygulamayı kapatıp yeniden aç.'));
  }, [version]);

  if (!profile) return null;

  async function apply(next: Profile) {
    await saveProfile(next);
    await refreshTarget(next);
  }

  // Yazma işleminden sonra ekranı yeniler; hata olursa söyler.
  async function change(work: () => Promise<void>) {
    try {
      await work();
      setError('');
    } catch {
      setError('Kaydedilemedi. Uygulamayı kapatıp yeniden aç.');
    }
    setVersion((v) => v + 1);
    onChanged();
  }

  /** Hedef her zaman en yeni tarihli tartıya göre hesaplanır. */
  async function applyLatest() {
    const latest = (await listWeights()).at(-1);
    if (latest) await apply({ ...profile!, weightKg: latest.kg });
  }

  async function submit(event: Event) {
    event.preventDefault();
    const kg = parseNumber(value);
    if (kg === null || kg < 30 || kg > 300) {
      setError('Kilo 30 ile 300 kg arasında olmalı.');
      return;
    }
    if (!date || date > localDate()) {
      setError('Tarih bugün ya da öncesi olmalı.');
      return;
    }
    await change(async () => {
      await saveWeight({ date, kg });
      setValue('');
      await applyLatest();
    });
  }

  function remove(w: Weight) {
    if (!confirm(`${text(w.kg)} kg tartısı silinsin mi?`)) return;
    void change(async () => {
      await deleteWeight(w.date);
      await applyLatest();
    });
  }

  const current = weights.at(-1)?.kg ?? profile.weightKg;
  const left = current - profile.goalKg;

  return (
    <>
      <h1>Kilo</h1>
      <div class="card">
        <div class="big">{text(current)} kg</div>
        <p>{left > 0 ? `Hedefe ${text(left)} kg kaldı` : 'Hedef kilondasın'}</p>
      </div>

      <form onSubmit={submit}>
        <label>
          Tarih
          <input type="date" max={localDate()} value={date} onInput={(e) => setDate(e.currentTarget.value)} />
        </label>
        <label>
          Tartı (kg)
          <input inputMode="decimal" value={value} onInput={(e) => setValue(e.currentTarget.value)} />
        </label>
        {error && <p class="error">{error}</p>}
        <button class="primary" type="submit">Tartıyı kaydet</button>
      </form>

      {suggestion && (
        <div class="card">
          <p>Kayıtlarına göre günlük harcaman yaklaşık <strong>{suggestion.tdee} kcal</strong>. Uygulayayım mı?</p>
          <button class="primary" onClick={() => void change(() => apply({ ...profile, tdeeAdjustment: suggestion.adjustment }))}>Uygula</button>
          <button onClick={() => setSuggestion(null)}>Şimdi değil</button>
        </div>
      )}

      {weights.length > 0 && (
        <>
          <h2>Grafik</h2>
          <div class="card"><Chart weights={weights} goal={profile.goalKg} /></div>
          <h2>Tartılar</h2>
          {[...weights].reverse().map((w) => (
            <div class="row" key={w.date}>
              <p>{new Date(`${w.date}T12:00`).toLocaleDateString('tr-TR')} · {text(w.kg)} kg</p>
              <button class="danger narrow" onClick={() => remove(w)}>Sil</button>
            </div>
          ))}
        </>
      )}
    </>
  );
}
