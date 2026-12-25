import assert from 'node:assert/strict';
import { test } from 'node:test';
import { inPlainWords, loudness, quietest, RATE, spoken, to16k } from '../lib/ears.ts';

const tone = (pitch: number, seconds: number, rate: number, loud = 0.5) =>
  Float32Array.from({ length: Math.round(seconds * rate) }, (_, i) => loud * Math.sin((2 * Math.PI * pitch * i) / rate));

/** How often the sound swings up through zero in a second. For a clean tone that is its pitch. */
const pitch = (sound: Float32Array) => {
  let swings = 0;
  for (let i = 1; i < sound.length; i++) if (sound[i - 1] < 0 && sound[i] >= 0) swings++;
  return (swings / sound.length) * RATE;
};

test('sound from any microphone comes out at 16,000 numbers a second, with the same pitch and loudness', () => {
  for (const rate of [16_000, 44_100, 48_000, 96_000]) {
    const out = to16k(tone(440, 2, rate), rate);
    assert.ok(Math.abs(out.length - 2 * RATE) <= 1, `${rate}: ${out.length} numbers`);
    assert.ok(Math.abs(pitch(out) - 440) < 2, `${rate}: ${pitch(out)} Hz`);
    assert.ok(Math.abs(loudness(out) - loudness(tone(440, 2, RATE))) < 0.01, `${rate}: ${loudness(out)}`);
  }
});

test('a tone too high for 16,000 numbers a second gets much quieter instead of coming back as a wrong tone', () => {
  const high = tone(15_000, 1, 48_000);
  assert.ok(loudness(to16k(high, 48_000)) < 0.6 * loudness(high));
});

test('a voice shows on the rings, silence does not', () => {
  assert.equal(loudness(new Float32Array(800)), 0);
  assert.equal(loudness(new Float32Array(0)), 0);
  assert.ok(loudness(tone(200, 0.1, RATE, 0.02)) > 0.15);
  assert.ok(loudness(tone(200, 0.1, RATE, 1)) <= 1);
});

test('a long job is cut in the pause and not in a word', () => {
  const sound = tone(200, 16, RATE);
  sound.fill(0, 10.2 * RATE, 10.6 * RATE);
  const cut = quietest(sound, 8 * RATE, 16 * RATE);
  assert.ok(cut > 10.2 * RATE && cut < 10.6 * RATE, `cut at ${cut / RATE} s`);
});

test('a voice is told apart from a room, a quiet one and a noisy one', () => {
  for (const noise of [0, 0.004, 0.05]) {
    const room = Float32Array.from({ length: 4 * RATE }, (_, i) => noise * Math.sin(i) * Math.sin(i / 7));
    assert.ok(!spoken(room, 0), `nobody speaks, noise ${noise}`);
    const voice = room.map((value, i) => (i > RATE && i < 2 * RATE ? value + 0.2 * Math.sin(i / 9) : value));
    assert.ok(spoken(voice, 0), `somebody spoke, noise ${noise}`);
    assert.ok(spoken(voice, 1.8 * RATE), `the last word was not over, noise ${noise}`);
    assert.ok(!spoken(voice, 2 * RATE), `silence since then, noise ${noise}`);
  }
});

test('every way a microphone can fail has a sentence that says what to do', () => {
  for (const name of ['NotAllowedError', 'NotFoundError', 'NotReadableError', 'SecurityError', 'SomethingNew']) {
    const sentence = inPlainWords(new DOMException('', name));
    assert.match(sentence, /press again|type the job/i, name);
    assert.doesNotMatch(sentence, /Error|exception|undefined/, name);
  }
});
