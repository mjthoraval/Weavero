/* global describe, it, before, after, afterEach, assert, Zotero, Services, IOUtils, PathUtils, wvT */

// A letter typed in the items list finds the same row as Zotero finds, without building
// every row whole (src/lib/row-text.ts, WV-TEMP-LETTER). Contracts:
//  - for the five columns, on every row of a list, the text and its kind are Zotero's own:
//    accents, capitals, empty titles, HTML, notes and files as rows, years before 1000, a
//    collapsed and an open parent, the trash with a collection in it, a feed;
//  - typed letters go to the row Zotero goes to: a second letter, the same letter again,
//    past the end and round, nothing found, Backspace (which Zotero's list does not know);
//  - another column, and a row Zotero has built, are Zotero's alone;
//  - it stands down for another function in Zotero's place, and comes off completely;
//  - each main window has its own.
// Tripwire for a new Zotero: the first test fails when Zotero's functions changed.

describe("Weavero — a typed letter finds Zotero's row, without building every row", function () {
    this.timeout(180000);
    const FIELDS = ["title", "firstCreator", "date", "year", "publicationTitle"];
    const ID = "typed-letter";
    let wv, win, ZP, coll, trashed, feed, dir, parent, putSortBack;
    const items = [];
    const iv = () => ZP.itemsView;
    const count = (v) => v.rowCount;
    const layered = (v) => wvT.lib().wvWrapLayers(v, "getCellText").some((l) => l.layer === "typedLetter");

    async function add(type, fields, more) {
        const it = /** @type {any} */ (new Zotero.Item(type));
        it.libraryID = Zotero.Libraries.userLibraryID;   // asked for as soon as a parent is
        for (const k of Object.keys(fields)) it.setField(k, fields[k]);
        if (more) more(it);
        if (!it.parentID) it.setCollections([coll.id]);
        await it.saveTx({ skipSelect: true });
        items.push(it);
        return it;
    }

    /** Every row, every column: ours on an empty cache, then what Zotero's whole row holds. */
    function same(v, least) {
        const n = count(v), wrong = [];
        assert.isAtLeast(n, least, "fixture: the rows");
        assert.isTrue(layered(v), "the layer is on this list");
        let own = 0;
        for (let i = 0; i < n; i++) {
            for (const f of FIELDS) {
                v._rowCache = {};
                const mine = v.getCellText(i, f);
                if (!Object.keys(v._rowCache).length) own++;
                v._rowCache = {};
                const its = v._getRowData(i)[f];
                if (mine !== its) wrong.push([i, f, String(mine), typeof mine, String(its), typeof its]);
            }
        }
        assert.deepEqual(wrong, [], "the texts that differ from Zotero's");
        return own;
    }

    /** The rows a run of letters goes to, from row `from`; a space in `runs` starts a new word. */
    function walk(v, from, runs, field) {
        const t = v.tree, out = [];
        if (field) v.getSortField = () => field;
        try {
            for (const word of runs) {
                v._rowCache = {};
                v.selection.select(from);
                t._typingString = "";
                for (const c of word) { t._handleTyping(c); out.push(word + ":" + c + ">" + v.selection.focused); }
            }
        }
        finally { t._typingString = ""; if (field) delete v.getSortField; }
        return out;
    }

    /** The same without Weavero's layer. */
    function without(fn) {
        wv._wvUnwireMainEntry(win, ID);
        try { assert.isFalse(layered(iv()), "the layer is off"); return fn(); }
        finally { wv._wvWireMainEntry(win, ID); }
    }

    const FEED = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:dc="http://purl.org/dc/elements/1.1/"><channel><title>wv-letter feed</title>
<link>https://wv-letter.invalid/</link><description>d</description>`
        + ["Éclair of a drop", "Wave", "zebra"].map((t, i) => `<item><title>${t}</title><link>https://wv-letter.invalid/${i}</link>
<dc:creator>Ann Wv${i}</dc:creator><pubDate>Tue, 0${i + 1} Jun 2025 09:39:21 GMT</pubDate><guid>https://wv-letter.invalid/${i}</guid></item>`).join("")
        + "</channel></rss>";

    before(async function () {
        wv = wvT.plugin();
        for (const m of ["_wvUnwireMainEntry", "_wvWireMainEntry", "_wvMainWireOwned"]) wvT.method(m);
        win = Zotero.getMainWindow();
        ZP = win.ZoteroPane;
        win.Zotero_Tabs.select("zotero-pane");
        coll = new Zotero.Collection();
        coll.name = "wv-letter " + Date.now();
        await coll.saveTx();
        const who = (last) => (it) => it.setCreators([{ firstName: "A", lastName: last, creatorType: "author" }]);
        await add("journalArticle", { title: "Éclair", date: "1987-05-12", publicationTitle: "Zeitschrift für Physik" }, who("Ångström"));
        await add("journalArticle", { title: "éclair again", date: "12 May 1987", publicationTitle: "annals" }, who("de Gennes"));
        await add("journalArticle", { title: "ECLIPSE", date: "987", publicationTitle: "Écoulement" }, who("Worthington"));
        await add("journalArticle", { title: "<i>Escherichia</i> coli", date: "in press" }, who("Émile"));
        await add("journalArticle", { title: "", date: "May 2020" }, who("Zu"));
        await add("journalArticle", {});
        await add("letter", { date: "1756" }, who("Leidenfrost"));
        await add("book", { title: "“Quoted” waves", date: "0044" }, (it) => it.setCreators([{ lastName: "The Whole Group", fieldMode: 1, creatorType: "author" }]));
        await add("book", { title: "waves", date: "2001/2002" }, who("wu"));
        await add("book", { title: "Weber number" }, who("Wu"));
        await add("book", { title: "Übergang" });
        await add("book", { title: "ß and other signs" });
        await add("book", { title: "液滴" }, who("王"));
        await add("book", { title: " leading space" });
        await add("note", {}, (it) => it.setNote("<p>Water note &amp; more</p>"));
        await add("note", {}, (it) => it.setNote(""));
        const linked = /** @type {any} */ (await Zotero.Attachments.linkFromURL({ url: "https://wv-letter.invalid/x", title: "web link row", collections: [coll.id], contentType: "text/html" }));
        items.push(linked);
        parent = await add("book", { title: "parent of two", date: "1999" }, who("Parent"));
        await add("note", {}, (it) => { it.parentID = parent.id; it.setNote("<p>xylem child</p>"); });
        await add("note", {}, (it) => { it.parentID = parent.id; it.setNote("<p>Yield child</p>"); });
        for (let i = 0; i < 30; i++) await add("book", { title: "filler " + String(i).padStart(2, "0"), date: String(1990 + i) }, who("Filler" + i));
        await ZP.collectionsView.selectByID("C" + coll.id);
        await wvT.waitFor(() => (iv().getRowIndexByID(parent.id) !== false && count(iv()) >= 48 ? true : null), 15000);
        putSortBack = await wvT.pinTitleSort(iv());
    });

    afterEach(function () {
        try { delete iv()._getRowData; delete iv().getSortField; } catch (e) {}
        wv._wvWireMainEntry(win, ID);
    });

    after(async function () {
        try { await ZP.collectionsView.selectByID("C" + coll.id); await iv().waitForLoad(); if (putSortBack) await putSortBack(); } catch (e) {}
        try { await ZP.collectionsView.selectLibrary(Zotero.Libraries.userLibraryID); } catch (e) {}
        try { if (feed) await feed.eraseTx(); } catch (e) {}
        try { if (dir) await IOUtils.remove(dir, { recursive: true }); } catch (e) {}
        await wvT.erase(...items, trashed, coll);
    });

    it("on, on this Zotero: its row functions are the ones read", function () {
        assert.isTrue(layered(iv()), "the layer is off: Zotero's getCellText or _getRowData has another text (read them, then src/lib/row-text.ts)");
        assert.isAbove(wv._wvMainWireOwned(win, ID).length, 0, "owned by its wiring entry");
    });

    it("the text of every row in the five columns is Zotero's own, the parent closed and open", async function () {
        const v = iv(), p = () => v.getRowIndexByID(parent.id);
        if (v.isContainerOpen(p())) await v.toggleOpenState(p());
        const n = count(v);
        assert.strictEqual(same(v, 48), n * FIELDS.length, "each one got without building the row");
        await v.toggleOpenState(p());
        assert.strictEqual(count(v), n + 2, "fixture: two child rows");
        assert.strictEqual(same(v, 50), (n + 2) * FIELDS.length);
        await v.toggleOpenState(p());
    });

    it("the letters go where Zotero goes, in each of the five columns", async function () {
        const runs = ["e", "é", "É", "ec", "ecl", "eclz", "w", "W", "ww", "www", "wa", "we", "web", "z", "zz", "l", "[", "“", "ü", "s", "ß", "液", "王",
            "f", "ff", "filler 2", "1", "19", "199", "2", "20", "a", "å", "x", "y", "q", " l", "<", "<i"];
        const v = iv(), last = count(v) - 1;
        const rows = [0, Math.floor(last / 2), last];
        // A word needs a text on every row it asks (Zotero calls toLowerCase on it): the errors are compared too.
        const run = (f, from, word) => { try { return walk(v, from, [word], f).join(" "); } catch (e) { return word + ": " + e; } };
        const all = () => FIELDS.flatMap((f) => rows.flatMap((from) => runs.map((word) => f + " " + from + " " + run(f, from, word))));
        const mine = all(), its = without(all);
        assert.deepEqual(mine, its);
        assert.isAbove(new Set(mine.map((x) => x.split(">").pop())).size, 10, "fixture: the letters go to many rows");
    });

    it("real keys: a second letter, Backspace, the same letter again", async function () {
        const keys = async () => {
            const v = iv(), out = [];
            v.selection.select(0);
            v._rowCache = {};
            v.tree._typingString = "";
            v.focus();   // after a timer of its own (virtualized-table.js)
            const there = () => Services.focus.activeWindow === win && v.tree._topDiv.contains(win.document.activeElement);
            assert.isOk(await wvT.waitFor(() => there() || (win.focus(), v.focus(), null), 10000, 50), "fixture: the focus in the list");
            for (const k of ["w", "e", ...(Zotero.isMac ? [] : ["Backspace"]), "b"]) { wvT.realKey(win, k); out.push(v.selection.focused, v.tree._typingString); }   // macOS: Backspace deletes
            v.tree._typingString = "";
            for (const k of ["f", "f", "f"]) { wvT.realKey(win, k); out.push(v.selection.focused); }
            v.tree._typingString = "";
            return out;
        };
        const mine = await keys();
        wv._wvUnwireMainEntry(win, ID);
        const its = await keys();
        wv._wvWireMainEntry(win, ID);
        assert.deepEqual(mine, its);
        assert.include(mine, "web", "fixture: the keys reached the list, Backspace took nothing away");
    });

    it("another column and a row Zotero has built are Zotero's alone", function () {
        const v = iv();
        v._rowCache = {};
        const added = v.getCellText(0, "dateAdded");
        assert.lengthOf(Object.keys(v._rowCache), 1, "Zotero built the row");
        assert.strictEqual(added, v._getRowData(0).dateAdded);
        v._rowCache[v.getRow(0).id].title = "as built";
        assert.strictEqual(v.getCellText(0, "title"), "as built");
        v._rowCache = {};
    });

    it("quicker than the whole rows", function () {
        const v = iv(), n = count(v);
        const time = () => {
            const t = win.performance.now();
            for (let k = 0; k < 40; k++) { v._rowCache = {}; for (let i = 0; i < n; i++) v.getCellText(i, "title"); }
            return win.performance.now() - t;
        };
        time();
        const mine = time(), its = without(time);
        Zotero.debug("[wv-test] typed letter: " + (40 * n) + " rows, " + mine.toFixed(1) + " ms, Zotero " + its.toFixed(1) + " ms");
        assert.isBelow(mine, its / 2, "ms for " + (40 * n) + " rows, against Zotero's");
    });

    it("stands down for a function put in the place of Zotero's", function () {
        const v = iv();
        v._getRowData = () => ({ title: "another plugin's" });
        assert.strictEqual(v.getCellText(0, "title"), "another plugin's");
        delete v._getRowData;
        for (const member of ["_getRowData", "getCellText"]) {
            let C = Object.getPrototypeOf(v);
            while (!Object.prototype.hasOwnProperty.call(C, member)) C = Object.getPrototypeOf(C);
            const was = Object.getOwnPropertyDescriptor(C, member);
            try {
                C[member] = member === "getCellText" ? () => "replaced" : () => ({ title: "replaced" });
                assert.strictEqual(v.getCellText(0, "title"), "replaced", member + ", replaced while the layer is on");
                wv._wvUnwireMainEntry(win, ID);
                wv._wvWireMainEntry(win, ID);
                assert.isFalse(layered(v), member + ": nothing installed over another shape");
            }
            finally { Object.defineProperty(C, member, /** @type {any} */ (was)); }
            wv._wvWireMainEntry(win, ID);
            assert.isTrue(layered(v), "back once Zotero's own is");
        }
        // Put later on the class nearest to the list, which has no getCellText of its own.
        const near = Object.getPrototypeOf(v);
        assert.isFalse(Object.prototype.hasOwnProperty.call(near, "getCellText"), "fixture: getCellText comes from a class further out");
        try {
            near.getCellText = () => "nearer";
            v._rowCache = {};
            assert.strictEqual(v.getCellText(0, "title"), "nearer", "another plugin's, put there while the layer is on");
        }
        finally { delete near.getCellText; }
    });

    it("taken away: the list has Zotero's own function again", function () {
        without(() => {
            assert.isFalse(Object.prototype.hasOwnProperty.call(iv(), "getCellText"), "nothing left on the list");
            assert.lengthOf(wv._wvMainWireOwned(win, ID), 0);
        });
        assert.isTrue(layered(iv()));
    });

    it("a second main window has its own, and the same answers", async function () {
        const w = await wvT.openMainWindow();
        assert.isOk(w, "a second window");
        try {
            await w.ZoteroPane.collectionsView.selectCollection(coll.id);
            const v = () => w.ZoteroPane.itemsView;
            assert.isOk(await wvT.waitFor(() => (count(v()) >= 48 && v().getRowIndexByID(parent.id) !== false && layered(v()) ? true : null), 15000), "listed there, layer on");
            assert.strictEqual(same(v(), 48), count(v()) * FIELDS.length);
        }
        finally { await wvT.closeMainWindowsBut([win]); await wvT.closedMainWindowsGone(); }
        assert.isTrue(layered(iv()), "the first window keeps its own");
    });

    it("the trash, with a collection in it", async function () {
        trashed = /** @type {any} */ (new Zotero.Collection());
        trashed.name = "wv-letter Trashed collection";
        trashed.deleted = true;
        await trashed.saveTx();
        for (const it of items.slice(0, 4)) { it.deleted = true; await it.saveTx(); }
        try {
            await ZP.collectionsView.selectByID("T" + Zotero.Libraries.userLibraryID);
            const v = iv();
            const isColl = (i) => v.getRow(i).ref instanceof Zotero.Collection;
            const rows = () => Array.from({ length: count(v) }, (_x, i) => i);
            assert.isOk(await wvT.waitFor(() => (count(v) >= 5 && rows().some(isColl) ? true : null), 15000), "items and a collection in the trash");
            assert.strictEqual(same(v, 5), rows().filter((i) => v.getRow(i).ref instanceof Zotero.Item).length * FIELDS.length, "a collection's row is left to Zotero");
        }
        finally {
            for (const it of items.slice(0, 4)) { it.deleted = false; await it.saveTx(); }
            await ZP.collectionsView.selectByID("C" + coll.id);
            await iv().waitForLoad();
        }
    });

    it("a feed", async function () {
        dir = PathUtils.join(PathUtils.tempDir, "wv-letter-" + Date.now());
        await IOUtils.makeDirectory(dir);
        const path = PathUtils.join(dir, "feed.xml");
        await IOUtils.writeUTF8(path, FEED);
        feed = /** @type {any} */ (new Zotero.Feed());
        feed.name = "wv-letter feed";
        feed.url = "https://wv-letter.invalid/" + Zotero.Utilities.randomString();
        feed.refreshInterval = 24 * 60; feed.cleanupReadAfter = 60; feed.cleanupUnreadAfter = 90;
        await feed.saveTx();
        feed._feedUrl = PathUtils.toFileURI(path);   // the url setter takes http(s) only (feed.js _set)
        await feed.updateFeed();
        await ZP.collectionsView.selectLibrary(feed.libraryID);
        const v = iv();
        const feedRow = (i) => v.getRow(i).ref.isFeedItem;
        assert.isOk(await wvT.waitFor(() => (count(v) >= 3 && feedRow(count(v) - 1) ? true : null), 15000), "the feed's papers are listed");
        assert.isAtLeast(same(v, 3), 3 * FIELDS.length);
        const go = () => walk(v, 0, ["w", "z", "é", "e", "zz"]);
        assert.deepEqual(go(), without(go));
    });
});
