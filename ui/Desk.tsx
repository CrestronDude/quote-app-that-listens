'use client';

import { useState } from 'react';
import type { Job } from '../lib/ask.ts';
import type { Quote } from '../lib/quote.ts';
import { Ear } from './Ear.tsx';
import { Sheet } from './Sheet.tsx';

type Answer = Job & { by: string; recorded?: boolean; seconds: number; trouble?: string };

/** The ear on one side and the quote on the other. What is said on the left becomes lines on the right. */
export function Desk() {
  const [quote, setQuote] = useState<Quote>();
  const [by, setBy] = useState('');
  const [writing, setWriting] = useState(false);
  const [trouble, setTrouble] = useState('');

  async function write(words: string) {
    setWriting(true);
    setTrouble('');
    try {
      const response = await fetch('/api/quote', { method: 'POST', body: JSON.stringify({ words }) });
      const { customer, lines, ...answer }: Answer = await response.json();
      if (answer.trouble) {
        setTrouble(answer.trouble);
      } else {
        setQuote({ number: nextNumber(), date: today(), region: quote?.region ?? 'Ontario', customer, lines });
        setBy(
          answer.recorded
            ? `A recorded answer of ${answer.by}. Connect a model to quote your own jobs.`
            : `Written by ${answer.by} in ${answer.seconds.toFixed(1)} seconds.`,
        );
      }
    } catch {
      setTrouble('The app did not answer. Is it still running?');
    }
    setWriting(false);
  }

  return (
    <>
      <Ear writing={writing} refused={trouble} onJob={write} />
      <Sheet quote={quote} writing={writing} by={by} onChange={setQuote} />
    </>
  );
}

const today = () => new Date().toLocaleDateString('en-US', { dateStyle: 'long' });

/** This browser counts, until there is a database. */
function nextNumber() {
  const number = Number(localStorage.getItem('number') ?? 1000) + 1;
  localStorage.setItem('number', String(number));
  return number;
}
