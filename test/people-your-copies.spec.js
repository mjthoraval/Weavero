/* global describe, it, before, after, assert, Zotero, wvT, Services, PathUtils, IOUtils */

// What you have and what is only online, on a researcher's page, said as in References (citehead140 part 2; MJT
// 2026-12-22 15:06: "there is a confusion in Weavero References, Cited by, Researcher publications, ... between the data
// in my library and the data available from online sources around it"): the mark of a paper held only in a group library
// has the library's badge, the mark of a doubtful match its dashes -- on the Publications, on Latest publications and on
// the researcher's Citing Papers --; a paper saved while the page is open, by another way than Weavero's Add, is matched
// (until then it showed twice: "not in your library" and, by the author's name, "Not in OpenAlex"); the Researchers
// table's library columns count a paper once, whatever its copies.
//
// The group is a local one of the runner's throwaway profile (a random id, never a real group's; the runner never
// syncs), erased at the end. Synthetic names, no network.

describe("Weavero \u2014 Researchers: your copies marked as in References", function () {
    this.timeout(120000);
    let wv, win, rec, group;
    const made = [];
    const root = () => wv._wvPeopleRootOf(win);
    const q = (sel) => { const r = root(); return r ? r.querySelector(sel) : null; };
    const probe = () => wv._wvPeopleWtProbe(win);
    const ids = () => (probe() || { ids: [] }).ids;
    const rowOf = (id) => q("[data-wv-pp-works='openalex'] .row[data-wv-pp-work='" + id + "']");
    const markOf = (r) => r.querySelector(".wv-pp-wmark");
    const LACK = "W8813001", GROUP = "W8813002", DOUBT = "W8813003", MINE = "W8813004";
    const TITLE = { [LACK]: "WV-TEST copies: rings under a falling drop", [GROUP]: "WV-TEST copies: jets held in a group", [DOUBT]: "WV-TEST copies: impact on a thin liquid film", [MINE]: "WV-TEST copies: waves of my own" };
    const add = async (libraryID, title, date, last, doi) => {
        const it = new Zotero.Item("journalArticle");
        it.libraryID = libraryID;
        it.setField("title", title);
        it.setField("date", date);
        if (doi) it.setField("DOI", doi);
        it.setCreators([{ firstName: "Rosa", lastName: last, creatorType: "author" }]);
        await it.saveTx();
        made.push(it);
        return it;
    };
    const settled = () => wvT.waitFor(() => (!wv._wvPpLibT && !wv._wvPpLibBuilding && !wv._wvPpLibStale ? true : null), 20000, 50);

    before(async function () {
        made.length = 0;   // a rerun alone runs this again: the first pass's are erased
        wv = wvT.plugin();
        for (const m of ["_wvPeopleTabOpen", "_wvPeopleTabClose", "_wvPeopleRootOf", "_wvPeopleCacheWrite", "_wvPeopleWtProbe", "_wvPeoplePaneFill", "_wvPeopleLibStats", "_wvCitingRow", "_wvPeopleViewOf"]) wvT.method(m);
        win = Zotero.getMainWindow();
        let uid = Zotero.Users.getCurrentUserID();
        if (!uid) { await Zotero.Users.setCurrentUserID(1); uid = 1; }
        if (!Zotero.Users.getName(uid)) await Zotero.Users.setName(uid, "WV Test User");
        const g = /** @type {any} */ (new Zotero.Group());
        g.id = Zotero.Utilities.rand(100000, 900000);
        g.name = "WV-TEST copies group";
        g.description = "";
        g.editable = true;
        g.filesEditable = true;
        g.version = Zotero.Utilities.rand(1000, 10000);
        await g.saveTx();
        group = g;
        const my = Zotero.Libraries.userLibraryID;
        await add(group.libraryID, TITLE[GROUP], "2024", "Copista", "10.5555/wv-copies-2");
        // Two different papers of one title, a year apart, by others: the publication below names no year.
        await add(my, TITLE[DOUBT], "2019", "Dubbio");
        await add(my, TITLE[DOUBT], "2020", "Dubbio");
        // One paper twice in My Library.
        await add(my, TITLE[MINE], "2022", "Copista", "10.5555/wv-copies-4");
        await add(my, TITLE[MINE], "2022", "Copista", "10.5555/wv-copies-4");
        // The papers just made are in References' index before the page's first draw (as people-wtable.spec.js).
        if (wv._wvRefsIx) {
            await wvT.waitFor(() => (wv._wvRefsFlushT || (wv._wvRefsPending && wv._wvRefsPending.size) ? true : null), 3000, 20);
            await wv._wvRefsFlush();
        }
        rec = await wv._wvPeopleCreate("Copista", "Rosa");
        rec.check = false;
        await wv._wvPeopleSave([rec]);
        const w = (id, doi, year, authors) => ({ id, doi, title: TITLE[id], year, venue: "WV-TEST Journal", authors, nAuthors: authors.length, type: "journalArticle", volume: "", issue: "", pages: "", cited: 1 });
        await wv._wvPeopleCacheWrite(rec.id, { v: 1, date: "2026-12-20T16:00:00.000Z", raw: {}, worksCount: 4, works: [
            w(LACK, "10.5555/wv-copies-1", 2025, ["Rosa Copista"]), w(GROUP, "10.5555/wv-copies-2", 2024, ["Rosa Copista"]),
            w(DOUBT, "", null, ["Rosa Dubbio", "Rosa Copista"]), w(MINE, "10.5555/wv-copies-4", 2022, ["Rosa Copista"]),
        ] });
        wv._wvPeopleTabOpen(win, { personID: rec.id });
        assert.isOk(await settled(), "the library index settled");
        assert.isOk(await wvT.waitFor(() => (rowOf(LACK) && rowOf(MINE) && rowOf(MINE).getAttribute("data-in") === "true" && rowOf(GROUP).getAttribute("data-in") === "true" ? true : null), 20000, 50), "the page with its publications");
    });

    after(async function () {
        try { wv._wvPeopleTabClose(win); } catch (e) {}
        try { if (rec) await wv._wvPeopleRemove(rec.id); } catch (e) {}
        for (const it of made) { try { await it.eraseTx(); } catch (e) {} }
        try { if (group) await group.eraseTx(); } catch (e) {}
        try { const ZT = win.Zotero_Tabs; ZT.select(ZT._tabs.find((t) => String(t.type).startsWith("library")).id); } catch (e) {}
    });

    /** The marks of `rowBy` (a list's rows by publication): References' badge and dashes, and their words. */
    const check = (rowBy, where) => {
        const m = {};
        for (const id of [LACK, GROUP, DOUBT, MINE]) { m[id] = markOf(rowBy(id)); assert.isOk(m[id], where + ": the mark of " + id); }
        assert.isOk(m[GROUP].querySelector(".wv-refs-libbadge"), where + ": held only in a group, the library's badge");
        // Seen, not only there: the dot at its full size, the badge's corner on it, nothing cutting it (1.4.0-citehead140.18:
        // no rule placed it here, the table's cell hid it and the pane's dot shrank to make room).
        const box = (el) => el.getBoundingClientRect(), dot = box(m[GROUP].querySelector("svg:not(.wv-refs-libbadge)")), badge = box(m[GROUP].querySelector(".wv-refs-libbadge"));
        assert.closeTo(dot.width, 10, 0.6, where + ": the dot's size, as the others'");
        assert.closeTo(badge.width, 9, 0.6, where + ": the badge's size");
        assert.deepEqual([Math.round(badge.left - dot.left), Math.round(badge.top - dot.top)], [4, 3], where + ": its corner on the dot");
        for (let p = m[GROUP]; p && p !== rowBy(GROUP).parentElement; p = p.parentElement) {
            if (win.getComputedStyle(p).overflowX === "visible") continue;
            assert.isTrue(badge.right <= box(p).right + 0.5 && badge.bottom <= box(p).bottom + 0.5, where + ": not cut by " + p.className);
        }
        assert.strictEqual(m[GROUP].getAttribute("title"), "Only in WV-TEST copies group, without a PDF.", where + ": which one");
        assert.isTrue(m[DOUBT].hasAttribute("data-wv-refs-uncertain"), where + ": two papers could be this one, the dashes");
        assert.match(m[DOUBT].getAttribute("title"), /\nSeveral items in your libraries could be this reference/, where + ": said, with the papers");
        for (const id of [LACK, MINE]) {
            assert.isNull(m[id].querySelector(".wv-refs-libbadge"), where + ": no badge on " + id);
            assert.isFalse(m[id].hasAttribute("data-wv-refs-uncertain"), where + ": no dashes on " + id);
        }
        assert.strictEqual(m[LACK].getAttribute("title"), "Not found in your libraries", where);
        assert.strictEqual(m[MINE].getAttribute("title"), "In your libraries, without a PDF", where);
    };

    it("the Publications: the badge of a copy held only in a group, the dashes of a doubtful match", async function () {
        check(rowOf, "Publications");
        // The last rows: the group's copy, yours, the doubtful one.
        const body = q("[data-wv-pp-works='openalex'] .virtualized-table-body");
        if (Services.env.exists("WV_TEST_OUT")) body.scrollTop = body.scrollHeight;
        await pictures("publications", () => q("[data-wv-pp-works='openalex'] .wv-pp-wtable"), [["normal", 0]]);
        body.scrollTop = 0;
    });

    it("the Researchers table counts a paper once in My Library and in the total, whatever its copies", async function () {
        const s = await wvT.waitFor(() => { const m = wv._wvPeopleLibStats(); const x = m && m.get(rec.id); return x && !x.counting ? x : null; }, 15000, 50);
        assert.isOk(s, "the counts");
        assert.strictEqual(s.copies, 3, "items: two copies and the group's");
        assert.deepEqual([s.n, s.mine, s.groups, s.both], [2, 1, 1, 0], "papers: all, My Library (its two copies are one), group libraries, both");
    });

    it("the researcher's Citing Papers: the same badge, the row's tooltip, a double-click and Enter through Zotero's own opening", function () {
        const it = made[0];
        const list = win.document.createElementNS("http://www.w3.org/1999/xhtml", "div");
        root().appendChild(list);
        const zp = win.ZoteroPane, had = Object.prototype.hasOwnProperty.call(zp, "viewItems"), real = zp.viewItems;
        const views = [];
        try {
            zp.viewItems = async (items, e) => { views.push([items[0].id, e.type]); };
            wv._wvCitingRow(win, list, { key: "L0/WVTEST00", title: "WV-TEST citing", authors: "", venue: "", date: "2024", first: "", type: "journalArticle", self: false, isNew: false, ct: "", c: { att: 1, ids: [it.id], cites: [] } });
            const row = list.querySelector("[data-wv-ct-row]");
            assert.isOk(markOf(row).querySelector(".wv-refs-libbadge"), "only in a group: the badge");
            assert.match(markOf(row).getAttribute("title"), /^Only in WV-TEST copies group/);
            assert.strictEqual(row.getAttribute("title"), "Double-click to view online", "no file here, a DOI");
            row.dispatchEvent(new win.MouseEvent("dblclick", { bubbles: true, cancelable: true, button: 0, detail: 2, view: win }));
            row.dispatchEvent(new win.KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
            assert.deepEqual(views, [[it.id, "dblclick"], [it.id, "keydown"]]);
        }
        finally { if (had) zp.viewItems = real; else delete zp.viewItems; list.remove(); }
    });

    it("a paper saved while the page is open, not through Weavero: found, once -- never \"not found\" and \"Not in OpenAlex\" side by side", async function () {
        assert.strictEqual(rowOf(LACK).getAttribute("data-in"), "false", "fixture: not yours yet");
        assert.lengthOf(ids(), 4, "fixture: four rows");
        const it = await add(Zotero.Libraries.userLibraryID, TITLE[LACK], "2025", "Copista", "10.5555/wv-copies-1");
        // The library index reads the new item and draws the page again (people.ts _wvPeopleLibWire).
        await wvT.waitFor(() => { const s = wv._wvPeopleLibStats(); const x = s && s.get(rec.id); return x && x.n === 4 ? true : null; }, 20000, 50);
        await wvT.waitFor(() => (rowOf(LACK) && rowOf(LACK).getAttribute("data-in") === "true" ? true : null), 10000, 50);
        assert.strictEqual(rowOf(LACK) && rowOf(LACK).getAttribute("data-in"), "true", "matched");
        assert.deepEqual(ids().filter((x) => !String(x).startsWith("W")), [], "no second row for it, by the author's name (item " + it.id + ")");
        assert.lengthOf(ids(), 4);
    });

    it("the side pane's Latest publications: the same marks", async function () {
        await it0Erase();
        const v = wv._wvPeopleViewOf(win);
        v.sel = null; v.view = "table"; v.checked = new Set(); v.paneSel = rec.id; v.pageEdit = false;
        wv._wvPeopleTabRender(win);
        const lat = () => q(".wv-pp-pane[data-wv-pp-person='" + rec.id + "'] [data-wv-pp-wk='latest']");
        const rowIn = (id) => lat() && lat().querySelector("[data-wv-pp-work='" + id + "']");
        assert.isOk(await wvT.waitFor(() => (rowIn(LACK) && rowIn(LACK).getAttribute("data-in") === "false" && rowIn(DOUBT) ? true : null), 20000, 50), "the pane's rows from OpenAlex");
        check(rowIn, "Latest publications");
        const front = await wvT.front(win);
        const sel = lat().querySelector(".wv-pp-wklatest");
        sel.focus();
        assert.isOk(await wvT.waitFor(() => (sel.matches("[aria-selected='true']:focus") ? true : null), 5000, 50), "selected by its focus (the window " + front + ", the row in the page: " + sel.isConnected + ")");
        for (const e of sel.querySelectorAll(".wv-ref-who, .wv-ref-title, .wv-ref-where")) assert.strictEqual(win.getComputedStyle(e).color, win.getComputedStyle(sel).color, "selected, in the row's ink: " + e.className);
        const cut = sel.querySelector(".wv-ref-what");
        assert.strictEqual(win.getComputedStyle(cut).webkitTextFillColor, win.getComputedStyle(sel).color, "and the \u2026 of its title");
        await pictures("latest", () => q(".wv-pp-pane [data-wv-pp-sec='latest']"), [["narrow", 240], ["normal", 380]]);
    });

    /** Pictures for the design review, light and dark, with WV_TEST_OUT only (as people-ipane-abstract.spec.js). */
    async function pictures(name, boxOf, widths) {
        if (!Services.env.exists("WV_TEST_OUT")) return;
        const out = PathUtils.join(Services.env.get("WV_TEST_OUT"), "citehead2-shots");
        const z = String(Services.appinfo.version).split(".")[0];
        await IOUtils.makeDirectory(out, { ignoreExisting: true, createAncestors: true });
        try {
            for (const [wide, px] of widths) {
                if (px) { Zotero.Prefs.set("weavero.people.pane", JSON.stringify({ w: px })); wv._wvPeopleTabRender(win); }
                for (const dark of [0, 1]) {
                    Services.prefs.setIntPref("ui.systemUsesDarkTheme", dark);
                    await wvT.sleep(900);   // fixed-wait: the pane read again, the theme's repaint.
                    const b = boxOf() && boxOf().getBoundingClientRect();
                    if (!b || !b.width) continue;
                    const first = boxOf().querySelector(".wv-pp-wklatest");
                    if (first && dark) first.dispatchEvent(new win.MouseEvent("mousedown", { bubbles: true, cancelable: true, button: 0, view: win }));
                    const bmp = await win.browsingContext.currentWindowGlobal.drawSnapshot(new win.DOMRect(b.left - 8, b.top - 4, b.width + 16, Math.min(b.height + 8, 500)), 2, "white");
                    const c = win.document.createElementNS("http://www.w3.org/1999/xhtml", "canvas");
                    c.width = bmp.width; c.height = bmp.height;
                    c.getContext("2d").drawImage(bmp, 0, 0);
                    const bin = atob(c.toDataURL("image/png").split(",")[1]);
                    await IOUtils.write(PathUtils.join(out, name + "-" + wide + "-" + (dark ? "dark" : "light") + "-z" + z + ".png"), Uint8Array.from(bin, (ch) => ch.charCodeAt(0)));
                }
            }
        }
        finally {
            Services.prefs.clearUserPref("ui.systemUsesDarkTheme");
            Zotero.Prefs.clear("weavero.people.pane");
        }
    }

    /** The paper saved by the test above taken out again: not yours, on the next drawing. */
    async function it0Erase() {
        const it = made.pop();
        await it.eraseTx();
        assert.isOk(await settled(), "the library index settled");
    }
});
