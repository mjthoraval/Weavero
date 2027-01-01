/* global describe, it, before, after, afterEach, assert, Zotero, Services, wvT */

// A click on a section jump moves everything at once (src/modules/left-jumps.ts, src/lib/one-step.ts).
// MJT 2026-12-25 19:28: "When I click on the Feeds button, it first focuses the center pane, then moves the left pane.
// Can you make it all move at once to the final position?" FAILS on the code before it: the tree was scrolled only when
// the items list had loaded, so it was drawn in three places.
//
// What the two panes show is read in every animation frame, before its paint: the rows drawn in the tree (text, place,
// selected), and the items list (its message, its rows, its column titles). The left pane must change once, never after the
// center; the center must change once, from the old list to the final one. That both do so in the same frame (MJT
// 2026-12-29 09:39) is test/jump-same-place.spec.js's.
//
// No network, no real library: invented collections, a made-up group, dead feeds, invented papers.
// WV_JUMP_FEEDS / WV_JUMP_ITEMS: another size of fixture, for a measure (default 20 feeds of 100 items).

describe("Weavero — a section jump moves the two panes in one step", function () {
    this.timeout(180000);
    const B = Services.prefs.getBranch("extensions.zotero.");
    const LAYOUT = "weavero.bookmarksLayout", FT_PREF = "weavero.leftTabFeeds", OPEN_PREF = "sourceList.persist", GF_PREF = "weavero.groupLibrariesCollapsed";
    const LIB = () => Zotero.Libraries.userLibraryID;
    const N_FEEDS = parseInt(Services.env.get("WV_JUMP_FEEDS"), 10) || 20, N_ITEMS = parseInt(Services.env.get("WV_JUMP_ITEMS"), 10) || 100;
    const HEAD = { lib: () => "L" + LIB(), groups: () => "HG", feeds: () => "F1" };
    let wv, win, doc, cv, group = null, deep = null, savedSettings = null;
    const had = {}, colls = [], feeds = [], items = [];

    const colPane = () => wvT.lib().wvViewEl(doc, "zotero-collections-pane");
    const jump = (s) => colPane().querySelector(":scope > .wv-lt-bar .wv-lt-jumps > .wv-lt-jump-" + s);
    const jw = () => cv.tree._jsWindow;
    const body = () => jw().targetElement;
    const idx = (id) => { const i = cv._rowMap ? cv._rowMap[id] : undefined; return typeof i === "number" ? i : -1; };
    const focusedID = () => { const r = cv.getRow(cv.selection.focused); return r ? r.id : null; };
    const iv = () => win.ZoteroPane.itemsView;
    const shownID = () => { const r = iv().collectionTreeRows && iv().collectionTreeRows[0]; return r ? r.id : null; };
    const settle = async (pred, what, ms = 10000) => {
        const ok = await wvT.waitFor(() => { try { return pred() || null; } catch (e) { return null; } }, ms, 30);
        assert.ok(ok, what);
    };
    const command = (b, alt) => {
        const ev = doc.createEvent("XULCommandEvent");
        ev.initCommandEvent("command", true, true, win, 0, false, !!alt, false, false, 0, null, 0);
        b.dispatchEvent(ev);
    };

    /** The rows of a virtualized list drawn in its box: [text, y, selected]. */
    const drawn = (box, sel) => {
        const top = box.getBoundingClientRect().top, h = box.clientHeight, out = [];
        for (const r of box.querySelectorAll(sel)) {
            const q = r.getBoundingClientRect(), y = Math.round(q.top - top);
            if (y + q.height > 1 && y < h) out.push([r.textContent.trim().slice(0, 40), y, r.classList.contains("selected")]);
        }
        return out.sort((a, b) => a[1] - b[1]);
    };
    /** The tree as the user sees it: the still copy over it while the new place loads (src/lib/list-hold.ts), else itself. */
    const left = () => {
        const held = cv.domEl.querySelector(":scope > .wv-list-held"), box = (held && held.querySelector(".virtualized-table-body")) || body();
        return { rows: drawn(box, ".row"), top: Math.round(box.scrollTop) };
    };
    const center = () => {
        // The still copy over the list while another loads (src/lib/list-hold.ts) is what the user sees.
        const root = iv().domEl.querySelector(":scope > .wv-list-held") || iv().domEl, msg = root.querySelector(".items-tree-message"), tb = root.querySelector(".virtualized-table-body");
        const on = (el) => !!el && win.getComputedStyle(el).display !== "none" && el.getClientRects().length > 0;
        return {
            msg: on(msg) ? msg.textContent.trim().slice(0, 60) : null,
            heads: on(tb) ? [...root.querySelectorAll(".virtualized-table-header .cell")].map((c) => c.textContent.trim()).join("|") : null,
            rows: on(tb) ? drawn(tb, ".row").map((r) => r[0] + "@" + r[1] + (r[2] ? "*" : "")) : null,
        };
    };
    /** Each distinct picture of the two panes from the click on, with its time in ms, until both are still for 30
     *  frames; `moves`: the center must have changed first (a slow disk holds Zotero before its first change). */
    const record = async (act, done, moves = true) => {
        const L = [{ ms: 0, v: left() }], C = [{ ms: 0, v: center() }];
        const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
        const t0 = win.performance.now();
        let ended = false;
        const ran = Promise.resolve(act()).then(itemsThere).finally(() => { ended = true; });
        for (let still = 0, n = 0; still < 30 && n < 1200; n++) {
            await new Promise((r) => win.requestAnimationFrame(r));
            const ms = Math.round(win.performance.now() - t0), l = left(), c = center();
            still++;
            if (!same(l, L[L.length - 1].v)) { L.push({ ms, v: l }); still = 0; }
            if (!same(c, C[C.length - 1].v)) { C.push({ ms, v: c }); still = 0; }
            if (!ended || !done() || (moves && C.length < 2)) still = 0;
        }
        await ran;
        return { L: L.slice(1), C: C.slice(1) };
    };
    const brief = (r) => JSON.stringify({
        left: r.L.map((x) => [x.ms, "top " + x.v.top, x.v.rows.slice(0, 2).map((q) => q[0]).join(", "), "sel " + x.v.rows.filter((q) => q[2]).map((q) => q[0] + "@" + q[1]).join(",")]),
        center: r.C.map((x) => [x.ms, x.v.msg !== null ? "message " + x.v.msg : (x.v.rows || []).length + " rows: " + (x.v.rows || []).slice(0, 2).join(", ") + " / " + String(x.v.heads).slice(0, 60)]),
    });
    /** A line in the run's log (the runner page's own debug, as the suite's lines). */
    const line = (t) => { try { globalThis.debug("[wv-jump1] " + t); } catch (e) {} };
    const say = (what, r) => line(what + " " + brief(r));
    /** One change on the left, `id`'s row drawn at the top (or `y`), not after the center's; one change in the center. */
    const oneStep = (r, id, what) => {
        const text = what + ": " + brief(r);
        assert.isAtMost(r.L.length, 1, "the left pane takes its final place in one step -- " + text);
        // A list that takes longer than the two panes stand still (a disk held by others: Zotero writes its columns first)
        // shows Zotero's message after all, by design (jump-room.ts JR_STILL_MS).
        const slow = r.C.length && r.C[r.C.length - 1].ms > 400;
        if (slow) line("slow machine, the center's one step not judged: " + text);
        else assert.equal(r.C.length, 1, "the center goes from the old list to the final one in one step -- " + text);
        assert.isAtLeast(r.C.length, 1, "the center changed -- " + text);
        if (r.L.length) assert.isAtMost(r.L[0].ms, r.C[0].ms, "the left pane is not behind the center -- " + text);
        atTop(id, text);
    };
    const atTop = (id, what) => {
        const el = jw()._renderedRows.get(idx(id));
        // Just under the pinned parents, which cover the top edge (none over a section's head).
        const y = el ? el.getBoundingClientRect().top - body().getBoundingClientRect().top - wv._wvCollPinnedPx(cv, idx(id)) : null;
        assert.ok(y !== null && Math.abs(y) <= 1, id + "'s row at the top of the pane (" + y + ") -- " + what);
    };
    /** The items list on the row now selected, loaded and drawn: behind any collection change in flight (Zotero names the
     *  new row before it starts its load, feeds-tab.ts ftItemsSettled). */
    const itemsThere = async () => { await win.ZoteroPane.onCollectionSelected(); await iv().waitForLoad(); };
    const loaded = (id) => () => !iv().domEl.querySelector(":scope > .wv-list-held") && focusedID() === id && shownID() === id && iv()._loadingDeferredResolved !== false;
    /** My Library or a row of it on show, every section open, the tree at `top`. */
    const from = async (id, top = 0) => {
        await wv._wvLjShowAll(win, colPane());
        // fixed-wait: a cap on Zotero's selectWait (it can wait for a select event that never comes), not a wait.
        await Promise.race([cv.selectByID(id), wvT.sleep(8000)]);
        await itemsThere();
        await settle(loaded(id), "fixture: " + id + " shown");
        try { wv._wvJrRelease(jw()); } catch (e) {}
        jw().scrollTo(top);
        await record(() => {}, () => true, false);
    };

    before(async function () {
        colls.length = feeds.length = items.length = 0;   // a rerun alone runs this again: the first pass's are erased
        this.timeout(600000);
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        for (const m of ["_wvLjJump", "_wvLjShowOnly", "_wvLjShowAll", "_wvLjFold", "_wvJrRelease", "_bmPlaceRowTop", "_bmActivateBookmark", "_wvGfReloadKeep", "_wvFdRefresh", "_wvFdSettingsSet"]) wvT.method(m);
        win = Zotero.getMainWindow();
        doc = win.document;
        for (const p of [LAYOUT, FT_PREF, OPEN_PREF, GF_PREF]) had[p] = B.prefHasUserValue(p) ? Zotero.Prefs.get(p) : undefined;
        Zotero.Prefs.set(LAYOUT, "button");
        Zotero.Prefs.set(FT_PREF, false);
        Zotero.Prefs.clear(GF_PREF);
        cv = win.ZoteroPane.collectionsView;
        savedSettings = JSON.parse(JSON.stringify(await wv._wvFdSettingsGet()));
        await wv._wvFdSettingsSet({ myNames: [], alerts: [], followed: ["Thoranel, Mette-Jane"] });
        if (!Zotero.Users.getCurrentUserID()) await Zotero.Users.setCurrentUserID(1);
        if (!Zotero.Users.getName(Zotero.Users.getCurrentUserID())) await Zotero.Users.setName(Zotero.Users.getCurrentUserID(), "Name");
        group = /** @type {any} */ (new Zotero.Group());
        // A made-up id below 1,000,000: never one of the maintainer's real groups.
        group.id = Zotero.Utilities.rand(100000, 1000000); group.name = "Pebble group"; group.description = "";
        group.editable = true; group.filesEditable = true; group.version = 1; group.archived = false;
        await group.saveTx();
        for (let i = 0; i < N_FEEDS; i++) {
            const f = /** @type {any} */ (new Zotero.Feed());
            f.name = "Journal of Pebbles " + String(i).padStart(2, "0"); f.description = "";
            f.url = "https://wv-jump-one.invalid/" + Zotero.Utilities.randomString() + ".xml";
            f.refreshInterval = 24 * 60; f.cleanupReadAfter = 60; f.cleanupUnreadAfter = 90;
            // Checked just now: the scheduler leaves it alone (feed-erase-refresh.spec.js).
            f._set("_feedLastCheck", Zotero.Date.dateToSQL(new Date(), true));
            await f.saveTx({ skipSelect: true });
            feeds.push(f);
        }
        const word = ["Drops", "Jets", "Films", "Bubbles", "Grains", "Waves", "Plumes"];
        await Zotero.DB.executeTransaction(async () => {
            const coll = async (name, libraryID, parentID) => {
                const c = /** @type {any} */ (new Zotero.Collection());
                c.name = name; c.libraryID = libraryID; if (parentID) c.parentID = parentID;
                await c.save({ skipSelect: true });
                colls.push(c);
                return c;
            };
            for (let i = 0; i < 60; i++) await coll("Pebbles " + String(i).padStart(2, "0"), LIB());
            deep = await coll("Under pebbles", LIB(), colls[40].id);
            for (const libraryID of [LIB(), group.libraryID]) {
                for (let i = 0; i < 40; i++) {
                    const it = /** @type {any} */ (new Zotero.Item("journalArticle"));
                    it.libraryID = libraryID;
                    it.setField("title", word[i % 7] + " on wet sand, part " + i);
                    if (libraryID === LIB()) it.setCollections([colls[i % 2 ? 40 : 45].id]);
                    await it.save({ skipSelect: true });
                    items.push(it);
                }
            }
            for (const f of feeds) {
                for (let i = 0; i < N_ITEMS; i++) {
                    const it = /** @type {any} */ (new Zotero.FeedItem("journalArticle"));
                    it.libraryID = f.libraryID;
                    it.guid = "wv-jump1-" + Zotero.Utilities.randomString();
                    it.setField("title", word[(i * 3 + f.libraryID) % 7] + " and stones, paper " + f.libraryID + "." + i);
                    it.setField("date", "2026-12-" + String(1 + i % 24).padStart(2, "0"));
                    it.setCreators([{ creatorType: "author", lastName: i % 9 ? "Nobody" + i : "Thoranel", firstName: "Mette-Jane" }]);
                    await it.save();
                }
            }
        });
        await wv._wvFdRefresh("spec-jump-one", { rebuild: true });
        await settle(() => idx("F1") >= 0 && idx("HG") >= 0 && idx("C" + colls[59].id) >= 0 && jump("feeds") && !jump("feeds").hasAttribute("hidden"), "fixture: the rows and the jumps", 20000);
        // Each list once before: its data and its columns read.
        for (const id of ["F1", "L" + group.libraryID, "L" + LIB()]) await from(id);
    });

    after(async function () {
        this.timeout(300000);
        if (!wv || !cv) return;
        // fixed-wait: a cap on Zotero's selectWait, not a wait.
        try { await Promise.race([cv.selectByID("L" + LIB()), wvT.sleep(4000)]); } catch (e) {}
        try { wv._wvJrRelease(jw()); } catch (e) {}
        try { if (savedSettings) await wv._wvFdSettingsSet(savedSettings); } catch (e) {}
        for (const o of [...feeds, ...(group ? [group] : [])]) { try { if (Zotero.Libraries.exists(o.libraryID)) await o.eraseTx(); } catch (e) {} }
        await wvT.erase(...items.filter((it) => it.libraryID === LIB()).reverse());
        for (const c of colls.reverse()) { try { await c.eraseTx(); } catch (e) {} }
        for (const p of Object.keys(had)) { if (had[p] === undefined) Zotero.Prefs.clear(p); else Zotero.Prefs.set(p, had[p]); }
    });

    it("Feeds, from My Library: the left pane at once, then the ranked list, each in one step", async () => {
        const times = [], runs = [];
        for (let k = 0; k < 5; k++) {
            await from("L" + LIB());
            const r = await record(() => command(jump("feeds")), loaded("F1"));
            say("feeds " + k, r);
            times.push([r.L.length ? r.L[r.L.length - 1].ms : null, r.C[r.C.length - 1].ms]);
            runs.push(r);
            const f = iv().getSortField ? iv().getSortField() : null;
            assert.equal(f, wv._wvFdColKey, "ranked by relevance");
            const score = (i) => { const rec = wv._wvFdRecOf(iv().getRow(i).ref.id); return rec ? rec.score : -1; };
            assert.isAtLeast(score(0), score(iv().rowCount - 1), "the final order");
        }
        line("feeds: the left pane's and the center's last change, ms: " + JSON.stringify(times));
        runs.forEach((r, k) => oneStep(r, "F1", "Feeds, run " + k));
    });

    it("Feeds folded before: opened, selected and at the top in one step", async () => {
        await from("L" + LIB());
        await wv._wvLjFold(cv, "feeds");
        await settle(() => !cv.isContainerOpen(idx("F1")), "fixture: folded");
        await record(() => {}, () => true, false);
        const r = await record(() => command(jump("feeds")), loaded("F1"));
        say("feeds folded", r);
        oneStep(r, "F1", "Feeds folded");
        assert.isTrue(cv.isContainerOpen(idx("F1")), "open");
    });

    it("My Library and Group Libraries, from Feeds", async () => {
        await from("F1", 1e6);
        let r = await record(() => command(jump("lib")), loaded("L" + LIB()));
        say("lib", r);
        oneStep(r, HEAD.lib(), "My Library");
        await from("F1", 0);
        r = await record(() => command(jump("groups")), loaded("L" + group.libraryID));
        say("groups", r);
        oneStep(r, HEAD.groups(), "Group Libraries");
        await from("F1", 0);
        await wv._wvLjFold(cv, "groups");
        await record(() => {}, () => true, false);
        r = await record(() => command(jump("groups")), loaded("L" + group.libraryID));
        say("groups folded", r);
        oneStep(r, HEAD.groups(), "Group Libraries folded");
    });

    it("Show Only (Alt+click): the section opened, the others folded, in one step", async () => {
        await from("L" + feeds[2].libraryID, 1e6);
        await from("L" + LIB());
        const r = await record(() => command(jump("feeds"), true), loaded("L" + feeds[2].libraryID));
        say("only feeds", r);
        oneStep(r, "F1", "Show Only Feeds");
        assert.isFalse(cv.isContainerOpen(idx("L" + LIB())), "My Library folded");
    });

    it("Show Only My Library, its search longer than the two panes stand still: selected before the others are folded", async () => {
        await from("F1", 1e6);
        const P = /** @type {any} */ (Zotero.Search.prototype), orig = P.search;
        P.search = async function () { const r = await orig.apply(this, arguments); await wvT.sleep(900); return r; };   // fixed-wait: a slow disk, on purpose.
        let r;
        try { r = await record(() => command(jump("lib"), true), loaded("L" + LIB())); } finally { P.search = orig; }
        say("only my library, slow", r);
        assert.isAtMost(r.L.length, 1, "the left pane in one step -- " + brief(r));
        assert.deepEqual([focusedID(), cv.isContainerOpen(idx("L" + LIB())), cv.isContainerOpen(idx("F1"))], ["L" + LIB(), true, false], "selected, open, Feeds folded");
    });

    it("a library bookmark that puts its row at the top: a collection, one under a folded parent, a feed", async () => {
        const go = async (bm, id, what) => {
            const r = await record(() => wv._bmActivateBookmark(bm, {}, win), loaded(id));
            say(what, r);
            oneStep(r, id, what);
        };
        await from("F1", 1e6);
        await go({ id: "wv-j1a", type: "collection", libraryID: LIB(), collectionKey: colls[45].key }, "C" + colls[45].id, "a collection");
        await from("F1", 1e6);
        await go({ id: "wv-j1c", type: "library", libraryID: feeds[5].libraryID }, "L" + feeds[5].libraryID, "a feed");
        await from("F1", 1e6);
        await go({ id: "wv-j1d", type: "treerow", libraryID: LIB(), rowID: "U" + LIB() }, "U" + LIB(), "Unfiled Items");
        // The pinned parent covers the top edge: the row just under it, in one step all the same.
        await from("F1", 1e6);
        if (cv.isContainerOpen(idx("C" + colls[40].id))) await cv.toggleOpenState(idx("C" + colls[40].id));
        const r = await record(() => wv._bmActivateBookmark({ id: "wv-j1b", type: "collection", libraryID: LIB(), collectionKey: deep.key }, {}, win), loaded("C" + deep.id));
        say("under a folded parent", r);
        assert.isAtMost(r.L.length, 1, "under a folded parent: " + brief(r));
    });

    it("a second click before the first has loaded: the last click wins, and nothing jumps back", async () => {
        await from("L" + LIB());
        await wv._wvLjFold(cv, "groups");
        await wv._wvLjFold(cv, "feeds");
        await record(() => {}, () => true, false);
        const r = await record(() => { command(jump("feeds")); command(jump("groups")); }, loaded("L" + group.libraryID));
        say("feeds then groups", r);
        assert.isAtMost(r.L.length, 1, "the left pane goes to the last one only -- " + brief(r));
        atTop("HG", "the last click");
        await from("L" + LIB());
        const r2 = await record(async () => {
            command(jump("feeds"));
            await new Promise((q) => win.requestAnimationFrame(() => win.setTimeout(q, 0)));
            command(jump("lib"));
        }, loaded("L" + LIB()));
        say("feeds then lib", r2);
        assert.isAtMost(r2.L.length, 2, "Feeds, then My Library: never back -- " + brief(r2));
        atTop(HEAD.lib(), "My Library, the last click");
    });

    /** The next call of `o[k]` that `when` accepts, held: `go` starts (or answers) it, `held` says it was reached. */
    const holdNext = (o, k, when, before) => {
        const own = Object.prototype.hasOwnProperty.call(o, k), orig = o[k];
        const h = { held: false, go: () => {}, undo: () => { h.go(); if (own) o[k] = orig; else delete o[k]; } };
        const gate = new Promise((r) => { h.go = () => r(undefined); });
        o[k] = async function () {
            if (h.held || !when.apply(this, arguments)) return orig.apply(this, arguments);
            h.held = true;
            if (before) { await gate; return orig.apply(this, arguments); }
            const r = await orig.apply(this, arguments);
            await gate;
            return r;
        };
        return h;
    };
    const folds = () => ({ lib: cv.isContainerOpen(idx("L" + LIB())), groups: wv._wvGfBlockEnd(cv, wv._wvGfHeaderIndex(cv)) > wv._wvGfHeaderIndex(cv) + 1, feeds: cv.isContainerOpen(idx("F1")) });
    /** Zotero's own toggle of section row `id`. */
    const togglesOf = (id) => (i) => cv.getRow(i).id === id;

    it("the first jump's select still waited for when the second is clicked: it neither moves nor selects anything more", async () => {
        await from("F1", 1e6);
        const h = holdNext(cv, "selectWait", (i) => cv.getRow(i).id === "L" + LIB(), false);
        try {
            command(jump("lib"));
            await settle(() => h.held && focusedID() === "L" + LIB() && shownID() === focusedID(), "fixture: My Library selected, its answer held");
            await itemsThere();
            await record(() => command(jump("feeds")), loaded("F1"));
            atTop("F1", "Feeds, the last click");
            const r = await record(() => h.go(), () => true, false);
            assert.deepEqual([r.L.length, r.C.length], [0, 0], "nothing moves when the first jump gets its answer -- " + brief(r));
            atTop("F1", "Feeds still, the first jump over");
            assert.equal(focusedID(), "F1", "Feeds still selected");
        }
        finally { h.undo(); }
    });

    it("Show Only, then Show All before its folds are over: every section open", async () => {
        await from("L" + LIB());
        const h = holdNext(cv, "toggleOpenState", togglesOf("L" + LIB()), true);
        try {
            const only = wv._wvLjShowOnly(win, colPane(), "feeds");
            await settle(() => h.held, "fixture: Show Only Feeds at its first fold");
            const all = wv._wvLjShowAll(win, colPane());
            h.go();
            await Promise.all([only, all]);
            await itemsThere();
            assert.deepEqual(folds(), { lib: true, groups: true, feeds: true }, "Show All, asked last");
        }
        finally { h.undo(); }
    });

    it("Show All, then Show Only before every section is open: that section alone open, its row at the top", async () => {
        await from("L" + LIB());
        for (const s of ["groups", "feeds", "lib"]) await wv._wvLjFold(cv, s);
        await settle(() => !folds().lib && !folds().groups && !folds().feeds, "fixture: the three folded");
        const h = holdNext(cv, "toggleOpenState", togglesOf("L" + LIB()), true);
        try {
            const all = wv._wvLjShowAll(win, colPane());
            await settle(() => h.held, "fixture: Show All at its first unfold");
            const only = wv._wvLjShowOnly(win, colPane(), "feeds");
            h.go();
            await Promise.all([only, all]);
            await itemsThere();
            assert.deepEqual(folds(), { lib: false, groups: false, feeds: true }, "Show Only Feeds, asked last");
            atTop("F1", "Show Only Feeds, asked last");
        }
        finally { h.undo(); }
    });

    it("a jump, then Show All: the jump still arrives, and every section is open", async () => {
        await from("L" + LIB());
        await wv._wvLjFold(cv, "groups");
        await wv._wvLjFold(cv, "feeds");
        const h = holdNext(cv, "toggleOpenState", togglesOf("F1"), true);
        try {
            command(jump("feeds"));
            await settle(() => h.held, "fixture: the Feeds jump at its unfold");
            const all = wv._wvLjShowAll(win, colPane());
            h.go();
            await all;
            await settle(loaded("F1"), "the Feeds row selected");
            await itemsThere();
            assert.deepEqual(folds(), { lib: true, groups: true, feeds: true }, "every section open");
            atTop("F1", "the jump asked before Show All");
        }
        finally { h.undo(); }
    });

    it("a click while the tree is rebuilt, a feed added just after it: the right row at the top", async () => {
        for (const wait of [0, 1, 3]) {
            await from("L" + LIB());
            await record(async () => {
                // Weavero's rebuild (a deleted feed, a changed rule): Zotero's own reload() leaves the select events held.
                const p = wv._wvGfReloadKeep(cv);
                if (wait) await wvT.sleep(wait);   // fixed-wait: the click falls at another moment of the rebuild.
                command(jump("feeds"));
                await p;
            }, loaded("F1"));
            atTop("F1", "a rebuild, " + wait + " ms before the click");
        }
        await from("L" + LIB());
        const c = /** @type {any} */ (new Zotero.Collection());
        c.name = "Added pebbles"; c.libraryID = LIB();
        await record(async () => { command(jump("feeds")); await c.saveTx({ skipSelect: true }); colls.push(c); }, () => loaded("F1")() && idx("C" + c.id) >= 0);
        atTop("F1", "a collection added above just after the click");
    });
});
