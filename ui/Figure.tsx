import { useEffect, useRef } from 'react';
import { dollars } from '../lib/money.ts';

/** An amount of money that counts up or down to its new value. Screen readers get the final value at once. */
export function Figure({ cents }: { cents: number }) {
  const place = useRef<HTMLSpanElement>(null);
  const now = useRef(0);
  useEffect(() => {
    const [from, began] = [now.current, performance.now()];
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let frame = 0;
    const draw = () => {
      const part = still ? 1 : Math.min(1, (performance.now() - began) / 700);
      // Fast at first and slow at the end. The last step is the exact amount.
      now.current = part === 1 ? cents : Math.round(from + (cents - from) * (1 - (1 - part) ** 3));
      place.current!.textContent = dollars(now.current);
      if (part < 1) frame = requestAnimationFrame(draw);
    };
    draw();
    return () => cancelAnimationFrame(frame);
  }, [cents]);
  return (
    <>
      <span ref={place} aria-hidden="true" />
      <span className="unseen">{dollars(cents)}</span>
    </>
  );
}
