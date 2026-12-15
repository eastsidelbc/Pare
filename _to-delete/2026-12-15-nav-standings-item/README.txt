Removed from components/BottomNav.tsx in native-scroll phase 2 (2026-12-15).
Standings belongs to the Home tab (navigation contract rule 2, docs/design-system.md §10),
so the "swap Standings back into the nav" export no longer fits the route -> tab map.

/**
 * Standings left the nav for the Leans tab (Leans DECISIONS §2–3, 2026-10-14); it now
 * opens from the Home header's ListOrdered button. Kept here so swapping it back is one
 * line: put `STANDINGS,` in place of the Leans row in ITEMS.
 */
export const STANDINGS: NavItem = { href: '/standings', label: 'Standings', icon: ListOrdered, isActive: (p) => p.startsWith('/standings') };
