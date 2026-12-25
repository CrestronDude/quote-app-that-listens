import { ask } from '../../../lib/ask.ts';
import { chooseModel } from '../../../lib/models.ts';
import { Trouble } from '../../../lib/trouble.ts';

/** Words go in, the lines of a quote come out. When something is wrong, a sentence for the person comes out. */
export async function POST(request: Request) {
  try {
    const { words } = await request.json().catch(() => ({}));
    if (typeof words !== 'string' || !words.trim()) throw new Trouble('Say or type the job first.');
    if (words.length > 4000) throw new Trouble('That is too long for one quote. Split it into two.');
    const started = Date.now();
    const model = chooseModel();
    const job = await ask(words, model);
    return Response.json({ ...job, by: model.name, recorded: model.recorded, seconds: (Date.now() - started) / 1000 });
  } catch (error) {
    if (!(error instanceof Trouble)) throw error;
    console.error(error.message, error.cause ?? '');
    return Response.json({ trouble: error.message }, { status: 422 });
  }
}
