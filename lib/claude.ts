import Anthropic, { APIError } from '@anthropic-ai/sdk';
import type { Model } from './ask.ts';
import { noAnswer, Trouble } from './trouble.ts';

/** Claude. The client finds the key by itself: in ANTHROPIC_API_KEY, or from "ant auth login". */
export function claude(name: string): Model {
  return {
    name,
    async answer({ system, words, schema }) {
      const client = new Anthropic({ timeout: 90_000 });
      const message = await client.messages
        .create({
          model: name,
          max_tokens: 16_000, // The model thinks before it writes, and that counts, too.
          system,
          messages: [{ role: 'user', content: words }],
          output_config: { effort: 'low', format: { type: 'json_schema', schema } },
        })
        .catch((error) => {
          throw noAnswer(error, error instanceof APIError ? error.status : undefined);
        });
      if (message.stop_reason !== 'end_turn') {
        throw new Trouble('The model did not finish its answer. Try again.', { cause: message.stop_reason });
      }
      return message.content.findLast((part) => part.type === 'text')?.text ?? '';
    },
  };
}
