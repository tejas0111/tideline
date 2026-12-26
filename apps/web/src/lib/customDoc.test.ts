import { describe, expect, it } from 'vitest';
import { inlineSegments, parseCustomText } from './customDoc';

describe('pasted text parsing', () => {
  it('takes the title from the first heading and keeps headings as blocks', () => {
    const doc = parseCustomText('# A field guide\n\nFirst paragraph line\nwrapped.\n\n## Next part\n\nMore text.');
    expect(doc.title).toBe('A field guide');
    expect(doc.blocks).toEqual([
      { kind: 'h2', text: 'A field guide' },
      { kind: 'p', text: 'First paragraph line wrapped.' },
      { kind: 'h2', text: 'Next part' },
      { kind: 'p', text: 'More text.' },
    ]);
  });

  it('falls back to a generic title for empty input', () => {
    expect(parseCustomText('   ').title).toBe('Your text');
  });

  it('keeps markdown links as link segments', () => {
    expect(inlineSegments('Read [the guide](https://example.com/a) today.')).toEqual([
      { text: 'Read ' },
      { text: 'the guide', href: 'https://example.com/a' },
      { text: ' today.' },
    ]);
    expect(inlineSegments('plain text')).toEqual([{ text: 'plain text' }]);
  });
});
