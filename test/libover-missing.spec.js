/* global describe, it, before, beforeEach, after, assert, Zotero, PathUtils, IOUtils, wvT */

// The incomplete papers of the Library Overview (src/modules/libover-missing.ts): Show, beside Incomplete in the facts, keeps them in the list of
// papers, each with what it lacks; the line over the list counts and narrows, and leads back. What a paper lacks: test/unit/libover-lacks.unit.ts.
//
// The fixture, invented: a collection of an article that lacks a DOI, one that lacks a PDF and a DOI, a thesis without a PDF, a book (which nobody
// asks for a DOI or a PDF), and an article with all, twice.
describe("Weavero — the incomplete papers of the Library Overview", function () {
    this.timeout(120000);
    let wv, win, coll, items = [];
    const COLS = "weavero.libover.columns";
    const PAPERS = [["journalArticle", "Wv missing Rims", "2014", "", true], ["journalArticle", "Wv missing Foams", "2012", "", false], ["thesis", "Wv missing Jets", "2010", "", false], ["book", "Wv missing Waves", "1999", "", false], ["journalArticle", "Wv missing Gels", "2020", "10.5555/wv.gels", true], ["journalArticle", "Wv missing Gels", "2020", "10.5555/wv.gels", false]];
    const user = () => Zotero.Libraries.userLibraryID, view = () => /** @type {any} */ (wv._wvLoViewOf(win)), $ = (s) => view().box.querySelector(s), $$ = (s) => Array.from(view().box.querySelectorAll(s)), bare = (s) => s.replace(/[\u2068\u2069]/g, "");
    const rows = () => $$(".wv-lo-pvt .row").filter((r) => r.dataset.wvLoPaper).sort((a, b) => Number(a.id.split("-row-")[1]) - Number(b.id.split("-row-")[1])), names = () => rows().map((r) => (r.querySelector(".cell-text").textContent.replace("Wv missing ", ""))).join(" ");
    const press = (el, o = {}) => el.dispatchEvent(new win.MouseEvent("click", Object.assign({ bubbles: true, cancelable: true, button: 0 }, o)));
    const line = () => $(".wv-lo-missing"), tile = (k) => $('.wv-lo-missing [data-wv-lo-at="lack ' + k + '"]'), tiles = () => $$(".wv-lo-missing .wv-filter-opt").map((b) => bare(b.textContent)), shown = (el) => !!el && win.getComputedStyle(el).display !== "none";
    const head = () => $$(".wv-lo-pvt .virtualized-table-header .cell").filter((c) => c.getClientRects().length).map((c) => c.textContent), lacks = () => rows().map((r) => Array.from(r.querySelectorAll(".wv-lo-lack"), (e) => e.textContent).join("+"));
    const fact = (k) => { const e = $('[data-wv-lo-fact="' + k + '"]'); return e ? bare(e.textContent) : ""; }, chips = () => $$(".wv-lo-line .wv-filter-chip .wv-chip-value").map((e) => bare(e.textContent));
    const until = async (f, what) => assert.isOk(await wvT.waitFor(() => !!f(), 15000, 30), what + ": " + JSON.stringify([names(), tiles(), head()]));
    const show = async () => { press($('[data-wv-lo-at="fact lacking"]')); await until(() => names() === "Rims Foams Jets", "the three, the newest first"); };
    const wide = async (w) => { Object.assign(view().box.style, { minWidth: w + "px", maxWidth: w + "px" }); await until(() => view().drawn.box === w, "a page of " + w); };

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        wvT.method("_wvLoOpen");
        win = Zotero.getMainWindow();
        coll = new Zotero.Collection({ name: "Wv Overview Missing", libraryID: user() });
        await coll.saveTx({ skipSelect: true });
        for (const [type, title, date, doi, pdf] of PAPERS) {
            const it = new Zotero.Item(/** @type {"journalArticle" | "book" | "thesis"} */ (type));
            it.setField("title", /** @type {string} */ (title));
            it.setField("date", /** @type {string} */ (date));
            if (type === "journalArticle") it.setField("publicationTitle", "Wv Rim Letters");
            if (doi) it.setField("DOI", /** @type {string} */ (doi));
            it.setCreators([{ creatorType: "author", lastName: "Okuwa", firstName: "Rin" }]);
            it.setCollections([coll.key]);
            await it.saveTx({ skipSelect: true });
            items.push(it);
            if (pdf) await wvT.createTestPDFItem("wv-lo-missing-" + items.length, { parentItemID: it.id });
        }
    });
    beforeEach(async function () {
        Zotero.Prefs.clear(COLS);
        wv._wvLoClose(win);
        wv._wvLoOpen(win, { scope: { lib: user(), coll: coll.key, sub: true } });
        Object.assign(view().box.style, { minHeight: "898px", maxHeight: "898px" });
        await wide(1500);
        view().relook({ layout: "above", kind: "type", papers: { by: "year", down: true }, facts: { open: { above: true }, cards: {}, wide: 0 } });
        await until(() => names() === "Gels Rims Foams Jets Waves" && fact("lacking"), "all the papers, and the facts");
    });
    after(async function () {
        if (win) wv._wvLoClose(win);
        for (const it of items) await it.eraseTx();
        if (coll) await coll.eraseTx();
        Zotero.Prefs.clear(COLS);
        await IOUtils.remove(PathUtils.join(Zotero.DataDirectory.dir, "weavero", "libover-tabs.json"), { ignoreAbsent: true });
    });

    it("Show keeps them in the list, as many as the fact says, each with what it lacks; All Papers leads back", async function () {
        assert.strictEqual(fact("lacking"), "3 papers · Show", "not the book");
        assert.isFalse(shown(line()));
        assert.notInclude(head(), "Missing");
        view().act({ ...view().saved().st, q: "foams" });
        await until(() => names() === "Foams", "something else chosen first");
        await show();
        assert.deepEqual(lacks(), ["DOI", "PDF+DOI", "PDF"]);
        // Zotero's table draws its titles a moment after its rows.
        await until(() => head().pop() === "Missing", "its column, the last one");
        assert.isTrue(shown(line()));
        assert.strictEqual(bare($(".wv-lo-missing-n").textContent), "Incomplete3");
        assert.deepEqual(tiles(), ["No PDF2", "No DOI2"]);
        assert.deepEqual(chips(), ["Incomplete"]);
        assert.strictEqual(fact("lacking"), "3 papers · Show", "the fact stays");
        const all = $('.wv-lo-missing [data-wv-lo-at="lack all"]');
        assert.strictEqual(all.textContent, "‹ All Papers");
        press(all);
        await until(() => names() === "Gels Rims Foams Jets Waves", "all again");
        assert.isFalse(shown(line()));
        await until(() => !head().includes("Missing"), "without the column");
        view().go(-1); view().go(-1);
        await until(() => names() === "Foams", "one step back from Show: what was chosen before");
    });

    it("a tile narrows, another adds, the last one let go of shows all the incomplete ones; Alt+click hides; the numbers stay", async function () {
        await show();
        press(tile("doi"));
        await until(() => names() === "Rims Foams", "without a DOI");
        assert.deepEqual([tiles(), tile("doi").getAttribute("aria-pressed"), tile("pdf").getAttribute("aria-pressed"), chips()], [["No PDF2", "No DOI2"], "true", "false", ["No DOI"]]);
        press(tile("pdf"));
        await until(() => names() === "Rims Foams Jets", "either");
        press(tile("pdf"));
        await until(() => names() === "Rims Foams", "one alone again");
        press(tile("doi"));
        await until(() => names() === "Rims Foams Jets" && chips().join() === "Incomplete", "none: all the incomplete ones, not all the papers");
        press(tile("doi"), { altKey: true });
        await until(() => names() === "Jets", "but those without a DOI");
        assert.strictEqual(tile("doi").getAttribute("aria-pressed"), "mixed");
    });

    it("the chip and Clear at the top lead back too; To Complete says the same thing", async function () {
        await show();
        press($(".wv-lo-line .wv-chip-remove"));
        await until(() => names().startsWith("Gels") && !shown(line()), "the chip");
        await show();
        press($(".wv-lo-line .wv-chosen-clear"));
        await until(() => names().startsWith("Gels") && !shown(line()), "Clear");
        view().relook({ kind: "todo" });
        const row = (k) => $('.wv-lo-kinds [data-wv-lo-key="' + k + '"]');
        await until(() => row("pdf"), "the list");
        assert.isNull(row("any"), "Incomplete is no row of it");
        // A row has its tooltip once the pointer comes.
        row("pdf").dispatchEvent(new win.PointerEvent("pointerover", { bubbles: true }));
        assert.include(bare(row("pdf").title), "book sections");
        press(row("pdf"));
        await until(() => names() === "Foams Jets" && shown(line()), "a click there opens the same line");
        assert.strictEqual(tile("pdf").getAttribute("aria-pressed"), "true");
    });

    it("the keys: a tile pressed keeps them, All Papers gives them to the list", async function () {
        await show();
        tile("doi").focus();
        tile("doi").dispatchEvent(new win.KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
        await until(() => names() === "Rims Foams", "pressed by the keys");
        assert.strictEqual(win.document.activeElement, tile("doi"));
        const all = $('.wv-lo-missing [data-wv-lo-at="lack all"]');
        all.focus();
        press(all);
        await until(() => names().startsWith("Gels"), "all");
        // Zotero's table takes them a moment later (virtualized-table.jsx focus).
        await until(() => win.document.activeElement.closest(".wv-lo-ptable"), "in the list");
    });

    it("the column Missing orders them, is not a choice of its own, and leaves no order behind", async function () {
        await show();
        view().relook({ papers: { by: "lacks", down: true } });
        await until(() => names() === "Foams Rims Jets", "the most first");
        press($('.wv-lo-missing [data-wv-lo-at="lack all"]'));
        await until(() => names() === "Gels Rims Foams Jets Waves", "without the column: the newest first");
        assert.notInclude(String(Zotero.Prefs.get(COLS) || ""), '"shown"');
    });

    it("in a narrow list a paper says it in its second line, and the line over the list wraps, nothing cut", async function () {
        await show();
        await wide(420);
        await until(() => rows()[1] && rows()[1].querySelector(".wv-lo-pday"), "two lines a paper");
        assert.strictEqual(bare(rows()[1].querySelector(".wv-lo-pday").textContent), "Missing: PDF, DOI");
        const box = line().getBoundingClientRect();
        for (const b of $$(".wv-lo-missing button")) { const r = b.getBoundingClientRect(); assert.isAtMost(r.right, box.right + 0.5, b.textContent); assert.isAtLeast(r.left, box.left - 0.5, b.textContent); }
    });

    it("duplicates: the same paper twice, said by number, without a link", function () {
        assert.strictEqual(fact("items"), "6 · 1 duplicate");
        assert.include($('[data-wv-lo-fact="items"] > .wv-lo-fval').title, "A preprint and its article are not duplicates");
        assert.isNull($('[data-wv-lo-fact="items"] button'));
    });
});
