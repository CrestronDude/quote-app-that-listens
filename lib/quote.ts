// The quote. Kept is what people said and typed. All other numbers are worked out from it, here and nowhere else.

import { REGIONS, taxOn, times, type Region } from './money.ts';
import { work } from './sums.ts';

/** In the order of the work. */
export const STAGES = ['Tear out', 'Build', 'Pipes and wires', 'Finish', 'Clean up'] as const;
export const UNITS = ['sq ft', 'ft', 'sq m', 'm', 'each', 'hours', 'job'] as const;

export type Line = {
  stage: (typeof STAGES)[number];
  what: string;
  /** How the amount comes about, like "12 * 16". Null as long as nobody has said how much. */
  sum: string | null;
  /** The question for the builder when they did not say how much. */
  ask: string | null;
  unit: (typeof UNITS)[number];
  /** Cents for one unit. Null as long as nobody has filled it in. */
  price: number | null;
};

export type Quote = { number: number; date: string; customer: string | null; region: Region; lines: Line[] };

/** All the numbers on the sheet. They are never kept, so they cannot be out of date. */
export function totals({ lines, region }: Quote) {
  const each = lines.map(({ sum, price }) => {
    const amount = sum === null ? null : work(sum);
    return { amount, cents: amount === null || price === null ? null : times(price, amount) };
  });
  const subtotal = each.reduce((all, line) => all + (line.cents ?? 0), 0);
  const taxes = REGIONS[region].map((tax) => ({ ...tax, cents: taxOn(subtotal, tax) }));
  const total = taxes.reduce((all, tax) => all + tax.cents, subtotal);
  return { each, open: each.filter((line) => line.cents === null).length, subtotal, taxes, total };
}
