import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  OFFICER_ADVISORY_TEXT,
  sanitizeSpokenText,
  spokenDiagnosisSummary,
  spokenSummary,
  stripMarkdown,
} from './voiceText';

describe('voice text helpers', () => {
  it('strips Markdown from assistant replies', () => {
    const cleaned = stripMarkdown(
      '# Summary\n\n**Possible issue:** leaf spots\n\n- Check the underside\n- Use clear water\n\n[Guide](https://example.test)',
    );
    assert.doesNotMatch(cleaned, /[#*]/);
    assert.doesNotMatch(cleaned, /https?:\/\//);
    assert.match(cleaned, /Possible issue: leaf spots/);
    assert.match(cleaned, /Check the underside/);
    assert.match(cleaned, /Guide/);
  });

  it('always appends the extension-officer advisory', () => {
    const en = spokenSummary('Leaf spots are visible.', 'en');
    const bn = spokenSummary('পাতায় দাগ দেখা যাচ্ছে।', 'bn');
    assert.match(en, /extension officer/i);
    assert.match(en, /unverified/i);
    assert.ok(bn.includes('কৃষি সম্প্রসারণ কর্মকর্তা'));
    assert.ok(bn.includes('অযাচাইকৃত'));
  });

  it('never speaks certainty, a diagnosis claim or a percentage', () => {
    const summary = spokenSummary(
      'Confirmed diagnosis: there is an 85% chance. **Apply urea 50 kg** per acre.',
      'en',
    );
    const lower = summary.toLowerCase();
    assert.doesNotMatch(lower, /confirmed/);
    assert.doesNotMatch(lower, /diagnos/);
    assert.doesNotMatch(summary, /%/);
    assert.doesNotMatch(summary, /\b85\b/);
    assert.match(lower, /extension officer/);
  });

  it('removes Bangla certainty and percentage wording', () => {
    const summary = spokenSummary('নিশ্চিত রোগ নির্ণয়, ৮৫% সম্ভাবনা।', 'bn');
    assert.ok(!summary.includes('নিশ্চিত'));
    assert.ok(!summary.includes('নির্ণয়'));
    assert.ok(!summary.includes('%'));
    assert.ok(summary.includes('কৃষি সম্প্রসারণ কর্মকর্তা'));
  });

  it('bounds long replies but keeps the advisory at the end', () => {
    const long = `${'This is a long sentence. '.repeat(80)}`;
    const summary = spokenSummary(long, 'en', { maxChars: 120 });
    assert.ok(summary.length <= 200);
    assert.match(summary, /extension officer/i);
  });

  it('joins diagnosis parts and uses a custom notice without duplication', () => {
    const summary = spokenDiagnosisSummary(
      ['Possible observation: leaf spot', 'Check the underside of leaves'],
      'en',
      'Ask a local extension officer before using any product.',
    );
    assert.match(summary, /Possible observation/);
    assert.match(summary, /extension officer/i);
    assert.equal(
      (summary.match(/extension officer/gi) ?? []).length,
      1,
    );
  });

  it('sanitizes without leaving double punctuation or spaces', () => {
    assert.equal(sanitizeSpokenText('Chance 70 % .'), 'Chance.');
    assert.equal(sanitizeSpokenText('  confirmed  '), 'possible');
    assert.ok(OFFICER_ADVISORY_TEXT.en.length > 0);
    assert.ok(OFFICER_ADVISORY_TEXT.bn.length > 0);
  });
});
