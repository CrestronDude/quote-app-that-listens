import type { Model } from './ask.ts';
import { noAnswer, Trouble } from './trouble.ts';

/** Any address that speaks OpenAI's chat format, such as Ollama on your own computer or another provider. */
export function compatible(url: string, name: string, key = 'none'): Model {
  return {
    name,
    async answer({ system, words, schema }) {
      const response = await fetch(`${url.replace(/\/$/, '')}/chat/completions`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${key}` },
        body: JSON.stringify({
          model: name,
          messages: [
            { role: 'system', content: system },
            { role: 'user', content: words },
          ],
          response_format: { type: 'json_schema', json_schema: { name: 'job', strict: true, schema } },
        }),
        // A model on your own computer may need its time.
        signal: AbortSignal.timeout(240_000),
      }).catch((error) => {
        throw noAnswer(error);
      });
      if (!response.ok) throw noAnswer(await response.text(), response.status);
      const [choice] = (await response.json()).choices ?? [];
      if (choice?.finish_reason !== 'stop') {
        throw new Trouble('The model did not finish its answer. Try again.', { cause: choice?.finish_reason });
      }
      return choice.message.content ?? '';
    },
  };
}
