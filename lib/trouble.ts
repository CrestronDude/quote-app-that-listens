/** Something went wrong, and the message is meant for the person in front of the screen. */
export class Trouble extends Error {}

/** For a model that gives no answer. The status is the number its address sent back, if it sent anything. */
export function noAnswer(cause: unknown, status?: number): Trouble {
  const why =
    status === 401 || status === 403
      ? 'The model does not accept the key in .env.local.'
      : status === 404
        ? 'There is no such model. Check its name in .env.local.'
        : status === 429 || status === 529
          ? 'The model is busy. Try again in a moment.'
          : 'The model did not answer. Check the connection and try again.';
  return new Trouble(why, { cause });
}
