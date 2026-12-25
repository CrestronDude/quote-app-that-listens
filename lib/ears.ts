// The microphone. It hands over sound the way the speech model wants it: 16,000 numbers a second, each from -1 to 1.

export const RATE = 16_000;

export type Ear = {
  /** Everything heard from this point on, counted in numbers since the start. */
  sound(from: number): Float32Array;
  /** How loud it is right now, from 0 to 1. */
  level(): number;
  close(): void;
  /** Settles when the ear is closed, when a recording is over, or when the microphone is unplugged. */
  closed: Promise<void>;
};

export async function openMicrophone(): Promise<Ear> {
  if (!navigator.mediaDevices) throw new DOMException('No secure page', 'SecurityError');
  const context = await prepare();
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true }).catch((error) => {
    void context.close();
    throw error;
  });
  const [track] = stream.getAudioTracks();
  const unplugged = new Promise<void>((resolve) => track.addEventListener('ended', () => resolve()));
  return listenTo(context, context.createMediaStreamSource(stream), unplugged, () => track.stop());
}

/** Plays a recording out loud and hears it the same way as the microphone: only what has been played so far. */
export async function playRecording(address: string): Promise<Ear> {
  const context = await prepare();
  const file = await fetch(address);
  const source = context.createBufferSource();
  source.buffer = await context.decodeAudioData(await file.arrayBuffer());
  source.connect(context.destination);
  const over = new Promise<void>((resolve) => source.addEventListener('ended', () => resolve()));
  const ear = listenTo(context, source, over, () => source.stop());
  source.start();
  return ear;
}

/** Has everything ready before the sound begins. Loaded after it, the tap misses the first word. */
async function prepare(): Promise<AudioContext> {
  const context = new AudioContext();
  await context.audioWorklet.addModule('/tap.js');
  return context;
}

function listenTo(context: AudioContext, source: AudioNode, over: Promise<void>, stop: () => void): Ear {
  const tap = new AudioWorkletNode(context, 'tap');
  let heard = new Float32Array(RATE * 60);
  let length = 0;
  let level = 0;
  tap.port.onmessage = ({ data }: MessageEvent<Float32Array>) => {
    const part = to16k(data, context.sampleRate);
    if (length + part.length > heard.length) {
      const bigger = new Float32Array(heard.length * 2);
      bigger.set(heard);
      heard = bigger;
    }
    heard.set(part, length);
    length += part.length;
    level = loudness(part);
  };
  source.connect(tap);

  let shut = () => {};
  const closed = new Promise<void>((resolve) => {
    shut = () => {
      stop();
      void context.close().catch(() => {});
      resolve();
    };
  });
  void over.then(shut);
  return { sound: (from) => heard.slice(from, length), level: () => level, close: shut, closed };
}

/** Brings sound down to 16,000 numbers a second. Each new number is the average of the ones it stands for. */
export function to16k(sound: Float32Array, rate: number): Float32Array {
  const step = rate / RATE;
  const out = new Float32Array(Math.floor(sound.length / step));
  for (let i = 0; i < out.length; i++) {
    const from = Math.floor(i * step);
    const to = Math.max(from + 1, Math.floor((i + 1) * step));
    let sum = 0;
    for (let j = from; j < to; j++) sum += sound[j];
    out[i] = sum / (to - from);
  }
  return out;
}

/** From 0 for silence to 1 for a voice close to the microphone. The square root makes a quiet voice visible too. */
export function loudness(sound: Float32Array): number {
  let sum = 0;
  for (const value of sound) sum += value * value;
  return Math.min(1, Math.sqrt(Math.sqrt(sum / Math.max(1, sound.length))) * 1.8);
}

const TENTH = RATE / 10;

/** The loudness of every tenth of a second. */
const levels = (sound: Float32Array) =>
  Array.from({ length: Math.floor(sound.length / TENTH) }, (_, i) =>
    loudness(sound.subarray(i * TENTH, (i + 1) * TENTH)),
  );

/** The best place to cut between two points: the middle of the quietest fifth of a second, so that no word is hit. */
export function quietest(sound: Float32Array, from: number, to: number): number {
  const all = levels(sound.subarray(from, to));
  const pairs = all.slice(1).map((level, i) => all[i] + level);
  return from + (pairs.indexOf(Math.min(...pairs)) + 1) * TENTH;
}

/**
 * Whether anybody said something after this point: a moment that is louder than the room. In doubt the answer is
 * yes. Reading once too often costs time, but a word that is never read is lost.
 */
export function spoken(sound: Float32Array, after: number): boolean {
  const all = levels(sound);
  // The room is what the quietest tenth of the moments sound like.
  const room = all.toSorted((a, b) => a - b)[Math.floor(all.length / 10)];
  return all.slice(Math.max(0, Math.floor(after / TENTH))).some((level) => level > 1.25 * Math.max(0.05, room));
}

const SENTENCES: Record<string, string> = {
  NotAllowedError: 'The microphone is blocked for this page. Allow it next to the address, then press again.',
  NotFoundError: 'There is no microphone. Plug one in and press again, or type the job.',
  NotReadableError: 'Another program is using the microphone. Close it and press again, or type the job.',
  SecurityError: 'A browser opens the microphone only on localhost or on a page with https. You can type the job.',
};

/** What went wrong, for a person. */
export function inPlainWords(error: unknown): string {
  const name = error instanceof Error ? error.name : '';
  return SENTENCES[name] ?? 'The microphone did not start. Press again, or type the job.';
}
