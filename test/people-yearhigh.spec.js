// The works-per-year chart of a researcher's page takes the room the top half has (yearhigh140, MJT 2026-12-22 15:02:
// "There is more vertical space now to make the publications by year graph a bit higher"): the bars' area goes from 30 px
// to 72 by steps of 6, never past the free room under its column, so what fits without it stays in view.
// (lib/people-works.ts wvPwPlotOf, people-pane.ts wvPpChartPlot.) Made-up names; the records go with the file.
/* global wvT */

describe("Weavero — Researchers: the works-per-year chart is as high as its room allows", function () {
    this.timeout(120000);
    const PRE = "extensions.zotero.weavero.people.";
    const PREFS = ["split", "split.state", "psplit", "psplit.state"];
    const DARK = "ui.systemUsesDarkTheme";
    let wv, win, rec, size, colls = [];
    const made = [];
    const q = (sel) => { const r = wv._wvPeopleRootOf(win); return r ? r.querySelector(sel) : null; };
    const page = () => q(".wv-pp-main[data-wv-pp-record]");
    const top = () => q(".wv-pp-main > .wv-pp-ptop");
    const track = () => q("[data-wv-pp-track='main']");
    const host = () => q("[data-wv-pp-track='main'] .wv-pp-wkchart");
    const svg = () => q("[data-wv-pp-track='main'] .wv-pp-wkbars");
    const box = (e) => e.getBoundingClientRect();
    const plot = () => Number(host().getAttribute("data-wv-pp-plot"));
    /** What scrolls the Overview: its column, or in one column the whole part. */
    const part = () => { const o = q(".wv-pp-overview"); return o && win.getComputedStyle(o).overflowY === "auto" ? o : top(); };
    const free = () => { const p = part(), end = p === top() ? track() : p.lastElementChild; return box(p).top + p.clientHeight - 12 - (box(end).bottom + p.scrollTop); };
    const outDir = () => { try { return Services.env.exists("WV_TEST_OUT") ? PathUtils.join(Services.env.get("WV_TEST_OUT"), "yearhigh") : ""; } catch (e) { return ""; } };
    const settle = () => wvT.sleep(250);   // fixed-wait: the ResizeObserver's frame, then the relayout.
    const ready = async () => {
        assert.isOk(await wvT.waitFor(() => (page() && svg() && q("[data-wv-pp-track='main'] .wv-pp-wkblock[data-wv-pp-wk='collections']") ? true : null), 20000, 50), "the page and its chart");
        await settle();
    };
    const widthTo = async (w) => {
        const m = page();
        m.style.flex = w ? "0 0 " + w + "px" : "";
        m.style.minWidth = m.style.maxWidth = w ? w + "px" : "";
        await settle();
    };
    /** The top half given `share` (per mille) of the page's height. */
    const topTo = async (share) => {
        if (share == null) Services.prefs.clearUserPref(PRE + "psplit");
        else Zotero.Prefs.set("weavero.people.psplit", 1000 - share);
        wv._wvPeopleTabRender(win);
        await ready();
    };
    async function png(name) {
        const dir = outDir();
        if (!dir) return;
        const r = box(page());
        const bmp = await win.browsingContext.currentWindowGlobal.drawSnapshot(new win.DOMRect(r.left, r.top, r.width, Math.min(r.height, 700)), 1, "white");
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
            "_wvPeopleLibIndexBuild"]) wvT.method(m);
        win = Zotero.getMainWindow();
        for (const k of PREFS) Services.prefs.clearUserPref(PRE + k);
        size = [win.outerWidth, win.outerHeight];
        win.resizeTo(1900, 1250);
        await wvT.waitFor(() => (win.innerWidth >= 1700 ? true : null), 3000, 50);
        const lib = Zotero.Libraries.userLibraryID;
        for (const n of ["one", "two"]) {
            const c = /** @type {any} */ (new Zotero.Collection());
            c.libraryID = lib;
            c.name = "WV-TEST yh " + n;
            await c.saveTx();
            colls.push(c);
        }
        const per = [[2008, 1], [2010, 3], [2012, 6], [2014, 11], [2016, 14], [2017, 9], [2018, 29], [2019, 17], [2020, 12], [2022, 8], [2024, 3]];
        await Zotero.DB.executeTransaction(async () => {
            for (const [year, n] of per) {
                for (let i = 0; i < n; i++) {
                    const it = new Zotero.Item("journalArticle");
                    it.libraryID = lib;
                    it.setField("title", "WV-TEST yh " + year + " " + i);
                    it.setField("date", String(year));
                    it.setField("publicationTitle", ["Journal of Imaginary Flows", "Letters on Drops", "Annals of Foam"][i % 3]);
                    it.setCreators([{ creatorType: "author", lastName: "Yearhigh", firstName: "Isa" }, { creatorType: "author", lastName: ["Bee", "Cee", "Dee"][i % 3], firstName: "Ze" }]);
                    it.addToCollection(colls[i % 2].id);
                    await it.save();
                    made.push(it);
                }
            }
        });
        rec = await wv._wvPeopleCreate("Yearhigh", "Isa");
        rec.check = false;
        rec.lines.push({ fact: "orcid", value: "0000-0002-1825-0097", source: "me", status: "chosen" });
        await wv._wvPeopleSave([rec]);
        await wv._wvPeopleLibIndexBuild();
        wv._wvPeopleTabOpen(win, { personID: rec.id });
        wv._wvPeoplePsplitSet(win, "");
        wv._wvPeopleSplitFoldSet(win, false);
        await ready();
    });

    after(async function () {
        try { Services.prefs.clearUserPref(DARK); } catch (e) {}
        try { wv._wvPeoplePsplitSet(win, ""); } catch (e) {}
        for (const k of PREFS) { try { Services.prefs.clearUserPref(PRE + k); } catch (e) {} }
        try { await widthTo(null); } catch (e) {}
        try { wv._wvPeopleTabClose(win); } catch (e) {}
        try { if (rec) await wv._wvPeopleRemove(rec.id); } catch (e) {}
        await wvT.erase(...made, ...colls);
        try { win.resizeTo(size[0], size[1]); } catch (e) {}
        try { const ZT = win.Zotero_Tabs; ZT.select(ZT._tabs.find((t) => String(t.type).startsWith("library")).id); } catch (e) {}
    });

    it("with room: 72 px of bars, about four gridlines at round values, the peak's and the last year's counts whole", async function () {
        await topTo(750);
        assert.strictEqual(plot(), 72, "free under the column: " + free());
        assert.strictEqual(svg().getAttribute("height"), "83", "the counts' line, the bars, the baseline");
        assert.deepEqual(Array.from(svg().querySelectorAll(".wv-pp-wkgridlbl")).map((t) => t.textContent), ["5", "10", "15", "20", "25"]);
        const s = box(svg());
        for (const [sel, text] of [[".wv-pp-wkpeak", "29"], [".wv-pp-wklast", "3"]]) {
            const t = svg().querySelector(sel), y = Number(t.getAttribute("y"));
            assert.strictEqual(t.textContent, text);
            assert.isAtLeast(y - 7, 0, text + ": its figures inside the drawing");
            const b = box(t);
            assert.isAtLeast(b.left, s.left - 0.5, text);
            assert.isAtMost(b.right, s.right + 0.5, text);
            for (const g of svg().querySelectorAll(".wv-pp-wkgridline")) {
                const gy = Number(g.getAttribute("y"));
                if (sel === ".wv-pp-wkpeak") assert.isTrue(gy >= y || gy + 1 <= y - 7, "no line through " + text + ": " + gy + " / " + y);
            }
        }
        // The slots are still the whole height: the clicks and the tooltip as before.
        for (const h of svg().querySelectorAll(".wv-pp-whit")) assert.strictEqual(h.getAttribute("height"), "83");
    });

    it("less room: lower by steps, down to 30 px, never past the room; what fits without it stays in view", async function () {
        const seen = [];
        for (let share = 750; share >= 200; share -= 25) {
            await topTo(share);
            const h = plot(), f = free();
            seen.push(h);
            if (h > 30) assert.isAtLeast(f, -0.5, share + ": the column still ends in view");
            if (h < 72) assert.isBelow(f, 6 + (h === 30 ? 1e9 : 0), share + ": not lower than it must be");
            assert.strictEqual((h - 30) % 6, 0, "whole steps");
            // The gridlines' figures, before the first bar at every height (chartaxis143).
            const figs = Array.from(svg().querySelectorAll(".wv-pp-wkgridlbl")), bar = box(svg().querySelector(".wv-pp-wbar")).left;
            assert.isAbove(figs.length, 0, h + ": gridlines");
            for (const t of figs) assert.isBelow(box(t).right, bar, h + ": " + t.textContent + " on no bar");
        }
        assert.strictEqual(seen[0], 72);
        assert.strictEqual(seen[seen.length - 1], 30, "today's height: " + seen.join());
        assert.deepEqual(seen, seen.slice().sort((a, b) => b - a), "never higher with less room: " + seen.join());
    });

    it("the line above the Publications moved, the page given to the top half: the chart follows without a redraw of the page", async function () {
        await topTo(200);
        const p0 = page(), h0 = plot();
        assert.strictEqual(h0, 30, "no room");
        try {
            wv._wvPeoplePsplitSet(win, "fold");
            await settle();
            assert.strictEqual(page(), p0, "the same page");
            assert.isAbove(plot(), h0, "higher");
        }
        finally { wv._wvPeoplePsplitSet(win, ""); }
        await settle();
        assert.strictEqual(plot(), h0, "back");
    });

    it("a page drawn again holds the chart's height before it is drawn: nothing jumps", async function () {
        await topTo(750);
        const y = box(q("[data-wv-pp-track='main'] .wv-pp-wkblock")).top;
        wv._wvPeopleTabRender(win);
        const b = await wvT.waitFor(() => q("[data-wv-pp-track='main'] .wv-pp-wkblock"), 5000, 1);
        assert.approximately(box(b).top, y, 1, "at once");
        await ready();
        assert.approximately(box(q("[data-wv-pp-track='main'] .wv-pp-wkblock")).top, y, 1, "and drawn");
    });

    it("one narrow column, a page longer than the top half: today's height", async function () {
        await topTo(300);
        await widthTo(700);
        assert.isAbove(top().scrollHeight, top().clientHeight, "the page is longer than its part");
        assert.strictEqual(plot(), 30);
        await widthTo(null);
    });

    if (outDir()) it("pictures in a window of 1900 px, on a page of 1300 and of 700 px, light and dark", async function () {
        await topTo(null);
        for (const dark of [false, true]) {
            Services.prefs.setIntPref(DARK, dark ? 1 : 0);
            await wvT.waitFor(() => (win.matchMedia("(prefers-color-scheme: dark)").matches === dark ? true : null), 5000, 50);
            for (const w of [1900, 1300, 700]) {
                await widthTo(w === 1900 ? null : w);   // the whole window: 1900 px, its left pane included
                await wvT.sleep(300);   // fixed-wait: the repaint.
                await png("w" + w + "-" + (dark ? "dark" : "light") + "-plot" + plot());
            }
            await widthTo(null);
        }
        Services.prefs.clearUserPref(DARK);
        await wvT.sleep(300);   // fixed-wait: the theme's repaint.
    });
});
