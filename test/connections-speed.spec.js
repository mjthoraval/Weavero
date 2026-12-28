/* global describe, it, before, after, assert, Zotero, Services, PathUtils, IOUtils, wvT */

// How long the Connections window (src/modules/connections-window.ts) takes in a large library: opened the first time, and again
// when it was closed; a paper pointed at; each view and each entry of the legend's menus, the first time and back again.
//
// The library is made, all invented: 5,000 papers known by the indexes alone, each with 57 entries on disk as the index keeps
// them, a sixth of them of papers of the library; HUB is one real item. No request leaves. The times go to the log, and with
// WV_TEST_OUT to connections-times-z<major>.json; what is asserted does not depend on the machine.

describe("Weavero — the Connections window in a large library", function () {
    this.timeout(600000);
    const AUTO = "weavero.citedByOnlineAuto", auto = Zotero.Prefs.get(AUTO), BASE = 1620000000, ATT = 1720000000, N = Number(Services.env.get("WV_CONN_PAPERS")) || 5000, out = { papers: N }, was = {}, written = [];
    let wv, L, win, hub, beat = 0, beats = [];

    const until = (f, what, ms = 30000, every = 5) => wvT.waitFor(() => { try { return f() || null; } catch (e) { return null; } }, ms, every).then((r) => { assert.isOk(r, what); return r; });
    const now = () => wv._wvConnNow(), $ = (sel) => now().win.document.querySelector(sel), clock = () => win.performance.now(), round = (x) => Math.round(x * 10) / 10;
    const still = (what = "at rest") => until(() => { const n = now(); return n && n.map && !n.busy && n.map.state.scene; }, what, 180000);
    const press = (el) => el.dispatchEvent(new (now().win.MouseEvent)("click", { bubbles: true, cancelable: true, button: 0 }));
    const listen = () => { beats = [clock()]; beat = win.setInterval(() => beats.push(clock()), 5); }, held = () => { win.clearInterval(beat); beats.push(clock()); return Math.round(Math.max(...beats.slice(1).map((b, i) => b - beats[i]))); };
    /** The memory in use after a clean-up, in MB: the scripts' own and what they hold beside. */
    async function memory() {
        const m = Components.classes["@mozilla.org/memory-reporter-manager;1"].getService(Components.interfaces.nsIMemoryReporterManager);
        for (let i = 0; i < 3; i++) { Components.utils.forceGC(); Components.utils.forceCC(); await wvT.sleep(200); }   // fixed-wait: the clean-up's own slices.
        return { js: m.JSMainRuntimeGCHeap / 1048576, all: m.heapAllocated / 1048576 };
    }

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        L = wvT.lib();
        for (const m of ["_wvConnOpen", "_wvConnNow", "_wvConnForget", "_wvCbEntWrite", "_wvCbFlush", "_wvRefsFlush", "_wvPeopleGet"]) wvT.method(m);
        win = Zotero.getMainWindow();
        try { L.wvClearTimeout(wv._wvCbPassT); wv._wvCbPassT = null; } catch (e) {}
        Zotero.Prefs.set(AUTO, false);
        wv._wvPeopleGet = async () => ({ meta: { count: 0, next_cursor: null }, results: [] });
        const lib = Zotero.Libraries.userLibraryID;
        hub = new Zotero.Item("journalArticle");
        hub.libraryID = lib;
        for (const [f, v] of [["title", "Drops over a wall that moves"], ["date", "2010"], ["DOI", "10.5555/wv-speed-hub"]]) hub.setField(f, v);
        hub.setCreators([{ creatorType: "author", lastName: "Thoranel", firstName: "Mette-Jane" }]);
        await hub.saveTx({ skipSelect: true });
        await wv._wvRefsIndexEnsure();
        await wv._wvCbFlush();
        await wvT.waitFor(() => !wv._wvCbRunning, 120000, 50);
        // What an earlier spec erased leaves the real index now: the papers below are made without a timer's turn, and
        // the update due in 400 ms then came to the invented index (2026-12-26: an erased paper stayed in the real one,
        // and took the citations of connections-window's center).
        await wv._wvRefsFlush();
        Object.assign(was, { ix: wv._wvCbIx, rix: wv._wvRefsIx });
        wv._wvCbFlush = async () => {};
        let seed = 17;
        const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, pick = (n) => Math.floor(n * rnd() ** 3), word = () => Math.floor(rnd() * 1e9).toString(36).replace(/\d/g, "e") + "or";
        // Twelve topics: two in three of the citations of these papers stay in one, whose word is in the titles; so the groups have names.
        const TOPICS = ["Bubbles", "Foams", "Jets", "Films", "Sprays", "Waves", "Vortices", "Plumes", "Emulsions", "Splashes", "Ripples", "Bridges"], T = TOPICS.length;
        const rix = L.wvRefIndexNew(), ix = L.wvCbIndexNew(), papers = Array.from({ length: N }, (_x, i) => ({ who: word(), title: [word() && TOPICS[i % T], word(), word(), word()].join(" "), year: 1980 + i % 45 }));
        const inTopic = (i, k, j) => (k % 3 ? Math.min(N - T, j - j % T) + i % T : j);
        const entry = (who, year, title, doi, i) => "[1] A. " + who + ", " + title + ". J. Test Mech. " + (i % 900) + ", " + (i % 300) + " (" + year + "). doi:" + doi;
        const pool = Array.from({ length: 30000 }, (_x, i) => entry(word(), 1950 + i % 75, word() + " " + word() + " of " + word() + " " + word(), "10.5555/wv-pool-" + i, i));
        const own = papers.map((p, i) => entry(p.who, p.year, p.title, "10.5555/wv-speed-" + i, i)), mid = entry("Thoranel", 2010, "Drops over a wall that moves", "10.5555/wv-speed-hub", 1);
        const put = async (i, id, entries) => {
            const rec = { s: "ft:1:" + i, src: "ft", p: id, l: lib, g: 1, c: [] };
            L.wvCbPut(ix, ATT + i, rec);
            written.push(ATT + i);
            await wv._wvCbEntWrite(ATT + i, rec, entries, async () => {});
        };
        for (let i = 0; i < N; i++) {
            L.wvRefIndexPut(rix, { id: BASE + i, lib, title: papers[i].title, date: String(papers[i].year), first: papers[i].who, DOI: "10.5555/wv-speed-" + i });
            await put(i, BASE + i, [...Array.from({ length: 57 }, (_x, k) => (rnd() < 1 / 6 ? own[inTopic(i, k, pick(N))] : pool[pick(pool.length)])), ...(rnd() < 0.03 ? [mid] : [])]);
        }
        L.wvRefIndexPut(rix, { id: hub.id, lib, title: hub.getField("title"), date: "2010", first: "Thoranel", DOI: "10.5555/wv-speed-hub" });
        await put(N, hub.id, Array.from({ length: 60 }, (_x, i) => (i % 2 ? own[pick(N)] : pool[pick(pool.length)])));
        wv._wvCbIx = ix;
        wv._wvRefsIx = rix;
        wv._wvCbWorksCache = null;
        wv._wvConnForget();
    });

    after(async function () {
        try { win.clearInterval(beat); } catch (e) {}
        const text = "[wv-test] connections timing, Zotero " + Zotero.version + ": " + JSON.stringify(out);
        if (typeof globalThis.debug === "function") globalThis.debug(text);
        if (Services.env.get("WV_TEST_OUT")) await IOUtils.writeUTF8(PathUtils.join(Services.env.get("WV_TEST_OUT"), "connections-times-z" + String(Services.appinfo.version).split(".")[0] + ".json"), JSON.stringify(out, null, 1));
        try { if (now()) now().win.close(); } catch (e) {}
        Zotero.Prefs.set(AUTO, auto);
        Zotero.Prefs.clear("weavero.connectionsView");
        for (const k of ["_wvCbFlush", "_wvPeopleGet"]) delete wv[k];
        if (Object.hasOwn(was, "ix")) { wv._wvCbIx = was.ix; wv._wvRefsIx = was.rix; }
        wv._wvCbWorksCache = null;
        wv._wvConnForget();
        for (const a of written) wv._wvCbEntRemove(a);
        if (hub) await wvT.erase(hub);
    });

    /** Opened: until the first map is there, and until nothing is left to do. */
    async function open() {
        listen();
        const t0 = clock();
        wv._wvConnOpen(win, hub);
        await until(() => now() && now().map && now().map.state.scene && now().map.state.scene.spots.length, "a map", 180000);
        const map = clock() - t0;
        await still();
        return { map: Math.round(map), rest: Math.round(clock() - t0), held: held() };
    }

    it("opened the first time, and again", async function () {
        const before = await memory();
        out.first = await open();
        assert.isTrue(now().round.whole, "the whole library's lists");
        now().win.close();
        await until(() => !now(), "closed");
        await wvT.sleep(500);   // fixed-wait: what the window's end does.
        const kept = await memory();
        out.again = await open();
        now().win.close();
        await until(() => !now(), "closed");
        await wvT.sleep(500);   // fixed-wait: the same.
        wv._wvConnForget();
        const gone = await memory();
        out.table = { js: round(kept.js - gone.js), all: round(kept.all - gone.all), before: round(before.all), kept: round(kept.all), gone: round(gone.all) };
    });

    it("as many papers as the map holds: each view and each menu, the first time and back again", async function () {
        await open();
        now().win.resizeTo(1500, 1000);
        await wvT.sleep(500);   // fixed-wait: the window's new size.
        await still();
        now().win.document.querySelector(".wv-conn-near > input").dispatchEvent(new (now().win.KeyboardEvent)("keydown", { key: "End", bubbles: true, cancelable: true }));
        await still();
        out.shown = now().shown.length;
        // The band: how many of those whose references are not known a paper of the map cites, with so many on it; and what finding that takes.
        const R = now().round, t0 = clock();
        R.comes = null;
        const comes = Array.from(R.band.values());
        out.band = { ms: round(clock() - t0), of: R.apart.size, ...Object.fromEntries([100, 300, 600].map((n) => ["at" + n, comes.filter((at) => at <= n).length])) };
        assert.isAbove(out.shown, 400);
        const map = now().map, draw = map.draw, took = (out.switch = []);
        let first = 0;
        map.draw = function (s, ms) { if (!first && ms) first = clock(); return draw.call(this, s, ms); };
        /** `go` does it; when the papers begin to move, and when they stand still. */
        const time = async (what, go) => {
            await still();
            await wvT.sleep(300);   // fixed-wait: a pause between two choices.
            listen();
            first = 0;
            const t0 = clock();
            go();
            await until(() => !now().busy, what, 60000);
            took.push([what, first ? Math.round(first - t0) : null, Math.round(clock() - t0), held()]);
        };
        // As when one reads the map for a moment before choosing something else.
        const from = clock();
        await until(() => !now().places.readies, "the other directions made ready", 60000);
        out.ready = Math.round(clock() - from);
        const view = (v) => press($(`.wv-conn-views [data-view="${v}"]`));
        for (const turn of ["first", "again"]) for (const v of ["time", "missing", "worked", "matters"]) await time(`view ${v}, ${turn}`, () => view(v));
        const entries = { dist: ["years", "none", "ways"], pos: ["together", "collection", "time", "linked"], size: ["shown", "notes", "same", "cited"] };
        for (const turn of ["first", "again"]) for (const [menu, l] of Object.entries(entries)) for (const e of l) {
            press($('.wv-conn-views > [data-menu="display"]'));
            const mi = await until(() => $(`menupopup [data-wv-conn-choice="${menu} ${e}"]`), `the entry ${menu} ${e}`), pop = mi.closest("menupopup");
            await time(`${menu} ${e}, ${turn}`, () => { mi.doCommand(); pop.hidePopup(); });
        }
        delete map.draw;
        out.kept = { places: now().places.size[0], directions: now().places.size[1] };
        const held2 = await memory();
        now().places.clear();
        const gone = await memory();
        Object.assign(out.kept, { js: round(held2.js - gone.js), all: round(held2.all - gone.all) });
        assert.lengthOf(took, 2 * (4 + 3 + 4 + 4));
    });

    it("the window gets another size: no paper turns, as many are shown, and dots, lines and words go along in the same frame", async function () {
        const w = now().win, map = now().map, box = map.box, was = [w.outerWidth, w.outerHeight], sizes = (out.size = {}), draw = map.draw;
        let draws = 0;
        map.draw = function (S, ms) { draws++; return draw.call(this, S, ms); };
        const size = async (W, H) => { w.resizeTo(W, H); await wvT.sleep(700); await still(); await until(() => !map.moving, "no dot on its way"); };   // fixed-wait: the window's new size, at rest.
        const view = async (v) => { press($(`.wv-conn-views [data-view="${v}"]`)); await still(); await until(() => !map.moving, v); };
        const here = () => {
            const S = map.state.scene, edge = new Set(S.apart ? S.apart.own : []), at = new Map(S.spots.flatMap((s, i) => (edge.has(i) ? [] : [[s.key, S.lanes ? s.x : Math.atan2((s.y - S.hub.y) / S.Y, (s.x - S.hub.x) / S.X)]])));
            return { n: at.size, at, out: new Map(S.lanes ? [] : S.spots.map((s) => [s.key, Math.hypot((s.x - S.hub.x) / S.X, (s.y - S.hub.y) / S.Y)])), ring: now().placed.L.ring.join(), lanes: S.lanes ? S.lanes.bands.slice().sort((a, b) => a.top - b.top).map((b) => b.key).join() : "", words: Array.from(box.querySelectorAll(".wv-conn-word:not([data-apart])")).map((x) => x.dataset.key).length };
        };
        /** One whole frame of the window. The size the map has in it is the one it must be drawn for at its end: the size comes when the system
         *  sends it, before this frame or after, so a look at any other moment may be one between the two. `early`: such looks, had one not waited. */
        const seen = (out.frames = { steps: 0, early: 0, late: 0 }), drawnFor = () => box.querySelector("svg").getAttribute("viewBox"), sizeNow = () => `0 0 ${box.clientWidth} ${box.clientHeight}`;
        const frame = async (what) => {
            seen.steps++;
            if (drawnFor() !== sizeNow()) seen.early++;
            const [had, got, then] = await new Promise((r) => w.requestAnimationFrame(() => { const at = sizeNow(); w.setTimeout(() => r([at, drawnFor(), sizeNow()]), 0); }));
            if (got !== had && got !== then) { seen.late++; assert.fail(`${what}: the frame had ${had}, drawn for ${got}, now ${then}`); }
        };
        /** All that is written and drawn is on the map as large as it is now. */
        const whole = (what) => {
            const S = map.state.scene, [, , W, H] = drawnFor().split(" ").map(Number), m = box.getBoundingClientRect();
            for (const s of S.spots) assert.isTrue(s.x > -1 && s.y > -1 && s.x < W + 1 && s.y < H + 1, what + ": " + s.key + " at " + [s.x, s.y].map(Math.round) + " of " + [W, H]);
            for (const el of box.querySelectorAll(".wv-conn-word")) { const b = el.getBoundingClientRect(); assert.isTrue(b.left >= m.left - 1 && b.right <= m.right + 1 && b.top >= m.top - 1 && b.bottom <= m.bottom + 1, what + ": the words " + el.textContent); }
            // A paper's name: its letters, 11 px over the line they stand on and 3 under it. The box of the element has the pale outline too, and the
            // empty room of its font over them (21 px in all): a name at the very top was "past the side" by 2.5 px with every letter in sight.
            for (const el of box.querySelectorAll(".wv-conn-name:not([data-hub])")) { const b = el.getBBox(), y = Number(el.getAttribute("y")), at = [b.x, y - 11 * map.k, b.x + b.width, y + 3 * map.k]; assert.isTrue(at[0] >= -1 && at[1] >= -1 && at[2] <= W + 1 && at[3] <= H + 1, `${what}: the name ${el.textContent}, its letters at ${at.map(Math.round)} of ${W},${H}`); }
        };
        try {
            for (const v of ["matters", "time"]) {
                await size(1500, 1000);
                await view(v);
                await until(() => here().words > 1, "fixture: names of groups");
                const first = here(), off = [];
                for (const [W, H] of [[900, 700], [700, 1000], [1500, 1000]]) {
                    // Dragged: in twelve steps, faster than the window comes to rest.
                    const from = [w.outerWidth, w.outerHeight], took = [], n = draws, shut = !box.clientHeight;
                    let quick = true, t0 = clock();
                    for (let i = 1; i <= 12; i++) {
                        w.resizeTo(Math.round(from[0] + (W - from[0]) * i / 12), Math.round(from[1] + (H - from[1]) * i / 12));
                        await wvT.sleep(30);   // fixed-wait: a step of the drag.
                        if (clock() - t0 > 150) quick = false;
                        t0 = clock();
                        if (box.clientHeight > 40) { const what = `${v}, on the way to ${W} x ${H}, step ${i}`; await frame(what); if (drawnFor() === sizeNow()) whole(what); took.push(map.state.ms); }
                    }
                    if (quick && !shut) assert.strictEqual(draws, n, "nothing is placed anew on the way");
                    await size(W, H);
                    const at = here(), d = [];
                    assert.strictEqual(drawnFor(), sizeNow(), `${v}, ${W} x ${H}, at rest`);
                    whole(`${v}, ${W} x ${H}`);
                    assert.strictEqual(at.n, first.n, "as many papers");
                    assert.strictEqual(at.ring, first.ring, "the groups in the same order");
                    assert.strictEqual(at.lanes, first.lanes, "the lanes in the same order");
                    if (v === "matters") for (const [key, a] of first.at) { const b = at.at.get(key); assert.isDefined(b, key + " is still there"); if (first.out.get(key) > 0.35) d.push(Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b))) * 180 / Math.PI); }
                    d.sort((a, b) => a - b);
                    off.push([W, H, at.n, d.length ? round(d[Math.floor(d.length * 0.95)]) : null, d.length ? round(d[d.length - 1]) : null, Math.max(...took), at.words]);
                    if (d.length) { assert.isBelow(d[Math.floor(d.length * 0.95)], 6, `19 in 20 at ${W} x ${H}, degrees`); assert.isBelow(d[d.length - 1], 25, `the one that turned the most at ${W} x ${H}`); }
                }
                sizes[v] = off;
            }
            // The names of the groups are those of all that have a place: how many stand with fewer papers drawn.
            await view("matters");
            const key = async (k) => { $(".wv-conn-near > input").dispatchEvent(new (now().win.KeyboardEvent)("keydown", { key: k, bubbles: true, cancelable: true })); await still(); };
            const named = /** @type {Record<string, number>} */ ({});
            out.names = named;
            for (const keys of [["End"], ["Home", "PageUp", "PageUp", "ArrowLeft"]]) { for (const k of keys) await key(k); named["at" + now().near.at] = here().words; }
            assert.strictEqual(now().near.at, 100, JSON.stringify(named));
            assert.isAbove(named.at100, 0, "names with the first 100 alone");
            await key("End");
        } finally { delete map.draw; w.resizeTo(...was); await wvT.sleep(700); await still(); }   // fixed-wait: as above.
        await view("matters");
    });

    // MJT 2026-12-27, "Why the white dots do not appear as default?": a work in no library is known through few lists, so it came late.
    it("linked directly to the center: drawn before their turn, up to 1 in 4 of the dots, on the places they have anyway; the line says how many are not", async function () {
        if (!now()) await open();
        now().win.resizeTo(1500, 1000);
        await wvT.sleep(500);   // fixed-wait: the window's new size.
        await still();
        const R = now().round, order = now().pass.filter((i) => !R.apart.has(i)), direct = order.filter((i) => R.direct.has(i)), white = direct.filter((i) => R.dots[i] === "ring");
        assert.isAbove(order.length, 600, "fixture: more than the map holds");
        assert.isAbove(white.length, 20, "fixture: works in no library that the center cites");
        const slider = () => $(".wv-conn-near > input"), says = () => $(".wv-conn-near").textContent.replace(/[\u2066-\u2069]/g, ""), had = now().near.at, seen = (out.direct = []);
        let more = 0;
        const go = async (n) => { for (let i = 0; i < 80 && now().near.at !== n; i++) slider().dispatchEvent(new (now().win.KeyboardEvent)("keydown", { key: n > now().near.at ? "ArrowRight" : "ArrowLeft", bubbles: true, cancelable: true })); await still(); assert.strictEqual(now().near.at, n); };
        const where = new Map(now().placed.L.at), laid = now().placed.L;
        let before = new Set();
        for (const n of [40, 100, 300, 600]) {
            await go(n);
            const { shown, near } = now(), on = new Set(shown.filter((i) => !R.apart.has(i))), drawn = direct.filter((i) => on.has(i)), late = order.filter((i) => !on.has(i));
            // Before its turn: a stronger one is not drawn.
            const early = [...on].filter((i) => order.indexOf(i) > order.indexOf(late[0]));
            assert.strictEqual(on.size, n);
            assert.isTrue(early.every((i) => R.direct.has(i)), n + ": only those linked directly come before their turn");
            assert.isAtMost(early.length, Math.floor(n / 4), n + ": up to 1 in 4");
            if (drawn.length < direct.length) {
                // One that is the strongest left comes at its turn, and takes no such place: then the last before the first not drawn is linked directly itself.
                assert.isTrue(early.length === Math.floor(n / 4) || R.direct.has(order[order.indexOf(late[0]) - 1]), n + ": all those places are taken, " + early.length);
                assert.deepEqual(drawn, direct.slice(0, drawn.length), n + ": the strongest of them");
            }
            assert.strictEqual(near.left, direct.length - drawn.length, n + ": counted");
            assert.strictEqual(/(\d+) linked directly not drawn/.test(says()) ? Number(RegExp.$1) : 0, near.left, n + ": said");
            assert.strictEqual(/linked directly (is|are) not drawn/.test($(".wv-conn-near").title), near.left > 0, n + ": with why");
            assert.isTrue([...before].every((i) => on.has(i)), n + ": those of the smaller number are still there");
            assert.isTrue(now().placed.L === laid && [...on].every((i) => where.has(i)), n + ": nothing is placed anew");
            // By strength alone: the first `n`. At a small number those that come early may all be the user's own papers, so the works in no library are asked for over all the numbers.
            const alone = order.slice(0, n).filter((i) => R.direct.has(i)), strongest = alone.filter((i) => R.dots[i] === "ring").length, ring = white.filter((i) => on.has(i)).length;
            seen.push([n, "direct", drawn.length + "/" + direct.length, "by strength alone", alone.length, "ring", ring + "/" + white.length, "by strength alone", strongest].join(" "));
            if (near.left) assert.isAbove(drawn.length, alone.length, n + ": more of those linked directly than by strength alone");
            assert.isAtLeast(ring, strongest, n + ": no work in no library is lost by it");
            more += ring - strongest;
            before = on;
        }
        assert.isAbove(more, 0, "works in no library that would not be there by strength alone: " + seen.join("; "));
        await go(had);
    });

    it("a paper pointed at, at once", async function () {
        await still();
        const map = now().map, l = [];
        for (const s of map.state.scene.spots.filter((_s, i) => i % 20 === 0)) {
            const b = map.box.getBoundingClientRect(), t0 = clock();
            map.box.dispatchEvent(new (now().win.MouseEvent)("mousemove", { bubbles: true, clientX: b.left + s.x, clientY: b.top + s.y }));
            await until(() => map.state.lit === s.key, "lit", 5000, 1);
            l.push([round(clock() - t0), round(map.state.hover)]);
        }
        const mid = (k) => l.map((x) => x[k]).sort((a, b) => a - b)[Math.floor(l.length / 2)];
        out.hover = { of: l.length, wait: mid(0), draw: mid(1), most: Math.max(...l.map((x) => x[1])) };
    });

    it("a paper pointed at that brings those between it and the center", async function () {
        const c = $(".wv-conn-near > input");
        c.value = c.min;
        c.dispatchEvent(new (now().win.Event)("input", { bubbles: true }));
        await still();
        const map = now().map, l = [];
        for (const s of map.state.scene.spots) {
            const b = map.box.getBoundingClientRect();
            map.box.dispatchEvent(new (now().win.MouseEvent)("mousemove", { bubbles: true, clientX: b.left + s.x, clientY: b.top + s.y }));
            await until(() => map.state.lit === s.key, "lit", 5000, 1);
            if (map.state.guests) l.push([map.state.guests.put.length, map.state.hover]);
        }
        const ms = l.map((x) => x[1]).sort((a, b) => a - b);
        out.guests = { of: map.state.scene.spots.length, with: l.length, drawn: l.reduce((a, x) => a + x[0], 0), draw: round(ms[Math.floor(ms.length / 2)]), most: round(ms[ms.length - 1]) };
        assert.isAbove(l.length, 0, "fixture: some papers between are not on the map");
    });
});
