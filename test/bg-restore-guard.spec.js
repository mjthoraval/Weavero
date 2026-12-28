/* global describe, it, before, after, beforeEach, afterEach, assert, Zotero, Services, Components, wvT */

// The background-restore focus guard (tabs.ts _wvBgRestoreStart) hands the
// focus back to the user's window when a window opening during a restart's
// restore takes it, and must switch itself off when its hold ends. MJT
// 2026-10-26: "Open in New Window from the context menu of a collection open
// the window behind the current window" -- the guard was still on 206 s into
// the session: its lifetime check was scheduled on the most recently focused
// main window (the restored second window), which MJT closed 18 s in, and the
// check died with it. Every later window was armed at open and fought.
// Windows only (the guard is WINNT-gated). Written before the fix.

/** A main window a spec opened has finished loading its items list
 *  (Zotero's itemTree.waitForLoad, which settles after the list's intro
 *  text is written). Closed before that, the list's pending refresh still
 *  runs: Zotero 10's _updateIntroText (collectionViewItemTree.js) writes
 *  "Welcome to Zotero!" with innerHTML into the CLOSED window's document,
 *  and Gecko 140 crashes there (nsNodeInfoManager::Allocate, a null
 *  node-info manager; minidump 2026-11-24). The suite's empty test
 *  library is what shows the intro. On Windows with Zotero 10 the runner
 *  died this way in "a click in progress" (full local runs, CI shard 1/2):
 *  its windows closed a few ms after they opened. A window loads its list
 *  more than once as it starts (a window opened as a user's command
 *  selects its collection after the first load), so this waits until the
 *  list stays loaded for a moment (itemTree._loadingDeferredResolved, set
 *  false while a load is in flight). Bounded. */
async function bgSettled(w) {
    try {
        // 10 s of healthy time (wvT.budget: the runner's lag is added; dev.114 Zotero 10 read
        // "still loading: its own raise" wrong after a settle on a loaded machine).
        const b = wvT.budget(10000);
        while (w && !w.closed && !b.over()) {
            const zp = w.ZoteroPane;
            const iv = zp && zp.itemsView;
            if (!iv || typeof iv.waitForLoad !== "function") { await wvT.sleep(50); continue; }
            // fixed-wait: a slice, not a guess -- the load ends it early; the budget is read again after it.
            await Promise.race([iv.waitForLoad(), wvT.sleep(1000)]);
            await wvT.sleep(250);
            const now = w.closed ? null : w.ZoteroPane && w.ZoteroPane.itemsView;
            if (now === iv && iv._loadingDeferredResolved !== false) return;
        }
    } catch (e) {}
}

async function bgCloseOpened(opened) {
    const ws = opened.splice(0);
    for (const w of ws) await bgSettled(w);
    for (const w of ws) { try { if (!w.closed) { w._wvSavedParkClose = true; w.close(); } } catch (e) {} }
    await wvT.waitFor(() => Zotero.getMainWindows().length === 1, 8000);
}

/** A main window opened as the restore opens one (`{ restore: true }`). */
async function bgRestoreWindow(wv, win, opened) {
    const s = wv._wvSpawnMainWindowStart(undefined, { restore: true });
    const w = await wv._wvSpawnMainWindowWait(s, { wait: "init", timeoutMs: 25000, timerWin: win, dropOnTimeout: true });
    assert.isOk(w, "a restore window");
    opened.push(w);
    await bgSettled(w);
    return w;
}

// The guard is Windows-only (it was built and measured there; the focus
// shepherd covers the other platforms): elsewhere it never starts, so it
// never hooks a window or listens to one. Only the Zotero 10 Linux job tests
// the OS gate itself: on Zotero 11 the guard stops earlier, at
// wvNativeWindows (Zotero restores its own windows), so this passes there
// whatever the gate does.
describe("Weavero — the background-restore focus guard, off Windows", function () {
    it("never starts", function () {
        if (Services.appinfo.OS === "WINNT") this.skip();   // platform: the describe below covers Windows
        const wv = wvT.plugin();
        wvT.method("_wvBgRestoreStart");
        const was = wv._wvBgRestoreOn;
        try {
            wv._wvBgRestoreStart({ holdMs: 1000 });
            assert.notStrictEqual(wv._wvBgRestoreOn, true, "the guard runs off Windows");
            assert.notStrictEqual(typeof wv._wvBgSwitchEvidence, "function", "it reads switches off Windows");
        }
        finally { wv._wvBgRestoreHoldUntil = 0; wv._wvBgRestoreOn = was; }
    });
});

