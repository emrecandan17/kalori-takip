import { useState } from 'preact/hooks';
import { carryAdjustment, computePlan, parseNumber, validateProfile } from '../core/calc';
import { localDate } from '../core/dates';
import type { Activity, Profile, Rate, Sex } from '../core/types';
import { refreshTarget, saveProfile, saveWeight } from '../data/db';

const text = (n: number | undefined) => (n === undefined ? '' : String(n).replace('.', ','));

export function ProfileForm({ initial, onSaved }: { initial: Profile | null; onSaved(): void }) {
  const [sex, setSex] = useState<Sex>(initial?.sex ?? 'female');
  const [age, setAge] = useState(text(initial?.age));
  const [height, setHeight] = useState(text(initial?.heightCm));
  const [weight, setWeight] = useState(text(initial?.weightKg));
  const [goal, setGoal] = useState(text(initial?.goalKg));
  const [activity, setActivity] = useState<Activity>(initial?.activity ?? 'light');
  const [rate, setRate] = useState<Rate>(initial?.rate ?? 0.5);
  const [water, setWater] = useState(initial?.waterMl ? text(initial.waterMl / 1000) : '');
  const [errors, setErrors] = useState<string[]>([]);
  const [saved, setSaved] = useState(false);
  const [reset, setReset] = useState(false);

  const profile: Profile = {
    sex, activity, rate,
    age: parseNumber(age) ?? NaN,
    heightCm: parseNumber(height) ?? NaN,
    weightKg: parseNumber(weight) ?? NaN,
    goalKg: parseNumber(goal) ?? NaN,
    tdeeAdjustment: 0,
  };
  if (water.trim()) profile.waterMl = Math.round((parseNumber(water) ?? NaN) * 1000);
  const carried = carryAdjustment(initial, profile);
  profile.tdeeAdjustment = reset ? 0 : carried;
  const plan = validateProfile(profile).length ? null : computePlan(profile);

  async function submit(event: Event) {
    event.preventDefault();
    const found = validateProfile(profile);
    setErrors(found);
    if (found.length) return;
    try {
      await saveProfile(profile);
      if (profile.weightKg !== initial?.weightKg) await saveWeight({ date: localDate(), kg: profile.weightKg });
      await refreshTarget(profile);
    } catch {
      setErrors(['Kaydedilemedi. Uygulamayı kapatıp yeniden aç.']);
      return;
    }
    setSaved(true);
    onSaved();
  }

  const number = (label: string, value: string, set: (v: string) => void) => (
    <label>
      {label}
      <input inputMode="decimal" value={value} onInput={(e) => { set(e.currentTarget.value); setSaved(false); }} />
    </label>
  );

  return (
    <form onSubmit={submit}>
      <label>
        Cinsiyet
        <select value={sex} onChange={(e) => setSex(e.currentTarget.value as Sex)}>
          <option value="female">Kadın</option>
          <option value="male">Erkek</option>
        </select>
      </label>
      {number('Yaş', age, setAge)}
      {number('Boy (cm)', height, setHeight)}
      {number('Kilo (kg)', weight, setWeight)}
      {number('Hedef kilo (kg)', goal, setGoal)}
      <label>
        Hareket düzeyi
        <select value={activity} onChange={(e) => setActivity(e.currentTarget.value as Activity)}>
          <option value="low">Az (masa başı, egzersiz yok)</option>
          <option value="light">Hafif (haftada 1-3 gün)</option>
          <option value="moderate">Orta (haftada 3-5 gün)</option>
          <option value="high">Çok (haftada 6-7 gün)</option>
        </select>
      </label>
      <label>
        Kilo verme hızı
        <select value={String(rate)} onChange={(e) => setRate(Number(e.currentTarget.value) as Rate)}>
          <option value="0.25">Haftada 0,25 kg</option>
          <option value="0.5">Haftada 0,5 kg</option>
          <option value="0.75">Haftada 0,75 kg</option>
        </select>
      </label>
      {number('Su hedefi (litre, boş bırakırsan otomatik)', water, setWater)}
      <p class="note">Böbrek ya da kalp rahatsızlığın varsa doktorunun söylediği miktarı yaz.</p>
      {plan && (
        <p class="note">
          Günlük harcaman yaklaşık {plan.tdee} kcal, hedefin <strong>{plan.target} kcal</strong>.
          {plan.limited && ` Güvenlik sınırı nedeniyle hedefin ${plan.target} kcal.`}
          {plan.limited && plan.effectiveRate > 0 && ` Gerçekçi hız haftada ${text(plan.effectiveRate)} kg.`}
          {profile.weightKg <= profile.goalKg && ' Hedef kilodasın; hedef, kilonu koruyacak şekilde hesaplandı.'}
        </p>
      )}
      {profile.tdeeAdjustment !== 0 && (
        <>
          <p class="note">Kayıtlarından gelen düzeltme uygulanıyor: {profile.tdeeAdjustment > 0 ? '+' : ''}{profile.tdeeAdjustment} kcal.</p>
          <button type="button" onClick={() => { setReset(true); setSaved(false); }}>Düzeltmeyi sıfırla</button>
        </>
      )}
      {initial && initial.tdeeAdjustment !== 0 && profile.tdeeAdjustment === 0 && (
        <p class="warn">Kayıtlarından gelen düzeltme, kaydedince sıfırlanacak.</p>
      )}
      {errors.map((e) => <p class="error" key={e}>{e}</p>)}
      <button class="primary" type="submit">Kaydet</button>
      {saved && <p class="note">Kaydedildi.</p>}
    </form>
  );
}
