# Kalori Takip Uygulaması: Yapım Planı

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Amaç:** iPhone ana ekranına eklenen, fotoğraf ve yazıyla kalori hesaplayıp günlük ve haftalık açığı takip eden ücretsiz web uygulaması.

**Mimari:** Sunucu yok. Hesaplar saf fonksiyonlarda (`src/core`), veriler IndexedDB'de (`src/data`), Gemini bağlantısı tek dosyada (`src/ai`), ekranlar Preact'te (`src/ui`). Statik dosyalar GitHub Pages'te yayınlanır.

**Teknoloji:** Node 26, Vite ^8.4, TypeScript ^7.1, Preact ^11.3, @preact/preset-vite ^2.10 (@babel/core ^7 ile), idb ^8, vite-plugin-pwa ^2.0, Vitest ^5.1, fake-indexeddb ^6.2

**Tasarım:** `docs/superpowers/specs/2026-12-27-kalori-takip-design.md`

## Genel Kurallar

- Arayüz metinleri Türkçe. Sekmeler: **Bugün, Hafta, Kilo, Ayarlar**
- Para harcanmaz. Ücretli servis ya da paket eklenmez
- Yaş 18 ve üstü. Günlük hedef kadında 1200, erkekte 1500 kcal altına inmez. VKİ 18,5 altına düşüren hedef kilo kabul edilmez
- Yapay zekâ sonucu "Kaydet"e basılmadan kaydedilmez ve "tahmin" olarak gösterilir
- Yapay zekâ çalışmasa da elle giriş ve takip internetsiz çalışır
- Gemini anahtarı kodda, depoda, yedek dosyasında ve test verisinde bulunmaz
- Fotoğraflar saklanmaz
- Gün sınırı telefonun yerel saati. Tarihler `YYYY-MM-DD` metni. Hafta pazartesi başlar
- Git commit mesajı sonu: `Co-Authored-By: Claude Sonnet 5.6 <noreply@anthropic.com>`

## Doğrulanmış Gemini bilgisi (27 Aralık 2026)

- Varsayılan model: `gemini-3.5-flash-lite` (kararlı, görsel kabul eder, ücretsiz kotalı, kapanış tarihi yok). Ayarlar'dan değiştirilebilir
- `POST https://generativelanguage.googleapis.com/v1beta/interactions`, başlıklar yalnız `x-goog-api-key` ve `Content-Type`
- **`Api-Revision` başlığı gönderilmez:** tarayıcı ön kontrolünü 403'e düşürüyor (curl ile denendi). Başlıksız istekte tarayıcı erişimi açık
- Gövde: `model`, `store: false`, `input: [{type:"text",text}, {type:"image",data,mime_type}]`, `response_format: {type:"text", mime_type:"application/json", schema}`
- Yanıt: `status === "completed"`, metin `steps[]` içinde `type === "model_output"` adımının `content[]` içindeki `type === "text"` öğesinin `text` alanında
- Gerçek anahtarla henüz denenmedi. İlk gerçek deneme Görev 6'da

## Gözden Geçirme Odağı

1. Türkçe ondalık virgül: "72,5" yazılınca 72.5 okunmalı (Görev 1)
2. Saat 00:30'da girilen yemek yerel güne yazılmalı, UTC'ye göre önceki güne değil (Görev 3)
3. "Kaydet" ya da "Hesapla" iki kez hızlı basılınca tek kayıt, tek istek (Görev 6)
4. Yapay zekâ eksi, boş ya da metin değer döndürürse kayda girmemeli (Görev 4)
5. Parmak hatası (kilo 725, boy 17) reddedilmeli (Görev 1)

## Dosya yapısı

```
src/core/   calc.ts, dates.ts, summary.ts, types.ts, once.ts
src/data/   db.ts, backup.ts
src/ai/     gemini.ts, image.ts
src/ui/     App.tsx, TodayScreen.tsx, AddFood.tsx, EntryEditor.tsx,
            WeekScreen.tsx, WeightScreen.tsx, SettingsScreen.tsx, ProfileForm.tsx, styles.css
src/main.tsx
tests/      calc, data, summary, gemini, once (.test.ts)
```

---

