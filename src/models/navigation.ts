/** Built-in pages of the menu type "App-Seite" (com_scd_app). */
export type AppPage = 'news' | 'calendar' | 'teams' | 'chronicle' | 'profile' | 'imprint';

/** What a menu entry opens. Unknown types from a newer server are dropped while parsing. */
export type NavTarget =
  | { type: 'article'; articleId: number }
  | { type: 'category'; categoryId: number }
  | { type: 'events' }
  | { type: 'event'; eventId: number }
  | { type: 'page'; page: AppPage; articleId?: number }
  | { type: 'team'; teamId: number }
  | { type: 'url'; url: string; external: boolean }
  | { type: 'web'; url: string };

export type NavEntry = NavTarget & {
  /** Joomla menu item id: stable key for favourites. */
  id: number;
  title: string;
  /** Ionicon name chosen in the backend (e.g. "football-outline"), may be empty. */
  icon: string;
  /** Optional page heading (menu item parameter). */
  heading: string;
  /** Highlighted entry (link class "cta"), e.g. "Jetzt buchen". */
  highlight: boolean;
};

/** A menu group (Joomla "Überschrift" on level 1). id 0 = entries without a heading. */
export interface NavGroup {
  id: number;
  title: string;
  icon: string;
  items: NavEntry[];
}
