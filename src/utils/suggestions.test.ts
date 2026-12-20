import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  BANGLADESH_DISTRICT_SUGGESTIONS,
  CROP_SUGGESTIONS,
  type SuggestionItem,
} from '../constants/agroSuggestions';
import {
  filterSuggestions,
  mergeDynamicSuggestions,
  suggestionLabel,
  toDynamicSuggestion,
} from './suggestions';

function labels(items: SuggestionItem[], locale: 'bn' | 'en' = 'en'): string[] {
  return items.map((item) => (locale === 'bn' ? item.bn : item.en));
}

describe('agro suggestions', () => {
  it('matches Bangla, English and Banglish queries', () => {
    assert.equal(filterSuggestions(CROP_SUGGESTIONS, 'ধান', 'bn')[0]?.en, 'Rice');
    assert.equal(filterSuggestions(CROP_SUGGESTIONS, 'tomato', 'en')[0]?.en, 'Tomato');
    assert.equal(filterSuggestions(CROP_SUGGESTIONS, 'dhan', 'en')[0]?.en, 'Rice');
    assert.equal(filterSuggestions(CROP_SUGGESTIONS, 'dhan', 'bn')[0]?.bn, 'ধান');
    assert.equal(filterSuggestions(CROP_SUGGESTIONS, 'morich', 'en')[0]?.en, 'Chili');
    assert.equal(filterSuggestions(CROP_SUGGESTIONS, 'alu', 'en')[0]?.en, 'Potato');
  });

  it('shows exactly one language in a row', () => {
    const rice = { id: 'rice', category: 'crop' as const, en: 'Rice', bn: 'ধান' };
    assert.equal(suggestionLabel(rice, 'bn'), 'ধান');
    assert.equal(suggestionLabel(rice, 'en'), 'Rice');
  });

  it('ranks prefix matches before substrings', () => {
    const items: SuggestionItem[] = [
      { id: 'a', category: 'crop', en: 'Sweet Potato', bn: 'মিষ্টি আলু' },
      { id: 'b', category: 'crop', en: 'Potato', bn: 'আলু' },
    ];
    assert.deepEqual(labels(filterSuggestions(items, 'pot', 'en')), ['Potato', 'Sweet Potato']);
  });

  it('prefers exact matches and returns no more than the limit', () => {
    const items: SuggestionItem[] = [
      { id: 'a', category: 'crop', en: 'Tomato', bn: 'টমেটো' },
      { id: 'b', category: 'crop', en: 'Cherry Tomato', bn: 'চেরি টমেটো' },
      { id: 'c', category: 'crop', en: 'Tomato Leaf', bn: 'টমেটো পাতা' },
    ];
    const result = filterSuggestions(items, 'tomato', 'en', 2);
    assert.equal(result.length, 2);
    assert.equal(result[0]?.en, 'Tomato');
  });

  it('merges backend values without duplicating known entries', () => {
    const merged = mergeDynamicSuggestions(
      CROP_SUGGESTIONS,
      ['Tomato', 'TOMATO', 'Dragon fruit', ''],
      'product',
    );
    assert.equal(merged.filter((item) => item.en.toLowerCase() === 'tomato').length, 1);
    assert.equal(filterSuggestions(merged, 'dragon', 'en')[0]?.en, 'Dragon fruit');
    assert.equal(filterSuggestions(merged, 'dragon', 'en').length, 1);
  });

  it('collapses duplicate labels inside filterSuggestions', () => {
    const items: SuggestionItem[] = [
      { id: 'static', category: 'crop', en: 'Rice', bn: 'ধান' },
      { id: 'dynamic', category: 'product', en: 'Rice', bn: 'Rice' },
    ];
    assert.equal(filterSuggestions(items, 'rice', 'en').length, 1);
  });

  it('returns the first bounded items for an empty query', () => {
    const result = filterSuggestions(CROP_SUGGESTIONS, '   ', 'bn', 3);
    assert.equal(result.length, 3);
    assert.equal(result[0]?.en, CROP_SUGGESTIONS[0]?.en);
  });

  it('covers all 64 districts and keeps Bangla labels', () => {
    assert.equal(BANGLADESH_DISTRICT_SUGGESTIONS.length, 64);
    const dhaka = filterSuggestions(BANGLADESH_DISTRICT_SUGGESTIONS, 'dhaka', 'bn')[0];
    assert.equal(dhaka?.bn, 'ঢাকা');
    assert.equal(toDynamicSuggestion('   ', 'district'), null);
  });
});
