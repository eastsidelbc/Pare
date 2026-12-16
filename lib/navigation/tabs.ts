/**
 * Route → tab map + tab memory + tab-tap rules (navigation contract rules 2–3,
 * docs/design-system.md §10). Pure, except the in-memory "last screen per tab" store, which
 * lives for the app session (this page load) like a native tab bar's stacks.
 *
 *   Every route belongs to one tab. Pushed screens light up their tab: Leans game / prop /
 *   player → Leans; Standings, Your Teams, About, Privacy (and anything unknown) → Home.
 *
 *   Tab tap:  another tab                       → its last screen ('switch'), at its last spot
 *             the tab you're on, pushed screen  → the tab's first screen ('root'), at its spot and
 *                                                in its last view (Leans Props stays Props)
 *             the tab you're on, first screen   → scroll to top ('top')
 */

export type TabId = 'home' | 'compare' | 'leans' | 'leaders' | 'fantasy';

/** Each tab's first screen. */
export const TAB_ROOTS: Readonly<Record<TabId, string>> = {
  home: '/',
  compare: '/compare',
  leans: '/leans',
  leaders: '/leaderboards',
  fantasy: '/myteam',
};

const underPath = (pathname: string, root: string) => pathname === root || pathname.startsWith(`${root}/`);

/** The tab a route belongs to (`pathname` only, no query). Unknown routes → Home. */
export function tabForPath(pathname: string): TabId {
  if (underPath(pathname, '/compare')) return 'compare';
  if (underPath(pathname, '/leans')) return 'leans';
  if (underPath(pathname, '/leaderboards')) return 'leaders';
  if (underPath(pathname, '/myteam')) return 'fantasy';
  return 'home';
}

/** The tab's first screen for this route (Back's fallback when there is no Pare page behind). */
export const tabRootFor = (pathname: string): string => TAB_ROOTS[tabForPath(pathname)];

export const isTabRoot = (pathname: string): boolean => tabRootFor(pathname) === pathname;

export type TabTap = 'switch' | 'root' | 'top';

/** What tapping `tab` does while on `pathname`. */
export function tabTapAction(tab: TabId, pathname: string): TabTap {
  if (tabForPath(pathname) !== tab) return 'switch';
  return isTabRoot(pathname) ? 'top' : 'root';
}

const pathOf = (url: string) => url.split(/[?#]/, 1)[0] || '/';

/**
 * Last screen per tab, and last URL of each tab's first screen (path + query). Session
 * memory: a reload starts every tab fresh.
 */
export function createTabMemory() {
  const last = new Map<TabId, string>();
  const lastRoot = new Map<TabId, string>();
  return {
    /** Records `url` as the last screen of the tab it belongs to. */
    remember(url: string): void {
      const path = pathOf(url);
      const tab = tabForPath(path);
      last.set(tab, url);
      if (path === TAB_ROOTS[tab]) lastRoot.set(tab, url);
    },
    /** Where tapping `tab` from its own pushed screen goes: its first screen, in its last view. */
    root(tab: TabId): string {
      return lastRoot.get(tab) ?? TAB_ROOTS[tab];
    },
    /** Where tapping `tab` from another tab goes: its last screen, else its first. */
    target(tab: TabId): string {
      return last.get(tab) ?? TAB_ROOTS[tab];
    },
  };
}

/** The app's one tab memory (used by BottomNav, mounted once in the root layout). */
export const tabMemory = createTabMemory();
