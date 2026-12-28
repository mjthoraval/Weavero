/* global describe, it, before, after, assert, Zotero, wvT */
// refslearn147 (2026-12-26): a reference to a chapter that is in no library, matched to the BOOK it is
// in. The mark stays, and says it is the book: the mark's and the row's tooltips and the card; the
// chapter itself can be added. In the book's Citing Papers the paper stays and says it cites a chapter.
// Invented titles and authors; an index of our own is swapped in, no pass runs.
describe("Weavero — references: the book a cited chapter is in", function () {
    this.timeout(120000);
    let wv, win, doc, L, book, citing, att, was, body;
    const made = [], built = [];
    const plain = (s) => String(s || "").replace(/[\u2068\u2069]/g, "");
    const said = (id) => plain(L.wvStr(id, null, null));
    const CH = "Zed, Q. (2008). Wetting of felted wool under slow rain. In: Quill, A. (Ed.), Handbook of Invented Droplet Dynamics, pp. 41-60. Invented Press.";
    const BK = "Quill, A. (Ed.) (2008). Handbook of Invented Droplet Dynamics. Invented Press.";
    async function item(type, title, last, date) {
        const it = new Zotero.Item(type);
        it.libraryID = Zotero.Libraries.userLibraryID;
        it.setField("title", title); it.setField("date", date);
        it.setCreators([{ creatorType: type === "book" ? "editor" : "author", lastName: last, firstName: "A." }]);
        await it.saveTx(); made.unshift(it);
        return it;
    }
    const entryOf = (text) => ({ text, label: null, rects: [] });
    const ctx = () => ({ wvLib: true, itemID: att.id, _window: win, tabID: null, type: "pdf" });
    function host() {
        const box = doc.createElementNS("http://www.w3.org/1999/xhtml", "div");
        box.setAttribute("style", "position:fixed;left:0;top:0;width:380px;z-index:9999");
        doc.documentElement.appendChild(box); built.push(box);
        return box;
    }
    async function closeMenu() {
        const m = doc.getElementById("wv-refs-menu");
        if (m) { try { m.hidePopup(); } catch (e) {} await wvT.waitFor(() => !doc.getElementById("wv-refs-menu"), 3000, 20); }
    }
    const openMenu = async () => {
        const m = await wvT.waitFor(() => { const p = doc.getElementById("wv-refs-menu"); return p && p.state === "open" ? p : null; }, 5000, 20);
        assert.ok(m, "the menu on screen");
        return m;
    };
    const notes = (m) => Array.from(m.querySelectorAll(".wv-refs-card-note")).map((e) => plain(e.textContent));

    before(async function () {
        wv = wvT.plugin(); L = wvT.lib(); win = Zotero.getMainWindow(); doc = win.document;
        for (const m of ["_wvRefsMatchText", "_wvRefsSecBuild", "_wvCbChapterRow", "_wvCbSecRow"]) wvT.method(m);
        book = await item("book", "Handbook of Invented Droplet Dynamics", "Quill", "2008");
        citing = await item("journalArticle", "Rain on invented woollen roofs", "Abel", "2015");
        att = await Zotero.Attachments.linkFromURL({ url: "https://example.org/wv-test.pdf", parentItemID: citing.id, title: "WV-TEST" });
        made.unshift(att);
        await wv._wvCbFlush();
        wv._wvCbFlush = async () => {};
        // What an earlier spec erased leaves the index before it is set aside: spent on this spec's own, it would stay in it for good.
        await wv._wvRefsFlush();
        was = { cb: wv._wvCbIx, rix: wv._wvRefsIx };
        const rix = L.wvRefIndexNew();
        L.wvRefIndexPut(rix, { id: book.id, lib: book.libraryID, title: book.getField("title"), first: "Quill", date: "2008", type: "book" });
        L.wvRefIndexPut(rix, { id: citing.id, lib: citing.libraryID, title: citing.getField("title"), first: "Abel", date: "2015", type: "journalArticle" });
        wv._wvRefsIx = rix;
    });
    after(async function () {
        await closeMenu();
        for (const b of built) b.remove();
        if (was) { wv._wvCbIx = was.cb; wv._wvRefsIx = was.rix; wv._wvCbWorksCache = null; wv._wvRefsHitCache = null; }
        delete wv._wvCbFlush;
        for (const it of made) await it.eraseTx();
    });

    it("the reference keeps the book's mark and says so: the mark's tooltip, the row's, and the card, where the chapter can be added", async function () {
        const line = said("weavero-refs-inbook"), rix = wv._wvRefsIx;
        const rows = [CH, BK].map((t, i) => ({ i, shown: true, entry: entryOf(t), hit: wv._wvRefsMatchText(rix, t, {}, book.libraryID) }));
        assert.deepEqual(rows.map((r) => [r.hit && r.hit.ids, !!(r.hit && r.hit.book)]), [[[book.id], true], [[book.id], false]]);
        body = host();
        wv._wvRefsSecInit({ body, doc, refresh() {} });
        wv._wvRefsSecBuild(body, doc, ctx(), { rows, have: 2, total: 2 });
        const els = Array.from(body.querySelectorAll(".wv-refs-sec-row"));
        assert.equal(els.length, 2);
        const tips = els.map((r) => [r, ...r.querySelectorAll("[title]")].map((e) => plain(e.getAttribute("title"))).filter((t) => t));
        assert.isAtLeast(tips[0].filter((t) => t.includes(line)).length, 2, "the row and its mark: " + JSON.stringify(tips[0]));
        assert.equal(tips[1].filter((t) => t.includes(line)).length, 0, "the book itself cited: no such line");
        for (const k of [0, 1]) {
            const want = k ? [] : [line];
            wv._wvRefsMenu(ctx(), [book.id], "none", els[k], { entry: rows[k].entry });
            const m = await openMenu();
            assert.deepEqual(notes(m), want, "the card, row " + k);
            assert.equal(m.querySelectorAll('[data-wv-am="add"]').length, k ? 0 : 1, "Add for the chapter only, row " + k);
            await closeMenu();
        }
    });

    it("the book's Citing Papers keep the paper and say it cites a chapter; one that cites the book too says nothing", async function () {
        const line = said("weavero-citedby-chapter");
        const draw = async (texts) => {
            const cb = L.wvCbIndexNew(), rec = { s: "ft:1:1", src: "ft", p: citing.id, l: citing.libraryID, g: 1, c: [] };
            rec.c = await wv._wvCbMatchAll(wv._wvRefsIx, texts, { ids: [citing.id] }, undefined, undefined, rec);
            L.wvCbPut(cb, att.id, rec);
            wv._wvCbIx = cb; wv._wvCbWorksCache = null;
            const list = host(), w = { ids: [citing.id], att: att.id, src: "ft", year: 2015, ct: "rain" };
            const row = wv._wvCbSecRow(list, w, { doc, item: book, ctx: ctx(), split: false, words: [] });
            assert.ok(row, "the paper's row");
            return { rec, row, tips: [row, ...row.querySelectorAll("[title]")].map((e) => plain(e.getAttribute("title"))).filter((t) => t.includes(line)).length };
        };
        const one = await draw([CH]);
        assert.deepEqual([one.rec.c, one.rec.b], [[[0, book.id]], [0]], "the stored record says it is a chapter's book");
        assert.isAtLeast(one.tips, 2, "the row's tooltip and its mark's");
        one.row.querySelector(".wv-refs-mark").dispatchEvent(new win.MouseEvent("click", { bubbles: true, cancelable: true, button: 0 }));
        const m = await openMenu();
        assert.deepEqual(notes(m), [line], "the card");
        await closeMenu();
        const both = await draw([CH, BK]);
        assert.deepEqual([both.rec.b, both.tips], [[0], 0]);
    });
});
