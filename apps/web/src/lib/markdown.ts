/**
 * Long code blocks scroll horizontally; a scrollable region must be reachable
 * by keyboard (WCAG 2.1.1), so every `<pre>` gets a tab stop.
 */
export function focusablePre(html: string): string {
  return html.replace(/<pre(\s|>)/g, '<pre tabindex="0"$1');
}
