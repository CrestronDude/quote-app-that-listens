// Speech to words, on this computer. The model runs in a worker, so the page stays quick while it thinks.

import type { Hear } from './listen.ts';

type Answer = { loaded: number; total: number } | { words: string } | { trouble: string };
type Waiting = { resolve: (words: string) => void; reject: (error: Error) => void };

/** Gets the worker ready. The model is fetched with the first sound, or with an empty one to wake it up. */
export function startHearing(onProgress: (loaded: number, total: number) => void): { hear: Hear; stop(): void } {
  const waiting: Waiting[] = [];
  let worker: Worker | undefined;

  function start() {
    const fresh = new Worker(new URL('./hearing.worker.ts', import.meta.url), { type: 'module' });
    fresh.onmessage = ({ data }: MessageEvent<Answer>) => {
      if ('loaded' in data) return onProgress(data.loaded, data.total);
      const next = waiting.shift();
      if ('words' in data) next?.resolve(data.words);
      else next?.reject(new Error(data.trouble));
    };
    // The worker never started, for example because the connection was gone. The next sound tries a new one.
    fresh.onerror = () => {
      fresh.terminate();
      worker = undefined;
      for (const { reject } of waiting.splice(0)) reject(new Error('The worker did not start'));
    };
    return fresh;
  }

  return {
    hear: (sound) =>
      new Promise((resolve, reject) => {
        waiting.push({ resolve, reject });
        worker ??= start();
        worker.postMessage(sound);
      }),
    stop: () => worker?.terminate(),
  };
}
