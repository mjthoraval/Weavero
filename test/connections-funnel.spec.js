/* global describe, it, before, after, assert, Zotero, Services, PathUtils, IOUtils, wvT */

// How long the funnel of the Connections window (src/modules/connections-filter.ts) takes to show its groups in a large library
// (MJT 2026-12-27, "The content of the funnel filter took a long time to appear").
//
// The library is made, all invented, as connections-first.spec.js makes it, but of real items: authors, a journal, tags,
// collections, a PDF and here and there an annotation, for reading them is a part of the time. WV_CONN_N: how many papers.
// The times go to the log, and with WV_TEST_OUT to connections-funnel-z<major>.json.

describe("Weavero — the funnel of the Connections window in a large library", function () {
    this.timeout(3600000);
    const AUTO = "weavero.citedByOnlineAuto", auto = Zotero.Prefs.get(AUTO), ATT = 1740000000, REFS = 57;
    const N = Number(Services.env.get("WV_CONN_N")) || 300, POOL = Math.round(N * 5 / 3), out = { papers: N }, was = {}, written = [], ids = [], atts = [], colls = [];
    let wv, L, win, hub;

    const until = (f, what, ms = 30000, every = 5) => wvT.waitFor(() => { try { return f() || null; } catch (e) { return null; } }, ms, every).then((r) => { assert.isOk(r, what); return r; });
    const now = () => wv._wvConnNow(), clock = () => win.performance.now();
    const $ = (sel) => now().win.document.querySelector(sel), $$ = (sel) => Array.from(now().win.document.querySelectorAll(sel));
    const press = (el) => el.dispatchEvent(new (now().win.MouseEvent)("click", { bubbles: true, cancelable: true, button: 0 }));
    const groups = () => $$("#wv-conn-pop .wv-conn-group").map((g) => g.dataset.group);

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        L = wvT.lib();
        for (const m of ["_wvConnOpen", "_wvConnNow", "_wvConnForget", "_wvConnPass", "_wvConnLook", "_wvCbEntWrite", "_wvCbWrite", "_wvCbFlush", "_wvRefsFlush", "_wvPeopleGet"]) wvT.method(m);
        win = Zotero.getMainWindow();
        try { L.wvClearTimeout(wv._wvCbPassT); wv._wvCbPassT = null; } catch (e) {}
        Zotero.Prefs.set(AUTO, false);
        wv._wvPeopleGet = async () => ({ meta: { count: 0, next_cursor: null }, results: [] });
        const lib = Zotero.Libraries.userLibraryID;
        let seed = 17, one = 0;
        const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, pick = (n) => Math.floor(n * rnd() ** 3), word = () => Math.floor(rnd() * 1e9).toString(36).replace(/\d/g, "e") + "or";
        const names = Array.from({ length: Math.round(N * 1.6) }, word), journals = Array.from({ length: Math.max(12, Math.round(N / 8)) }, () => "Journal of " + word());
        const papers = Array.from({ length: N }, (_x, i) => ({ who: names[pick(names.length)], title: [word(), word(), word(), word()].join(" "), year: 1980 + i % 45 }));
        hub = new Zotero.Item("journalArticle");
        hub.libraryID = lib;
        for (const [f, v] of [["title", "Drops over a wall that moves"], ["date", "2010"], ["DOI", "10.5555/wv-funnel-hub"]]) hub.setField(f, v);
        hub.setCreators([{ creatorType: "author", lastName: "Thoranel", firstName: "Mette-Jane" }]);
        await hub.saveTx({ skipSelect: true });
        for (let i = 0; i < 12; i++) { const c = Object.assign(new Zotero.Collection(), { libraryID: lib, name: "Funnel " + i }); if (i > 5) c.parentID = colls[i - 6].id; await c.saveTx({ skipSelect: true }); colls.push(c); }
        const t0 = clock();
        for (let i = 0; i < N; i += 250) await Zotero.DB.executeTransaction(async () => {
            for (let k = i; k < Math.min(N, i + 250); k++) {
                const p = papers[k], it = new Zotero.Item(k % 12 ? "journalArticle" : "conferencePaper");
                it.libraryID = lib;
                it.setField("title", p.title);
                it.setField("date", String(p.year));
                it.setField("DOI", "10.5555/wv-funnel-" + k);
                it.setField(k % 12 ? "publicationTitle" : "proceedingsTitle", journals[pick(journals.length)]);
                it.setCreators([p.who, ...Array.from({ length: 1 + Math.floor(rnd() * 5) }, () => names[pick(names.length)])].map((n) => ({ creatorType: "author", lastName: n, firstName: word() })));
                for (let t = Math.floor(rnd() * 4); t > 0; t--) it.addTag("tag " + pick(400));
                it.setCollections([colls[pick(12)].id]);
                ids.push(await it.save({ skipNotifier: true, skipSelect: true }));
                const a = new Zotero.Item("attachment");
                a.libraryID = lib;
                a.parentID = ids[k];
                a.attachmentLinkMode = Zotero.Attachments.LINK_MODE_LINKED_FILE;
                a.attachmentContentType = "application/pdf";
                a.attachmentPath = "/wv-none/" + k + ".pdf";
                atts.push(await a.save({ skipNotifier: true, skipSelect: true }));
            }
        });
        out.made = Math.round((clock() - t0) / 1000);
        await wv._wvRefsIndexEnsure();
        await wv._wvCbFlush();
        await wvT.waitFor(() => !wv._wvCbRunning, 120000, 50);
        await wv._wvRefsFlush();
        Object.assign(was, { ix: wv._wvCbIx, rix: wv._wvRefsIx });
        wv._wvCbFlush = async () => {};
        const entry = (who, year, title, doi, i) => "[1] A. " + who + ", " + title + ". J. Test Mech. " + (i % 900) + ", " + (i % 300) + " (" + year + "). doi:" + doi;
        const work = (doi, i) => entry(word(), 1950 + i % 75, word() + " " + word() + " of " + word() + " " + word(), doi, i);
        const rix = L.wvRefIndexNew(), ix = L.wvCbIndexNew();
        const pool = Array.from({ length: POOL }, (_x, i) => work("10.5555/wv-fmany-" + i, i));
        const own = papers.map((p, i) => entry(p.who, p.year, p.title, "10.5555/wv-funnel-" + i, i)), mid = entry("Thoranel", 2010, "Drops over a wall that moves", "10.5555/wv-funnel-hub", 1);
        const any = () => { const r = rnd(); return r < 1 / 6 ? own[pick(N)] : r < 2 / 3 ? pool[pick(POOL)] : work("10.5555/wv-fone-" + (++one), one); };
        const write = wv._wvCbWrite;
        let going = [];
        wv._wvCbWrite = function (...a) { const p = write.apply(this, a); going.push(p.catch(() => {})); return p; };
        const put = async (i, id, entries) => {
            const rec = { s: "ft:1:" + i, src: "ft", p: id, l: lib, g: 1, c: [] };
            entries.forEach((e, k) => { const m = /wv-funnel-(\d+)$/.exec(e); if (m) rec.c.push([k, ids[Number(m[1])]]); else if (e === mid) rec.c.push([k, hub.id]); });
            L.wvCbPut(ix, ATT + i, rec);
            written.push(ATT + i);
            await wv._wvCbEntWrite(ATT + i, rec, entries, async () => {});
            if (going.length >= 64) { await Promise.all(going); going = []; }
        };
        for (let i = 0; i < N; i++) {
            L.wvRefIndexPut(rix, { id: ids[i], lib, title: papers[i].title, date: String(papers[i].year), first: papers[i].who, DOI: "10.5555/wv-funnel-" + i, pdf: true });
            await put(i, ids[i], [...Array.from({ length: REFS }, any), ...(rnd() < 118 / N ? [mid] : [])]);
        }
        L.wvRefIndexPut(rix, { id: hub.id, lib, title: hub.getField("title"), date: "2010", first: "Thoranel", DOI: "10.5555/wv-funnel-hub" });
        await put(N, hub.id, Array.from({ length: 60 }, (_x, i) => (i % 2 ? own[pick(N)] : pool[pick(POOL)])));
        await Promise.all(going);
        delete wv._wvCbWrite;
        wv._wvCbIx = ix;
        wv._wvRefsIx = rix;
        wv._wvCbWorksCache = null;
        wv._wvConnForget();
    });

    after(async function () {
        const text = "[wv-test] connections funnel, Zotero " + Zotero.version + ": " + JSON.stringify(out);
        if (typeof globalThis.debug === "function") globalThis.debug(text);
        if (Services.env.get("WV_TEST_OUT")) await IOUtils.writeUTF8(PathUtils.join(Services.env.get("WV_TEST_OUT"), "connections-funnel-z" + String(Services.appinfo.version).split(".")[0] + ".json"), JSON.stringify(out, null, 1));
        try { if (now()) now().win.close(); } catch (e) {}
        Zotero.Prefs.set(AUTO, auto);
        for (const k of ["_wvCbFlush", "_wvPeopleGet", "_wvCbWrite", "_wvConnPass", "_wvConnLook"]) delete wv[k];
        if (Object.hasOwn(was, "ix")) { wv._wvCbIx = was.ix; wv._wvRefsIx = was.rix; }
        wv._wvCbWorksCache = null;
        wv._wvConnForget();
        for (const a of written) wv._wvCbEntRemove(a);
        for (let i = 0; i < ids.length; i += 500) await Zotero.Items.erase(ids.slice(i, i + 500));
        for (const c of colls.reverse()) await c.eraseTx();
        if (hub) await wvT.erase(hub);
    });

    /** `go` does it: when the first group is there, when the popup is whole and stands still, the longest block, and what the work was. */
    async function timed(go) {
        const w = now().win, R = now().round, t0 = clock(), beats = [t0], r = { load: 0, look: 0, pass: 0, passes: 0, passLongest: 0 }, load = R.load;
        let first = 0, last = 0, text = "";
        const beat = win.setInterval(() => beats.push(clock()), 4);
        const seen = () => { const g = groups(), t = $$("#wv-conn-pop .wv-conn-value-n, #wv-conn-pop .wv-conn-year").map((x) => x.title + x.textContent).join(); if (g.length && !first) first = clock() - t0; if (t !== text) { text = t; last = clock() - t0; } };
        const mo = new w.MutationObserver(seen);
        mo.observe(w.document.documentElement, { childList: true, subtree: true });
        R.load = async function (...a) { const t = clock(); try { return await load.apply(this, a); } finally { r.load += clock() - t; } };
        const pass = wv._wvConnPass;
        wv._wvConnPass = function (...a) { const t = clock(); try { return pass.apply(this, a); } finally { const d = clock() - t; r.pass += d; r.passes++; r.passLongest = Math.max(r.passLongest, d); } };
        go();
        const handler = clock() - t0;
        seen();
        await until(() => !now().busy && groups().length && !$(".wv-conn-counting") && clock() - t0 - last > 400, "the popup is whole", 600000, 20);
        const idle = clock();
        win.clearInterval(beat);
        beats.push(idle);
        mo.disconnect();
        delete R.load;
        delete wv._wvConnPass;
        return { first: Math.round(first), whole: Math.round(last), handler: Math.round(handler), longest: Math.round(Math.max(...beats.slice(1).map((b, i) => b - beats[i]))), load: Math.round(r.load), pass: Math.round(r.pass), passes: r.passes, passLongest: Math.round(r.passLongest), groups: groups().length };
    }
    async function open() {
        wv._wvConnOpen(win, hub);
        await until(() => now() && now().map && now().map.state.scene && now().map.state.scene.spots.length && now().round && now().round.whole, "the map of the whole library", 1800000, 10);
    }
    async function shut() { now().win.close(); await until(() => !now(), "closed"); await wvT.sleep(500); /* fixed-wait: what the window's end does. */ }
    const funnel = () => press($(".wv-conn-funnel"));

    it("the first press, the second, a choice, and all the authors", async function () {
        await open();
        const R = now().round;
        out.round = { papers: R.base.order.length, own: R.base.order.filter((i) => R.ids(i).length).length };
        out.early = await timed(funnel);
        funnel();
        out.second = await timed(funnel);
        const t = $('#wv-conn-pop [data-group="journal"] .wv-conn-value');
        out.choice = await timed(() => press(t));
        out.letGo = await timed(() => press($('#wv-conn-pop [data-group="journal"] .wv-conn-value')));
        out.more = await timed(() => press($('#wv-conn-pop [data-wv-conn-value="more:author"]')));
        await shut();
        await open();
        await wvT.sleep(8000);   // fixed-wait: what is prepared behind the map.
        out.late = await timed(funnel);
        out.groups = groups();
        assert.isAbove($$("#wv-conn-pop .wv-conn-value-n").length, 20, "the numbers are there");
        await shut();
        assert.includeMembers(out.groups, ["year", "journal", "author", "collection", "tag"]);
    });

    const shown = (g) => new Map($$(`#wv-conn-pop [data-group="${g}"] .wv-conn-value-n`).map((x) => [x.parentNode.querySelector(".wv-conn-value-name")?.textContent, Number(x.textContent.replace(/\D/g, ""))]));
    const counted = () => until(() => !now().busy && groups().length && !$(".wv-conn-counting"), "the numbers", 60000);
    const item = (id) => /** @type {Zotero.Item} */ (Zotero.Items.get(id));
    /** How often a paper is read. */
    async function reads(go) {
        const f = { n: 0 }, get = Zotero.Item.prototype.getTags;
        Zotero.Item.prototype.getTags = function (...a) { f.n++; return get.apply(this, a); };
        try { await go(); } finally { Zotero.Item.prototype.getTags = get; }
        return f.n;
    }

    it("opened before the numbers are there: its groups at once, each says that it is counting; then all of them together", async function () {
        if (N > 1000) this.skip();
        await open();
        const R = now().round, seen = [];
        assert.isAbove(R.base.order.length, 100);
        const mo = new (now().win.MutationObserver)(() => { if ($("#wv-conn-pop")) seen.push($$("#wv-conn-pop .wv-conn-counting").length); });
        mo.observe(now().win.document.documentElement, { childList: true, subtree: true });
        funnel();
        const waiting = $$("#wv-conn-pop .wv-conn-counting").length, years = $('#wv-conn-pop [data-group="year"]'), high = years && years.getBoundingClientRect().height;
        assert.include(groups(), "year");
        assert.isAbove(waiting, 1, "said in the groups");
        await counted();
        mo.disconnect();
        assert.isTrue(seen.every((n) => n === 0 || n === waiting), "never in part: " + seen.join());
        assert.closeTo($('#wv-conn-pop [data-group="year"]').getBoundingClientRect().height, high, 1.5, "the years take the room they had");
    });

    it("the numbers are those of the papers; a tag given or taken, the popup open: they follow; closed: so do they when it opens", async function () {
        if (N > 1000) this.skip();
        const R = now().round, own = R.base.order.flatMap((i) => R.ids(i)), it = item(own[0]), tag = "wv-funnel-new";
        const by = new Map();
        for (const id of new Set(own)) for (const t of item(id).getTags()) by.set(t.tag, (by.get(t.tag) || 0) + 1);
        assert.isAbove(shown("tag").size, 0);
        for (const [name, n] of shown("tag")) assert.strictEqual(n, by.get(name), name);
        // Counted anew: only that paper is read again.
        const n = await reads(async () => { for (const id of own.slice(0, 200)) { const x = item(id); x.addTag(tag); await x.saveTx({ skipSelect: true }); } await until(() => shown("tag").get(tag) === new Set(own.slice(0, 200)).size, "the new tag, with its number"); });
        assert.isAbove(n, 0);
        funnel();
        await until(() => !$("#wv-conn-pop"), "closed");
        it.removeTag(tag);
        await it.saveTx({ skipSelect: true });
        funnel();
        await until(() => shown("tag").get(tag) === new Set(own.slice(0, 200)).size - 1, "one less");
    });

    it("another paper in the center: those known are not read again; a choice reads none", async function () {
        if (N > 1000) this.skip();
        const R = now().round, first = R.base.order.map((i) => R.ids(i)[0]).find((id) => !!id), all = R.base.order.filter((i) => R.ids(i).length).length;
        const none = await reads(async () => { press($('#wv-conn-pop [data-group="journal"] .wv-conn-value')); await counted(); await until(() => !now().busy, "drawn"); });
        assert.isBelow(none, all / 4, "a choice");
        press($('#wv-conn-pop [data-group="journal"] .wv-conn-value'));
        await counted();
        wv._wvConnOpen(win, Zotero.Items.get(first));
        await until(() => now().round && now().round !== R && now().round.whole && !now().busy, "the other center", 60000);
        if (!$("#wv-conn-pop")) funnel();
        const again = now().round, near = again.base.order.filter((i) => again.ids(i).length).length, n = await reads(counted);
        assert.isAbove(near, 50);
        assert.isBelow(n, near / 2, `${n} read, of ${near}`);
        await shut();
    });
});
