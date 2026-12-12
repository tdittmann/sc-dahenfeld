import DOMPurify from 'dompurify';
import { apiBase } from '@/api/http';

/**
 * Article HTML is cleaned on the server (ArticleHtml: embeds → link box, no scripts) and once
 * more here before it goes into v-html: no iframes, no forms, no event handlers, only http(s),
 * mailto and tel links.
 */
export function sanitizeArticleHtml(html: string): string {
  return DOMPurify.sanitize(html, {
    USE_PROFILES: { html: true },
    FORBID_TAGS: [
      'iframe',
      'frame',
      'object',
      'embed',
      'form',
      'input',
      'button',
      'textarea',
      'select',
      'style',
      'link',
      'meta',
      'base',
    ],
    FORBID_ATTR: ['style', 'srcdoc', 'formaction'],
    ALLOWED_URI_REGEXP: /^(?:https?:|mailto:|tel:|#)/i,
  });
}

export type LinkTarget = { kind: 'article'; id: number } | { kind: 'browser'; url: string } | { kind: 'anchor' };

/** Origin of the club website (the API lives on it). */
export function siteOrigin(): string {
  return new URL(apiBase()).origin;
}

/**
 * Where a tapped link in an article goes: article links of the club website open in the app
 * (when the URL contains the article id), everything else in the in-app browser.
 */
export function classifyLink(href: string, origin = siteOrigin()): LinkTarget {
  if (!href || href.startsWith('#')) return { kind: 'anchor' };
  let url: URL;
  try {
    url = new URL(href, origin);
  } catch {
    return { kind: 'anchor' };
  }
  if (url.origin === origin) {
    // index.php?option=com_content&view=article&id=123:alias
    if (url.searchParams.get('option') === 'com_content' && url.searchParams.get('view') === 'article') {
      const id = Number.parseInt(url.searchParams.get('id') ?? '', 10);
      if (id > 0) return { kind: 'article', id };
    }
    // SEF URLs with ids: /component/content/article/123-alias or /verein/123-alias
    const last =
      url.pathname
        .replace(/\.html?$/, '')
        .split('/')
        .filter(Boolean)
        .pop() ?? '';
    const match = /^(\d+)-[\w-]+$/.exec(last);
    if (match) return { kind: 'article', id: Number(match[1]) };
  }
  return { kind: 'browser', url: url.toString() };
}
