import type { Locale } from '@/types/locale';

/**
 * Spoken safety advisory. Every spoken AI reply ends with this sentence so a
 * farmer hears the extension-officer guidance even when the screen is away.
 */
export const OFFICER_ADVISORY_TEXT: Record<Locale, string> = {
  en: 'This is an unverified suggestion. Check with your local agriculture extension officer before acting.',
  bn: 'এটি একটি অযাচাইকৃত পরামর্শ। ব্যবস্থা নেওয়ার আগে স্থানীয় কৃষি সম্প্রসারণ কর্মকর্তার সাথে যোগাযোগ করুন।',
};

const MAX_DEFAULT_CHARS = 600;

/** Turn light Markdown from the assistant into clean speech text. */
export function stripMarkdown(input: string): string {
  let text = input.replace(/\r\n?/g, '\n');

  // Fenced code blocks, then inline code.
  text = text.replace(/```[\s\S]*?```/g, ' ');
  text = text.replace(/`([^`]*)`/g, '$1');

  // Images before links: ![alt](url) keeps the alt text.
  text = text.replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1');
  text = text.replace(/\[([^\]]+)\]\([^)]*\)/g, '$1');

  // HTML tags and autolinks.
  text = text.replace(/<[^>]+>/g, ' ');
  text = text.replace(/<https?:\/\/[^>]+>/g, ' ');

  // Headings, blockquotes, rules, list markers and task boxes.
  text = text.replace(/^\s{0,3}#{1,6}\s+/gm, '');
  text = text.replace(/^\s{0,3}>\s?/gm, '');
  text = text.replace(/^\s{0,3}(?:[-*_]\s*){3,}$/gm, ' ');
  text = text.replace(/^\s{0,3}(?:[-*+]|\d+[.)])\s+(?:\[[ xX]\]\s*)?/gm, '');

  // Emphasis and strikethrough markers.
  text = text.replace(/(\*\*|__|\*|_|~~)/g, '');

  // Escaped Markdown punctuation and table pipes.
  text = text.replace(/\\([\\`*_{}[\]()#+\-.!|>])/g, '$1');
  text = text.replace(/^\s*\|/gm, '').replace(/\|\s*$/gm, '').replace(/\s*\|\s*/g, ', ');
  text = text.replace(/^\s*:?-{2,}:?\s*$/gm, ' ');

  return text
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{2,}/g, '\n')
    .trim();
}

/**
 * Remove claims and numbers that must never be spoken for an unverified photo
 * suggestion: certainty ("confirmed", "diagnosed") and percentages.
 */
export function sanitizeSpokenText(input: string): string {
  let text = input;

  // Percentages, including "50%" and "50 %". Never speak a confidence value.
  text = text.replace(/[0-9০-৯]+(?:[.,][0-9০-৯]+)?\s*(?:%|percent(?:age)?\b)/gi, ' ');
  text = text.replace(/[0-9০-৯]+(?:[.,][0-9০-৯]+)?\s*শতাংশ\b/g, ' ');

  // English certainty words, case-insensitive.
  text = text.replace(/\bconfirmed\b/gi, 'possible');
  text = text.replace(/\bdiagnosed\b/gi, 'observed');
  text = text.replace(/\bdiagnosis\b/gi, 'possible issue');
  text = text.replace(/\bdiagnose\b/gi, 'review');

  // Bangla equivalents.
  text = text.replace(/রোগ\s*নির্ণয়/g, 'সম্ভাব্য সমস্যা');
  text = text.replace(/নির্ণয়/g, 'পর্যবেক্ষণ');
  text = text.replace(/নিশ্চিত/g, 'সম্ভাব্য');

  return text.replace(/\s{2,}/g, ' ').replace(/\s+([.,!?;:।])/g, '$1').trim();
}

function clipToSentence(text: string, maxChars: number): string {
  if (text.length <= maxChars) return text;
  const window = text.slice(0, maxChars);
  const boundary = Math.max(
    window.lastIndexOf('।'),
    window.lastIndexOf('.'),
    window.lastIndexOf('!'),
    window.lastIndexOf('?'),
  );
  if (boundary > maxChars * 0.5) return window.slice(0, boundary + 1).trim();
  return window.trim();
}

function includesOfficerAdvice(text: string, locale: Locale): boolean {
  if (locale === 'bn') {
    return text.includes('কৃষি সম্প্রসারণ কর্মকর্তা') || text.includes(OFFICER_ADVISORY_TEXT.bn);
  }
  return /extension officer/i.test(text) || text.includes(OFFICER_ADVISORY_TEXT.en);
}

/**
 * Build the text that is actually spoken for any AI reply. It strips Markdown,
 * removes unsafe certainty/percentage wording, bounds the length, and always
 * ends with the extension-officer advisory.
 */
export function spokenSummary(
  text: string,
  locale: Locale,
  options: { notice?: string; maxChars?: number } = {},
): string {
  const maxChars = options.maxChars ?? MAX_DEFAULT_CHARS;
  const clean = sanitizeSpokenText(stripMarkdown(text));
  const clipped = clipToSentence(clean, maxChars);
  const advisory = options.notice?.trim() || OFFICER_ADVISORY_TEXT[locale];
  if (!clipped) return advisory;
  if (includesOfficerAdvice(clipped, locale)) return clipped;
  return `${clipped} ${advisory}`;
}

/** Compose a spoken summary from an already-rendered diagnosis card. */
export function spokenDiagnosisSummary(
  parts: (string | undefined | null)[],
  locale: Locale,
  notice?: string,
): string {
  return spokenSummary(parts.filter((part): part is string => Boolean(part?.trim())).join('. '), locale, {
    ...(notice ? { notice } : {}),
  });
}
