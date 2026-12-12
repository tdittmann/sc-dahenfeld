// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { classifyLink, sanitizeArticleHtml } from '@/utils/sanitize';

describe('article HTML', () => {
  it('removes iframes, scripts, handlers and javascript: links', () => {
    const html = sanitizeArticleHtml(
      '<p onclick="x()">Hi</p><iframe src="https://www.youtube.com/embed/x"></iframe><script>alert(1)</script><a href="javascript:alert(1)">x</a><img src="https://api.test/a.jpg">',
    );
    expect(html).not.toMatch(/iframe|script|onclick|javascript/);
    expect(html).toContain('<img src="https://api.test/a.jpg">');
  });

  it('opens club article links in the app, everything else in the browser', () => {
    const o = 'https://api.test';
    expect(classifyLink('https://api.test/index.php?option=com_content&view=article&id=123:alias', o)).toEqual({
      kind: 'article',
      id: 123,
    });
    expect(classifyLink('https://api.test/verein/456-unsere-geschichte', o)).toEqual({ kind: 'article', id: 456 });
    expect(classifyLink('https://api.test/kontakt', o)).toEqual({ kind: 'browser', url: 'https://api.test/kontakt' });
    expect(classifyLink('https://www.fussball.de/spiel/123-abc', o).kind).toBe('browser');
    expect(classifyLink('#top', o)).toEqual({ kind: 'anchor' });
  });
});
