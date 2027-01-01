/* global describe, it, before, after, assert, Zotero, wvT, Components */
// The side pane of a closed tab leaves memory. Each reader tab opened and closed left its whole item pane behind, with every
// section in it (Zotero 10.0.11 and 11.0, 2026-12-30: 0.32 MB a tab with Zotero alone, 0.6 with Weavero). Four things
// outside the pane held it: Zotero's note editor of the Attachment section, registered with the window's translations and
// with its `unload` and never taken off (WV-TEMP-NOTEROOT, modules/pane-gone.ts), and Weavero's own watch on the abstract's text
// field (abstract-lines.ts) and on the sections' sizes (pane.ts, the pin anchor).
describe("Weavero — the side pane of a closed tab is not kept", function () {
    this.timeout(180000);
    const Cu = Components.utils;
    let win, doc, ZT, paper, pdf;
    const paneOf = (id) => doc.querySelector('item-details[data-tab-id="' + id + '"]');
    /** Opens the paper in a tab, with its pane drawn. */
    async function open(file = pdf) {
        const r = /** @type {any} */ (await Zotero.Reader.open(file.id, null, { allowDuplicate: true, openInWindow: false }));
        const id = r.tabID;
        assert.ok(await wvT.waitFor(() => { const p = paneOf(id); return p && p.querySelector("abstract-box textarea") && p.querySelector("#attachment-note-editor"); }, 30000, 100), "fixture: the pane of the tab");
        await wvT.sleep(1500);   // fixed-wait: what Weavero does a moment after the pane is drawn leaves no mark to wait for
        return id;
    }
    /** A pane and its sections, by weak references with their names. */
    const refsOf = (pane) => [["the pane", Cu.getWeakReference(pane)],
        ...Array.from(pane.querySelectorAll("collapsible-section"), (s) => [s.parentElement.localName, Cu.getWeakReference(s.parentElement)])];
    /** Collects until none of `refs` is left, 30 s at most. */
    async function noneLeft(refs) {
        // Asked for after a whole round only: a weak reference's get() keeps the node until the next collection.
        let left = refs.length;
        for (const b = wvT.budget(30000); left && !b.over();) {
            for (let i = 0; i < 6; i++) {
                await new Promise((res) => Cu.schedulePreciseGC(() => res(true)));
                Cu.forceCC();
            }
            await wvT.sleep(500);   // fixed-wait: between two rounds of collection
            left = refs.filter((r) => r[1].get()).length;
        }
        assert.strictEqual(left, 0, left + " of " + refs.length + " still in memory: " + [...new Set(refs.filter((r) => r[1].get()).map((r) => r[0]))].join(", "));
    }

    before(async function () {
        if (!wvT.plugin()) wvT.absent("plugin");
        win = Zotero.getMainWindow(); doc = win.document; ZT = win.Zotero_Tabs;
        paper = new Zotero.Item("journalArticle");
        paper.setField("title", "WV-TEST closed tab pane");
        paper.setField("abstractNote", "An invented abstract, long enough for more than four lines in a narrow pane. ".repeat(12));
        await paper.saveTx();
        pdf = await wvT.createTestPDFItem("wv-closed-pane", { parentItemID: paper.id });
    });

    after(async function () {
        if (pdf) for (const t of ZT._tabs.filter((x) => x.data && x.data.itemID === pdf.id)) ZT.close(t.id);
        await wvT.erase(...[pdf, paper].filter(Boolean));
    });

    it("three tabs opened and closed, then a fourth opened: no pane of the three and no section of it is left", async function () {
        const refs = [];
        // In a function of its own: nothing of the panes stays in this test's scope.
        const openAndClose = async () => {
            const id = await open(), pane = paneOf(id);
            refs.push(...refsOf(pane));
            ZT.close(id);
            assert.ok(await wvT.waitFor(() => !paneOf(id), 10000, 100), "fixture: the pane went with its tab");
        };
        for (let i = 0; i < 3; i++) await openAndClose();
        assert.isAbove(refs.length, 15, "fixture: the sections counted");
        // The side navigation of the tabs keeps the last pane it served until the next (contextPane.js _selectItemContext, which hands
        // its pin on): Zotero's own, one pane at most, never more with more tabs. A tab open now takes its place.
        const last = await open();
        await noneLeft(refs);
        ZT.close(last);
    });

    it("a section moved in a pane that stays keeps its note editor, and its abstract is still cut at a new width", async function () {
        const id = await open(), pane = paneOf(id), editor = pane.querySelector("#attachment-note-editor"), section = editor.closest("attachment-box");
        const abs = pane.querySelector("abstract-box"), where = abs.parentElement, next = abs.nextSibling;
        assert.ok(section && where, "fixture: the two sections");
        const at = section.nextSibling, place = section.parentElement;
        section.parentElement.insertBefore(section, section.parentElement.firstChild); section.parentElement.insertBefore(section, at);
        where.insertBefore(abs, where.firstChild); where.insertBefore(abs, next);
        await wvT.sleep(500);   // fixed-wait: the observer has run; nothing is to happen
        const now = pane.querySelector("#attachment-note-editor");
        assert.ok(now && now.isConnected && section.contains(now), "the note editor is in its section");
        assert.ok(await wvT.waitFor(() => { const b = pane.querySelector("abstract-box"); return b && b.querySelector(".wv-refs-card-more"); }, 5000, 100), "More under the abstract");
        // Taken out, and put back long after the observer has let go of it: Zotero's sections build themselves again (elements/base.js).
        section.remove(); abs.remove();
        await wvT.sleep(1000);   // fixed-wait: gone for good, as far as anyone can tell
        place.insertBefore(section, at); where.insertBefore(abs, next);
        const again = pane.querySelector("#attachment-note-editor");
        assert.ok(again && section.contains(again), "put back later: the note editor is in its section");
        await pane.render();
        assert.ok(await wvT.waitFor(() => { const b = pane.querySelector("abstract-box"); return b && b.querySelector(".wv-refs-card-more"); }, 5000, 100), "put back later: More under the abstract");
        ZT.close(id);
    });

    it("a split separated: the panes it drew for its sides are not left", async function () {
        const wv = wvT.plugin(), CP = win.ZoteroContextPane;
        for (const m of ["_wvTabSplitCreate", "_wvTabSplitSeparate"]) if (typeof wv[m] !== "function") wvT.absent("plugin." + m);
        const was = Zotero.Prefs.get("weavero.enableSplitView"), collapsed = CP.collapsed, w = win.outerWidth, h = win.outerHeight;
        const setPane = async (shown) => { if (CP.collapsed === shown) { CP.togglePane(); await wvT.sleep(700); } };   // fixed-wait: Zotero's pane opens or closes in steps
        const ghost = () => doc.getElementById("wv-tsplit-ghost");
        const other = await wvT.createTestPDFItem("wv-closed-pane-2", { parentItemID: paper.id });
        const refs = [];
        let split = null, a, b;
        // In a function of its own: nothing of the panes stays in this test's scope.
        const shown = async (side) => {
            ZT.select(side === a ? b : a);
            const there = await wvT.waitFor(() => { const g = ghost(); return g && g.getAttribute("data-tab-id") === side && g.querySelector("abstract-box textarea"); }, 15000, 100);
            const g = ghost();
            assert.ok(there, "fixture: the split's own pane for the " + (side === a ? "left" : "right") + " side: " + (g ? (g.getAttribute("data-tab-id") === side ? "its" : "the other") + " side's, " + g.querySelectorAll("collapsible-section").length + " sections" : "none") + ", Zotero's pane " + (CP.collapsed ? "closed" : "open"));
            await wvT.sleep(1500);   // fixed-wait: what Weavero does a moment after the pane is drawn leaves no mark to wait for
            refs.push(...refsOf(ghost().querySelector("item-details")));
        };
        try {
            Zotero.Prefs.set("weavero.enableSplitView", true);
            win.resizeTo(1920, 1040);
            a = await open(); b = await open(other);
            split = wv._wvTabSplitCreate(win, a, b, { select: "right" });
            assert.ok(split, "fixture: the split");
            await wvT.sleep(1200);   // fixed-wait: the split takes its places in steps
            // Each side has its own pane, open or closed: both open.
            for (const id of [b, a]) { ZT.select(id); await wvT.sleep(900); await setPane(true); }   // fixed-wait: the panes come to rest
            await shown(b);
            await shown(a);
            assert.isAbove(refs.length, 10, "fixture: the sections counted");
            wv._wvTabSplitSeparate(win, split.id); split = null;
            assert.ok(await wvT.waitFor(() => !doc.querySelector(".wv-tsplit-own"), 10000, 100), "fixture: the split's own panes went with it");
            await noneLeft(refs);
        } finally {
            if (split) wv._wvTabSplitSeparate(win, split.id);
            await setPane(!collapsed);
            for (const t of ZT._tabs.filter((x) => x.data && [pdf.id, other.id].includes(x.data.itemID))) ZT.close(t.id);
            if (was === undefined) Zotero.Prefs.clear("weavero.enableSplitView"); else Zotero.Prefs.set("weavero.enableSplitView", was);
            Zotero.Prefs.clear("weavero.tabSplits");
            win.resizeTo(w, h);
            await wvT.erase(other);
        }
    });
});
