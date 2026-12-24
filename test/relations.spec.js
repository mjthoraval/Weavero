/* global describe, it, before, after, assert, Zotero, IOUtils, PathUtils, wvT */

// Typed relations, phase 1 (src/modules/relations.ts; plan in the maintainer's private
// layer, work/typed-relations-plan-phase01-2026-12-08.md, MJT's answers in its §14).
//
// DISPLAY ONLY: a type lives in `<data dir>/weavero/relations.json`, never in Zotero's
// data. The one library write is Zotero's own plain Related link, by Add Relation.
// Inference: a book section Related to a book whose title is its book title reads
// Part of at once, marked inferred (Q3); Confirm / Reject store the user's word, also
// where the library may not be written (Q4). Everything here runs in My Library of the
// temp profile, never a group. The section's look: test/relations-pane.spec.js.

describe("Weavero — typed relations (store, inference, commands)", function () {
    this.timeout(120000);
    /** @type {any} */ let wv = null;
    /** @type {any} */ let win = null;
    /** @type {any[]} */ const made = [];
    const nonce = "WVTR " + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    const NOWRITE = "extensions.zotero.weavero.relations.noWriteLibraries";

    async function item(type, fields) {
        const it = /** @type {any} */ (await wvT.createItem(type, fields));
        made.push(it);
        return it;
    }
    const relate = async (a, b) => {
        a.addRelatedItem(b); await a.saveTx({ skipSelect: true });
        b.addRelatedItem(a); await b.saveTx({ skipSelect: true });
    };
    const unrelate = async (a, b) => {
        a.removeRelatedItem(b); await a.saveTx({ skipSelect: true });
        b.removeRelatedItem(a); await b.saveTx({ skipSelect: true });
    };
    const keys = () => made.map((it) => it.key);
    /** The same, from the file: what a restart would show. */
    async function mineOnDisk() {
        wv._wvTrStoreDropForTest();
        await wv._wvTrStoreGet();
        return mine();
    }
    /** The store's records naming one of this file's items. */
    async function mine() {
        const { store } = await wv._wvTrStoreForTest();
        const ks = keys();
        return store.relations.filter((r) => ks.some((k) => JSON.stringify(r).includes(k)));
    }
    async function clearMine() {
        const { store } = await wv._wvTrStoreForTest();
        const ks = keys();
        store.relations = store.relations.filter((r) => !ks.some((k) => JSON.stringify(r).includes(k)));
        await wv._wvTrSave();
    }
    const type = (own, rel) => {
        const t = wv._wvTrRowType(own, rel);
        return t.key + (t.inferred ? " inferred:" + t.by : "") + (t.stored ? " stored" : "");
    };
    /** Zotero.alert taken over for one call (the cycle refusal, another library): each
     *  dialog's title and text. The title is Weavero's name, never "" (a dialog with no
     *  title reads as Zotero's own; wvmark's guard caught both, 2026-12-11). */
    async function withAlert(fn) {
        const saw = [];
        const orig = Zotero.alert;
        Zotero.alert = (_w, t, m) => { saw.push({ title: t, text: m }); };
        try { await fn(); }
        finally { Zotero.alert = orig; }
        return saw;
    }

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        for (const m of ["_wvTrStoreGet", "_wvTrSave", "_wvTrStoreForTest", "_wvTrStoreDropForTest", "_wvTrCanWrite",
            "_wvTrRowType", "_wvTrRowCommand", "_wvTrRowMenu", "_wvTrItemsMenu", "_wvTrAddRelation", "_wvTrDecorate", "_wvTrTeardown"]) wvT.method(m);
        win = Zotero.getMainWindow();
        await wv._wvTrStoreGet();
    });

    after(async function () {
        try { Zotero.Prefs.set(NOWRITE, "", true); } catch (e) {}
        try { await clearMine(); } catch (e) {}
        await wvT.erase(...made.filter((it) => Zotero.Items.get(it.id)));
    });

    it("a book section Related to its book reads Part of at once, inferred; unrelated, nothing", async function () {
        const B = await item("book", { title: nonce + " Handbook of Drops", ISBN: "978-3-16-148410-0" });
        const S = await item("bookSection", { title: nonce + " Chapter one", bookTitle: nonce + " Handbook of Drops", pages: "1-20" });
        assert.equal(type(S, B), "related", "not Related yet: no type");
        await relate(S, B);
        assert.equal(type(S, B), "partOf inferred:title");
        assert.equal(type(B, S), "hasPart inferred:title", "the book's side: Contains");
        const S2 = await item("bookSection", { title: nonce + " Chapter isbn", bookTitle: "Another name", ISBN: "9783161484100" });
        await relate(S2, B);
        assert.equal(type(S2, B), "partOf inferred:isbn", "the same ISBN");
        assert.lengthOf(await mine(), 0, "an inference stores nothing");
    });

    it("Confirm stores the type, Reject the refusal; Zotero's items are not touched; both survive a reload", async function () {
        const B = await item("book", { title: nonce + " Confirm book" });
        const S = await item("bookSection", { title: nonce + " Confirm chap", bookTitle: nonce + " Confirm book" });
        const R = await item("bookSection", { title: nonce + " Reject chap", bookTitle: nonce + " Confirm book" });
        await relate(S, B); await relate(R, B);
        const before = [S, B, R].map((it) => it.version + "|" + it.dateModified + "|" + JSON.stringify(it.toJSON().relations));
        assert.isTrue(await wv._wvTrRowCommand(S, B, "confirm", win));
        assert.equal(type(S, B), "partOf stored");
        assert.equal(type(B, S), "hasPart stored");
        assert.isTrue(await wv._wvTrRowCommand(B, R, "reject", win), "rejected from the book's side");
        assert.equal(type(R, B), "related");
        assert.equal(type(B, R), "related");
        const after = [S, B, R].map((it) => it.version + "|" + it.dateModified + "|" + JSON.stringify(it.toJSON().relations));
        assert.deepEqual(after, before, "display only: no item changed");
        const recs = await mine();
        assert.deepEqual(recs.map((r) => r.status).sort(), ["confirmed", "rejected"]);
        wv._wvTrStoreDropForTest();
        await wv._wvTrStoreGet();
        assert.equal(type(S, B), "partOf stored", "read back from relations.json");
        assert.equal(type(R, B), "related", "the refusal read back too");
    });

    it("Set Type, Remove Type; Related on an inferred pair stores the refusal; a cycle is refused by name", async function () {
        const A = await item("book", { title: nonce + " Series" });
        const C = await item("book", { title: nonce + " Volume" });
        await relate(A, C);
        assert.equal(type(C, A), "related");
        assert.isTrue(await wv._wvTrRowCommand(C, A, "set:partOf", win));
        assert.equal(type(C, A), "partOf stored");
        assert.equal(type(A, C), "hasPart stored");
        assert.isTrue(await wv._wvTrRowCommand(A, C, "set:hasPart", win), "the same type from the other side");
        assert.lengthOf((await mine()).filter((r) => r.status !== "rejected" && JSON.stringify(r).includes(A.key) && JSON.stringify(r).includes(C.key)), 1, "one record, not two");
        // C part of A, D part of C: A part of D would make A part of itself.
        const D = await item("bookSection", { title: nonce + " Chapter of the volume" });
        await relate(C, D); await relate(A, D);
        assert.isTrue(await wv._wvTrRowCommand(D, C, "set:partOf", win));
        let ok = true;
        const saw = await withAlert(async () => { ok = await wv._wvTrRowCommand(A, D, "set:partOf", win); });
        assert.isFalse(ok, "a cycle is refused");
        assert.lengthOf(saw, 1, "said once");
        assert.include(saw[0].text, A.getDisplayTitle());
        assert.equal(saw[0].title, "Weavero", "the dialog carries Weavero's name");
        assert.equal(type(A, D), "related", "nothing stored between A and D");
        assert.equal(type(C, A), "partOf stored", "the other types stay");
        // Flipping one pair is no cycle: what held between the two goes first.
        assert.isTrue(await wv._wvTrRowCommand(C, D, "set:partOf", win));
        assert.equal(type(D, C), "hasPart stored");
        assert.isTrue(await wv._wvTrRowCommand(C, A, "remove", win));
        assert.equal(type(C, A), "related");

        const B = await item("book", { title: nonce + " Plain book" });
        const S = await item("bookSection", { title: nonce + " Plain chap", bookTitle: nonce + " Plain book" });
        await relate(S, B);
        assert.equal(type(S, B), "partOf inferred:title");
        assert.isTrue(await wv._wvTrRowCommand(S, B, "set:related", win));
        assert.equal(type(S, B), "related", "Related on an inferred pair: refused for good");
    });

    it("shown while linked: unrelating keeps the record, relating again brings the type back", async function () {
        const B = await item("book", { title: nonce + " Linked book" });
        const C = await item("book", { title: nonce + " Linked part" });
        await relate(B, C);
        assert.isTrue(await wv._wvTrRowCommand(C, B, "set:partOf", win));
        await unrelate(B, C);
        assert.notInclude(C.relatedItems, B.key, "Zotero's link is gone");
        assert.isAbove((await mine()).filter((r) => JSON.stringify(r).includes(C.key)).length, 0, "the record stays (dormant)");
        await relate(B, C);
        assert.equal(type(C, B), "partOf stored");
    });

    // Review of 1.4.0, 2026-12-18: Zotero moves the link to the item kept; the record named the merged one,
    // and the row read plain Related. Titles no inference can match.
    it("a typed item merged into its duplicate: the type stays on the item kept; Set Type and Remove Type act on it", async function () {
        const S = await item("bookSection", { title: nonce + " Merged chap", bookTitle: "Something else" });
        const B = await item("book", { title: nonce + " Merged book" });
        const C = await item("book", { title: nonce + " Kept book" });
        await relate(S, B);
        assert.isTrue(await wv._wvTrRowCommand(S, B, "set:partOf", win));
        assert.equal(type(S, B), "partOf stored", "fixture: typed by hand");
        await Zotero.Items.merge(C, [B]);
        assert.include(S.relatedItems, C.key, "fixture: Zotero moved the link to the item kept");
        assert.equal(type(S, C), "partOf stored", "from the chapter");
        assert.equal(type(C, S), "hasPart stored", "from the book kept");
        assert.isTrue(await wv._wvTrRowCommand(S, C, "set:hasPart", win), "another type set on the item kept");
        assert.equal(type(S, C), "hasPart stored", "the old record gives way");
        assert.isTrue(await wv._wvTrRowCommand(S, C, "remove", win));
        assert.equal(type(S, C), "related", "removed, the merged item's record too");
    });

    it("Add Relation when Zotero's write fails: the type is taken back with the link", async function () {
        const S = await item("bookSection", { title: nonce + " Failed chap", bookTitle: "Something else" });
        const B = await item("book", { title: nonce + " Failed book" });
        const before = JSON.stringify(await mine());
        const own = Object.prototype.hasOwnProperty.call(Zotero.DB, "executeTransaction");
        const orig = Zotero.DB.executeTransaction;
        Zotero.DB.executeTransaction = async () => { throw new Error("wv-test: the write failed"); };
        let err = null;
        try { await wv._wvTrAddRelation(win, S, [B], "partOf"); }
        catch (e) { err = e; }
        finally { if (own) Zotero.DB.executeTransaction = orig; else delete Zotero.DB.executeTransaction; }
        assert.match(String(err), /wv-test/, "the failure goes on to the caller, as before");
        assert.equal(JSON.stringify(await mine()), before, "no type left in the store");
        assert.equal(JSON.stringify(await mineOnDisk()), before, "nor in the file");
        await relate(S, B);
        assert.equal(type(S, B), "related", "related later by hand: plain");
    });

    it("Add Relation: the type stored and Zotero's Related link both ways, undoable as Add Related", async function () {
        const B = await item("book", { title: nonce + " Add book" });
        const S = await item("journalArticle", { title: nonce + " Add part" });
        const done = await wv._wvTrAddRelation(win, S, [B], "partOf");
        assert.deepEqual(done.map((it) => it.id), [B.id]);
        assert.include(S.relatedItems, B.key);
        assert.include(B.relatedItems, S.key);
        assert.equal(type(S, B), "partOf stored");
        const done2 = await wv._wvTrAddRelation(win, B, [S], "hasPart");
        assert.lengthOf(done2, 1, "already linked: only the type, no second link");
        assert.equal(type(B, S), "hasPart stored");
        // A pick from another library: refused with Zotero's words, in a dialog titled Weavero.
        const far = { id: -1, key: "WVFARAWAY", libraryID: S.libraryID + 100000, isRegularItem: () => true };
        let done3 = null;
        const saw = await withAlert(async () => { done3 = await wv._wvTrAddRelation(win, S, [far], "partOf"); });
        assert.lengthOf(done3, 0, "nothing added across libraries");
        assert.lengthOf(saw, 1, "said once");
        assert.equal(saw[0].text, wvT.lib().wvStr("weavero-related-different-libraries", null, null));
        assert.equal(saw[0].title, "Weavero", "the dialog carries Weavero's name");
    });

    it("a library on the no-write list: no Set Type, no Add Relation, Confirm / Reject still allowed (Q4)", async function () {
        const lib = Zotero.Libraries.userLibraryID;
        const B = await item("book", { title: nonce + " Guard book" });
        const S = await item("bookSection", { title: nonce + " Guard chap", bookTitle: nonce + " Guard book" });
        const X = await item("book", { title: nonce + " Guard other" });
        await relate(S, B);
        assert.isTrue(wv._wvTrCanWrite(lib), "My Library is writable");
        try {
            Zotero.Prefs.set(NOWRITE, "g1, u", true);
            assert.isFalse(wv._wvTrCanWrite(lib));
            assert.isFalse(await wv._wvTrRowCommand(S, B, "set:related", win), "no Set Type");
            assert.lengthOf(await wv._wvTrAddRelation(win, X, [B], "partOf"), 0, "no Add Relation");
            assert.notInclude(X.relatedItems, B.key, "no link written");
            assert.isTrue(await wv._wvTrRowCommand(S, B, "confirm", win), "Confirm: local only");
            assert.equal(type(S, B), "partOf stored");
        }
        finally { Zotero.Prefs.set(NOWRITE, "", true); }
        assert.isTrue(wv._wvTrCanWrite(lib));
    });

    it("the row menu: Confirm / Reject on an inferred row, Set Type with the type checked, Remove Type on a stored one", async function () {
        const B = await item("book", { title: nonce + " Menu book" });
        const S = await item("bookSection", { title: nonce + " Menu chap", bookTitle: nonce + " Menu book" });
        await relate(S, B);
        const doc = win.document;
        const build = (own, rel) => {
            const p = doc.createXULElement("menupopup");
            wv._wvTrRowMenu(p, own, rel);
            return p;
        };
        let p = build(S, B);
        assert.isOk(p.querySelector("#wv-tr-menu-confirm"));
        assert.isOk(p.querySelector("#wv-tr-menu-reject"));
        assert.isOk(p.querySelector("#wv-tr-menu-set-type"));
        assert.isNull(p.querySelector("#wv-tr-menu-remove-type"));
        const checked = () => [...p.querySelectorAll("#wv-tr-menu-set-type menuitem")].filter((m) => m.getAttribute("checked") === "true").map((m) => m.id);
        // MJT D8 (2026-12-09 06:41, "The guessed type (Recommended)"): the guessed type checked;
        // still not stored (no Remove Type above).
        assert.deepEqual(checked(), ["wv-tr-menu-type-partOf"], "a guessed row checks its guessed type (D8)");
        await wv._wvTrRowCommand(S, B, "confirm", win);
        p = build(B, S);
        assert.isNull(p.querySelector("#wv-tr-menu-confirm"));
        assert.deepEqual(checked(), ["wv-tr-menu-type-hasPart"]);
        assert.isOk(p.querySelector("#wv-tr-menu-remove-type"));
        assert.isFalse(wvT.lib().wvBoolAttrOn(p.querySelector("#wv-tr-menu-set-type"), "disabled"));
    });

    it("the items menu: Add Relation for one regular item only", async function () {
        const B = await item("book", { title: nonce + " Items book" });
        const N = /** @type {any} */ (new Zotero.Item("note"));
        N.libraryID = Zotero.Libraries.userLibraryID; N.setNote("<p>" + nonce + "</p>"); await N.saveTx({ skipSelect: true });
        made.push(N);
        const doc = win.document;
        const menu = doc.createXULElement("menupopup");
        doc.documentElement.appendChild(menu);
        try {
            wv._wvTrItemsMenu(doc, menu, [B], win);
            const m = menu.querySelector("#wv-itemmenu-tr-add");
            assert.isOk(m);
            // Red before the fix (G-20261220-5): no icon, unlike every entry around it.
            assert.isTrue(m.classList.contains("menu-iconic") && /^(data|chrome):/.test(m.getAttribute("image") || ""), "Add Related…'s icon");
            assert.deepEqual([...m.querySelectorAll("menuitem")].map((x) => x.id), ["wv-itemmenu-tr-add-partOf", "wv-itemmenu-tr-add-hasPart"]);
            wv._wvTrItemsMenu(doc, menu, [B, N], win);
            assert.isNull(menu.querySelector("#wv-itemmenu-tr-add"), "two items: none");
            wv._wvTrItemsMenu(doc, menu, [N], win);
            assert.isNull(menu.querySelector("#wv-itemmenu-tr-add"), "a note: none");
        }
        finally { menu.remove(); }
    });

    // ---- rev-relations, 2026-12-23
    /** relations.json refused for `fn`: a folder stands where its temporary file goes, so all four attempts fail. */
    async function noWrite(fn) {
        const p = PathUtils.join(Zotero.DataDirectory.dir, "weavero", "relations.json");
        const tmp = p + ".tmp";
        await IOUtils.makeDirectory(tmp, { ignoreExisting: true });
        try { return await fn(p); }
        finally { await IOUtils.remove(tmp, { recursive: true, ignoreAbsent: true }); }
    }

    it("a type that could not be saved is taken back and said, with the file's path (1)", async function () {
        const B = await item("book", { title: nonce + " Unsaved book" });
        const S = await item("bookSection", { title: nonce + " Unsaved chap", bookTitle: nonce + " Unsaved book" });
        const C = await item("book", { title: nonce + " Unsaved typed" });
        await relate(S, B); await relate(C, B);
        assert.isTrue(await wv._wvTrRowCommand(C, B, "set:partOf", win));
        const before = JSON.stringify(await mine());
        for (const [own, rel, what, shown] of [[S, B, "confirm", "partOf inferred:title"], [S, B, "reject", "partOf inferred:title"],
            [C, B, "set:hasPart", "partOf stored"], [C, B, "remove", "partOf stored"]]) {
            let ok = null, path = "";
            const saw = await withAlert(() => noWrite(async (p) => { path = p; ok = await wv._wvTrRowCommand(own, rel, what, win); }));
            assert.isFalse(ok, what + ": not done");
            assert.equal(type(own, rel), shown, what + ": the row reads as before");
            assert.lengthOf(saw, 1, what + ": said once");
            assert.include(saw[0].text, path, what + ": which file");
            assert.equal(saw[0].title, "Weavero");
        }
        assert.equal(JSON.stringify(await mine()), before, "the store in memory is what the file holds");
        assert.equal(JSON.stringify(await mineOnDisk()), before, "read again from the file");
        assert.isTrue(await wv._wvTrRowCommand(S, B, "confirm", win), "the next one, written, holds");
        wv._wvTrStoreDropForTest();
        await wv._wvTrStoreGet();
        assert.equal(type(S, B), "partOf stored");
    });

    it("Add Relation whose type could not be saved: Zotero's link stays, plain, and it is said (1)", async function () {
        const B = await item("book", { title: nonce + " Unsaved add book" });
        const S = await item("journalArticle", { title: nonce + " Unsaved add part" });
        let done = null;
        const saw = await withAlert(() => noWrite(async () => { done = await wv._wvTrAddRelation(win, S, [B], "partOf"); }));
        assert.lengthOf(done, 0, "nothing typed");
        assert.lengthOf(saw, 1, "said once");
        assert.include(S.relatedItems, B.key, "Zotero's link is Zotero's");
        assert.equal(type(S, B), "related", "plain, as after a restart");
    });

    it("a book's parts without pages are in the order of their dates, typed as text (2)", async function () {
        const B = await item("book", { title: nonce + " Dated book" });
        const mk = (t, date) => item("bookSection", { title: nonce + " " + t, bookTitle: nonce + " Dated book", date });
        const c1 = await mk("A chap", "May 2019"), c2 = await mk("B chap", "March 2017"), c3 = await mk("C chap", "2018");
        for (const c of [c1, c2, c3]) await relate(c, B);
        const doc = win.document;
        const XH = "http://www.w3.org/1999/xhtml";
        const rb = /** @type {any} */ (doc.createElementNS(XH, "div"));
        const body = doc.createElementNS(XH, "div");
        body.className = "body";
        rb.appendChild(body);
        rb.item = B;
        for (const c of [c1, c2, c3]) {
            const row = doc.createElementNS(XH, "div"); row.className = "row";
            const box = doc.createElementNS(XH, "div"); box.className = "box"; box.setAttribute("aria-label", c.getDisplayTitle());
            const label = doc.createElementNS(XH, "span"); label.className = "label"; label.textContent = c.getDisplayTitle();
            box.appendChild(label); row.appendChild(box); body.appendChild(row);
        }
        doc.documentElement.appendChild(rb);
        try {
            wv._wvTrDecorateBox(rb);
            assert.deepEqual([...body.querySelectorAll(".row")].map((r) => wv._wvTrRowItem(r).key), [c2.key, c3.key, c1.key], "2017, 2018, 2019");
        }
        finally { rb.remove(); }
    });

    it("Set Type > Related on one of two matching editions is kept when the other goes (3)", async function () {
        const S = await item("bookSection", { title: nonce + " Editions chap", bookTitle: nonce + " Editions book" });
        const E1 = await item("book", { title: nonce + " Editions book" });
        const E2 = await item("book", { title: nonce + " Editions book" });
        await relate(S, E1); await relate(S, E2);
        assert.equal(type(S, E1), "related", "fixture: two match, none guessed");
        assert.isTrue(await wv._wvTrRowCommand(S, E1, "set:related", win));
        assert.equal(type(S, E1), "related");
        await unrelate(S, E2);
        assert.equal(type(S, E1), "related", "the user's word stays");
    });

    it("a failed Add Relation gives an earlier refusal back as it was (7)", async function () {
        const B = await item("book", { title: nonce + " Refused book" });
        const S = await item("bookSection", { title: nonce + " Refused chap", bookTitle: nonce + " Refused book" });
        await relate(S, B);
        assert.isTrue(await wv._wvTrRowCommand(S, B, "reject", win));
        await unrelate(S, B);
        const before = JSON.stringify(await mine());
        const own = Object.prototype.hasOwnProperty.call(Zotero.DB, "executeTransaction");
        const orig = Zotero.DB.executeTransaction;
        Zotero.DB.executeTransaction = async () => { throw new Error("wv-test: the write failed"); };
        let err = null;
        try { await wv._wvTrAddRelation(win, S, [B], "partOf"); }
        catch (e) { err = e; }
        finally { if (own) Zotero.DB.executeTransaction = orig; else delete Zotero.DB.executeTransaction; }
        assert.match(String(err), /wv-test/, "it did fail, and the caller hears it");
        assert.equal(JSON.stringify(await mine()), before, "the refusal as it was, its date too");
        assert.equal(JSON.stringify(await mineOnDisk()), before, "in the file too");
    });
});
