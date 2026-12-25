import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { cents, dollars, REGIONS, type Region } from '../lib/money.ts';
import { totals, type Line, type Quote } from '../lib/quote.ts';
import { count, pretty, typed } from '../lib/sums.ts';
import { Figure } from './Figure.tsx';

type Props = { quote?: Quote; writing: boolean; by: string; onChange: (quote: Quote) => void };

/** The quote as a sheet of paper. data-state says how far it is: empty, writing or done. */
export function Sheet({ quote, writing, by, onChange }: Props) {
  const place = useRef<HTMLDivElement>(null);
  const shown = writing ? undefined : quote;

  // On a phone the sheet is below the ear, so the page moves there when a new quote is done.
  useEffect(() => {
    if (quote && matchMedia('(max-width: 63.99rem)').matches) place.current?.scrollIntoView();
  }, [quote?.number]);

  return (
    <div className="paper" ref={place}>
      <section
        className="sheet"
        aria-label="The quote"
        aria-busy={writing}
        data-state={writing ? 'writing' : quote ? 'done' : 'empty'}
      >
        <header>
          <p>
            <strong>Your Company</strong> {shown ? `Quote ${shown.number}` : 'Quote'}
          </p>
          <p>
            <span>{shown?.customer && `For ${shown.customer}`}</span> {shown?.date}
          </p>
        </header>
        {shown ? <Lines key={shown.number} quote={shown} onChange={onChange} /> : <Blank writing={writing} />}
      </section>
      <p className="by" role="status">
        {shown && by}
      </p>
    </div>
  );
}

function Blank({ writing }: { writing: boolean }) {
  return (
    <div className="blank">
      {!writing && 'Say a job, and its lines appear here.'}
      {writing && [68, 46, 58, 39].map((width) => <i key={width} style={{ width: `${width}%` }} />)}
      <p className="large" aria-hidden="true">
        {dollars(0)}
      </p>
    </div>
  );
}

function Lines({ quote, onChange }: { quote: Quote; onChange: (quote: Quote) => void }) {
  const { each, open, subtotal, taxes, total } = totals(quote);
  const change = (at: number, news: Partial<Line>) =>
    onChange({ ...quote, lines: quote.lines.map((line, i) => (i === at ? { ...line, ...news } : line)) });
  return (
    <>
      <ol className="lines">
        {quote.lines.map((line, i) => (
          <li key={i} style={{ '--i': i } as CSSProperties}>
            {line.stage !== quote.lines[i - 1]?.stage && <h3>{line.stage}</h3>}
            <Item line={line} {...each[i]} onChange={(news) => change(i, news)} />
          </li>
        ))}
      </ol>
      <dl className="sums">
        <div>
          <dt>Subtotal</dt>
          <dd>
            <Figure cents={subtotal} />
          </dd>
        </div>
        <div>
          <dt>
            Sales tax in{' '}
            <select
              aria-label="Where the job is"
              value={quote.region}
              onChange={(event) => onChange({ ...quote, region: event.target.value as Region })}
            >
              {Object.keys(REGIONS).map((region) => (
                <option key={region}>{region}</option>
              ))}
            </select>
          </dt>
        </div>
        {taxes.map((tax) => (
          <div key={tax.name}>
            <dt>
              {tax.name} {tax.rate / 1000}%
            </dt>
            <dd>
              <Figure cents={tax.cents} />
            </dd>
          </div>
        ))}
        <div className="total">
          <dt>
            {open ? 'Total so far' : 'Total'}
            {open > 0 && <small>{open === 1 ? '1 line is still open' : `${open} lines are still open`}</small>}
          </dt>
          <dd className="large">
            <Figure cents={total} />
          </dd>
        </div>
      </dl>
    </>
  );
}

type ItemProps = { line: Line; amount: number | null; cents: number | null; onChange: (news: Partial<Line>) => void };

/** One line: what it is and what it costs, and under it in small type where the number comes from. */
function Item({ line, amount, cents: cost, onChange }: ItemProps) {
  const { what, sum, ask, unit, price } = line;
  const isSum = sum !== null && /\D/.test(sum.replace('.', ''));
  return (
    <>
      <b>{what}</b>
      <span className="cost">
        {cost !== null ? <Figure cents={cost} /> : <em>{amount === null ? 'how much?' : 'no price yet'}</em>}
      </span>
      <span className="how">
        {sum === null && <q>{ask ?? 'How much?'}</q>}
        <Field
          label={`Amount of ${what}`}
          start={sum === null ? '' : pretty(sum)}
          empty="amount"
          onType={(text) => onChange({ sum: typed(text) })}
        />
        {isSum && amount !== null && `= ${count(amount)} `}
        {unit} at $
        <Field
          label={`Price of ${what}, ${unit}`}
          start={price === null ? '' : dollars(price).replace('$', '')}
          empty="price"
          onType={(text) => onChange({ price: cents(text) })}
        />
      </span>
    </>
  );
}

type FieldProps = { label: string; start: string; empty: string; onType: (text: string) => void };

/** A place on the paper to write in. */
function Field({ label, start, empty, onType }: FieldProps) {
  const [text, setText] = useState(start);
  return (
    <input
      aria-label={label}
      value={text}
      placeholder={empty}
      size={Math.max(text.length, 5)}
      onChange={(event) => {
        setText(event.target.value);
        onType(event.target.value);
      }}
    />
  );
}
