import assert from 'node:assert/strict';
import { test } from 'node:test';
import { RATE, type Ear } from '../lib/ears.ts';
import { listen } from '../lib/listen.ts';

/** A voice made of short words with little gaps. No two moments are the same, so a piece shows where it comes from. */
const voice = (seconds: number) =>
  Float32Array.from({ length: seconds * RATE }, (_, i) => (i % (RATE / 2) < 0.35 * RATE ? 0.1 + i / 1e8 : i / 1e9));
const silence = (seconds: number) => new Float32Array(seconds * RATE);
const join = (...parts: Float32Array[]) => Float32Array.from(parts.flatMap((part) => [...part]));

/** An ear that has heard one more second every time somebody asks, and closes at the end of the sound. */
function pretend(whole: Float32Array): Ear {
  let heard = 0;
  let close = () => {};
  const closed = new Promise<void>((resolve) => (close = resolve));
  return {
    sound(from) {
      heard = Math.min(whole.length, heard + RATE);
      if (heard === whole.length) close();
      return whole.slice(from, heard);
    },
    level: () => 0,
    close,
    closed,
  };
}

test('nothing is lost and nothing is read twice, also in a job that has to be cut', async () => {
  for (const seconds of [1, 5, 16, 17, 70]) {
    const whole = voice(seconds);
    const pieces: Float32Array[] = [];
    const words = await listen(pretend(whole), async (sound) => `<${pieces.push(sound) - 1}>`, () => {});
    const settled = [...words.matchAll(/<(\d+)>/g)].map((match) => pieces[Number(match[1])]);
    assert.deepEqual(join(...settled), whole, `${seconds} s: ${words}`);
  }
});

test('the speech model never gets more than 16 seconds at once', async () => {
  let longest = 0;
  await listen(pretend(voice(70)), async (sound) => ((longest = Math.max(longest, sound.length)), 'word'), () => {});
  assert.ok(longest <= 16 * RATE, `${longest / RATE} s`);
});

test('words show up while the person is still talking', async () => {
  const shown: string[] = [];
  const hear = async (sound: Float32Array) => `${sound.length / RATE} seconds`;
  const last = await listen(pretend(voice(6)), hear, (words) => shown.push(words));
  assert.ok(shown.length >= 2, shown.join(', '));
  assert.equal(last, '6 seconds');
});

test('a stutter of the speech model is not shown', async () => {
  for (const [heard, shown] of [
    ['Take out the old deck, 10, 10, 10, 10', 'Take out the old deck, 10'],
    ['This one, this one, this one, this one', 'This one'],
    ['A new, new door and two two by fours', 'A new, new door and two two by fours'],
  ]) {
    assert.equal(await listen(pretend(voice(1)), async () => heard, () => {}), shown);
  }
});

test('silence is never read, and who waits a moment before the second press waits no longer', async () => {
  let readings = 0;
  const hear = async () => `${++readings}`;
  assert.equal(await listen(pretend(silence(8)), hear, () => {}), '');
  assert.equal(readings, 0);

  const words = await listen(pretend(join(voice(3), silence(20))), hear, () => {});
  assert.ok(readings <= 4, `${readings} readings for three seconds of voice`);
  assert.equal(words, String(readings), 'the last words shown are the answer');
});
