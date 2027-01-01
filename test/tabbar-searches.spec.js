/* global describe, it, before, after, assert, Zotero, wvT */
// What a tab switch looks through (MJT's first priority on 2026-12-30: a slow tab switch). The tab
// strip's passes run at every change of the bar and at every tab event. They searched the document
// with a LIST of selectors, for which Gecko takes no shortcut by id (servo/components/style/dom_apis.rs,
// query_selector_fast): the whole window was walked twice a pass, with no split and no lock either.
// And every reader's marks were gone through for a paper open beside it, with none beside.
describe("Weavero — a tab switch searches the tab bar, not the window", function () {
    this.timeout(200000);
    let wv, win, doc, ZT, prevSplit, pinned = null;
    const pdfs = [];
    const tabOf = (it) => ZT._tabs.find(t => t && t.data && t.data.itemID === it.id) || null;
    const NAMED = ["data-wv-tdock", "data-wv-tdock-beside", "data-wv-tsplit"];
    const marked = (a) => Array.from(doc.getElementsByTagName("*")).filter(x => x.hasAttribute(a));
    const idOf = (el) => el.getAttribute("data-id") || el.getAttribute("data-tab-id");
    const zoteroPins = () => typeof ZT.setPinned === "function";
    // Zotero with its own pins takes setPinned; an older one, Weavero's (as split-strip.spec.js).
    const setPin = async (t, on) => {
        if (on && !zoteroPins()) wv._pinTabByCommand(win, Zotero.Items.get(t.data.itemID));
        else wv._wvSetTabPinned(win, t, on);
        wv._applyPinnedTabs(win);
        const icon = () => !!doc.querySelector('#wv-pinned-mirrors .wv-pinned-mirror[data-tab-id="' + t.id + '"]');
        return wvT.waitFor(() => icon() === on, 5000, 100);
    };
    /** `n` switches among the PDFs: how often each of `names` ran, and the lists the document was searched for. */
    async function switches(n, names) {
        // The last thing a tab event starts (tab-split.ts _wvTabSplitSync, its timer): once it ran, the switch's passes did.
        const LAST = "_wvRefsBesideSyncWin", ran = {}, own = {}, was = {}, lists = [];
        for (const k of [...names, LAST]) {
            own[k] = Object.prototype.hasOwnProperty.call(wv, k); was[k] = wv[k]; ran[k] = 0;
            wv[k] = function () { ran[k]++; return was[k].apply(this, arguments); };
        }
        const native = doc.querySelectorAll;
        doc.querySelectorAll = function (s) { if (String(s).includes(",") && /tab-bar-container|wv-pinned|wv-tdock|wv-tsplit|\.tab\b/.test(s)) lists.push(String(s)); return native.call(doc, s); };
        try {
            for (let i = 0; i < n; i++) {
                const id = pdfs.map(p => tabOf(p).id).find(x => x !== ZT.selectedID && (i % 2 || x !== pinned.id)), before = ran[LAST];
                ZT.select(id);
                assert.ok(await wvT.waitFor(() => ZT.selectedID === id && ran[LAST] > before, 5000, 50), "fixture: switch " + i + " done");
            }
        }
        finally { delete doc.querySelectorAll; for (const k of [...names, LAST]) { if (own[k]) wv[k] = was[k]; else delete wv[k]; } }
        return { ran, lists };
    }

    before(async function () {
        wv = wvT.plugin(); if (!wv) wvT.absent("plugin");
        win = Zotero.getMainWindow(); doc = win.document; ZT = win.Zotero_Tabs;
        prevSplit = Zotero.Prefs.get("weavero.enableSplitView");
        Zotero.Prefs.set("weavero.enableSplitView", true);
        for (const s of (win._wvTSplits || []).slice()) wv._wvTabSplitSeparate(win, s.id);
        for (let i = 0; i < 3; i++) {
            const p = await wvT.createTestPDFItem("wv-tbs-" + i); pdfs.push(p);
            await Zotero.Reader.open(p.id, null, { openInWindow: false });
            assert.ok(await wvT.waitFor(() => tabOf(p), 20000, 100), "fixture: tab " + i);
        }
        assert.ok(await wvT.waitFor(() => pdfs.every(p => { const r = /** @type {any} */ (Zotero.Reader.getByTabID(tabOf(p).id)); return r && r._wvRefsMO; }), 30000, 200), "fixture: the three readers wired");
        pinned = tabOf(pdfs[0]);
        assert.ok(await setPin(pinned, true), "fixture: the pinned icon");
    });

    // A case that failed leaves no lock and no split to the next one.
    afterEach(function () {
        if (!win) return;
        if (wv._wvTabDockOf(win)) wv._wvTabDockSet(win, null);
        for (const s of (win._wvTSplits || []).slice()) wv._wvTabSplitSeparate(win, s.id);
    });

    after(async function () {
        if (!win) return;
        try { wv._wvTabDockSet(win, null); } catch (er) {}
        for (const s of (win._wvTSplits || []).slice()) { try { wv._wvTabSplitSeparate(win, s.id); } catch (er) {} }
        try { if (pinned) await setPin(pinned, false); } catch (er) {}
        for (const p of pdfs) { const t = tabOf(p); if (t) { try { ZT.close(t.id); } catch (er) {} } }
        if (pdfs.length) await wvT.erase(...pdfs);
        if (prevSplit === undefined) Zotero.Prefs.clear("weavero.enableSplitView"); else Zotero.Prefs.set("weavero.enableSplitView", prevSplit);
    });

    it("no strip pass searches the whole window: nothing on, a locked tab, a split", async function () {
        const look = async (what) => {
            const r = await switches(4, ["_wvTabSplitMarkStrip", "_wvTabDockMarkStrip"]);
            assert.isAbove(r.ran._wvTabSplitMarkStrip, 0, what + ": the strip pass ran");
            assert.isAbove(r.ran._wvTabDockMarkStrip, 0, what + ": the lock's too");
            assert.deepEqual(r.lists, [], what + ": the document searched for a list");
        };
        await look("nothing on");
        assert.isTrue(wv._wvTabDockSet(win, pinned.id), "fixture: locked");
        await look("a locked tab");
        wv._wvTabDockSet(win, null);
        const s = wv._wvTabSplitCreate(win, tabOf(pdfs[1]).id, tabOf(pdfs[2]).id, { select: "left" });
        assert.ok(s, "fixture: the split");
        await look("a split");
        wv._wvTabSplitSeparate(win, s.id);
    });

    it("the marks still reach the tab and its pinned icon, and all go with the lock and the split", async function () {
        for (const a of NAMED) assert.deepEqual(marked(a).map(idOf), [], "fixture: no " + a);
        ZT.select(tabOf(pdfs[1]).id);
        assert.isTrue(wv._wvTabDockSet(win, pinned.id), "fixture: locked");
        // Zotero's own pins draw a pinned tab twice (tabBar.jsx, .pinned-tabs and .tabs-wrapper), Weavero its icon.
        const all = () => Array.from(doc.getElementById("tab-bar-container").getElementsByTagName("*")).filter(x => idOf(x) === pinned.id);
        await wvT.waitFor(() => marked("data-wv-tdock").length === all().length && marked("data-wv-tdock-beside").length, 5000, 100);
        assert.isAtLeast(all().length, 2, "fixture: the pinned tab and its icon");
        assert.sameMembers(marked("data-wv-tdock"), all(), "the locked tab wherever the bar draws it, and nothing else");
        assert.ok(marked("data-wv-tdock").some(x => x.classList.contains("wv-pinned-mirror")), "the icon marked");
        assert.deepEqual(marked("data-wv-tdock-beside").map(idOf), [tabOf(pdfs[1]).id], "the tab beside it");
        wv._wvTabDockSet(win, null);
        await wvT.waitFor(() => !marked("data-wv-tdock").length && !marked("data-wv-tdock-beside").length, 5000, 100);
        for (const a of NAMED) assert.deepEqual(marked(a).map(idOf), [], "after the lock: no " + a);
        const L = tabOf(pdfs[1]).id, R = tabOf(pdfs[2]).id, s = wv._wvTabSplitCreate(win, L, R, { select: "left" });
        await wvT.waitFor(() => marked("data-wv-tsplit").length === 2, 5000, 100);
        assert.deepEqual(marked("data-wv-tsplit").map(x => idOf(x) + " " + x.getAttribute("data-wv-tsplit")), [L + " left", R + " right"], "the pair");
        wv._wvTabSplitSeparate(win, s.id);
        await wvT.waitFor(() => !marked("data-wv-tsplit").length, 5000, 100);
        for (const a of NAMED) assert.deepEqual(marked(a).map(idOf), [], "after the split: no " + a);
    });

    it("the split's splitter is placed from one reading of the deck's width, and follows a resize", async function () {
        const s = wv._wvTabSplitCreate(win, tabOf(pdfs[1]).id, tabOf(pdfs[2]).id, { select: "left" });
        const deck = doc.getElementById("tabs-deck"), sp = () => doc.querySelector(".wv-tsplit-splitter");
        assert.ok(s && await wvT.waitFor(() => sp() && sp().getAttribute("aria-valuemax"), 5000, 50), "fixture: the splitter");
        const native = deck.getBoundingClientRect;
        let n = 0;
        deck.getBoundingClientRect = function () { n++; return native.call(deck); };
        const pass = () => { n = 0; wv._wvTabSplitPlaceLayer(win); return n; };
        const max = () => Number(sp().getAttribute("aria-valuemax")), was = deck.style.marginRight;
        try {
            assert.strictEqual(pass(), 1, "the deck's box read once in a pass");
            const before = max(), w = native.call(deck).width;
            deck.style.setProperty("margin-right", "120px");
            const less = w - native.call(deck).width;
            assert.isAbove(less, 50, "fixture: the deck is narrower");
            pass();
            assert.approximately(before - max(), less, 1.5, "the next pass takes the new width");
        }
        finally { delete deck.getBoundingClientRect; deck.style.marginRight = was; wv._wvTabSplitSeparate(win, s.id); }
    });

    it("with no paper beside another, no reader's marks are gone through; a pair is, and once more when it is parted", async function () {
        const ROWS = "_wvRefsBesideRows";
        await switches(3, [ROWS]);   // each reader once, for what a wiring before left
        assert.strictEqual((await switches(4, [ROWS])).ran[ROWS], 0, "nothing beside");
        // Which readers a pass finds beside another, and which it goes through with nothing beside.
        const APPLY = "_wvRefsBesideApply", pair = [pdfs[1], pdfs[2]].map(p => Zotero.Reader.getByTabID(tabOf(p).id));
        const beside = (r) => wv._wvRefsBesideIDs(r).length > 0, own = {}, was = {}, seen = new Set(), cleaned = [];
        for (const k of [APPLY, ROWS]) { own[k] = Object.prototype.hasOwnProperty.call(wv, k); was[k] = wv[k]; }
        wv[APPLY] = function (r) { if (beside(r)) seen.add(r); return was[APPLY].apply(this, arguments); };
        wv[ROWS] = function (r) { if (!beside(r)) cleaned.push(r); return was[ROWS].apply(this, arguments); };
        try {
            const s = wv._wvTabSplitCreate(win, tabOf(pdfs[1]).id, tabOf(pdfs[2]).id, { select: "left" });
            assert.ok(s, "fixture: the split");
            assert.ok(await wvT.waitFor(() => pair.every(r => seen.has(r)), 5000, 50), "fixture: a pass with each of the pair beside the other");
            cleaned.length = 0;
            wv._wvTabSplitSeparate(win, s.id);
            assert.ok(await wvT.waitFor(() => pair.every(r => cleaned.includes(r)), 5000, 50), "both of the pair cleaned");
        }
        finally { for (const k of [APPLY, ROWS]) { if (own[k]) wv[k] = was[k]; else delete wv[k]; } }
        assert.sameMembers(cleaned, pair, "each of the pair once, no other reader");
        assert.strictEqual((await switches(4, [ROWS])).ran[ROWS], 0, "nothing beside again");
    });
});
