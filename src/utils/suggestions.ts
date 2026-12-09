import type { SuggestionCategory, SuggestionItem } from '@/constants/agroSuggestions';

export type SuggestionLocale = 'bn' | 'en';

/** Locale-aware display label for a suggestion item. */
export function suggestionLabel(item: SuggestionItem, locale: SuggestionLocale): string {
  return locale === 'bn' ? item.bn : item.en;
}

function normalize(text: string): string {
  return text.trim().toLocaleLowerCase();
}

function dedupe(items: SuggestionItem[]): SuggestionItem[] {
  const seen = new Set<string>();
  const result: SuggestionItem[] = [];
  for (const item of items) {
    const key = normalize(item.en) || normalize(item.bn);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    result.push(item);
  }
  return result;
}

/**
 * Rank a single item against the query. Exact matches rank before prefixes,
 * which rank before substrings. We test every searchable field, so a Bangla
 * query still finds items whose English name is displayed.
 */
function matchRank(item: SuggestionItem, needle: string): number {
  const fields = [item.en, item.bn, ...(item.aliases ?? [])];
  let best = Number.POSITIVE_INFINITY;
  for (const field of fields) {
    const value = normalize(field);
    if (!value) continue;
    if (value === needle) return -1;
    if (value.startsWith(needle)) best = Math.min(best, 0);
    else if (value.includes(needle)) best = Math.min(best, 1);
  }
  return best;
}

/**
 * Pure suggestion filter. Never blocks free text: callers keep the typed value
 * and only offer these as optional matches.
 *
 * - Empty query returns the first `limit` items so a focused field can show chips.
 * - Duplicate labels (for example a static crop plus a dynamic product with the
 *   same name) are collapsed, keeping the first entry, which has Bangla text.
 */
export function filterSuggestions(
  items: SuggestionItem[],
  query: string,
  _locale: SuggestionLocale,
  limit = 6,
): SuggestionItem[] {
  const unique = dedupe(items);
  const needle = normalize(query);
  if (!needle) return unique.slice(0, Math.max(0, limit));

  const ranked = unique
    .map((item, index) => ({ item, index, rank: matchRank(item, needle) }))
    .filter((entry) => Number.isFinite(entry.rank))
    .sort((a, b) => {
      if (a.rank !== b.rank) return a.rank - b.rank;
      const lengthDelta = a.item.en.length - b.item.en.length;
      if (lengthDelta !== 0) return lengthDelta;
      return a.index - b.index;
    });

  return ranked.slice(0, Math.max(0, limit)).map((entry) => entry.item);
}

/** Wrap a value typed or fetched from the backend as a searchable suggestion. */
export function toDynamicSuggestion(
  value: string,
  category: SuggestionCategory,
): SuggestionItem | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  return {
    id: `dynamic:${category}:${normalize(trimmed)}`,
    category,
    en: trimmed,
    bn: trimmed,
  };
}

/**
 * Merge backend-driven values (for example available crops/districts) into the
 * static dictionary. Duplicates are ignored, so a known district keeps its
 * Bangla label and a new value still becomes selectable.
 */
export function mergeDynamicSuggestions(
  base: SuggestionItem[],
  values: string[],
  category: SuggestionCategory,
): SuggestionItem[] {
  const merged = [...base];
  const seen = new Set(merged.map((item) => normalize(item.en) || normalize(item.bn)));
  for (const value of values) {
    const item = toDynamicSuggestion(value, category);
    if (!item) continue;
    const key = normalize(item.en);
    if (seen.has(key)) continue;
    seen.add(key);
    merged.push(item);
  }
  return merged;
}
