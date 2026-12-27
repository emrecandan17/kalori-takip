import { expect, test } from 'vitest';
import { once } from '../src/core/once';

test('sürerken gelen ikinci çağrı yok sayılır', async () => {
  let runs = 0;
  let release = () => {};
  const slow = once(async () => {
    runs++;
    await new Promise<void>((r) => (release = r));
  });
  const first = slow();
  const second = slow();
  release();
  await Promise.all([first, second]);
  expect(runs).toBe(1);

  const third = slow();
  release();
  await third;
  expect(runs).toBe(2);
});

test('hata sonrası kilit açılır', async () => {
  let runs = 0;
  const failing = once(async () => {
    runs++;
    throw new Error('x');
  });
  await expect(failing()).rejects.toThrow('x');
  await expect(failing()).rejects.toThrow('x');
  expect(runs).toBe(2);
});
