/* global describe, it, before, afterEach, after, assert, Zotero, Services, wvT */

// A bookmark's click beside the Library Overview (src/modules/jump-room.ts _wvJrGo, src/lib/list-hold.ts with
// src/modules/libover.ts). The overview is a tab of its own, never a view inside the items pane: its page and the items list
// are on show together in a split alone. So the jump starts either in the overview's tab, with the library out of sight, or
// in a split, the two side by side. As in jump-same-place.spec.js, every animation frame is read: while the library is on
// show, the tree's selected row and the items list are of one place, or the list shows Zotero's message.
//
// The fixture, invented, in My Library: two collections of one item each. Nothing is written in a group.
describe("Weavero — a bookmark's click beside the Library Overview", function () {
    this.timeout(180000);
    const B = Services.prefs.getBranch("extensions.zotero.");
    const LAYOUT = "weavero.bookmarksLayout", FT_PREF = "weavero.leftTabFeeds", SEEDED = "weavero.bmToolbar.seeded";
    const LIB = () => Zotero.Libraries.userLibraryID;
    const had = {}, colls = {}, items = [], bms = {}, said = [];
    let wv, win, doc, Z, cv, iv, libTab, pics = { tree: {}, list: {} }, savedTree = null, split = null, realLog = null, realDebug = null;

    const view = () => wv._wvLoViewOf(win);
    const loTab = () => Z._tabs.find((t) => String(t.type).startsWith("wvlibover"));
    const line = (t) => { try { globalThis.debug("[wv-jump-lo] " + t); } catch (e) {} };
    const frame = () => new Promise((r) => win.requestAnimationFrame(r));
    const settle = async (pred, what, ms = 20000) => {
        const ok = await wvT.waitFor(() => { try { return pred() || null; } catch (e) { return null; } }, ms, 30);
        assert.ok(ok, what);
    };
    const rowID = (p) => (p === "lib" ? "L" + LIB() : "C" + colls[p].id);
    const pin = (p) => wvT.lib().wvViewEl(doc, "zotero-collections-pane").querySelector('.wv-lt-pins > .wv-lt-pin[data-wv-bm-id="' + bms[p].id + '"]');
    /** The click on `p`'s bookmark: on row 1 where it is on show, else as the overview's own menu does it (libover-lists.ts, Show in Library). */
    const click = (p) => {
        if (!split) return wv._bmShowInLibrary(bms[p], win);
        const ev = doc.createEvent("XULCommandEvent");
        ev.initCommandEvent("command", true, true, win, 0, false, false, false, false, 0, null, 0);
        pin(p).dispatchEvent(ev);
        return Promise.resolve();
    };

    /** The library is on show: its tab in front, or beside the one in front. */
    const shown = () => Z.selectedID === libTab.id || (!!split && wv._wvTabSplitVisible(win, libTab.id));
    /** What the user sees of a view: the still copy over it, else itself. */
    const seen = (box) => box.querySelector(":scope > .wv-list-held") || box;
    const on = (el) => !!el && el.getClientRects().length > 0;
    const name = (of, t) => Object.keys(of).find((p) => of[p] === t) || "? " + t.slice(0, 80);
    const treeText = () => {
        const root = seen(cv.domEl), box = root.querySelector(".virtualized-table-body") || root.querySelector(".virtualized-table"), q = box.getBoundingClientRect();
        const r = [...root.querySelectorAll(".row.selected")].find((x) => { const y = x.getBoundingClientRect(); return y.bottom > q.top + 1 && y.top < q.bottom - 1; });
        return r ? r.textContent.trim() : "none";
    };
    const listText = () => {
        const root = seen(iv.domEl), tb = root.querySelector(".virtualized-table-body");
        if (on(root.querySelector(".items-tree-message"))) return "message";
        if (!on(tb)) return "nothing";
        const q = tb.getBoundingClientRect();
        return [...tb.querySelectorAll(".row")].map((r) => [Math.round(r.getBoundingClientRect().top - q.top), r.textContent.trim()])
            .filter((r) => r[0] > -5 && r[0] < 120).sort((a, b) => a[0] - b[0]).map((r) => r[1]).join(" | ") || "no rows";
    };
    const place = () => { const l = listText(); return [name(pics.tree, treeText()), l === "message" ? l : name(pics.list, l)]; };
    const loaded = (p) => () => cv.getRow(cv.selection.focused).id === rowID(p) && iv.collectionTreeRows[0].id === rowID(p)
        && iv._loadingDeferredResolved !== false && !doc.querySelector(".wv-list-held");

    /** `p` selected by Zotero alone, the library in front. */
    const go = async (p) => {
        if (Z.selectedID !== libTab.id) Z.select(libTab.id);
        // fixed-wait: a cap on Zotero's selectWait (it can wait for a select event that never comes), not a wait.
        await Promise.race([cv.selectByID(rowID(p)), wvT.sleep(20000)]);
        await settle(loaded(p), "fixture: " + p + " shown");
        for (let i = 0; i < 6; i++) await frame();
    };
    /** Each place's settled look, at the width the list has now. */
    const takePics = async () => {
        pics = { tree: {}, list: {} };
        for (const p of ["one", "two", "lib"]) { await go(p); pics.tree[p] = treeText(); pics.list[p] = listText(); }
        assert.equal(new Set(Object.values(pics.list)).size, 3, "fixture: the three lists differ: " + JSON.stringify(pics.list));
        assert.equal(new Set(Object.values(pics.tree)).size, 3, "fixture: the three rows differ: " + JSON.stringify(pics.tree));
    };
    /** The overview in front, on `scope`; the library behind it (or beside it) on `from`. */
    const start = async (from, scope) => {
        await go(from);
        wv._wvLoOpen(win, { scope });
        await settle(() => Z.selectedID === loTab().id && on(view().box.querySelector(".wv-lo-body")), "fixture: the overview in front");
        await frame();
    };

    /** The frames from `act` on until `to` is on show and still: [ms, tree's place, list's place, copies ("t", "l"), frames]. */
    const watch = async (act, to) => {
        const out = [], t0 = win.performance.now();
        let ended = false;
        const ran = Promise.resolve(act()).finally(() => { ended = true; });
        for (let still = 0, n = 0; still < 12 && n < 2000; n++) {
            await frame();
            const [t, l] = shown() ? place() : ["away", "away"], last = out[out.length - 1];
            const held = (seen(cv.domEl) !== cv.domEl ? "t" : "") + (seen(iv.domEl) !== iv.domEl ? "l" : "");
            if (last && last[1] === t && last[2] === l && last[3] === held) last[4]++;
            else out.push([Math.round(win.performance.now() - t0), t, l, held, 1]);
            still = ended && t === to && l === to ? still + 1 : 0;
        }
        await ran;
        return out;
    };
    /** Zotero's search held back `ms`, only while `fn` runs. */
    const slowSearch = async (ms, fn) => {
        const P = /** @type {any} */ (Zotero.Search.prototype), orig = P.search;
        P.search = async function () { const r = await orig.apply(this, arguments); await wvT.sleep(ms); return r; };   // fixed-wait: a slow disk, on purpose.
        try { return await fn(); } finally { P.search = orig; }
    };
    /** `act`, then: one place in every frame, both panes on `to`, no copy and no layer left, the overview as it was, no error. */
    const check = async (what, act, to, scope) => {
        const f = await watch(act, to), bad = [];
        line(what + " " + JSON.stringify(f));
        if (f.some((x) => x[2] !== "message" && x[1] !== x[2])) bad.push("two places in one frame");
        const end = [cv.getRow(cv.selection.focused).id, iv.collectionTreeRows.map((r) => r.id).join()];
        if (end[0] !== rowID(to) || end[1] !== rowID(to)) bad.push("ends on " + end);
        if (doc.querySelector(".wv-list-held")) bad.push("a still copy left");
        if (cv.domEl.style.isolation || iv.domEl.style.isolation) bad.push("a layer left");
        if (!shown()) bad.push("the library is not on show");
        if (!loTab() || !view() || JSON.stringify(view().scope) !== JSON.stringify(scope)) bad.push("the overview changed: " + JSON.stringify(view() && view().scope));
        if (said.length) bad.push("said: " + said.splice(0).join(" / "));
        return bad.length ? [[what, bad, f]] : [];
    };
    const lib = () => ({ lib: LIB() }), ofColl = (p) => ({ lib: LIB(), coll: colls[p].key, sub: true });

    /** The three cases, in a tab and then in a split. */
    const collectionThenLibrary = async () => {
        const bad = [];
        for (const slow of [0, 250, 700]) await slowSearch(slow, async () => {
            await start("two", lib());
            bad.push(...await check("slow " + slow + ", to a collection", () => click("one"), "one", lib()));
            Z.select(loTab().id);
            await frame();
            bad.push(...await check("slow " + slow + ", then to the library", () => click("lib"), "lib", lib()));
        });
        assert.deepEqual(bad, [], "[what, wrong, [ms, tree, list, copies, frames]]");
    };
    const backToItsPlace = async () => {
        const bad = [];
        // The library already on the place asked for, and on another one.
        for (const [from, to] of [["one", "one"], ["two", "one"], ["lib", "lib"], ["one", "lib"]]) await slowSearch(250, async () => {
            const scope = to === "lib" ? lib() : ofColl(to);
            await start(from, scope);
            bad.push(...await check("the overview's own place, " + from + " -> " + to, () => click(to), to, scope));
        });
        assert.deepEqual(bad, [], "[what, wrong, [ms, tree, list, copies, frames]]");
    };
    const twoQuickClicks = async () => {
        const bad = [];
        for (const [from, first, last] of [["two", "lib", "one"], ["two", "one", "lib"], ["one", "lib", "one"], ["lib", "one", "two"]]) for (const gap of [0, 60]) await slowSearch(250, async () => {
            const scope = first === "lib" ? lib() : ofColl(first);
            await start(from, scope);
            bad.push(...await check("two clicks, " + from + " -> " + first + ", " + last + " after " + gap + " ms", async () => {
                const a = click(first);
                if (gap) await wvT.sleep(gap);   // fixed-wait: the second click falls while the first one's place loads.
                await Promise.all([a, click(last)]);
                await wvT.sleep(800);   // fixed-wait: longer than the first click's search, so it had the time to do harm.
            }, last, scope));
        });
        assert.deepEqual(bad, [], "[what, wrong, [ms, tree, list, copies, frames]]");
    };

    before(async function () {
        items.length = 0;
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        for (const m of ["_wvJrGo", "_bmShowInLibrary", "_wvLoOpen", "_wvLoClose", "_wvLoViewOf", "_wvTabSplitCreate", "_wvTabSplitSeparate", "_wvTabSplitVisible", "_wvTbPinSeed", "_wvTbPinAdd", "_bmPersistSilent", "_bmInit"]) wvT.method(m);
        win = Zotero.getMainWindow();
        doc = win.document;
        Z = win.Zotero_Tabs;
        libTab = Z._tabs.find((t) => String(t.type).startsWith("library"));
        Z.select(libTab.id);
        await settle(() => win.ZoteroPane.collectionsView && win.ZoteroPane.itemsView, "fixture: the library in front");
        cv = win.ZoteroPane.collectionsView;
        iv = win.ZoteroPane.itemsView;
        for (const p of [LAYOUT, FT_PREF, SEEDED]) had[p] = B.prefHasUserValue(p) ? Zotero.Prefs.get(p) : undefined;
        Zotero.Prefs.set(LAYOUT, "button");
        Zotero.Prefs.set(FT_PREF, false);
        for (const [k, title] of [["one", "Wv Jump Basalt"], ["two", "Wv Jump Chalk"]]) {
            const c = /** @type {any} */ (new Zotero.Collection({ name: title, libraryID: LIB() }));
            await c.saveTx({ skipSelect: true });
            colls[k] = c;
            const it = /** @type {any} */ (new Zotero.Item("journalArticle"));
            it.libraryID = LIB();
            it.setField("title", "Aaa drops on " + k);
            it.setCollections([c.id]);
            await it.saveTx({ skipSelect: true });
            items.push(it);
        }
        await wv._bmInit();
        savedTree = JSON.parse(JSON.stringify(wv._bmDoc.bookmarks));
        wv._bmDoc.bookmarks.splice(0, wv._bmDoc.bookmarks.length);
        bms.lib = { id: "wv-jlo-lib", type: "library", libraryID: LIB(), label: "My Library", created: new Date().toISOString() };
        for (const k of ["one", "two"]) bms[k] = { id: "wv-jlo-" + k, type: "collection", libraryID: LIB(), collectionKey: colls[k].key, label: colls[k].name, created: new Date().toISOString() };
        wv._bmDoc.bookmarks.push(...Object.values(bms));
        await wv._bmPersistSilent();
        await wv._wvTbPinSeed();
        for (const b of Object.values(bms)) await wv._wvTbPinAdd(b.id);
        await settle(() => Object.keys(bms).every((p) => pin(p)), "fixture: the pins on row 1");
        realLog = Zotero.logError;
        realDebug = Zotero.debug;
        Zotero.logError = function (e) { said.push(String((e && /** @type {any} */ (e).message) || e)); return realLog.call(Zotero, e); };
        Zotero.debug = function (m) { if (/\[Weavero\] (list hold:|jump room: .*err|_bm\w+ err)/.test(String(m))) said.push(String(m).slice(0, 300)); return realDebug.apply(this, /** @type {any} */ (arguments)); };
    });

    afterEach(async function () {
        if (split) { const s = split; split = null; wv._wvTabSplitSeparate(win, s.id); }
        wv._wvLoClose(win);
        said.length = 0;
    });

    after(async function () {
        if (realLog) Zotero.logError = realLog;
        if (realDebug) Zotero.debug = realDebug;
        if (!wv || !cv) return;
        try { if (savedTree) { wv._bmDoc.bookmarks.splice(0, wv._bmDoc.bookmarks.length, ...savedTree); await wv._bmPersistSilent(); } } catch (e) { line("bookmarks: " + e); }
        // fixed-wait: a cap on Zotero's selectWait, not a wait.
        try { Z.select(libTab.id); await Promise.race([cv.selectByID("L" + LIB()), wvT.sleep(8000)]); wv._wvJrRelease(cv.tree._jsWindow); } catch (e) { line("library: " + e); }
        for (const it of items) await it.eraseTx();
        for (const k of Object.keys(colls)) await colls[k].eraseTx();
        for (const p of Object.keys(had)) { if (had[p] === undefined) Zotero.Prefs.clear(p); else Zotero.Prefs.set(p, had[p]); }
        try { wv._wvTbPinRefreshAll(); } catch (e) { line("pins: " + e); }
    });

    describe("from the overview's tab", function () {
        before(takePics);
        it("a collection's bookmark, then a library's", collectionThenLibrary);
        it("back to the place the overview was of", backToItsPlace);
        it("two quick clicks: the last one's place", twoQuickClicks);
    });

    describe("the overview beside the library, in a split", function () {
        /** The split, the overview's side selected by `start`; the looks taken again: the list is narrower. */
        const beside = async () => {
            await go("lib");
            wv._wvLoOpen(win, { scope: lib(), select: false });
            split = wv._wvTabSplitCreate(win, libTab.id, loTab().id, { select: "left" });
            assert.ok(split, "fixture: a split of the library and the overview");
            await settle(() => on(view().box.querySelector(".wv-lo-body")) && wv._wvTabSplitVisible(win, loTab().id), "fixture: both on show");
            await takePics();
        };
        it("a collection's bookmark, then a library's", async () => { await beside(); await collectionThenLibrary(); });
        it("back to the place the overview was of", async () => { await beside(); await backToItsPlace(); });
        it("two quick clicks: the last one's place", async () => { await beside(); await twoQuickClicks(); });
    });
});
