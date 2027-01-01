/* global describe, it, before, beforeEach, after, assert, Zotero, PathUtils, IOUtils, wvT */

// The papers of the Library Overview tab (src/modules/libover-papers.ts) as its filters leave them: the table's rows, order and columns, its
// narrow form, what is selected; the item types and To Complete (libover-kinds.ts), With PDF and No PDF (libover-legend.ts), the search.
//
// The fixture, invented: a collection of 5 papers without a PDF: three articles, a book, a thesis.
describe("Weavero — the papers and the filters of the Library Overview", function () {
    this.timeout(120000);
    let wv, win, coll, items = [];
    const COLS = "weavero.libover.columns";
    const PAPERS = [["journalArticle", "Wv papers Drop on a film", "2010", "Thoranel"], ["journalArticle", "Wv papers Bubble in a tube", "2012", "Vexholm"], ["journalArticle", "Wv papers Rim of a sheet", "", "Okuwa"], ["book", "Wv papers Waves", "1999", "Zhang"], ["thesis", "Wv papers Jets", "2020", "Thoranel"]];
    const user = () => Zotero.Libraries.userLibraryID, view = () => wv._wvLoViewOf(win), $ = (s) => view().box.querySelector(s), $$ = (s) => Array.from(view().box.querySelectorAll(s));
    const rows = () => $$(".wv-lo-pvt .row").filter((r) => r.dataset.wvLoPaper).sort((a, b) => Number(a.id.split("-row-")[1]) - Number(b.id.split("-row-")[1])), ids = () => rows().map((r) => Number(r.dataset.wvLoPaper)), of = (...l) => l.map((i) => items[i].id);
    const until = (f, what) => wvT.waitFor(() => !!f(), 15000, 50).then((ok) => assert.isOk(ok, what + ": " + JSON.stringify(ids())));
    const listed = (l, what) => until(() => ids().join() === of(...l).join(), what);
    const type = (k) => $('.wv-lo-kinds .wv-scope-count[data-wv-ty="' + k + '"]'), legend = (k) => $('.wv-lo-legend [data-wv-lo-k="' + k + '"]'), press = (el, o) => el.dispatchEvent(new win.MouseEvent("click", Object.assign({ bubbles: true, cancelable: true, button: 0 }, o)));
    const number = (k) => /\((\d+)\)/.exec(type(k).title.replace(/[\u2068\u2069]/g, ""))[1], clear = () => press($(".wv-lo-line .wv-chosen-clear"));

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        wvT.method("_wvLoOpen");
        win = Zotero.getMainWindow();
        coll = new Zotero.Collection({ name: "Wv Overview Papers", libraryID: user() });
        await coll.saveTx({ skipSelect: true });
        for (const [type, title, date, last] of PAPERS) {
            const it = new Zotero.Item(/** @type {"journalArticle" | "book" | "thesis"} */ (type));
            it.setField("title", title);
            if (date) it.setField("date", date);
            it.setCreators([{ creatorType: "author", lastName: last, firstName: "Mette" }]);
            it.setCollections([coll.key]);
            await it.saveTx({ skipSelect: true });
            items.push(it);
        }
    });
    beforeEach(async function () {
        Zotero.Prefs.clear(COLS);
        wv._wvLoClose(win);
        wv._wvLoOpen(win, { scope: { lib: user(), coll: coll.key, sub: true } });
        // As in a window of 965 px: in the runner's, 600 px high, the papers below have no room for five of two lines.
        Object.assign(view().box.style, { minHeight: "898px", maxHeight: "898px" });
        view().relook({ layout: "above", papers: { by: "year", down: true } });
        await listed([4, 1, 0, 3, 2], "the newest first, the one without a date last");
    });
    after(async function () {
        if (win) wv._wvLoClose(win);
        for (const it of items) await it.eraseTx();
        if (coll) await coll.eraseTx();
        Zotero.Prefs.clear(COLS);
        await IOUtils.remove(PathUtils.join(Zotero.DataDirectory.dir, "weavero", "libover-tabs.json"), { ignoreAbsent: true });
    });

    it("a row says what the items list says; the mark says that there is no PDF", function () {
        const r = rows()[1], text = (k) => r.querySelector(".cell." + k).textContent;
        assert.deepEqual([text("title"), text("creator"), text("year")], ["Wv papers Bubble in a tube", "Vexholm", "2012"]);
        assert.strictEqual(r.querySelector("[data-item-type]").dataset.itemType, "journalArticle");
        assert.strictEqual(r.querySelector(".wv-lo-pmark").getAttribute("data-wv-refs-kind"), "nopdf");
        assert.strictEqual(rows()[4].querySelector(".cell.year").textContent, "");
    });
    it("a click that changes how many there are draws each row once, from the top", async function () {
        const js = () => view().papers.tree._jsWindow, body = () => $(".wv-lo-pvt .virtualized-table-body");
        body().style.maxHeight = "60px";
        await until(() => body().scrollHeight > body().clientHeight + 20, "fixture: more rows than there is room for");
        const wrapped = js(), was = wrapped.renderItem, n = new Map();
        wrapped.renderItem = (i, ...a) => { n.set(i, (n.get(i) || 0) + 1); return was(i, ...a); };
        try {
            for (const [what, go, l] of /** @type {[string, () => void, number[]][]} */ ([["the articles", () => press(type("journalArticle")), [1, 0, 2]], ["all", clear, [4, 1, 0, 3, 2]]])) {
                body().scrollTop = 20;
                await until(() => js().scrollOffset === 20, "fixture: scrolled");
                n.clear();
                go();
                assert.strictEqual(js(), wrapped, "fixture: the same table");
                // Zotero's list draws the rows in sight and two more (windowed-list.js _getRangeToRender): the first ones, down to the end of the box at least.
                const drawn = ids();
                assert.deepEqual([drawn.join(), body().scrollTop, js().scrollOffset], [of(...l).slice(0, drawn.length).join(), 0, 0], what + ": [the rows, where the list stands, where the table thinks it stands]");
                assert.isTrue(drawn.length === l.length || rows()[drawn.length - 1].getBoundingClientRect().bottom >= body().getBoundingClientRect().bottom, what + ": no gap under the " + drawn.length + " drawn");
                assert.deepEqual(Array.from(n.values()).filter((x) => x !== 1), [], what + ": rows drawn more than once");
                assert.sameMembers(Array.from(n.keys()), drawn.map((_, i) => i), what + ": every row there is drawn now");
            }
        }
        finally { wrapped.renderItem = was; }
    });
    // Zotero's list hears of a scroll at the next frame (people-works-scroll.spec.js).
    it("a scroll, and the page drawn again in the same frame: the list stays where it was scrolled", async function () {
        const js = () => view().papers.tree._jsWindow, body = () => $(".wv-lo-pvt .virtualized-table-body");
        body().style.maxHeight = "60px";
        await until(() => body().scrollHeight > body().clientHeight + 20, "fixture: more rows than there is room for");
        const table = js();
        body().scrollTop = 20;
        assert.deepEqual([body().scrollTop, js().scrollOffset], [20, 0], "fixture: scrolled, and the table does not know yet");
        view().papers.draw(view().papers.c);
        await wvT.sleep(150);   // fixed-wait: the next frames.
        assert.strictEqual(js(), table, "fixture: the same table");
        assert.deepEqual([body().scrollTop, js().scrollOffset], [20, 20], "[where the list stands, where the table thinks it stands]");
    });
    it("a column orders them, kept with the page; the paper selected stays selected", async function () {
        const row = rows()[1], at = row.getBoundingClientRect(), o = { bubbles: true, cancelable: true, button: 0, clientX: at.left + 60, clientY: at.top + 5 };
        for (const t of ["mousedown", "mouseup"]) row.dispatchEvent(new win.MouseEvent(t, o));
        const chosen = () => rows().filter((r) => r.classList.contains("selected")).map((r) => Number(r.dataset.wvLoPaper)).join();
        await until(() => chosen() === String(items[1].id), "selected");
        view().relook({ papers: { by: "title", down: false } });
        await listed([1, 0, 4, 2, 3], "by title");
        await until(() => chosen() === String(items[1].id), "still selected");
        assert.deepEqual(view().saved().look.papers, { by: "title", down: false });
        // Zotero's table draws its titles a moment after its rows (_resetColumns: forceUpdate).
        await until(() => $(".wv-lo-pvt .virtualized-table-header .cell.title .sort-indicator"), "the arrow is on the title");
    });
    it("the filters: a type alone, another with it, hidden, Clear; the numbers stay", async function () {
        assert.deepEqual($$('.wv-lo-kinds [data-wv-lo-group="type"] > .wv-scope-count:not([hidden])').map((x) => x.dataset.wvTy + number(x.dataset.wvTy)), ["journalArticle3", "book1", "thesis1"]);
        press(type("journalArticle"));
        await listed([1, 0, 2], "the articles");
        assert.strictEqual(legend("no").querySelector(".wv-scope-count-n").textContent, "5", "of the library");
        assert.deepEqual([number("book"), number("journalArticle"), type("journalArticle").getAttribute("aria-pressed"), type("book").getAttribute("aria-pressed")], ["1", "3", "true", "false"]);
        press(type("book"));
        await listed([3], "the book instead");
        press(type("journalArticle"), Zotero.isMac ? { metaKey: true } : { ctrlKey: true });
        await listed([1, 0, 3, 2], "the articles with it");
        clear();
        await listed([4, 1, 0, 3, 2], "all again");
        press(type("journalArticle"), { altKey: true });
        await listed([4, 3], "without the articles");
        assert.strictEqual(type("journalArticle").dataset.excluded, "true");
        clear();
        legend("no").focus();
        press(legend("no"));
        await listed([4, 1, 0, 3, 2], "none of them has a PDF");
        assert.strictEqual(legend("no").getAttribute("aria-pressed"), "true");
        assert.strictEqual(win.document.activeElement, legend("no"), "the keys stay on it");
        assert.isNull(legend("yes"), "no paper with a PDF, no such color");
    });
    it("To Complete: a menu beside the item types", async function () {
        const part = () => /** @type {any} */ (view()).kinds.rows.todo.part, pick = () => part().pick("year", { alt: false, add: false });
        assert.strictEqual(part().entries.find((e) => e.key === "year").n, "1");
        pick();
        await listed([2], "without a year");
        assert.strictEqual(type("year").getAttribute("aria-pressed"), "true");
        press(type("year"));
        await listed([4, 1, 0, 3, 2], "again, let go of");
    });
    it("the search: the words typed, Escape empties it", async function () {
        const q = $('[data-wv-lo="search"]');
        q.focus();
        q.value = "vexholm";
        q.dispatchEvent(new win.Event("input", { bubbles: true }));
        await listed([1], "the one of that name");
        assert.strictEqual(view().saved().st.q, "vexholm");
        assert.strictEqual(win.document.activeElement, q, "the cursor stays");
        q.dispatchEvent(new win.KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
        await listed([4, 1, 0, 3, 2], "all again");
    });
    it("narrow: two lines a paper and a button for the order; wide again: the columns", async function () {
        const box = $(".wv-lo-papers");
        box.style.width = "300px";
        try {
            await until(() => $(".wv-lo-two") && rows().length === 5, "two lines");
            assert.include(rows()[0].textContent, "2020");
            assert.match(rows()[0].querySelector(".wv-lo-pday").textContent, /^Added /, "which day it is");
            assert.isNull($(".wv-lo-pvt .virtualized-table-header"));
            assert.isFalse($(".wv-lo-porder").hidden);
        }
        finally { box.style.width = ""; }
        await until(() => $(".wv-lo-pvt .virtualized-table-header") && !$(".wv-lo-two") && rows().length === 5, "the columns");
        assert.isTrue($(".wv-lo-porder").hidden);
    });
    it("the columns of a width are the same, whatever the width was before", async function () {
        const box = $(".wv-lo-papers"), at = () => ["creator", "year"].map((k) => { const e = $(".wv-lo-pvt .virtualized-table-header .cell." + k); return e ? Math.round(e.getBoundingClientRect().left - box.getBoundingClientRect().left) : 0; });
        const wide = async (w) => { box.style.width = w + "px"; await until(() => Math.abs($(".wv-lo-pvt").getBoundingClientRect().width - w) < 2, w + " px wide"); await wvT.sleep(300); return at(); };   // fixed-wait: Zotero's table draws its titles a moment after.
        try {
            const first = await wide(1000);
            assert.isAbove(first[0], 400, "the title has the most room, two shares of five and more: " + first);
            await wide(620);
            assert.deepEqual(await wide(1000), first, "wide again");
        }
        finally { box.style.width = ""; }
    });
    it("a column the user has made wider keeps its width when the table's changes, and in the next page", async function () {
        const width = (k) => { const e = $(".wv-lo-pvt .virtualized-table-header .cell." + k); return e ? e.getBoundingClientRect().width : 0; };
        const wide = async (w) => { $(".wv-lo-papers").style.width = w + "px"; await until(() => Math.abs($(".wv-lo-pvt").getBoundingClientRect().width - w) < 2, w + " px wide"); await wvT.sleep(300); };   // fixed-wait: Zotero's table draws its titles a moment after.
        try {
            await wide(1000);
            const creator = width("creator") + 60, pub = width("pub") - 60, title = width("title"), T = /** @type {any} */ (view()).papers.tree;
            assert.isAbove(pub, 60, "fixture: both are there");
            // What Zotero's table does at the end of a drag (virtualized-table.jsx _handleResizerDragStop).
            T._columns.onResize({ creator, pub });
            T._columns.onResize({ creator, pub }, true);
            const near = (what) => { for (const [k, w] of [["creator", creator], ["pub", pub]]) assert.closeTo(width(String(k)), Number(w), 4, what + ": " + k); };
            await wide(990);
            near("a little narrower");
            assert.closeTo(width("title"), title - 10, 6, "the title has what is left");
            await wide(1300);
            near("wider");
            wv._wvLoClose(win);
            wv._wvLoOpen(win, { scope: { lib: user(), coll: coll.key, sub: true } });
            Object.assign(view().box.style, { minHeight: "898px", maxHeight: "898px" });
            await until(() => rows().length === 5, "another page");
            await wide(1000);
            near("in the next page");
            // One of the columns that do not stretch: Zotero stores its width whole.
            const year = width("year") + 30, now = /** @type {any} */ (view()).papers.tree;
            now._columns.onResize({ year });
            now._columns.onResize({ year }, true);
            for (const w of [990, 1000, 980]) { await wide(w); assert.closeTo(width("year"), year, 2, "Year, the table " + w + " px wide"); }
            now._columns.onResize({ year: width("year") }, true);
            await wide(1000);
            assert.closeTo(width("year"), year, 2, "its line let go where it was");
        }
        finally { $(".wv-lo-papers").style.width = ""; }
    });
    it("ordered again, a choice with Shift begins at the paper selected, not at the first row", async function () {
        const T = () => /** @type {any} */ (view()).papers.tree;
        T().selection.select(2);
        view().relook({ papers: { by: "title", down: false } });
        await listed([1, 0, 4, 2, 3], "by title");
        assert.deepEqual([Array.from(T().selection.selected), T().selection.focused], [[1], 1], "fixture: it has moved");
        T().selection.shiftSelect(2);
        assert.deepEqual(Array.from(T().selection.selected).sort(), [1, 2]);
    });
    it("Enter opens every paper selected, in the order of the list, as the items list does under 20", async function () {
        const T = /** @type {any} */ (view()).papers.tree, was = Object.getOwnPropertyDescriptor(wv, "_wvRefsViewItem"), l = [];
        wv._wvRefsViewItem = async (_row, some) => { l.push(some[0]); return true; };
        try {
            T.selection.select(2);
            T.selection.toggleSelect(0);
            $(".wv-lo-pvt .virtualized-table").dispatchEvent(new win.KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
            await until(() => l.length > 1, "opened: " + l);
            assert.deepEqual(l, of(4, 0));
            l.length = 0;
            /** @type {any} */ (view()).papers.open(Array.from({ length: 20 }, () => 0), null);
            await wvT.sleep(200);   // fixed-wait: nothing is opened.
            assert.lengthOf(l, 0, "twenty: none");
        }
        finally { if (was) Object.defineProperty(wv, "_wvRefsViewItem", was); else delete wv._wvRefsViewItem; }
    });
    it("ordered by Cited Here, then without it: the button and its menu say the year, the newest first", async function () {
        /** @type {any} */
        const ix = /** @type {any} */ (view()).ix, was = ix.cited, box = $(".wv-lo-papers");
        ix.cited = null;
        box.style.width = "300px";
        try {
            view().relook({ papers: { by: "cited", down: false } });
            await until(() => $(".wv-lo-two") && rows().length === 5, "two lines");
            const b = $(".wv-lo-porder > button");
            assert.strictEqual(b.textContent, Zotero.getString("zotero.items.year_column") + " \u2193");
            assert.deepEqual(ids(), of(4, 1, 0, 3, 2));
            b.click();
            const m = /** @type {any} */ (await wvT.waitFor(() => { const p = /** @type {any} */ (win.document.getElementById("wv-lo-order-menu")); return p && p.state === "open" ? p : null; }, 10000, 50));
            assert.isOk(m, "its menu");
            assert.deepEqual(Array.from(m.querySelectorAll("[checked]")).map((x) => x.getAttribute("data-wv-lo-entry")), ["year"]);
            m.hidePopup();
        }
        finally { ix.cited = was; box.style.width = ""; }
    });
    it("a double-click on a paper opens its PDF", async function () {
        const att = await wvT.createTestPDFItem("wv-lo-open", { parentItemID: items[1].id });
        try {
            const r = rows()[1];
            assert.strictEqual(Number(r.dataset.wvLoPaper), items[1].id);
            for (const [t, d] of [["mousedown", 1], ["mouseup", 1], ["click", 1], ["mousedown", 2], ["mouseup", 2], ["click", 2], ["dblclick", 2]]) (rows()[1] || r).dispatchEvent(new win.MouseEvent(String(t), { bubbles: true, cancelable: true, button: 0, detail: Number(d) }));
            const reader = await wvT.waitFor(() => Zotero.Reader._readers.find((x) => x.itemID === att.id), 20000, 50);
            assert.isOk(reader, "its reader");
            wvT.closeReaderTab(reader);
        }
        finally { await wvT.waitFor(() => !Zotero.Reader._readers.some((x) => x.itemID === att.id), 8000, 50); await att.eraseTx(); }
    });

    it("closed, the table is gone with its sheet", function () {
        wv._wvLoClose(win);
        assert.isNull(win.document.getElementById("wv-lo-ptbl"));
        assert.isNull(win.document.querySelector("style.wv-lo-ptbl-style"));
    });
});
