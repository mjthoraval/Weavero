/* global describe, it, before, after, afterEach, assert, Zotero, Services, IOUtils, PathUtils, wvT */

// A jump puts its row at the top of the collections pane even when the list ends too early (src/modules/jump-room.ts).
// MJT 2026-12-22 15:24: "When I click on the Feeds button, I would expect it to move it to the top of the collections
// pane. Would that work? I see the limitation that any scrolling would probably make it jump to a lower place? How could
// that be made nicer?" FAILS on the code before it: the Feeds row stopped where the list ends (Zotero's scrollTo).
//
// The wheel is the platform's own event (nsIDOMWindowUtils.sendWheelEvent), so Zotero's box scrolls by itself, smoothly.
// Positions are read after each paint. No network, no real library: invented collections, a made-up group, dead feeds.
// With WV_TEST_OUT: pictures in <WV_TEST_OUT>/jumproom/<state>-<light|dark>-z<major>.png.

describe("Weavero — a jump's row at the top of the collections pane, with room below a short list", function () {
    this.timeout(120000);
    const B = Services.prefs.getBranch("extensions.zotero.");
    const LAYOUT = "weavero.bookmarksLayout", FT_PREF = "weavero.leftTabFeeds", OPEN_PREF = "sourceList.persist", GF_PREF = "weavero.groupLibrariesCollapsed";
    const DARK = "ui.systemUsesDarkTheme";
    const LIB = () => Zotero.Libraries.userLibraryID;
    let wv, win, doc, cv, group = null;
    const had = {}, colls = [], feeds = [];

    const colPane = () => wvT.lib().wvViewEl(doc, "zotero-collections-pane");
    const jump = (s) => colPane().querySelector(":scope > .wv-lt-bar .wv-lt-jumps > .wv-lt-jump-" + s);
    const jw = () => cv.tree._jsWindow;
    const body = () => jw().targetElement;
    const idx = (id) => { const i = cv._rowMap ? cv._rowMap[id] : undefined; return typeof i === "number" ? i : -1; };
    const pos = (i) => wv._wvRowPos(jw(), i);
    const room = () => wv._wvJrRoomOf(cv);
    /** How far under the top edge of the pane `id`'s row is drawn. */
    const at = (id = "F1") => {
        const i = idx(id), el = i >= 0 ? jw()._renderedRows.get(i) : null;
        return el ? Math.round((el.getBoundingClientRect().top - body().getBoundingClientRect().top) * 100) / 100 : i < 0 ? null : 1e6 + Math.round(pos(i) - body().scrollTop);
    };
    const own = () => ["scrollTo", "update"].filter((k) => Object.prototype.hasOwnProperty.call(jw(), k));
    const see = () => JSON.stringify({ at: at(), room: room(), top: body().scrollTop, max: body().scrollHeight - body().clientHeight, view: body().clientHeight, list: jw().innerElem.offsetHeight, rows: cv.rowCount });
    const settle = async (pred, what, ms = 8000) => {
        const ok = await wvT.waitFor(() => { try { return pred() || null; } catch (e) { return null; } }, ms, 30);
        assert.ok(ok, what + " (" + see() + ")");
    };
    /** After the next paint: a timer set in a frame's callback runs when that frame is done (its observers too). */
    const painted = () => new Promise((r) => win.requestAnimationFrame(() => win.setTimeout(r, 0)));
    /** `id`'s position at each paint while `act` runs and until it has not moved for 8 paints. */
    const track = async (act, id = "F1") => {
        const seen = [];
        let done = false, err = null;
        Promise.resolve().then(act).catch((e) => { err = e; }).finally(() => { done = true; });
        for (let still = 0, n = 0; still < 8 && n < 600; n++) {
            await painted();
            const y = at(id);
            still = done && seen.length && seen[seen.length - 1] === y ? still + 1 : 0;
            seen.push(y);
        }
        if (err) throw err;
        return seen;
    };
    const wheel = (dy) => {
        const r = body().getBoundingClientRect();
        win.windowUtils.sendWheelEvent(r.left + r.width / 2, r.top + r.height / 2, 0, dy, 0, win.WheelEvent.DOM_DELTA_PIXEL, 0, 0, 0, 0);
    };
    const held = (seen, y, what) => assert.isTrue(seen.every((v) => v !== null && Math.abs(v - y) <= 1), what + ": the row stays at " + y + " px at every paint, seen " + JSON.stringify([...new Set(seen)]) + " (" + see() + ")");
    const command = (b) => {
        const ev = doc.createEvent("XULCommandEvent");
        ev.initCommandEvent("command", true, true, win, 0, false, false, false, false, 0, null, 0);
        b.dispatchEvent(ev);
    };
    const toFeeds = async () => {
        command(jump("feeds"));
        await settle(() => Math.abs(at()) <= 1 && cv.getRow(cv.selection.focused).id === "F1", "the Feeds row at the top of the pane");
        // The row is selected at the click, under a still copy of both panes until the feeds' items are there (lib/list-hold.ts).
        await settle(() => !cv.domEl.querySelector(":scope > .wv-list-held"), "the still copy gone");
        await track(() => {});
    };
    const mkFeed = async (name) => {
        const f = /** @type {any} */ (new Zotero.Feed());
        f.name = name; f.description = "";
        f.url = "https://wv-jump-room.invalid/" + Zotero.Utilities.randomString() + ".xml";
        f.refreshInterval = 24 * 60; f.cleanupReadAfter = 60; f.cleanupUnreadAfter = 90;
        // Checked just now: the scheduler leaves it alone (feed-erase-refresh.spec.js).
        f._set("_feedLastCheck", Zotero.Date.dateToSQL(new Date(), true));
        await f.saveTx({ skipSelect: true });
        feeds.push(f);
        return f;
    };
    const drop = async (o) => { try { if (Zotero.Libraries.exists(o.libraryID)) await o.eraseTx(); } catch (e) {} };
    const major = () => String(Services.appinfo.version).split(".")[0];
    const shot = async (state, put) => {
        const out = Services.env.get("WV_TEST_OUT");
        if (!out) return;
        const dir = PathUtils.join(out, "jumproom");
        await IOUtils.makeDirectory(dir, { createAncestors: true });
        for (const dark of [0, 1]) {
            Services.prefs.setIntPref(DARK, dark);
            await wvT.sleep(350);   // fixed-wait: the theme and the layout settle before the picture.
            if (put) { put(); await wvT.sleep(150); }   // fixed-wait: the rows of the new place are drawn.
            const r = colPane().getBoundingClientRect();
            const bmp = await win.browsingContext.currentWindowGlobal.drawSnapshot(new win.DOMRect(r.left, r.top, r.width + 240, r.height), 1, "white");
            const c = doc.createElementNS("http://www.w3.org/1999/xhtml", "canvas");
            c.width = bmp.width; c.height = bmp.height;
            c.getContext("2d").drawImage(bmp, 0, 0);
            const blob = await new Promise((r2) => c.toBlob(r2));
            await IOUtils.write(PathUtils.join(dir, state + "-" + (dark ? "dark" : "light") + "-z" + major() + ".png"), new Uint8Array(await blob.arrayBuffer()));
        }
        Services.prefs.clearUserPref(DARK);
        await track(() => {});
    };

    before(async function () {
        feeds.length = colls.length = 0;   // a rerun alone runs this again: the first pass's are erased
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        for (const m of ["_wvJrPlace", "_wvJrRelease", "_wvJrRoomOf", "_bmPlaceRowTop", "_wvLjShowAll", "_wvLjFold"]) wvT.method(m);
        win = Zotero.getMainWindow();
        doc = win.document;
        for (const p of [LAYOUT, FT_PREF, OPEN_PREF, GF_PREF]) had[p] = B.prefHasUserValue(p) ? Zotero.Prefs.get(p) : undefined;
        Zotero.Prefs.set(LAYOUT, "button");
        Zotero.Prefs.set(FT_PREF, false);
        Zotero.Prefs.clear(GF_PREF);
        cv = win.ZoteroPane.collectionsView;
        for (let i = 0; i < 60; i++) {
            const c = /** @type {any} */ (new Zotero.Collection());
            c.name = "Pebbles " + String(i).padStart(2, "0");
            c.libraryID = LIB();
            await c.saveTx({ skipSelect: true });
            colls.push(c);
        }
        await mkFeed("Journal of Falling Pebbles");
        await mkFeed("Letters on Wet Sand");
        if (!Zotero.Users.getCurrentUserID()) await Zotero.Users.setCurrentUserID(1);
        if (!Zotero.Users.getName(Zotero.Users.getCurrentUserID())) await Zotero.Users.setName(Zotero.Users.getCurrentUserID(), "Name");
        group = /** @type {any} */ (new Zotero.Group());
        // A made-up id below 1,000,000: never one of the maintainer's real groups.
        group.id = Zotero.Utilities.rand(100000, 1000000); group.name = "Pebble group"; group.description = "";
        group.editable = true; group.filesEditable = true; group.version = 1; group.archived = false;
        await group.saveTx();
        await settle(() => idx("F1") >= 0 && idx("HG") >= 0 && idx("C" + colls[59].id) >= 0 && jump("feeds") && !jump("feeds").hasAttribute("hidden"), "fixture: the rows and the jumps", 15000);
        await wv._wvLjShowAll(win, colPane());
        await settle(() => cv.isContainerOpen(idx("L" + LIB())) && cv.isContainerOpen(idx("F1")), "fixture: every section open");
        await settle(() => jw().innerElem.offsetHeight > body().clientHeight + 200, "fixture: the list higher than the pane");
    });

    after(async function () {
        if (!wv || !cv) return;
        Services.prefs.clearUserPref(DARK);
        try { wv._wvJrRelease(jw()); } catch (e) {}
        for (const o of [...feeds, ...(group ? [group] : []), ...colls]) await drop(o);
        for (const p of Object.keys(had)) { if (had[p] === undefined) Zotero.Prefs.clear(p); else Zotero.Prefs.set(p, had[p]); }
        // fixed-wait: a cap on Zotero's selectWait (it can wait for a select event that never comes), not a wait.
        try { await Promise.race([win.ZoteroPane.collectionsView.selectLibrary(LIB()), wvT.sleep(4000)]); } catch (e) {}
    });

    afterEach(() => { try { body().style.removeProperty("max-height"); } catch (e) {} });

    it("the Feeds jump: its row at the top although the list ends before; only empty pane below, no new row", async () => {
        // fixed-wait: a cap on Zotero's selectWait, not a wait.
        await Promise.race([cv.selectLibrary(LIB()), wvT.sleep(4000)]);
        jw().scrollTo(0);
        await shot("a-before");
        const rows = cv.rowCount, end = pos(idx("F1")) - (jw().innerElem.offsetHeight - body().clientHeight);
        assert.isAbove(end, 100, "fixture: without the room the row stops well under the top");
        await toFeeds();
        assert.isAtLeast(room(), 1, "there is room under the list");
        assert.equal(cv.rowCount, rows, "no row added");
        assert.equal(jw()._getItemCount(), rows);
        // The empty part is the tree's own empty end, as below a short list.
        const r = body().getBoundingClientRect();
        assert.equal(doc.elementFromPoint(r.left + 60, r.bottom - 12), body(), "over the room the pointer is over the tree's body");
        await shot("b-clicked");
    });

    it("the wheel down: nothing moves; up, in many small steps: the list follows, never more than the wheel's own step; the room only shrinks, and at the end the tree is Zotero's", async () => {
        await toFeeds();
        const rooms = [room()];
        held(await track(async () => { for (let i = 0; i < 12; i++) { wheel(15); await painted(); } }), 0, "wheel down");
        assert.equal(room(), rooms[0], "the room did not grow");
        const need = room();
        let last = 0;
        for (let i = 0; i < 400 && room() > 0; i++) {
            const seen = await track(() => wheel(-15));
            for (const y of seen) {
                assert.isAtLeast(y, last - 0.6, "step " + i + ": up only, seen " + JSON.stringify(seen));
                assert.isAtMost(y - last, 16, "step " + i + ": no more than the wheel's 15 px, seen " + JSON.stringify(seen) + " (" + see() + ")");
                last = Math.max(last, y);
            }
            assert.isAbove(seen[seen.length - 1], 0, "the wheel moves the list");
            rooms.push(room());
            if (i === 3) await shot("c-scrolled-up");
            // Back down in the middle: it stops where the room now ends, never back at the top.
            if (i === 5) held(await track(async () => { for (let k = 0; k < 4; k++) { wheel(15); await painted(); } }), last, "wheel down on the way");
        }
        assert.deepEqual(rooms, [...rooms].sort((a, b) => b - a), "the room only shrinks");
        assert.isAtLeast(last, need - 16, "it was gone when the list filled the pane, not before");
        assert.equal(room(), 0);
        assert.deepEqual(own(), [], "Zotero's own scrollTo and update again");
        assert.equal(jw().innerElem.style.marginBottom, "");
        // The step that used the last of the room may go on into the list by what was left of it.
        const above = () => body().scrollHeight - body().clientHeight - body().scrollTop;
        assert.isAtMost(above(), 15, "the view at the list's end, less one step of the wheel");
        const end = await track(async () => { for (let i = 0; i < 4; i++) { wheel(15); await painted(); } });
        assert.isAtMost(Math.abs(above()), 1, "down again: the list's end is the end");
        assert.isAtLeast(end[end.length - 1], last - 16, "not back at the top");
    });

    it("a feed selected, the arrow keys, a feed added and removed, the tree read again, another section folded, the pane resized, the tree hidden and shown: the row keeps its place at every paint", async () => {
        await toFeeds();
        // fixed-wait: a cap on Zotero's selectWait, not a wait.
        held(await track(() => Promise.race([cv.selectByID("L" + feeds[0].libraryID), wvT.sleep(4000)])), 0, "a feed selected");
        const key = (k) => body().dispatchEvent(new win.KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true }));
        held(await track(async () => { key("ArrowDown"); await wvT.sleep(150); key("ArrowUp"); }), 0, "the arrow keys");   // fixed-wait: Zotero's select after a key is debounced.
        let more = null;
        const before = room();
        held(await track(async () => { more = await mkFeed("Annals of Slow Water"); }), 0, "a feed added");
        await settle(() => idx("L" + more.libraryID) >= 0, "the new feed's row");
        assert.isBelow(room(), before, "less room is needed");
        held(await track(() => drop(more)), 0, "a feed removed");
        await settle(() => room() === before, "the same room again");
        held(await track(() => cv.reload()), 0, "the tree read again");
        held(await track(() => cv.refreshRow ? cv.tree.invalidate() : null), 0, "every row drawn again");
        held(await track(() => wv._wvLjFold(cv, "lib")), 0, "My Library folded above");
        held(await track(() => cv.toggleOpenState(idx("L" + LIB()))), 0, "and opened");
        const h = body().clientHeight;
        for (const d of [120, 60, 0]) {
            held(await track(() => { if (d) body().style.maxHeight = (h - d) + "px"; else body().style.removeProperty("max-height"); }), 0, "the pane " + d + " px lower");
            // max-height leaves the tree's own padding out, which clientHeight counts.
            if (d) assert.isBelow(body().clientHeight, h - d + 20, "fixture: lower");
            else assert.equal(body().clientHeight, h, "fixture: its own height again");
        }
        const box = body().parentElement, disp = box.style.display;
        await track(async () => { box.style.display = "none"; await painted(); await painted(); box.style.display = disp; });
        assert.isAtMost(Math.abs(at()), 1, "hidden and shown again (" + see() + ")");
        // A tab of the window in front, then the library again.
        await wv._wvPeopleTabOpen(win, {});
        await wvT.sleep(200);   // fixed-wait: the other tab in front for a while.
        wv._wvPeopleTabClose(win);
        win.Zotero_Tabs.select("zotero-pane");
        // Seen, not only measured: a hidden tree has every rectangle at 0.
        await settle(() => body().clientHeight > 0 && Math.abs(at()) <= 1 && room() === before, "a tab switch and back");
        held(await track(() => {}), 0, "and it stays there");
        // Scrolled up a little first, the row keeps THAT place.
        await track(() => wheel(-30));
        const y = at();
        assert.isTrue(y > 10 && y < 60, "fixture: scrolled up a little, " + y + " px (" + see() + ")");
        held(await track(() => wv._wvLjFold(cv, "lib")), y, "scrolled up, then My Library folded");
        held(await track(() => cv.toggleOpenState(idx("L" + LIB()))), y, "and opened");
    });

    it("Zotero's own scroll to a row works with the room, up and down, and a page up empties it", async () => {
        await toFeeds();
        const top = body().scrollTop;
        jw().scrollToRow(idx("L" + feeds[1].libraryID));
        assert.equal(body().scrollTop, top, "a row in view: no scroll");
        jw().scrollToRow(idx("F1"), true);
        assert.equal(body().scrollTop, top, "asked to put the row at the top: there it is, no clamp");
        jw().scrollToRow(idx("F1") - 1);
        await painted();
        assert.isBelow(body().scrollTop, top, "the row above comes in");
        assert.isAbove(room(), 0);
        jw().scrollTo(0);
        await painted();
        assert.equal(body().scrollTop, 0);
        assert.equal(room(), 0, "far from the end: no room");
        assert.deepEqual(own(), []);
        assert.equal(jw().scrollOffset, 0);
    });

    it("the section folded: no empty pane under one row, the list ends at the bottom again", async () => {
        await toFeeds();
        await wv._wvLjFold(cv, "feeds");
        await painted();
        assert.equal(room(), 0, see());
        assert.deepEqual(own(), []);
        assert.isAtMost(Math.abs(body().scrollHeight - body().clientHeight - body().scrollTop), 1, "at the list's end");
        assert.isAbove(at(), body().clientHeight / 2, "the row low in the pane, the rows before it above");
        await cv.toggleOpenState(idx("F1"));
        assert.equal(room(), 0, "opening it by hand adds nothing");
    });

    it("the Group Libraries jump and a bookmark's scroll the same way; My Library needs none; taken away at teardown", async () => {
        command(jump("groups"));
        await settle(() => Math.abs(at("HG")) <= 1 && room() > 0, "the Group Libraries line at the top");
        const last = "L" + feeds[1].libraryID;
        wv._bmPlaceRowTop(cv, last, win);
        await track(() => {}, last);
        const pinned = wv._wvCollPinnedPx(cv, idx(last));
        assert.isAtMost(Math.abs(at(last) - pinned), 1, "a bookmarked feed, the last row: just under its pinned parents (" + pinned + " px; " + see() + ")");
        const had2 = room();
        assert.isAbove(had2, 0);
        wv._wvJrRelease(jw());
        assert.equal(room(), 0);
        assert.deepEqual(own(), []);
        assert.equal(jw().innerElem.style.marginBottom, "");
        assert.isAtMost(Math.abs(body().scrollHeight - body().clientHeight - body().scrollTop), 1, "the list's end again");
        await toFeeds();
        command(jump("lib"));
        await settle(() => body().scrollTop === 0 && room() === 0, "My Library: the very top, no room");
        assert.deepEqual(own(), []);
    });

    it("a picture only: a permanent room at the end of the list, to compare", async () => {
        if (!Services.env.get("WV_TEST_OUT")) return;
        wv._wvJrRelease(jw());
        const end = body().scrollHeight - body().clientHeight, more = Math.round(body().clientHeight - 60);
        const put = () => { jw().innerElem.style.marginBottom = more + "px"; body().scrollTop = end + more; };
        put();
        // Drawn again by the theme's change: put back before each picture's own wait ends.
        await settle(() => { if (body().scrollTop < end + more - 2) put(); return body().scrollTop >= end + more - 2 && idx("F1") >= jw().getFirstVisibleRow() - 1; }, "the list scrolled past its end");
        await shot("e-permanent-room", put);
        assert.isAtLeast(body().scrollTop, end + more - 2, "still there in the picture");
        jw().innerElem.style.removeProperty("margin-bottom");
        jw().scrollTo(0);
    });

    it("many feeds: the row at the top as before, and the tree stays Zotero's", async () => {
        const n = Math.ceil(body().clientHeight / jw().itemHeight) + 4;
        for (let i = 0; i < n; i++) await mkFeed("Pebble news " + String(i).padStart(2, "0"));
        await settle(() => idx("L" + feeds[feeds.length - 1].libraryID) >= 0, "fixture: the feeds' rows", 20000);
        await toFeeds();
        assert.equal(room(), 0);
        assert.deepEqual(own(), []);
        await shot("d-many-feeds");
    });
});
