/* global describe, it, before, after, assert, Zotero, wvT */

// Switch gating (DEC-42; src/modules/window-wiring.ts, the entries' `gate`): a feature
// switched off has nothing of its wiring on the window, and switching it on or off again
// adds or removes it at once, without a restart. For every gated main-window entry, on the
// runner's main window:
//   1. switch off: the entry is listed as off (_wvGateOff) and owns no listener or wrap
//      layer there any more (lib/wire-owner.ts);
//   2. switch on again: it is wired again, as before (its records back for an entry that
//      records; never listed as off).
// Plus what each trial feature shows: merge-newest's layer on the window's merge pane
// class, coll-funnel's button in the collections toolbar.
// The table side (each gate is its feature's switch, an unwire declared, the pass itself on
// a stand-in window): test/unit/wire-gates.unit.ts.

describe("Weavero — switch gating: a switched-off feature's wiring is off the window, back when on", function () {
    this.timeout(120000);
    /** @type {any} */ let wv = null;
    /** @type {any} */ let win = null;
    /** @type {any} */ let lib = null;
    /** @type {any[]} */ let gated = [];

    before(async function () {
        wv = Zotero.Weavero && Zotero.Weavero.plugin;
        if (!wv) wvT.absent("!wv");
        for (const m of ["_wvMainWires", "_wvGateOff", "_wvGateOpen", "_wvMainWireOwned"]) {
            if (typeof wv[m] !== "function") wvT.absent("wv." + m);
        }
        lib = Zotero.Weavero.lib;
        win = Zotero.getMainWindow();
        gated = wv._wvMainWires().filter((e) => e.gate && !(e.nativeOff && wvT.nativeWindows()));
        assert.isAbove(gated.length, 0, "no gated entry in the table");
    });

    const offList = () => wv._wvGateOff(win) || [];

    it("the runner's window is wired by this instance, every gated switch on (the defaults)", function () {
        assert.isArray(wv._wvGateOff(win), "the window was never wired by this instance");
        for (const e of gated) assert.isTrue(wv._wvGateOpen(e.id), e.id + ": switch " + e.gate + " off by default here");
        assert.deepEqual(offList(), []);
    });

    // A window's `openDialog` is an own property natively: the native one is told apart by its source.
    const isNative = (fn) => /\[native code\]/.test(Function.prototype.toString.call(fn));

    // What each gated feature leaves on the window, beyond its owned records: off, then on.
    const SHOWS = {
        "progress-window": {
            off: () => assert.isTrue(isNative(win.openDialog), "the openDialog layer is still on"),
            on: () => wvT.waitFor(() => !isNative(win.openDialog), 5000),
        },
        "layout-menu": {
            off: () => assert.isNull(win.document.querySelector("#layout-menu .wv-layout-item"), "an item of ours is still in View > Layout"),
            on: () => wvT.waitFor(() => win.document.querySelectorAll("#layout-menu .wv-layout-item").length > 0, 5000),
        },
        "reader-find-key": {
            off: () => assert.isUndefined(win.document._wvReaderFindKeyHandler, "the Ctrl+F listener is still on"),
            on: () => wvT.waitFor(() => typeof win.document._wvReaderFindKeyHandler === "function", 5000),
        },
    };

    // Every gated entry present on this Zotero (new-window-shortcut is nativeOff): off, nothing
    // of it listed as wired; on, back. The trials below check more of their own.
    it("every gated entry: off, listed off and owning nothing; on again, back", async function () {
        const bad = [];
        for (const e of gated) {
            const id = e.id;
            await wvT.withPref("weavero." + e.gate, false, async () => {
                if (!await wvT.waitFor(() => offList().includes(id), 5000)) { bad.push(id + ": not listed as off"); return; }
                if (wv._wvMainWireOwned(win, id).length) bad.push(id + ": still owns records");
                try { if (SHOWS[id]) SHOWS[id].off(); }
                catch (x) { bad.push(id + ": " + String(x)); }
            });
            if (!await wvT.waitFor(() => !offList().includes(id), 5000)) bad.push(id + ": still off after the switch came back");
            else if (SHOWS[id] && !await SHOWS[id].on()) bad.push(id + ": what it shows did not come back");
        }
        assert.deepEqual(bad, []);
    });

    for (const id of ["merge-newest", "people-toolbar-button", "suggested-toolbar-button", "coll-funnel"]) {
        it(id + ": switched off, nothing of it on the window; on again, wired as before", async function () {
            const e = gated.find((x) => x.id === id);
            if (!e) { wvT.absent("gated entry " + id); return; }
            const before = wv._wvMainWireOwned(win, id).length;
            await wvT.withPref("weavero." + e.gate, false, async () => {
                const off = await wvT.waitFor(() => offList().includes(id), 5000);
                assert.isTrue(!!off, id + " not listed as off: " + JSON.stringify(offList()));
                assert.deepEqual(wv._wvMainWireOwned(win, id), [], id + " still owns records on the window");
                if (id === "merge-newest") {
                    const C = win.customElements.get("duplicates-merge-pane");
                    if (C) assert.notInclude(lib.wvWrapLayers(C.prototype, "setItems").map((l) => l.layer), "mergeNewest", "the merge layer is still on");
                }
                if (id === "coll-funnel") {
                    assert.equal(win.document.querySelectorAll(".wv-cf-tb-button").length, 0, "a funnel button is still there");
                }
            });
            const on = await wvT.waitFor(() => !offList().includes(id), 5000);
            assert.isTrue(!!on, id + " still listed as off after the switch came back");
            if (before) {
                const back = await wvT.waitFor(() => wv._wvMainWireOwned(win, id).length > 0, 5000);
                assert.isTrue(!!back, id + ": its records did not come back");
            }
            if (id === "merge-newest") {
                const C = win.customElements.get("duplicates-merge-pane");
                if (C) assert.include(lib.wvWrapLayers(C.prototype, "setItems").map((l) => l.layer), "mergeNewest", "the merge layer did not come back");
            }
            if (id === "coll-funnel") {
                const btn = await wvT.waitFor(() => win.document.querySelector(".wv-cf-tb-button"), 5000);
                assert.isOk(btn, "the funnel button did not come back");
            }
        });
    }

    it("switches flipped in one go: one pass, the state follows the last value", async function () {
        const e = gated.find((x) => x.id === "merge-newest");
        if (!e) { wvT.absent("gated entry merge-newest"); return; }
        await wvT.withPref("weavero." + e.gate, false, async () => {
            Zotero.Prefs.set("weavero." + e.gate, true);
            Zotero.Prefs.set("weavero." + e.gate, false);
            const off = await wvT.waitFor(() => offList().includes("merge-newest"), 5000);
            assert.isTrue(!!off, "merge-newest not off after off-on-off in one task");
        });
        const on = await wvT.waitFor(() => !offList().includes("merge-newest"), 5000);
        assert.isTrue(!!on);
    });

    after(function () {
        // Whatever happened above, every gated entry whose switch is on is wired again.
        for (const e of gated) { try { if (wv._wvGateOpen(e.id)) wv._wvWireMainEntry(win, e.id); } catch (x) {} }
    });
});
