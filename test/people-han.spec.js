/* global describe, it, before, after, assert, Zotero, wvT */

// Researchers with names in Chinese characters (review r3-chinese, 2026-12-23), as the tab draws them: the co-authors' chips
// and their tooltips, the filter they set, the Publications of your libraries, and their window's title write such a name
// whole, the family name first. The rules: test/unit/people-han-parts.unit.ts. Invented names throughout.

describe("Weavero — Researchers: names in Chinese characters are written whole, the family name first", function () {
    this.timeout(90000);
    let wv, win, rec;
    const made = [];
    // Two of one family name; a family name of two characters; one written in one field.
    const CO = [["奎", "满"], ["奎", "舟"], ["欧阳", "艾达"], ["奎林达", ""]];
    const WHOLE = CO.map(([l, f]) => l + f).sort();
    const q = (sel) => { const r = wv._wvPeopleRootOf(win); return r ? r.querySelector(sel) : null; };
    const chips = () => { const r = wv._wvPeopleRootOf(win); return r ? [...r.querySelectorAll("[data-wv-pp-track='main'] [data-wv-pp-libitems] .wv-pp-cochip")] : []; };
    const nameOf = (c) => c.querySelector(".wv-pp-coname").textContent;
    const plain = (s) => String(s || "").replace(/[⁦-⁩]/g, "");

    before(async function () {
        wv = wvT.plugin();
        for (const m of ["_wvPeopleTabOpen", "_wvPeopleTabClose", "_wvPeopleRootOf", "_wvPeopleCacheWrite", "_wvPeopleWorksByName", "_wvPeopleLibIndexBuild", "_wvPeopleViewOf", "_wvPpPopOf"]) wvT.method(m);
        win = wvT.win();
        for (const [i, title] of ["WV-TEST han one", "WV-TEST han two"].entries()) {
            const it = new Zotero.Item("journalArticle");
            it.libraryID = Zotero.Libraries.userLibraryID;
            it.setField("title", title);
            it.setField("date", String(2020 + i));
            it.setField("DOI", "10.5555/wv-han-" + i);
            it.setCreators(/** @type {any} */ ([["奎", "艾达"], ...CO].map(([l, f]) => (f ? { creatorType: "author", lastName: l, firstName: f } : { creatorType: "author", name: l, fieldMode: 1 }))));
            await it.saveTx();
            made.push(it);
        }
        if (wv._wvRefsIx) {
            await wvT.waitFor(() => (wv._wvRefsFlushT || (wv._wvRefsPending && wv._wvRefsPending.size) ? true : null), 3000, 20);
            await wv._wvRefsFlush();
        }
        rec = await wv._wvPeopleCreate("奎", "艾达");
        rec.check = false;
        await wv._wvPeopleSave([rec]);
        const works = [{ id: "W8815000100", doi: "10.5555/wv-han-0", title: "WV-TEST han one", year: 2020, venue: "", authors: ["奎艾达"], nAuthors: 1, type: "journalArticle", volume: "", issue: "", pages: "", cited: 0 }];
        await wv._wvPeopleCacheWrite(rec.id, { v: 1, date: "2026-12-23T03:00:00.000Z", raw: {}, works, worksCount: 1 });
        await wv._wvPeopleLibIndexBuild();
        wv._wvPeopleTabOpen(win, { personID: rec.id });
        assert.isOk(await wvT.waitFor(() => (chips().length === CO.length ? true : null), 15000, 50), "the page drawn, its co-authors");
    });

    after(async function () {
        try { const w = wv._wvPpPopOf(win); if (w) w.close(); } catch (e) {}
        try { const v = wv._wvPeopleViewOf(win); if (v && v.wk) { v.wk.inc = {}; v.wk.exc = {}; } } catch (e) {}
        try { wv._wvPeopleTabClose(win); } catch (e) {}
        try { if (rec) await wv._wvPeopleRemove(rec.id); } catch (e) {}
        await wvT.erase(...made);
    });

    it("the co-authors' chips: each name whole, no two alike", function () {
        assert.deepEqual(chips().map(nameOf).sort(), WHOLE);
    });

    it("a chip's tooltip: the family name first", async function () {
        // The name alone, before its colon and the number of publications together.
        const said = () => { const t = win.document.getElementById("wv-rich-tip"), n = t && t.style.display !== "none" ? t.querySelector(".wv-tip-head > .wv-tip-name") : null; return n ? plain(n.textContent).replace(/\s*[:\uFF1A]\s*$/, "") : ""; };
        const seen = [];
        for (const key of chips().map((c) => c.getAttribute("data-wv-pp-coauthor"))) {
            let got = null;
            // The gesture again when no tip came: a page still settling moves the chip from under the point it was read at.
            for (let i = 0; i < 5 && !got; i++) {
                const c = chips().find((x) => x.getAttribute("data-wv-pp-coauthor") === key);
                assert.isOk(c, "the chip of " + key);
                // Scrolled to, as a user does: the page's upper part can be shorter than its cards (1000 x 600 here, since the
                // Identifiers and Profiles have their buttons), and a tip shows only for what is under the pointer.
                c.scrollIntoView({ block: "nearest" });
                await wvT.waitFor(() => { const b = c.getBoundingClientRect(); return c.contains(win.document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2)) || null; }, 2000, 20);
                const r = c.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
                c.dispatchEvent(new win.MouseEvent("mousemove", { bubbles: true, cancelable: true, view: win, clientX: x, clientY: y, screenX: x + 1 + 20 * i, screenY: y + 1 }));
                got = await wvT.waitFor(() => said() || null, 2000, 50);
                c.dispatchEvent(new win.MouseEvent("mouseleave", { view: win }));
                await wvT.waitFor(() => (said() ? null : true), 1000, 20);
            }
            seen.push(got);
        }
        assert.deepEqual(seen.slice().sort(), WHOLE);
    });

    it("a click on one: the filter's words write the name the same way", async function () {
        const c = chips().find((x) => x.getAttribute("data-wv-pp-coauthor") === "欧阳, 艾达");
        assert.isOk(c, "its chip");
        c.dispatchEvent(new win.MouseEvent("click", { bubbles: true, cancelable: true, button: 0, view: win }));
        const f = await wvT.waitFor(() => q("[data-wv-pp-wfkey='coauthor']"), 5000, 50);
        assert.isOk(f, "the filter's chip");
        assert.include(plain(f.textContent), "欧阳艾达");
        assert.notInclude(plain(f.textContent), "艾达 欧阳");
    });

    it("the Publications found in your libraries by name: the authors whole", async function () {
        const rows = await wv._wvPeopleWorksByName(rec, []);
        assert.lengthOf(rows, 2);
        for (const r of rows) assert.deepEqual(Array.from(r.w.authors), ["奎艾达", ...CO.map(([l, f]) => l + f)]);
    });

    it("the Publications' own window is named as the page is", async function () {
        const b = await wvT.waitFor(() => q("[data-wv-pp-sec='works'] > .wv-pp-sectitle .wv-pp-popbtn[data-wv-pp-popof='works']"), 8000, 50);
        assert.isOk(b, "Move to New Window");
        b.click();
        const w = await wvT.waitFor(() => { const x = wv._wvPpPopOf(win); return x && x.document && /奎/.test(x.document.title) ? x : null; }, 10000, 50);
        assert.isOk(w, "its window, named");
        assert.include(w.document.title, "奎艾达");
    });
});

