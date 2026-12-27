import { useMemo, useState } from 'preact/hooks';
import { AiError, analyzeFood } from '../ai/gemini';
import { prepareImage } from '../ai/image';
import { once } from '../core/once';
import type { Entry, FoodItem, Meal } from '../core/types';
import { getLocal, saveEntry } from '../data/db';
import { EntryEditor } from './EntryEditor';
import { FoodList } from './FoodList';
import { MealSelect } from './MealSelect';

const MODES = { list: 'Sık yenenler', photo: 'Fotoğraf', text: 'Yazarak', manual: 'Elle' } as const;
type Mode = keyof typeof MODES;

interface Props {
  date: string;
  initialMeal: Meal;
  onDone(): void;
  onSettings(): void;
}

export function AddFood({ date, initialMeal, onDone, onSettings }: Props) {
  const [meal, setMeal] = useState<Meal>(initialMeal);
  const [mode, setMode] = useState<Mode>('list');
  const [description, setDescription] = useState('');
  const [note, setNote] = useState('');
  const [photo, setPhoto] = useState<File | null>(null);
  const [draft, setDraft] = useState<{ items: FoodItem[]; source: Entry['source'] } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [noKey, setNoKey] = useState(false);

  const save = (items: FoodItem[], source: Entry['source']) =>
    saveEntry({ id: crypto.randomUUID(), date, createdAt: Date.now(), source, meal, items }).then(onDone);

  const analyze = useMemo(() => once(async (source: 'text' | 'photo', text: string, file: File | null) => {
    setError('');
    setNoKey(false);
    setBusy(true);
    try {
      const { apiKey, model } = await getLocal();
      if (!apiKey) {
        setNoKey(true);
        return;
      }
      const imageBase64 = source === 'photo' ? await prepareImage(file!) : undefined;
      setDraft({ items: await analyzeFood({ text, imageBase64 }, { apiKey, model }), source });
    } catch (e) {
      setError(e instanceof AiError || e instanceof Error ? e.message : 'Bir sorun oldu. Tekrar dene.');
    } finally {
      setBusy(false);
    }
  }), []);

  if (draft) {
    // Hazır listeden gelen değerler de yaklaşıktır.
    return (
      <>
        <MealSelect value={meal} onChange={setMeal} />
        <EntryEditor items={draft.items} estimate
          onSave={(items) => save(items, draft.source)} onCancel={() => setDraft(null)} />
      </>
    );
  }

  const pick = (next: Mode) => {
    setMode(next);
    setError('');
    setNoKey(false);
  };

  return (
    <div>
      <MealSelect value={meal} onChange={setMeal} />
      <div class="modes">
        {(Object.keys(MODES) as Mode[]).map((m) => (
          <button key={m} class={m === mode ? 'primary' : ''} onClick={() => pick(m)}>{MODES[m]}</button>
        ))}
      </div>

      {mode === 'list' && <FoodList meal={meal} onPick={(items) => setDraft({ items, source: 'manual' })} />}

      {mode === 'text' && (
        <>
          <label>
            Ne yedin?
            <textarea value={description} placeholder="2 yumurta, 1 dilim ekmek"
              onInput={(e) => setDescription(e.currentTarget.value)} />
          </label>
          <button class="primary" disabled={busy || !description.trim()}
            onClick={() => void analyze('text', description, null)}>
            {busy ? 'Hesaplanıyor…' : 'Hesapla'}
          </button>
        </>
      )}

      {mode === 'photo' && (
        <>
          <label>
            Fotoğraf
            <input type="file" accept="image/*" onChange={(e) => setPhoto(e.currentTarget.files?.[0] ?? null)} />
          </label>
          {photo && <p class="note">Seçilen: {photo.name}</p>}
          <label>
            Not (isteğe bağlı)
            <input value={note} placeholder="tabak küçük, yağlı" onInput={(e) => setNote(e.currentTarget.value)} />
          </label>
          <button class="primary" disabled={busy || !photo} onClick={() => void analyze('photo', note, photo)}>
            {busy ? 'Hesaplanıyor…' : 'Hesapla'}
          </button>
        </>
      )}

      {mode === 'manual' && (
        <EntryEditor items={[{ name: '', grams: null, kcal: NaN, protein: NaN }]}
          estimate={false} onSave={(items) => save(items, 'manual')} onCancel={onDone} />
      )}

      {noKey && (
        <>
          <p class="warn">Yapay zekâ için önce Ayarlar’dan Gemini anahtarını gir.</p>
          <button onClick={onSettings}>Ayarlar’a git</button>
        </>
      )}
      {error && (
        <>
          <p class="error">{error}</p>
          <button onClick={() => pick('manual')}>Elle gir</button>
        </>
      )}
      {mode !== 'manual' && <button onClick={onDone}>Vazgeç</button>}
    </div>
  );
}
