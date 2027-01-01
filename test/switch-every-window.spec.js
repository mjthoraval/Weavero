/* global describe, it, before, after, assert, Zotero, wvT */

// Four switches redrew the main window in front only, until 2026-12-27: another window kept the old look until its rows
// were drawn anew. And the switch of the Related icons, turned off, took no drawn icon away in any window.

describe("Weavero — a switch redraws the rows of every main window", function () {
    this.timeout(180000);
    /** @type {any} */ let wv;
    /** @type {any} */ let A;
    /** @type {any} */ let B;
    /** @type {any} */ let to;
    /** @type {any[]} */ const made = [];
    /** @type {any[]} */ const colls = [];
    /** @type {any[]} */ const sets = [];
    const focused = (/** @type {any} */ w, /** @type {() => any} */ fn) => wv._wvWithMainWindow(w, fn);
    const rowOf = (/** @type {any} */ w, /** @type {any} */ item) => {
        const iv = w.ZoteroPane.itemsView, i = iv.getRowIndexByID(item.id);
        return i === false || i === undefined ? null : w.document.getElementById(iv.id + "-row-" + i);
    };
    const cardOf = (/** @type {any} */ w, /** @type {any} */ ann) => [...w.document.querySelectorAll("annotation-row")].find((r) => r.annotation && r.annotation.id === ann.id) || null;
    const has = (/** @type {any} */ el, /** @type {string} */ sel) => (el ? !!el.querySelector(sel) : null);
    const CASES = [
        { pref: "weavero.enableItemsList", what: "links in the items list", on: (/** @type {any} */ w, /** @type {any} */ s) => has(rowOf(w, s.ann), ".annotation-comment .wv-url-span") },
        { pref: "weavero.enableRightPane", what: "links in the item pane", on: (/** @type {any} */ w, /** @type {any} */ s) => has(cardOf(w, s.ann), ".wv-url-span") },
        { pref: "weavero.enableNotesList", what: "links in the note titles", fronts: ["second"], on: (/** @type {any} */ w, /** @type {any} */ s) => has(rowOf(w, s.note), ".cell.title .wv-url-span") },
        { pref: "weavero.enableChainBadge", what: "the Related icons", on: (/** @type {any} */ w, /** @type {any} */ s) => has(rowOf(w, s.ann), ".wv-tree-rel-icon") },
    ];
    const both = async (/** @type {(w: any, s: any) => any} */ on, /** @type {boolean} */ want, /** @type {string} */ what) => {
        const now = () => [on(A, sets[0]), on(B, sets[1])];
        // What the wait saw counts, never a second look: Zotero draws a row again a few ms after a switch, and a look between that and
        // Weavero's own pass, which follows at once, found one window without its mark (25 times in 192 turns, 2026-12-30).
        if (await wvT.waitFor(() => (now().every((v) => v === want) ? true : null), 5000, 50)) return;
        assert.deepEqual(now(), [want, want], what + " [first window, second window]");
        assert.fail(what + ": the two windows followed only after the wait of 5 s");
    };
    const mk = async (/** @type {string} */ name) => {
        const coll = new Zotero.Collection({ name: "WV-TEST-SWWIN " + name });
        await coll.saveTx({ skipSelect: true });
        colls.push(coll);
        const paper = await wvT.createItem("journalArticle", { title: "WV-TEST-SWWIN " + name });
        const note = /** @type {any} */ (new Zotero.Item("note"));
        note.setNote("<p>see https://example.org/note-" + name + " there</p>");
        await note.saveTx({ skipSelect: true });
        await Zotero.DB.executeTransaction(async () => { await coll.addItems([paper.id, note.id]); });
        const att = await wvT.createTestPDFItem("wv-swwin-" + name, { parentItemID: paper.id });
        const ann = /** @type {any} */ (new Zotero.Item("annotation"));
        ann.libraryID = att.libraryID;
        ann.parentID = att.id;
        ann.annotationType = "highlight";
        ann.annotationText = "text " + name;
        ann.annotationComment = "see https://example.org/" + name + " there";
        ann.annotationColor = "#ffd400";
        ann.annotationSortIndex = "00000|000400|00000";
        ann.annotationPosition = JSON.stringify({ pageIndex: 0, rects: [[100, 390, 400, 402]] });
        await ann.saveTx({ skipSelect: true });
        ann.addRelatedItem(to);
        await ann.saveTx({ skipSelect: true });
        made.push(ann, att, paper, note);
        sets.push({ coll, note, ann });
    };

    before(async () => {
        wv = wvT.plugin();
        for (const m of ["_wvWithMainWindow", "_markCellLinks", "_scanPaneRows"]) wvT.method(m);
        A = Zotero.getMainWindows()[0];
        if (A.Zotero_Tabs.selectedID !== "zotero-pane") A.Zotero_Tabs.select(A.Zotero_Tabs._tabs[0].id);
        to = await wvT.createItem("book", { title: "WV-TEST-SWWIN related" });
        made.push(to);
        await mk("one");
        await mk("two");
        B = await wvT.openMainWindow();
        assert.isOk(B, "a second main window");
        for (const [w, s] of [[A, sets[0]], [B, sets[1]]]) {
            await w.ZoteroPane.collectionsView.selectCollection(s.coll.id);
            assert.isOk(await wvT.waitFor(() => (typeof w.ZoteroPane.itemsView.getRowIndexByID(s.note.id) === "number" ? true : null), 15000, 50), "the collection is shown");
            await w.ZoteroPane.selectItem(s.ann.id);
        }
    });

    after(async () => {
        await wvT.closeMainWindowsBut([A]);
        await A.ZoteroPane.collectionsView.selectLibrary(Zotero.Libraries.userLibraryID);
        await wvT.erase(...made);
        for (const c of colls) await c.eraseTx();
    });

    for (const front of ["first", "second"]) {
        for (const c of CASES) {
            // The first window in front: on Zotero 11 that case passed without the repair too (2026-12-27), so it proved nothing.
            if (c.fronts && !c.fronts.includes(front)) continue;
            it(c.what + ", off and on again with the " + front + " window in front: both follow", async () => {
                await wvT.withPref(c.pref, true, () => focused(front === "first" ? A : B, async () => {
                    // Whatever the case before left: each window drawn once by itself.
                    for (const w of [A, B]) { wv._markCellLinks(w.document); wv._scanPaneRows(w.document); }
                    await both(c.on, true, "at first");
                    Zotero.Prefs.set(c.pref, false);
                    await both(c.on, false, "off");
                    Zotero.Prefs.set(c.pref, true);
                    await both(c.on, true, "on");
                }));
            });
        }
    }

    // A text drawn less than 300 ms before is not drawn again (a limit against a loop with Zotero's own drawing): off and on
    // within that time, the links stayed away. The time is written here, so that a slow machine meets it too.
    for (const c of [CASES[0], CASES[2]]) {
        it(c.what + ", off and on again just after the rows were drawn: they are back", async () => {
            await wvT.withPref(c.pref, true, () => focused(B, async () => {
                for (const w of [A, B]) wv._markCellLinks(w.document);
                await both(c.on, true, "at first");
                const drawn = [A, B].map((w) => [...w.document.querySelectorAll(".annotation-comment[data-wv-last-rebuild], .cell.title [data-wv-last-rebuild]")]);
                assert.isTrue(drawn.every((els) => els.length > 0), "each window has texts with the time of their drawing");
                for (const el of drawn.flat()) el.setAttribute("data-wv-last-rebuild", String(Date.now() + 5000));
                Zotero.Prefs.set(c.pref, false);
                await both(c.on, false, "off");
                Zotero.Prefs.set(c.pref, true);
                await both(c.on, true, "on");
            }));
        });
    }

    // Passes without the repair: a guard that the repair does not take too much away.
    it("the note titles' switch, off: the comments of the window behind keep their links", async () => {
        await wvT.withPref("weavero.enableNotesList", true, () => focused(A, async () => {
            for (const w of [A, B]) wv._markCellLinks(w.document);
            await both(CASES[0].on, true, "at first");
            Zotero.Prefs.set("weavero.enableNotesList", false);
            await both(CASES[2].on, false, "the note titles");
            await both(CASES[0].on, true, "the comments");
        }));
    });
});
