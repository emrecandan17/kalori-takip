import { useEffect, useState } from 'preact/hooks';
import { addDays, localDate } from '../core/dates';
import { daySummary } from '../core/summary';
import type { Entry, TargetRecord } from '../core/types';
import { deleteEntry, listEntries, listTargets, saveEntry } from '../data/db';
import { AddFood } from './AddFood';
import { EntryEditor } from './EntryEditor';

const label = (date: string) =>
  new Date(`${date}T12:00`).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', weekday: 'long' });

export function TodayScreen({ onSettings }: { onSettings(): void }) {
  const [today, setToday] = useState(localDate);
  const [date, setDate] = useState(localDate);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [targets, setTargets] = useState<TargetRecord[]>([]);
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<Entry | null>(null);
  const [version, setVersion] = useState(0);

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
    void listEntries(date, date).then(setEntries);
    void listTargets().then(setTargets);
  }, [date, version]);

  const done = () => {
    setAdding(false);
    setEditing(null);
    setVersion((v) => v + 1);
  };

  if (adding) {
    return (
      <>
        <h1>Yemek ekle</h1>
        <p class="note">{label(date)}</p>
        <AddFood date={date} onDone={done} onSettings={onSettings} />
      </>
    );
  }

  if (editing) {
    return (
      <>
        <h1>Öğünü düzenle</h1>
        <EntryEditor items={editing.items} estimate={editing.source !== 'manual'}
          onSave={(items) => saveEntry({ ...editing, items }).then(done)} onCancel={done} />
        <button class="danger" onClick={() => {
          if (confirm('Bu öğün silinsin mi?')) void deleteEntry(editing.id).then(done);
        }}>Öğünü sil</button>
      </>
    );
  }

  const summary = daySummary(date, entries, targets);
  const left = summary.target - summary.kcal;

  return (
    <>
      <div class="row">
        <button class="narrow" aria-label="Önceki gün" onClick={() => setDate(addDays(date, -1))}>‹</button>
        <p style={{ textAlign: 'center' }}>{date === today ? 'Bugün' : label(date)}</p>
        <button class="narrow" aria-label="Sonraki gün" disabled={date >= today} onClick={() => setDate(addDays(date, 1))}>›</button>
      </div>

      <div class="card">
        <div class={left < 0 ? 'big error' : 'big'}>{Math.abs(left)}</div>
        <p>{left < 0 ? 'kcal aşıldı' : 'kcal kaldı'}</p>
        <p class="note">Yenen {summary.kcal} / {summary.target} kcal · Protein {String(summary.protein).replace('.', ',')} g</p>
      </div>

      <button class="primary" onClick={() => setAdding(true)}>Ekle</button>

      <h2>Öğünler</h2>
      {entries.length === 0 && <p class="note">Bu gün için kayıt yok.</p>}
      {entries.map((entry) => (
        <button class="entry" key={entry.id} onClick={() => setEditing(entry)}>
          <span>{entry.items.map((i) => i.name).join(', ')}</span>
          <strong>{Math.round(entry.items.reduce((s, i) => s + i.kcal, 0))}</strong>
        </button>
      ))}
    </>
  );
}
