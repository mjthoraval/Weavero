/* global describe, it, before, after, assert, Zotero, wvT, PathUtils, IOUtils */

// Citing my work, the "Citing Works" section on the You record (src/modules/citing.ts;
// plan work/my-citations-mvp-plan-2026-12-06.md M-f, M-h..M-k, approved by MJT
// 2026-12-06): the works of your libraries that cite your counted papers, from the
// LOCAL Cited by index, newest first by month, new ones bold (Zotero's unread weight);
// Mark as Seen on a row, Mark All as Seen on what the funnel and the search show; the
// Publications toolbar's pieces (search, Sort, Weavero's funnel: New, Self -- Alt+click
// hides --, Type, Since); 60 rows then "N more"; the empty states; File -> Citing My
// Work; two main windows (each its own view, the seen state shared).
//
// The fixture: one paper of mine, M (counted by its library key: no OpenAlex cache, no
// matcher involved), and 65 citing items in My Library -- C0 a thesis and C1 an article
// published 5 and 10 days ago, C2 a thesis 20 days ago (new at the first look), C3 by
// me (a self-citation, 200 days ago), C4..C64 articles 100 to 700 days old -- each
// "citing" M through a seeded Cited by index (lib wvCbIndexNew + wvCbPut, as
// cited-by.spec.js seeds one). The plugin's own index is set aside for the file.

