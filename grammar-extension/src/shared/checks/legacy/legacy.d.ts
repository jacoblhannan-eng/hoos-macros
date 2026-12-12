/** Types for the ported rule engine, which registers itself on globalThis. */
export interface LegacyIssue {
  id: string;
  key: string;
  start: number;
  end: number;
  fixStart: number;
  fixEnd: number;
  category: string;
  sub?: string;
  rule: string;
  title: string;
  message?: string;
  replacements: string[];
  original: string;
  underlined: string;
  ctxStart?: number;
  ctxEnd?: number;
  wide?: boolean;
}

export interface LegacyStats {
  words: number;
  sentences: number;
  characters: number;
  avgSentenceLength: number;
  readingTimeSec: number;
  fleschReadingEase: number;
  readabilityLabel: string;
  gradeLevel: number;
  tone: string;
}

export interface LegacyOptions {
  tone?: 'neutral' | 'formal' | 'friendly' | 'persuasive';
  domain?: 'general' | 'academic' | 'business' | 'casual' | 'creative';
  dialect?: 'auto' | 'us' | 'uk';
  multiline?: boolean;
  categories?: Record<string, boolean>;
  dictionary?: string[];
  ignored?: string[];
}

export interface LegacyEngine {
  check(text: string, opts?: LegacyOptions): { issues: LegacyIssue[]; stats: LegacyStats };
}

declare global {
  // eslint-disable-next-line no-var
  var GrammarEngine: LegacyEngine | undefined;
}
