import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { POST } from '../app/api/quote/route.ts';
import { ask, check, type Model } from '../lib/ask.ts';
import { chooseModel } from '../lib/models.ts';
import { recorded, sameJob } from '../lib/recorded.ts';
import { Trouble } from '../lib/trouble.ts';

const DECK =
  'This one is for Dana. Take out the old deck, 10 by 12 feet, and haul it away. Then build a cedar deck, 12 by 16 feet, with railing along the front and both short sides, and four steps.';

// Nobody's key is used here.
beforeEach(() => {
  for (const name of ['MODEL', 'MODEL_URL', 'MODEL_KEY', 'ANTHROPIC_API_KEY']) delete process.env[name];
});

const good = { stage: 'Build', what: 'Deck', ask: null, sum: '12 * 16', unit: 'sq ft' };
const answer = (...lines: object[]) => JSON.stringify({ customer: null, lines });

test('a good answer becomes lines in the order of the work, and none of them has a price', () => {
  const job = check(answer({ ...good, stage: 'Finish', what: 'Stain' }, good, { ...good, what: 'Fence', sum: null, ask: 'How long?' }));
  assert.deepEqual(job.lines.map((line) => line.what), ['Deck', 'Fence', 'Stain']);
  assert.ok(job.lines.every((line) => line.price === null));
});

test('a broken answer is refused, and the message says what is wrong', () => {
  for (const [text, message] of [
    ['Sure! Here is your quote:', /not the kind of data/],
    ['null', /not an object/],
    ['{"lines":[]}', /no "customer"/],
    [JSON.stringify({ customer: null, lines: [], total: 5 }), /has "total", and nobody asked for that/],
    [answer({ ...good, price: 4200 }), /Line 1 has "price", and nobody asked/],
    [answer(good, { ...good, unit: 'bucket' }), /Line 2, unit is "bucket", and it has to be one of: sq ft, ft/],
    [answer({ ...good, sum: 192 }), /Line 1, sum is not a text/],
    [answer({ ...good, sum: '12 * 16 = 192' }), /Line 1, Deck: "12 \* 16 = 192" is not a sum/],
    [answer({ ...good, sum: '12 - 16' }), /not more than zero/],
    [answer({ ...good, sum: null }), /either a sum or a question/],
    [answer({ ...good, ask: 'How long?' }), /either a sum or a question/],
    [answer({ ...good, what: ' ' }), /needs a short name/],
    [answer(), /no work in these words/],
  ] as const) {
    assert.throws(() => check(text), (error) => error instanceof Trouble && message.test(error.message), text);
  }
});

test('a choice in other capitals is the same choice, and comes out in our own spelling', () => {
  // The documentation of Claude warns of it: models up to version 5.5 may write "Tear Out" for "Tear out".
  const ours = check(answer(good, { ...good, stage: 'Tear out', what: 'Old deck' }));
  assert.deepEqual(ours.lines.map((line) => [line.stage, line.unit]), [['Tear out', 'sq ft'], ['Build', 'sq ft']]);
  assert.deepEqual(check(answer(good, { ...good, stage: 'Tear Out', what: 'Old deck', unit: 'Sq Ft' })), ours);
  assert.throws(() => check(answer({ ...good, stage: 'Tear' })), /stage is "Tear", and it has to be one of: Tear out/);
});

test('the model gets the words, the rules and the schema, and its text goes through the check', async () => {
  let asked: Parameters<Model['answer']>[0] | undefined;
  const model: Model = { name: 'pretend', answer: async (question) => ((asked = question), answer(good)) };
  assert.equal((await ask('A deck, 12 by 16', model)).lines.length, 1);
  assert.equal(asked?.words, 'A deck, 12 by 16');
  assert.match(asked?.system ?? '', /Do not work it out/);
  assert.equal(asked?.schema.type, 'object');
});

test('without a model the samples work, and other jobs get an honest answer', async () => {
  assert.equal(chooseModel(), recorded);
  // The ear writes a number as a word today and as digits tomorrow.
  assert.ok(sameJob(DECK, DECK.replace('10 by 12', 'ten by twelve').replace('four', '4')));
  assert.ok(!sameJob(DECK, DECK.replace('16', '18')), 'another size is another job');
  assert.ok(!sameJob(DECK, 'Bathroom for Marcus, 10 by 12, 12 by 16, four'));

  const response = await POST(new Request('http://localhost', { method: 'POST', body: JSON.stringify({ words: DECK }) }));
  const job = await response.json();
  assert.equal(job.recorded, true);
  assert.deepEqual(job.lines.map((line: { sum: string }) => line.sum), ['10 * 12', '12 * 16', '16 + 2 * 12', '4']);
});

test('trouble comes back as a sentence', async (t) => {
  t.mock.method(console, 'error', () => {});
  for (const [body, message] of [
    ['{"words":"Two doors for Sam"}', /I only know my three samples/],
    ['{"words":" "}', /Say or type the job first/],
    ['not json', /Say or type the job first/],
    [JSON.stringify({ words: 'deck '.repeat(1000) }), /too long/],
  ] as const) {
    const response = await POST(new Request('http://localhost', { method: 'POST', body }));
    assert.equal(response.status, 422);
    assert.match((await response.json()).trouble, message);
  }
});
