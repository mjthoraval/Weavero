/* global describe, it, before, after, assert, Zotero, Services, PathUtils, IOUtils, wvT */

// Why a paper is on the Connections window's map (src/lib/conn-way.ts, src/modules/connections-way.ts): pointed at or selected, one with no
// direct link to the center brings the papers between that are not on the map, for as long (MJT 2026-12-27, the tile of the papers without a
// PDF pressed: "If I hover on one blue dot, I do not see any connection in the graph. So why is it in here?").
//
// The library is made, all invented; HUB and the papers named here are real items (their names come from there), the others are in the
// indexes alone. No request leaves. With a PDF: nine papers that cite HUB
// (0 to 8), one that cites the first of them (MID), and MORE others. Without: TWO, cited by the nine; THREE, that cites MID; BAND, whose
// references were never read, cited by papers 1 and 2; NEXT, that cites HUB itself.
// With WV_TEST_OUT: pictures in <WV_TEST_OUT>/connections/way-<state>-<light|dark>-z<major>.png.

describe("Weavero — the Connections window, why a paper is on the map", function () {
    this.timeout(240000);
    const DARK = "ui.systemUsesDarkTheme", AUTO = "weavero.citedByOnlineAuto", auto = Zotero.Prefs.get(AUTO), BASE = 1640000000, ATT = 1740000000, was = {}, written = [], real = [];
    const NINE = 9, TWO = 9, MID = 10, THREE = 11, BAND = 12, NEXT = 13, MORE = 30, ALL = 14 + MORE, BLUE = [TWO, THREE, BAND, NEXT];
    const NAMES = ["Aldermoor", "Brissac", "Dunmore", "Eskelund", "Gildenhart", "Hollis", "Iverley", "Jorvik", "Lindqvist", "Okafor", "Quennell", "Sandoval", "Tamsin", "Ulverton", "Wendt", "Yarrow"];
    const WHAT = ["Falling drops", "Foam edges", "Slow jets"], HOW = ["on a curved wall", "at small speed", "with surfactant", "near rupture", "over a heated surface", "in a narrow gap", "without gravity", "under an electric field"];
    let wv, L, win, hub, lib, rix, ix, ids = 0;

    const until = (f, what, ms = 30000) => wvT.waitFor(() => { try { return f() || null; } catch (e) { return null; } }, ms, 20).then((r) => { assert.isOk(r, what); return r; });
    const now = () => wv._wvConnNow(), $ = (sel) => now().win.document.querySelector(sel), $$ = (sel) => Array.from(now().win.document.querySelectorAll(sel)), plain = (t) => t.replace(/[\u2066-\u2069]/g, "");
    const still = (what = "at rest") => until(() => { const n = now(), box = n && n.map && n.map.box; return box && !n.busy && n.map.state.scene && box.querySelector("svg").getAttribute("viewBox") === `0 0 ${box.clientWidth} ${box.clientHeight}`; }, what, 60000);
    const press = (el) => el.dispatchEvent(new (now().win.MouseEvent)("click", { bubbles: true, cancelable: true, button: 0 }));
    const state = () => now().map.state, scene = () => state().scene, idOf = Array.from({ length: ALL }, (_x, i) => BASE + i), key = (i) => "i" + idOf[i], spot = (k) => state().at.get(key(k));
    /** The reference card a click on a dot opens, shut as a press outside it does: while it is up the map says nothing of what is pointed at, and Escape is the card's. */
    const cardShut = async () => {
        const m = await until(() => { const p = now().win.document.getElementById("wv-refs-menu"); return p && p.state === "open" ? p : null; }, "the reference card");
        now().map.cardOff();
        m.hidePopup();
        await until(() => m.state === "closed", "the card closed");
    };
    const view = async (v) => { press($(`.wv-conn-views [data-view="${v}"]`)); await still(v); };
    const tip = async (s) => { const b = now().map.box.getBoundingClientRect(); now().map.box.dispatchEvent(new (now().win.MouseEvent)("mousemove", { bubbles: true, clientX: b.left + s.x, clientY: b.top + s.y })); await until(() => state().lit === s.key && !$(".wv-conn-tip").hidden, "its words"); return plain($(".wv-conn-tip").textContent); };
    const away = () => now().map.box.dispatchEvent(new (now().win.MouseEvent)("mouseleave", {}));
    const blue = () => $('.wv-conn-filter .wv-refs-chips [data-kind="nopdf"][tabindex]'), rows = () => $$(".wv-conn-side > .wv-conn-papers > .wv-conn-row").map((r) => r.dataset.key).sort();
    const esc = () => now().win.document.documentElement.dispatchEvent(new (now().win.KeyboardEvent)("keydown", { key: "Escape", bubbles: true, cancelable: true }));
    const drawn = () => $$(".wv-conn-map svg [data-guest]").map((e) => plain(e.textContent)), stand = () => Array.from(state().at.values(), (s) => [s.key, s.x, s.y].join(" "));
    const line = (from, to) => state().lines.filter((t) => (t.from === from && t.to === to) || (t.from === to && t.to === from));

    const paper = (i) => ({ who: NAMES[(i * 7) % 16], year: 1975 + (i * 11) % 48, title: `${WHAT[i % 3]} ${HOW[i % 8]} in case ${i + 1}` }), name = (i) => `${paper(i).who} ${paper(i).year}`;
    const entry = (i) => { const p = paper(i); return `[1] A. ${p.who}, ${p.title}. J. Test Mech. ${i % 900}, ${i % 300} (${p.year}). doi:10.5555/wv-way-${i}`; }, HUB = "[1] A. Norwood, Drops that rest on a wall that turns. J. Test Mech. 12, 34 (2010). doi:10.5555/wv-way-hub";
    const OUTSIDE = "[1] A. Farrowby, A paper that nobody has. J. Test Mech. 1, 2 (1999). doi:10.5555/wv-way-none";
    const known = (i) => { const p = paper(i); L.wvRefIndexPut(rix, { id: idOf[i], lib, title: p.title, date: String(p.year), first: p.who, DOI: "10.5555/wv-way-" + i, pdf: !BLUE.includes(i) }); };
    const cites = (i) => {
        if (i < NINE) return [HUB, entry(TWO), ...(i === 1 || i === 2 ? [entry(BAND)] : [])];
        if (i === TWO) return [OUTSIDE];
        if (i === MID) return [entry(0)];
        if (i === THREE) return [entry(MID)];
        if (i === NEXT) return [HUB];
        return [...[1, 2, 5, 10, 17].map((d) => entry(14 + (i - 14 + d) % MORE)), ...(i % 3 ? [] : [HUB])];
    };
    async function put(att, id, entries) {
        const rec = { s: "ft:1:" + (++ids), src: "ft", p: id, l: lib, g: 1, c: [] };
        L.wvCbPut(ix, att, rec);
        written.push(att);
        await wv._wvCbEntWrite(att, rec, entries, async () => {});
    }
    async function shot(name) {
        const out = Services.env.get("WV_TEST_OUT");
        if (!out) return;
        const w = now().win, dir = PathUtils.join(out, "connections");
        await IOUtils.makeDirectory(dir, { createAncestors: true });
        for (const dark of [0, 1]) {
            Services.prefs.setIntPref(DARK, dark);
            await wvT.sleep(500);   // fixed-wait: the theme settles before the picture.
            const bmp = await w.browsingContext.currentWindowGlobal.drawSnapshot(new w.DOMRect(0, 0, w.innerWidth, w.innerHeight), 2, "white"), cv = win.document.createElementNS("http://www.w3.org/1999/xhtml", "canvas");
            cv.width = bmp.width; cv.height = bmp.height;
            cv.getContext("2d").drawImage(bmp, 0, 0);
            const blob = await new Promise((res) => cv.toBlob(res, "image/png"));
            await IOUtils.write(PathUtils.join(dir, `way-${name}-${dark ? "dark" : "light"}-z${String(Services.appinfo.version).split(".")[0]}.png`), new Uint8Array(await blob.arrayBuffer()));
        }
        Services.prefs.clearUserPref(DARK);
        await wvT.sleep(200);   // fixed-wait: the theme back.
    }
    async function open() {
        if (now()) { now().win.close(); await until(() => !now(), "closed"); }
        wv._wvCbWorksCache = null;
        wv._wvConnForget();
        wv._wvConnOpen(win, hub);
        await until(() => now() && now().round && now().round.whole && scene() && scene().spots.length, "the map", 60000);
        now().win.resizeTo(1300, 860);
        await wvT.sleep(500);   // fixed-wait: the window's new size.
        await still();
    }

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        L = wvT.lib();
        for (const m of ["_wvConnOpen", "_wvConnNow", "_wvConnForget", "_wvCbEntWrite", "_wvCbFlush", "_wvPeopleGet"]) wvT.method(m);
        win = Zotero.getMainWindow();
        try { L.wvClearTimeout(wv._wvCbPassT); wv._wvCbPassT = null; } catch (e) {}
        Zotero.Prefs.set(AUTO, false);
        wv._wvPeopleGet = async () => ({ meta: { count: 0, next_cursor: null }, results: [] });
        lib = Zotero.Libraries.userLibraryID;
        hub = new Zotero.Item("journalArticle");
        hub.libraryID = lib;
        for (const [f, v] of [["title", "Drops that rest on a wall that turns"], ["date", "2010"], ["DOI", "10.5555/wv-way-hub"]]) hub.setField(f, v);
        hub.setCreators([{ creatorType: "author", lastName: "Norwood", firstName: "A." }]);
        await hub.saveTx({ skipSelect: true });
        for (let i = 0; i < ALL - MORE; i++) {
            const p = paper(i), it = new Zotero.Item("journalArticle");
            it.libraryID = lib;
            for (const [f, v] of [["title", p.title], ["date", String(p.year)], ["DOI", "10.5555/wv-way-" + i]]) it.setField(f, v);
            it.setCreators([{ creatorType: "author", lastName: p.who, firstName: "A." }]);
            await it.saveTx({ skipSelect: true });
            real.push(it);
            idOf[i] = it.id;
        }
        await wv._wvRefsIndexEnsure();
        await wv._wvCbFlush();
        await wvT.waitFor(() => !wv._wvCbRunning, 120000, 50);
        await wv._wvRefsFlush();
        Object.assign(was, { ix: wv._wvCbIx, rix: wv._wvRefsIx });
        wv._wvCbFlush = async () => {};
        rix = L.wvRefIndexNew();
        ix = L.wvCbIndexNew();
        for (let i = 0; i < ALL; i++) known(i);
        L.wvRefIndexPut(rix, { id: hub.id, lib, title: hub.getField("title"), date: "2010", first: "Norwood", DOI: "10.5555/wv-way-hub" });
        for (let i = 0; i < ALL; i++) if (i !== BAND) await put(ATT + i, idOf[i], cites(i));
        wv._wvCbIx = ix;
        wv._wvRefsIx = rix;
        await open();
    });
    after(async function () {
        try { Services.prefs.clearUserPref(DARK); } catch (e) {}
        try { if (now()) now().win.close(); } catch (e) {}
        Zotero.Prefs.set(AUTO, auto);
        Zotero.Prefs.clear("weavero.connectionsView");
        for (const k of ["_wvCbFlush", "_wvPeopleGet"]) delete wv[k];
        if (Object.hasOwn(was, "ix")) { wv._wvCbIx = was.ix; wv._wvRefsIx = was.rix; }
        wv._wvCbWorksCache = null;
        wv._wvConnForget();
        for (const a of written) wv._wvCbEntRemove(a);
        if (hub) await wvT.erase(hub, ...real);
    });

    /** The guests stand on no dot, inside the map, each named once. */
    const clear = () => {
        const G = state().guests, W = now().map.box.clientWidth, H = now().map.box.clientHeight;
        for (const { guest, spot: g } of G.put) {
            for (const s of scene().spots) assert.isAbove(Math.hypot(s.x - g.x, s.y - g.y), s.r + 3, guest.name + " is on " + s.name);
            for (const b of [{ x: g.x - 3, y: g.y - 3, w: 6, h: 6 }, g.name]) assert.isTrue(b.x >= 0 && b.y >= 0 && b.x + b.w <= W && b.y + b.h <= H, guest.name + ": inside");
        }
        for (const [k, a] of G.put.entries()) for (const b of G.put.slice(k + 1)) assert.isFalse(a.spot.name.x < b.spot.name.x + b.spot.name.w && b.spot.name.x < a.spot.name.x + a.spot.name.w && a.spot.name.y < b.spot.name.y + b.spot.name.h && b.spot.name.y < a.spot.name.y + a.spot.name.h, a.guest.name + " over " + b.guest.name);
    };

    it("all are on the map: those between are lit where they stand, and nobody comes in", async function () {
        assert.isTrue(Array.from({ length: ALL }, (_x, i) => i).every((i) => !!spot(i)), "fixture: all on the map");
        for (const i of [TWO, BAND, NEXT]) {
            await tip(spot(i));
            assert.isNotOk(state().guests, name(i));
        }
        await tip(spot(BAND));
        for (const k of [1, 2]) assert.isTrue(state().about.lit.has(key(k)) && line(key(k), "hub").length > 0 && line(key(k), key(BAND)).length > 0, "by " + name(k));
        await tip(spot(THREE));
        assert.isNotOk(state().guests);
        assert.isTrue([MID, 0].every((k) => state().about.lit.has(key(k))) && line(key(THREE), key(MID)).length > 0 && line(key(MID), key(0)).length > 0 && line(key(0), "hub").length > 0, "three steps: the whole way");
        away();
    });
    it("the tile of the papers without a PDF: one linked in two steps brings six of the nine between, named, with their lines, and says how many more; they go with the pointer", async function () {
        press(blue());
        await still("the tile");
        assert.deepEqual(Array.from(state().at.keys()).sort(), BLUE.map(key).sort(), "fixture: these alone");
        const before = [stand(), rows(), plain($(".wv-conn-filter").textContent)];
        await tip(spot(TWO));
        const G = state().guests, nine = Array.from({ length: NINE }, (_x, i) => name(i));
        assert.isOk(G, "guests");
        assert.lengthOf(G.put, 6);
        assert.isTrue(G.put.every((p) => nine.includes(p.guest.name)));
        assert.sameMembers(drawn(), [...G.put.map((p) => p.guest.name), "+3"]);
        for (const p of G.put) assert.isTrue(line(p.guest.key, "hub").length > 0 && line(p.guest.key, key(TWO)).length > 0, p.guest.name + ": its two lines");
        clear();
        assert.deepEqual([stand(), rows(), plain($(".wv-conn-filter").textContent)], before, "no dot moves, the list and the tiles are the same");
        await shot("two");
        away();
        await until(() => !state().lit, "left");
        assert.isNotOk(state().guests);
        assert.lengthOf(drawn(), 0);
        await tip(spot(NEXT));
        assert.isNotOk(state().guests, "linked directly: its line says it");
        assert.isAbove(line(key(NEXT), "hub").length, 0);
        away();
    });
    it("in three steps: one shortest way, all of it", async function () {
        await tip(spot(THREE));
        assert.sameMembers(drawn(), [name(MID), name(0)]);
        assert.isTrue(line(key(THREE), key(MID)).length > 0 && line(key(MID), key(0)).length > 0 && line(key(0), "hub").length > 0, "its lines");
        clear();
        await shot("three");
        away();
    });
    it("one whose references are not known: the papers that cite it", async function () {
        await tip(spot(BAND));
        assert.sameMembers(drawn(), [name(1), name(2)]);
        clear();
        await shot("band");
        away();
    });
    /** What is drawn of the map, but for the ring of the paper pointed at. */
    const picture = () => ["back", "lines", "dots", "squares", "hub", "names"].map((l) => $(`.wv-conn-map [data-layer="${l}"]`).innerHTML).concat($(".wv-conn-over").innerHTML);
    const rings = () => $$('.wv-conn-map [data-layer="now"] .wv-conn-ring').map((e) => [Number(e.getAttribute("cx")), Number(e.getAttribute("cy"))]);
    const at = (type, p) => { const b = now().map.box.getBoundingClientRect(); now().map.box.dispatchEvent(new (now().win.MouseEvent)(type, { bubbles: true, cancelable: true, button: 0, detail: 1, clientX: b.left + p.x, clientY: b.top + p.y })); };
    /** The guest farthest from every dot, which take a press a little beside them too. */
    const farthest = (of = (_k) => true) => { const far = (p) => Math.min(...[...scene().spots, scene().hub].map((s) => Math.hypot(s.x - p.spot.x, s.y - p.spot.y))); return state().guests.put.filter((p) => of(p.guest.key)).sort((a, b) => far(b) - far(a))[0]; };

    it("while one only points, the guests go with the pointer: they answer nothing", async function () {
        await tip(spot(TWO));
        const { guest, spot: g } = farthest();
        at("mousemove", g);
        await until(() => !state().lit && $(".wv-conn-tip").hidden && !drawn().length, guest.name + ": they are gone with what one pointed at");
        assert.strictEqual(now().sel, "");
        away();
    });
    it("a paper clicked: its guests stay, and each has its box as any paper, the drawing the same; pressed, it is selected as by its name in the card", async function () {
        at("mousedown", spot(TWO));
        at("click", spot(TWO));
        await until(() => now().sel === key(TWO) && state().guests && state().guests.put.length === 6, "selected: they stay");
        // In the card's words: three of them, the others counted; a name selects that paper.
        const said = await until(() => { const l = $$(".wv-conn-side .wv-conn-way").map((e) => plain(e.textContent)); return l.length ? l : null; }, "the ways");
        assert.lengthOf(said, 4);
        for (const s of said.slice(0, 3)) assert.match(s, /^Cited by \S+ \d{4}, which cites Norwood 2010$/);
        assert.strictEqual(said[3], "and 6 others");
        await shot("card");
        await cardShut();
        assert.strictEqual(now().sel, key(TWO), "it stays selected");
        away();
        await until(() => $(".wv-conn-tip").hidden, "nothing is pointed at");
        const here = () => plain($('.wv-conn-side .wv-conn-part[data-kind="citing"] .wv-conn-here').textContent);
        assert.strictEqual(here(), "6 on the map", "the panel counts the guests while they are there");
        const before = picture(), box = $(".wv-conn-tip");
        for (const { guest, spot: g } of state().guests.put.slice()) {
            const i = idOf.indexOf(Number(guest.key.slice(1)));
            at("mousemove", g);
            await until(() => !box.hidden && plain(box.textContent).includes(paper(i).title), guest.name + ": its box");
            assert.include(plain(box.textContent), String(paper(i).year), guest.name + ": its year");
            assert.strictEqual(state().lit, key(TWO), guest.name + ": what is lit stays the paper clicked");
            assert.deepEqual(picture(), before, guest.name + ": nothing of the drawing changes");
            assert.isTrue(rings().some(([x, y]) => Math.hypot(x - g.x, y - g.y) < 0.2), guest.name + ": its ring");
            const b = { x: box.offsetLeft, y: box.offsetTop, w: box.offsetWidth, h: box.offsetHeight };
            assert.isFalse(g.x + 3 > b.x && g.x - 3 < b.x + b.w && g.y + 3 > b.y && g.y - 3 < b.y + b.h, guest.name + ": its box is beside it");
            const H = scene().hub, over = (o) => o.x < b.x + b.w && o.x + o.w > b.x && o.y < b.y + b.h && o.y + o.h > b.y;
            assert.isFalse(over({ x: H.x - 13, y: H.y - 13, w: 26, h: 26 }) || over(now().map.mid), guest.name + ": its box is on the paper in the center, or on its name");
        }
        // Its name answers as its dot does.
        const other = (p, k) => scene().spots.concat(scene().hub, state().guests.put.filter((o) => o.guest.key !== k).map((o) => ({ ...o.spot, r: 3 }))).some((s) => s.key !== k && Math.hypot(s.x - p.x, s.y - p.y) < (s.r || 9) + 6), middle = (b) => ({ x: b.x + b.w / 2, y: b.y + b.h / 2 });
        let named1 = 0;
        for (const { guest, spot: g } of state().guests.put.slice()) {
            if (other(middle(g.name), guest.key)) continue;
            at("mousemove", middle(g.name));
            await until(() => !box.hidden && plain(box.textContent).includes(paper(idOf.indexOf(Number(guest.key.slice(1)))).title), guest.name + ": its box, from its name");
            assert.deepEqual(picture(), before, guest.name + ": nothing of the drawing changes from its name");
            named1++;
        }
        assert.isAtLeast(named1, 3, "fixture: names off the dots");
        // The text that counts the others is no paper.
        const more = state().guests.more;
        assert.isOk(more, "fixture: +3");
        at("mousemove", { x: more.box.x + more.box.w / 2, y: more.box.y + more.box.h / 2 });
        await until(() => box.hidden, "+3 says nothing");
        assert.deepEqual(picture(), before);
        // One that the card names too: a press on its dot, and on its name there, are compared.
        const names = () => $$('.wv-conn-side .wv-conn-way [data-act^="way-"]'), named = names().map((e) => e.dataset.act.slice(4)), one = farthest((k) => named.includes(k));
        assert.isOk(one, "fixture: a guest named in the card");
        const { guest, spot: g } = one;
        at("mousemove", g);
        await until(() => !box.hidden, "its box again");
        await shot("held");
        const after = () => [now().sel, plain($(".wv-conn-side").textContent), Array.from(state().at.keys()).sort(), drawn().sort(), box.hidden];
        at("mousedown", g);
        at("click", g);
        await still("a press on it");
        assert.strictEqual(now().sel, guest.key, guest.name + ": pressed, it is selected");
        assert.isTrue(box.hidden, "the box went with the dot");
        const dot = after();
        wv._wvConnSelect(key(TWO));
        await still();
        press(names().find((e) => e.dataset.act === "way-" + guest.key));
        await still("the paper between");
        assert.strictEqual(now().sel, guest.key);
        assert.deepEqual(after(), dot, "one way, the same result");
        esc();
        await still();
        assert.strictEqual(now().sel, "");
        away();
    });
    it("a double click on a guest opens its item, though the first press takes its dot away", async function () {
        wv._wvConnSelect(key(TWO));
        await until(() => state().guests && state().guests.put.length === 6, "held");
        const { guest, spot: g } = farthest(), b = now().map.box.getBoundingClientRect(), did = [], own = Object.prototype.hasOwnProperty.call(wv, "_wvConnAct"), act = wv._wvConnAct;
        const ev = (type, detail) => now().map.box.dispatchEvent(new (now().win.MouseEvent)(type, { bubbles: true, cancelable: true, button: 0, detail, clientX: b.left + g.x, clientY: b.top + g.y }));
        wv._wvConnAct = (k, id) => { did.push([k, id]); };
        try {
            for (const [type, detail] of [["mousedown", 1], ["click", 1], ["mousedown", 2], ["click", 2], ["dblclick", 2]]) ev(type, detail);
            assert.deepEqual(did, [[guest.key, "open"]]);
        } finally { if (own) wv._wvConnAct = act; else delete wv._wvConnAct; }
        assert.strictEqual(now().sel, guest.key);
        esc();
        await still();
        away();
    });
    it("the paper let go of while one points at a guest: the guest goes, and its box with it", async function () {
        wv._wvConnSelect(key(TWO));
        await until(() => state().guests && state().guests.put.length === 6, "held");
        at("mousemove", farthest().spot);
        await until(() => !$(".wv-conn-tip").hidden, "its box");
        esc();
        await still();
        assert.isTrue($(".wv-conn-tip").hidden, "no box over an empty place");
        assert.lengthOf(drawn(), 0);
        away();
    });
    it("by the years: each guest at its own year", async function () {
        await view("time");
        await tip(spot(TWO));
        const { put: l } = state().guests, year = scene().lanes.span.at;
        assert.isAtLeast(l.length, 4);
        for (const p of l) assert.closeTo(p.spot.x, year(p.guest.year), 1.5, p.guest.name);
        clear();
        await shot("time");
        away();
        await view("matters");
        press(blue());
        await still("all again");
        assert.strictEqual(state().at.size, ALL);
    });
    it("a paper's name answers as its dot does: pointed at, its box comes and stays; pressed, the paper is selected; a dot goes before a name; the center's name too", async function () {
        away();
        await until(() => !state().lit && $(".wv-conn-tip").hidden, "nothing is pointed at");
        const m = now().map, high = 14, box = $(".wv-conn-tip"), mid = (n) => ({ x: n.x + n.w / 2, y: n.y + high / 2 }), clearOf = (p, k) => scene().spots.every((s) => s.key === k || Math.hypot(s.x - p.x, s.y - p.y) > s.r + 7) && Math.hypot(scene().hub.x - p.x, scene().hub.y - p.y) > 20;
        const names = m.namesAt.filter((n) => clearOf(mid(n), n.key) && Math.hypot(state().at.get(n.key).x - mid(n).x, state().at.get(n.key).y - mid(n).y) > state().at.get(n.key).r + 7).map((n) => ({ ...n }));
        assert.isAtLeast(names.length, 3, "fixture: names off the dots");
        for (const n of names.slice(0, 3)) {
            const seen = [], look = new (now().win.MutationObserver)(() => seen.push(box.hidden));
            look.observe(box, { attributes: true, attributeFilter: ["hidden"] });
            at("mousemove", mid(n));
            await until(() => state().lit === n.key && !box.hidden, n.text + ": its box, from its name");
            // Its name goes while the box says it: the pointer still is on it.
            for (let i = 0; i < 6; i++) { at("mousemove", { x: mid(n).x + (i % 2), y: mid(n).y }); await wvT.sleep(70); }   // fixed-wait: longer than the time after which one has left a paper.
            look.disconnect();
            assert.strictEqual(state().lit, n.key, n.text + ": it stays");
            assert.isTrue(seen.every((h) => !h), n.text + ": the box does not come and go");
            const b = { x: box.offsetLeft, y: box.offsetTop, w: box.offsetWidth, h: box.offsetHeight }, p = mid(n);
            assert.isFalse(p.x > b.x && p.x < b.x + b.w && p.y > b.y && p.y < b.y + b.h, n.text + ": its box is not under the pointer");
            away();
            await until(() => !state().lit && box.hidden, "left");
        }
        // What can be pressed shows it: a name, a dot; the empty map does not.
        const hand = () => now().win.getComputedStyle(m.box).cursor === "pointer", empty = { x: 3, y: 3 };
        at("mousemove", mid(names[0]));
        assert.isTrue(hand(), "over a name");
        at("mousemove", empty);
        assert.isFalse(hand(), "over nothing");
        at("mousemove", spot(NEXT));
        assert.isTrue(hand(), "over a dot");
        away();
        assert.isFalse(hand(), "off the map");
        await until(() => !state().lit, "left");
        // Where a name lies over the dot of another paper, the dot is meant.
        const over = spot(NEXT);
        m.byName.all.unshift({ key: key(TWO), b: { x: over.x - 20, y: over.y - 7, w: 40, h: 14 } });
        at("mousemove", over);
        await until(() => state().lit === key(NEXT), "the dot's paper");
        away();
        await until(() => !state().lit, "left");
        at("mousemove", { x: m.mid.x + m.mid.w / 2, y: m.mid.y + m.mid.h / 2 });
        await until(() => !box.hidden && plain(box.textContent).includes("Drops that rest on a wall that turns"), "the center's name");
        away();
        await until(() => box.hidden, "left");
        const n = names[0];
        at("mousedown", mid(n));
        at("click", mid(n));
        assert.strictEqual(now().sel, n.key, n.text + ": pressed on its name");
        await cardShut();
        esc();
        await still();
        assert.strictEqual(now().sel, "");
        away();
    });
});
