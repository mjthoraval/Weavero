/* global describe, it, before, after, afterEach, assert, Zotero, PathUtils, IOUtils, wvT */

// The buttons Weavero draws on a row (References, Citing Papers) go with the pane that holds the row (leftbtn141; MJT
// 2026-12-23, "One leftover icon": over Zotero's merge pane, at the right of Short Title, one button of a References row).
//
// Zotero's item pane, its reader side pane and its tabs are XUL decks: every panel is laid out in the same place, and the
// ones not chosen are hidden by an INHERITED `visibility: hidden` alone (toolkit xul.css). A `visibility: visible` further
// down undoes it, and the button shows through the panel on top. `visibility: inherit` shows it with its pane only.
// The same words anywhere in src: test/unit/deck-visibility.unit.ts.

describe("Weavero — a row's buttons are not left over another pane", function () {
    this.timeout(120000);
    const made = [], /** @type {any[]} */ added = [];
    let sideWas = null;
    let wv, win, doc, ZT, Cited, citedPdf, One, Two, twoPdf;
    const DOI = "10.5555/wv.hb.paper", CITED = "10.5555/wv.hb.cited";
    const IU = () => /** @type {any} */ (globalThis).InspectorUtils || win.InspectorUtils;

    async function article(title, DOI, first) {
        const it = new Zotero.Item("journalArticle");
        it.libraryID = Zotero.Libraries.userLibraryID;
        it.setField("title", title);
        it.setField("date", "2024");
        it.setField("DOI", DOI);
        it.setCreators([{ creatorType: "author", lastName: first, firstName: "Mette-Jane" }]);
        await it.saveTx();
        made.push(it);
        return it;
    }
    async function pdfOf(parent, name) {
        const path = PathUtils.join(PathUtils.tempDir, name + "-" + Date.now() + ".pdf");
        await IOUtils.writeUTF8(path, wvT.minimalPDFBytes());
        const att = await Zotero.Attachments.importFromFile({ file: Zotero.File.pathToFile(path), parentItemID: parent.id });
        try { await IOUtils.remove(path); } catch (e) {}
        made.push(att);
        return att;
    }
    const tabOf = (att) => ZT._tabs.find((t) => t && t.data && t.data.itemID === att.id) || null;
    async function openTab(att) {
        if (!tabOf(att)) await Zotero.Reader.open(att.id, null, { openInWindow: false });
        assert.ok(await wvT.waitFor(() => tabOf(att), 20000, 50), "fixture: a reader tab");
        return tabOf(att);
    }
    const library = () => ZT.select(ZT._tabs[0].id);
    const pane = () => win.ZoteroPane.itemPane;
    const css = (el) => win.getComputedStyle(el);
    const drawn = (el) => { const r = el.getBoundingClientRect(); return css(el).visibility === "visible" && r.width > 0 && r.height > 0; };
    /** Weavero's elements still drawn in the panels `deck` does not show. Not those of Zotero's toolbars, which Zotero
     *  itself keeps `visible !important` in every tab (overlay.css .zotero-toolbar), under the tab on top. */
    const left = (deck) => Array.from(deck.children).filter((p) => p !== deck.selectedPanel)
        .flatMap((p) => Array.from(p.querySelectorAll('[class*="wv-"]'))).filter((el) => drawn(el) && !el.closest(".zotero-toolbar"))
        .map((el) => el.className + " " + (el.getAttribute("data-wv-refs-act") || el.getAttribute("data-wv-cb-act") || ""));
    const section = () => /** @type {any} */ (pane().querySelector('item-details item-pane-custom-section[data-pane$="weavero-references"]'));
    const row = () => { const s = section(); return s && Array.from(s.querySelectorAll(".wv-refs-sec-row")).find((r) => r.getBoundingClientRect().height > 0) || null; };
    const buttons = (r) => Array.from(r.querySelectorAll(".wv-refs-btn"));
    const marked = (r) => r.querySelector(".wv-refs-btn[data-wv-open]");

    /** The first copy selected, its References drawn: one row, of a paper whose PDF is open in a tab. */
    async function theRow() {
        library();
        await win.ZoteroPane.selectItem(One.id);
        // This paper's own button: until Zotero draws the section again, hidden meanwhile, it holds the one of the item shown
        // before, and a press there asks for that item's references (after feeds-why.spec.js, 2026-12-24).
        const go = () => { const s = section(); return s && s.querySelector('.wv-refs-online[data-wv-refs-doi="' + DOI + '"] > .wv-refs-online-go'); };
        assert.ok(await wvT.waitFor(() => (row() && marked(row())) || (go() && go().getAttribute("data-wv-refs-online") === "get"), 15000, 50), "fixture: the References section");
        if (!row()) go().dispatchEvent(new win.MouseEvent("click", { bubbles: true, cancelable: true, button: 0, detail: 1 }));
        assert.ok(await wvT.waitFor(() => row() && marked(row()), 15000, 50), "fixture: its row, the paper's document open");
        assert.equal(pane().mode, "item");
        return row();
    }
    /** Two copies selected, then Merge Items: Zotero's merge pane, as in MJT's picture. */
    async function merge() {
        await win.ZoteroPane.selectItems([One.id, Two.id]);
        assert.ok(await wvT.waitFor(() => win.ZoteroPane.getSelectedItems().length === 2, 5000, 50), "fixture: two items selected");
        win.ZoteroPane.mergeSelectedItems();
        assert.ok(await wvT.waitFor(() => pane().mode === "duplicates", 5000, 50), "fixture: the merge pane");
    }

    // The four sections are what this file checks: they are not the default (one section, Connections, is).
    let fourBack = null;
    before(async function () { this.timeout(30000); fourBack = await wvT.fourSections(); });
    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        for (const m of ["_wvRefsOnlineFetch", "_wvRefsOnlineForget", "_wvRefsIndexEnsure", "_wvRefsFlush", "_wvRefsSecRow", "_wvCbSecRow", "_wvRefsSecInit"]) wvT.method(m);
        win = Zotero.getMainWindow(); doc = win.document; ZT = win.Zotero_Tabs;
        Cited = await article("WV-TEST Splashing on an invented plate", CITED, "Thoranel");
        citedPdf = await pdfOf(Cited, "wv-hb-cited");
        One = await article("WV-TEST A paper saved twice", DOI, "Thoranel");
        Two = await article("WV-TEST A paper saved twice", DOI, "Thoranel");
        twoPdf = await pdfOf(Two, "wv-hb-two");
        await wv._wvRefsIndexEnsure();
        await wv._wvRefsFlush();
        await wv._wvRefsOnlineForget();
        // Crossref's answers, invented; nothing goes out.
        wv._wvRefsOnlineFetch = async (url) => (/\/works\?filter=/.test(url)
            ? { status: "ok", "message-type": "work-list", message: { items: [{ DOI: CITED, title: ["WV-TEST Splashing on an invented plate"], author: [{ family: "Thoranel", given: "Mette-Jane" }], issued: { "date-parts": [[2024]] } }] } }
            : { status: "ok", "message-type": "work", message: { DOI, reference: [{ key: "c1", "doi-asserted-by": "publisher", DOI: CITED, author: "Thoranel", year: "2024", "journal-title": "J. Test Mech." }] } });
        await openTab(citedPdf);
    });

    afterEach(function () {
        for (const el of added.splice(0)) el.remove();
        if (sideWas !== null) win.ZoteroContextPane.collapsed = sideWas;
        sideWas = null;
        library();
    });

    after(async function () {
        delete wv._wvRefsOnlineFetch;
        try { await wv._wvRefsOnlineForget(); } catch (e) {}
        for (const a of [citedPdf, twoPdf]) { const t = a && tabOf(a); if (t) ZT.close(t.id); }
        await wvT.erase(...made.slice().reverse());
        try { await wv._wvRefsFlush(); } catch (e) {}
    });
    after(async function () { this.timeout(30000); if (fourBack) await fourBack(); });

    it("a row whose document is open, then Merge Items: its marked button goes with the item's pane, and is back with it", async function () {
        const r = await theRow();
        assert.isFalse(r.matches(":hover") || r.matches(":focus-within"), "fixture: the pointer and the focus elsewhere");
        assert.deepEqual(buttons(r).filter(drawn), [marked(r)], "at rest: the marked button alone");
        await merge();
        assert.isTrue(r.isConnected && r.getBoundingClientRect().height > 0, "fixture: the row is still laid out, under the merge pane");
        assert.deepEqual(left(pane()._deck), [], "nothing of Weavero's drawn over the merge pane");
        const again = await theRow();
        assert.deepEqual(buttons(again).filter(drawn), [marked(again)], "the item's pane again: the marked button");
    });

    it("a selected row, a row under the pointer, a row with the focus: their buttons go with the pane too", async function () {
        const states = {
            selected: [(r) => r.setAttribute("data-wv-refs-sel", ""), (r) => r.removeAttribute("data-wv-refs-sel")],
            pointer: [(r) => IU().addPseudoClassLock(r, ":hover"), (r) => IU().removePseudoClassLock(r, ":hover")],
            focus: [(r) => IU().addPseudoClassLock(r, ":focus-within"), (r) => IU().removePseudoClassLock(r, ":focus-within")],
        };
        const seen = {};
        for (const [name, [on, off]] of Object.entries(states)) {
            const r = await theRow();
            on(r);
            try {
                assert.isTrue(buttons(r).length > 1 && buttons(r).every(drawn), name + ": every button drawn while the pane shows");
                await merge();
                seen[name] = left(pane()._deck);
                win.ZoteroPane.itemPane.setItemPaneMessage("WV-TEST");
                seen[name + ", a message"] = left(pane()._deck);
            }
            finally { off(r); }
        }
        for (const [name, l] of Object.entries(seen)) assert.deepEqual(l, [], name);
    });

    it("another tab: nothing left of the library's pane, nor in the reader's side pane of the other reader tab's", async function () {
        await theRow();
        const a = await openTab(citedPdf), b = await openTab(twoPdf);
        const side = doc.getElementById("zotero-context-pane-item-deck");
        const details = (t) => side.querySelector('[data-tab-id="' + t.id + '"]');
        ZT.select(a.id);
        assert.ok(await wvT.waitFor(() => details(a) && side.selectedPanel === details(a), 15000, 50), "fixture: the first tab's side pane");
        ZT.select(b.id);
        assert.ok(await wvT.waitFor(() => details(b) && side.selectedPanel === details(b), 15000, 50), "fixture: the second tab's side pane");
        const deck = doc.getElementById("tabs-deck");
        assert.notEqual(deck.selectedPanel, deck.children[0], "fixture: the library is not the tab shown");
        const seen = { "the library": left(deck) };
        sideWas = !!win.ZoteroContextPane.collapsed;
        win.ZoteroContextPane.collapsed = false;
        // A References row and a Citing Papers row, as the sections draw them, in both tabs' panes.
        for (const t of [a, b]) {
            const h = doc.createElementNS("http://www.w3.org/1999/xhtml", "div");
            (details(t).querySelector(".zotero-view-item") || details(t)).prepend(h);
            added.push(h);
            const ctx = { _window: win, itemID: null, tabID: null };
            wv._wvRefsSecRow(h, doc, ctx, { entry: { text: "[1] Thoranel 2024", label: "[1]" }, hit: { ids: [Cited.id], how: "doi", pdf: true, away: null, others: 0 } }, [], new Set(), []);
            wv._wvCbSecRow(h, { ids: [Cited.id], att: citedPdf.id, src: "", year: 2024, ct: "" }, { doc, item: One, ctx, split: false, icons: null });
            assert.lengthOf(h.querySelectorAll(".wv-refs-btn[data-wv-open]"), 2, "fixture: both rows marked");
        }
        const shown = (t) => buttons(details(t)).filter(drawn).length;
        for (const [t, name] of /** @type {[any, string][]} */ ([[b, "the second"], [a, "the first"]])) {
            ZT.select(t.id);
            assert.ok(await wvT.waitFor(() => side.selectedPanel === details(t), 5000, 50), "fixture: " + name + " tab");
            assert.ok(await wvT.waitFor(() => shown(t) === 2, 5000, 50), name + " tab: its own marks, drawn (" + shown(t) + " of 2)");
            seen[name + " tab"] = left(side);
        }
        win.ZoteroContextPane.collapsed = true;
        assert.equal(shown(a) + shown(b), 0, "the side pane closed: none drawn");
        for (const [name, l] of Object.entries(seen)) assert.deepEqual(l, [], name);
    });
});
