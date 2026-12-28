---
paths:
  - "test/**"
---

# Test rules (GitHub/test)

- `npm test -- --exit-on-finish` ALWAYS (the CLI flag is required — config
  `watch: false` gets overridden). Run backgrounded with the log redirected;
  monitor with bounded checks — the runner can stall silently at 0 bytes on a
  Zotero binary/profile lock. Kill orphaned temp-profile `zotero.exe`
  afterwards (the `--profile …/.scaffold/test/profile` one), never the user's.
- A FAILED COUNT WITH NO ✖ LINE ("33 passed, 1 failed", every line ✔):
  the scaffold's reporter drops the failed test's line altogether (it
  printed neither ✔ nor ✖ for a 2026-10-20 failure; five runs were read as
  "a hook or a stray rejection"). Find it by diffing the printed titles
  against the spec's `it(` titles, or with a temporary per-test `afterEach`
  that appends `this.currentTest.state + title` to a file
  (`IOUtils.writeUTF8(PathUtils.join(PathUtils.tempDir, …), …, { mode:
  "appendOrCreate" })` — on Windows a forward-slash path writes nothing).
- EXTRA RECORDS (stress timings, the l10n-fit audit, the ssf findings) go
  to the folder named by `WV_TEST_OUT`, else the system temp folder (or
  nowhere, for the stress timings). Never hard-code a folder of one
  machine in a spec.
- SKIP DISCIPLINE (survey 2026-10-06 §6, step 5): a missing plugin, method
  or constant is a FAILURE — `wvT.absent("plugin.x")` (or `wvT.method`,
  `wvT.src`), never `this.skip()`: 141 guards used to skip exactly when the
  regression happened. `this.skip()` is for platform / version / runner
  reasons only, with the reason in a trailing comment, and every pending
  test must match an entry of `wvT.PENDING_ALLOWLIST` in
  test/000-helpers.spec.js (reason per entry) — the root `after` hook
  there fails the run on any other. The run starts once
  `Zotero._weaveroReady` is raised (init settled) AND a root `before`
  barrier has awaited Zotero's own readiness (schemaUpdatePromise — the
  bundled-files install on a fresh profile holds the DB for many seconds —
  uiReadyPromise, the items tree's load, a free DB): without it the first
  spec's `saveTx` timed out at 20 s. The readiness spec in the same file
  is the first of every run.
