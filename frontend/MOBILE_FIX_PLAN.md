# Mobile UI Fixes Plan — CampusNav `page.tsx`

## Summary
Rewrite the mobile layout of `src/app/page.tsx` and add overflow reset to `globals.css` to fix 8 specific mobile usability issues.

---

## Changes

### 1. `globals.css` — Add overflow-x: hidden
- Add `html, body { overflow-x: hidden; }` to prevent horizontal scrolling on mobile.
- This is the simplest root-level fix for issue #2.

### 2. `page.tsx` — Full rewrite of mobile layout

#### Issue 1: Draggable bottom sheet
- Add `sheetState` state: `"collapsed" | "half" | "expanded"` (default: `"collapsed"`)
- Add `dragStartY` / `dragStartState` refs for touch tracking
- On `touchstart` on the drag handle: record Y position
- On `touchmove`: compute delta, snap to collapsed/half/expanded
- Collapsed height: `38dvh` (with drag handle visible)
- Half height: `60dvh`
- Expanded height: `85dvh`
- Add a centered drag handle bar at top of sheet (12px wide, 4px tall, rounded, bg-slate-300)
- Remove the footer from inside the sheet (it clashes with bottom nav on mobile)
- On `md+`: ignore drag behavior, keep current sidebar layout

#### Issue 2: Horizontal overflow
- Add `overflow-x: hidden` on `html, body` in globals.css
- Add `overflow-x: hidden` on the root wrapper div in page.tsx
- Ensure map SVG stays clipped with existing `overflow-hidden` on its container

#### Issue 3: Destination search text
- Add `overflow-hidden text-ellipsis whitespace-nowrap` to the search `<input>`
- The input already has `w-full` which constrains width

#### Issue 4: Category chips
- Add `pl-1` padding on the chips container so first chip isn't clipped
- Add CSS rule `::-webkit-scrollbar{display:none}` via the existing `<style>` block (currently only Firefox `scrollbarWidth:'none'` is set inline)
- Chips already have `shrink-0` and `overflow-x-auto` — just need the WebKit fix and padding

#### Issue 5: Floor selector touch targets
- Change floor buttons from `w-8 h-8` (32px) to `min-w-[44px] h-[44px]` for 44px touch targets
- Keep the `rounded-xl` and active indigo state

#### Issue 6: Map controls positioning
- On mobile (< md): hide the zoom +/- and location buttons (they collide with sheet)
- On md+: keep current `top-24 right-4` positioning
- The Explorer/Phone toggle moves inside the header on mobile — no change needed there

#### Issue 7: Room preview illustration
- Replace the dark SVG floor plan with a lighter, more meaningful illustration:
  - Keep the gradient background but make it indigo-to-purple (brand colors)
  - Add a simple building icon outline using SVG paths
  - Show "Room 204" label prominently
  - Reduce height from `h-52` to `h-40` on mobile to save space

#### Issue 8: Bottom nav safe area
- The MobileBottomNav is already fixed at bottom-0 with z-40
- The body already has `pb-[72px]` for it
- On mobile, ensure the sheet's collapsed state doesn't overlap the bottom nav:
  - Sheet bottom should stop above the 72px bottom nav area
  - Use `mb-[72px]` on mobile sheet or set sheet max-height to account for it

---

## Files to modify
1. `/frontend/src/app/globals.css` — add overflow-x: hidden
2. `/frontend/src/app/page.tsx` — rewrite mobile layout

## Verification
- Run `bun run lint` to check for lint errors
- Run `bun run build` to verify no type/build errors
- Visual check: no horizontal scroll, sheet drags properly, chips scroll, floor buttons are 44px, no clipping
