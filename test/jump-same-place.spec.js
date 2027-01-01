/* global describe, it, before, after, assert, Zotero, Services, wvT */

// A bookmark's click: the selected row of the collections pane and the items list always name the same place
// (src/modules/jump-room.ts _wvJrGo, src/lib/list-hold.ts, src/lib/row-items.ts).
// MJT 2026-12-29 09:39: "There is a time delay between the time the focus moves in the collections pane (after a click on
// the bookmark at the top), to the time the center pane is updated. Make this faster and less confusing". FAILS on
// 1.4.0-dev.359: the row was selected at the click and the old list stayed beside it until the new one was loaded.
//
// Read in every animation frame, before its paint: the selected row drawn in the tree and what the list shows, each as the
// user sees it (a still copy over it is what is seen). They are the same place, or the list shows Zotero's message.
//
// No network, no real library: an invented library made here. WV_JUMP_LIB: its number of items (default 2,000).
// WV_JUMP_TIMES=1: also the times of each kind of switch, in the run's log ("[wv-same] TIMES", one JSON a line).

describe("Weavero — a bookmark's click: the tree's row and the list are always of the same place", function () {
    this.timeout(180000);
    const env = (k) => { try { return Services.env.get(k); } catch (e) { return ""; } };
    const N = parseInt(env("WV_JUMP_LIB"), 10) || 2000, TIMES = env("WV_JUMP_TIMES") === "1";
    const B = Services.prefs.getBranch("extensions.zotero.");
    const LAYOUT = "weavero.bookmarksLayout", FT_PREF = "weavero.leftTabFeeds", SEEDED = "weavero.bmToolbar.seeded";
    const LIB = () => Zotero.Libraries.userLibraryID;
    let wv, win, doc, cv, savedTree = null, widthFound = null, tagsFound = null;
    const had = {}, colls = {}, items = [], bms = {}, pics = {};

    const iv = () => win.ZoteroPane.itemsView;
    const rp = () => iv().rowProvider;
    const zp = () => win.ZoteroPane;
    const colPane = () => wvT.lib().wvViewEl(doc, "zotero-collections-pane");
    const pin = (p) => colPane().querySelector('.wv-lt-pins > .wv-lt-pin[data-wv-bm-id="' + bms[p].id + '"]');
    const rowID = (p) => (p === "lib" ? "L" + LIB() : "C" + colls[p].id);
    const idx = (id) => { const i = cv._rowMap ? cv._rowMap[id] : undefined; return typeof i === "number" ? i : -1; };
    const line = (t) => { try { globalThis.debug("[wv-same] " + t); } catch (e) {} };
    const frame = () => new Promise((r) => win.requestAnimationFrame(r));
    const settle = async (pred, what, ms = 20000) => {
        const ok = await wvT.waitFor(() => { try { return pred() || null; } catch (e) { return null; } }, ms, 30);
        assert.ok(ok, what);
    };
    const command = (b) => {
        const ev = doc.createEvent("XULCommandEvent");
        ev.initCommandEvent("command", true, true, win, 0, false, false, false, false, 0, null, 0);
        b.dispatchEvent(ev);
    };
    /** A press on the tree's own row. */
    const pressRow = (p) => {
        const el = cv.tree._jsWindow._renderedRows.get(idx(rowID(p))), q = el.getBoundingClientRect();
        for (const t of ["mousedown", "mouseup", "click"]) {
            el.dispatchEvent(new win.MouseEvent(t, { bubbles: true, cancelable: true, view: win, button: 0, detail: 1, clientX: q.left + q.width / 2, clientY: q.top + q.height / 2 }));
        }
    };

    /** A real press (trusted) where the user SEES `p`'s row, on the still copy when one is over the tree; `arrow`: on its arrow. */
    const pressSeen = (p, arrow) => {
        const r = [...seen(cv.domEl).querySelectorAll(".row")].find((x) => x.textContent.trim() === pics.tree[p]);
        assert.ok(r, "fixture: " + p + "'s row seen");
        press(arrow ? r.querySelector(".twisty") : r);
    };
    const press = (el) => {
        const q = el.getBoundingClientRect(), x = q.left + Math.min(120, q.width / 2), y = q.top + q.height / 2, u = win.windowUtils;
        for (const t of ["mousedown", "mouseup"]) {
            if (typeof u.sendMouseEvent === "function") u.sendMouseEvent(t, x, y, 0, 1, 0);
            else win.synthesizeMouseEvent(t, x, y, { button: 0, clickCount: 1 });
        }
    };
    const covered = () => [cv.domEl, iv().domEl].some((b) => seen(b) !== b);

    /** What the user sees of a view: the still copy over it, else itself. */
    const seen = (box) => box.querySelector(":scope > .wv-list-held") || box;
    const on = (el) => !!el && el.getClientRects().length > 0;
    /** The place the tree says: its selected row in view. */
    const treePlace = () => {
        const root = seen(cv.domEl), box = root.querySelector(".virtualized-table-body") || root.querySelector(".virtualized-table"), q = box.getBoundingClientRect();
        for (const r of root.querySelectorAll(".row.selected")) {
            const y = r.getBoundingClientRect();
            if (y.bottom > q.top + 1 && y.top < q.bottom - 1) return Object.keys(pics.tree).find((p) => pics.tree[p] === r.textContent.trim()) || r.textContent.trim();
        }
        return "none";
    };
    const listText = () => {
        const root = seen(iv().domEl), msg = root.querySelector(".items-tree-message"), tb = root.querySelector(".virtualized-table-body");
        if (on(msg)) return "message";
        if (!on(tb)) return "nothing";
        const q = tb.getBoundingClientRect();
        return [...tb.querySelectorAll(".row")].map((r) => [Math.round(r.getBoundingClientRect().top - q.top), r.textContent.trim()])
            .filter((r) => r[0] > -5 && r[0] < 120).sort((a, b) => a[0] - b[0]).map((r) => r[1]).join(" | ") || "no rows";
    };
    /** The place the list says: one whose settled picture it is, or "message". */
    const listPlace = () => { const t = listText(); return t === "message" ? t : Object.keys(pics.list).find((p) => pics.list[p] === t) || "? " + t.slice(0, 80); };

    const loaded = (p) => () => cv.getRow(cv.selection.focused).id === rowID(p) && iv().collectionTreeRows[0].id === rowID(p)
        && iv()._loadingDeferredResolved !== false && seen(iv().domEl) === iv().domEl && seen(cv.domEl) === cv.domEl;
    const go = async (p) => {
        // fixed-wait: a cap on Zotero's selectWait (it can wait for a select event that never comes), not a wait.
        await Promise.race([cv.selectByID(rowID(p)), wvT.sleep(20000)]);
        await win.ZoteroPane.onCollectionSelected();
        await iv().waitForLoad();
        await settle(loaded(p), "fixture: " + p + " shown");
        for (let i = 0; i < 6; i++) await frame();
    };
    /** Each place's settled look, with the filter as it is now. */
    const takePics = async () => {
        pics.list = {}; pics.tree = {};
        for (const p of ["one", "two", "mid", "lib"]) {
            await go(p);
            pics.list[p] = listText();
            pics.tree[p] = cv.domEl.querySelector(".row.selected").textContent.trim();
        }
        assert.equal(new Set(Object.values(pics.list)).size, 4, "fixture: the four lists differ: " + JSON.stringify(pics.list));
        assert.equal(new Set(Object.values(pics.tree)).size, 4, "fixture: the four rows differ");
    };
    /** The frames from `act` on until `to` is on show in both panes and still: [ms, tree's place, list's place]; one entry
     *  per change, with the number of frames of each. */
    const watch = async (act, to, each, done = null) => {
        const out = [], t0 = win.performance.now();
        let ended = false;
        const ran = Promise.resolve(act()).finally(() => { ended = true; });
        for (let still = 0, n = 0; still < 12 && n < 3000; n++) {
            await frame();
            const ms = Math.round(win.performance.now() - t0), t = treePlace(), l = listPlace(), last = out[out.length - 1];
            if (each) each(ms, t, l);
            if (last && last[1] === t && last[2] === l) last[3]++;
            else out.push([ms, t, l, 1]);
            still = ended && (done ? done() : t === to && l === to) ? still + 1 : 0;
        }
        await ran;
        return out;
    };
    const apart = (f) => f.filter((x) => x[2] !== "message" && x[1] !== x[2]);
    const click = (p) => () => { command(pin(p)); };

    /** Zotero's search held back `ms`, only while `fn` runs. */
    const slowSearch = async (ms, fn) => {
        const P = /** @type {any} */ (Zotero.Search.prototype), orig = P.search;
        P.search = async function () { const r = await orig.apply(this, arguments); await wvT.sleep(ms); return r; };   // fixed-wait: a slow disk, on purpose.
        try { return await fn(); } finally { P.search = orig; }
    };
    /** Zotero held `ms` on its way to `to`, only while `fn` runs: its items view says the new place already
     *  (`collectionTreeRows`) and the list drawn is still the one before (collectionViewItemTree.jsx setCollectionTreeRows).
     *  `how`: "draw", its load has begun and "Loading items…" is not drawn yet, the wait there is between two collections;
     *  "id", in `setId` before the load, a wait for the columns of a feed or of Recently Read; "quiet", the same and that load
     *  says nothing at all. `fn` is given the gap: when it began and ended (0: not yet). */
    const inGap = async (to, ms, how, fn) => {
        const v = iv(), p = rp(), at = () => v.collectionTreeRows[0].id === rowID(to), gap = { from: 0, to: 0 }, undo = [];
        const wrap = (o, k, f) => { const own = Object.prototype.hasOwnProperty.call(o, k), orig = o[k]; o[k] = f(orig); undo.push(() => { if (own) o[k] = orig; else delete o[k]; }); };
        const held = async () => { if (gap.from || !at()) return; gap.from = win.performance.now(); await wvT.sleep(ms); gap.to = win.performance.now(); };   // fixed-wait: the gap made long, on purpose.
        if (how === "draw") wrap(v, "setItemsPaneMessage", (orig) => async function () { await held(); return orig.apply(v, arguments); });
        else wrap(v, "setId", (orig) => async function () { const r = await orig.apply(v, arguments); await held(); return r; });
        if (how === "quiet") wrap(p, "runListeners", (orig) => function (t, _rows, o) { return t === "update" && o && o.loading && at() ? Promise.resolve() : orig.apply(p, arguments); });
        try { return await fn(gap); } finally { undo.forEach((f) => f()); }
    };
    const boxesBare = () => !covered() && cv.domEl.style.isolation + iv().domEl.style.isolation === "";
    const checkAll = async (what, moves) => {
        const bad = [];
        for (const [from, to] of moves) {
            await go(from);
            const f = await watch(click(to), to);
            line(what + " " + from + " -> " + to + " " + JSON.stringify(f));
            if (apart(f).length) bad.push([from, to, f]);
        }
        assert.deepEqual(bad, [], what + ": the tree's row and the list of two places in the same frame ([ms, tree, list, frames])");
    };
    const MOVES = [["lib", "one"], ["one", "lib"], ["one", "two"], ["mid", "lib"], ["lib", "mid"]];

    before(async function () {
        items.length = 0;   // a rerun alone runs this again: the first pass's are erased
        this.timeout(1500000);
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        for (const m of ["_wvJrGo", "_bmActivateBookmark", "_wvTbPinSeed", "_wvTbPinAdd", "_bmPersistSilent", "_bmInit", "_applyItemsListFilter"]) wvT.method(m);
        win = Zotero.getMainWindow();
        doc = win.document;
        cv = zp().collectionsView;
        for (const p of [LAYOUT, FT_PREF, SEEDED]) had[p] = B.prefHasUserValue(p) ? Zotero.Prefs.get(p) : undefined;
        Zotero.Prefs.set(LAYOUT, "button");
        Zotero.Prefs.set(FT_PREF, false);
        const t0 = Date.now(), word = ["Drops", "Jets", "Films", "Bubbles", "Grains", "Waves", "Plumes"];
        await Zotero.DB.executeTransaction(async () => {
            for (const [k, name] of [["one", "Basalt"], ["two", "Chalk"], ["mid", "Granite"], ["big", "Marble"]]) {
                const c = /** @type {any} */ (new Zotero.Collection());
                c.name = name; c.libraryID = LIB();
                await c.save({ skipSelect: true });
                colls[k] = c;
            }
            const kid = /** @type {any} */ (new Zotero.Collection());
            kid.name = "Granite chips"; kid.libraryID = LIB(); kid.parentID = colls.mid.id;
            await kid.save({ skipSelect: true });
            colls.kid = kid;
        });
        // 1, 1, 50 and an eighth of the items in the collections; three children for two items; two tags each.
        const save = (it) => it.save({ skipSelect: true, skipNotifier: true });
        for (let from = 0; from < N; from += 1000) {
            await Zotero.DB.executeTransaction(async () => {
                for (let i = from; i < Math.min(N, from + 1000); i++) {
                    const it = /** @type {any} */ (new Zotero.Item(i % 9 ? "journalArticle" : "book"));
                    it.libraryID = LIB();
                    const where = i === 501 ? "one" : i === 502 ? "two" : i % 8 === 3 ? "big" : i % 8 === 4 && i < 404 ? "mid" : i === 700 ? "kid" : null;
                    it.setField("title", word[(i * 5) % 7] + " on wet sand, part " + ((i * 7919) % N));
                    it.setField("date", String(1950 + (i * 13) % 76) + "-0" + (1 + i % 9) + "-11");
                    it.setCreators([{ creatorType: "author", lastName: "Nobody" + ((i * 31) % 997), firstName: "A." }]);
                    it.setTags([{ tag: "stone " + i % 400 }, { tag: "sand " + ((i * 17) % N) }]);
                    if (where) it.setCollections([colls[where].id]);
                    await save(it);
                    items.push(it);
                    const att = /** @type {any} */ (new Zotero.Item("attachment"));
                    att.libraryID = LIB(); att.parentID = it.id; att.attachmentLinkMode = Zotero.Attachments.LINK_MODE_LINKED_URL;
                    att.setField("title", "Sketch"); att.setField("url", "https://wv-same.invalid/" + i);
                    await save(att);
                    if (i % 2) continue;
                    const note = /** @type {any} */ (new Zotero.Item("note"));
                    note.libraryID = LIB(); note.parentID = it.id; note.setNote("<p>pebble " + i + "</p>");
                    await save(note);
                }
            });
        }
        line("fixture: " + N + " items in " + Math.round((Date.now() - t0) / 1000) + " s, Zotero " + Zotero.version);
        // Saved without a notice (minutes otherwise): each list is loaded afresh below, the tree has its rows already.
        await wv._bmInit();
        savedTree = JSON.parse(JSON.stringify(wv._bmDoc.bookmarks));
        wv._bmDoc.bookmarks.splice(0, wv._bmDoc.bookmarks.length);
        bms.lib = { id: "wv-same-lib", type: "library", libraryID: LIB(), label: "My Library", created: new Date().toISOString() };
        for (const k of ["one", "two", "mid"]) bms[k] = { id: "wv-same-" + k, type: "collection", libraryID: LIB(), collectionKey: colls[k].key, label: colls[k].name, created: new Date().toISOString() };
        wv._bmDoc.bookmarks.push(...Object.values(bms));
        await wv._bmPersistSilent();
        await wv._wvTbPinSeed();
        for (const b of Object.values(bms)) await wv._wvTbPinAdd(b.id);
        widthFound = colPane().style.width;
        colPane().style.width = "460px";
        tagsFound = zp().tagSelectorShown();
        if (tagsFound) await zp().toggleTagSelector();
        await settle(() => Object.keys(bms).every((p) => pin(p)), "fixture: the pins on row 1");
        await settle(() => idx("C" + colls.mid.id) >= 0, "fixture: the collections in the tree");
        await takePics();
    });

    after(async function () {
        this.timeout(900000);
        if (!wv || !cv) return;
        try { wv._clearAllFilters(); } catch (e) {}
        try { if (tagsFound !== null && zp().tagSelectorShown() !== tagsFound) await zp().toggleTagSelector(); } catch (e) {}
        try { if (savedTree) { wv._bmDoc.bookmarks.splice(0, wv._bmDoc.bookmarks.length, ...savedTree); await wv._bmPersistSilent(); } } catch (e) {}
        try { if (widthFound !== null) colPane().style.width = widthFound; } catch (e) {}
        // fixed-wait: a cap on Zotero's selectWait, not a wait.
        try { await Promise.race([cv.selectByID("L" + LIB()), wvT.sleep(8000)]); } catch (e) {}
        try { wv._wvJrRelease(cv.tree._jsWindow); } catch (e) {}
        // A measure's library goes with its profile: 40,000 erasures take longer than the run.
        for (let i = 0; N <= 5000 && i < items.length; i += 1000) { try { await Zotero.Items.erase(items.slice(i, i + 1000).map((x) => x.id)); } catch (e) { line("erase: " + e); } }
        for (const k of ["kid", "one", "two", "mid", "big"]) { try { if (colls[k]) await colls[k].eraseTx(); } catch (e) {} }
        for (const p of Object.keys(had)) { if (had[p] === undefined) Zotero.Prefs.clear(p); else Zotero.Prefs.set(p, had[p]); }
        try { wv._wvTbPinRefreshAll(); } catch (e) {}
    });

    it("each switch between My Library and collections", async () => { await checkAll("plain", MOVES); });

    it("Zotero's search held back 250 ms, then past the limit", async () => {
        await slowSearch(250, () => checkAll("slow 250", MOVES));
        await slowSearch(1800, () => checkAll("slow 1800", [["one", "lib"], ["lib", "one"]]));
        // A message of the place left is not one of the new place.
        await go("one");
        await iv().setItemsPaneMessage("An old message");
        await frame();
        const said = [];
        await slowSearch(600, () => watch(click("lib"), "lib", (ms, t) => { const m = seen(iv().domEl).querySelector(".items-tree-message"); if (t === "lib" && on(m) && /old message/.test(m.textContent)) said.push(ms); }));
        assert.deepEqual(said, [], "ms of the frames with My Library's row beside the message of the place left");
    });

    it("two quick clicks: the last one's place, and nothing false on the way", async () => {
        const bad = [];
        // The search held 500 ms: the first place's message is there past the limit, its list after it. 1200 ms: past the
        // still copy's own cap too (lib/list-hold.ts LIST_HOLD_MS).
        for (const slow of [200, 500, 1200]) for (const [from, first, last] of [["one", "lib", "two"], ["lib", "one", "two"], ["two", "one", "lib"], ["one", "lib", "one"]]) {
            if (slow === 1200 && first !== "lib") continue;
            for (const gap of slow === 1200 ? [60] : [0, 60]) {
                await go(from);
                const f = await slowSearch(slow, () => watch(async () => {
                    command(pin(first));
                    if (gap) await wvT.sleep(gap);   // fixed-wait: the second click falls while the first one's place loads.
                    command(pin(last));
                    // Back where it was: nothing may move, so give the first click the time to do harm.
                    if (last === from) await wvT.sleep(slow + 500);   // fixed-wait: longer than the first click's search.
                }, last));
                line("two clicks, slow " + slow + ", " + from + " -> " + first + ", " + last + " after " + gap + " ms " + JSON.stringify(f));
                if (apart(f).length || cv.getRow(cv.selection.focused).id !== rowID(last)) bad.push([slow, from, first, last, gap, f]);
            }
        }
        assert.deepEqual(bad, [], "[search held, from, first, last, gap, frames]");
    });

    // bmgap (2026-12-30): one frame on Zotero 10.0.11, the first place's list beside the last one's row.
    it("two quick clicks, the last place named and the first one's list still drawn when the copy's second is over", async () => {
        const bad = [];
        for (const [from, last, how] of [["one", "one", "draw"], ["one", "two", "draw"], ["one", "one", "id"], ["one", "two", "id"], ["one", "two", "quiet"]]) {
            await go(from);
            await inGap(last, 300, how, async (gap) => {
                let second = 0;
                const shown = () => loaded(last)() && treePlace() === last && listPlace() === last;
                const f = await slowSearch(1200, () => watch(async () => {
                    command(pin("lib"));
                    await wvT.sleep(60);   // fixed-wait: the second click falls while the first one's place loads.
                    second = win.performance.now();
                    command(pin(last));
                    await wvT.sleep(3200);   // fixed-wait: longer than the two searches and the gap.
                }, last, null, shown));
                line("in the gap (" + how + "), " + from + " -> lib, " + last + " " + JSON.stringify([gap.from - second, gap.to - second].map(Math.round)) + " " + JSON.stringify(f));
                // lib/list-hold.ts LIST_HOLD_MS after the second click, and three of its looks.
                assert.isAbove(gap.to - Math.max(gap.from, second + 1000), 100, "fixture: the copy's second is over in the gap: " + JSON.stringify([gap, second]));
                if (apart(f).length || !boxesBare()) bad.push([how, from, last, boxesBare(), f]);
            });
        }
        assert.deepEqual(bad, [], "[the gap, from, last, the boxes bare after, frames]");
    });

    it("the copy waiting in that gap always goes: an empty place, another click, a jump that never ends, Zotero stuck", async () => {
        const empty = /** @type {any} */ (new Zotero.Collection());
        empty.name = "Quartz"; empty.libraryID = LIB();
        await empty.saveTx({ skipSelect: true });
        colls.empty = empty;
        const bad = [], jump = (p) => wv._wvJrGo(cv, rowID(p), rowID(p), win, wv._wvJrSay(cv));
        const own = Object.prototype.hasOwnProperty.call(cv, "selectWait"), wait = cv.selectWait, waitBack = () => { if (own) cv.selectWait = wait; else delete cv.selectWait; };
        /** `lib` asked, then `last` while it loads, Zotero held `ms` in the gap of `last`; `then`: what is done after, `gap` given.
         *  `deaf`: the wait for the items never answers (Zotero's selectWait, when no select event comes). */
        const run = async (what, last, to, ms, then, { done = null, deaf = false } = {}) => {
            await go("one");
            return inGap(last, ms, "draw", async (gap) => {
                let gone = 0;
                const t0 = win.performance.now();
                if (deaf) cv.selectWait = function () { wait.apply(this, arguments); return new Promise(() => {}); };
                try {
                    const f = await slowSearch(1200, () => watch(async () => {
                        jump("lib");
                        await wvT.sleep(60);   // fixed-wait: the second jump falls while the first one's place loads.
                        jump(last);
                        await then(gap);
                    }, to, () => { if (covered()) gone = Math.round(win.performance.now() - t0); }, done || (() => loaded(to)() && treePlace() === to && listPlace() === to)));
                    line("the copy goes, " + what + ": last seen at " + gone + " ms, the gap " + JSON.stringify([gap.from - t0, gap.to - t0].map(Math.round)) + " " + JSON.stringify(f));
                    assert.isAbove(gap.from, 0, "fixture: held in the gap, " + what);
                    if (!boxesBare()) bad.push([what, "still there"]);
                    return { f, gone };
                }
                finally { waitBack(); }
            });
        };
        try {
            await settle(() => idx(rowID("empty")) >= 0, "fixture: the empty collection in the tree");
            pics.tree.empty = "Quartz";
            const e = await run("an empty place", "empty", "empty", 300, () => wvT.sleep(3200), { done: () => loaded("empty")() && treePlace() === "empty" });   // fixed-wait: longer than the two searches and the gap.
            assert.include(e.f.map((x) => x[1]), "empty", "fixture: its row seen");
            if (e.f.some((x) => x[1] === "empty" && x[2] === "lib")) bad.push(["an empty place", e.f]);
            const r = await run("another click", "two", "mid", 600, async (gap) => {
                await settle(() => gap.from, "fixture: in the gap");
                jump("mid");
                assert.equal(gap.to, 0, "fixture: the third jump in the gap");
                await wvT.sleep(3500);   // fixed-wait: longer than the searches left.
            });
            if (apart(r.f).length) bad.push(["another click", r.f]);
            const s = await run("a jump that never ends", "two", "two", 300, () => wvT.sleep(3200), { deaf: true });   // fixed-wait: longer than the two searches and the gap.
            if (apart(s.f).length || s.gone > 4000) bad.push(["a jump that never ends", s.gone, s.f]);
            // lib/list-hold.ts LIST_HOLD_MAX_MS after the second jump, whatever Zotero does.
            const m = await run("Zotero stuck", "two", "two", 6000, () => wvT.sleep(8500));   // fixed-wait: longer than the gap.
            if (m.gone < 4000 || m.gone > 5600) bad.push(["Zotero stuck", m.gone, m.f]);
        }
        finally {
            waitBack();
            delete pics.tree.empty;
            await go("lib");
            await empty.eraseTx();
            delete colls.empty;
        }
        assert.deepEqual(bad, [], "[what, when the copy was last seen, frames]");
    });

    it("Weavero's filter on: the filtered list of the same place", async () => {
        try {
            wv._activeGroup().itemType = ["journalArticle"];
            wv._renderFilterBar();
            wv._applyItemsListFilter({ cascade: true });
            await takePics();
            assert.isBelow(rp().getRowCount(), rp()._rows.length, "fixture: the filter hides rows");
            await checkAll("filter", MOVES);
            await slowSearch(250, () => checkAll("filter, slow", [["one", "lib"], ["lib", "two"]]));
        }
        finally {
            wv._clearAllFilters();
            await settle(() => rp().getRowCount() === rp()._rows.length, "the filter off");
            await takePics();
        }
    });

    it("a big list at its next visit: the same rows in the order Zotero's own sort gives them", async () => {
        const ids = () => rp()._rows.filter((r) => !r.level).map((r) => r.ref.id);
        // Zotero's: the papers as the search gives them, by their ids, then its comparison.
        const fresh = () => rp()._rows.filter((r) => !r.level).sort((a, b) => a.ref.id - b.ref.id).sort((a, b) => rp()._compareRows(a, b)).map((r) => r.ref.id);
        for (const k of [0, 1]) {
            await go("lib");
            assert.isAtLeast(ids().length, N - 1, "fixture: all of them");
            assert.deepEqual(ids(), fresh(), "visit " + k);
            await go("one");
            // A title that takes its paper elsewhere in the list, changed while another list is on show.
            if (!k) { items[7].setField("title", "Aaa first of all"); await items[7].saveTx({ skipSelect: true }); }
        }
        // The tree built again (an item put in the trash, a feed added): other row objects, the same order handed to the sort.
        const before = cv.getRow(idx(rowID("lib")));
        await cv.reload();
        cv.selection.selectEventsSuppressed = false;
        await settle(() => idx(rowID("lib")) >= 0 && cv.getRow(idx(rowID("lib"))) !== before, "fixture: a new row");
        await go("lib");
        assert.deepEqual(iv().collectionTreeRows[0]._cachedResults.slice(0, ids().length), ids(), "in its last order after a rebuild");
        assert.deepEqual(ids(), fresh(), "and sorted as Zotero sorts");
        items[7].setField("title", "Waves on wet sand, part 0");
        await items[7].saveTx({ skipSelect: true });
        await takePics();
    });

    it("the still copies over the two panes look like what they cover", async () => {
        // Scrollbars that float over the list (GNOME, Windows 11, macOS) fade for a while after a scroll: the picture before had
        // the last of one, the next had not -- 620 px of the list, with no copy over it too (2026-12-31). Fixed ones for this case.
        const BARS = "ui.useOverlayScrollbars", hadBars = Services.prefs.prefHasUserValue(BARS), wasBars = hadBars ? Services.prefs.getIntPref(BARS) : 0;
        const floating = () => win.matchMedia("(-moz-overlay-scrollbars)").matches, floated = floating();
        const DARK = "ui.systemUsesDarkTheme", hadDark = Services.prefs.prefHasUserValue(DARK), wasDark = hadDark ? Services.prefs.getIntPref(DARK) : 0;
        const boxes = { tree: cv.domEl, list: iv().domEl }, before = {}, bad = {};
        try {
            Services.prefs.setIntPref(BARS, 0);
            await settle(() => !floating(), "fixture: scrollbars that do not fade");
            const shot = async (box) => {
                const q = box.getBoundingClientRect(), bmp = await wvT.picture(win, new win.DOMRect(q.x, q.y, q.width, q.height));
                const c = new win.OffscreenCanvas(bmp.width, bmp.height), g = c.getContext("2d");
                g.drawImage(bmp, 0, 0);
                return g.getImageData(0, 0, bmp.width, bmp.height);
            };
            const apartPx = (a, b) => { let n = 0; for (let i = 0; i < a.data.length; i += 4) if (Math.abs(a.data[i] - b.data[i]) + Math.abs(a.data[i + 1] - b.data[i + 1]) + Math.abs(a.data[i + 2] - b.data[i + 2]) > 12) n++; return n; };
            // The row selected in a table with the focus has a white arrow and a white icon: 105 px of the tree, dark on the copy, when
            // a test before had left the focus there (2026-12-31).
            for (const [who, dark] of /** @type {["list"|"tree", number][]} */ ([["list", 0], ["tree", 0], ["tree", 1]])) {
                const what = ", " + (dark ? "dark" : "light") + ", the focus in the " + who;
                Services.prefs.setIntPref(DARK, dark);
                await settle(() => win.matchMedia("(prefers-color-scheme: dark)").matches === !!dark, "fixture: " + (dark ? "dark" : "light"));
                await go("mid");
                (who === "tree" ? cv : iv()).tree.focus();
                await settle(() => boxes[who].contains(doc.activeElement), "fixture: the focus in the " + who);
                await wvT.sleep(300);   // fixed-wait: the colours that fade to the other scheme, and the arrow's turn (0.125 s), are over.
                for (const k of Object.keys(boxes)) before[k] = await shot(boxes[k]);
                // Nothing is selected until `go` is called: the copies stand over panes that have not changed.
                let open = () => {};
                const gate = new Promise((r) => { open = () => r(undefined); });
                cv.selectWait = () => gate;
                let went;
                try {
                    went = wv._wvJrGo(cv, rowID("one"), rowID("one"), win, () => true);
                    for (let i = 0; i < 3; i++) await frame();
                    for (const k of Object.keys(boxes)) {
                        assert.ok(boxes[k].querySelector(":scope > .wv-list-held"), "a copy over the " + k);
                        const n = apartPx(before[k], await shot(boxes[k]));
                        line("copy of the " + k + what + ": " + n + " px apart of " + before[k].width * before[k].height);
                        if (n > 40) bad[k + what] = n;
                    }
                }
                finally { delete cv.selectWait; open(); }
                await went;
            }
        }
        finally {
            if (hadDark) Services.prefs.setIntPref(DARK, wasDark); else Services.prefs.clearUserPref(DARK);
            if (hadBars) Services.prefs.setIntPref(BARS, wasBars); else Services.prefs.clearUserPref(BARS);
            await settle(() => floating() === floated, "the scrollbars as they were");
        }
        assert.deepEqual(bad, {}, "pixels that differ");
        assert.isNull(cv.domEl.querySelector(".wv-list-held"), "gone after");
        assert.equal(cv.domEl.style.isolation + iv().domEl.style.isolation, "", "and Zotero's boxes as they were");
    });

    it("the pin stays pressed until its place is on show; a row chosen in the tree meanwhile wins", async () => {
        await slowSearch(200, async () => {
            await go("one");
            const states = [], b = pin("lib");
            await watch(click("lib"), "lib", (_ms, t) => { states.push([t, b.hasAttribute("data-wv-going")]); });
            assert.deepEqual(states[0], ["one", true], "the first frame: pressed, nothing moved");
            assert.isEmpty(states.filter((x) => x[0] === "one" && !x[1]), "pressed as long as the old place is shown");
            await settle(() => !b.hasAttribute("data-wv-going"), "not pressed any more");
            await go("one");
            const f = await watch(async () => { command(b); await frame(); pressRow("two"); await wvT.sleep(600); }, "two");   // fixed-wait: longer than the bookmark's search.
            line("a row pressed meanwhile " + JSON.stringify(f));
            assert.notInclude(f.map((x) => x[1]), "lib", "the bookmark does not take the tree back");
            assert.deepEqual(apart(f), [], "and nothing false on the way");
            // The same by code (a link, a search), with no press in the tree.
            await go("one");
            const f2 = await watch(async () => { command(b); await frame(); await cv.selectByID(rowID("two")); await wvT.sleep(600); }, "two");   // fixed-wait: longer than the bookmark's search.
            line("a row selected by code meanwhile " + JSON.stringify(f2));
            assert.notInclude(f2.map((x) => x[1]), "lib", "the bookmark does not take the tree back from a link");
            assert.deepEqual(apart(f2), [], "and nothing false on the way, from a link");
            // Past the 400 ms: the message then on show is the bookmark's place's, and its list comes after it.
            await go("one");
            const f3 = await slowSearch(400, () => watch(async () => { command(b); await frame(); await cv.selectByID(rowID("two")); await wvT.sleep(1000); }, "two"));   // fixed-wait: longer than the bookmark's search.
            line("a row selected by code meanwhile, past the limit " + JSON.stringify(f3));
            assert.deepEqual(apart(f3), [], "and nothing false on the way, past the limit");
            // An item's bookmark meanwhile: the last click.
            await go("one");
            command(b);
            await frame();
            await wv._bmShowInLibrary({ type: "item", libraryID: LIB(), itemKey: items[501].key }, win);
            await wvT.sleep(600);   // fixed-wait: longer than the bookmark's search.
            const sel = iv().getSelectedItems().map((x) => x.id);
            assert.deepEqual([sel, covered()], [[items[501].id], false], "the item's bookmark, the last click, stays");
        });
    });

    it("a real press on a row seen in the tree while the bookmark's place loads: the last click wins", async () => {
        const bad = [];
        for (const [slow, from, bm, row, at] of /** @type {[number, string, string, string, number][]} */ ([[0, "lib", "one", "two", 10], [0, "lib", "one", "two", 40], [0, "one", "lib", "two", 30], [0, "one", "lib", "two", 90],
            [0, "one", "lib", "one", 30], [300, "one", "lib", "one", 90], [300, "one", "lib", "two", 200], [300, "mid", "lib", "one", 200], [900, "one", "lib", "two", 600]])) {
            await go(from);
            const over = await slowSearch(slow, async () => {
                command(pin(bm));
                await wvT.sleep(at);   // fixed-wait: the press falls while the bookmark's place loads.
                const c = covered();
                pressSeen(row);
                await wvT.sleep(slow + 500);   // fixed-wait: longer than the bookmark's search, so it had the time to do harm.
                return c;
            });
            const ok = await wvT.waitFor(() => (loaded(row)() && treePlace() === row && listPlace() === row) || null, 8000, 30);
            line("a press: " + JSON.stringify({ slow, from, bm, row, at, over, end: [treePlace(), listPlace()] }));
            if (!ok) bad.push([slow, from, bm, row, at, over, treePlace(), listPlace()]);
        }
        assert.deepEqual(bad, [], "[search held, from, bookmark, row pressed, after ms, a copy over it, the tree's place, the list's]");
    });

    it("a real press on a row's arrow, on the still copy: that row opens, the bookmark's place comes", async () => {
        const mid = () => idx(rowID("mid"));
        await go("one");
        if (cv.isContainerOpen(mid())) await cv.toggleOpenState(mid());
        for (let i = 0; i < 3; i++) await frame();
        try {
            await slowSearch(300, async () => {
                command(pin("lib"));
                for (let i = 0; i < 3; i++) await frame();
                assert.isTrue(covered(), "fixture: a copy over the tree");
                pressSeen("mid", true);
                await settle(() => cv.isContainerOpen(mid()), "opened");
            });
            await settle(loaded("lib"), "My Library, the bookmark's place");
        }
        finally { if (cv.isContainerOpen(mid())) await cv.toggleOpenState(mid()); }
    });

    it("a real press on a pinned parent, on the still copy: that parent", async () => {
        await go("one");
        await watch(click("two"), "two");
        for (let i = 0; i < 6; i++) await frame();
        // Chalk at the top, My Library, its parent, pinned over the rows above it (pane.ts _wvCollAidsRender).
        const pinned = () => [...seen(cv.domEl).querySelectorAll(".wv-sticky-row")].find((x) => x.textContent.trim() === pics.tree.lib);
        assert.ok(pinned(), "fixture: My Library pinned");
        command(pin("mid"));
        await wvT.waitFor(() => covered() || null, 1000, 1);
        assert.isTrue(covered(), "fixture: a copy over the tree");
        assert.ok(pinned(), "the copy shows the pinned parent");
        press(pinned());
        await settle(loaded("lib"), "My Library");
    });

    it("what is done to the list while the place loads is done to the new place, with no search more than the tree's own row takes", async () => {
        const P = /** @type {any} */ (Zotero.Search.prototype), host = [doc.querySelector("library-view"), zp()].find((h) => h && typeof h._refreshAdvancedSearchPane === "function");
        assert.ok(host, "fixture: the Advanced Search's host");
        /** The searches of a switch from a collection to My Library. */
        const count = async (act) => {
            await go("lib");
            await go("one");
            await wvT.sleep(300);   // fixed-wait: nothing of the place left is under way.
            const orig = P.search;
            let n = 0;
            P.search = async function () { n++; const r = await orig.apply(this, arguments); await wvT.sleep(150); return r; };   // fixed-wait: a slow disk, on purpose.
            try { act(); await wvT.sleep(200); await settle(loaded("lib"), "My Library"); } finally { P.search = orig; }   // fixed-wait: past the first search.
            return n;
        };
        const bad = [];
        const both = async (what, more = () => {}) => {
            const row = await count(() => { pressRow("lib"); more(); }), bm = await count(() => { command(pin("lib")); more(); });
            line("searches, " + what + ": the row " + row + ", the bookmark " + bm);
            if (bm > row) bad.push([what, row, bm]);
        };
        await both("plain");
        await both("an item redrawn meanwhile", () => { win.setTimeout(() => { Zotero.Notifier.trigger("redraw", "item", [items[5].id]); }, 60); });
        // An Advanced Search open: Zotero puts it on each row it selects (libraryView.js _refreshAdvancedSearchPane).
        const s = /** @type {any} */ (new Zotero.Search()), own = Object.prototype.hasOwnProperty.call(host, "_refreshAdvancedSearchPane"), orig = host._refreshAdvancedSearchPane;
        s.libraryID = LIB(); s.addCondition("title", "contains", "Jets");
        host._refreshAdvancedSearchPane = function (rows) { const r = orig.apply(this, arguments); if (rows) for (const x of rows) x.setAdvancedSearch(s); return r; };
        try { await both("an Advanced Search open"); assert.isBelow(rp().getRowCount(), N, "fixture: it filters"); }
        finally { if (own) host._refreshAdvancedSearchPane = orig; else delete host._refreshAdvancedSearchPane; await go("lib"); await go("one"); }
        // A quick search made meanwhile stays: Zotero empties it at the select, which is the click's.
        await slowSearch(250, async () => {
            command(pin("lib"));
            await wvT.sleep(60);   // fixed-wait: the quick search falls while the place loads.
            await iv().setFilter("search", "Jets");
        });
        await settle(() => cv.getRow(cv.selection.focused).id === rowID("lib") && iv().collectionTreeRows[0].id === rowID("lib") && !covered(), "My Library");
        await wvT.sleep(400);   // fixed-wait: a late switch would have emptied it by then.
        const kept = iv().collectionTreeRows[0].searchText;
        await iv().setFilter("search", "");
        if (kept !== "Jets") bad.push(["the quick search made meanwhile", "Jets", kept]);
        assert.deepEqual(bad, [], "[what, the row's searches, the bookmark's] and the quick search kept");
    });

    it("Weavero disabled while a place loads: the tree stays Zotero's", async () => {
        await go("one");
        const jw = cv.tree._jsWindow, me = Object.create(wv);   // disabled for this jump alone
        await slowSearch(400, async () => {
            const went = me._wvJrGo(cv, rowID("lib"), rowID("lib"), win, () => true);
            await frame();
            wv._wvJrRelease(jw);
            me._wvDestroyed = true;
            await cv.reload();
            cv.selection.selectEventsSuppressed = false;
            await went;
        });
        for (let i = 0; i < 3; i++) await frame();
        assert.deepEqual([Object.prototype.hasOwnProperty.call(jw, "scrollTo"), jw.innerElem.style.marginBottom, covered()], [false, "", false], "[its scrollTo wrapped, room under it, a copy]");
        await go("lib");
    });

    if (TIMES) it("the times of each switch", async function () {
        this.timeout(1500000);
        const M = [], now = () => win.performance.now();
        const P = /** @type {any} */ (Zotero).CollectionTreeRow.prototype, T = /** @type {any} */ (Zotero).Tags;
        const undo = [];
        const wrap = (o, k, name) => {
            const own = Object.prototype.hasOwnProperty.call(o, k), orig = o[k];
            o[k] = function () {
                const a = now(), r = orig.apply(this, arguments), end = () => M.push([name, a, now()]);
                if (r && typeof r.then === "function") return r.then((v) => { end(); return v; }, (e) => { end(); throw e; });
                end();
                return r;
            };
            undo.push(() => { if (own) o[k] = orig; else delete o[k]; });
        };
        wrap(P, "getSearchResults", "query");
        wrap(T, "getAllWithin", "tags");
        wrap(rp(), "_sort", "sort");
        const runL = rp().runListeners;
        rp().runListeners = function (t, _rows, o) { if (t === "update") M.push([o && o.loading ? "loading" : "ready", now(), now()]); return runL.apply(this, arguments); };
        undo.push(() => { delete rp().runListeners; });
        // Under Weavero's own wrap of the refresh: its next one goes on top of this.
        const orig = rp()._wvOrigRefreshForChevronCompute;
        if (orig) {
            rp()._wvOrigRefreshForChevronCompute = async function () { const a = now(); try { return await orig.apply(this, arguments); } finally { M.push(["refresh", a, now()]); } };
            undo.push(() => { rp()._wvOrigRefreshForChevronCompute = orig; wv._patchRefreshForChevrons(rp(), win); });
            wv._patchRefreshForChevrons(rp(), win);
        }
        const med = (a) => { const s = a.filter((x) => x !== null).sort((x, y) => x - y); return s.length ? Math.round(10 * (s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2)) / 10 : null; };
        const one = async (from, to, act, quiet) => {
            await go(from);
            if (quiet) await wvT.sleep(quiet);   // fixed-wait: the Tag Selector's queries of the place left are over.
            M.length = 0;
            const t0 = now();
            const f = await watch(act, to);
            const get = (n, i) => { const m = M.filter((x) => x[0] === n && x[2] >= t0)[0]; return m ? m[i] - t0 : null; };
            const first = (k) => { const x = f.find((y) => y[k] === to); return x ? x[0] : null; };
            const refreshed = get("refresh", 2), ready = get("ready", 1);
            return {
                row: first(1), queryStart: get("query", 1), queryEnd: get("query", 2), sort: get("sort", 2) === null ? null : get("sort", 2) - get("sort", 1),
                weavero: refreshed === null || ready === null ? null : ready - refreshed, ready, list: first(2),
                gap: first(2) - first(1), apart: apart(f).reduce((n, x) => n + x[3], 0), tags: get("tags", 2),
            };
        };
        try {
            for (const tags of [false, true]) {
                if (zp().tagSelectorShown() !== tags) await zp().toggleTagSelector();
                for (const how of ["bookmark", "row"]) {
                    for (const [name, from, to, quiet] of [["My Library to 1 item", "lib", "one", 1200], ["1 item to My Library", "one", "lib", 300], ["1 item to 1 item", "one", "two", 300], ["My Library to 1 item, at once", "lib", "one", 0]]) {
                        const all = [];
                        for (let k = 0; k < 10; k++) all.push(await one(from, to, how === "row" ? () => { pressRow(to); } : click(to), quiet));
                        const out = {};
                        for (const c of Object.keys(all[0])) { const v = all.map((x) => x[c]); out[c] = [med(v), Math.round(10 * Math.max(...v.map((x) => (x === null ? -1 : x)))) / 10]; }
                        line("TIMES " + JSON.stringify({ how, tags, name, n: all.length, median_longest: out }));
                    }
                }
            }
        }
        finally { undo.reverse().forEach((f) => f()); }
    });
});
