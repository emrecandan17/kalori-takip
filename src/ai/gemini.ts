import { MEALS } from '../core/meals';
import type { FoodItem, Meal } from '../core/types';

export type AiErrorKind = 'bad-key' | 'quota' | 'offline' | 'no-food' | 'no-suggestion' | 'bad-response' | 'service';

const MESSAGES: Record<AiErrorKind, string> = {
  'bad-key': 'Gemini anahtarı kabul edilmedi. Ayarlar’dan kontrol et.',
  quota: 'Ücretsiz kullanım kotası doldu. Daha sonra dene ya da elle gir.',
  offline: 'Bağlantı kurulamadı. İnternetini kontrol et ya da elle gir.',
  'no-food': 'Yemek tanınamadı. Yazarak tarif etmeyi dene.',
  'no-suggestion': 'Kalan kalorine uyan bir öneri gelmedi. Tekrar dene.',
  'bad-response': 'Yapay zekâ anlaşılmayan bir yanıt verdi. Tekrar dene.',
  service: 'Yapay zekâ servisi şu an yanıt veremiyor. Tekrar dene ya da elle gir.',
};

export class AiError extends Error {
  constructor(public kind: AiErrorKind) {
    super(MESSAGES[kind]);
  }
}

const PROMPT = `Aşağıdaki öğündeki yiyecekleri analiz et.
- Türk mutfağını dikkate al. Adları Türkçe yaz.
- Her yiyeceği ayrı listele.
- Porsiyon belirtilmemişse tipik porsiyonu varsay.
- Pişirmede kullanılan yağı hesaba kat.
- Her biri için gram, toplam kalori (kcal) ve protein (gram) ver.
- Yemek yoksa boş liste döndür.`;

const SCHEMA = {
  type: 'object',
  properties: {
    items: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          name: { type: 'string' },
          grams: { type: 'number' },
          kcal: { type: 'number' },
          protein: { type: 'number' },
        },
        required: ['name', 'grams', 'kcal', 'protein'],
      },
    },
  },
  required: ['items'],
};

const isAmount = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0;

function parseJson(body: any): any {
  if (body?.status !== 'completed') throw new AiError('bad-response');
  const text = (body.steps ?? [])
    .filter((s: any) => s?.type === 'model_output')
    .flatMap((s: any) => s.content ?? [])
    .filter((c: any) => c?.type === 'text')
    .map((c: any) => c.text)
    .join('');
  try {
    return JSON.parse(text) ?? {};
  } catch {
    throw new AiError('bad-response');
  }
}

function toItems(items: unknown): FoodItem[] {
  if (!Array.isArray(items)) throw new AiError('bad-response');
  return items.map((i: any) => {
    const name = typeof i?.name === 'string' ? i.name.trim() : '';
    if (!name || !isAmount(i.grams) || !isAmount(i.kcal) || !isAmount(i.protein)) throw new AiError('bad-response');
    return { name, grams: i.grams, kcal: i.kcal, protein: i.protein };
  });
}

type Options = { apiKey: string; model: string; fetchFn?: typeof fetch };

async function request(parts: object[], schema: object, opts: Options): Promise<any> {
  let response: Response;
  let body: any;
  try {
    const fetchFn = opts.fetchFn ?? fetch;
    response = await fetchFn('https://generativelanguage.googleapis.com/v1beta/interactions', {
      method: 'POST',
      // Api-Revision eklenmez: tarayıcı ön kontrolü onunla 403 alıyor.
      headers: { 'x-goog-api-key': opts.apiKey, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: opts.model,
        store: false,
        input: parts,
        response_format: { type: 'text', mime_type: 'application/json', schema },
      }),
      signal: AbortSignal.timeout(30_000),
    });
    body = await response.text();
  } catch {
    throw new AiError('offline');
  }

  if (!response.ok) {
    if (response.status === 401 || response.status === 403 || body.includes('API_KEY_INVALID')) {
      throw new AiError('bad-key');
    }
    throw new AiError(response.status === 429 ? 'quota' : 'service');
  }
  let json: unknown;
  try {
    json = JSON.parse(body);
  } catch {
    throw new AiError('bad-response');
  }
  return parseJson(json);
}

export async function analyzeFood(input: { text?: string; imageBase64?: string }, opts: Options): Promise<FoodItem[]> {
  const note = input.text?.trim();
  const parts: object[] = [{ type: 'text', text: note ? `${PROMPT}\n\nÖğün: ${note}` : PROMPT }];
  if (input.imageBase64) parts.push({ type: 'image', data: input.imageBase64, mime_type: 'image/jpeg' });
  const items = toItems((await request(parts, SCHEMA, opts)).items);
  if (!items.length) throw new AiError('no-food');
  return items;
}

export async function suggestAi(meal: Meal, kcalLeft: number, opts: Options): Promise<FoodItem[][]> {
  const prompt = `${MEALS[meal]} için toplamı ${Math.round(kcalLeft)} kcal'i geçmeyen 3 farklı, sağlıklı ve evde yapılabilir öğün öner.
- Türk mutfağını tercih et. Adlar Türkçe olsun.
- Her yiyecek için gram, kalori (kcal) ve protein (gram) ver.`;
  const schema = { type: 'object', properties: { options: { type: 'array', items: SCHEMA } }, required: ['options'] };
  const { options } = await request([{ type: 'text', text: prompt }], schema, opts);
  if (!Array.isArray(options)) throw new AiError('bad-response');
  const fitting = options
    .map((o: any) => toItems(o?.items))
    .filter((items) => items.length && items.reduce((sum, i) => sum + i.kcal, 0) <= kcalLeft);
  if (!fitting.length) throw new AiError('no-suggestion');
  return fitting.slice(0, 3);
}
