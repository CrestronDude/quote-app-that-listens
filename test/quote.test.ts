import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cents, dollars, taxOn, times } from '../lib/money.ts';
import { totals, type Line, type Quote } from '../lib/quote.ts';

const line = (sum: string | null, price: number | null): Line => {
  return { stage: 'Build', what: 'Something', sum, ask: null, unit: 'ft', price };
};
const quote = (lines: Line[], region: Quote['region'] = 'Ontario'): Quote => {
  return { number: 1001, date: 'today', customer: 'Dana', region, lines };
};

test('every line, the tax and the total are whole cents', () => {
  const all = totals(quote([line('10 * 12', 8_50), line('12 * 16', 42_00), line('16 + 2 * 12', 65_00), line('4', 180_00)]));
  assert.deepEqual(all.each.map((one) => one.cents), [1_020_00, 8_064_00, 2_600_00, 720_00]);
  assert.equal(all.subtotal, 12_404_00);
  assert.deepEqual(all.taxes, [{ name: 'HST', rate: 13_000, cents: 1_612_52 }]);
  assert.equal(all.total, 14_016_52);
  assert.equal(all.open, 0);
});

test('half a cent is rounded up, once for every line and once for every tax', () => {
  assert.equal(times(1_01, 50), 51); // Half of $1.01 is 50.5 cents.
  assert.equal(times(1_15, 3_50), 4_03); // It is 4.025. JavaScript says that 1.15 * 3.5 is 4.0249999999999995.
  assert.equal(taxOn(50, { name: 'HST', rate: 13_000 }), 7); // 6.5 cents
  const quebec = totals(quote([line('1', 100_00)], 'Quebec'));
  assert.deepEqual(quebec.taxes.map((tax) => tax.cents), [5_00, 9_98]); // 9.975% of $100 is $9.975.
  assert.equal(quebec.total, 114_98);
  assert.equal(totals(quote([line('1', 100_00)], 'No tax')).total, 100_00);
});

test('the largest quote is still exact', () => {
  assert.equal(times(9_999_999_99, 1_000_000_00), 999_999_999_000_000);
});

test('a line without a price or an amount is open, and never counts as free', () => {
  const { each, open, subtotal } = totals(quote([line('4', null), line(null, 5_00), line('2', 5_00)]));
  assert.deepEqual(each, [{ amount: 4_00, cents: null }, { amount: null, cents: null }, { amount: 2_00, cents: 10_00 }]);
  assert.equal(open, 2);
  assert.equal(subtotal, 10_00);
});

test('typed prices', () => {
  for (const [typed, right] of [['30', 30_00], ['4.5', 4_50], ['$1,250.00', 1_250_00], ['0', 0]] as const) {
    assert.equal(cents(typed), right, typed);
  }
  // "4,50" could be 450 dollars or four and a half. Better no price than a wrong one.
  for (const typed of ['', 'free', '-5', '4,50', '1.234', '1e3', '12 13']) assert.equal(cents(typed), null, typed);
  assert.equal(dollars(12_345_50), '$12,345.50');
});
