import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { awake, cutTheInternet, inBrowser, open, recording, startApp, type App } from './browser.ts';

let app: App;
before(async () => {
  app = await startApp();
});
after(() => app.stop());

const NUMBERS = { four: 4, eight: 8, ten: 10, twelve: 12, sixteen: 16 };
/** The numbers in a text, in order, whether they are written as digits or as words. */
const numbers = (text: string) =>
  (text.toLowerCase().match(/\d+|\b(four|eight|ten|twelve|sixteen)\b/g) ?? []).map(
    (found) => NUMBERS[found as keyof typeof NUMBERS] ?? Number(found),
  );

test('a voice says a job into the microphone, the words appear, and they become a quote', async (t) => {
  await inBrowser({ microphone: recording('deck') }, async (page, context) => {
    // A slow start must not cost the first word.
    await page.addInitScript(() => {
      const load = AudioWorklet.prototype.addModule;
      AudioWorklet.prototype.addModule = async function (address) {
        await new Promise((resolve) => setTimeout(resolve, 1500));
        return load.call(this, address);
      };
    });
    await open(page, app);
    await awake(page);
    const calls: string[] = [];
    context.on('request', (request) => calls.push(`${request.method()} ${request.url()} ${request.postData() ?? ''}`));

    await page.getByRole('button', { name: 'Start listening' }).click();
    const heard = (word: string) =>
      page.waitForFunction((word) => document.querySelector('.words')?.textContent?.includes(word), word);
    await heard('old deck');
    const early = await page.locator('.words').innerText();
    await heard('steps');
    const pressed = Date.now();
    await page.getByRole('button', { name: 'Stop listening' }).click();
    const field = page.getByRole('textbox', { name: 'The job in words' });
    await field.waitFor();
    const all = await field.inputValue();
    t.diagnostic(`while talking: ${early}`);
    t.diagnostic(`${((Date.now() - pressed) / 1000).toFixed(1)} s after the second press: ${all}`);

    assert.match(all, /Dana.*old deck.*haul it away.*cedar deck.*railing.*both short sides.*steps/is);
    assert.deepEqual(numbers(all), [10, 12, 12, 16, 4]);
    assert.ok(early.length < all.length, 'the words come while the voice is still talking');
    assert.doesNotMatch(early, /(\b\w+ \w+\b)\W+\1\W+\1/, 'the model repeats itself');
    assert.match(await page.locator('.ear [role=status]').innerText(), /You said: This one is for Dana/);
    assert.equal(await page.locator('.sheet[data-state="done"] li').count(), 4);
    // The words went to the app, and nothing else. The sound never leaves the browser.
    const sent = `POST ${app.address}/api/quote ${JSON.stringify({ words: all })}`;
    assert.deepEqual(calls.filter((call) => !call.startsWith(`GET ${app.address}/`)), [sent]);
  });
});

test('a sample job needs no microphone, and after the first visit no internet', async (t) => {
  await inBrowser({}, async (page, context) => {
    await open(page, app);
    await awake(page);
    await cutTheInternet(context);
    await page.reload();
    await awake(page);
    await page.getByRole('button', { name: 'Bathroom' }).click();
    await page.getByText('Listening. Press when you are done.').waitFor();
    const field = page.getByRole('textbox', { name: 'The job in words' });
    await field.waitFor();
    const all = await field.inputValue();
    t.diagnostic(all);
    assert.match(all, /Marcus.*porcelain.*toilet.*vanity.*walls.*coats/is);
    assert.deepEqual(numbers(all).slice(0, 3), [8, 10, 8]);
  });
});

test('no permission, no microphone or no secure page: the page says what to do, and typing works', async () => {
  for (const [why, sentence] of [
    ['refused', /microphone is blocked for this page\. Allow it/],
    ['missing', /There is no microphone\. Plug one in/],
    ['not secure', /listens only on localhost or on a page with https/],
  ] as const) {
    await inBrowser({ refused: why === 'refused' }, async (page) => {
      await page.addInitScript((why) => {
        if (why === 'not secure') Object.defineProperty(window, 'isSecureContext', { value: false });
        if (why !== 'missing') return;
        navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('', 'NotFoundError'));
      }, why);
      await open(page, app);
      // With the keyboard: the big button is the first thing the tab key reaches.
      await page.keyboard.press('Tab');
      await page.keyboard.press('Enter');
      assert.match(await page.locator('.trouble').innerText(), sentence);
      const field = page.getByRole('textbox', { name: 'The job in words' });
      await field.fill('Two doors for Sam');
      assert.equal(await field.inputValue(), 'Two doors for Sam');
    });
  }
});

test('a new visitor without the internet is told what is missing, and can press again', async () => {
  await inBrowser({ fresh: true }, async (page, context) => {
    await cutTheInternet(context);
    await open(page, app);
    await page.getByRole('button', { name: 'Basement' }).click();
    assert.match(await page.locator('.trouble').innerText(), /speech model did not load.*internet.*type the job/i);
    // The same when the page itself lost the connection and the worker cannot even start.
    await page.route(/worker/, (route) => route.abort());
    await open(page, app);
    await page.getByRole('button', { name: 'Basement' }).click();
    assert.match(await page.locator('.trouble').innerText(), /speech model did not load/i);
    assert.ok(await page.getByRole('button', { name: 'Start listening' }).isEnabled());
  });
});

test('nothing is cut off on a small phone, and the button is where the thumb is', async () => {
  await inBrowser({ width: 360, height: 640 }, async (page) => {
    await open(page, app);
    // On the empty sheet the gray amount stands below the sentence, and not on top of it.
    const [sentence, amount] = await page.locator('.blank').evaluate((blank) => {
      const text = document.createRange();
      text.selectNode(blank.firstChild!);
      return [text.getBoundingClientRect().bottom, blank.querySelector('p')!.getBoundingClientRect().top];
    });
    assert.ok(sentence <= amount, `${sentence} and ${amount}`);
    await page.getByRole('textbox', { name: 'The job in words' }).fill('Replace twelve windows in the old schoolhouse');
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 360);
    const button = await page.getByRole('button', { name: 'Start listening' }).boundingBox();
    assert.ok(button && button.y > 320 && button.y + button.height <= 640, JSON.stringify(button));

    const moving = () => page.evaluate(() => document.getAnimations().length);
    assert.ok((await moving()) > 0, 'the rings breathe');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    assert.equal(await moving(), 0, 'and stand still for people who asked their computer for less motion');
  });
});
