import { z } from 'zod';
import { CATEGORIES } from '../checks/types';

export const AUDIENCES = ['general', 'knowledgeable', 'expert'] as const;
export const FORMALITIES = ['informal', 'neutral', 'formal'] as const;
export const DOMAINS = ['general', 'academic', 'business', 'email', 'casual', 'creative'] as const;
export const INTENTS = ['inform', 'describe', 'convince', 'tell-a-story'] as const;
export const VARIANTS = ['auto', 'us', 'uk', 'ca', 'au'] as const;

export const GoalsSchema = z.object({
  audience: z.enum(AUDIENCES).catch('general'),
  formality: z.enum(FORMALITIES).catch('neutral'),
  domain: z.enum(DOMAINS).catch('general'),
  intent: z.enum(INTENTS).catch('inform')
});
export type Goals = z.infer<typeof GoalsSchema>;

const categoryToggles = Object.fromEntries(CATEGORIES.map((c) => [c, z.boolean().catch(true)])) as Record<(typeof CATEGORIES)[number], z.ZodCatch<z.ZodBoolean>>;

export const SettingsSchema = z.object({
  schemaVersion: z.literal(3).catch(3),
  enabled: z.boolean().catch(true),
  /** host -> true (force on) / false (force off). Overrides the sensitive-domain default. */
  siteOverrides: z.record(z.string(), z.boolean()).catch({}),
  goals: GoalsSchema.catch({ audience: 'general', formality: 'neutral', domain: 'general', intent: 'inform' }),
  languageVariant: z.enum(VARIANTS).catch('auto'),
  nonNativeSpeaker: z.boolean().catch(false),
  /** spec §8: disables tiers 1–4 when they exist */
  localOnly: z.boolean().catch(false),
  categories: z.object(categoryToggles).catch(Object.fromEntries(CATEGORIES.map((c) => [c, true])) as Record<(typeof CATEGORIES)[number], boolean>),
  /** per-check overrides of enabledByDefault */
  checks: z.record(z.string(), z.boolean()).catch({}),
  showPerfOverlay: z.boolean().catch(false)
});
export type Settings = z.infer<typeof SettingsSchema>;

export const DEFAULT_SETTINGS: Settings = SettingsSchema.parse({});

/** Parse anything (old versions, partial objects, garbage) into valid settings. */
export function parseSettings(raw: unknown): Settings {
  const obj = typeof raw === 'object' && raw !== null ? (raw as Record<string, unknown>) : {};
  const migrated: Record<string, unknown> = { ...obj };
  // v2 (Proofmark 2.x) stored tone/domain/dialect/disabledSites at the top level
  if (!('goals' in obj) && ('tone' in obj || 'domain' in obj)) {
    const tone = obj['tone'];
    const domain = obj['domain'];
    migrated['goals'] = {
      formality: tone === 'formal' ? 'formal' : tone === 'friendly' ? 'informal' : 'neutral',
      intent: tone === 'persuasive' ? 'convince' : 'inform',
      domain: typeof domain === 'string' ? domain : 'general',
      audience: 'general'
    };
  }
  if (!('languageVariant' in obj) && typeof obj['dialect'] === 'string') migrated['languageVariant'] = obj['dialect'];
  if (!('siteOverrides' in obj) && Array.isArray(obj['disabledSites'])) {
    migrated['siteOverrides'] = Object.fromEntries((obj['disabledSites'] as unknown[]).filter((h): h is string => typeof h === 'string').map((h) => [h, false]));
  }
  return SettingsSchema.parse(migrated);
}
