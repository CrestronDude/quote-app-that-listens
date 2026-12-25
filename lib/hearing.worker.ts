// The speech model. This file runs in a worker, away from the page.

import { env, ModelRegistry, pipeline, type AutomaticSpeechRecognitionPipeline } from '@huggingface/transformers';
import { RATE } from './ears.ts';

const TASK = 'automatic-speech-recognition';
/** Moonshine is quick with short sound. Whisper always works through 30 seconds, and wrote "you" when nobody spoke. */
const MODEL = 'onnx-community/moonshine-base-ONNX';
const HOW = { dtype: 'q8', device: 'wasm' } as const;
// One exact version, so the ear you tested is the ear you get. The library has an option for it, "revision", but with
// that it asks the internet on every visit.
env.remotePathTemplate = '{model}/resolve/b1e9b6aae3c3c7298f10c3798393fdf38e8fbbad/';

/** The browser keeps the files. So they are fetched once, and from then on the ear works without the internet. */
async function fetchModel(): Promise<AutomaticSpeechRecognitionPipeline> {
  const kept = await ModelRegistry.is_pipeline_cached(TASK, MODEL, HOW);
  return pipeline(TASK, MODEL, {
    ...HOW,
    progress_callback: kept
      ? undefined
      : (step) => {
          if (step.status === 'progress_total') postMessage({ loaded: step.loaded, total: step.total });
        },
  });
}

let model: ReturnType<typeof fetchModel> | undefined;
let queue = Promise.resolve();

onmessage = ({ data }: MessageEvent<Float32Array>) => {
  queue = queue.then(() => read(data));
};

async function read(sound: Float32Array) {
  try {
    model ??= fetchModel();
    const ear = await model;
    if (!sound.length) return postMessage({ words: '' }); // only woken up
    // Its makers advise this limit: 6.5 pieces of a word for each second. Without it the model can get stuck on a
    // few words and repeat them, above all when the sound ends in the middle of a word.
    const { text } = await ear(sound, { max_new_tokens: Math.ceil((sound.length / RATE) * 6.5) });
    postMessage({ words: text.trim() });
  } catch (error) {
    model = undefined; // the next press tries again
    postMessage({ trouble: String(error) });
  }
}
