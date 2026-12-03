# Leans Games: "N props" expands the game's props in place

Date: 2026-12-02 · Branch: `feat/leans-game-props-inline`

## Why

On the Leans tab (Games view), each game card shows "N props ›". Tapping it switched to the
Props tab, which lists every game's props, so the user lost the game they tapped. Kobe asked
for that game's props to load right under the card.

## What changed

- `lib/leans/board.ts`: new `propsByGame(board)` returns gameId → that game's leaning rows in board
  order (Strongest, then Solid). `propsPerGame` is now built on it (same output).
- `components/leans/PropBoard.tsx`: `BoardRow` is exported and takes `showGame` (default `true`).
  Inside a game card the "· AWAY @ HOME" label is hidden because the card already shows the game.
- `components/leans/GameCard.tsx`: takes `props: BoardProp[]` (it used to take `propCount` + `onProps`).
  "N props" is now a toggle button (`aria-expanded`, `aria-controls`, chevron that turns like
  `ExpandRow`). When open, the rows render inside the card's frame under the lean row
  (`[data-game-props]`), ranked 1…N within the game. Open state is local to each card. Several cards can
  be open at once, and none starts open. Changing week remounts the cards, so they reset to closed.
- `components/leans/LeansListView.tsx` / `LeansScreen.tsx`: the list's `onView` prop is removed because
  only this button used it. The header toggle still uses `onView`.
- No animation: the rows mount when opened, the same as `ExpandRow`. Nothing loops (design-system §9.8).
- CardGrid already uses `align-items: start`, so on iPad an opened card grows by itself and the card
  next to it keeps its height.

## Verified

- Vitest: `propsByGame` order and the OUT filter (`board.test.ts`); the render test checks that the button
  starts closed (`aria-expanded="false"`, no rows) (`leansRender.test.ts`).
- e2e (`e2e/leans.spec.ts`): tapping "N props" stays on `/leans`, shows exactly N rows under the card, causes no
  sideways scroll and passes axe, and a row opens `/leans/prop/…`. The test is skipped in a week with no
  leaning props.
- `npm run verify`: see the commit.

## Risks / open

- The Props tab no longer has an entry point from a game card. It's still one tap away in the header toggle.
- Opening many cards makes the list long. If that becomes a problem, switch to one card open at a time.
