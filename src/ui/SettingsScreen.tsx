import { useEffect, useState } from 'preact/hooks';
import type { Profile } from '../core/types';
import { exportBackup, importBackup } from '../data/backup';
import { getLocal, getProfile, listEntries, saveLocal, type Local } from '../data/db';
import { ProfileForm } from './ProfileForm';

const BACKUP_DAYS = 14;

export function SettingsScreen({ onChanged, onRestored }: { onChanged(): void; onRestored(): void }) {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [local, setLocal] = useState<Local | null>(null);
  const [remind, setRemind] = useState(false);
  const [message, setMessage] = useState('');
  const [version, setVersion] = useState(0);

  useEffect(() => {
    void (async () => {
      const l = await getLocal();
      setProfile(await getProfile());
      setLocal(l);
      const hasEntries = (await listEntries('0000-00-00', '9999-99-99')).length > 0;
      const old = !l.lastBackupAt || Date.now() - Date.parse(l.lastBackupAt) > BACKUP_DAYS * 86_400_000;
      setRemind(hasEntries && old);
    })().catch(() => setMessage('Veriler okunamadı. Uygulamayı kapatıp yeniden aç.'));
  }, [version]);

  if (!local || !profile) return null;

  async function update(patch: Partial<Local>) {
    setLocal({ ...local!, ...patch });
    await saveLocal(patch);
  }

  async function download() {
    setMessage('');
    const name = `kalori-yedek-${new Date().toISOString().slice(0, 10)}.json`;
    try {
      const file = new File([await exportBackup()], name, { type: 'application/json' });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file] });
      } else {
        const url = URL.createObjectURL(file);
        Object.assign(document.createElement('a'), { href: url, download: name }).click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      }
    } catch (error) {
      if ((error as Error).name !== 'AbortError') setMessage('Yedek alınamadı. Tekrar dene.');
      return;
    }
    await saveLocal({ lastBackupAt: new Date().toISOString() });
    setMessage('Yedek hazırlandı. Dosyayı güvenli bir yerde sakla.');
    setVersion((v) => v + 1);
  }

  async function restore(input: HTMLInputElement) {
    const file = input.files?.[0];
    input.value = '';
    if (!file || !confirm('Telefondaki tüm kayıtlar yedektekilerle değiştirilecek. Devam edilsin mi?')) return;
    try {
      await importBackup(await file.text());
      setMessage('Yedek geri yüklendi.');
      setProfile(null);
      setVersion((v) => v + 1);
      onRestored();
    } catch (error) {
      setMessage((error as Error).message);
    }
  }

  return (
    <>
      <h1>Ayarlar</h1>
      <h2>Profil</h2>
      <ProfileForm initial={profile} onSaved={() => { setVersion((v) => v + 1); onChanged(); }} />

      <h2>Yapay zekâ</h2>
      <label>
        Gemini API anahtarı
        <input type="password" autocomplete="off" value={local.apiKey}
          onInput={(e) => void update({ apiKey: e.currentTarget.value.trim() })} />
      </label>
      <label>
        Model
        <input autocapitalize="off" autocomplete="off" value={local.model}
          onInput={(e) => void update({ model: e.currentTarget.value.trim() })} />
      </label>
      <p class="note">
        Ücretsiz anahtarı <a href="https://aistudio.google.com/apikey" target="_blank" rel="noreferrer">aistudio.google.com</a> adresinden
        alabilirsin. Ücretsiz kotada gönderdiğin yazı ve fotoğrafları Google ürünlerini geliştirmek için kullanabilir.
      </p>

      <h2>Yedek</h2>
      {remind && <p class="warn">Uzun süredir yedek almadın.</p>}
      <button onClick={download}>Yedeği indir</button>
      <label>
        Yedeği geri yükle
        <input type="file" accept="application/json,.json" onChange={(e) => void restore(e.currentTarget)} />
      </label>
      {message && <p class="note">{message}</p>}
    </>
  );
}
