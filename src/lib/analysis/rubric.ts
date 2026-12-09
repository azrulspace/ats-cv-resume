/**
 * Ordalincv's general resume rubric (v1.3.4). Weights and score bands are ours: they are not an
 * official ATS score or a hiring standard. The model scores each category 0–100 with evidence;
 * this file, never the model, computes the overall score.
 *
 * Unassessable categories (too little evidence in the CV, or something text can't show) are
 * left out and the remaining weights are rescaled, so missing evidence never counts as 0 or 100.
 * Coverage (the share of the rubric's weight that could be assessed) is always shown; below
 * MIN_COVERAGE there is no overall score at all.
 */
export const RUBRIC_VERSION = 'rubric-v1-2026-12';

export const CATEGORY_IDS = [
  'ats', 'summary', 'experience', 'skills', 'education', 'grammar', 'visual', 'positioning',
] as const;
export type CategoryId = (typeof CATEGORY_IDS)[number];

/** Percent weights; they add up to 100 (checked in tests). */
export const WEIGHTS: Record<CategoryId, number> = {
  ats: 20,
  summary: 15,
  experience: 20,
  skills: 10,
  education: 10,
  grammar: 10,
  visual: 10,
  positioning: 5,
};

/** Least share of the rubric (by weight) that must be assessable to give an overall score. */
export const MIN_COVERAGE = 60;

export type ScoreBand = 'excellent' | 'veryGood' | 'good' | 'needsImprovement' | 'weak';

export function scoreBand(score: number): ScoreBand {
  if (score >= 90) return 'excellent';
  if (score >= 80) return 'veryGood';
  if (score >= 70) return 'good';
  if (score >= 60) return 'needsImprovement';
  return 'weak';
}

export interface CategoryScore {
  id: CategoryId;
  weight: number;
  /** null: not assessable. */
  score: number | null;
}

export interface ScoreSummary {
  /** Weighted mean of the assessable categories, rounded; null when coverage < MIN_COVERAGE. */
  overall: number | null;
  /** Percent of the rubric's weight that was assessable (0–100). */
  coverage: number;
  categories: CategoryScore[];
}

/**
 * overall = Σ(score × weight) / Σ(weight of assessable categories).
 * With every category assessable this is exactly Σ(score × weight) / 100.
 */
export function computeScores(scores: Partial<Record<CategoryId, number | null>>): ScoreSummary {
  const categories = CATEGORY_IDS.map(id => {
    const raw = scores[id];
    const score = typeof raw === 'number' && Number.isFinite(raw) ? Math.min(100, Math.max(0, Math.round(raw))) : null;
    return { id, weight: WEIGHTS[id], score };
  });
  const assessed = categories.filter(c => c.score !== null);
  const coverage = assessed.reduce((sum, c) => sum + c.weight, 0);
  const weighted = assessed.reduce((sum, c) => sum + (c.score as number) * c.weight, 0);
  const overall = coverage >= MIN_COVERAGE && coverage > 0 ? Math.round(weighted / coverage) : null;
  return { overall, coverage, categories };
}

/** Builder section a category's advice is about (for "Open in the builder" links). */
export const CATEGORY_SECTION: Partial<Record<CategoryId, string>> = {
  summary: 'summary',
  experience: 'experience',
  skills: 'skills',
  education: 'education',
  positioning: 'summary',
};
