import { useEffect, useState } from 'preact/hooks';
import { addDays, localDate } from '../core/dates';
import { daySummary } from '../core/summary';
import { MEALS } from '../core/meals';
import type { Entry, FoodItem, Meal, Profile, TargetRecord } from '../core/types';
import { waterGoalMl } from '../core/water';
import { deleteEntry, getProfile, listEntries, listTargets, saveEntry } from '../data/db';
import { AddFood } from './AddFood';
import { EntryEditor } from './EntryEditor';
import { Icon } from './Icon';
import { MealSelect } from './MealSelect';
import { Suggestions } from './Suggestions';
import { WaterCard } from './WaterCard';

const label = (date: string) =>
  new Date(`${date}T12:00`).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', weekday: 'long' });

export function TodayScreen({ active, onSettings }: { active: boolean; onSettings(): void }) {
  const [today, setToday] = useState(localDate);
  const [date, setDate] = useState(localDate);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [targets, setTargets] = useState<TargetRecord[]>([]);
  const [adding, setAdding] = useState<Meal | null>(null);
  const [editing, setEditing] = useState<Entry | null>(null);
  const [version, setVersion] = useState(0);
  const [error, setError] = useState('');
  const [profile, setProfile] = useState<Profile | null>(null);
  const [chosen, setChosen] = useState<{ meal: Meal; items: FoodItem[] } | null>(null);

  // Uygulama gece yarısını açık geçirirse yeni güne geç.
  useEffect(() => {
    const refresh = () => {
      const now = localDate();
      if (now === today) return;
      setToday(now);
      setDate((d) => (d === today ? now : d));
    };
    document.addEventListener('visibilitychange', refresh);
    return () => document.removeEventListener('visibilitychange', refresh);
  }, [today]);

  useEffect(() => {
    if (!active) return;
    Promise.all([listEntries(date, date), listTargets(), getProfile()]).then(([e, t, p]) => {
      setProfile(p);
      setEntries(e);
      setTargets(t);
      setError('');
    }, () => setError('Kayıtlar okunamadı. Uygulamayı kapatıp yeniden aç.'));
  }, [date, version, active]);

  const done = () => {
    setAdding(null);
    setEditing(null);
    setChosen(null);
    setVersion((v) => v + 1);
  };

  if (adding) {
    return (
      <>
        <h1>Yemek ekle</h1>
        <p class="note">{label(date)}</p>
        <AddFood date={date} initialMeal={adding} onDone={done} onSettings={onSettings} />
      </>
    );
  }

  if (chosen) {
    return (
      <>
        <h1>Öneriyi ekle</h1>
        <MealSelect value={chosen.meal} onChange={(meal) => setChosen({ ...chosen, meal })} />
        <EntryEditor items={chosen.items} estimate onCancel={done}
          onSave={(items) => saveEntry({ id: crypto.randomUUID(), date, createdAt: Date.now(), source: 'manual', meal: chosen.meal, items }).then(done)} />
      </>
    );
  }

  if (editing) {
    return (
      <>
        <h1>Öğünü düzenle</h1>
        <MealSelect value={editing.meal} onChange={(meal) => setEditing({ ...editing, meal })} />
        <EntryEditor items={editing.items} estimate={editing.source !== 'manual'}
          onSave={(items) => saveEntry({ ...editing, items }).then(done)} onCancel={done} />
        <button class="danger" onClick={() => {
          if (!confirm('Bu öğün silinsin mi?')) return;
          deleteEntry(editing.id).then(done, () => setError('Silinemedi. Tekrar dene.'));
        }}>Öğünü sil</button>
        {error && <p class="error">{error}</p>}
      </>
    );
  }

  const total = (list: Entry[]) => Math.round(list.flatMap((e) => e.items).reduce((s, i) => s + i.kcal, 0));
  const row = (entry: Entry) => (
    <button class="entry" key={entry.id} onClick={() => setEditing(entry)}>
      <span>{entry.items.map((i) => i.name).join(', ')}</span>
      <strong>{total([entry])}</strong>
    </button>
  );

  const summary = daySummary(date, entries, targets);
  const left = summary.target - summary.kcal;
  const deficit = summary.deficit;

  return (
    <>
      <div class="row">
        <button class="narrow" aria-label="Önceki gün" onClick={() => setDate(addDays(date, -1))}>‹</button>
        <p style={{ textAlign: 'center' }}>{date === today ? 'Bugün' : label(date)}</p>
        <button class="narrow" aria-label="Sonraki gün" disabled={date >= today} onClick={() => setDate(addDays(date, 1))}>›</button>
      </div>

      <div class="card">
        <div class="totals">
          <div>
            <Icon name="flame" />
            <div class={left < 0 ? 'big error' : 'big'}>{Math.abs(left)}</div>
            <p>{left < 0 ? 'kcal aşıldı' : 'kcal kaldı'}</p>
          </div>
          <div>
            <Icon name="meal" />
            <div class="big">{summary.kcal}</div>
            <p>kcal alındı</p>
          </div>
        </div>
        <p class="note">Hedef {summary.target} kcal · Protein {String(summary.protein).replace('.', ',')} g</p>
        {deficit !== null && (
          <p class="note">
            {date === today ? 'Gün böyle biterse ' : 'Bu günün '}
            {deficit < 0 ? 'fazlası' : 'açığı'}: {Math.abs(deficit)} kcal
          </p>
        )}
      </div>
      {error && <p class="error">{error}</p>}

      {profile && <WaterCard date={date} goal={waterGoalMl(profile)} />}

      {(Object.keys(MEALS) as Meal[]).map((meal) => {
        const own = entries.filter((e) => e.meal === meal);
        return (
          <section class="card" key={meal}>
            <div class="row">
              <h3>{MEALS[meal]}</h3>
              <p class="kcal">{own.length ? `${total(own)} kcal` : '—'}</p>
              <button class="narrow primary" aria-label={`${MEALS[meal]} ekle`} onClick={() => setAdding(meal)}>+</button>
            </div>
            {own.map(row)}
          </section>
        );
      })}
      {entries.some((e) => !e.meal) && (
        <section class="card">
          <h3>Diğer</h3>
          {entries.filter((e) => !e.meal).map(row)}
        </section>
      )}
      {date === today && summary.target > 0 && (
        <Suggestions key={version} left={left} eaten={entries.flatMap((e) => e.meal ?? [])}
          onChoose={(meal, items) => setChosen({ meal, items })} />
      )}
    </>
  );
}
