import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import type { Page } from 'playwright-core';
import { inBrowser, open, startApp, type App } from './browser.ts';

let app: App;
before(async () => {
  app = await startApp();
});
after(() => app.stop());

const DECK =
  'This one is for Dana. Take out the old deck, 10 by 12 feet, and haul it away. Then build a cedar deck, 12 by 16 feet, with railing along the front and both short sides, and four steps.';

async function type(page: Page, words: string) {
  await open(page, app);
  await page.getByRole('textbox', { name: 'The job in words' }).fill(words);
  await page.getByRole('button', { name: 'Write the quote' }).click();
}
const done = (page: Page) => page.locator('.sheet[data-state="done"]').waitFor();
const text = (page: Page, place: string) => page.locator(place).innerText();

test('words become lines, and typed prices become a total', async () => {
  await inBrowser({ fresh: true }, async (page) => {
    await type(page, DECK);
    await done(page);
    assert.match(await text(page, '.sheet header'), /Quote 1001\s+For Dana/);
    assert.match(await text(page, '.by'), /^A recorded answer of claude-haiku-5-5/);
    assert.deepEqual(await page.locator('.lines h3').allInnerTexts(), ['Tear out', 'Build']);
    assert.equal(await page.getByText('no price yet').count(), 4);
    assert.match(await text(page, '.total dt'), /Total so far\s+4 lines are still open/);

    for (const [i, price] of ['8.50', '42', '65', '$180'].entries()) await page.getByLabel(/^Price of/).nth(i).fill(price);
    assert.equal(await text(page, '.total dt'), 'Total');
    assert.equal(await text(page, '.total .unseen'), '$14,016.52');
    // The large figure counts up to the same number.
    await page.locator('.total [aria-hidden]', { hasText: '$14,016.52' }).waitFor({ timeout: 5000 });

    const amount = page.getByLabel('Amount of Cedar deck');
    assert.equal(await amount.inputValue(), '12 × 16');
    await amount.fill('14 x 16');
    assert.match(await text(page, '.lines li:nth-child(2) .how'), /= 224 sq ft at \$/);
    await amount.fill('a lot');
    assert.match(await text(page, '.lines li:nth-child(2)'), /how much\?/);
    assert.match(await text(page, '.total dt'), /Total so far\s+1 line is still open/);

    await amount.fill('192');
    await page.getByLabel('Where the job is').selectOption('Quebec');
    assert.match(await text(page, '.sums'), /GST 5%[^]*QST 9.975%/);
  });
});

test('when there is no quote, the page says why, and the words are still there', async () => {
  await inBrowser({ fresh: true }, async (page) => {
    await type(page, 'Two doors for Sam');
    assert.match(await text(page, '.trouble'), /only know my three samples/);
    assert.equal(await page.getByRole('textbox', { name: 'The job in words' }).inputValue(), 'Two doors for Sam');
    await page.route('**/api/quote', (route) => route.abort());
    await page.getByRole('button', { name: 'Try again' }).click();
    await page.getByText('The app did not answer').waitFor();
    assert.equal(await page.locator('.sheet').getAttribute('data-state'), 'empty');
  });
});

test('on a small phone the page moves to the quote, and nothing is cut off', async () => {
  await inBrowser({ fresh: true, width: 360, height: 640 }, async (page) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await type(page, DECK);
    await done(page);
    await page.waitForFunction(() => document.querySelector('.sheet')!.getBoundingClientRect().top < 40);
    for (const [i, price] of ['999.99', '1,250', '6500', '180'].entries()) await page.getByLabel(/^Price of/).nth(i).fill(price);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 360);
    const wide = await page.locator('.sheet *').evaluateAll((all) => all.filter((one) => one.getBoundingClientRect().right > 344).length);
    assert.equal(wide, 0, 'everything stays on the paper');
    // Who asked for less motion sees the final amount at once.
    assert.equal(await text(page, '.total [aria-hidden]'), await text(page, '.total .unseen'));
    assert.equal(await page.evaluate(() => document.getAnimations().length), 0);
  });
});