describe("Weavero — Researchers: a name typed in two scripts, and the order of names in Chinese characters", function () {
    this.timeout(90000);
    let wv, win;
    const recs = [];
    const get0 = {};
    const idle = () => wvT.waitFor(() => (!wv._wvPeopleBusy || !wv._wvPeopleBusy.size ? true : null), 15000, 50);

    before(async function () {
        wv = wvT.plugin();
        for (const m of ["_wvPeopleAddByName", "_wvPeopleGet", "_wvPeopleTableRows", "_wvPeopleTabOpen", "_wvPeopleTabClose", "_wvPeopleRemove"]) wvT.method(m);
        win = wvT.win();
        // Nothing asked of the network.
        get0.own = Object.prototype.hasOwnProperty.call(wv, "_wvPeopleGet");
        wv._wvPeopleGet = async () => ({ meta: { count: 0 }, results: [] });
        wv._wvPeopleTabOpen(win, {});
    });
    after(async function () {
        await idle();
        delete wv._wvPeopleGet;
        try { wv._wvPeopleTabClose(win); } catch (e) {}
        for (const r of recs) { try { await wv._wvPeopleRemove(r.id); } catch (e) {} }
    });

    const forms = (r) => r.lines.filter((l) => l.fact === "name.other").map((l) => l.value);
    for (const [typed, last, first, other] of [
        ["Ada Quillfeather (奎艾达)", "Quillfeather", "Ada", "奎艾达"],
        ["Bramblewood, Bo (满舟)", "Bramblewood", "Bo", "满舟"],
        ["欧阳艾达 (Ada Ouyang)", "欧阳", "艾达", "Ada Ouyang"],
    ]) {
        it("Add a Researcher, \"" + typed + "\": the first name is the researcher's, the other a name of theirs", async function () {
            const r = await wv._wvPeopleAddByName(win, typed);
            assert.isOk(r);
            recs.push(r);
            await idle();
            assert.deepEqual([r.last, r.first], [last, first]);
            assert.deepEqual(forms(r), [other]);
            const n = wv._wvPeopleAllSync().length;
            const again = await wv._wvPeopleAddByName(win, other);
            await idle();
            assert.strictEqual(again.id, r.id, "typed by the other name: the same researcher");
            assert.strictEqual(wv._wvPeopleAllSync().length, n, "no second record");
        });
    }

    it("the table sorted by name follows Zotero's comparison, so the interface's language", async function () {
        const ids = [];
        for (const [l, f] of [["夏", "侯艾"], ["满", "艾"], ["奎", "满"]]) {
            const r = await wv._wvPeopleCreate(l, f);
            await wv._wvPeopleSave([r]);
            recs.push(r);
            ids.push(r.id);
        }
        const v = wv._wvPeopleViewOf(win);
        v.sel = null; v.filter = "all"; v.q = "";
        const order = () => wv._wvPeopleTableRows(win).map((r) => r.id).filter((id) => ids.includes(id));
        const cmp0 = Zotero.localeCompare;
        // The Chinese interface's order, by pinyin: Kui, Man, Xia. By the characters' codes 夏 came first.
        const zh = new Intl.Collator("zh-CN", { sensitivity: "base" });
        try {
            Zotero.localeCompare = (a, b) => zh.compare(a, b);
            assert.deepEqual(order(), [ids[2], ids[1], ids[0]]);
        }
        finally { Zotero.localeCompare = cmp0; }
    });
});
