// Works out sums like "12 * 16" or "2 * (8 + 10) * 8". The model writes them, and only this file does the arithmetic.
// It knows numbers, + - * / and brackets, and nothing else. So a sum can never run as code.

import { plain } from './money.ts';

/** A fraction is exact: a third of a foot, three times, is one foot and not 0.9999. */
type Fraction = { top: bigint; bottom: bigint };

/** The message says what is wrong, for the person and for the model. */
export class BadSum extends Error {}

const MOST = 1_000_000;

/** The answer in hundredths: "12 * 16" gives 19200. Half a hundredth is rounded up. */
export function work(sum: string): number {
  const parts = sum.match(/\d+(?:\.\d+)?|[-+*/()]/g) ?? [];
  const wrong = new BadSum(`"${sum}" is not a sum. It takes numbers, + - * / and brackets`);
  if (sum.length > 120 || parts.join('') !== sum.replaceAll(' ', '')) throw wrong;
  let at = 0;
  const take = (...signs: string[]) => (signs.includes(parts[at]) ? parts[at++] : undefined);

  function add(): Fraction {
    let left = multiply();
    for (let sign = take('+', '-'); sign; sign = take('+', '-')) {
      const right = multiply();
      const more = right.top * left.bottom * (sign === '+' ? 1n : -1n);
      left = { top: left.top * right.bottom + more, bottom: left.bottom * right.bottom };
    }
    return left;
  }

  function multiply(): Fraction {
    let left = one();
    for (let sign = take('*', '/'); sign; sign = take('*', '/')) {
      const right = one();
      if (sign === '/' && right.top === 0n) throw new BadSum(`"${sum}" divides by zero`);
      left =
        sign === '*'
          ? { top: left.top * right.top, bottom: left.bottom * right.bottom }
          : { top: left.top * right.bottom, bottom: left.bottom * right.top };
    }
    return left;
  }

  function one(): Fraction {
    if (take('(')) {
      const inside = add();
      if (!take(')')) throw wrong;
      return inside;
    }
    const [whole = '', decimals = ''] = parts[at++]?.split('.') ?? [];
    if (!/^\d+$/.test(whole)) throw wrong;
    return { top: BigInt(whole + decimals), bottom: 10n ** BigInt(decimals.length) };
  }

  const { top, bottom } = add();
  if (at < parts.length) throw wrong;
  // After a division both can be below zero, and then the answer is above it.
  const hundredths = Number((top * 200n + bottom) / (bottom * 2n));
  if (hundredths < 1 || top * bottom < 0n) throw new BadSum(`"${sum}" is not more than zero`);
  if (hundredths > MOST * 100) throw new BadSum(`"${sum}" is more than a million`);
  return hundredths;
}

/** What a person types as an amount, like "12 x 16" or "40". Null as long as it is not a sum. */
export function typed(text: string): string | null {
  const sum = plain(text.toLowerCase()).replace(/x|×|by/g, '*').replaceAll('÷', '/').replaceAll('−', '-');
  try {
    work(sum);
    return sum;
  } catch {
    return null;
  }
}

/** The way people write it: "2 × (8 + 10) × 8". */
export const pretty = (sum: string) =>
  sum
    .replaceAll(' ', '')
    .replace(/[-+*/]/g, ' $& ')
    .replaceAll('*', '×')
    .replaceAll('/', '÷')
    .replaceAll('-', '−');

/** 19200 hundredths are "192". */
export const count = (hundredths: number) => (hundredths / 100).toLocaleString('en-US');
