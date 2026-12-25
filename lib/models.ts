import type { Model } from './ask.ts';
import { claude } from './claude.ts';
import { compatible } from './compatible.ts';
import { recorded } from './recorded.ts';
import { Trouble } from './trouble.ts';

type Settings = Record<string, string | undefined>;

/** Picks the model from the settings in .env.local. Without any, the app still answers for its samples. */
export function chooseModel({ MODEL, MODEL_URL, MODEL_KEY, ANTHROPIC_API_KEY }: Settings = process.env): Model {
  if (MODEL_URL) {
    if (!MODEL) throw new Trouble('MODEL_URL is set, and the name of the model is missing. Write it into MODEL.');
    return compatible(MODEL_URL, MODEL, MODEL_KEY || undefined);
  }
  if (MODEL || ANTHROPIC_API_KEY) return claude(MODEL || 'claude-haiku-5-5');
  return recorded;
}
