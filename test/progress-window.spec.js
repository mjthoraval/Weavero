/* global describe, it, before, after, afterEach, assert, Zotero, Services, Ci, ChromeUtils, wvT */

// Zotero's progress window -- Find Full Text, Retrieve Metadata -- with real
// minimize and maximize buttons (MJT 2026-11-26: "Weavero should add buttons to
// minimize or maximize that Find Full Text window"; intake: both windows, the
// window's own title-bar buttons, on by default with a switch; the plan approved
// with "Minimize to taskbar" for Zotero's own Minimize button).
//
// Zotero opens it from the most recently focused main window:
// `win.openDialog("chrome://zotero/content/progressQueueDialog.xhtml", "",
// "chrome,close=yes,resizable=yes,dependent,dialog,centerscreen", io)`
// (xpcom/progressQueueDialog.js open(), the same in 10.0.6 and 11.0-beta.6).
// `dialog` takes minimize and maximize off the title bar on Windows; the
// window's own "Minimize" button closes it while the work goes on.

describe("Weavero — the progress window has real minimize and maximize buttons", function () {
    this.timeout(60000);
    const KEY = "weavero.progressWindowButtons";
    const URL = "chrome://zotero/content/progressQueueDialog.xhtml";
    let wv;
    let opened = [];
    let user32 = null;

    // Switch gating (DEC-42): the main window's openDialog layer follows the setting a task
    // after it changes (window-wiring.ts _wvGateSync): wait for it on both sides of a test.
    const layerFollows = () => wvT.waitFor(() => {
        const on = Zotero.Prefs.get(KEY) !== false;
        return isNative(Zotero.getMainWindow().openDialog) !== on ? true : null;
    }, 5000);
    const withPref = async (value, fn) => {
        const had = Zotero.Prefs.get(KEY);
        try { Zotero.Prefs.set(KEY, value); await layerFollows(); return await fn(); }
        finally {
            try { if (had === undefined) Zotero.Prefs.clear(KEY); else Zotero.Prefs.set(KEY, had); } catch (_) {}
            if (value === false) await layerFollows();
        }
    };

    const progressWins = () => {
        const out = [];
        const en = Services.wm.getEnumerator(null);
        while (en.hasMoreElements()) {
            const w = /** @type {any} */ (en.getNext());
            try { if (!w.closed && String(w.location.href) === URL) out.push(w); } catch (e) {}
        }
        return out;
    };

    // A throwaway queue (never registered in Zotero.ProgressQueues), one queued
    // row so that Zotero shows its Minimize and Cancel buttons.
    async function openQueue() {
        const PQ = /** @type {any} */ (Zotero).ProgressQueue;
        const q = new PQ({ id: "wv-test-progwin", title: "pane.items.menu.findAvailableFile",
            columns: ["general.item", "attachment.fullText"] });
        q.addRow({ id: 987654321, getDisplayTitle: () => "Weavero test row" });
        const d = q.getDialog();
        const before = new Set(progressWins());
        d.open();
        const pw = await wvT.waitFor(() => progressWins().find((w) => !before.has(w)
            && w.document.readyState === "complete" && w.document.getElementById("minimize-button")) || null, 15000);
        assert.isOk(pw, "the progress window opened");
        // Zotero wires its buttons at pageshow and shows Minimize for an unfinished queue.
        await wvT.waitFor(() => pw.document.getElementById("minimize-button").hidden === false, 5000);
        opened.push({ q, d, pw });
        return { q, d, pw };
    }

    const appWin = (pw) => pw.docShell.treeOwner.QueryInterface(Ci.nsIInterfaceRequestor).getInterface(Ci.nsIAppWindow);
    const isDialog = (pw) => !!(appWin(pw).chromeFlags & Ci.nsIWebBrowserChrome.CHROME_OPENAS_DIALOG);

    // Windows: what the title bar really carries (WS_MINIMIZEBOX, WS_MAXIMIZEBOX), and
    // whether the window has an owner -- an owned window gets no taskbar button.
    const native = (pw) => {
        if (!Zotero.isWin) return null;
        const { ctypes } = ChromeUtils.importESModule("resource://gre/modules/ctypes.sys.mjs");
        if (!user32) {
            const lib = ctypes.open("user32.dll");
            user32 = {
                lib,
                getLong: lib.declare("GetWindowLongPtrW", ctypes.winapi_abi, ctypes.intptr_t, ctypes.voidptr_t, ctypes.int),
                getWindow: lib.declare("GetWindow", ctypes.winapi_abi, ctypes.voidptr_t, ctypes.voidptr_t, ctypes.uint32_t),
            };
        }
        const h = pw.docShell.treeOwner.QueryInterface(Ci.nsIBaseWindow).nativeHandle;
        const hwnd = ctypes.voidptr_t(ctypes.UInt64(h));
        const style = Number(user32.getLong(hwnd, -16).toString());
        const owner = user32.getWindow(hwnd, 4);
        return { min: !!(style & 0x00020000), max: !!(style & 0x00010000), owned: !owner.isNull() };
    };

    const minimized = (pw) => pw.windowState === pw.STATE_MINIMIZED;

    before(function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        if (typeof wv._wvWireProgressWindow !== "function") wvT.absent("_wvWireProgressWindow");
        if (typeof wv._wvProgressWindowTeardown !== "function") wvT.absent("_wvProgressWindowTeardown");
        if (typeof /** @type {any} */ (Zotero).ProgressQueue !== "function") wvT.absent("Zotero.ProgressQueue");
    });

    afterEach(async function () {
        for (const o of opened) {
            try { if (!o.pw.closed) o.d.close(); } catch (e) {}
        }
        await wvT.waitFor(() => opened.every((o) => o.pw.closed), 5000);
        opened = [];
    });

    after(function () {
        try { if (user32) user32.lib.close(); } catch (e) {}
        user32 = null;
    });

    it("on by default: the window opens as a normal window -- minimize and maximize on its title bar, its own taskbar button", async function () {
        assert.strictEqual(Services.prefs.getDefaultBranch("extensions.zotero.").getBoolPref(KEY), true, "the setting is on by default");
        await withPref(true, async () => {
            const { pw } = await openQueue();
            assert.isFalse(isDialog(pw), "not opened as a dialog");
            const n = native(pw);
            if (n) {
                assert.isTrue(n.min, "a minimize button on the title bar (Windows)");
                assert.isTrue(n.max, "a maximize button on the title bar (Windows)");
                assert.isFalse(n.owned, "no owner window: a taskbar button of its own (Windows)");
            }
        });
    });

    it("setting off: Zotero's dialog exactly", async function () {
        await withPref(false, async () => {
            const { pw } = await openQueue();
            assert.isTrue(isDialog(pw), "Zotero's dialog");
            assert.isTrue(isNative(pw.focus), "its own focus: nothing of Weavero's on a window it did not open");
            const n = native(pw);
            if (n) {
                assert.isFalse(n.min, "no minimize button (Windows)");
                assert.isFalse(n.max, "no maximize button (Windows)");
            }
        });
    });

    const maximized = (pw) => pw.windowState === pw.STATE_MAXIMIZED;
    // The window's listeners for its size mode (Weavero's follows the mode the window had
    // before it was minimized).
    const modeListeners = (pw) => [...(Services.els.getListenerInfoFor(pw) || [])].filter((li) => li.type === "sizemodechange").length;

    // The title keeps its first words: the allow-list entry for a runner that cannot minimize
    // (test/000-helpers.spec.js) matches them.
    it("its own Minimize button minimizes it to the taskbar and the work window stays open; Zotero showing the queue again brings it back, maximized when it was maximized", async function () {
        await withPref(true, async () => {
            const { d, pw } = await openQueue();
            pw.document.getElementById("minimize-button").click();
            const m = await wvT.waitFor(() => minimized(pw) || pw.closed, 10000);
            if (!m && !pw.closed) {
                // A runner with no window manager cannot minimize anything (GitHub's Ubuntu
                // xvfb, 1.3.0-beta.1 CI, both Zoteros, twice): a direct minimize() tells it
                // apart from Weavero's button doing nothing.
                pw.minimize();
                const can = await wvT.waitFor(() => minimized(pw), 3000);
                if (!can) this.skip();
                pw.restore();
                await wvT.waitFor(() => !minimized(pw), 3000);
                assert.fail("the window can minimize, but its own Minimize button did not minimize it");
            }
            assert.isOk(m, "something happened");
            assert.isFalse(pw.closed, "the window stays open");
            assert.isTrue(minimized(pw), "minimized");
            assert.isTrue(d.isOpen(), "Zotero still holds its window");
            // Find Full Text again on more items: Zotero's open() focuses the window it has, and
            // whether a focus() un-minimizes is each widget's own business (Windows and macOS: yes;
            // a headless Gecko: no) -- Weavero's layer on the window's focus restores it first (the
            // Linux headless gate of 1.3.0-dev.118: it stayed minimized). The window's own
            // restore() is counted: on Windows the window comes back with or without the layer,
            // the count says by whom.
            let restores = 0;
            const restore = pw.restore;
            pw.restore = function (...args) { restores++; return restore.apply(pw, args); };
            try {
                d.open();
                const back = await wvT.waitFor(() => !minimized(pw), 10000);
                assert.isOk(back, "restored when Zotero brings it forward");
            }
            finally { pw.restore = restore; }   // put back, never deleted: a window's operations are its own properties
            assert.strictEqual(restores, 1, "restored by Weavero's layer on the window's focus, before Zotero's focus ran");
            // A window that was MAXIMIZED when it was minimized comes back maximized.
            // restore() is not "un-minimize" but "the normal size mode": on macOS it un-zooms a
            // zoomed window and on GTK, after a title-bar minimize, it un-maximizes -- where
            // Zotero's own focus() never did (review of green118, 2026-12-02; the headless
            // widget goes to its normal mode too, so this was red there). The layer asks
            // maximize() instead. What it asks is recorded: on Windows a restore() also ends
            // maximized (SW_RESTORE of a window minimized from its maximized state), and only
            // the record tells the two apart.
            pw.maximize();
            assert.isOk(await wvT.waitFor(() => maximized(pw), 10000), "the window maximizes (windowState " + pw.windowState + ")");
            pw.document.getElementById("minimize-button").click();
            assert.isOk(await wvT.waitFor(() => minimized(pw), 10000), "minimized again, from its maximized state (windowState " + pw.windowState + ")");
            assert.isFalse(pw.closed, "and still open");
            const asked = [];
            const maximize = pw.maximize;
            pw.restore = function (...args) { asked.push("restore"); return restore.apply(pw, args); };
            pw.maximize = function (...args) { asked.push("maximize"); return maximize.apply(pw, args); };
            try {
                d.open();
                assert.isOk(await wvT.waitFor(() => !minimized(pw), 10000), "brought back from its maximized state too (windowState " + pw.windowState + ", asked: " + asked.join(", ") + ")");
                assert.isOk(await wvT.waitFor(() => maximized(pw), 10000), "and maximized, as it was (windowState " + pw.windowState + ", maximized is " + pw.STATE_MAXIMIZED + "; asked: " + asked.join(", ") + ")");
            }
            finally { pw.restore = restore; pw.maximize = maximize; }   // put back, never deleted (as above)
            assert.deepEqual(asked, ["maximize"], "asked back into its maximized mode, never into the normal one");
        });
    });

    it("setting off: its Minimize button closes the window, as Zotero does", async function () {
        await withPref(false, async () => {
            const { pw } = await openQueue();
            pw.document.getElementById("minimize-button").click();
            assert.isOk(await wvT.waitFor(() => pw.closed, 10000), "closed");
        });
    });

    // A window's `openDialog` is an OWN property natively (a global's WebIDL operations live on
    // the object itself): the native one is told apart by its source.
    const isNative = (fn) => /\[native code\]/.test(Function.prototype.toString.call(fn));

    // Issue #76 (2026-12-10, Weavero 1.3.0 and 1.3.1): a DETACHED call of a window's openDialog --
    // `const f = win.openDialog; f(...)`, as Actions & Tags' toolkit makes it
    // (`dialogHelper.getGlobal("openDialog")(...)`) -- threw "'openDialog' called on an object
    // that does not implement interface Window", setting on or off. Weavero's bundle is not strict
    // code, so its slot stub (lib/wrap.ts) turns the missing receiver into Weavero's own global, and
    // the layer kept any receiver that was not null. Zotero's own native takes a missing receiver as
    // its window. The call is made from here with no receiver, as the other plugin makes it.
    const openedBy = [];
    const closeOpenedBy = () => { for (const w of openedBy.splice(0)) { try { if (!w.closed) w.close(); } catch (e) {} } };
    for (const on of [true, false]) {
        it(`a detached call of the window's openDialog opens the window it asks for (setting ${on ? "on" : "off"}; issue #76)`, async function () {
            const win = Zotero.getMainWindow();
            try {
                await withPref(on, async () => {
                    if (on) assert.isFalse(isNative(win.openDialog), "Weavero's layer is on the window's openDialog");
                    // Switch gating (DEC-42): off, the layer comes off a task later -- the call
                    // goes to Zotero's own openDialog, which must open the window just the same.
                    else assert.isOk(await wvT.waitFor(() => isNative(win.openDialog), 5000), "the layer still on with the setting off");
                    const f = win.openDialog;
                    let w2 = null;
                    let err = null;
                    try { w2 = f("about:blank", "_blank", "chrome,dialog=no"); }
                    catch (e) { err = e; }
                    if (w2) openedBy.push(w2);
                    assert.isNull(err, "no error from the detached call: " + err);
                    assert.isOk(w2, "the call hands back the window it opened");
                    // An explicit undefined receiver, as `Function.prototype.call` hands it.
                    let w3 = null;
                    let err3 = null;
                    try { w3 = f.call(undefined, "about:blank", "_blank", "chrome,dialog=no"); }
                    catch (e) { err3 = e; }
                    if (w3) openedBy.push(w3);
                    assert.isNull(err3, "no error from call(undefined): " + err3);
                    assert.isOk(w3, "call(undefined) opens a window too");
                });
            }
            finally { closeOpenedBy(); }
            // The setting back on: the layer again (the gate pass), before the next test.
            assert.isOk(await wvT.waitFor(() => !isNative(win.openDialog), 5000), "the layer did not come back");
        });
    }

    it("a detached openDialog call of the progress window still gets the normal window (setting on; issue #76)", async function () {
        const win = Zotero.getMainWindow();
        try {
            await withPref(true, async () => {
                const PQ = /** @type {any} */ (Zotero).ProgressQueue;
                const q = new PQ({ id: "wv-test-progwin-detached", title: "pane.items.menu.findAvailableFile",
                    columns: ["general.item", "attachment.fullText"] });
                const f = win.openDialog;
                let pw = null;
                let err = null;
                try { pw = f(URL, "", "chrome,close=yes,resizable=yes,dependent,dialog,centerscreen", { progressQueue: q }); }
                catch (e) { err = e; }
                if (pw) openedBy.push(pw);
                assert.isNull(err, "no error from the detached call: " + err);
                assert.isOk(pw, "the progress window opened");
                assert.isFalse(isDialog(pw), "opened as a normal window, as through a method call");
                // Its focus layer takes a detached call too (Zotero's own focus() is a method call; any
                // other caller's may not be).
                const g = pw.focus;
                let errF = null;
                try { g(); }
                catch (e) { errF = e; }
                assert.isNull(errF, "no error from a detached focus(): " + errF);
            });
        }
        finally { closeOpenedBy(); }
    });

    it("the teardown gives every main window Zotero's openDialog back, and an open window's Minimize button closes it again; wiring again restores the feature", async function () {
        const mains = Zotero.getMainWindows();
        try {
            await withPref(true, async () => {
                for (const w of mains) assert.isFalse(isNative(w.openDialog), "wired: " + w.location.href);
                const { pw } = await openQueue();
                assert.isFalse(isNative(pw.focus), "the window's focus carries the layer that restores a minimized window");
                const followed = modeListeners(pw);
                assert.isAtLeast(followed, 1, "the window's size mode is followed (what it was before a minimize)");
                wv._wvProgressWindowTeardown();
                for (const w of mains) assert.isTrue(isNative(w.openDialog), "Zotero's own openDialog again");
                assert.isTrue(isNative(pw.focus), "the open window's own focus again");
                assert.isUndefined(pw._wvWraps, "and no wrap table left on it");
                assert.strictEqual(modeListeners(pw), followed - 1, "and its size mode no longer followed: the listener is given back");
                pw.document.getElementById("minimize-button").click();
                assert.isOk(await wvT.waitFor(() => pw.closed, 10000), "Zotero's Minimize: the window closes");
                const second = await openQueue();
                assert.isTrue(isDialog(second.pw), "the next window is Zotero's dialog");
            });
        }
        finally {
            for (const w of mains) wv._wvWireProgressWindow(w);
        }
        for (const w of mains) assert.isFalse(isNative(w.openDialog), "wired again");
    });
});
