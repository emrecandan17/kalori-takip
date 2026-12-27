import { useMemo, useState } from 'preact/hooks';
import { parseCalories, parseNumber, scaleItem } from '../core/calc';
import { once } from '../core/once';
import type { FoodItem } from '../core/types';

interface Row {
  base: FoodItem;
  name: string;
  grams: string;
  kcal: string;
  protein: string;
}

const text = (n: number | null) => (n === null || Number.isNaN(n) ? '' : String(n).replace('.', ','));
const toRow = (i: FoodItem): Row => ({ base: i, name: i.name, grams: text(i.grams), kcal: text(i.kcal), protein: text(i.protein) });

function toItem(row: Row): FoodItem | null {
  const name = row.name.trim();
  const kcal = parseCalories(row.kcal);
  const protein = row.protein.trim() ? parseNumber(row.protein) : 0;
  const grams = row.grams.trim() ? parseNumber(row.grams) : null;
  if (!name || kcal === null || protein === null || (row.grams.trim() && grams === null)) return null;
  return { name, grams, kcal, protein };
}

export function EntryEditor(props: {
  items: FoodItem[];
  estimate: boolean;
  onSave(items: FoodItem[]): Promise<void>;
  onCancel(): void;
}) {
  const [rows, setRows] = useState(() => props.items.map(toRow));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const change = (index: number, field: 'name' | 'grams' | 'kcal' | 'protein', value: string) => {
    setError('');
    setRows((all) => all.map((row, i) => {
      if (i !== index) return row;
      const next = { ...row, [field]: value };
      const grams = parseNumber(value);
      if (field === 'grams' && grams !== null && row.base.grams) {
        const scaled = scaleItem(row.base, grams);
        return { ...next, kcal: text(scaled.kcal), protein: text(scaled.protein) };
      }
      // Elle düzeltilen değerler sonraki gram değişiminin temeli olur.
      const item = toItem(next);
      return field !== 'grams' && item ? { ...next, base: item } : next;
    }));
  };

  const save = useMemo(() => once(async (current: Row[], onSave: (items: FoodItem[]) => Promise<void>) => {
    const items = current.map(toItem);
    if (items.some((i) => i === null)) {
      setError('Her satırda ad ve kalori olmalı; sayıları kontrol et.');
      return;
    }
    setBusy(true);
    try {
      await onSave(items as FoodItem[]);
    } catch {
      setError('Kaydedilemedi. Tekrar dene.');
    } finally {
      setBusy(false);
    }
  }), []);

  const total = rows.reduce((sum, r) => sum + (parseCalories(r.kcal) ?? 0), 0);

  return (
    <div>
      {props.estimate && <p><span class="tag">tahmin</span> <span class="note">Kontrol edip düzeltebilirsin.</span></p>}
      {rows.map((row, i) => (
        <div class="card" key={i}>
          <label>Yiyecek<input value={row.name} onInput={(e) => change(i, 'name', e.currentTarget.value)} /></label>
          <div class="row">
            <label>Gram<input inputMode="decimal" value={row.grams} onInput={(e) => change(i, 'grams', e.currentTarget.value)} /></label>
            <label>Kalori<input inputMode="decimal" value={row.kcal} onInput={(e) => change(i, 'kcal', e.currentTarget.value)} /></label>
            <label>Protein (g)<input inputMode="decimal" value={row.protein} onInput={(e) => change(i, 'protein', e.currentTarget.value)} /></label>
          </div>
          {rows.length > 1 && (
            <button class="danger" onClick={() => setRows(rows.filter((_, j) => j !== i))}>Çıkar</button>
          )}
        </div>
      ))}
      <p>Toplam: <strong>{Math.round(total)} kcal</strong></p>
      {error && <p class="error">{error}</p>}
      <button class="primary" disabled={busy} onClick={() => void save(rows, props.onSave)}>Kaydet</button>
      <button onClick={props.onCancel}>Vazgeç</button>
    </div>
  );
}
