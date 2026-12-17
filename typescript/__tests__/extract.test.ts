import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { z as z3 } from 'zod/v3';
import { extract, type Schema } from '../index.js';

const adapter = {
  captureScreenshot: async () => '',
  getHTML: async () => '<h1>Lamp</h1>',
  evaluate: async () => '',
} as unknown as Parameters<typeof extract>[0];

function llm(answer: unknown) {
  const prompts: string[] = [];
  const provider = {
    chatJSON: async (messages: { content: unknown }[]) => {
      prompts.push(String(messages[0].content));
      return answer;
    },
  } as unknown as Parameters<typeof extract>[1];
  return { provider, prompts };
}

describe('extract', () => {
  it('validates with a Zod 4 schema, infers its type and describes it to the model', async () => {
    const { provider, prompts } = llm({ name: 'Lamp', price: 12 });
    const out = await extract(adapter, provider, 'product', z.object({ name: z.string(), price: z.number() }));
    const price: number = out.price;
    expect(price).toBe(12);
    expect(prompts[0]).toContain('price');
  });

  it('validates with a Zod 3 schema', async () => {
    const schema = z3.object({ name: z3.string() });
    const out = await extract(adapter, llm({ name: 'Lamp' }).provider, 'product', schema);
    const name: string = out.name;
    expect(name).toBe('Lamp');
    await expect(extract(adapter, llm({ name: 1 }).provider, 'product', schema)).rejects.toThrow();
  });

  it('accepts any object with a parse method', async () => {
    const schema: Schema<string[]> = { parse: (d) => (d as { tags: string[] }).tags };
    expect(await extract(adapter, llm({ tags: ['a'] }).provider, 'tags', schema)).toEqual(['a']);
  });
});
