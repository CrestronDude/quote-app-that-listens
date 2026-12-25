// Turns an open ear into words while the person is still talking.

import { quietest, RATE, spoken, type Ear } from './ears.ts';

/** A longer piece is cut in a pause. That is quicker, and from 35 seconds at once the model made up a sentence. */
const LONGEST = 16 * RATE;

export type Hear = (sound: Float32Array) => Promise<string>;

/**
 * Reads the open piece of sound again and again and shows the words each time. When the piece gets long, the part up
 * to a pause is read a last time and settled. Silence is never read, so after a pause the second press costs no time.
 */
export async function listen(ear: Ear, hear: Hear, show: (words: string) => void): Promise<string> {
  let closed = false;
  void ear.closed.then(() => (closed = true));
  let settled = '';
  let open = '';
  let from = 0;
  let read = 0;
  const words = () => [settled, open].filter(Boolean).join(' ');
  for (;;) {
    const last = closed; // looked up before the sound is taken, so the last reading has all of it
    const sound = ear.sound(from);
    // The last reading may have ended in the middle of a word. So the moment before its end counts as new, too.
    const more = spoken(sound, read - 0.3 * RATE);
    if (last && !more) return words();
    if (more && sound.length > LONGEST) {
      const cut = quietest(sound, LONGEST / 2, LONGEST);
      const piece = sound.slice(0, cut);
      open = spoken(piece, 0) ? withoutStutter(await hear(piece)) : '';
      settled = words();
      open = '';
      from += cut;
      read = 0;
      // The next reading shows the rest. When there is no rest, these were the last words.
      if (!spoken(sound, cut)) show(settled);
    } else if (more && (last || sound.length - read >= RATE)) {
      open = withoutStutter(await hear(sound));
      if (last) return words();
      read = sound.length;
      show(words());
    } else {
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
  }
}

/** Sound that ends inside a word can make the model stutter: "ten, ten, ten, ten". Two in a row are left alone. */
const withoutStutter = (words: string) => words.replace(/\b(\w+(?: \w+)?)(?:\W+\1\b){2,}/gi, '$1');
