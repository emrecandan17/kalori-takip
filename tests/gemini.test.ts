import { expect, test } from 'vitest';
import { analyzeFood, AiError, suggestAi } from '../src/ai/gemini';
import { fitSize } from '../src/ai/image';

const item = { name: 'haşlanmış yumurta', grams: 100, kcal: 155, protein: 13 };
const reply = (text: string, status = 'completed') => ({
  status,
  steps: [{ type: 'model_output', content: [{ type: 'text', text }] }],
});
const respond = (body: unknown, code = 200) => async () => new Response(JSON.stringify(body), { status: code });
const run = (fetchFn: typeof fetch) => analyzeFood({ text: '2 yumurta' }, { apiKey: 'SAHTE', model: 'm', fetchFn });
const kindOf = async (fetchFn: typeof fetch) => {
  const error = await run(fetchFn).then(() => null, (e) => e);
  expect(error).toBeInstanceOf(AiError);
  return (error as AiError).kind;
};

test('başarılı yanıt', async () => {
  expect(await run(respond(reply(JSON.stringify({ items: [item] }))))).toEqual([item]);
});

test('istek biçimi', async () => {
  let url = '';
  let init: RequestInit = {};
  const fetchFn = (async (u: string, i: RequestInit) => {
    url = u;
    init = i;
    return new Response(JSON.stringify(reply(JSON.stringify({ items: [item] }))));
  }) as typeof fetch;
  await analyzeFood({ text: 'tabak küçük', imageBase64: 'QUJD' }, { apiKey: 'SAHTE', model: 'm', fetchFn });

  expect(url).toBe('https://generativelanguage.googleapis.com/v1beta/interactions');
  expect(init.method).toBe('POST');
  expect(init.headers).toEqual({ 'x-goog-api-key': 'SAHTE', 'Content-Type': 'application/json' });
  const body = JSON.parse(init.body as string);
  expect(body.model).toBe('m');
  expect(body.store).toBe(false);
  expect(body.input[0].type).toBe('text');
  expect(body.input[0].text).toContain('tabak küçük');
  expect(body.input[1]).toEqual({ type: 'image', data: 'QUJD', mime_type: 'image/jpeg' });
  expect(body.response_format.mime_type).toBe('application/json');
});

test('hata türleri', async () => {
  const badKey = { error: { details: [{ reason: 'API_KEY_INVALID' }] } };
  expect(await kindOf(respond(badKey, 400))).toBe('bad-key');
  expect(await kindOf(respond({}, 403))).toBe('bad-key');
  expect(await kindOf(respond({}, 429))).toBe('quota');
  expect(await kindOf(respond({}, 500))).toBe('service');
  expect(await kindOf(respond({ error: {} }, 400))).toBe('service');
  expect(await kindOf(async () => { throw new TypeError('network'); })).toBe('offline');
  expect(await kindOf(respond(reply('{"items":[]}')))).toBe('no-food');
});

test('bozuk değerler', async () => {
  const bodies = [
    reply(JSON.stringify({ items: [{ ...item, kcal: -5 }] })),
    reply(JSON.stringify({ items: [{ ...item, kcal: 'çok' }] })),
    reply(JSON.stringify({ items: [{ ...item, name: '  ' }] })),
    reply(JSON.stringify({ items: [null] })),
    reply('yumurta yaklaşık 155 kalori'),
    reply(JSON.stringify({ items: [item] }), 'failed'),
    {},
  ];
  for (const body of bodies) expect(await kindOf(respond(body))).toBe('bad-response');
});

test('fotoğraf boyutu', () => {
  expect(fitSize(4032, 3024, 1024)).toEqual({ width: 1024, height: 768 });
  expect(fitSize(3024, 4032, 1024)).toEqual({ width: 768, height: 1024 });
  expect(fitSize(800, 600, 1024)).toEqual({ width: 800, height: 600 });
});

test('yapay zekâ önerisi: kalanı aşan seçenekler elenir', async () => {
  const option = (value: number) => ({ items: [{ ...item, kcal: value }] });
  const options = { apiKey: 'SAHTE', model: 'm' };
  const fit = respond(reply(JSON.stringify({ options: [option(300), option(900)] })));
  expect(await suggestAi('dinner', 400, { ...options, fetchFn: fit })).toEqual([[{ ...item, kcal: 300 }]]);
  const none = respond(reply(JSON.stringify({ options: [option(900)] })));
  await expect(suggestAi('dinner', 400, { ...options, fetchFn: none })).rejects.toMatchObject({ kind: 'no-suggestion' });
});