### Task 1: Proje iskeleti ve hesaplar

**Dosyalar:** Oluştur: `package.json`, `tsconfig.json`, `vite.config.ts`, `index.html`, `.gitignore` (`node_modules`, `dist`), `src/core/types.ts`, `src/core/calc.ts`; Test: `tests/calc.test.ts`

**Üretir:**

```ts
// types.ts
type Sex = 'female' | 'male';
type Activity = 'low' | 'light' | 'moderate' | 'high';
type Rate = 0.25 | 0.5 | 0.75;
interface Profile { sex: Sex; age: number; heightCm: number; weightKg: number; goalKg: number;
  activity: Activity; rate: Rate; tdeeAdjustment: number }
interface Plan { bmr: number; tdee: number; target: number; effectiveRate: number; limited: boolean }
interface FoodItem { name: string; grams: number | null; kcal: number; protein: number }
interface Entry { id: string; date: string; createdAt: number; source: 'text'|'photo'|'manual'; items: FoodItem[] }
interface Weight { date: string; kg: number }
interface TargetRecord { from: string; tdee: number; target: number }

// calc.ts
computePlan(p: Profile): Plan            // tam sayıya yuvarlar
validateProfile(p: Profile): string[]    // Türkçe hata metinleri; boşsa geçerli
parseNumber(text: string): number | null // virgül ve nokta; boş/geçersiz/eksi → null
scaleItem(item: FoodItem, grams: number): FoodItem
```

Kurallar: Mifflin-St Jeor (`10×kg + 6.25×cm − 5×yaş`, erkek `+5`, kadın `−161`). Katsayılar 1.2 / 1.375 / 1.55 / 1.725. `tdee = bmr × katsayı + tdeeAdjustment`. `target = max(tdee − rate×7700/7, taban)`. `effectiveRate = max(0, (tdee − target)×7/7700)`. `limited`: taban devreye girdiyse. `weightKg <= goalKg` ise `target = tdee` (koruma; benim kararım). Aralıklar: yaş 18–100, boy 120–230 cm, kilo ve hedef 30–300 kg.

- [ ] **1. Adım:** `git init` ve iskelet. `package.json` betikleri: `dev`, `build` (`tsc --noEmit && vite build`), `test` (`vitest run`). Git adı/e-postası ayarlı değil: kullanıcıya sor, depo herkese açık olacağı için GitHub `noreply` adresini öner, yalnız bu depoya (`git config user.…`) yaz. `npm install`
- [ ] **2. Adım:** Testleri yaz:

```ts
const base: Profile = { sex:'male', age:30, heightCm:180, weightKg:90, goalKg:80,
  activity:'light', rate:0.5, tdeeAdjustment:0 };

test('erkek planı', () => expect(computePlan(base))
  .toEqual({ bmr:1880, tdee:2585, target:2035, effectiveRate:0.5, limited:false }));
test('taban sınırı', () => {
  const p = computePlan({ ...base, sex:'female', age:40, heightCm:155, weightKg:55, goalKg:50, activity:'low', rate:0.75 });
  expect(p.target).toBe(1200); expect(p.limited).toBe(true); expect(p.effectiveRate).toBeLessThan(0.75);
});
test('hedefe ulaşınca koruma', () => expect(computePlan({ ...base, weightKg:80 }).target)
  .toBe(computePlan({ ...base, weightKg:80 }).tdee));
test('geçersiz profil', () => {
  for (const bad of [{age:17}, {goalKg:55}, {weightKg:725}, {heightCm:17}])
    expect(validateProfile({ ...base, ...bad }).length).toBeGreaterThan(0);
  expect(validateProfile(base)).toEqual([]);
});
test('sayı okuma', () => {
  expect(parseNumber('72,5')).toBe(72.5); expect(parseNumber('72.5')).toBe(72.5);
  for (const s of ['', 'abc', '-3', '1,2,3']) expect(parseNumber(s)).toBeNull();
});
test('gram ölçekleme', () => {
  expect(scaleItem({ name:'pilav', grams:100, kcal:130, protein:3 }, 150)).toMatchObject({ grams:150, kcal:195, protein:4.5 });
  expect(scaleItem({ name:'x', grams:0, kcal:50, protein:1 }, 100).kcal).toBe(50);
});
```

