/* global after, before, describe, it, assert, Zotero, Services, Components */

// Shared helpers for the suite (survey 2026-10-06 §6, step 5). Every spec
// file is a <script> in ONE runner page, so a global defined here, in the
// first file the bundler stages (000-), is in scope for all of them:
// `wvT.<helper>` replaces the per-file copies (~25 sleep / 10 waitFor /
// 7 minimalPDFBytes before). Specs stay self-contained in the sense the
// targeted runner needs (no relative imports) -- a global, not a module.
//
// Skip discipline (same survey): a missing plugin, method or constant is a
// FAILURE (`wvT.absent`), never a skip -- 163 guards used to skip exactly
// when the regression happened, and nothing counted pending tests.
// `this.skip()` is for platform / version / runner reasons only, and
// every pending test must match the allowlist below (reason included):
// the root `after` hook fails the run on any other.

(function () {
    const tempFiles = [];
    // The root `before` turned the saved-search folders on for a public beta.
    // The trials the root hook switched on for this run (prefs-table.ts devOnly rows off by default on
    // this build's version), cleared again at the end.
    const trialsSet = [];

    // ---- the machine's lag (MJT 2026-11-30, "design the tests so that it avoids this kind of problems") ----
    // On a loaded machine (a gate running while the maintainer works, the runner at below-normal priority)
    // the runner's Zotero stalls for seconds at a time. Every budget in the suite is wall-clock time --
    // Mocha's timeouts, waitFor, sleep -- so a stall breaks them whatever the code under test does: the
    // dev.118 Zotero 11 leg (2026-11-30) lost a search-box blur wait, then the root "after each" hook below
    // (the memory probe, 10 s) and with it the WHOLE run: 389 of ~2,835 tests run. A heartbeat measures the
    // stalls: an XPCOM timer every LAG_PERIOD ms (not a window timer: nothing throttles it in a background
    // window), each tick's lateness beyond LAG_FLOOR ms counted as lag. Budgets then count healthy time only:
    // a budget of `ms` during which the machine lost `lag` gets min(lag, (LAG_CAP - 1) * ms) more. A test
    // that fails with LOAD_LAG_MS of lag or more is labelled "under load" and rerun alone at the end of the
    // run (the root hooks after `runnerHooks` below).
    // The disk's lag too (attrows141, 2026-12-23): beside other runs one small write took up to 11.7 s on linux-a. Zotero's
    // main thread is free meanwhile, but its transaction stays open and all that reads the database queues behind it,
    // Weavero's lists too. One transaction held beyond DB_FLOOR ms counts as lag from there on, never twice with a
    // stall; the figures name it ("database held"), so a transaction of Weavero's own that never ends shows as one.
    const LAG_PERIOD = 250, LAG_FLOOR = 50, LAG_CAP = 4, LOAD_LAG_MS = 2000, DB_FLOOR = 500;
    // The runner page's own timers, taken now: a spec that stubs or replaces the page's setTimeout later
    // must not stop the harness's clocks.
    const rawSetTimeout = globalThis.setTimeout.bind(globalThis);
    const rawClearTimeout = globalThis.clearTimeout.bind(globalThis);
    const rawSleep = (ms) => new Promise((r) => rawSetTimeout(r, ms));
    /** A promise or any thenable, whatever global made it (no instanceof); a value that
     *  cannot be read (a dead wrapper) is not one. */
    const isThenable = (v) => {
        try { return (typeof v === "object" || typeof v === "function") && typeof v.then === "function"; } catch (e) { return false; }
    };
    const lag = (() => {
        const now = () => performance.now();
        let total = 0, last = now(), db = 0;
        /** The transaction open now: its id, when first seen, its entry in `stalls` once over DB_FLOOR.
         *  @type {{ id: any, since: number, stall: [number, number]|null }|null} */
        let held = null;
        /** @type {Array<[number, number]>} [end time, length] of each late tick, newest last. */
        const stalls = [];
        // The main thread stood still for 10 s or more: a user would have been asked whether to stop a script, the runner is not
        // (`dom.max_script_run_time` is 0 in its profile), so the run says it at its end.
        /** @type {Array<{ ms: number, at: string }>} */ const long = [];
        const now_ = { /** What runs now, set below. */ at: () => "" };
        const tick = () => {
            const t = now(), late = t - last - LAG_PERIOD;
            last = t;
            if (late >= 10000) { let at = ""; try { at = now_.at(); } catch (e) {} long.push({ ms: late, at }); }
            if (late > LAG_FLOOR) {
                total += late;
                stalls.push([t, late]);
                if (stalls.length > 5000) stalls.splice(0, 1000);
            }
            let id = null;
            try { id = /** @type {any} */ (Zotero.DB)._transactionID || null; } catch (e) {}
            if (!id) { held = null; return; }
            if (!held || held.id !== id) { held = { id, since: t, stall: null }; return; }
            const over = t - held.since - DB_FLOOR;
            if (over <= 0) return;
            // This tick's part of it, without what was just counted as a stall.
            const more = Math.max(0, Math.min(over, LAG_PERIOD + Math.max(0, late)) - (late > LAG_FLOOR ? late : 0));
            total += more;
            db += more;
            if (held.stall) { held.stall[0] = t; held.stall[1] = over; }
            else { held.stall = [t, over]; stalls.push(held.stall); }
        };
        let timer = null;
        try {
            const Ci = Components.interfaces;
            timer = /** @type {any} */ (Components.classes["@mozilla.org/timer;1"]).createInstance(Ci.nsITimer);
            timer.initWithCallback({ notify: tick }, LAG_PERIOD, Ci.nsITimer.TYPE_REPEATING_SLACK);
        } catch (e) {
            try { timer = setInterval(tick, LAG_PERIOD); } catch (e2) {}
        }
        // The stall in progress: a check that runs right after a synchronous stall, before the heartbeat's
        // late tick, still sees it.
        const pending = () => { const p = now() - last - LAG_PERIOD; return p > LAG_FLOOR ? p : 0; };
        const total_ = () => total + pending();
        return {
            long, running: now_,
            /** The line for the stalls `list` of 10 s or more; "" for none. "under load": test.yml copies it into the job's summary. */
            longLine: (list) => (!list.length ? "" : "[wv-test] under load: Zotero STOOD STILL for 10 s or more, " + list.length + " time(s), a real freeze unless the machine did: "
                + list.slice(0, 8).map((x) => (x.ms / 1000).toFixed(1) + " s in " + (x.at || "?")).join(" | ")),
            /** Monotonic ms (performance.now()). */
            now,
            /** The lag measured since the run started, in ms. */
            total: total_,
            /** Of it, what the database held by one transaction makes, in ms. */
            db: () => db,
            /** The longest single stall since `t0` (a `now()` value), in ms. */
            maxStall(t0) {
                let m = pending();
                for (let i = stalls.length - 1; i >= 0 && stalls[i][0] > t0; i--) m = Math.max(m, stalls[i][1]);
                return m;
            },
            /** The budget `ms` stretched by the lag since `lag0` (a `total()` value): at most LAG_CAP x ms. */
            stretch(ms, lag0) {
                const l = Math.max(0, total_() - lag0);
                return ms + Math.min(l, (LAG_CAP - 1) * ms);
            },
            /** Held so the timer is never collected. */
            _timer: timer,
        };
    })();

    const wvT = {
        /** The window `w` with `width` px (and `height` px, when given) for its page. resizeTo sets the outside: Windows'
         *  borders take 16 px of it, so a test that wants 800 px to lay out in got 784, or waited for an outer width that
         *  never came (GitHub's Windows, 2026-12-24). True once it is so. */
        async sizeInside(w, width, height) {
            const fits = () => w.innerWidth === width || null;
            for (let i = 0; i < 3 && !fits(); i++) {
                w.resizeTo(width + (w.outerWidth - w.innerWidth), (height || w.innerHeight) + (w.outerHeight - w.innerHeight));
                await wvT.waitFor(fits, 1500, 30);
            }
            return !!fits();
        },
        /** How much wider this machine's interface font draws than Noto Sans, which the pages' widths in the specs were
         *  chosen with (1 or more; DejaVu Sans, GitHub's Ubuntu: 1.08). A width where everything stands on one row is this
         *  many times larger there. */
        fontWide(w) {
            const g = w.document.createElementNS("http://www.w3.org/1999/xhtml", "canvas").getContext("2d");
            g.font = "100px " + w.getComputedStyle(w.document.documentElement).fontFamily;
            return Math.max(1, g.measureText("Publications read since 2012, Semantic Scholar").width / 2193);
        },
        /** The menu or popup that `open()` opens in `win`, once it stays open; null if it does not, and `wvT.menuSaid`
         *  says what happened. On a screen without a window manager (GitHub's Ubuntu) a window that is not in front comes
         *  to the front WHILE its menu opens, and the window system closes the menu 3 to 15 ms later (traced 2026-12-24:
         *  popupshowing, popuphiding with no script under it, activate). Only then is it opened again, three times at
         *  most: a menu that never opens, or that Weavero closes, is still a failure at once. A user's click has brought
         *  the window to the front before the menu opens. `get` gives the popup, open or not. */
        async menuOpen(win, get, open, ms = 5000) {
            const said = [], isOpen = () => { const p = get(); return p && p.state === "open" ? p : null; };
            for (let i = 0; i < 3; i++) {
                if (Services.focus.activeWindow !== win) { win.focus(); await wvT.waitFor(() => (Services.focus.activeWindow === win ? true : null), 1000, 25); }
                let bySystem = false;
                const hiding = () => { if (String(new Error().stack).trim().split("\n").length < 2) bySystem = true; };
                win.addEventListener("popuphiding", hiding, true);
                const front = Services.focus.activeWindow === win;
                let p = null;
                try {
                    await open();
                    await wvT.waitFor(() => (isOpen() || bySystem ? true : null), ms, 25);
                    await wvT.sleep(150);   // fixed-wait: the window system's close comes just after the opening.
                    p = isOpen();
                }
                finally { win.removeEventListener("popuphiding", hiding, true); }
                said.push((front ? "in front" : "not in front") + (p ? ", open" : bySystem ? ", closed by the window system" : ", never opened or closed by a script"));
                wvT.menuSaid = said.join("; ");
                if (p) return p;
                if (!bySystem) return null;
            }
            return null;
        },
        menuSaid: "",
        /** The live plugin, or null. */
        plugin() { return (Zotero.Weavero && Zotero.Weavero.plugin) || null; },
        /** On CI only, up to `n` more attempts for a test known to flake
         *  there (call with the test's or the suite's `this`), as Zotero's
         *  runner retries (`runtests.sh -r 3`; the 2026-11-03 study,
         *  recommendation 3). Since 2026-11-20 every test gets CI_RETRIES on
         *  CI (below); this sets another count for one test or suite. Every
         *  retry is logged ("[wv-test] retry", the root hooks below) and
         *  counted in the run's closing line. A retry can hide a real
         *  intermittent bug unless the log is read. A hook's failure is never
         *  retried. */
        ciRetries(ctx, n = 2) {
            try { if (Services.env.exists("CI") && ctx && typeof ctx.retries === "function") ctx.retries(n); } catch (e) {}
        },
        /** Titles of the tests that needed a retry in this run. */
        retried: [],
        /** What the log says of a failed attempt: the first line of its error, then the whole of a longer one in pieces. A test that
         *  passes at its next attempt is printed nowhere else, and a log may cut a long line. Each line begins with
         *  "[wv-test] retry": test.yml copies those into the job's summary. */
        retryLines(attempt, title, err) {
            const text = String((err && (err.message || err)) || "?"), first = text.split("\n")[0].slice(0, 300), SIZE = 900, MOST = 12;
            const lines = ["[wv-test] retry " + attempt + " after a failure: " + title + " :: " + first], whole = text.trim().replace(/\s*[\r\n]+\s*/g, " / ");
            if (whole.length <= first.length) return lines;
            const n = Math.ceil(whole.length / SIZE);
            for (let i = 0; i < Math.min(n, MOST); i++) lines.push("[wv-test] retry " + attempt + ", in full " + (i + 1) + "/" + n + ": " + whole.slice(i * SIZE, (i + 1) * SIZE));
            return lines;
        },
        /** A Zotero with its own windows (zotero#6035, lib/windows.ts). */
        nativeWindows() { return typeof /** @type {any} */ (Zotero).Prefs.setForWindow === "function"; },
        /** A further main window, ready for use: Zotero's own where it has
         *  them, else Weavero's spawn. Null on timeout. Ready = BOTH pane
         *  views: ZoteroPane.init awaits the items tree, THEN the collections
         *  tree (zoteroPane.js), and `collectionsView` is `false` until then --
         *  a fixture that called `collectionsView.selectLibrary` on a window
         *  handed back with only the items tree failed "selectLibrary is not a
         *  function" (per-window-apply-state.spec.js, Zotero 10 full run,
         *  2026-11-19; never alone).
         *  `opts.early`: handed back before its first selection has settled
         *  (Zotero 10), for a spec about that selection. */
        async openMainWindow(timeoutMs, opts) {
            const win = Zotero.getMainWindow(), ms = timeoutMs || 25000, t0 = Date.now(), before = Zotero.getMainWindows();
            const open = async () => {
                if (wvT.nativeWindows()) {
                    win.ZoteroPane.newWindow();
                    return wvT.waitFor(() => {
                        const w = Zotero.getMainWindows().find(x => !before.includes(x));
                        return wvT.paneViewsReady(w) ? w : null;
                    }, ms);
                }
                const wv = wvT.plugin();
                const s = wv._wvSpawnMainWindowStart();
                const w = await wv._wvSpawnMainWindowWait(s, { wait: "init", timeoutMs: ms, timerWin: win, dropOnTimeout: true });
                if (!w) return null;
                return wvT.waitFor(() => (wvT.paneViewsReady(w) ? w : null), Math.max(1000, ms - (Date.now() - t0)));
            };
            const got = await open();
            // The window's own first selection comes a moment after its lists are ready, over the collection a spec chose meanwhile;
            // wait it out. Zotero 11 puts the starting collection back (libraryView.js load -> restoreLibraryTabState;
            // per-window-apply-state.spec.js, 2026-12-23).
            if (got && wvT.nativeWindows() && typeof got.ZoteroPane.waitForLibraryView === "function") {
                // Its answer is the window's view: kept nowhere, or a closed window stays alive (reader-leak.spec.js).
                let placed = false;
                const done = () => { placed = true; };
                got.ZoteroPane.waitForLibraryView(got.Zotero_Tabs.selectedID).then(done, done);
                await wvT.waitFor(() => placed || null, ms);
            }
            if (got && !wvT.nativeWindows() && !(opts && opts.early)) await wvT.windowSettled(got, ms);
            // The caller gets no window to close: one that came too late does not stay for the next specs.
            if (!got) await wvT.closeMainWindowsBut(before);
            return got;
        },
        /** Zotero 10, a main window just opened, its views there: until its own first selection is over. A row asked for before
         *  is not in its tree yet (0 rows, filled 63 to 129 ms later: probe on 10.0.11, 2026-12-31).
         *  The tree's own load (collectionTree.js makeVisible: the place looked at last), then Weavero's clean window
         *  lands on My Library (tabs.ts _wvInitDevMainWindow, enforceLib: every 250 ms until a pass reads it there; only a
         *  trusted press ends it sooner). It put My Library back over "Films", 6 windows of 10 (probe on 10.0.11, 2026-12-26).
         *  Its press listener is there before _wvDevInitDone is raised and goes with its last pass. */
        async windowSettled(w, ms = 20000) {
            let loaded = false;
            const done = () => { loaded = true; };
            w.ZoteroPane.collectionsView.waitForLoad().then(done, done);
            await wvT.waitFor(() => loaded || null, ms);
            const landing = () => wvT.lib().wvListenKeys(w).some((k) => k.key === "lazy:devInit:userSel:mousedown");
            await wvT.waitFor(() => !landing() || null, ms);
        },
        /** Main window `w` has both its pane views (openMainWindow says why both). */
        paneViewsReady(w) {
            return !!(w && w.ZoteroPane && w.ZoteroPane.itemsView && w.ZoteroPane.collectionsView
                && typeof w.ZoteroPane.collectionsView.selectLibrary === "function");
        },
        /** Closes every main window but those of `keep`: what a test that failed before its own close() left open.
         *  A window left open failed four later specs (macOS, Zotero 10, 2026-12-22). */
        async closeMainWindowsBut(keep) {
            const extra = () => Zotero.getMainWindows().filter(w => w && !keep.includes(w));
            for (const w of extra()) { try { w._wvSavedParkClose = true; w.close(); } catch (e) {} }
            await wvT.waitFor(() => (extra().length ? null : true), 10000);
        },
        /** Waits until no closed main window is left in Zotero's list. `w.closed` is true as soon as close() is called; the window
         *  leaves the list only a turn of the event loop later, and until then Zotero.getMainWindow() answers it (20 times
         *  of 20, 11.0, 2026-12-26). A suite that keeps such a window works on a dead one to its end. True when none is left. */
        async closedMainWindowsGone(timeoutMs) {
            const none = () => !Zotero.getMainWindows().some(w => w && w.closed);
            return none() || !!(await wvT.waitFor(none, timeoutMs || 8000, 10));
        },
        /** Reader windows (Zotero 10) closed since the last collectReaderWindows: counted by the root hook that watches the windows. */
        readerWindowsClosed: 0,
        /** Frees what the reader windows closed since the last call hold, 150 to 250 MB each; gives their number, 0 at once when none was.
         *  For the end of each case of a file that opens many. Only a cycle collection frees a closed window, and Gecko (esr140,
         *  dom/base/CCGCScheduler.cpp, AdvanceCCRunner) holds it off while a garbage collection is under way; with readers opened one after
         *  the other there is a new one each second, and the 30 s after which it would run all the same are counted anew from each
         *  (NoteGCEnd). They piled up to 5.4 GB in 52 s, to 22 GB with the next file; with 2 s of rest after each case, nothing did
         *  (10.0.11, 2026-12-31). Not for a case that measures memory, or looks at what is let go of by itself. */
        async collectReaderWindows() {
            // `closed` is true at once, the window gone from the list, and counted, only a turn later (closedMainWindowsGone).
            const none = () => ![...Services.wm.getEnumerator("zotero:reader")].some((w) => w.closed);
            if (!none()) await wvT.waitFor(none, 8000, 10);
            const n = wvT.readerWindowsClosed;
            if (!n) return 0;
            wvT.readerWindowsClosed = 0;
            for (let i = 0; i < 2; i++) {
                await new Promise((res) => Cu.schedulePreciseGC(() => res(true)));
                Cu.forceCC();
            }
            return n;
        },
        /** What stands down on a Zotero with its own windows (zotero#6035):
         *  the specs of Weavero's extra windows, reader windows and window
         *  store, by full title. Marked pending there, before their hooks can
         *  run; everywhere else they run as ever. Bring an entry back with its
         *  feature. */
        NATIVE_RETIRED: [
            /^Weavero — a change made in a PDF's own window and not saved is said over that window/,
            /^Weavero — List all Tabs: the session's scrollbar stays off the rows' close buttons, and is the only one a reader window( reaching below the screen)?$/,
            /^Weavero — Move Tab in a reader window lists that window's tab groups/,
            /^Weavero — the main window reopens on its own collection/,
            /^Weavero — the background-restore focus guard ends/,
            /^Weavero — the background-restore focus guard reads the user's presses and keys/,
            /^Weavero — cross-window multi-tab moves keep the selection/,
            /^Weavero — a library-only main window comes back after a restart/,
            /^Weavero — a new Zotero 10 main window keeps the user's first click/,
            /^Weavero — a note in a reader window is wired once its editor is ready/,
            /^Weavero — a note's deck anchor is never/,
            /^Weavero — a reader window's item pane follows/,
            /^Weavero — a separate reader window's notes list stops looking/,
            /^Weavero — reader tear-off \/ merge-back lifecycle/,
            /^Weavero — pinned section and open sections per main window/,
            /^Weavero — per-main-window wiring, characterized/,
            /^Weavero — cross-window drop records its effect/,
            /^Weavero — reader and note window wiring, characterized/,
            /^Weavero — a plugin reload keeps the reader windows' chrome/,
            /^Weavero — a reader window's tab groups survive the Hide title bar toggle/,
            /^Weavero — item drags onto notes in reader and note windows/,
            /^Weavero — the Tag Selector survives a second main window closing/,
            /^Weavero — File \/ Edit menubar entries for the window commands/,
            /^Weavero — new main window: one spawn sequence/,
            /^Weavero — the anchor mark follows the window count when a window closes a reader window/,
            /^Weavero — hidden collections \(per window\) (Manage Hidden|a NEW main window gets its own set)/,
            /^Weavero — hidden collections \(per window\) the window store carries/,
            /^Weavero — open a collection in a new window; right-click keeps the selection (middle-click on a row|middle-click on the Advanced Search funnel|the context menu carries Open in New Window|the new window lands)/,
            /^Weavero — View → Layout follows the tab \(zotero#2814\) a separate reader window/,
            /^Weavero — pref getters \(characterization\) every getter answers/,
            /^Weavero — custom window titles live in the window's state the window store carries/,
            /^Weavero — wire stamps are build-keyed \(hot-upgrade rewiring\) Reader\.getWindowStates/,
            // A reader or note opened in a window is a main window there.
            /^Weavero — menus take their words from weavero\.ftl a reader window and a note window link weavero\.ftl/,
            /^Weavero — a disable leaves no Weavero code in Zotero Zotero 9\/10: /,
            /^Weavero — List all Tabs: the funnel's and the gear's popups are never cut by the menu a reader window's tab list/,
            /^Weavero — List all Tabs: the clear button of Search Tabs follows the field a reader window's list/,
            /^Weavero — the small icons of List all Tabs are pictures a reader window's list/,
            /^Weavero — text and marks on the accent, outside the researcher pages, are readable whatever the accent a reader window's List all Tabs/,
            /^Weavero — a closed reader or window is not kept alive three reader windows/,
            // A document opened in a window is a main window's reader tab there
            // (reader.js _openInNewWindow): its pane is the context pane, whose
            // lock the reader-tab case covers.
            /^Weavero — lock item-pane sections at the bottom a standalone reader window's item pane/,
            // Zotero 10's reader windows send no tab event; Zotero 11's are main windows,
            // whose tabs do (open-state.ts _wvOpenStateWatchWindows).
            /^Weavero — open state: where a document is open, and a click that goes there Zotero 10: a reader window's open and close/,
            /^Weavero — an annotation opened in a reader window is the only one selected, Shift held or not Zotero 10: an annotation opened from a popup, its PDF in its own window/,
            /^Weavero — open state: where a document is open, and a click that goes there Zotero 10: Open in New Window from the document's own reader window/,
            // Zotero 11 has no reader windows: a Cited by row's landing in one is Zotero 10's
            // (cited-by.ts _wvCbOpenAt, open-state.ts _wvOpenReaderAt).
            /^Weavero — Cited by Zotero 10: the citing paper open in a reader window/,
            // Zotero 11 has no reader or note windows: a document opened in a window is a main
            // window's tab. Issue #96 there: the same spec's main-window suite, on every Zotero.
            /^Weavero — macOS keeps its own title bar on reader and note windows \(#96\)/,
            /^Weavero — a reader window's Move to Tab button follows a reload/,
            /^Weavero — a reader window is named after the tab it shows/,
            /^Weavero — a reader window's tabs: the menus act on the tab shown/,
            /^Weavero — a reader window opens what it can show, and only that/,
            /^Weavero — a link into a document of a reader window that is still opening goes to its place in a reader window/,
            /^Weavero — no saved tab of a reader window is lost/,
            /^Weavero — a dead reader in Zotero's list a reader window's item pane/,
            /^Weavero — reader windows: the one in front, its tab, and what is asked over it/,
            /^Weavero — the Notes view of a reader window follows the tab shown/,
            /^Weavero — a note's window, closed and opened again at once/,
        ],
        /** The shared helpers the plugin publishes (src/lib), or null. */
        lib() { return (Zotero.Weavero && Zotero.Weavero.lib) || null; },
        win() { return Zotero.getMainWindow(); },

        /** The installed add-on's root URI (".../", where manifest.json and
         *  index.js sit): `Zotero.Plugins.getRootURI` where Zotero has it (7 to 11
         *  beta.5); zotero#6080 removes it (plugins/plugins.js: getBaseURI, a
         *  moz-extension:// base, instead; canary 40b5f3a1, 14 specs threw "not a
         *  function"), so the AddonManager's own resource URI of the add-on. */
        async rootURI(id = "weavero@mjthoraval") {
            const P = /** @type {any} */ (Zotero.Plugins);
            if (P && typeof P.getRootURI === "function") return P.getRootURI(id);
            const { AddonManager } = ChromeUtils.importESModule("resource://gre/modules/AddonManager.sys.mjs");
            const addon = /** @type {any} */ (await AddonManager.getAddonByID(id));
            if (!addon || typeof addon.getResourceURI !== "function") throw new Error("wvT.rootURI: no add-on " + id);
            const spec = String(addon.getResourceURI("").spec);
            return spec.endsWith("/") ? spec : spec + "/";
        },

        /** Fail loudly: a plugin surface a spec needs is not there. */
        absent(what) {
            throw new Error("Weavero surface absent: " + what
                + " -- a regression or a rename, not a reason to skip");
        },
        /** Present the Reading List plugin as active; returns the restore.
         *  Read Status is DORMANT without it (survey 3.5, MJT 2026-10-13)
         *  and the runner has none, so a spec that characterizes the
         *  dimension itself stubs it on. */
        readingListOn() {
            const p = wvT.plugin();
            if (!p) wvT.absent("plugin");
            const own = Object.prototype.hasOwnProperty.call(p, "_wvReadingListActive");
            const orig = p._wvReadingListActive;
            p._wvReadingListActive = () => true;
            return () => { if (own) p._wvReadingListActive = orig; else delete p._wvReadingListActive; };
        },
        /** The plugin method `name`, or a failure. */
        method(name) {
            const p = wvT.plugin();
            if (!p) wvT.absent("plugin");
            if (typeof p[name] !== "function") wvT.absent("plugin." + name);
            return p[name];
        },
        /** A TRUSTED key in `w`, as a real one: the window's own default actions run (Tab moves the focus, Enter presses the
         *  focused button), which no dispatched event does. `mods`: { shift, ctrl, alt, meta } (meta: a Mac's Command key). */
        realKey(w, key, mods) {
            const C = /** @type {any} */ (Components);
            const t = C.classes["@mozilla.org/text-input-processor;1"].createInstance(C.interfaces.nsITextInputProcessor);
            if (!t.beginInputTransactionForTests(w)) throw new Error("wvT.realKey: the text input processor is busy");
            const codes = { Tab: 9, Enter: 13, Escape: 27, " ": 32, ArrowLeft: 37, ArrowUp: 38, ArrowRight: 39, ArrowDown: 40, Home: 36, End: 35 };
            const K = (k, code, keyCode) => new w.KeyboardEvent("", { key: k, code, keyCode });
            const held = [];
            if (mods && mods.shift) held.push(K("Shift", "ShiftLeft", 16));
            if (mods && mods.ctrl) held.push(K("Control", "ControlLeft", 17));
            if (mods && mods.alt) held.push(K("Alt", "AltLeft", 18));
            if (mods && mods.meta) held.push(K("Meta", "MetaLeft", 91));
            for (const m of held) t.keydown(m);
            const letter = /^[a-z]$/i.test(key) ? key.toUpperCase() : "";   // Gecko refuses a `code` that names no key: "KeyX", not "x"
            const ev = letter ? K(key, "Key" + letter, letter.charCodeAt(0)) : K(key, key === " " ? "Space" : key, codes[key] || 0);
            t.keydown(ev);
            t.keyup(ev);
            for (const m of held.reverse()) t.keyup(m);
        },
        /** A trusted press and release in the middle of `el`, no real pointer moved: Zotero 10 has it on windowUtils, Zotero
         *  11 (Firefox 153) on the window. `mods`: { shift, ctrl }. */
        realClick(w, el, mods) {
            const b = el.getBoundingClientRect(), x = b.left + b.width / 2, y = b.top + b.height / 2, u = w.windowUtils;
            const modifiers = (mods && mods.ctrl ? 2 : 0) + (mods && mods.shift ? 4 : 0);   // nsIDOMWindowUtils MODIFIER_CONTROL, MODIFIER_SHIFT
            for (const t of ["mousedown", "mouseup"]) {
                if (typeof u.sendMouseEvent === "function") u.sendMouseEvent(t, x, y, 0, 1, modifiers);
                else w.synthesizeMouseEvent(t, x, y, { button: 0, clickCount: 1, modifiers });
            }
        },
        /** Gecko's pointer to the corner of `w`. A trusted press (realClick, sendMouseEvent) leaves it where it pressed, for
         *  every spec after: a menu that opens under it has a row pointed at (macOS, 2026-12-25: the red of
         *  refs-menu-children after link-press-once). Scripted events never move it. */
        pointerAway(w) {
            const u = w.windowUtils;
            if (typeof u.sendMouseEvent === "function") u.sendMouseEvent("mousemove", 2, 2, 0, 0, 0);
            else if (typeof w.synthesizeMouseEvent === "function") w.synthesizeMouseEvent("mousemove", 2, 2, { button: 0, clickCount: 0 });
        },
        /** A plugin method's source, for source contracts. */
        src(name) { return String(wvT.method(name)); },

        /** A pattern for a piece of the BUILT code, `text` as src/ has it. esbuild adds a number to a variable's or a
         *  function's name once any module has the same name at its top level (`rows` -> `rows2` when people-epmc.ts got
         *  a `rows`, 1.4.0-dev.177: reader-tablist-keys went red, the code was right), and a "never holds" check then
         *  passes without looking. So: every name but a member's (`.x`) or a word in quotes may carry digits, and a
         *  shorthand `{ keep }` may be `{ keep: keep2 }`. For a text with a local's name in it: assert.match(src, wvT.code("f(reader)")). */
        code(text, flags) {
            const esc = (s) => s.replace(/[.*+?^${}()|[\]\\\/]/g, "\\$&");
            return new RegExp(text.replace(/("[^"]*"?|'[^']*'?)|(\.[A-Za-z_$][\w$]*)|([A-Za-z_$][\w$]*)|([^"'.A-Za-z_$]+|\.)/g,
                (_m, quoted, member, name, rest) => name ? "(?:" + esc(name) + ": )?" + esc(name) + "\\d*" : esc(quoted || member || rest)), flags || "");
        },

        /** Run the EXPRESSION `code` in a content window's own realm (a note editor's page) and return its value.
         *  Never `Cu.waiveXrays(win).eval(code)`: the note editor page of Zotero 10.0.10 and 11.0-beta.8 refuses
         *  eval (its CSP has no 'unsafe-eval', note-editor 2a79d175 / a17b7c5), even when chrome calls it. A subscript load is no eval, as in
         *  note-editor.ts `_wvNoteInjectLoad`; through a temp file, loadSubScript taking local URLs only. Its own
         *  return value is undefined there, not the script's completion value (spike nedcsp, 2026-12-04, on
         *  10.0.8 and 11.0-beta.8 alike), so the value goes through a page global, read back and removed. */
        pageEval(win, code) {
            const page = Components.utils.waiveXrays(win);
            const key = "__wvPageEval" + Date.now() + "_" + Math.floor(Math.random() * 1e9);
            const f = Zotero.getTempDirectory();
            f.append("wv-page-eval-" + key + ".js");
            Zotero.File.putContents(f, "window[" + JSON.stringify(key) + "] = (\n" + String(code) + "\n);\n");
            try {
                Services.scriptloader.loadSubScriptWithOptions(Services.io.newFileURI(f).spec,
                    { target: page, ignoreCache: true });
                return page[key];
            }
            finally {
                try { delete page[key]; } catch (e) {}
                try { f.remove(false); } catch (e) {}
            }
        },

        /** Wait `ms` of HEALTHY time: a stall of the machine during the wait (the lag the
         *  heartbeat measured) is added, at most 3 x ms (LAG_CAP). A fixed wait is still a guess;
         *  prefer waitFor on the state the test needs (check:lint counts new fixed waits). */
        async sleep(ms) {
            const n = Number(ms) || 0;
            const t0 = lag.now(), l0 = lag.total();
            await rawSleep(n);
            for (let i = 0; i < 6; i++) {
                const rem = t0 + lag.stretch(n, l0) - lag.now();
                if (rem < 4) return;
                await rawSleep(rem);
            }
        },
        /** Sort an items view on Title ascending through Zotero's own header-click path
         *  (itemTree `_handleColumnSort`), for a spec that reads the list in title order: an
         *  earlier spec can leave it sorted on another column (title-lines and WV-TEMP-6023 on
         *  the macOS CI, 2026-12-14). Resolves to a function that puts the previous sort back. */
        async pinTitleSort(iv) {
            assert.isFunction(iv._handleColumnSort, "itemTree._handleColumnSort");
            const prev = iv._getColumns().find((c) => c.sortDirection);
            const prevKey = prev ? prev.dataKey : null, prevDir = prev ? prev.sortDirection : 1;
            const sortBy = async (key, dir) => {
                const i = iv._getColumns().findIndex((c) => c.dataKey === key);
                if (i < 0) return;
                await iv._handleColumnSort(i, dir);
                await iv.waitForLoad();
            };
            if (iv.getSortField() !== "title" || iv.getSortDirection() !== 1) {
                Zotero.debug("[wv-test] pinTitleSort: the list was sorted on " + iv.getSortField() + " " + iv.getSortDirection());
                await sortBy("title", 1);
            }
            assert.strictEqual(iv.getSortField(), "title", "the items list sorted on Title");
            assert.strictEqual(iv.getSortDirection(), 1, "ascending");
            return async () => {
                if (prevKey && (prevKey !== "title" || prevDir !== 1)) await sortBy(prevKey, prevDir);
            };
        },
        /** A budget of `ms` HEALTHY time from now, for a loop of your own that wvT.waitFor
         *  cannot be (an async predicate, several checks per round): `.over()` turns true once
         *  it is spent, the runner's lag added (at most 4 x ms). Never time with Date.now(). */
        budget(ms) {
            const t0 = lag.now(), l0 = lag.total(), n = Number(ms) || 0;
            return { over: () => lag.now() - t0 > lag.stretch(n, l0) };
        },
        /** Poll `cb` until truthy (its value) or `timeout` ms of healthy time (null): the
         *  machine's lag during the wait extends it, at most to 4 x timeout; after ONE stall longer
         *  than that extension the budget is given once more, with a line in the log. `cb` is
         *  SYNCHRONOUS: a predicate that returns a promise (an `async` one, `() => foo()` of
         *  an async foo, a `.then`) throws at once -- a promise is truthy, so the wait
         *  used to end on the first call, unretried (nondup.spec.js, recently-closed.spec.js,
         *  T5 waitfor-audit 2026-12-20). Poll an async check with a loop of your own on
         *  wvT.budget + wvT.sleep. Both times are numbers: a message given as the third argument (29 places,
         *  2026-12-23) polled without a pause and was never shown, the result unchecked. */
        async waitFor(cb, timeout = 15000, interval = 150) {
            if (![timeout, interval].every((n) => typeof n === "number" && n >= 0)) {
                throw new TypeError("wvT.waitFor(cb, timeout, interval): both times are numbers of milliseconds, not "
                    + JSON.stringify([timeout, interval]) + ". A message goes to the assertion: assert.isOk(await wvT.waitFor(cb, 5000), \"what\").");
            }
            let start = lag.now(), l0 = lag.total(), again = false;
            for (;;) {
                let v = null;
                try { v = cb(); } catch (e) {}
                if (v && isThenable(v)) {
                    // Settle it unseen: a rejection would otherwise be reported as unhandled.
                    try { v.then(null, () => {}); } catch (e) {}
                    throw new TypeError("wvT.waitFor: the predicate returned a promise, which is truthy, so the wait"
                        + " would end at once without retrying. Pass a synchronous predicate, or poll an async check"
                        + " with a loop of your own on wvT.budget(ms) + wvT.sleep (test/000-helpers.spec.js). Predicate: "
                        + String(cb).slice(0, 160));
                }
                if (v) return v;
                if (lag.now() - start > lag.stretch(timeout, l0)) {
                    // One stall longer than the stretch allows (22.0 s within a wait of 5 s, at most 20: GitHub's Mac,
                    // run 51806078631) spent the wait before what it waits for had a turn: the budget once more, said.
                    const stall = lag.maxStall(start);
                    if (again || stall < (LAG_CAP - 1) * timeout) return null;
                    again = true;
                    globalThis.debug("[wv-test] a wait of " + timeout + " ms begins again after one stall of " + Math.round(stall) + " ms: " + String(cb).replace(/\s+/g, " ").slice(0, 120));
                    start = lag.now();
                    l0 = lag.total();
                }
                await rawSleep(interval);
            }
        },

        /** What the error `e` is: its message, or, for one without (a promise Gecko rejects with an nsresult),
         *  all it says of itself, so that a red never has to be guessed (people-lt-pane.spec.js, 2026-12-24). */
        errorText(e) {
            let m = "";
            try { m = String((e && e.message) || ""); } catch (x) {}
            if (m) return m;
            const at = [];
            try { at.push(String(e)); } catch (x) {}
            try { if (e && e.name && !at.join().includes(e.name)) at.push(String(e.name)); } catch (x) {}
            try { if (e && e.stack) at.push("at " + String(e.stack).split("\n")[0]); } catch (x) {}
            return "no message; " + (at.join(" ") || "an empty error");
        },
        /** `rect` of window `w` as drawn, an ImageBitmap (WindowGlobalParent.drawSnapshot). Zotero refuses a picture
         *  now and then (NS_ERROR_LOSS_OF_SIGNIFICANT_DATA: 1 of 240 rounds of feeds-graphical.spec.js, 2026-12-23),
         *  which says nothing of what is drawn: it is asked again, for `ms` of healthy time, then the error names the
         *  last refusal and the rectangle (an empty one is refused always, NS_ERROR_FAILURE). What the picture
         *  shows is the caller's to judge: a wrong one is never asked again here. */
        async picture(w, rect, scale = 1, background = "white", ms = 8000) {
            const b = this.budget(ms);
            for (let n = 1; ; n++) {
                try { return await w.browsingContext.currentWindowGlobal.drawSnapshot(rect, scale, background); }
                catch (e) {
                    const why = this.errorText(e);
                    Zotero.debug("[wv-test] picture refused (" + n + "): " + why);
                    if (b.over()) throw new Error("no picture of the window, refused " + n + " times, asked for "   // first: GitHub's log cuts the end
                        + (rect ? rect.width + " x " + rect.height + " at " + rect.x + ", " + rect.y : "the whole") + " of " + w.innerWidth + " x " + w.innerHeight + ": " + why);
                }
                await rawSleep(50);
            }
        },

        /** The item pane's four sections (References, Citing Papers, Item Links, Backlinks) in place of the default, the one
         *  section Connections: for a spec about one of the four, in its before(). Gives back what puts the design back. */
        async fourSections() {
            const PREF = "weavero.itemPaneConnections", wv = wvT.plugin(), had = Services.prefs.getBranch("extensions.zotero.").prefHasUserValue(PREF), was = Zotero.Prefs.get(PREF);
            const there = () => (Zotero.Prefs.get(PREF) === "one" ? !!wv._wvConnSecKey || !wv._wvConnSecAnyKind()
                : !wv._wvConnSecKey && (!wv._wvRefsSectionOn() || !!wv._wvRefsSecKey) && (!wv._wvCbOn() || !!wv._wvCbSecKey) && (!wv._getEnableLinks() || !!wv._wvLkPaneKey) && (!wv._getEnableBacklinks() || !!wv._wvBlPaneKey));
            Zotero.Prefs.set(PREF, "four");
            assert.isOk(await wvT.waitFor(there, 15000, 50), "the four sections are registered");
            return async () => { if (had) Zotero.Prefs.set(PREF, was); else Zotero.Prefs.clear(PREF); await wvT.waitFor(there, 15000, 50); };
        },

        /** Run `fn` with the weavero pref `key` set to `value`, then put the
         *  pref back the way it was: a user value is restored, a defaulted
         *  pref is cleared (never written as a user value), and a pref with
         *  neither keeps the test's value -- Zotero.Prefs.set cannot recreate
         *  a cleared pref that has no default (NS_ERROR_UNEXPECTED until
         *  restart), which would break every later spec touching it. */
        async withPref(key, value, fn) {
            const B = Services.prefs.getBranch("extensions.zotero.");
            const D = Services.prefs.getDefaultBranch("extensions.zotero.");
            const hadUser = B.prefHasUserValue(key);
            const had = Zotero.Prefs.get(key);
            try {
                Zotero.Prefs.set(key, value);
                return await fn();
            }
            finally {
                try {
                    if (hadUser) Zotero.Prefs.set(key, had);
                    else if (D.getPrefType(key) !== D.PREF_INVALID) Zotero.Prefs.clear(key);
                    else if (had !== undefined) Zotero.Prefs.set(key, had);
                } catch (e) {}
            }
        },

        /** A one-page PDF with correct xref offsets, so pdf.js opens it
         *  without recovery heuristics. No text content. */
        minimalPDFBytes() {
            const objs = [
                "1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
                "2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n",
                "3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 200 200] >>\nendobj\n",
            ];
            let body = "%PDF-1.4\n";
            const offsets = [];
            for (const o of objs) { offsets.push(body.length); body += o; }
            const xrefPos = body.length;
            let xref = "xref\n0 4\n0000000000 65535 f \n";
            for (const off of offsets) xref += String(off).padStart(10, "0") + " 00000 n \n";
            const trailer = "trailer\n<< /Size 4 /Root 1 0 R >>\nstartxref\n" + xrefPos + "\n%%EOF\n";
            return body + xref + trailer;
        },
        /** Chooses the entry `mi` of an OPEN menu the way a click or Enter does, and waits for the menu to
         *  close: Zotero hides the menu and sends the command again a moment later (customElements.js,
         *  setTimeout), while its MenuManager drops the entry's listener at the first idle moment after the
         *  close (menuManager.js, requestIdleCallback). A made-up `command` event lost that race 20 times in
         *  104 on Zotero 10.0.11 and 11.0, this never in 104 (2026-12-22). */
        async chooseEntry(mi) {
            const popup = mi.closest("menupopup");
            popup.activateItem(mi);
            await wvT.waitFor(() => popup.state === "closed" || !popup.isConnected, 5000, 20);
        },
        /** Import that PDF as a standalone attachment (the temp file is
         *  removed at the end of the run). Returns the attachment item. */
        async createTestPDFItem(name, opts) {
            const path = PathUtils.join(PathUtils.tempDir, (name || "wv-test") + "-" + Date.now() + ".pdf");
            await IOUtils.writeUTF8(path, wvT.minimalPDFBytes());
            tempFiles.push(path);
            const file = Zotero.File.pathToFile(path);
            const att = await Zotero.Attachments.importFromFile(Object.assign({ file }, opts || {}));
            return att;
        },
        /** A small HTML page (a snapshot fixture): headings, paragraphs, an
         *  anchor -- ASCII only. */
        minimalSnapshotHTML(title) {
            const t = title || "WV-TEST snapshot";
            return "<!DOCTYPE html>\n<html><head><meta charset=\"utf-8\"><title>" + t + "</title></head>\n<body>\n"
                + "<h1 id=\"h1\">" + t + "</h1>\n"
                + "<p id=\"p1\">WV-TEST first paragraph: the quick brown fox jumps over the lazy dog, again and again, so that the line has some width to anchor to.</p>\n"
                + "<h2 id=\"h2\">Second heading</h2>\n"
                + "<p id=\"p2\">WV-TEST second paragraph with an <a href=\"https://example.com/wv\">example link</a> and more words after it.</p>\n"
                + "<p id=\"p3\">WV-TEST third paragraph.</p>\n"
                + "</body></html>\n";
        },
        /** Import that page as a standalone snapshot attachment (contentType
         *  text/html -> reader type "snapshot"). */
        async createTestSnapshotItem(name, opts) {
            const path = PathUtils.join(PathUtils.tempDir, (name || "wv-test") + "-" + Date.now() + ".html");
            await IOUtils.writeUTF8(path, wvT.minimalSnapshotHTML((name || "WV-TEST") + " snapshot"));
            tempFiles.push(path);
            const file = Zotero.File.pathToFile(path);
            return Zotero.Attachments.importFromFile(Object.assign({ file }, opts || {}));
        },
        /** The entries of a two-chapter EPUB 3 (path, text, compress), ASCII only.
         *  @returns {Array<[string, string, boolean]>} */
        minimalEPUBParts(title) {
            const t = title || "WV-TEST EPUB";
            const xhtml = (id, h, body) => "<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n"
                + "<html xmlns=\"http://www.w3.org/1999/xhtml\" xmlns:epub=\"http://www.idpf.org/2007/ops\"><head><title>" + h + "</title></head>\n"
                + "<body><section id=\"" + id + "\"><h1 id=\"" + id + "-h\">" + h + "</h1>\n" + body + "</section></body></html>\n";
            return [
                ["mimetype", "application/epub+zip", false],
                ["META-INF/container.xml", "<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n"
                    + "<container version=\"1.0\" xmlns=\"urn:oasis:names:tc:opendocument:xmlns:container\">\n"
                    + "<rootfiles><rootfile full-path=\"OEBPS/content.opf\" media-type=\"application/oebps-package+xml\"/></rootfiles>\n</container>\n", true],
                ["OEBPS/content.opf", "<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n"
                    + "<package xmlns=\"http://www.idpf.org/2007/opf\" version=\"3.0\" unique-identifier=\"uid\">\n"
                    + "<metadata xmlns:dc=\"http://purl.org/dc/elements/1.1/\">\n"
                    + "<dc:identifier id=\"uid\">urn:uuid:wv-test-epub-" + Date.now() + "</dc:identifier>\n"
                    + "<dc:title>" + t + "</dc:title>\n<dc:language>en</dc:language>\n"
                    + "<meta property=\"dcterms:modified\">2026-10-08T00:00:00Z</meta>\n</metadata>\n"
                    + "<manifest>\n<item id=\"nav\" href=\"nav.xhtml\" media-type=\"application/xhtml+xml\" properties=\"nav\"/>\n"
                    + "<item id=\"ch1\" href=\"ch1.xhtml\" media-type=\"application/xhtml+xml\"/>\n"
                    + "<item id=\"ch2\" href=\"ch2.xhtml\" media-type=\"application/xhtml+xml\"/>\n</manifest>\n"
                    + "<spine>\n<itemref idref=\"ch1\"/>\n<itemref idref=\"ch2\"/>\n</spine>\n</package>\n", true],
                ["OEBPS/nav.xhtml", "<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n"
                    + "<html xmlns=\"http://www.w3.org/1999/xhtml\" xmlns:epub=\"http://www.idpf.org/2007/ops\"><head><title>Contents</title></head>\n"
                    + "<body><nav epub:type=\"toc\" id=\"toc\"><h1>Contents</h1><ol>\n"
                    + "<li><a href=\"ch1.xhtml\">Chapter One</a></li>\n<li><a href=\"ch2.xhtml\">Chapter Two</a></li>\n"
                    + "</ol></nav></body></html>\n", true],
                ["OEBPS/ch1.xhtml", xhtml("ch1", "Chapter One",
                    "<p id=\"c1p1\">WV-TEST chapter one, first paragraph: the quick brown fox jumps over the lazy dog, again and again, so that the line has some width to anchor to.</p>\n"
                    + "<p id=\"c1p2\">WV-TEST chapter one, second paragraph.</p>\n"), true],
                ["OEBPS/ch2.xhtml", xhtml("ch2", "Chapter Two",
                    "<p id=\"c2p1\">WV-TEST chapter two, first paragraph.</p>\n"), true],
            ];
        },
        /** Write that EPUB (nsIZipWriter; `mimetype` first and stored) and
         *  import it as a standalone attachment (reader type "epub"). */
        async createTestEPUBItem(name, opts) {
            const Cc = Components.classes, Ci = Components.interfaces;
            const path = PathUtils.join(PathUtils.tempDir, (name || "wv-test") + "-" + Date.now() + ".epub");
            const file = Zotero.File.pathToFile(path);
            const zw = Cc["@mozilla.org/zipwriter;1"].createInstance(Ci.nsIZipWriter);
            zw.open(file, 0x04 | 0x08 | 0x20);   // PR_RDWR | PR_CREATE_FILE | PR_TRUNCATE
            try {
                for (const [p, text, compress] of wvT.minimalEPUBParts((name || "WV-TEST") + " EPUB")) {
                    const ss = Cc["@mozilla.org/io/string-input-stream;1"].createInstance(Ci.nsIStringInputStream);
                    // `setData` is gone from scriptable nsIStringInputStream in
                    // current Gecko; the content is ASCII, so either newer setter is exact.
                    if (typeof ss.setUTF8Data === "function") ss.setUTF8Data(text);
                    else if (typeof ss.setByteStringData === "function") ss.setByteStringData(text);
                    else ss.setData(text, text.length);
                    zw.addEntryStream(p, Date.now() * 1000, compress ? Ci.nsIZipWriter.COMPRESSION_DEFAULT : Ci.nsIZipWriter.COMPRESSION_NONE, ss, false);
                }
            }
            finally { zw.close(); }
            tempFiles.push(path);
            return Zotero.Attachments.importFromFile(Object.assign({ file }, opts || {}));
        },

        /** Open `itemID` in a reader tab of the main window and wait for its
         *  reader (internal reader + iframe window). Null on timeout. */
        async openReaderTab(itemID, timeout) {
            await Zotero.Reader.open(itemID, null, { allowDuplicate: false });
            return wvT.waitFor(() => (Zotero.Reader._readers || []).find(x => {
                // Not one whose tab is closed: it stays in the list until Zotero's notifier, which waits for the database,
                // has told it (xpcom/reader.js notify), and its page is dead by then.
                try { return x.itemID === itemID && !(/** @type {any} */ (x))._isTabClosed && x._internalReader && x._iframeWindow; } catch (e) { return false; }
            }) || null, timeout || 30000);
        },
        /** A DOM view (snapshot / EPUB) once its content document holds
         *  `text`: the reader's primary view, Xray-waived (its fields are
         *  content-side objects). Null on timeout. */
        async domViewOf(reader, text, timeout) {
            const Cu = Components.utils;
            return wvT.waitFor(() => {
                try {
                    const ir = Cu.waiveXrays(reader._internalReader);
                    const pv = ir && ir._primaryView;
                    const d = pv && pv._iframeDocument;
                    if (!d || !d.body) return null;
                    if (text && !String(d.body.textContent || "").includes(text)) return null;
                    return pv;
                } catch (e) { return null; }
            }, timeout || 30000);
        },
        closeReaderTab(reader) {
            try {
                const w = reader && reader._window;
                const Z = w && w.Zotero_Tabs;
                if (Z && reader.tabID) Z.close(reader.tabID);
            } catch (e) {}
        },

        /** A saved item of `type` with `fields` set, in the user library. */
        async createItem(type, fields) {
            const it = new Zotero.Item(type || "journalArticle");
            it.libraryID = Zotero.Libraries.userLibraryID;
            for (const k of Object.keys(fields || {})) it.setField(k, fields[k]);
            await it.saveTx();
            return it;
        },
        /** Wait until no closing window still holds an editor on this note. An editor saves its text as its window
         *  unloads, in a transaction of its own, and only then leaves Zotero.Notes: a note erased before that makes
         *  the save fail, and Zotero calls crash() -- see "ZOTERO CRASHED" below. An editor that stays open is not
         *  waited for. */
        async noteEditorsClosed(note, ms) {
            const closing = () => ((Zotero.Notes && Zotero.Notes._editorInstances) || []).some((i) => {
                try { if (!i._item || i._item.id !== note.id) return false; } catch (e) { return false; }
                // The editor is in a frame: it is the window around it that says it is closed first.
                try { const f = i._iframeWindow, bc = /** @type {any} */ (f && f.browsingContext), top = bc && bc.topChromeWindow; return !top || top.closed; } catch (e) { return true; }
            });
            return !!(await wvT.waitFor(() => (closing() ? null : true), ms || 5000, 25));
        },
        /** Erase items, ignoring ones already gone. An editor that stays open on a note is told to save no more: its late save found
         *  the note gone, and Zotero called crash() for the rest of the run (1.3.17's gate, 2027-01-01). */
        async erase(...items) {
            for (const it of items) {
                try { if (it && it.id && it.isNote && it.isNote()) await wvT.noteEditorsClosed(it); } catch (e) {}
                for (const i of (Zotero.Notes && Zotero.Notes._editorInstances) || []) { try { if (it && i._item && i._item.id === it.id) i._disableSaving = true; } catch (e) {} }
                try { if (it) await it.eraseTx(); } catch (e) {}
            }
        },

        /** Drop readers whose window is gone from Zotero.Reader._readers
         *  (a previous spec's plain window close can leave one for a beat;
         *  the natives deref its dead iframe). */
        purgeDeadReaders() {
            try {
                const rs = (Zotero.Reader && Zotero.Reader._readers) || [];
                for (let i = rs.length - 1; i >= 0; i--) {
                    let dead = false;
                    try { const r = rs[i]; dead = !r || !r._window || r._window.closed; }
                    catch (e) { dead = true; }
                    if (dead) rs.splice(i, 1);
                }
            } catch (e) {}
        },

        /** Wait (bounded) until no reader / note window and no second main
         *  window is open or closing, and the first window has dropped its
         *  anchor mark: the anchor class and icon names follow the window
         *  count, so a window an earlier spec closed late shows up in a later
         *  spec's wiring snapshot (checkpoints c7-c9, 2026-10-13). */
        async settleSecondaryWindows() {
            const open = () => {
                let n = 0;
                for (const t of ["zotero:reader", "zotero:note"]) {
                    const en = Services.wm.getEnumerator(t);
                    while (en.hasMoreElements()) { const w = /** @type {any} */ (en.getNext()); if (w && !w.closed) n++; }
                }
                try { n += Math.max(0, Zotero.getMainWindows().filter(w => !w.closed).length - 1); } catch (e) {}
                return n;
            };
            // The oldest window's mark: the ⚓ class, or (a Zotero with its own
            // windows, no ⚓ since 1.0.3-dev.10) its colour dot's sheet.
            const anchored = () => {
                try {
                    const d = Zotero.getMainWindow().document;
                    const st = d.getElementById("wv-window-badge-dot-style");
                    return d.documentElement.classList.contains("wv-anchor-window") || !!(st && st.textContent);
                } catch (e) { return false; }
            };
            for (let i = 0; i < 80 && open(); i++) await wvT.sleep(100);
            for (let i = 0; i < 50 && anchored(); i++) await wvT.sleep(100);
            await wvT.sleep(1000);
        },

        /** Everything Weavero left on main window `w`, as sorted strings per
         *  host: its own `_wv*` expandos (with typeof), those of its Zotero
         *  objects and key elements plus their wvWrap layers, its `wv-` ids,
         *  root classes and attributes (test/window-wiring.spec.js). */
        wiringSnapshot(w) {
            const lib = wvT.lib();
            const VOLATILE = wvT.WIRING_VOLATILE;
            // Keyed listeners (lib/listen.ts) are recorded by key, not as
            // the bare `_wvListen` table.
            const keys = (o) => {
                try { return Object.getOwnPropertyNames(o).filter(n => /^_wv|^_weavero|^wv/.test(n) && n !== "_wvListen" && !VOLATILE.has(n)).sort(); }
                catch (e) { return ["<err>"]; }
            };
            const layers = (host) => {
                // (`boot:` keys: the startup shepherd, runtime state like
                // WIRING_VOLATILE.)
                const out = lib.wvListenKeys(host).filter(k => !k.key.startsWith("boot:")).map(k => "listen " + k.key).sort();
                try {
                    const ww = host && host._wvWraps;
                    if (ww) for (const m of Object.keys(ww).sort()) out.push("wrap " + m + ":" + lib.wvWrapLayers(host, m).map(l => l.layer).join("+"));
                } catch (e) { out.push("wrap <err>"); }
                return out;
            };
            const doc = w.document;
            const ZP = w.ZoteroPane;
            const iv = ZP && ZP.itemsView;
            const out = {};
            out.window = keys(w).map(k => k + ":" + typeof w[k]).concat(layers(w));
            const hosts = {
                ZoteroPane: ZP, Zotero_Tabs: w.Zotero_Tabs, itemsView: iv, rowProvider: iv && iv.rowProvider,
                collectionsView: ZP && ZP.collectionsView, itemPane: ZP && ZP.itemPane, document: doc,
                documentElement: doc.documentElement,
            };
            for (const [name, h] of Object.entries(hosts)) {
                out[name] = h ? keys(h).filter(k => k !== "_wvWraps").concat(layers(h)) : ["<absent>"];
            }
            for (const id of wvT.WIRING_ELEMENT_IDS) {
                const el = doc.getElementById(id);
                if (!el) continue;
                const k = keys(el).filter(x => x !== "_wvWraps").concat(layers(el));
                if (k.length) out["#" + id] = k;
            }
            out.ids = [...doc.querySelectorAll("[id^='wv-']")].map(e => e.id).sort();
            const de = doc.documentElement;
            out.rootClasses = [...de.classList].filter(c => c.startsWith("wv-")).sort();
            out.rootAttrs = [...de.attributes].map(a => a.name).filter(n => /^(wv|data-wv)/.test(n)).sort();
            return out;
        },
        /** Runtime STATE, not wiring, left out of the wiring snapshots: it
         *  varies with timing and with what earlier specs did, so the full
         *  suite and a targeted run differ. */
        WIRING_VOLATILE: new Set([
            // The startup background-restore shepherd: it hooks windows
            // opened while it is alive (a short targeted run: yes; deep
            // in the full suite: no) and records the user's claim.
            "_wvBgUserClaimed", "_wvBgClaimWired", "_wvBgArmed", "_wvBgHooked", "_wvBgOpenGrace",
            // Its self-raise mark: there only on a window whose reader opened
            // while the guard ran (_wvBgMarkReaderLoad), so timing too.
            "_wvBgExpectStealUntil",
            // Taskbar-overlay residency (one window per monitor issues
            // the badge; which one depends on focus history).
            "_wvOvFirstSetDone", "_wvOvFocusSeq", "_wvOvResidMon", "_wvOverlayName", "_wvOvPoison",
            // The window's Gecko taskbar preview, anchored once a badge, a
            // taskbar id or a button refresh first needed it (tabs.ts
            // _wvTaskbarPreview): there after the first badge, as the above.
            "_wvOvTaskbar",
            // The overlay's settling check: a timer until the window's place
            // is stable, then a flag. Which one a snapshot sees is timing: a
            // slow runner was still on the timer (Windows, Zotero release).
            "_wvOvSettled", "_wvOvSettleTimer",
            // The window's last real geometry, cached at each store save
            // (`_wvWindowGeom`): present once a save ran, whatever the wiring.
            "_wvLastGeom",
            // A collection context-menu action's highlight (set, then null):
            // gesture state, there only after an earlier spec used the menu.
            "_wvCollAfterglow",
            // Which tab stands in which tab group, as last drawn (tab-groups.ts): there once a
            // window was drawn while a group existed, so after a spec that left one (macOS,
            // Zotero 10, 2026-12-28).
            "_wvGroupStampSnap",
            // The References module's 300-ms re-check timers on a reader
            // (refs.ts _wvRefsOnMutations): set when the reader made its
            // views again or Reading Mode flipped while the page observer
            // listened -- a reader whose views came up before the observer
            // (a reload, the title-bar toggle) never gets one. Timing: the
            // dev.68 Zotero 10 rerun had it on reader2 at open and not after
            // the reload, then 9/9 on the next run (2026-11-21).
            "_wvRefsViewT", "_wvRefsRmT",
            // The collections column's state on a window (bookmarks-pane.ts): the
            // active tab (left-tabs.ts), the Bookmarks tab's open folders -- the
            // user's, set off the defaults only (folded, height and Bookmarks only
            // before the tabs); the root hook below puts the first window's back.
            "_wvBmp",
            // The List all Tabs list's generation (tabs.ts `_wvTmPanelDrop`, the
            // refreshList wrapper, `_wvRegroupTabsMenu`): a counter a records pass
            // checks to stop, moved by every list rebuild and by every peel of the
            // wrapper -- a re-wire too, which creates it on a panel that never had
            // one. Whether a snapshot sees it is the panel's history (a re-run of
            // the init path after the window-* specs, 2026-12-12).
            "_wvTmGen",
            // What the filter knows of the moment on a list's rows (lib/filter-view.ts; the first five taken off by
            // `wvRedrawUnwatch`): is a filter on, the last click and press, who waits for a choice, what is over the
            // numbers, the last choice. The first is there once an apply ran, with no filter too: on the first window before its
            // picture is taken, or not, and never on a second one with no apply (Zotero 10, 2027-01-01).
            "_wvFiltered", "_wvHand", "_wvPress", "_wvWaits", "_wvOver", "_wvChoice", "_wvFrom", "_wvHolds", "_wvLent", "_wvWas",
            // And what one update of the list leaves empty once it is over: the items held, the choice put back by item, the list
            // told. There once the rows were made anew, a second window's too when specs before it left papers (2027-01-01).
            "_wvHeld", "_wvSelectionAnew", "_wvTelling",
        ]),
        /** A wiring recording made platform- and theme-neutral, for the
         *  characterizations recorded on Windows in dark mode: the 0.22.0
         *  release CI (Linux, light) lacked exactly these and nothing else.
         *  Off Windows, drop the Windows-only wiring (taskbar overlay badge,
         *  per-window icons, the Ctrl+Y redo key -- each gated on
         *  Zotero.isWin); everywhere, drop the theme class `wv-ui-dark` and
         *  name the platform's Exit item (menu_fileQuitItemWin / -Unix) one
         *  way. Applied to the recording AND the expectation; a Windows run
         *  still checks the Windows-only keys. */
        wiringNormalize(rec) {
            const winOnly = /^(_wvOv|_wvPrevWinIcons|_wvWinIconName|_wvRedoKeyH)|^listen ovFollow:/;
            // The item pane's section state, there once Zotero has rendered
            // a window's Item Links / Backlinks sections -- a lazy render
            // (itemDetails asyncRender, while in view): the section menu's
            // "Reset Filters to Default" and its separator, and the window's
            // header filter. Wired on the 1.0.0-beta.1 CI's Windows runner,
            // not yet on the machine that recorded (2026-11-03); pane-scope.
            // spec.js holds both. The Cited by section's row class and sheet
            // (`wv-cb-sec`, `wv-cb-sec-style`): rendered in a reader or deck
            // window's pane on Zotero 10's full run, not on 11's (2026-11-20
            // night, dev.56; cited-by.spec.js holds the section).
            // The Feeds section's body and sheet (`wv-fd-sec`, `wv-fd-sec-style`)
            // and the long lists' filter buttons and sheet in References / Cited
            // by (`wv-lf-*`): there in a reader or deck window's pane after a full
            // run's earlier specs, not after a short targeted one (Zotero 10,
            // 2026-11-22, panelock.2: the only difference between two runs of the
            // same build). The Graphical Abstract section's (`wv-ga-sec`,
            // `wv-ga-sec-style`, feeds-graphical.ts) the same way (citations.23's
            // Zotero 10 run, 2026-11-22: the gabs merge after panelock.2's recording).
            // The items list's Open-entry icons' sheet (`wv-itemmenu-open-style`,
            // tab-split.ts _wvItemsMenuOpenIcons): there once a spec has opened
            // the item context menu (citations.27, 2026-11-22).
            // And the lines of Connections (connections.ts), with their counts: what the item pane's paper has, once it was looked
            // for (connections-section.spec.js holds them).
            const lazyPane = /^(wv-itemmenu-open-style|wv-scope-menu-(reset|sep)( x\d+)?|_wvScopeFilters:object|_wvOvSettled:boolean|wv-cb-sec(-style)?( x\d+)?|wv-fd-sec(-style)?( x\d+)?|wv-ga-sec(-style)?( x\d+)?|wv-lf-(style|filter|toggle)( x\d+)?|wv-conn-(window|nothing|show|kind|line|count|sec|note|n|ic)( x\d+)?|wv-scope-counts?( x\d+)?)$/;
            // A pin of row 1 (left-pins.ts) is `wv-lt-pin-<its bookmark's id>`, a random id per profile: the mark is
            // kept, the id is not (the default pins seeded at start, 2026-12-07 ct13g8).
            const pinId = /^wv-lt-pin-wv-[A-Za-z0-9_-]+$/;
            // What macOS never wires, the menu bar being the system's (macOS
            // CI, 2026-11-09): the main window's compact title bar
            // (_applyCompactTitleBar returns there) -- no hamburger nor its
            // File / Edit promos, no title-bar styles, no window-name tooltip;
            // the reader window's compact menubar (_wvEnsureReaderCompactMenubar
            // returns there) -- its stash, styles, icon and the reader frame's
            // no-drag rule; the note window's Zotero icon in its menubar
            // (lib/menubar.ts wvMenubarTakesNonMenus).
            // And the maximize button's right-click (max-span.ts: macOS's
            // button is the system's; no span there).
            // And since 1.3.10 (issue #96) what a reader or note window's strip
            // draws for a title bar elsewhere: the window buttons, the
            // hamburger, the note's collapsed menu bar and its Alt key.
            const noMacMain = /^(_wvCompactTitleBar:object|wv-compact-titlebar-styles|wv-early-compact-css|wv-hamburger-popup|wv-win-name-tooltip|_wvCompactMenubar:object|wv-reader-compact-menubar-styles|wv-reader-menubar-icon|wv-reader-iframe-nodrag|wv-menubar-zicon|wv-hamburger-btn|wv-window-(close|controls?|max|min)|wv-note-menubar-styles|_wvNoteAlt(Off:function|Wired:boolean))( x\d+)?$|^listen (hamburgerPromo|maxSpan|winControls):/;
            // The maximize button's right-click off Windows: max-span.ts wires
            // it only where a window may span monitors (_wvMaxSpanSupported),
            // never on Linux Wayland -- the recording's two window marks were
            // missing on Ubuntu (Zotero 10.0.8, GNOME Wayland, 2026-11-24).
            // maximize-span.spec.js checks them where they are wired.
            const spanOffWin = /^listen maxSpan:(contextmenu|rbup)( x\d+)?$/;
            // The section padlocks and header-menu entries (pane-lock.ts,
            // 1.2.1-panelock.2, citations.23): one per item-pane section, so their
            // count is the sections registered -- a companion plugin's add more --
            // not wiring: the mark is kept, its count is not. Lock at Top's entry
            // (`hmi-lock-top`, branch locktop) the same.
            const fixStr = (s) => typeof s === "string" ? s.replace(/menu_fileQuitItem(Win|Unix)/g, "menu_fileQuitItem").replace(/^(wv-panelock-(btn|pill|hmi-lock|hmi-lock-top|hmi-sep|hmi-unlock)) x\d+$/, "$1").replace(pinId, "wv-lt-pin") : s;
            const keep = (s) => typeof s !== "string"
                || !(/^wv-ui-dark( x\d+)?$/.test(s) || lazyPane.test(s) || (!Zotero.isWin && (winOnly.test(s) || spanOffWin.test(s))) || (Zotero.isMac && noMacMain.test(s)));
            const walk = (v) => {
                if (Array.isArray(v)) return v.filter(keep).map(fixStr).map(walk);
                if (v && typeof v === "object") {
                    const o = {};
                    for (const k of Object.keys(v)) {
                        const w = walk(v[k]);
                        // An empty host goes, on both sides alike: one emptied
                        // by the marks left out (macOS: #menu_FilePopup; the
                        // recording's rootClasses, wv-ui-dark alone) equals one
                        // that was empty to begin with.
                        if (Array.isArray(w) && !w.length) continue;
                        o[fixStr(k)] = w;
                    }
                    return o;
                }
                return v;
            };
            return walk(rec);
        },
        WIRING_ELEMENT_IDS: ["zotero-itemmenu", "zotero-collectionmenu", "zotero-tabs-menu-panel", "item-tree-main-default",
            "zotero-collections-tree", "tab-bar-container", "zotero-items-pane", "zotero-item-pane", "zotero-context-pane",
            "zotero-collections-pane", "zotero-tb-search", "zotero-items-toolbar", "zotero-collections-toolbar",
            "zotero-title-bar", "main-window", "zotero-layout-switcher", "menu_EditPopup", "menu_FilePopup"],
        /** The main window's snapshot taken before any spec ran (root
         *  `before` below): what init / onMainWindowLoad wired, untouched by
         *  the specs' own clicks and popups. */
        mainAtStart: null,
        /** ms the browser's storage took to open, before the first test (the root `before`). */
        storageOpenedIn: null,
        /** ms the browser's history files took to open, before the first test (the root `before`). */
        historyOpenedIn: null,
        /** The pages and files a test asked the system to open, none of which was opened (the root `before` "No run opens…").
         *  @type {Array<{by: string, what: string, test: string}>} */
        notOpened: [],

        /** Pending tests this run may legitimately have, by full title. */
        PENDING_ALLOWLIST: [
            { re: /^Weavero — the reader's annotation funnel and Undo \(known fault\) /, why: "known fault: the funnel takes undo steps away (reader-funnel-undo.spec.js); the cases pass, and hold it, once it is repaired" },
            { re: /^Weavero — (a document of a tab group moved alone leaves the group|Close N Tabs on all the tabs of the only window|Move to New Window takes all the selected tabs) \(Zotero 11\) /, why: "version: needs a Zotero with its own windows" },
            { re: /^Weavero — the preview of a figure comes once, and soon (a figure that takes longer than its wait|the last link's card goes|a figure that is ready takes|a pointer that is in the card)/, why: "version: Zotero 10 opens a preview within its hover, with nothing to hear it asked for" },
            { re: /^Weavero \u2014 the words' colour where the reader colours no letter \(Zotero 10, a scan\) /, why: "version: Zotero 10 alone has the letters laid; its reader colours none (Zotero 11 has the one case that says so, and a scan's)" },
            { re: /^Weavero — the locked section Connections fills its height /, why: "platform: a window of more than 1,200 px inside; GitHub's Mac has a screen of 768 (skipped on Zotero.isMac alone)" },
            { re: /^Weavero — plugin compat: /, why: "companion plugin not installed in this run (npm run test:compat installs it), or its strict_max_version is below this Zotero" },
            { re: /^Weavero — nothing calls a previous instance after a reload or a disable .* (after a reload|after a second reload|after a disable)/, why: "runner: no jsdebugger.sys.mjs in this Zotero, so no Debugger to watch the previous instance (zz-stale-instance-calls.spec.js says so in the log)" },
            { re: /^Weavero — split view: inside each side 4\. a note side at the floor keeps its toolbar's context-pane toggle/, why: "companion run only: Better Notes adds buttons to the note toolbar, which pushes the toggle past a 142px side (known limit, tracking registers)" },
            { re: /^Weavero — public API: a plugin that draws comments itself \(declareCommentRenderer\) /, why: "companion run only: Annotation Markdown is installed and draws the sidebar comment itself, so the suite's baseline (Weavero's own preview) is absent" },
            { re: /^Weavero — native windows \(zotero#6035\) on a real native build/, why: "version: needs a Zotero with its own windows" },
            { re: /^Weavero — a Researchers field closed by its redraw leaves no text caret on /, why: "runner: a headless run, whose window is never the active one: Gecko switches no text caret on there" },
            { re: /^Weavero — a library view's suffixed ids \(Zotero 11\) /, why: "version: needs a Zotero with library tabs and onLibraryViewLoad (11.0-beta.7+)" },
            { re: /^Weavero — hidden collections in every library tab \(Zotero 11\) /, why: "version: needs a Zotero with library tabs and onLibraryViewLoad (11.0-beta.7+)" },
            { re: /^Weavero — with no session current, a change of session loses nothing (several library tabs and no document|a further window with library tabs only) \(Zotero 11\) /, why: "version: one library tab before Zotero 11, and no such window" },
            { re: /^Weavero — a saved window opens its own documents, or says they are not found (a first document that has a window of its own|every document has a window of its own|Zotero refuses the document)/, why: "version: Zotero 10 only (Zotero 11 opens a saved window as its own)" },
            { re: /^Weavero — a list in a library tab behind another keeps its own paper selected \(Zotero 11\) /, why: "version: needs a Zotero with library tabs" },
            { re: /^Weavero — the detailed item count in every library tab \(Zotero 11\) /, why: "version: needs a Zotero with library tabs" },
            { re: /^Weavero — Collapse returns to the quick search in every library tab /, why: "version: needs a Zotero with library tabs" },
            { re: /^Weavero — a new collection is selected in the window used last two windows, neither with the focus/, why: "version: Zotero 11 alone selects in the window used last (zotero c5b271dd05)" },
            { re: /^Weavero — items dropped on the tab bar (an annotation: Zotero 11|held over a tab in the back)/, why: "version: Zotero 11's own drop on the tab bar (Zotero_Tabs._onOpenDrop)" },
            { re: /^Weavero — Ctrl\+Shift\+T: the last closed comes back first (a group, then a main window|a reader window's own closed tabs)/, why: "version: Zotero 11 alone keeps closed windows; its windows are no reader windows (Zotero 10)" },
            { re: /^Weavero — a closed tab group comes back once (a reader window closed with a group of two tabs|a reader window's group opened in a new window|a group with two tabs of one document moved to a reader window)/, why: "version: Zotero 10's reader windows (Zotero 11 has none, and moves the tabs themselves)" },
            { re: /^Weavero — a tab dropped in a reader window's list of tabs \(Zotero 10\) /, why: "version: Zotero 10's reader windows (Zotero 11 has none)" },
            { re: /^Weavero — a document moved to a window that has it already \(Zotero 10\) /, why: "version: Zotero 11 moves the tab itself" },
            { re: /^Weavero — new main window: one spawn sequence documents opened as soon as the window is back stay open/, why: "version: Zotero 11 opens its windows itself, each with its own tabs" },
            { re: /^Weavero — a split or a locked tab after a restart, among tabs that show the same (three library tabs|the second library tab)/, why: "version: needs a Zotero with library tabs" },
            { re: /^Weavero — a closed tab group comes back once a library tab in the group/, why: "version: needs a Zotero with library tabs" },
            { re: /^Weavero — what Zotero does itself, Weavero leaves to it the forwarders of ZoteroPane/, why: "version: Zotero 11's ZoteroPane forwards to its library views" },
            { re: /^Weavero — note editor under Zotero 11's CSP the page carries Zotero's CSP/, why: "version: the note editor page has a CSP from Zotero 10.0.10 and 11.0-beta.8 only (note-editor 2a79d175, a17b7c5)" },
            { re: /^Weavero — Recently Closed \(list, View menu, List All Tabs section\) (Zotero 11: |nothing is recorded while quitting|a disable gives Zotero\.Session)/, why: "version: Zotero.Session.addClosedWindow is Zotero 11's (Zotero 9/10 record through the managed main window and the closed stack)" },
            { re: /^Weavero — People tab in Zotero's session on a Zotero with its own windows/, why: "version: Zotero.Session.addClosedWindow and the window-lifetime hooks are Zotero 11's" },
            { re: /^Weavero — the Researchers tab at a start on a Zotero with its own windows/, why: "version: needs a Zotero with its own windows (Zotero.Session.getPendingPaneStates)" },
            { re: /^Weavero — the Researchers tab at a start Zotero 9 and 10: the guard is waited for/, why: "version: Zotero 9/10 only (a Zotero with its own windows does not wait for the guard)" },
            { re: /^Weavero — a bookmark's hover card does not outlive a reload /, why: "version: needs windowUtils.sendMouseEvent, a pointer the pres shell keeps (Zotero 10); Zotero 11 has only the native one, which moves the real cursor; platform: on macOS its synthetic move opened no card (1.3.0 release CI), skipped there until 1.3.1 (the maintainer's macOS list, M11)" },
            { re: /^Weavero — one area per in-text citation \(WV-TEMP-CITEZONES\) in a reader/, why: "version: Zotero 10 has no structure-data citations (no PDFDocumentData), the fix installs nothing there" },
            { re: /^Weavero — the words of a link preview act as on the page (Zotero's drawing gets|a page still being read holds no picture|a view wired before its first page|closed while the page|a page made known too late|destroy gives)/, why: "version: Zotero 10's pdf.js colours no letters and its pages are not made known, so nothing is wrapped there" },
            { re: /^Weavero — the citations and references Zotero misses \(citefind\) /, why: "version: Zotero 10 has no structure data (no _documentData), so Weavero adds nothing there (cite-find.spec.js before())" },
            { re: /^Weavero — a citation in a figure's caption \(capcite369\) /, why: "version: Zotero 10 links these from its structure data itself (no _documentData), so Weavero adds nothing there (cite-caption.spec.js before())" },
            { re: /^Weavero — no citation link shown, then taken away \(noflash360\) (?!8\.)/, why: "version: Zotero 10 has no page data (no _documentData) and none of these links; case 8 says that nothing is put on its view (cite-noflash.spec.js)" },
            { re: /^Weavero — figures, tables and equations in Reading Mode, and where a click on their words lands a click on an equation's words/, why: "version: Zotero 10 makes no link on such words, and has nothing a plugin could add one to (outline-links.ts)" },
            { re: /^Weavero — the sections the text names: marks, words, links, and the counts of the Outline tab the words are a link to the heading on Zotero 11/, why: "version: Zotero 10 makes no link on such words, and has nothing a plugin could add one to (outline-links.ts)" },
            { re: /^Weavero — upstream fixes WV-TEMP-134893b: .* torn down, B stays blank/, why: "version: Zotero 10's feed-abstract browser is in process, and taking it out mid-load ends its load -- nothing jams there (10.0.8, no add-on, 2026-11-24), so the stand-in installs nothing and there is nothing to trip" },
            { re: /^Weavero — upstream fixes WV-TEMP-INTROCRASH: /, why: "version: a Zotero 10 crash (Zotero 11's windows are its own, the stand-in installs nothing there); or precondition: the intro shows only for an empty My Library with no groups" },
            { re: /^Weavero — Advanced Search in New Window on a Zotero with its own windows real windows/, why: "version: needs a Zotero with its own windows" },
            { re: /^Weavero — a window keeps its colour \(zotero#6035\) on a real native build/, why: "version: needs a Zotero with its own windows" },
            { re: /^Weavero — each window keeps its own pane widths on a real native build/, why: "version: needs a Zotero with its own windows" },
            { re: /^Weavero — the first window's place comes back without a store entry the restart puts it back/, why: "version: Weavero's own restart, an older Zotero (Zotero restores each of its own windows)" },
            { re: /^Weavero — the saved windows move to Zotero's own \(zotero#6035\) on a real native build/, why: "version: needs a Zotero with its own windows" },
            { re: /^Weavero — saved windows and group moves on Zotero's windows \(zotero#6035\) on a real native build/, why: "version: needs a Zotero with its own windows" },
            { re: /^Weavero — named sessions on Zotero's windows \(zotero#6035\)/, why: "version: needs a Zotero with its own windows" },
            { re: /^Weavero — the filter in every library tab \(zotero#6035\)/, why: "version: needs a Zotero with its own windows" },
            { re: /^Weavero — the filter pane turned off: no filter acts on the list until it is on again Zotero 11: /, why: "version: needs a Zotero with library tabs" },
            { re: /^Weavero — the quick search's row kinds count only while a search is typed \(G-20261220-13\) Zotero 11: /, why: "version: needs a Zotero with library tabs" },
            { re: /^Weavero — a disable gives back the lists that are not on screen Zotero 11: /, why: "version: needs a Zotero with library tabs" },
            { re: /^Weavero — a library tab keeps the collections of its filter while a tab of another library is visited /, why: "version: needs a Zotero with library tabs" },
            { re: /^Weavero — a closed reader or window is not kept alive notes opened in windows of their own/, why: "version: needs a Zotero with its own windows (elsewhere a note window is no main window)" },
            { re: /^Weavero — Esc cancels the drag of a tab let go over the page, the tab is torn off/, why: "version: Zotero 9/10 only (a Zotero with its own windows tears a tab off itself)" },
            { re: /^Weavero — the place of a drop on the tab bar an item of the library (between C and D|on the pinned icons)/, why: "version: Zotero 9/10 only (Zotero 11 takes a drop outside a tab group itself)" },
            { re: /^Weavero — the place of a drop on the tab bar several tabs of a reader window /, why: "version: Zotero 9/10 reader windows (on a Zotero with its own windows a reader window is a main window)" },
            { re: /^Weavero — the place of a drop on the tab bar a tab of another window, on the pinned icons /, why: "version: Zotero 9/10 only (a Zotero with its own windows pins tabs and moves them between windows itself)" },
            { re: /^Weavero — a tab moved between main windows leaves no item pane behind /, why: "version: Zotero 9/10's no-reload move (on a Zotero with its own windows the move is Zotero's moveToWindow)" },
            { re: /^Weavero — several items open in one new window tabs moved to a new reader window: one alone/, why: "version: Zotero 9/10 reader windows (on a Zotero with its own windows the tabs go to a main window, moved by Zotero)" },
            { re: /^Weavero — bookmarks and outlines: an edit that is not saved says so, an odd file is copied aside .* no memory left to parse it at start: /, why: "version: Zotero 9/10 only (Zotero 11 freezes JSON in a plugin's sandbox, so its parse cannot be made to fail from a test; test/unit/store-corrupt.unit.ts covers both)" },
            { re: /^Weavero — a closed reader or window is not kept alive (reader windows closed the way Weavero closes them|a reader window closed, then .* before its unload)/, why: "version: Zotero 9/10 reader windows (on a Zotero with its own windows a reader window is a main window)" },
            { re: /^Weavero — the filter's apply state per window and per view two library tabs in one window /, why: "version: needs a Zotero with its own windows (library tabs)" },
            { re: /^Weavero — a row of the items list is looked up in its own list two library tabs of one window: /, why: "version: needs a Zotero with its own windows (library tabs)" },
            { re: /^Weavero — the Group Libraries line folds Zotero 11: a further library tab/, why: "version: needs a Zotero with its own windows (library tabs)" },
            { re: /^Weavero — the collections column's Feeds tab \(TRIAL\) Zotero 11: two library views /, why: "version: needs a Zotero with its own windows (library tabs; per library tab, 1.3.0-lefttabs.5)" },
            { re: /^Weavero — Feeds: relevance, sorting, Why relevant, in-library mark the same in a second library tab, whose list has an id with a suffix$/, why: "version: needs a Zotero with its own windows (library tabs)" },
            { re: /^Weavero — the Bookmarks pane in the collections column two library views of one window keep their own tab/, why: "version: needs a Zotero with its own windows (library tabs; per library tab, 1.3.0-lefttabs.5)" },
            { re: /^Weavero — a library tab is a tab like any other on a Zotero with its own windows /, why: "version: needs a Zotero with its own windows (an older Zotero's library tab is fixed first), without Zotero's own Pin Tab (there: library-tab-zotero-pin.spec.js)" },
            { re: /^Weavero — My Library pinned by Zotero's own Pin Tab /, why: "version: needs Zotero's own Pin Tab for library tabs (Zotero_Tabs.setPinned, zotero 49b48f5d08, the beta after 11.0-beta.4)" },
            { re: /^Weavero — any tab pinned by Zotero's own Pin Tab /, why: "version: needs Zotero to pin any tab (zotero b08cc35a50, the beta after 11.0-beta.4)" },
            { re: /^Weavero — Move to Session a Weavero-pinned tab stays on Zotero 9\/10/, why: "version: Zotero pins the tab itself there (t.pinned); the pinned-tab test covers it" },
            { re: /^Weavero — a session switch keeps every tab of the session it leaves on a Zotero whose extra windows Weavero opens/, why: "version: Zotero 9/10's extra windows (Zotero 11 opens a session's windows itself and the switch waits for them)" },
            { re: /^Weavero — a session switch keeps every tab of the session it leaves Zotero 11: /, why: "version: needs a Zotero with its own windows (Zotero.Session.getPendingPaneStates)" },
            { re: /^Weavero — Move to Session on a Zotero with its own windows /, why: "version: needs a Zotero with its own windows (a Zotero 9/10 main window always keeps its library tab)" },
            { re: /^Weavero — context-menu handlers ignore bubbled submenu events Move Tab > Move to Session a reader window's tab menu is not rebuilt/, why: "version: Zotero 9/10 reader windows (on a Zotero with its own windows a reader window is a main window)" },
            { re: /^Weavero — Move to Session from a reader window \(Zotero 9\/10\) /, why: "version: Zotero 9/10 reader windows (on a Zotero with its own windows a reader window is a main window)" },
            { re: /^Weavero — Show Tab Name acts on one library tab \(zotero#6035\) /, why: "version: needs a Zotero with its own windows (an older Zotero's one library tab is fixed, never pinned: the next entry's suite runs there)" },
            { re: /^Weavero — Show Tab Name on an older Zotero's fixed library tab /, why: "version: Zotero 9/10 only (on a Zotero with its own windows a library tab pins like any tab: the previous entry's suite)" },
            { re: /^Weavero — People tab: one per window, split view, kept by Weavero pinned by Zotero: a reload brings it back pinned/, why: "version: needs Zotero to pin tabs itself (Zotero_Tabs.setPinned, zotero b08cc35a50, the beta after 11.0-beta.4)" },
            { re: /^Weavero — tab-order stabilizer backs off from a reorder storm /, why: "version: its scenario is a Weavero pin among unpinned tabs; where Zotero pins any tab (b08cc35a50) Zotero orders the pins (runs on beta.4 and Zotero 10)" },
            { re: /^Weavero — pinned tabs reorder by drag and every drag settles (a stale group stamp|a drag that ends without a drop|a collapsed group hides its pinned first member|a pin dropped right after a group's chip)/, why: "version: a pin inside a tab group is Weavero's own; where Zotero pins any tab (b08cc35a50) joining a group unpins (zotero-pin-any-tab.spec.js)" },
            { re: /^Weavero — a pin dragged past the only normal tab takes a tab's width /, why: "version: its pin is Weavero's mirror; where Zotero pins any tab (b08cc35a50) the pin is Zotero's own tab (runs on beta.4 and Zotero 10)" },
            { re: /^Weavero — split view: two tabs side by side a pinned My Library may be a side/, why: "version: needs a Zotero with its own windows (an older Zotero's library tab is fixed, never pinned)" },
            { re: /^Weavero — split view in the tab strip (7\. a pinned tab that becomes a side|7\. a split not re-formed after a restart|16\. MJT's case)/, why: "version: needs a Zotero with its own windows (an older Zotero's library tab is fixed, never pinned)" },
            { re: /^Weavero — split view in the tab strip 7\. Zotero's own pin/, why: "version: needs Zotero to pin tabs itself (Zotero_Tabs.setPinned, zotero b08cc35a50, the beta after 11.0-beta.4)" },
            { re: /^Weavero — split view: inside each side 9b\. two library sides/, why: "version: needs a Zotero with its own windows (an older Zotero has one library tab)" },
            { re: /^Weavero — split view: inside each side 15\. two library sides/, why: "version: needs a Zotero with its own windows (an older Zotero has one library tab)" },
            { re: /^Weavero — split view: a tab locked on one side a Zotero with its own windows/, why: "version: needs a Zotero with its own windows (an older Zotero has one library tab and one window of tabs)" },
            { re: /^Weavero — a tab moved between main windows leaves no item pane behind a reader moved to another window holds the focus there/, why: "CI only, macOS and Ubuntu with Zotero 10: needs a target window that comes to the front (the next entries' reason)" },
            { re: /^Weavero — a tab moved between main windows leaves no item pane behind several readers moved together/, why: "CI only, macOS and Ubuntu with Zotero 10: needs a target window that comes to the front (the next entry's reason)" },
            { re: /^Weavero — a tab moved between main windows leaves no item pane behind a reader tab moved to a second window and back/, why: "CI only, macOS and Ubuntu with Zotero 10: the case needs a target window that comes to the front, and GitHub's runners never brought one forward (the move never landed within 20 s, 1.2.0 gate, two runs each -- reproduced locally by a target whose focus() does nothing); the next case of the spec, a target that never comes to the front, runs everywhere" },
            { re: /^Weavero — split view: a tab locked on one side the note beside a locked PDF that is selected/, why: "screen: needs each side at least Zotero's 930px wide (the spec asks a 1920px window); a smaller screen (CI's runners, a monitor at 125%) stacks the sides, and a stacked side's sidenav draws no toggle-pane button (measured 2026-11-19: 1500px window, 735px stacked cards, the button 0px wide)" },
            { re: /^Weavero — a link preview tints the whole reference entry a destination that holds the link itself: the PDF's own link on that spot previewed \(WV-TEMP-134821\)/, why: "version: Zotero 11's text matcher sends a link to its own paragraph (#65); Zotero 10 previewed it right and the stand-in finds no PDF link there; 11.0-beta.11 desktop scans like Zotero 10 (reader 3fd95ec2) and drops the PDF's link under its own card, skipped only when that link is gone" },
            { re: /^Weavero — References from the full text \(a PDF never opened\) the PDF opened: Zotero writes its structure cache/, why: "version: needs Zotero's structure data (Zotero.SDT, 10.0.8 and 11); an older Zotero writes no structure cache" },
            { re: /^Weavero — References from the full text \(a PDF never opened\) the PDF opened, then its tab closed/, why: "version: needs Zotero's structure data (Zotero.SDT)" },
            { re: /^Weavero — upstream fixes the Advanced Search opened from a quick search on Feeds can be collapsed /, why: "version: Zotero 9 has no Advanced Search in the items pane (10.0.8 and 11 run it)" },
            { re: /^Weavero — the Advanced Search in a feed view offers the conditions a feed item can match /, why: "version: Zotero 9 has no Advanced Search in the items pane (10.0.8 and 11 run it)" },
            { re: /^Weavero — l10n fit audit: /, why: "an audit run on purpose: test/l10n-fit.spec.js runs when WV_TEST_ENTRIES names it or WV_L10N_FIT is set (it records findings per UI language, it does not judge them)" },
            { re: /^Weavero — test harness under load /, why: "a guard run on purpose: test/zz-load-guard.spec.js stalls Zotero's main thread for seconds at a time, so it runs only when WV_TEST_ENTRIES names it or WV_TEST_LOAD_GUARD is set" },
            // Nested suites: a full title starts with the OUTER describe's.
            { re: /^Weavero — context-menu handlers ignore bubbled submenu events /, why: "popups do not open in this runner window, or no bookmarkable row is selected" },
            { re: /^Weavero — items-list header contributes no intrinsic width its max-content width/, why: "the desktop keeps the runner's window hidden (measured on CI)" },
            { re: /^Weavero — column picker on macOS .* is not installed off macOS$/, why: "platform: the case is for non-macOS and the run is on macOS" },
            { re: /^Weavero — WV-TEMP-134569 \/ 113626: .* no pin: a closed popup of a section \(Zotero's author menu, right-clicked once\) /, why: "platform: macOS shows Zotero's author menu, a context menu, as a native NSMenu (#48), which Gecko does not lay out (a guess: no nsXULPopupManager in the local Firefox mirror), so it keeps no closed box to take -- skipped only on macOS when the menu does not open or keeps no box (pin-anchor.spec.js, 2026-11-28)" },
            { re: /^Weavero -- Plugins Manager title bar is one row on every platform /, why: "platform: macOS, or a display that refuses to maximize" },
            { re: /^Weavero — macOS keeps its own title bar on reader and note windows \(#96\) off macOS/, why: "platform: macOS never gets the drawn title bar the others compare with; what macOS shows is checked there (mac-window-titlebar.spec.js)" },
            { re: / \(Windows\)$/, why: "platform: Windows only" },
            { re: /^Weavero — the picture of the place a reference is cited at a list opened from a menu: the picture is clear of the menu/, why: "platform: macOS draws the right-click menu itself, no picture beside it" },
            { re: /^Weavero — backups of Weavero's own data (a staged restore that cannot be read at the start does not run later|state\.json that cannot be read now is not written over|a staged restore whose file cannot be removed nor read, at the start)/, why: "platform: the file is made unreadable by its permissions, which Windows does not take away from its owner" },
            // Unlisted until macOS CI got past its crash (2026-11-09).
            { re: /^Weavero — File \/ Edit menubar entries for the window commands (opened from the hamburger|the menubar keeps Settings, Plugins and Exit|the hamburger's New Reader Window shows only)/, why: "platform: macOS has no hamburger (_applyCompactTitleBar skips it; the menu bar is the system's)" },
            { re: /^Weavero — the hamburger's New Tab does what Ctrl\+T does/, why: "platform: macOS has no hamburger (_applyCompactTitleBar skips it; the menu bar is the system's)" },
            { re: /^Weavero — tab-level undo choice a NEW main window gets the Edit hook/, why: "platform: Windows only, multi-main on" },
            { re: /^Weavero — window identity, lone window/, why: "needs the lone-window case" },
            { re: /^Weavero — menus take their words from weavero\.ftl the menubar's File and Edit entries$/, why: "platform: macOS, the menu bar is the system's and does not open from script" },
            { re: /^Weavero — the icons of its page tabs, their lower half amber in a system's forced colors/, why: "platform: macOS, the forced colors Gecko names there are see-through, no contrast to measure (tab-icons-half.spec.js)" },
            { re: /^Weavero — its pages in Zotero's File menu: icons, lines, one column every label starts in one column while the three show$/, why: "platform: macOS, the menu bar is the system's, without boxes to measure (file-menu-pages.spec.js)" },
            { re: /^Weavero — a bookmark's right-click menu: New Folder beside it, labels in one column (in a menu with icons, every entry's label starts in one column|an entry without an icon draws nothing in the icon's room)/, why: "platform: macOS draws no menu icons, and its context menus are its own, without boxes to measure (bookmark-menu-guifix.spec.js)" },
            { re: /^Weavero — a dead reader in Zotero's list Alt while a reader's filter popup is open /, why: "platform: macOS keeps its menu bar in view, Alt shows nothing (reader-dead-in-list.spec.js)" },
            { re: /^Weavero — no empty squares for linked PDFs and Zotero's collection menu the menu drawn: /, why: "platform: macOS draws the collection menu itself, without icons, and it has no boxes to measure (menu-linked-icons.spec.js; the case before it holds the rules there)" },
            { re: /^Weavero — menus and lists from the keyboard, with real keys Watch for Citations: /, why: "platform: macOS shows the item menu as its own: a key made by a test goes to Gecko's menus only, and the entries have no box (popups-real-keys.spec.js)" },
            { re: /^Weavero — split view: two tabs side by side 17\. every split entry has an icon/, why: "platform: macOS menus carry no icons" },
            // Maximize across monitors (maximize-span.spec.js, 2026-11-11).
            { re: /^Weavero — maximize across monitors .*\(needs two monitors side by side\)$/, why: "runner: one monitor, or none side by side, or a platform where a window cannot span (macOS, Wayland)" },
            { re: /^Weavero — maximize across monitors (a right-click on the maximize button|while spanned the button shows)/, why: "platform: macOS has no maximize button in the page (the system's own), or the runner's window is not in its normal state" },
            { re: /^Weavero — maximize across monitors a double-click on the title bar/, why: "runner: the window is not in its normal state" },
            { re: /^Weavero — maximize across monitors a reader window's own maximize button/, why: "version: Weavero's own reader-window buttons are Zotero 9/10's (on a Zotero with its own windows a reader window is a main window); platform: not macOS" },
            { re: /^Weavero — maximize across monitors a Zotero with its own windows: the span rides/, why: "version: needs a Zotero with its own windows (zotero#6035)" },
            { re: /^Weavero — maximize across monitors Zotero 9\/10: the window store keeps/, why: "version: Weavero's own restart, an older Zotero (Zotero restores each of its own windows; the span rides the window's state there)" },
            { re: /^Weavero — View → Layout follows the tab .*note tab/, why: "version: note tabs (note-in-tab) need a Zotero that loads 'note' tabs" },
            { re: /^Weavero — the tab tooltip shows the item type's icon in front of the title a note tab/, why: "version: note tabs (note-in-tab) need a Zotero that loads 'note' tabs" },
            // Unlisted until the 1.0.0-beta.1 CI, the first Ubuntu run of
            // these specs (2026-11-03).
            { re: /^Weavero — the background-restore focus guard ends /, why: "platform: the guard is WINNT-gated (bg-restore-guard.spec.js before)" },
            { re: /^Weavero — the background-restore focus guard, off Windows never starts/, why: "platform: on Windows the guard runs, the describe after it covers that (bg-restore-guard.spec.js)" },
            { re: /^Weavero — disabling Weavero from the Plugins Manager while the list holds focus/, why: "runner: the pointer rests over the manager's list (Ubuntu's xvfb), which holds the page changes by itself" },
            { re: /^Weavero — the progress window has real minimize and maximize buttons its own Minimize button minimizes it to the taskbar/, why: "runner: no window manager to minimize a window (GitHub's Ubuntu xvfb): a direct window.minimize() leaves it in its normal state too (progress-window.spec.js, 1.3.0-beta.1 CI, 2026-11-28)" },
            { re: /^Weavero — a drop highlight left by a lost drag clears \(WV-TEMP-133039\) replay of the recorded drags: .* the (drag ring records the session|ring notes Zotero's late dragleave)/, why: "version: Zotero 10.0.6 has no itemsView._setDropRow, nothing to record (local Zotero 10 run, 2026-11-03)" },
            // macOS only, 1.3.0 (the macOS release CI of 1.3.0-beta.4, 2026-12-08; the maintainer's decision: these
            // are skipped on macOS in 1.3.0 and fixed in 1.3.1, each named by its entry of his macOS list). Each spec
            // skips on Zotero.isMac alone: elsewhere they run, so these entries match nothing there.
            { re: /^Weavero — Citing my work: the diff at the end of Cited by's pass 2,000 citers: in slices under Cited by's budget$/, why: "platform: macOS until 1.3.1 (M1): the longest slice 17 ms against 8 + 7 in every attempt, with no machine lag" },
            { re: /^Weavero — the left pane's header: row 1 the bar \(toggle, Home, tabs\), row 2 Zotero's toolbar with the tab's tools (every tab: the switch at row 1's end|row 1: the toggle, Home when shown|a library tab after the window's first: the two rows)/, why: "platform: macOS until 1.3.1 (M2-M4): row 2's tools 2 px over each other and past the toolbar's end (Weavero's 28-px tool buttons beside Zotero's 25-px macOS ones)" },
            { re: /^Weavero — the Bookmarks pane in the collections column (tools: the dropdown's, same icons and tooltips|tool icons at native size|tools: one magnifier and one funnel|a chip on with the search row closed)/, why: "platform: macOS until 1.3.1 (M5-M8): the same row-2 tool geometry (the funnel's box 28x25, 2 px over the magnifier)" },
            { re: /^Weavero — the collections column's tabs \(Collections, Bookmarks\) the magnifier never moves/, why: "platform: macOS until 1.3.1 (M9): the bookmarks' magnifier 4 px off Zotero's, the same row-2 tool geometry" },
            { re: /^Weavero — references: the menu opens the cited item's attachments and notes "Show N More" clicked with the mouse, /, why: "platform: on macOS the highlight stays when the entry goes from under the resting pointer, so what these two cases repair does not come (GitHub, 2026-12-28)" },
            { re: /^Weavero — the left pane's row 1 \(layout D\): the Bookmarks Toolbar, its default and user pins Restore Default Bookmarks is greyed out while every default is on row 1/, why: "platform: macOS until 1.3.1 (M10): the entry stayed greyed after a default was removed -- possibly a real macOS bug, under study" },
            // macOS, 1.3.5 (test.yml on 4348c1e9, macOS release 2/2 and beta 2/3, 2026-12-15): the spec skips on
            // Zotero.isMac alone, so this entry matches nothing elsewhere.
            { re: /^Weavero — no empty squares for linked PDFs and Zotero's collection menu Zotero's collection menu: the stand-in sheet gives Open in New Tab \/ Window their icons/, why: "platform: macOS hides these menus' icons (Zotero's macOS-hide-menu-icons), so there is no empty square to fix (menu-linked-icons.spec.js)" },
            // macOS, 1.4.0 (GitHub, macOS with Zotero 10, 2027-01-01): both specs skip on Zotero.isMac alone, so these match nothing elsewhere.
            { re: /^Weavero — with a filter on, Page Down, Page Up, End and Home stay in the list shown (Page Down|Page Up|Shift and Page Down), a (short|long) list$/, why: "platform: on macOS Page Down and Page Up scroll the list and select nothing (Zotero's virtualized-table.jsx; filter-page-down.spec.js)" },
            { re: /^Weavero — with a filter on, a key pressed around a search goes by the rows on the screen Page (Up|Down) (while a search is looked up|just after a search|with no search)$/, why: "platform: on macOS Page Down and Page Up scroll the list and select nothing (Zotero's virtualized-table.jsx; filter-key-shown.spec.js)" },
            // Every system: a precondition of the screen, not of the platform.
            { re: /^Weavero — upstream fixes WV-TEMP-133075: the item pane keeps its place after an Info edit torn down, the pane jumps/, why: "precondition: the window could not be made short enough to put ISBN at the item pane's bottom edge (macOS release CI's 1024-px screen, 1.3.0), so Zotero's jump has nothing to show; the spec logs the measured edge" },
        ],
    };
    /** Weavero's filter tiles (constants.ts .wv-scope-count) of `win` in forced colors, light and dark: `rest`, `on` (shown
     *  alone) and `out` (hidden) give the three; `shot`, when given, a picture before the colors go back. */
    wvT.forcedTiles = async (win, { rest, on, out, shot }) => {
        const DARK = "ui.systemUsesDarkTheme", top = win.browsingContext.top, media = (m) => win.matchMedia(m).matches, cs = (e) => win.getComputedStyle(e);
        const lum = (c) => { const [r, g, b] = c.match(/[\d.]+/g).map((x) => { const v = Number(x) / 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
        const apart = (a, b) => { const [x, y] = [lum(a), lum(b)]; return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
        try {
            top.forcedColorsOverride = "active";
            for (const dark of [0, 1]) {
                Services.prefs.setIntPref(DARK, dark);
                const what = "forced colors, " + (dark ? "dark" : "light") + ": ";
                assert.isOk(await wvT.waitFor(() => (media("(forced-colors)") && media("(prefers-color-scheme: dark)") === !!dark ? true : null), 3000, 40), what + "in this window");
                const [r, s, o] = [rest(), on(), out()].map(cs), clear = (c) => /^(transparent|rgba\(.*, 0\))$/.test(c);
                assert.isFalse(clear(r.borderTopColor), what + "an edge at rest");
                assert.isFalse(clear(s.backgroundColor), what + "chosen: a ground of its own");
                assert.notStrictEqual(s.backgroundColor, r.backgroundColor, what + "chosen: not as at rest");
                // macOS has no such setting of its own, and the colors Gecko names there are see-through: no contrast to measure from them.
                if (!Zotero.isMac) for (const e of [on(), ...on().children]) assert.isAtLeast(apart(cs(e).color, s.backgroundColor), 4.5, what + "chosen: readable, " + e.className + " " + cs(e).color + " on " + s.backgroundColor);
                assert.match(o.backgroundImage, /gradient/, what + "left out: crossed out");
                assert.strictEqual(o.borderTopStyle, "dashed", what + "left out: its edge");
                if (!Zotero.isMac) assert.isAtLeast(apart(o.color, o.backgroundColor), 4.5, what + "left out: readable");
            }
            if (shot) await shot();
        }
        finally { top.forcedColorsOverride = "none"; Services.prefs.clearUserPref(DARK); }
    };
    globalThis.wvT = wvT;

    // ---- the system's key store: never the real one (keystore141, 2026-12-24) ----
    // Weavero keeps the user's service keys with Zotero.OSKeyStore, and that is the keyring of whoever runs the suite (on
    // Linux it may ask for its password, and it would keep the suite's made-up keys). So for the whole run Zotero's object
    // stands behind one that never leaves this page: its `encrypt`, `decrypt` and question are the suite's, the rest is
    // Zotero's (`wvT.keyStore.real`). WV_TEST_REAL_KEYSTORE=1 leaves Zotero's: only in a session of its own (its own D-Bus,
    // keyring files and password).
    const ks = {
        real: /** @type {any} */ (Zotero).OSKeyStore,
        /** "ok"; "refuses": the store does not work; "slow": answers when `free()` is called; "other": gives back another
         *  text than the one it was given. @type {string} */
        mode: "ok",
        /** Whose store it is: a text sealed on another computer does not open. */
        pc: "pc1",
        /** Zotero's question "Save Unencrypted?": what the user answers, and how often it was asked. */
        yes: false, asked: 0,
        /** What was asked of the store: "encrypt" / "decrypt". @type {string[]} */
        calls: [],
        /** @type {Array<() => void>} */
        held: [],
        free() { for (const f of ks.held.splice(0)) f(); },
        reset() { ks.mode = "ok"; ks.pc = "pc1"; ks.yes = false; ks.asked = 0; ks.calls.length = 0; ks.free(); },
        /** A key as this store seals it: the key itself is not readable in it. */
        seal: (text, pc = ks.pc) => "oskv1:" + btoa(pc + "|" + [...String(text)].reverse().join("")),
    };
    const ksWait = async (what) => {
        ks.calls.push(what);
        if (ks.mode === "slow") await new Promise((r) => { ks.held.push(() => r(undefined)); });
    };
    const ksError = (id) => new (/** @type {any} */ (Zotero).Error)(Zotero.getString(id), 0, { keyStoreError: new Error("wv-test") });
    if (ks.real && !Services.env.exists("WV_TEST_REAL_KEYSTORE")) {
        /** @type {any} */ (Zotero).OSKeyStore = Object.assign(Object.create(ks.real), {
            async encrypt(text) {
                await ksWait("encrypt");
                if (ks.mode === "refuses") throw ksError("os-keystore-save-failed");
                return ks.seal(text);
            },
            async decrypt(value) {
                if (!String(value).startsWith("oskv1:")) return value;
                await ksWait("decrypt");
                if (ks.mode === "refuses") throw ksError("os-keystore-read-failed");
                let pc = "", text = "";
                try { [pc, text] = atob(String(value).slice(6)).split("|"); } catch (e) {}
                if (pc !== ks.pc) throw ksError("os-keystore-read-unrecoverable");
                return ks.mode === "other" ? "another-text" : [...text].reverse().join("");
            },
            confirmUnencryptedFallback() { ks.asked++; return ks.yes; },
        });
    }
    /** @type {any} */ (wvT).keyStore = ks;
    /** The key of `service` ("openalex", "s2") is `value`, as a build before the key store kept it (a text, moved to the store
     *  at its first use); "" is no key at all. Reading it back: `_wvKeyText(service)`. */
    /** @type {any} */ (wvT).key = (service, value) => {
        void wvT.plugin()._wvKeyPut(service, "");
        if (value) Zotero.Prefs.set(wvT.lib().WV_KEY_SERVICES[service].clear, value);
    };

    // ---- the run's own hygiene and discipline ------------------------------

    // Quit trace. The runner's Zotero has QUIT mid-run in the tear-off spec
    // (no crash dump, no summary line, 2026-10-13: six times, while the user
    // was active at the machine; thirteen clean runs in between). Record
    // every quit request (with its JS stack) and every window close,
    // synchronously, to <temp>/wv-test-quit-trace.txt -- observers only: a
    // probe that wrapped window.close() changed the timing and the quit
    // stopped happening.
    let traceWrite = (_line) => {};
    try {
        const tracePath = PathUtils.join(PathUtils.tempDir, "wv-test-quit-trace.txt");
        const write = (line) => {
            try {
                const f = Components.classes["@mozilla.org/file/local;1"].createInstance(Components.interfaces.nsIFile);
                f.initWithPath(tracePath);
                const os = Components.classes["@mozilla.org/network/file-output-stream;1"].createInstance(Components.interfaces.nsIFileOutputStream);
                os.init(f, 0x02 | 0x08 | 0x10, 0o644, 0);   // write | create | append
                const s = new Date().toISOString() + " " + line + "\n";
                os.write(s, s.length);
                os.close();
            } catch (e) {}
        };
        const stack = () => { try { return String(new Error().stack).split("\n").slice(1, 14).join(" | "); } catch (e) { return "?"; } };
        traceWrite = write;
        write("RUN START");
        for (const t of ["quit-application-requested", "quit-application-granted", "last-window-closing"]) {
            Services.obs.addObserver({ observe: (_s, topic, data) => write("OBS " + topic + " data=" + data + " :: " + stack()) }, t);
        }
        Services.ww.registerNotification({
            observe: (subject, topic) => {
                const w = /** @type {any} */ (subject);
                if (topic === "domwindowopened") {
                    // Its address is known once it has loaded.
                    try { w.addEventListener("load", () => { try { write("OPENED " + (w.document.documentElement.getAttribute("windowtype") || "") + " " + String(w.location.href).slice(0, 60) + " " + String(w.document.title).slice(0, 80)); } catch (e) {} }, { once: true }); } catch (e) {}
                    return;
                }
                if (topic !== "domwindowclosed") return;
                let d = "?";
                try { d = (w.document.documentElement.getAttribute("windowtype") || "") + " " + String(w.location && w.location.href).slice(0, 60); } catch (e) {}
                write("CLOSED " + d);
                // The process's memory then: the CI runners' Zotero ended with
                // no quit at all, at a window's close (2026-11-03, macOS every
                // run, Windows twice) -- a crash, or the system killing it.
                try {
                    ChromeUtils.requestProcInfo().then((i) => {
                        const kids = (i.children || []).reduce((n, c) => n + (c.memory || 0), 0);
                        write("MEM parent " + Math.round((i.memory || 0) / 1048576) + " MB, " + (i.children || []).length + " children " + Math.round(kids / 1048576) + " MB, main windows " + Zotero.getMainWindows().length);
                    }, () => {});
                } catch (e) {}
            },
        });
    } catch (e) {}
    /** A line of your own in the quit trace, e.g. the step a spec is at: the
     *  trace is all a run leaves when Zotero dies mid-suite (macOS CI, at the
     *  reader-window wiring spec's reloads, 2026-11-03 to 11-09). */
    wvT.trace = (line) => traceWrite(String(line));

    /** `win` in front and the one that has the keyboard: in a window that is not, `focus()` moves
     *  `document.activeElement` but sends no focus event, so a list that selects what gets the focus
     *  stays where it was (GitHub's macOS machines, 2026-12-24, after another window was open). Never
     *  fails: gives what is in front, for the messages. */
    wvT.front = async (win) => {
        const on = () => Services.focus.activeWindow === win;
        if (!on()) await wvT.waitFor(() => on() || (win.focus(), null), 3000, 100);
        const a = /** @type {any} */ (Services.focus.activeWindow);
        return on() ? "in front" : "not in front: " + (a ? String(a.document && a.document.title) : "no window of Zotero's is");
    };
    /** Every Researchers page of `win` held `px` wide, 0: its own width again. By a rule of the window and not on the page's
     *  element: a redraw puts a new element in its place, as wide as before (people-queue red once on Windows and once on
     *  Linux, 2026-12-27/28). Given back in the test's own `finally`. */
    wvT.pageWidth = (win, px) => {
        const u = win.windowUtils, w = px + "px !important";
        if (win._wvTestPageWidth) { u.removeSheetUsingURIString(win._wvTestPageWidth, u.AUTHOR_SHEET); delete win._wvTestPageWidth; }
        if (!px) return;
        win._wvTestPageWidth = "data:text/css," + encodeURIComponent(`.wv-pp-main[data-wv-pp-record] { flex: none !important; min-width: 0 !important; width: ${w}; max-width: ${w}; }`);
        u.loadSheetUsingURIString(win._wvTestPageWidth, u.AUTHOR_SHEET);
    };
    /** The Researchers page with nothing left to draw by itself: the library index the test's own
     *  items schedule is built, the page it draws again is there, and the publications table in view has
     *  its rows again: drawn anew it stands empty for a moment (people-attrows, 5 runs of 2026-12-24).
     *  Two looks a frame apart that find the same table and the same first row. Null after 20 s. */
    wvT.peopleRest = async (wv) => {
        const had = new Set(), b = wvT.budget(20000);
        /** The table and its first row in every main window, null while something is still to come. */
        const look = () => {
            if (wv._wvPpLibT || wv._wvPpLibBuilding || wv._wvPpLibStale || wv._wvPpRenderPending) return null;
            const seen = [];
            for (const w of Zotero.getMainWindows()) {
                const n = (wv._wvPeopleWtProbe(w) || { lines: [] }).lines.length;
                if (n) had.add(w);
                const t = Array.from(w.document.querySelectorAll(".wv-pp-wtable")).find((e) => e.getClientRects().length);
                if (!t) continue;
                const row = t.querySelector("[id^='wv-pp-wtbl-row-']");
                if (!row && had.has(w)) return null;
                seen.push(t, row);
            }
            return seen;
        };
        for (let before = null; ;) {
            const now = look();
            if (now && before && now.length === before.length && now.every((e, i) => e === before[i])) return true;
            if (b.over()) return null;
            before = now;
            const w = Zotero.getMainWindow();
            await Promise.race([new Promise((r) => w.requestAnimationFrame(() => w.requestAnimationFrame(r))), wvT.sleep(200)]);   // fixed-wait: a window out of sight draws no frame
        }
    };
    /** The main window at `w` x `h` for a spec that lays out a wide page, and a function that puts
     *  its size back. On a screen too small for it (GitHub's macOS machines: about 1000 x 690), the
     *  system keeps the window within the screen and the page would be measured at another width
     *  than the spec is written for: the whole of Zotero is drawn smaller there until the size
     *  fits, so every later `resizeTo` of the spec fits too. A borderline of one pixel stays one
     *  pixel of the screen, a little more than 1 in the page's own. Asked again before it was put back, it
     *  first takes its own scale away: a size that fits is then given at the screen's own (suggested.spec.js
     *  and two more asked for the first size in that way, and every file after them on GitHub's Mac ran with
     *  the window drawn smaller, 2027-01-01: a gap of 2 px read 1.28 in tab-group-editor.spec.js).
     *  @returns {Promise<() => Promise<void>>} */
    /** Animations on in `win`, whatever the system says: Windows with its animation effects off, as GitHub's, asks for reduced
     *  motion, and Weavero's maps then draw a change at once. Gives back what puts the system's own choice back. */
    wvT.motion = async (win) => {
        const PREF = "ui.prefersReducedMotion", less = () => win.matchMedia("(prefers-reduced-motion: reduce)").matches, was = less();
        const had = Services.prefs.prefHasUserValue(PREF) ? Services.prefs.getIntPref(PREF) : null;
        Services.prefs.setIntPref(PREF, 0);
        assert.isOk(await wvT.waitFor(() => (less() ? null : true), 4000, 25), "fixture: animations on");
        return async () => {
            if (had === null) Services.prefs.clearUserPref(PREF); else Services.prefs.setIntPref(PREF, had);
            await wvT.waitFor(() => (less() === was ? true : null), 4000, 25);
        };
    };
    /** The scale `wvT.room` has given, and what the setting was before it. @type {{ at: string, was: string | null } | null} */
    let roomScale = null;
    wvT.room = async (win, w, h) => {
        const PREF = "layout.css.devPixelsPerPx";
        const was = [win.outerWidth, win.outerHeight];
        const now_ = () => (Services.prefs.prefHasUserValue(PREF) ? Services.prefs.getCharPref(PREF) : null), had = now_();
        const put = async (/** @type {string | null} */ v) => {
            const now = win.devicePixelRatio;
            if (v === null) Services.prefs.clearUserPref(PREF); else Services.prefs.setCharPref(PREF, v);
            await wvT.waitFor(() => (Math.abs(win.devicePixelRatio - now) > 0.005 ? true : null), 3000, 25);
        };
        const mine = roomScale && had === roomScale.at ? roomScale : null;
        if (mine) { roomScale = null; await put(mine.was); }
        const fits = () => (win.outerWidth >= w - 4 && win.outerHeight >= h - 4 ? true : null);
        let scaled = false;
        win.resizeTo(w, h);
        if (!(await wvT.waitFor(fits, 1500, 25))) {
            const by = Math.floor(100 * Math.min(1, win.outerWidth / w, win.outerHeight / h)) / 100;
            const ratio = win.devicePixelRatio * by;
            if (by >= 0.3 && by < 1) {
                scaled = true;
                roomScale = { at: String(ratio), was: mine ? mine.was : had };
                Services.prefs.setCharPref(PREF, String(ratio));
                await wvT.waitFor(() => (Math.abs(win.devicePixelRatio - ratio) < 0.05 ? true : null), 3000, 25);
                win.resizeTo(w, h);
                await wvT.waitFor(fits, 3000, 25);
            }
            wvT.trace("ROOM asked " + w + "x" + h + ", the screen gave a part (" + by + "), now " + win.outerWidth + "x" + win.outerHeight + " at ratio " + win.devicePixelRatio);
        }
        return async () => {
            if (now_() !== had && (scaled || mine)) { roomScale = mine; await put(had); }
            // Waited for: a size that comes late undoes the one the next file asks for (people-map-starts after people-gtable, 2026-12-28).
            win.resizeTo(was[0], was[1]);
            await wvT.waitFor(() => (Math.abs(win.outerWidth - was[0]) <= 40 && Math.abs(win.outerHeight - was[1]) <= 40 ? true : null), 3000, 25);
        };
    };

    // The runner's own events. The page calls `mocha.run()` after the last spec
    // file; this file is staged first, so it wraps `run` here and hands the
    // Runner it returns to `runnerHooks`. And a top-level suite's FILE: the
    // scaffold loads each spec as a <script>, so Mocha's `suite.file` stays
    // null -- each suite added to the root is stamped `_wvFile` with the
    // script running it (its spec's bundle, units/<name>.spec.js): the last
    // <script src> the parser has inserted so far. document.currentScript is
    // null in this XHTML page (2026-11-20, a shard run: every suite unnamed).
    const runnerHooks = [];
    const M = /** @type {any} */ (globalThis).mocha;
    try {
        if (M && M.suite && typeof M.suite.on === "function") {
            M.suite.on("suite", (s) => {
                try {
                    let src = /** @type {any} */ (document.currentScript)?.src || "";
                    if (!src) {
                        const all = document.querySelectorAll("script[src]");
                        src = all.length ? /** @type {any} */ (all[all.length - 1]).src : "";
                    }
                    if (src && !s._wvFile) s._wvFile = String(src).replace(/[?#].*$/, "").split("/").pop();
                } catch (e) {}
            });
        }
        if (M && typeof M.run === "function" && !M._wvRunWrapped) {
            const run = M.run;
            M._wvRunWrapped = true;
            M.run = function (...args) {
                const runner = run.apply(this, args);
                for (const h of runnerHooks) { try { h(runner); } catch (e) {} }
                return runner;
            };
        }
    } catch (e) {}

    // ---- a loaded machine: budgets stretch, cleanups never end the run, failures say their lag ----
    // (MJT 2026-11-30, the plan in the maintainer's notes "tests that survive a slow machine", parts 1-4.)
    //
    // 1. Mocha's timeouts count healthy time. Mocha (12.x, the runner page's mocha.js) arms one timer per
    //    runnable (Runnable#resetTimeout) and, when the runnable ends, fails it anyway if it took longer than
    //    its budget (done() in Runnable#run). Both are taken over here, once, for every test and hook: the
    //    timer re-arms until the budget stretched by the lag is spent, and the end check uses that budget.
    // 2. A cleanup ("after each" / "after all" hook) that outlives its budget while the machine lost
    //    LOAD_LAG_MS or more is not failed at once: it is logged "[wv-test] cleanup slow" and gets
    //    CLEANUP_GRACE_MS (or 2 x its budget) more to finish. Past that it fails -- in a spec file, Mocha
    //    then ends that file's suite only. On a calm machine a cleanup fails at its budget, as ever.
    // 3. A ROOT "before each" / "after each" hook (this file, 000-diagnostics) never fails: Mocha's
    //    hookErr ends the suite that DEFINED a failed each-hook, and for a root hook that is the whole run
    //    (dev.118, Zotero 11: "after each" hook for "leaves the library tab untouched even with tabs
    //    selected", the memory probe, 10 s -- the run ended at test 392). Its failure is logged, counted,
    //    and the next spec file is reported as a "dirty start".
    // 4. Every failure is logged with the lag and the longest stall during it; with LOAD_LAG_MS or more it is
    //    "under load", and a failed TEST under load is rerun ALONE, once, at the end of the run (its suites'
    //    hooks around it). Passed alone, it leaves the failed count (the scaffold's reporter counters) and is
    //    listed as a flake under load in the closing line; failed again, it stays red. No blind retry: a
    //    failure on a calm machine is never rerun, and every rerun is in the log.
    // 5. Between top-level suites (spec files), never mid-test, the run waits while the pause flag named by
    //    WV_TEST_PAUSE_FLAG is up: the maintainer's gate raises it when he comes back to the machine and drops
    //    it after 10 min away.
    const CLEANUP_GRACE_MS = 20000, RERUN_MAX = 10;
    const PAUSE_STALE_MS = 5 * 60000, PAUSE_MAX_MS = 6 * 3600000;
    const load = {
        /** @type {Array<{title: string, ms: number, took: number, lag: number}>} */ stretched: [],
        /** @type {Array<{title: string, ms: number, took: number, lag: number}>} */ slowCleanups: [],
        /** @type {Array<{title: string, error: string}>} */ rootHookFailures: [],
        /** @type {Array<{suite: string, after: string}>} */ dirtyStarts: [],
        /** @type {Array<{title: string, kind: string, lag: number, stall: number, underLoad: boolean, runnable: any}>} */ failures: [],
        /** @type {Array<{title: string, verdict: string, detail: string}>} */ reruns: [],
        /** @type {string|null} What the next top-level suite starts after (a failed cleanup). */ dirtyNext: null,
        pausedMs: 0, pauses: 0,
    };
    const sayLoad = (line) => {
        try { Zotero.debug(line); } catch (e) {}
        try { if (typeof globalThis.debug === "function") globalThis.debug(line); } catch (e) {}
        try { traceWrite(line); } catch (e) {}
    };
    const secs = (ms) => (Math.max(0, ms) / 1000).toFixed(1) + " s";
    const titleOf = (r) => { try { return r.fullTitle(); } catch (e) { return String((r && r.title) || "?"); } };
    const hookTitle = (r) => String((r && (r.originalTitle || r.title)) || "");
    const isCleanupHook = (r) => !!r && r.type === "hook" && /^"after (each|all)" hook/.test(hookTitle(r));
    const isRootEachHook = (r) => !!r && r.type === "hook" && !!r.parent && !!r.parent.root
        && /^"(before|after) each" hook/.test(hookTitle(r));
    const isTimeoutError = (err) => !!err && (err.code === "ERR_MOCHA_TIMEOUT" || /^Timeout of \d+ms exceeded/.test(String(err.message)));
    /** @type {any} */
    let RUNNER = null;

    // The steps of a case that waits often. A timeout says how long the case took, not which wait held it: on a slow disk
    // a case of 1 s took over 30 s with no machine lag, its budget spent somewhere among a dozen waits (2026-12-25).
    // `const step = wvT.steps(this)`, then `step("what comes next")` before each wait. Said in the log only when the case
    // took over STEPS_MS; what a case still does after its timeout is said as it comes, under its own name.
    const STEPS_MS = 5000;
    wvT.steps = (ctx) => {
        const r = ctx.test, s = { t0: lag.now(), at: [], said: false };
        r._wvSteps = s;
        return (name) => {
            const t = lag.now() - s.t0;
            s.at.push([t, name]);
            if (s.said) sayLoad("[wv-test] after its end, +" + secs(t) + " " + name + ": " + titleOf(r));
        };
    };
    /** The line for a runnable that has just ended; "" when it marked no step or was quick. */
    const stepsLine = (r) => {
        const s = r._wvSteps, took = s ? lag.now() - s.t0 : 0;
        if (!s || s.said || took <= STEPS_MS || !s.at.length) return "";
        s.said = true;
        const [t, name] = s.at[s.at.length - 1];
        return "[wv-test] steps (" + secs(took) + "): " + s.at.map((a) => "+" + secs(a[0]) + " " + a[1]).join(" | ")
            + "; in the last, \"" + name + "\", for " + secs(took - t) + ": " + titleOf(r);
    };

    // The disk itself, timed. The lag sees a held main thread and a held transaction; a case that waits for a plain file,
    // or for a write of Zotero's outside a transaction, ended at its timeout with "machine lag 0" (two reds of 2026-12-25,
    // the disk 76 % busy). So while a test or hook is overdue -- DISK_AFTER_MS, or half its limit when that is less -- one
    // small write is timed, again DISK_EVERY_MS after it ended, never two at once, and the longest is said beside the lag.
    // It only names the cause: no budget counts it, no failure is "under load" for it.
    // A row in a database file of its own, beside Zotero's: it has its own thread and waits for the disk itself, where
    // IOUtils.write ends in the system's memory, and could keep the overdue case's own file work waiting behind it.
    const DISK_AFTER_MS = 5000, DISK_EVERY_MS = 2000;
    const disk = {
        /** @type {Array<[number, number]>} [end time, length] of each timed write, newest last. */ writes: [],
        /** @type {{ t: number, stall: number, ended: boolean }|null} The write not ended yet. */ open: null,
        /** @type {any} */ db: null,
        closed: false,
        /** The write that is timed; a guard puts its own in. */
        async write() {
            if (!disk.db) {
                const { Sqlite } = ChromeUtils.importESModule("resource://gre/modules/Sqlite.sys.mjs");
                const db = await Sqlite.openConnection({ path: PathUtils.join(Zotero.DataDirectory.dir, "wv-test-disk.sqlite") });
                if (disk.closed) { await db.close(); return; }   // the run ended meanwhile: an open one would hold the quit
                disk.db = db;
                await disk.db.execute("CREATE TABLE IF NOT EXISTS w (id INTEGER PRIMARY KEY, n INTEGER)");
            }
            await disk.db.execute("REPLACE INTO w VALUES (1, " + Date.now() + ")");
        },
        /** The main thread's stalls alone: they lengthen the time read here, and are not the disk's. */
        stalled: () => lag.total() - lag.db(),
        took: (o) => Math.max(0, lag.now() - o.t - (disk.stalled() - o.stall)),
        async time() {
            if (disk.open || disk.closed) return;
            const writes = disk.writes;
            /** @type {{ t: number, stall: number, ended: boolean }} */
            const o = { t: lag.now(), stall: disk.stalled(), ended: false };
            disk.open = o;
            try {
                await disk.write();
                writes.push([lag.now(), disk.took(o)]);
            }
            catch (e) {
                if (!disk.closed) sayLoad("[wv-test] the disk is no longer timed: " + e);
                disk.closed = true;
            }
            o.ended = true;
            if (disk.open === o) disk.open = null;   // the guard sets one under way aside
        },
        /** Time the disk while runnable `r` is overdue; call what it returns once `r` has ended. */
        watch(r) {
            const t0 = lag.now();
            let timer = null, over = false;
            const turn = async () => {
                // An uncaught error ends a runnable without calling back: its state says so.
                if (over || disk.closed || r.state === "failed") return;
                const ms = r.timeout(), left = t0 + (ms > 0 ? Math.min(DISK_AFTER_MS, ms / 2) : DISK_AFTER_MS) - lag.now();
                if (left <= 4) await disk.time();
                if (!over) timer = rawSetTimeout(turn, left > 4 ? left : DISK_EVERY_MS);
            };
            turn();
            return () => { over = true; rawClearTimeout(timer); };
        },
        /** ", one small disk write N s" for the longest since `t0` (a `lag.now()` value), the one not ended included;
         *  "" when none was timed. */
        said(t0) {
            let m = -1;
            for (let i = disk.writes.length - 1; i >= 0 && disk.writes[i][0] > t0; i--) m = Math.max(m, disk.writes[i][1]);
            const now = disk.open ? disk.took(disk.open) : -1;
            if (m < 0 && now < 0) return "";
            return ", one small disk write " + secs(Math.max(m, now)) + (now > m ? " and not ended" : "");
        },
    };

    // Zotero's PDF worker does one task at a time: one that never ends holds all that come after, and every set-up that adds a PDF
    // then runs to its limit. A job on Windows with Zotero 11 went on like that for an hour and its log did not say why (2027-01-01).
    // So at each time limit the log gets the worker's state, every open window -- a dialog over the main window stops all its timers, as
    // "Unresponsive script" did on a slowed computer -- and what Zotero logged since the last one. The worker's are Zotero's own
    // private fields: read only, each look guarded, nothing waited for; no verdict changes.
    const pdfWork = {
        /** @type {Map<number, [string, number]>} The questions put to the worker: number -> [what, when]. */ asked: new Map(),
        /** @type {string|undefined} The last of Zotero's errors already said. */ last: undefined,
        /** Note what worker `W` is asked. Returns what takes that off again. */
        watch(/** @type {any} */ W) {
            const query = W && W._query, own = !!W && Object.prototype.hasOwnProperty.call(W, "_query");
            if (typeof query !== "function") return () => {};
            const mine = W._query = /** @this {any} */ function (...a) {
                const answer = query.apply(this, a);
                try {
                    if (pdfWork.asked.size > 200) for (const k of [...pdfWork.asked.keys()]) if (!(k in W._waitingPromises)) pdfWork.asked.delete(k);
                    pdfWork.asked.set(Number(W._lastPromiseID), [String(a[0]), lag.now()]);
                } catch (e) {}
                return answer;
            };
            return () => { if (W._query !== mine) return; if (own) W._query = query; else delete W._query; };
        },
        said(/** @type {any} */ W) {
            try {
                const keys = Object.keys(W._waitingPromises), name = (k) => { const a = pdfWork.asked.get(Number(k)); return "#" + k + (a ? " " + a[0] + ", for " + secs(lag.now() - a[1]) : ""); };
                return "Zotero's PDF worker: " + W._queue.length + " in its queue, " + (W._processingQueue ? "at work" : "not at work") + ", answers waited for: " + keys.length
                    + (keys.length ? " (" + keys.slice(0, 10).map(name).join("; ") + ")" : "");
            } catch (e) { return "Zotero's PDF worker: not read, " + e; }
        },
        /** One line for each of `list`, the open windows: its type or address, its title, a dialog's text and buttons, and whether a dialog holds it. */
        windows(/** @type {any[]} */ list) {
            const got = (/** @type {() => any} */ look) => { try { return String(look() || "").replace(/\s+/g, " ").trim(); } catch (e) { return ""; } };
            return list.slice(0, 12).map((w) => {
                const d = got(() => w.document.documentURI), type = got(() => w.document.documentElement.getAttribute("windowtype")), text = [];
                if (got(() => w.document.querySelector("dialog"))) {
                    text.push(got(() => w.document.getElementById("infoTitle").textContent), got(() => (w.document.getElementById("infoBody") || w.document.documentElement).textContent).slice(0, 500));
                    for (const b of ["accept", "cancel", "extra1", "extra2"]) text.push(got(() => { const x = w.document.querySelector("dialog").getButton(b); return x && !x.hidden && x.label ? "[" + x.label + "]" : ""; }));
                }
                return "window " + (type || d || "?") + ", \"" + got(() => w.document.title).slice(0, 100) + "\"" + (got(() => w.windowUtils.isInModalState()) ? ", held by a dialog" : "")
                    + (text.some(Boolean) ? ", a dialog: " + text.filter(Boolean).join(" ") : "");
            }).concat(list.length > 12 ? [(list.length - 12) + " windows more"] : []);
        },
        /** Do the clocks of the windows `wins` run? Asked now, said `ms` later by the clock of this page; nobody waits for it. Zotero's item pane
         *  waits without a limit for an idle moment of its window after a file is added: in one that stands still it never comes. */
        pulse(/** @type {any[]} */ wins, ms = 2000) {
            const all = wins.slice(0, 6).map((w) => {
                const o = { w, timer: false, idle: false };
                try { w.setTimeout(() => { o.timer = true; }, 50); w.requestIdleCallback(() => { o.idle = true; }); } catch (e) {}
                return o;
            });
            return new Promise((done) => {
                rawSetTimeout(() => done(all.map(({ w, timer, idle }) => {
                    let name = "?";
                    try { name = w.closed ? "closed meanwhile" : "\"" + String(w.document.title).slice(0, 60) + "\""; } catch (e) {}
                    return name + ": its timers " + (timer ? "run" : "STAND STILL") + ", an idle moment " + (idle ? "came" : "DID NOT COME");
                }).join("; ") + " (within " + secs(ms) + ", while the next case may already run)"), ms);
            });
        },
        /** Runnable `r` has reached its time limit. */
        tell(r) {
            try {
                sayLoad("[wv-test] at the time limit: " + pdfWork.said(/** @type {any} */ (Zotero).PDFWorker) + ": " + titleOf(r));
                for (const l of pdfWork.windows([...Services.wm.getEnumerator(null)])) sayLoad("[wv-test] at the time limit, " + l);
                pdfWork.pulse(Zotero.getMainWindows()).then((l) => sayLoad("[wv-test] at the time limit, main windows: " + l + ": " + titleOf(r)), () => {});
                const all = (Zotero.getErrors(true) || []).map(String), fresh = all.slice(pdfWork.last === undefined ? 0 : all.lastIndexOf(pdfWork.last) + 1);
                if (all.length) pdfWork.last = all[all.length - 1];
                for (const e of fresh.slice(-6)) sayLoad("[wv-test] at the time limit, Zotero's log: " + e.replace(/\s*[\r\n]+\s*/g, " / ").slice(0, 700));
            } catch (e) {}
        },
    };
    try {
        const unwatch = pdfWork.watch(/** @type {any} */ (Zotero).PDFWorker);
        after(() => { unwatch(); });
    } catch (e) {}

    const MochaNS = /** @type {any} */ (globalThis).Mocha;
    const Runnable = MochaNS && MochaNS.Runnable;
    if (Runnable && Runnable.prototype && !Runnable.prototype._wvLoadAware) {
        Runnable.prototype._wvLoadAware = true;
        const MAX_TIMEOUT = Math.pow(2, 31) - 1;
        const origRun = Runnable.prototype.run;
        // Replaces Mocha's: `this.timer` stays a timer of the page (Runnable#clearTimeout clears it), and
        // `this.callback(err)` then `timedOut = true` is Mocha's own ending.
        Runnable.prototype.resetTimeout = /** @this {any} */ function () {
            const self = this;
            const ms = this.timeout();
            this.clearTimeout();
            if (!ms || ms >= MAX_TIMEOUT) {
                // Timeouts off: as Mocha, a timer that does nothing is still armed, so that a later
                // this.timeout(N) re-arms (Runnable#timeout resets the timer only when `this.timer` is set).
                this.timer = rawSetTimeout(() => {}, MAX_TIMEOUT);
                return;
            }
            const t0 = lag.now(), l0 = lag.total();
            const cleanup = isCleanupHook(self);
            let slowSaid = false;
            const check = () => {
                if (!self.timeout()) return;
                const l = Math.max(0, lag.total() - l0), budget = lag.stretch(ms, l0);
                const hard = cleanup ? budget + Math.max(2 * ms, CLEANUP_GRACE_MS) : budget;
                const took = lag.now() - t0, until = cleanup && slowSaid ? hard : budget;
                if (took < until - 4) { self.timer = rawSetTimeout(check, until - took); return; }
                // The grace is for a loaded machine only: on a calm one a cleanup fails at its budget, as ever.
                if (cleanup && !slowSaid && l >= LOAD_LAG_MS) {
                    slowSaid = true;
                    sayLoad("[wv-test] cleanup slow: " + titleOf(self) + " still running after " + secs(took)
                        + " (its budget " + ms + " ms, machine lag " + secs(l) + "); waiting up to " + secs(hard - took) + " more");
                    self.timer = rawSetTimeout(check, Math.max(4, hard - took));
                    return;
                }
                self._wvTimerFired = true;
                const err = self._timeoutError(ms);
                try {
                    err.message += " [wv-test: gave up after " + Math.round(took) + " ms, machine lag " + Math.round(l) + " ms" + disk.said(t0)
                        + (cleanup ? ", cleanup grace included" : "") + "]";
                } catch (e) {}
                pdfWork.tell(self);
                self.callback(err);
                self.timedOut = true;
            };
            this.timer = rawSetTimeout(check, ms);
        };
        Runnable.prototype.run = /** @this {any} */ function (fn) {
            const self = this;
            self._wvTimerFired = false;
            self._wvT0 = lag.now();
            self._wvL0 = lag.total();
            self._wvD0 = lag.db();
            // The pause for the maintainer is no wait of a test's.
            const unwatch = hookTitle(self).endsWith(BETWEEN) ? () => {} : disk.watch(self);
            return origRun.call(this, function (err) {
                unwatch();
                const l = Math.max(0, lag.total() - self._wvL0);
                self._wvLag = l;
                const steps = stepsLine(self);
                if (steps) sayLoad(steps);
                const ms = self.timeout();
                const took = typeof self.duration === "number" ? self.duration : lag.now() - self._wvT0;
                if (err && isTimeoutError(err) && !self._wvTimerFired && ms > 0) {
                    // Mocha's end check (done(): it finished, but after `ms`): a synchronous stall, or a run the
                    // timer above let go on. Within the stretched budget it passes; a cleanup, within its grace.
                    const budget = lag.stretch(ms, self._wvL0);
                    if (took <= budget) {
                        err = undefined;
                        load.stretched.push({ title: titleOf(self), ms, took: Math.round(took), lag: Math.round(l) });
                        sayLoad("[wv-test] budget stretched: " + titleOf(self) + " took " + Math.round(took) + " ms, over its "
                            + ms + " ms, while the machine lost " + Math.round(l) + " ms");
                    }
                    else if (isCleanupHook(self) && l >= LOAD_LAG_MS && took <= budget + Math.max(2 * ms, CLEANUP_GRACE_MS)) {
                        err = undefined;
                        load.slowCleanups.push({ title: titleOf(self), ms, took: Math.round(took), lag: Math.round(l) });
                        sayLoad("[wv-test] cleanup slow: " + titleOf(self) + " finished after " + secs(took)
                            + " (its budget " + ms + " ms, machine lag " + secs(l) + "); the run goes on");
                    }
                }
                if (err && isRootEachHook(self)) {
                    const what = String((err && (err.message || err)) || "?").split("\n")[0].slice(0, 300);
                    load.rootHookFailures.push({ title: titleOf(self), error: what });
                    if (!load.dirtyNext) load.dirtyNext = "root hook " + titleOf(self) + " :: " + what;
                    sayLoad("[wv-test] root hook failed, the run goes on: " + titleOf(self) + " :: " + what
                        + " (machine lag " + secs(l) + ")");
                    err = undefined;
                }
                fn(err);
            });
        };
    }

    /** A failed test or hook (the runner's "fail" event): its lag -- for a test, since the test began, its
     *  "before each" hooks included -- and longest stall, "under load" from LOAD_LAG_MS on. Returns the record. */
    // Mocha deletes every hook's and test's function when its suite ends (cleanReferencesAfterRun, on by
    // default: mocha/lib/suite.js cleanReferences), and the reruns run in the root's "after all", when every
    // suite has ended: each rerun failed at its first hook, "fn is undefined", and no failure under load was
    // ever rerun (family 7, 8 Dec). A test that fails under load keeps its own and its suites' functions,
    // for its rerun only (the run's other closures are still freed). Guard: test/load-rerun-ended.spec.js.
    const KEPT_FN = new Map();
    /** Keep test `T`'s function and its suites' hooks' (the root's included) for a rerun after their suites end. */
    function keepForRerun(T) {
        const keep = (r) => { if (r && typeof r.fn === "function" && !KEPT_FN.has(r)) KEPT_FN.set(r, r.fn); };
        keep(T);
        for (let s = T && T.parent; s; s = s.parent) {
            for (const k of ["_beforeAll", "_beforeEach", "_afterEach", "_afterAll"]) for (const h of s[k] || []) keep(h);
        }
    }
    /** Give back what keepForRerun kept for `T`, where Mocha has deleted it. */
    function restoreForRerun(T) {
        const put = (r) => { if (r && typeof r.fn !== "function" && KEPT_FN.has(r)) r.fn = KEPT_FN.get(r); };
        put(T);
        for (let s = T && T.parent; s; s = s.parent) {
            for (const k of ["_beforeAll", "_beforeEach", "_afterEach", "_afterAll"]) for (const h of s[k] || []) put(h);
        }
    }

    function recordFailure(r, err) {
        const isTest = r.type === "test";
        const t0 = isTest && typeof r._wvBeginT === "number" ? r._wvBeginT : r._wvT0;
        const l0 = isTest && typeof r._wvBeginL === "number" ? r._wvBeginL : r._wvL0;
        const l = typeof l0 === "number" ? Math.max(0, lag.total() - l0) : 0;
        const d0 = isTest && typeof r._wvBeginD === "number" ? r._wvBeginD : r._wvD0;
        const dbHeld = typeof d0 === "number" ? Math.max(0, lag.db() - d0) : 0;
        const stall = typeof t0 === "number" ? lag.maxStall(t0) : 0;
        const underLoad = l >= LOAD_LAG_MS;
        const title = titleOf(r);
        const mk = /^"([a-z ]+)" hook/.exec(hookTitle(r));
        const kind = isTest ? "test" : (mk ? mk[1] : "runnable");
        const rec = { title, kind, lag: Math.round(l), stall: Math.round(stall), underLoad, runnable: r };
        if (isTest && underLoad) keepForRerun(r);
        load.failures.push(rec);
        sayLoad("[wv-test] failure" + (underLoad ? " UNDER LOAD" : "") + " (machine lag " + secs(l) + ", longest stall "
            + secs(stall) + (dbHeld ? ", database held " + secs(dbHeld) : "") + (typeof t0 === "number" ? disk.said(t0) : "") + (Services.focus.activeWindow ? "" : ", no window of Zotero's in front") + "): " + title + (underLoad ? (isTest ? " -- rerun alone at the end of the run" : " -- a hook, not rerun") : ""));
        // The reporter's line shows the message alone: an error without one says here what it is.
        if (err && !err.message) sayLoad("[wv-test] failure without a message: " + title + ": " + wvT.errorText(err));
        if (isCleanupHook(r) && !load.dirtyNext) load.dirtyNext = "a cleanup that failed: " + title;
        return rec;
    }
    runnerHooks.push((runner) => {
        RUNNER = runner;
        lag.running.at = () => (runner.currentRunnable ? titleOf(runner.currentRunnable) : "");
        runner.on("test", (t) => { try { t._wvBeginT = lag.now(); t._wvBeginL = lag.total(); t._wvBeginD = lag.db(); } catch (e) {} });
        runner.on("fail", (r, err) => { try { if (r) recordFailure(r, err); } catch (e) {} });
    });

    // The pause between spec files (5. above).
    let PAUSE_FLAG = "";
    try { if (Services.env.exists("WV_TEST_PAUSE_FLAG")) PAUSE_FLAG = Services.env.get("WV_TEST_PAUSE_FLAG"); } catch (e) {}
    if (PAUSE_FLAG && Services.appinfo.OS === "WINNT") PAUSE_FLAG = PAUSE_FLAG.replace(/\//g, "\\");
    /** The flag is there and was touched within PAUSE_STALE_MS (a gate that died leaves a stale one). */
    async function pauseFlagUp(flag = PAUSE_FLAG) {
        if (!flag) return false;
        try {
            const st = /** @type {any} */ (await IOUtils.stat(flag));
            return Date.now() - Number(st.lastModified || 0) < PAUSE_STALE_MS;
        } catch (e) { return false; }
    }
    /** Waits while the flag is up; returns the ms waited (taken out of the spec file's recorded time). */
    async function pauseWhileFlagged(where, flag = PAUSE_FLAG) {
        // PAUSE_MAX_MS caps the RUN's paused time, all boundaries together.
        if (load.pausedMs >= PAUSE_MAX_MS || !(await pauseFlagUp(flag))) return 0;
        const t0 = Date.now();
        load.pauses++;
        sayLoad("[wv-test] paused before " + where + ": the maintainer is at the machine (" + flag
            + "); the run goes on when the flag is gone");
        while (await pauseFlagUp(flag)) {
            if (load.pausedMs + (Date.now() - t0) > PAUSE_MAX_MS) {
                sayLoad("[wv-test] pause cap reached (6 h paused in this run): the run goes on, no more pauses");
                break;
            }
            await rawSleep(5000);
        }
        const ms = Date.now() - t0;
        load.pausedMs += ms;
        sayLoad("[wv-test] resumed after " + (ms / 60000).toFixed(1) + " min");
        return ms;
    }
    // The main window's size at the start of each spec file: the run's first. Many specs read the size, make the window
    // larger and ask for the old size back at their end, without waiting. On an X screen (GitHub's Ubuntu) the size read
    // stays the large one for 25-48 ms after that (measured 2026-12-25; headless: 0): the next spec took it for the
    // window's own, and the window stayed large for the rest of the job -- every row of a list drawn, short titles on
    // one line (run 51806078631, four reds far behind the spec that did it).
    /** @type {[number, number]|null} */
    let firstSize = null;
    async function sizeBack(where) {
        const w = Zotero.getMainWindow();
        if (!w || w.closed || w.windowState !== w.STATE_NORMAL) return;
        const now = () => w.outerWidth + "x" + w.outerHeight, root = w.document.documentElement, inner = () => " (inner " + w.innerWidth + "x" + w.innerHeight + (root.classList.contains("stacked") ? ", stacked" : "") + ")";
        if (!firstSize) {
            firstSize = [w.outerWidth, w.outerHeight];
            sayLoad("[wv-test] window size: " + now() + inner() + " at the start, before " + where + ", screen " + w.screen.width + "x" + w.screen.height);
            return;
        }
        // Under 930 px Zotero stacks its panes, by a setting, and a page on screen keeps a wider window so (zoteroPane.js, its "resize"):
        // the item pane is then as wide as the window, whatever its width says (set-lists.spec.js, Zotero 10.0.11, 2027-01-01).
        if (root.classList.contains("stacked") && w.innerWidth >= 930) {
            sayLoad("[wv-test] panes left stacked before " + where + " (layout " + Zotero.Prefs.get("layout") + ", for a narrow window " + !!Zotero.Prefs.get("tempStackedMode") + ")");
            if (Zotero.Prefs.get("tempStackedMode")) w.ZoteroPane.updateLayoutConstraints();
            if (Zotero.Prefs.get("layout") !== "stacked") w.ZoteroPane.updateLayout();
        }
        const want = firstSize.join("x"), was = now();
        if (was === want) { sayLoad("[wv-test] window size: " + was + inner() + " before " + where); return; }
        // Asked again: what the last spec asked for may be a size it read too early itself.
        w.resizeTo(firstSize[0], firstSize[1]);
        const ok = await wvT.waitFor(() => (now() === want ? true : null), 3000, 10);
        sayLoad("[wv-test] window size: " + was + " before " + where + ", " + (ok ? "back to " : "asked for " + want + ", it is ") + now() + inner());
    }
    const BETWEEN = "[wv-test] between spec files";
    /** Each top-level suite's first hook: the dirty-start report, then the pause. Never mid-test.
     *  @this {any} */
    async function betweenFiles() {
        this.timeout(0);
        const s = this.test && this.test.parent;
        const where = s ? "\"" + s.title + "\"" + (s._wvFile ? " (" + s._wvFile + ")" : "") : "?";
        if (load.dirtyNext) {
            load.dirtyStarts.push({ suite: where, after: load.dirtyNext });
            sayLoad("[wv-test] dirty start: " + where + " -- after " + load.dirtyNext);
            load.dirtyNext = null;
        }
        try { await sizeBack(where); } catch (e) { sayLoad("[wv-test] window size: " + e); }
        const paused = await pauseWhileFlagged(where);
        if (s && paused) s._wvPausedMs = (s._wvPausedMs || 0) + paused;
    }
    try {
        // Added as each top-level suite is created, before its body runs: so it is its FIRST "before all".
        if (M && M.suite && typeof M.suite.on === "function") {
            M.suite.on("suite", (s) => { try { s.beforeAll(BETWEEN, betweenFiles); } catch (e) {} });
        }
    } catch (e) {}

    /** Run the hook or test `r` once more through Mocha's own Runnable#run; resolves to its error or null.
     *  `fresh`: a clone, never run. */
    const runAgain = (r, current, fresh) => new Promise((res) => {
        try { if (!fresh && typeof r.reset === "function") r.reset(); } catch (e) {}
        try { if (r.ctx && current) r.ctx.currentTest = current; } catch (e) {}
        // An uncaught error then lands on this runnable, as in the run itself (Runner#uncaught).
        if (RUNNER) RUNNER.currentRunnable = r;
        try { r.run((err) => res(err || null)); } catch (e) { res(e); }
    });

    /** Run test `T` again on its own: its suites' "before all" hooks (outermost first; the root's still
     *  hold), the "before each" chain from the root, a fresh clone of the test, the "after each" chain
     *  back up, the "after all" hooks. Each step through Mocha's own Runnable#run, so the timeouts above
     *  apply. Returns { passed, step, error, took, lag }. */
    async function rerunAlone(T) {
        restoreForRerun(T);
        const chain = [];
        for (let s = T.parent; s && !s.root; s = s.parent) chain.unshift(s);
        const root = chain.length ? chain[0].parent : null;
        const clone = T.clone();
        try { clone.retries(0); } catch (e) {}
        const t0 = lag.now(), l0 = lag.total();
        const prevRunnable = RUNNER ? RUNNER.currentRunnable : null;
        const runOne = (r, current) => runAgain(r, current, r === clone);
        let error = null, step = "";
        const fail = (e, where) => { if (!error) { error = e; step = where; } };
        const ran = [];
        for (const s of chain) {
            if (error) break;
            for (const h of s._beforeAll || []) {
                if (hookTitle(h).endsWith(BETWEEN)) continue;
                const e = await runOne(h, s.tests[0]);
                if (e) { fail(e, titleOf(h)); break; }
                if (h.pending) { fail(new Error("its \"before all\" hook skipped the suite"), titleOf(h)); break; }
            }
            ran.push(s);
        }
        const each = (root ? [root] : []).concat(chain);
        if (!error) {
            for (const s of each) {
                if (error) break;
                for (const h of s._beforeEach || []) {
                    const e = await runOne(h, clone);
                    if (e) { fail(e, titleOf(h)); break; }
                }
            }
            if (!error) {
                const e = await runOne(clone, null);
                if (e) fail(e, "the test");
                else if (clone.isPending()) fail(new Error("the test skipped itself"), "the test");
            }
            for (const s of each.slice().reverse()) {
                for (const h of s._afterEach || []) {
                    const e = await runOne(h, clone);
                    if (e) fail(e, titleOf(h));
                }
            }
        }
        for (const s of ran.slice().reverse()) {
            for (const h of s._afterAll || []) {
                const e = await runOne(h, s.tests[s.tests.length - 1]);
                if (e) fail(e, titleOf(h));
            }
        }
        if (RUNNER) RUNNER.currentRunnable = prevRunnable;
        return { passed: !error, step, error, took: lag.now() - t0, lag: Math.max(0, lag.total() - l0) };
    }
    /** The scaffold reporter's counters, { passed, failed }, or null where they cannot be reached: two `let`s
     *  of its inline setup script (mocha-setup.js), global bindings of the runner page, read at "end" for the
     *  closing line and the exit code. `bump` adds to them ({ failed: -1, passed: 1 }). */
    function reporterCounts(bump) {
        try {
            // @ts-ignore -- the scaffold reporter's page-level counters
            if (typeof failed !== "number" || typeof passed !== "number") return null;
            if (bump && bump.failed) {
                // @ts-ignore
                failed += bump.failed;
            }
            if (bump && bump.passed) {
                // @ts-ignore
                passed += bump.passed;
            }
            // @ts-ignore
            return { passed, failed };
        } catch (e) { return null; }
    }
    /** A rerun that passed leaves the failed count (one failure, never below 0). */
    function countAsPassed() {
        const c = reporterCounts();
        if (!c || c.failed < 1) return false;
        reporterCounts({ failed: -1, passed: 1 });
        return true;
    }
    /** Rerun the failed TESTS under load among `list` (load.failures records) alone, once each and once per
     *  test -- Mocha can report one test failed twice (its own error, then an uncaught one), and a pass must
     *  take one failure off the count, not two -- at most RERUN_MAX. Logs and records each verdict. */
    async function rerunFailures(list) {
        const seen = new Set();
        const todo = list.filter((f) => {
            if (!f.underLoad || f.kind !== "test" || !f.runnable || seen.has(f.runnable)) return false;
            seen.add(f.runnable);
            return true;
        });
        if (!todo.length) return;
        sayLoad("[wv-test] " + todo.length + " failure(s) under load: rerunning " + Math.min(todo.length, RERUN_MAX)
            + " alone, once each" + (todo.length > RERUN_MAX ? " (the rest stay red: more than " + RERUN_MAX + ")" : ""));
        for (const f of todo.slice(0, RERUN_MAX)) {
            let res;
            try { res = await rerunAlone(f.runnable); }
            catch (e) { res = { passed: false, step: "the rerun itself", error: e, took: 0, lag: 0 }; }
            const how = " (" + secs(res.took) + ", machine lag " + secs(res.lag) + ")";
            if (res.passed) {
                const counted = countAsPassed();
                load.reruns.push({ title: f.title, verdict: "passed alone", detail: how });
                sayLoad("[wv-test] rerun alone PASSED -- a FLAKE UNDER LOAD, to fix" + (counted ? " (counted as passed)" : " (the counts left as they were)")
                    + ": " + f.title + how);
            } else {
                const why = String((res.error && (res.error.message || res.error)) || "?").split("\n")[0].slice(0, 300);
                load.reruns.push({ title: f.title, verdict: "failed again", detail: res.step + " :: " + why + how });
                sayLoad("[wv-test] rerun alone FAILED AGAIN -- red: " + f.title + " :: " + res.step + " :: " + why + how);
            }
        }
    }
    // The second pass (WV_TEST_SECOND_PASS=1; 2026-12-26): at the end of the run every spec runs once
    // more, in order, in the same Zotero, and the cases that passed and are red now are listed. Such a spec
    // keeps something of its first pass -- mostly a list filled in before() and never emptied -- so its rerun
    // alone (above) can only fail: 39 specs did. A look once a week, never a condition: the run's counts and
    // its verdict stay as they were. Guard: test/load-rerun-ended.spec.js.
    let SECOND_PASS = false;
    try { SECOND_PASS = Services.env.get("WV_TEST_SECOND_PASS") === "1"; } catch (e) {}
    if (SECOND_PASS) runnerHooks.push((runner) => { runner.on("pass", (t) => { t._wvPassed = true; keepForRerun(t); }); });
    /** A window that was closed leaves Zotero's list a turn of the event loop later. Mocha leaves that turn between
     *  two cases; without it a spec that closes a window looks red. */
    async function windowsGone() {
        await rawSleep(0);
        const closed = () => { for (const w of Services.wm.getEnumerator(null)) if (w.closed) return true; return false; };
        for (let i = 0; i < 200 && closed(); i++) await rawSleep(10);
    }
    /** Run the suites `tops` again in order, those of their tests that `passed(test)` says passed.
     *  Returns { cases, files, reds: [{ file, title, step, why }] }. */
    async function secondPass(tops, passed) {
        const out = { cases: 0, files: 0, reds: /** @type {any[]} */ ([]) };
        const has = (s) => (s.tests || []).some(passed) || (s.suites || []).some(has);
        const count = (s) => (s.tests || []).filter(passed).length + (s.suites || []).reduce((n, c) => n + count(c), 0);
        const prev = RUNNER ? RUNNER.currentRunnable : null;
        const red = (file, title, step, e) => {
            const r = { file, title, step, why: String((e && (e.message || e)) || "?").split("\n")[0].slice(0, 300) };
            out.reds.push(r);
            sayLoad("[wv-test] second pass RED: " + file + " :: " + title + " :: " + step + " :: " + r.why);
        };
        const again = async (s, file, above) => {
            if (!has(s)) return;
            const chain = above.concat([s]);
            for (const t of s.tests || []) if (passed(t)) restoreForRerun(t);
            let ready = true;
            for (const h of s._beforeAll || []) {
                const e = await runAgain(h, s.tests[0], false);
                if (!e && !h.pending) continue;
                red(file, s.fullTitle() + " (" + count(s) + " cases not run)", "before all", e || new Error("it skipped the suite"));
                ready = false;
                break;
            }
            for (const t of ready ? (s.tests || []).filter(passed) : []) {
                const c = t.clone();
                try { c.retries(0); } catch (e) {}
                let err = null, step = "";
                const go = async (r, where, fresh) => { const e = await runAgain(r, fresh ? null : c, fresh); if (e && !err) { err = e; step = where; } };
                for (const x of chain) for (const h of x._beforeEach || []) if (!err) await go(h, "before each", false);
                if (!err) await go(c, "the test", true);
                for (const x of chain.slice().reverse()) for (const h of x._afterEach || []) await go(h, "after each", false);
                await windowsGone();
                out.cases++;
                if (err) red(file, t.fullTitle(), step, err);
            }
            if (ready) for (const c of s.suites || []) await again(c, file, chain);
            for (const h of s._afterAll || []) await runAgain(h, s.tests[s.tests.length - 1], false);
            await windowsGone();
        };
        for (const s of tops) {
            if (!has(s)) continue;
            out.files++;
            const above = [];
            for (let p = s.parent; p; p = p.parent) above.unshift(p);
            // A nested suite's functions are kept with its tests': the restoring starts at the top.
            const all = (x) => { for (const t of x.tests || []) if (passed(t)) restoreForRerun(t); for (const c of x.suites || []) all(c); };
            all(s);
            await again(s, s._wvFile || (above[1] && above[1]._wvFile) || "?", above);   // the file is noted on the top suite
        }
        if (RUNNER) RUNNER.currentRunnable = prev;
        return out;
    }
    /** The whole run's second pass, then the plain list. */
    async function runSecondPass(root) {
        const t0 = Date.now(), mine = Zotero.getMainWindow();
        const tops = (root.suites || []).filter((s) => !/^(000-|zz-load-guard|load-rerun-ended)/.test(s._wvFile || ""));
        sayLoad("[wv-test] second pass: every spec once more, in order");
        const files = { cases: 0, files: 0, reds: /** @type {any[]} */ ([]) };
        for (const s of tops) {
            const r = await secondPass([s], (t) => !!t._wvPassed);
            files.cases += r.cases; files.files += r.files; files.reds.push(...r.reds);
            if (r.files) try { await wvT.closeMainWindowsBut([mine]); } catch (e) {}
        }
        load.secondPass = files;
        sayLoad("[wv-test] SECOND PASS: " + files.cases + " cases of " + files.files + " suites again, " + files.reds.length + " red, "
            + secs(Date.now() - t0) + (files.reds.length ? ". The red ones (they keep something of the first pass):" : ""));
        for (const r of files.reds) sayLoad("[wv-test]   " + r.file + " :: " + r.title);
    }
    // The root's FIRST "after all" hook (the others are registered below): the reruns come before the
    // times file, the temp-file cleanup and the closing line.
    after(async function () {
        this.timeout(0);
        const me = this.test;
        await rerunFailures(load.failures.slice());
        if (SECOND_PASS && me && me.parent) await runSecondPass(me.parent);
        try { if (me) this.runnable(me); } catch (e) {}
    });
    /** The load machinery, for its guard (test/zz-load-guard.spec.js) and for a look from a debugger. */
    wvT.load = { lag, disk, pdfWork, stats: load, stepsLine, rerunAlone, rerunFailures, secondPass, recordFailure, keepForRerun, reporterCounts, countAsPassed,
        pauseWhileFlagged, isCleanupHook, isRootEachHook, LOAD_LAG_MS, LAG_CAP, CLEANUP_GRACE_MS, PAUSE_STALE_MS };

    // Per-file run times (WV_TEST_TIMES=<path>; scripts/spec-times.mjs merges
    // the file into test/spec-times.json, by which WV_TEST_SHARD balances its
    // parts): each top-level suite's WALL time, its hooks included, and its
    // tests' summed durations, written by a root `after` hook -- all top-level
    // suites have ended by then, and the reporter has not yet quit Zotero.
    let timesPath = "";
    try { if (Services.env.exists("WV_TEST_TIMES")) timesPath = Services.env.get("WV_TEST_TIMES"); } catch (e) {}
    const suiteTimes = [];
    if (timesPath) {
        runnerHooks.push((runner) => {
            const open = new Map();
            const topOf = (t) => { let s = t && t.parent; while (s && s.parent && !s.parent.root) s = s.parent; return s; };
            runner.on("suite", (s) => {
                if (s.parent && s.parent.root) open.set(s, { title: s.title, file: s._wvFile || null, t0: Date.now(), testMs: 0, failed: 0 });
            });
            runner.on("test end", (t) => {
                const r = open.get(topOf(t));
                if (r && typeof t.duration === "number") r.testMs += t.duration;
            });
            // A test or a hook that failed, also one that passes alone at the end: no green to remember (pick-specs --record).
            runner.on("fail", (t) => { const r = open.get(topOf(t)); if (r) r.failed++; });
            runner.on("suite end", (s) => {
                const r = open.get(s);
                if (!r) return;
                open.delete(s);
                // A pause for the maintainer (WV_TEST_PAUSE_FLAG) is not the file's time.
                suiteTimes.push({ title: r.title, file: r.file, ms: Date.now() - r.t0 - (s._wvPausedMs || 0), testMs: r.testMs, failed: r.failed });
            });
        });
        after(async function () {
            // A forward-slash path writes nothing on Windows (rules/tests.md).
            const p = Services.appinfo.OS === "WINNT" ? timesPath.replace(/\//g, "\\") : timesPath;
            const rec = { zotero: Zotero.version, platform: Services.appinfo.OS, at: new Date().toISOString(), suites: suiteTimes };
            let line = "[wv-test] spec times: " + suiteTimes.length + " suites -> " + p;
            try { await IOUtils.writeUTF8(p, JSON.stringify(rec, null, 1)); }
            catch (e) { line = "[wv-test] spec times NOT written to " + p + ": " + e; }
            try { Zotero.debug(line); } catch (e) {}
            try { if (typeof globalThis.debug === "function") globalThis.debug(line); } catch (e) {}
        });
    }

    // Retries on CI (MJT 2026-11-20, after Zotero's own CI: `runtests.sh -r 3`,
    // zotero d3509ae25, and every retry logged, dfd745c5d). On CI every test
    // gets up to CI_RETRIES more attempts: set on the root suite here, before
    // any spec file defines its suites, so each inherits it (Mocha copies a
    // parent's retries into a child as it is added). Locally none: a flake must
    // show. A hook's failure is never retried. Every retry is logged with the
    // failed attempt's error (wvT.retryLines) -- the scaffold's log, Zotero's debug
    // output, the quit trace -- and test.yml copies those lines into the job's
    // summary; the closing line counts them. A budget caps a run's retried
    // attempts: a broken build retrying each failure up to its timeout would
    // outlast the job's 30 min.
    const CI_RETRIES = 2, RETRY_BUDGET = 10;
    let onCI = false;
    try { onCI = Services.env.exists("CI"); } catch (e) {}
    if (onCI && M && typeof M.retries === "function") { try { M.retries(CI_RETRIES); } catch (e) {} }
    const say = (line) => {
        try { Zotero.debug(line); } catch (e) {}
        try { if (typeof globalThis.debug === "function") globalThis.debug(line); } catch (e) {}
        traceWrite(line);
    };
    let retryAttempts = 0, budgetSaid = false;
    runnerHooks.push((runner) => {
        runner.on("retry", (test, err) => {
            retryAttempts++;
            const title = test.fullTitle();
            if (wvT.retried.indexOf(title) < 0) wvT.retried.push(title);
            for (const line of wvT.retryLines((test.currentRetry() + 1) + "/" + test.retries(), title, err)) say(line);
        });
    });
    beforeEach(function () {
        if (retryAttempts < RETRY_BUDGET) return;
        const t = /** @type {any} */ (this.currentTest);
        if (t && typeof t.retries === "function" && t.retries() > 0) t.retries(0);
        if (!budgetSaid) { budgetSaid = true; say("[wv-test] retry budget spent (" + RETRY_BUDGET + " retried attempts): no more retries in this run"); }
    });

    // Zotero can start the plugin twice: Zotero.Plugins.init() listens to installs before it asks for the list of add-ons,
    // and the runner installs Weavero just then. Two Weaveros then run for the whole job, and ten cases far apart went red,
    // none of them saying why (dupinst145: GitHub, Windows 11.0, 2026-12-26). Zotero names each start in its debug output,
    // kept from its start (`debug.store`, zotero-plugin.config.ts) and read here, as the page loads and before any test:
    // the specs that stop and start the plugin on purpose come later and are not in it.
    const REASON = { APP_STARTUP: 1, ADDON_ENABLE: 3, ADDON_INSTALL: 5, ADDON_UPGRADE: 7, ADDON_DOWNGRADE: 8 };
    /** What Zotero's debug lines say of the plugin's starts: how many, and `twice`, the reasons of the starts that had no
     *  stop between them (null when there are none such). */
    wvT.pluginStarts = (lines) => {
        let count = 0, open = [], twice = null;
        for (const l of lines) {
            const m = /Calling bootstrap method '(startup|shutdown)' for plugin weavero@mjthoraval version \S+ with reason (\w+)/.exec(String(l));
            if (!m) continue;
            if (m[1] === "shutdown") { open = []; continue; }
            count++;
            open.push(REASON[m[2]] || m[2]);
            if (open.length > 1) twice = open.slice();
        }
        return { count, twice };
    };
    /** Ends the run once the test under way is over: what follows would only fail for the same reason. */
    wvT.stopRun = () => { if (RUNNER) RUNNER.abort(); };
    const D = /** @type {any} */ (Zotero).Debug;
    try {
        wvT.startsSeen = wvT.pluginStarts(D.getConsoleViewerOutput());
        if (D.storing) { D.setStore(false); D.clear(); }
    }
    catch (e) { wvT.startsSeen = { count: 0, twice: null }; }
    if (!wvT.startsSeen.count) say("[wv-test] how often Zotero started Weavero is not known: its debug output names no start");

    // Zotero in front, as when somebody uses it. With no window manager (GitHub's Ubuntu) nothing comes to the front once
    // the window that was there has closed: no window of Zotero's has the keyboard, and the window system closes the next
    // menu or panel as it opens (wvT.menuOpen; 2026-12-24). The window opened or used last, as a window manager has it: with
    // the main window put before the Settings just opened, their popups closed. Only there: on a desktop it would take the
    // front from the program somebody works in. WV_TEST_FRONT: the same screen, simulated.
    let toFront = onCI;
    try { if (Services.env.exists("WV_TEST_FRONT")) toFront = true; } catch (e) {}
    // The mouse pointer in the screen's corner: it starts in the middle, and with no window manager the keyboard follows it
    // when no window was given it. A menu that opens under it then takes the keyboard from its own window, and is closed.
    const park = () => {
        // Windows and macOS have a window manager, and something of their own in that corner.
        if (!Zotero.isLinux) return;
        try {
            const w = /** @type {any} */ (Zotero.getMainWindow()), u = w.windowUtils, k = w.devicePixelRatio;
            u.sendNativeMouseEvent(Math.round(w.screen.width * k) - 1, Math.round(w.screen.height * k) - 1, u.NATIVE_MOUSE_MESSAGE_MOVE, 0, 0, w.document.documentElement);
        }
        catch (e) { say("[wv-test] the pointer stays where it is: " + e); }
    };
    if (toFront) before(park);
    if (toFront) beforeEach(async function () {
        park();   // A test may have moved it.
        const w = /** @type {any} */ (Services.wm.getMostRecentWindow(null));
        if (!w || w.closed || Services.focus.activeWindow === w) return;
        try { w.focus(); } catch (e) { return; }
        await wvT.waitFor(() => (Services.focus.activeWindow === w ? true : null), 1000, 25);
    });

    // No suite and no test starts while a main window an earlier one closed is still in Zotero's list: many specs wait for
    // `w.closed` alone, and the next one's `win = Zotero.getMainWindow()` could be that window (wvT.closedMainWindowsGone).
    // First of each suite's own "before all" hooks: the root's beforeEach comes after them.
    async function closedGone() {
        if (!(await wvT.closedMainWindowsGone())) say("[wv-test] a closed main window is still in Zotero's list");
    }
    before(function () {
        const walk = (s) => {
            for (const c of s.suites || []) {
                if (c.pending) continue;
                c.beforeAll("closed main windows gone", closedGone);
                c._beforeAll.unshift(c._beforeAll.pop());
                walk(c);
            }
        };
        if (this.test && this.test.parent) walk(this.test.parent);
    });
    beforeEach(closedGone);

    before(async function () {
        // Zotero's OWN readiness, beyond the plugin's: on a fresh profile the
        // bundled files (translators, styles) install right after startup
        // with long DB writes, the main window's pane comes up on its own
        // promise, and the items tree loads after that. The first spec's
        // `saveTx` waited 20 s on the DB lock once the fixed 8 s startup
        // delay became a readiness wait (2026-10-08). Wait for all three.
        this.timeout(90000);
        // On a Zotero with its own windows: `this.skip()` in a spec's `before`
        // would come after its hooks had started, so the list is applied here.
        if (wvT.nativeWindows()) {
            const retired = (x) => wvT.NATIVE_RETIRED.some(re => re.test(x.fullTitle()));
            const walk = (s) => {
                if (retired(s)) {
                    s.pending = true;
                    for (const h of ["_beforeAll", "_afterAll", "_beforeEach", "_afterEach"]) { if (Array.isArray(s[h])) s[h].length = 0; }
                }
                for (const t of s.tests || []) { if (retired(t)) t.pending = true; }
                for (const c of s.suites || []) walk(c);
            };
            if (this.test && this.test.parent) walk(this.test.parent);
        }
        const Z = /** @type {any} */ (Zotero);
        try { await Z.Schema.schemaUpdatePromise; } catch (e) {}
        try { await Z.uiReadyPromise; } catch (e) {}
        try {
            const win = Zotero.getMainWindow();
            const iv = win && win.ZoteroPane && win.ZoteroPane.itemsView;
            if (iv && typeof iv.waitForLoad === "function") await iv.waitForLoad();
        } catch (e) {}
        // A no-op transaction: returns once no other transaction holds the DB.
        try { await Zotero.DB.executeTransaction(async () => {}); } catch (e) {}
        // The first window's first filter apply is part of "the main window as wired": it sets
        // `_wvLastLibraryID` and installs the items view's and row provider's first-apply patches
        // (window-wiring.spec.js, NOT_ON_SECOND: 9 marks). It is run by an EVENT (the items tree's
        // observer, a setFilter, a collection change), and a profile with no items gives such an
        // event only when the tree happens to mutate after the plugin wired its observer: on
        // Zotero 10 one start in five probe runs had none, nor any in the next 30 s, and the
        // recording then lacked the 9 marks ("matches the recording" red; 2026-12-13, probe
        // runs fhp1n1-n4 and fhp1p1). Give the event a moment, then run the apply ourselves, so
        // the recording no longer depends on whether a start happened to have one.
        try {
            const w0 = Zotero.getMainWindow();
            const p0 = wvT.plugin();
            const applied = () => typeof w0._wvLastLibraryID === "number";
            if (w0 && p0 && !applied()) {
                await wvT.waitFor(applied, 2000);
                if (!applied() && typeof p0._applyItemsListFilter === "function") p0._applyItemsListFilter();
            }
        } catch (e) {}
        // The main window as wired, before any spec uses it.
        try { wvT.mainAtStart = wvT.wiringSnapshot(Zotero.getMainWindow()); } catch (e) {}
        // The collections column with its tree whole in the first window, as the specs that read
        // its rows at its bottom (the Group Libraries line, the Feeds row) need it. The default
        // bookmarks layout, the tabs (bm-layouts.ts, MJT 2026-12-06), on its Collections view:
        // the window's state from nothing (no saved view, every folder closed). The layouts'
        // specs set their own state and put this back. Specs that set no layout depend on the
        // default's toolbar (two rows with the tabs' strip) and tree height: group-libraries-fold,
        // hidden-collections, collections-tree-aids (rerun them when the default changes).
        try {
            const p = wvT.plugin();
            if (p && typeof p._wvBmpRestore === "function") p._wvBmpRestore(Zotero.getMainWindow(), null);
        } catch (e) {}
        // The trials (prefs-table.ts `devOnly` rows with `def: true`) are off by default on a
        // release ("1.3.0") and, with `betaOff`, on a public beta (MJT 2026-11-28): the specs
        // run them on, as on every other pre-release build, and the ones about "off" turn them
        // off themselves. User values only, cleared in the root `after`: the default branch
        // stays the build's (prefs-registry.spec.js checks it). Until 1.3.0 this covered the
        // public beta's folders alone, and the release tree's suite went red on every spec that
        // assumed a trial on (the 1.3.0 release gate, 2026-12-08).
        try {
            const p = wvT.plugin();
            const table = p && typeof p._wvPrefsTable === "function" ? p._wvPrefsTable() : {};
            const B = Services.prefs.getBranch("extensions.zotero.weavero.");
            for (const k of Object.keys(table)) {
                const row = table[k];
                if (!row || !row.devOnly || row.def !== true) continue;
                if (B.prefHasUserValue(k) || Zotero.Prefs.get("weavero." + k) !== false) continue;
                Zotero.Prefs.set("weavero." + k, true);
                trialsSet.push(k);
            }
            // fixed-wait: the trials' own pref observers apply on a debounce before the first spec.
            if (trialsSet.length) await new Promise((r) => setTimeout(r, 300));
        } catch (e) {}
    });

    // The browser's storage, opened once before the first test. In a fresh profile (every run's) its first use makes Gecko
    // create storage.sqlite and storage/ls-archive.sqlite, about 24 writes that each wait for the disk, and the main thread
    // is held until the last one: 0.1 s, or 19 to 23 s on a loaded disk (2026-12-24, 11.0 and 10.0.11, Weavero off too).
    // The first use is Zotero's: reader.js reads localStorage as it loads (util-deprecate's `config`), so whichever test
    // first showed a PDF, in the item pane or in a tab, paid for it. Asked here for the reader's own page, as it does.
    before(function () {
        this.timeout(0);   // the main thread is held meanwhile: a limit could only fail the whole run once it is over
        const t0 = Date.now();
        let error = null;
        // Gecko gives one request up after 50 s (LSObject.cpp, FAILSAFE_CANCEL_SYNC_OP_MS) and goes on making the files: ask again.
        for (let n = 0; n < 4 && wvT.storageOpenedIn === null; n++) {
            try {
                const reader = Services.scriptSecurityManager.createContentPrincipal(Services.io.newURI("resource://zotero/reader/reader.html"), {});
                void /** @type {any} */ (Services).domStorageManager.createStorage(/** @type {any} */ (Zotero.getMainWindow()), reader, reader, "").length;
                wvT.storageOpenedIn = Date.now() - t0;
            }
            catch (e) { error = e; }
        }
        if (wvT.storageOpenedIn === null) say("[wv-test] the browser's storage was not opened: " + error);
        if (Date.now() - t0 > 1000) say("[wv-test] the browser's storage took " + (Date.now() - t0) + " ms to open");
    });

    // The browser's history files (places.sqlite, favicons.sqlite), opened once before the first test, for the same reason.
    // About three minutes after the start Gecko sends its daily "idle" notice; its database clean-up then opens the history
    // and, in a fresh profile (every run's), makes both files ON THE MAIN THREAD: 0.02 s, or 27 s on a loaded disk, in
    // whichever test was running (2026-12-26, 11.0 and 10.0.11). Only these files, which are the browser's own: neither
    // Zotero nor Weavero uses its history. A slowness of ours is not hidden by it.
    before(function () {
        this.timeout(0);   // as above
        const t0 = Date.now();
        try {
            // Asking for the state opens the database; making the service alone does not.
            void /** @type {any} */ (Components.classes)["@mozilla.org/browser/nav-history-service;1"]
                .getService(Components.interfaces.nsINavHistoryService).databaseStatus;
            wvT.historyOpenedIn = Date.now() - t0;
        }
        catch (e) { say("[wv-test] the browser's history files were not opened: " + e); }
        if (Date.now() - t0 > 1000) say("[wv-test] the browser's history files took " + (Date.now() - t0) + " ms to open");
    });

    // No run opens a page or a file with the system's own program. A test whose stub was missing started LibreOffice on
    // the lab's runners (their handler for a web address), which stayed there for days: ten processes of four runs of
    // 2026-12-22 were found on 2026-12-26, and connections-section held its lane until the cap. What is asked is kept in
    // wvT.notOpened and said in the log, with the test's name. A spec that looks at the address stubs the call itself,
    // as before: it puts this one back.
    let running = "(before the first test)";
    runnerHooks.push((runner) => { runner.on("test", (t) => { running = t.fullTitle(); }); });
    const realOpeners = {};
    before(function () {
        for (const by of ["launchURL", "launchFile"]) {
            const Z = /** @type {any} */ (Zotero);
            if (typeof Z[by] !== "function") continue;
            realOpeners[by] = Z[by];
            Z[by] = (what) => {
                wvT.notOpened.push({ by, what: String(what), test: running });
                say("[wv-test] not opened: Zotero." + by + " " + String(what).slice(0, 300) + " :: " + running);
            };
        }
    });
    after(function () { Object.assign(Zotero, realOpeners); });

    after(async function () {
        disk.closed = true;
        // Not waited for: a disk that stands still would hold the run's end. Zotero's quit waits for it.
        if (disk.db) disk.db.close().catch(() => {});
        for (const k of trialsSet.splice(0)) { try { Zotero.Prefs.clear("weavero." + k); } catch (e) {} }
        // Temp files the helpers created.
        for (const p of tempFiles.splice(0)) { try { await IOUtils.remove(p); } catch (e) {} }
    });

    // Memory growth, by test: the parent process's resident size after each
    // test, a line in the quit trace whenever it grew by 64 MB or more since
    // the last test ("MEMGROW +<delta> <now> MB :: <test>"). The CI runners'
    // Zotero reached 5-11 GB over a run (2026-11-03: Ubuntu beta 10.7 GB,
    // Windows' second half 7.9 GB, macOS 6 GB -- where a 7 GB runner killed
    // it, silently); which tests grow it is the question.
    // NOT awaited (2026-11-30): this hook awaited requestProcInfo(), which walks the system's processes, and
    // on a loaded machine that took over the hook's 10 s -- a ROOT "after each" hook, so Mocha ended the
    // whole run there (dev.118, Zotero 11: test 392 of ~2,835). The probe now runs beside the suite: one at a
    // time, a test whose probe would overlap the previous one's is skipped, and the hook itself is synchronous.
    let memLast = 0, memBusy = false;
    afterEach(function () {
        if (memBusy) return;
        const t = this.currentTest;
        const title = t ? t.fullTitle() : "?";
        let p;
        try { p = ChromeUtils.requestProcInfo(); } catch (e) { return; }
        memBusy = true;
        p.then((info) => {
            memBusy = false;
            const now = Math.round(((info && info.memory) || 0) / 1048576);
            const d = now - memLast;
            if (memLast && d >= 64) {
                const line = "MEMGROW +" + d + " " + now + " MB :: " + title;
                try { Zotero.debug("[wv-test] " + line); } catch (e) {}
                traceWrite(line);
            }
            memLast = now;
        }, () => { memBusy = false; });
    });

    // Zotero.crash() stays set for the session, and from then on every main
    // window opened stops at a startup-error dialog: a failed note save erased
    // from under a spec's editor read as 13 failures 60 tests later, from the
    // first second-window test on (2026-11-04). Say when it happened, once:
    // the suspect is this test, or the spec teardown just before it.
    let crashSeen = false;
    afterEach(function () {
        if (crashSeen || !Zotero.crashed) return;
        crashSeen = true;
        const t = this.currentTest;
        // Zotero.crash() logs what led to it and its own stack: the last entries.
        let why = "";
        try { why = (Zotero.getErrors(true) || []).slice(-6).map((e) => String(e).slice(0, 700)).join(" || "); } catch (e) {}
        const line = "ZOTERO CRASHED, first seen after: " + (t ? t.fullTitle() : "?") + " :: " + why;
        traceWrite(line);
        try { Zotero.debug("[wv-test] " + line); } catch (e) {}
        try { if (typeof globalThis.debug === "function") globalThis.debug("[wv-test] " + line); } catch (e) {}
    });

    // A retried attempt (wvT.ciRetries), logged as it ends: which test, which
    // attempt, how it went -- Zotero's runner prints "(passed on retry N)".
    afterEach(function () {
        // `currentRetry()` is public in Mocha, protected in its typings.
        const t = /** @type {any} */ (this.currentTest);
        let k = 0;
        try { k = t && typeof t.currentRetry === "function" ? t.currentRetry() : 0; } catch (e) {}
        if (!k) return;
        const title = t.fullTitle();
        if (wvT.retried.indexOf(title) < 0) wvT.retried.push(title);
        const line = "[wv-test] retry " + k + " ended (" + (t.state || "?") + "): " + title;
        try { Zotero.debug(line); } catch (e) {}
        try { if (typeof globalThis.debug === "function") globalThis.debug(line); } catch (e) {}
    });

    // The closed main windows still in memory when the run ends, after a forced collection: a line of figures, never a
    // red. Weak references, so the count keeps none. Zotero 11 keeps them itself, by its list for Reopen Closed Window
    // (Zotero.Session's `_closed`): counted again with that list emptied, the run being over.
    const closedMain = [];
    const onWindow = { observe(w, topic) {
        try {
            if (topic !== "domwindowclosed") return;
            if (/\/zoteroPane\.xhtml$/.test(w.location.href)) closedMain.push(Cu.getWeakReference(w));
            else if (/\/reader\.xhtml$/.test(w.location.href)) wvT.readerWindowsClosed++;
        } catch (e) {}
    } };
    const mainNow = () => Zotero.getMainWindows().filter((w) => w && !w.closed).length;
    let mainFirst = 0;
    before(function () { mainFirst = mainNow(); Services.ww.registerNotification(onWindow); });
    after(async function () {
        this.timeout(0);
        let line;
        try {
            Services.ww.unregisterNotification(onWindow);
            // A window closed a moment ago is let go of some seconds later: collected for 10 s at most, until none is left.
            const inMemory = async () => {
                let left = closedMain.length;
                for (const end = Date.now() + 10000; left && Date.now() < end;) {
                    for (let i = 0; i < 6; i++) {
                        await new Promise((r) => Cu.schedulePreciseGC(() => r(true)));
                        Cu.forceCC();
                    }
                    left = closedMain.filter((r) => { try { return !!r.get(); } catch (e) { return false; } }).length;
                }
                return left;
            };
            const kept = await inMemory();
            const S = /** @type {any} */ (Zotero).Session;
            let listed = 0;
            if (S && typeof S.takeLastClosed === "function") for (let c = S.takeLastClosed(); c; c = S.takeLastClosed()) if (c.window) listed++;
            line = "[wv-test] main windows: " + (closedMain.length + mainNow() - mainFirst) + " opened, " + closedMain.length + " closed, "
                + kept + " closed ones still in memory after a forced collection"
                + (listed ? "; " + await inMemory() + " with Zotero's own list of closed windows emptied (" + listed + " in it)" : "");
        }
        catch (e) { line = "[wv-test] main windows: not counted: " + e; }
        sayLoad(line);
    });

    after(function () {
        // Every pending test must be on the allowlist: the suite used to skip
        // silently exactly when a regression removed what a spec needed.
        const root = this.test && this.test.parent;
        if (!root) return;
        const pending = [];
        const walk = (s) => {
            for (const t of s.tests || []) {
                let p = false;
                try { p = !!(t.pending || (typeof t.isPending === "function" && t.isPending())); } catch (e) {}
                if (p) pending.push(t.fullTitle());
            }
            for (const c of s.suites || []) walk(c);
        };
        walk(root);
        const nativeRetired = wvT.nativeWindows() ? wvT.NATIVE_RETIRED : [];
        const unlisted = pending.filter(title => !wvT.PENDING_ALLOWLIST.some(a => a.re.test(title)) && !nativeRetired.some(re => re.test(title)));
        // Into the scaffold's log (its `debug` channel), so a run's pending
        // tally is visible next to the pass/fail count.
        // The load figures (the "loaded machine" section above): failures under load and what their rerun
        // alone gave, budgets stretched by the machine's lag, slow cleanups, root hooks that failed without
        // ending the run, spec files that started after a failed cleanup, time paused for the maintainer.
        const underLoad = load.failures.filter((f) => f.underLoad);
        const passedAlone = load.reruns.filter((r) => r.verdict === "passed alone").length;
        const line = "[wv-test] pending: " + pending.length + ", allowlisted: " + (pending.length - unlisted.length) + ", unlisted: " + unlisted.length
            + ", retried: " + wvT.retried.length + (retryAttempts ? " (" + retryAttempts + " retried attempts)" : "")
            + ", under load: " + underLoad.length + ", flakes under load: " + passedAlone
            + (load.reruns.length ? " (" + passedAlone + " passed alone on rerun, " + (load.reruns.length - passedAlone) + " failed again)" : "")
            + ", machine lag: " + secs(lag.total()) + " (database held: " + secs(lag.db()) + ")"
            + ", stalls of 10 s or more: " + lag.long.length + ", stretched: " + load.stretched.length + ", slow cleanups: " + load.slowCleanups.length
            + ", root hook failures: " + load.rootHookFailures.length + ", dirty starts: " + load.dirtyStarts.length
            + (load.pauses ? ", paused: " + load.pauses + "x, " + (load.pausedMs / 60000).toFixed(1) + " min" : "");
        try { Zotero.debug(line); } catch (e) {}
        try { if (typeof globalThis.debug === "function") globalThis.debug(line); } catch (e) {}
        const stood = lag.longLine(lag.long);
        if (stood) sayLoad(stood);
        // A test that passed only when rerun alone is green in the count, so it is said apart, loudly: a
        // flake to fix, not a pass to forget (gate.py and runq.py print this line in their verdict).
        if (passedAlone) {
            const flakes = load.reruns.filter((r) => r.verdict === "passed alone").map((r) => r.title);
            sayLoad("[wv-test] FLAKES UNDER LOAD: " + passedAlone + " -- failed under load, passed only when rerun alone; each is a flake to fix: "
                + flakes.join(" | "));
        }
        // One line per failure under load, so a reader of the log sees which reds the machine explains.
        for (const f of underLoad) {
            const rr = load.reruns.find((r) => r.title === f.title);
            const l2 = "[wv-test] under load (lag " + secs(f.lag) + ", longest stall " + secs(f.stall) + "): " + f.title + " -- "
                + (rr ? rr.verdict + " " + rr.detail : (f.kind === "test" ? "not rerun (over the " + RERUN_MAX + "-rerun cap)" : "a \"" + f.kind + "\" hook, not rerun"));
            try { if (typeof globalThis.debug === "function") globalThis.debug(l2); } catch (e) {}
        }
        if (unlisted.length) {
            throw new Error("pending tests without an allowlisted reason (test/000-helpers.spec.js):\n  - "
                + unlisted.join("\n  - "));
        }
    });
})();

describe("Weavero — harness readiness", () => {
    it("Zotero started the plugin once, or the second start was left out", function () {
        const twice = wvT.startsSeen.twice;
        if (!twice) return;
        // Since src/bootstrap.js has `Zotero.Weavero.from`, the second start is left out there: one instance, the run goes on.
        if (/** @type {any} */ (Zotero).Weavero?.from) {
            globalThis.debug("[wv-test] Weavero was started twice by Zotero: reasons " + twice.join(", ") + ". One instance runs: the second start was left out");
            return;
        }
        this.retries(0);
        const what = "Weavero was started twice by Zotero: reasons " + twice.join(", ") + ". Two instances run in this Zotero, so the"
            + " run stops here: its other tests would fail for that alone. Not a fault of the code under test; run the job again";
        globalThis.debug("[wv-test] " + what);
        wvT.stopRun();
        assert.fail(what);
    });

    it("the count of starts: a stop between two is no double start, nor is another plugin's", () => {
        const line = (method, reason, id = "weavero@mjthoraval") => "(3)(+0000001): Calling bootstrap method '" + method + "' for plugin " + id + " version 1.0 with reason " + reason;
        const of = (...lines) => wvT.pluginStarts(lines);
        assert.deepEqual(of(), { count: 0, twice: null });
        assert.deepEqual(of(line("install", "ADDON_INSTALL"), line("startup", "ADDON_INSTALL")), { count: 1, twice: null });
        assert.deepEqual(of(line("startup", "APP_STARTUP"), line("shutdown", "ADDON_DISABLE"), line("startup", "ADDON_ENABLE")), { count: 2, twice: null });
        assert.deepEqual(of(line("startup", "APP_STARTUP"), line("startup", "APP_STARTUP", "other@test")), { count: 1, twice: null });
        assert.deepEqual(of(line("startup", "APP_STARTUP"), line("startup", "ADDON_UPGRADE")), { count: 2, twice: [1, 7] });
    });

    it("the plugin loaded and its init settled before the suite started", () => {
        const Z = /** @type {any} */ (Zotero);
        assert.isOk(Z.Weavero && Z.Weavero.plugin, "Zotero.Weavero.plugin");
        assert.strictEqual(Z._weaveroReady, true, "Zotero._weaveroReady (index.ts raises it when init settles; the runner waits for it)");
        assert.isNotOk(Z._weaveroInitError, "init rejected: " + Z._weaveroInitError);
        assert.isOk(Z.Weavero.lib, "Zotero.Weavero.lib");
        assert.isFunction(globalThis.wvT && globalThis.wvT.absent, "the shared helpers are a global");
    });

    // The first test that shows a PDF would else wait for the disk with the main thread held (the root `before` above).
    it("the browser's storage is open before the first test", async function () {
        assert.isNumber(wvT.storageOpenedIn, "opened by the root before");
        for (const f of [["storage.sqlite"], ["storage", "ls-archive.sqlite"]])
            assert.isTrue(await IOUtils.exists(PathUtils.join(PathUtils.profileDir, ...f)), f.join("/") + " is made");
    });

    it("the browser's history files are open before the first test", async function () {
        assert.isNumber(wvT.historyOpenedIn, "opened by the root before");
        for (const f of ["places.sqlite", "favicons.sqlite"])
            assert.isTrue(await IOUtils.exists(PathUtils.join(PathUtils.profileDir, f)), f + " is made");
    });

    // example.invalid: no such site (RFC 2606), should the net be missing.
    it("a page or a file asked of the system is noted, not opened", function () {
        const n = wvT.notOpened.length, title = this.test && this.test.fullTitle();
        Zotero.launchURL("https://example.invalid/wv-not-opened");
        assert.deepEqual(wvT.notOpened.splice(n), [{ by: "launchURL", what: "https://example.invalid/wv-not-opened", test: title }]);
        Zotero.launchFile("/wv-not-opened");
        assert.deepEqual(wvT.notOpened.splice(n), [{ by: "launchFile", what: "/wv-not-opened", test: title }]);
    });
});

// The heartbeat sees the main thread only: a database write that waits on a busy disk leaves it free, while all that
// reads the database queues behind it (people-attrows, 2026-12-23: 2 to 6 s a transaction, "machine lag 0.0 s").
describe("Weavero — harness: a wait's budget does not count the time a database transaction is held", () => {
    it("what comes once a long transaction ends is waited for; a wait with the database free ends at its budget", async function () {
        this.timeout(30000);
        let done = false;
        // fixed-wait: the write held for a set time IS the case.
        const held = Zotero.DB.executeTransaction(async () => { await new Promise((r) => setTimeout(r, 4000)); }).then(() => { done = true; });
        const got = await wvT.waitFor(() => done, 2000, 20);
        await held;
        assert.isTrue(got, "the wait of 2 s outlasted the transaction of 4 s");
        await wvT.waitFor(() => !Zotero.DB.inTransaction(), 10000, 20);
        const b = Date.now();
        assert.isNull(await wvT.waitFor(() => false, 1000, 20));
        assert.isBelow(Date.now() - b, 3000, "not longer than its budget otherwise");
    });
});

// wvT.waitFor's predicate is synchronous: one that returns a promise used to end the wait at
// once (a promise is truthy), so the test waited for nothing (T5 waitfor-audit, 2026-12-20).
describe("Weavero — harness: wvT.picture asks again for a refused picture", () => {
    const refusal = () => new (/** @type {any} */ (Components).Exception)("", 0x80460003);   // NS_ERROR_LOSS_OF_SIGNIFICANT_DATA
    /** A window whose first `no` pictures are refused. */
    const windowOf = (no, asked) => ({ browsingContext: { currentWindowGlobal: { drawSnapshot: async (...a) => {
        asked.push(a);
        if (asked.length <= no) throw refusal();
        return "picture " + asked.length;
    } } } });
    it("refused twice, given the third time, each time asked for the same; one given at once is asked for once", async () => {
        const asked = [], once = [];
        assert.strictEqual(await wvT.picture(windowOf(2, asked), "rect", 2, "black"), "picture 3");
        assert.deepEqual(asked, [["rect", 2, "black"], ["rect", 2, "black"], ["rect", 2, "black"]]);
        assert.strictEqual(await wvT.picture(windowOf(0, once), "rect"), "picture 1");
        assert.deepEqual(once, [["rect", 1, "white"]]);
    });
    it("always refused: it ends, and the error names the refusal", async () => {
        let e = null;
        try { await wvT.picture(windowOf(Infinity, []), "rect", 1, "white", 120); } catch (x) { e = /** @type {any} */ (x); }
        assert.ok(e, "it threw");
        assert.match(e.message, /^no picture of the window, refused \d+ times, asked for .*: .*NS_ERROR_LOSS_OF_SIGNIFICANT_DATA/);
        try { await wvT.picture(/** @type {any} */ ({ ...windowOf(Infinity, []), innerWidth: 900, innerHeight: 600 }), { x: 5, y: 7, width: 292, height: 0 }, 1, "white", 120); } catch (x) { e = /** @type {any} */ (x); }
        assert.include(e.message, "asked for 292 x 0 at 5, 7 of 900 x 600: ", "and the rectangle asked for");
    });
    it("an error without a message says what it is; one with a message, its message", () => {
        assert.strictEqual(refusal().message, "", "fixture: an error without a message");
        assert.match(wvT.errorText(refusal()), /^no message; .*NS_ERROR_LOSS_OF_SIGNIFICANT_DATA/);
        assert.strictEqual(wvT.errorText(new Error("what")), "what");
        for (const e of [undefined, null, "", {}, new Error("")]) assert.match(wvT.errorText(e), /^no message; ./, String(e));
    });
});

describe("Weavero — harness: the steps of a case are said when it was long", () => {
    it("a quick case says nothing; a long one says each step, and which it was in at its end, once", () => {
        const r = { fullTitle: () => "wv steps case" }, line = wvT.load.stepsLine;
        const step = wvT.steps({ test: r });
        step("read"); step("write");
        assert.strictEqual(line(r), "", "quick");
        /** @type {any} */ (r)._wvSteps.t0 -= 6000;   // as if it had begun 6 s earlier
        step("erase");
        assert.match(line(r), /^\[wv-test\] steps \(6\.\d s\): \+0\.0 s read \| \+0\.0 s write \| \+6\.\d s erase; in the last, "erase", for 0\.\d s: wv steps case$/);
        assert.strictEqual(line(r), "", "once");
        assert.strictEqual(line({ fullTitle: () => "no steps" }), "", "a case without steps");
    });
});

describe("Weavero — harness: a disk that stands still is named, and turns no red into a green", () => {
    it("an overdue case fails at its own limit, with the time of a small write beside the lag; a quick one times none", async () => {
        const { disk, lag } = wvT.load, real = disk.write, MochaNS = /** @type {any} */ (globalThis).Mocha;
        // The harness's own write may be under way, on a disk that does stand still: set aside, never waited for.
        const own = disk.open, list = disk.writes;
        disk.open = null;
        disk.writes = [];
        let writes = 0, end = () => {};
        const still = new Promise((r) => { end = () => r(undefined); });
        const run = (ms, fn) => {
            const r = new MochaNS.Runnable("wv disk case", fn);
            r.timeout(ms);
            const t0 = lag.now(), l0 = lag.total();
            return new Promise((res) => r.run((e) => res({ e, took: lag.now() - t0, lag: lag.total() - l0 })));
        };
        disk.write = () => { writes++; return still; };
        try {
            const quick = await run(2000, async () => {});
            assert.deepEqual([quick.e, writes], [undefined, 0], "quick: passed, no write");
            const slow = await run(600, () => new Promise(() => {}));
            assert.match(String(slow.e && slow.e.message), /^Timeout of 600ms exceeded.*machine lag \d+ ms, one small disk write 0\.\d s and not ended\]$/s);
            assert.strictEqual(writes, 1, "one write, from half the limit on");
            assert.isBelow(slow.took - slow.lag, 1000, "at its limit: the disk's time adds nothing");
        }
        finally {
            end();
            disk.write = real;
            await wvT.waitFor(() => !disk.open || null, 1000, 10);
            disk.open = own && !own.ended ? own : null;
            disk.writes = list;
        }
    });

    // How long it takes is the disk's: 11 to 19 s at times (2026-12-26), when a case that waited for it to end was red.
    it("the real write is taken without an error, however long the disk needs", async () => {
        const { disk, lag } = wvT.load, t0 = lag.now();
        disk.time();
        await wvT.waitFor(() => !disk.open || null, 1000, 20);
        assert.isFalse(disk.closed, "no error (the log says which)");
        assert.match(disk.said(t0), /^, one small disk write \d+\.\d s( and not ended)?$/, "timed");
    });
});

describe("Weavero — harness: wvT.waitFor after one long stall", () => {
    /** The page's thread held for `ms`, as a stalled machine holds it. */
    const hold = (ms) => { const end = performance.now() + ms; while (performance.now() < end) { /* held */ } };
    it("a stall longer than the stretch: what comes just after it is still seen; what never comes ends the wait", async () => {
        let there = false, stop = 0;
        setTimeout(() => { hold(1200); stop = performance.now(); setTimeout(() => { there = true; }, 60); }, 0);
        assert.isTrue(await wvT.waitFor(() => there, 150, 10), "seen after the stall");
        setTimeout(() => { hold(1200); stop = performance.now(); }, 0);
        assert.isNull(await wvT.waitFor(() => false, 150, 10), "never there: null");
        assert.isBelow(performance.now() - stop, 5000, "and soon: the budget once more, not for ever");
    });
});

describe("Weavero — harness: at a time limit the log says what Zotero's PDF worker is at, and the open windows", () => {
    it("every open window, a dialog with its text; one that cannot be read is no error", () => {
        const { windows } = wvT.load.pdfWork, el = (t) => ({ textContent: t }), at = { infoTitle: el("Warning"), infoBody: el("A script\n is busy") };
        const asks = { document: { documentURI: "chrome://x/commonDialog.xhtml", title: "T", documentElement: { getAttribute: () => null, textContent: "" }, getElementById: (i) => at[i],
            querySelector: () => ({ getButton: (b) => ({ accept: { label: "Stop" }, cancel: { label: "Wait" }, extra1: { label: "No", hidden: true } })[b] }) }, windowUtils: { isInModalState: () => false } };
        const held = { document: { documentURI: "chrome://x/main.xhtml", title: "Main", documentElement: { getAttribute: () => "main" }, querySelector: () => null }, windowUtils: { isInModalState: () => true } };
        assert.deepEqual(windows([held, asks, {}, null]), ['window main, "Main", held by a dialog', 'window chrome://x/commonDialog.xhtml, "T", a dialog: Warning A script is busy [Stop] [Wait]', 'window ?, ""', 'window ?, ""']);
        assert.lengthOf(windows(new Array(20).fill(held)), 13);
        const now = windows([...Services.wm.getEnumerator(null)]);
        assert.isTrue(now.some((l) => l.startsWith("window navigator:browser, ")), now.join("\n"));
    });
    it("its queue and the answers waited for, by name; a worker of another make is no error", async () => {
        const { pdfWork } = wvT.load, asked = pdfWork.asked;
        /** @type {any} */
        const W = { _queue: [1, 2], _processingQueue: true, _waitingPromises: {}, _lastPromiseID: 0,
            _query() { this._waitingPromises[++this._lastPromiseID] = {}; return new Promise(() => {}); } }, query = W._query;
        pdfWork.asked = new Map();
        try {
            const off = pdfWork.watch(W);
            W._query("getFulltext"); W._query("import");
            delete W._waitingPromises[1];
            assert.match(pdfWork.said(W), /^Zotero's PDF worker: 2 in its queue, at work, answers waited for: 1 \(#2 import, for \d+\.\d s\)$/);
            off();
            assert.strictEqual(W._query, query, "given back");
            for (const odd of [null, undefined, {}, { _waitingPromises: {} }]) { pdfWork.watch(odd)(); assert.match(pdfWork.said(odd), /^Zotero's PDF worker: not read, /); }
        }
        finally { pdfWork.asked = asked; }
        assert.match(pdfWork.said(/** @type {any} */ (Zotero).PDFWorker), /^Zotero's PDF worker: \d+ in its queue, (not )?at work, answers waited for: \d+/, "Zotero's own");
    });
    it("whether the main windows' clocks run: one that runs, one that stands still, one that cannot be asked", async () => {
        const { pulse } = wvT.load.pdfWork, go = (/** @type {() => void} */ f) => { f(); }, document = { title: "W" };
        assert.equal(await pulse([{ document, setTimeout: go, requestIdleCallback: go }, { document, setTimeout() {}, requestIdleCallback() {} }, { closed: true }, null], 20),
            '"W": its timers run, an idle moment came; "W": its timers STAND STILL, an idle moment DID NOT COME; closed meanwhile: its timers STAND STILL, an idle moment DID NOT COME; ?: its timers STAND STILL, an idle moment DID NOT COME (within 0.0 s, while the next case may already run)');
        assert.match(await pulse([wvT.win()]), /: its timers run, /, "the main window");
    });
    it("said once, when a case reaches its limit; not for one that ends in time", async () => {
        const { pdfWork } = wvT.load, tell = pdfWork.tell, told = [];
        const run = (ms, fn) => new Promise((res) => { const r = new /** @type {any} */ (globalThis).Mocha.Runnable("wv worker case", fn); r.timeout(ms); r.run(res); });
        pdfWork.tell = (r) => { told.push(r.title); tell(r); };
        try {
            assert.isUndefined(await run(2000, async () => {}));
            assert.deepEqual(told, []);
            assert.match(String(/** @type {any} */ (await run(300, () => new Promise(() => {}))).message), /^Timeout of 300ms exceeded/);
            assert.deepEqual(told, ["wv worker case"]);
        }
        finally { pdfWork.tell = tell; }
    });
});

describe("Weavero — harness: a main thread that stood still for 10 s or more is said at the run's end", () => {
    it("how long and in what; nothing for none", () => {
        const { lag } = wvT.load;
        assert.equal(lag.longLine([]), "");
        assert.equal(lag.longLine([{ ms: 30240, at: "a case" }, { ms: 10000, at: "" }]),
            "[wv-test] under load: Zotero STOOD STILL for 10 s or more, 2 time(s), a real freeze unless the machine did: 30.2 s in a case | 10.0 s in ?");
        assert.include(lag.running.at(), "how long and in what", "what runs now");
    });
});

describe("Weavero — harness: a failed attempt is logged in full", () => {
    it("a short error is one line; a longer one is printed whole, in pieces; one without end stops", () => {
        assert.deepEqual(wvT.retryLines("1/2", "a case", new Error("short")), ["[wv-test] retry 1/2 after a failure: a case :: short"]);
        assert.deepEqual(wvT.retryLines("1/2", "a case", null), ["[wv-test] retry 1/2 after a failure: a case :: ?"]);
        assert.deepEqual(wvT.retryLines("2/2", "a case", new Error("one\n  two")),
            ["[wv-test] retry 2/2 after a failure: a case :: one", "[wv-test] retry 2/2, in full 1/1: one / two"]);
        const words = Array.from({ length: 500 }, (_, i) => "w" + i).join(" "), lines = wvT.retryLines("1/2", "a case", new Error(words));
        assert.isTrue(lines.every((l) => l.startsWith("[wv-test] retry 1/2") && l.length < 1000), "each found by the job's summary, none long");
        assert.equal(lines.slice(1).map((l) => l.replace(/^.*?, in full \d+\/\d+: /, "")).join(""), words, "nothing lost");
        assert.lengthOf(wvT.retryLines("1/2", "a case", new Error("x".repeat(1e6))), 13);
    });
});

describe("Weavero — harness: wvT.waitFor refuses a predicate that returns a promise", () => {
    const refused = async (cb) => {
        try { await wvT.waitFor(cb, 2000, 20); }
        catch (e) { return String(e && /** @type {any} */ (e).message); }
        return null;
    };
    it("an async predicate throws at once, with what to do instead", async () => {
        let calls = 0;
        const msg = await refused(async () => { calls++; return false; });
        assert.isString(msg, "it threw");
        assert.include(msg, "returned a promise", msg);
        assert.include(msg, "wvT.budget", "it names the loop to use");
        assert.strictEqual(calls, 1, "no retry");
    });
    it("a plain predicate that returns a promise or a .then throws too", async () => {
        assert.include(await refused(() => Promise.resolve(true)), "returned a promise");
        assert.include(await refused(() => Promise.resolve(1).then(() => true)), "returned a promise");
        assert.include(await refused(() => ({ then() {} })), "returned a promise", "any thenable");
        // A rejected one is settled by the guard, not reported as unhandled.
        assert.include(await refused(() => Promise.reject(new Error("x"))), "returned a promise");
    });
    it("a synchronous predicate is unchanged: its value, after retries; null on timeout; a throw is a no", async () => {
        let n = 0;
        const el = { then: undefined, id: "x" };
        assert.strictEqual(await wvT.waitFor(() => (++n >= 3 ? el : null), 2000, 10), el, "the value it returned, on its third call");
        assert.strictEqual(n, 3, "retried until truthy");
        assert.isNull(await wvT.waitFor(() => false, 60, 10), "null on timeout");
        let m = 0;
        assert.strictEqual(await wvT.waitFor(() => { if (++m < 2) throw new Error("not yet"); return "ok"; }, 2000, 10), "ok", "a throw counts as not yet");
        assert.strictEqual(await wvT.waitFor(() => 7, 100), 7, "a number");
    });
});
