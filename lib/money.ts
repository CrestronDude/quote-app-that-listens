// Money is whole cents, and this is the only file that rounds it. Half a cent is rounded up: once for every line, and
// once for every tax on the subtotal.

/** a * b / per. The product can be larger than an ordinary number holds exactly, so it is made with BigInt. */
const share = (a: number, b: number, per: number) =>
  Number((BigInt(a) * BigInt(b) * 2n + BigInt(per)) / BigInt(per * 2));

/** What an amount costs. The price is cents for one, and the amount comes in hundredths, as sums.ts gives it. */
export const times = (price: number, amount: number) => share(price, amount, 100);

/** The rate is in thousandths of a percent, so that 9.975% is a whole number, too. */
export type Tax = { name: string; rate: number };

/** Sales tax in some places in Canada. Check yours before you send a quote, and add it here if it is missing. */
export const REGIONS = {
  Ontario: [{ name: 'HST', rate: 13_000 }],
  Alberta: [{ name: 'GST', rate: 5_000 }],
  Quebec: [
    { name: 'GST', rate: 5_000 },
    { name: 'QST', rate: 9_975 },
  ],
  'Nova Scotia': [{ name: 'HST', rate: 14_000 }],
  'New Brunswick': [{ name: 'HST', rate: 15_000 }],
  'No tax': [],
} satisfies Record<string, Tax[]>;

export type Region = keyof typeof REGIONS;

export const taxOn = (cents: number, { rate }: Tax) => share(cents, rate, 100_000);

/** 1234550 becomes "$12,345.50". */
export const dollars = (cents: number) =>
  `$${(cents / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/** "1,250" is 1250. But "4,50" stays as it is, because in many places it means four and a half. */
export const plain = (typed: string) => typed.trim().replace(/,(?=\d{3}(\D|$))/g, '');

/** What a person types as a price: "30", "$1,250", "4.5". Anything else gives null. */
export function cents(typed: string): number | null {
  const found = plain(typed).match(/^\$?(\d{1,7})(?:\.(\d{0,2}))?$/);
  return found && Number(found[1]) * 100 + Number((found[2] ?? '').padEnd(2, '0'));
}
