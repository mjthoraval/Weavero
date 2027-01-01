// The overview of a researcher's page uses the height it has (fillroom140, MJT 2026-12-22 15:51, a wide window: "Looks
// like a lot of empty space is wasted"): the works chart first (people-yearhigh.spec.js), then more lines in "Published in"
// and "In collections", shared, the "+N" counting what is still hidden; with less room the lists give way first, the chart
// next, then the part scrolls. (lib/people-works.ts wvPwFit, people-pane.ts wvPpWkFit.) Made-up names; all goes with the file.
/* global wvT */

describe("Weavero — Researchers: the overview's lists show as many as the page has room for", function () {
    this.timeout(120000);
    const PRE = "extensions.zotero.weavero.people.";
    const PREFS = ["split", "split.state", "psplit", "psplit.state"];
    const DARK = "ui.systemUsesDarkTheme";
    const NV = 45, NC = 20, KINDS = ["venues", "collections"], TOTAL = { venues: NV, collections: NC };
    let wv, win, rec, unroom, colls = [];
    const made = [];
    const q = (sel) => { const r = wv._wvPeopleRootOf(win); return r ? r.querySelector(sel) : null; };
    const page = () => q(".wv-pp-main[data-wv-pp-record]");
    const top = () => q(".wv-pp-main > .wv-pp-ptop");
    const track = () => q("[data-wv-pp-track='main']");
    const host = () => q("[data-wv-pp-track='main'] .wv-pp-wkchart");
    const block = (k) => q("[data-wv-pp-track='main'] .wv-pp-wkblock[data-wv-pp-wk='" + k + "']");
    const rows = (k) => Array.from(block(k).querySelectorAll(".wv-pp-wkrow"));
    const plus = (k) => { const b = block(k).querySelector(".wv-pp-wkplus"); return b && b.getClientRects().length ? b : null; };
    const fewer = (k) => block(k).querySelector(".wv-pp-wkfewer");
    const scroller = (k) => block(k).querySelector(".wv-pp-wkscroll");
    const box = (e) => e.getBoundingClientRect();
    const plot = () => Number(host().getAttribute("data-wv-pp-plot"));
    /** What scrolls the Overview: its column, or in one column the whole part. */
    const part = () => { const o = q(".wv-pp-overview"); return o && win.getComputedStyle(o).overflowY === "auto" ? o : top(); };
    const free = () => { const p = part(), end = p === top() ? track() : p.lastElementChild; return box(p).top + p.clientHeight - 12 - (box(end).bottom + p.scrollTop); };
    /** How many lines a list takes: the rows of its first column. */
    const lines = (k) => { const x = box(rows(k)[0]).left; return rows(k).filter((r) => Math.abs(box(r).left - x) < 1).length; };
    const state = () => [plot(), rows("venues").length, rows("collections").length];
    const outDir = () => { try { return Services.env.exists("WV_TEST_OUT") ? PathUtils.join(Services.env.get("WV_TEST_OUT"), "fillroom") : ""; } catch (e) { return ""; } };
    const settle = () => wvT.sleep(200);   // fixed-wait: the ResizeObserver's frame, then the relayout.
    /** The top half `h` px high (null: as high as the page gives it). A page drawn again meanwhile (the library read again
     *  after another file's items went) has a new top half, without the height given here: given again. */
    let redrawn = 0;
    const heightTo = async (h) => {
        const to = h == null ? "" : h + "px";
        for (let i = 0; i < 5; i++) {
            const el = top();
            el.style.maxHeight = to;
            await settle();
            if (top() === el) return;
            redrawn++;
            await ready();
        }
    };
    const ready = async () => {
        assert.isOk(await wvT.waitFor(() => (page() && host() && host().querySelector(".wv-pp-wkbars") && block("collections") ? true : null), 20000, 50), "the page, its chart and lists");
        await settle();
    };
    const widthTo = async (w) => {
        for (let i = 0; i < 6; i++) {
            const m = page();
            m.style.flex = w ? "0 0 " + w + "px" : "";
            m.style.minWidth = m.style.maxWidth = w ? w + "px" : "";
            await settle();
            if (page() === m) return;
        }
    };
    async function png(name) {
        const dir = outDir();
        if (!dir) return;
        const r = box(page());
        const bmp = await win.browsingContext.currentWindowGlobal.drawSnapshot(new win.DOMRect(r.left, r.top, r.width, Math.min(r.height, 1100)), 1, "white");
        const c = win.document.createElementNS("http://www.w3.org/1999/xhtml", "canvas");
        c.width = bmp.width; c.height = bmp.height;
        c.getContext("2d").drawImage(bmp, 0, 0);
        const bin = atob(c.toDataURL("image/png").split(",")[1]);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        await IOUtils.makeDirectory(dir, { ignoreExisting: true });
        await IOUtils.write(PathUtils.join(dir, name + "-z" + String(Services.appinfo.version).split(".")[0] + ".png"), bytes);
    }

    before(async function () {
        colls.length = made.length = 0;   // a rerun alone runs this again: the first pass's are erased
        wv = wvT.plugin();
        for (const m of ["_wvPeopleTabOpen", "_wvPeopleTabClose", "_wvPeopleRootOf", "_wvPeopleTabRender", "_wvPeoplePsplitSet", "_wvPeopleSplitFoldSet",
            "_wvPeopleLibIndexBuild", "_wvPeoplePaneWkShow", "_wvPeopleCacheWrite", "_wvPeopleWtProbe"]) wvT.method(m);
        win = Zotero.getMainWindow();
        for (const k of PREFS) Services.prefs.clearUserPref(PRE + k);
        unroom = await wvT.room(win, 1900, 1400);
        await wvT.waitFor(() => (win.innerWidth >= 1700 ? true : null), 3000, 50);
        const lib = Zotero.Libraries.userLibraryID;
        await Zotero.DB.executeTransaction(async () => {
            for (let i = 0; i < NC; i++) {
                const c = /** @type {any} */ (new Zotero.Collection());
                c.libraryID = lib;
                c.name = "WV-TEST fr " + String.fromCharCode(65 + i) + (i % 5 ? "" : ", a collection with a name far too long for the column it is in");
                await c.save();
                colls.push(c);
            }
            for (let i = 0; i < 90; i++) {
                const it = new Zotero.Item("journalArticle");
                it.libraryID = lib;
                it.setField("title", "WV-TEST fr " + i);
                it.setField("date", String(2004 + i % 17));
                it.setField("DOI", "10.5555/wv-fr-" + i);
                const v = i < NV ? i : (i * i) % 11;
                it.setField("publicationTitle", v === 3 ? "\u6d41\u4f53\u529b\u5b66\u67b6\u7a7a\u5b66\u62a5" : v % 6 === 4 ? "Proceedings of the Imaginary Society for the Study of Splashes " + v : "Invented Journal " + v);
                it.setCreators([{ creatorType: "author", lastName: "Fillroom", firstName: "Ona" }, { creatorType: "author", lastName: "Cobuilder" + String.fromCharCode(97 + i % 16), firstName: "Ze" }]);
                it.addToCollection(colls[i < NC ? i : (i * i) % 7].id);
                await it.save();
                made.push(it);
            }
        });
        rec = await wv._wvPeopleCreate("Fillroom", "Ona");
        rec.check = false;
        await wv._wvPeopleSave([rec]);
        // Their publications looked up: the lists' rows filter them.
        const works = made.map((it, i) => ({ id: "W88150001" + (100 + i), doi: "10.5555/wv-fr-" + i, title: "WV-TEST fr " + i, year: 2004 + i % 17, venue: it.getField("publicationTitle"),
            authors: ["Ona Fillroom"], nAuthors: 2, type: "journalArticle", volume: "", issue: "", pages: "", cited: 0 }));
        await wv._wvPeopleCacheWrite(rec.id, { v: 1, date: "2026-12-22T15:00:00.000Z", raw: {}, works, worksCount: works.length });
        await wv._wvPeopleLibIndexBuild();
        Zotero.Prefs.set("weavero.people.psplit", 200);   // the top half high: each test takes from it.
        wv._wvPeopleTabOpen(win, { personID: rec.id });
        wv._wvPeoplePsplitSet(win, "");
        wv._wvPeopleSplitFoldSet(win, false);
        await ready();
        assert.isOk(await wvT.waitFor(() => (wv._wvPeopleWtProbe(win) ? true : null), 15000, 50), "the publications' table");
    });

    after(async function () {
        try { Services.prefs.clearUserPref(DARK); } catch (e) {}
        try { wv._wvPeoplePsplitSet(win, ""); } catch (e) {}
        for (const k of PREFS) { try { Services.prefs.clearUserPref(PRE + k); } catch (e) {} }
        try { await heightTo(null); await widthTo(null); } catch (e) {}
        try { wv._wvPeopleTabClose(win); } catch (e) {}
        try { if (rec) await wv._wvPeopleRemove(rec.id); } catch (e) {}
        await wvT.erase(...made, ...colls);
        try { if (unroom) await unroom(); } catch (e) {}
        try { const ZT = win.Zotero_Tabs; ZT.select(ZT._tabs.find((t) => String(t.type).startsWith("library")).id); } catch (e) {}
    });

    /** What holds at every height. `low`: the column's height with the chart and the lists at their lowest. */
    const holds = (what) => {
        const [p, v, c] = state(), rh = box(rows("venues")[0]).height;
        for (const k of KINDS) {
            const hid = TOTAL[k] - rows(k).length, b = plus(k);
            assert.isAtLeast(rows(k).length, 8, what + " " + k + ": never under the short list");
            assert.strictEqual(b ? b.textContent : "", hid ? "+" + hid : "", what + " " + k + ": the +N");
            if (b) assert.strictEqual(parseInt(b.getAttribute("title"), 10), hid, what + " " + k + ": its tooltip");
            for (const r of block(k).querySelectorAll(".wv-pp-wkrow, .wv-pp-wkplusrow:not([hidden])")) assert.approximately(box(r).height, rh, 0.1, what + " " + k + ": rows as high as each other");
            const base = (r) => { const n = r.querySelector(".wv-pp-wkcount"); return box(n).top - box(r).top; };
            for (const r of rows(k)) assert.approximately(base(r), base(rows(k)[0]), 0.1, what + " " + k + ": on one line, whatever the script: " + r.textContent);
            const heads = new Map();   // the first row of each column.
            for (const r of rows(k)) { const b0 = box(r); if (!heads.has(Math.round(b0.left))) heads.set(Math.round(b0.left), b0.top); }
            const tops = [...heads.values()];
            assert.approximately(Math.max(...tops), Math.min(...tops), 0.1, what + " " + k + ": the columns start on one line");
        }
        if (p > 30 || lines("venues") > linesLow.venues || lines("collections") > linesLow.collections) assert.isAtLeast(free(), -0.5, what + ": the column ends in view");
        if (lines("venues") > linesLow.venues || lines("collections") > linesLow.collections) assert.strictEqual(p, 72, what + ": the chart first");
        const pitch = box(rows("venues")[1]).top - box(rows("venues")[0]).top;
        if (p === 72 && (v < NV || c < NC)) assert.isBelow(free(), pitch + 1.5, what + ": no line's worth left empty while something is hidden");
        if (v < NV && c < NC) assert.isAtMost(Math.abs(lines("venues") - lines("collections")), Math.max(1, Math.abs(linesLow.venues - linesLow.collections)), what + ": shared");
    };
    let linesLow = { venues: 0, collections: 0 };

    it("three heights: none to spare, today's lists and chart; some, the chart; much, the chart and more lines", async function () {
        await heightTo(200);
        assert.deepEqual(state(), [30, 8, 8], "low");
        assert.isAbove(part().scrollHeight, part().clientHeight, "it scrolls");
        linesLow = { venues: lines("venues"), collections: lines("collections") };
        const full = Math.ceil(200 - free());   // the height at which all fits at the lowest.
        await heightTo(full + 24);
        assert.isAtLeast(plot(), 48, "the chart first");
        assert.isBelow(plot(), 72);
        assert.deepEqual([lines("venues"), lines("collections")], [linesLow.venues, linesLow.collections], "no line more yet");
        holds("middle");
        await heightTo(full + 42 + 90);
        assert.strictEqual(plot(), 72);
        assert.isAbove(rows("venues").length, 8);
        assert.isAbove(rows("collections").length, 8);
        holds("high");
        this.test.title += " [full at " + full + " px; high: " + state().join(", ") + "]";
    });

    it("every height between, up and down: the same at a height whichever way it is reached, never less with more room", async function () {
        const LINE = 4;   // co-authors on a line, the most a line has.
        const up = [], hs = [];
        for (let h = 260; h <= 900; h += 40) hs.push(h);
        for (const h of hs) { await heightTo(h); holds(h + " px"); up.push(state()); }
        for (let i = 1; i < up.length; i++) for (let j = 0; j < 3; j++) assert.isAtLeast(up[i][j], up[i - 1][j], hs[i] + " px: " + up.join(" | "));
        const down = [];
        for (const h of hs.slice().reverse()) { await heightTo(h); down.unshift(state()); }
        // On a screen too small for the page, drawn at about half its size (wvT.room), a pixel of the screen is two of the
        // page's: there, and only there, a line that just fits may differ at a few heights, by itself alone.
        const same = (a, b, what) => {
            if (win.devicePixelRatio >= 1) return assert.deepEqual(a, b, what);
            const odd = a.map((x, i) => [x, b[i]]).filter(([x, y]) => String(x) !== String(y));
            const said = what + ": " + JSON.stringify(odd);
            assert.lengthOf(a, b.length, said);
            assert.isAtMost(odd.length, 3, said);
            for (const [x, y] of odd) assert.isAtMost(x.reduce((n, v, j) => n + Math.abs(v - y[j]), 0), LINE, said);
        };
        same(down, up, "down as up");
        // And where a line more just fits, or just does not: a row lies 1 px over the one before it.
        const near = [], back = [], fine = [];
        for (let h = 455; h <= 545; h += 9) fine.push(h);
        for (const h of fine) { await heightTo(h); holds(h + " px"); near.push([h, ...state()]); }
        await heightTo(900);
        for (const h of fine.slice().reverse()) { await heightTo(h); holds(h + " px, from above"); back.unshift([h, ...state()]); }
        same(back, near, "from above as from below");
        assert.deepEqual(up[0], [30, 8, 8]);
        assert.isAbove(up[up.length - 1][1], 12);
        this.test.title += " [the page drawn again meanwhile: " + redrawn + "]";
    });

    it("nothing drawn again while the lines are the same; one change adds and takes off rows at the end, once; the filters' marks kept", async function () {
        await heightTo(700);
        const first = rows("venues").slice(0, 8), n = rows("venues").length, seen = [];
        const mo = new win.MutationObserver((l) => seen.push(l.length));
        mo.observe(track(), { childList: true, subtree: true, attributes: true, characterData: true });
        const slack = free();
        try {
            await heightTo(700 - Math.max(0, Math.floor(slack) - 2));
            assert.deepEqual(seen, [], "a few px less, the same lines: untouched");
            await heightTo(260);
            assert.isAtMost(seen.length, 2, "one frame's change, not a series: " + seen.join());
        }
        finally { mo.disconnect(); }
        assert.strictEqual(rows("venues").length, 8);
        assert.deepEqual(rows("venues"), first, "the first ones were not drawn again");
        await heightTo(700);
        assert.strictEqual(rows("venues").length, n, "back");
        const far = rows("venues")[n - 1], name = far.querySelector(".wv-pp-wkname").textContent;
        far.dispatchEvent(new win.MouseEvent("click", { bubbles: true, cancelable: true, button: 0, view: win }));
        await settle();
        assert.strictEqual(rows("venues")[n - 1].getAttribute("data-wv-pp-fstate"), "in", "a row the room brought filters: " + name);
        await heightTo(260);
        await heightTo(700);
        assert.strictEqual(rows("venues")[n - 1].getAttribute("data-wv-pp-fstate"), "in", "marked when it comes back");
        rows("venues")[n - 1].dispatchEvent(new win.MouseEvent("click", { bubbles: true, cancelable: true, button: 0, view: win }));
        await settle();
        assert.notStrictEqual(rows("venues")[n - 1].getAttribute("data-wv-pp-fstate"), "in", "again: off");
    });

    it("the keyboard on a row that goes: on the list's +N", async function () {
        await heightTo(700);
        rows("venues")[rows("venues").length - 1].focus();
        await heightTo(260);
        assert.strictEqual(win.document.activeElement, plus("venues"));
        win.document.activeElement.blur();
    });

    it("a list opened by its +N stays open at every height, its box higher with room; Show fewer: what the room gives", async function () {
        await heightTo(700);
        const n = rows("venues").length;
        plus("venues").click();
        await settle();
        assert.isOk(scroller("venues"));
        const heights = [];
        for (const h of [260, 500, 700, 900]) {
            await heightTo(h);
            assert.isOk(scroller("venues"), h + " px: open");
            assert.lengthOf(rows("venues"), NV);
            heights.push(Math.round(box(scroller("venues")).height));
            if (plot() > 30) assert.isAtLeast(free(), -0.5, h + " px: in view");
        }
        assert.deepEqual(heights, heights.slice().sort((a, b) => a - b), heights.join());
        assert.isAbove(heights[3], heights[0], "higher with room: " + heights.join());
        await heightTo(700);
        fewer("venues").click();
        await settle();
        assert.isNull(scroller("venues"));
        assert.strictEqual(rows("venues").length, n);
        assert.strictEqual(win.document.activeElement, plus("venues"), "the keyboard on its +N");
        win.document.activeElement.blur();
    });

    it("a page drawn again has its rows at once: nothing jumps", async function () {
        await heightTo(null);
        const was = state();
        assert.isAbove(was[1], 8);
        wv._wvPeopleTabRender(win);
        const b = await wvT.waitFor(() => block("collections"), 5000, 1);
        assert.isOk(b);
        assert.deepEqual([rows("venues").length, rows("collections").length], was.slice(1), "at once");
        await ready();
        assert.deepEqual(state(), was, "and drawn");
    });

    it("the columns narrower: the lists follow; one narrow column, a page longer than its part: today's lists", async function () {
        for (const w of [1500, 1200, 1000]) { await widthTo(w); assert.isAtLeast(rows("venues").length, 8, w + " px"); if (plot() > 30) assert.isAtLeast(free(), -0.5, w + " px: in view"); }
        await widthTo(700);
        await heightTo(300);
        assert.deepEqual(state(), [30, 8, 8]);
        await heightTo(null);
        await widthTo(null);
    });

    if (outDir()) it("pictures at three heights, and with a list opened, light and dark", async function () {
        for (const dark of [false, true]) {
            Services.prefs.setIntPref(DARK, dark ? 1 : 0);
            await wvT.waitFor(() => (win.matchMedia("(prefers-color-scheme: dark)").matches === dark ? true : null), 5000, 50);
            for (const share of [750, 580, 350]) {   // the line above the Publications moved, as by a drag.
                Zotero.Prefs.set("weavero.people.psplit", share);
                wv._wvPeopleTabRender(win);
                await ready();
                if (share === 580) {
                    plus("venues").click();
                    await settle();
                    try { win.document.activeElement.blur(); } catch (e) {}
                    await png("open-" + (dark ? "dark" : "light"));
                    fewer("venues").click();
                    await settle();
                    try { win.document.activeElement.blur(); } catch (e) {}
                }
                await png("top" + (1000 - share) + "-" + (dark ? "dark" : "light") + "-" + state().join("-"));
            }
        }
        Services.prefs.clearUserPref(DARK);
        await wvT.sleep(300);   // fixed-wait: the theme's repaint.
    });
});
