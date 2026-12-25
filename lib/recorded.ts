// Answers a real model gave once. They let the samples work without a key, and the screen says that they are recorded.

import answers from './recorded.json' with { type: 'json' };
import type { Model } from './ask.ts';
import { Trouble } from './trouble.ts';

export const recorded: Model = {
  name: answers.model,
  recorded: true,
  async answer({ words }) {
    const found = answers.jobs.find((job) => sameJob(job.words, words));
    if (!found) throw new Trouble('Without a model I only know my three samples. The README says how to connect one.');
    return JSON.stringify(found.answer);
  },
};

// prettier-ignore
const NUMBERS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve',
  'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty'];

const plain = (text: string) =>
  (text.toLowerCase().match(/[a-z]+|\d+/g) ?? []).map((word) => {
    const number = NUMBERS.indexOf(word);
    return number < 0 ? word : String(number);
  });

/** The ear may write a word a little differently the next time. But every number has to be the same. */
export function sameJob(one: string, other: string): boolean {
  const [a, b] = [plain(one), plain(other)];
  const numbers = (words: string[]) => words.filter((word) => /\d/.test(word)).join(' ');
  const shared = a.filter((word) => b.includes(word)).length;
  return numbers(a) === numbers(b) && shared >= 0.8 * Math.max(a.length, b.length);
}
