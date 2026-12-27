/**
 * Web Speech, especially Chromium's remote Bengali voices, is more reliable
 * with short utterances. Keep each chunk below ~180 characters and prefer
 * sentence boundaries so the spoken rhythm stays natural.
 */
export const SPEECH_CHUNK_MAX_CHARS = 170;

const SENTENCE_PATTERN = /[^।.?!\n]+[।.?!\n]*/g;

function splitOversizedSentence(sentence: string, maxChars: number): string[] {
  const parts: string[] = [];
  let rest = sentence.trim();

  while (rest.length > maxChars) {
    const window = rest.slice(0, maxChars);
    const boundary = Math.max(window.lastIndexOf(' '), window.lastIndexOf('\n'));
    const cut = boundary > maxChars * 0.5 ? boundary : maxChars;
    const part = rest.slice(0, cut).trim();
    if (part) parts.push(part);
    rest = rest.slice(cut).trim();
  }

  if (rest) parts.push(rest);
  return parts;
}

/** Split text into sentence-aligned chunks safe to queue one at a time. */
export function splitSpeechChunks(
  text: string,
  maxChars = SPEECH_CHUNK_MAX_CHARS,
): string[] {
  const clean = typeof text === 'string' ? text.trim() : '';
  if (!clean || maxChars < 1) return [];

  const sentences = (clean.match(SENTENCE_PATTERN) ?? [clean])
    .map((sentence) => sentence.trim())
    .filter(Boolean);
  const chunks: string[] = [];
  let current = '';

  const flush = () => {
    const value = current.trim();
    if (value) chunks.push(value);
    current = '';
  };

  for (const sentence of sentences) {
    if (sentence.length > maxChars) {
      flush();
      chunks.push(...splitOversizedSentence(sentence, maxChars));
      continue;
    }
    if (current && current.length + 1 + sentence.length > maxChars) flush();
    current = current ? `${current} ${sentence}` : sentence;
  }
  flush();

  return chunks;
}
