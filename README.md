<a href="https://crestrondude.github.io/portfolio/learn/quote-app/"><img src="docs/stage-2.webp" width="1280" alt="Large 3D letters say: it writes the quote. Behind them two screens show the app, with the words it heard and a finished quote on white paper."></a>

# Quote app that listens

Say a job out loud and get a priced quote. You build it yourself in ten stages, from an empty folder to a live site that
takes payments. This repository holds the free stages, with all of their code and tests.

| Stage | What the app can do after it | Lesson |
|---|---|---|
| **1. It hears you** | You talk, and the words appear while you talk. Speech to text runs in the browser, with no API key and no server | [Read, watch or listen](https://crestrondude.substack.com/p/speech-to-text-in-the-browser) |
| **2. It writes the quote, and code does the sums** | A model turns the words into lines, and code works out every quantity, the total and the tax | [Read, watch or listen](https://crestrondude.substack.com/p/voice-to-quote-structured-outputs) (from 28 December 2026) |

Stages 3 to 10 come with a [paid subscription to the newsletter](https://crestrondude.substack.com/subscribe), one a week:
your own price list, an exam for the model, changes by voice, sign-in and a database, PDF and email, signature and
deposit, subscriptions, and the launch. [All ten with their dates](https://crestrondude.github.io/portfolio/learn/quote-app/).

Every stage has a tag, so `git checkout stage-1` or `git checkout stage-2` gives you exactly the code of its lesson.

## Run it

You need [Node.js](https://nodejs.org) 24 or newer and Chrome or Edge.

```
npm install
npm run dev
```

Open http://localhost:3000 and press one of the three samples. A computer voice says a job, and it becomes a quote. Fill
in the prices, and the total counts along. A line without a price says so.

The first press fetches the speech model (67 MB from huggingface.co) and the program that runs it (5.5 MB from
cdn.jsdelivr.net). The browser keeps both. Your voice is turned into words on your own computer and is sent nowhere.

## Connect a model for your own jobs

Without a model the app answers with recorded answers, and only for its samples. For everything else, copy
`.env.example` to `.env.local`, fill in one of these and start the app again:

- **Claude:** `ANTHROPIC_API_KEY=` and your key from https://platform.claude.com. The app then uses `claude-haiku-5-5`,
  the cheapest one. `MODEL=claude-sonnet-5-6` answers faster and costs more.
- **Claude without a key in a file:** sign in with
  [`ant auth login`](https://platform.claude.com/docs/en/cli-sdks-libraries/cli/quickstart) and set only `MODEL=`.
- **Ollama or another provider:** `MODEL_URL=http://localhost:11434/v1` and `MODEL=` with the name of the model.

The words of the job then go to that model. The sound still does not.

**This app has no login yet.** Whoever can open the page can use your key, so keep it on your own computer for now.

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Starts the app |
| `npm test` | Tests the parts, in a few seconds |
| `npm run test:page` | Opens the real page in Chrome, and a recording speaks into its microphone. Takes a few minutes |
| `npm run typecheck` | Checks the types |
| `npm run build`, then `npm start` | Builds the app for real use and starts it |

The page tests start the app themselves, so stop `npm run dev` first. They use the Chrome on your computer. For Edge set
`BROWSER=msedge`. Set `WATCH=1` to see the window. No test asks a real model, so none of them costs anything.

## What is where

| File | What |
|---|---|
| `lib/ears.ts`, `public/tap.js` | The microphone, and what its sound has to look like |
| `lib/listen.ts` | Reads the sound again and again while you talk |
| `lib/hearing.ts`, `lib/hearing.worker.ts` | The speech model, in a worker |
| `lib/ask.ts` | What the model is asked, and the check of its answer |
| `lib/schema.ts` | The form of the answer. The same schema goes to the model and checks what comes back |
| `lib/models.ts` | Picks the model: `claude.ts`, `compatible.ts` or `recorded.ts` |
| `lib/sums.ts` | Works out `12 * 16` |
| `lib/money.ts` | Whole cents, rounding and sales tax |
| `lib/quote.ts` | The quote and all its totals |
| `app/api/quote/route.ts` | Words in, lines out |
| `ui/` | The ear, the sheet of paper, and the desk that holds both |

The jobs, names and prices are made up. The voices are computer voices. `public/samples` has two more recordings,
`haggle.wav` and `change.wav`, for stages 3 and 5.

## License

The code in this repository, stages 1 and 2, is under the [MIT license](LICENSE). Use it wherever you like. The later stages
come with the newsletter, and their code has terms of its own: use it in your own apps, also in ones you sell, but please
don't publish it, or sell it as a template, a kit or a course.

The speech model is [Moonshine](https://huggingface.co/onnx-community/moonshine-base-ONNX) (MIT). Your browser fetches it
from Hugging Face, and it isn't part of this repository. The typeface is
[Mona Sans](https://github.com/github/mona-sans) (OFL).
