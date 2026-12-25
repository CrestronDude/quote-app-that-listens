import assert from 'node:assert/strict';
import { test } from 'node:test';
import { count, pretty, typed, work } from '../lib/sums.ts';

test('sums come out right, in hundredths', () => {
  for (const [sum, right] of [
    ['12 * 16', 192_00],
    ['2 * (8 + 10) * 8', 288_00],
    ['16 + 2 * 12', 40_00],
    ['20 - 4 - 4', 12_00], // From left to right.
    ['100 / 4 / 5', 5_00],
    ['30 + 6 / 12', 30_50],
    ['0.1 + 0.2', 30],
    ['1 / 3 * 3', 1_00], // Exact, not 0.9999.
    ['1 / 3', 33],
    ['0.125', 13], // Half a hundredth is rounded up.
  ] as const) {
    assert.equal(work(sum), right, sum);
  }
});

test('everything else is refused, and the message says why', () => {
  for (const sum of ['', '12 x 16', '12 *', '(12', '12)', '12 16', '-5', '2 ** 3', '1e9', '.5', 'process.exit()']) {
    assert.throws(() => work(sum), /is not a sum/, sum);
  }
  assert.throws(() => work('5 / (3 - 3)'), /divides by zero/);
  assert.throws(() => work('5 - 8'), /is not more than zero/);
  assert.throws(() => work('1000 * 1001'), /is more than a million/);
  assert.throws(() => work(`1${' + 1'.repeat(40)}`), /is not a sum/, 'a sum nobody can check at a glance');
});

test('people type sums their own way, and read them with real signs', () => {
  assert.equal(typed('12 x 16'), '12 * 16');
  assert.equal(typed(' 12 by 16 '), '12 * 16');
  assert.equal(typed('1,200'), '1200');
  assert.equal(typed('1,5'), null, 'better no amount than ten times too much');
  assert.equal(typed('about 40'), null);
  assert.equal(pretty('2*(8+10)*8'), '2 × (8 + 10) × 8');
  assert.equal(typed(pretty('30 - 6 / 12')), '30 - 6 / 12');
  assert.equal(count(1920050), '19,200.5');
});
