import { describe, expect, it } from 'vitest';
import { focusablePre } from './markdown';

describe('markdown output', () => {
  it('makes scrollable code blocks keyboard focusable without double-applying', () => {
    expect(focusablePre('<pre><code>x</code></pre>')).toBe('<pre tabindex="0"><code>x</code></pre>');
    expect(focusablePre('<pre class="x">y</pre>')).toBe('<pre tabindex="0" class="x">y</pre>');
    expect(focusablePre('<p>no code</p>')).toBe('<p>no code</p>');
  });
});
