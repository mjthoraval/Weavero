/* global describe, it, before, after, assert, Zotero, Services, PathUtils, IOUtils, wvT */

// Zooming the Connections window's map and moving it (src/modules/connections-zoom.ts; MJT 2026-12-26, "Why I cannot zoom in?" "And move
// around?"). The numbers have their own unit test (test/unit/conn-zoom.unit.ts); here: the gestures, what is drawn, what keeps the view.
//
// The library is that of connections-apart.spec.js, all invented; its papers with a list are items, for a paper known to the index alone has
// no name to write. No request leaves.
// With WV_TEST_OUT: pictures in <WV_TEST_OUT>/connections/zoom-<state>-<light|dark>-z<major>.png.

describe("Weavero — the Connections window, zoomed and moved", function () {
    this.timeout(240000);
    const DARK = "ui.systemUsesDarkTheme", AUTO = "weavero.citedByOnlineAuto", auto = Zotero.Prefs.get(AUTO), BASE = 1640000000, ATT = 1740000000, EACH = 40, READ = 3 * EACH, APART = 24, LINKED = READ + APART, MORE = 200, was = {}, written = [], items = [], held = [];
    const NAMES = ["Aldermoor", "Brissac", "Dunmore", "Eskelund", "Gildenhart", "Hollis", "Iverley", "Jorvik", "Lindqvist", "Okafor", "Quennell", "Sandoval", "Tamsin", "Ulverton", "Wendt", "Yarrow"];
    const WHAT = ["Falling drops", "Foam edges", "Slow jets"], HOW = ["on a curved wall", "at small speed", "with surfactant", "near rupture", "over a heated surface", "in a narrow gap", "without gravity", "under an electric field"];
    let wv, L, win, hub, fan, lib, rix, ix, ids = 0;

    const until = (f, what, ms = 30000) => wvT.waitFor(() => { try { return f() || null; } catch (e) { return null; } }, ms, 20).then((r) => { assert.isOk(r, what); return r; });
    const now = () => wv._wvConnNow(), $ = (sel) => now().win.document.querySelector(sel), $$ = (sel) => Array.from(now().win.document.querySelectorAll(sel)), plain = (t) => t.replace(/[\u2066-\u2069]/g, "");
    // The dots glide to other places for a moment: read on the way, nobody has moved yet.
    const still = (what = "at rest") => until(() => { const n = now(), box = n && n.map && n.map.box; return box && !n.busy && !n.map.moving && n.map.state.scene && box.querySelector("svg").getAttribute("viewBox") === `0 0 ${box.clientWidth} ${box.clientHeight}`; }, what, 60000);
    const press = (el) => el.dispatchEvent(new (now().win.MouseEvent)("click", { bubbles: true, cancelable: true, button: 0 }));
    const state = () => now().map.state, scene = () => state().scene;
    const cursor = async (part) => { const c = $(".wv-conn-near > input"); if (!c) return; c.value = Number(c.min) + (Number(c.max) - Number(c.min)) * part; c.dispatchEvent(new (now().win.Event)("input", { bubbles: true })); await still("the cursor"); };
    const view = async (v) => { press($(`.wv-conn-views [data-view="${v}"]`)); await still(v); };

    const paper = (i) => ({ who: NAMES[(i * 7) % 16], year: 1975 + (i * 11) % 48, title: `${WHAT[i < READ ? Math.floor(i / EACH) : i % 3]} ${HOW[i % 8]} in case ${i + 1}` });
    const entry = (i) => { const p = paper(i); return `[1] A. ${p.who}, ${p.title}. J. Test Mech. ${i % 900}, ${i % 300} (${p.year}). doi:10.5555/wv-zoom-${i}`; };
    const idOf = (i) => (items[i] ? items[i].id : BASE + i);
    const known = (i) => { const p = paper(i); L.wvRefIndexPut(rix, { id: idOf(i), lib, title: p.title, date: String(p.year), first: p.who, DOI: "10.5555/wv-zoom-" + i, pdf: i < READ || i === READ }); };
    async function put(att, id, entries) {
        const rec = { s: "ft:1:" + (++ids), src: "ft", p: id, l: lib, g: 1, c: [] };
        L.wvCbPut(ix, att, rec);
        written.push(att);
        await wv._wvCbEntWrite(att, rec, entries, async () => {});
    }
    /** The same work printed with no author that is sure (src/lib/ref-shown.ts). */
    const bare = (i) => `[1] See the drops of 1905 and the films of 1921, part ${i} of the Invented Group. doi:10.5555/wv-zoom-${i}`;
    /** What paper `i` of a group cites: seven of its group, HUB for one in three, papers without a list; `more`: 200 of those besides. */
    const cites = (i, more) => {
        const grp = Math.floor(i / EACH), k = i % EACH, out = Array.from({ length: 7 }, (_x, j) => grp * EACH + (k + 1 + j * j) % EACH).filter((x) => x !== i).map(entry);
        for (let a = 0; a < 8; a++) if ((k + a) % 11 < 3) out.push(entry(READ + grp * 8 + a));
        if (grp === 0 && k < 5) out.push(entry(LINKED));
        if (k % 3 === 0) out.push(`[1] A. Norwood, Drops that rest on a moving wall. J. Test Mech. 12, 34 (2010). doi:10.5555/wv-zoom-hub`);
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
            await IOUtils.write(PathUtils.join(dir, `zoom-${name}-${dark ? "dark" : "light"}-z${String(Services.appinfo.version).split(".")[0]}.png`), new Uint8Array(await blob.arrayBuffer()));
        }
        Services.prefs.clearUserPref(DARK);
        await wvT.sleep(200);   // fixed-wait: the theme back.
    }
    const tell = async (line) => { const out = Services.env.get("WV_TEST_OUT"); if (!out) return; await IOUtils.makeDirectory(out, { createAncestors: true }); await IOUtils.writeUTF8(PathUtils.join(out, "zoom.txt"), line + "\n", { mode: "appendOrCreate" }); };
    async function open(on = hub) {
        if (now()) { now().win.close(); await until(() => !now(), "closed"); }
        wv._wvCbWorksCache = null;
        wv._wvConnForget();
        wv._wvConnOpen(win, on);
        await until(() => now() && now().round && now().round.whole && scene() && scene().spots.length, "the map", 60000);
        now().win.resizeTo(1300, 860);
        await wvT.sleep(500);   // fixed-wait: the window's new size.
        await still();
    }

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        L = wvT.lib();
        for (const m of ["_wvConnOpen", "_wvConnNow", "_wvConnForget", "_wvCbEntWrite", "_wvCbFlush", "_wvCbPass", "_wvPeopleGet"]) wvT.method(m);
        win = Zotero.getMainWindow();
        try { L.wvClearTimeout(wv._wvCbPassT); wv._wvCbPassT = null; } catch (e) {}
        Zotero.Prefs.set(AUTO, false);
        wv._wvPeopleGet = async () => ({ meta: { count: 0, next_cursor: null }, results: [] });
        lib = Zotero.Libraries.userLibraryID;
        hub = new Zotero.Item("journalArticle");
        hub.libraryID = lib;
        for (const [f, v] of [["title", "Drops that rest on a moving wall"], ["date", "2010"], ["DOI", "10.5555/wv-zoom-hub"]]) hub.setField(f, v);
        hub.setCreators([{ creatorType: "author", lastName: "Norwood", firstName: "A." }]);
        await hub.saveTx({ skipSelect: true });
        fan = new Zotero.Item("journalArticle");
        fan.libraryID = lib;
        for (const [f, v] of [["title", "A review of drops laid side by side"], ["date", "2024"], ["DOI", "10.5555/wv-zoom-fan"]]) fan.setField(f, v);
        fan.setCreators([{ creatorType: "author", lastName: "Ferrand", firstName: "A." }]);
        await fan.saveTx({ skipSelect: true });
        await Zotero.DB.executeTransaction(async () => {
            for (let i = 0; i < READ; i++) {
                const p = paper(i), it = new Zotero.Item("journalArticle");
                it.libraryID = lib;
                it.setField("title", p.title);
                it.setField("date", String(p.year));
                it.setCreators([{ creatorType: "author", lastName: p.who, firstName: "A." }]);
                await it.save({ skipSelect: true });
                items.push(it);
            }
        });
        await wv._wvRefsIndexEnsure();
        await wv._wvCbFlush();
        await wvT.waitFor(() => !wv._wvCbRunning, 120000, 50);
        // What an earlier spec erased leaves the index before it is set aside: spent on this spec's own, it would stay in it for good.
        await wv._wvRefsFlush();
        Object.assign(was, { ix: wv._wvCbIx, rix: wv._wvRefsIx });
        wv._wvCbFlush = async () => {};
        // The pass over the citing PDFs, due a minute or so after these papers were added, would take away the PDFs made up here; and its
        // end has the map drawn again, which places every group's words anew: in the middle of a drag, three more had jumped (2026-12-31).
        // Kept for after this file.
        wv._wvCbPass = async (...a) => { held.push(a); };
        rix = L.wvRefIndexNew();
        ix = L.wvCbIndexNew();
        for (let i = 0; i <= LINKED; i++) known(i);
        L.wvRefIndexPut(rix, { id: hub.id, lib, title: hub.getField("title"), date: "2010", first: "Norwood", DOI: "10.5555/wv-zoom-hub" });
        for (let i = 0; i < READ; i++) await put(ATT + i, idOf(i), cites(i, false));
        await put(ATT + 5000, hub.id, [...Array.from({ length: 18 }, (_x, k) => entry(k * 7 % READ)), entry(LINKED)]);
        // Its list: 130 works in no library, that nothing else cites, and a few of the papers.
        L.wvRefIndexPut(rix, { id: fan.id, lib, title: fan.getField("title"), date: "2024", first: "Ferrand", DOI: "10.5555/wv-zoom-fan" });
        await put(ATT + 5001, fan.id, [...Array.from({ length: 130 }, (_x, k) => entry(LINKED + 1 + k)), ...Array.from({ length: 12 }, (_x, k) => entry(k * 11 % READ))]);
        wv._wvCbIx = ix;
        wv._wvRefsIx = rix;
        await open();
    });
    after(async function () {
        try { Services.prefs.clearUserPref(DARK); } catch (e) {}
        try { if (now()) now().win.close(); } catch (e) {}
        Zotero.Prefs.set(AUTO, auto);
        Zotero.Prefs.clear("weavero.connectionsView");
        for (const k of ["_wvCbFlush", "_wvCbPass", "_wvPeopleGet"]) delete wv[k];
        if (Object.hasOwn(was, "ix")) { wv._wvCbIx = was.ix; wv._wvRefsIx = was.rix; }
        wv._wvCbWorksCache = null;
        wv._wvConnForget();
        for (const a of written) wv._wvCbEntRemove(a);
        for (const it of [hub, fan]) if (it) await wvT.erase(it);
        if (items.length) await Zotero.Items.erase(items.map((it) => it.id));
        for (const a of held.splice(0)) await wv._wvCbPass(...a);
    });


    const mapBox = () => now().map.box, view1 = () => now().map.zoom.view, edge = () => mapBox().getBoundingClientRect(), heart = () => scene().hub;
    const mouse = (type, x, y, more = {}, to = mapBox()) => to.dispatchEvent(new (now().win.MouseEvent)(type, { bubbles: true, cancelable: true, button: 0, clientX: edge().left + x, clientY: edge().top + y, ...more }));
    const wheel = (x, y, more) => { const e = new (now().win.WheelEvent)("wheel", { bubbles: true, cancelable: true, clientX: edge().left + x, clientY: edge().top + y, deltaMode: 0, ...more }); mapBox().dispatchEvent(e); return e; };
    const key = (to, k, more = {}) => { const e = new (now().win.KeyboardEvent)("keydown", { key: k, bubbles: true, cancelable: true, ...more }); to.dispatchEvent(e); return e; };
    const accel = Zotero.isMac ? { metaKey: true } : { ctrlKey: true }, btn = (act) => $(`.wv-conn-zoom > [data-act="${act}"]`);
    const fit = async () => { key(now().win.document.documentElement, "0", accel); await still("whole"); assert.strictEqual(view1().zoom, 1); };
    const places = () => Array.from(state().at, ([k, s]) => [k, Math.round(s.x), Math.round(s.y)]), near = (a, b, by, what) => assert.isAtMost(Math.hypot(a.x - b.x, a.y - b.y), by, what);
    /** A dot of a group, away from the middle, whose neighbors are there. */
    const some = () => scene().spots.filter((s) => !s.way && Math.hypot(s.x - heart().x, s.y - heart().y) > 120)[3];
    /** The papers that have a place of their own: those apart stand at the map's edge, near whoever cites them. */
    const placed = () => { const own = new Set(((scene().apart || {}).own || []).map((i) => scene().spots[i].key)); return new Map(places().filter(([k]) => !own.has(k)).map(([k, x, y]) => [k, [x, y]])); };
    /** Every paper drawn now and in `was` stands where it was. Only the map's own limits may move them, all by one shift, and then the map goes
     *  no further back that way: an arrow key does nothing. Gives the shift. */
    const stand = async (was, what) => {
        const both = Array.from(placed()).filter(([k]) => was.has(k)), by = both.map(([k, p]) => [p[0] - was.get(k)[0], p[1] - was.get(k)[1]]);
        assert.isAtLeast(both.length, 5, "fixture: papers in both, " + what);
        const d = [0, 1].map((j) => by.map((v) => v[j]).sort((a, b) => a - b)[by.length >> 1]);
        both.forEach(([k], i) => near({ x: by[i][0], y: by[i][1] }, { x: d[0], y: d[1] }, 3, `${what}: ${k} moved by ${by[i]}, the others by ${d}`));
        for (const [j, less, more] of [[0, "ArrowRight", "ArrowLeft"], [1, "ArrowDown", "ArrowUp"]]) if (Math.abs(d[j]) > 3) {
            const v = { ...view1() };
            key(mapBox(), d[j] > 0 ? less : more);
            await still();
            assert.deepEqual({ ...view1() }, v, `${what}: moved by ${d} (zoom ${v.zoom}), and the map could have stayed`);
        }
        return d;
    };
    /** The whole map, then `zoom` times as large around a point of the window. */
    const zoomTo = async (zoom, x, y) => {
        await fit();
        for (let left = Math.log2(zoom); left > 1e-6; left -= 0.5) wheel(x, y, { deltaY: -400 * Math.min(0.5, left) });
        await still();
        assert.closeTo(view1().zoom, zoom, 0.01, "fixture: zoomed");
    };
    /** How much closer to the center the papers are drawn, the whole map in sight: from `was` to now. */
    const closer = (was) => { const l = Array.from(placed()).filter(([k]) => was.has(k)), far = (p) => Math.hypot(p[0] - heart().x, p[1] - heart().y), sum = (f) => l.reduce((n, [k, p]) => n + f(k, p), 0); return sum((_k, p) => far(p)) / sum((k) => far(was.get(k))); };

    it("the wheel zooms around the pointer, one drawing a frame; names go on, over nothing", async function () {
        await cursor(1);
        await fit();
        const s = { ...some() }, before = places(), map = now().map, paint = map.paint;
        // With a paper pointed at, too: its words go in that same drawing. Only the zoom's own drawings count: names may still go out from
        // under the legend once it stands, and a real pointer at rest over the map lights what came under it.
        mouse("mousemove", s.x, s.y);
        await until(() => state().lit === s.key, "fixture: a paper pointed at");
        const acts = map.zoom.acts, drawn = acts.drawn;
        let n = 0, frames = 0, inside = false;
        map.paint = function () { if (inside) n++; return paint.call(this); };
        acts.drawn = () => { frames++; inside = true; try { drawn(); } finally { inside = false; } };
        try {
            for (let i = 0; i < 4; i++) assert.isTrue(wheel(s.x, s.y, { deltaY: -100 }).defaultPrevented);
            assert.strictEqual(frames, 0, "nothing is drawn in the event");
            await still();
        }
        finally { delete map.paint; acts.drawn = drawn; }
        assert.deepEqual([frames, n], [1, 1], "four notches: one frame, one drawing");
        assert.closeTo(view1().zoom, 2, 0.01, "four notches: twice as large");
        // The pointer is on whole pixels: up to 1 px off each way, which twice as large is 1.41 px of the map.
        near(state().at.get(s.key), s, 1.5, "what is under the pointer stays there");
        assert.closeTo(state().at.get(s.key).r / s.r, Math.cbrt(2), 0.02, "the dots grow less than the distances");
        const now_ = places();
        assert.lengthOf(now_, before.length, "the same papers");
        assert.isTrue(mapBox().hasAttribute("data-zoomed"));
        const texts = $$(".wv-conn-map svg .wv-conn-name:not([data-hub])");
        assert.isAtLeast(texts.length, 3, "names");
        // Its letters: the line of the map's color around them, 2.5 px, may lie over the side (macOS, whose letters are a little wider than measured, 2026-12-28).
        for (const t of texts) {
            const b = t.getBoundingClientRect(), e = edge(), rim = (b.width - t.getBBox().width) / 2, room = [b.left - e.left, e.right - b.right, b.top - e.top, e.bottom - b.bottom].map((x) => x + rim);
            assert.isAtLeast(Math.min(...room), -1, `a name in sight: ${t.textContent}, px to the left, right, top and bottom: ${room.map((x) => x.toFixed(1))}, map ${e.width} x ${e.height}`);
        }
        await shot("in");
        // Two fingers on a trackpad: a wheel with Ctrl, in px.
        wheel(s.x, s.y, { deltaY: 100 * Math.log(2), ctrlKey: true });
        await still();
        assert.closeTo(view1().zoom, 2 / 1.5, 0.01, "at most 1.5 times in one event");
        wheel(s.x, s.y, { deltaY: 5000 });
        wheel(s.x, s.y, { deltaY: 5000 });
        await still();
        assert.deepEqual(places(), before, "never smaller than the whole map, which is where it was");
        assert.isFalse(mapBox().hasAttribute("data-zoomed"));
    });
    it("a drag moves it and is no click; a press that does not move is one", async function () {
        const pull = async (dx, dy) => { const s = { x: 40, y: 40 }; mouse("mousedown", s.x, s.y, { buttons: 1 }); for (const k of [0.5, 1]) mouse("mousemove", s.x + dx * k, s.y + dy * k, { buttons: 1 }); const held = mapBox().hasAttribute("data-dragged"); mouse("mouseup", s.x + dx, s.y + dy); mouse("click", s.x + dx, s.y + dy, { detail: 1 }); await still(); return held; };
        await fit();
        press(btn("in")); press(btn("in"));
        await still();
        const zoom = view1().zoom, h = { ...heart() }, one = some();
        assert.closeTo(zoom, 2.25, 0.01, "a press: 1.5 times");
        // The end of the drag is over a dot: it is not taken for a click on it.
        mouse("mousedown", one.x - 50, one.y - 20, { buttons: 1 });
        mouse("mousemove", one.x - 20, one.y - 10, { buttons: 1 });
        await still();
        const there = state().at.get(one.key);
        mouse("mouseup", there.x, there.y);
        mouse("click", there.x, there.y, { detail: 1 });
        await still();
        assert.strictEqual(now().sel, "", "no paper selected by a drag");
        near(heart(), { x: h.x + 30, y: h.y + 10 }, 1, "as far as the pointer went");
        assert.isTrue(await pull(20, 5), "a hand that holds it");
        assert.isFalse(mapBox().hasAttribute("data-dragged"));
        const s = state().at.get(one.key);
        mouse("mousedown", s.x, s.y, { buttons: 1 });
        mouse("mouseup", s.x, s.y);
        mouse("click", s.x, s.y, { detail: 1 });
        await still();
        assert.strictEqual(now().sel, one.key, "a click still selects");
        assert.strictEqual(view1().zoom, zoom, "and keeps the view");
        await shot("selected");
        // The click opened its card, which has the keys while it is up; a made-up Escape closes no menu.
        const card = await until(() => { const p = $("#wv-refs-menu"); return p && p.state === "open" && p; }, "its card");
        card.hidePopup();
        await until(() => card.state === "closed", "the card closed");
        key(now().win.document.documentElement, "Escape");
        await still();
        assert.strictEqual(view1().zoom, zoom);
    });
    it("by the keyboard: Ctrl or Cmd with + - 0, the arrow keys while the map has the focus; the buttons say where it ends", async function () {
        await fit();
        assert.isTrue(btn("out").disabled);
        assert.isTrue(btn("fit").disabled);
        assert.lengthOf($$(".wv-conn-zoom"), 1, "one place for them");
        assert.isOk($(".wv-conn-bar > .wv-conn-near + .wv-conn-zoom"), "after the number of papers");
        const root = now().win.document.documentElement;
        // The papers that stand apart are on the map and in the list: they are counted (it said "All 121 papers" over a list of 145).
        const says = () => plain($(".wv-conn-near").textContent), every = scene().spots.length, inSight = () => scene().spots.filter((s) => s.x >= 0 && s.x <= mapBox().clientWidth && s.y >= 0 && s.y <= mapBox().clientHeight).length;
        assert.isAbove(every, now().near.of, "fixture: some stand apart");
        assert.strictEqual(says(), `Show ${every} of ${every} papers`);
        assert.lengthOf($$(".wv-conn-side > .wv-conn-papers > .wv-conn-row:not([data-link])"), every, "as many as the list has");
        for (const k of ["+", "="]) assert.isTrue(key(root, k, accel).defaultPrevented, k);
        await still();
        assert.closeTo(view1().zoom, 2.25, 0.01);
        assert.isFalse(btn("fit").disabled);
        assert.strictEqual(says(), `Show ${every} of ${every} papers, ${inSight()} in sight`);
        const h = { ...heart() };
        assert.isFalse(key($(".wv-conn-papers"), "ArrowLeft").defaultPrevented && Math.abs(heart().x - h.x) > 1, "the list's arrow keys are its own");
        mapBox().focus();
        assert.isTrue(key(mapBox(), "ArrowRight").defaultPrevented);
        await still();
        near(heart(), { x: h.x - 60, y: h.y }, 1, "the map goes left, the view right");
        key(root, "-", accel);
        await still();
        assert.closeTo(view1().zoom, 1.5, 0.01);
        for (let i = 0; i < 12; i++) press(btn("in"));
        await still();
        assert.isTrue(btn("in").disabled, "no further");
        assert.isAtLeast(view1().zoom, 4);
        // MJT 2026-12-27: "Why this maximum zoom level?" The two closest papers are far enough apart for a name each.
        const l = scene().spots.filter((s) => !s.off), z = view1().zoom, apart = Math.min(...l.flatMap((a, i) => l.slice(i + 1).map((b) => Math.hypot(a.x - b.x, a.y - b.y)).filter((d) => d >= z)));
        await tell(`largest zoom of ${l.length} papers: ${z.toFixed(1)}, the closest two ${apart.toFixed(0)} px apart`);
        assert.isTrue(z > 29.9 || apart > 63.99, `at ${z}: ${apart} px apart`);
        press(btn("fit"));
        await still();
        assert.strictEqual(view1().zoom, 1);
    });
    // MJT 2026-12-27, a filter that left 18 papers, nearly all at the right: "In full view, I cannot drag to recenter".
    it("all of it in sight, a drag and the arrow keys move it: papers stay in sight, Fit puts it back; a press without a move is one", async function () {
        const pull = async (dx, dy, x = 40, y = 40) => { mouse("mousedown", x, y, { buttons: 1 }); for (const k of [0.5, 1]) mouse("mousemove", x + dx * k, y + dy * k, { buttons: 1 }); mouse("mouseup", x + dx, y + dy); mouse("click", x + dx, y + dy, { detail: 1 }); await still(); };
        const hand = () => now().win.getComputedStyle(mapBox()).cursor, inside = () => scene().spots.filter((s) => s.x > 0 && s.x < edge().width && s.y > 0 && s.y < edge().height).length;
        const by = (was, dx, dy, what) => { const l = places(); assert.lengthOf(l, was.length, what); l.forEach(([k, x, y], i) => near({ x, y }, { x: was[i][1] + dx, y: was[i][2] + dy }, 1.5, what + ": " + k)); };
        const home = async (what) => { await still(what); assert.deepEqual(places(), was, what + ": the whole map in its place"); assert.isTrue(btn("fit").disabled, what); assert.isTrue(btn("out").disabled, what); };
        await view("matters");
        await cursor(1);
        await fit();
        const was = places(), words = () => $$(".wv-conn-word:not([data-lane])").map((el) => ({ text: el.textContent, x: parseFloat(el.style.left), y: parseFloat(el.style.top) })), said = words();
        assert.isAtLeast(said.length, 1, "fixture: words of the groups");
        assert.strictEqual(hand(), "grab", "the hand says so");
        await pull(-180, 60);
        by(was, -180, 60, "dragged");
        const there = words();
        for (const a of said) { const b = there.find((o) => o.text === a.text); assert.isOk(b, a.text); near(b, { x: a.x - 180, y: a.y + 60 }, 2, "the words go along: " + a.text); }
        assert.strictEqual(view1().zoom, 1);
        assert.strictEqual(now().sel, "", "and is no click");
        assert.isFalse(btn("fit").disabled, "Fit is lit");
        await shot("moved-whole");
        press(btn("fit"));
        await home("Fit");
        mapBox().focus();
        assert.isTrue(key(mapBox(), "ArrowRight").defaultPrevented);
        await still();
        by(was, -60, 0, "an arrow key");
        key(now().win.document.documentElement, "0", accel);
        await home("Ctrl+0");
        await pull(120, -40);
        wheel(300, 200, { deltaY: 100 });
        await home("the wheel, out");
        // Two fingers closing on a trackpad, as small as it is: it comes back with them, not at once.
        await pull(120, -40);
        let pinched = 0;
        for (let x = view1().x; x > 0.5 && pinched < 60; pinched++, x = view1().x) {
            wheel(300, 200, { deltaY: 2, ctrlKey: true });
            await still();
            assert.isAtMost(x - view1().x, edge().width * 0.07, "a slight pinch, a small way: from " + x);
        }
        assert.isAtLeast(pinched, 2, "not at once");
        await home("a pinch, in " + pinched + " steps");
        // As far as the hand goes, each way: never without a paper. The arrow leads back.
        let away = 0;
        for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1]]) {
            for (let i = 0; i < 4; i++) await pull(x * 700, y * 500);
            assert.isAbove(inside(), 0, "something in sight: " + [x, y]);
            const back = $(".wv-conn-back");
            if (!back.hidden) { away++; press(back); await still(); near(heart(), { x: edge().width / 2, y: edge().height / 2 }, 2, "the center in the middle"); }
            await fit();
            assert.deepEqual(places(), was);
        }
        await tell(`dragged to each side of the whole map: the center out of sight ${away} times of 6`);
        // Zoomed too: the center alone is not enough, a map without its papers is lost.
        for (const k of ["ArrowRight", "ArrowLeft", "ArrowUp", "ArrowDown"]) {
            for (let i = 0; i < 3; i++) press(btn("in"));
            await still();
            assert.closeTo(view1().zoom, 3.375, 0.01);
            for (let i = 0; i < 40; i++) key(mapBox(), k);
            await still();
            assert.isAbove(inside(), 0, "zoomed, a paper in sight: " + k);
            await fit();
        }
        // A press: of the paper under it, then of nothing, which lets go of it. Up to 4 px are no move.
        const one = some();
        mouse("mousedown", one.x, one.y, { buttons: 1 }); mouse("mouseup", one.x, one.y); mouse("click", one.x, one.y, { detail: 1 });
        await still();
        assert.strictEqual(now().sel, one.key, "a press selects");
        const card = await until(() => { const p = $("#wv-refs-menu"); return p && p.state === "open" && p; }, "its card");
        card.hidePopup();
        await until(() => card.state === "closed", "the card closed");
        assert.deepEqual(places(), was, "and nothing moved");
        const free = [[30, 30], [30, edge().height - 30], [edge().width - 60, 30]].find(([x, y]) => scene().spots.every((s) => Math.hypot(s.x - x, s.y - y) > s.r + 12));
        assert.isOk(free, "fixture: a place with no paper");
        await pull(3, 2, ...free);
        assert.strictEqual(now().sel, "", "a press beside them lets go");
        assert.deepEqual(places(), was);
        // Fewer papers, as many again, another size of the window: the view one had.
        await pull(-150, 50);
        const v = { ...view1() }, keeps = (what) => { for (const c of ["zoom", "x", "y"]) assert.closeTo(view1()[c], v[c], 0.01, what + ": " + c); };
        await cursor(0.5); await cursor(1);
        keeps("fewer papers and as many again");
        press($('.wv-conn-show [data-kind="citing"]')); await still();
        assert.isFalse(btn("fit").disabled, "a filter: still moved");
        press($('.wv-conn-show [data-kind="citing"]')); await still();
        keeps("a filter, and without it again");
        // Moved while the filter is on, then without it: nobody zoomed, so it stays the smallest and no paper that comes back is outside it.
        press($('.wv-conn-show [data-kind="citing"]')); await still();
        await pull(-40, 20);
        press($('.wv-conn-show [data-kind="citing"]')); await still();
        assert.strictEqual(view1().zoom, 1, "as many again, only moved: not zoomed");
        Object.assign(v, view1());
        now().win.resizeTo(1200, 800);
        await wvT.sleep(600);   // fixed-wait: the window's new size.
        await still();
        assert.isFalse(btn("fit").disabled, "another size: still moved");
        now().win.resizeTo(1300, 860);
        await wvT.sleep(600);   // fixed-wait: as above.
        await still();
        for (const c of ["x", "y"]) assert.closeTo(view1()[c], v[c], 2, "the size of before: " + c);
        // By the years the whole width is the years: it moves when it is larger only.
        await view("time");
        await fit();
        const lanes = places();
        assert.notStrictEqual(hand(), "grab");
        await pull(-100, 40);
        assert.deepEqual(places(), lanes, "Through Time, whole: it stands");
        assert.isFalse(key(mapBox(), "ArrowRight").defaultPrevented);
        press(btn("in")); await still();
        assert.strictEqual(hand(), "grab");
        const x0 = view1().x;
        await pull(-40, 40);
        assert.closeTo(view1().x, x0 - 40, 0.01, "larger: along the years");
        assert.strictEqual(view1().y, 0);
        await fit();
        await view("matters");
    });
    it("zoomed, then a filter, another size of the window and another view: how many are in sight is what is in sight", async function () {
        const says = () => plain($(".wv-conn-near").textContent);
        const check = async (what) => {
            await still(what);
            const lost = now().choice.view === "missing", n = () => scene().spots.filter((s) => !s.off && !(lost && s.pale) && s.x >= 0 && s.x <= mapBox().clientWidth && s.y >= 0 && s.y <= mapBox().clientHeight).length;
            // Until the map rests it may be the number of before; not after.
            await wvT.waitFor(() => { const m = /(\d+) in sight$/.exec(says()); return view1().zoom === 1 ? !m : !!m && Number(m[1]) === n(); }, 3000, 50);
            assert.strictEqual((/(\d+) in sight$/.exec(says()) || ["", "-"])[1], view1().zoom === 1 ? "-" : String(n()), what + ": " + says());
        };
        const ask = async (text) => { const i = $(".wv-conn-find > input"); i.value = text; i.dispatchEvent(new (now().win.Event)("input", { bubbles: true })); await until(() => now().filter.text === text, "asked: " + text); };
        await fit();
        press(btn("in")); press(btn("in"));
        await check("zoomed");
        for (const text of ["falling", "jets", ""]) { await ask(text); await check("the filter: " + text); }
        const w = now().win, size = [w.outerWidth, w.outerHeight];
        w.resizeTo(size[0] - 150, size[1] - 120);
        await wvT.sleep(500);   // fixed-wait: the window's new size.
        await check("smaller");
        w.resizeTo(...size);
        await wvT.sleep(500);   // fixed-wait: as above.
        await check("as before");
        for (const v of ["worked", "missing", "matters"]) { await view(v); await check(v); if (view1().zoom === 1) { press(btn("in")); await check(v + ", zoomed"); } }
        await fit();
        assert.match($(".wv-conn-near").title, /^Shows more or fewer papers: those linked directly first, .+\n(?:\d+ papers? linked directly .+\n)?The papers whose references are not known come with those that cite them, and are counted too\.$/);
        await view("missing"); await fit();
        assert.match($(".wv-conn-near").title, /[Tt]he pale dots are a few papers of your libraries/);
        await view("matters"); await fit();
    });
    it("the center out of sight: an arrow with its name at the side, a press on it goes back; a paper chosen in the list comes into sight", async function () {
        await fit();
        const back = () => $(".wv-conn-back"), e = edge(), far = scene().spots.slice().sort((a, b) => b.x - a.x)[0];
        assert.isTrue(back().hidden);
        for (let i = 0; i < 9; i++) wheel(far.x, far.y, { deltaY: -100 });
        await still();
        assert.isTrue(heart().x < 0 || heart().y < 0 || heart().y > e.height, "fixture: out of sight");
        assert.isFalse(back().hidden);
        assert.include(plain(back().textContent), "Norwood 2010");
        assert.lengthOf($$(".wv-conn-name[data-hub]"), 0, "its name is not left somewhere else");
        const b = back().getBoundingClientRect();
        assert.isTrue(b.left >= e.left && b.right <= e.right && b.top >= e.top && b.bottom <= e.bottom, "inside");
        await shot("away");
        const gone = scene().spots.find((s) => s.x < -40), zoom = view1().zoom;
        press($$(".wv-conn-side .wv-conn-row").find((r) => r.dataset.key === gone.key) || assert.fail("fixture: its row"));
        await still();
        const got = state().at.get(gone.key);
        assert.isTrue(got.x > 0 && got.x < e.width && got.y > 0 && got.y < e.height, "in sight");
        assert.strictEqual(view1().zoom, zoom);
        key(now().win.document.documentElement, "Escape");
        await still();
        if (back().hidden) { for (let i = 0; i < 3; i++) wheel(e.width - 5, 5, { deltaY: -100 }); await still(); }
        press(back());
        await still();
        near(heart(), { x: e.width / 2, y: e.height / 2 }, 2, "the center in the middle");
        assert.isTrue(back().hidden);
    });
    it("the view stays with the cursor, a filter, a paper pointed at and another size of the window; another meaning of the places shows all of it", async function () {
        await fit();
        await cursor(1);
        const s = some();
        for (let i = 0; i < 4; i++) wheel(s.x, s.y, { deltaY: -100 });
        await still();
        // Fewer papers fill the map: the drawing comes closer, and what one looks at stays where it was, as large.
        const from = { ...view1() }, on = placed();
        await cursor(0.7);
        assert.isBelow(placed().size, on.size - 10, "fixture: fewer");
        await stand(on, "fewer papers");
        await cursor(1);
        for (const k of ["zoom", "x", "y"]) assert.closeTo(view1()[k], from[k], 0.01, "as many again: the same view, " + k);
        await cursor(0.7);
        const v = { ...view1() }, same = (what) => assert.deepEqual({ ...view1() }, v, what);
        const p = scene().spots.filter((x) => !x.way).sort((a, b) => Math.hypot(a.x - edge().width / 2, a.y - edge().height / 2) - Math.hypot(b.x - edge().width / 2, b.y - edge().height / 2)).find((x) => Math.hypot(x.x - heart().x, x.y - heart().y) > 40);
        mouse("mousemove", p.x, p.y);
        await until(() => state().lit === p.key, "lit");
        same("a paper pointed at");
        assert.isFalse($(".wv-conn-tip").hidden);
        mapBox().dispatchEvent(new (now().win.MouseEvent)("mouseleave", {}));
        press($('.wv-conn-show [data-kind="citing"]'));
        await still();
        press($('.wv-conn-show [data-kind="citing"]'));
        await still();
        for (const k of ["zoom", "x", "y"]) assert.closeTo(view1()[k], v[k], 0.01, "a filter, and without it again: " + k);
        await cursor(1);
        const mid = { x: edge().width / 2, y: edge().height / 2 }, nearest = () => scene().spots.slice().sort((a, b) => Math.hypot(a.x - edge().width / 2, a.y - edge().height / 2) - Math.hypot(b.x - edge().width / 2, b.y - edge().height / 2))[0], was = nearest();
        now().win.resizeTo(1200, 800);
        await wvT.sleep(600);   // fixed-wait: the window's new size.
        await still();
        assert.closeTo(view1().zoom, from.zoom, 0.01, "another size of the window, as many papers");
        near(state().at.get(was.key), { x: edge().width / 2 + (was.x - mid.x), y: edge().height / 2 + (was.y - mid.y) }, 60, "the same papers in the middle");
        now().win.resizeTo(1300, 860);
        await wvT.sleep(600);   // fixed-wait: the window's new size.
        await still();
        await view("time");
        assert.strictEqual(view1().zoom, 1);
    });
    it("no paper left: the wheel, the keys and a drag move nothing, what is said and its Clear stay in sight; Clear gives the view back", async function () {
        const ask = async (text) => { const i = $(".wv-conn-find > input"); i.value = text; i.dispatchEvent(new (now().win.Event)("input", { bubbles: true })); await until(() => now().filter.text === text, "asked: " + text); };
        await view("matters");
        await fit();
        press(btn("in")); press(btn("in"));
        await still();
        const had = { ...view1() };
        assert.closeTo(had.zoom, 2.25, 0.01, "fixture: zoomed");
        try {
            await ask("zzzz");
            await until(() => $(".wv-conn-empty") && !scene().spots.length, "none is left");
            await still();
            const said = () => { const b = $(".wv-conn-empty").getBoundingClientRect(); return [b.left, b.top, b.right, b.bottom].map(Math.round); }, at = said(), v = { ...view1() }, e = edge();
            assert.isTrue(at[0] >= e.left && at[1] >= e.top && at[2] <= e.right && at[3] <= e.bottom, "what is said is in sight: " + at);
            const same = async (what) => { await wvT.sleep(400); await still(what); assert.deepEqual(said(), at, what); assert.deepEqual({ ...view1() }, v, what); };   // fixed-wait: nothing may move, the way of a zoom is shorter.
            for (let i = 0; i < 3; i++) wheel(60, 60, { deltaY: -100 });
            await same("the wheel");
            for (const k of ["ArrowLeft", "ArrowDown"]) key(mapBox(), k);
            await same("the arrows");
            for (const k of ["+", "0"]) key(now().win.document.documentElement, k, accel);
            await same("Ctrl or Cmd with + and 0");
            mouse("mousedown", 60, 60, { buttons: 1 });
            for (const by of [30, 90]) mouse("mousemove", 60 + by, 60 + by, { buttons: 1 });
            assert.isFalse(mapBox().hasAttribute("data-dragged"), "no hand that holds it");
            mouse("mouseup", 150, 150);
            await same("a drag");
            press($(".wv-conn-empty .wv-conn-clear"));
            await until(() => scene().spots.length > 0 && !now().busy, "Clear brings them back");
            await still();
            for (const k of ["zoom", "x", "y"]) assert.closeTo(view1()[k], had[k], 0.01, "the view one had: " + k);
        }
        finally { if (now().filter.text) { await ask(""); await still(); } await fit(); }
    });
    it("zoomed, while a filter is on: the papers that pass stand where they stood, as large; off, all is as before", async function () {
        const ask = async (text) => { const i = $(".wv-conn-find > input"); i.value = text; i.dispatchEvent(new (now().win.Event)("input", { bubbles: true })); await until(() => now().filter.text === text, "asked: " + text); await still(); };
        const kind = (k) => { const go = async () => { press($(`.wv-conn-show [data-kind="${k}"]`)); await still(); }; return { name: k, on: go, off: go }; }, word = (w) => ({ name: w, on: () => ask(w), off: () => ask("") });
        await view("matters");   // by the years nothing is ever drawn closer
        await fit();
        await cursor(1);
        const whole = placed(), tried = [], filters = [];
        // One filter that leaves the drawing as close as it was, one after which the papers left are drawn closer to the center.
        for (const { name, on, off } of [kind("citing"), kind("references"), ...["falling", "foam", "slow", "curved", "narrow", "rupture", "gravity", "aldermoor", "hollis", "tamsin"].map(word)]) {
            await on();
            const n = Array.from(placed().keys()).filter((k) => whole.has(k)).length, k = n >= 5 ? closer(whole) : 0;
            await off();
            tried.push(`${name}: ${n} of ${whole.size}, ${k.toFixed(3)} times`);
            if (n < 5 || n > whole.size - 20) continue;
            if (k < 1.01 ? !filters.some((f) => f.k < 1.01) : k > 1.03 && !filters.some((f) => f.k > 1.03)) filters.push({ name, on, off, k });
        }
        assert.lengthOf(filters, 2, "fixture: a filter as close, one closer: " + tried.join("; "));
        const e = edge(), side = scene().spots.slice().sort((x, y) => y.x - x.x)[0], mid = { x: e.width / 2, y: e.height / 2 };
        // Around the middle, then around a paper at the map's side; far, and so little that what is closer leaves less than 1.2.
        for (const { name, on, off, k } of filters) for (const [zoom, at, where] of [[3, mid, "the middle, 3"], [1.1 * k, mid, "the middle, a little"], [3, side, "a side, 3"], [1.1 * k, side, "a side, a little"]]) {
            const what = `${name} (${k.toFixed(3)}), ${where}`;
            await zoomTo(zoom, at.x, at.y);
            const from = { ...view1() }, was = placed();
            await on();
            assert.closeTo(view1().zoom, zoom / k, 0.03, what + ": as large as they were");
            const d = await stand(was, what);
            if (at === mid) assert.isAtMost(Math.hypot(...d), 3, what + ": they did not move at all");
            if (where === "the middle, 3") await shot("filtered-" + (k > 1.03 ? "closer" : "as-close"));
            await off();
            for (const c of ["zoom", "x", "y"]) assert.closeTo(view1()[c], from[c], 0.01, `${what}, without the filter: ${c}`);
        }
        await fit();
    });
    it("zoomed a little, then fewer papers by the cursor: they keep their places, under 1.2 times too", async function () {
        await view("matters");
        await cursor(1);
        await fit();
        const whole = placed(), tried = [];
        let part = -1, k = 1;
        for (const p of [0.7, 0.5, 0.35]) {
            await cursor(p);
            k = closer(whole);
            tried.push(`${p}: ${placed().size} of ${whole.size}, ${k.toFixed(3)} times`);
            if (k > 1.05) { part = p; break; }
        }
        assert.isAtLeast(part, 0, "fixture: fewer papers are drawn closer: " + tried.join("; "));
        await cursor(1);
        const e = edge(), side = scene().spots.slice().sort((a, b) => b.x - a.x)[0];
        for (const [x, y, where] of [[e.width / 2, e.height / 2, "the middle"], [side.x, side.y, "a side"]]) for (const end of [2, 1.15, 1.05]) {
            const what = `${where}, then ${end} (${tried[tried.length - 1]})`;
            await zoomTo(end * k, x, y);
            const from = { ...view1() }, was = placed();
            await cursor(part);
            assert.closeTo(view1().zoom, end, 0.02, "fixture: so little");
            const d = await stand(was, what);
            if (where === "the middle") assert.isAtMost(Math.hypot(...d), 3, what + ": they did not move at all");
            await cursor(1);
            for (const c of ["zoom", "x", "y"]) assert.closeTo(view1()[c], from[c], 0.01, `as many again, ${what}: ${c}`);
        }
        await fit();
    });
    it("the circles of the legend grow with the map, the map stays as high: in every view, with a free line in the legend too", async function () {
        const got = [];
        for (const v of ["matters", "time", "missing"]) {
            await view(v);
            await fit();
            const tall = Math.round(edge().height), e = edge();
            for (let i = 0; i < 6; i++) wheel(e.width / 2, e.height / 2, { deltaY: -100 });
            await still();
            await wvT.sleep(400);   // fixed-wait: the legend follows once the map stands still.
            got.push([v, tall, Math.round(edge().height), $(".wv-conn-legend-map").style.getPropertyValue("--wv-conn-dot")]);
            await fit();
        }
        await view("time");
        assert.isTrue(got.some((g) => parseFloat(g[3]) > 20), "fixture: circles higher than a line: " + JSON.stringify(got));
        for (const [v, tall, now_] of got) assert.closeTo(now_, tall, 1, `${v}: ${JSON.stringify(got)}`);
    });
    // 2026-12-27: at each step of a drag they were placed anew, and jumped.
    it("zoomed and dragged in small steps: the groups' words go with the map", async function () {
        await view("matters"); await fit();
        for (let i = 0; i < 2; i++) press(btn("in"));
        await still();
        const words = () => new Map($$(".wv-conn-map .wv-conn-word").map((el) => [el.dataset.key, { x: parseFloat(el.style.left), y: parseFloat(el.style.top) }]));
        let all = 0, jumps = [];
        for (const [dx, dy] of [[-9, 4], [8, 7], [3, -10]]) {
            mouse("mousedown", 300, 300, { buttons: 1 });
            for (let i = 1; i <= 12; i++) {
                const was = words(), h = { ...heart() };
                mouse("mousemove", 300 + dx * i, 300 + dy * i, { buttons: 1 });
                await still();
                const by = { x: heart().x - h.x, y: heart().y - h.y };
                for (const [k, w] of words()) { const p = was.get(k); if (!p) continue; all++; const far = Math.hypot(w.x - p.x - by.x, w.y - p.y - by.y); if (far > 1) jumps.push(`${k} ${Math.round(far)} px at step ${i} of ${[dx, dy]}`); }
            }
            mouse("mouseup", 300 + dx * 12, 300 + dy * 12); mouse("click", 300 + dx * 12, 300 + dy * 12, { detail: 1 });
            await still();
        }
        await tell(`groups' words, dragged in small steps: ${jumps.length} of ${all} placed anew`);
        assert.isAbove(all, 30, "fixture: groups' words in sight");
        assert.isBelow(jumps.length, all / 10, jumps.join("; "));
        this.test.title += ` [${jumps.length} of ${all} placed anew]`;
        await fit(); await view("time");
    });
    it("Through Time: the hand reaches the paper in the center, also where it is newer than all the others", async function () {
        const late = new Zotero.Item("journalArticle");
        late.libraryID = lib;
        for (const [f, v] of [["title", "A late look at drops on walls"], ["date", "2026"], ["DOI", "10.5555/wv-zoom-late"]]) late.setField(f, v);
        late.setCreators([{ creatorType: "author", lastName: "Merrow", firstName: "A." }]);
        await late.saveTx({ skipSelect: true });
        try {
            L.wvRefIndexPut(rix, { id: late.id, lib, title: late.getField("title"), date: "2026", first: "Merrow", DOI: "10.5555/wv-zoom-late" });
            await put(ATT + 5010, late.id, Array.from({ length: 12 }, (_x, k) => entry(k * 11 % READ)));
            await open(late); await view("time"); await fit();
            for (let i = 0; i < 4; i++) press(btn("in"));
            await still();
            const last = () => Math.max(...scene().spots.filter((s) => !s.off).map((s) => s.x)), middle = (edge().width + 96) / 2;
            assert.isAbove(view1().zoom, 3.9);
            assert.isAbove(scene().hub.x - last(), 100, "fixture: well after the last one");
            for (let i = 0; i < 120; i++) key(mapBox(), "ArrowRight");
            await still();
            assert.isBelow(Math.abs(scene().hub.x - middle), 60, `the center at ${scene().hub.x}, the last paper at ${last()}, the middle at ${middle}`);
            await fit(); await view("matters");
        } finally {
            L.wvCbDrop(ix, ATT + 5010);
            L.wvRefIndexDrop(rix, late.id);
            await wvT.erase(late);
            await open();
            await view("time");
        }
    });
    it("Through Time: the years go apart and more of them are named, a lane keeps its height; what has no year stays", async function () {
        await fit();
        const named = () => $$(".wv-conn-lane-year").map((el) => el.textContent).filter((t) => /^\d{4}$/.test(t)), few = named(), was = new Map(places().map(([k, x, y]) => [k, [x, y]])), high = () => Math.round(edge().height), tall = high();
        const at = scene().spots.slice().sort((a, b) => a.x - b.x)[Math.floor(scene().spots.length / 2)];
        for (let i = 0; i < 6; i++) wheel(at.x, at.y, { deltaY: -100 });
        await still();
        assert.isAbove(view1().zoom, 2.5);
        const off = places().filter(([k, , y]) => Math.abs(y - was.get(k)[1]) > 1);
        assert.lengthOf(off, 0, `its lane: ${off.length} of ${was.size}, the map ${tall} px high, then ${high()}: ` + off.slice(0, 5).map(([k, x, y]) => k + " " + was.get(k) + " -> " + [x, y]).join("; "));
        const more = named();
        assert.isAtLeast(more.length, few.length - 1, "as many, for fewer years: " + more);
        const gaps = more.map(Number).sort((a, b) => a - b).map((y, i, l) => (i ? y - l[i - 1] : 99));
        assert.isBelow(Math.min(...gaps), 10, "years between the decades: " + more);
        const xs = $$(".wv-conn-lane-year").map((el) => el.getBoundingClientRect()).sort((a, b) => a.left - b.left);
        xs.forEach((b, i) => { if (i) assert.isAtLeast(b.left, xs[i - 1].right - 1, "no year on another"); });
        for (const s of scene().spots) if (s.off) assert.isBelow(s.x, 96, "only those under the lanes' names are not drawn");
        await shot("years");
        await fit();
        assert.deepEqual(new Map(places().map(([k, x, y]) => [k, [x, y]])), was);
        await view("matters");
    });

    // MJT 2026-12-27, a review around which 118 works in no library stand close together: "Why only the first few get a name?" "Why this maximum zoom level?"
    describe("a dense fan of works in no library", function () {
        const names = () => $$(".wv-conn-map svg .wv-conn-name:not([data-hub])").map((el) => { const b = el.getBoundingClientRect(), e = edge(); return { text: el.textContent, x: b.left - e.left, y: b.top - e.top, w: b.width, h: b.height }; });
        const seen = () => scene().spots.filter((s) => !s.off && s.x > 0 && s.y > 0 && s.x < edge().width && s.y < edge().height), web = () => scene().spots.filter((s) => s.dot === "ring");
        const beside = () => new Map(state().names.map((k, i) => { const s = state().at.get(k), n = now().map.namesAt[i]; return [k, { dx: n.x - s.x, dy: n.y - s.y, w: n.w }]; }));
        /** A name on no other and on no dot, but for one ring at the most (WV_CM_COVERS). */
        const clear = (what) => {
            const l = now().map.namesAt, h = 14 * now().map.k;
            l.forEach((a, i) => {
                for (const b of l.slice(i + 1)) assert.isFalse(a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + h - 0.01 && b.y < a.y + h - 0.01, `${what}: ${a.text} on ${b.text}`);
                const on = seen().filter((s) => s.key !== a.key && s.x + s.r * 0.9 > a.x && s.x - s.r * 0.9 < a.x + a.w && s.y + s.r * 0.9 > a.y && s.y - s.r * 0.9 < a.y + h);
                assert.deepEqual(on.filter((s) => s.dot !== "ring").map((s) => s.key), [], `${what}: ${a.text} on a dot`);
                assert.isAtMost(on.length, 1, `${what}: ${a.text} on rings`);
            });
        };
        /** A work in the rows at the right, half way up its side: the wheel turns over it. */
        const heartOf = () => { const l = web().filter((s) => s.x > scene().hub.x + 60).sort((a, b) => a.y - b.y); return l[l.length >> 1]; };
        /** The papers given: those 130 works alone, or a few papers of the library too, and so all of these. */
        const given = async (all) => { await put(ATT + 5001, fan.id, [...Array.from({ length: 130 }, (_x, k) => entry(LINKED + 1 + k)), ...(all ? Array.from({ length: 12 }, (_x, k) => entry(k * 11 % READ)) : [])]); await open(fan); await view("matters"); await cursor(1); await fit(); };
        const drag = async (dx, dy) => { const [x, y] = [dx > 0 ? 200 : 500, dy > 0 ? 200 : 400]; mouse("mousedown", x, y, { buttons: 1 }); mouse("mousemove", x + dx, y + dy, { buttons: 1 }); mouse("mouseup", x + dx, y + dy); mouse("click", x + dx, y + dy, { detail: 1 }); await still(); };
        /** Something else than a name stands now where `n` did. */
        const covered = (n) => now().map.boxes.some((b) => n.x < b.x + b.w + 3 && b.x < n.x + n.w + 3 && n.y < b.y + b.h && b.y < n.y + 14 * now().map.k);
        before(async function () {
            // Three more papers cite the same works: one in no library is on the map from three citing papers on (WV_CD_OUT). For this block alone.
            for (let k = 0; k < 3; k++) {
                L.wvRefIndexPut(rix, { id: BASE + 9001 + k, lib, title: `Drops side by side, looked at again, part ${k + 1}`, date: String(2020 + k), first: NAMES[k], DOI: "10.5555/wv-zoom-more-" + k });
                await put(ATT + 5002 + k, BASE + 9001 + k, Array.from({ length: 130 }, (_x, a) => entry(LINKED + 1 + a)));
            }
            await given(false);
        });
        after(async function () { if (now()) now().win.close(); await until(() => !now(), "closed"); });

        it("the whole map: a few names, all over the fan, the same each time", async function () {
            await tell(`fan: ${scene().spots.length} papers, ${web().length} in no library; numbers ${[...new Set(web().map((s) => s.n))]}; names ${names().length}`);
            await shot("fan-whole");
            assert.isAtLeast(web().length, 100, "fixture");
            assert.isAtMost(names().length, 16);
            clear("whole");
            // The names of the works, the widest way across: near that of all of them.
            const far = (l) => Math.max(...l.flatMap((a) => l.map((b) => Math.hypot(a.x - b.x, a.y - b.y)))), all = web(), named = all.filter((s) => state().names.includes(s.key));
            assert.isAtLeast(named.length, 5, "fixture: works among them");
            assert.isAbove(far(named), 0.7 * far(all), "from one end of the fan to the other");
            const was = state().names.slice();
            await open(fan); await fit();
            assert.deepEqual(state().names, was);
        });
        /** The place `n` is no longer all on the map: a name keeps 2 px from its sides, and is not on the legend. */
        const cut = (n) => n.x < 2 || n.x + n.w > edge().width - 2 || n.y < 0 || n.y + 14 * now().map.k > edge().height - now().map.low;
        /** The names that the map's side has pushed in, beside their dots; and whether one of them, not `k`'s, is where `n` stood. */
        const aside = () => now().map.namesAt.filter((n) => n.x <= 2.01 || n.x + n.w >= edge().width - 2.01);
        const shoved = (n, k) => { const h = 14 * now().map.k; return aside().some((b) => b.key !== k && n.x < b.x + b.w + 3 && b.x < n.x + n.w + 3 && n.y < b.y + h && b.y < n.y + h); };
        /** `k` goes by the start of its text, and a name of who and when is where it stood, at `n`: those are written first (MJT 2026-12-27). */
        const yields = (n, k) => { const h = 14 * now().map.k, at = state().at; return !!at.get(k).start && now().map.namesAt.some((b) => !at.get(b.key).start && n.x < b.x + b.w + 3 && b.x < n.x + n.w + 3 && n.y < b.y + h && b.y < n.y + h); };
        /** Another name, a group's word or a dot is now where `n`, not written any more, stood beside its dot. */
        const met = (n, key) => { const h = 14 * now().map.k; return covered(n) || now().map.namesAt.some((b) => n.x < b.x + b.w + 3 && b.x < n.x + n.w + 3 && n.y < b.y + h && b.y < n.y + h) || seen().some((s) => s.key !== key && s.x + s.r > n.x && s.x - s.r < n.x + n.w && s.y + s.r > n.y && s.y - s.r < n.y + h); };
        for (const [what, all] of [["the works", false], ["with papers of the library", true]]) {
            it("larger, " + what + ": names come, those in sight stay where they are beside their dots; soon every paper in sight has one", async function () {
                await given(all);
                const mid = heartOf(), ms = [];
                let had = beside(), gone = 0, stayed = 0;
                for (let i = 0; i < 40 && !btn("in").disabled; i++) {
                    wheel(mid.x, mid.y, { deltaY: -100 });
                    await still();
                    ms.push(state().ms);
                    const is = beside(), here = new Set(seen().map((s) => s.key));
                    for (const [k, o] of had) {
                        const s = state().at.get(k);
                        if (!here.has(k) || s.x < 90 || s.y < 40 || s.x > edge().width - 90 || s.y > edge().height - 40) continue;
                        if (is.has(k)) { stayed++; continue; }
                        gone++;
                        const n = { x: s.x + o.dx, y: s.y + o.dy, w: o.w };
                        // In a low window a long name at the left of its dot has gone over the side while the dot is well in sight (macOS, 2026-12-28).
                        assert.isTrue(cut(n) || met(n, k), `notch ${i + 1}: ${k} has no name any more, and nothing stands where it was: ${JSON.stringify({ n, dot: [s.x, s.y], map: [edge().width, edge().height] })}`);
                    }
                    clear("notch " + (i + 1));
                    if (i === 3) { await tell(`${what} at ${view1().zoom.toFixed(1)}: ${here.size} in sight, ${is.size} named`); await shot("fan-near" + (all ? "-library" : "")); }
                    had = is;
                }
                // What the wheel turned over comes to the middle: at the side it has half its neighbors.
                const at = state().at.get(mid.key);
                await drag(Math.round(edge().width / 2 - at.x), Math.round(edge().height / 2 - at.y));
                clear("the largest");
                had = beside();
                const inner = seen().filter((s) => s.x > 90 && s.y > 30 && s.x < edge().width - 90 && s.y < edge().height - 30 && s.name), named = inner.filter((s) => had.has(s.key));
                await tell(`${what}, the largest, ${view1().zoom.toFixed(1)}: ${inner.length} away from the sides, ${named.length} named; on the way ${stayed} names stayed, ${gone} made room; a drawing ${Math.max(...ms)} ms at the most`);
                await shot("fan-largest" + (all ? "-library" : ""));
                assert.isAtLeast(inner.length, 3, "fixture");
                assert.isAtLeast(named.length, Math.ceil(inner.length * 0.9), "a name for each");
                assert.isAtMost(gone, stayed * 0.05, "few make room");
            });
            it("dragged, " + what + ": a name in sight stays, as it stood; Fit gives those of the whole map again", async function () {
                await given(all);
                const whole = state().names.slice(), mid = heartOf();
                for (let i = 0; i < 5; i++) wheel(mid.x, mid.y, { deltaY: -100 });
                await still();
                assert.isAtLeast(beside().size, 5, "fixture");
                for (const [dx, dy] of [[-70, 30], [60, -50], [40, 60], [-90, -20]]) {
                    // One that the window's side had pushed in stands beside its dot as the others do once there is room again.
                    const was = beside(), pushed = new Set(aside().map((n) => n.key));
                    const part = () => scene().spots.filter((s) => !s.off && s.x + s.r > 0 && s.x - s.r < edge().width && s.y + s.r > 0 && s.y - s.r < edge().height), old = new Set(part().map((s) => s.key));
                    await drag(dx, dy);
                    // Where a name stood may lie a dot that came in at the side, or a name that the side pushes in now.
                    const came = part().filter((s) => !old.has(s.key)), high = 14 * now().map.k, hit = (n, k) => shoved(n, k) || came.some((s) => s.x + s.r > n.x && s.x - s.r < n.x + n.w && s.y + s.r > n.y && s.y - s.r < n.y + high);
                    const is = beside(), kept = Array.from(was.keys()).filter((k) => { const s = state().at.get(k); return s.x > 130 && s.y > 60 && s.x < edge().width - 130 && s.y < edge().height - 60; });
                    for (const k of kept) { const s = state().at.get(k), o = was.get(k), n = { x: s.x + o.dx, y: s.y + o.dy, w: o.w }; if (covered(n) || cut(n) || hit(n, k)) continue; assert.isTrue(is.has(k), "still named: " + k); if (!pushed.has(k)) near({ x: is.get(k).dx, y: is.get(k).dy }, { x: o.dx, y: o.dy }, 1, "as it stood, unless a group's word came there: " + k); }
                    clear("dragged");
                }
                await fit();
                assert.sameMembers(state().names, whole);
                // Only moved, with all of it in sight: the names there were, but for those whose dot or whose place is now over the window's side, on the legend, on a group's word or under a name that goes first.
                const stood = beside();
                await drag(-60, 40);
                const gone = whole.filter((k) => !state().names.includes(k)).filter((k) => { const s = state().at.get(k), n = stood.get(k), p = { x: s.x + n.dx, y: s.y + n.dy, w: n.w }; return seen().some((o) => o.key === k) && !cut(p) && !covered(p) && !shoved(p, k) && !yields(p, k); });
                assert.deepEqual(gone, [], "a name that had its place has gone");
                assert.isAtLeast(state().names.filter((k) => whole.includes(k)).length, whole.length / 2, "fixture: most are still in sight");
                await fit();
            });
        }
        // The start of a text, 28 characters, is wider than "Norwood 2014": it takes no place from one (MJT 2026-12-27, "Why only the first few get a name?").
        it("a third of the works with no author that is sure: they go by the start of their text, and no name of the others is lost or moved for it", async function () {
            const lists = async (say) => { for (let k = 0; k < 3; k++) await put(ATT + 5002 + k, BASE + 9001 + k, Array.from({ length: 130 }, (_x, a) => say(LINKED + 1 + a, a))); await put(ATT + 5001, fan.id, Array.from({ length: 130 }, (_x, a) => say(LINKED + 1 + a, a))); };
            await lists((i, a) => (a % 3 ? entry(i) : bare(i)));
            try {
                await open(fan); await view("matters"); await cursor(1); await fit();
                await until(() => web().some((s) => s.start) && web().every((s) => s.name), "every work has a name");
                const map = now().map, whole = map.whole, texts = web().filter((s) => s.start), mid = heartOf(), said = [];
                assert.isAtLeast(texts.length, 20, "fixture");
                for (const s of texts) assert.match(s.name, /^See the drops of 1905 and/);
                // All that go by the start of a text: the works, and the papers of the library with no author, which go by their title.
                const own = new Set(whole.spots.filter((s) => s.start).map((s) => s.key));
                assert.isAbove(own.size, texts.length, "fixture: papers of the library with no author");
                /** The names written at the whole map, at eight notches and after four drags, each with its place: those of who and when, and how many others. */
                const walk = async (S, more = 2) => {
                    // The window draws too, a fact read behind it is enough: with its own scene all of the map was back in the middle of a walk, 16 names for 4
                    // (2026-12-28).
                    map.draw = function (scene_, ms) { if (scene_.place === S.place) Object.getPrototypeOf(this).draw.call(this, scene_, ms); };
                    // From the whole map, each time: else the legend is still as high as the last walk left it, and a name at the foot is written later.
                    await fit();
                    map.draw(S, 0);
                    await fit();
                    const out = [];
                    for (let i = 0; i < 13; i++) {
                        if (i > 8) await drag(...[[-60, 30], [80, -40], [30, 90], [-90, -60]][i - 9]);
                        else if (i) { wheel(mid.x, mid.y, { deltaY: -100 }); await still(); }
                        // The window drew its own map meanwhile, with its names chosen for what was in sight then: once more, from the start.
                        if (map.whole !== S) { assert.isAbove(more, 0, "fixture: the map asked for stays, step " + i); return walk(S, more - 1); }
                        const l = map.namesAt.map((n) => [n.key, Math.round(n.x), Math.round(n.y)]).sort((x, y) => (x[0] < y[0] ? -1 : 1));   // which and where: not in what order they were written
                        out.push({ sure: l.filter((n) => !own.has(n[0])), starts: l.filter((n) => own.has(n[0])).length });
                    }
                    return out;
                };
                // As before: a work with no author that is sure has no name.
                const was = await walk({ ...whole, place: whole.place + "|0", spots: whole.spots.map((s) => (s.start ? { ...s, name: "", start: false } : s)) });
                const is = await walk({ ...whole, place: whole.place + "|1" });
                for (const [i, o] of is.entries()) { said.push(`${was[i].sure.length} > ${o.sure.length} + ${o.starts}`); assert.deepEqual(o.sure, was[i].sure, "step " + i); assert.strictEqual(was[i].starts, 0); }
                await tell("who and when before > now + starts of texts, at the whole map, eight notches and four drags: " + said.join(", "));
                assert.isAbove(is[is.length - 1].starts, 0, "larger, they have their names");
                clear("the last");
                await shot("fan-starts");
            }
            finally { if (now()) delete now().map.draw; await lists((i) => entry(i)); }
        });
        it("a name answers where it is written now, at every zoom and after a drag, and not where it was", async function () {
            await given(true);
            const mid = heartOf(), whose = (p) => now().map.under({ clientX: edge().left + p.x, clientY: edge().top + p.y, target: mapBox() });
            /** A point of the name with no dot near it: there the dots go first. */
            const bare = (n) => [0.5, 0.3, 0.7, 0.15, 0.85].map((q) => ({ x: n.x + n.w * q, y: n.y + 7 * now().map.k })).find((q) => q.x > 4 && q.y > 4 && q.x < edge().width - 4 && q.y < edge().height - 4 && scene().spots.every((s) => Math.hypot(s.x - q.x, s.y - q.y) > s.r + 8));
            const all = (what) => { const l = now().map.namesAt.map((n) => ({ key: n.key, p: bare(n) })).filter((n) => n.p); assert.isAtLeast(l.length, 3, what + ": fixture"); for (const { key, p } of l) assert.strictEqual(whose(p), key, what + ": its name answers"); return l; };
            all("the whole map");
            for (let i = 0; i < 6; i++) { wheel(mid.x, mid.y, { deltaY: -100 }); await still(); all("notch " + (i + 1)); }
            for (const [dx, dy] of [[-110, 45], [90, -70], [60, 80]]) {
                const were = all("before the drag");
                // One is pointed at when the map goes from under the pointer.
                const { key, p } = were.find((n) => { const s = state().at.get(n.key), x = s.x + dx, y = s.y + dy; return x > 90 && y > 50 && x < edge().width - 90 && y < edge().height - 50; }) || {};
                assert.isOk(key, "fixture: one that stays in sight");
                mouse("mousemove", p.x, p.y);
                await until(() => now().map.now === key, "pointed at by its name");
                await drag(dx, dy);
                all("dragged");
                for (const o of were) assert.isFalse(whose(o.p) === o.key && !now().map.namesAt.some((n) => n.key === o.key && o.p.x >= n.x - 2 && o.p.x <= n.x + n.w + 2 && o.p.y >= n.y && o.p.y <= n.y + 14 * now().map.k), "where it was: " + o.key);
                const n = now().map.namesAt.find((o) => o.key === key), to = n && bare(n);
                assert.isOk(to, "fixture: its name is there");
                mouse("mousemove", to.x, to.y);
                await until(() => now().map.now === key, "by its name where it is now");
                mouse("mousemove", p.x, p.y);
                await until(() => now().map.now !== key, "and not where it was");
                mouse("mouseleave", 0, 0);
                await until(() => !now().map.now, "off it");
                await still();
            }
            await fit();
        });
        it("a name goes with its dot: there while some of the dot is in sight, gone with the last of it, also while the window gets smaller", async function () {
            await given(true);
            const mid = heartOf(), W = edge().width;
            // Zoomed, the legend lies over the map's foot: what is under it is not in sight.
            const foot = () => Math.min(edge().bottom, $(".wv-conn-legend").getBoundingClientRect().top) - edge().top, part = (k) => { const s = state().at.get(k); return s.x + s.r > 0 && s.x - s.r < edge().width && s.y + s.r > 0 && s.y - s.r < foot() + 1; };
            for (let i = 0; i < 40 && !btn("in").disabled; i++) wheel(mid.x, mid.y, { deltaY: -100 });
            await still();
            const H = foot();
            /** One drag of a longer way: the next one is never so short that it is a press. */
            const step = (d) => (Math.abs(d) > 150 ? Math.sign(d) * Math.min(150, Math.abs(d) - 20) : Math.abs(d) < 10 ? d + 20 : d);
            const to = async (key, y) => { for (let i = 0; i < 14; i++) { const s = state().at.get(key), dx = i ? 0 : W / 2 - s.x, dy = y - s.y; if (i && Math.abs(dy) < 1.2) break; await drag(Math.max(-150, Math.min(150, dx)), step(dy)); } return state().at.get(key).y; };
            // Four papers, one after the other. A group's word may have taken the place over a dot: then there is no room for its name.
            const four = now().map.namesAt.filter((n) => { const o = state().at.get(n.key); return o.x > 150 && o.x < W - 150; }).slice(0, 4).map((n) => ({ key: n.key, w: n.w })), r = state().at.get(mid.key).r;
            let kept = 0;
            assert.lengthOf(four, 4, "fixture");
            for (const { key, w } of four) {
                near({ x: 0, y: await to(key, H + r * 0.5) }, { x: 0, y: H + r * 0.5 }, 1.5, "fixture: a quarter of it in sight");
                const s = state().at.get(key);
                if (!covered({ x: s.x - w / 2, y: s.y - r - 17 * now().map.k, w })) { kept++; assert.include(state().names, key, "some of it in sight: its name"); }
                near({ x: 0, y: await to(key, H + r + 3) }, { x: 0, y: H + r + 3 }, 1.5, "fixture: under the side");
                assert.notInclude(state().names, key, "nothing of it in sight: no name");
                assert.deepEqual(state().names.filter((k) => !part(k)), [], "nor of any other");
            }
            assert.isAtLeast(kept, 2, "fixture: with room for the name");
            const key = four[0].key;
            // Smaller by the hand: what is written goes along, before the map comes to rest.
            await to(key, H - r - 1);
            const w = now().win, size = [w.outerWidth, w.outerHeight], lone = [];
            let held = 0;
            try {
                for (let i = 1; i <= 12; i++) {
                    w.resizeTo(size[0], size[1] - 6 * i);
                    await new Promise((res) => w.requestAnimationFrame(() => w.setTimeout(res, 0)));
                    if (now().map.held) held++;
                    lone.push(...state().names.filter((k) => !part(k)).map((k) => i + ": " + k));
                }
                assert.isAbove(held, 0, "fixture: looked at on the way");
                assert.deepEqual(lone, [], "a name without its dot");
            } finally { w.resizeTo(...size); await still(); await fit(); }
        });
    });
});
