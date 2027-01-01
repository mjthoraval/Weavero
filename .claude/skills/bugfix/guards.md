# Guards for special cases (bugfix Steps 4, 5 and 6.1)

Moved out of SKILL.md (2026-12-18 and 2026-12-29 folds) to keep it under 270 lines; the moved text is unchanged.
Read when the fix or its guard is one of these cases.

- A guard over many rules: its red proof needs no branch. One copy of the
  spec per broken rule, each overriding one method on the live plugin after
  the fixture, only its own tests run; every test must fail (21 rules red in
  one 3-min run, 2026-12-18). A ref with the guard alone on an old commit
  needs no worktree either: `git read-tree` + `update-index` +
  `commit-tree` (two red refs made so, 2026-12-18).
- A guard for "X drawn over Y" censuses every element of Weavero's that
  overlaps Y, not only the one reported (a second overflow, 2026-12-06).
- A guard for a loop or a hang fails instead of hanging the run: create
  the bad state, call the pass, read the mutations synchronously
  (`takeRecords()`), and undo the state before any microtask (2026-12-09).
- A guard for a side effect counts it across the change (tree reloads
  across a pref flip, 2026-12-10).
- A guard over input Zotero hands to Weavero tests every form the gate's
  Zotero versions send (a search text lower-cased up to 11.0-beta.10,
  folded after an upstream fix, 2026-12-12).
- A guard for a regex freeze times the regex on long rows of real words
  ("France, Germany, Italy, ..."), not one repeated character: two
  regexes froze the reference reading, the second only with real words
  (2026-12-18).
- A fault that one OS or Zotero major shows alone: the guard recreates its
  condition on every leg (`overflow-anchor: none` for Zotero 10's missing
  scroll anchoring; Zotero's macOS listeners installed verbatim on Linux,
  2026-12-16).
- A render read after a move selects ANOTHER item first: re-selecting the
  shown one draws nothing (2026-12-17).
- A wrap whose teardown is in `destroy()`'s list is already guarded by
  `test/zz-stale-instance-calls.spec.js` (2026-12-14).
- A focus or close fix is tested in the
  real press order: a real mousedown focuses an HTML button before its
  click, while a synthetic `click()` moves no focus and passes anyway --
  record the state at the mousedown and test both orders (2026-12-12). On
  Zotero 11 (no `sendMouseEvent`), send each scripted event to
  `elementFromPoint` at that moment and the click to the common ancestor of
  the down and up targets, as Gecko does (2026-12-17).
- (Step 4) A change that retires, re-scopes or moves a decision lists every path that
  reaches it (grep every caller of the old path): a retired pref's observers
  (a switch no longer read still reloaded every pane tree on each change,
  2026-12-10); every refresh path of a predicate moved into Zotero's draw
  pass (popup refresh, chips, Clear, header ticks -- a regroup of drawn rows
  only hides them, the arrow keys still reach them, 2026-12-12). A guard the
  fix relies on (a blur guard) is installed where the surface opens, not on
  the one path that was tested (2026-12-12). A check that compares before
  and after a delay first proves it still reads the same object: a closed
  editor read as "all links gone" (2026-12-18).
