'use client';

import { useEffect, useRef, useState } from 'react';
import { inPlainWords, openMicrophone, playRecording, type Ear as OpenEar } from '../lib/ears.ts';
import { startHearing } from '../lib/hearing.ts';
import { listen, type Hear } from '../lib/listen.ts';
import { SAMPLES } from '../lib/samples.ts';
import { Icon } from './Icon.tsx';

const NO_MODEL = 'The speech model did not load. Check the internet connection and press again. You can type the job too.';
const NOTHING = 'I heard nothing. Check that the microphone is on, then press again.';

type Props = { writing: boolean; refused: string; onJob: (words: string) => void };

/** Turns a voice into words and hands them on. Refused is the reason why the last words did not become a quote. */
export function Ear({ writing, refused, onJob }: Props) {
  const [state, setState] = useState<'idle' | 'listening' | 'finishing'>('idle');
  const [words, setWords] = useState('');
  const [said, setSaid] = useState('');
  const [trouble, setTrouble] = useState('');
  const [model, setModel] = useState<'asleep' | 'waking' | 'awake'>('asleep');
  const [fetched, setFetched] = useState({ loaded: 0, total: 0 });
  const hear = useRef<Hear>(null);
  const ear = useRef<OpenEar>(null);

  useEffect(() => {
    const hearing = startHearing((loaded, total) => setFetched({ loaded, total }));
    hear.current = hearing.hear;
    // Who has been here before has the model already. It wakes up now, so the first words come sooner.
    if (localStorage.getItem('ear')) void wake(hearing.hear);
    return hearing.stop;
  }, []);

  async function wake(hear: Hear) {
    setModel('waking');
    await hear(new Float32Array(0)).then(
      () => setModel('awake'),
      () => setModel('asleep'),
    );
  }

  async function start(open: () => Promise<OpenEar>) {
    setTrouble('');
    try {
      ear.current = await open();
    } catch (error) {
      return setTrouble(inPlainWords(error));
    }
    setWords('');
    setState('listening');
    void ear.current.closed.then(() => setState((now) => (now === 'listening' ? 'finishing' : now)));
    try {
      const all = await listen(ear.current, hear.current!, setWords);
      localStorage.setItem('ear', 'here');
      setModel('awake');
      setWords(all);
      if (all) hand(all);
      else setTrouble(NOTHING);
    } catch {
      ear.current.close();
      setTrouble(NO_MODEL);
    }
    setState('idle');
  }

  function hand(words: string) {
    setTrouble('');
    setSaid(words);
    onJob(words);
  }

  const busy = state !== 'idle' || writing;
  const problem = trouble || refused;
  const fetching = fetched.loaded < fetched.total;
  return (
    <section className="ear" aria-label="Say the job" data-model={model}>
      <div className="speak">
        <button
          className="big"
          data-state={state}
          disabled={state === 'finishing' || writing}
          aria-label={state === 'listening' ? 'Stop listening' : 'Start listening'}
          onClick={() => (state === 'listening' ? ear.current?.close() : start(openMicrophone))}
        >
          <Rings ear={state === 'listening' ? ear.current : null} />
          <span className="disc">
            <Icon name={state === 'listening' ? 'stop' : 'microphone'} />
          </span>
        </button>
        <p className="hint">
          {state === 'listening' && 'Listening. Press when you are done.'}
          {state === 'finishing' && 'Reading the last words.'}
          {state === 'idle' && writing && 'Writing the quote.'}
          {!busy && model === 'waking' && 'The ear is waking up. You can talk already.'}
          {!busy && model !== 'waking' && (words ? 'Press to say it again.' : 'Press and say the job.')}
        </p>
      </div>

      {fetching && <Fetching {...fetched} />}

      <div className="said">
        {busy ? (
          <p className="words">{words || <span className="faint">I am all ears</span>}</p>
        ) : (
          <textarea
            className="words"
            aria-label="The job in words"
            placeholder="Or type it here"
            rows={Math.max(2, Math.ceil(words.length / 34))}
            value={words}
            onChange={(event) => setWords(event.target.value)}
          />
        )}
        {problem && !busy && (
          <p className="trouble" role="alert">
            {problem}
          </p>
        )}
        {words.trim() && !busy && (words !== said || refused) && (
          <button className="pill" onClick={() => hand(words)}>
            {words === said ? 'Try again' : 'Write the quote'}
          </button>
        )}
        <p className="unseen" role="status">
          {state === 'listening' ? 'Listening' : said && `You said: ${said}`}
        </p>
      </div>

      <ul className="samples" aria-label="Sample jobs, spoken by a computer voice">
        {SAMPLES.map(({ id, name }) => (
          <li key={id}>
            <button disabled={busy} onClick={() => start(() => playRecording(`/samples/${id}.wav`))}>
              <span className="round">
                <Icon name={id} />
              </span>
              {name}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Rings that follow the voice. Each one shows the level a moment later than the one inside it, so a word travels out. */
function Rings({ ear }: { ear: OpenEar | null }) {
  const box = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!ear) return;
    const levels: number[] = Array(24).fill(0);
    let frame = 0;
    const draw = () => {
      levels.unshift(Math.max(ear.level(), levels[0] * 0.9));
      levels.pop();
      [2, 9, 16, 23].forEach((back, ring) => box.current?.style.setProperty(`--level-${ring}`, levels[back].toFixed(3)));
      frame = requestAnimationFrame(draw);
    };
    draw();
    return () => cancelAnimationFrame(frame);
  }, [ear]);
  return (
    <span className="rings" ref={box} data-live={ear !== null} aria-hidden="true">
      <i />
      <i />
      <i />
      <i />
    </span>
  );
}

function Fetching({ loaded, total }: { loaded: number; total: number }) {
  const mb = (bytes: number) => Math.round(bytes / 1e6);
  return (
    <div className="fetching">
      <progress value={loaded} max={total} aria-label="Fetching the speech model" />
      <p>
        Fetching the speech model, {mb(loaded)} of {mb(total)} MB. Only this once.
      </p>
    </div>
  );
}
