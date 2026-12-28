/* global describe, it, before, after, assert, Zotero, wvT */

// Review of 26 Dec 2026, J10: the item pane's annotation rows have a Related button that opens Weavero's popup under it.
// Removing a relation there draws the row again, its button with it, and the popup is drawn again for a button that is gone.
describe("Weavero — the item pane's Related popup stays where it was opened when a relation is removed in it", function () {
    this.timeout(90000);
    let wv, win, X, Y, att, ann, was = {};
    const shown = () => { const p = win.document.getElementById("weavero-panel"); return p && p.style.display === "block" ? p : null; };
    const rows = () => { const p = shown(); return p ? [...p.querySelectorAll(".wv-rel-row")] : []; };
    const at = () => { const r = shown().getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom].map(Math.round); };
    const button = () => {
        for (const row of win.document.querySelectorAll("annotation-row")) {
            if (!row.annotation || row.annotation.id !== ann.id) continue;
            const b = wv._qsDeep(row, ".wv-btn-relations");
            if (b && b.getBoundingClientRect().width > 0) return b;
        }
        return null;
    };

    // The PDF's Annotations section: Zotero draws its rows only once it is open and in view, under the preview.
    const box = () => [...win.document.querySelectorAll("attachment-annotations-box")].find((e) => /** @type {any} */ (e).item && /** @type {any} */ (e).item.id === att.id) || null;
    const section = (b) => b && b.querySelector("collapsible-section");
    const toRow = () => {
        const b = /** @type {any} */ (box()), s = section(b);
        if (!s) return;
        if (!s.open) { was.closed = true; s.open = true; }
        const rect = b.getBoundingClientRect();
        if (rect.top < 0 || rect.top > win.innerHeight * 0.6) b.scrollIntoView({ block: "start" });
    };
    const told = () => {
        const b = /** @type {any} */ (box()), s = section(b), rect = b && b.getBoundingClientRect();
        return JSON.stringify({ tab: win.Zotero_Tabs.selectedID, selected: win.ZoteroPane.getSelectedItems(true), att: att.id, collapsed: win.ZoteroPane.itemPane.collapsed, box: b && { hidden: b.hidden, top: Math.round(rect.top), width: Math.round(rect.width) },
            open: s && s.open, rows: [...win.document.querySelectorAll("annotation-row")].map((e) => { const a = /** @type {any} */ (e).annotation, k = wv._qsDeep(e, ".wv-btn-relations"); return [a && a.id, !!k, k ? k.getBoundingClientRect().width : 0]; }), ann: ann.id });
    };

    before(async function () {
        wv = wvT.plugin(); win = wvT.win();
        for (const m of ["openRelationsPopup", "_decoratePaneRowRelations", "_qsDeep"]) wvT.method(m);
        X = await wvT.createItem("journalArticle", { title: "WVRPP a first paper" });
        Y = await wvT.createItem("journalArticle", { title: "WVRPP a second paper" });
        att = await wvT.createTestPDFItem("wvrpp");
        ann = /** @type {any} */ (new Zotero.Item("annotation"));
        Object.assign(ann, { libraryID: att.libraryID, parentID: att.id, annotationType: "highlight", annotationText: "WVRPP words", annotationColor: "#ffd400", annotationSortIndex: "00000|000001|00000" });
        ann.annotationPosition = JSON.stringify({ pageIndex: 0, rects: [[10, 30, 60, 40]] });
        ann.addRelatedItem(X); ann.addRelatedItem(Y);
        await ann.saveTx();
        for (const it of [X, Y]) { it.addRelatedItem(ann); await it.saveTx(); }
        if (win.Zotero_Tabs.selectedID !== "zotero-pane") win.Zotero_Tabs.select("zotero-pane");
        was.collapsed = win.ZoteroPane.itemPane.collapsed;
        win.ZoteroPane.itemPane.collapsed = false;
        // Away and back: the section of a PDF selected before it had an annotation stays hidden (attachmentAnnotationsBox.js).
        await win.ZoteroPane.selectItem(X.id);
        assert.isOk(await wvT.waitFor(() => !box() || null, 8000, 30), "fixture: another item in the pane");
        await win.ZoteroPane.selectItem(att.id);
    });
    after(async function () {
        const p = shown(); if (p) p.style.display = "none";
        const s = /** @type {any} */ (section(box())); if (was.closed && s) s.open = false;
        win.ZoteroPane.itemPane.collapsed = was.collapsed;
        await wvT.erase(ann, att, X, Y);
    });

    it("one of two removed, then the last", async function () {
        // Both relations, also at a second try.
        for (const it of [X, Y]) {
            if (!ann.relatedItems.includes(it.key)) { ann.addRelatedItem(it); await ann.saveTx(); }
            if (!it.relatedItems.includes(ann.key)) { it.addRelatedItem(ann); await it.saveTx(); }
        }
        const b = await wvT.waitFor(() => { toRow(); const e = button(); if (e) e.scrollIntoView({ block: "center" }); return e; }, 15000, 50);
        assert.isOk(b, "fixture: the row's Related button " + told());
        b.click();
        assert.lengthOf(rows(), 2, "fixture: both papers in the popup");
        const from = at(), r = b.getBoundingClientRect();
        assert.isAbove(r.left + r.top, 60, "fixture: the button is not in the window's corner");
        for (const left of [1, 0]) {
            rows()[0].querySelector(".wv-rel-remove").click();
            assert.isOk(await wvT.waitFor(() => (shown() && rows().length === left) || null, 8000, 20), "drawn again with " + left);
            const now = at();
            // At the window's edge it is kept inside, and its size changes with its rows: then its far edge stays, not its near one
            // (GitHub's Windows, 302 x 236 and then 494 x 89, both against 994, 594).
            const off = (i) => Math.min(Math.abs(now[i] - from[i]), Math.abs(now[i + 2] - from[i + 2]));
            assert.isBelow(off(0) + off(1), 80, left + " left: at " + now + ", opened at " + from);
        }
    });
});
