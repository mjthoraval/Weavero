/* global describe, it, before, after, assert, Zotero */

// Copy As > "zotero://select Link (include Collection)" (colllink366, 2026-12-30). With a collection open the copied
// link named it whatever was selected, and Zotero looks for the item of such a link only among the collection's own,
// non-trashed items (xpcom/api.js getResultsFromParams, collection.js getChildItems): for a file, a note or an
// annotation under a paper, or a paper shown from a subcollection, the link found nothing on a computer without Weavero.
// Contracts:
//  - the collection is in the link only when EVERY selected item is directly in it; label, tooltip and copied text agree;
//  - the copied link selects the same items through Zotero's own handler;
//  - links already copied work where Weavero runs, also once the collection is gone;
//  - "Copy N links in group" counts the links it copies.
// Made-up items in the runner's library, erased after.

describe("Weavero — select links and the open collection", function () {
    this.timeout(120000);
    let wv, win, doc, ZP, C, S, gone, goneKey, A, B, D, T, X, note, file, ann;
    const lib = () => Zotero.Libraries.userLibraryID;
    const sel = () => ZP.getSelectedItems().map((i) => i.id).sort((a, b) => a - b);
    const ids = (items) => items.map((i) => i.id).sort((a, b) => a - b);
    const same = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);
    const plain = (items) => "zotero://select/library/items" + (items.length > 1 ? "?itemKey=" + items.map((i) => i.key).join(",") : "/" + items[0].key);
    const scoped = (key, items) => "zotero://select/library/collections/" + key + "/items" + (items.length > 1 ? "?itemKey=" + items.map((i) => i.key).join(",") : "/" + items[0].key);

    const collection = async (name, parentID) => {
        const c = /** @type {any} */ (new Zotero.Collection());
        c.libraryID = lib();
        c.name = name;
        if (parentID) c.parentID = parentID;
        await c.saveTx();
        return c;
    };
    const paper = async (title, cols) => {
        const it = new Zotero.Item("journalArticle");
        it.libraryID = lib();
        it.setField("title", title);
        it.setCollections(cols.map((c) => c.id));
        await it.saveTx({ skipSelect: true });
        return it;
    };
    /** Elsewhere: the library's root, another paper selected. */
    async function away() {
        await ZP.collectionsView.selectLibrary(lib());
        await ZP.selectItem(X.id);
        assert.deepEqual(sel(), [X.id], "the start: another paper is selected");
    }
    /** Follow `link` as a click in another program does: `own`: Zotero's handler alone, as without Weavero. */
    async function follow(link, own, want) {
        await away();
        if (own) {
            assert.isFunction(ZP._wvOrigLoadURI, "Zotero's own loadURI, under Weavero's");
            ZP._wvOrigLoadURI.call(ZP, link);
        }
        else ZP.loadURI(link);
        if (want) await wvT.waitFor(() => same(sel(), want), 8000);
        else await wvT.sleep(1500);   // fixed-wait: nothing is to happen
        return sel();
    }

    before(async function () {
        wv = Zotero.Weavero && Zotero.Weavero.plugin;
        if (!wv) wvT.absent("plugin");
        win = Zotero.getMainWindow();
        doc = win.document;
        ZP = win.ZoteroPane;
        win.Zotero_Tabs.select("zotero-pane");
        C = await collection("WV colllink open");
        S = await collection("WV colllink sub", C.id);
        gone = await collection("WV colllink gone");
        goneKey = gone.key;
        A = await paper("WV colllink A", [C, gone]);
        B = await paper("WV colllink B", [C]);
        D = await paper("WV colllink of the subcollection", [S]);
        T = await paper("WV colllink in the Trash", [C]);
        X = await paper("WV colllink elsewhere", []);
        note = new Zotero.Item("note");
        note.libraryID = lib();
        note.parentID = A.id;
        note.setNote("<p>WV colllink note</p>");
        await note.saveTx({ skipSelect: true });
        file = await wvT.createTestPDFItem("wv-colllink", { parentItemID: A.id });
        ann = /** @type {any} */ (new Zotero.Item("annotation"));
        ann.libraryID = lib();
        ann.parentID = file.id;
        ann.annotationType = "highlight";
        ann.annotationText = "WV colllink words";
        ann.annotationColor = "#ffd400";
        ann.annotationPageLabel = "1";
        ann.annotationSortIndex = "00000|000100|00100";
        ann.annotationPosition = JSON.stringify({ pageIndex: 0, rects: [[10, 90, 60, 102]] });
        await ann.saveTx({ skipSelect: true });
        T.deleted = true;
        await T.saveTx({ skipSelect: true });
        await gone.eraseTx();
    });

    after(async function () {
        try { doc.getElementById("zotero-itemmenu").hidePopup(); } catch (e) {}
        try { await ZP.collectionsView.selectLibrary(lib()); } catch (e) {}
        await wvT.erase(ann, note, file, A, B, D, T, X);
        for (const c of [S, C]) { try { if (c) await c.eraseTx(); } catch (e) {} }
    });

    // What the links are made for: Zotero's handler alone. Not Weavero's code: it says why the rule is what it is.
    describe("Zotero's own handler, as on a computer without Weavero", function () {
        it("a link with the collection selects a paper directly in it", async function () {
            assert.deepEqual(await follow(scoped(C.key, [A]), true, ids([A])), ids([A]));
            assert.strictEqual(ZP.getSelectedCollections()[0].id, C.id, "in the collection");
            assert.deepEqual(await follow(scoped(C.key, [A, B]), true, ids([A, B])), ids([A, B]), "two papers");
        });
        it("it finds nothing for a note, a file or an annotation under a paper, a subcollection's paper, one in the Trash; of several, only the direct ones", async function () {
            for (const [what, it] of [["note", note], ["file", file], ["annotation", ann], ["subcollection's paper", D], ["paper in the Trash", T]]) {
                assert.deepEqual(await follow(scoped(C.key, [it]), true, null), [X.id], what + ": the selection does not move");
            }
            assert.deepEqual(await follow(scoped(C.key, [A, D]), true, ids([A])), ids([A]), "of two papers the direct one, and nothing is said");
        });
        it("the plain link selects each of them", async function () {
            for (const [what, it] of [["note", note], ["file", file], ["annotation", ann], ["subcollection's paper", D]]) {
                assert.deepEqual(await follow(plain([it]), true, [it.id]), [it.id], what);
            }
        });
    });

    describe("Copy As in the items list, the collection open", function () {
        /** Right-click `items` in the open collection: the entries' label and tooltip, the text the first one copies. */
        async function copyAs(items) {
            await ZP.collectionsView.selectCollection(C.id);
            await ZP.selectItems(ids(items));
            assert.deepEqual(sel(), ids(items), "selected");
            assert.strictEqual((ZP.getSelectedCollections()[0] || {}).id, C.id, "still in the open collection");
            const menu = doc.getElementById("zotero-itemmenu");
            const U = Zotero.Utilities.Internal, orig = U.copyTextToClipboard, out = /** @type {any} */ ({});
            U.copyTextToClipboard = (t) => { out.text = String(t); };
            try {
                assert.isOk(await wvT.menuOpen(win, () => menu, () => menu.openPopupAtScreen(200, 200, true)), "the items menu opened: " + wvT.menuSaid);
                const as = /** @type {any} */ (doc.getElementById("wv-itemmenu-copy-as")), sub = as.querySelector(":scope > menupopup");
                as.open = true;
                assert.isOk(await wvT.waitFor(() => sub.state === "open", 5000), "Copy As opened");
                const one = /** @type {any} */ (doc.getElementById("wv-itemmenu-copy-select")), each = doc.getElementById("wv-itemmenu-copy-select-sep");
                out.tip = await wvT.waitFor(() => one.getAttribute("tooltiptext"), 5000);
                out.label = one.getAttribute("label");
                if (each) { out.eachLabel = each.getAttribute("label"); out.eachTip = await wvT.waitFor(() => each.getAttribute("tooltiptext"), 5000); }
                assert.deepEqual(sel(), ids(items), "the selection still stands when the entry is chosen");
                await wvT.chooseEntry(one);
                assert.isOk(await wvT.waitFor(() => out.text, 5000), "copied");
            }
            finally { U.copyTextToClipboard = orig; try { menu.hidePopup(); } catch (e) {} }
            return out;
        }
        const agree = (got, items, inC) => {
            const want = inC ? scoped(C.key, items) : plain(items);
            const keys = (s) => String(s).split(/itemKey=|\/items\//).pop().split(",").sort().join();
            const head = (s) => String(s).replace(/(itemKey=|\/items\/).*$/, "$1");
            assert.strictEqual(head(got.text), head(want), "the copied link");
            assert.strictEqual(keys(got.text), keys(want), "its items");
            assert.strictEqual(got.tip, got.text, "the tooltip is the copied text");
            assert.strictEqual(/include Collection/.test(got.label), inC, "the label: " + got.label);
            if (items.length > 1) {
                assert.strictEqual(/include Collection/.test(got.eachLabel), inC, "the separate links' label: " + got.eachLabel);
                for (const l of got.eachTip.split("\n")) assert.strictEqual(l.includes("/collections/"), inC, "a separate link: " + l);
            }
        };

        it("papers directly in it: the link names the collection", async function () {
            agree(await copyAs([A]), [A], true);
            agree(await copyAs([A, B]), [A, B], true);
        });
        for (const [what, get] of /** @type {Array<[string, () => any[]]>} */ ([
            ["a note under a paper", () => [note]], ["a file under a paper", () => [file]], ["an annotation", () => [ann]],
            ["a paper and its note", () => [A, note]],
        ])) {
            it(what + ": the plain link, and it selects the same through Zotero's own handler", async function () {
                const items = get(), got = await copyAs(items);
                assert.deepEqual(await follow(got.text, true, ids(items)), ids(items), "what Zotero alone selects from " + got.text);
                agree(got, items, false);
            });
        }
        it("a paper shown from a subcollection, alone and with a direct one: the plain link", async function () {
            // At a change of this setting Zotero refreshes the list on its own and then selects again what was
            // selected before (itemTree.js refreshAndMaintainSelection, awaited by nobody): over a selection
            // made meanwhile. So another paper is selected first, and the refresh is let finish.
            const settled = async () => {
                await ZP.itemsView.refreshAndMaintainSelection();
                assert.isOk(await wvT.waitFor(() => !ZP.itemsView.selection.selectEventsSuppressed, 5000), "the list is refreshed");
            };
            await away();
            await wvT.withPref("recursiveCollections", true, async () => {
                await settled();
                for (const items of [[D], [A, D]]) {
                    const got = await copyAs(items);
                    assert.deepEqual(await follow(got.text, true, ids(items)), ids(items), "what Zotero alone selects from " + got.text);
                    agree(got, items, false);
                }
                await away();
            });
            await settled();
        });
        it("an item in the Trash is not in the collection for a link, though the collection still holds it", function () {
            assert.isTrue(C.hasItem(T.id), "Zotero keeps it in the collection");
            const orig = wv._wvSelectedCollection;
            wv._wvSelectedCollection = () => C;
            try {
                assert.isOk(wv._currentCollectionScope(win, [A]), "a direct paper");
                assert.isNull(wv._currentCollectionScope(win, [T]));
                assert.isNull(wv._currentCollectionScope(win, [A, T]));
            }
            finally { delete wv._wvSelectedCollection; if (wv._wvSelectedCollection !== orig) wv._wvSelectedCollection = orig; }
        });
    });

    describe("links already copied, where Weavero runs", function () {
        let said, warn;
        before(() => { said = []; warn = wv._showLinkWarning; wv._showLinkWarning = (m) => { said.push([].concat(m).join(" ")); }; });
        after(() => { delete wv._showLinkWarning; if (wv._showLinkWarning !== warn) wv._showLinkWarning = warn; });

        it("a link that names a collection the item is not directly in still selects it", async function () {
            for (const [what, items] of /** @type {Array<[string, any[]]>} */ ([["note", [note]], ["file", [file]], ["annotation", [ann]], ["subcollection's paper", [D]], ["paper in the Trash", [T]], ["two papers", [A, D]]])) {
                assert.deepEqual(await follow(scoped(C.key, items), false, ids(items)), ids(items), what);
            }
        });
        it("the collection is gone: the item is selected all the same, and the missing collection is named", async function () {
            said.length = 0;
            assert.deepEqual(await follow(scoped(goneKey, [A]), false, [A.id]), [A.id]);
            assert.isOk(await wvT.waitFor(() => said.some((s) => s.includes(goneKey)), 3000), "said: " + said.join(" | "));
        });
        // Zotero 11 picks the library tab that shows the link's library; Weavero's handler the one in use.
        it("a link whose papers are all directly in it, a link to the collection itself, and a plain item link stay Zotero's", async function () {
            const got = [], orig = wv.handleZoteroURI;
            wv.handleZoteroURI = async (u) => { got.push(u); };
            try {
                await follow(plain([B]), false, [B.id]);
                for (const items of [[A], [A, B]]) {
                    assert.deepEqual(await follow(scoped(C.key, items), false, ids(items)), ids(items));
                    assert.strictEqual(ZP.getSelectedCollections()[0].id, C.id, "in the collection");
                }
                await away();
                ZP.loadURI("zotero://select/library/collections/" + C.key);
                assert.isOk(await wvT.waitFor(() => (ZP.getSelectedCollections()[0] || {}).id === C.id, 8000), "the collection is selected");
            }
            finally { delete wv.handleZoteroURI; if (wv.handleZoteroURI !== orig) wv.handleZoteroURI = orig; }
            assert.deepEqual(got, []);
        });
    });

    describe("a tab group's \"Copy N links in group\"", function () {
        let g, panel;
        after(() => {
            try { if (panel) panel.hidePopup(); } catch (e) {}
            try { if (g) wv._tabGroupDelete(g.id); wv._wvTabGroupApplyEverywhere(); } catch (e) {}
        });
        /** The entry's number (null: no entry) and the links it copies. */
        function entry(members) {
            const all = wv._tabGroupsGet(), own = all.find((k) => k.id === g.id);
            assert.isOk(own, "the group is saved");
            own.members = members.map((i) => ({ libraryID: i.libraryID, itemKey: i.key }));
            wv._tabGroupsSet(all);
            wv._wvShowTabGroupEditor(win, g.id, doc.getElementById("zotero-tb-search") || doc.documentElement);
            panel = doc.getElementById("wv-tab-group-editor");
            const row = [...panel.querySelectorAll(".wv-tg-menuitem")].find((k) => /links? in group/.test(k.textContent));
            if (!row) return { n: null, links: [] };
            const U = Zotero.Utilities.Internal, orig = U.copyTextToClipboard;
            let text = "";
            U.copyTextToClipboard = (t) => { text = String(t); };
            try { row.click(); } finally { U.copyTextToClipboard = orig; }
            return { n: Number(/\d+/.exec(row.textContent)[0]), links: text.split("\n").filter(Boolean) };
        }
        it("counts the links it copies, not the members without a file; none: no entry", function () {
            g = wv._tabGroupCreate("WV colllink group", "blue");
            const two = entry([file, B]);
            assert.strictEqual(two.links.length, 1, "one of the two has a file");
            assert.strictEqual(two.n, 1, "the entry says so");
            assert.isNull(entry([B]).n, "nothing to copy: no entry");
        });
    });
});