- [ ] **3. Adım:** `npm test` → FAIL (modül yok)
- [ ] **4. Adım:** `types.ts` ve `calc.ts` yaz
- [ ] **5. Adım:** `npm test` → PASS, `npm run build` → hatasız
- [ ] **6. Adım:** Commit `feat: proje iskeleti ve kalori hesapları` (docs dahil)

### Task 2: Veri saklama ve yedek

**Dosyalar:** Oluştur: `src/data/db.ts`, `src/data/backup.ts`; Test: `tests/data.test.ts`

**Tüketir:** Görev 1 tipleri. **Üretir:**

```ts
// db.ts (IndexedDB adı 'kalori'; depolar: profile, entries(date indeksli), weights(anahtar date), targets(anahtar from), local)
getProfile(): Promise<Profile | null>;  saveProfile(p: Profile): Promise<void>
listEntries(from: string, to: string): Promise<Entry[]>   // iki uç dahil
recentEntries(limit: number): Promise<Entry[]>            // yeniden eskiye, aynı içerik bir kez
saveEntry(e: Entry): Promise<void>;     deleteEntry(id: string): Promise<void>
listWeights(): Promise<Weight[]>;       saveWeight(w: Weight): Promise<void>  // aynı gün üzerine yazar
listTargets(): Promise<TargetRecord[]>; saveTarget(t: TargetRecord): Promise<void>
interface Local { apiKey: string; model: string; lastBackupAt: string | null }
getLocal(): Promise<Local>;             saveLocal(patch: Partial<Local>): Promise<void>
// backup.ts
exportBackup(): Promise<string>         // {app:'kalori', version:1, exportedAt, profile, entries, weights, targets}
importBackup(json: string): Promise<void>  // önce tümünü doğrular, sonra tek işlemde değiştirir
```

`local` deposu yedeğe girmez ve geri yüklemede değişmez. Varsayılan model `gemini-3.5-flash-lite`.

- [ ] **1. Adım:** Testleri yaz (`fake-indexeddb/auto`, her testten önce veritabanı temizlenir):
  - `yedek gidiş dönüş`: profil, 2 öğün, 1 tartı, 1 hedef kaydet; dışa aktar; sil; geri yükle → hepsi `toEqual` aslına
  - `anahtar yedekte yok`: `saveLocal({apiKey:'SAHTE-ANAHTAR'})` sonrası `expect(await exportBackup()).not.toContain('SAHTE-ANAHTAR')`; geri yüklemeden sonra anahtar durur
  - `bozuk yedek reddedilir`: `'{'`, `'{"app":"baska"}'`, `kcal:"abc"` içeren öğün → `rejects.toThrow()` ve mevcut öğün sayısı değişmez
  - `aynı gün tartı üzerine yazar`: iki `saveWeight` → liste uzunluğu 1, son değer
- [ ] **2. Adım:** `npm test` → FAIL
- [ ] **3. Adım:** `db.ts` (`idb` ile) ve `backup.ts` yaz
- [ ] **4. Adım:** `npm test` → PASS
- [ ] **5. Adım:** Commit `feat: veri saklama ve yedek`

### Task 3: Tarih ve özet hesapları

**Dosyalar:** Oluştur: `src/core/dates.ts`, `src/core/summary.ts`; Test: `tests/summary.test.ts`

**Tüketir:** `computePlan`, tipler. **Üretir:**

```ts
localDate(d?: Date): string;  addDays(date: string, n: number): string;  weekDates(date: string): string[]  // Pzt..Paz
targetFor(date: string, targets: TargetRecord[]): TargetRecord | null  // from <= date olan son; yoksa ilk
interface DaySummary { date: string; kcal: number; protein: number; target: number; deficit: number | null }
daySummary(date: string, entries: Entry[], targets: TargetRecord[]): DaySummary  // kayıt yoksa deficit null
weekSummary(date: string, entries, targets): { days: DaySummary[]; budget: number; eaten: number; remaining: number; deficit: number }
suggestAdjustment(today: string, profile: Profile, entries: Entry[], weights: Weight[]): { tdee: number; adjustment: number } | null
```

