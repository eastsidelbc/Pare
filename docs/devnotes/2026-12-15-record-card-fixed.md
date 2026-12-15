# Leans record card stays put on a Games ⇄ Props toggle — 2026-12-15

Branch `ui/record-card-fixed`. Kobe's report: toggling Games ⇄ Props swapped the record card's boxes;
it should stay the same, Game leans left and Props right, and just stay there.

## Why it swapped

By design (results mockup, 2026-12-06): `LeansListView` drew a separate `WeekRecordCard` inside each
view, `first="props"` on Props and `first="games"` on Games. A toggle threw one card away and built
the other with the boxes reversed.

## What changed

- `components/leans/LeansListView.tsx`: the card is drawn **once**, above the view switch. Same spot in
  the React tree on both views → React keeps the same element across a toggle (no rebuild, no jump).
  The toggle is `router.replace` on the same page, so the tree survives.
- `components/leans/WeekRecordCard.tsx`: `first` prop removed; fixed order Game leans · Props. The
  "Week N" label now sits on the Game leans box.
- design-system §9.5 updated. No mockup round: same boxes, one fixed order (Kobe asked for exactly that).

## Verified

- Unit: `leansResultsRender.test.ts` — "Week 7 · Game leans" label, Game leans before Props in the HTML.
- e2e (`e2e/leans.spec.ts`): on a graded week, a marker set on the card on Games is still on the same
  node after switching to Props, the card's top doesn't move, and Game leans reads before Props.
- `npm run verify` ✓.

## Risks

None known. The card now shows Game leans first on the Props view too (was Props first there).
