/* global describe, it, before, after, assert, Zotero */

// Title Case / Sentence case on an outline entry (MJT 2026-12-02: "change the
// case of the outline items from the context menu, same as for Publication in
// the item pane"). Zotero's precedent: the item pane's title fields
// (zoteroPane.js buildFieldTransformMenu, Zotero 10.0 and 11) offer "Title
// Case" and "Sentence case" (zotero.dtd zotero.item.textTransform.*) as entries
// of the menu itself, call Zotero.Utilities.capitalizeTitle(text, true) /
// sentenceCase(text), and grey an entry that would change nothing. The outline
// entry's menu holds the same two right after Rename…, and they act on the
// entry or on the whole selection it is in, in one undo step. A numbering label and capital Roman numerals survive (Zotero alone
// gives "Ii. Methods" and leaves "(a) EXPERIMENTAL APPARATUS" as it is). The
// wrapper's own rules: test/unit/outline-case.unit.ts. Every case here FAILS
// on 1.3.0-dev.118 (no such entry).

describe("Weavero — outline entry: Transform Text (Title Case / Sentence case)", function () {
    this.timeout(60000);
    let wv, att, scope;
    const saved = {};
    const ALL_CAPS = ["THE RAIN NOISE PARADOX", "II. METHODS", "(a) EXPERIMENTAL APPARATUS",
        "PART II: RESULTS AND DISCUSSION", "The Rain Noise Paradox"];
    const zs = (k) => String(Zotero.getString(k));
    const entry = (title, i) => ({
        title, indentLevel: i % 2, position: { pageIndex: i, rects: [[0, 0, 10, 10]] },
        resolvedPosition: null, regionTitle: title, url: null, source: { title, origin: "user" },
    });
    const entries = () => (wv._wvOutlineDoc(att.libraryID, att.itemKey).entries || []);
    const titles = () => entries().map((e) => e.title);
    const shape = () => entries().map((e) => JSON.stringify([e.id, e.indentLevel, e.position, e.regionTitle]));

    before(async function () {
        wv = Zotero.Weavero && Zotero.Weavero.plugin;
        if (!wv) wvT.absent("plugin");
        for (const m of ["_wvOutlineChangeCase", "_wvOutlineCaseMenuKids", "_wvZoteroDtdString"]) {
            if (typeof wv[m] !== "function") wvT.absent("plugin." + m);
        }
        att = { libraryID: 1, itemKey: "WVCASE" + Date.now().toString(36).slice(-4).toUpperCase() };
        scope = wv._wvOutlineUndoScope(att);
        await wv._wvOutlineEnsureCurated(att.libraryID, att.itemKey, "extracted", []);
        for (let i = 0; i < ALL_CAPS.length; i++) await wv._wvOutlineInsertEntry(att.libraryID, att.itemKey, entry(ALL_CAPS[i], i), i);
        wv._wvUndoClear(scope);
        // No reader is open for this key: the menu and the action read the
        // attachment through _wvReaderAtt and re-render a panel that is not there.
        for (const k of ["_wvReaderAtt", "_wvReaderRenderOutline"]) saved[k] = wv[k];
        wv._wvReaderAtt = () => att;
        wv._wvReaderRenderOutline = async () => {};
    });

    after(async () => {
        if (!wv) return;
        for (const k of Object.keys(saved)) wv[k] = saved[k];
        if (!att) return;
        try { await wv._wvOutlineRevert(att.libraryID, att.itemKey); } catch (e) {}
        wv._wvUndoClear(scope);
    });

    /** The outline list in a detached document, one row per stored entry. */
    const fixture = (selected) => {
        const d = Zotero.getMainWindow().document.implementation.createHTMLDocument("wv-outline-case");
        const view = d.createElement("div");
        view.className = "wv-outline-reader-view";
        const list = d.createElement("div");
        list.className = "wv-outline-list";
        view.appendChild(list); d.body.appendChild(view);
        const rows = entries().map((e, i) => {
            const row = /** @type {any} */ (d.createElement("div"));
            row.className = "wv-outline-row";
            const lb = d.createElement("span");
            lb.className = "wv-outline-label"; lb.textContent = e.title;
            row.appendChild(lb);
            row._wvOl = { entry: e, index: i, curatedView: true };
            if (selected.includes(i)) row.classList.add("wv-outline-selected");
            list.appendChild(row);
            return row;
        });
        const reader = { _type: "snapshot", _internalReader: { _state: {} }, _wvOutlineSel: new Set(selected.map((i) => entries()[i].id)) };
        return { d, rows, reader };
    };
    const openMenu = (f, i) => {
        const row = f.rows[i];
        wv._wvOutlineShowEntryMenu(f.reader, f.d, { target: row, clientX: 10, clientY: 10 }, row._wvOl.entry, row._wvOl.index, true);
        const menu = f.d.getElementById("wv-bm-reader-ctxmenu");
        const top = [...menu.children].filter((c) => c.classList.contains("wv-ctx-item"));
        const label = (it) => (it.children[1] ? it.children[1].textContent : "").trim();
        const want = [zs("zotero.item.textTransform.titlecase"), zs("zotero.item.textTransform.sentencecase")];
        const kids = want.map((w) => top.find((it) => label(it) === w)).filter(Boolean);
        return { top, kids, label };
    };
    const off = (it) => /pointer-events:\s*none/.test(it.getAttribute("style") || "");
    /** Click a child and wait for the gesture's one undo step. */
    const clickAndSettle = async (it) => {
        const n0 = (wv._wvUndoStacks().get(scope) || { undo: [] }).undo.length;
        it.click();
        await wvT.waitFor(() => ((wv._wvUndoStacks().get(scope) || { undo: [] }).undo.length > n0), 10000);
    };

    it("the menu: Zotero's Title Case and Sentence case, right after Rename…", () => {
        const f = fixture([]);
        const m = openMenu(f, 0);
        assert.strictEqual(m.kids.length, 2, "both entries, labelled with Zotero's own strings");
        const i = m.top.indexOf(m.kids[0]);
        assert.strictEqual(m.label(m.top[i - 1]), "Rename…", "right after Rename…");
        assert.strictEqual(m.top[i + 1], m.kids[1], "Sentence case right after Title Case");
        assert.deepEqual(m.kids.map(off), [false, false], "an all-caps entry: both change it");
        wv._wvCloseReaderBmContextMenu(f.d);
    });

    it("greyed as Zotero greys its own: an entry already in Title Case greys Title Case only", () => {
        const f = fixture([]);
        const m = openMenu(f, 4);
        assert.deepEqual(m.kids.map(off), [true, false]);
        wv._wvCloseReaderBmContextMenu(f.d);
    });

    it("Title Case on the whole selection: Zotero's result, labels and Roman numerals kept, one undo step that Ctrl+Z takes back", async () => {
        wv._wvUndoClear(scope);
        const before = shape();
        const f = fixture([0, 1, 2, 3, 4]);
        const m = openMenu(f, 1);
        assert.strictEqual(m.kids.length, 2, "offered on a multi-selection too");
        await clickAndSettle(m.kids[0]);
        assert.deepEqual(titles(), ["The Rain Noise Paradox", "II. Methods", "(a) Experimental Apparatus",
            "Part II: Results and Discussion", "The Rain Noise Paradox"]);
        assert.deepEqual(shape(), before, "same ids, levels, places and regions: only the titles changed");
        // A change of letter case alone leaves the region right: re-detection
        // matches the text case-blind (_wvOutlineNorm), so "Re-detect Region
        // from Title" is not offered for it (review 2026-12-02).
        assert.deepEqual(entries().map((e) => wv._wvOutlineRegionTitleStale(e)), [false, false, false, false, false],
            "no entry offers Re-detect Region from Title after a case change");
        assert.strictEqual(wv._wvUndoStacks().get(scope).undo.length, 1, "one step for the four entries changed");
        assert.ok(await wv._wvUndo(scope), "the step Ctrl+Z runs");
        assert.deepEqual(titles(), ALL_CAPS, "every entry back as it was");
    });

    it("Sentence case on an all-caps entry outside the selection: that entry only; Ctrl+Z restores it", async () => {
        wv._wvUndoClear(scope);
        const f = fixture([1, 2]);
        const m = openMenu(f, 0);
        await clickAndSettle(m.kids[1]);
        assert.deepEqual(titles(), ["The rain noise paradox", ...ALL_CAPS.slice(1)]);
        assert.ok(await wv._wvUndo(scope));
        assert.deepEqual(titles(), ALL_CAPS);
    });

    it("Sentence case keeps the label and the Roman numeral: (a), II., PART II", async () => {
        wv._wvUndoClear(scope);
        const f = fixture([1, 2, 3]);
        const m = openMenu(f, 2);
        await clickAndSettle(m.kids[1]);
        assert.deepEqual(titles().slice(1, 4), ["II. Methods", "(a) Experimental apparatus", "Part II: results and discussion"]);
        assert.strictEqual(titles()[0], ALL_CAPS[0], "outside the selection: untouched");
        assert.ok(await wv._wvUndo(scope));
        assert.deepEqual(titles(), ALL_CAPS);
    });

    it("French elided articles: Sentence case gives Zotero's own result (l', d' lower case)", async () => {
        // L', D', C' are one-letter valid Roman numerals; the numeral rule put
        // their capital back after Zotero's sentenceCase had lowered it
        // ("L'impact D'une goutte sur L'eau", review 2026-12-02).
        const att3 = { libraryID: 1, itemKey: "WVCAS3" + Date.now().toString(36).slice(-4).toUpperCase() };
        const scope3 = wv._wvOutlineUndoScope(att3);
        const FR = ["L'IMPACT D'UNE GOUTTE SUR L'EAU", "ÉTUDE DE L'ÉCOULEMENT", "IMPACT D'UNE GOUTTE"];
        wv._wvReaderAtt = () => att3;
        try {
            await wv._wvOutlineEnsureCurated(att3.libraryID, att3.itemKey, "extracted", []);
            for (let i = 0; i < FR.length; i++) await wv._wvOutlineInsertEntry(att3.libraryID, att3.itemKey, entry(FR[i], i), i);
            wv._wvUndoClear(scope3);
            const d3 = () => wv._wvOutlineDoc(att3.libraryID, att3.itemKey).entries;
            await wv._wvOutlineChangeCase({}, null,
                d3().map((e, i) => ({ entry: e, index: i, curatedView: true })), "sentence");
            assert.deepEqual(d3().map((e) => e.title), FR.map((t) => String(Zotero.Utilities.sentenceCase(t))),
                "each title as Zotero's own Sentence case writes it");
            assert.deepEqual(d3().map((e) => e.title),
                ["L'impact d'une goutte sur l'eau", "Étude de l'écoulement", "Impact d'une goutte"]);
            assert.strictEqual(wv._wvUndoStacks().get(scope3).undo.length, 1, "one step");
        }
        finally {
            wv._wvReaderAtt = () => att;
            try { await wv._wvOutlineRevert(att3.libraryID, att3.itemKey); } catch (e) {}
            wv._wvUndoClear(scope3);
        }
    });

    it("an entry the change would leave equal is not written (no undo step)", async () => {
        wv._wvUndoClear(scope);
        const e = entries()[4];
        await wv._wvOutlineChangeCase({}, null, [{ entry: e, index: 4, curatedView: true }], "title");
        assert.strictEqual(titles()[4], "The Rain Noise Paradox");
        assert.strictEqual(wv._wvUndoPeek(scope).undo, null, "nothing recorded");
    });

    it("from the original view: the first write makes Weavero's copy, the other rows map into it", async () => {
        const att2 = { libraryID: 1, itemKey: "WVCAS2" + Date.now().toString(36).slice(-4).toUpperCase() };
        const scope2 = wv._wvOutlineUndoScope(att2);
        const p = (i) => ({ pageIndex: i, rects: [[0, 0, 10, 10]] });
        const tree = [
            { title: "INTRODUCTION", position: p(0), items: [{ title: "II. METHODS", position: p(1), items: [] }] },
            { title: "ACKNOWLEDGMENTS", position: p(2), items: [] },
        ];
        const reader = { _type: "pdf", _wvOutlineCache: { source: "extracted", tree } };
        wv._wvReaderAtt = () => att2;
        try {
            wv._wvUndoClear(scope2);
            await wv._wvOutlineChangeCase(reader, null, [
                { entry: { title: "INTRODUCTION" }, index: 0, curatedView: false },
                { entry: { title: "ACKNOWLEDGMENTS" }, index: 2, curatedView: false },
            ], "title");
            const d2 = wv._wvOutlineDoc(att2.libraryID, att2.itemKey);
            assert.deepEqual(d2.entries.map((e) => e.title), ["Introduction", "II. METHODS", "Acknowledgments"],
                "both rows written, the unselected one left");
            assert.deepEqual(d2.entries.map((e) => e.position.pageIndex), [0, 1, 2], "places kept");
            assert.strictEqual(wv._wvUndoStacks().get(scope2).undo.length, 1, "one step");
        }
        finally {
            wv._wvReaderAtt = () => att;
            try { await wv._wvOutlineRevert(att2.libraryID, att2.itemKey); } catch (e) {}
            wv._wvUndoClear(scope2);
        }
    });
});
