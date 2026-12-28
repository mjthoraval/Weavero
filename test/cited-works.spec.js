/* global describe, it, before, after, assert, Zotero, Components, Services, PathUtils, IOUtils, wvT */

// Cited by, whose citation is whose (citedworks142): a book and its chapter that carries the
// book's DOI, and a DOI pasted on another paper, are works of their own -- as citing papers (a
// row each) and as cited ones (each its own citers). Invented items, the real matcher.
describe("Cited by: works that share a DOI by mistake or by their book", function () {
    this.timeout(120000);
    let wv, L, win, user, was = null, doc;
    const made = [], ATT = 1700000000;
    const sec = () => /** @type {any} */ (win.document.querySelector('#zotero-item-details item-pane-custom-section[data-pane$="weavero-citedby"]'));
    const title = (id) => String((/** @type {any} */ (Zotero.Items.get(id))).getField("title"));
    /** What the section shows of `item`: its header, and each row's paper with the papers folded in it. */
    async function shown(item, rows) {
        await win.ZoteroPane.selectItem(item.id);
        wv._wvCbSecRefreshAll();
        const list = () => { const s = sec(); return s && !s.hidden && s.item && s.item.id === item.id ? [...s.querySelectorAll(".wv-cb-row")] : []; };
        // Settled: the rows awaited under a header that counts them (it comes after them), or what there is after five seconds.
        const head = () => { const s = sec(), h = s && s.querySelector("collapsible-section > .head .title"); return h ? h.textContent.trim() : ""; };
        await wvT.waitFor(() => list().length === rows && parseInt(head(), 10) === rows, 5000, 50);
        return { head: head(),
            rows: list().map((r) => [r.getAttribute("data-wv-cb-item")].concat((r.getAttribute("data-wv-cb-copies") || "").split(",").filter(Boolean)).map((id) => title(Number(id))).sort().join(" + ")).sort() };
    }
    // The four sections are what this file checks: they are not the default (one section, Connections, is).
    let fourBack = null;
    before(async function () { this.timeout(30000); fourBack = await wvT.fourSections(); });
    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        L = wvT.lib();
        for (const m of ["_wvCbLoad", "_wvCbFlush", "_wvCbSecRefreshAll", "_wvLfCitesOf"]) wvT.method(m);
        win = Zotero.getMainWindow();
        user = Zotero.Libraries.userLibraryID;
        const T = {
            cited: ["journalArticle", "Pebbles rolling down a wet slope", "Quimby", "2001", ""],
            book: ["book", "Handbook of invented drops", "Orme", "2014", "10.5555/cw.book"],
            chapter: ["bookSection", "Rims and their fingers", "Orme", "2014", "10.5555/cw.book"],
            right: ["journalArticle", "Frost on a copper window", "Tansley", "2010", "10.5555/cw.frost"],
            wrong: ["journalArticle", "Marbles sinking through honey", "Tansley", "2012", "10.5555/cw.frost"],
            k1: ["journalArticle", "A reader of the chapter", "Una", "2020", ""],
            k2: ["journalArticle", "A reader of the book", "Vane", "2020", ""],
            k3: ["journalArticle", "A reader of the marbles", "Wick", "2020", ""],
            k4: ["journalArticle", "A reader of the frost", "Yarrow", "2020", ""],
        };
        doc = {};
        await Zotero.DB.executeTransaction(async () => {
            for (const [k, [type, t, name, date, doi]] of Object.entries(T)) {
                const x = new Zotero.Item(/** @type {any} */ (type));
                x.libraryID = user;
                x.setField("title", t);
                x.setField("date", date);
                if (doi) { if (Zotero.ItemFields.isValidForType(Zotero.ItemFields.getID("DOI"), x.itemTypeID)) x.setField("DOI", doi); else x.setField("extra", "DOI: " + doi); }
                x.setCreators([{ creatorType: "author", lastName: name, firstName: "A." }]);
                await x.save();
                doc[k] = x;
                made.push(x);
            }
        });
        await wv._wvRefsIndexEnsure();
        await wv._wvCbLoad();
        await wv._wvRefsFlush();
        const rix = L.wvRefIndexNew(), ix = L.wvCbIndexNew();
        for (const [k, [type, t, name, date, doi]] of Object.entries(T)) L.wvRefIndexPut(rix, { id: doc[k].id, lib: user, itemType: type, title: t, first: name, date, DOI: doi, pdf: true });
        /** `k`'s PDF, its reference list matched by the matcher itself. */
        const cites = (n, k, ...entries) => L.wvCbPut(ix, ATT + n, { s: "ft:1:1", src: "ft", p: doc[k].id, l: user, g: 1,
            c: entries.map((e, i) => { const m = L.wvRefMatch(rix, e, { ids: [doc[k].id], dois: [], cts: [] }); assert.isOk(m && m.ids.length, "matched: " + e); return [i].concat(m.ids); }) });
        const X = "Quimby, A. (2001). Pebbles rolling down a wet slope. Journal of Nowhere 3, 11-19.";
        cites(0, "book", X); cites(1, "chapter", X); cites(2, "right", X); cites(3, "wrong", X);
        cites(4, "k1", "Orme, A. (2014). Rims and their fingers. In Handbook of invented drops, Nowhere Press. doi:10.5555/cw.book");
        cites(5, "k2", "Orme, A. (2014). Handbook of invented drops. Nowhere Press. doi:10.5555/cw.book");
        cites(6, "k3", "Tansley, A. (2012). Marbles sinking through honey. Journal of Nowhere 9, 1-8.");
        cites(7, "k4", "Tansley, A. (2010). Frost on a copper window. Journal of Nowhere 7, 5-9. doi:10.5555/cw.frost");
        // The index swapped for the invented one, its writes held off meanwhile (cited-by.spec.js seed).
        await wv._wvCbFlush();
        try { L.wvClearTimeout(wv._wvCbFlushT); L.wvClearTimeout(wv._wvCbPassT); } catch (e) {}
        wv._wvCbFlushT = wv._wvCbPassT = null;
        wv._wvCbFlush = async () => {};
        was = { ix: wv._wvCbIx, rix: wv._wvRefsIx };
        wv._wvCbIx = ix; wv._wvRefsIx = rix; wv._wvCbWorksCache = null;
    });
    after(async function () {
        if (was) { wv._wvCbIx = was.ix; wv._wvRefsIx = was.rix; wv._wvCbWorksCache = null; delete wv._wvCbFlush; await wv._wvCbFlush(); }
        for (const x of made) { try { await wvT.erase(x); } catch (e) {} }
    });
    after(async function () { this.timeout(30000); if (fourBack) await fourBack(); });

    it("citing: a book, its chapter, and two papers under one DOI are four rows, and the header counts four", async () => {
        assert.deepEqual(await shown(doc.cited, 4), { head: "4 Citing Papers",
            rows: ["Frost on a copper window", "Handbook of invented drops", "Marbles sinking through honey", "Rims and their fingers"] });
    });
    it("cited: the chapter's list holds the paper that cites the chapter, the book's the one that cites the book", async () => {
        assert.deepEqual({ chapter: await shown(doc.chapter, 1), book: await shown(doc.book, 1) },
            { chapter: { head: "1 Citing Paper", rows: ["A reader of the chapter"] }, book: { head: "1 Citing Paper", rows: ["A reader of the book"] } });
    });
    it("cited: a paper keeps its own citers when another carries its DOI by mistake", async () => {
        assert.deepEqual({ right: await shown(doc.right, 1), wrong: await shown(doc.wrong, 1) },
            { right: { head: "1 Citing Paper", rows: ["A reader of the frost"] }, wrong: { head: "1 Citing Paper", rows: ["A reader of the marbles"] } });
    });
    it("a list sorted by how often a paper is cited counts the same citers", () => {
        assert.deepEqual(["book", "chapter", "right", "wrong"].map((k) => wv._wvLfCitesOf(doc[k].id)), [1, 1, 1, 1]);
    });
});
