import { useEffect, useState } from 'preact/hooks';
import { addDays, localDate, weekDates } from '../core/dates';
import { weekSummary } from '../core/summary';
import type { Entry, TargetRecord } from '../core/types';
import { listEntries, listTargets } from '../data/db';

const DAYS = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'];
const short = (date: string) => new Date(`${date}T12:00`).toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' });

export function WeekScreen() {
  const [date, setDate] = useState(localDate);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [targets, setTargets] = useState<TargetRecord[]>([]);
  const [error, setError] = useState('');
  const dates = weekDates(date);
  const isCurrent = dates.includes(localDate());

  useEffect(() => {
    Promise.all([listEntries(dates[0], dates[6]), listTargets()]).then(([e, t]) => {
      setEntries(e);
      setTargets(t);
      setError('');
    }, () => setError('Kayıtlar okunamadı. Uygulamayı kapatıp yeniden aç.'));
  }, [date]);

  const week = weekSummary(date, entries, targets);
  const max = Math.max(1, ...week.days.map((d) => Math.max(d.kcal, d.target))) * 1.15;
  const y = (kcal: number) => 150 - (kcal / max) * 140;

  return (
    <>
      <h1>Hafta</h1>
      {error && <p class="error">{error}</p>}
      <div class="row">
        <button class="narrow" aria-label="Önceki hafta" onClick={() => setDate(addDays(date, -7))}>‹</button>
        <p style={{ textAlign: 'center' }}>{short(dates[0])} – {short(dates[6])}</p>
        <button class="narrow" aria-label="Sonraki hafta" disabled={isCurrent} onClick={() => setDate(addDays(date, 7))}>›</button>
      </div>

      <div class="card">
        <svg viewBox="0 0 350 180" role="img" aria-label="Günlük kalori grafiği">
          {week.days.map((d, i) => {
            const x = i * 50;
            const logged = d.deficit !== null;
            return (
              <g key={d.date}>
                {logged && (
                  <rect x={x + 10} y={y(d.kcal)} width="30" height={150 - y(d.kcal)} rx="4"
                    fill={d.kcal > d.target ? 'var(--bad)' : 'var(--accent)'} />
                )}
                <line x1={x + 6} x2={x + 44} y1={y(d.target)} y2={y(d.target)} stroke="var(--muted)" stroke-dasharray="4 3" />
                <text x={x + 25} y={logged ? y(d.kcal) - 4 : 144} text-anchor="middle">{logged ? d.kcal : 'veri yok'}</text>
                <text x={x + 25} y="170" text-anchor="middle">{DAYS[i]}</text>
              </g>
            );
          })}
        </svg>
        <p class="note">Kesik çizgi günlük hedefindir.</p>
      </div>

      <div class="card">
        <p>Haftalık hedef: <strong>{week.budget} kcal</strong></p>
        <p>Yenen: <strong>{week.eaten} kcal</strong></p>
        <p>{week.remaining < 0 ? 'Aşılan' : 'Kalan'}: <strong>{Math.abs(week.remaining)} kcal</strong></p>
        <p>Oluşan {week.deficit < 0 ? 'fazla' : 'açık'}: <strong>{Math.abs(week.deficit)} kcal</strong></p>
        <p class="note">Açık, kayıt girdiğin ve bitmiş günlerden hesaplanır; bugün yarın eklenir.</p>
      </div>
    </>
  );
}
