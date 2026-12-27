import { useEffect, useMemo, useState } from 'preact/hooks';
import { AiError, analyzeFood } from '../ai/gemini';
import { prepareImage } from '../ai/image';
import { once } from '../core/once';
import type { Entry, FoodItem } from '../core/types';
import { getLocal, recentEntries, saveEntry } from '../data/db';
import { EntryEditor } from './EntryEditor';

const MODES = { text: 'Yazı', photo: 'Fotoğraf', manual: 'Elle', recent: 'Son yenenler' } as const;
type Mode = keyof typeof MODES;

interface Props {
  date: string;
  onDone(): void;
  onSettings(): void;
}

export function AddFood({ date, onDone, onSettings }: Props) {
  const [mode, setMode] = useState<Mode>('text');
  const [description, setDescription] = useState('');
  const [note, setNote] = useState('');
  const [photo, setPhoto] = useState<File | null>(null);
  const [draft, setDraft] = useState<{ items: FoodItem[]; source: Entry['source'] } | null>(null);
  const [recent, setRecent] = useState<Entry[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [noKey, setNoKey] = useState(false);

  useEffect(() => { recentEntries(15).then(setRecent, () => setError('Kayıtlar okunamadı.')); }, []);

  const save = (items: FoodItem[], source: Entry['source']) =>
    saveEntry({ id: crypto.randomUUID(), date, createdAt: Date.now(), source, items }).then(onDone);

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

  const repeat = useMemo(() => once((entry: Entry) =>
    save(entry.items, entry.source).catch(() => setError('Kaydedilemedi. Tekrar dene.'))), [date]);

  if (draft) {
    return (
      <EntryEditor items={draft.items} estimate={draft.source !== 'manual'}
        onSave={(items) => save(items, draft.source)} onCancel={() => setDraft(null)} />
    );
  }

  const pick = (next: Mode) => {
    setMode(next);
    setError('');
    setNoKey(false);
  };

  return (
    <div>
      <div class="row">
        {(Object.keys(MODES) as Mode[]).map((m) => (
          <button key={m} class={m === mode ? 'primary' : ''} onClick={() => pick(m)}>{MODES[m]}</button>
        ))}
      </div>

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

      {mode === 'recent' && (
        recent.length ? recent.map((entry) => (
          <button class="entry" key={entry.id} onClick={() => void repeat(entry)}>
            <span>{entry.items.map((i) => i.name).join(', ')}</span>
            <strong>{Math.round(entry.items.reduce((s, i) => s + i.kcal, 0))}</strong>
          </button>
        )) : <p class="note">Henüz kayıt yok.</p>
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
