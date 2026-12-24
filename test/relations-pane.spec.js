/* global describe, it, before, after, assert, Zotero, wvT */

// Typed relations in the item pane's Related section (src/modules/relations.ts, called from
// pane.ts _processRelatedBoxes). MJT's choices (plan §14 in the maintainer's private layer):
// D1 "C: grouped headings"; D6 the headings drawn as pane-scope's "This item" heading
// (.wv-count-group-head, count at the line's end), Zotero's rows untouched, no icon; D7
// the groups in the order Part of, Contains, Related. A book's parts in reading order
// (rel-graph.ts wvTrOrderParts), their pages muted after the title, an inferred type
// marked. My Library of the temp profile only. The store and commands:
// test/relations.spec.js.

describe("Weavero — typed relations in the Related section", function () {
    this.timeout(120000);
    /** @type {any} */ let wv = null;
    /** @type {any} */ let win = null;
    /** @type {any} */ let doc = null;
    /** @type {any[]} */ const made = [];
    let B, S1, S2, R, P;
    const nonce = "WVTRP " + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

    const det = () => doc.querySelector("#zotero-item-pane item-details");
    const rbox = () => det() && det().querySelector('related-box[data-pane="related"]');
    const body = () => { const r = rbox(); return r && r.querySelector(".body"); };
    /** The section's lines: "h:<key>:<n>" for a heading, the row's title (+ " | " its ends). */
    const lines = () => [...(body() ? body().children : [])].map((el) => {
        if (el.classList.contains("wv-tr-head")) return "h:" + el.getAttribute("data-wv-tr-key") + ":" + el.querySelector(".wv-count-group-n").textContent;
        if (!el.classList.contains("row")) return "?";
        const box = el.querySelector(":scope > .box");
        const ends = [...box.querySelectorAll(":scope > .wv-tr-end")].map((e) => e.textContent);
        return box.getAttribute("aria-label") + (ends.length ? " | " + ends.join(" | ") : "");
    });
    const relate = async (a, b) => {
        a.addRelatedItem(b); await a.saveTx({ skipSelect: true });
        b.addRelatedItem(a); await b.saveTx({ skipSelect: true });
    };
    async function item(type, fields) {
        const it = /** @type {any} */ (await wvT.createItem(type, fields));
        made.push(it);
        return it;
    }
    async function select(it) {
        await win.ZoteroPane.selectItem(it.id);
        const ok = await wvT.waitFor(() => { const r = rbox(); return r && r.item && r.item.id === it.id && r.querySelector(":scope > collapsible-section") ? true : null; }, 15000);
        assert.isOk(ok, "the item pane shows " + it.id);
        try { rbox().querySelector(":scope > collapsible-section").open = true; } catch (e) {}
    }
    async function linesAre(want, msg) {
        const ok = await wvT.waitFor(() => JSON.stringify(lines()) === JSON.stringify(want) || null, 10000);
        assert.deepEqual(lines(), want, msg + (ok ? "" : " (waited 10 s)"));
    }

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        for (const m of ["_wvTrDecorate", "_wvTrTeardown", "_wvTrRowCommand", "_wvTrStoreForTest", "_wvTrSave", "_processRelatedBoxes"]) wvT.method(m);
        win = Zotero.getMainWindow(); doc = win.document;
        B = await item("book", { title: nonce + " Book" });
        // Titles against the reading order: Zotero's alphabetical order puts S1 first.
        S1 = await item("bookSection", { title: nonce + " A late chapter", bookTitle: nonce + " Book", pages: "50-80" });
        S2 = await item("bookSection", { title: nonce + " Z early chapter", bookTitle: nonce + " Book", pages: "1-49" });
        R = await item("journalArticle", { title: nonce + " M plain article" });
        P = await item("journalArticle", { title: nonce + " Nothing typed" });
        await relate(S1, B); await relate(S2, B); await relate(R, B); await relate(P, R);
        await wv._wvTrStoreForTest();
    });

    after(async function () {
        try {
            const { store } = await wv._wvTrStoreForTest();
            const ks = made.map((it) => it.key);
            store.relations = store.relations.filter((r) => !ks.some((k) => JSON.stringify(r).includes(k)));
            await wv._wvTrSave();
        } catch (e) {}
        await wvT.erase(...made.filter((it) => Zotero.Items.get(it.id)));
    });

    it("a book: Contains (its chapters in reading order, pages and the inferred mark), then Related", async function () {
        await select(B);
        await linesAre([
            "h:hasPart:2",
            S2.getDisplayTitle() + " | pp. 1-49 | inferred",
            S1.getDisplayTitle() + " | pp. 50-80 | inferred",
            "h:related:1",
            R.getDisplayTitle(),
        ], "grouped");
        const head = body().querySelector(".wv-tr-head");
        assert.isTrue(head.classList.contains("wv-count-group-head"), "the This item heading's look (D6)");
        assert.equal(head.getAttribute("data-wv-owned"), "true", "the shutdown sweep removes it whole");
        assert.equal(head.querySelector(".wv-count-group-title").textContent, "Contains");
        assert.equal(win.getComputedStyle(head).contain, "inline-size", "never widens the pane");
        const inf = body().querySelector(".wv-tr-inferred");
        assert.include(inf.getAttribute("title"), "book title", "the tooltip says why");
        assert.equal(win.getComputedStyle(inf).fontStyle, "italic");
    });

    it("a chapter: Part of first (D7); a section with nothing typed stays Zotero's", async function () {
        await select(S1);
        await linesAre(["h:partOf:1", B.getDisplayTitle() + " | inferred"], "the chapter's side");
        await select(P);
        await linesAre([R.getDisplayTitle()], "nothing typed: no heading");
    });

    it("two chapters of one title: each row's hover card shows that row's own item (rev-relations 5)", async function () {
        const Q = await item("book", { title: nonce + " Twin book" });
        const T1 = await item("bookSection", { title: nonce + " Introduction", bookTitle: "Elsewhere", pages: "1-9" });
        const T2 = await item("bookSection", { title: nonce + " Introduction", bookTitle: "Elsewhere", pages: "10-19" });
        await relate(T1, Q); await relate(T2, Q);
        await select(Q);
        await linesAre([T1.getDisplayTitle(), T2.getDisplayTitle()], "fixture: two rows of one title");
        /** @type {Array<{ box: any, fn: (lp: any) => void }>} */ const cards = [];
        wv._wvBlCardHover = (box, key, fn) => { if (key === "relCard") cards.push({ box, fn }); };
        try { wv._processRelatedBoxes(doc); }
        finally { delete wv._wvBlCardHover; }
        const rows = [...body().querySelectorAll(":scope > .row")];
        const shown = [];
        const lp = {
            _wvTrRowItem: (r) => wv._wvTrRowItem(r), _resolveRelatedRowItem: (r) => wv._resolveRelatedRowItem(r),
            _wvRelCardShow: (_b, _own, rel) => { shown.push(rel && rel.id); },
        };
        for (const r of rows) for (const c of cards) if (c.box.parentNode === r) c.fn(lp);
        assert.deepEqual(shown, rows.map((r) => wv._wvTrRowItem(r).id), "the card's item is the menu's item");
        assert.sameMembers(shown, [T1.id, T2.id], "both chapters, not one twice");
    });

    it("a pass over a section already grouped writes nothing (the pane's observer hears every write)", async function () {
        await select(B);
        await linesAre(["h:hasPart:2", S2.getDisplayTitle() + " | pp. 1-49 | inferred", S1.getDisplayTitle() + " | pp. 50-80 | inferred", "h:related:1", R.getDisplayTitle()], "grouped");
        // What this feature writes: the body's order, its headings, the rows' ends and
        // data-wv-tr marks (the pane's own pass marks rows and labels for other features).
        const muts = [];
        const mo = new win.MutationObserver((m) => muts.push(...m));
        mo.observe(body(), { childList: true, subtree: true, attributes: true, attributeFilter: ["data-wv-tr", "data-wv-tr-sig", "data-wv-tr-key", "data-wv-tr-n", "title"] });
        try {
            wv._wvTrDecorate(doc);
            wv._processRelatedBoxes(doc);
            await wvT.sleep(50);
        }
        finally { mo.disconnect(); }
        const ours = muts.filter((m) => m.type === "attributes" || m.target === body()
            || [...m.addedNodes, ...m.removedNodes].some((n) => n.classList && (n.classList.contains("wv-tr-head") || n.classList.contains("wv-tr-end"))));
        assert.deepEqual(ours.map((m) => m.type + ":" + (m.attributeName || (m.target.className || ""))), [], "no write");
    });

    // trel1m3 / trel1hang (2026-12-09): Zotero sets a section's item without drawing it
    // (relatedBox.js `set item`; render() comes later). A pass in that gap found the rows
    // another item's, re-appended them, the pane's observer heard a .row added and called
    // the pass again: a microtask loop, Zotero's render never came, ~1 GB/min. Read
    // synchronously (takeRecords) and the item put back before any microtask, so the old
    // code fails here instead of hanging the run.
    it("a pass while Zotero has not drawn the section's new item yet writes nothing (no loop with the pane's observer)", async function () {
        await select(P);
        await linesAre([R.getDisplayTitle()], "P's section");
        const rb = rbox();
        // A pass on P's own rows first: it learns which item each row is.
        wv._wvTrDecorate(doc);
        await wvT.sleep(50);
        const mo = new win.MutationObserver(() => {});
        mo.observe(body(), { childList: true, subtree: true, attributes: true });
        let recs = [];
        // S1's relations (B only) do not hold R, the row on screen.
        rb.item = S1;
        try {
            wv._wvTrDecorate(doc);
            recs = mo.takeRecords();
        }
        finally { rb.item = P; mo.disconnect(); }
        assert.deepEqual(recs.map((m) => m.type + ":" + (m.attributeName || (m.target.className || ""))), [], "no write on rows that are not the item's");
        await linesAre([R.getDisplayTitle()], "P's section as it was");
    });

    it("Confirm on a row takes the mark away; Reject sends the row to Related", async function () {
        await select(B);
        assert.isTrue(await wv._wvTrRowCommand(B, S2, "confirm", win));
        await linesAre(["h:hasPart:2", S2.getDisplayTitle() + " | pp. 1-49", S1.getDisplayTitle() + " | pp. 50-80 | inferred", "h:related:1", R.getDisplayTitle()], "confirmed");
        assert.isTrue(await wv._wvTrRowCommand(B, S1, "reject", win));
        await linesAre(["h:hasPart:1", S2.getDisplayTitle() + " | pp. 1-49", "h:related:2", S1.getDisplayTitle(), R.getDisplayTitle()], "rejected: plain, in Zotero's order");
    });

    /** The menu a right-click on `row` opens. The click says its button: on macOS Zotero stops a contextmenu event
     *  without one, taking it for macOS 15's Ctrl+Return (platformKeys.js). macOS shows a context menu as its own,
     *  whose lists no script opens: there it is taken as it is asked to open, entries and all, and not opened. */
    async function rowMenu(row) {
        // The section's rows are Weavero's once its pass went over them.
        assert.isOk(await wvT.waitFor(() => row.dataset.wvCtxWired || null, 5000, 30), "the row is wired: " + row.isConnected);
        const ev = new win.MouseEvent("contextmenu", { bubbles: true, cancelable: true, button: 2, screenX: 10, screenY: 10 });
        if (!Zotero.isMac) {
            row.dispatchEvent(ev);
            return wvT.waitFor(() => doc.getElementById("wv-related-item-menu"), 5000);
        }
        // Weavero opens it in the latest main window (Zotero.getMainWindow), whichever that is.
        const proto = Zotero.getMainWindow().XULPopupElement.prototype, orig = proto.openPopupAtScreen;
        /** @type {any} */ let asked = null;
        proto.openPopupAtScreen = function () { asked = this; };
        try { row.dispatchEvent(ev); }
        finally { proto.openPopupAtScreen = orig; }
        assert.equal(asked && asked.id, "wv-related-item-menu", "the menu asked to open");
        return asked;
    }

    it("the row's menu stays when Set Type's own list closes", async function () {
        await select(S2);
        const menu = await rowMenu(body().querySelector(".row"));
        try {
            assert.isOk(menu, "Weavero's Related row menu");
            const type = menu.querySelector("#wv-tr-menu-set-type"), sub = type.querySelector(":scope > menupopup");
            if (Zotero.isMac) {
                // No list of the system's menu opens from a script: its close, as the menu hears it.
                sub.dispatchEvent(new win.Event("popuphidden", { bubbles: true }));
            }
            else {
                assert.isOk(await wvT.waitFor(() => menu.state === "open", 5000, 30), "open");
                type.openMenu(true);
                assert.isOk(await wvT.waitFor(() => sub.state === "open", 5000, 30), "Set Type's list open");
                type.openMenu(false);
                assert.isOk(await wvT.waitFor(() => sub.state === "closed", 5000, 30), "and closed");
                assert.equal(menu.state, "open", "the menu still open");
            }
            assert.isTrue(menu.isConnected, "the menu still there");
        }
        finally { try { menu.hidePopup(); } catch (e) {} try { menu.remove(); } catch (e) {} }
    });

    it("the row's right-click menu carries the type entries", async function () {
        await select(S2);
        await linesAre(["h:partOf:1", B.getDisplayTitle()], "confirmed earlier");
        const menu = await rowMenu(body().querySelector(".row"));
        try {
            assert.isOk(menu, "Weavero's Related row menu");
            assert.isOk(menu.querySelector("#wv-tr-menu-set-type"), "Set Type");
            assert.isOk(menu.querySelector("#wv-tr-menu-remove-type"), "Remove Type: a stored type");
            assert.isNull(menu.querySelector("#wv-tr-menu-confirm"), "nothing to confirm");
        }
        finally { try { menu.hidePopup(); } catch (e) {} try { menu.remove(); } catch (e) {} }
    });

    // MJT D8 (2026-12-09 06:41, "The guessed type (Recommended)"): on a guessed row, Set Type
    // checks the guessed type, and picking it confirms the guess.
    it("a guessed row: Set Type checks the guessed type; picking it confirms the guess", async function () {
        const S3 = await item("bookSection", { title: nonce + " Q middle chapter", bookTitle: nonce + " Book", pages: "81-90" });
        await relate(S3, B);
        try { await guessedRowPick(S3); }
        finally {
            // B's section as the next tests expect it: S3 unrelated and gone.
            S3.removeRelatedItem(B); await S3.saveTx({ skipSelect: true });
            B.removeRelatedItem(S3); await B.saveTx({ skipSelect: true });
            await wvT.erase(S3);
        }
    });

    async function guessedRowPick(S3) {
        await select(S3);
        await linesAre(["h:partOf:1", B.getDisplayTitle() + " | inferred"], "guessed from the book title");
        const menu = await rowMenu(body().querySelector(".row"));
        try {
            assert.isOk(menu, "Weavero's Related row menu");
            const checked = [...menu.querySelectorAll("#wv-tr-menu-set-type menuitem")].filter((m) => m.getAttribute("checked") === "true").map((m) => m.id);
            assert.deepEqual(checked, ["wv-tr-menu-type-partOf"], "the guessed type checked, not Related");
        }
        finally { try { menu.hidePopup(); } catch (e) {} try { menu.remove(); } catch (e) {} }
        assert.isTrue(await wv._wvTrRowCommand(S3, B, "set:partOf", win), "picking the checked type");
        await linesAre(["h:partOf:1", B.getDisplayTitle()], "the guess confirmed: no mark");
        const { store } = await wv._wvTrStoreForTest();
        const recs = store.relations.filter((r) => JSON.stringify(r).includes(S3.key));
        assert.lengthOf(recs, 1, "one record for the pair");
        assert.equal(recs[0].status, "confirmed", "a confirmation, as Confirm Type writes");
    }

    it("teardown takes away everything the feature drew; the next pass groups it again", async function () {
        await select(B);
        await wvT.waitFor(() => body().querySelector(".wv-tr-head"), 10000);
        wv._wvTrTeardown();
        // Read at once: while Weavero runs, the pane's observer groups the section again
        // as soon as Zotero's render lands (after a real disable no observer is left).
        assert.isNull(doc.querySelector(".wv-tr-head, .wv-tr-end"), "nothing of the feature left");
        assert.isNull(body().querySelector(".row[data-wv-tr], .row[data-wv-tr-sig]"), "no row mark left");
        wv._wvTrDecorate(doc);
        await linesAre(["h:hasPart:1", S2.getDisplayTitle() + " | pp. 1-49", "h:related:2", S1.getDisplayTitle(), R.getDisplayTitle()], "grouped again");
    });
});
