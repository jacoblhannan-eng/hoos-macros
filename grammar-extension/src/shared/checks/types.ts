/** Suggestion schema shared by every tier (spec §6). */
export const CATEGORIES = ['correctness', 'clarity', 'engagement', 'delivery', 'consistency', 'style'] as const;
export type Category = (typeof CATEGORIES)[number];

export type Tier = 0 | 1 | 2 | 3 | 4;

export interface Suggestion {
  id: string;
  checkId: string;
  category: Category;
  tier: Tier;
  /** underline range in the field's plain text */
  start: number;
  end: number;
  /** range the replacement applies to (often equals start/end) */
  fixStart: number;
  fixEnd: number;
  original: string;
  /** best first; empty means "consider rewriting" */
  replacements: string[];
  title: string;
  explanation: string;
  learnMore?: string;
  confidence: number;
  paragraphHash: string;
  /** sentence bounds for previewing full-sentence rewrites */
  contextStart?: number;
  contextEnd?: number;
  /** a sub-label for the card header, e.g. "Passive voice" */
  label?: string;
}

export interface CategoryInfo {
  label: string;
  color: string;
  /** lower wins when ranges overlap (spec §6 merge rule 1) */
  priority: number;
}

export const CATEGORY_INFO: Record<Category, CategoryInfo> = {
  correctness: { label: 'Correctness', color: '#e5484d', priority: 0 },
  consistency: { label: 'Consistency', color: '#f76b15', priority: 1 },
  style: { label: 'Style guide', color: '#0d74ce', priority: 2 },
  clarity: { label: 'Clarity', color: '#3e63dd', priority: 3 },
  engagement: { label: 'Engagement', color: '#30a46c', priority: 4 },
  delivery: { label: 'Delivery', color: '#8e4ec6', priority: 5 }
};

export interface DocumentStats {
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

export interface CheckResult {
  suggestions: Suggestion[];
  stats: DocumentStats | null;
}
