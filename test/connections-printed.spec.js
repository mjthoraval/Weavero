/* global describe, it, before, after, assert, Zotero, Services, PathUtils, IOUtils, wvT */

// A work in no library on the Connections window's map: its box and its row in the list begin with who and when, as
// a paper of the library (src/lib/conn-box.ts wvBoxHead; MJT 2026-12-27, "I cannot see the year of publication in the
// popup": the printed text alone was shown, cut after three lines just before its year).
//
// LEE is the reference MJT pointed at; all else is invented. HUB and six papers that cite it have the same five references, in the indexes
// alone. No request leaves. With WV_TEST_OUT: pictures in <WV_TEST_OUT>/connections/printed-<state>-<light|dark>-z<major>.png.

describe("Weavero — the Connections window, a work in no library", function () {
    this.timeout(180000);
    const DARK = "ui.systemUsesDarkTheme", AUTO = "weavero.citedByOnlineAuto", auto = Zotero.Prefs.get(AUTO), ATT = 1750000000, was = {}, written = [], made = [];
    const LEE = "[49] T.M. Lee, T.G. Kang, J.S. Yang, Gap adjustable molten metal DoD inkjet system with cone-shaped piston head, J. Manuf. Sci. Eng. 130 (2008) 031113.";
    // [the entry, who and when, what follows in its box, in its row, and where it says it came out]: the title when it is read, else the printed text
    // without its number, and without its authors when all of them are said before it (src/lib/ref-form.ts wvRefRead); the row says where it was
    // published, when that alone is read.
    const bare = (t) => t.replace(/^\[\d+\] /, "");
    const WORKS = [[LEE, "Lee et al. 2008", "Gap adjustable molten metal DoD inkjet system with cone-shaped piston head", undefined, "J. Manuf. Sci. Eng. 130, 031113"], ["[50] M.J. Thoranel, Z. Bee, Invented drops on a soft solid, J. Test Mech. 1 (2001) 3-9.", "Thoranel and Bee 2001", "Invented drops on a soft solid", undefined, "J. Test Mech. 1, 3\u20139"],
        ["[51] O. Farrowby, Lett. Films 12, 45 (1981).", "Farrowby 1981", "Lett. Films 12, 45 (1981).", "Lett. Films 12, 45"],
        ["[52] K. Yarrow, Drops and films of the invented kind (Invented Press, Paris, 1959).", "Yarrow 1959"],
        ["[53] Quillby, E., 1974. Invented drops that never land. Invented Press.", "Quillby 1974", "Invented drops that never land", undefined, "Invented Press."],
        // As it is shown (src/lib/ref-shown.ts): the surname, not "Mette 1950"; its own year, not that of its title.
        ["[54] Mette Umberley and Zora Bee. 1950. Invented drops and films. Test Mind 59, 433-460.", "Umberley and Bee 1950", "Invented drops and films", undefined, "Test Mind 59, 433\u2013460"],
        ["[55] P. Underhay, The winter of 1905 and its drops, J. Test Mech. 14, 63 (2008).", "Underhay 2008", "The winter of 1905 and its drops", undefined, "J. Test Mech. 14, 63"],
        // Its year alone; its name alone, the text says the years; its text alone.
        ["[56] See the report of the Invented Group, Test Lett. 18, 75 (1981).", "1981"], ["[57] J. Ondry, Invented drops of 1905 and films of 1921, unpublished.", "Ondry"],
        ["[58] See the films of 1905 and the drops of 1921 of the Invented Group.", ""]]
        .map(([text, who, title, row, at]) => [text, who, title || bare(text), row || title || bare(text), at || ""]);
    // In the six papers' lists alone, not in HUB's own: its first number that looks like a year is a page (found by a reader, 2026-12-27).
    const FAR = "[59] J. Farwell, K. Parrow, Drops on invented walls. J. Test 40, 1904-1907, 2007.";
    let wv, L, win, lib, rix, ix;

    const until = (f, what, ms = 30000) => wvT.waitFor(() => { try { return f() || null; } catch (e) { return null; } }, ms, 20).then((r) => { assert.isOk(r, what); return r; });
    const now = () => wv._wvConnNow(), $ = (sel) => now().win.document.querySelector(sel), plain = (t) => t.replace(/[\u2066-\u2069]/g, "").replace(/\s+/g, " ").trim(), said = (sel) => ($(sel) ? plain($(sel).textContent) : "");
    const state = () => now().map.state, still = (what = "at rest") => until(() => { const n = now(); return n && n.map && n.round && n.round.whole && !n.busy && n.map.state.scene; }, what, 60000);
    /** The place on the map of the work whose entry is `text`: known by its words, which are read after the map is drawn. */
    const nodeOf = (text) => { const R = now().round; return Array.from(state().at.keys(), (k) => R.find(k)).filter((i) => i >= 0).map((i) => R.node(i)).find((n) => n.tip === text); };
    async function point(text) {
        const n = await until(() => nodeOf(text), "on the map: " + text), s = state().at.get(n.key), box = now().map.box, b = box.getBoundingClientRect();
        box.dispatchEvent(new (now().win.MouseEvent)("mousemove", { bubbles: true, clientX: b.left + s.x, clientY: b.top + s.y }));
        await until(() => state().lit === n.key && !$(".wv-conn-tip").hidden, "its box");
        return n;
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
            await IOUtils.write(PathUtils.join(dir, `printed-${name}-${dark ? "dark" : "light"}-z${String(Services.appinfo.version).split(".")[0]}.png`), new Uint8Array(await blob.arrayBuffer()));
        }
        Services.prefs.clearUserPref(DARK);
        await wvT.sleep(200);   // fixed-wait: the theme back.
    }

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        L = wvT.lib();
        for (const m of ["_wvConnOpen", "_wvConnNow", "_wvConnForget", "_wvCbEntWrite", "_wvCbFlush", "_wvRefsFlush", "_wvPeopleGet"]) wvT.method(m);
        win = Zotero.getMainWindow();
        try { L.wvClearTimeout(wv._wvCbPassT); wv._wvCbPassT = null; } catch (e) {}
        Zotero.Prefs.set(AUTO, false);
        lib = Zotero.Libraries.userLibraryID;
        const papers = [["Norwood", "2026", "Drops that leave a heated nozzle"], ...["a", "b", "c", "d", "e", "f"].map((c, k) => ["Reader" + c, String(2020 + k), "Reading case " + c + " of drops and nozzles"])];
        for (const [who, year, title] of papers) {
            const it = new Zotero.Item("journalArticle");
            it.libraryID = lib;
            for (const [f, v] of [["title", title], ["date", year], ["DOI", "10.5555/wv-printed-" + who.toLowerCase()]]) it.setField(f, v);
            it.setCreators([{ creatorType: "author", lastName: who, firstName: "A." }]);
            await it.saveTx({ skipSelect: true });
            made.push(it);
        }
        await wv._wvRefsIndexEnsure();
        await wv._wvCbFlush();
        await wvT.waitFor(() => !wv._wvCbRunning, 120000, 50);
        await wv._wvRefsFlush();
        Object.assign(was, { ix: wv._wvCbIx, rix: wv._wvRefsIx });
        for (const m of ["_wvCbFlush", "_wvPeopleGet"]) was[m] = Object.getOwnPropertyDescriptor(wv, m);
        wv._wvCbFlush = async () => {};
        wv._wvPeopleGet = async () => ({ meta: { count: 0, next_cursor: null }, results: [] });
        rix = L.wvRefIndexNew();
        ix = L.wvCbIndexNew();
        for (const [k, [who, year, title]] of papers.entries()) L.wvRefIndexPut(rix, { id: made[k].id, lib, title, date: year, first: who, DOI: "10.5555/wv-printed-" + who.toLowerCase(), pdf: true });
        const hub = "[1] A. Norwood, Drops that leave a heated nozzle. J. Test Mech. 12, 34 (2026). doi:10.5555/wv-printed-norwood";
        for (const [k, it] of made.entries()) {
            const rec = { s: "ft:1:" + (k + 1), src: "ft", p: it.id, l: lib, g: 1, c: [] };
            L.wvCbPut(ix, ATT + k, rec);
            written.push(ATT + k);
            await wv._wvCbEntWrite(ATT + k, rec, [...(k ? [hub] : []), ...WORKS.map((w) => w[0]), ...(k ? [FAR] : [])], async () => {});
        }
        wv._wvCbIx = ix;
        wv._wvRefsIx = rix;
        wv._wvCbWorksCache = null;
        wv._wvConnForget();
        wv._wvConnOpen(win, made[0]);
        await until(() => now() && now().round && now().round.whole, "the map", 60000);
        now().win.resizeTo(1300, 860);
        await wvT.sleep(500);   // fixed-wait: the window's new size.
        await still();
    });
    after(async function () {
        try { Services.prefs.clearUserPref(DARK); } catch (e) {}
        try { if (now()) now().win.close(); } catch (e) {}
        Zotero.Prefs.set(AUTO, auto);
        Zotero.Prefs.clear("weavero.connectionsView");
        for (const m of ["_wvCbFlush", "_wvPeopleGet"]) { if (was[m]) Object.defineProperty(wv, m, was[m]); else delete wv[m]; }
        if (Object.hasOwn(was, "ix")) { wv._wvCbIx = was.ix; wv._wvRefsIx = was.rix; }
        wv._wvCbWorksCache = null;
        wv._wvConnForget();
        for (const a of written) wv._wvCbEntRemove(a);
        if (made.length) await wvT.erase(...made);
    });

    for (const [k, [text, who, title, , at]] of WORKS.entries()) it("its box: " + (who ? who + ", then " : "") + (title === bare(text) ? "the printed text without its number" : "the title"), async function () {
        const n = await point(text);
        assert.strictEqual(said(".wv-conn-box-who"), who);
        assert.strictEqual(n.cite, /^\d*$/.test(who) ? "" : who, "the name beside its dot: a year alone is none");
        assert.strictEqual(said(".wv-conn-box-title"), title);
        assert.strictEqual(said(".wv-conn-tip > .wv-ref-where"), at, "under the title; the printed text says it itself");
        assert.strictEqual($(".wv-conn-box-dot").dataset.wvRefsKind, "web");
        // With no first line the text is the head, and these words are under it (connections-box.ts wvConnBoxDraw).
        assert.strictEqual(said(who ? ".wv-conn-box-lib" : ".wv-conn-box-under"), "not in my libraries", "on the first line, as for a paper of the library");
        const b = $(".wv-conn-tip").getBoundingClientRect(), w = who && $(".wv-conn-box-who").getBoundingClientRect(), R = now().round;
        assert.notMatch(wv._wvConnShort(R, R.find(n.key), true), /^\d*$/, "it has a name in the words of another");
        if (who) assert.isTrue(w.top - b.top < 12 && w.right <= b.right, "the year is in the first line, inside the box");
        if (!k || k === 4 || !who) await shot(!k ? "lee" : k === 4 ? "title" : "alone");
    });

    it("a work that only the user's other papers cite stands, and is sorted, at the year its box says", async function () {
        const n = await point(FAR), R = now().round, i = R.find(n.key);
        assert.strictEqual(said(".wv-conn-box-who"), "Farwell and Parrow 2007");
        assert.isFalse(R.rowsAt.has(i), "fixture: not in the center's own lists");
        assert.strictEqual(R.cited(i).year, 1904, "it is still matched by the first one");
        assert.strictEqual(R.year(i), 2007, "its place by the years, and the order Newest");
        for (const [text] of WORKS) { const w = await until(() => nodeOf(text), text); assert.strictEqual(R.year(R.find(w.key)), w.year, "as its box: " + text); }
    });

    it("every dot has a name on the map: who and when, else the start of its printed text", async function () {
        for (const [text, who] of WORKS) {
            const n = await until(() => nodeOf(text), text), s = await until(() => state().scene.spots.find((x) => x.key === n.key && x.name), "its dot has a name: " + text);
            if (who && !/^\d+$/.test(who)) assert.strictEqual(s.name, who);
            else { assert.lengthOf(Array.from(s.name), 28, s.name); assert.isTrue(bare(text).startsWith(s.name.slice(0, -1)), s.name); }
        }
    });

    it("the lists of a selected paper: two lines where the journal is known, or for the center; else one", async function () {
        const row = await until(() => Array.from(now().win.document.querySelectorAll(".wv-conn-side .wv-conn-papers > .wv-conn-row")).find((r) => /^Readera 2020/.test(plain(r.querySelector("[data-wv-ref]").textContent))), "the row of a paper that cites them");
        const part = () => $('.wv-conn-part[data-kind="references"]'), press = (el) => el.dispatchEvent(new (now().win.MouseEvent)("click", { bubbles: true, cancelable: true, button: 0 }));
        press(row);
        try {
            press(await until(() => part().querySelector(".wv-conn-part-all"), "its references"));
            const high = await until(() => { const h = Array.from(part().querySelectorAll(".wv-conn-row"), (r) => [r.children.length === 2, r.getBoundingClientRect().height, plain((r.querySelector(".wv-ref-where") || r.querySelector("[data-wv-ref]")).textContent), plain(r.querySelector("[data-wv-ref]").textContent)]); return h.length === WORKS.length + 2 && h; }, "all of them: the center, those of the center, and one more");
            assert.isTrue(high.every(([one, h]) => h === (one ? 24 : 40)), JSON.stringify(high));
            // The center has no journal, and a second line that says it is the center.
            const two = high.filter(([one]) => !one), hub = two.filter((h) => /^Norwood 2026/.test(h[3]));
            assert.deepEqual(hub.map((h) => h[2]), [""], "the center: " + JSON.stringify(hub));
            assert.sameMembers(two.filter((h) => !hub.includes(h)).map((h) => h[2]), [...WORKS.map((w) => w[4]).filter((at) => at), "J. Test 40, 1904\u20131907"], "those with a title and a place, and the last one");
        }
        finally { if (now().sel) press($(".wv-conn-card-back")); }
        await still();
    });

    it("the list at the right: the name and the year first in every row, then the title, or where, or the printed text", async function () {
        for (const [text, who, , rest] of WORKS) {
            const n = await until(() => nodeOf(text), text), row = await until(() => $(`.wv-conn-side .wv-conn-papers > .wv-conn-row[data-key="${n.key}"]`), "its row");
            assert.strictEqual(plain(row.querySelector("[data-wv-ref]").textContent), (who ? who + " " : "") + rest);
        }
    });

    it("its second line without room: the volume and the pages go whole, then the journal is cut; the words beside stay whole", async function () {
        const side = $(".wv-conn-side"), cut = (el) => el.scrollWidth > el.clientWidth + 1;
        let rows = [];
        // Drawn again when the window changes: asked each time.
        const rowsNow = async () => { rows = []; for (const [text, , , , at] of WORKS) {
            if (!at) continue;
            const n = await until(() => nodeOf(text), text), row = await until(() => $(`.wv-conn-side .wv-conn-papers > .wv-conn-row[data-key="${n.key}"]`), "its row");
            assert.strictEqual(plain(row.querySelector(".wv-ref-where").textContent), at, "all of it is there to be read");
            rows.push(row);
        } };
        await rowsNow();
        /** Of each row at this width: "whole", "journal" (no numbers), "cut" (the journal alone, with its "…"). */
        const look = (px) => {
            side.style.width = px + "px";
            return rows.map((r) => {
                const where = r.querySelector(".wv-ref-where"), pub = where.querySelector(".wv-ref-pub"), nums = where.querySelector(".wv-ref-nums"), b = where.getBoundingClientRect(), said1 = px + ": " + where.textContent;
                assert.isBelow(pub.getBoundingClientRect().top, b.bottom - 8, said1 + ": the journal on the line");
                if (nums) {
                    const q = nums.getBoundingClientRect(), gone = q.top >= b.bottom - 1;
                    if (!gone) { assert.isFalse(cut(nums) || cut(pub), said1 + ": numbers beside a cut journal, or cut themselves"); assert.isAtMost(q.right, b.right + 1, said1 + ": numbers whole"); return "whole"; }
                }
                for (const el of r.querySelectorAll(".wv-conn-word-of, .wv-conn-row-n")) if (px >= 430) assert.isFalse(cut(el), said1 + ": whole: " + el.textContent);
                return cut(pub) ? "cut" : nums ? "journal" : "whole";
            });
        };
        try {
            assert.deepEqual([...new Set(look(700))], ["whole"], "room for all of it");
            assert.include(look(430), "journal", "the usual width: a journal whole, without its numbers");
            assert.include(look(390), "cut", "less room: the journal is cut");
            assert.notInclude(look(390), "whole", "and no row has its numbers");
        }
        finally { side.style.width = ""; }
        await still();
        await shot("list-usual");
        now().win.resizeTo(940, 860);
        try { await until(() => $(".wv-conn").dataset.size === "less", "the narrow list"); await still(); await shot("list-narrow"); }
        finally { now().win.resizeTo(1300, 860); }
        await until(() => $(".wv-conn").dataset.size === "wide", "its size again");
        await still();
        // Zotero's largest text (View > Font Size): the text of this list follows it, so the line is as high as it.
        const size = Zotero.Prefs.get("fontSize"), px = () => parseFloat(now().win.getComputedStyle($(".wv-conn")).fontSize), small = px();
        Zotero.Prefs.set("fontSize", "1.85");
        try {
            await until(() => px() > small * 1.5, "larger text in this window");
            await still();
            await rowsNow();
            look(700);
            for (const r of rows) {
                const where = r.querySelector(".wv-ref-where").getBoundingClientRect(), pub = r.querySelector(".wv-ref-pub").getBoundingClientRect();
                assert.isTrue(pub.height > 24 && pub.top >= where.top - 1 && pub.bottom <= where.bottom + 1, "nothing of the letters is cut: " + [pub.height, pub.top - where.top, where.bottom - pub.bottom]);
            }
            side.style.width = "";
            await shot("list-largest");
        }
        finally { side.style.width = ""; if (size === undefined) Zotero.Prefs.clear("fontSize"); else Zotero.Prefs.set("fontSize", size); }
        await until(() => Math.abs(px() - small) < 0.5, "its text again");
        await still();
    });
});