describe("Weavero — the background-restore focus guard ends", function () {
    this.timeout(90000);
    let wv, win;
    const opened = [];

    before(async function () {
        if (Services.appinfo.OS !== "WINNT") this.skip();
        wv = wvT.plugin();
        for (const m of ["_wvBgRestoreStart", "_wvSpawnMainWindowStart", "_wvSpawnMainWindowWait"]) wvT.method(m);
        win = Zotero.getMainWindow();
        // The runner's own startup guard first.
        assert.isTrue(await wvT.waitFor(() => !wv._wvBgRestoreOn, 50000), "the startup guard ended");
    });

    after(async function () {
        try { wv._wvBgRestoreStop(); } catch (e) {}
        await bgCloseOpened(opened);
    });

    const closeOpened = () => bgCloseOpened(opened);

    /** A main window opened as the user's command (no `{ restore }`). */
    async function openWindow() {
        const s = wv._wvSpawnMainWindowStart();
        const w = await wv._wvSpawnMainWindowWait(s, { wait: "init", timeoutMs: 25000, timerWin: win, dropOnTimeout: true });
        assert.isOk(w, "a new main window");
        opened.push(w);
        await bgSettled(w);
        return w;
    }

    it("ends on time although the window its check was waiting on closed", async function () {
        const w2 = await openWindow();
        // The guard's check lands on whichever main window was focused last:
        // make that the window about to close.
        const orig = Zotero.getMainWindow;
        Zotero.getMainWindow = () => w2;
        try { wv._wvBgRestoreStart({ holdMs: 1500 }); }
        finally { Zotero.getMainWindow = orig; }
        assert.isTrue(wv._wvBgRestoreOn, "the guard runs");
        await closeOpened();
        assert.isTrue(await wvT.waitFor(() => !wv._wvBgRestoreOn, 6000), "the guard ended after its hold");
    });

    it("a window opening once the hold has run out is left alone, even before the next check", async function () {
        wv._wvBgRestoreStart({ holdMs: 300 });
        assert.isTrue(wv._wvBgRestoreOn, "the guard runs");
        await new Promise((r) => win.setTimeout(r, 400));   // the hold is over; the first check is due at 700 ms
        const w = await openWindow();
        assert.isNotOk(w._wvBgArmed, "armed: its raises would be fought");
        assert.isFalse(wv._wvBgRestoreOn, "the late window ended the guard");
        await closeOpened();
    });

    // MJT 2026-10-26 (dev.43, after a restart): "Window behind: Still not
    // working" -- his Open in New Window came 22.6 s into the boot, inside the
    // hold the restore keeps for late reader windows, and was taken for one
    // of the restore's windows: armed and pushed back 11 times.
    it("a window the user opens while the guard is on is theirs: left in front and focused after; a restore window is still held back", async function () {
        wv._wvBgRestoreStart({ holdMs: 20000 });
        assert.isTrue(wv._wvBgRestoreOn, "the guard runs");
        try {
            const mine = await openWindow();   // a user's command: the spawn sequence without { restore }
            assert.isNotOk(mine._wvBgArmed, "the user's window is armed: its raises would be fought");
            assert.strictEqual(wv._wvBgUserChosenWin, mine, "it is the window the guard focuses");
            const restored = await bgRestoreWindow(wv, win, opened);
            assert.isOk(restored._wvBgArmed, "the restore's window is held back as before");
        }
        finally { wv._wvBgRestoreStop(); await closeOpened(); }
    });

    // Measured 2026-11-05 on a real 2 main + 2 reader workspace, the Windows
    // foreground window sampled every 25 ms: the target window was kept 5 times
    // in 15. Zotero's Reader.open calls reader.focus() without waiting, and that
    // raises the window once the reader has loaded, however long that takes; a
    // raise after the fixed open grace was taken for the user switching. All 10
    // lost restarts carry that claim, none of the 5 good ones does.
    it("a reader opening under the guard marks its window as raising itself", async function () {
        const att = await wvT.createTestPDFItem("wv-bg-load");
        wv._wvBgRestoreStart({ holdMs: 20000, targetWin: win });
        let w = null;
        try {
            const r = /** @type {any} */ (await Zotero.Reader.open(att.id, null, { openInWindow: true, allowDuplicate: true }));
            w = r._window;
            assert.isAbove(w._wvBgExpectStealUntil || 0, Date.now(), "marked while its reader loads");
            await wvT.waitFor(() => w.document.readyState === "complete", 10000);   // never close a loading window
            await r._initPromise;
        }
        finally {
            wv._wvBgRestoreStop();
            try { if (w && !w.closed) w.close(); } catch (e) {}
            await wvT.waitFor(() => !w || w.closed, 8000);
            wvT.purgeDeadReaders();
            await wvT.erase(att);
        }
    });

    // The last false claim on 10 windows, 2026-11-05: all four lost restarts ended
    // on a note. A note tab comes up through _wvWTSwitch, not Reader.open, and
    // note-editor's focus() also waits for the editor, then raises the window.
    it("a note tab coming up under the guard marks its window as raising itself", async function () {
        const att = await wvT.createTestPDFItem("wv-bg-note");
        const note = /** @type {any} */ (new Zotero.Item("note"));
        note.setNote("<p>wv-bg-note</p>");
        await note.saveTx();
        let w = null;
        try {
            const r = /** @type {any} */ (await Zotero.Reader.open(att.id, null, { openInWindow: true, allowDuplicate: true }));
            w = r._window;
            await wvT.waitFor(() => w.document.readyState === "complete", 10000);
            await r._initPromise;
            wv._wvBgRestoreStart({ holdMs: 20000, targetWin: win });
            w._wvBgExpectStealUntil = 0;
            await wv._wvWTMountTab(w, note.id, { select: true });
            assert.isAbove(w._wvBgExpectStealUntil || 0, Date.now(), "marked while the editor loads");
        }
        finally {
            wv._wvBgRestoreStop();
            await wvT.sleep(800);
            try { if (w && !w.closed) w.close(); } catch (e) {}
            await wvT.waitFor(() => !w || w.closed, 8000);
            await wvT.sleep(1500);   // the closing editor saves: never erase under it
            wvT.purgeDeadReaders();
            await wvT.erase(note, att);
        }
    });

    it("a raise is the window's own while its reader loads, whatever the wait; once loaded an activation is the user's again", async function () {
        wv._wvBgRestoreStart({ holdMs: 20000, targetWin: win });
        try {
            const w = await bgRestoreWindow(wv, win, opened);
            w._wvBgOpenGrace = 0;   // the fixed grace has run out
            let loaded = /** @type {(v?: any) => void} */ (() => {});
            wv._wvBgMarkReaderLoad({ _window: w, _initPromise: new Promise((r) => { loaded = r; }) });
            const raise = () => w.dispatchEvent(new w.Event("activate"));
            // A label, not the window: chai cannot print a window object.
            const chosen = () => { const c = wv._wvBgUserChosenWin; return !c ? "nobody" : c === w ? "this window" : c === win ? "the target" : "another window"; };
            raise();
            assert.strictEqual(chosen(), "nobody", "still loading: its own raise");
            await new Promise((r) => win.setTimeout(r, 300));
            raise();
            assert.strictEqual(chosen(), "nobody", "still loading, later: still its own");
            loaded();
            await new Promise((r) => win.setTimeout(r, 50));
            raise();
            assert.strictEqual(chosen(), "nobody", "just loaded: the focus call lands now");
            await new Promise((r) => win.setTimeout(r, 1700));
            raise();
            assert.strictEqual(chosen(), "this window", "past the tail, an unmarked activation is the user's");
        }
        finally { wv._wvBgRestoreStop(); await closeOpened(); }
    });

    it("stopping the guard (Weavero's shutdown) leaves the next window alone", async function () {
        assert.isFunction(wv._wvBgRestoreStop, "a stop the shutdown can call");
        wv._wvBgRestoreStart({ holdMs: 20000 });
        assert.isTrue(wv._wvBgRestoreOn, "the guard runs");
        wv._wvBgRestoreStop();
        assert.isFalse(wv._wvBgRestoreOn, "stopped");
        const w = await openWindow();
        assert.isNotOk(w._wvBgArmed, "armed after the stop: its raises would be fought");
        await closeOpened();
    });
});

