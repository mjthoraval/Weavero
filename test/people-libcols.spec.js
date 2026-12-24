// The Researchers list's counts of papers (libcols140, MJT 2026-12-22 16:28, on "My Library", "Group Libraries" and "Papers
// in your libraries": "It is not clear what those numbers do and how they differ?"). The list counted items, a paper in two
// libraries twice; the pane counted works: 80 and 62 for the same researcher. Now each paper once, in the three columns and
// in the pane, by one function (lib/people-works.ts groupsOf; people-libcount.ts); the total first, then its two parts.
// Made-up names; the group is a local one of the runner's throwaway profile, erased with the items.
/* global wvT */

describe("Weavero — Researchers: the list's counts of papers, each paper once, the same as the pane's", function () {
    this.timeout(90000);
    const DARK = "ui.systemUsesDarkTheme";
    const COLS = ["papers", "papersMine", "papersGroups"];
    let wv, win, group, size;
    const made = [], recs = {};
    const storePath = () => PathUtils.join(Zotero.DataDirectory.dir, "weavero", "people.json");
    const qa = (sel) => { const r = wv._wvPeopleRootOf(win); return r ? Array.from(r.querySelectorAll(sel)) : []; };
    const q = (sel) => qa(sel)[0] || null;
    const rowOf = (id) => q(".wv-pp-table .row[data-wv-pp-person='" + id + "']");
    const cell = (id, col) => rowOf(id) && rowOf(id).querySelector("[data-wv-pp-col='" + col + "']");
    const counts = (id) => COLS.map((c) => (cell(id, c) ? String(cell(id, c).textContent) : null));
    const headCell = (col) => q(".wv-pp-table .virtualized-table-header .cell." + col);
    const label = (col) => headCell(col) && headCell(col).querySelector(".label");
    const plain = (s) => String(s || "").replace(/[⁨⁩]/g, "");
    const headKeys = () => qa(".wv-pp-table .virtualized-table-header .cell").map((c) => ["name", "institution", "country", ...COLS, "phd", "advisor", "tags"].find((k) => c.classList.contains(k)));
    const order = () => qa(".wv-pp-table .virtualized-table-body .row[data-wv-pp-person]").sort((a, b) => Number(a.id.replace(/^.*-row-/, "")) - Number(b.id.replace(/^.*-row-/, ""))).map((r) => r.getAttribute("data-wv-pp-person"));
    const same = (f, want, what) => wvT.waitFor(() => (JSON.stringify(f()) === JSON.stringify(want) ? true : null), 8000, 40).then((ok) => assert.isOk(ok, what + ": " + JSON.stringify(f())));
    const tip = (el) => { el.dispatchEvent(new win.MouseEvent("mouseover", { bubbles: true, cancelable: true, view: win })); return plain(el.getAttribute("title")); };
    const outDir = () => { try { return Services.env.exists("WV_TEST_OUT") ? PathUtils.join(Services.env.get("WV_TEST_OUT"), "libcols") : ""; } catch (e) { return ""; } };
    const settle = () => wvT.sleep(250);   // fixed-wait: the table's own debounced relayout, then the paint.
    const list = async (cols) => {
        if (cols) Zotero.Prefs.set("weavero.people.columns", JSON.stringify(cols));
        const v = wv._wvPeopleViewOf(win);
        v.sel = null; v.filter = "all"; v.view = "table"; v.fix = null; v.q = "";
        wv._wvPeopleTabRender(win);
        assert.isOk(await wvT.waitFor(() => (rowOf(recs.Doublet.id) && wv._wvPeopleTableOf(win) ? true : null), 8000, 40), "the table");
        wv._wvPeopleColRebuild(win);
    };
    async function png(name) {
        const dir = outDir(), r = q(".wv-pp-table").parentElement.getBoundingClientRect();
        const bmp = await win.browsingContext.currentWindowGlobal.drawSnapshot(new win.DOMRect(r.left, r.top, r.width, Math.min(r.height, 420)), 1.5, "white");
        const c = win.document.createElementNS("http://www.w3.org/1999/xhtml", "canvas");
        c.width = bmp.width; c.height = bmp.height;
        c.getContext("2d").drawImage(bmp, 0, 0);
        const bin = atob(c.toDataURL("image/png").split(",")[1]), bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        await IOUtils.makeDirectory(dir, { ignoreExisting: true });
        await IOUtils.write(PathUtils.join(dir, name + "-z" + String(Services.appinfo.version).split(".")[0] + ".png"), bytes);
    }

    before(async function () {
        wv = wvT.plugin();
        for (const m of ["_wvPeopleTabOpen", "_wvPeopleLibIndexBuild", "_wvPeopleLibStats", "_wvPeoplePaneWorks", "_wvPeopleColRebuild", "_wvPeopleColMenu"]) wvT.method(m);
        win = Zotero.getMainWindow();
        size = [win.outerWidth, win.outerHeight];
        win.resizeTo(1500, 900);
        try { Zotero.Prefs.clear("weavero.people.columns"); } catch (e) {}
        try { await IOUtils.remove(storePath(), { ignoreAbsent: true }); } catch (e) {}
        wv._wvPeopleDB = null;
        await wv._wvPeopleLoad();
        let uid = Zotero.Users.getCurrentUserID();
        if (!uid) { await Zotero.Users.setCurrentUserID(1); uid = 1; }
        if (!Zotero.Users.getName(uid)) await Zotero.Users.setName(uid, "WV Test User");
        const g = /** @type {any} */ (new Zotero.Group());
        g.id = Zotero.Utilities.rand(100000, 900000);
        g.name = "WV-TEST libcols " + Zotero.Utilities.randomString(4);
        g.description = ""; g.editable = true; g.filesEditable = true; g.version = Zotero.Utilities.rand(1000, 10000);
        await g.saveTx();
        group = g;
        const mine = Zotero.Libraries.userLibraryID, theirs = group.libraryID;
        const add = async (libraryID, type, fields, who) => {
            const it = new Zotero.Item(type);
            it.libraryID = libraryID;
            for (const k of Object.keys(fields)) it.setField(k, fields[k]);
            it.setCreators(who.map(([lastName, firstName]) => ({ lastName, firstName, creatorType: "author" })));
            await it.saveTx();
            made.push(it);
        };
        const D = ["Doublet", "Dora"], S = ["Singlet", "Saul"];
        // In both libraries, by its DOI (once in the DOI field, once in Extra).
        await add(mine, "journalArticle", { title: "WV-TEST lc both", date: "2020", DOI: "10.5555/wv-lc-1" }, [D]);
        await add(theirs, "journalArticle", { title: "WV-TEST lc both, the preprint's title", date: "2019", extra: "Citation Key: x\nDOI: 10.5555/WV-LC-1" }, [D]);
        // Two copies in My Library, by title and year.
        await add(mine, "journalArticle", { title: "WV-TEST lc: twice", date: "2021-03-02" }, [D]);
        await add(mine, "journalArticle", { title: "WV-TEST LC twice", date: "March 2021" }, [D]);
        // A paper and a talk of one title: two works, as in the pane. A thesis whose university is its publisher.
        await add(mine, "journalArticle", { title: "WV-TEST lc spoken", date: "2022" }, [D]);
        await add(mine, "presentation", { title: "WV-TEST lc spoken", date: "2022" }, [D]);
        await add(mine, "thesis", { title: "WV-TEST lc thesis", date: "2010", university: "Invented University" }, [D]);
        // In the group alone, with the other one.
        await add(theirs, "journalArticle", { title: "WV-TEST lc theirs", date: "2023" }, [D, S]);
        for (const [last, first] of [D, S, ["Nullet", "Nora"]]) {
            const r = await wv._wvPeopleCreate(last, first);
            r.check = false;
            recs[last] = r;
        }
        await wv._wvPeopleSave(Object.values(recs));
        await wv._wvPeopleLibIndexBuild();
        wv._wvPeopleTabOpen(win, {});
        await list({ papers: { shown: true } });
    });

    after(async function () {
        try { Services.prefs.clearUserPref(DARK); } catch (e) {}
        try { wv._wvPeopleTabClose(win); } catch (e) {}
        try { for (const r of wv._wvPeopleAllSync().slice()) await wv._wvPeopleRemove(r.id); } catch (e) {}
        await wvT.erase(...made);
        try { if (group) await group.eraseTx(); } catch (e) {}
        try { await IOUtils.remove(storePath(), { ignoreAbsent: true }); } catch (e) {}
        wv._wvPeopleDB = null;
        try { Zotero.Prefs.clear("weavero.people.columns"); } catch (e) {}
        try { win.resizeTo(size[0], size[1]); } catch (e) {}
        try { const ZT = win.Zotero_Tabs; ZT.select(ZT._tabs.find((t) => String(t.type).startsWith("library")).id); } catch (e) {}
    });

    it("a paper in both libraries, two copies in one: each counted once, and the pane reads the same", async function () {
        // 8 items: both (2), twice (2), paper, talk, thesis, theirs = 6 works, 5 with a copy in My Library, 2 in the group.
        await same(() => counts(recs.Doublet.id), ["6", "5", "2"], "Doublet");
        await same(() => counts(recs.Singlet.id), ["1", "", "1"], "Singlet");
        await same(() => counts(recs.Nullet.id), ["", "", ""], "nobody's");
        const s = wv._wvPeopleLibStats().get(recs.Doublet.id);
        assert.deepEqual([s.n, s.mine, s.groups, s.both, s.copies, s.thesis], [6, 5, 2, 1, 8, 1]);
        for (const r of Object.values(recs)) {
            const st = wv._wvPeopleLibStats().get(r.id), sum = wv._wvPeoplePaneWorks(r);
            assert.deepEqual([st.n, st.mine, st.groups, st.copies], [sum.works, sum.mine, sum.groups, sum.items], r.last + ": the list and the pane");
        }
    });

    it("the total first, then its two parts; whole titles at the default widths; what they count on the titles, the split on a total", async function () {
        await same(headKeys, ["name", ...COLS], "the columns");
        assert.deepEqual(COLS.map((c) => plain(label(c).textContent)), ["In Your Libraries", "My Library", "Group Libraries"]);
        for (const c of COLS) assert.isAtMost(label(c).scrollWidth, label(c).offsetWidth, c + ": its title whole");
        assert.deepEqual(COLS.map((c) => tip(label(c))), ["Papers in your libraries, each counted once", "Papers in My Library", "Papers in group libraries"]);
        assert.strictEqual(tip(cell(recs.Doublet.id, "papers")), "5 in My Library · 2 in group libraries · 1 in both");
        assert.strictEqual(tip(cell(recs.Singlet.id, "papers")), "0 in My Library · 1 in group libraries", "none in both: not said");
        assert.strictEqual(tip(cell(recs.Nullet.id, "papers")), "", "nothing counted, nothing said");
        // With Institution and PhD year beside them, and the right pane.
        await list({ papers: { shown: true }, papersMine: { shown: true }, papersGroups: { shown: true }, institution: { shown: true }, phd: { shown: true } });
        for (const c of COLS) assert.isAtMost(label(c).scrollWidth, label(c).offsetWidth, c + ": its title whole beside the others, in " + Math.round(q(".wv-pp-table").getBoundingClientRect().width) + " px");
    });

    it("the column menu: the same names, in the same order", async function () {
        const pop = wv._wvPeopleColMenu(win, null, 10, 10);
        const items = await wvT.waitFor(() => { const l = Array.from(win.document.querySelectorAll("#wv-pp-colmenu [data-wv-pp-colmenu^='papers']")); return l.length === 3 && l[0].getAttribute("label") ? l : null; }, 4000, 30);
        assert.isOk(items, "the menu");
        assert.deepEqual(items.map((m) => plain(m.getAttribute("label"))), ["In Your Libraries", "My Library", "Group Libraries"]);
        try { pop.hidePopup(); } catch (e) {}
    });

    it("sorted by the papers, not by the items", async function () {
        wv._wvPeopleColSortSet(win, "papersGroups", -1);
        await same(order, [recs.Doublet, recs.Singlet, recs.Nullet].map((r) => r.id), "group libraries, the most first");
        wv._wvPeopleColSortSet(win, "papers", 1);
        await same(order, [recs.Singlet, recs.Doublet, recs.Nullet].map((r) => r.id), "the total, the fewest first, none last");
        wv._wvPeopleColSortSet(win, "name", 1);
    });

    it("the order stored by a mere width is the new one; one chosen, then or since, stays", async function () {
        const was = ["name", "disagree", "institution", "country", "papersMine", "papersGroups", "papers", "phd", "advisor", "tags"];
        const stored = (keys) => { const o = Object.fromEntries(keys.map((k, i) => [k, { ordinal: i }])); o.papers.shown = true; o.papers.width = 130; return o; };
        await list(stored(was));
        await same(headKeys, ["name", ...COLS], "the default of before");
        assert.strictEqual(JSON.parse(String(Zotero.Prefs.get("weavero.people.columns"))).papers.width, 130, "its width kept");
        await list(stored(["papersGroups", ...was.filter((k) => k !== "papersGroups")]));
        await same(headKeys, ["papersGroups", "name", "papersMine", "papers"], "one chosen before");
        // The total dragged back after its parts, now: what the table stores then.
        await list(stored(was));
        wv._wvPeopleColStore(stored(was));
        wv._wvPeopleColRebuild(win);
        await same(headKeys, ["name", "papersMine", "papersGroups", "papers"], "one chosen since");
        await list({ papers: { shown: true } });
    });

    it("a researcher added after the libraries were read: counted by the same rule", async function () {
        const it = made[made.length - 1];
        it.setCreators([...it.getCreators(), { lastName: "Latelet", firstName: "Lea", creatorTypeID: Zotero.CreatorTypes.getID("author") }]);
        await it.saveTx();
        await wv._wvPeopleLibIndexBuild();
        const r = await wv._wvPeopleCreate("Latelet", "Lea");
        r.check = false;
        await wv._wvPeopleSave([r]);
        wv._wvPeopleTabRender(win);
        await same(() => counts(r.id), ["1", "", "1"], "Latelet");
        assert.isNotOk(wv._wvPeopleLibStats().get(r.id).counting);
        await wv._wvPeopleRemove(r.id);
    });

    if (outDir()) it("pictures: light and dark, wide and narrow", async function () {
        for (const dark of [false, true]) {
            Services.prefs.setIntPref(DARK, dark ? 1 : 0);
            for (const w of [1500, 1000]) {
                win.resizeTo(w, 900);
                await list({ papers: { shown: true }, papersMine: { shown: true }, papersGroups: { shown: true }, institution: { shown: true }, phd: { shown: true } });
                await settle();
                await png(w + "-" + (dark ? "dark" : "light"));
            }
        }
    });
});
