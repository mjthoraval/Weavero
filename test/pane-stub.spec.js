/* global describe, it, before, after, assert, Zotero, Services, wvT */

// The pane stub (option A; MJT 2026-12-06 ~23:25, confirmed 2026-12-15 18:07; src/modules/pane-stub.ts).
// A pane toggle that travels when its pane collapses -- the collections pane's (Weavero's, to the start
// of the items toolbar) and the context pane's (Zotero's, to the end of the reader toolbar) -- parks in
// a 37-px stub of its pane at the window's edge: a band painted on the bar (the fill, then Zotero's
// 1-px pane divider), the button centred in it as the item pane's side navigation centres its buttons.
// MJT's two choices of 2026-12-15 21:39 are guarded here:
//   - the fill is Zotero's hover fill, `--fill-quinary` ("V1: hover fill", q:20261215-2139-3537bc02-3);
//   - the parked button is centred in the stub ("a: centred, update test", q:20261215-2139-3537bc02-4;
//     its place against the open one: test/collections-pane-toggle.spec.js).
// Open: no stub, nothing changed. The pref off (weavero.collectionsPaneToggle): no stub, no sheet.

describe("Weavero — pane stub behind the travelling pane toggles", function () {
    this.timeout(90000);
    const STUB_W = 37;          // Zotero's $width-sidenav (scss/abstracts/_variables.scss)
    const CENTRE = 18;          // side navigation: padding 4 + 28 / 2 (scss/elements/_itemPaneSidenav.scss)
    const AFTER = 8;            // the next button from the stub's divider: Zotero's toolbar padding
    let wv, lib, win, doc, att, reader, cptHad, ctxWas, paneWas;

    const R = (el) => el.getBoundingClientRect();
    const vEl = (id) => lib.wvViewEl(doc, id);
    const idoc = () => reader && reader._iframeWindow && reader._iframeWindow.document;
    const waitFor = async (fn, ms, what) => {
        const v = await wvT.waitFor(() => { try { return fn() || null; } catch (e) { return null; } }, ms, 50);
        if (!v) throw new Error("timeout: " + what);
        return v;
    };
    const quinary = (w, d) => w.getComputedStyle(d.documentElement).getPropertyValue("--fill-quinary").trim();
    const stubFill = (w, d) => w.getComputedStyle(d.documentElement).getPropertyValue("--wv-pane-stub-fill").trim();
    const libCollapsed = () => vEl("zotero-collections-pane").hasAttribute("collapsed");
    const libTabID = () => ((win.Zotero_Tabs._tabs || []).find(t => /library/.test(String(t.type))) || { id: "zotero-pane" }).id;
    async function setLibrary(collapsed) {
        const libTab = libTabID();
        win.Zotero_Tabs.select(libTab);
        await waitFor(() => win.Zotero_Tabs.selectedID === libTab, 5000, "library tab selected");
        if (libCollapsed() !== collapsed) wv._wvCollectionsPaneToggle(win);
        await waitFor(() => libCollapsed() === collapsed, 5000, "collections pane " + (collapsed ? "collapsed" : "open"));
        await waitFor(() => (vEl("zotero-toolbar-item-tree").hasAttribute("wv-pane-stub")) === collapsed, 5000,
            "the items toolbar's stub mark " + (collapsed ? "on" : "off"));
        await new Promise(r => win.requestAnimationFrame(() => r(undefined)));
    }
    async function setContextPane(collapsed) {
        win.Zotero_Tabs.select(reader.tabID);
        await waitFor(() => win.Zotero_Tabs.selectedID === reader.tabID, 5000, "reader tab selected");
        if (!!win.ZoteroContextPane.collapsed !== collapsed) win.ZoteroContextPane.collapsed = collapsed;
        await waitFor(() => !!win.ZoteroContextPane.collapsed === collapsed, 5000, "context pane " + (collapsed ? "collapsed" : "open"));
        if (collapsed) await waitFor(() => idoc().querySelector(".toolbar > .end > .context-pane-toggle"), 10000, "the reader toolbar's pane toggle");
        else await waitFor(() => !idoc().querySelector(".toolbar > .end > .context-pane-toggle"), 10000, "no reader toolbar toggle while open");
        await new Promise(r => reader._iframeWindow.requestAnimationFrame(() => r(undefined)));
    }

    before(async function () {
        wv = wvT.plugin();
        lib = wvT.lib();
        if (!wv || typeof wv._wvCollectionsPaneToggle !== "function") wvT.absent("plugin._wvCollectionsPaneToggle");
        if (!lib || typeof lib.wvViewEl !== "function") wvT.absent("lib.wvViewEl");
        win = Zotero.getMainWindow();
        doc = win.document;
        cptHad = Services.prefs.getBranch("extensions.zotero.").prefHasUserValue("weavero.collectionsPaneToggle") ? Zotero.Prefs.get("weavero.collectionsPaneToggle") : undefined;
        Zotero.Prefs.set("weavero.collectionsPaneToggle", true);
        paneWas = libCollapsed();
        ctxWas = !!win.ZoteroContextPane.collapsed;
        att = await wvT.createTestPDFItem("WV-TEST pane stub");
        reader = await wvT.openReaderTab(att.id, 30000);
        await waitFor(() => idoc() && idoc().getElementById("wv-pane-stub-style"), 15000, "the stub sheet in the reader page");
    });

    after(async function () {
        try { if (reader) await setContextPane(ctxWas); } catch (e) {}
        try { if (reader) wvT.closeReaderTab(reader); } catch (e) {}
        try { if (att) await att.eraseTx(); } catch (e) {}
        try { win.Zotero_Tabs.select(libTabID()); if (libCollapsed() !== paneWas) wv._wvCollectionsPaneToggle(win); } catch (e) {}
        try { if (cptHad === undefined) Zotero.Prefs.clear("weavero.collectionsPaneToggle"); else Zotero.Prefs.set("weavero.collectionsPaneToggle", cptHad); } catch (e) {}
    });

    it("library, collections pane collapsed: the toggle sits centred in a 37-px stub filled with Zotero's hover fill", async function () {
        await setLibrary(true);
        const bar = vEl("zotero-toolbar-item-tree"), view = vEl("zotero-trees");
        const btn = doc.querySelector("#wv-tb-toggle-collections-pane");
        assert.ok(doc.getElementById("wv-pane-stub-style"), "the stub sheet in the main window");
        assert.strictEqual(btn.parentElement, vEl("zotero-items-toolbar"), "parked first in the items toolbar");
        assert.strictEqual(stubFill(win, doc), quinary(win, doc), "the stub's fill is --fill-quinary (MJT 2026-12-15, V1)");
        const cs = win.getComputedStyle(bar);
        assert.match(cs.backgroundImage, /^linear-gradient\(to right/, "the band on the items toolbar: " + cs.backgroundImage.slice(0, 120));
        // The band runs from the bar's start to the view's edge + 37 (the bar may start a pixel in).
        const barOff = R(bar).left - R(view).left;
        assert.isAtMost(Math.abs(parseFloat(bar.style.getPropertyValue("--wv-pane-stub-w")) + barOff - STUB_W), 0.5,
            "the stub ends 37 px from the view's edge (bar at +" + barOff + ", band " + bar.style.getPropertyValue("--wv-pane-stub-w") + ")");
        if (!doc.hidden) {
            const b = R(btn), bb = parseFloat(cs.borderBottomWidth) || 0, rb = R(bar);
            const dx = (b.left + b.width / 2) - (R(view).left + CENTRE);
            const dy = (b.top + b.height / 2) - (rb.top + (rb.height - bb) / 2);
            assert.isAtMost(Math.abs(dx), 0.5, "centred across the stub (dx " + dx + ")");
            assert.isAtMost(Math.abs(dy), 0.5, "centred down the bar (dy " + dy + ")");
            const next = btn.nextElementSibling;
            assert.isAtMost(Math.abs(R(next).left - (R(view).left + STUB_W) - AFTER), 1,
                "the next button 8 px after the divider (" + (next.id || next.className) + " at " + (R(next).left - R(view).left) + ")");
        }
    });

    it("library, collections pane open: no stub", async function () {
        await setLibrary(false);
        const bar = vEl("zotero-toolbar-item-tree");
        assert.isFalse(bar.hasAttribute("wv-pane-stub"));
        assert.strictEqual(bar.style.getPropertyValue("--wv-pane-stub-w"), "", "no band width left on the bar");
        assert.strictEqual(win.getComputedStyle(bar).backgroundImage, "none", "nothing painted on the items toolbar");
    });

    // Review of 2026-12-16: the collapse places the button now and once more at the next frame. Opened
    // again before that frame, the late pass must not put the stub back beside the open pane.
    it("library, collapsed and opened again before the next frame: no stub, the open toggle where it was", async function () {
        await setLibrary(false);
        const frame = () => new Promise(r => win.requestAnimationFrame(() => r(undefined)));
        const bar = vEl("zotero-toolbar-item-tree"), btn = doc.querySelector("#wv-tb-toggle-collections-pane");
        const start = btn.style.marginInlineStart, end = btn.style.marginInlineEnd;
        wv._wvCollectionsPaneToggle(win);
        await Promise.resolve();   // the pane's observer has placed the button; no frame yet
        assert.isTrue(libCollapsed(), "fixture: collapsed");
        assert.isTrue(bar.hasAttribute("wv-pane-stub"), "fixture: the first pass made the stub");
        wv._wvCollectionsPaneToggle(win);
        await Promise.resolve();
        assert.isFalse(libCollapsed(), "fixture: open again");
        await frame();
        await frame();
        assert.isFalse(bar.hasAttribute("wv-pane-stub"), "no stub mark beside the open pane");
        assert.strictEqual(bar.style.getPropertyValue("--wv-pane-stub-w"), "", "no band width left on the bar");
        assert.strictEqual(btn.style.marginInlineStart, start, "the open toggle's start margin");
        assert.strictEqual(btn.style.marginInlineEnd, end, "the open toggle's end margin");
    });

    it("reader tab, context pane collapsed: Zotero's toggle sits centred in the same stub", async function () {
        await setContextPane(true);
        const d = idoc(), w = reader._iframeWindow;
        const tb = d.querySelector(".toolbar"), btn = d.querySelector(".toolbar > .end > .context-pane-toggle");
        assert.strictEqual(stubFill(w, d), quinary(w, d), "the reader page's stub fill is --fill-quinary");
        const cs = w.getComputedStyle(tb);
        assert.match(cs.backgroundImage, /^linear-gradient\(to left/, "the band at the reader toolbar's end: " + cs.backgroundImage.slice(0, 120));
        if (!doc.hidden) {
            const b = R(btn), t = R(tb), bb = parseFloat(cs.borderBottomWidth) || 0;
            const dx = (b.left + b.width / 2) - (t.right - CENTRE);
            const dy = (b.top + b.height / 2) - (t.top + (t.height - bb) / 2);
            assert.isAtMost(Math.abs(dx), 0.5, "centred across the stub (dx " + dx + ")");
            assert.isAtMost(Math.abs(dy), 0.5, "centred down the toolbar (dy " + dy + ")");
            let prev = btn.previousElementSibling;
            while (prev && (w.getComputedStyle(prev).display === "none" || R(prev).width < 1)) prev = prev.previousElementSibling;
            if (prev) {
                assert.isAtMost(Math.abs((t.right - STUB_W) - R(prev).right - AFTER), 1,
                    "the button before it ends 8 px before the divider (" + (prev.id || String(prev.className)) + ")");
            }
        }
    });

    it("reader tab, context pane open: no stub", async function () {
        await setContextPane(false);
        const d = idoc();
        assert.strictEqual(reader._iframeWindow.getComputedStyle(d.querySelector(".toolbar")).backgroundImage, "none", "nothing painted on the reader toolbar");
    });

    it("the collections-pane toggle off: the stub goes with it", async function () {
        await setLibrary(true);
        Zotero.Prefs.set("weavero.collectionsPaneToggle", false);
        await waitFor(() => !doc.querySelector("#wv-tb-toggle-collections-pane"), 5000, "the toggle removed");
        await waitFor(() => !doc.querySelector("[wv-pane-stub]") && !doc.getElementById("wv-pane-stub-style"), 5000, "no stub mark, no sheet");
        const bar = vEl("zotero-toolbar-item-tree");
        assert.strictEqual(bar.style.getPropertyValue("--wv-pane-stub-w"), "", "no band width left on the bar");
        Zotero.Prefs.set("weavero.collectionsPaneToggle", true);
        await waitFor(() => doc.querySelector("#wv-tb-toggle-collections-pane"), 5000, "the toggle back");
        await waitFor(() => vEl("zotero-toolbar-item-tree").hasAttribute("wv-pane-stub"), 5000, "the stub back while the pane is collapsed");
    });
});