// The claim plumbing: what tells the user's own switch from a window raising
// itself. Since 2026-12-02 (no native code, MJT "Drop the slide only") it is
// Gecko's events on Zotero's windows only, nothing Windows-specific, so these
// run on every OS: off Windows the guard is started through the spec-only
// `anyOs` (tabs.ts _wvBgRestoreStart). Before that they ran on Windows only
// and a mistake here showed only on a Windows job, after a merge (review of
// noslide, 2026-12-02). What no spec can show (a real press, OS activation,
// Alt+Tab, a taskbar click, a native title bar) is the hand check in
// docs/real-input-testing.md "Tabs and windows". On Zotero 11 the guard never
// runs (wvNativeWindows): NATIVE_RETIRED in 000-helpers.spec.js.
describe("Weavero — the background-restore focus guard reads the user's presses and keys", function () {
    this.timeout(90000);
    let wv, win;
    const opened = [];
    const start = () => {
        wv._wvBgRestoreStart({ holdMs: 20000, targetWin: win, anyOs: true });
        assert.isTrue(wv._wvBgRestoreOn, "the guard runs");
    };

    before(async function () {
        wv = wvT.plugin();
        for (const m of ["_wvBgRestoreStart", "_wvBgRestoreStop", "_wvSpawnMainWindowStart", "_wvSpawnMainWindowWait"]) wvT.method(m);
        win = Zotero.getMainWindow();
        // The runner's own startup guard first.
        assert.isTrue(await wvT.waitFor(() => !wv._wvBgRestoreOn, 50000), "the startup guard ended");
    });

    after(async function () {
        try { wv._wvBgRestoreStop(); } catch (e) {}
        await bgCloseOpened(opened);
    });

    // The 10-window restart, clean legs 2026-11-05. Both lost clicks read
    //   user claimed 'LoC Class PR...' (mousedown)
    //   user claimed '' (mouse-button-held idle=16ms)    about 20 ms later
    // a loading window activated under the button of a click in another window
    // and took the claim. The stand-in plays the switch evidence the guard
    // reads at an activation (a spec cannot press a real key). Since
    // 2026-12-02 that evidence is Gecko's own key events, and a press is seen
    // by its events only.
    describe("a click in progress", function () {
        let clicked, loading, held;
        const mouse = (w, type) => w.dispatchEvent(new w.MouseEvent(type, { bubbles: true }));
        const raise = (w) => w.dispatchEvent(new w.Event("activate"));
        // A label, not the window: chai cannot print a window object.
        const chosen = () => { const c = wv._wvBgUserChosenWin; return !c ? "nobody" : c === clicked ? "clicked" : c === loading ? "loading" : "another window"; };
        const hold = () => { wv._wvBgSwitchEvidence = () => "alt-held"; };
        // Still raising itself (its open grace), whatever the machine's speed.
        const marked = (w) => { w._wvBgOpenGrace = Date.now() + 10000; };
        const key = (w, type, k) => w.dispatchEvent(new w.KeyboardEvent(type, { key: k, bubbles: true }));

        beforeEach(async function () {
            start();
            held = wv._wvBgSwitchEvidence;
            clicked = await bgRestoreWindow(wv, win, opened);
            loading = await bgRestoreWindow(wv, win, opened);
            // Each test starts from no claim: an activation while the windows
            // opened, on a slow machine, is not what the test is about.
            for (const w of [clicked, loading]) w._wvBgUserClaimed = false;
            wv._wvBgUserChosenWin = null;
            wv._wvBgPress = null;
        });

        afterEach(async function () {
            wv._wvBgSwitchEvidence = held;
            wv._wvBgRestoreStop();
            await bgCloseOpened(opened);
        });

        it("keeps the claim while its button is down: a window activating under it is not the user's", async function () {
            hold();
            mouse(clicked, "mousedown");
            assert.strictEqual(chosen(), "clicked", "the click claims");
            raise(loading);
            assert.strictEqual(chosen(), "clicked", "still the clicked window");
        });

        it("holds for an unmarked window too: no mark, but the press is elsewhere", async function () {
            hold();
            mouse(clicked, "mousedown");
            loading._wvBgOpenGrace = 0;
            loading._wvBgExpectStealUntil = 0;
            raise(loading);
            assert.strictEqual(chosen(), "clicked");
        });

        it("a press on a title bar reaches no mousedown: Gecko's draggableregionleftmousedown claims and holds the same way", async function () {
            wv._wvBgSwitchEvidence = () => null;
            marked(clicked);
            raise(clicked);   // its activation comes first, and is fought
            assert.strictEqual(chosen(), "nobody", "an activation alone is the window's own raise");
            clicked.dispatchEvent(new clicked.Event("draggableregionleftmousedown"));
            assert.strictEqual(chosen(), "clicked", "the window under the press claims");
            raise(loading);
            assert.strictEqual(chosen(), "clicked", "and keeps it");
        });

        it("a press on a page whose pointerdown is cancelled (no mousedown follows) claims too", async function () {
            wv._wvBgSwitchEvidence = () => null;
            clicked.dispatchEvent(new clicked.PointerEvent("pointerdown", { bubbles: true }));
            assert.strictEqual(chosen(), "clicked", "the pointerdown claims");
            raise(loading);
            assert.strictEqual(chosen(), "clicked", "and holds while the button is down");
            clicked.dispatchEvent(new clicked.PointerEvent("pointerup", { bubbles: true }));
            loading._wvBgOpenGrace = 0;
            loading._wvBgExpectStealUntil = 0;
            raise(loading);
            assert.strictEqual(chosen(), "loading", "released: the next unmarked activation is the user's");
        });

        // Alt+Tab and Win+number start in the window that has the focus, a
        // Zotero window during the restore: Gecko sees the key go down there.
        // (Keys go to a window of this spec's, never the runner's: a real Alt
        // there drives the menubar.)
        it("Alt or the Windows key going down in a Zotero window makes the next activation the user's switch, once", async function () {
            marked(clicked);
            marked(loading);
            key(clicked, "keydown", "Alt");
            raise(loading);
            assert.strictEqual(chosen(), "loading", "Alt+Tab onto a window still raising itself");
            raise(clicked);
            assert.strictEqual(chosen(), "loading", "the key down explained one switch only");
            key(loading, "keydown", "Meta");
            raise(clicked);
            assert.strictEqual(chosen(), "clicked", "Win+number");
        });

        it("a key released in Zotero counts no more", async function () {
            marked(loading);
            key(clicked, "keydown", "Alt");
            key(clicked, "keyup", "Alt");
            raise(loading);
            assert.strictEqual(chosen(), "nobody", "Alt tapped and released: the raise is the window's own");
        });

        it("ends with the release: a later switch with evidence still claims", async function () {
            hold();
            mouse(clicked, "mousedown");
            mouse(clicked, "mouseup");
            raise(loading);
            assert.strictEqual(chosen(), "loading", "evidence with no press in a Zotero window");
        });

        it("ends on its own when the release never arrives", async function () {
            hold();
            mouse(clicked, "mousedown");
            await new Promise((r) => win.setTimeout(r, 1200));
            raise(loading);
            assert.strictEqual(chosen(), "loading", "a lost release does not hold the claim");
        });
    });

    // Raising a window that is not in front closes its popups on Windows, before the press reaches the row or the button
    // under it: the place clicked in the Add popup's tree was not chosen (GitHub's Windows machines, Zotero 10, first
    // attempts, 2026-12-26). What closes a popup is the system's: seen on Windows only, the call that causes it anywhere.
    it("a press inside an open popup, a menu or a frame in a panel claims its window and does not raise it; one beside it does", async function () {
        const doc = win.document, host = doc.getElementById("mainPopupSet") || doc.documentElement;
        const panel = doc.createXULElement("panel"), menu = doc.createXULElement("menupopup");
        panel.setAttribute("noautofocus", "true");
        const inside = doc.createXULElement("label");
        inside.setAttribute("value", "WV-TEST");
        const frame = doc.createElementNS("http://www.w3.org/1999/xhtml", "iframe");
        frame.srcdoc = "<p>WV-TEST</p>";
        const item = doc.createXULElement("menuitem");
        item.setAttribute("label", "WV-TEST");
        panel.append(inside, frame);
        menu.append(item);
        host.append(panel, menu);
        const own = Object.getOwnPropertyDescriptor(win, "focus");
        let raised = 0;
        try {
            const page = await wvT.waitFor(() => { const d = frame.contentDocument; return d && d.querySelector("p"); }, 5000, 20);
            assert.isOk(page, "fixture: the frame's page");
            panel.openPopupAtScreen(win.screenX + 40, win.screenY + 80, false);
            assert.isOk(await wvT.waitFor(() => (panel.state === "open" ? true : null), 5000, 20), "fixture: the panel is open");
            start();
            Object.defineProperty(win, "focus", { configurable: true, writable: true, value: () => { raised++; } });
            const press = (el, type) => { const w = el.ownerDocument.defaultView; el.dispatchEvent(new w.MouseEvent(type, { bubbles: true, cancelable: true, button: 0 })); };
            for (const [what, el] of [["a panel", inside], ["a menu", item], ["a frame in a panel", page]]) {
                for (const type of ["pointerdown", "mousedown"]) {
                    wv._wvBgUserChosenWin = null;
                    raised = 0;
                    press(el, type);
                    assert.isTrue(wv._wvBgUserChosenWin === win, type + " in " + what + " claims the window");
                    assert.strictEqual(raised, 0, type + " in " + what + " does not raise it");
                }
            }
            raised = 0;
            press(doc.documentElement, "mousedown");
            assert.strictEqual(raised, 1, "a press beside them raises it as before");
        }
        finally {
            if (own) Object.defineProperty(win, "focus", own); else delete win.focus;
            wv._wvBgRestoreStop();
            try { panel.hidePopup(); } catch (e) {}
            panel.remove();
            menu.remove();
        }
    });

    // A click on a PDF page lands in the reader's page, two frames below the
    // reader window's chrome (reader.html, then the pdf.js view), and the
    // reader cancels its pointerdown (src-ts-core.md, THE READER CANCELS
    // PRESSES). The claim listens on the chrome window, in the capture phase:
    // this shows a press inside those frames reaches it (review of noslide,
    // 2026-12-02: the test above dispatched on the chrome window only).
    it("a press on a reader window's PDF page claims that window: the page's pointerdown reaches the window's listener", async function () {
        const Cu = Components.utils;
        const att = await wvT.createTestPDFItem("wv-bg-page");
        let w = null;
        try {
            const r = /** @type {any} */ (await Zotero.Reader.open(att.id, null, { openInWindow: true, allowDuplicate: true }));
            w = r._window;
            assert.isOk(w, "a reader window");
            await wvT.waitFor(() => w.document.readyState === "complete", 10000);   // never close a loading window
            await r._initPromise;
            // Through an Xray, as `r._iframeWindow` is: an event built through
            // the WAIVED view is made by the page, untrusted, and the chrome
            // window's listener never hears it (a real click is trusted) -- the
            // first run of this test on Zotero 10 (2026-12-02) failed exactly so.
            const pdfPage = await wvT.waitFor(() => {
                try {
                    const pv = Cu.waiveXrays(r._internalReader)._primaryView;
                    const v = pv && pv._iframeWindow;
                    return v && v.document && v.document.body ? Cu.unwaiveXrays(v) : null;
                } catch (e) { return null; }
            }, 20000);
            assert.isOk(pdfPage, "the PDF view's page");
            start();   // the reader window is open already: wired as a pre-existing window
            const pages = [["the reader page", r._iframeWindow], ["the PDF page", pdfPage]];
            for (const [where, view] of pages) {
                wv._wvBgUserChosenWin = null;
                w._wvBgUserClaimed = false;
                wv._wvBgPress = null;
                const target = view.document.body || view.document.documentElement;
                target.dispatchEvent(new view.PointerEvent("pointerdown", Cu.cloneInto({ bubbles: true, composed: true }, view)));
                assert.isTrue(wv._wvBgUserChosenWin === w, "a pointerdown on " + where + " claims its window");
                assert.isTrue(!!(wv._wvBgPress && wv._wvBgPress.win === w), "the press on " + where + " is held");
                target.dispatchEvent(new view.PointerEvent("pointerup", Cu.cloneInto({ bubbles: true, composed: true }, view)));
                assert.isNull(wv._wvBgPress, "its release on " + where + " ends the press");
            }
        }
        finally {
            wv._wvBgRestoreStop();
            try { if (w && !w.closed) w.close(); } catch (e) {}
            await wvT.waitFor(() => !w || w.closed, 8000);
            wvT.purgeDeadReaders();
            await wvT.erase(att);
        }
    });
});
