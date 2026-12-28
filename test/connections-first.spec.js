/* global describe, it, before, after, assert, Zotero, Services, PathUtils, IOUtils, wvT */

// How long one waits for the map of the Connections window in a very large library, step by step: opened the first time, again,
// again when the index moved meanwhile, and with nothing kept in memory (as after a start of Zotero, the indexes being there).
//
// The library is made, all invented: N papers known by the indexes alone, each with 57 entries on disk as the index keeps them:
// a sixth of papers of the library, a half of POOL works that many cite, a third of works that one paper cites. The times go to
// the log, and with WV_TEST_OUT to connections-first-z<major>.json. WV_CONN_N: another number of papers.
// While a table is made: the memory of the process (MB), and how long nothing else could run, a typed letter neither (`gaps`).

describe("Weavero — the Connections window's first map in a very large library", function () {
    this.timeout(3600000);
    const AUTO = "weavero.citedByOnlineAuto", auto = Zotero.Prefs.get(AUTO), BASE = 1630000000, ATT = 1730000000, REFS = 57;
    const N = Number(Services.env.get("WV_CONN_N")) || 1500, POOL = Math.round(N * 5 / 3), out = { papers: N, pool: POOL }, was = {}, written = [];
    let wv, L, win, hub, beat = 0, beats = [], steps = null;

    const until = (f, what, ms = 30000, every = 5) => wvT.waitFor(() => { try { return f() || null; } catch (e) { return null; } }, ms, every).then((r) => { assert.isOk(r, what); return r; });
    const now = () => wv._wvConnNow(), clock = () => win.performance.now(), round = (x) => Math.round(x * 10) / 10;
    const held = (from, to) => { let m = 0; for (let i = 1; i < beats.length; i++) if (beats[i] > from && beats[i - 1] < to) m = Math.max(m, beats[i] - beats[i - 1]); return Math.round(m); };

    const reporter = () => Components.classes["@mozilla.org/memory-reporter-manager;1"].getService(Components.interfaces.nsIMemoryReporterManager), MB = () => Math.round(reporter().residentFast / 1048576);
    const calmMB = () => new Promise((res) => reporter().minimizeMemoryUsage(() => res(MB())));
    /** The memory and the gaps from here to `end()`. */
    async function watch() {
        const from = await calmMB(), at = [clock()];
        let peak = from;
        const t = win.setInterval(() => at.push(clock()), 4), m = win.setInterval(() => { peak = Math.max(peak, MB()); }, 100);
        return { end: async () => {
            win.clearInterval(t);
            win.clearInterval(m);
            at.push(clock());
            const gaps = at.slice(1).map((x, i) => x - at[i]), over = (n) => gaps.filter((x) => x > n).length;
            return { ms: Math.round(at[at.length - 1] - at[0]), memory: { from, peak, after: await calmMB() }, gaps: { longest: Math.round(gaps.reduce((a, b) => Math.max(a, b), 0)), over50: over(50), over100: over(100), over200: over(200) } };
        } };
    }

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        L = wvT.lib();
        for (const m of ["_wvConnOpen", "_wvConnNow", "_wvConnForget", "_wvCbEntWrite", "_wvCbWrite", "_wvCbFlush", "_wvRefsFlush", "_wvPeopleGet", "_wvSlSteps", "_wvSlEntries"]) wvT.method(m);
        win = Zotero.getMainWindow();
        try { L.wvClearTimeout(wv._wvCbPassT); wv._wvCbPassT = null; } catch (e) {}
        Zotero.Prefs.set(AUTO, false);
        wv._wvPeopleGet = async () => ({ meta: { count: 0, next_cursor: null }, results: [] });
        const lib = Zotero.Libraries.userLibraryID;
        hub = new Zotero.Item("journalArticle");
        hub.libraryID = lib;
        for (const [f, v] of [["title", "Drops over a wall that moves"], ["date", "2010"], ["DOI", "10.5555/wv-first-hub"]]) hub.setField(f, v);
        hub.setCreators([{ creatorType: "author", lastName: "Thoranel", firstName: "Mette-Jane" }]);
        await hub.saveTx({ skipSelect: true });
        await wv._wvRefsIndexEnsure();
        await wv._wvCbFlush();
        await wvT.waitFor(() => !wv._wvCbRunning, 120000, 50);
        await wv._wvRefsFlush();
        Object.assign(was, { ix: wv._wvCbIx, rix: wv._wvRefsIx });
        wv._wvCbFlush = async () => {};
        let seed = 17, one = 0;
        const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, pick = (n) => Math.floor(n * rnd() ** 3), word = () => Math.floor(rnd() * 1e9).toString(36).replace(/\d/g, "e") + "or";
        const entry = (who, year, title, doi, i) => "[1] A. " + who + ", " + title + ". J. Test Mech. " + (i % 900) + ", " + (i % 300) + " (" + year + "). doi:" + doi;
        const work = (doi, i) => entry(word(), 1950 + i % 75, word() + " " + word() + " of " + word() + " " + word(), doi, i);
        const rix = L.wvRefIndexNew(), ix = L.wvCbIndexNew(), papers = Array.from({ length: N }, (_x, i) => ({ who: word(), title: [word(), word(), word(), word()].join(" "), year: 1980 + i % 45 }));
        const pool = Array.from({ length: POOL }, (_x, i) => work("10.5555/wv-many-" + i, i));
        const own = papers.map((p, i) => entry(p.who, p.year, p.title, "10.5555/wv-first-" + i, i)), mid = entry("Thoranel", 2010, "Drops over a wall that moves", "10.5555/wv-first-hub", 1);
        const any = () => { const r = rnd(); return r < 1 / 6 ? own[pick(N)] : r < 2 / 3 ? pool[pick(POOL)] : work("10.5555/wv-one-" + (++one), one); };
        // The files are written a few at a time: the store waits for none of them.
        const write = wv._wvCbWrite;
        let going = [];
        wv._wvCbWrite = function (...a) { const p = write.apply(this, a); going.push(p.catch(() => {})); return p; };
        const put = async (i, id, entries) => {
            const rec = { s: "ft:1:" + i, src: "ft", p: id, l: lib, g: 1, c: [] };
            // What the matcher found in the PDF: its papers of the library.
            entries.forEach((e, k) => { const m = /wv-first-(\d+)$/.exec(e); if (m) rec.c.push([k, BASE + Number(m[1])]); else if (e === mid) rec.c.push([k, hub.id]); });
            L.wvCbPut(ix, ATT + i, rec);
            written.push(ATT + i);
            await wv._wvCbEntWrite(ATT + i, rec, entries, async () => {});
            if (going.length >= 64) { await Promise.all(going); going = []; }
        };
        for (let i = 0; i < N; i++) {
            L.wvRefIndexPut(rix, { id: BASE + i, lib, title: papers[i].title, date: String(papers[i].year), first: papers[i].who, DOI: "10.5555/wv-first-" + i });
            await put(i, BASE + i, [...Array.from({ length: REFS }, any), ...(rnd() < 118 / N ? [mid] : [])]);
        }
        L.wvRefIndexPut(rix, { id: hub.id, lib, title: hub.getField("title"), date: "2010", first: "Thoranel", DOI: "10.5555/wv-first-hub" });
        await put(N, hub.id, Array.from({ length: 60 }, (_x, i) => (i % 2 ? own[pick(N)] : pool[pick(POOL)])));
        await Promise.all(going);
        delete wv._wvCbWrite;
        wv._wvCbIx = ix;
        wv._wvRefsIx = rix;
        wv._wvCbWorksCache = null;
        wv._wvConnForget();
        // Each step: the time it took, what of it was work, its longest piece, and into how many it was cut.
        const run = wv._wvSlSteps, read = wv._wvSlEntries;
        wv._wvSlSteps = async function (g, me, w) {
            if (!steps) return run.call(this, g, me, w);
            const s = { from: clock(), work: 0, longest: 0, pieces: 0 };
            steps.push(s);
            const r = await run.call(this, { next: () => { const t = clock(), x = g.next(), d = clock() - t; s.work += d; s.longest = Math.max(s.longest, d); s.pieces++; return x; }, return: (v) => g.return(v) }, me, w);
            s.to = clock();
            return r;
        };
        wv._wvSlEntries = async function (...a) {
            const s = { read: true, from: clock() };
            if (steps) steps.push(s);
            const r = await read.apply(this, a);
            s.to = clock();
            return r;
        };
    });

    after(async function () {
        try { win.clearInterval(beat); } catch (e) {}
        const text = "[wv-test] connections first map, Zotero " + Zotero.version + ": " + JSON.stringify(out);
        if (typeof globalThis.debug === "function") globalThis.debug(text);
        if (Services.env.get("WV_TEST_OUT")) await IOUtils.writeUTF8(PathUtils.join(Services.env.get("WV_TEST_OUT"), "connections-first-z" + String(Services.appinfo.version).split(".")[0] + ".json"), JSON.stringify(out, null, 1));
        try { if (now()) now().win.close(); } catch (e) {}
        Zotero.Prefs.set(AUTO, auto);
        for (const k of ["_wvCbFlush", "_wvPeopleGet", "_wvSlSteps", "_wvSlEntries", "_wvCbWrite"]) delete wv[k];
        if (Object.hasOwn(was, "ix")) { wv._wvCbIx = was.ix; wv._wvRefsIx = was.rix; }
        wv._wvCbWorksCache = null;
        wv._wvConnForget();
        for (const a of written) wv._wvCbEntRemove(a);
        if (hub) await wvT.erase(hub);
    });

    /** Opened until the map is drawn; the steps in the order they came. */
    async function open(item = hub) {
        steps = [];
        beats = [clock()];
        beat = win.setInterval(() => beats.push(clock()), 4);
        const t0 = clock();
        wv._wvConnOpen(win, item);
        await until(() => now() && now().item === item.id && now().map && now().map.state.scene && now().map.state.scene.spots.length && now().round && now().round.whole, "the map of the whole library", 1800000, 10);
        const end = clock();
        win.clearInterval(beat);
        beats.push(clock());
        const l = steps.map((s) => ({ ...(s.read ? { read: true } : {}), at: Math.round(s.from - t0), took: Math.round((s.to || end) - s.from), ...(s.read ? {} : { work: Math.round(s.work), longest: round(s.longest), pieces: s.pieces }), held: held(s.from, s.to || end) }));
        const r = { map: Math.round(end - t0), held: held(t0, end), nodes: now().round.g.n, steps: l };
        steps = null;
        return r;
    }
    async function shut() {
        now().win.close();
        await until(() => !now(), "closed");
        await wvT.sleep(500);   // fixed-wait: what the window's end does.
    }

    it("opened the first time, again, when the index moved, and with nothing kept", async function () {
        out.first = await open();
        await shut();
        out.again = await open();
        await shut();
        // One more paper came in, as an import or a PDF read makes it.
        L.wvRefIndexPut(wv._wvRefsIx, { id: BASE + N + 5, lib: Zotero.Libraries.userLibraryID, title: "A paper that came later than the others", date: "2020", first: "Latecomer", DOI: "10.5555/wv-first-late" });
        out.moved = await open();
        await shut();
        wv._wvConnForget();
        const w = await watch();
        out.nothing = await open();
        out.hurry = await w.end();
        await shut();
    });

    /** The makings of the table asked for from here on, each let go on by hand when `held`; `ms`: each takes so much longer. */
    function makings(hold = false, ms = 0) {
        const l = [], was = wv._wvSlWorkCounts;
        let go = /** @type {(v?: any) => void} */ (() => {});
        const gate = hold ? new Promise((res) => { go = res; }) : Promise.resolve();
        wv._wvSlWorkCounts = async function (me, ...a) { l.push(me); if (ms) await wvT.sleep(ms); await gate; return was.call(this, me, ...a); };
        return { l, go, off: () => { go(); delete wv._wvSlWorkCounts; } };
    }
    const settled = () => until(() => { const n = now(); return n && !n.busy && n.map && n.map.state.scene; }, "at rest", 180000);
    const seen = () => now().map.state.scene.spots.map((s) => [s.key, Math.round(s.x), Math.round(s.y)]).sort();
    const $words = () => Array.from(now().win.document.querySelectorAll(".wv-conn-word")).map((x) => x.textContent).sort();
    const drawn = (id) => now().map.state.scene.spots.some((s) => s.key === "i" + id);

    it("the libraries moved: the table there is serves at once, the map in view stays, the new one is taken at the next opening", async function () {
        const late = BASE + N + 7, m = makings();
        wv._wvConnForget();
        try {
            await open();
            await settled();
            assert.lengthOf(m.l, 1, "fixture: made once");
            const all = now().round.table;
            await shut();
            await open();
            assert.strictEqual(now().round.table, all, "the same one again");
            await settled();
            assert.lengthOf(m.l, 1, "not made again");
            await shut();
            // As if it was made long ago, then a paper came that cites the center.
            const real = Date.now, rix = wv._wvRefsIx, rec = { s: "ft:1:late", src: "ft", p: late, l: Zotero.Libraries.userLibraryID, g: 1, c: [[0, hub.id]] };
            L.wvRefIndexPut(rix, { id: late, lib: rec.l, title: "A paper that came while the window was closed", date: "2021", first: "Latecomer", DOI: "10.5555/wv-first-late-2" });
            L.wvCbPut(wv._wvCbIx, ATT + N + 7, rec);
            written.push(ATT + N + 7);
            const cu = Components.utils.getGlobalForObject(wv), other = [cu, globalThis].filter((g, i, a) => a.indexOf(g) === i);
            for (const g of other) g.Date.now = () => real.call(Date) + 3600000;
            try {
                await open();
                assert.strictEqual(now().round.table, all, "the one there was, at once");
                const was = seen();
                await until(() => m.l.length === 2, "a new one made behind it");
                await until(() => wv._wvConnTable().made > 0 && wv._wvConnTable().table !== all, "it is there", 180000);
                await wvT.sleep(300);   // fixed-wait: a map that moved by itself would by now.
                assert.strictEqual(now().round.table, all, "the map in view has not changed its table");
                assert.deepEqual(seen(), was, "nor its places");
                await shut();
                await open();
                await settled();
                assert.isTrue(now().round.table.graph.at.has(late), "the next opening has the new one");
                assert.lengthOf(m.l, 2);
            }
            finally { for (const g of other) g.Date.now = real; }
            await shut();
        }
        finally { m.off(); }
    });

    it("closed while the table is made: the making goes on, and the next opening waits for that one", async function () {
        wv._wvConnForget();
        const m = makings(true);
        try {
            wv._wvConnOpen(win, hub);
            await until(() => m.l.length === 1, "asked for");
            assert.isTrue(m.l[0].hurry, "someone waits for it");
            await until(() => now().map && now().hold === "table", "the map waits");
            await shut();
            assert.deepEqual([m.l[0].stop, m.l[0].hurry], [false, false], "it goes on, without haste");
            wv._wvConnOpen(win, hub);
            await until(() => m.l[0].hurry, "waited for again");
            m.go();
            await until(() => now().round && now().round.whole, "the map", 180000);
            await settled();
            assert.lengthOf(m.l, 1, "made once");
            await shut();
        }
        finally { m.off(); }
    });

    it("made at rest, before any window; not while someone works, nor for one who does not use the window; forgotten, all of it", async function () {
        const DAY = "weavero.connectionsOpened", day = Math.floor(Date.now() / 86400000);
        assert.strictEqual(Zotero.Prefs.get(DAY), day, "the day of the last opening");
        wv._wvConnForget();
        const m = makings();
        let idle = 0;
        wv._wvCbIdleMs = () => idle;
        try {
            wv._wvConnRest();
            await wvT.sleep(3000);   // fixed-wait: longer than its pause after the news.
            assert.lengthOf(m.l, 0, "someone works");
            idle = 3600000;
            wv._wvConnForget();
            Zotero.Prefs.set(DAY, day - 31);
            wv._wvConnRest();
            await wvT.sleep(3000);   // fixed-wait: longer than its pause after the news.
            assert.lengthOf(m.l, 0, "not opened for a month");
            Zotero.Prefs.set(DAY, day - 30);
            const w = await watch();
            wv._wvConnRest();
            await until(() => m.l.length === 1, "made at rest", 10000);
            await until(() => wv._wvConnTable(), "there", 1800000);
            out.atRest = await w.end();
            assert.isNotOk(m.l[0].hurry);
            const r = await open();
            assert.lengthOf(m.l, 1, "the window makes none");
            out.rested = r.map;
            assert.strictEqual(Zotero.Prefs.get(DAY), day, "opened today");
            await shut();
            // The libraries move at once after: the one there is serves, the next one waits.
            L.wvRefIndexPut(wv._wvRefsIx, { id: BASE + N + 9, lib: Zotero.Libraries.userLibraryID, title: "One more that came", date: "2022", first: "Latecomer", DOI: "10.5555/wv-first-late-3" });
            const real = Date.now, cu = Components.utils.getGlobalForObject(wv), all = [cu, globalThis].filter((g, i, a) => a.indexOf(g) === i), later = (ms) => { for (const g of all) g.Date.now = ms ? () => real.call(Date) + ms : real; };
            try {
                // Past what the table took, ten times, and the half minute: only the ten minutes hold it.
                later(Math.min(500000, 40000 + 10 * wv._wvConnTable().took));
                wv._wvConnRest();
                await wvT.sleep(3000);   // fixed-wait: longer than its pause after the news.
                assert.lengthOf(m.l, 1, "not again within ten minutes");
            }
            finally { later(0); }
            wv._wvConnForget();
            assert.isNull(wv._wvConnTable());
            wv._wvConnRest();
            // News of the index from elsewhere (a pass of Cited by, an item the specs before left) would rightly make one: kept apart, and told.
            const news = out.news = [];
            wv._wvConnRest = () => { news.push(String(new Error().stack).split("\n").slice(1, 5).join(" < ")); };
            wv._wvConnForget();
            await wvT.sleep(3000);   // fixed-wait: longer than its pause after the news.
            assert.lengthOf(m.l, 1, "nor is one to come");
        }
        finally { delete wv._wvConnRest; m.off(); delete wv._wvCbIdleMs; Zotero.Prefs.set(DAY, day); }
    });

    it("after a start: the copy on disk serves at once, the libraries' own table is made behind it; the copy goes with the rest", async function () {
        const file = PathUtils.join(Zotero.DataDirectory.dir, "weavero", "cited-by", "map-table.bin"), m = makings();
        await wv._wvConnForget();
        assert.isFalse(await IOUtils.exists(file), "none left");
        // Long to make, as in a large library: only such a one is copied.
        const count = wv._wvSlWorkCounts;
        wv._wvSlWorkCounts = async function (...a) { await wvT.sleep(1100); return count.apply(this, a); };   // fixed-wait: the time it is said to take.
        // Nobody at the computer.
        wv._wvCbIdleMs = () => 3600000;
        try {
            await open();
            await settled();
            const was = seen(), names = $words(), size = () => { const b = now().map.box; return [b.clientWidth, b.clientHeight]; }, had = size();
            assert.lengthOf(m.l, 1, "fixture: made once");
            await shut();
            let there = false;
            await until(() => { void IOUtils.exists(file).then((x) => { there = x; }); return there; }, "written", 1800000, 100);
            // Weavero stops, and starts again; another write was cut in the middle.
            await wv._wvConnForget(true);
            const good = await IOUtils.read(file, { decompress: true });
            await IOUtils.write(file + ".tmp", good.slice(0, Math.round(good.length / 2)));
            assert.isTrue(await IOUtils.exists(file), "copied");
            out.fileMB = round((await IOUtils.stat(file)).size / 1e6);
            assert.isNull(wv._wvConnTable(), "nothing in memory");
            const w = await watch(), r = await open();
            out.fromDisk = { ...r, ...(await w.end()) };
            assert.lengthOf(m.l, 0 + 1, "drawn before any table is made");
            const first = now().round.table;
            // Looked at as the first one was, at rest: how many papers there are, and where they stand, follows the map's size.
            await settled();
            assert.deepEqual(size(), had, "fixture: as large as the first time");
            assert.deepEqual([seen(), $words()], [was, names], "the same map");
            assert.isFalse(await IOUtils.exists(file + ".tmp"), "the half written one is gone");
            await until(() => m.l.length === 2, "the libraries' own, made behind it");
            await until(() => wv._wvConnTable().table !== first, "it is there", 1800000);
            assert.strictEqual(now().round.table, first, "the map in view has not changed its table");
            await shut();
            // A copy that cannot be read, or is too old: the map comes all the same, and nothing is logged as an error.
            const head = good.slice(), log = Zotero.logError, errors = [];
            head[16] = 0;
            const bad = [{ what: "not packed", put: () => IOUtils.write(file, new Uint8Array(100)) }, { what: "its head damaged", put: () => IOUtils.write(file, head, { compress: true }) },
                { what: "31 days old", put: async () => { await IOUtils.write(file, good, { compress: true }); await IOUtils.setModificationTime(file, Date.now() - 31 * 86400000); } }];
            Zotero.logError = function (e) { errors.push(String(e)); return log.call(Zotero, e); };
            try {
                for (const { what, put } of bad) {
                    await wv._wvConnForget(true);
                    await put();
                    const n = m.l.length;
                    await open();
                    await settled();
                    assert.isAbove(m.l.length, n, what + ": made, not read");
                    assert.notEqual(wv._wvConnTable().key, "disk", what);
                    assert.deepEqual([seen(), $words()], [was, names], what + ": the same map");
                    await shut();
                }
            }
            finally { Zotero.logError = log; }
            assert.deepEqual(errors, []);
            await wv._wvConnForget();
            assert.isFalse(await IOUtils.exists(file), "gone with the rest");
        }
        finally { m.off(); delete wv._wvCbIdleMs; }
    });

    it("the copy waits until the computer is left alone, one in four hours, a start between them or not; a full disk: the old one stays, or none, and no error", async function () {
        const file = PathUtils.join(Zotero.DataDirectory.dir, "weavero", "cited-by", "map-table.bin"), m = makings(), cu = Components.utils.getGlobalForObject(wv), all = [cu, globalThis].filter((g, i, a) => a.indexOf(g) === i);
        const count = wv._wvSlWorkCounts, real = Date.now, write = cu.IOUtils.write, log = Zotero.logError, errors = [], HOUR = 3600000;
        let idle = 57000, tried = 0, full = false, n = 20;
        wv._wvSlWorkCounts = async function (...a) { await wvT.sleep(1100); return count.apply(this, a); };   // fixed-wait: the time it is said to take.
        wv._wvCbIdleMs = () => idle;
        cu.IOUtils.write = async function (to, b, o) {
            if (to !== file) return write.call(cu.IOUtils, to, b, o);
            tried++;
            if (!full) return write.call(cu.IOUtils, to, b, o);
            await write.call(cu.IOUtils, o.tmpPath, b.slice(0, 1000));
            throw new Error("the disk is full");
        };
        Zotero.logError = function (e) { errors.push(String(e)); return log.call(Zotero, e); };
        const at = (h) => { for (const g of all) g.Date.now = () => real.call(Date) + h * HOUR; };
        /** One more PDF is read, Weavero stops and starts again, `h` hours after the first copy, and the window is opened: the libraries' own table is made. */
        const later = async (h) => {
            await wv._wvConnForget(true);
            at(h);
            const id = BASE + N + ++n;
            L.wvRefIndexPut(wv._wvRefsIx, { id, lib: Zotero.Libraries.userLibraryID, title: "One more paper that came", date: "2022", first: "Latecomer", DOI: "10.5555/wv-first-late-" + n });
            L.wvCbPut(wv._wvCbIx, ATT + N + n, { s: "ft:1:late" + n, src: "ft", p: id, l: Zotero.Libraries.userLibraryID, g: 1, c: [[0, hub.id]] });
            written.push(ATT + N + n);
            await open();
            const from = now().round.table === wv._wvConnTable().table && wv._wvConnTable().key === "disk";
            await until(() => wv._wvConnTable() && wv._wvConnTable().key !== "disk", "the libraries' own", 1800000);
            await shut();
            return from;
        };
        const pause = () => wvT.sleep(6500);   // fixed-wait: longer than the pause before a copy.
        try {
            await wv._wvConnForget();
            await open();
            await settled();
            await shut();
            await pause();
            assert.equal(tried, 0, "the computer was used a moment ago");
            idle = HOUR;
            await until(() => tried === 1, "left alone: copied", 1800000);
            await until(() => wv._wvConnTable() && wv._wvConnTable().key !== "disk", "the libraries' own");
            await pause();
            assert.isTrue(await later(1), "the copy serves after a start");
            await pause();
            assert.equal(tried, 1, "one hour after the last: none");
            assert.isTrue(await later(5), "an older copy serves too");
            await until(() => tried === 2, "five hours after it: another", 1800000);
            await pause();
            const size = (await IOUtils.stat(file)).size;
            full = true;
            assert.isTrue(await later(10));
            await until(() => tried === 3, "tried on the full disk", 1800000);
            await pause();
            assert.isFalse(await IOUtils.exists(file + ".tmp"), "nothing half written is left");
            assert.equal((await IOUtils.stat(file)).size, size, "the old copy stays");
            assert.isTrue(await later(11), "and serves");
            await wv._wvConnForget();
            assert.isFalse(await later(12), "no copy at all: the map comes from the table made");
            await until(() => tried === 4, "tried again", 1800000);
            await pause();
            assert.isFalse(await IOUtils.exists(file), "none");
            assert.isFalse(await later(13), "the map comes all the same");
            await wv._wvConnForget();
            full = false;
            await later(13);
            await until(() => tried === 5, "all of it forgotten, when it was last tried too: copied at once", 60000);
            assert.deepEqual(errors, [], "no error");
        }
        finally {
            for (const g of all) g.Date.now = real;
            cu.IOUtils.write = write;
            Zotero.logError = log;
            m.off();
            delete wv._wvCbIdleMs;
            await wv._wvConnForget();
        }
    });

    it("the index still being read long after the window opened: it is waited for, no small map comes first", async function () {
        await wv._wvConnForget();
        const ix = wv._wvCbIx, real = Date.now, cu = Components.utils.getGlobalForObject(wv), other = [cu, globalThis].filter((g, i, a) => a.indexOf(g) === i);
        const spots = () => { const n = now(); return (n && n.map && n.map.state.scene && n.map.state.scene.spots.length) || 0; };
        let go = /** @type {(v?: any) => void} */ (() => {});
        wv._wvCbLoading = new Promise((res) => { go = res; }).then(() => { wv._wvCbIx = ix; wv._wvCbLoading = null; return ix; });
        wv._wvCbIx = null;
        try {
            wv._wvConnOpen(win, hub);
            await until(() => now() && now().map, "opened");
            for (const g of other) g.Date.now = () => real.call(Date) + 60000;
            wv._wvCbSecRefreshAll();
            await wvT.sleep(1000);   // fixed-wait: nothing is to be drawn.
            assert.equal(spots(), 0, "nothing yet");
            assert.equal(now().hold, "table", "and it still waits: not the paper's own lists, nor that there are none");
        }
        finally { for (const g of other) g.Date.now = real; go(); }
        await until(() => spots() && now().round && now().round.whole, "the map of the whole library", 1800000, 10);
        await settled();
        await shut();
    });

    it("opened while the index says it is there and its loading has not ended: drawn at the table's end, not at the next look", async function () {
        await wv._wvConnForget();
        let go = /** @type {(v?: any) => void} */ (() => {});
        // As inside _wvCbLoad: the index is set, the news sent, the promise still open. It stays so until the map is there.
        const loading = wv._wvCbLoading = new Promise((res) => { go = res; });
        try {
            wv._wvCbSecRefreshAll();
            wv._wvConnOpen(win, hub);
            await until(() => wv._wvConnTable(), "the table, made", 1800000, 10);
            const t0 = clock();
            await until(() => now() && now().map && now().map.state.scene && now().map.state.scene.spots.length && now().round && now().round.whole, "the map of the whole library", 60000, 10);
            assert.isBelow(clock() - t0, 5000, "ms from the table to the map");
            assert.strictEqual(wv._wvCbLoading, loading, "fixture: still loading");
        }
        finally { wv._wvCbLoading = null; go(wv._wvCbIx); }
        await settled();
        await shut();
    });

    it("each of the two indexes says when it is there", async function () {
        const ix = wv._wvCbIx, rix = wv._wvRefsIx, sigs = wv._wvCbSigs, heard = [], off = wv._wvConnOn((_id, kind) => { heard.push(kind); });
        try {
            wv._wvRefsIx = null;
            assert.isOk(await wv._wvRefsIndexEnsure(), "fixture: the index of the library, built");
            await until(() => heard.includes("references"), "the index of the references");
            heard.length = 0;
            wv._wvCbIx = null;
            await wv._wvCbLoad();
            await until(() => heard.includes("citing"), "the index of the citations");
        }
        finally { off(); wv._wvCbIx = ix; wv._wvRefsIx = rix; wv._wvCbSigs = sigs; wv._wvCbWorksCache = null; await wv._wvConnForget(); }
    });

    it("the index of citations read from disk, as at a start (measured)", async function () {
        const dir = PathUtils.join(PathUtils.tempDir, "wv-first-index"), ix = wv._wvCbIx, at = (s) => PathUtils.join(dir, s + ".json"), S = 32;
        await IOUtils.makeDirectory(dir, { ignoreExisting: true });
        try {
            for (let s = 0; s < S; s++) await L.wvStoreWrite(at(s), L.wvCbShardDoc(ix, s, S, 1), { pretty: null });
            const w = await watch(), into = L.wvCbIndexNew();
            let n = 0;
            for (let s = 0; s < S; s++) n += L.wvCbShardLoad(into, (await L.wvStoreRead(at(s))).doc, 1);
            out.index = await w.end();
            assert.equal(n, ix.recs.size);
        }
        finally { await IOUtils.remove(dir, { recursive: true, ignoreAbsent: true }); }
    });

    it("erased since the table was made: the paper is not on the map", async function () {
        await open();
        await settled();
        const gone = now().map.state.scene.spots.map((s) => s.key).find((k) => /^i\d+$/.test(k) && Number(k.slice(1)) >= BASE && Number(k.slice(1)) < ATT);
        assert.isOk(gone, "fixture: a paper of the library on the map");
        const id = Number(gone.slice(1));
        await shut();
        L.wvRefIndexDrop(wv._wvRefsIx, id);
        assert.isTrue(wv._wvConnTable().table.graph.at.has(id), "fixture: the table still has it");
        await open();
        await settled();
        assert.isFalse(drawn(id));
        await shut();
    });

    /** The table of now, copied to disk as after a long making, and nothing left in memory. */
    async function copied() {
        const file = PathUtils.join(Zotero.DataDirectory.dir, "weavero", "cited-by", "map-table.bin"), count = wv._wvSlWorkCounts;
        await wv._wvConnForget();
        wv._wvSlWorkCounts = async function (...a) { await wvT.sleep(1100); return count.apply(this, a); };   // fixed-wait: the time it is said to take.
        wv._wvCbIdleMs = () => 3600000;
        try {
            await open();
            let there = false;
            await until(() => { void IOUtils.exists(file).then((x) => { there = x; }); return there; }, "copied", Services.env.get("WV_CONN_N") ? 1800000 : 60000, 100);
            await shut();
        }
        finally { delete wv._wvSlWorkCounts; delete wv._wvCbIdleMs; }
        await wv._wvConnForget(true);
        assert.isNull(wv._wvConnTable(), "nothing in memory");
    }

    it("from the copy, the libraries' own table is made once the map is there: once, though the window closes at once and opens on another paper, or on none", async function () {
        const other = new Zotero.Item("journalArticle"), lib = Zotero.Libraries.userLibraryID, own = () => wv._wvConnTable() && wv._wvConnTable().key !== "disk", more = () => wvT.sleep(5000);   // fixed-wait: longer than the pause before it.
        const file = PathUtils.join(Zotero.DataDirectory.dir, "weavero", "cited-by", "map-table.bin");
        let m = null, idle = 0;
        other.libraryID = lib;
        for (const [f, v] of [["title", "Another paper that cites it"], ["date", "2015"], ["DOI", "10.5555/wv-first-other"]]) other.setField(f, v);
        try {
            await other.saveTx({ skipSelect: true });
            L.wvRefIndexPut(wv._wvRefsIx, { id: other.id, lib, title: "Another paper that cites it", date: "2015", first: "", DOI: "10.5555/wv-first-other" });
            L.wvCbPut(wv._wvCbIx, ATT + N + 40, { s: "ft:1:other", src: "ft", p: other.id, l: lib, g: 1, c: [[0, hub.id]] });
            written.push(ATT + N + 40);
            await copied();
            wv._wvCbIdleMs = () => idle;
            // Long to make, as in a large library: made in less than a second, on a fast machine, its copy goes from the disk.
            m = makings(false, 1100);   // fixed-wait: the time it is said to take.
            const t0 = Date.now();
            await open();
            assert.equal(wv._wvConnTable().key, "disk", "from the copy");
            assert.lengthOf(m.l, 0, "the map has the machine for itself");
            await until(() => m.l.length === 1, "made behind it");
            assert.isAtLeast(Date.now() - t0, 2900, "after a pause");
            assert.isNotOk(m.l[0].hurry, "nobody waits for it");
            await until(own, "there", 1800000);
            await more();
            assert.lengthOf(m.l, 1, "once");
            await shut();
            // Closed at once, and another paper's window.
            await wv._wvConnForget(true);
            assert.isTrue(await IOUtils.exists(file), "fixture: the copy is still on disk");
            wv._wvConnOpen(win, hub);
            await until(() => wv._wvConnTable(), "the copy is read");
            await shut();
            assert.lengthOf(m.l, 1, "none yet");
            idle = 3600000;
            await open(other);
            await until(own, "made for the second one", 1800000);
            await more();
            assert.lengthOf(m.l, 2, "once for the two");
            await shut();
            // Closed at once, and no other: made at rest.
            await wv._wvConnForget(true);
            assert.isTrue(await IOUtils.exists(file), "fixture: and still");
            wv._wvConnOpen(win, hub);
            await until(() => wv._wvConnTable(), "the copy is read");
            await shut();
            await until(own, "made with no window", 1800000);
            await more();
            assert.lengthOf(m.l, 3, "once");
        }
        finally {
            if (m) m.off();
            delete wv._wvCbIdleMs;
            if (now()) await shut();
            await wv._wvConnForget();
            await wvT.erase(other);
        }
    });

    it("while the papers are linked, the window says how many are done, then that the last step is under way", async function () {
        await wv._wvConnForget();
        const said = [], plain = (t) => t.replace(/[\u2066-\u2069]/g, "");
        wv._wvConnOpen(win, hub);
        await until(() => now() && now().map, "opened");
        const map = now().map, was = map.waiting;
        map.waiting = function (t) { was.call(this, t); const el = this.over.querySelector(".wv-conn-empty > span"); if (el) said.push(plain(el.textContent)); };
        await until(() => now().round && now().round.whole && map.state.scene.spots.length, "the map", 1800000, 10);
        const count = said.map((t) => /^Finding how the papers are linked: ([\d,]+) of ([\d,]+)$/.exec(t)).filter((m) => m).map((m) => m.slice(1).map((x) => Number(x.replace(/,/g, ""))));
        assert.isAtLeast(count.length, 5, "it moves: " + said.slice(-4).join(" / "));
        count.forEach(([n, all], i) => { assert.isBelow(n, all); if (i) assert.isAbove(n, count[i - 1][0], "forward"); assert.equal(all, count[0][1]); });
        assert.isAtLeast(count[0][1], N, "of all the papers");
        assert.equal(said[said.length - 1], "Finding how the papers are linked…", "then what has no count");
        await settled();
        await shut();
    });

    it("the first drawing in pieces: the dots, then the names and the groups' words (measured)", async function () {
        if (now()) await shut();
        await open();
        await settled();
        const proto = Object.getPrototypeOf(now().map), l = [], real = {}, plugin = {};
        await shut();
        /** What is done, when and for how long: one in another too. */
        const spy = (of, k, kept) => { const f = of[k]; assert.isFunction(f, k); kept[k] = f; of[k] = function (...a) { const t = clock(), r = f.apply(this, a); l.push({ what: k, at: t, took: round(clock() - t), ...(k === "draw" ? { spots: a[0].spots.length, names: this.state.names.length, moving: this.moving } : {}) }); return r; }; };
        out.drawing = [];
        try {
            for (const k of ["draw", "paint", "words", "names", "take"]) spy(proto, k, real);
            for (const k of ["_wvConnDraw", "_wvConnScene", "_wvConnShow", "_wvConnMeans", "_wvConnListed", "_wvConnPass"]) { plugin[k] = 1; spy(wv, k, {}); }
            for (let k = 0; k < 3; k++) {
                l.length = 0;
                const beats = [], timer = Components.classes["@mozilla.org/timer;1"].createInstance(Components.interfaces.nsITimer), t0 = clock();
                timer.initWithCallback({ notify: () => { beats.push(clock()); } }, 4, Components.interfaces.nsITimer.TYPE_REPEATING_SLACK);
                try { await open(); await settled(); }
                finally { timer.cancel(); }
                const first = l.find((x) => x.what === "draw" && x.spots);
                assert.isOk(first, "drawn");
                assert.strictEqual(first.names, 0, "the dots alone");
                assert.isTrue(first.moving, "the words are still to come");
                assert.isTrue(l.slice(l.indexOf(first) + 1).some((x) => x.what === "names"), "the names are looked for after it");
                // On a Mac the window is low and the letters are wide (GitHub, 2026-12-28): among so many dots no name may find a free place.
                if (!Zotero.isMac) assert.isAbove(now().map.state.names.length, 0, "and they came");
                assert.isFalse(now().map.moving, "all is there");
                out.drawing.push({ gaps: beats.slice(1).map((x, i) => [Math.round(beats[i] - t0), round(x - beats[i])]).filter((x) => x[1] > 25), steps: l.filter((x) => x.took >= 2).map((x) => [x.what, Math.round(x.at - t0), x.took]) });
                await shut();
            }
        }
        finally {
            Object.assign(proto, real);
            for (const k of Object.keys(plugin)) delete wv[k];
            if (now()) await shut();
        }
    });

    it("the dots move to their new places without a jump, though a word comes meanwhile; the view one has stays", async function () {
        await open();
        await settled();
        const map = now().map, S = map.state.scene, key = S.spots.reduce((a, b) => (Math.abs(b.x - S.hub.x) > Math.abs(a.x - S.hub.x) ? b : a)).key, x = () => map.places().get(key).x;
        const whole = map.whole, named = map.state.names.length, from = x(), other = { ...whole, spots: whole.spots.map((s) => ({ ...s, x: 2 * whole.hub.x - s.x })) }, to = other.spots.find((s) => s.key === key).x;
        const between = (v) => v > Math.min(from, to) + 1 && v < Math.max(from, to) - 1;
        assert.isAbove(Math.abs(from - to), 60, "far enough to be seen on its way");
        const back = await wvT.motion(map.box.ownerDocument.defaultView);
        try {
            map.draw(other, 2000);
            await wvT.sleep(200);   // fixed-wait: it is on its way.
            const at = x();
            assert.isTrue(between(at), "on its way: " + [from, at, to]);
            map.draw({ ...other }, 0);
            const then = x();
            assert.isTrue(between(then), "still on its way: " + [from, then, to]);
            assert.isAtMost(Math.abs(then - at), Math.abs(to - from) / 4, "no jump");
            assert.isTrue(map.moving);
            await until(() => !map.moving, "there", 10000);
        }
        finally { await back(); }
        assert.closeTo(x(), to, 0.5);
        // None before it: a Mac's low window, see the case above.
        if (named || !Zotero.isMac) assert.isAbove(map.state.names.length, 0, "with the names");
        // Zoomed by the reader: the dots move, not the view.
        map.zoom.go({ zoom: 2, x: map.zoom.view.x, y: map.zoom.view.y });
        await until(() => !map.moving && map.zoom.view.zoom === 2, "zoomed", 10000);
        const view = { ...map.zoom.view };
        map.draw(whole, 300);
        await until(() => !map.moving, "back", 10000);
        assert.deepEqual({ ...map.zoom.view }, view, "the view one has");
        // Another paper's map is drawn at once: none of its dots come from this one.
        map.draw(other, 2000);
        map.draw({ ...whole, place: "another", name: "Another 2001" }, 0);
        assert.isTrue(map.places().get(key).x === map.state.at.get(key).x, "at its place");
        await shut();
    });

    it("opened as Zotero starts: the two indexes are read, then the copy (measured)", async function () {
        this.timeout(4 * 3600000);
        if (now()) await shut();
        // As many items as WV_CONN_N says, each with its PDF, in the library itself: the index of the references reads them from there.
        const big = Number(Services.env.get("WV_CONN_N")) || 0, some = big || 200, lib = Zotero.Libraries.userLibraryID, ids = [], dir = PathUtils.join(PathUtils.tempDir, "wv-first-start"), at = (s) => PathUtils.join(dir, s + ".json"), S = 32;
        const quiet = { skipNotifier: true, skipSelect: true, skipSyncedUpdate: true }, ix = wv._wvCbIx, rix = wv._wvRefsIx;
        await IOUtils.makeDirectory(dir, { ignoreExisting: true });
        try {
            for (let i = 0; i < some; i += 200) await Zotero.DB.executeTransaction(async () => {
                for (let k = i; k < Math.min(some, i + 200); k++) {
                    const it = new Zotero.Item("journalArticle"), pdf = new Zotero.Item("attachment");
                    it.libraryID = pdf.libraryID = lib;
                    for (const [f, v] of [["title", "Paper number " + k + " on drops, films and walls"], ["date", String(1980 + k % 45)], ["DOI", "10.5555/wv-start-" + k], ["publicationTitle", "Journal of Test Mechanics"], ["volume", String(k % 900)], ["pages", String(k % 300)]]) it.setField(f, v);
                    it.setCreators([{ creatorType: "author", lastName: "Author" + k, firstName: "A." }]);
                    ids.push(await it.save(quiet));
                    pdf.parentID = it.id;
                    pdf.attachmentLinkMode = Zotero.Attachments.LINK_MODE_IMPORTED_FILE;
                    pdf.attachmentContentType = "application/pdf";
                    pdf.attachmentPath = "storage:paper.pdf";
                    await pdf.save(quiet);
                }
            });
            let fp = {};
            for (let s = 0; s < S; s++) { const r = await L.wvStoreRead(wv._wvCbShardPath(s)); if (r.status === "ok" && r.doc && r.doc.lv) { fp = { lv: r.doc.lv, mv: r.doc.mv }; break; } }
            for (let s = 0; s < S; s++) await L.wvStoreWrite(at(s), { ...L.wvCbShardDoc(ix, s, S, 2), ...fp }, { pretty: null });
            await copied();
            wv._wvCbShardPath = at;
            out.start = [];
            for (let k = 0; k < 3; k++) {
                await wv._wvConnForget(true);
                wv._wvCbIx = null;
                wv._wvRefsIx = null;
                const w = await watch(), t0 = clock(), cited = until(() => wv._wvCbIx, "the index of citations", 600000).then(() => Math.round(clock() - t0)), refs = until(() => wv._wvRefsIx, "the index of the references", 600000).then(() => Math.round(clock() - t0));
                const r = await open();
                assert.equal(wv._wvConnTable().key, "disk", "from the copy");
                assert.isAtLeast(wv._wvRefsIx.items.size, some, "the library's items are read");
                out.start.push({ ...r, cited: await cited, refs: await refs, items: wv._wvRefsIx.items.size, ...(await w.end()) });
                await shut();
            }
        }
        finally {
            delete wv._wvCbShardPath;
            Object.assign(wv, { _wvCbIx: ix, _wvRefsIx: rix });
            if (now()) await shut();
            await wv._wvConnForget();
            await IOUtils.remove(dir, { recursive: true, ignoreAbsent: true });
            // Thousands take longer to erase than the time measured: they go with the runner's own profile, and this case is the last one here.
            if (!big) for (let i = 0; i < ids.length; i += 200) await Zotero.Items.erase(ids.slice(i, i + 200));
        }
    });
});
