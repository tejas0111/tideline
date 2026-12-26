export interface CustomBlock {
  kind: 'h2' | 'p';
  text: string;
}

export interface InlineSegment {
  text: string;
  href?: string;
}

/**
 * Turns pasted or uploaded text into readable blocks: markdown headings become
 * headings, blank lines separate paragraphs, and the first line becomes the
 * title instead of a generic "Your text".
 */
export function parseCustomText(input: string): { title: string; blocks: CustomBlock[] } {
  const lines = input.replace(/\r/g, '').split('\n');
  const blocks: CustomBlock[] = [];
  let para: string[] = [];
  const flush = () => {
    if (para.length) {
      blocks.push({ kind: 'p', text: para.join(' ').trim() });
      para = [];
    }
  };
  for (const raw of lines) {
    const line = raw.trim();
    if (!line) {
      flush();
      continue;
    }
    const heading = /^#{1,3}\s+(.*)$/.exec(line);
    if (heading) {
      flush();
      blocks.push({ kind: 'h2', text: heading[1]!.trim() });
      continue;
    }
    para.push(line);
  }
  flush();
  const first = blocks[0]?.text ?? '';
  const title = first ? (first.length > 60 ? `${first.slice(0, 60)}…` : first) : 'Your text';
  return { title, blocks };
}

/** Splits inline markdown links `[label](https://…)` from plain text. */
export function inlineSegments(text: string): InlineSegment[] {
  const out: InlineSegment[] = [];
  const re = /\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push({ text: text.slice(last, m.index) });
    out.push({ text: m[1]!, href: m[2]! });
    last = re.lastIndex;
  }
  if (last < text.length) out.push({ text: text.slice(last) });
  return out;
}
