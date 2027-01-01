/* global describe, it, before, after, assert, Zotero, wvT, Cu */

// A collection link's hover card, and the address tooltip back wherever no
// card can be shown (MJT 2026-12-04, screenshot: hovering "Collection
// RainDrone" -- a zotero://select/library/collections/<key> link -- in a
// note showed NOTHING, no card and no tooltip; decision "Card for
// collections (Recommended)"). The cause: the note editor's hover took every
// zotero:// node over and put its tooltip away, then found no card, the
// backlinks index keying only the links that name an item.
//
// The card: the collection's icon and name under its library and its parent
// collections, how many items it holds (Zotero's count: zoteroPane.js, with
// "Show Items from Subcollections" theirs too); a click opens it as before.
// Any zotero:// link with no card -- a collection gone, a saved search, a
// library -- keeps the address tooltip, as before the card existed. Every
// place the card hooks in: a note's editor, the reader sidebar's comments,
// the items list's comment cells.

describe("Weavero — a collection link's hover card; the address tooltip where there is no card", function () {
    this.timeout(180000);
    let wv, win, doc, ZP, lib, P, A, X, N, CP, CC, CG, S, G, I1, I2, I3, GONE_KEY, CT, CTP, CTC;
    const NEEDLE = "WVCC";
    const hrefColl = () => "zotero://select/library/collections/" + CC.key;
    const hrefGroup = () => "zotero://select/groups/" + G.id + "/collections/" + CG.key;
    const hrefGone = () => "zotero://select/library/collections/" + GONE_KEY;
    // In the trash (Zotero's Delete Collection): the collection itself, and
    // one whose parent was moved there (review of 2026-12-04: a trashed
    // collection got the full card, and a click on it selects nothing).
    const hrefBinned = () => "zotero://select/library/collections/" + CT.key;
    const hrefBinnedChild = () => "zotero://select/library/collections/" + CTC.key;
    const hrefSearch = () => "zotero://select/library/searches/" + S.key;
    const hrefLibrary = "zotero://select/library/items";
    // My Library's name as Zotero's rows show it (Library.name).
    const myLib = () => { const l = /** @type {any} */ (Zotero.Libraries.get(lib)); return l ? String(l.name) : ""; };
    const card = () => doc.getElementById("wv-bl-card");
    const shown = () => { const c = card(); return c && !c.hidden ? c : null; };
    const names = (c) => [...c.querySelectorAll(".wv-lk-coll .wv-bl-card-node-main")].map((e) => e.textContent);
    const editorDoc = () => {
        for (const ne of doc.querySelectorAll("note-editor")) {
            const f = ne.querySelector("iframe#editor-view");
            const d = f && f.contentDocument;
            if (d && d.querySelector(".ProseMirror") && (d.body.textContent || "").includes(NEEDLE)) return d;
        }
        return null;
    };
    const linkIn = (d, href) => d.querySelector('a[href="' + href + '"], [data-wv-href="' + href + '"]');
    const openEditor = async () => {
        await ZP.selectItem(N.id);
        const d = await wvT.waitFor(() => {
            try { wv._processNoteEditors(); } catch (e) {}
            const e = editorDoc();
            return e && linkIn(e, hrefColl()) && linkIn(e, hrefSearch()) ? e : null;
        }, 45000, 500);
        assert.isOk(d, "the note's editor, its links drawn");
        return d;
    };
    const at = (el) => { const r = el.getBoundingClientRect(); return { clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 }; };
    const move = (d, el) => { const w = d.defaultView; el.dispatchEvent(new w.MouseEvent("mousemove", Cu.cloneInto(Object.assign({ bubbles: true, cancelable: true }, at(el)), w))); };
    // The note editor's address tooltip, observed at its one opener (own
    // property over the prototype method, taken off in `finally`).
    const withTooltipSpy = async (fn) => {
        const calls = [];
        wv._showLinkTooltipFromIframe = (href) => { calls.push(String(href)); };
        try { return await fn(calls); }
        finally { delete wv._showLinkTooltipFromIframe; }
    };
    const mkCollection = async (name, libraryID, parentID) => {
        const c = /** @type {any} */ (new Zotero.Collection());
        c.name = name; c.libraryID = libraryID;
        if (parentID) c.parentID = parentID;
        await c.saveTx();
        return c;
    };

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        for (const m of ["_wvLkHoverNode", "_wvLkHoverHasCard", "_wvLkCollOf", "_wvLkHoverCardShow", "_wvLkHoverCardHide", "_wvLkCollCardShow",
            "_wvTreeLkCardHas", "_wvTreeLkCardShow", "_wvBlEnsure", "_processNoteEditors", "_processReaderSidebar", "_markCellLinks"]) wvT.method(m);
        win = Zotero.getMainWindow(); doc = win.document; ZP = win.ZoteroPane; lib = Zotero.Libraries.userLibraryID;
        // My Library: "WVCC parent" > "WVCC RainDrone" (two items), a third
        // item only in the parent; a saved search; a collection made and
        // erased, its key now naming nothing.
        CP = await mkCollection(NEEDLE + " parent", lib);
        CC = await mkCollection(NEEDLE + " RainDrone", lib, CP.id);
        I1 = await wvT.createItem("book", { title: NEEDLE + " one" });
        I2 = await wvT.createItem("book", { title: NEEDLE + " two" });
        I3 = await wvT.createItem("book", { title: NEEDLE + " three" });
        for (const it of [I1, I2]) { it.addToCollection(CC.id); await it.saveTx({ skipSelect: true }); }
        I3.addToCollection(CP.id); await I3.saveTx({ skipSelect: true });
        const gone = await mkCollection(NEEDLE + " gone", lib);
        GONE_KEY = gone.key;
        await gone.eraseTx();
        // Moved to the trash as Zotero's Delete Collection does
        // (collectionTree.jsx deleteSelection: `row.ref.deleted = true`, saved): the
        // object stays, `getByLibraryAndKey` still returns it. Trashing the
        // parent trashes its child too (collection.js trash()).
        CT = await mkCollection(NEEDLE + " binned", lib);
        CTP = await mkCollection(NEEDLE + " binned parent", lib);
        CTC = await mkCollection(NEEDLE + " binned child", lib, CTP.id);
        for (const c of [CT, CTP]) { c.deleted = true; await c.saveTx(); }
        S =/** @type {any} */ (new Zotero.Search());
        S.libraryID = lib; S.name = NEEDLE + " search";
        S.addCondition("title", "contains", NEEDLE);
        await S.saveTx();
        // A local group (upstream's createGroup pattern; the runner never
        // syncs), a made-up id below 1,000,000, with one collection.
        G = /** @type {any} */ (new Zotero.Group());
        G.id = Zotero.Utilities.rand(100000, 1000000); G.name = NEEDLE + " group"; G.description = "";
        G.editable = true; G.filesEditable = true; G.version = Zotero.Utilities.rand(1000, 10000); G.archived = false;
        await G.saveTx();
        CG = await mkCollection(NEEDLE + " group shelf", G.libraryID);
        // The note with every link; a paper's annotation whose comment holds
        // the collection link and the gone one.
        const a = (href, label) => '<a href="' + href + '">' + label + "</a>";
        N = /** @type {any} */ (new Zotero.Item("note"));
        N.libraryID = lib;
        N.setNote('<div data-schema-version="9"><h1>' + NEEDLE + " reading guide</h1><p>"
            + a(hrefColl(), "Collection RainDrone") + " then " + a(hrefGroup(), "Group shelf") + " then " + a(hrefGone(), "Gone shelf")
            + " then " + a(hrefSearch(), "Saved search") + " then " + a(hrefLibrary, "My Library")
            + " then " + a(hrefBinned(), "Binned shelf") + " then " + a(hrefBinnedChild(), "Binned child") + " end.</p></div>");
        await N.saveTx({ skipSelect: true });
        P = await wvT.createItem("journalArticle", { title: NEEDLE + " paper" });
        A = await wvT.createTestPDFItem("wvcc-pdf", { parentItemID: P.id });
        X = /** @type {any} */ (new Zotero.Item("annotation"));
        X.libraryID = lib; X.parentID = A.id;
        X.annotationType = "highlight"; X.annotationText = "coll words"; X.annotationColor = "#ffd400";
        X.annotationComment = "Read " + hrefColl() + " and " + hrefGone() + " and " + hrefSearch() + " and " + hrefBinned() + " soon.";
        X.annotationPageLabel = "1"; X.annotationSortIndex = "00000|000001|00000";
        X.annotationPosition = JSON.stringify({ pageIndex: 0, rects: [[10, 10, 60, 20]] });
        await X.saveTx();
        await wv._wvBlEnsure();
    });

    after(async function () {
        try { wv._wvLkHoverCardHide(doc.documentElement); } catch (e) {}
        await wvT.erase(N, P, I1, I2, I3, S, CC, CP, CG, CT, CTC, CTP);
        await wvT.erase(G);
    });

    it("the link resolves: My Library's and a group's collection; a gone one, a saved search, a library do not", async function () {
        const edoc = await openEditor();
        const aC = linkIn(edoc, hrefColl()), aG = linkIn(edoc, hrefGroup()), aX = linkIn(edoc, hrefGone()), aS = linkIn(edoc, hrefSearch()), aL = linkIn(edoc, hrefLibrary);
        for (const [n, what] of [[aC, "collection"], [aG, "group collection"], [aX, "gone"], [aS, "search"], [aL, "library"]]) assert.isOk(n, "the " + what + " link drawn");
        assert.strictEqual((wv._wvLkCollOf(aC) || {}).id, CC.id, "My Library's collection");
        assert.strictEqual((wv._wvLkCollOf(aG) || {}).id, CG.id, "the group's collection");
        assert.isNull(wv._wvLkCollOf(aX), "a collection gone");
        assert.isNull(wv._wvLkCollOf(aS), "a saved search is no collection");
        assert.isNull(wv._wvLkCollOf(aL), "nor a library");
        const aT = linkIn(edoc, hrefBinned()), aTC = linkIn(edoc, hrefBinnedChild());
        assert.isOk(aT && aTC, "the trashed collections' links drawn");
        assert.isTrue(!!CT.deleted && !!CTC.deleted, "the fixture: both in the trash (the child with its parent)");
        assert.isNull(wv._wvLkCollOf(aT), "a collection in the trash is none");
        assert.isNull(wv._wvLkCollOf(aTC), "nor one under a parent in the trash");
        assert.isTrue(wv._wvLkHoverHasCard(aC, N), "a card for the collection");
        assert.isTrue(wv._wvLkHoverHasCard(aG, N), "and for the group's");
        for (const n of [aX, aS, aL, aT, aTC]) assert.isFalse(wv._wvLkHoverHasCard(n, N), "no card: " + n.getAttribute("href"));
    });

    it("a note's editor: the collection's card -- its name, its library and parent, its items; Zotero's icons", async function () {
        const edoc = await openEditor();
        const aC = linkIn(edoc, hrefColl());
        await wvT.withPref("recursiveCollections", false, async () => {
            assert.isTrue(wv._wvLkHoverCardShow(aC, N), "the card");
            const cd = shown();
            assert.isOk(cd, "shown, in the main window's document");
            assert.deepEqual(names(cd), [myLib(), NEEDLE + " parent", NEEDLE + " RainDrone"], "the library, the parent, the collection, top first");
            const nodes = [...cd.querySelectorAll(".wv-lk-coll .wv-bl-card-node")];
            assert.deepEqual(nodes.map((n) => n.getAttribute("data-depth")), ["0", "1", "2"], "a tree, as an item's lineage");
            assert.isOk(nodes[0].querySelector(".icon.icon-css.icon-library"), "My Library's icon, Zotero's classes");
            assert.strictEqual(nodes.filter((n) => n.querySelector(".icon.icon-css.icon-collection")).length, 2, "the collections' icon");
            const leaf = nodes[2];
            assert.isTrue(leaf.hasAttribute("data-wv-leaf"), "the collection itself is the leaf");
            assert.strictEqual(win.getComputedStyle(leaf.querySelector(".wv-bl-card-node-main")).fontWeight, "600", "in bold");
            assert.include(leaf.textContent, "2 items", "its own two items");
            assert.strictEqual(cd.querySelector(".wv-lk-coll").getAttribute("aria-label"), myLib() + " › " + NEEDLE + " parent › " + NEEDLE + " RainDrone", "its path, read out");
            const icon = leaf.querySelector(".icon-collection");
            assert.strictEqual(win.getComputedStyle(icon).width, "16px", "the icon's box");
            assert.notStrictEqual(win.getComputedStyle(icon).backgroundImage, "none", "drawn by Zotero's rules");
            assert.isOk(cd.querySelector(".wv-bl-card-foot"), "what a click does");
            assert.isTrue(wv._wvLkHoverCardHide(aC), "hidden");
            assert.isNull(shown());
        });
        // "Show Items from Subcollections": the parent's items count its
        // child's too, each once -- the count follows Zotero's own.
        // The parent's link drawn in the main window's document, never put
        // into the note's editor (an edit there would save the note).
        await wvT.withPref("recursiveCollections", true, async () => {
            const n = /** @type {any} */ (doc.createElementNS("http://www.w3.org/1999/xhtml", "a"));
            n.setAttribute("href", "zotero://select/library/collections/" + CP.key);
            n.textContent = "parent";
            n.style.cssText = "position: fixed; left: 0; top: 0;";
            doc.documentElement.appendChild(n);
            try {
                I1.addToCollection(CP.id); await I1.saveTx({ skipSelect: true });
                assert.isTrue(wv._wvLkHoverCardShow(n, N), "the parent's card");
                assert.include(shown().querySelector(".wv-bl-card-node[data-wv-leaf]").textContent, "3 items", "three items: I1, I2 and I3, I1 once");
            }
            finally {
                n.remove(); wv._wvLkHoverCardHide(doc.documentElement);
                I1.removeFromCollection(CP.id); await I1.saveTx({ skipSelect: true });
            }
        });
    });

    it("a rest on the collection link opens the card, never the address tooltip; a move off closes it", async function () {
        const edoc = await openEditor();
        const aC = linkIn(edoc, hrefColl());
        await withTooltipSpy(async (calls) => {
            move(edoc, aC);
            assert.isOk(await wvT.waitFor(() => shown(), 3000), "the card after the rest");
            assert.include(names(shown()), NEEDLE + " RainDrone");
            await wvT.sleep(300);   // fixed-wait: past the tooltip's 500-ms delay from the move (the card took 450)
            assert.deepEqual(calls, [], "no address tooltip over a card");
            move(edoc, edoc.querySelector("h1") || edoc.body);
            assert.isOk(await wvT.waitFor(() => !shown() || null, 1000), "moved off: gone");
        });
    });

    it("a group's collection link: the group's name and icon on top", async function () {
        const edoc = await openEditor();
        const aG = linkIn(edoc, hrefGroup());
        assert.isTrue(wv._wvLkHoverCardShow(aG, N), "the card");
        const cd = shown();
        assert.deepEqual(names(cd), [G.name, NEEDLE + " group shelf"], "the group, then its collection");
        assert.isOk(cd.querySelector('.wv-bl-card-node[data-depth="0"] .icon.icon-css.icon-library-group'), "the group library's icon");
        assert.include(cd.querySelector(".wv-bl-card-node[data-wv-leaf]").textContent, "No items", "an empty collection says so");
        wv._wvLkHoverCardHide(aG);
    });

    // The three links with no card, and the switch off: each keeps the
    // address tooltip after the rest -- never nothing.
    /** @type {Array<{ what: string, href: () => string }>} */
    const NO_CARD = [{ what: "a collection gone", href: () => hrefGone() }, { what: "a saved search", href: () => hrefSearch() }, { what: "a library", href: () => hrefLibrary },
        { what: "a collection in the trash", href: () => hrefBinned() }, { what: "a collection under a parent in the trash", href: () => hrefBinnedChild() }];
    for (const { what, href } of NO_CARD) {
        it("no card for " + what + ": the address tooltip after the rest, as before the card", async function () {
            const edoc = await openEditor();
            const n = linkIn(edoc, href());
            assert.isFalse(wv._wvLkHoverCardShow(n, N), "no card from the node");
            await withTooltipSpy(async (calls) => {
                move(edoc, n);
                assert.isOk(await wvT.waitFor(() => calls.length || null, 3000), "the tooltip opened");
                assert.include(calls, href(), "with the address");
                assert.isNull(shown(), "and no card");
                move(edoc, edoc.querySelector("h1") || edoc.body);
            });
        });
    }

    it("the Item Links switch off: no card on the collection link, its address tooltip instead; on again, the card", async function () {
        const edoc = await openEditor();
        const aC = linkIn(edoc, hrefColl());
        wv._getEnableLinks = () => false;   // own property over the prototype getter
        try {
            assert.isFalse(wv._wvLkHoverHasCard(aC, N), "no card while off");
            assert.isFalse(wv._wvLkHoverCardShow(aC, N), "refused from the node");
            await withTooltipSpy(async (calls) => {
                move(edoc, aC);
                assert.isOk(await wvT.waitFor(() => calls.length || null, 3000), "the tooltip opened");
                assert.include(calls, hrefColl(), "with the address");
                assert.isNull(shown(), "no card");
                move(edoc, edoc.querySelector("h1") || edoc.body);
            });
        }
        finally { delete wv._getEnableLinks; }
        assert.isTrue(wv._wvLkHoverCardShow(aC, N), "switched back on: the card");
        wv._wvLkHoverCardHide(aC);
    });

    /** The comment of annotation `key` drawn by Annotation Markdown, which leaves no preview to Weavero: each address in `hrefs` is a link one can
     *  see, in Weavero's colour, and one press opens it once, through Weavero. No hover card there yet (2026-12-31). */
    const drawnByAM = async (reader, key, hrefs) => {
        const iw = reader._iframeWindow, link = (h) => [...iw.document.querySelectorAll('[data-sidebar-annotation-id="' + key + '"] .annotation-markdown-rendered a.wv-link-zotero')].find((a) => a.getAttribute("href") === h) || null;
        const opened = [], was = wv.handleZoteroURI;
        wv.handleZoteroURI = (u) => { opened.push(String(u)); return Promise.resolve(); };
        try {
            for (const h of hrefs) {
                const a = await wvT.waitFor(() => link(h), 10000, 100);
                assert.isOk(a, "a link drawn by Annotation Markdown: " + h);
                a.scrollIntoView({ block: "nearest" });
                const r = a.getClientRects()[0];
                assert.isTrue(!!r && r.width > 5 && r.height > 5, "one can see it: " + h);
                assert.notInclude(wvT.lib().wvListenKeys(a).map((k) => k.key), "lkcard:enter", "no hover card on it: " + h);
                opened.length = 0;
                wvT.realClick(iw, { getBoundingClientRect: () => r });   // its first line: a long address takes two
                assert.isOk(await wvT.waitFor(() => opened.length || null, 5000, 50), "a press opens it: " + h);
                // fixed-wait: longer than the 600 ms in which a second opening would come from the press's own click.
                await wvT.sleep(900);
                assert.deepEqual(opened, [h], "once");
            }
        }
        finally { wv.handleZoteroURI = was; wvT.pointerAway(iw); }
    };

    it("the reader sidebar: the collection link in a comment gets its card; a gone one and a search keep their address tooltip", async function () {
        const reader = await wvT.openReaderTab(A.id);
        try {
            try { reader._internalReader.toggleSidebar(true); } catch (e) {}
            const idoc = reader._iframeWindow.document;
            const spans = await wvT.waitFor(() => {
                try { wv._processReaderSidebar(idoc); } catch (e) {}
                const c = '[data-sidebar-annotation-id="' + X.key + '"] ', s = [...idoc.querySelectorAll(c + ".wv-md-preview .wv-url-span.wv-link-zotero")];
                if (s.length >= 4) return s;
                const am = [...idoc.querySelectorAll(c + ".annotation-markdown-rendered a.wv-link-zotero")];
                return am.length >= 4 ? am : null;
            }, 30000, 500);
            assert.isOk(spans, "X's comment drawn with its four zotero links");
            if (spans[0].closest(".annotation-markdown-rendered")) { await drawnByAM(reader, X.key, [hrefColl(), hrefGone(), hrefSearch(), hrefBinned()]); assert.isNull(shown(), "no card"); return; }
            const by = (h) => spans.find((s) => s.getAttribute("data-href") === h);
            const sC = by(hrefColl()), sX = by(hrefGone()), sS = by(hrefSearch()), sT = by(hrefBinned());
            assert.isOk(sC && sX && sS && sT, "each by its address");
            const keys = wvT.lib().wvListenKeys(sC).map((k) => k.key);
            assert.include(keys, "lkcard:enter", "the rows' hover on it");
            assert.include(keys, "lktip:enter", "and the tooltip's set-aside");
            assert.isTrue(wv._wvLkHoverCardShow(sC, X, sC.closest(".wv-md-preview")), "the card");
            assert.include(names(shown()), NEEDLE + " RainDrone", "the collection's");
            wv._wvLkHoverCardHide(sC);
            for (const s of [sX, sS, sT]) {
                assert.isFalse(wv._wvLkHoverCardShow(s, X, s.closest(".wv-md-preview")), "no card: " + s.getAttribute("data-href"));
                assert.strictEqual(s.getAttribute("title"), s.getAttribute("data-href"), "its address tooltip kept");
            }
            assert.isNull(shown());
            // The pointer on each: the reader's browser shows a span's `title`
            // (reader.js `tooltip="html-tooltip"`), so a span with a card sets
            // it aside, never doubled with the card, and gets it back on
            // leaving; one with no card keeps it (review of 2026-12-04).
            const iw = idoc.defaultView;
            const fireOn = (s, type) => s.dispatchEvent(new iw.MouseEvent(type, Cu.cloneInto({ bubbles: false, cancelable: false }, iw)));
            for (const s of [sC, sX, sS, sT]) fireOn(s, "mouseenter");
            try {
                assert.isFalse(sC.hasAttribute("title"), "the collection's link: no address tooltip over its card");
                for (const s of [sX, sS, sT]) assert.strictEqual(s.getAttribute("title"), s.getAttribute("data-href"), "no card, the tooltip stays: " + s.getAttribute("data-href"));
            }
            finally { for (const s of [sC, sX, sS, sT]) fireOn(s, "mouseleave"); }
            assert.strictEqual(sC.getAttribute("title"), hrefColl(), "given back on leaving");
            assert.isNull(shown());
        }
        finally { wvT.closeReaderTab(reader); }
    });

    it("the items list: the collection link in a comment cell gets its card, no tooltip; a gone one and a search keep their address tooltip", async function () {
        const tree = doc.getElementById("item-tree-main") || doc.getElementById("item-tree-main-default");
        assert.isOk(tree, "the items tree");
        await ZP.selectItems([X.id]);
        const cell = await wvT.waitFor(() => {
            try { wv._markCellLinks(doc); } catch (e) {}
            for (const row of tree.querySelectorAll(".annotation-row")) {
                const it = wv._getItemFromTreeRow(row);
                if (!it || it.id !== X.id) continue;
                const c = row.querySelector(".cell.annotation-comment");
                return c && c.querySelectorAll(".wv-url-span.wv-link-zotero").length >= 4 ? c : null;
            }
            return null;
        }, 30000, 300);
        assert.isOk(cell, "X's row, its comment drawn with its four zotero links");
        const by = (h) => [...cell.querySelectorAll(".wv-url-span.wv-link-zotero")].find((s) => s.getAttribute("data-href") === h);
        const sC = by(hrefColl()), sX = by(hrefGone()), sS = by(hrefSearch()), sT = by(hrefBinned());
        assert.isOk(sC && sX && sS && sT, "each by its address");
        assert.isTrue(wv._wvTreeLkCardHas(sC), "the collection's has a card");
        assert.isTrue(wv._wvTreeLkCardShow(sC), "shown from the row");
        assert.include(names(shown()), NEEDLE + " RainDrone");
        wv._wvLkHoverCardHide(sC);
        for (const s of [sX, sS, sT]) assert.isFalse(wv._wvTreeLkCardHas(s), "no card: " + s.getAttribute("data-href"));
        // The tooltips, after the tree's own mouseover and Weavero's restore.
        for (const s of [sC, sX, sS, sT]) s.dispatchEvent(new win.MouseEvent("mouseover", { bubbles: true }));
        // The restore runs on a 0-ms window timer after Zotero's own mouseover (pane.ts "urlTitle:mouseover"):
        // Zotero sets `title` to the text of a clipped cell and removes it otherwise, synchronously; Weavero's
        // timer then takes it off the card's link and puts the address back on the others. Wait for the four
        // states, as the assertions below read them: a fixed 150 ms was not always enough (round 4 of the
        // copyas merge rehearsal, 2026-12-08: red at line 340 or 341 on copyas and on loadfx alone, 35/1 each).
        const titles = () => [sC, sX, sS, sT].map((s) => s.getAttribute("title"));
        const settled = await wvT.waitFor(() => !sC.hasAttribute("title") && sX.getAttribute("title") === hrefGone()
            && sS.getAttribute("title") === hrefSearch() && sT.getAttribute("title") === hrefBinned(), 5000, 25);
        if (!settled) Zotero.debug("[wv-test] link-card-collection: the titles never settled: " + JSON.stringify(titles()));
        assert.isFalse(sC.hasAttribute("title"), "no tooltip on the collection link: the card says more");
        assert.strictEqual(sX.getAttribute("title"), hrefGone(), "the gone collection's address tooltip");
        assert.strictEqual(sS.getAttribute("title"), hrefSearch(), "the saved search's address tooltip");
        assert.strictEqual(sT.getAttribute("title"), hrefBinned(), "the trashed collection's address tooltip");
    });
});
