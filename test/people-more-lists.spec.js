/* global describe, it, before, after, assert, Zotero, Services, IOUtils, PathUtils, wvT */

// The researcher page's overview lists (pwmore140; MJT 2026-12-22 11:10, on "Co-authors in your libraries", "Published
// in" and "In collections": "How many of these do you show?" -- 12, 8 and 8, and nothing said there were more): each
// ends with "+N", the family tree's own under Trainees, which opens the whole list in place in a box with its own
// scroll, "Show fewer" under it; the rest filter as the first ones do; open per window and researcher. And one
// co-author is one chip when the given names differ by a space or a hyphen alone, its click showing the publications of
// every form. Invented names throughout.
//
// With WV_TEST_OUT: pictures in <WV_TEST_OUT>/morelists/<short|open>-<wide|910|480>-<light|dark>-z<major>.png.

describe("Weavero — Researchers: the page's lists say how many more there are, and show them", function () {
    this.timeout(120000);
    let wv, win, rec, other, winSize;
    const made = [], colls = [];
    const DARK = "ui.systemUsesDarkTheme";
    const NW = 11, NCO = 190;
    const W = (i) => "W8814000" + (100 + i);
    const root = () => wv._wvPeopleRootOf(win);
    const q = (sel) => { const r = root(); return r ? r.querySelector(sel) : null; };
    const page = () => q(".wv-pp-main[data-wv-pp-record]");
    const block = (kind) => q("[data-wv-pp-track='main'] [data-wv-pp-libitems] > [data-wv-pp-wk='" + kind + "']");
    const parts = (kind) => Array.from(block(kind).querySelectorAll(".wv-pp-cochip, .wv-pp-wkrow"));
    const plus = (kind) => block(kind).querySelector("button.wv-pp-wkplus");
    const fewer = (kind) => block(kind).querySelector("button.wv-pp-wkfewer");
    const box = (kind) => block(kind).querySelector(".wv-pp-wkscroll");
    const chip = (name) => block("coauthors").querySelector(".wv-pp-cochip[data-wv-pp-coauthor='" + name + "']");
    const ids = () => ((wv._wvPeopleWtProbe(win) || { ids: [] }).ids).slice().sort();
    const click = async (el, o) => { el.dispatchEvent(new win.MouseEvent("click", Object.assign({ bubbles: true, cancelable: true, button: 0, view: win }, o || {}))); await wvT.sleep(60); };   // fixed-wait: React draws the table's rows.
    const closeAll = () => { for (const k of ["coauthors", "venues", "collections"]) { const b = block(k) && fewer(k); if (b) b.click(); } };
    const clear = () => { const v = wv._wvPeopleViewOf(win); if (v && v.wk) { v.wk.q = ""; v.wk.inc = {}; v.wk.exc = {}; } };
    const drawn = () => (block("coauthors") && wv._wvPeopleWtProbe(win) && ids().length === NW ? true : null);
    const major = () => String(Services.appinfo.version).split(".")[0];
    // 190 invented co-authors, each a last name of their own.
    const S1 = ["Al", "Bren", "Cor", "Dun", "El", "Far", "Gor", "Hal", "Ist", "Jor", "Kel", "Lom", "Mar", "Nor", "Ost", "Pel", "Quin", "Ros", "Sel"];
    const S2 = ["bach", "dale", "esco", "ford", "grim", "hurst", "isto", "kamp", "lund", "mond"];
    const F = ["Ada", "Bo", "Cleo", "Dov", "Elke", "Finn", "Gita"];
    const CO = Array.from({ length: NCO }, (_, i) => [S1[i % S1.length] + S2[Math.floor(i / S1.length)], F[i % F.length]]);
    const NAMES = ["Mei Lan", "Meilan", "Mei-Lan", "M. L."];   // one person, on the first four works
    const VEN = ["Journal of Invented Flows", "Imaginary Physics Letters", "Annals of Made-up Drops", "Fictional Fluids", "Pretend Interfaces", "Invented Matter",
        "Proceedings of the Imaginary Society", "Mock Mechanics", "Sham Splashes", "Notional Notes on Liquids", "Unreal Reviews"];

    before(async function () {
        colls.length = made.length = 0;   // a rerun alone runs this again: the first pass's are erased
        wv = wvT.plugin();
        for (const m of ["_wvPeopleTabOpen", "_wvPeopleTabClose", "_wvPeopleTabRender", "_wvPeopleRootOf", "_wvPeopleCacheWrite", "_wvPeopleWtProbe",
            "_wvPeopleLibIndexBuild", "_wvPeopleViewOf", "_wvPeoplePaneWkFill", "_wvPeoplePaneWorksSec"]) wvT.method(m);
        win = Zotero.getMainWindow();
        winSize = [win.outerWidth, win.outerHeight];
        try { win.resizeTo(Math.max(win.outerWidth, 1700), Math.max(win.outerHeight, 1300)); } catch (e) {}
        await wvT.waitFor(() => (win.innerWidth >= 1400 ? true : null), 3000, 50);
        const lib = Zotero.Libraries.userLibraryID;
        for (let c = 0; c < NW; c++) {
            const col = /** @type {any} */ (new Zotero.Collection());
            col.libraryID = lib;
            col.name = "WV-TEST morelists " + String.fromCharCode(65 + c);
            await col.saveTx();
            colls.push(col);
        }
        const authorsOf = (i) => {
            const out = CO.filter((_, k) => k % NW === i);
            if (i < NAMES.length) out.unshift(["Lu", NAMES[i]]);
            return out;
        };
        for (let i = 0; i < NW; i++) {
            const it = new Zotero.Item("journalArticle");
            it.libraryID = lib;
            it.setField("title", "WV-TEST morelists work " + i);
            it.setField("date", String(2010 + i));
            it.setField("publicationTitle", VEN[i]);
            it.setField("DOI", "10.5555/wv-ml-" + i);
            it.setCreators(/** @type {any} */ ([["Ondarrel", "Ilse"], ...authorsOf(i)].map(([l, f]) => ({ creatorType: "author", lastName: l, firstName: f }))));
            it.setCollections([colls[i].id]);
            await it.saveTx();
            made.push(it);
        }
        const few = new Zotero.Item("journalArticle");
        few.libraryID = lib;
        few.setField("title", "WV-TEST morelists alone");
        few.setField("date", "2015");
        few.setField("publicationTitle", VEN[0]);
        few.setCreators([{ creatorType: "author", lastName: "Fewcombe", firstName: "Rae" }, { creatorType: "author", lastName: "Solbridge", firstName: "Ty" }]);
        await few.saveTx();
        made.push(few);
        if (wv._wvRefsIx) {
            await wvT.waitFor(() => (wv._wvRefsFlushT || (wv._wvRefsPending && wv._wvRefsPending.size) ? true : null), 3000, 20);
            await wv._wvRefsFlush();
        }
        rec = await wv._wvPeopleCreate("Ondarrel", "Ilse");
        other = await wv._wvPeopleCreate("Fewcombe", "Rae");
        rec.check = other.check = false;
        await wv._wvPeopleSave([rec, other]);
        const works = Array.from({ length: NW }, (_, i) => ({ id: W(i), doi: "10.5555/wv-ml-" + i, title: "WV-TEST morelists work " + i, year: 2010 + i, venue: VEN[i],
            authors: ["Ilse Ondarrel"], nAuthors: 1, type: "journalArticle", volume: "", issue: "", pages: "", cited: i }));
        await wv._wvPeopleCacheWrite(rec.id, { v: 1, date: "2026-12-22T11:00:00.000Z", raw: {}, works, worksCount: NW });
        await wv._wvPeopleLibIndexBuild();
        // The overview with no room to spare: the short lists (with room they show more: people-fillroom.spec.js).
        Zotero.Prefs.set("weavero.people.psplit", 800);
        wv._wvPeopleTabOpen(win, { personID: rec.id });
        assert.isOk(await wvT.waitFor(drawn, 15000, 50), "the page drawn, every publication");
    });

    after(async function () {
        try { Services.prefs.clearUserPref("extensions.zotero.weavero.people.psplit"); } catch (e) {}
        try { Services.prefs.clearUserPref(DARK); } catch (e) {}
        try { const m = page(); if (m) { m.style.flex = ""; m.style.minWidth = ""; m.style.maxWidth = ""; } } catch (e) {}
        try { closeAll(); clear(); } catch (e) {}
        try { wv._wvPeopleTabClose(win); } catch (e) {}
        for (const r of [rec, other]) { try { if (r) await wv._wvPeopleRemove(r.id); } catch (e) {} }
        await wvT.erase(...made);
        for (const c of colls) { try { await c.eraseTx(); } catch (e) {} }
        try { win.resizeTo(...winSize); } catch (e) {}
        try { const ZT = win.Zotero_Tabs; ZT.select(ZT._tabs.find((t) => String(t.type).startsWith("library")).id); } catch (e) {}
    });

    it("each list ends with \"+N\", the button under Trainees; its tooltip says what is not shown", function () {
        const want = { coauthors: { n: 12, more: NCO + 1 - 12, word: "co-authors" }, venues: { n: 8, more: NW - 8, word: "journals or publishers" }, collections: { n: 8, more: NW - 8, word: "collections" } };
        for (const [k, { n, more, word }] of Object.entries(want)) {
            assert.lengthOf(parts(k), n, k + ": the short list");
            const b = plus(k);
            assert.isOk(b, k + ": its +N");
            assert.strictEqual(b.textContent, "+" + more, k);
            assert.strictEqual(b.getAttribute("title"), more + " more " + word + " not shown");
            assert.strictEqual(b.getAttribute("aria-expanded"), "false");
            const last = parts(k)[n - 1];
            assert.isOk(last.compareDocumentPosition(b) & 4, k + ": after the last one");
            assert.isNull(box(k), k + ": no box while short");
        }
        // The same look as the family tree's: one drawn beside it, compared.
        const ref = win.document.createElementNS("http://www.w3.org/1999/xhtml", "button");
        ref.className = "wv-pp-vbtn wv-pp-lt-summore";
        ref.textContent = plus("coauthors").textContent;
        plus("coauthors").after(ref);
        try {
            const look = (el) => { const s = win.getComputedStyle(el), r = el.getBoundingClientRect(); return [s.font, s.padding, s.margin, s.border, s.borderRadius, s.backgroundColor, s.color, s.alignSelf, Math.round(r.width), Math.round(r.height)]; };
            assert.deepEqual(look(plus("coauthors")), look(ref), "as under Trainees");
        }
        finally { ref.remove(); }
    });

    it("the +N opens the whole list in a box that scrolls, never pushing the page; Show fewer in sight, back to the short list; the keyboard follows", async function () {
        const h0 = block("coauthors").getBoundingClientRect().height;
        // Against the block: a page grown past its height gets a scrollbar, which moves the whole page (6 px, pwm0).
        const x = () => parts("coauthors")[0].getBoundingClientRect().left - block("coauthors").getBoundingClientRect().left;
        const left0 = x();
        const t0 = win.performance.now();
        plus("coauthors").click();
        const ms = Math.round(win.performance.now() - t0);
        assert.lengthOf(parts("coauthors"), NCO + 1, "every co-author");
        assert.isNull(plus("coauthors"));
        const b = box("coauthors"), br = b.getBoundingClientRect();
        assert.isAbove(b.scrollHeight, b.clientHeight + 50, "the box scrolls");
        assert.isAtMost(br.height, 15 * parseFloat(win.getComputedStyle(b).fontSize) + 7, "about eight lines");
        const grown = Math.round(block("coauthors").getBoundingClientRect().height - h0);
        assert.isBelow(grown, 230, "the page moved down by the box alone");
        assert.closeTo(x(), left0, 0.6, "the chips stay where they were");
        // Zotero's scrollbar colors (its editable text's), or the bar is white in the dark.
        assert.match(win.getComputedStyle(b).scrollbarColor, /rgb.*rgb/, "the theme's scrollbar");
        assert.isAtLeast(parts("coauthors")[0].getBoundingClientRect().left, br.left + 1, "the first one whole, its border inside the box");
        assert.isAtLeast(fewer("coauthors").getBoundingClientRect().top, br.bottom, "Show fewer under the box, not at the end of the scroll");
        assert.strictEqual(win.document.activeElement, fewer("coauthors"), "the keyboard on it");
        assert.lengthOf(parts("venues"), 8, "the other lists as they were");
        this.test.title += " [opened " + (NCO + 1) + " in " + ms + " ms, page +" + grown + " px]";
        // The rows' box: the same columns as the short list's, no sideways scroll.
        const cols = () => new Set(parts("venues").map((e) => Math.round(e.getBoundingClientRect().left))).size;
        const c0 = cols();
        plus("venues").click();
        assert.lengthOf(parts("venues"), NW);
        assert.strictEqual(cols(), c0, "as many columns");
        assert.isAtMost(box("venues").scrollWidth, box("venues").clientWidth, "no sideways scroll");
        // A redraw of the page: still open, still where it was scrolled.
        b.scrollTop = 120;
        await wvT.waitFor(() => (b.scrollTop === 120 ? true : null), 1000, 20);
        await wvT.sleep(80);   // fixed-wait: the scroll event
        wv._wvPeopleTabRender(win);
        assert.isOk(await wvT.waitFor(() => (drawn() && box("coauthors") && box("coauthors") !== b && Math.abs(box("coauthors").scrollTop - 120) < 1 ? true : null), 5000, 50), "open and at its place after a redraw");
        fewer("coauthors").click();
        assert.lengthOf(parts("coauthors"), 12, "the short list again");
        assert.strictEqual(win.document.activeElement, plus("coauthors"), "the keyboard on its +N");
        assert.closeTo(block("coauthors").getBoundingClientRect().height, h0, 1, "the page as it was");
        fewer("venues").click();
        assert.isNull(box("venues"));
    });

    it("the rest filter the publications as the first ones do", async function () {
        plus("coauthors").click();
        const far = parts("coauthors")[NCO - 5];
        const name = far.getAttribute("data-wv-pp-coauthor");
        const at = CO.findIndex(([l, f]) => l + ", " + f === name);
        await click(far);
        assert.deepEqual(ids(), [W(at % NW)], name + "'s one publication");
        assert.strictEqual(chip(name).getAttribute("data-wv-pp-fstate"), "in", "its chip marked");
        // Closed and opened again: the mark is the filter's.
        fewer("coauthors").click();
        plus("coauthors").click();
        assert.strictEqual(chip(name).getAttribute("data-wv-pp-fstate"), "in", "marked when the list opens again");
        await click(chip(name));
        assert.lengthOf(ids(), NW, "again: all");
        fewer("coauthors").click();
        plus("collections").click();
        const row = parts("collections")[NW - 1], cid = Number(row.getAttribute("data-wv-pp-coll"));
        await click(row);
        assert.deepEqual(ids(), [W(colls.findIndex((c) => c.id === cid))], "a collection of the rest");
        await click(parts("collections")[NW - 1]);
        fewer("collections").click();
    });

    it("one person written \"Mei Lan\", \"Meilan\", \"Mei-Lan\" and \"M. L.\": one chip, its click showing the publications of every form", async function () {
        plus("coauthors").click();
        const lus = parts("coauthors").filter((c) => /^Lu, /.test(c.getAttribute("data-wv-pp-coauthor")));
        assert.deepEqual(lus.map((c) => [c.querySelector(".wv-pp-coname").textContent, c.querySelector(".wv-pp-cocount").textContent]), [["Lu", "4"]]);
        fewer("coauthors").click();
        assert.isOk(chip("Lu, Mei Lan"), "first of the short list");
        await click(chip("Lu, Mei Lan"));
        assert.deepEqual(ids(), [0, 1, 2, 3].map(W).sort(), "the four publications its count counts");
        await click(chip("Lu, Mei Lan"));
        assert.lengthOf(ids(), NW);
    });

    it("the side pane keeps its short lists, with no +N; another researcher starts short, no +N when nothing is hidden", async function () {
        const host = win.document.createElementNS("http://www.w3.org/1999/xhtml", "div");
        host.className = "wv-pp-pane";
        root().appendChild(host);
        try {
            wv._wvPeoplePaneWorksSec(win, host, rec, {});
            assert.deepEqual(["coauthors", "venues", "collections"].map((k) => host.querySelectorAll("[data-wv-pp-wk='" + k + "'] :is(.wv-pp-cochip, .wv-pp-wkrow)").length), [6, 3, 3]);
            assert.isNull(host.querySelector(".wv-pp-wkplus, .wv-pp-wkfewer, .wv-pp-wkscroll"));
        }
        finally { host.remove(); }
        plus("venues").click();
        wv._wvPeopleTabOpen(win, { personID: other.id });
        assert.isOk(await wvT.waitFor(() => (page() && page().getAttribute("data-wv-pp-record") === other.id && block("coauthors") ? true : null), 10000, 50), "the other page");
        assert.lengthOf(parts("coauthors"), 1);
        assert.isNull(page().querySelector(".wv-pp-wkplus, .wv-pp-wkfewer"), "nothing hidden: no button");
        wv._wvPeopleTabOpen(win, { personID: rec.id });
        assert.isOk(await wvT.waitFor(drawn, 15000, 50));
        assert.isNull(box("venues"), "short again");
    });

    const outDir = () => {
        try { return Services.env.exists("WV_TEST_OUT") ? PathUtils.join(Services.env.get("WV_TEST_OUT"), "morelists") : ""; }
        catch (e) { return ""; }
    };
    async function png(name) {
        const el = block("coauthors").parentElement, r = el.getBoundingClientRect();
        const bmp = await win.browsingContext.currentWindowGlobal.drawSnapshot(new win.DOMRect(Math.max(0, r.left - 8), Math.max(0, r.top - 4), r.width + 16, Math.min(r.height + 8, win.innerHeight - r.top)), 1, "white");
        const c = win.document.createElementNS("http://www.w3.org/1999/xhtml", "canvas");
        c.width = bmp.width; c.height = bmp.height;
        c.getContext("2d").drawImage(bmp, 0, 0);
        const bin = atob(c.toDataURL("image/png").split(",")[1]);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        await IOUtils.makeDirectory(outDir(), { ignoreExisting: true });
        await IOUtils.write(PathUtils.join(outDir(), name + "-z" + major() + ".png"), bytes);
    }

    it("nothing cut at the narrow widths; pictures short and opened, wide and narrow, light and dark (WV_TEST_OUT)", async function () {
        const bad = [];
        const ps = page().getAttribute("data-wv-pp-pstate");
        try {
            for (const [label, w] of [["wide", 0], ["910", 910], ["480", 480]]) {
                // Set again when a redraw put a new page in its place meanwhile, as wide as before.
                for (let i = 0; i < 6; i++) {
                    const m = page();
                    m.style.flex = w ? "0 0 " + w + "px" : ""; m.style.minWidth = m.style.maxWidth = w ? w + "px" : "";
                    await wvT.sleep(300);   // fixed-wait: the container queries' relayout, the chart's redraw
                    if (page() === m) break;
                }
                for (const state of ["short", "open"]) {
                    if (state === "open") for (const k of ["coauthors", "venues", "collections"]) plus(k).click();
                    for (const k of ["coauthors", "venues", "collections"]) {
                        const br = block(k).getBoundingClientRect(), b = plus(k) || fewer(k), r = b.getBoundingClientRect();
                        // The label's own width: scrollWidth counts the margin around the button that takes a click.
                        const label = win.document.createRange(); label.selectNodeContents(b);
                        if (r.right > br.right + 0.6 || r.left < br.left - 0.6 || label.getBoundingClientRect().width > b.clientWidth + 1) bad.push([label, state, k, "button", Math.round(r.right - br.right)]);
                        const bx = box(k);
                        if (bx && bx.scrollWidth > bx.clientWidth) bad.push([label, k, "scrolls sideways"]);
                    }
                    if (!outDir()) continue;
                    try { win.document.activeElement.blur(); } catch (e) {}
                    for (const dark of [0, 1]) {
                        Services.prefs.setIntPref(DARK, dark);
                        await wvT.waitFor(() => (win.matchMedia("(prefers-color-scheme: dark)").matches === !!dark ? true : null), 5000, 50);
                        await wvT.sleep(200);   // fixed-wait: the theme's repaint
                        block("coauthors").parentElement.scrollIntoView({ block: "start" });
                        await png(state + "-" + label + "-" + (dark ? "dark" : "light"));
                    }
                }
                closeAll();
            }
        }
        finally { try { Services.prefs.clearUserPref(DARK); } catch (e) {} }
        assert.deepEqual(bad, [], "pstate " + ps);
    });
});
