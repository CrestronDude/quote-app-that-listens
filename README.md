<a href="https://crestrondude.substack.com/p/speech-to-text-in-the-browser"><img src="docs/stage-1.webp" width="1280" alt="Large 3D letters say: it hears you. Behind them two screens show the app, with its round orange button and the words it heard."></a>

# Quote app that listens

Say a job out loud and get a priced quote. You build it yourself in ten stages, from an empty folder to a live site that
takes payments. This repository holds the free stages, with all of their code and tests.

| Stage | What the app can do after it | Lesson |
|---|---|---|
| **1. It hears you** | You talk, and the words appear while you talk. Speech to text runs in the browser, with no API key and no server | [Read, watch or listen](https://crestrondude.substack.com/p/speech-to-text-in-the-browser) |
| **2. It writes the quote, and code does the sums** | A model turns the words into lines, and code works out every quantity, the total and the tax | 28 December 2026 |

Stages 3 to 10 come with a [paid subscription to the newsletter](https://crestrondude.substack.com/subscribe), one a week:
your own price list, an exam for the model, changes by voice, sign-in and a database, PDF and email, signature and
deposit, subscriptions, and the launch. [All ten with their dates](https://crestrondude.github.io/portfolio/learn/quote-app/).

Every stage has a tag, so `git checkout stage-1` gives you exactly the code of its lesson.

## Run it

You need [Node.js](https://nodejs.org) 24 or newer and Chrome or Edge.

```
npm install
npm run dev
```

Open http://localhost:3000, press the round button and say a job. Or press one of the three samples, and a computer
voice says it for you.

No key, no account. The first press fetches the speech model (67 MB from huggingface.co) and the program that runs it
(5.5 MB from cdn.jsdelivr.net). The browser keeps both, and from then on the ear works without the internet. Your voice
is turned into words on your own computer. It is sent nowhere.

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Starts the app |
| `npm test` | Tests the parts, in a few seconds |
| `npm run test:page` | Opens the real page in Chrome, and a recording speaks into its microphone. Takes a few minutes |
| `npm run typecheck` | Checks the types |
| `npm run build`, then `npm start` | Builds the app for real use and starts it |

The page tests use the Chrome on your computer. For Edge set `BROWSER=msedge`. Set `WATCH=1` to see the window.

## What is where

| File | What |
|---|---|
| `lib/ears.ts` | The microphone, and what its sound has to look like |
| `public/tap.js` | Takes the sound out of the browser's sound thread |
| `lib/listen.ts` | Reads the sound again and again while you talk |
| `lib/hearing.ts` | Talks to the speech model |
| `lib/hearing.worker.ts` | The speech model itself, in a worker |
| `ui/Ear.tsx` | The button, the rings and the words |

The jobs and names are made up. The voices are computer voices.

## License

The code is under the [MIT license](LICENSE). Use it wherever you like. The speech model is
[Moonshine](https://huggingface.co/onnx-community/moonshine-base-ONNX) (MIT). Your browser fetches it from Hugging Face,
and it isn't part of this repository. The typeface is [Mona Sans](https://github.com/github/mona-sans) (OFL).