- RETRIES: on CI every test gets 2 retries (test/000-helpers.spec.js, after
  Zotero's own CI; MJT 2026-11-20), at most 10 retried attempts per run;
  locally none, so a flake shows. Each retry is logged ("[wv-test] retry")
  and lands in the job's summary: a test that passed on a retry is still a
  flake to fix, never a green to forget. A hook is never retried.
- A LOADED MACHINE (MJT 2026-11-30; test/000-helpers.spec.js, "a loaded
  machine"): a heartbeat measures how late the runner's Zotero is (its
  stalls, "lag"), and how long one database transaction is held beyond 0.5 s
  (a busy disk: the main thread is free, but what reads the database waits),
  and every budget counts healthy time only -- Mocha's
  timeouts (its timer and its end check, for tests and hooks), `wvT.waitFor`
  and `wvT.sleep` get the lag added, at most 4 x the budget; a loop of your
  own (an async predicate) takes `wvT.budget(ms).over()`, never Date.now().
  A cleanup ("after each" / "after all") past its budget while the machine
  lost 2 s or more is logged "cleanup slow" and gets 20 s more before it
  fails (on a calm machine it fails at its budget); a ROOT each-hook never fails (Mocha would
  end the whole run: dev.118, 389 of ~2,835 tests): logged, counted, the next
  spec file flagged "dirty start". A failure with 2 s of lag or more is
  "UNDER LOAD"; a failed TEST under load is rerun ALONE once at the end
  (its suites' hooks around it) -- passed alone, it leaves the failed count
  but is listed as a flake under load; failed again, red. Nothing calm is
  ever rerun. The closing "[wv-test] pending:" line carries the figures,
  and "[wv-test] FLAKES UNDER LOAD: N" names each test that passed only
  alone; CI copies these lines into the job summary (test.yml).
  So: wait through `wvT.waitFor` / `wvT.sleep`, not a timer of your own (a
  local `setTimeout` sleep gets no stretch); never stall the main thread in
  a root hook; a new fixed wait of 100 ms or more needs a `fixed-wait: <why>`
  comment on its line or the line above (`npm run check:lint` counts the
  others, baseline in scripts/lint-baseline.json). Guard:
  test/zz-load-guard.spec.js, run only when named (it stalls Zotero ~20 s).
  `WV_TEST_SECOND_PASS=1`: at the end every spec runs once more, in order, in
  the same Zotero, and "[wv-test] SECOND PASS" lists the cases red only then: a
  spec that keeps something of its first pass (empty its lists at the start of
  `before()`). Once a week on a free Linux runner; never a release condition.
  `WV_TEST_PAUSE_FLAG=<file>`: the run waits between spec files while that
  file exists and is fresh (the maintainer's gate raises it when he is at
  the machine).
- SOURCE CONTRACTS read the BUILT code, where esbuild numbers a local (`rows2`) once any module has the same
  top-level name: match a piece that names one with `wvT.code("f(reader)")`, never `include(src, "f(reader)")`.
- SHARED HELPERS: `wvT` (test/000-helpers.spec.js, a global of the runner
  page; typed in test/wvT.d.ts) — plugin/lib/win, sleep/waitFor, withPref
  (restores a user value, clears a defaulted pref, never writes a default
  as a user value), minimalPDFBytes/createTestPDFItem, createTestSnapshotItem,
  createTestEPUBItem (temp files removed at the end of the run),
  picture (a window's box as drawn, a refused one asked again: never call drawSnapshot
  yourself where the picture decides a test), errorText,
  openReaderTab / domViewOf (the Xray-waived DOM view once its document
  holds a text) / closeReaderTab, createItem/erase, purgeDeadReaders.
  Prefer them to a per-file copy; a targeted run always stages the 000-
  files. `wvT.waitFor(fn)` stops at the first TRUTHY value `fn` returns
  (000-helpers.spec.js), and a promise is truthy: a predicate that returned
  a promise ended the wait at once, with no retry, and the caller's `await`
  then yielded the promise's RESULT (2026-10-16: a ready-promise resolving
  to undefined read as "never started" for three runs; 2026-12-20: two
  `async` predicates reading a store file, nondup and recently-closed,
  each one read taken at once). `wvT.waitFor` now THROWS when `fn` returns
  a thenable. Return a boolean (`!!w._ready`) and await the promise
  separately; poll an async check (IOUtils, Zotero.DB, an async method)
  with a loop of your own: `const b = wvT.budget(ms); let ok = await
  check(); while (!ok && !b.over()) { await wvT.sleep(50); ok = await
  check(); }`. The per-file `waitFor` copies of some specs call `fn()`
  unawaited too, without that guard: never hand them an async predicate. A chrome-side position/selector handed to a DOM view must be
  `Cu.cloneInto(obj, pv._iframeWindow)` first or `toDisplayedRange`
  returns null (test/dom-view-fixture.spec.js runs the real views). The
  same for an EVENT built with a content window's constructor: its init
  dictionary must be cloned in (`new view.KeyboardEvent("keydown",
  Cu.cloneInto({ key: "Escape", bubbles: true }, view))`), or the event
  arrives with key "" and listeners ignore it (test/bm-menu-dismiss.spec.js,
  2026-10-09).
- A spec that SEEDS the Cited by index (`_wvCbIx = lib.wvCbIndexNew()` +
  `wvCbPut` with made-up attachment ids) holds the real pass off it: every
  item save schedules one, `_wvCbLoad` hands the pass the index already in
  memory, and the pass drops each record whose attachment does not exist. Wait
  for `!_wvCbRunning` and `_wvCbLoading`, stub `_wvCbPass` on the instance for
  the file and `delete` it after; a test that runs a real pass on purpose seeds
  its records back after it (citing-section / citing-pass, 2026-12-06: the
  rows emptied mid-file, on Zotero 10 only). The same for work the setup
  starts without awaiting (This Is Me starts a Citing diff): track it and
  settle it before the seeding, move `_wvCbEpoch` so any other diff under
  way writes nothing, and clear what one wrote -- under load a stray diff
  took a baseline from the seeded index after a test had cleared the pass
  (Z11, 22 s of lag, 2026-12-06). Hold the FLUSH off too while a seeded
  index is in memory: `_wvCbFlush` writes the dirty shards from the index in
  memory at flush time and marks them clean, so a flush timer armed earlier in
  the file (20 s) that fires meanwhile writes the made-up records over the real
  shards on disk, and a later reload from disk misses real records
  (cited-by.spec.js `seed()` / `unseed()`, 2026-12-22: "destroy gives
  everything back" red, [8] vs [8, 9], on Zotero 10 and 11).
- The library filter panel re-renders its sections after it opens: a spec
  that captured a section's input/list right away holds a DETACHED render.
  Re-query the live section at every step (test/filter-search-mode.spec.js).
- A filter spec clears `_wvRecentlyAddedItemIDs` BEFORE its first apply:
  items just created pass every filter, so the first test ran on an
  unfiltered list and went red on its own fixture. The fixture asserts the
  items it means to hide are hidden (2026-12-18).
- A main window is `closed` at once, but `Zotero.getMainWindow()` still answers
  it until it leaves Zotero's list, a turn of the event loop later. The harness
  waits for that before each suite and each test; within ONE test, after your
  own `close()`, await `wvT.closedMainWindowsGone()` before asking for the main
  window (2026-12-26, menu-latest-showing on macOS).
- A new spec file is listed in its feature's `specs` in `src/features.ts`:
  `check:features` only notes a spec no feature claims, it never fails
  (2026-12-18).
- Popup contracts are locked by `test/popups.spec.js` — run after touching
  popup code. `test/compat.spec.js` asserts the ownerGlobal/documentGlobal
  bundle invariants.
- Live suites (`test/live/*.js`) run inside the real Zotero via the bridge:
  results go on a `Zotero._wv*` global (read them in a separate eval — heavy
  rAF/eval loops can drop the bridge connection). Certification rule: a run
  during which the library changed is not evidence (`itemsChangedDuringRun`).
  Reset `search.quicksearch-mode` to `fields` before and after — a polluted
  mode produces phantom failures.
- An ANNOTATION FIXTURE is validated per attachment type when saved
  (item.js, the `sortIndex` case): a PDF annotation takes
  `"00001|000001|00000"`, an EPUB one `"00001|00000001"`, an HTML snapshot
  one 7-8 digits (`"00000001"`) and a CssSelector position -- the PDF
  helper's shape throws "Invalid sortIndex ... for HTML annotation"
  (links.spec.js, 2026-11-03).
- A spec runs in a FRESH TEMP PROFILE, not the dev one: no user column
  choices (the items tree shows Zotero's three defaults, none of Weavero's
  opt-in columns), no collections, no stored widths, no saved searches.
  Never assert on profile-specific state — `assert.isAbove(cells, 3)` in
  the header-containment guard passed on dev (12 columns) and failed at 3
  on both `npm test` and CI (2026-09-14). Assert the INVARIANT, and derive
  the comparison from what the run itself measures. The same for layout
  GEOMETRY: a fixture that needs an element on a given sub-pixel offset
  computes it from where the element is now, never from a whole-pixel
  start -- after an earlier spec opened a reader tab the item pane started
  at .7 and item-pane-creep.spec.js's `floor(h) + 0.5` header landed its
  scroller on .2 (2026-10-28; passed alone, failed in sequence). After a
  scroll, assert where the element IS relative to what the check needs
  (off the top, in view), never a distance taken from the scroll asked
  for: the pane may clamp it or re-lay itself out (pin-anchor.spec.js
  asked 200 px back; Tags settled 103 px down on both 1.0.0-beta.1 CI
  runners, red twice, 2026-11-03). A wait for what an item-pane section
  draws in its ASYNC render (a custom section's onAsyncRender, the
  Abstract's feed browser) brings that section into view at each poll
  until it is there: Zotero runs that part only for a section in view
  (itemDetails.js render, _handleIntersection), and a render landing after
  one scroll puts the pane back -- feeds-graphical.spec.js `drawnInView()`
  (6 reds in 10 runs on Z11 with a single scroll, 2026-12-22).
- A RECORDED characterization (an EXPECTED literal from a WV_*_RECORD run)
  is recorded on the maintainer's machine -- Windows, French locale, dark
  theme -- and compared in the release CI on Linux, English, light. Record
  nothing locale-, platform- or theme-dependent: strip Zotero's localized
  strings (the chip bar's item-type tooltips, "Livre" vs "Book"), and
  compare wiring snapshots through `wvT.wiringNormalize` (Windows-only
  wiring dropped off Windows, `wv-ui-dark` dropped, the Exit item named
  one way). The 0.22.0 release CI failed on exactly these three, all
  recorded after the last CI run (2026-10-13). A new isWin-gated wiring
  key goes into wiringNormalize's Windows-only pattern. The same for a
  PREFS table row marked `win: true`: its getter answers false off Windows
  before any read, so the pref-getter characterization expects the closed
  gate there (v0.22.2's first release CI run went red on exactly that,
  2026-10-22; prefs-getters.spec.js WIN_ONLY). A new `win: true` row goes
  into that list. And nothing an item-pane SECTION wires when Zotero
  renders it: Zotero renders a section only once it is in view
  (itemDetails asyncRender), so whether a reader window's section had
  rendered by recording time is the machine's timing -- the section menu's
  "Reset Filters to Default" and `_wvScopeFilters` were there on the
  1.0.0-beta.1 CI's Windows runner and not in the recording (2026-11-03).
  Such marks go into wiringNormalize's `lazyPane` pattern; the section's
  own spec checks them.
- The runner's UI locale is PINNED to en-US (zotero-plugin.config.ts,
  `intl.locale.requested`), as CI's: a temp profile follows the OS, so local
  runs were French, and Weavero ships its own translations (`src/locale/`)
  -- a French runner would show Weavero's
  French and fail every spec that asserts its English.
  `WV_TEST_LOCALE=fr-FR` runs the suite in another language on purpose.
  Still assert Zotero's OWN strings by their l10n id or through
  Zotero.getString, never Zotero's English words (a French runner read
  Zotero's Tags header as "1 marqueur", 2026-10-29, pane-scope.spec.js).
  The translations themselves are checked through Localizations of their
  own locale (test/l10n-locales.spec.js), whatever the runner's language.
- A DOM read right after an async reload (a tree's `reload()`, a manager
  build) is a race: the row paints on a later frame, and the CI's xvfb
  runner is slower than this machine (the manager's "no arrow" check read
  the arrow still there, same red run). Read it through `wvT.waitFor`
  with the observed state in the message, as the pane checks do. And a
  SECOND window (the manager, a reader window) may never paint on the
  CI's Windows runner at all: that same check still showed the arrow
  after 5 s there while the pane's row repainted (test.yml on feb95875,
  2026-10-22). Guard a RENDER RULE through the tree's own `renderItem`
  (deterministic, paint or no paint) and gate a live-DOM check of a
  secondary window on `!win.document.hidden`. But a DOM read never waits
  for a paint: after a synchronous rebuild (`tree.invalidate()` ->
  rerenderItem) read the row the table holds (`_jsWindow.getElementByIndex`)
  at once -- a row that still disagrees after a poll is another defect, not a
  late paint (hidden-collections.spec.js, 2026-11-20).
- A change that leaves something new on a main window (a `_wv*` expando,
  a wrap on ZoteroPane / Zotero_Tabs / the views, a keyed listener)
  re-records `test/window-wiring.spec.js` in the same commit (on the
  reader page too -- a `wv-` stylesheet, a mark: also
  `test/zz-reader-window-wiring.spec.js`, `WV_WIRING2_RECORD`, same
  rules; 2026-12-15, two follow-up test commits), and the
  re-record is then checked by a run WITHOUT `WV_WIRING_RECORD`: with it
  set the test writes the file and passes without comparing. Its value is
  a FILE PATH (`WV_WIRING_RECORD=/d/tmp/wiring.json`) that receives the
  JSON recording -- the spec itself is never rewritten: copy the changed
  marks into WIRING_EXPECTED by hand (a plain failing run prints the
  received object, enough for a one-mark change). `=1` fails with
  NS_ERROR_FILE_UNRECOGNIZED_PATH (2026-10-19). Two marks
  (dev.21, dev.38) went in unrecorded and the full suite stayed red until
  2026-10-17. Per-window state that must not show up there (or keep a
  closed window alive) goes in a module-level WeakMap keyed by window.
- A spec that opens a reader on Zotero 10 with two main windows takes the
  window the reader OPENED in (`reader._window`) -- the one in front, which a
  `focus()` in the fixture does not always make the one it meant
  (move-tab-context-pane.spec.js, "tab is undefined", 2026-11-20); to test a
  path where a window never comes forward, stub that window's `focus` and
  check `Services.wm.getMostRecentWindow` before and after.
- Zotero 11 resets a PDF page's overlays when that page's structure data
  lands, some time after the reader opens (pdf-view.js
  `_resetSemanticOverlayState`: the overlay revision moves, a hover still
  rendering is dropped, an open popup is closed). A spec that hovers links
  waits for both the pages' structure data first and hovers again only when
  a wait FAILED after the revision moved (preview-entry-highlight.spec.js;
  every CI failure of that spec was a beta job, 2026-11-19/20).
- A sweep "after the disable" waits for the disable's own deferred work:
  `_wvDisableCloseExtraWindows` runs 1.5 s after the shutdown and writes
  disable-closed.json through the store, whose chain table sits on the Zotero
  global while that write is in flight (zzz-disable-leftovers.spec.js,
  2026-11-20). A read-back of a file Zotero writes on a timer (engines.json)
  waits for the content, never only for the call that schedules it
  (locate-icons.spec.js).
- A NEW or changed spec is run in the runner BEFORE it is committed, and
  the full-suite gate ("after the user validates") does not excuse it:
  `WV_TEST_ENTRIES=test/foo.spec.js[,test/bar.spec.js] npm test` runs only
  those specs in the temp profile (~1 min). Two red CI runs came from specs
  committed unrun (2026-09-14, 2026-09-21); the second also hid a real
  plugin defect (`instanceof Set` false across globals) behind "it's just
  the test". Objects a spec hands the plugin come from ANOTHER global:
  `instanceof` on built-ins is false there — duck-type, in specs and in code.
- Instrumentation masks races: verify timing-family fixes with plain loops
  only.
- Menu entries: a synthetic `command` (untrusted) is not delivered to chrome
  `addEventListener` listeners, and `menuitem.doCommand()` showed no effect
  when checked right after the call (measured 2026-09-22). On an item of an
  OPEN menupopup it IS delivered, trusted, but ASYNCHRONOUSLY (the popup
  manager closes the menu first): wait for the effect, never read it on the
  next line (test/filter-search-mode.spec.js, 2026-10-09). For MenuManager
  entries keep the route below. Drive the popup with a synthetic `popupshowing` on the
  popup element (inline `onpopupshowing` handlers do run) and call the
  plugin's own stored `onCommand(null, { menuElem })`
  (`test/menubar-window-entries.spec.js`, via `_wvMenubarMenus`). And when
  an `onShowing` both moves a menuitem and labels it: move FIRST -- a fresh
  `acceltext` does not survive `insertBefore`. Zotero's menubar handlers
  live on window-level `const` objects (`ZoteroStandalone`, standalone.js):
  a lexical binding, so `win.ZoteroStandalone` is undefined in a spec --
  call what the handler runs (View > Layout > Tag Selector is
  `ZoteroPane.toggleTagSelector()`, upstream-fixes.spec.js; 2026-11-20).
- A spec that fakes an ITEM drop onto a collection row (Zotero 11's
  `canDropOnTreeRow` / `dropOnTreeRow`) sets `Zotero.DragDrop.currentDragSource`
  to the collection-tree row the items come from, as itemTree's onDragStart
  does, and clears it after: Zotero's check reads
  `currentDragSource.isTrash()` unguarded and throws on null
  (bookmarks-pane.spec.js, 2026-11-27).
- A test that cares about the selected collection sets it FIRST -- never
  rely on the previous test's trailing restore: an assertion failure there
  skips it, and the next test then fails on the leftover state and looks
  like a second bug (the dev.35 landing test, 2026-09-22).
- The runner's window is NEVER raised: `document.hasFocus()` is false there
  for the whole run, while it is true in the dev instance even with VS Code
  in front (Gecko keeps the last-raised window "active"). Any plugin path
  gated on focus behaves differently in the runner -- the cross-window
  collection guard (tabs.ts) adds `skipSelect` to a collection add, so
  Zotero neither expands the parent nor selects the new row (2026-09-23:
  a green live check, a red runner, a whole trace to find it). Pin
  `doc.hasFocus = () => true/false` in the spec (delete it in `finally`)
  and test BOTH paths when the feature has both.
- Linux desktop runs are HEADLESS by default (zotero-plugin.config.ts sets
  MOZ_HEADLESS for local `test` runs on Linux; `WV_TEST_HEADED=1` shows the
  window). On GNOME/Wayland the runner's window could never be activated, so
  focus()/blur() fired no events at all and the focus-driven specs failed
  every run -- also on main -- and results shifted when the user typed
  during a run (2026-10-01). Separately, the scaffold's runner PAGE takes the
  activation ~800 ms into a run: a spec that needs focus events re-activates
  the main window first (`win.focus()` until `Services.focus.activeWindow
  === win`; collections-pane-toggle.spec.js `beforeEach`). Do not use the
  scaffold's `test.headless` locally: it `sudo apt install`s Xvfb.
- WINDOW SIZES after a maximize -> restore on Linux: Firefox 153 (Zotero 11)
  on GTK reports one TRANSIENT resize after every restore, 52 px (the CSD
  margin) short of the final size, and corrects it by itself -- 2-17 ms in the
  Plugins Manager, 100-150 ms in Zotero's own main window, with no Weavero
  code involved (Ubuntu 2026-10-13). A spec must not treat every resize event
  as a shown size: assert the final size, the absence of a corrective
  `resizeBy`, and no wrong size HELD (>= 100 ms). MozAfterPaint cannot settle
  whether a size was drawn (dispatched after the fact). Headless runs never
  see it (no CSD): run such specs with `WV_TEST_HEADED=1` too
  (test/plugins-chrome-platform.spec.js).
- A spec's MutationObserver that checks what the plugin's own observer
  leaves in the DOM (the collections-tree paint guard) must be REGISTERED
  AFTER the plugin's -- observers are notified in registration order, so
  one registered before the right-click sees Zotero's paint before the
  guard corrects it (three false "selected" entries, 2026-09-23). For a
  paint-visible check, sample at TASK level too (a 20 ms `setInterval`):
  a task never runs between a mutation and the guard's microtask.
- Restart/session testing: `test/restart/cycle.js` (canonical) — run it
  once (backup + before snapshot + restart) and once more after the restart
  (settle + after snapshot + diff + verdict, `restart-test/report.md`);
  `snapshot.js` is its capture. In the sessions UI expand via the twisty
  ONLY — clicking the row switches sessions (destructive). Full protocol:
  `docs/restart-testing.md`.
- Long live runs (matrix, benches): make the script SELF-REPORTING — it
  writes its full analysis to a file on finish (filter-matrix writes
  `<data dir>/weavero/filter-matrix-report.json`). Launch once, read the
  file once; never poll status through the bridge or stream large JSON
  into the conversation. The user can also launch these themselves via
  Run JavaScript and just hand over the report path.
- A spec that OPENS a main window: take timers from a window captured
  BEFORE it opens. `Zotero.getMainWindow()` returns the newest window, and
  its `setTimeout` does not fire until that window has loaded -- a
  `sleep()` built on `getMainWindow()` hung the whole spec past its timeout
  (hidden-collections.spec.js, 2026-10-05). And Weavero's onMainWindowLoad
  runs before a new window has its collections tree: wiring that needs
  `ZoteroPane.collectionsView` must retry until it exists (now: a
  `views: true` entry of the wiring table).
  Then SET FOCUS explicitly (`win.focus()` on the window that should have
  it): whether the new window takes focus differs between a targeted run
  (it does) and the full suite (it does not), so code that reads the
  focused window passed alone and failed in the suite
  (window-wiring.spec.js, 2026-10-09: the filter's patch installers used
  `Zotero.getMainWindow()`; the spec now keeps focus on the first window).
  And never CLOSE it before it has finished loading (`readyState` complete,
  `ZoteroPane.itemsView` and `collectionsView` set): a main window closed
  mid-initialization leaves its context-pane and tab notifier observers
  registered on the dead window, and the next item event never finishes
  dispatching -- an `eraseTx` in a later hook hung past its timeout
  (anchor-mark-close.spec.js, 2026-10-14, where a wait that returned at
  once closed the window within milliseconds).
- A spec that EDITS a note in an open editor (a typed character, a
  dispatched insert) waits for the save -- the saved `getNote()` holds the
  edit -- before anything erases that note. Zotero saves a moment later; a
  save landing on an erased note fails (FOREIGN KEY on itemNotes) and sets
  `Zotero.crash()`, and from then on every main window the run opens stops
  at "Please restart Zotero". The failures land in unrelated specs far
  away and only in the full suite (the root hook's "ZOTERO CRASHED, first
  seen after" line names the spec): 2026-11-04, and the 1.0.2 gates
  (2026-11-09, note-fold.spec.js's update guard, 25 failures).
