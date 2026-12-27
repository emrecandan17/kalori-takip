import { useEffect, useState } from 'preact/hooks';
import { needsInstallHint } from '../core/meals';
import type { Profile } from '../core/types';
import { getProfile } from '../data/db';
import { ProfileForm } from './ProfileForm';
import { SettingsScreen } from './SettingsScreen';
import { TodayScreen } from './TodayScreen';
import { WeekScreen } from './WeekScreen';
import { WeightScreen } from './WeightScreen';

const TABS = ['Bugün', 'Hafta', 'Kilo', 'Ayarlar'] as const;
type Tab = (typeof TABS)[number];

const installHint = needsInstallHint(
  navigator.userAgent,
  matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true,
);
const hint = installHint && (
  <p class="card warn">
    Uygulama tarayıcıda açık; kayıtların kaybolabilir. Paylaş → <strong>Ana Ekrana Ekle</strong> (“Web Uygulaması Olarak Aç” açık) ve simgeden gir.
  </p>
);

export function App() {
  const [profile, setProfile] = useState<Profile | null | undefined>(undefined);
  const [tab, setTab] = useState<Tab>('Bugün');
  const [failed, setFailed] = useState(false);
  const [restores, setRestores] = useState(0);
  const load = () => getProfile().then(setProfile, () => setFailed(true));
  useEffect(() => { void load(); }, []);

  if (failed) return <main><p class="error">Veriler açılamadı. Uygulamayı kapatıp yeniden aç.</p></main>;
  if (profile === undefined) return null;
  if (profile === null) {
    return (
      <main>
        {hint}
        <h1>Hoş geldin</h1>
        <p class="note">Bu uygulama tıbbi tavsiye vermez. Sağlık sorunun varsa doktoruna ya da diyetisyene danış.</p>
        <ProfileForm initial={null} onSaved={load} />
      </main>
    );
  }
  return (
    <>
      <main>
        {hint}
        {/* Bugün hep açık kalır: yazılan öğün sekme değişince silinmesin. */}
        <div hidden={tab !== 'Bugün'}>
          <TodayScreen key={restores} active={tab === 'Bugün'} onSettings={() => setTab('Ayarlar')} />
        </div>
        {tab === 'Hafta' && <WeekScreen />}
        {tab === 'Kilo' && <WeightScreen onChanged={load} />}
        {tab === 'Ayarlar' && <SettingsScreen onChanged={load} onRestored={() => { setRestores((n) => n + 1); void load(); }} />}
      </main>
      <nav>
        {TABS.map((t) => (
          <button key={t} class={t === tab ? 'active' : ''} onClick={() => setTab(t)}>{t}</button>
        ))}
      </nav>
    </>
  );
}
