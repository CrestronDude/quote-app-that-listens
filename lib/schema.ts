// A small part of JSON Schema: as much as this app needs. The same schema goes to the model and checks what comes back,
// so the two can never drift apart.

export type Schema =
  | { type: 'object'; properties: Record<string, Schema>; required: string[]; additionalProperties: false }
  | { type: 'array'; items: Schema }
  | { type: 'string'; enum?: readonly string[] }
  | { type: ['string', 'null'] };

/** An object that has all of these and nothing else. */
export const object = (properties: Record<string, Schema>): Schema => ({
  type: 'object',
  properties,
  required: Object.keys(properties),
  additionalProperties: false,
});

/** The message says what does not fit, like: line 2, unit is "bucket". */
export class Misfit extends Error {}

/** Gives the answer back when it fits. Choices come back in our own spelling: a model may write "Tear Out" for "Tear out". */
export function fit(value: unknown, schema: Schema, place = ''): unknown {
  const wrong = (problem: string) => new Misfit(`${place || 'The answer'} ${problem}`);
  if (schema.type === 'object') {
    if (typeof value !== 'object' || value === null || Array.isArray(value)) throw wrong('is not an object');
    const strange = Object.keys(value).find((key) => !Object.hasOwn(schema.properties, key));
    if (strange) throw wrong(`has "${strange}", and nobody asked for that`);
    const parts = Object.entries(schema.properties).map(([key, inner]) => {
      if (!Object.hasOwn(value, key)) throw wrong(`has no "${key}"`);
      return [key, fit(value[key as keyof typeof value], inner, place ? `${place}, ${key}` : key)];
    });
    return Object.fromEntries(parts);
  }
  if (schema.type === 'array') {
    if (!Array.isArray(value)) throw wrong('is not a list');
    return value.map((one, i) => fit(one, schema.items, `${place.replace(/s$/, '')} ${i + 1}`));
  }
  if (value === null && schema.type !== 'string') return null;
  if (typeof value !== 'string') throw wrong('is not a text');
  if (!('enum' in schema) || !schema.enum) return value;
  const ours = schema.enum.find((one) => one.toLowerCase() === value.toLowerCase());
  if (!ours) throw wrong(`is "${value}", and it has to be one of: ${schema.enum.join(', ')}`);
  return ours;
}
