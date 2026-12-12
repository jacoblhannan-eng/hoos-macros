/** Typed message contracts between content scripts, pages and the service worker (validated with zod). */
import { z } from 'zod';

export const RequestSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('ping') }),
  z.object({ type: z.literal('dictionary/list') }),
  z.object({ type: z.literal('dictionary/add'), word: z.string().trim().min(1).max(64) }),
  z.object({ type: z.literal('dictionary/remove'), word: z.string().min(1).max(64) }),
  z.object({ type: z.literal('dismissals/list') }),
  z.object({ type: z.literal('dismissals/add'), key: z.string().min(1).max(256), checkId: z.string(), host: z.string() }),
  z.object({ type: z.literal('dismissals/clear') }),
  z.object({ type: z.literal('editor/open') })
]);
export type Request = z.infer<typeof RequestSchema>;
export type RequestType = Request['type'];

export const ResponseSchemas = {
  ping: z.object({ ok: z.literal(true), version: z.string() }),
  'dictionary/list': z.object({ words: z.array(z.string()) }),
  'dictionary/add': z.object({ words: z.array(z.string()) }),
  'dictionary/remove': z.object({ words: z.array(z.string()) }),
  'dismissals/list': z.object({ keys: z.array(z.string()), suppressed: z.array(z.string()) }),
  'dismissals/add': z.object({ keys: z.array(z.string()), suppressed: z.array(z.string()), newlySuppressed: z.string().nullable() }),
  'dismissals/clear': z.object({ keys: z.array(z.string()), suppressed: z.array(z.string()) }),
  'editor/open': z.object({ ok: z.boolean() })
} satisfies Record<RequestType, z.ZodType>;

export type ResponseFor<T extends RequestType> = z.infer<(typeof ResponseSchemas)[T]>;
export type RequestOf<T extends RequestType> = Extract<Request, { type: T }>;

export const ErrorSchema = z.object({ error: z.string() });
