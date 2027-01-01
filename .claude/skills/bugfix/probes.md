# Probe, measurement and repro details (bugfix Steps 1-3)

Moved out of SKILL.md (2026-12-13, 2026-12-17 and 2026-12-29 folds) to keep it under 270 lines. Read before the first probe or
measurement run.

- A bug in text read from a PDF: from a read-only copy, the structured
  text from Zotero's own pdf-worker, or a page dump from its pdf.js fork in
  Node with a few browser stubs (the repo's `pdfjs-dist` is types only) --
  then Weavero's pure module on it: exact code points, each glyph's size,
  raise and place, a before/after on every entry (an OCR scan's marks sat
  on the baseline, 2026-12-11; a dump matched measured style tops in
  minutes, 2026-12-12).
- A geometry red: probe what sits ABOVE the measured element (previous
  siblings of its ancestors, banners such as Zotero's sync reminder) in the
  first round, not only the element (2026-12-07).
- A red that differs between machines: trace from the spec the environment
  the code reads (theme, locale, scale); `git log -S` on the expectation and
  on the code tells a stale test from a regression (a dark Windows theme,
  2026-12-07). A geometry red on one OS: log the window's screen place
  (`mozInnerScreenX`, `screenX`, `screen.left`, `outerWidth`) beside the
  rect, and open Zotero's own popup the same way as an oracle -- a bound in
  window coordinates holds only where the window starts at the screen edge
  (headless Linux; a Windows window has an invisible frame, 2026-12-12).
- **Measure before naming where the time or the cause is.** Log the
  measurement a hypothesis depends on before calling it likely; count each
  trigger by type and action before reading wraps (a redraw storm: 32
  triggers for 32 refreshes); time each phase, the parsing of the bundle
  included, before blaming one (2026-12-07: "two thirds is Zotero's
  unload" was wrong). A timing A/B on a shared machine runs interleaved
  pairs: other sessions' load alone gave one pair 454-644 against 294-330
  (2026-12-08).
- A live probe cleans up after itself: keep each listener function to
  remove it (`Zotero.Debug.addListener` returns nothing: two listeners
  stayed on a real Zotero until restart, 2026-12-07). A main-thread gap
  monitor (50-ms interval, gaps over 150 ms) beside a timestamped debug
  listener matches each freeze to its log lines.
- **A measurement run states its preconditions and CHECKS them first** --
  the pinned section, the selected item, the window visible
  (`document.hidden`), which plugins are active -- and re-checks them after
  any state change it makes (a plugin disable/enable, a pref write), aborting
  on a mismatch instead of recording. Record the precondition in every
  sample so a flip mid-run is visible.
- A layout jump: a per-frame light probe (scroll position, target and
  marker tops, scroll/focus/resize events) on BOTH Zotero majors first,
  then per-block heights and a MutationObserver to name the source; a
  pref-off variant clears or blames Weavero (2026-12-16).
- A popup that moves when it grows (Gecko keeps it on screen): reproduce
  it headless on a small screen (768 px) by anchoring the menu to a
  stand-in `position: fixed` element placed from `screen.availTop` /
  `availHeight`; read both its frame rect and `getOuterScreenRect()`
  (2026-12-18).
- An element that disappears: spy on `remove`/`removeChild`/
  `replaceChildren` (stacks only for the watched nodes) before trusting a
  render theory; a render trace with before/after counts rules that theory
  in or out first (a "lost row" was a DOM move, 2026-12-17). A probe that
  copies its target spec's marker runs alone.
- A window-chrome finding (no title bar, no Close button) on a Linux test
  station whose window manager strips decorations (openbox `decor=no`) is
  the station's config until a Zotero-own window is compared (2026-12-13;
  moved from SKILL.md Step 3, 2026-12-17).
- Gecko behaviour a fix or review relies on (an event that never reaches
  the DOM: widget code; where a popup is kept on screen) is read in
  Firefox's source and quoted file:line: `git show HEAD:<path>` in the
  mirror reads files outside its checkout, or fetch the raw upstream file
  (2026-12-06/12). Synthesized input cannot replay such an event: the
  guard checks what the fix sets, plus a real-input protocol entry.
- Filter bugs: suspect GENERATION MISMATCH first (state from one apply read
  during another). Verify across TWO consecutive applies, never one. Measure
  through `rowProvider` (`iv.rowCount`/`getRow` bypass the filter patch).
  After any filter change, verify open-container hashes, not just row counts.
- A red that needs an earlier spec: a leak (state or a hidden element left
  behind) is proven by the leaking spec then the victim, red on the old
  tree and green on the fixed one; the leaking spec's `after()` removes
  only what it made (2026-12-09/11). With no leak, look for a deferred
  upstream action the test does not wait for (a post-load focus on a
  timer; log focus moves with stacks, 2026-12-08).
- A failure with an EMPTY message: suspect the assertion helper first
  (chai builds its message eagerly; inspecting a chrome window throws, so
  the assert threw while the code was right, 2026-12-11).
- A red from a spec written for this fix: read its assertion against the
  design before calling it a code bug -- the spec can be the wrong one (it
  expected a ranking the design applies to typed text only, 2026-12-12).