describe("Weavero — Citing my work: the Citing Works section", function () {
    this.timeout(180000);
    let wv, lib, win, you, M, cits = [], ixSaved, passedSaved, ix;
    const made = [];
    const storePath = () => PathUtils.join(Zotero.DataDirectory.dir, "weavero", "people.json");
    const citingDir = () => PathUtils.join(Zotero.DataDirectory.dir, "weavero", "citing");
    const rootOf = (w) => wv._wvPeopleRootOf(w);
    const q = (sel, w) => { const r = rootOf(w || win); return r ? r.querySelector(sel) : null; };
    const qa = (sel, w) => { const r = rootOf(w || win); return r ? Array.from(r.querySelectorAll(sel)) : []; };
    const sec = (w) => q("[data-wv-pp-sec='citing']", w);
    const rows = (w) => qa("[data-wv-pp-sec='citing'] [data-wv-ct-row]", w);
    const keyOf = (it) => "L" + it.libraryID + "/" + it.key;
    const ago = (d) => { const t = new Date(Date.now() - d * 86400000); return t.toISOString().slice(0, 10); };
    // An async predicate: wvT.waitFor would stop at its promise (tests.md).
    const until = async (fn, ms) => { const b = wvT.budget(ms || 5000); while (!(await fn()) && !b.over()) await wvT.sleep(50); };

    async function mk(type, title, date, last) {
        const it = new Zotero.Item(type);
        it.setField("title", title);
        if (date) it.setField("date", date);
        it.setCreators([{ firstName: last === "Selftest" ? "Wv" : "A.", lastName: last || "Citer", creatorType: "author" }]);
        await it.saveTx();
        made.push(it);
        return it;
    }

    async function redraw(w) {
        wv._wvPeopleTabOpen(w || win, { personID: you.id });
        return wvT.waitFor(() => { const s = sec(w); return s && s.getAttribute("data-wv-ct-state") ? s : null; }, 15000);
    }

    before(async function () {
        wv = wvT.plugin();
        lib = wvT.lib();
        for (const m of ["_wvCitingRenderSec", "_wvCitingAfterPass", "_wvCitingStoreRead", "_wvCitingStoreRemove", "_wvCitingMarkSeen", "_wvCitingMarkAllSeen", "_wvCitingOpenFromMenu"]) wvT.method(m);
        if (typeof lib.wvCbIndexNew !== "function") wvT.absent("lib.wvCbIndexNew");
        win = Zotero.getMainWindow();
        try { await IOUtils.remove(storePath(), { ignoreAbsent: true }); } catch (e) {}
        try { await IOUtils.remove(citingDir(), { recursive: true, ignoreAbsent: true }); } catch (e) {}
        wv._wvPeopleDB = null;
        await wv._wvPeopleLoad();
        M = await mk("journalArticle", "WV-CT my paper on drop impact", "2012-03-01", "Selftest");
        cits = [];
        cits.push(await mk("thesis", "WV-CT citer 0 a thesis on splashing", ago(5)));
        cits.push(await mk("journalArticle", "WV-CT citer 1 an article on bubbles", ago(10)));
        cits.push(await mk("thesis", "WV-CT citer 2 another thesis on jets", ago(20)));
        cits.push(await mk("journalArticle", "WV-CT citer 3 my own later work", ago(200), "Selftest"));
        for (let i = 4; i < 65; i++) cits.push(await mk("journalArticle", "WV-CT citer " + i + " an older article", ago(100 + i * 10)));
        // This Is Me starts a Citing diff it does not await (people.ts _wvPeopleSetFlag): under
        // load it ran on into the seeded index below and took a baseline after the "still
        // being read" test had cleared the pass (Z11 final1, 2026-12-06, 22 s of lag). The
        // setup's diffs are tracked here and settled before the seeding.
        const inflight = new Set();
        const afterPass = wv._wvCitingAfterPass;
        wv._wvCitingAfterPass = function () {
            const p = afterPass.apply(this, arguments);
            inflight.add(p);
            p.then(() => inflight.delete(p), () => inflight.delete(p));
            return p;
        };
        you = await wv._wvPeopleCreate("Selftest", "Wv");
        await wv._wvPeopleSetFlag(you.id, "self", true);
        you.own = { add: ["item:" + M.libraryID + "/" + M.key], drop: [] };
        await wv._wvPeopleSave([you]);
        // No real Cited by pass over the seeded index: the 66 saves above schedule one,
        // and it drops every record whose attachment does not exist -- the rows went
        // to "none" mid-file on Zotero 10 (green3, 2026-12-06). A pass under way or a
        // load in flight ends first; the stub is the instance's own, deleted after.
        await until(() => !wv._wvCbRunning, 60000);
        if (wv._wvCbLoading) { try { await wv._wvCbLoading; } catch (e) {} }
        wv._wvCbPass = function () { return Promise.resolve(); };
        // A diff still under way -- the setup's, or one a real pass's end started before the
        // stub -- ends at its next epoch check and writes nothing (citing.ts, "nothing written
        // after a reset"); what one wrote before that goes with the record's store.
        wv._wvCbEpoch = (wv._wvCbEpoch || 0) + 1;
        await Promise.allSettled([...inflight]);
        delete wv._wvCitingAfterPass;
        await wv._wvCitingStoreRemove(you.id);
        ixSaved = wv._wvCbIx; passedSaved = wv._wvCbPassedGen;
        ix = lib.wvCbIndexNew();
        let att = 990000;
        for (const c of cits) lib.wvCbPut(ix, att++, { s: "ft:1:1", src: "ft", p: c.id, l: c.libraryID, g: 1, c: [[0, M.id]] });
        wv._wvCbIx = ix;
        wv._wvCbPassedGen = ix.gen;
    });

    after(async function () {
        try { wv._wvPeopleTabClose(win); } catch (e) {}
        wv._wvCbIx = ixSaved; wv._wvCbPassedGen = passedSaved;
        delete wv._wvCbPass;
        delete wv._wvCitingAfterPass;
        try { for (const r of wv._wvPeopleAllSync().slice()) await wv._wvPeopleRemove(r.id); } catch (e) {}
        try { await IOUtils.remove(storePath(), { ignoreAbsent: true }); } catch (e) {}
        try { await IOUtils.remove(citingDir(), { recursive: true, ignoreAbsent: true }); } catch (e) {}
        wv._wvPeopleDB = null;
        for (const it of made) { try { await it.eraseTx(); } catch (e) {} }
        try { const ZT = win.Zotero_Tabs; ZT.select(ZT._tabs.find((t) => String(t.type).startsWith("library")).id); } catch (e) {}
    });

    describe("the empty states", function () {
        it("Cited by off", async function () {
            await wvT.withPref("weavero.referencesCitedBy", false, async () => {
                const s = await redraw();
                assert.strictEqual(s.getAttribute("data-wv-ct-state"), "off");
                assert.isOk(s.querySelector("[data-wv-ct-empty='off']"));
            });
        });
        it("the library still being read (no full Cited by pass yet): no diff, the section says so", async function () {
            wv._wvCbPassedGen = 0;
            try {
                await wv._wvCitingAfterPass();
                const st = await wv._wvCitingStoreRead(you.id);
                assert.isNull(st.base, "no baseline from a half-built index");
                const s = await redraw();
                assert.strictEqual(s.getAttribute("data-wv-ct-state"), "reading");
            }
            finally { wv._wvCbPassedGen = ix.gen; }
        });
        it("no paper counted yet", async function () {
            const own = you.own;
            you.own = { add: [], drop: [] };
            await wv._wvPeopleSave([you]);
            try {
                const s = await redraw();
                assert.strictEqual(s.getAttribute("data-wv-ct-state"), "nocounted");
                assert.isOk(s.querySelector("[data-wv-ct-empty='nocounted']"));
            }
            finally { you.own = own; await wv._wvPeopleSave([you]); }
        });
    });

    describe("with the index read once (the first look)", function () {
        before(async function () {
            await wv._wvCitingAfterPass();
        });

        it("the first look: the last 90 days new (3), older seen", async function () {
            const st = await wv._wvCitingStoreRead(you.id);
            assert.isOk(st.base, "baseline taken");
            assert.strictEqual(Object.keys(st.citers).length, 65);
            const fresh = Object.keys(st.citers).filter((k) => !st.citers[k].seen).sort();
            assert.deepEqual(fresh, [keyOf(cits[0]), keyOf(cits[1]), keyOf(cits[2])].sort());
        });

        it("rows newest first under month heads, new ones bold, the count in the title", async function () {
            const s = await redraw();
            assert.strictEqual(s.getAttribute("data-wv-ct-state"), "rows");
            const r = rows();
            assert.strictEqual(r[0].getAttribute("data-wv-ct-row"), keyOf(cits[0]), "newest first");
            assert.strictEqual(r[1].getAttribute("data-wv-ct-row"), keyOf(cits[1]));
            assert.isOk(s.querySelector("[data-wv-ct-month]"), "month heads");
            const heads = Array.from(s.querySelectorAll("[data-wv-ct-month]")).map((h) => h.getAttribute("data-wv-ct-month"));
            assert.strictEqual(heads[0], ago(5).slice(0, 7));
            assert.strictEqual(qa("[data-wv-ct-row].wv-ct-new").length, 3);
            assert.equal(win.getComputedStyle(r[0].querySelector(".wv-ct-title")).fontWeight, "600");
            const t = s.querySelector("[data-wv-ct-count]");
            assert.strictEqual(t.getAttribute("data-wv-ct-count"), "65");
            assert.strictEqual(t.getAttribute("data-wv-ct-new"), "3");
        });

        it("60 rows, then \"5 more\"", async function () {
            assert.strictEqual(rows().length, 60);
            const more = q("[data-wv-ct-more]");
            assert.isOk(more);
            assert.match(more.textContent, /5/);
            more.click();
            await wvT.waitFor(() => rows().length === 65, 5000);
            assert.strictEqual(rows().length, 65);
        });

        it("self: the row of a work with my name among its authors says so", function () {
            const r = q("[data-wv-ct-row='" + keyOf(cits[3]) + "']");
            assert.isOk(r);
            assert.strictEqual(r.getAttribute("data-wv-ct-self"), "true");
            assert.isOk(r.querySelector("[data-wv-ct-selfmark]"));
            assert.strictEqual(q("[data-wv-ct-row='" + keyOf(cits[1]) + "']").getAttribute("data-wv-ct-self"), "false");
        });

        it("✓ on a row: Mark as Seen, then Mark as Unseen", async function () {
            const k = keyOf(cits[1]);
            const btn = q("[data-wv-ct-row='" + k + "'] [data-wv-ct-seen]");
            assert.isOk(btn);
            assert.strictEqual(btn.getAttribute("aria-pressed"), "false");
            btn.click();
            await until(async () => (await wv._wvCitingStoreRead(you.id)).citers[k].seen === true);
            assert.strictEqual((await wv._wvCitingStoreRead(you.id)).citers[k].seen, true);
            await wvT.waitFor(() => { const r = q("[data-wv-ct-row='" + k + "']"); return r && !r.classList.contains("wv-ct-new"); }, 5000);
            q("[data-wv-ct-row='" + k + "'] [data-wv-ct-seen]").click();
            await wvT.waitFor(() => { const r = q("[data-wv-ct-row='" + k + "']"); return r && r.classList.contains("wv-ct-new"); }, 5000);
            assert.strictEqual((await wv._wvCitingStoreRead(you.id)).citers[k].seen, false);
        });

        it("the funnel: New, Type, Self (Alt+click hides); Mark All as Seen acts on what it shows", async function () {
            const f = q("[data-wv-ct-funnel]");
            assert.isOk(f, "the funnel");
            f.click();
            const pop = await wvT.waitFor(() => win.document.getElementById("wv-ct-filter-popup"), 5000);
            assert.isOk(pop, "Weavero's filter popup");
            const tile = (k, v) => pop.querySelector("[data-wv-ct-fkey='" + k + "'][data-wv-ct-fval='" + v + "']");
            tile("new", "1").click();
            await wvT.waitFor(() => rows().length === 3, 5000);
            assert.strictEqual(rows().length, 3, "New: the 3 new ones");
            tile("new", "1").click();
            await wvT.waitFor(() => rows().length > 3, 5000);
            const alt = new win.MouseEvent("click", { bubbles: true, altKey: true });
            tile("self", "1").dispatchEvent(alt);
            await wvT.waitFor(() => !q("[data-wv-ct-row='" + keyOf(cits[3]) + "']"), 5000);
            assert.isNotOk(q("[data-wv-ct-row='" + keyOf(cits[3]) + "']"), "Alt+click on Self hides self-citations");
            tile("self", "1").dispatchEvent(new win.MouseEvent("click", { bubbles: true, altKey: true }));
            // Type: theses only, then Mark All as Seen: the two theses seen, the article C1 stays new.
            tile("type", "thesis").click();
            await wvT.waitFor(() => rows().length === 2, 5000);
            assert.deepEqual(rows().map((r) => r.getAttribute("data-wv-ct-row")).sort(), [keyOf(cits[0]), keyOf(cits[2])].sort());
            await wv._wvCitingMarkAllSeen(win);
            const st = await wv._wvCitingStoreRead(you.id);
            assert.strictEqual(st.citers[keyOf(cits[0])].seen, true);
            assert.strictEqual(st.citers[keyOf(cits[2])].seen, true);
            assert.strictEqual(st.citers[keyOf(cits[1])].seen, false, "not shown: left as it was");
            tile("type", "thesis").click();
            wv._wvCitingFunnelClose(win);
        });

        it("the search narrows the rows; nothing matching says so", async function () {
            const s = q("[data-wv-ct-search]");
            assert.isOk(s);
            s.value = "another thesis";
            s.dispatchEvent(new win.Event("input", { bubbles: true }));
            await wvT.waitFor(() => rows().length === 1, 5000);
            assert.strictEqual(rows()[0].getAttribute("data-wv-ct-row"), keyOf(cits[2]));
            s.value = "zzzz no such words";
            s.dispatchEvent(new win.Event("input", { bubbles: true }));
            assert.isOk(await wvT.waitFor(() => q("[data-wv-ct-empty='nomatch']"), 5000));
            s.value = "";
            s.dispatchEvent(new win.Event("input", { bubbles: true }));
            await wvT.waitFor(() => rows().length >= 60, 5000);
        });

        it("File -> Citing My Work: the tab on You, at the section", async function () {
            wv._wvPeopleTabClose(win);
            await wv._wvCitingOpenFromMenu(win);
            const s = await wvT.waitFor(() => sec(), 15000);
            assert.isOk(s, "the section");
            assert.strictEqual(wv._wvPeopleViewOf(win).sel, you.id, "on You");
            const t = wv._wvPeopleTabOf(win);
            assert.strictEqual(win.Zotero_Tabs.selectedID, t.id, "the tab selected");
            const menus = wv._wvMenubarMenus && wv._wvMenubarMenus.file;
            assert.isOk(menus && menus.some((m) => m.l10nID === "weavero-menu-file-citing"), "the File menu's entry");
        });

        it("two main windows: each its own view of the section, the seen state shared", async function () {
            const w2 = await wvT.openMainWindow();
            assert.isOk(w2, "a second main window");
            try {
                win.focus();
                await redraw(w2);
                const s1 = q("[data-wv-ct-search]");
                s1.value = "older article";
                s1.dispatchEvent(new win.Event("input", { bubbles: true }));
                await wvT.waitFor(() => !q("[data-wv-ct-row='" + keyOf(cits[1]) + "']"), 5000);
                const s2 = sec(w2);
                const why = "root " + !!rootOf(w2) + ", state " + (s2 && s2.getAttribute("data-wv-ct-state")) + ", busy " + (s2 && s2.getAttribute("data-wv-ct-busy")) + ", rows " + rows(w2).length + ", search " + JSON.stringify(q("[data-wv-ct-search]", w2) ? q("[data-wv-ct-search]", w2).value : null);
                assert.isOk(q("[data-wv-ct-row='" + keyOf(cits[1]) + "']", w2), "window 2's search is its own (" + why + ")");
                const k = keyOf(cits[1]);
                assert.isOk(q("[data-wv-ct-row='" + k + "'].wv-ct-new", w2));
                await wv._wvCitingMarkSeen([k], true);
                await wvT.waitFor(() => { const r = q("[data-wv-ct-row='" + k + "']", w2); return r && !r.classList.contains("wv-ct-new"); }, 5000);
                assert.isNotOk(q("[data-wv-ct-row='" + k + "'].wv-ct-new", w2), "window 2 repainted");
                s1.value = "";
                s1.dispatchEvent(new win.Event("input", { bubbles: true }));
            }
            finally {
                try { wv._wvPeopleTabClose(w2); } catch (e) {}
                w2.close();
                await wvT.waitFor(() => w2.closed, 10000);
                win.focus();
            }
        });
    });
});
