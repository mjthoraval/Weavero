/* global describe, it, before, after, assert, Zotero, wvT, PathUtils, IOUtils */

// A researcher being edited: no publications pane (editpubs140). MJT 2026-12-22 15:17: "When I edit a researcher, it is
// probably not relevant to show the publications pane". The bottom part and its handle are not drawn; leaving the edit
// mode, saved or cancelled, finds the same tab, split, search, selection and scroll again, with nothing looked up or
// matched for it; a Google Scholar address being typed there goes on in the Identifiers; a Publications window stays.
describe("Weavero — Researchers: the edit mode without the publications pane", function () {
    this.timeout(120000);
    let wv, win, rec, other;
    const undo = [];
    const storePath = () => PathUtils.join(Zotero.DataDirectory.dir, "weavero", "people.json");
    const q = (s) => { const r = wv._wvPeopleRootOf(win); return r ? r.querySelector(s) : null; };
    const main = () => q(".wv-pp-main[data-wv-pp-record='" + rec.id + "']");
    const mode = () => { const m = main(); return m && m.getAttribute("data-wv-pp-mode"); };
    const until = (f, what) => wvT.waitFor(() => (f() ? true : null), 10000, 40).then((r) => assert.isOk(r, what));
    const table = () => q(".wv-pp-bpane .wv-pp-wtable .virtualized-table-body");
    const popWin = () => wv._wvPpPopOf(win);
    const act = (a) => q("[data-wv-pp-act='" + a + "']");
    const stub = (name, fn) => { const own = Object.prototype.hasOwnProperty.call(wv, name), was = wv[name]; wv[name] = fn(was); undo.push(() => { if (own) wv[name] = was; else delete wv[name]; }); };
    const open = async () => {
        if (mode() === "edit") { await wv._wvPeoplePageEdit(win, false, "cancel"); }
        wv._wvPeopleTabOpen(win, { personID: rec.id });
        await until(() => mode() === "view" && q(".wv-pp-bpane .wv-pp-wtable .row"), "the page, its publications");
    };
    const edit = async () => { await wv._wvPeoplePageEdit(win, true); await until(() => mode() === "edit", "the edit mode"); };
    const noPane = (what) => {
        assert.isNull(q(".wv-pp-bpane, .wv-pp-works, .wv-pp-wgrid, .wv-pp-treepane, .wv-pp-notepane, .wv-pp-pophold"), what + ": nothing of the bottom part");
        assert.isNull(q(".wv-pp-main > .wv-split, .wv-pp-phandle"), what + ": nor its handle");
        assert.isFalse(main().hasAttribute("data-wv-pp-psplit"), what + ": nor the split");
    };

    before(async function () {
        wv = wvT.plugin();
        for (const m of ["_wvPeoplePageEdit", "_wvPeoplePtabSet", "_wvPeoplePtabOf", "_wvPpPopOpen", "_wvPpPopClose", "_wvPpPopOf", "_wvPeopleWorksInLib", "_wvPeopleProfileAsk", "_wvPeopleClipText", "_launchURL"]) wvT.method(m);
        win = Zotero.getMainWindow();
        try { await IOUtils.remove(storePath(), { ignoreAbsent: true }); } catch (e) {}
        wv._wvPeopleDB = null;
        await wv._wvPeopleLoad();
        rec = await wv._wvPeopleCreate("Editpub", "Ada");
        other = await wv._wvPeopleCreate("Otherpub", "Bo");
        for (const r of [rec, other]) {
            r.check = false;
            await wv._wvPeopleCacheWrite(r.id, { v: 1, date: "2026-12-22T07:00:00.000Z", raw: {}, worksCount: 60,
                works: Array.from({ length: 60 }, (_x, i) => ({ id: "W9915" + (r === rec ? 1 : 2) + String(100 + i), doi: "10.5555/wv-ep-" + r.id + "-" + i, title: "WV-TEST ep paper " + (i + 1), year: 2024 - Math.floor(i / 3),
                    venue: "Journal of Imaginary Flows", authors: ["Ada Editpub"], nAuthors: 1, type: "journalArticle", volume: "", issue: "", pages: "", cited: i })) });
        }
        rec.lines.push(...Array.from({ length: 24 }, (_x, i) => ({ fact: "web", value: "https://ep" + i + ".example/", source: "me", status: "chosen", date: "2026-12-20" })));
        // A left column longer than its place, in a low window too: it scrolls by itself (people-colscroll.ts).
        rec.custom = Array.from({ length: 30 }, (_x, i) => ({ id: "f" + i, label: "Field " + (i + 1), value: "Value " + (i + 1) }));
        await wv._wvPeopleSave([rec, other]);
        stub("_wvPeopleClipText", () => () => "");
    });

    after(async function () {
        for (const f of undo.reverse()) { try { f(); } catch (e) {} }
        try { if (popWin()) wv._wvPpPopClose(win); } catch (e) {}
        for (const p of ["weavero.people.psplit", "weavero.people.psplit.state", "weavero.people.pubsWindow", "weavero.people.cards.folded"]) { try { Zotero.Prefs.clear(p); } catch (e) {} }
        try { wv._wvPeopleTabClose(win); } catch (e) {}
        try { for (const r of wv._wvPeopleAllSync().slice()) await wv._wvPeopleRemove(r.id); } catch (e) {}
        try { await IOUtils.remove(storePath(), { ignoreAbsent: true }); } catch (e) {}
        wv._wvPeopleDB = null;
        try { const ZT = win.Zotero_Tabs; ZT.select(ZT._tabs.find((t) => String(t.type).startsWith("library")).id); } catch (e) {}
    });

    for (const how of ["done", "cancel"]) {
        it("no bottom part while editing; " + (how === "done" ? "Done" : "Cancel") + " brings back the split, the search, the selected paper and both scrolls, nothing matched again", async function () {
            Zotero.Prefs.set("weavero.people.psplit", 620);
            await open();
            const search = q("[data-wv-pp-wsearch]");
            search.value = "ep paper"; search.dispatchEvent(new win.Event("input", { bubbles: true }));
            await until(() => q(".wv-pp-bpane .wv-pp-wtable[data-wv-pp-wshown='60']"), "the search");
            await until(() => table() && table().scrollHeight > table().clientHeight + 200, "a list to scroll");
            const row = q(".wv-pp-bpane .wv-pp-wtable .row:nth-child(3)"), name = row.textContent;
            for (const t of ["mousedown", "mouseup", "click"]) row.dispatchEvent(new win.MouseEvent(t, { bubbles: true, cancelable: true, button: 0, detail: 1 }));
            await until(() => q(".wv-pp-bpane .wv-pp-wtable .row.selected"), "a paper selected");
            assert.strictEqual(q(".wv-pp-bpane .wv-pp-wtable .row.selected").textContent, name);
            table().scrollTop = 40;   // The paper stays in view: the list draws only the rows in it.
            await wvT.sleep(150);   // fixed-wait: the table's own scroll handler.
            // In a window of one column (the runner's own) the whole part scrolls, else each column.
            const part = () => [".wv-pp-ptop", ".wv-pp-track-profile"].map(q).find((e) => win.getComputedStyle(e).overflowY === "auto"), ptop = part();
            ptop.scrollTop = 60;
            const was = { split: main().getAttribute("data-wv-pp-psplit"), list: table().scrollTop, top: ptop.scrollTop, search: search.value };
            assert.isAbove(was.list, 30, "the list scrolled");
            assert.isAbove(was.top, 30, "the upper part scrolled");
            let matched = 0, asked = 0;
            const undoAt = undo.length;
            stub("_wvPeopleWorksInLib", (f) => (...a) => { matched++; return f.apply(wv, a); });
            stub("_wvPeopleRefresh", (f) => (...a) => { asked++; return f.apply(wv, a); });
            await edit();
            noPane("edit");
            assert.isOk(q("[data-wv-pp-sec='ids']") && q("[data-wv-pp-sec='links']"), "the cards to edit are there");
            assert.isTrue(await wv._wvPeoplePageEdit(win, false, how));
            try { await until(() => mode() === "view" && q(".wv-pp-bpane .wv-pp-wtable .row.selected"), "back, the paper still selected"); }
            catch (e) { const t = table(), pr = wv._wvPeopleWtProbe(win); throw new Error(/** @type {any} */ (e).message + " " + JSON.stringify({ mode: mode(), wsel: wv._wvPeopleViewOf(win).wsel, sel: pr && pr.sel, n: pr && pr.ids.length, rows: t && t.querySelectorAll(".row").length, first: t && (t.querySelector(".row") || {}).textContent, top: t && t.scrollTop, h: t && t.clientHeight, was })); }
            assert.strictEqual(q(".wv-pp-bpane .wv-pp-wtable .row.selected").textContent, name, "the same paper");
            assert.deepEqual({ split: main().getAttribute("data-wv-pp-psplit"), search: q("[data-wv-pp-wsearch]").value }, { split: was.split, search: was.search });
            assert.closeTo(table().scrollTop, was.list, 1, "the list where it was");
            const back = () => Math.abs(part().scrollTop - was.top) <= 1;
            await wvT.waitFor(() => (back() ? true : null), 2000, 30);
            assert.closeTo(part().scrollTop, was.top, 1, "the upper part where it was");
            assert.deepEqual([matched, asked], [0, 0], "nothing matched, nothing looked up");
            while (undo.length > undoAt) undo.pop()();
        });
    }

    // 64d1ce6ee: Done draws the list twice in one frame, the second time while it is a few px high: two rows. Zotero's
    // table, told only of a change of height between two frames (virtualized-table.jsx), drew no more. Here the same draw
    // with the list held at 1 px, its height back before the frame ends.
    it("the list drawn while it is a few px high has a row all the way down one frame later, before any scroll", async function () {
        Zotero.Prefs.set("weavero.people.psplit", 620);
        await open();
        const drawn = () => { const t = table(), rows = t ? t.querySelectorAll(".row") : []; return rows.length ? Math.round(rows[rows.length - 1].getBoundingClientRect().bottom - t.getBoundingClientRect().bottom) : NaN; };
        await until(() => drawn() >= 0, "fixture: rows down to the table's end");
        const list = Array.from(main().querySelectorAll("*")).map((el) => /** @type {any} */ (el)._wvList).find(Boolean), t = table(), full = t.clientHeight;
        assert.isOk(list, "fixture: the list's own redraw");
        t.style.setProperty("height", "1px", "important"); t.style.setProperty("flex", "none", "important");
        try { list.changed(); }
        finally { t.style.removeProperty("height"); t.style.removeProperty("flex"); }
        assert.deepEqual([table() === t, t.clientHeight], [true, full], "fixture: the same table at its height again");
        assert.isBelow(drawn(), 0, "fixture: only the first rows drawn, short of the end");
        assert.isOk(await wvT.waitFor(() => (drawn() >= 0 ? true : null), 3000, 40), "the last row drawn ends " + -drawn() + " px above the table's end, " + t.querySelectorAll(".row").length + " rows in " + full + " px");
    });

    it("the tab shown before is the tab shown after", async function () {
        await open();
        for (const t of ["tree", ...(wv._wvPpMapOn() ? ["map"] : []), "grants", "works"]) {
            wv._wvPeoplePtabSet(win, t);
            await edit();
            noPane(t);
            await wv._wvPeoplePageEdit(win, false, "done");
            await until(() => mode() === "view" && q(".wv-pp-bpane"), "back");
            assert.strictEqual(q(".wv-pp-bpane").getAttribute("data-wv-pp-ptab"), t);
        }
    });

    it("a Google Scholar address being typed on its line goes on in Add Profile, with Find on Google Scholar; Done keeps it", async function () {
        await open();
        const launched = [], undoAt = undo.length;
        stub("_launchURL", () => (u) => { launched.push(u); });
        // The profile's page (people-scholar.ts reads it before an address is saved): theirs, no request sent.
        stub("_wvPeopleScholarCheck", () => async (_id, user) => ({ check: { user, date: "2026-12-22", name: "Ada Editpub", position: "", fits: true, shared: 5, listed: 5, known: 60, titles: [] }, error: "" }));
        // Typed, the field still open.
        wv._wvPeopleProfileAsk(win, { id: rec.id, at: "gs" });
        await until(() => q("[data-wv-pp-sec='ids'] [data-wv-pp-ask='gs'] input"), "the field on Google Scholar's line");
        const inp = q("[data-wv-pp-ask='gs'] input");
        inp.value = "https://scholar.google.com/citations?user=AbCdEfGhIjKl"; inp.dispatchEvent(new win.Event("input", { bubbles: true }));
        await edit();
        const form = () => q("[data-wv-pp-sec='ids'] [data-wv-pp-ask='ids']");
        assert.isOk(form(), "in the Identifiers");
        assert.strictEqual(form().querySelector("input").value, "https://scholar.google.com/citations?user=AbCdEfGhIjKl");
        const all = wv._wvPeopleRootOf(win).querySelectorAll("[data-wv-pp-ask]");
        assert.strictEqual(all.length, 1, "one way, not two");
        assert.isOk(form().querySelector("[data-wv-pp-act='gs-find']"), "Find on Google Scholar");
        form().querySelector("[data-wv-pp-act='gs-find']").click();
        assert.match(String(launched[0]), /^https:\/\/scholar\.google\.com\/citations\?view_op=search_authors/);
        assert.isTrue(await wv._wvPeoplePageEdit(win, false, "done"));
        assert.deepEqual(wv._wvPeopleGetRec(rec.id).lines.filter((l) => l.fact === "scholar").map((l) => [l.value, l.source]), [["AbCdEfGhIjKl", "me"]]);
        // Known now: the form of another profile has no such search.
        await edit();
        act("prof-add").click();
        await until(() => form(), "Add Profile");
        assert.isNull(form().querySelector("[data-wv-pp-act='gs-find']"));
        await wv._wvPeoplePageEdit(win, false, "cancel");
        while (undo.length > undoAt) undo.pop()();
    });

    it("a Publications window open stays open, on the same researcher, its list and selection untouched", async function () {
        await open();
        wv._wvPpPopOpen(win);
        const body = () => { const w = popWin(); return w && !w.closed ? w.document.querySelector(".wv-pp-wtable") : null; };
        await until(() => body() && body().querySelector(".row"), "the window with its list");
        const w = popWin(), scroll = () => w.document.querySelector(".wv-pp-wtable .virtualized-table-body");
        await edit();
        noPane("edit");
        assert.strictEqual(popWin(), w, "the same window");
        await until(() => body() && body().querySelector(".row"), "its list");
        assert.strictEqual(wv._wvPpPopProbe(win).rec, rec.id);
        assert.isOk(scroll());
        await wv._wvPeoplePageEdit(win, false, "done");
        await until(() => mode() === "view", "back");
        assert.strictEqual(popWin(), w, "and after");
        wv._wvPpPopClose(win);
        await until(() => q(".wv-pp-bpane .wv-pp-wtable .row"), "brought back to the page");
    });

    it("another researcher opened from the edit mode: their page has its pane", async function () {
        await open();
        await edit();
        wv._wvPeopleTabOpen(win, { personID: other.id });
        await until(() => q(".wv-pp-main[data-wv-pp-record='" + other.id + "'][data-wv-pp-mode='view'] .wv-pp-bpane .wv-pp-wtable .row"), "their publications");
    });
});
