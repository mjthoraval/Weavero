/* global describe, it, before, after, afterEach, assert, Zotero, Services, IOUtils, PathUtils, wvT */

// The Connections window (src/modules/connections-window.ts) around papers of a group library Zotero has not loaded since its
// start. The papers come from the index in the database, so they are there; Zotero.Items.get THROWS for them
// (UnloadedDataException, xpcom/data/dataObjects.js `get`) until something waits for that library. Read unguarded, the places were
// never worked out and the map kept "Reading…" for good (master's reading of connwin.25, 2026-12-25).
//
// Two libraries: My Library and a throwaway group with a made-up id (as bm-groupid.spec.js). "Not loaded" is stood in for:
// Items.get throws for the group's items until its waitForDataLoad is let go (as cited-by.spec.js "Show more meets a row whose
// library is not loaded yet"). Invented papers only; no request is made.

describe("Weavero — the Connections window, a group library not loaded yet", function () {
    this.timeout(180000);
    const VIEW = "weavero.connectionsView", WHO = ["Aldermoor", "Brissac", "Dunmore", "Eskelund", "Gildenhart", "Hollis", "Iverley", "Jorvik"], LATE = "Quennellsworth";
    const WHAT = ["Falling drops", "Foam edges", "Dimples", "Slow jets", "Late droplets", "Thin rims"], HOW = ["on a curved wall", "at small speed", "near rupture", "in a narrow gap"];
    const REFS = 24, MINE = 6, THEIRS = 14, CITING = 3, ALL = REFS + CITING + 1;
    const Items = /** @type {any} */ (Zotero.Items), own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
    const made = [], errors = [], told = [];
    let wv, win, group, coll, hub, far, refs = [], cites = [], held = null, log = null;

    // The second author of the group's papers is in no index and not printed: known only from the item.
    const work = (i) => ({ who: WHO[i % 8], second: i >= MINE && i < THEIRS ? LATE : WHO[(i * 5 + 3) % 8], year: 1980 + (i * 7) % 40, title: `${WHAT[i % 6]} ${HOW[Math.floor(i / 6) % 4]} in case ${i + 1}` });
    const line = (w) => [`${w.who}, J. ${w.second === LATE ? "et al." : `& ${w.second}, K.`} ${w.year} ${w.title}.`, "J. Test Mech. 310, 11-40."];
    /** A body page, then "References" and a numbered list (connections-window.spec.js). */
    function fixturePDF(title, entries) {
        const esc = (s) => s.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
        const put = (x, y, size, text) => "BT /F1 " + size + " Tf " + x + " " + y + " Td (" + esc(text) + ") Tj ET\n";
        const pages = [put(72, 740, 14, title) + ["We study drops and films, as others did before us.", "The experiments follow the methods of earlier work."].map((t, i) => put(72, 700 - 14 * i, 10, t)).join("")];
        let p = put(72, 740, 12, "References"), y = 715;
        entries.forEach(([a, b], i) => { p += put(72, y, 9, "[" + (i + 1) + "]") + put(94, y, 9, a); y -= 11; p += put(94, y, 9, b); y -= 15; });
        pages.push(p);
        const n = pages.length, font = 3 + 2 * n;
        const objs = ["<< /Type /Catalog /Pages 2 0 R >>", "<< /Type /Pages /Kids [" + pages.map((_p, i) => (3 + i) + " 0 R").join(" ") + "] /Count " + n + " >>",
            ...pages.map((_p, i) => "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 " + font + " 0 R >> >> /Contents " + (3 + n + i) + " 0 R >>"),
            ...pages.map((q) => "<< /Length " + q.length + " >>\nstream\n" + q + "endstream"), "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>"];
        let body = "%PDF-1.4\n";
        const offs = [];
        objs.forEach((o, i) => { offs.push(body.length); body += (i + 1) + " 0 obj\n" + o + "\nendobj\n"; });
        const xref = body.length;
        return body + "xref\n0 " + (objs.length + 1) + "\n0000000000 65535 f \n" + offs.map((o) => String(o).padStart(10, "0") + " 00000 n \n").join("")
            + "trailer\n<< /Size " + (objs.length + 1) + " /Root 1 0 R >>\nstartxref\n" + xref + "\n%%EOF\n";
    }
    async function article(w, libraryID, collections = []) {
        const it = /** @type {any} */ (new Zotero.Item("journalArticle"));
        it.libraryID = libraryID;
        it.setField("title", w.title);
        it.setField("date", String(w.year));
        it.setField("publicationTitle", "Test Journal of Drops");
        it.setCreators([{ creatorType: "author", lastName: w.who, firstName: "J." }, { creatorType: "author", lastName: w.second, firstName: "K." }]);
        if (collections.length) it.setCollections(collections);
        await it.saveTx();
        made.push(it);
        return it;
    }
    async function pdfOf(item, entries) {
        const path = PathUtils.join(PathUtils.tempDir, "wv-conn-away-" + item.id + ".pdf");
        await IOUtils.writeUTF8(path, fixturePDF(item.getField("title"), entries));
        const att = await Zotero.Attachments.importFromFile({ file: Zotero.File.pathToFile(path), parentItemID: item.id });
        await IOUtils.remove(path);
        await Zotero.Fulltext.indexItems([att.id], { complete: true });
        made.push(att);
    }
    async function note(parent) {
        const n = /** @type {any} */ (new Zotero.Item("note"));
        n.libraryID = parent.libraryID;
        n.parentID = parent.id;
        n.setNote("<p>Read.</p>");
        await n.saveTx();
        made.push(n);
    }

    const now = () => wv._wvConnNow(), doc = () => now().win.document, $ = (sel) => doc().querySelector(sel), $$ = (sel) => Array.from(doc().querySelectorAll(sel));
    const plain = (t) => t.replace(/[\u2066-\u2069]/g, ""), spots = () => (now().map.state.scene ? now().map.state.scene.spots : []);
    const until = (f, ms = 30000) => wvT.waitFor(() => { try { return f() || null; } catch (e) { return null; } }, ms, 50);
    const rows = () => $$(".wv-conn-side > .wv-conn-papers > .wv-conn-row:not([data-link])").map((r) => [r.dataset.key, plain(r.textContent)]), rowOf = (it) => (rows().find((r) => r[0] === "i" + it.id) || ["", ""])[1];
    /** All that one sees: the dots and their sizes, the names of the groups, the list. */
    const seen = () => ({ map: [now().map.box.clientWidth, now().map.box.clientHeight], spots: spots().map((s) => [s.key, s.x, s.y, s.r]), words: $$(".wv-conn-word").map((x) => x.textContent).sort(), note: $$(".wv-conn-mapnote").map((x) => x.textContent), rows: rows() });
    /** What the window shows, in words, for a failure. */
    const shows = () => { const e = $(".wv-conn-empty"); return `the map shows ${spots().length} papers${e ? ", “" + plain(e.textContent) + "”" : ""}; the list ${rows().length} rows, ${rows().filter((r) => !r[1]).length} of them empty; logged: ${errors.map((x) => x.split("\n")[0]).join(" / ") || "nothing"}`; };
    const still = async (what) => {
        const ok = await until(() => { const n = now(), b = n.map.box; return n.counted && !n.busy && $("svg") && b.querySelector("svg").getAttribute("viewBox") === `0 0 ${b.clientWidth} ${b.clientHeight}`; }, 60000);
        assert.isOk(ok, what + ": at rest; " + shows());
    };
    async function tell(text) {
        const out = Services.env.get("WV_TEST_OUT");
        told.push(text);
        if (out) { await IOUtils.makeDirectory(out, { createAncestors: true }); await IOUtils.writeUTF8(PathUtils.join(out, "unloaded-z" + String(Services.appinfo.version).split(".")[0] + ".txt"), told.join("\n") + "\n"); }
    }
    async function shut() { if (!now()) return; now().win.close(); assert.isOk(await until(() => !now()), "closed"); }
    /** The height the first window got where 690 is more than the screen has; 0: 690. */
    let high = 0;
    async function open(view) {
        await shut();
        Zotero.Prefs.set(VIEW, view);
        assert.isOk(wv._wvConnOpen(win, hub), "a window");
        assert.isOk(await until(() => now().map), "built");
        // The window takes its own size once more right after it is built (`fit`): ours after that one, or the maps compared differ in height.
        const w = now().win;
        await new Promise((r) => w.setTimeout(r, 0));
        // Asked again when it is not taken: its own size, or the window manager's, may still come after ours.
        const sized = () => $(".wv-conn").clientWidth > 1000 && w.outerHeight === (high || 690);
        for (let i = 0; i < 5 && !sized(); i++) { w.resizeTo(1100, 690); await wvT.waitFor(() => sized() || null, 2000, 50); }
        // The Mac of GitHub gives 677 (768 px less its menu bar and its Dock): as high as it gets there, the same for every map compared.
        if (Zotero.isMac && !high && w.outerHeight < 690) high = w.outerHeight;
        assert.isOk(sized(), "the size asked for: " + w.outerWidth + " x " + w.outerHeight);
        assert.isAtLeast(w.outerHeight, 640, "fixture: high enough for the map and its legend");
    }

    /** The group's items as if never loaded, until `go()`; `fail`: its load ends without them. */
    function hold(fail = false) {
        const lib = /** @type {any} */ (Zotero.Libraries.get(group.libraryID)), ids = new Set(made.filter((x) => x.libraryID === group.libraryID).map((x) => x.id));
        const hadGet = own(Items, "get"), get = Items.get, hadWait = own(lib, "waitForDataLoad"), wait = lib.waitForDataLoad;
        let away = true, let1 = null;
        const gate = new Promise((res) => { let1 = res; });
        held = {
            waits: 0, go: () => { let1(); },
            end: () => { away = false; let1(); if (hadGet) Items.get = get; else delete Items.get; if (hadWait) lib.waitForDataLoad = wait; else delete lib.waitForDataLoad; held = null; },
        };
        const me = held;
        Items.get = function (x) {
            const id = away && (Array.isArray(x) ? x : [x]).find((k) => ids.has(Number(k)));
            if (id) throw new (/** @type {any} */ (Zotero)).Exception.UnloadedDataException("Item " + id + " not yet loaded");
            return get.apply(this, arguments);
        };
        lib.waitForDataLoad = async function (type) {
            if (type !== "item") return wait.apply(this, arguments);
            me.waits++;
            await gate;
            if (fail) throw new Error("wv-test: the library does not load");
            away = false;
        };
        return held;
    }

    before(async function () {
        cites.length = refs.length = 0;   // a rerun alone runs this again: the first pass's are erased
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        const L = wvT.lib();
        for (const m of ["_wvConnOpen", "_wvConnNow", "_wvCbPass", "_wvRefsFlush", "_wvRefsIndexEnsure"]) wvT.method(m);
        win = Zotero.getMainWindow();
        try { L.wvClearTimeout(wv._wvCbPassT); wv._wvCbPassT = null; } catch (e) {}
        const my = Zotero.Libraries.userLibraryID;
        let id;
        do { id = Zotero.Utilities.rand(100000, 1000000); } while (Zotero.Groups.getLibraryIDFromGroupID(id));
        assert.isBelow(id, 1000000, "a made-up id, in the throwaway range");
        group = /** @type {any} */ (new Zotero.Group());
        Object.assign(group, { id, name: "WV-TEST not loaded", description: "", editable: true, filesEditable: true, version: Zotero.Utilities.rand(1000, 10000), archived: false });
        await group.saveTx();
        coll = /** @type {any} */ (new Zotero.Collection({ libraryID: group.libraryID, name: "WV-TEST Jets" }));
        await coll.saveTx();
        hub = await article({ who: "Norwood", second: "Eskelund", year: 2014, title: "Drops that float on their own air film" }, my);
        for (let i = 0; i < THEIRS; i++) refs.push(await article(work(i), i < MINE ? my : group.libraryID, i >= MINE && i < THEIRS - 1 ? [coll.id] : []));
        for (let k = 0; k < CITING; k++) cites.push(await article({ ...work(40 + k), second: LATE, year: 2016 + k }, group.libraryID));
        // In none of the center's own lists, whose rows know their years: linked through the papers that cite the center.
        far = await article({ ...work(60), second: LATE }, group.libraryID);
        await pdfOf(hub, Array.from({ length: REFS }, (_x, i) => line(work(i))));
        // The group's papers cite the center, and some of what it cites.
        for (let k = 0; k < CITING; k++) await pdfOf(cites[k], [line({ who: "Norwood", second: "Eskelund", year: 2014, title: "Drops that float on their own air film" }), ...Array.from({ length: 10 - 2 * k }, (_x, i) => line(work(2 + i * 2))), line({ ...work(60), second: LATE })]);
        for (let k = 0; k < 3; k++) await note(refs[MINE + 1]);
        await note(refs[MINE + 2]);
        await note(refs[1]);
        // The main window's item pane has another paper: with the center's, its Connections section asks for the library too, for a row of its
        // own, before or after this window's asks are counted (5 of 6 runs, 2026-12-30).
        await win.ZoteroPane.selectItem((await article({ who: "Quistgaard", second: "Rasmund", year: 2001, title: "A paper that nothing is linked to" }, my)).id);
        await wv._wvRefsIndexEnsure();
        await wv._wvRefsFlush();
        const idle = () => wvT.waitFor(() => !wv._wvCbRunning, 120000, 50);
        await idle();
        await wv._wvCbPass("spec");
        await idle();
        // Not the table a window of the spec before may have left: it is good for 30 s, whatever came since.
        wv._wvConnForget();
        log = Zotero.logError;
        Zotero.logError = function (e) { errors.push(String(e && /** @type {any} */ (e).message) + "\n" + String(e && /** @type {any} */ (e).stack).split("\n").slice(0, 5).join("\n")); return log.apply(Zotero, arguments); };
    });
    afterEach(async function () { if (held) held.end(); errors.length = 0; await shut(); });
    after(async function () {
        if (log) Zotero.logError = log;
        Zotero.Prefs.clear(VIEW);
        await wvT.erase(...made.slice().reverse());
        try { await coll.eraseTx(); } catch (e) {}
        try { await group.eraseTx(); } catch (e) {}
    });

    for (const [name, view] of [["Through Time", "time"], ["the distance by years", " cited years linked"], ["the size by notes", " notes ways linked"], ["the position by collection", " cited ways collection"]]) {
        it(name + ": drawn at once with what is known, then as if the library had been there", async function () {
            // First without the library: the rows keep their words from one window to the next.
            const theirs = refs[MINE + 1];
            const st = hold();
            await open(view);
            await until(() => spots().length === ALL && rows().length === ALL, 10000);
            await tell(name + ", library held back: " + shows());
            assert.lengthOf(spots(), ALL, "drawn before the library is there; " + shows());
            assert.deepEqual(rows().filter((r) => !r[1]), [], "no empty row");
            assert.include(rowOf(theirs), theirs.getField("title"), "the title, from the index");
            assert.include(rowOf(cites[0]), cites[0].getField("title"), "of a citing paper too");
            assert.include(rowOf(far), far.getField("title"), "and of one linked through others");
            assert.strictEqual(now().round.year(now().round.find("i" + far.id)), work(60).year, "its year");
            assert.isAbove(st.waits, 0, "the library is asked for");
            assert.lengthOf($$(".wv-conn-mapnote"), 0, "nothing is said of notes not read");
            const n = st.waits;
            for (let k = 0; k < 3; k++) { wv._wvConnDraw(); await still("drawn again"); }
            assert.strictEqual(st.waits, n, "asked for once");

            st.go();
            for (const it of [far, theirs, cites[0]]) assert.isOk(await until(() => rowOf(it).includes(LATE), 10000), "its words, once the library is there: “" + rowOf(it) + "”; " + shows());
            await still("the library there");
            const got = seen();
            assert.deepEqual(errors, [], "no error");
            await tell(name + ", library there: " + shows());
            st.end();
            await open(view);
            await still("all loaded");
            assert.deepEqual(got, seen(), "as if it had been there");
            assert.lengthOf(got.spots, ALL);
        });
    }

    it("the list's orders, a paper selected and the filter: no error, then the right words", async function () {
        await open("matters");
        await still("all loaded");
        const st = hold(), theirs = refs[MINE + 1];
        await open("matters");
        await until(() => spots().length === ALL, 10000);
        for (const sort of ["new", "notes", "near"]) {
            $(".wv-conn-side-head .wv-conn-choice").dispatchEvent(new (now().win.MouseEvent)("click", { bubbles: true, cancelable: true, button: 0 }));
            const mi = await until(() => $(`menupopup [data-wv-conn-choice="${sort}"]`), 5000);
            assert.isOk(mi, "the entry " + sort);
            mi.doCommand();
            const pop = mi.closest("menupopup");
            pop.hidePopup();
            await until(() => !pop.isConnected || pop.state === "closed", 5000);
            await still(sort);
            assert.lengthOf(rows(), ALL, sort);
            if (sort !== "new") continue;
            const years = rows().map((r) => now().round.year(now().round.find(r[0])));
            assert.deepEqual(years, years.slice().sort((a, b) => b - a), "the newest first, from the index");
        }
        const find = async (text) => { const i = $(".wv-conn-find > input"); i.focus(); i.value = text; i.dispatchEvent(new (now().win.Event)("input", { bubbles: true })); };
        await find(theirs.getField("title"));
        assert.isOk(await until(() => now().pass.length === 1, 5000), "found by its title: " + now().pass.length);
        // Known only from the items.
        await find(LATE);
        assert.isOk(await until(() => !now().busy && now().pass.length < THEIRS - MINE, 5000), "not all known yet");
        st.go();
        assert.isOk(await until(() => now().pass.length === THEIRS - MINE + CITING + 1, 10000), "found once the library is there: " + now().pass.length);
        await find("");
        assert.isOk(await until(() => now().pass.length === ALL, 10000), "all again");
        await still("all again");
        assert.deepEqual(errors, []);
        await shut();

        // Selected before its library is there: the card follows; the legend says its lines, in the place of the center's.
        st.end();
        const st2 = hold();
        await open("matters");
        await until(() => spots().length === ALL, 10000);
        wv._wvConnSelect("i" + theirs.id);
        await still("selected");
        assert.include($(".wv-conn-card-title").textContent, theirs.getField("title"));
        st2.go();
        assert.isOk(await until(() => $(".wv-conn-card-of").textContent.includes(LATE), 10000), "the card's authors: " + $(".wv-conn-card-of").textContent);
        await still("the library there");
        assert.include($('.wv-conn-legend [data-row="lines"]').textContent, theirs.getCreators()[0].lastName, "its name, now that it is known");
        assert.deepEqual(errors, []);
    });

    it("a library that does not load: what is known stays, it is not asked for again and again", async function () {
        const st = hold(true), theirs = refs[MINE + 1];
        st.go();
        await open(" notes ways collection");
        await until(() => spots().length === ALL, 10000);
        await still("without it");
        assert.lengthOf(spots(), ALL, shows());
        assert.include(rowOf(theirs), theirs.getField("title"));
        const n = st.waits;
        for (let k = 0; k < 4; k++) { wv._wvConnDraw(); await still("drawn again"); }
        assert.strictEqual(st.waits, n, "not asked again");
        assert.deepEqual(errors, []);
    });

    it("closed and opened again before the closed one is put away: the new window asks for the library itself", async function () {
        const st = hold(true);
        st.go();
        await open(" notes ways collection");
        await until(() => spots().length === ALL, 10000);
        await still("without it");
        const n = st.waits, was = now().win;
        assert.strictEqual(n, 1, "asked for once");
        // What a closed window leaves is put away in a task of its own; here the next one opens in the same task as the close.
        was.close();
        assert.isTrue(was.closed, "closed at once");
        assert.isOk(wv._wvConnOpen(win, hub), "a window");
        assert.isOk(await until(() => now().map && now().win !== was), "a new one, built");
        await until(() => spots().length === ALL, 10000);
        await still("the new one");
        assert.strictEqual(st.waits, n + 1, "asked for once more");
        assert.deepEqual(errors, []);
    });
});