`deficit = tdee − yenen`. Hafta açığı yalnız kayıtlı günlerin toplamı. `budget` yedi günün hedef toplamı.

Düzeltme önerisi (eşikler benim kararım): son 28 gün, bugün hariç. İlk ve son tartı arası en az 21 gün, en az 4 tartı, bu aralıktaki günlerin en az %80'i kayıtlı. Tartılara doğrusal regresyon → `eğim` (kg/gün). `tahminiTdee = kayıtlı günlerin ortalama kcal'i − eğim × 7700`. `adjustment = tahminiTdee − formülTdee` (formül: `tdeeAdjustment: 0`), ±500 ile sınırlı; döndürülen `tdee = formülTdee + adjustment`. Mevcut `tdeeAdjustment`'tan farkı 100'den azsa `null`.

- [ ] **1. Adım:** Testleri yaz:
  - `yerel gün`: `localDate(new Date(2026, 11, 28, 0, 30))` → `'2026-12-28'`
  - `hafta pazartesi başlar`: `weekDates('2026-12-27')[0]` → `'2026-12-21'`, `[6]` → `'2026-12-27'`
  - `yıl geçişi`: `addDays('2026-12-31', 1)` → `'2027-01-01'`
  - `eski gün eski hedefle`: iki hedef kaydında önceki günün `target`'ı eski değer
  - `boş gün açığa katılmaz`: tdee 2500; iki gün 2000'er kcal, beş gün boş → `deficit` 1000, boş günlerde `null`
  - `öneri`: 28 gün boyunca 2000 kcal, haftalık tartılar sabit, formül tdee 2585 → `adjustment` −500, `tdee` 2085
  - `yetersiz veri`: 14 günlük veri → `null`
- [ ] **2. Adım:** `npm test` → FAIL
- [ ] **3. Adım:** `dates.ts` (yerel `getFullYear/getMonth/getDate`; `toISOString` kullanılmaz) ve `summary.ts` yaz
- [ ] **4. Adım:** `npm test` → PASS
- [ ] **5. Adım:** Commit `feat: günlük ve haftalık özet`

### Task 4: Gemini bağlantısı

**Dosyalar:** Oluştur: `src/ai/gemini.ts`, `src/ai/image.ts`; Test: `tests/gemini.test.ts`

**Üretir:**

```ts
type AiErrorKind = 'bad-key' | 'quota' | 'offline' | 'no-food' | 'bad-response' | 'service'
class AiError extends Error { kind: AiErrorKind }   // message Türkçe
analyzeFood(input: { text?: string; imageBase64?: string }, opts: { apiKey: string; model: string; fetchFn?: typeof fetch }): Promise<FoodItem[]>
fitSize(w: number, h: number, max: number): { width: number; height: number }
prepareImage(file: Blob): Promise<string>   // uzun kenar en fazla 1024, JPEG 0.8, "data:" öneksiz base64
```

İstek biçimi "Doğrulanmış Gemini bilgisi" bölümündeki gibi; 30 sn zaman aşımı. Şema: `{items:[{name:string, grams:number, kcal:number, protein:number}]}`, hepsi zorunlu. İstem: Türk mutfağını dikkate al, adlar Türkçe, her yiyecek ayrı, porsiyon belirtilmemişse tipik porsiyon, pişirme yağını hesaba kat, yemek yoksa boş liste.

Hata eşlemesi: 401/403 ya da gövdede `API_KEY_INVALID` → `bad-key`; 429 → `quota`; diğer 2xx dışı → `service`; `fetch` hatası/zaman aşımı → `offline`; boş liste → `no-food`; `status` tamamlanmamış, bozuk JSON, eksi/sayı olmayan değer, boş ad → `bad-response`.

- [ ] **1. Adım:** Sahte `fetchFn` ile testleri yaz:
  - `başarılı yanıt`: yukarıdaki yanıt biçiminde 1 öğe → aynı `FoodItem[]`
  - `istek biçimi`: URL ve başlıklar doğru, `api-revision` yok, gövdede `store === false`, görsel `mime_type: 'image/jpeg'`
  - `hata türleri`: 400+`API_KEY_INVALID`, 403, 429, 500, fırlatan fetch, `{items:[]}` → sırasıyla yukarıdaki `kind`
  - `bozuk değerler`: `kcal:-5`, `kcal:"çok"`, `name:""`, JSON olmayan metin, `status:'failed'` → `bad-response`
  - `fitSize(4032,3024,1024)` → `{width:1024,height:768}`; `fitSize(800,600,1024)` → değişmez
- [ ] **2. Adım:** `npm test` → FAIL
- [ ] **3. Adım:** `gemini.ts` ve `image.ts` yaz (`createImageBitmap` + canvas; görsel açılamazsa "Fotoğraf okunamadı" hatası)
- [ ] **4. Adım:** `npm test` → PASS
- [ ] **5. Adım:** Commit `feat: yapay zekâ ile yemek analizi`

### Task 5: Uygulama iskeleti, profil ve ayarlar

**Dosyalar:** Oluştur: `src/main.tsx`, `src/ui/{App,ProfileForm,SettingsScreen}.tsx`, `src/ui/styles.css`

**Tüketir:** `computePlan`, `validateProfile`, `parseNumber`, `db.ts`, `backup.ts`. **Üretir:**

```ts
// App.tsx: alt sekme çubuğu; profil yoksa ProfileForm
refreshTarget(profile: Profile): Promise<void>  // src/data/db.ts'e eklenir: computePlan + saveTarget({from: localDate(), ...})
ProfileForm(props: { initial: Profile | null; onSaved(): void })
// Her ekran: () => JSX, verisini açılışta db'den okur
```

- [ ] **1. Adım:** İskelet ve sekmeler. Tasarım: tek sütun, büyük dokunma alanları (en az 44px), `env(safe-area-inset-*)`, açık/koyu tema, giriş alanları en az 16px (iOS yakınlaştırmasın), sayı alanları `inputmode="decimal"`
- [ ] **2. Adım:** Profil formu: hatalar alanın altında; `limited` ise "Güvenlik sınırı nedeniyle hedefin X kcal; gerçekçi hız haftada Y kg"; ilk açılışta "Bu uygulama tıbbi tavsiye vermez." Kaydedince `saveProfile`, ilk tartı ve `refreshTarget`
- [ ] **3. Adım:** Ayarlar: profil düzenleme, anahtar (`type="password"`) ve model, anahtarın nereden alınacağı (aistudio.google.com) ve ücretsiz kotada verilerin Google tarafından kullanılabileceği notu, yedek indir (`navigator.share` dosya ile, desteklenmiyorsa indirme), geri yükle (onay sorar). Öğün varsa ve yedek hiç alınmamış ya da 14 günden eskiyse hatırlatma
- [ ] **4. Adım:** `npm run build` → hatasız. `npm run dev`, Claude tarayıcısında mobil boyutta: profil kaydet, yenile, profil duruyor; yaş 17 reddediliyor; konsolda hata yok
- [ ] **5. Adım:** Commit `feat: profil ve ayarlar`

### Task 6: Bugün ekranı ve yemek ekleme

**Dosyalar:** Oluştur: `src/core/once.ts`, `src/ui/{TodayScreen,AddFood,EntryEditor}.tsx`; Test: `tests/once.test.ts`

**Tüketir:** `daySummary`, `analyzeFood`, `prepareImage`, `scaleItem`, `db.ts`. **Üretir:**

```ts
once<A extends unknown[]>(fn: (...a: A) => Promise<void>): (...a: A) => Promise<void>  // sürerken gelen çağrıyı yok sayar
EntryEditor(props: { items: FoodItem[]; estimate: boolean; onSave(items: FoodItem[]): Promise<void>; onCancel(): void })
```

- [ ] **1. Adım:** Test yaz: `once` ile sarılı yavaş fonksiyon art arda iki kez çağrılınca bir kez çalışır; bitince yeniden çalışır; hata fırlatsa da kilit açılır
- [ ] **2. Adım:** `npm test` → FAIL, `once.ts` yaz, → PASS
- [ ] **3. Adım:** Bugün ekranı: kalan kalori (eksiye düşerse "X kcal aşıldı"), yenen, protein, öğün listesi, büyük "Ekle", önceki/sonraki gün (gelecek yok), öğüne dokununca düzenle/sil (silmeden önce onay)
- [ ] **4. Adım:** AddFood: Yazı, Fotoğraf (`<input type="file" accept="image/*">`, isteğe bağlı not), Elle (ad + kalori, protein isteğe bağlı), Son yenenler. Sonuç `EntryEditor`'da "tahmin" etiketiyle açılır; gram değişince `scaleItem` hep ilk tahminden hesaplar. Hata olunca yazılan metin silinmez, "Elle gir" düğmesi çıkar; anahtar yoksa Ayarlar'a yönlendirir. Analiz ve kaydet düğmeleri `once` ile sarılı
- [ ] **5. Adım:** `npm run build`; tarayıcıda elle ekle, düzenle, sil, geçmiş güne ekle; anahtarsız ve sahte anahtarla hata metinleri
- [ ] **6. Adım:** Gerçek deneme: kullanıcı kendi anahtarını Ayarlar'a **kendisi** girer; bir yazı ve bir fotoğraf denenir. Yanıt biçimi farklıysa `gemini.ts` ve testleri düzelt
- [ ] **7. Adım:** Commit `feat: günlük takip ve yemek ekleme`

### Task 7: Hafta ve Kilo ekranları

**Dosyalar:** Oluştur: `src/ui/{WeekScreen,WeightScreen}.tsx`

**Tüketir:** `weekSummary`, `suggestAdjustment`, `computePlan`, `refreshTarget`, `db.ts`

- [ ] **1. Adım:** Hafta: pazartesi–pazar SVG çubuklar ve hedef çizgisi, boş günde "veri yok", haftalık hedef, yenen, kalan, açık (eksiyse "fazla"), önceki haftaya geçiş. Grafik için kütüphane eklenmez
- [ ] **2. Adım:** Kilo: tartı girişi (`parseNumber`, 30–300), SVG çizgi grafik, hedefe kalan. Kaydedince profilin `weightKg`'si en yeni tarihli tartı olur ve `refreshTarget`
- [ ] **3. Adım:** Öneri varsa kart: "Kayıtlarına göre günlük harcaman yaklaşık X kcal. Uygulayayım mı?" Onayda `tdeeAdjustment` kaydedilir ve `refreshTarget`
- [ ] **4. Adım:** `npm test`, `npm run build`; tarayıcıda geçmiş kayıtlarla grafikler doğru, tek tartıyla grafik bozulmuyor
- [ ] **5. Adım:** Commit `feat: haftalık özet ve kilo takibi`

### Task 8: Ana ekran uygulaması ve yayınlama

**Dosyalar:** Değiştir: `vite.config.ts`, `index.html`; Oluştur: `public/icon-192.png`, `public/icon-512.png`, `public/apple-touch-icon.png` (180px, özgün basit simge), `.github/workflows/deploy.yml`, `README.md`

- [ ] **1. Adım:** `vite-plugin-pwa` (`registerType: 'autoUpdate'`, ad "Kalori Takip", `display: 'standalone'`), `base: './'`, iOS meta etiketleri, `connect-src 'self' https://generativelanguage.googleapis.com` içeren CSP (yalnız yayın derlemesinde)
- [ ] **2. Adım:** `npm run build && npx vite preview`; tarayıcıda service worker kayıtlı, sunucu durdurulunca sayfa yine açılıyor, konsolda CSP hatası yok
- [ ] **3. Adım:** İş akışı: `main`'e push → `npm ci`, `npm test`, `npm run build`, Pages'e dağıtım
- [ ] **4. Adım:** Commit `feat: ana ekrana ekleme ve yayınlama`
- [ ] **5. Adım:** **Kullanıcı onayı gerekir (herkese açık yayın).** Kullanıcı GitHub'da boş depo açar (`gh` kurulu değil) ve Pages kaynağını "GitHub Actions" seçer. Push öncesi depoda anahtar ve kişisel veri olmadığını kontrol et
- [ ] **6. Adım:** iPhone'da kullanıcıyla: Safari'de aç → Paylaş → Ana Ekrana Ekle → **profil ve anahtarı ana ekran uygulamasından gir** → kamera, galeri, uçak modunda açılış ve elle giriş, yedek indirme
