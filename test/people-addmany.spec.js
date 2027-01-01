/* global describe, it, before, after, afterEach, assert, Zotero, Services, PathUtils, IOUtils, ChromeUtils, wvT */

// Several publications of a researcher added at once (MJT 2026-12-31 06:36, "Build A & B", on the page of every place where a paper can
// be added): "Add N to “My Library”" in the right-click menu of several selected rows, as References has it. N counts the papers none of
// your libraries has and that can be looked up: by their DOI, else by their PubMed number. What Zotero looks up is answered here: nothing
// goes online.

describe("Weavero — Researchers: Add for several selected publications", function () {
    this.timeout(120000);
    const DARK = "ui.systemUsesDarkTheme";
    let wv, win, rec, MY, origSearch, origFind, unroom;
    const made = [], looked = [];
    const W = (i) => "W881420" + String(i).padStart(3, "0");
    const DOI = (i) => "10.5555/wv-ma-" + i;
    const txt = (el) => String((el && el.textContent) || "").replace(/[\u2068\u2069]/g, "");
    const plain = (s) => String(s || "").replace(/[\u2068\u2069]/g, "");
    const q = (sel) => { const r = wv._wvPeopleRootOf(win); return r ? r.querySelector(sel) : null; };
    const probe = (w) => wv._wvPeopleWtProbe(w || win);
    const panel = (w) => (w || win).document.getElementById("wv-am-panel");
    const menuOf = (w) => (w || win).document.getElementById("wv-pp-wmulti-menu");
    const entry = (m, act) => m && m.querySelector("[data-wv-pp-wmenu='" + act + "']");
    const acts = (m) => Array.from(m.children).map((c) => (c.localName === "menuseparator" ? "|" : c.getAttribute("data-wv-pp-wmenu") || c.localName));
    const titled = async () => { const s = /** @type {any} */ (new Zotero.Search()); s.libraryID = MY; s.addCondition("title", "contains", "WV-TEST ma"); return /** @type {any} */ (Zotero.Items).getAsync(await s.search()); };

    /** Zotero's lookup of an identifier (Zotero.Translate.Search), answered at once: the record of that DOI or PubMed number. */
    class FakeSearch {
        setIdentifier(id) { this.id = id; }
        async getTranslators() { return [{ label: "WV-TEST ma fake translator" }]; }
        setTranslator() {}
        async translate() {
            const v = this.id.DOI || this.id.PMID;
            looked.push(v);
            return [{ itemType: "journalArticle", title: "WV-TEST ma added " + v, DOI: this.id.DOI || "", ...(this.id.PMID ? { PMID: this.id.PMID } : {}), creators: [], tags: [], notes: [], attachments: [] }];
        }
    }

    /** The selection's menu in `w`, open, once the rows `ids` are selected there. */
    async function menuFor(ids, w) {
        const o = w || win, order = probe(o).ids;
        assert.isTrue(ids.every((id) => order.includes(id)), "fixture: the rows are listed");
        wv._wvPeopleWtSelect(o, ids.map((id) => order.indexOf(id)));
        assert.isOk(await wvT.waitFor(() => (probe(o).picked.length === ids.length ? true : null), 5000, 30), "fixture: selected");
        const m = await wvT.menuOpen(o, () => menuOf(o), () => wv._wvPeopleWtContext(o, o.screenX + 240, o.screenY + 240));
        assert.isOk(m, "the selection's menu: " + wvT.menuSaid);
        return m;
    }
    async function closeMenu(w) {
        const m = menuOf(w);
        if (m) { m.hidePopup(); await wvT.waitFor(() => (menuOf(w) && menuOf(w).state !== "closed" ? null : true), 3000, 20); }
    }
    /** The Add of `press()` over: its popup says how many were added. */
    async function added(press, w) {
        press();
        const rep = () => txt(panel(w) && panel(w).querySelector(".wv-am-report"));
        assert.isOk(await wvT.waitFor(() => (panel(w) && !panel(w).querySelector(".wv-am-acts [data-wv-am='cancel']") && /added/.test(rep()) && !/…|\.\.\./.test(rep()) ? true : null), 60000, 30), "over: " + rep());
        return rep();
    }
    async function clean() {
        await closeMenu();
        const p = panel();
        if (p) { p.hidePopup(); p.remove(); }
        const mine = new Set(made.map((it) => it.id));
        const gone = new Set();
        for (const it of await titled()) if (!mine.has(it.id)) { gone.add(it.id); await it.eraseTx(); }
        // The rows hold an erased paper until the library's index is read again, a moment later (people.ts LIB_REBUILD_MS): until then
        // the menu counts it as yours, so the next case would find no Add.
        if (gone.size) await wvT.waitFor(() => { const p = probe(); return !p || p.items.every((l) => !(l || []).some((id) => gone.has(id))) ? true : null; }, 20000, 50);
        looked.length = 0;
    }
    const page = async (n) => {
        wv._wvPeopleTabOpen(win, { personID: rec.id });
        assert.isOk(await wvT.waitFor(() => (q("[data-wv-pp-record='" + rec.id + "']") && probe() && probe().tree && probe().ids.length === n ? true : null), 20000, 50), "the page drawn: " + JSON.stringify(probe() && probe().ids.length));
    };
    const cache = (works) => wv._wvPeopleCacheWrite(rec.id, { v: 1, date: "2026-12-31T07:00:00.000Z", raw: {}, worksCount: works.length, works });
    const work = (i, title, o) => Object.assign({ id: W(i), doi: DOI(i), title, year: 2010 + (i % 15), venue: "Invented Letters", authors: ["Ines Quarrow"], nAuthors: 1, type: "journalArticle", volume: "", issue: "", pages: "", cited: i }, o);
    const FEW = () => [work(1, "WV-TEST ma film you have"), work(2, "WV-TEST ma sheet"), work(3, "WV-TEST ma foam"), work(4, "WV-TEST ma cells", { doi: "", pmid: "31234567" }), work(5, "WV-TEST ma talk", { doi: "" })];

    before(async function () {
        made.length = 0;   // a rerun alone runs this again: the first pass's are erased
        wv = wvT.plugin();
        for (const m of ["_wvPeopleWtContext", "_wvPeopleWtSelect", "_wvPeopleWtProbe", "_wvPeopleCacheWrite", "_wvPeopleTabOpen", "_wvAmAddMany", "_wvPpPopOpen"]) wvT.method(m);
        win = Zotero.getMainWindow();
        MY = Zotero.Libraries.userLibraryID;
        unroom = await wvT.room(win, 1500, 1000);
        await win.ZoteroPane.collectionsView.selectLibrary(MY);
        origSearch = Zotero.Translate.Search;
        Zotero.Translate.Search = FakeSearch;
        origFind = Zotero.Attachments.addAvailableFile;
        Zotero.Attachments.addAvailableFile = async () => false;
        const it = new Zotero.Item("journalArticle");
        it.libraryID = MY;
        it.setField("title", "WV-TEST ma film you have");
        it.setField("DOI", DOI(1));
        it.setField("date", "2011");
        it.setCreators([{ creatorType: "author", lastName: "Quarrow", firstName: "Ines" }]);
        await it.saveTx();
        made.push(it);
        if (wv._wvRefsIx) { await wvT.waitFor(() => (wv._wvRefsFlushT || (wv._wvRefsPending && wv._wvRefsPending.size) ? true : null), 3000, 20); await wv._wvRefsFlush(); }
        rec = await wv._wvPeopleCreate("Quarrow", "Ines");
        rec.check = false;
        await wv._wvPeopleSave([rec]);
        await cache(FEW());
        await wv._wvPeopleLibIndexBuild();
        await page(5);
    });
    after(async function () {
        try { await clean(); } catch (e) {}
        if (origSearch) Zotero.Translate.Search = origSearch;
        if (origFind) Zotero.Attachments.addAvailableFile = origFind;
        try { wv._wvAmFoldReset(); } catch (e) {}
        try { Services.prefs.clearUserPref(DARK); Services.prefs.clearUserPref("extensions.zotero.weavero.people.pubsWindow"); } catch (e) {}
        try { wv._wvPeopleTabClose(win); } catch (e) {}
        try { if (rec) await wv._wvPeopleRemove(rec.id); } catch (e) {}
        await wvT.erase(...made);
        try { const ZT = win.Zotero_Tabs; ZT.select(ZT._tabs.find((t) => String(t.type).startsWith("library")).id); } catch (e) {}
        try { if (unroom) await unroom(); } catch (e) {}
    });
    afterEach(clean);

    /** The whole screen in light and in dark, when the run keeps pictures: a menu or a popup is in no picture of the window. By the
     *  computer's own tool, where there is one. */
    async function shots(name) {
        if (!Services.env.exists("WV_TEST_OUT") || Services.appinfo.OS !== "Linux") return;
        const { Subprocess } = ChromeUtils.importESModule("resource://gre/modules/Subprocess.sys.mjs");
        const dir = PathUtils.join(Services.env.get("WV_TEST_OUT"), "addmany");
        await IOUtils.makeDirectory(dir, { createAncestors: true });
        try {
            for (const dark of [0, 1]) {
                Services.prefs.setIntPref(DARK, dark);
                await wvT.sleep(500);   // fixed-wait: the theme settles before the picture.
                const to = PathUtils.join(dir, name + (dark ? "-dark" : "-light") + "-z" + String(Services.appinfo.version).split(".")[0] + ".png");
                for (const [tool, args] of [["import", ["-window", "root", to]], ["scrot", ["-o", to]], ["ffmpeg", ["-loglevel", "error", "-y", "-f", "x11grab", "-i", Services.env.get("DISPLAY"), "-frames:v", "1", to]]]) {
                    let at = null;
                    try { at = await Subprocess.pathSearch(tool); } catch (e) { continue; }
                    const p = await Subprocess.call({ command: at, arguments: args, environmentAppend: true, stderr: "stdout" });
                    while (await p.stdout.readString());
                    await p.wait();
                    if (await IOUtils.exists(to)) break;
                }
            }
        }
        finally { Services.prefs.clearUserPref(DARK); }
    }

    it("one you have, two with a DOI, one with a PubMed number alone, one with neither: Add 3, in the words and with the icon of References; the three added, the last said to be skipped, yours not added again", async function () {
        const m = await menuFor([1, 2, 3, 4, 5].map(W));
        assert.deepEqual(acts(m), ["show-lib", "|", "add"]);
        assert.equal(plain(entry(m, "add").getAttribute("label")), "Add 3 to “My Library”");
        assert.include(entry(m, "add").getAttribute("image") || entry(m, "add").getAttribute("style") || "", "svg", "its icon");
        assert.isTrue(entry(m, "show-lib").classList.contains("zotero-menuitem-show-in-library"), "Show in Library has References' icon");
        await shots("menu");
        const rep = await added(() => { entry(m, "add").doCommand(); m.hidePopup(); });
        assert.match(rep, /\b3 added\b/);
        assert.include(rep, "1 skipped: not enough details to look up");
        assert.sameMembers(looked, [DOI(2), DOI(3), "31234567"]);
        const now = (await titled()).filter((x) => x.id !== made[0].id);
        assert.sameMembers(now.map((x) => x.getField("title")), looked.map((v) => "WV-TEST ma added " + v));
        await shots("panel");
        // The rows say so by themselves: the added papers are in your libraries.
        assert.isOk(await wvT.waitFor(() => { const p = probe(); return p && [W(2), W(3), W(4)].every((id) => (p.items[p.ids.indexOf(id)] || []).length) ? true : null; }, 15000, 100), "the three rows are yours now, the one with a PubMed number alone too: " + JSON.stringify(probe().items));
    });

    it("the same PubMed paper asked for again: already there, no second copy", async function () {
        await added(() => { void wv._wvAmAddMany(win, [{ ids: { doi: "", pmid: "31234567" }, hint: "a" }]); });
        const n = (await titled()).length;
        const job = await wv._wvAmAddMany(win, [{ ids: { doi: "", pmid: "31234567" }, hint: "a" }]);
        assert.deepEqual(job.parts.map((p) => p.state), ["duplicate"]);
        assert.equal((await titled()).length, n);
    });

    it("a PubMed number typed into a paper you have fills its circle; taken out, the circle is hollow again", async function () {
        const yours = () => { const p = probe(); return ((p && p.items[p.ids.indexOf(W(4))]) || []).slice(); };
        /** The page as it is after what was saved before: the library read again (people.ts LIB_REBUILD_MS), and drawn. */
        const settled = async (from) => {
            assert.isOk(await wvT.waitFor(() => (wv._wvPpLibIx && wv._wvPpLibIx.ver > from && !wv._wvPpLibT && !wv._wvPpLibBuilding ? true : null), 20000, 50), "fixture: the library read again");
            await wvT.sleep(400);   // fixed-wait: the drawing that follows it.
        };
        const it = new Zotero.Item("journalArticle"), v0 = wv._wvPpLibIx.ver;
        it.libraryID = MY;
        it.setField("title", "WV-TEST ma written otherwise by PubMed");
        it.setCreators([{ creatorType: "author", lastName: "Quarrow", firstName: "Ines" }]);
        await it.saveTx();
        await settled(v0);
        assert.deepEqual(yours(), [], "fixture: neither a DOI nor its title ties it to the publication");
        it.setField("PMID", "31234567");
        await it.saveTx();
        assert.isOk(await wvT.waitFor(() => (yours().includes(it.id) ? true : null), 15000, 50), "the number typed: it is yours, " + JSON.stringify(yours()));
        it.setField("PMID", "");
        await it.saveTx();
        assert.isOk(await wvT.waitFor(() => (yours().length ? null : true), 15000, 50), "the number taken out: " + JSON.stringify(yours()));
    });

    it("a paper deleted as soon as it was added: the page is not drawn again for it seconds later", async function () {
        const still = () => (!wv._wvPpLibT && !wv._wvPpLibBuilding && !wv._wvPpLibStale ? true : null);
        const it = new Zotero.Item("journalArticle");
        it.libraryID = MY;
        it.setField("title", "WV-TEST ma gone at once");
        await it.saveTx();
        const id = it.id;
        await it.eraseTx();
        assert.isOk(await wvT.waitFor(still, 20000, 50), "fixture: the library read again");
        await wvT.sleep(400);   // fixed-wait: the drawing that follows it.
        const proto = Object.getPrototypeOf(wv), t0 = Date.now(), drawn = [];
        wv._wvPeopleRenderAll = function (...a) { drawn.push(Date.now() - t0); return proto._wvPeopleRenderAll.apply(this, a); };
        try {
            wv._wvAmMarksSoon(id);
            await wvT.sleep(7000);   // fixed-wait: it was waited for thirty times 200 ms
        }
        finally { delete wv._wvPeopleRenderAll; }
        assert.deepEqual(drawn, [], "drawn again, ms later");
    });

    /** `n` papers in the References index already, and the page still: what is drawn from now on is drawn for _wvAmMarksSoon alone. */
    async function indexed(n) {
        const ids = [];
        for (let i = 0; i < n; i++) {
            const it = new Zotero.Item("journalArticle");
            it.libraryID = MY;
            it.setField("title", "WV-TEST ma indexed " + i);
            await it.saveTx();
            ids.push(it.id);
        }
        assert.isOk(await wvT.waitFor(() => (wv._wvRefsIx && ids.every((id) => wv._wvRefsIx.items.has(id)) && !wv._wvPpLibT && !wv._wvPpLibBuilding && !wv._wvPpLibStale ? true : null), 20000, 50), "fixture: indexed, and the library read again");
        await wvT.sleep(400);   // fixed-wait: the drawing that follows it.
        return ids;
    }
    /** The page's drawings from now on, ms after now; `end()` stops the count. */
    function drawings() {
        const proto = Object.getPrototypeOf(wv), t0 = Date.now(), at = [];
        wv._wvPeopleTabRender = function (...a) { at.push(Date.now() - t0); return proto._wvPeopleTabRender.apply(this, a); };
        return { at, end: () => { delete wv._wvPeopleTabRender; } };
    }

    it("papers that come into the index together: the page is drawn once for all of them, not once for each", async function () {
        const ids = await indexed(8), drawn = drawings();
        try {
            for (const id of ids) wv._wvAmMarksSoon(id);
            await wvT.sleep(2000);   // fixed-wait: each was looked for every 200 ms
        }
        finally { drawn.end(); }
        assert.lengthOf(drawn.at, 1, "drawn, ms later: " + JSON.stringify(drawn.at));
    });

    it("a paper that comes into the index later than another: neither waits for the other, and both are drawn", async function () {
        const [soon, late] = await indexed(2), items = wv._wvRefsIx.items, kept = items.get(late), drawn = drawings();
        try {
            items.delete(late);
            wv._wvAmMarksSoon(late);
            wv._wvAmMarksSoon(soon);
            assert.isOk(await wvT.waitFor(() => (drawn.at.length ? true : null), 3000, 20), "drawn for the first");
            await wvT.sleep(600);   // fixed-wait: three more looks at an index without the other
            assert.lengthOf(drawn.at, 1, "nothing new to draw: " + JSON.stringify(drawn.at));
            items.set(late, kept);
            assert.isOk(await wvT.waitFor(() => (drawn.at.length > 1 ? true : null), 3000, 20), "drawn for the other");
            await wvT.sleep(600);   // fixed-wait: three more looks, had the wait gone on
            assert.lengthOf(drawn.at, 2, "drawn, ms later: " + JSON.stringify(drawn.at));
        }
        finally { drawn.end(); if (!items.has(late)) items.set(late, kept); }
    });

    it("the right-click of one paper with a PubMed number alone has Add too", async function () {
        const order = probe().ids;
        wv._wvPeopleWtSelect(win, [order.indexOf(W(4))]);
        assert.isOk(await wvT.waitFor(() => (probe().picked.length === 1 ? true : null), 3000, 30));
        const get = () => win.document.getElementById("wv-am-work-menu");
        const m = await wvT.menuOpen(win, get, () => wv._wvPeopleWtContext(win, win.screenX + 240, win.screenY + 240));
        assert.isOk(m, "its menu: " + wvT.menuSaid);
        try { assert.isOk(m.querySelector("#wv-am-entry"), "Add to “My Library”"); }
        finally { m.hidePopup(); }
    });

    it("only papers you have, or with nothing to look them up by: no Add and no line above it", async function () {
        const m = await menuFor([W(1), W(5)]);
        assert.deepEqual(acts(m), ["show-lib"]);
    });

    it("by the keyboard: the Menu key opens the same menu, Down and Enter add", async function () {
        const order = probe().ids;
        wv._wvPeopleWtSelect(win, [order.indexOf(W(2)), order.indexOf(W(3))]);
        assert.isOk(await wvT.waitFor(() => (probe().picked.length === 2 ? true : null), 3000, 30));
        const vt = q("[data-wv-pp-works='openalex'] .wv-pp-wtable .virtualized-table");
        const m = await wvT.menuOpen(win, () => menuOf(), () => { vt.focus(); vt.dispatchEvent(new win.KeyboardEvent("keydown", { key: "ContextMenu", bubbles: true, cancelable: true })); });
        assert.isOk(m, "the menu: " + wvT.menuSaid);
        assert.deepEqual(acts(m), ["show-lib", "|", "add"], "the same entries, none of the two being yours: " + JSON.stringify(probe().items));
        // macOS draws a right-click menu itself (nsXULPopupManager.cpp, ShowPopupAsNativeMenu): a key made by a test goes to the table under
        // it. The opening by the Menu key and the entries are held there; Add is then chosen as macOS does it, by its command.
        if (Zotero.isMac) {
            assert.match(await added(() => { m.querySelector("[data-wv-pp-wmenu='add']").doCommand(); m.hidePopup(); }), /^2 added$/);
            return;
        }
        const on = () => m.querySelector("[_moz-menuactive]");
        const act = (e) => (e ? e.getAttribute("data-wv-pp-wmenu") : "none"), seen = [];
        const now = () => act(on()) + " (menu " + m.state + (m.isConnected ? "" : ", gone") + ", row " + probe().sel + ", focus " + (win.document.activeElement && (win.document.activeElement.id || win.document.activeElement.className || win.document.activeElement.localName)) + ", in front " + (Services.focus.activeWindow === win) + ")";
        seen.push(Array.from(m.children).map((c) => act(c) + (c.getAttribute("disabled") === "true" ? " greyed" : "")).join(","), now());
        for (let i = 0; i < 3 && act(on()) !== "add"; i++) {
            wvT.realKey(win, "ArrowDown");
            await wvT.waitFor(() => (act(on()) === "add" ? true : null), 700, 10);
            seen.push(now());
        }
        assert.equal(act(on()), "add", "Down reaches Add: " + seen.join(" | "));
        assert.match(await added(() => wvT.realKey(win, "Enter")), /^2 added$/);
    });

    it("from the Publications' own window: its menu, and the popup over it", async function () {
        wv._wvPpPopOpen(win);
        const w = await wvT.waitFor(() => { const x = wv._wvPpPopOf(win), p = x && probe(x); return p && p.tree && p.ids.length === 5 ? x : null; }, 20000, 50);
        assert.isOk(w, "the window's table");
        try {
            const m = await menuFor([W(2), W(3)], w);
            assert.equal(plain(entry(m, "add").getAttribute("label")), "Add 2 to “My Library”");
            assert.match(await added(() => { entry(m, "add").doCommand(); m.hidePopup(); }, w), /^2 added$/);
            assert.notOk(panel(), "not over the main window");
        }
        finally {
            w.close();
            assert.isOk(await wvT.waitFor(() => (w.closed && !wv._wvPpPopOf(win) ? true : null), 8000, 50), "the window closed");
            Services.prefs.clearUserPref("extensions.zotero.weavero.people.pubsWindow");
            await page(5);
        }
    });

    it("from a second main window: into the collection selected there", async function () {
        const col = /** @type {any} */ (new Zotero.Collection());
        col.libraryID = MY;
        col.name = "WV-TEST ma collection";
        await col.saveTx();
        const w = await wvT.openMainWindow();
        assert.isOk(w, "a second window");
        try {
            await w.ZoteroPane.collectionsView.selectCollection(col.id);
            wv._wvPeopleTabOpen(w, { personID: rec.id });
            assert.isOk(await wvT.waitFor(() => { const p = probe(w); return p && p.tree && p.ids.length === 5 ? true : null; }, 20000, 50), "its table");
            const m = await menuFor([W(2), W(3)], w);
            assert.equal(plain(entry(m, "add").getAttribute("label")), "Add 2 to “WV-TEST ma collection”");
            assert.match(await added(() => { entry(m, "add").doCommand(); m.hidePopup(); }, w), /^2 added$/);
            assert.lengthOf(col.getChildItems(true), 2, "in that collection");
        }
        finally {
            try { wv._wvPeopleTabClose(w); } catch (e) {}
            await wvT.closeMainWindowsBut([win]);
            await wvT.erase(col);
        }
    });

    it("fifty at once: all added, each once; how long it takes, and how long the window is held", async function () {
        const N = 50, works = Array.from({ length: N }, (_, k) => work(100 + k, "WV-TEST ma many " + k));
        await cache(works);
        wv._wvPeopleTabClose(win);
        await page(N + 1);   // and the one you have, by the author's name
        const m = await menuFor(works.map((x) => x.id));
        assert.equal(plain(entry(m, "add").getAttribute("label")), "Add 50 to “My Library”");
        let last = win.performance.now(), held = 0, draws = 0;
        const beat = win.setInterval(() => { const t = win.performance.now(); held = Math.max(held, t - last); last = t; }, 10);
        const all = wv._wvPeopleRenderAll, own = Object.prototype.hasOwnProperty.call(wv, "_wvPeopleRenderAll");
        wv._wvPeopleRenderAll = function (...a) { draws++; return all.apply(this, a); };
        const t0 = Date.now();
        try {
            const rep = await added(() => { entry(m, "add").doCommand(); m.hidePopup(); });
            const ms = Date.now() - t0;
            assert.match(rep, /^50 added$/);
            assert.lengthOf(looked, N);
            assert.equal(new Set(looked).size, N, "each once");
            this.test.title += " [" + (ms / 1000).toFixed(1) + " s, held " + Math.round(held) + " ms at most, the page drawn " + draws + " times]";
            Zotero.debug("[Weavero] people-addmany fifty: " + ms + " ms, held " + Math.round(held) + " ms, drawn " + draws);
        }
        finally {
            win.clearInterval(beat);
            if (own) wv._wvPeopleRenderAll = all; else delete wv._wvPeopleRenderAll;
            await clean();
            await cache(FEW());
            wv._wvPeopleTabClose(win);
            await page(5);
        }
    });
});
