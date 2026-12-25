// Starts the app and opens it in the Chrome that is installed on this computer. The microphone is always a pretend one:
// it plays a recording, or it beeps.

import { spawn, spawnSync } from 'node:child_process';
import { once } from 'node:events';
import os from 'node:os';
import path from 'node:path';
import { chromium, type BrowserContext, type Page } from 'playwright-core';

const home = path.resolve(import.meta.dirname, '../..');

export const recording = (name: string) => path.join(home, `public/samples/${name}.wav`);

export type App = { address: string; stop: () => Promise<void> };

/** The tests answer with the recorded answers. An empty setting is stronger than the one in your .env.local. */
const NO_MODEL = { MODEL: '', MODEL_URL: '', ANTHROPIC_API_KEY: '' };

/** Always on the same port. A browser keeps the speech model for one address only, and the port is part of it. */
export async function startApp(settings: Record<string, string> = {}): Promise<App> {
  const next = path.join(home, 'node_modules/next/dist/bin/next');
  const app = spawn(process.execPath, [next, 'dev', '--port', '3210'], {
    cwd: home,
    env: { ...process.env, NEXT_TELEMETRY_DISABLED: '1', ...NO_MODEL, ...settings },
    stdio: ['ignore', 'pipe', 'inherit'],
  });
  const address = await new Promise<string>((resolve, reject) => {
    let printed = '';
    app.stdout.on('data', (part) => {
      printed += part;
      const found = /Ready in/.test(printed) && printed.match(/http:\/\/localhost:\d+/);
      if (found) resolve(found[0]);
    });
    app.once('exit', () => reject(new Error(`The app did not start:\n${printed}`)));
  });
  return {
    address,
    stop: async () => {
      // Next runs in a second process of its own. On Windows both have to be named.
      if (process.platform === 'win32') spawnSync('taskkill', ['/pid', String(app.pid), '/T', '/F']);
      else app.kill();
      if (app.exitCode === null) await once(app, 'exit');
    },
  };
}

type Wish = {
  /** The recording that speaks into the microphone. */
  microphone?: string;
  /** The person says no when the browser asks for the microphone. */
  refused?: boolean;
  /** A browser that has never seen the app. All others share one, so the speech model is fetched only once. */
  fresh?: boolean;
  width?: number;
  height?: number;
};

/** Opens a browser and gives its page to the test. */
export async function inBrowser(wish: Wish, work: (page: Page, context: BrowserContext) => Promise<void>) {
  const { width = 1440, height = 900 } = wish;
  const profile = wish.fresh ? '' : path.join(os.tmpdir(), 'quote-app-chrome');
  const context = await chromium.launchPersistentContext(profile, {
    channel: process.env.BROWSER ?? 'chrome',
    headless: !process.env.WATCH,
    viewport: { width, height },
    permissions: wish.refused ? [] : ['microphone'],
    args: [
      '--autoplay-policy=no-user-gesture-required',
      '--use-fake-device-for-media-stream',
      ...(wish.microphone ? [`--use-file-for-fake-audio-capture=${wish.microphone}%noloop`] : []),
      ...(wish.refused ? ['--deny-permission-prompts'] : []),
    ],
  });
  try {
    // Who has been here before has this note. Then the page wakes the speech model up at once.
    if (!wish.fresh) await context.addInitScript(() => localStorage.setItem('ear', 'here'));
    const page = context.pages()[0] ?? (await context.newPage());
    page.setDefaultTimeout(90_000);
    await work(page, context);
  } finally {
    await context.close();
  }
}

/** Opens the app and waits until React has taken over the page. A press before that is lost, on a slow computer. */
export async function open(page: Page, { address }: App) {
  await page.goto(address);
  await page.waitForFunction(() => Object.keys(document.querySelector('.big')!).some((key) => key.startsWith('__react')));
}

/** Waits until the speech model is loaded. The first run of these tests has to fetch it, 67 MB. */
export const awake = (page: Page) => page.locator('.ear[data-model="awake"]').waitFor({ timeout: 600_000 });

/** From now on only this app can be reached, nothing else. */
export const cutTheInternet = (context: BrowserContext) =>
  context.route(
    (url) => url.hostname !== 'localhost',
    (route) => route.abort(),
  );
