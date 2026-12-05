// Release notes arrive as escaped Discord text with <br> line breaks and
// Discord markdown. The home page turns that into a title plus paragraph,
// heading and bullet blocks.

export interface ReleaseNoteBlock {
  type: 'p' | 'h' | 'ul';
  lines: string[];
}

export interface ParsedReleaseNote {
  title: string;
  blocks: ReleaseNoteBlock[];
}

const LINE_BREAK = /<br\s*\/?>\n?/i;
const CUSTOM_EMOJI = /&lt;a?:\w+:\d+&gt;/g;
const BULLET = /^(?:[-*•]|\d+[.)])\s+/;
const HEADING = /^#{1,3}\s+(.+)$/;
const WHOLE_BOLD = /^(?:__)?\*\*(.+?)\*\*(?:__)?:?$/;
const SENTENCE = /^(.{12,}?[.!?])(?:\s+|$)/;
const MAX_TITLE = 100;

const ENTITIES: Record<string, string> = {
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&#039;': "'",
  '&#39;': "'",
  '&apos;': "'"
};

const decodeEntities = (text: string) =>
  text.replace(/&(?:amp|lt|gt|quot|#0?39|apos);/g, (e) => ENTITIES[e] ?? e);

const stripMarkdown = (text: string) =>
  text.replace(/\*\*|__|~~|\|\||`/g, '').replace(/\*(\S.*?\S|\S)\*/g, '$1');

export const toPlainText = (html: string) =>
  decodeEntities(stripMarkdown(html.replace(/<[^>]+>/g, ''))).trim();

export const renderInlineMarkdown = (html: string) =>
  html
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[^*\w])\*(\S(?:.*?\S)?)\*(?!\w)/g, '$1<em>$2</em>')
    .replace(/__|~~|\|\||`/g, '');

const truncateAtWord = (text: string, max: number) => {
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  const space = cut.lastIndexOf(' ');
  return `${(space > max / 2 ? cut.slice(0, space) : cut).trimEnd()}…`;
};

const takeTitle = (lines: string[]): string => {
  const first = lines[0];
  if (first === undefined) return '';

  const heading = first.match(HEADING) ?? first.match(WHOLE_BOLD);
  if (heading) {
    lines.shift();
    return toPlainText(heading[1]);
  }

  if (!first.includes('<')) {
    const sentence = first.match(SENTENCE);
    const sentenceTitle = sentence ? toPlainText(sentence[1]) : '';
    if (sentence && sentenceTitle.length <= MAX_TITLE) {
      const rest = first.slice(sentence[0].length).trim();
      if (rest) lines[0] = rest;
      else lines.shift();
      return sentenceTitle;
    }
  }

  const plain = toPlainText(first);
  if (plain.length <= MAX_TITLE && !first.includes('<a ')) {
    lines.shift();
    return plain;
  }
  return truncateAtWord(plain, 80);
};

export const parseReleaseNote = (html: string): ParsedReleaseNote => {
  const lines = html
    .replace(CUSTOM_EMOJI, '')
    .split(LINE_BREAK)
    .map((line) => line.trim());
  while (lines.length && !lines[0]) lines.shift();

  const title = takeTitle(lines);
  const blocks: ReleaseNoteBlock[] = [];
  let paragraphOpen = false;

  lines.forEach((line) => {
    const last = blocks[blocks.length - 1];
    if (!line) {
      paragraphOpen = false;
      return;
    }
    if (BULLET.test(line)) {
      const item = renderInlineMarkdown(line.replace(BULLET, ''));
      if (last?.type === 'ul') last.lines.push(item);
      else blocks.push({ type: 'ul', lines: [item] });
      paragraphOpen = false;
      return;
    }
    const heading = line.match(HEADING) ?? line.match(WHOLE_BOLD);
    if (heading) {
      blocks.push({ type: 'h', lines: [toPlainText(heading[1])] });
      paragraphOpen = false;
      return;
    }
    const text = renderInlineMarkdown(line);
    if (paragraphOpen && last?.type === 'p') last.lines.push(text);
    else blocks.push({ type: 'p', lines: [text] });
    paragraphOpen = true;
  });

  return { title, blocks };
};
