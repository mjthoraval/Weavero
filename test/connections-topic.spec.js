/* global describe, it, before, beforeEach, after, assert, Zotero, wvT */

// A topic chosen on the map of the Connections window stays until one lets go of it (src/modules/connections-topic.ts; MJT 2026-12-27, "When a
// topic is selected, I would expect it to behave like a filter"): another filter, the cursor, another size of the window, another distance or
// position leave it chosen, with the same papers as far as they are there. From the review of 1.4.0-dev.354; each case failed before.
//
// The library is made, all invented, in the indexes alone: three groups of 300 papers that cite their own, two in five with a PDF, more than
// the map has places for. HUB, SECOND and 80 of the papers, in five collections, are real items. No request leaves.

describe("Weavero — the Connections window, a topic stays chosen", function () {
    this.timeout(300000);
    const AUTO = "weavero.citedByOnlineAuto", auto = Zotero.Prefs.get(AUTO), BASE = 1640000000, ATT = 1740000000, EACH = 300, ALL = 3 * EACH, was = {}, written = [], hubs = [], real = [], colls = [], REAL = 80, idOf = Array.from({ length: ALL }, (_x, i) => BASE + i), numOf = new Map();
    const NAMES = ["Aldermoor", "Brissac", "Dunmore", "Eskelund", "Gildenhart", "Hollis", "Iverley", "Jorvik", "Lindqvist", "Okafor", "Quennell", "Sandoval", "Tamsin", "Ulverton", "Wendt", "Yarrow"];
    const WHAT = ["Falling drops", "Foam edges", "Slow jets"], HOW = ["on a curved wall", "at small speed", "with surfactant", "near rupture", "over a heated surface", "in a narrow gap", "without gravity", "under an electric field"];
    const CENTER = [["Drops that rest on a moving wall", "Norwood", "10.5555/wv-topic-hub"], ["Films that drain from a tilted plate", "Marchetti", "10.5555/wv-topic-second"]];
    let wv, L, win, lib, rix, ix, ids = 0;

    const until = (f, what, ms = 30000) => wvT.waitFor(() => { try { return f() || null; } catch (e) { return null; } }, ms, 20).then((r) => { assert.isOk(r, what); return r; });
    const now = () => wv._wvConnNow(), $ = (sel) => now().win.document.querySelector(sel), $$ = (sel) => Array.from(now().win.document.querySelectorAll(sel)), plain = (t) => t.replace(/[\u2066-\u2069]/g, "");
    const still = (what = "at rest") => until(() => { const n = now(), box = n && n.map && n.map.box; return box && !n.busy && n.map.state.scene && (!box.clientWidth || box.querySelector("svg").getAttribute("viewBox") === `0 0 ${box.clientWidth} ${box.clientHeight}`); }, what, 60000);
    const press = (el) => el.dispatchEvent(new (now().win.MouseEvent)("click", { bubbles: true, cancelable: true, button: 0 }));
    const state = () => now().map.state, scene = () => state().scene;
    const cursor = async (part) => { const c = $(".wv-conn-near > input"); c.value = Number(c.min) + (Number(c.max) - Number(c.min)) * part; c.dispatchEvent(new (now().win.Event)("input", { bubbles: true })); await still("the cursor"); };
    const choose = async (menu, entry) => {
        press($('.wv-conn-views > [data-menu="display"]'));
        const mi = await until(() => $(`menupopup [data-wv-conn-choice="${menu} ${entry}"]`), "Display's menu"), pop = mi.closest("menupopup");
        mi.doCommand();
        pop.hidePopup();
        await until(() => !pop.isConnected || pop.state === "closed", "closed");
        await still(entry);
    };
    const tile = async () => { press($('.wv-conn-filter .wv-refs-chips [data-kind="pdf"][tabindex]')); await still("the tile"); };
    const names = () => $$(".wv-conn-word[data-key^='grp:']"), listed = () => now().list.listed.slice().sort(), of = (k) => Math.floor(numOf.get(k) / EACH), green = (k) => numOf.get(k) % 5 < 2;
    const said = () => { const v = $('.wv-conn-said [data-wv-said="group"] .wv-chip-value'); return v ? plain(v.textContent) : ""; }, count = () => Number(/\d+/.exec(plain($(".wv-chosen-n").textContent))[0]);
    /** The group of the made library most of the papers `l` are of, and how many of them. */
    const most = (l) => { const n = [0, 0, 0]; for (const k of l) n[of(k)]++; const m = n.indexOf(Math.max(...n)); return [m, l.length ? n[m] / l.length : 1]; };
    /** The name number `i` pressed: the topic, its papers, which group they are. */
    async function pick(i) {
        // A case that failed leaves its topic: not this one's.
        if (now().sel) { wv._wvConnClear(); wv._wvConnSelect(""); await still("nothing chosen"); }
        const el = names()[i], text = plain(el.textContent);
        press(el);
        await still("the topic");
        const own = listed(), [grp, part] = most(own);
        assert.strictEqual(said(), text, "in the line");
        assert.isAbove(part, 0.8, "fixture: a group of the made library");
        return { text, own, grp };
    }
    /** The topic `t` is still the one chosen, and the list, the line and the map say the same of it. */
    function stays(t, what) {
        const l = listed(), g = now().map.group(now().sel);
        assert.match(now().sel, /^grp:/, what + ": chosen");
        assert.isOk(said(), what + ": named in the line");
        assert.strictEqual(count(), l.length, what + ": as many as the list has");
        assert.include(plain($(".wv-conn-n").textContent), said(), what + ": the list's head");
        // Of a few, most may be those the topic has from another group.
        if (l.length >= 10) { const [grp, part] = most(l); assert.strictEqual(grp, t.grp, what + ": the same group"); assert.isAbove(part, 0.8, what); }
        else if (l.length) assert.includeMembers(t.own, l, what + ": of its own");
        else assert.include(plain($(".wv-conn-n").textContent), "no paper on the map", what);
        if (now().map.box.clientWidth) {
            assert.sameMembers(g.keys, l, what + ": the map's too");
            assert.isTrue(state().lines.every((x) => [x.from, x.to].every((k) => k.startsWith("hub") || l.includes(k))), what + ": no line to another");
        }
    }
    const drop = async () => { press($('.wv-conn-said [data-wv-said="group"] .wv-chip-remove')); await still("let go"); assert.strictEqual(now().sel, ""); };

    const paper = (i) => ({ who: NAMES[(i * 7) % 16], year: 1975 + (i * 11) % 48, title: `${WHAT[Math.floor(i / EACH)]} ${HOW[i % 8]} in case ${i + 1}` });
    const entry = (i) => { const p = paper(i); return `[1] A. ${p.who}, ${p.title}. J. Test Mech. ${i % 900}, ${i % 300} (${p.year}). doi:10.5555/wv-topic-${i}`; };
    const mid = (h) => `[1] A. ${CENTER[h][1]}, ${CENTER[h][0]}. J. Test Mech. 12, ${34 + h} (2010). doi:${CENTER[h][2]}`;
    async function put(att, id, entries) {
        const rec = { s: "ft:1:" + (++ids), src: "ft", p: id, l: lib, g: 1, c: [] };
        L.wvCbPut(ix, att, rec);
        written.push(att);
        await wv._wvCbEntWrite(att, rec, entries, async () => {});
    }
    const cites = (i) => {
        const grp = Math.floor(i / EACH), k = i % EACH, out = [1, 2, 5, 10, 17, 26, 35].map((d) => entry(grp * EACH + (k + d) % EACH));
        if (k % 3 === 0) out.push(mid(0));
        if (k % 4 === 0) out.push(mid(1));
        return out;
    };
    async function open(l) {
        if (now()) { now().win.close(); await until(() => !now(), "closed"); }
        Zotero.Prefs.clear("weavero.connectionsView");
        wv._wvCbWorksCache = null;
        wv._wvConnForget();
        wv._wvConnOpen(win, l);
        await until(() => now() && now().round && now().round.whole && scene() && scene().spots.length, "the map", 60000);
        await size(1300, 860);
        await until(() => names().length >= 3, "the names of the three groups");
    }
    const size = async (w, h) => { now().win.resizeTo(w, h); await wvT.sleep(500); await still("the size"); };   // fixed-wait: the window's new size.

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        L = wvT.lib();
        for (const m of ["_wvConnOpen", "_wvConnNow", "_wvConnForget", "_wvCbEntWrite", "_wvCbFlush", "_wvRefsFlush", "_wvPeopleGet"]) wvT.method(m);
        win = Zotero.getMainWindow();
        try { L.wvClearTimeout(wv._wvCbPassT); wv._wvCbPassT = null; } catch (e) {}
        Zotero.Prefs.set(AUTO, false);
        wv._wvPeopleGet = async () => ({ meta: { count: 0, next_cursor: null }, results: [] });
        lib = Zotero.Libraries.userLibraryID;
        for (const [title, who, doi] of CENTER) {
            const it = new Zotero.Item("journalArticle");
            it.libraryID = lib;
            for (const [f, v] of [["title", title], ["date", "2010"], ["DOI", doi]]) it.setField(f, v);
            it.setCreators([{ creatorType: "author", lastName: who, firstName: "A." }]);
            await it.saveTx({ skipSelect: true });
            hubs.push(it);
        }
        for (let j = 0; j < REAL; j++) {
            const i = 11 * j, p = paper(i), it = new Zotero.Item("journalArticle");
            if (j % 16 === 0) { const c = new Zotero.Collection({ name: "Shelf " + "ABCDE"[j / 16], libraryID: lib }); await c.saveTx(); colls.push(c); }
            it.libraryID = lib;
            for (const [f, v] of [["title", p.title], ["date", String(p.year)], ["DOI", "10.5555/wv-topic-" + i]]) it.setField(f, v);
            it.setCreators([{ creatorType: "author", lastName: p.who, firstName: "A." }]);
            it.setCollections([colls[colls.length - 1].id]);
            await it.saveTx({ skipSelect: true });
            real.push(it);
            idOf[i] = it.id;
        }
        idOf.forEach((id, i) => numOf.set("i" + id, i));
        await wv._wvRefsIndexEnsure();
        await wv._wvCbFlush();
        await wvT.waitFor(() => !wv._wvCbRunning, 120000, 50);
        await wv._wvRefsFlush();
        Object.assign(was, { ix: wv._wvCbIx, rix: wv._wvRefsIx });
        wv._wvCbFlush = async () => {};
        rix = L.wvRefIndexNew();
        ix = L.wvCbIndexNew();
        for (let i = 0; i < ALL; i++) { const p = paper(i); L.wvRefIndexPut(rix, { id: idOf[i], lib, title: p.title, date: String(p.year), first: p.who, DOI: "10.5555/wv-topic-" + i, pdf: i % 5 < 2 }); }
        hubs.forEach((it, h) => L.wvRefIndexPut(rix, { id: it.id, lib, title: CENTER[h][0], date: "2010", first: CENTER[h][1], DOI: CENTER[h][2] }));
        for (let i = 0; i < ALL; i++) await put(ATT + i, idOf[i], cites(i));
        for (const h of [0, 1]) await put(ATT + 5000 + h, hubs[h].id, Array.from({ length: 18 }, (_x, k) => entry((k * 53 + h) % ALL)));
        wv._wvCbIx = ix;
        wv._wvRefsIx = rix;
        await open(hubs[0]);
    });
    after(async function () {
        try { if (now()) now().win.close(); } catch (e) {}
        Zotero.Prefs.set(AUTO, auto);
        Zotero.Prefs.clear("weavero.connectionsView");
        for (const k of ["_wvCbFlush", "_wvPeopleGet"]) delete wv[k];
        if (Object.hasOwn(was, "ix")) { wv._wvCbIx = was.ix; wv._wvRefsIx = was.rix; }
        wv._wvCbWorksCache = null;
        wv._wvConnForget();
        for (const a of written) wv._wvCbEntRemove(a);
        await wvT.erase(...hubs, ...real, ...colls);
    });

    beforeEach(async function () { if (now() && $(".wv-conn-near > input")) await cursor(1); });
    it("the cursor down to ten papers: the topic stays, with the few of them left or none, and has them all again when it goes back", async function () {
        const left = [];
        await cursor(1);
        for (let i = 0; i < 3; i++) {
            const t = await pick(i);
            await cursor(0);
            stays(t, t.text);
            assert.strictEqual(said(), t.text, "the name it had");
            assert.deepEqual(listed(), t.own.filter((k) => state().at.has(k)), "those of it that are left");
            left.push(listed().length);
            await cursor(1);
            assert.deepEqual(listed(), t.own, "all again");
            await drop();
        }
        assert.isBelow(Math.min(...left), 5, "fixture: too few to be named: " + left);
    });

    it("another filter and Distance by years, with more papers than have a place: placed anew, the topic is the same one", async function () {
        await choose("dist", "years");
        for (let i = 0; i < 3; i++) {
            const t = await pick(i);
            await tile();
            assert.isOk(now().placed.more && now().placed.more.anew, "fixture: placed anew");
            stays(t, t.text + ", with a PDF");
            assert.isTrue(listed().length > 0 && listed().every(green), "those with a PDF alone");
            await tile();
            stays(t, t.text + ", all");
            assert.deepEqual(listed(), t.own, "the same papers as at first");
            await drop();
        }
        await choose("dist", "ways");
    });

    it("by collection, a filter that brings in papers without a place: the collections have other numbers, the one chosen is the same", async function () {
        await choose("pos", "collection");
        await cursor(1);
        const own = (c) => real.filter((it) => it.inCollection(c.id)).map((it) => "i" + it.id), word = (c) => names().find((e) => plain(e.textContent) === c.name);
        let other = 0;
        for (const c of colls) {
            press(word(c));
            await still("the collection");
            const first = listed(), key = now().sel;
            assert.sameMembers(first, own(c).filter((k) => state().at.has(k)), c.name);
            await tile();
            assert.isOk(now().placed.more && now().placed.more.anew, "fixture: placed anew");
            assert.strictEqual(said(), c.name);
            assert.sameMembers(listed(), own(c).filter(green), c.name + ", with a PDF");
            assert.strictEqual(count(), listed().length);
            if (now().sel !== key) other++;
            await tile();
            assert.strictEqual(said(), c.name, "all again");
            assert.deepEqual(listed(), first);
            await drop();
        }
        assert.isAbove(other, 0, "fixture: another number for one of them");
        await choose("pos", "linked");
    });

    it("another position: the topic stays by its papers, and is named on the map again when they stand by their citations", async function () {
        const t = await pick(1);
        await choose("pos", "together");
        stays(t, "together");
        assert.strictEqual(said(), t.text);
        assert.deepEqual(listed(), t.own);
        await choose("pos", "time");
        stays(t, "by the years");
        await choose("pos", "linked");
        stays(t, "as before");
        assert.deepEqual(listed(), t.own);
        assert.lengthOf(names().filter((e) => e.hasAttribute("data-on")), 1, "its name, filled");
        await drop();
    });

    it("a narrow window, on its page List: the number in the line is of the papers listed", async function () {
        const t = await pick(0);
        await size(560, 700);
        press($('.wv-conn-pages [data-page="list"]'));
        await still("the list");
        await tile();
        assert.strictEqual(now().map.box.clientWidth, 0, "fixture: the map is not drawn");
        stays(t, "with a PDF");
        assert.isTrue(listed().length > 0 && listed().every(green));
        await tile();
        press($('.wv-conn-pages [data-page="map"]'));
        await size(1300, 860);
        stays(t, "wide again");
        await drop();
    });

    it("two papers in the center, and another size of the window: the topic stays", async function () {
        await open(hubs);
        assert.lengthOf(now().seeds, 2);
        for (let i = 0; i < 3; i++) {
            const t = await pick(i), { placed } = now();
            await size(1160 - 10 * i, 760);
            assert.notStrictEqual(now().placed, placed, "fixture: placed for the new size");
            stays(t, t.text);
            await size(1300, 860);
            stays(t, t.text + ", back");
            assert.deepEqual(listed(), t.own);
            await drop();
        }
    });
});
