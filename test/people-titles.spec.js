/* global describe, it, before, after, assert, Zotero, wvT */

// A paper's title in the Researchers' lists as Zotero draws it (whytitle141; lib/dom.ts wvTitleInto, wvTitlePlain): the Publications
// table, the latest publications, Citing My Work, the citing papers found online. "<i>" and "<sub>" are drawn, a plain "<" stays.
// Invented papers; nothing is asked of a source.

describe("Weavero — Researchers: titles with markup are drawn, in every list of papers", function () {
    this.timeout(120000);
    const MARKED = "WV-TEST rings, <i>rims</i> and H<sub>2</sub>O splashes", DRAWN = "WV-TEST rings, rims and H2O splashes", PLAIN = "WV-TEST impact at Re < 1";
    let wv, win, doc, rec, box;

    const drawn = (el, where) => {
        assert.isOk(el, where);
        assert.include(el.textContent, DRAWN, where);
        assert.equal(el.querySelector("i").textContent, "rims", where);
        assert.equal(el.querySelector("sub").textContent, "2", where);
        assert.equal(win.getComputedStyle(el.querySelector("i")).fontStyle, "italic", where);
    };
    const kept = (el, where) => { assert.isOk(el, where); assert.include(el.textContent, PLAIN, where); assert.isNull(el.querySelector("i, sub"), where); };
    const noTags = (root, where) => {
        for (const el of [root, ...root.querySelectorAll("*")]) for (const at of ["title", "aria-label", "tooltiptext"]) assert.notMatch(el.getAttribute(at) || "", /<\/?(i|sub)>/, where + ": " + at);
    };

    before(async function () {
        wv = wvT.plugin();
        for (const m of ["_wvPeopleTabOpen", "_wvPeopleRootOf", "_wvPeoplePaneLatestRow", "_wvCitingRow", "_wvCbOnlineRow"]) wvT.method(m);
        win = Zotero.getMainWindow();
        doc = win.document;
        box = doc.createElementNS("http://www.w3.org/1999/xhtml", "div");
        doc.documentElement.appendChild(box);
        rec = await wv._wvPeopleCreate("Titlemark", "Ana");
        rec.check = false;
        await wv._wvPeopleSave([rec]);
        const works = [MARKED, PLAIN].map((title, i) => ({ id: "W8815990" + i, doi: "10.5555/wv-titles-" + i, title, year: 2025 - i, venue: "Journal of Pebbles", authors: ["Ana Titlemark"], nAuthors: 1, type: "journalArticle", cited: i }));
        await wv._wvPeopleCacheWrite(rec.id, { v: 1, date: new Date().toISOString(), raw: {}, works, worksCount: 2 });
    });

    after(async function () {
        try { wv._wvPeopleTabClose(win); } catch (e) {}
        if (box) box.remove();
        if (rec) await wv._wvPeopleRemove(rec.id);
        try { const ZT = win.Zotero_Tabs; ZT.select(ZT._tabs.find((t) => String(t.type).startsWith("library")).id); } catch (e) {}
    });

    it("the Publications table", async function () {
        wv._wvPeopleTabOpen(win, { personID: rec.id });
        const cells = await wvT.waitFor(() => { const r = wv._wvPeopleRootOf(win), c = r ? r.querySelectorAll(".wv-pp-wtable .wv-pp-wtitle") : []; return c.length === 2 ? c : null; }, 15000, 50);
        assert.isOk(cells, "the two publications");
        drawn(cells[0], "the marked title");
        kept(cells[1], "the plain one");
        noTags(cells[0].closest(".row"), "its row");
    });

    it("the latest publications", function () {
        for (const title of [MARKED, PLAIN]) wv._wvPeoplePaneLatestRow(win, box, { title, year: 2025, ids: [], r: { kind: "web", url: "", ids: [], w: { id: "W1", title, authors: [], nAuthors: 0 } }, workId: "", item: null, w: null });
        const t = box.querySelectorAll(".wv-pp-wktitle");
        drawn(t[0], "marked");
        kept(t[1], "plain");
        box.textContent = "";
    });

    it("Citing My Work, its name for a screen reader without tags", function () {
        for (const title of [MARKED, PLAIN]) wv._wvCitingRow(win, box, { key: "k" + title.length, title, authors: "Titlemark", venue: "", date: "2025", first: "", type: "journalArticle", isNew: false, self: false, c: { ids: [], cites: [], att: 0 } });
        const t = box.querySelectorAll(".wv-ct-title");
        drawn(t[0], "marked");
        kept(t[1], "plain");
        assert.equal(t[0].closest(".wv-ct-row").getAttribute("aria-label"), DRAWN);
        noTags(box, "the rows");
        box.textContent = "";
    });

    it("a citing paper found online, a searched word marked inside the drawn title", function () {
        const W = (title) => ({ id: "W2", doi: "10.5555/wv-titles-9", title, authors: ["Ana Titlemark"], year: "2025", pub: "Journal of Pebbles" });
        for (const title of [MARKED, PLAIN]) wv._wvCbOnlineRow(box, W(title), { doc, ctx: null, words: ["rims"] }, null);
        const t = box.querySelectorAll(".wv-cb-text");
        drawn(t[0], "marked");
        assert.equal(t[0].querySelector("i mark").textContent, "rims");
        kept(t[1], "plain");
        noTags(box, "the rows");
        box.textContent = "";
    });
});
