// What the model is asked, and what its answer has to look like. Nothing it says gets past this file unchecked.

import { STAGES, UNITS, type Line } from './quote.ts';
import { fit, Misfit, object, type Schema } from './schema.ts';
import { work } from './sums.ts';
import { Trouble } from './trouble.ts';

export type Model = {
  name: string;
  /** Its answers were given earlier and kept in a file. The screen says so. */
  recorded?: boolean;
  /** Brings the answer back just as the model wrote it. */
  answer(question: { system: string; words: string; schema: Schema }): Promise<string>;
};

export const SYSTEM = `You turn what a builder says about a job into the lines of a quote.

One line is one kind of work. Name it in a few words and without sizes: "Remove old deck", "Cedar deck", "Paint walls".

sum: how the amount comes about, made of the numbers the builder said, like "12 * 16", "2 * (8 + 10) * 8" or "4". It has only numbers, + - * / and brackets. Do not work it out. A program does that.
unit: what the sum counts.
ask: null. Only when the builder did not say how much, sum is null and ask is one short question, like "How long is the fence?". Never guess a number.
customer: the name, when the builder says who the job is for, or else null.

How builders count:
- A floor or a deck is length * width. The walls of a room are 2 * (length + width) * height.
- Work on both sides of a wall counts twice. More coats of paint do not make the area larger.
- Railing, trim and fences go by length. Doors, lamps and steps are counted, and their unit is "each".
- Inches are parts of a foot. 6 inches are 6 / 12.

The builder is talking. Some words may be misheard, and when the builder changes their mind, only the last word counts.
Prices are not your job. Leave out every price and every discount.`;

export const ANSWER = object({
  customer: { type: ['string', 'null'] },
  lines: {
    type: 'array',
    items: object({
      stage: { type: 'string', enum: STAGES },
      what: { type: 'string' },
      ask: { type: ['string', 'null'] },
      sum: { type: ['string', 'null'] },
      unit: { type: 'string', enum: UNITS },
    }),
  },
});

export type Job = { customer: string | null; lines: Line[] };

export const ask = async (words: string, model: Model): Promise<Job> =>
  check(await model.answer({ system: SYSTEM, words, schema: ANSWER }));

/** Turns the model's text into a job, or says what is wrong with it. Providers promise the right form. We look. */
export function check(text: string): Job {
  let answer: Job;
  try {
    answer = fit(JSON.parse(text), ANSWER) as Job;
  } catch (error) {
    throw refused(error instanceof Misfit ? error.message : 'It is not the kind of data we asked for');
  }
  const { customer, lines } = answer;
  if (!lines.length) throw new Trouble('There is no work in these words. Say what has to be done, and how much of it.');
  for (const [i, line] of lines.entries()) {
    const problem = problemWith(line);
    if (problem) throw refused(`Line ${i + 1}, ${line.what || 'without a name'}: ${problem}`);
  }
  // In the order of the work, whatever order the model had.
  const sorted = STAGES.flatMap((stage) => lines.filter((line) => line.stage === stage));
  return { customer, lines: sorted.map((line) => ({ ...line, price: null })) };
}

/** What a schema cannot say. */
function problemWith({ what, ask, sum }: Line): string | undefined {
  if (!what.trim() || what.length > 80) return 'a line needs a short name';
  if ((sum === null) === (ask === null)) return 'a line has either a sum or a question';
  try {
    if (sum !== null) work(sum);
  } catch (error) {
    return (error as Error).message;
  }
}

const refused = (problem: string) =>
  new Trouble(`The answer of the model was refused. ${problem[0].toUpperCase()}${problem.slice(1)}.`);
