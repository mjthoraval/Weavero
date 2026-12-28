/* global describe, it, before, after, assert, Zotero, wvT */

// Links in a comment are drawn in its text or, with the setting off, reached by an icon. Until 2026-12-27 the setting's
// switch redrew the main window in front only: the comments of another one kept the other way until its rows were drawn
// anew, and its icons stayed hidden with the links gone.

describe("Weavero — the switch for links in comments acts on every main window", function () {
    this.timeout(120000);
    /** @type {any} */ let wv;
    /** @type {any} */ let A;
    /** @type {any} */ let B;
    /** @type {any} */ let was;
    /** @type {any[]} */ const made = [];
    /** @type {any[]} */ const papers = [];
    const PREF = "weavero.inlineLinks";
    const focused = (/** @type {any} */ w, /** @type {() => any} */ fn) => wv._wvWithMainWindow(w, fn);
    const rowOf = (/** @type {any} */ w, /** @type {any} */ item) => {
        const iv = w.ZoteroPane.itemsView, i = iv.getRowIndexByID(item.id);
        return i === false || i === undefined ? null : w.document.getElementById(iv.id + "-row-" + i);
    };
    /** What a window shows of its paper's comment: [its icons' rule, a link in the row, a link in the item pane]. */
    const state = (/** @type {any} */ w, /** @type {any} */ s) => {
        const row = rowOf(w, s.note);
        const card = [...w.document.querySelectorAll("annotation-row")].find((r) => r.annotation && r.annotation.id === s.note.id);
        return [w.document.documentElement.classList.contains("wv-icons-only"), row ? !!row.querySelector(".annotation-comment .wv-url-span") : null, card ? !!card.querySelector(".wv-url-span") : null];
    };
    const IN_TEXT = [false, true, true], BY_ICON = [true, false, false];
    const reaches = async (/** @type {any} */ w, /** @type {any} */ s, /** @type {any[]} */ want, /** @type {string} */ what) => {
        await wvT.waitFor(() => (JSON.stringify(state(w, s)) === JSON.stringify(want) ? true : null), 5000, 50);
        assert.deepEqual(state(w, s), want, what);
    };

    before(async () => {
        wv = wvT.plugin();
        for (const m of ["_wvWithMainWindow", "_applyInlineLinksPref", "_markCellLinks"]) wvT.method(m);
        was = Zotero.Prefs.get(PREF);
        Zotero.Prefs.set(PREF, true);
        A = Zotero.getMainWindows()[0];
        if (A.Zotero_Tabs.selectedID !== "zotero-pane") A.Zotero_Tabs.select(A.Zotero_Tabs._tabs[0].id);
        for (const name of ["one", "two"]) {
            const paper = await wvT.createItem("journalArticle", { title: "WV-TEST-INLWIN " + name });
            const att = await wvT.createTestPDFItem("wv-inlwin-" + name, { parentItemID: paper.id });
            const note = /** @type {any} */ (new Zotero.Item("annotation"));
            note.libraryID = att.libraryID;
            note.parentID = att.id;
            note.annotationType = "highlight";
            note.annotationText = "text " + name;
            note.annotationComment = "see https://example.org/" + name + " there";
            note.annotationColor = "#ffd400";
            note.annotationSortIndex = "00000|000400|00000";
            note.annotationPosition = JSON.stringify({ pageIndex: 0, rects: [[100, 390, 400, 402]] });
            await note.saveTx({ skipSelect: true });
            made.push(note, att, paper);
            papers.push({ paper, note });
        }
        B = await wvT.openMainWindow();
        assert.isOk(B, "a second main window");
        for (const [w, s] of [[A, papers[0]], [B, papers[1]]]) {
            await w.ZoteroPane.collectionsView.selectLibrary(Zotero.Libraries.userLibraryID);
            await w.ZoteroPane.selectItem(s.note.id);
            await reaches(w, s, IN_TEXT, "its comment's link is drawn in the text");
        }
    });

    after(async () => {
        if (was === undefined) Zotero.Prefs.clear(PREF); else Zotero.Prefs.set(PREF, was);
        await wvT.closeMainWindowsBut([A]);
        await wvT.erase(...made);
    });

    for (const front of ["first", "second"]) {
        it("off and on again with the " + front + " window in front: both follow", async () => {
            Zotero.Prefs.set(PREF, true);   // whatever the case before left
            await reaches(A, papers[0], IN_TEXT, "at first, the first window");
            await reaches(B, papers[1], IN_TEXT, "at first, the second window");
            await focused(front === "first" ? A : B, async () => {
                Zotero.Prefs.set(PREF, false);
                await reaches(A, papers[0], BY_ICON, "off, the first window");
                await reaches(B, papers[1], BY_ICON, "off, the second window");
                Zotero.Prefs.set(PREF, true);
                await reaches(A, papers[0], IN_TEXT, "on, the first window");
                await reaches(B, papers[1], IN_TEXT, "on, the second window");
            });
        });
    }
});
