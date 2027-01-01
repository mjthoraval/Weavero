/* global describe, it, before, after, assert, Zotero, Services, PathUtils, IOUtils, wvT */

// The band at the border of the Connections window's map (src/lib/conn-apart.ts, connections-window.ts _wvConnApart): the user's
// papers whose references were never read, and that have no direct link with the center (MJT 2026-12-26, "just show them at the
// border, because the distance comparison is not fair").
//
// The library is made, all invented, in the indexes alone: three groups of 40 papers that cite their own, 24 papers without a list,
// eight cited by each group, one of them with a PDF, one more that HUB cites. HUB is one real item. No request leaves.
// With WV_TEST_OUT: pictures in <WV_TEST_OUT>/connections/apart-<state>-<light|dark>-z<major>.png.

describe("Weavero — the Connections window, papers whose references are not known", function () {
    this.timeout(240000);
    const DARK = "ui.systemUsesDarkTheme", AUTO = "weavero.citedByOnlineAuto", auto = Zotero.Prefs.get(AUTO), BASE = 1630000000, ATT = 1730000000, EACH = 40, READ = 3 * EACH, APART = 24, LINKED = READ + APART, MORE = 200, FOLD = "weavero.connectionsLegend", was = {}, written = [];
    const NAMES = ["Aldermoor", "Brissac", "Dunmore", "Eskelund", "Gildenhart", "Hollis", "Iverley", "Jorvik", "Lindqvist", "Okafor", "Quennell", "Sandoval", "Tamsin", "Ulverton", "Wendt", "Yarrow"];
    const WHAT = ["Falling drops", "Foam edges", "Slow jets"], HOW = ["on a curved wall", "at small speed", "with surfactant", "near rupture", "over a heated surface", "in a narrow gap", "without gravity", "under an electric field"];
    let wv, L, win, hub, lib, rix, ix, ids = 0;

    const until = (f, what, ms = 30000) => wvT.waitFor(() => { try { return f() || null; } catch (e) { return null; } }, ms, 20).then((r) => { assert.isOk(r, what); return r; });
    const now = () => wv._wvConnNow(), $ = (sel) => now().win.document.querySelector(sel), $$ = (sel) => Array.from(now().win.document.querySelectorAll(sel)), plain = (t) => t.replace(/[\u2066-\u2069]/g, "");
    const still = (what = "at rest") => until(() => { const n = now(), box = n && n.map && n.map.box; return box && !n.busy && n.map.state.scene && box.querySelector("svg").getAttribute("viewBox") === `0 0 ${box.clientWidth} ${box.clientHeight}`; }, what, 60000);
    const press = (el) => el.dispatchEvent(new (now().win.MouseEvent)("click", { bubbles: true, cancelable: true, button: 0 }));
    const state = () => now().map.state, scene = () => state().scene, spot = (k) => state().at.get("i" + (BASE + k));
    const cursor = async (part) => { const c = $(".wv-conn-near > input"); if (!c) return; c.value = Number(c.min) + (Number(c.max) - Number(c.min)) * part; c.dispatchEvent(new (now().win.Event)("input", { bubbles: true })); await still("the cursor"); };
    /** Asked for in the field of the line. */
    const ask = async (text) => { const i = $(".wv-conn-find > input"); i.value = text; i.dispatchEvent(new (now().win.Event)("input", { bubbles: true })); await until(() => now().filter.text === text, "asked: " + text); await still("asked"); };
    /** Another distance, by Display's menu. */
    const dist = async (d) => {
        press($('.wv-conn-views > [data-menu="display"]'));
        const mi = await until(() => $(`menupopup [data-wv-conn-choice="dist ${d}"]`), "Display's menu"), pop = mi.closest("menupopup");
        mi.doCommand();
        pop.hidePopup();
        await until(() => !pop.isConnected || pop.state === "closed", "closed");
        await still(d);
    };
    const view = async (v) => { press($(`.wv-conn-views [data-view="${v}"]`)); await still(v); };
    /** In the legend; by the years their row on the map says it. */
    const edge = () => $('.wv-conn-legend [data-menu="edge"]'), word = () => { const el = $(".wv-conn-word[data-apart]") || edge(); return el ? plain(el.textContent) : ""; };
    const turn = (s) => Math.atan2((s.y - scene().hub.y) / scene().Y, (s.x - scene().hub.x) / scene().X), far = (s) => Math.hypot((s.x - scene().hub.x) / scene().X, (s.y - scene().hub.y) / scene().Y);
    const tip = async (s) => { const b = now().map.box.getBoundingClientRect(); now().map.box.dispatchEvent(new (now().win.MouseEvent)("mousemove", { bubbles: true, clientX: b.left + s.x, clientY: b.top + s.y })); await until(() => state().lit === s.key && !$(".wv-conn-tip").hidden, "its words"); return plain($(".wv-conn-tip").getAttribute("aria-label")); };
    const away = () => now().map.box.dispatchEvent(new (now().win.MouseEvent)("mouseleave", {}));
    const n0 = () => now().round;
    const all = () => Array.from({ length: APART }, (_x, k) => READ + k);

    const paper = (i) => ({ who: NAMES[(i * 7) % 16], year: 1975 + (i * 11) % 48, title: `${WHAT[i < READ ? Math.floor(i / EACH) : i % 3]} ${HOW[i % 8]} in case ${i + 1}` });
    const entry = (i) => { const p = paper(i); return `[1] A. ${p.who}, ${p.title}. J. Test Mech. ${i % 900}, ${i % 300} (${p.year}). doi:10.5555/wv-apart-${i}`; };
    const known = (i) => { const p = paper(i); L.wvRefIndexPut(rix, { id: BASE + i, lib, title: p.title, date: String(p.year), first: p.who, DOI: "10.5555/wv-apart-" + i, pdf: i < READ || i === READ }); };
    async function put(att, id, entries) {
        const rec = { s: "ft:1:" + (++ids), src: "ft", p: id, l: lib, g: 1, c: [] };
        L.wvCbPut(ix, att, rec);
        written.push(att);
        await wv._wvCbEntWrite(att, rec, entries, async () => {});
    }
    /** What paper `i` of a group cites: seven of its group, HUB for one in three, papers without a list; `more`: 200 of those besides. */
    const cites = (i, more) => {
        const grp = Math.floor(i / EACH), k = i % EACH, out = Array.from({ length: 7 }, (_x, j) => grp * EACH + (k + 1 + j * j) % EACH).filter((x) => x !== i).map(entry);
        for (let a = 0; a < 8; a++) if ((k + a) % 11 < 3) out.push(entry(READ + grp * 8 + a));
        if (grp === 0 && k < 5) out.push(entry(LINKED));
        if (k % 3 === 0) out.push(`[1] A. Norwood, Drops that rest on a moving wall. J. Test Mech. 12, 34 (2010). doi:10.5555/wv-apart-hub`);
        if (more) for (let a = 0; a < MORE; a++) if ((a * 13 + i) % 41 === 0) out.push(entry(LINKED + 1 + a));
        return out;
    };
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
            await IOUtils.write(PathUtils.join(dir, `apart-${name}-${dark ? "dark" : "light"}-z${String(Services.appinfo.version).split(".")[0]}.png`), new Uint8Array(await blob.arrayBuffer()));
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
        for (const m of ["_wvConnOpen", "_wvConnNow", "_wvConnForget", "_wvCbEntWrite", "_wvCbFlush", "_wvRefsFlush", "_wvPeopleGet"]) wvT.method(m);
        win = Zotero.getMainWindow();
        try { L.wvClearTimeout(wv._wvCbPassT); wv._wvCbPassT = null; } catch (e) {}
        Zotero.Prefs.set(AUTO, false);
        wv._wvPeopleGet = async () => ({ meta: { count: 0, next_cursor: null }, results: [] });
        lib = Zotero.Libraries.userLibraryID;
        hub = new Zotero.Item("journalArticle");
        hub.libraryID = lib;
        for (const [f, v] of [["title", "Drops that rest on a moving wall"], ["date", "2010"], ["DOI", "10.5555/wv-apart-hub"]]) hub.setField(f, v);
        hub.setCreators([{ creatorType: "author", lastName: "Norwood", firstName: "A." }]);
        await hub.saveTx({ skipSelect: true });
        await wv._wvRefsIndexEnsure();
        await wv._wvCbFlush();
        await wvT.waitFor(() => !wv._wvCbRunning, 120000, 50);
        // What an earlier spec erased leaves the index before it is set aside: spent on this spec's own, it would stay in it for good.
        await wv._wvRefsFlush();
        Object.assign(was, { ix: wv._wvCbIx, rix: wv._wvRefsIx });
        wv._wvCbFlush = async () => {};
        rix = L.wvRefIndexNew();
        ix = L.wvCbIndexNew();
        for (let i = 0; i <= LINKED; i++) known(i);
        L.wvRefIndexPut(rix, { id: hub.id, lib, title: hub.getField("title"), date: "2010", first: "Norwood", DOI: "10.5555/wv-apart-hub" });
        for (let i = 0; i < READ; i++) await put(ATT + i, BASE + i, cites(i, false));
        await put(ATT + 5000, hub.id, [...Array.from({ length: 18 }, (_x, k) => entry(k * 7 % READ)), entry(LINKED)]);
        wv._wvCbIx = ix;
        wv._wvRefsIx = rix;
        await open();
    });
    after(async function () {
        try { Services.prefs.clearUserPref(DARK); } catch (e) {}
        try { if (now()) now().win.close(); } catch (e) {}
        Zotero.Prefs.set(AUTO, auto);
        Zotero.Prefs.clear("weavero.connectionsView");
        Zotero.Prefs.clear(FOLD);
        for (const k of ["_wvCbFlush", "_wvPeopleGet"]) delete wv[k];
        if (Object.hasOwn(was, "ix")) { wv._wvCbIx = was.ix; wv._wvRefsIx = was.rix; }
        wv._wvCbWorksCache = null;
        wv._wvConnForget();
        for (const a of written) wv._wvCbEntRemove(a);
        if (hub) await wvT.erase(hub);
    });

    it("the legend: a named line for each thing the map means; how to see a paper's lines is said until one is pointed at", async function () {
        assert.deepEqual($$(".wv-conn-legend > b").map((b) => plain(b.textContent)), ["Color", "Size", "Distance", "Edge", "Lines"]);
        assert.deepEqual($$(".wv-conn-legend > .wv-conn-legend-of").map((x) => x.dataset.row), ["color", "size", "distance", "edge", "lines"]);
        const lefts = $$(".wv-conn-legend > .wv-conn-legend-of").map((x) => Math.round(x.getBoundingClientRect().left));
        assert.lengthOf(new Set(lefts), 1, "one column: " + lefts);
        const w = now().win, fill = (el) => w.getComputedStyle(el).backgroundColor, bold = (el) => w.getComputedStyle(el).fontWeight;
        for (const b of $$(".wv-conn-legend .wv-conn-only")) { assert.notStrictEqual(fill(b), "rgba(0, 0, 0, 0)", "can be pressed: filled"); assert.strictEqual(b.tabIndex, 0); assert.strictEqual(w.getComputedStyle(b).cursor, "pointer"); }
        for (const x of $$('.wv-conn-legend [data-row="size"] > span, .wv-conn-legend [data-row="distance"] > span')) assert.strictEqual(fill(x), "rgba(0, 0, 0, 0)", "explains: not filled");
        assert.strictEqual(bold($(".wv-conn-legend .wv-conn-only")), "400");
        assert.match(plain($('.wv-conn-legend [data-row="distance"]').title), /^Closer to the center: more strongly linked to it\. “Closer than \d+ of \d+” compares a paper with the \d+ papers linked directly to the center\.$/);
        const hint = () => { const h = $(".wv-conn-hint"); return h ? plain(h.textContent) : ""; };
        // Where it fits after what the lines say.
        w.resizeTo(1500, 900);
        await wvT.sleep(500);   // fixed-wait: the window's new size.
        await still();
        assert.strictEqual(hint(), "Point at a paper for its lines");
        await shot("legend");
        await tip(scene().spots[0]);
        assert.strictEqual(hint(), "");
        away();
        await until(() => !state().lit, "gone");
        assert.strictEqual(hint(), "", "and no more");
        w.resizeTo(1300, 860);
        await wvT.sleep(500);   // fixed-wait: as above.
        await still();
    });
    it("its colors are the tiles above: pressed here or there, both are lit; again, let go of; Alt+click hides; the same words", async function () {
        const tile = (k) => $(`.wv-conn-filter .wv-refs-chips [data-kind="${k}"][tabindex]`), own = (k) => $(`.wv-conn-legend .wv-conn-only[data-kind="${k}"]`), n = scene().spots.length, wide = () => $$(".wv-conn-legend .wv-conn-only").map((b) => Math.round(b.getBoundingClientRect().width * 10)), was = wide();
        const is = (k) => [tile(k).dataset.selected === "true", own(k).hasAttribute("data-selected"), own(k).getAttribute("aria-pressed") === "true"], out = (k) => [tile(k).dataset.excluded === "true", own(k).hasAttribute("data-excluded")];
        const alt = (el) => el.dispatchEvent(new (now().win.MouseEvent)("click", { bubbles: true, cancelable: true, button: 0, altKey: true }));
        assert.isNull(tile("web"), "fixture: every paper is in the library");
        assert.isOk(own("web"), "the legend has it all the same");
        for (const k of ["pdf", "nopdf"]) assert.strictEqual(own(k).title, tile(k).title, k);
        assert.match(plain(own("nopdf").title), /^Papers of your libraries without a PDF that citations link to Norwood 2010, directly or through others: \d+\. (All|\d+) of them are on the map\./);
        for (const k of ["pdf", "nopdf"]) for (const el of [own, tile]) {
            press(el(k));
            await still(k);
            assert.deepEqual(is(k), [true, true, true], k);
            assert.isTrue(scene().spots.every((s) => s.dot === (k === "pdf" ? "green" : "blue")), k + ": these alone, " + Array.from(new Set(scene().spots.map((s) => s.dot))));
            assert.deepEqual(wide(), was, "as wide");
            if (k === "nopdf") await shot("legend-color");
            press((el === own ? tile : own)(k));
            await still("let go");
            assert.deepEqual(is(k), [false, false, false]);
            assert.lengthOf(scene().spots, n);
        }
        own("nopdf").focus();
        alt(own("nopdf"));
        await still("hidden");
        assert.deepEqual(out("nopdf"), [true, true]);
        assert.isTrue(scene().spots.every((s) => s.dot !== "blue"));
        assert.strictEqual(now().win.document.activeElement, own("nopdf"), "the keys stay on it");
        press($(".wv-conn-clear"));
        await still("Clear");
        assert.deepEqual(out("nopdf"), [false, false]);
        assert.lengthOf(scene().spots, n);
    });
    it("Edge: pressed, the papers in the band alone; again, let go of; Alt+click hides them, with a chip and Clear", async function () {
        const n = scene().spots.length, own = () => all().filter((k) => spot(k)).length, list = () => $$(".wv-conn-side > .wv-conn-papers > .wv-conn-row:not([data-link])").length, count = own(), room = now().map.box.clientHeight;
        const alt = () => edge().dispatchEvent(new (now().win.MouseEvent)("click", { bubbles: true, cancelable: true, button: 0, altKey: true })), chip = () => $('.wv-conn-said [data-wv-said="edge"]');
        assert.isAbove(count, 0, "fixture");
        assert.match(plain(edge().title), new RegExp(`^My papers, references not known: ${APART}, on the map\n`));
        edge().dispatchEvent(new (now().win.MouseEvent)("mouseenter"));
        await until(() => state().lit === "grp:apart", "pointed at: the band is lit");
        // The band is no group of papers linked to each other, and does not say so.
        assert.notMatch(now().map.acts.about("grp:apart").tip.map((t) => plain(t.text)).join("\n"), /more often than|They cite most|is linked to/);
        edge().dispatchEvent(new (now().win.MouseEvent)("mouseleave"));
        await until(() => !state().lit, "gone");
        press(edge());
        await still();
        assert.strictEqual(now().sel, "grp:apart");
        assert.strictEqual(edge().getAttribute("aria-pressed"), "true");
        assert.isTrue(edge().hasAttribute("data-selected"));
        await unfold();
        assert.strictEqual(list(), count, "the list has them alone");
        assert.lengthOf(scene().spots, n, "the others stay, pale");
        await shot("edge-only");
        press(edge());
        await still();
        assert.strictEqual(now().sel, "");
        assert.isFalse(edge().hasAttribute("data-selected"));
        assert.strictEqual(list(), n);
        alt();
        await still("hidden");
        assert.strictEqual(own(), 0);
        assert.lengthOf(scene().spots, n - count);
        assert.strictEqual(list(), n - count);
        assert.isTrue(edge().hasAttribute("data-excluded"));
        assert.deepEqual([plain(chip().title), chip().dataset.excluded], ["Hidden: References not known", "true"]);
        assert.strictEqual(now().map.box.clientHeight, room, "the map stands");
        await shot("edge-hidden");
        press($(".wv-conn-clear"));
        await still("Clear");
        assert.strictEqual(own(), count);
        assert.isFalse(edge().hasAttribute("data-excluded"));
        alt();
        await still("hidden");
        alt();
        await still("shown again");
        assert.strictEqual(own(), count);
        alt();
        await still("hidden");
        press(edge());
        await still("shown again by a plain click");
        assert.strictEqual(own(), count);
        assert.deepEqual([now().sel, edge().hasAttribute("data-selected"), edge().hasAttribute("data-excluded")], ["", false, false], "not shown only");
        assert.lengthOf(scene().spots, n);
    });

    it("Edge: one press lets go of it, also with one of its papers selected; pale, with nothing to press for, when a filter leaves none of them", async function () {
        const n = scene().spots.length, k = all().find((x) => spot(x)), years = new Set(all().map((x) => paper(x).year));
        press(edge());
        await still();
        wv._wvConnSelect("i" + (BASE + k));
        await still();
        assert.strictEqual(now().sel, "i" + (BASE + k), "one of them, selected");
        assert.strictEqual(edge().getAttribute("aria-pressed"), "true", "among them still");
        press(edge());
        await still();
        assert.strictEqual(edge().getAttribute("aria-pressed"), "false", "one press");
        assert.isNotOk($('.wv-conn-said [data-wv-said="edge"]'), "no chip");
        assert.lengthOf(scene().spots, n);
        wv._wvConnSelect("");
        await still();
        assert.isFalse(edge().hasAttribute("data-none"));
        const y = Array.from({ length: READ }, (_x, i) => paper(i).year).find((v) => !years.has(v));
        try {
            await ask(`${y}-${y}`);
            assert.isAbove(scene().spots.length, 0, "fixture: papers of " + y);
            assert.lengthOf(all().filter((x) => spot(x)), 0, "fixture: none of the band");
            assert.isTrue(edge().hasAttribute("data-none"), "pale");
        }
        finally { await ask(""); }
        assert.isFalse(edge().hasAttribute("data-none"));
        assert.lengthOf(scene().spots, n);
    });

    /** Those that a paper of the map cites (`cites`), by hand. */
    const cited = () => { const on = scene().spots.map((s) => Number(s.key.slice(1)) - BASE).filter((i) => i >= 0 && i < READ); return all().filter((x) => on.some((i) => cites(i, false).includes(entry(x)))); };
    /** All the rows of the band's own list: four of a group stand before "more" (connections-refs.spec.js). */
    const unfold = async () => { const n = () => $$(".wv-conn-side > .wv-conn-papers > .wv-conn-row").length, more = () => $(".wv-conn-side > .wv-conn-papers > .wv-conn-part-all"); for (let k = 0; k < 10 && more(); k++) { const was = n(); press(more()); await until(() => n() > was, "more of them"); await still(); } };
    it("in the band only what a paper on the map cites, at any number of the cursor and with a filter; the others are farther away, and found", async function () {
        await cursor(1);
        const at = new Map(scene().spots.map((s) => [s.key, [Math.round(s.x), Math.round(s.y)]])), seen = [];
        assert.sameMembers(cited(), all(), "fixture: each is cited by one of all of them");
        for (const part of [1, 0.4, 0.1, 0]) {
            await cursor(part);
            const own = all().filter((k) => spot(k)), n = now();
            assert.sameMembers(own, cited(), "at " + n.near.n);
            for (const k of own) assert.deepEqual([Math.round(spot(k).x), Math.round(spot(k).y)], at.get("i" + (BASE + k)), "none moves");
            seen.push([n.near.n, own.length]);
        }
        assert.isBelow(seen[3][1], APART, "fixture: fewer with the nearest ten: " + JSON.stringify(seen));
        const own = all().filter((k) => spot(k)), says = plain($(".wv-conn-near").textContent), rest = Number(/\d+/.exec(plain($(".wv-conn-foot").textContent))[0]);
        assert.include(says, `of ${n0().order.length + APART} papers`, "the others are counted");
        assert.strictEqual(rest, n0().order.length + APART - scene().spots.length, "and farther away in the list");
        // The filter on the blue ones leaves none of those that cite them on the map: there is no slider, so nothing is left out.
        press($('.wv-conn-filter .wv-refs-chips [data-kind="nopdf"][tabindex]'));
        await still();
        const blue = all().filter((k) => spot(k));
        press($(".wv-conn-clear"));
        await still();
        assert.sameMembers(blue, all().filter((k) => k !== READ), "the blue ones alone, and nothing to choose: all of them");
        // The band chosen: its list has those that are farther away too.
        press(edge());
        await still();
        const rows = () => $$(".wv-conn-side > .wv-conn-papers > .wv-conn-row:not([data-link])").length;
        await unfold();
        assert.strictEqual(rows(), APART, "all of them");
        const beyond = () => { const el = $('.wv-conn-why[data-group="far"] > div'); return el ? plain(el.firstChild.textContent) : ""; };
        assert.strictEqual(beyond(), "Farther Away · " + (APART - own.length), "those that no paper of the map cites, apart");
        wv._wvConnSelect("");
        press($(".wv-conn-side-head > .wv-conn-fold"));
        // None of them cited by a paper on the map: the word stays, and leads to them.
        const R = now().round, was = R.comes;
        try {
            R.comes = new Map();
            wv._wvConnDraw();
            await still();
            assert.lengthOf(all().filter((k) => spot(k)), 0);
            assert.strictEqual(word().toLowerCase(), "my papers, references not known");
            press(edge());
            await still();
            await unfold();
            assert.strictEqual(rows(), APART, "all of them, from the word");
            assert.strictEqual(beyond(), "Farther Away · " + APART);
            wv._wvConnSelect("");
            press($(".wv-conn-side-head > .wv-conn-fold"));
        }
        finally { R.comes = was; wv._wvConnDraw(); }
        await cursor(1);
    });
    it("the end of the slider is all it can show, the band too: with a filter, moved there again, and when the filter goes", async function () {
        const says = () => { const n = plain($(".wv-conn-near").textContent).match(/\d+/g).map(Number); return [n[0], n[1]]; }, slider = () => $(".wv-conn-near > input");
        const hit = async (k) => { slider().dispatchEvent(new (now().win.KeyboardEvent)("keydown", { key: k, bubbles: true, cancelable: true })); await still(k); };
        const whole = (what) => { const [n, of] = says(); assert.strictEqual(n, of, what + ": all that there are"); assert.strictEqual(scene().spots.length, n, what + ": as many dots"); return n; };
        await cursor(1);
        const every = whole("no filter");
        try {
            await ask("Falling");
            assert.isOk(slider(), "fixture: a slider");
            const n = whole("a filter"), apart = scene().spots.length - now().near.n;
            assert.isAbove(apart, 0, "fixture: some of the band pass it");
            assert.isBelow(n, every, "fixture: fewer");
            await hit("End");
            assert.strictEqual(whole("End"), n);
            await cursor(0.5);
            assert.isBelow(says()[0], n, "less");
            await cursor(1);
            assert.strictEqual(whole("dragged back to the end"), n);
            await hit("ArrowLeft");
            assert.isBelow(says()[0], n, "a step less");
            await hit("ArrowRight");
            assert.strictEqual(whole("and back"), n);
            await ask("");
            assert.strictEqual(whole("the filter taken away"), every);
        }
        finally { await ask(""); await cursor(1); }
    });
    it("they stand outside all the others, named, whatever the cursor says; the tiles count them", async function () {
        for (const part of [1, 0]) {
            if (!part) await dist("years");
            await cursor(part);
            const n = now(), apart = all().map(spot).filter((s) => !!s);
            assert.lengthOf(apart, cited().length, "all that are cited are drawn");
            assert.strictEqual(scene().spots.length, n.near.n + apart.length, "the cursor's number is of the others");
            const others = scene().spots.filter((s) => !apart.includes(s));
            assert.isAtMost(Math.max(...others.map(far)), 1.001, "the others inside");
            assert.isAbove(Math.min(...apart.map(far)), 1.02, "these outside");
            assert.strictEqual(word().toLowerCase(), "my papers, references not known");
            assert.strictEqual($$(".wv-conn-apart").length, 1, "one band");
            for (const s of apart) assert.isTrue(s.x - s.r >= 0 && s.y - s.r >= 0 && s.x + s.r <= n.map.box.clientWidth && s.y + s.r <= n.map.box.clientHeight, "inside the map");
            const tiles = $$(".wv-conn-show .wv-conn-here").map((el) => Number(plain(el.textContent).replace(/\D/g, "")));
            if (tiles.length) assert.strictEqual(tiles.reduce((a, b) => a + b, 0), scene().spots.length, "the tiles = the dots");
            const rows = $$(".wv-conn-side > .wv-conn-papers > .wv-conn-row:not([data-link])").map((r) => r.dataset.key);
            assert.deepEqual(rows.slice().sort(), Array.from(state().at.keys()).sort(), "the list = the map");
        }
        await shot("least");
        await cursor(1);
        await dist("ways");
        await shot("most");
    });
    it("the center is on the map once, and the papers that cite it are linked to it", async function () {
        const R = now().round, own = scene().spots.filter((s) => /^Norwood/.test(s.name || ""));
        assert.lengthOf(own, 0, "no dot is the center itself: " + own.map((s) => s.key + " " + s.name).join(", "));
        assert.notInclude($$(".wv-conn-side > .wv-conn-papers > .wv-conn-row").map((r) => plain(r.textContent)).join(" / "), "Drops that rest on a moving wall");
        assert.isAtLeast(Array.from({ length: READ }, (_x, i) => i).filter((i) => i % EACH % 3 === 0 && R.direct.get(R.find("i" + (BASE + i)))).length, 42, "3 groups of 14");
    });
    it("the center's own list is not known: the legend says how many it cites here and how many cite it, as many as the lines", async function () {
        await cursor(1);
        const here = now().shown.filter((i) => now().round.direct.get(i) & 1).length, said = plain($('.wv-conn-legend [data-row="lines"] .wv-conn-lines[data-kind="references"] > span').title);
        assert.isAbove(here, 5, "fixture: lines leave the center");
        assert.strictEqual(said, `Norwood 2010 cites ${here} here; its own reference list is not known`);
        const citing = now().shown.filter((i) => now().round.direct.get(i) & 2).length;
        assert.isAbove(citing, 5, "fixture: lines come to it");
        assert.strictEqual(plain($('.wv-conn-legend [data-row="lines"] .wv-conn-lines[data-kind="citing"] > span').title), `${citing} cite Norwood 2010`, "all of them are on the map");
    });
    it("the band: each dot wholly inside, no group's name on it", async function () {
        // Its two edges as they are drawn: "M x,y a X,Y ...", the inner one first.
        const S = scene(), half = Array.from($(".wv-conn-apart").getAttribute("d").matchAll(/M[^a]+a([\d.]+),([\d.]+)/g)).map((m) => [Number(m[1]), Number(m[2])]);
        assert.lengthOf(half, 2, "two edges");
        const out = (e, x, y) => Math.hypot((x - S.hub.x) / half[e][0], (y - S.hub.y) / half[e][1]) > 1, zone = (x, y) => (out(1, x, y) ? "outside" : out(0, x, y) ? "on it" : "inside");
        for (const s of all().map(spot)) for (let k = 0; k < 24; k++) assert.strictEqual(zone(s.x + (s.r + 0.65) * Math.cos(k * Math.PI / 12), s.y + (s.r + 0.65) * Math.sin(k * Math.PI / 12)), "on it", s.name + " is over an edge");
        const m = now().map.box.getBoundingClientRect(), words = $$(".wv-conn-word:not([data-apart])");
        assert.isAtLeast(words.length, 2, "fixture: names of groups");
        for (const el of words) {
            const b = el.getBoundingClientRect(), at = new Set();
            for (let u = 0; u <= 20; u++) for (let v = 0; v <= 6; v++) at.add(zone(b.left - m.left + b.width * u / 20, b.top - m.top + b.height * v / 6));
            assert.isTrue(at.size === 1 && !at.has("on it"), plain(el.textContent) + ": " + Array.from(at).join(", "));
        }
    });
    it("in the direction of the papers that cite them; a filter and the cursor move none", async function () {
        const mean = (l) => Math.atan2(l.reduce((a, s) => a + Math.sin(turn(s)), 0), l.reduce((a, s) => a + Math.cos(turn(s)), 0));
        for (const grp of [0, 1, 2]) {
            const own = mean(all().slice(grp * 8, grp * 8 + 8).map(spot)), off = [0, 1, 2].map((g) => Math.abs(Math.atan2(Math.sin(own - mean(Array.from({ length: EACH }, (_x, k) => spot(g * EACH + k)).filter((s) => !!s))), Math.cos(own - mean(Array.from({ length: EACH }, (_x, k) => spot(g * EACH + k)).filter((s) => !!s))))));
            assert.strictEqual(off.indexOf(Math.min(...off)), grp, "group " + grp + ": " + off.map((x) => x.toFixed(2)));
        }
        const at = () => all().map((k) => { const s = spot(k); return s && [Math.round(s.x), Math.round(s.y)]; }), all1 = now().shown.length;
        try {
            await dist("years");
            const before = at();
            assert.notInclude(before, undefined, "all of the band at the slider's end");
            await cursor(0);
            assert.isBelow(now().shown.length, all1);
            // Fewer: those that a paper still on the map cites, each at its place.
            const least = at(), on = all().map((k) => cited().includes(k));
            assert.isAbove(on.filter((x) => x).length, 0, "fixture: some are left");
            assert.deepEqual(least, before.map((p, i) => (on[i] ? p : undefined)));
            await cursor(1);
            assert.deepEqual(at(), before);
        }
        finally { await cursor(1); await dist("ways"); }
    });
    it("its words say why; one that the center cites has its place among the others", async function () {
        const s = spot(READ + 3), said = await tip(s), signs = Array.from(now().win.document.querySelectorAll(".wv-conn-box-row")).map((r) => r.dataset.sign);
        assert.isTrue(!signs.includes("near") && !signs.includes("works") && signs.includes("why"), "no closeness and no number of works, but why: " + signs);
        assert.match(plain($('.wv-conn-box-row[data-sign="why"]').textContent), /^Distance not known\. ./);
        assert.include(said, "Weavero has not read this paper’s references, so its distance is not known.");
        assert.notInclude(said, "Its own references are not known");
        await shot("hover");
        const linked = spot(LINKED);
        assert.isOk(linked, "drawn");
        assert.isAtMost(far(linked), 1.001);
        assert.strictEqual(linked.way, 1);
        assert.notInclude(await tip(linked), "its distance is not known");
        away();
    });
    it("a key with a quote and a backslash in it: the paper's words show, at the same place", function () {
        const map = now().map, s = spot(READ + 3), odd = 'references:a "quoted" \\ title', about = map.acts.about;
        const where = () => { const t = $(".wv-conn-tip"); return [t.hidden, t.textContent, t.style.left, t.style.top]; };
        map.show(s.key);
        const was = where();
        assert.isFalse(was[0]);
        map.show("");
        map.acts.about = (k, sel) => about(k === odd ? s.key : k, sel);
        state().at.set(odd, s);
        try {
            map.show(odd);
            assert.deepEqual(where(), was);
        } finally {
            map.show("");
            state().at.delete(odd);
            map.acts.about = about;
        }
    });
    it("a group's name pointed at lights its papers and does not move; a click keeps them lit and the list holds them alone, until its ×, Clear, its name again, Escape or a click elsewhere", async function () {
        const names = () => $$(".wv-conn-word[data-key^='grp:linked']"), box = (el) => { const b = el.getBoundingClientRect(); return [Math.round(b.left), Math.round(b.top), Math.round(b.width)]; };
        const rows = () => $$(".wv-conn-side > .wv-conn-papers > .wv-conn-row").map((r) => r.dataset.key).sort(), over = (el) => el.dispatchEvent(new (now().win.MouseEvent)("mousemove", { bubbles: true, clientX: el.getBoundingClientRect().left + 5, clientY: el.getBoundingClientRect().top + 8 }));
        assert.isAtLeast(names().length, 2, "fixture: names of groups");
        const el = names()[0], key = el.dataset.key, places = names().map(box), every = rows(), own = now().map.group(key).keys;
        assert.isAtLeast(own.length, 5);
        assert.isBelow(own.length, scene().spots.length, "fixture: not all of them");
        over(el);
        await until(() => state().lit === key, "lit");
        assert.deepEqual(Array.from(state().about.lit).sort(), own.slice().sort(), "its papers, no other");
        assert.deepEqual(names().map(box), places, "no name moved");
        assert.isOk($(".wv-conn-dots[data-pale]"), "the others step back");
        assert.match(plain($(".wv-conn-tip").textContent), new RegExp(`(^|\\D)${own.length} papers(, linked by citations to each other| on the map)`));
        assert.include(plain($(".wv-conn-tip").textContent), "Click: only these in the list");
        assert.deepEqual(rows(), every, "the list as it was");
        await shot("group-hover");
        away();
        await until(() => !state().lit, "no more lit");
        for (const end of ["cross", "clear", "again", "escape", "map"]) {
            press(names()[0]);
            await still("the group");
            assert.strictEqual(now().sel, key);
            assert.deepEqual(rows(), own.slice().sort(), "the list holds them alone");
            assert.strictEqual(plain($(".wv-conn-n").textContent), `${plain(names()[0].textContent)}: ${own.length} papers`);
            assert.deepEqual(names().map(box), places, "no name moved");
            assert.isNotOk($("#wv-refs-menu[state='open']"), "no card");
            assert.strictEqual(plain($(".wv-chosen-n").textContent), `${own.length} of ${now().round.base.order.length} papers`, "after the funnel, as of a filter");
            assert.deepEqual($$(".wv-conn-said .wv-chip-value").map((x) => plain(x.textContent)), [plain(names()[0].textContent)]);
            if (end === "cross") { await shot("group-click"); press($('.wv-conn-said [data-wv-said="group"] .wv-chip-remove')); }
            else if (end === "clear") press($(".wv-conn-said .wv-conn-clear"));
            else if (end === "again") press(names()[0]);
            else if (end === "escape") now().win.document.documentElement.dispatchEvent(new (now().win.KeyboardEvent)("keydown", { key: "Escape", bubbles: true, cancelable: true }));
            else now().map.box.dispatchEvent(new (now().win.MouseEvent)("click", { bubbles: true, cancelable: true, button: 0, clientX: now().map.box.getBoundingClientRect().right - 3, clientY: now().map.box.getBoundingClientRect().bottom - 3 }));
            await still("let go");
            assert.strictEqual(now().sel, "", end);
            assert.deepEqual(rows(), every, end + ": the whole list again");
            assert.isNotOk($(".wv-conn-said > *"), "nothing chosen, nothing said");
        }
        // The band's name too; and by the years the group is still the same.
        press(edge());
        await still();
        await unfold();
        assert.deepEqual(rows(), all().map((k) => "i" + (BASE + k)).sort());
        press(names()[0]);
        await still();
        await view("time");
        assert.strictEqual(now().sel, key);
        assert.deepEqual(rows(), own.slice().sort());
        press($('.wv-conn-said [data-wv-said="group"] .wv-chip-remove'));
        await view("matters");
    });
    // MJT 2026-12-27: "After focusing one topic, I cannot see the links when hovering"; "When a topic is selected, I would expect it to behave
    // like a filter, even on the links that appear when hovering, so that only the links inside that topic are shown."
    it("a topic chosen is a filter: a paper of it pointed at has its lines to the others of it and to the center, its words say what is outside; those outside are ground; Escape goes back step by step", async function () {
        const name = () => $$(".wv-conn-word[data-key^='grp:linked']")[0], rows = () => $$(".wv-conn-side > .wv-conn-papers > .wv-conn-row").map((r) => r.dataset.key).sort(), every = rows(), key = name().dataset.key, own = new Set(now().map.group(key).keys);
        const at = (type, s) => { const b = now().map.box.getBoundingClientRect(); now().map.box.dispatchEvent(new (now().win.MouseEvent)(type, { bubbles: true, cancelable: true, button: 0, detail: 1, clientX: b.left + s.x, clientY: b.top + s.y })); };
        const esc = () => now().win.document.documentElement.dispatchEvent(new (now().win.KeyboardEvent)("keydown", { key: "Escape", bubbles: true, cancelable: true }));
        const ends = (t) => [t.from, t.to], in_ = (t) => ends(t).every((k) => k === "hub" || own.has(k)), said = (l) => l.map((t) => [t.from, t.to, t.kind].join(" ")).sort(), ties = (k) => now().map.acts.about(k, false).ties;
        // One of the topic linked to some of it, and to papers outside.
        const p = Array.from(own).find((k) => ties(k).some((t) => t.own && in_(t)) && ties(k).some((t) => !in_(t)));
        assert.isOk(p, "fixture: linked inside and outside");
        const whole = ties(p), inside = whole.filter(in_), linked = (l) => new Set(l.filter((t) => t.own).flatMap(ends).filter((k) => k !== p)).size;
        const drawn = () => $$(".wv-conn-map [data-layer='lines'] > path").map((e) => [e.getAttribute("class"), e.dataset.kind, Object.keys(e.dataset).join(), e.getAttribute("d")].join("|"));
        press(name());
        await still("the topic");
        const rest = drawn(), { lines } = state();
        assert.isTrue(lines.every(in_), "at rest: no line to a paper outside");
        await shot("topic-rest");
        const words = await tip(state().at.get(p));
        assert.strictEqual(state().lit, p, "pointed at: lit");
        assert.deepEqual(said(state().about.ties), said(inside), "its lines inside the topic, and those to the center");
        assert.isOk($(".wv-conn-tie[data-own]"), "drawn");
        assert.isTrue(state().lines.every(in_), "no line to a paper outside, pale neither");
        assert.isTrue(Array.from(state().about.lit).every((k) => own.has(k)), "none outside is lit");
        assert.isTrue(state().names.every((k) => own.has(k)), "nor named");
        assert.include(words, `${linked(inside)} of its ${linked(whole)} links on the map ${linked(inside) === 1 ? "is" : "are"} in “${plain(name().textContent)}”`);
        // In the box too: a row under those of its links, before its size.
        const box = $$(".wv-conn-box-row").map((r) => [r.dataset.sign, plain(r.children[1].textContent)]), nth = box.findIndex((r) => r[1].includes("links on the map"));
        assert.strictEqual(box[nth][1], words.split("\n").find((l) => l.includes("links on the map")));
        assert.strictEqual(box[nth][0], "", "no sign of its own");
        assert.strictEqual(box[nth - 1][0], "through", JSON.stringify(box));
        assert.isTrue(box.slice(nth + 1).every((r) => !["references", "citing", "through"].includes(r[0])), JSON.stringify(box));
        assert.isTrue(name().hasAttribute("data-on") && $$(".wv-conn-word[data-key]").every((e) => e === name() || e.hasAttribute("data-pale")), "the topic's name stays the chosen one, the others step back");
        await shot("topic-point");
        away();
        await until(() => state().lit === key, "the topic again");
        assert.deepEqual(drawn(), rest, "as it was");
        await shot("topic-after");
        // A paper outside is ground: no words, no choice.
        const far_ = scene().spots.find((s) => !own.has(s.key) && Array.from(own).every((k) => Math.hypot(state().at.get(k).x - s.x, state().at.get(k).y - s.y) > 30) && Math.hypot(scene().hub.x - s.x, scene().hub.y - s.y) > 60);
        assert.isOk(far_, "fixture: one outside, away from the others");
        at("mousemove", far_);
        await wvT.sleep(250);   // fixed-wait: that nothing comes.
        assert.strictEqual(state().lit, key);
        assert.isTrue($(".wv-conn-tip").hidden, "no words");
        // The legend counts the lines there are.
        const citing = Array.from(own).filter((k) => now().round.direct.get(now().round.find(k)) & 2).length;
        assert.include(plain($('.wv-conn-legend [data-row="lines"] .wv-conn-lines[data-kind="citing"] > span').title), `(${citing} here)`);
        // Chosen: the same lines, then back to the topic, then to the whole map.
        for (const how of ["key", "press"]) {
            const back = () => { if (how === "key") esc(); else { at("mousedown", far_); at("click", far_); } };
            at("mousedown", state().at.get(p));
            at("click", state().at.get(p));
            assert.strictEqual(now().sel, p, how);
            assert.deepEqual(said(state().about.ties), said(inside), how + ": the same lines stay");
            back();
            await still();
            assert.strictEqual(now().sel, key, how + ": back at the topic");
            assert.deepEqual(rows(), Array.from(own).sort());
            back();
            await still();
            assert.strictEqual(now().sel, "", how + ": the whole map");
            assert.deepEqual(rows(), every);
            press(name());
            await still();
        }
        // The topic's × takes the filter away, as Clear does: the paper selected stays, with all its lines.
        at("mousedown", state().at.get(p));
        at("click", state().at.get(p));
        press($('.wv-conn-said [data-wv-said="group"] .wv-chip-remove'));
        await still();
        assert.strictEqual(now().sel, p, "still selected");
        assert.isNotOk($(".wv-conn-said > *"));
        assert.deepEqual(said(state().about.ties), said(whole), "its lines to papers outside too");
        esc();
        await still();
        assert.strictEqual(now().sel, "");
        press(name());
        await still();
        // From the lists of a card, a paper outside: the topic goes, its lines are all there.
        at("click", state().at.get(p));
        wv._wvConnSelect(far_.key);
        await still();
        assert.strictEqual(now().sel, far_.key);
        assert.deepEqual(said(state().about.ties), said(ties(far_.key)));
        assert.isTrue(state().about.ties.length > 0 && !state().about.ties.every(in_), "whole");
        esc();
        await still();
        assert.strictEqual(now().sel, "");
        // Of a topic whose papers have no link to each other: that is said.
        press(edge());
        await still();
        assert.match(await tip(spot(READ + 3)), /None of its \d+ links on the map is in “References not known”/);
        assert.isTrue($$(".wv-conn-box-row").some((r) => /^none of its \d+ links on the map is in “References not known”/.test(plain(r.children[1].textContent))), "a row of the box");
        assert.lengthOf(state().about.ties, 0);
        away();
        await until(() => state().lit === "grp:apart", "the band");
        esc();
        await still();
        assert.strictEqual(now().sel, "");
    });
    it("by the years: no paper's name on the name of their row, however wide the map", async function () {
        const w = now().win, box = (el) => el.getBoundingClientRect(), hits = [], seen = [];
        await view("time");
        try {
            for (const [W, H] of [[1300, 860], [620, 760], [480, 760]]) {
                w.resizeTo(W, H);
                await wvT.sleep(700);   // fixed-wait: the window's new size.
                await still();
                await until(() => !now().map.moving && state().names.length > 0, "names written at " + W);
                const row = box($('.wv-conn-word[data-apart="lane"]')), lane = box($(".wv-conn-apart")), names = $$("text.wv-conn-name").map((el) => ({ text: el.textContent, b: box(el) }));
                assert.isAbove(row.width, 60, "fixture: the row says its name");
                seen.push(...names.filter((n) => n.b.top < lane.bottom && n.b.bottom > lane.top));
                hits.push(...names.filter((n) => n.b.left < row.right && n.b.right > row.left && n.b.top < row.bottom && n.b.bottom > row.top).map((n) => `${W}: ${n.text}`));
            }
            assert.isAbove(seen.length, 0, "fixture: papers of the row have names in it");
            assert.deepEqual(hits, []);
        }
        finally {
            w.resizeTo(1300, 860);
            await wvT.sleep(500);   // fixed-wait: the size before.
            await still();
            await view("matters");
        }
    });
    it("by the years: a band of their own above the others, at their year; none in What I Am Missing", async function () {
        await view("time");
        const apart = all().map(spot), low = Math.max(...apart.map((s) => s.y + s.r));
        assert.isTrue(apart.every((s) => !!s));
        assert.isBelow(low, Math.min(...scene().spots.filter((s) => !apart.includes(s)).map((s) => s.y - s.r)) + 0.01, "above the others");
        assert.strictEqual(word(), "References not known");
        const lane = $(".wv-conn-apart").getBBox();
        for (const s of apart) assert.isTrue(s.y - s.r - 0.65 >= lane.y && s.y + s.r + 0.65 <= lane.y + lane.height, "wholly inside the lane");
        const ys = apart.map((s) => s.y);
        assert.closeTo((Math.min(...ys) + Math.max(...ys)) / 2, lane.y + lane.height / 2, 0.6, "in its middle");
        const l = all().map((k) => [paper(k).year, spot(k).x]).sort((a, b) => a[0] - b[0]);
        assert.isBelow(l[0][1], l[l.length - 1][1], "the older to the left");
        const said = await tip(apart[2]);
        assert.include(said, "Weavero has not read this paper’s references.");
        assert.notInclude(said, "distance");
        away();
        await shot("years");
        await view("missing");
        assert.strictEqual(word(), "");
        assert.isTrue(all().every((k) => !spot(k)));
        await view("matters");
        assert.isTrue(all().every((k) => !!spot(k)));
        // Made ready from the view without a band, the others keep their room for it: the places a press alone finds.
        const at = () => { const L = now().placed.L; return [L.X, L.Y, Array.from(L.x), Array.from(L.y)]; }, places = now().places, alone = new Map();
        for (const v of ["time", "worked", "matters"]) { places.clear(); await view(v); alone.set(v, at()); }
        places.clear();
        await view("missing");
        await until(() => !places.readies && !now().busy, "the others made ready");
        const steps = places.steps;
        let n = 0;
        places.steps = function (...x) { n++; return steps.apply(this, x); };
        try { for (const v of ["time", "worked", "matters"]) { await view(v); assert.deepEqual(at(), alone.get(v), v); } }
        finally { delete places.steps; }
        assert.strictEqual(n, 0, "they were ready");
    });
    it("the legend at every size of the window, in every view: whole, as high; the map has the height left, its band and its dots not cut", async function () {
        const w = now().win, was = [w.outerWidth, w.outerHeight], mid = (el) => { const b = el.getBoundingClientRect(); return (b.top + b.bottom) / 2; };
        /** Each name stands level with the first of what its line says, whatever place the line keeps free for another view. */
        const level = (what) => { for (const b of $$(".wv-conn-legend > b")) { const says = b.nextElementSibling.firstElementChild; assert.closeTo(mid(says), mid(b), 1.5, `${what}: ${b.textContent}, level with "${says.textContent}"`); } };
        Zotero.Prefs.set(FOLD, "open");
        try { for (const size of [[1914, 1041], [1300, 860], [1000, 620], [900, 560], [820, 480], [760, 900]]) {
            w.resizeTo(...size);
            await wvT.sleep(700);   // fixed-wait: the window's new size.
            await still();
            const highs = [];
            for (const v of ["time", "missing", "worked", "matters"]) {
                await view(v);
                const m = now().map.box.getBoundingClientRect(), g = $(".wv-conn-legend").getBoundingClientRect(), what = `${size.join(" x ")}, ${v}, map ${[m.width, m.height].map(Math.round).join(" x ")}`;
                highs.push(Math.round(g.height));
                if (!m.height) continue;
                assert.isAtMost(m.bottom, g.top + 0.5, what + ": the map ends where the legend begins");
                assert.isAtMost(g.bottom, w.innerHeight + 0.5, what + ": all of the legend in the window");
                for (const s of scene().spots) assert.isTrue(s.x - s.r >= -0.5 && s.y - s.r >= -0.5 && s.x + s.r <= m.width + 0.5 && s.y + s.r <= m.height + 0.5, `${what}: cut, ${s.name || s.key} at ${[s.x, s.y, s.r].map((v) => v.toFixed(1))}`);
                const band = $(".wv-conn-apart");
                if (band) { const b = band.getBBox(); assert.isTrue(b.x >= -0.5 && b.y >= -0.5 && b.x + b.width <= m.width + 0.5 && b.y + b.height <= m.height + 0.5, what + ": the band is cut, " + [b.x, b.y, b.width, b.height].map(Math.round)); }
                for (const x of $$(".wv-conn-legend > b, .wv-conn-legend-of > span, .wv-conn-only, .wv-conn-lines > span")) assert.isAtMost(x.scrollWidth, x.clientWidth + 1, what + ": not cut: " + x.textContent);
                const rows = $$(".wv-conn-legend > .wv-conn-legend-of").map((x) => x.getBoundingClientRect());
                rows.forEach((r, n) => { if (n) assert.isAtLeast(r.top, rows[n - 1].bottom - 0.5, what + ": one line under the other"); });
                level(what);
                if (size[0] === 1300) await shot("level-" + v);
            }
            assert.lengthOf(new Set(highs), 1, size.join(" x ") + ": as high in every view: " + highs);
            await shot("legend-" + size[0]);
        } }
        // Whatever failed, the next case finds the window as it was and the legend as nobody left it.
        finally {
            w.resizeTo(...was);
            await wvT.sleep(700);   // fixed-wait: as above.
            await still();
            Zotero.Prefs.clear(FOLD);
        }
        // Zoomed: the circles of Size grow with the map's, over its foot; the map stands.
        const high = now().map.box.clientHeight;
        for (let k = 0; k < 3; k++) { press($('.wv-conn-zoom > [data-act="in"]')); await still(); assert.strictEqual(now().map.box.clientHeight, high, "zoomed"); level("zoomed"); }
        await shot("zoomed");
        // No name and no group's words under the legend, wherever the map is moved to: a name was cut there (2026-12-27).
        const map = now().map, foot = () => $(".wv-conn-legend").getBoundingClientRect().top;
        assert.isAbove(map.box.getBoundingClientRect().bottom - foot(), 4, "the legend lies over the map's foot");
        // 2.5 px, and the letters stay clear. The map gives a name 3 px under its line of writing, and that ends at the legend's top, or 0.5 px
        // under it (whole pixels). What is measured here goes 4.7 px under that line: the font's depth, 3.2 px at 11 px (Noto Sans), and half of the
        // 3 px outline. So 1.7 px too many, 2.3 at most; "g" itself goes 2.6 px under the line, less than the 3 it is given.
        let read = 0;
        for (let k = 0; k < 12; k++) {
            for (const el of $$(".wv-conn-map svg .wv-conn-name, .wv-conn-word")) { read++; assert.isAtMost(el.getBoundingClientRect().bottom, foot() + 2.5, `moved ${k} times: "${el.textContent}" is not under the legend`); }
            map.box.dispatchEvent(new (now().win.KeyboardEvent)("keydown", { key: "ArrowDown", bubbles: true, cancelable: true }));
            await until(() => !map.moving, "moved");
            await still();
        }
        assert.isAbove(read, 60, "names were read");
        press($('.wv-conn-zoom > [data-act="fit"]'));
        await still();
    });
    it("a narrow window: the band still there, the legend folded", async function () {
        now().win.resizeTo(620, 760);
        await wvT.sleep(700);   // fixed-wait: the window's new size.
        await still();
        assert.strictEqual($('.wv-conn-legend [data-menu="legend"]').getAttribute("aria-expanded"), "false", "folded");
        if (now().map.box.clientHeight) { assert.isOk($(".wv-conn-apart")); assert.isTrue(all().every((k) => !!spot(k))); }
        await shot("narrow");
    });
    it("its list read, a paper takes its place among the others", async function () {
        await put(ATT + 6000, BASE + READ + 1, [entry(1), entry(4), entry(9), entry(12)]);
        await open();
        await cursor(1);
        const s = spot(READ + 1);
        assert.isOk(s);
        assert.isAtMost(far(s), 1.001);
        assert.isAbove(far(spot(READ + 2)), 1.02, "the next one still outside");
    });
    it("more than there is room for: its tooltip says how many are drawn, of how many", async function () {
        for (let a = 0; a < MORE; a++) known(LINKED + 1 + a);
        for (let i = 0; i < READ; i++) await put(ATT + i, BASE + i, cites(i, true));
        await open();
        const n = scene().spots.length - now().near.n, total = now().round.apart.size;
        assert.strictEqual(n, 120);
        assert.isAbove(total, 200);
        assert.strictEqual(word().toLowerCase(), "my papers, references not known");
        // Pointed at: how many there are once, and how many of them are drawn since not all are.
        const says = plain(edge().title).split("\n");
        assert.strictEqual(says[0], `My papers, references not known: ${total}, 120 of them on the map`);
        assert.strictEqual(says.join(" ").split(String(total)).length, 2, "of how many, once: " + says.join(" / "));
        assert.isTrue(says.some((s) => s.startsWith("Papers of your libraries whose references Weavero has not read, and that have no direct link to the center.")), says.join(" / "));
        await shot("many");
        // How many of them the map can show with so many of the others on it: never fewer with more, all that are cited with all; and what finding that takes.
        const R = now().round, clock = () => now().win.performance.now(), took = [];
        let comes = [];
        for (let k = 0; k < 5; k++) { R.comes = null; const t0 = clock(); comes = Array.from(R.band.values()); took.push(Math.round((clock() - t0) * 100) / 100); }
        const on = R.order.length, at = [10, 30, 60, 100, on].map((m) => [m, comes.filter((c) => c <= m).length]);
        at.forEach(([, c], k) => { if (k) assert.isAtLeast(c, at[k - 1][1], JSON.stringify(at)); });
        assert.strictEqual(at[at.length - 1][1], comes.length, "with all of them, each that one of them cites");
        assert.isAtMost(comes.length, total);
        const dir = Services.env.get("WV_TEST_OUT");
        if (dir) await IOUtils.writeJSON(PathUtils.join(dir, "connections", `apart-band-z${String(Services.appinfo.version).split(".")[0]}.json`), { total, others: on, at, took });
    });
});
