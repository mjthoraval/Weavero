/* global describe, it, before, after, assert, Zotero */

// The delayed save of the splits was set on the first main window's clock and
// cancelled on whichever window was first at the next call (study of
// 2026-12-23, finding 7; same code in 1.3.10): that window closed within the
// delay took the save with it, and the number left behind was then cancelled
// on another window, where it could be any timer of that window. It runs on the
// sandbox's clock now, as the locked tab's does. Red on 1.4.0-dev.172.

describe("Weavero — the delayed save of the splits belongs to no window", function () {
    let wv, win, had, owned;
    const calls = { set: 0, clear: [] };
    const real = {};

    before(function () {
        wv = wvT.plugin();
        wvT.method("_wvTabSplitPersistSoon");
        win = Zotero.getMainWindow();
        had = win._wvTSplits;
        owned = Object.prototype.hasOwnProperty.call(wv, "_wvTabSplitPersist") ? wv._wvTabSplitPersist : undefined;
        real.set = win.setTimeout;
        real.clear = win.clearTimeout;
    });
    after(function () {
        if (!win) return;
        win.setTimeout = real.set;
        win.clearTimeout = real.clear;
        if (had === undefined) delete win._wvTSplits; else win._wvTSplits = had;
        if (owned === undefined) delete wv._wvTabSplitPersist; else wv._wvTabSplitPersist = owned;
    });

    it("two calls in a row: one save, no timer of the window set for it or cancelled", async function () {
        this.timeout(20000);
        let saves = 0;
        wv._wvTabSplitPersist = () => { saves++; };
        win._wvTSplits = [{}];
        win.setTimeout = function (fn, ms, ...rest) { if (ms === 1500) calls.set++; return real.set.call(win, fn, ms, ...rest); };
        win.clearTimeout = function (id) { calls.clear.push(id); return real.clear.call(win, id); };
        try {
            wv._wvTabSplitPersistSoon();
            const first = wv._wvTSplitPersistTimer;
            wv._wvTabSplitPersistSoon();
            assert.strictEqual(calls.set, 0, "no 1.5 s timer on the window");
            assert.notInclude(calls.clear, first, "and none of the window's timers cancelled");
        }
        finally {
            win.setTimeout = real.set;
            win.clearTimeout = real.clear;
            win._wvTSplits = had === undefined ? [] : had;
        }
        assert.isOk(await wvT.waitFor(() => saves > 0, 8000), "the save came");
        await wvT.sleep(300);   // fixed-wait: a second save would follow the first at once; none may come
        assert.strictEqual(saves, 1, "once");
    });
});
