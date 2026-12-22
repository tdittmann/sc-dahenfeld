/** Article summary from `scdapp/articles` (news feed, category lists). */
export interface ArticleSummary {
  id: number;
  title: string;
  /** Publish date (ISO 8601) or null. */
  date: string | null;
  author: string;
  category: { id: number; title: string };
  /** Absolute intro image URL or null. */
  image: string | null;
  imageAlt: string;
  /** Plain-text teaser (max. 200 characters). */
  teaser: string;
  hits: number;
}

/** Article detail from `scdapp/articles/{id}`: HTML is cleaned on the server for the app. */
export interface Article extends ArticleSummary {
  imageFull: string | null;
  html: string;
  /** Canonical website URL (for sharing). */
  url: string;
  /** News block of a club page (website "Articles" module of the page, e.g. Alte Herren), or null. */
  news: { title: string; items: ArticleSummary[] } | null;
}

/** One page of a paged list. */
export interface Page<T> {
  items: T[];
  total: number;
  offset: number;
  limit: number;
  hasMore: boolean;
}
