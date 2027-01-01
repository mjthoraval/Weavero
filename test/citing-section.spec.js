/* global describe, it, before, after, assert, Zotero, wvT, PathUtils, IOUtils */

// Citing my work, the "Citing Works" section on the You record (src/modules/citing.ts;
// plan work/my-citations-mvp-plan-2026-12-06.md M-f, M-h..M-k, approved by MJT
// 2026-12-06): the works of your libraries that cite your counted papers, from the
// LOCAL Cited by index, newest first by month, new ones bold (Zotero's unread weight);
// Mark as Seen on a row, Mark All as Seen on what the funnel and the search show; the
// Publications toolbar's pieces (search, Sort, Weavero's funnel: New, Self -- Alt+click
// hides --, Type, Since); 60 rows then "N more"; the empty states; the
// page opened; two main windows (each its own view, the seen state shared).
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
    /** The reads of the store under way. */
    const reading = new Set();
    /** The store's memory emptied, once no read is under way: one begun before the file changed would fill it with the old content. */
    const forget = async () => { while (reading.size) await Promise.allSettled([...reading]); wv._wvCitingMem = null; };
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
        for (const m of ["_wvCitingRenderSec", "_wvCitingAfterPass", "_wvCitingStoreRead", "_wvCitingStoreRemove", "_wvCitingMarkSeen", "_wvCitingMarkAllSeen"]) wvT.method(m);
        if (typeof lib.wvCbIndexNew !== "function") wvT.absent("lib.wvCbIndexNew");
        const read = wv._wvCitingStoreRead;
        wv._wvCitingStoreRead = function () { const p = read.apply(this, arguments), over = () => reading.delete(p); reading.add(p); p.then(over, over); return p; };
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
        delete wv._wvCitingStoreRead;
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
        // safe140, second reading: the file is never written over then, and Mark as Seen did nothing without a word.
        it("its file a newer Weavero's: the section says that nothing can be marked, until it can be read", async function () {
            const p = wv._wvCitingStorePath(you.id), line = (s) => s.querySelector(":scope > [data-wv-ct-held][role='status']");
            await IOUtils.makeDirectory(PathUtils.parent(p), { ignoreExisting: true, createAncestors: true });
            await IOUtils.writeUTF8(p, JSON.stringify({ v: 2, later: true }));
            await forget();   // the case before may still be drawing
            try {
                const s = await redraw();
                assert.isOk(line(s), "said");
                assert.strictEqual(line(s).getAttribute("data-wv-ct-held"), "newer");
                assert.include(line(s).textContent, "newer Weavero");
                assert.isTrue(line(s).getClientRects().length > 0, "to be seen");
            }
            finally { await IOUtils.remove(p, { ignoreAbsent: true }); await forget(); }
            assert.isNull(line(await redraw()), "gone with the reason");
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

        // safe140 (review140 3.6, 2026-12-22): Zotero.Items.get throws for an item of a group library Zotero has not loaded yet;
        // those rows were left out without a word.
        it("citing papers in a library not loaded yet: loaded first, then every row", async function () {
            const get = Zotero.Items.get, mine = new Set(cits.map((it) => it.id));
            const failed = wv._wvPpWorksLoadFailed;
            let loaded = false, loads = 0;
            /** @type {any} */ (Zotero.Items).get = (id) => {
                if (typeof id === "number" && mine.has(id) && !loaded) throw new Error("Item " + id + " not yet loaded");
                return get.call(Zotero.Items, id);
            };
            try {
                wv._wvPpWorksLoadFailed = null;
                wv._wvPpLibItemsLoaded = () => loaded;
                wv._wvPpLibItemsLoad = async () => { loads++; loaded = true; };
                const r = await wv._wvCitingRows(you);
                assert.strictEqual(r.length, 65, "every citing paper");
                assert.strictEqual(loads, 1, "one load of the library");
            }
            finally {
                Zotero.Items.get = get;
                delete wv._wvPpLibItemsLoaded;
                delete wv._wvPpLibItemsLoad;
                wv._wvPpWorksLoadFailed = failed;
            }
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

        it("a title is plain text, as in References: a click opens nothing; a double-click opens the paper, Ctrl+click and a middle click its PDF as before", async function () {
            await redraw();
            const r = rows()[3], t = r.querySelector(".wv-ct-title"), it = cits[4];   // cits[3], 200 days old, is not among them
            const st = win.getComputedStyle(t), of = win.getComputedStyle(r.querySelector(".wv-pp-wmeta"));
            assert.equal(st.color, of.color, "muted, as every list draws a title; no link");
            assert.equal(st.textDecorationLine, "none");
            assert.equal(st.cursor, "default");
            assert.isFalse(t.hasAttribute("role"), "no link");
            const view = win.ZoteroPane.viewItems, viewed = [], opened = [];
            const own = Object.prototype.hasOwnProperty.call(wv, "_wvOpenTarget"), target = wv._wvOpenTarget;
            win.ZoteroPane.viewItems = async (its) => { viewed.push(...its.map((i) => i.id)); };
            wv._wvOpenTarget = async (_w, _what, where) => { opened.push(where); return true; };
            const mac = !!Zotero.isMac;
            const fire = (type, init) => t.dispatchEvent(new win.MouseEvent(type, Object.assign({ bubbles: true, cancelable: true, button: 0, detail: 1 }, init)));
            const accel = mac ? { metaKey: true } : { ctrlKey: true };
            try {
                fire("click");
                assert.deepEqual([viewed, opened], [[], []], "a click opens nothing");
                fire("click", { detail: 2 });
                fire("dblclick", { detail: 2 });
                assert.deepEqual([viewed, opened], [[it.id], []], "a double-click on the title opens the paper, once");
                fire("click", accel);
                fire("dblclick", Object.assign({ detail: 2 }, accel));
                fire("click", { shiftKey: true });
                fire("auxclick", { button: 1 });
                assert.deepEqual([viewed, opened], [[it.id], ["beside", "window", "background"]]);
            }
            finally {
                win.ZoteroPane.viewItems = view;
                if (own) wv._wvOpenTarget = target; else delete wv._wvOpenTarget;
            }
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
            btn.click();
            await until(async () => (await wv._wvCitingStoreRead(you.id)).citers[k].seen === true);
            assert.strictEqual((await wv._wvCitingStoreRead(you.id)).citers[k].seen, true);
            assert.isOk(await wvT.waitFor(() => { const r = q("[data-wv-ct-row='" + k + "']"); return r && !r.classList.contains("wv-ct-new"); }, 5000), "seen: the row no longer looks new");
            q("[data-wv-ct-row='" + k + "'] [data-wv-ct-seen]").click();
            assert.isOk(await wvT.waitFor(() => { const r = q("[data-wv-ct-row='" + k + "']"); return r && r.classList.contains("wv-ct-new"); }, 5000), "unseen: the row looks new again");
            assert.strictEqual((await wv._wvCitingStoreRead(you.id)).citers[k].seen, false);
        });

        it("the funnel: New, Type, Self (Alt+click hides); Mark All as Seen acts on what it shows", async function () {
            const f = q("[data-wv-ct-funnel]");
            assert.isOk(f, "the funnel");
            f.click();
            const pop = await wvT.waitFor(() => win.document.getElementById("wv-ct-filter-popup"), 5000);
            assert.isOk(pop, "Weavero's filter popup");
            assert.notEqual(win.getComputedStyle(pop).scrollbarColor, "auto", "its scrollbar follows the theme (popup-scrollbars.spec.js)");
            const tile = (k, v) => pop.querySelector("[data-wv-ct-fkey='" + k + "'][data-wv-ct-fval='" + v + "']");
            tile("new", "1").click();
            await wvT.waitFor(() => rows().length === 3, 5000);
            assert.strictEqual(rows().length, 3, "New: the 3 new ones");
            tile("new", "1").click();
            await wvT.waitFor(() => rows().length > 3, 5000);
            const n = rows().length;   // the first page: excluding one brings the next paper in, the count stays
            const alt = new win.MouseEvent("click", { bubbles: true, altKey: true });
            tile("self", "1").dispatchEvent(alt);
            await wvT.waitFor(() => !q("[data-wv-ct-row='" + keyOf(cits[3]) + "']"), 5000);
            assert.isNotOk(q("[data-wv-ct-row='" + keyOf(cits[3]) + "']"), "Alt+click on Self hides self-citations");
            tile("self", "1").click();
            await wvT.waitFor(() => q("[data-wv-ct-row='" + keyOf(cits[3]) + "']"), 5000);
            assert.isOk(q("[data-wv-ct-row='" + keyOf(cits[3]) + "']"), "a plain click on the excluded tile brings them back");
            assert.strictEqual(rows().length, n, "not they alone");
            // Type: theses only, then Mark All as Seen: the two theses seen, the article C1 stays new.
            // A type is the items filter's icon tile (funicon140): the name in its tooltip, beside the icon while it is on.
            const thesis = String(Zotero.ItemTypes.getLocalizedString("thesis"));
            assert.strictEqual(tile("type", "thesis").textContent, "", "off: the icon alone");
            assert.strictEqual(tile("type", "thesis").getAttribute("aria-label").replace(/[\u2068\u2069]/g, ""), thesis + " (2)");
            tile("type", "thesis").click();
            assert.strictEqual(tile("type", "thesis").textContent, thesis, "on: its name, no chips say it here");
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
            assert.isOk(await wvT.waitFor(() => rows().length >= 60, 5000), "the search cleared: the list back");
        });

        // keyrev141 (r3-keyboard 3 and 6), real keys (people-srcfilter.spec.js says why).
        it("from the keyboard: the funnel's popup has the focus and Escape closes it; the check mark, Enter and Show More keep the focus in the list", async function () {
            await redraw();
            win.focus();
            const popup = () => win.document.getElementById("wv-ct-filter-popup"), act = () => win.document.activeElement;
            const inside = () => !!popup() && (act() === popup() || popup().contains(act()));
            const f = q("[data-wv-ct-funnel]");
            f.focus();
            wvT.realKey(win, "Enter");
            assert.isTrue(inside(), "the focus in the popup");
            popup().querySelector("[data-wv-ct-fkey='self']").focus();
            wvT.realKey(win, "Enter");
            await wvT.waitFor(() => rows().length === 1, 5000);
            popup().querySelector(".wv-filter-clear-btn").focus();
            wvT.realKey(win, "Enter");
            await wvT.waitFor(() => rows().length === 60, 5000);
            assert.isTrue(inside(), "Clear is gone, the focus still in the popup");
            wvT.realKey(win, "Escape");
            assert.isNull(popup());
            assert.strictEqual(act(), f);
            // The check mark: the same row's, its state said once, by its name.
            const k = keyOf(cits[5]), row = () => q("[data-wv-ct-row='" + k + "']"), check = () => row().querySelector("[data-wv-ct-seen]");
            await wv._wvCitingMarkSeen([k], false);
            assert.isOk(await wvT.waitFor(() => row() && row().classList.contains("wv-ct-new"), 5000), "new again");
            const was = check().getAttribute("aria-label");
            assert.isFalse(check().hasAttribute("aria-pressed"), "its name is what a press does: no pressed state besides");
            check().focus();
            wvT.realKey(win, " ");
            assert.isOk(await wvT.waitFor(() => row() && !row().classList.contains("wv-ct-new"), 5000), "seen");
            assert.strictEqual(act(), check(), "the focus on the same row's check mark");
            assert.notStrictEqual(check().getAttribute("aria-label"), was);
            // By Tab too, from a seen paper's row to its check mark.
            row().focus();
            wvT.realKey(win, "Tab");
            assert.strictEqual(act(), check(), "Tab goes from the row to its check mark");
            // Enter on a new paper opens it and marks it seen: the row keeps the focus.
            await wv._wvCitingMarkSeen([k], false);
            await wvT.waitFor(() => row() && row().classList.contains("wv-ct-new"), 5000);
            const view = win.ZoteroPane.viewItems, viewed = [];
            win.ZoteroPane.viewItems = async (its) => { viewed.push(...its.map((i) => i.id)); };
            try {
                row().focus();
                wvT.realKey(win, "Enter");
                assert.isOk(await wvT.waitFor(() => row() && !row().classList.contains("wv-ct-new"), 5000), "seen");
            }
            finally { win.ZoteroPane.viewItems = view; }
            assert.deepEqual(viewed, [cits[5].id]);
            assert.strictEqual(act(), row(), "the focus on the row");
            // Show More: on the first of the rows it adds.
            const n = rows().length;
            q("[data-wv-ct-more]").focus();
            wvT.realKey(win, "Enter");
            await wvT.waitFor(() => rows().length > n, 5000);
            assert.strictEqual(act(), rows()[n], "on the first new row");
        });

        // The whole tab is drawn again 2 s after any item is saved (people.ts _wvPeopleLibWire), the section a moment
        // later: the keyboard's place in it was lost, the arrows and Enter went nowhere (2026-12-23, seen now and then
        // in the case above once an earlier spec had the library index read). The Publications had their own guard.
        it("the whole tab drawn again keeps the keyboard's place: a row, its check mark, the search, the funnel", async function () {
            await redraw();
            win.focus();
            const k = keyOf(cits[6]), act = () => win.document.activeElement;
            const places = {
                row: () => q("[data-wv-ct-row='" + k + "']"),
                "check mark": () => q("[data-wv-ct-row='" + k + "'] [data-wv-ct-seen]"),
                search: () => q("[data-wv-ct-search]"),
                funnel: () => q("[data-wv-ct-funnel]"),
            };
            for (const [what, el] of Object.entries(places)) {
                const old = el();
                old.focus();
                assert.isTrue(act() === old, "fixture: the focus on the " + what);
                wv._wvPeopleTabRender(win);
                assert.isOk(await wvT.waitFor(() => el() && el() !== old && rows().length > 0, 15000, 20), "fixture: the section drawn again");
                assert.isTrue(act() === el(), "the focus on the same " + what + ", not on " + (act() ? act().localName + "." + act().className : "nothing"));
            }
        });

        it("the You record's page opened from nothing has the section", async function () {
            wv._wvPeopleTabClose(win);
            wv._wvPeopleTabOpen(win, { personID: you.id });
            const s = await wvT.waitFor(() => sec(), 15000);
            assert.isOk(s, "the section");
            assert.strictEqual(wv._wvPeopleViewOf(win).sel, you.id, "on You");
            const t = wv._wvPeopleTabOf(win);
            assert.strictEqual(win.Zotero_Tabs.selectedID, t.id, "the tab selected");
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
