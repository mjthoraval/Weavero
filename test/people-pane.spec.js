/* global describe, it, before, after, assert, Zotero, wvT, PathUtils, IOUtils */

// The Researchers tab's right pane (MJT 2026-11-26, on peoplenet.14's Lostrel page:
// "Try making a right pane, similar to the right pane of the library, but in a
// compact way, to get a bit more details on researcher than what can be seen from
// the items list"), Zotero's library model:
//   - left pane | the table | a right pane of details, resizable by its splitter,
//     collapsible as Zotero's item pane, its width and state kept (a pref);
//   - one click (or the arrow keys) selects a row and shows it in the pane, the
//     table stays; a double-click, Enter or the pane's Open opens the full page;
//   - several rows checked: "N researchers selected" and the bulk actions;
//     nothing selected: a short hint, as Zotero's "No item selected";
//   - the pane is the page's view mode, narrow: no source chip, no Add...
// Written before the code: every test failed on 1.3.0-peoplenet.15.
//   - ALL the facts of the page's Facts section, in the record's order, each
//     only with a value (MJT 2026-11-27, 21:52, "like the full page's view
//     mode"). Written before the code: failed on 1.3.0-starn1.2 (position and
//     institution only).

describe("Weavero — Researchers: the right pane", function () {
    this.timeout(90000);
    let wv, win, doc;
    const R = {};
    const PREFS = ["people.sort", "people.show", "people.filters", "people.columns", "people.pane"];
    const storePath = () => PathUtils.join(Zotero.DataDirectory.dir, "weavero", "people.json");
    const root = () => wv._wvPeopleRootOf(win);
    const q = (sel) => { const r = root(); return r ? r.querySelector(sel) : null; };
    const qa = (sel) => { const r = root(); return r ? Array.from(r.querySelectorAll(sel)) : []; };
    const txt = (el) => String((el && el.textContent) || "").replace(/[⁨⁩]/g, "");
    const L = (fact, value, source, status, more) => Object.assign({ fact, value, source: source || "me", status: status || "chosen" }, more || {});
    const rowOf = (id) => q(".wv-pp-table .row[data-wv-pp-person='" + id + "']");
    const pane = () => q(".wv-pp-pane");
    // The table of every researcher again, nothing checked.
    const v0 = () => {
        const v = wv._wvPeopleViewOf(win);
        if (!v) return;
        v.sel = null; v.view = "table"; v.filter = "all"; v.fix = null; v.q = ""; v.checked = new Set();
        wv._wvPeopleTabRender(win);
    };
    const press = (el, opts) => {
        for (const type of ["mousedown", "mouseup", "click"]) el.dispatchEvent(new win.MouseEvent(type, Object.assign({ bubbles: true, cancelable: true, button: 0 }, opts || {})));
    };
    // Every figure of a works chart inside its box (ppage140, the peak's count and the gridlines' values): the SVG
    // clips what falls outside, so a figure cut there would read wrong. 1 px of slack for the fonts' ascent.
    const chartInside = (svg, label) => {
        const W = Number(svg.getAttribute("width")), H = Number(svg.getAttribute("height"));
        // On macOS Gecko's box of a text has one pixel more at each side than what is drawn, for the smoothing of its
        // edges (gfxMacFont::Measure, gfx/thebes/gfxMacFont.cpp).
        const side = Zotero.isMac ? 2 : 1;
        for (const t of svg.querySelectorAll("text")) {
            const b = t.getBBox(), what = label + ": \"" + t.textContent + "\" " + JSON.stringify([b.x, b.y, b.width, b.height]) + " in " + W + "x" + H;
            assert.isAbove(b.width, 0, what + ": drawn");
            assert.isAtLeast(b.x, -side, what + ": left");
            assert.isAtMost(b.x + b.width, W + side, what + ": right");
            assert.isAtLeast(b.y, -1, what + ": top");
            assert.isAtMost(b.y + b.height, H + 1, what + ": bottom");
        }
        const host = svg.closest("[data-wv-pp-chart]");
        assert.isAtMost(Math.round(svg.getBoundingClientRect().right), Math.round(host.getBoundingClientRect().right) + 1, label + ": the chart within its box");
    };
    // THE PARITY RULE (DEC-46, MJT 2026-12-11 11:05: "The tab should always show more than the researcher pane"; the
    // master's note (a): the tab shows every field the pane shows). Everything the side pane shows of `id` -- each
    // value of each fact and link, the identifiers, the disagreements, the tags, Added from, the "In your libraries"
    // block's figures, co-authors, venues, collections and latest works -- is read from the pane, then looked for in
    // the tab's view mode of the same record. Returns how many fields it compared.
    const parity = async (id) => {
        const v = wv._wvPeopleViewOf(win);
        v.checked = new Set(); v.sel = null; v.view = "table"; v.paneSel = id; v.pageEdit = false;
        wv._wvPeopleTabRender(win);
        const libReady = (host) => { const l = host && host.querySelector("[data-wv-pp-libitems]"); return !!l && !l.hasAttribute("data-wv-pp-scwait") && !l.querySelector("[data-wv-pp-wk='loading']"); };
        assert.isOk(await wvT.waitFor(() => { if (!(pane() && pane().getAttribute("data-wv-pp-person") === id && libReady(pane()))) { wv._wvPeoplePaneFill(win); return null; } return true; }, 8000, 60), "in the pane: " + id);
        const p = pane();
        const vals = (host, attr) => Array.from(host.querySelectorAll("[" + attr + "] .wv-pp-val[data-value]")).map((e) => e.closest("[" + attr + "]").getAttribute(attr) + "=" + e.getAttribute("data-value"));
        const attrs = (host, sel, attr) => Array.from(host.querySelectorAll(sel)).map((e) => e.getAttribute(attr));
        const texts = (host, sel) => Array.from(host.querySelectorAll(sel)).map(txt);
        const marks = (host) => Array.from(host.querySelectorAll("[data-wv-pp-fact] .wv-pp-vmark")).map((e) => e.closest("[data-wv-pp-fact]").getAttribute("data-wv-pp-fact") + "=" + txt(e));
        const lib = (host) => {
            const l = host.querySelector("[data-wv-pp-libitems]");
            return l ? { title: txt(l.querySelector(".wv-pp-sectitle")), head: texts(l, "[data-wv-pp-wkhead] > span"), co: texts(l, ".wv-pp-coname"),
                venues: texts(l, "[data-wv-pp-wk='venues'] .wv-pp-wkname"), colls: texts(l, "[data-wv-pp-wk='collections'] .wv-pp-wkname"), latest: texts(l, ".wv-pp-wklatest .wv-pp-wktitle"), chart: !!l.querySelector("[data-wv-pp-chart]") } : null;
        };
        const want = {
            facts: vals(p, "data-wv-pp-fact"),
            ids: attrs(p, "[data-wv-pp-ids] [data-wv-pp-id]", "data-wv-pp-id"),
            disagree: marks(p),
            tags: attrs(p, "[data-wv-pp-tag]", "data-wv-pp-tag"),
            from: attrs(p, "[data-wv-pp-from]", "data-wv-pp-from"),
            lib: lib(p),
        };
        wv._wvPeopleTabOpen(win, { personID: id });
        const page = () => q(".wv-pp-main[data-wv-pp-record='" + id + "']");
        assert.isOk(await wvT.waitFor(() => (page() && page().getAttribute("data-wv-pp-mode") === "view" && libReady(page()) ? true : null), 8000, 60), "the tab's view mode: " + id);
        const t = page();
        const got = { facts: vals(t, "data-wv-pp-fact"), disagree: marks(t), tags: attrs(t, "[data-wv-pp-tag]", "data-wv-pp-tag"),
            from: attrs(t, "[data-wv-pp-from]", "data-wv-pp-from"), lib: lib(t) };
        // The advisors, co-advisors, postdoc hosts and students: the page's family card chips (ppage140 cut 4, MJT
        // 2026-12-20 22:34 on the Links card beside the Academic Family Tree section: "I feel that they should be
        // consolidated"), the name's words in any order ("Grosswind, Sievert").
        const TREE = ["link.advisor", "link.coadvisor", "link.postdoc", "link.student", "reverse"];
        const words = (x) => String(x || "").toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").split(/[^\p{L}\p{N}]+/u).filter(Boolean).sort().join(" ");
        const chips = Array.from(t.querySelectorAll("[data-wv-pp-sec='family'] .wv-pp-lt-chip .wv-pp-coname")).map((e) => words(txt(e)));
        for (const f of want.facts) {
            const k = f.slice(0, f.indexOf("="));
            if (TREE.includes(k)) assert.include(chips, words(f.slice(f.indexOf("=") + 1)), "the tab shows the pane's " + f + " as a family chip: " + JSON.stringify(chips));
            else assert.include(got.facts, f, "the tab shows the pane's " + f);
        }
        for (const k of want.ids) assert.isOk(t.querySelector("[data-wv-pp-fact='" + k + "'] .wv-pp-val"), "the tab shows the identifier " + k);
        for (const d of want.disagree) assert.include(got.disagree, d, "the tab shows the disagreement " + d);
        for (const g of want.tags) assert.include(got.tags, g, "the tab shows the tag " + g);
        for (const f of want.from) assert.include(got.from, f, "the tab shows Added from");
        // The tab lists more (DEC-46 Q6: 12 co-authors, 8 venues, 8 collections against 6, 3, 3): every list of the
        // pane is the START of the tab's, in the same order; the title, the figures and the chart are the same.
        assert.isOk(got.lib && want.lib, "the \"In your libraries\" block in both");
        // The page's block has its tab for a title, how it counts in that tab's tooltip (notetop140).
        const ot = t.querySelector(".wv-pp-ptab[data-wv-pp-ptabof='overview']");
        assert.deepEqual((ot.getAttribute("data-wv-pp-tip") || ot.getAttribute("title")).split("\n"), ["Overview", t.querySelector(".wv-pp-scope") ? "The publications listed, each counted once" : "In your libraries, by author name"], "the tab says how it counts");
        assert.deepEqual([got.lib.head, got.lib.chart], [want.lib.head, want.lib.chart], "the tab shows the pane's \"In your libraries\" figures");
        for (const k of ["co", "venues", "colls"]) assert.deepEqual(got.lib[k].slice(0, want.lib[k].length), want.lib[k], "the tab shows the pane's " + k + " first");
        // The one exception (ppage140, MJT 2026-12-20 21:37): the latest works, the side pane's alone -- the tab lists
        // every publication under the block.
        assert.deepEqual(got.lib.latest, [], "no Latest works on the full page");
        // The two tracks, and the item pane beside the Publications.
        assert.isOk(t.querySelector("[data-wv-pp-track='profile']") && t.querySelector("[data-wv-pp-track='main'] [data-wv-pp-libitems]"), "the profile and the main track");
        q("[data-wv-pp-act='back']").click();
        assert.isOk(await wvT.waitFor(() => (rowOf(R.Lostrel.id) ? true : null), 4000, 30), "back to the table");
        return want.facts.length + want.ids.length + want.disagree.length + want.tags.length + want.from.length + (want.lib ? want.lib.head.length + want.lib.co.length + want.lib.venues.length + want.lib.colls.length + want.lib.latest.length + 1 : 0);
    };

    before(async function () {
        wv = wvT.plugin();
        for (const m of ["_wvPeopleTabOpen", "_wvPeopleViewOf", "_wvPeopleCreate", "_wvPeopleTableOf", "_wvPeoplePaneToggle", "_wvPeopleLibIndexBuild"]) wvT.method(m);
        win = Zotero.getMainWindow(); doc = win.document;
        for (const k of PREFS) { try { Zotero.Prefs.clear("weavero." + k); } catch (e) {} }
        try { await IOUtils.remove(storePath(), { ignoreAbsent: true }); } catch (e) {}
        wv._wvPeopleDB = null;
        await wv._wvPeopleLoad();
        R.Lostrel = await wv._wvPeopleCreate("Lostrel", "Dorvin");
        R.Lostrel.check = false;
        R.Lostrel.lines.push(L("orcid", "0000-0000-0007-1053"), L("openalex", "A9900007102", "openalex", "confirmed"),
            L("institution", "University of Twente", "orcid", "confirmed"), L("institution", "Twente", "scholar", "suggested"),
            L("position", "Professor"),
            L("link.student", "Ann One"), L("link.student", "Bob Two"), L("link.student", "Cy Three"), L("link.student", "Dee Four"),
            L("link.advisor", "Sievert Grosswind", "me", "chosen", { years: "1992" }));
        R.Lostrel.from = { key: "ABCD1234", title: "Rayleigh-Bénard convection" };
        R.Birrel = await wv._wvPeopleCreate("Birrel", "Jamis");
        R.Birrel.lines.push(L("institution", "Brown University"));
        await wv._wvPeopleSave(Object.values(R));
        await wv._wvPeopleLibIndexBuild();
        wv._wvPeopleTabOpen(win, {});
        const v = wv._wvPeopleViewOf(win);
        v.sel = null; v.view = "table"; v.filter = "all"; v.fix = null; v.q = "";
        wv._wvPeopleTabRender(win);
        assert.isOk(await wvT.waitFor(() => (rowOf(R.Lostrel.id) && rowOf(R.Birrel.id) ? true : null), 8000, 40), "the table");
    });

    after(async function () {
        try { wv._wvPeopleTabClose(win); } catch (e) {}
        try { for (const r of wv._wvPeopleAllSync().slice()) await wv._wvPeopleRemove(r.id); } catch (e) {}
        try { await IOUtils.remove(storePath(), { ignoreAbsent: true }); } catch (e) {}
        wv._wvPeopleDB = null;
        for (const k of PREFS) { try { Zotero.Prefs.clear("weavero." + k); } catch (e) {} }
        try { const ZT = win.Zotero_Tabs; ZT.select(ZT._tabs.find((t) => String(t.type).startsWith("library")).id); } catch (e) {}
    });

    it("the layout: the left pane, the table, the splitter, the right pane; nothing selected: a hint", function () {
        const r = root();
        const kids = Array.from(r.children).map((c) => c.classList[0]);
        assert.deepEqual(kids.filter((k) => /^wv-pp-(side|main|splitter|pane)$/.test(k)), ["wv-pp-side", "wv-pp-main", "wv-pp-splitter", "wv-pp-pane"]);
        // The splitter is Zotero's item-pane splitter (ppage140 cut 2; _splitter.scss #zotero-items-splitter): a
        // transparent band of --draggable-size over the table's edge, Zotero's 1-px line on the pane's side, the resize
        // cursor, no band of its own on hover (it was a grey --fill-quinary one).
        const sp = q(".wv-pp-splitter");
        const scs = win.getComputedStyle(sp);
        assert.strictEqual(scs.cursor, "ew-resize");
        assert.strictEqual(scs.backgroundColor, "rgba(0, 0, 0, 0)", "transparent");
        assert.strictEqual(scs.borderInlineEndWidth, "1px", "the line on the pane's side");
        assert.strictEqual(scs.borderInlineStartWidth, "0px");
        const probe = sp.appendChild(doc.createElementNS("http://www.w3.org/1999/xhtml", "span"));
        probe.style.color = "var(--fill-quarternary)";
        assert.strictEqual(scs.borderInlineEndColor, win.getComputedStyle(probe).color, "Zotero's splitter colour (--material-border-quarternary)");
        probe.remove();
        const sr = sp.getBoundingClientRect(), pr0 = pane().getBoundingClientRect();
        const dsize = parseFloat(scs.getPropertyValue("--draggable-size")) || 5;
        assert.approximately(sr.width, dsize + 1, 0.5, "the band and its line");
        assert.approximately(pr0.left, sr.right - 1, 0.5, "the line is the pane's edge");
        assert.approximately(q(".wv-pp-main").getBoundingClientRect().right, sr.left + dsize - 1, 0.5, "the band reaches over the table's edge");
        const IU = /** @type {any} */ (globalThis).InspectorUtils || /** @type {any} */ (win).InspectorUtils;
        if (IU) {
            IU.addPseudoClassLock(sp, ":hover");
            try { assert.strictEqual(win.getComputedStyle(sp).backgroundColor, "rgba(0, 0, 0, 0)", "no band on hover"); }
            finally { IU.removePseudoClassLock(sp, ":hover"); }
        }
        assert.strictEqual(pane().getAttribute("data-wv-pp-pane"), "none");
        assert.strictEqual(txt(pane().querySelector(".wv-pp-pane-hint")), "No researcher selected");
    });

    it("a click selects the row and shows it in the pane; the table stays; the arrow keys move it", async function () {
        press(rowOf(R.Lostrel.id).querySelector(".wv-pp-tnametext"));
        assert.isOk(await wvT.waitFor(() => (pane() && pane().getAttribute("data-wv-pp-person") === R.Lostrel.id ? true : null), 4000, 30), "Lostrel in the pane");
        assert.isNull(wv._wvPeopleViewOf(win).sel, "no page opened");
        assert.isOk(q(".wv-pp-table"), "the table stays");
        // The pane: the header, the identifiers on one line, the position and institution shown, the links, the library.
        assert.strictEqual(txt(pane().querySelector(".wv-pp-avatar")), "DL");
        assert.include(txt(pane().querySelector(".wv-pp-name")), "Lostrel");
        assert.include(txt(pane().querySelector(".wv-pp-hsub")), "University of Twente");
        assert.deepEqual(Array.from(pane().querySelectorAll("[data-wv-pp-ids] [data-wv-url]")).map((a) => a.getAttribute("data-wv-pp-id")), ["orcid", "openalex"]);
        assert.deepEqual(Array.from(pane().querySelectorAll("[data-wv-pp-fact='institution'] .wv-pp-val")).map((e) => e.getAttribute("data-value")), ["University of Twente"], "the institution shown only");
        const students = pane().querySelector("[data-wv-pp-fact='link.student']");
        // Every name (until 2026-12-02: three, then "1 more"; MJT: "Still plenty of space: why not use it?").
        assert.lengthOf(students.querySelectorAll(".wv-pp-val"), 4, "the four names");
        assert.isNull(students.querySelector(".wv-pp-more"), "no \"more\" under the cap");
        // "Added from" is on the Data Sources page (ppage140, srcpage140) (MJT 2026-12-20 21:50: "This is not useful").
        assert.isNull(pane().querySelector("[data-wv-pp-from]"), "no Added from line in the pane");
        assert.isOk(pane().querySelector("[data-wv-pp-libitems]"), "the library's line");
        // No source chip, no Add..., no family tree.
        for (const sel of [".wv-pp-src", "[data-wv-pp-do='add']", ".wv-pp-vbtns", "[data-wv-pp-sec='family']", ".wv-pp-linkadd"]) assert.isNull(pane().querySelector(sel), "none in the pane: " + sel);
        assert.deepEqual(Array.from(pane().querySelectorAll(".wv-pp-actions [data-wv-pp-act]")).map((b) => b.getAttribute("data-wv-pp-act")), ["follow", "page-edit", "lookup", "sources", "more", "pane-open"]);
        // The arrow keys move the selection; the pane follows.
        const tree = wv._wvPeopleTableOf(win);
        const ids = wv._wvPeopleTableIds(win);
        q("#wv-pp-tbl").dispatchEvent(new win.KeyboardEvent("keydown", { key: ids.indexOf(R.Birrel.id) < ids.indexOf(R.Lostrel.id) ? "ArrowUp" : "ArrowDown", bubbles: true, cancelable: true }));
        assert.isOk(await wvT.waitFor(() => (pane().getAttribute("data-wv-pp-person") === R.Birrel.id ? true : null), 4000, 30), "Birrel in the pane");
        assert.strictEqual(ids[tree.selection.focused], R.Birrel.id);
    });

    it("a double-click, Enter or Open opens the full page", async function () {
        const back = async () => {
            q("[data-wv-pp-act='back']").click();
            assert.isOk(await wvT.waitFor(() => (rowOf(R.Lostrel.id) ? true : null), 4000, 30));
        };
        rowOf(R.Lostrel.id).querySelector(".wv-pp-tnametext").dispatchEvent(new win.MouseEvent("dblclick", { bubbles: true, cancelable: true, button: 0 }));
        assert.isOk(await wvT.waitFor(() => (q(".wv-pp-main[data-wv-pp-record='" + R.Lostrel.id + "']") ? true : null), 4000, 30), "double-click: the page");
        assert.isNull(pane(), "no pane beside the page");
        await back();
        const tree = wv._wvPeopleTableOf(win);
        tree.selection.select(wv._wvPeopleTableIds(win).indexOf(R.Birrel.id));
        q("#wv-pp-tbl").dispatchEvent(new win.KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
        assert.isOk(await wvT.waitFor(() => (q(".wv-pp-main[data-wv-pp-record='" + R.Birrel.id + "']") ? true : null), 4000, 30), "Enter: the page");
        await back();
        press(rowOf(R.Lostrel.id).querySelector(".wv-pp-tnametext"));
        const open = await wvT.waitFor(() => pane().querySelector("[data-wv-pp-act='pane-open']"), 4000, 30);
        open.click();
        assert.isOk(await wvT.waitFor(() => (q(".wv-pp-main[data-wv-pp-record='" + R.Lostrel.id + "']") ? true : null), 4000, 30), "Open: the page");
        await back();
    });

    it("several rows checked: the count and the bulk actions in the pane", async function () {
        const cb = (id) => rowOf(id).querySelector("input.wv-pp-rowcheck");
        press(cb(R.Lostrel.id));
        press(cb(R.Birrel.id));
        assert.isOk(await wvT.waitFor(() => (pane().getAttribute("data-wv-pp-pane") === "many" ? true : null), 4000, 30), "the count");
        assert.strictEqual(txt(pane().querySelector(".wv-pp-pane-count")), "2 researchers selected");
        assert.includeMembers(Array.from(pane().querySelectorAll("[data-wv-pp-bulk]")).map((b) => b.getAttribute("data-wv-pp-bulk")), ["follow", "unfollow", "merge"]);
        q("#wv-pp-tbl").dispatchEvent(new win.KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
        assert.isOk(await wvT.waitFor(() => (pane().getAttribute("data-wv-pp-pane") !== "many" ? true : null), 4000, 30), "back to one");
    });

    it("the pane collapses and opens again; its state and width survive the tab's reopening", async function () {
        const w0 = pane().getBoundingClientRect().width;
        assert.isAbove(w0, 150, "a pane with a width");
        wv._wvPeoplePaneToggle(win, true);
        assert.isOk(await wvT.waitFor(() => (root().getAttribute("data-wv-pp-pane-collapsed") === "true" ? true : null), 4000, 30), "collapsed");
        assert.strictEqual(win.getComputedStyle(pane()).display, "none", "out of the way");
        assert.isTrue(JSON.parse(String(Zotero.Prefs.get("weavero.people.pane") || "{}")).c, "kept");
        wv._wvPeopleTabClose(win);
        wv._wvPeopleTabOpen(win, {});
        assert.isOk(await wvT.waitFor(() => (root() && root().getAttribute("data-wv-pp-pane-collapsed") === "true" ? true : null), 8000, 40), "still collapsed after a reopening");
        // Collapsed: its toggle is the last control of the centre's toolbar (the tab's top corner then); it opens the pane again.
        const tg = q("[data-wv-pp-act='pane-toggle']");
        assert.isOk(tg, "the toggle stays reachable");
        assert.strictEqual(tg.parentNode, q(".wv-pp-main > .wv-pp-tb > .wv-pp-tbrow"), "in the centre's toolbar");
        assert.isNull(tg.nextElementSibling, "at its end");
        assert.strictEqual(tg.getAttribute("aria-expanded"), "false");
        tg.doCommand();
        assert.isOk(await wvT.waitFor(() => (root().getAttribute("data-wv-pp-pane-collapsed") !== "true" && pane() && win.getComputedStyle(pane()).display !== "none" ? true : null), 4000, 30), "open again");
        assert.isFalse(!!JSON.parse(String(Zotero.Prefs.get("weavero.people.pane") || "{}")).c);
        assert.isOk(pane().querySelector("[data-wv-pp-act='pane-toggle']"), "the toggle back in the pane");
        assert.lengthOf(qa("[data-wv-pp-act='pane-toggle']"), 1, "one toggle");
        // A width set by the splitter is kept too.
        Zotero.Prefs.set("weavero.people.pane", JSON.stringify({ w: 333 }));
        wv._wvPeopleTabRender(win);
        assert.isOk(await wvT.waitFor(() => (Math.round(pane().getBoundingClientRect().width) === 333 ? true : null), 4000, 30), "333 px: " + pane().getBoundingClientRect().width);
    });

    // In a window of 600 px the list was 49 px wide between the two panes (seen 2026-12-22, Zotero 10 and 11).
    describe("in a window too narrow for the three columns", function () {
        let size, st, saved;
        const pref = () => String(Zotero.Prefs.get("weavero.people.pane") || "{}");
        const shut = () => root().getAttribute("data-wv-pp-pane-collapsed") === "true" && win.getComputedStyle(pane()).display === "none";
        const toggle = () => q("[data-wv-pp-act='pane-toggle']").doCommand();
        const to = async (w) => {
            await wvT.sizeInside(win, w);
            assert.isOk(await wvT.waitFor(() => (Math.round(root().getBoundingClientRect().width) === w ? true : null), 5000, 30), "fixture: the tab " + w + " px wide, is " + root().getBoundingClientRect().width);
            await wvT.sleep(150);   // fixed-wait: the width's watch runs with the next frame; "nothing happens" is checked too
        };
        before(function () {
            size = [win.outerWidth, win.outerHeight];
            // Zotero's own minimum for the window depends on the tab it was made narrow in.
            st = doc.createElementNS("http://www.w3.org/1999/xhtml", "style");
            st.textContent = "#main-window { min-width: 0 !important; }";
            doc.documentElement.append(st);
        });
        beforeEach(async function () {
            v0();
            await to(1200);
            wv._wvPeoplePaneToggle(win, false);
            assert.isFalse(shut(), "fixture: the pane open");
            saved = pref();
        });
        after(async function () {
            st.remove();
            win.resizeTo(size[0], size[1]);
            Zotero.Prefs.clear("weavero.people.pane");
            wv._wvPeopleViewOf(win).paneSt = null;
            await wvT.waitFor(() => win.outerWidth === size[0], 5000, 30);
            v0();
        });

        it("the details pane steps aside, the list has its room; back with the room, nothing saved, no flicker at the limit", async function () {
            await to(930);
            assert.isFalse(shut(), "930 px: still there");
            await to(926);
            assert.isTrue(shut(), "926 px: aside");
            const tg = q("[data-wv-pp-act='pane-toggle']");
            assert.strictEqual(tg.parentNode, q(".wv-pp-main > .wv-pp-tb > .wv-pp-tbrow"), "its button where a collapsed pane has it");
            assert.strictEqual(tg.getAttribute("aria-expanded"), "false");
            await to(930);
            assert.isTrue(shut(), "930 px, from under the limit: not yet back");
            await to(600);
            assert.isAtLeast(q(".wv-pp-main").getBoundingClientRect().width, 330, "the list at 600 px");
            assert.strictEqual(win.innerWidth, 600, "the window is left as it is");
            assert.strictEqual(pref(), saved, "nothing saved");
            await to(940);
            assert.isFalse(shut(), "940 px: back");
            assert.isOk(pane().querySelector("[data-wv-pp-act='pane-toggle']"), "with its button");
            assert.strictEqual(pref(), saved, "nothing saved");
        });

        it("a researcher selected there does not open it; the button does, and holds until it is closed or the window widened", async function () {
            await to(800);
            press(rowOf(R.Lostrel.id).querySelector(".wv-pp-tnametext"));
            assert.isOk(await wvT.waitFor(() => (wv._wvPeopleViewOf(win).paneSel === R.Lostrel.id ? true : null), 4000, 30), "fixture: selected");
            assert.isTrue(shut(), "a selection leaves it aside");
            toggle();
            assert.isFalse(shut(), "opened by hand");
            assert.strictEqual(pane().getAttribute("data-wv-pp-person"), R.Lostrel.id, "with the researcher selected");
            await to(700);
            wv._wvPeopleTabRender(win);
            assert.isFalse(shut(), "a narrower window and a redraw leave it open");
            toggle();
            assert.isTrue(shut(), "closed by hand");
            toggle();
            assert.strictEqual(pref(), saved, "none of these clicks is saved");
            await to(1200);
            assert.isFalse(shut(), "open in the wide window, as it was");
            await to(800);
            assert.isTrue(shut(), "aside again: the click held for that time only");
            toggle(); toggle();
            await to(1200);
            assert.isFalse(shut(), "closed by hand there: still open in the wide window");
        });

        it("a pane the user had collapsed stays so in the wide window, unless they open it in the narrow one", async function () {
            toggle();
            const c = pref();
            assert.isTrue(JSON.parse(c).c, "fixture: collapsed and saved");
            await to(800);
            await to(1200);
            assert.isTrue(shut(), "as the user had it");
            assert.strictEqual(pref(), c);
            await to(800);
            toggle();
            assert.isFalse(shut(), "opened there");
            await to(1200);
            assert.isFalse(shut(), "open from then on");
            assert.isNotOk(JSON.parse(pref()).c);
        });

        it("with the left pane collapsed there is room for it down to 727 px", async function () {
            await to(800);
            wv._wvPeopleSideToggle(win, true);
            try {
                assert.isFalse(shut(), "back: 200 px more");
                await to(720);
                assert.isTrue(shut());
            }
            finally { wv._wvPeopleSideToggle(win, false); }
        });
    });

    // MJT 2026-12-02: "Can you keep the same toggle buttons as in the other tabs?" The library tab's two: at the
    // left Weavero's Toggle Collections Pane (toolbarbutton.zotero-tb-button, 28 x 28, Zotero's 20-px sidebar.svg,
    // first in the collections toolbar, at the start of the items toolbar while the pane is collapsed), at the right
    // Zotero's Toggle Item Pane (28 x 28, the same drawing mirrored). Before the change: an 18 x 22 "›" on the
    // splitter, and no way to collapse the left pane.
    it("the two pane toggles, as the library tab's: the same artwork and box, each in its corner; the left pane collapses, its toggle moves to the centre's toolbar", async function () {
        wvT.method("_wvPeopleSideToggle");
        const SIDEBAR = "chrome://zotero/skin/20/universal/sidebar.svg";
        const side = () => q(".wv-pp-side");
        const stg = () => q("[data-wv-pp-act='side-toggle']");
        const ptg = () => q("[data-wv-pp-act='pane-toggle']");
        const stored = () => JSON.parse(String(Zotero.Prefs.get("weavero.people.pane") || "{}"));
        try {
            assert.isNull(q(".wv-pp-splitter button, .wv-pp-splitter toolbarbutton"), "no button on the splitter any more");
            for (const [name, b] of [["left", stg()], ["right", ptg()]]) {
                assert.isOk(b, name + ": the toggle");
                assert.strictEqual(b.localName, "toolbarbutton", name);
                assert.isTrue(b.classList.contains("zotero-tb-button"), name + ": Zotero's toolbar button");
                const r = b.getBoundingClientRect();
                assert.deepEqual([Math.round(r.width), Math.round(r.height)], [28, 28], name + ": Zotero's 28-px box");
                assert.include(win.getComputedStyle(b).listStyleImage, SIDEBAR, name + ": Zotero's sidebar.svg");
                const icon = b.querySelector(".toolbarbutton-icon");
                assert.isOk(icon, name + ": its icon");
                assert.deepEqual([Math.round(icon.getBoundingClientRect().width), Math.round(icon.getBoundingClientRect().height)], [20, 20], name + ": the 20-px drawing at 20 px");
                assert.strictEqual(b.getAttribute("aria-expanded"), "true", name);
            }
            assert.isOk((await win.fetch(SIDEBAR)).ok, "the file is there");
            // The left one: Weavero's own words, the library toggle's place and margin.
            assert.strictEqual(stg().getAttribute("tooltiptext"), "Toggle Navigation Pane");
            assert.strictEqual(stg().parentNode, side().querySelector(".wv-pp-tb > .wv-pp-tbrow"), "in the left pane's toolbar");
            assert.isNull(stg().previousElementSibling, "first in it");
            // Alone there since 2026-12-20 (MJT: the add button on top of the centre pane, people-table.spec.js).
            assert.isNull(stg().nextElementSibling, "alone: the add button is the centre's");
            // The right one: Zotero's own words, in Zotero's language; mirrored as Zotero's (LTR), at the pane's top corner.
            const zotero = /** @type {any} */ (Zotero).ftl.formatMessagesSync([{ id: "toggle-item-pane" }])[0].attributes.find((a) => a.name === "tooltiptext").value;
            assert.strictEqual(ptg().getAttribute("tooltiptext"), zotero, "Zotero's Toggle Item Pane");
            assert.strictEqual(ptg().closest(".wv-pp-pane"), pane(), "in the open pane");
            if (win.getComputedStyle(root()).direction === "ltr") {
                assert.match(win.getComputedStyle(ptg().querySelector(".toolbarbutton-icon")).transform, /^matrix\(-1, 0, 0, 1,/, "mirrored, as Zotero's");
                assert.strictEqual(win.getComputedStyle(stg().querySelector(".toolbarbutton-icon")).transform, "none", "the left one as drawn");
            }
            const pr = pane().getBoundingClientRect(), tr = ptg().getBoundingClientRect();
            assert.closeTo(tr.top - pr.top, 6, 1.5, "6 px under the top, as in Zotero's side navigation");
            assert.isAtMost(pr.right - tr.right, 24, "at the pane's end: " + (pr.right - tr.right));
            // Where each toggle sits from its edge of the tab: the same in every state, as the library's toggle
            // (review 2026-12-02: the left one moved 4 px at each click, 14 px more into a page's header; the
            // right one 11 px). LTR runner: the left edge is the start.
            const ltr = win.getComputedStyle(root()).direction === "ltr";
            const fromStart = () => stg().getBoundingClientRect().left - root().getBoundingClientRect().left;
            const fromEnd = () => root().getBoundingClientRect().right - ptg().getBoundingClientRect().right;
            const start0 = fromStart(), end0 = fromEnd();
            if (ltr) {
                assert.closeTo(start0, 8, 1, "the left toggle 8 px from the tab's start");
                assert.closeTo(end0, 7, 1, "the right toggle 7 px from the tab's end");
            }
            // Both in the Tab order, as Zotero's side-navigation toggle (tabindex 0): the "›" they replaced was.
            for (const b of [stg(), ptg()]) assert.strictEqual(b.getAttribute("tabindex"), "0", "reachable with Tab: " + b.getAttribute("data-wv-pp-act"));
            // The header is beside it, not under it.
            v0();
            // The redraw mounts the table again through ReactDOM.createRoot (people-table.ts
            // _wvPeopleTableMount), whose rows come a frame or more later: wait for the row, as after
            // every other redraw here (trial1202 gate 2026-12-02, Zotero 10: "rowOf(...) is null").
            assert.isOk(await wvT.waitFor(() => (rowOf(R.Lostrel.id) ? true : null), 4000, 30), "the table again");
            press(rowOf(R.Lostrel.id).querySelector(".wv-pp-tnametext"));
            assert.isOk(await wvT.waitFor(() => (pane() && pane().getAttribute("data-wv-pp-person") === R.Lostrel.id ? true : null), 4000, 30), "Lostrel in the pane");
            const nr = pane().querySelector(".wv-pp-name").getBoundingClientRect(), t2 = ptg().getBoundingClientRect();
            assert.isTrue(nr.right <= t2.left + 0.5 || nr.top >= t2.bottom - 0.5, "the name clear of the toggle: " + JSON.stringify([nr.right, t2.left, nr.top, t2.bottom]));
            // The left pane collapses: out of the way, kept; its toggle first in the centre's toolbar.
            const mainW = q(".wv-pp-main").getBoundingClientRect().width;
            stg().doCommand();
            assert.isOk(await wvT.waitFor(() => (root().getAttribute("data-wv-pp-side-collapsed") === "true" ? true : null), 4000, 30), "collapsed");
            assert.strictEqual(win.getComputedStyle(side()).display, "none", "the left pane out of the way");
            assert.isAbove(q(".wv-pp-main").getBoundingClientRect().width, mainW + 100, "the centre takes its room");
            assert.isTrue(stored().s, "kept");
            assert.lengthOf(qa("[data-wv-pp-act='side-toggle']"), 1, "one toggle");
            assert.strictEqual(stg().parentNode, q(".wv-pp-main > .wv-pp-tb > .wv-pp-tbrow"), "in the centre's toolbar");
            assert.isNull(stg().previousElementSibling, "first in it");
            // The add button right after it, as New Item after the library's collections toggle (2026-12-20).
            assert.strictEqual(stg().nextElementSibling.getAttribute("data-wv-pp-act"), "add-researcher", "the add button after it");
            assert.closeTo(stg().nextElementSibling.getBoundingClientRect().left - stg().getBoundingClientRect().right, 8, 0.5, "8 px apart, as two items-toolbar buttons");
            assert.strictEqual(stg().getAttribute("aria-expanded"), "false");
            assert.isAbove(stg().getBoundingClientRect().width, 0, "on screen");
            if (ltr) assert.closeTo(fromStart(), start0, 1, "not moved by the collapse");
            // Per window (review 2026-12-02; the plan's row J): the pref is only the next tab's or window's
            // default. Another window writing it -- here by hand, as its toggle would -- changes nothing drawn
            // here, and this window's toggle acts on what it shows. Before: every redraw read the pref, and a
            // first click in the second window only wrote the state it already showed.
            Zotero.Prefs.set("weavero.people.pane", JSON.stringify({ c: false, s: false }));
            wv._wvPeopleTabRender(win);
            assert.strictEqual(root().getAttribute("data-wv-pp-side-collapsed"), "true", "still collapsed here after another window's write");
            // A page open: the toggle at the start of its header.
            wv._wvPeopleTableOpen(win, R.Birrel.id, false);
            assert.isOk(await wvT.waitFor(() => (q(".wv-pp-main[data-wv-pp-record='" + R.Birrel.id + "']") ? true : null), 4000, 30), "the page");
            assert.strictEqual(stg().parentNode, q(".wv-pp-main > .wv-pp-head"), "in the page's header");
            assert.isNull(stg().previousElementSibling, "before the Back arrow");
            if (ltr) assert.closeTo(fromStart(), start0, 1, "not moved in the page's header");
            q("[data-wv-pp-act='back']").click();
            assert.isOk(await wvT.waitFor(() => (rowOf(R.Lostrel.id) ? true : null), 4000, 30));
            // Enter on the focused toggle: the pane comes back, the focus on the toggle drawn in its place; once
            // more and it goes again.
            stg().focus();
            stg().dispatchEvent(new win.KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
            assert.isOk(await wvT.waitFor(() => (root().getAttribute("data-wv-pp-side-collapsed") !== "true" ? true : null), 4000, 30), "Enter: open");
            assert.strictEqual(doc.activeElement, stg(), "the focus on the new toggle");
            stg().dispatchEvent(new win.KeyboardEvent("keydown", { key: " ", bubbles: true, cancelable: true }));
            assert.isOk(await wvT.waitFor(() => (root().getAttribute("data-wv-pp-side-collapsed") === "true" ? true : null), 4000, 30), "Space: collapsed again");
            // Kept across the tab's reopening, with the details pane's own state untouched.
            wv._wvPeoplePaneToggle(win, true);
            assert.deepEqual([stored().s, stored().c], [true, true], "both kept in the one pref");
            wv._wvPeopleTabClose(win);
            wv._wvPeopleTabOpen(win, {});
            assert.isOk(await wvT.waitFor(() => (root() && root().getAttribute("data-wv-pp-side-collapsed") === "true" && root().getAttribute("data-wv-pp-pane-collapsed") === "true" ? true : null), 8000, 40), "both still collapsed");
            // Both collapsed: the two toggles at the two ends of the centre's toolbar.
            const row = q(".wv-pp-main > .wv-pp-tb > .wv-pp-tbrow");
            assert.strictEqual(row.firstElementChild, stg(), "the left toggle first");
            assert.strictEqual(row.lastElementChild, ptg(), "the right toggle last");
            if (ltr) {
                assert.closeTo(fromStart(), start0, 1, "the left toggle where it was");
                assert.closeTo(fromEnd(), end0, 1, "the right toggle where it was in the open pane");
                assert.isAtMost(q(".wv-pp-main").scrollWidth, q(".wv-pp-main").clientWidth, "no sideways scroll for it");
            }
            stg().doCommand();
            assert.isOk(await wvT.waitFor(() => (root().getAttribute("data-wv-pp-side-collapsed") !== "true" && win.getComputedStyle(side()).display !== "none" ? true : null), 4000, 30), "open again");
            assert.isFalse(!!stored().s);
            assert.isTrue(stored().c, "the details pane's state as it was");
        }
        finally {
            try { Zotero.Prefs.clear("weavero.people.pane"); } catch (e) {}
            // The window's own states too (per window since review 2026-12-02): both panes open again.
            { const vv = wv._wvPeopleViewOf(win); if (vv) vv.paneSt = null; }
            v0();
        }
    });

    it("the pane shows every fact of the page's Facts section, in the record's order, each with its value; none that has no value", async function () {
        const FACTS = ["position", "institution", "country", "phd.institution", "phd.country", "phd.year", "phd.thesis", "birth.year", "web"];
        R.Gross = await wv._wvPeopleCreate("Grosswind", "Sievert");
        R.Gross.check = false;
        R.Gross.lines.push(L("position", "Professor emeritus"), L("institution", "Philipps-Universität Waldburg"), L("country", "DE"),
            L("phd.institution", "Universität Waldburg"), L("phd.country", "DE"), L("phd.year", "1965"),
            L("phd.thesis", "Zur Theorie der Papierschiffe"), L("birth.year", "1930"), L("web", "https://example.org/grosswind"));
        await wv._wvPeopleSave([R.Gross]);
        wv._wvPeopleTabRender(win);
        assert.isOk(await wvT.waitFor(() => (rowOf(R.Gross.id) ? true : null), 4000, 30), "Grosswind in the table");
        const show = async (id) => {
            const v = wv._wvPeopleViewOf(win);
            v.checked = new Set();
            v.paneSel = id;
            wv._wvPeoplePaneFill(win);
            assert.isOk(await wvT.waitFor(() => (pane() && pane().getAttribute("data-wv-pp-person") === id ? true : null), 4000, 30), "in the pane: " + id);
        };
        const factsShown = () => Array.from(pane().querySelectorAll("[data-wv-pp-sec='facts'] [data-wv-pp-fact]")).map((e) => e.getAttribute("data-wv-pp-fact"));
        const valueOf = (f) => txt(pane().querySelector("[data-wv-pp-sec='facts'] [data-wv-pp-fact='" + f + "'] .wv-pp-vtext"));
        await show(R.Gross.id);
        assert.deepEqual(factsShown(), FACTS, "every fact, in the record's order");
        assert.deepEqual(Array.from(pane().querySelectorAll("[data-wv-pp-sec='facts'] [data-wv-pp-flabel]")).map((e) => e.getAttribute("data-wv-pp-flabel")), FACTS, "each with its label");
        for (const e of pane().querySelectorAll("[data-wv-pp-sec='facts'] [data-wv-pp-flabel]")) assert.isAbove(txt(e).length, 0, "a label's text: " + e.getAttribute("data-wv-pp-flabel"));
        assert.strictEqual(valueOf("position"), "Professor emeritus");
        assert.strictEqual(valueOf("country"), "Germany", "a country by its name");
        assert.strictEqual(valueOf("phd.country"), "Germany");
        assert.strictEqual(valueOf("phd.institution"), "Universität Waldburg");
        assert.strictEqual(valueOf("phd.year"), "1965");
        assert.strictEqual(valueOf("phd.thesis"), "Zur Theorie der Papierschiffe");
        assert.strictEqual(valueOf("birth.year"), "1930");
        assert.strictEqual(pane().querySelector("[data-wv-pp-sec='facts'] [data-wv-pp-fact='web'] .wv-pp-vtext").getAttribute("data-wv-url"), "https://example.org/grosswind", "the web page a link");
        // The view mode: no source, no button.
        for (const sel of [".wv-pp-src", ".wv-pp-vbtns", "[data-wv-pp-do='add']"]) assert.isNull(pane().querySelector("[data-wv-pp-sec='facts'] " + sel), "none in the pane: " + sel);
        // The pane's narrow layout: the labels' column at most 40 % of it.
        const fg = pane().querySelector("[data-wv-pp-sec='facts'] .wv-pp-facts");
        const lw = Math.max(...Array.from(fg.querySelectorAll(".wv-pp-flabel")).map((e) => e.getBoundingClientRect().width));
        assert.isAtMost(lw, fg.getBoundingClientRect().width * 0.4 + 0.5, "the labels' column");
        // A researcher with the institution alone: that fact alone, no empty field.
        await show(R.Birrel.id);
        assert.deepEqual(factsShown(), ["institution"], "no field without a value");
        // And the page's view mode shows the same facts as the pane.
        wv._wvPeopleTableOpen(win, R.Gross.id, false);
        assert.isOk(await wvT.waitFor(() => (q(".wv-pp-main[data-wv-pp-record='" + R.Gross.id + "']") ? true : null), 4000, 30), "the page");
        assert.deepEqual(Array.from(q(".wv-pp-main [data-wv-pp-sec='facts']").querySelectorAll("[data-wv-pp-fact]")).map((e) => e.getAttribute("data-wv-pp-fact")), FACTS, "the page's own Facts");
        q("[data-wv-pp-act='back']").click();
        assert.isOk(await wvT.waitFor(() => (rowOf(R.Lostrel.id) ? true : null), 4000, 30));
    });

    // MJT 2026-12-02, on the pane of a researcher with seven students and 96 items ("4 more", three
    // titles, the rest of the pane empty): "Still plenty of space: why not use it?". Every link; "N
    // more" only past a cap (12 names of a kind; the rule itself: test/unit/people-list.unit.ts
    // wvPpCapped), a button that draws the rest in place. (The items: the next test.)
    // Before the change (ui1202-a): three names, a "more" that was no button.
    it("parity (DEC-46): the tab's view mode shows every field the side pane shows -- facts, identifiers, disagreements, tags, Added from, the library block", async function () {
        const n = await parity(R.Lostrel.id);
        assert.isAtLeast(n, 8, "a record with facts, identifiers and links to compare: " + n);
        v0();
    });

    // ppage140 (MJT 2026-12-20 21:38: "I should probably acknowledge where the data is coming from for the Researchers
    // page"; 21:50: "... Maybe hidden in a information icon at the top right?"): a Data Sources button among the header's
    // icons, in the side pane and on the page, Zotero's info drawing. It opened a small menu; since srcpage140 (MJT
    // 2026-12-22: "The top right info button is too small to give useful information") a page: people-sources-page.spec.js.
    it("the header's Data Sources button, in the pane and on the page: its place, its drawing, the page it opens", async function () {
        const want = [["openalex", "https://openalex.org/A9900007102"], ["orcid", "https://orcid.org/0000-0000-0007-1053"]];
        const check = async (host, where) => {
            assert.isNull(host.querySelector("[data-wv-pp-srcline]"), where + ": no per-section Data line");
            assert.isNull(host.querySelector("[data-wv-pp-from]"), where + ": no Added from line in the header");
            const btn = host.querySelector(".wv-pp-actions [data-wv-pp-act='sources']");
            assert.isOk(btn, where + ": the button");
            assert.strictEqual(btn.getAttribute("title"), "Data sources", where + ": its tooltip (sentence case: design §4.3)");
            const img = btn.querySelector("img");
            assert.strictEqual(img.getAttribute("src"), "chrome://zotero/skin/16/universal/info.svg");
            assert.isOk((await win.fetch(img.getAttribute("src"))).ok, "Zotero ships that drawing");
            assert.isOk(await wvT.waitFor(() => (img.complete && img.naturalWidth > 0 ? true : null), 3000, 30), where + ": the drawing loads");
            // At the header's top right: on the row of the other icons, before ⋮.
            const acts = Array.from(host.querySelectorAll(".wv-pp-actions [data-wv-pp-act]")).map((b) => b.getAttribute("data-wv-pp-act"));
            assert.strictEqual(acts[acts.indexOf("sources") + 1], "more", where + ": just before ⋮");
            const more = host.querySelector(".wv-pp-actions [data-wv-pp-act='more']");
            assert.approximately(btn.getBoundingClientRect().top, more.getBoundingClientRect().top, 2, where + ": the same row");
            btn.click();
            const d = await wvT.waitFor(() => { const m = q(".wv-pp-main[data-wv-pp-ds='" + R.Lostrel.id + "']"); return m && m.querySelector("[data-wv-pp-ds-ready]") ? m : null; }, 6000, 30);
            assert.isOk(d, where + ": the Data Sources page");
            const got = want.map(([k]) => { const a = d.querySelector("[data-wv-pp-ds-src='" + k + "'] [data-wv-url]"); return [k, a && a.getAttribute("data-wv-url")]; });
            assert.deepEqual(got, want, where + ": OpenAlex and ORCID, to Lostrel's pages");
            assert.strictEqual(txt(d.querySelector("[data-wv-pp-from='ABCD1234']")), "Added from: Rayleigh-Bénard convection", where);
            // From the pane, the arrow: the list; from the page, the button again: the page.
            d.querySelector(where === "the pane" ? "[data-wv-pp-act='back']" : ".wv-pp-actions [data-wv-pp-act='sources']").click();
        };
        const v = wv._wvPeopleViewOf(win);
        v.checked = new Set(); v.paneSel = R.Lostrel.id;
        wv._wvPeoplePaneFill(win);
        assert.isOk(await wvT.waitFor(() => (pane() && pane().getAttribute("data-wv-pp-person") === R.Lostrel.id ? true : null), 4000, 30), "Lostrel in the pane");
        await check(pane(), "the pane");
        assert.isOk(await wvT.waitFor(() => (rowOf(R.Lostrel.id) ? true : null), 4000, 30), "back to the table");
        wv._wvPeopleTableOpen(win, R.Lostrel.id, false);
        const page = () => q(".wv-pp-main[data-wv-pp-record='" + R.Lostrel.id + "']");
        assert.isOk(await wvT.waitFor(() => (page() && page().getAttribute("data-wv-pp-mode") === "view" ? true : null), 4000, 30), "the page");
        await check(page().querySelector(".wv-pp-head"), "the page");
        assert.isOk(await wvT.waitFor(() => (page() ? true : null), 4000, 30), "back to the page");
        q("[data-wv-pp-act='back']").click();
        assert.isOk(await wvT.waitFor(() => (rowOf(R.Lostrel.id) ? true : null), 4000, 30), "back to the table");
    });

    it("the pane uses its room: every link; a long list ends on \"N more\", a button that opens it in place", async function () {
        wvT.method("_wvPeoplePaneMore");
        const show = async (id) => {
            const v = wv._wvPeopleViewOf(win);
            v.checked = new Set();
            v.paneSel = id;
            wv._wvPeoplePaneFill(win);
            assert.isOk(await wvT.waitFor(() => (pane() && pane().getAttribute("data-wv-pp-person") === id ? true : null), 4000, 30), "in the pane: " + id);
        };
        const vals = (fact) => Array.from(pane().querySelectorAll("[data-wv-pp-fact='" + fact + "'] > .wv-pp-val"));
        const moreOf = (what) => pane().querySelector("[data-wv-pp-more='" + what + "']");
        {
            R.Seven = await wv._wvPeopleCreate("Testseven", "Sam");
            R.Seven.check = false;
            for (let i = 1; i <= 7; i++) R.Seven.lines.push(L("link.student", "Student Seven" + i));
            R.Many = await wv._wvPeopleCreate("Testmany", "Mia");
            R.Many.check = false;
            for (let i = 1; i <= 15; i++) R.Many.lines.push(L("link.student", "Student Many" + String(i).padStart(2, "0")));
            R.Many.lines.push(L("link.advisor", "Advisor Many"));
            await wv._wvPeopleSave([R.Seven, R.Many]);
            wv._wvPeopleTabRender(win);
            assert.isOk(await wvT.waitFor(() => (rowOf(R.Seven.id) && rowOf(R.Many.id) ? true : null), 4000, 30), "the two in the table");
            await show(R.Seven.id);
            assert.lengthOf(vals("link.student"), 7, "seven students: seven names");
            assert.isNull(pane().querySelector(".wv-pp-more"), "no \"more\"");
            // A web link keeps its address (MJT 2026-11-25, "must show the link in the tooltip").
            await show(R.Lostrel.id);
            const orcid = pane().querySelector("[data-wv-pp-ids] [data-wv-pp-id='orcid']");
            assert.strictEqual(orcid.getAttribute("title").split("\n")[0], orcid.getAttribute("data-wv-url"), "an identifier: its web address, then where it comes from (srctip140)");
            assert.match(orcid.getAttribute("title"), /^https:\/\/orcid\.org\//);
            // Fifteen students: twelve, then "3 more", a button; the advisors' line has none.
            await show(R.Many.id);
            assert.lengthOf(vals("link.student"), 12, "the cap");
            const mb = moreOf("link.student");
            assert.isOk(mb, "\"N more\"");
            assert.strictEqual(mb.localName, "button", "focusable, Enter and Space press it");
            assert.match(txt(mb), /^3 more$/);
            assert.isNull(moreOf("link.advisor"), "none on a short kind");
            assert.strictEqual(win.getComputedStyle(pane()).overflowY, "auto", "the pane scrolls");
            mb.click();
            assert.isOk(await wvT.waitFor(() => (vals("link.student").length === 15 ? true : null), 4000, 30), "all fifteen, in place: " + vals("link.student").length);
            assert.isNull(moreOf("link.student"), "the button gone");
            assert.strictEqual(pane().getAttribute("data-wv-pp-person"), R.Many.id, "the same pane, no page opened");
            assert.isNull(wv._wvPeopleViewOf(win).sel);
            assert.strictEqual(vals("link.student")[12].querySelector(".wv-pp-vtext").getAttribute("tabindex"), "-1", "the first new name takes the focus");
            // Kept across a redraw of the tab; another researcher starts capped again.
            wv._wvPeopleTabRender(win);
            assert.isOk(await wvT.waitFor(() => (pane() && vals("link.student").length === 15 ? true : null), 4000, 30), "still open after a redraw");
            await show(R.Seven.id);
            await show(R.Many.id);
            assert.lengthOf(vals("link.student"), 12, "capped again");
            // The page: the students are its chips at the end of the Facts (ppage140 cut 4, MJT 2026-12-20 22:34: "I feel that they
            // should be consolidated"; ltpane140), capped, "+N earlier" counting every other one.
            wv._wvPeopleTableOpen(win, R.Many.id, false);
            assert.isOk(await wvT.waitFor(() => (q(".wv-pp-main[data-wv-pp-record='" + R.Many.id + "']") ? true : null), 4000, 30), "the page");
            const down = () => qa(".wv-pp-main [data-wv-pp-sec='family'] [data-wv-lt-sum='down'] .wv-pp-lt-chip");
            assert.isOk(await wvT.waitFor(() => (down().length ? true : null), 4000, 30), "the Facts' trainees");
            const moreDown = q(".wv-pp-main [data-wv-pp-sec='family'] .wv-pp-lt-summore[data-dir='down']");
            assert.strictEqual(down().length + (moreDown ? parseInt(txt(moreDown).slice(1), 10) : 0), 15, "the page: every student, a chip or counted in \"+N\"");
            // The rest is behind its button: the tree's tab, its left pane open on every name (ltpane140, MJT 2026-12-22 16:37).
            assert.lengthOf(down(), 3, "the page: three");
            assert.strictEqual(txt(moreDown), "+12 earlier");
            const treeWin = win._wvLtWin || null;
            moreDown.click();
            const names = () => qa(".wv-pp-treepane [data-wv-lt-group='down'] .wv-pp-lt-prow");
            assert.isOk(await wvT.waitFor(() => (names().length === 15 && names()[0].getClientRects().length ? true : null), 8000, 40), "the 15 students in the tree's pane: " + names().length);
            assert.strictEqual(win._wvLtWin || null, treeWin, "no tree window opened");
            wv._wvPeoplePtabSet(win, "works");
            assert.isNull(q(".wv-pp-main [data-wv-pp-fact='link.student']"), "not in the Links card too");
            assert.isNull(q(".wv-pp-main .wv-pp-more"));
            q("[data-wv-pp-act='back']").click();
            assert.isOk(await wvT.waitFor(() => (rowOf(R.Lostrel.id) ? true : null), 4000, 30));
        }
    });

    // MJT 2026-12-02, on the pane of a researcher with 293 items -- since the item above, a plain list of up to 100
    // titles, some two or three times (copies in My Library and in group libraries): "This is completely useless.
    // Please find better data to display in a better graphical design." The works, a work's copies once (the fold
    // itself: test/unit/people-works.unit.ts); their span and where they are; a bar per year; the co-authors who
    // appear most often, a researcher of the tab opening their page; the venues and collections; the latest five,
    // "×2" for a work with two copies (Show All in the Items List was here until popwin140 cut 2: MJT 2026-12-22 08:03,
    // "Publications gets all", the Publications list the by-name items themselves). Written with the code (no Zotero run on the
    // maintainer's PC that day); the fold's unit tests were the ones watched failing first.
    it("what your libraries hold of them: the works, their years as bars, co-authors, venues, collections, the latest five, no Show All", async function () {
        for (const m of ["_wvPeoplePaneWorks", "_wvPeoplePaneCollection"]) wvT.method(m);
        const made = [], colls = [];
        const sec = () => pane().querySelector("[data-wv-pp-libitems]");
        // The Latest works: their own section after it (ppage140 cut 3).
        const lat = () => pane().querySelector("[data-wv-pp-sec='latest']");
        const show = async (id) => {
            const v = wv._wvPeopleViewOf(win);
            v.checked = new Set();
            v.paneSel = id;
            wv._wvPeoplePaneFill(win);
            assert.isOk(await wvT.waitFor(() => (pane() && pane().getAttribute("data-wv-pp-person") === id ? true : null), 4000, 30), "in the pane: " + id);
        };
        const sb = () => { const lv = win.ZoteroPane.libraryView; return /** @type {any} */ (lv && lv.getElement ? lv.getElement("zotero-tb-search") : doc.getElementById("zotero-tb-search")); };
        const backToTab = async () => {
            try { const box = sb(); if (box && box.value) { box.value = ""; await win.ZoteroPane.search(); } } catch (e) {}
            wv._wvPeopleTabOpen(win, {});
            assert.isOk(await wvT.waitFor(() => (root() && rowOf(R.Lostrel.id) ? true : null), 8000, 40), "the tab again");
        };
        try {
            R.Works = await wv._wvPeopleCreate("Testworks", "Wanda");
            await wv._wvPeopleSave([R.Works]);
            const X = new Zotero.Collection({ name: "WV-TEST works coll X" });
            await X.saveTx();
            const Y = new Zotero.Collection({ name: "WV-TEST works coll Y" });
            await Y.saveTx();
            colls.push(X, Y);
            const me = { lastName: "Testworks", firstName: "Wanda", creatorType: "author" };
            const carl = { lastName: "Coauthor", firstName: "Carl", creatorType: "author" };
            const birrel = { lastName: "Birrel", firstName: "Jamis", creatorType: "author" };
            const mk = async (title, date, o) => {
                const it = new Zotero.Item("journalArticle");
                it.setField("title", title);
                it.setField("date", date);
                if (o.doi) it.setField("DOI", o.doi);
                if (o.venue) it.setField("publicationTitle", o.venue);
                it.setCreators([me, ...(o.co || [])]);
                for (const c of o.colls || []) it.addToCollection(c.id);
                await it.saveTx();
                made.push(it);
            };
            // Nine items, seven works: A twice under one DOI, G twice under one title and year. Years 2001 to 2008,
            // none in 2002 and 2007.
            await mk("WV-TEST work A", "2001", { doi: "10.5555/wv-a", co: [carl], venue: "Journal of Testing", colls: [X] });
            await mk("WV-TEST work A (copy)", "2001", { doi: "https://doi.org/10.5555/WV-A", co: [carl], colls: [X] });
            await mk("WV-TEST work B", "2003", { co: [carl, birrel], venue: "Journal of Testing" });
            await mk("WV-TEST work C", "2004", { co: [carl], venue: "Testing Letters", colls: [X] });
            await mk("WV-TEST work D", "2005", { co: [birrel], venue: "Journal of Testing", colls: [Y] });
            await mk("WV-TEST work E", "2006", { venue: "Testing Letters" });
            await mk("WV-TEST work F", "2008", { co: [carl] });
            await mk("WV-TEST work G", "2008-05-01", {});
            await mk("WV-TEST work G", "2008-05-01", {});
            // The saves armed the index's own rebuild (people.ts _wvPeopleLibWire, LIB_REBUILD_MS = 2 s after the last
            // one), which draws the tab again and so every row of the pane: let it come and go before the pane is read.
            // Landing between the read of the latest works and their second hover, it took that row out of the pane and
            // the card never came (r138g7, r138rc7f Z11 4of6, 2026-12-18).
            await wvT.waitFor(() => (wv._wvPpLibT ? true : null), 3000, 20);
            assert.isOk(await wvT.waitFor(() => (!wv._wvPpLibT && !wv._wvPpLibBuilding && !wv._wvPpRenderPending ? true : null), 8000, 30),
                "the index's own rebuild after the saves is done");
            await wv._wvPeopleLibIndexBuild();
            wv._wvPeopleTabRender(win);
            assert.isOk(await wvT.waitFor(() => (rowOf(R.Works.id) ? true : null), 4000, 30), "in the table");
            await show(R.Works.id);
            assert.isOk(await wvT.waitFor(() => { if (!sec().querySelector("[data-wv-pp-wkhead]")) wv._wvPeoplePaneFill(win); return sec().querySelector("[data-wv-pp-wkhead]") ? true : null; }, 8000, 60), "the works' header");
            // The old list is gone.
            assert.isNull(sec().querySelector(".wv-pp-pane-item"), "no plain list of titles");
            assert.isNull(sec().querySelector("[data-wv-pp-more='items']"), "no \"N more\" titles");
            // 1. The header: the section's title says how it counts (by the author's name: DEC-46 counts, MJT
            // 2026-12-11, never read as the Publications' OpenAlex count); the items, the works, their span, where they are.
            assert.strictEqual(txt(sec().querySelector(".wv-pp-sectitle")), "In your libraries, by author name");
            // "7 in My Library · 0 in group libraries" two parts (ppage140): a narrow pane breaks the line between them.
            assert.deepEqual(Array.from(sec().querySelectorAll("[data-wv-pp-wkhead] > span")).map(txt), ["9 items", "7 publications", "2001–2008", "7 in My Library", "0 in group libraries"]);
            // 2. The chart: a bar per year with works (6), a slot per year of the span (8); a 0-work year a gap; the
            // tooltips; whole pixels; the green of the papers you have; the first and last years under it.
            const svg = sec().querySelector("[data-wv-pp-chart] svg");
            assert.isOk(svg, "the chart");
            assert.lengthOf(svg.querySelectorAll(".wv-pp-wbar"), 6, "a bar per year with works");
            const slots = Array.from(svg.querySelectorAll(".wv-pp-wkslot"));
            assert.deepEqual(slots.map((s) => s.getAttribute("data-wv-pp-year")), ["2001", "2002", "2003", "2004", "2005", "2006", "2007", "2008"]);
            assert.deepEqual(slots.map((s) => s.getAttribute("data-wv-pp-n")), ["1", "0", "1", "1", "1", "1", "0", "2"]);
            assert.isNull(slots[1].querySelector(".wv-pp-wbar"), "2002: a gap");
            const tipOf = (el) => { const t = wv._wvPeopleWfTip(win, el); return String(t.head + " " + t.count).replace(/[\u2068\u2069]/g, ""); };
            assert.strictEqual(tipOf(slots[7]), "2008: 2 publications");
            assert.strictEqual(tipOf(slots[0]), "2001: 1 publication");
            assert.isNull(svg.querySelector("title"), "Weavero's tooltip, not Gecko's too (charttip140)");
            assert.strictEqual(svg.getAttribute("viewBox"), "0 0 " + svg.getAttribute("width") + " " + svg.getAttribute("height"), "the viewBox is its size");
            assert.isTrue(Number.isInteger(Number(svg.getAttribute("width"))), "whole pixels");
            const bar = svg.querySelector(".wv-pp-wbar");
            // The green of a paper you have (refs.ts), as its dot in the list (pplook141).
            const probe = sec().appendChild(doc.createElementNS("http://www.w3.org/1999/xhtml", "span"));
            probe.className = "wv-pp-wmark";
            probe.setAttribute("data-wv-refs-kind", "pdf");
            assert.strictEqual(win.getComputedStyle(bar).fill, win.getComputedStyle(probe).color, "the dot's green");
            probe.remove();
            assert.strictEqual(win.getComputedStyle(svg).stroke, "none", "no inherited stroke");
            assert.deepEqual([".wv-pp-wkaxis0", ".wv-pp-wkaxis1"].map((c) => txt(sec().querySelector(c))), ["2001", "2008"], "the first and last years at the axis's ends");
            const ch = sec().querySelector("[data-wv-pp-chart]").getBoundingClientRect().height;
            assert.isAtMost(ch, 70, "a compact chart: " + ch);
            // The chart's figures (ppage140, MJT 2026-12-20 21:52: "How can I get a faster understanding of what numbers
            // correspond to the heights displayed?", 21:53 "Peak + 2 gridlines"): the tallest bar's count just above it
            // (the first of equal ones), faint lines at round values under the peak (none for a peak of 1 or 2), every
            // figure inside the chart's box, none in the way of the bars' hover and clicks.
            const pk = svg.querySelectorAll(".wv-pp-wkpeak");
            assert.lengthOf(pk, 1, "one peak label");
            assert.strictEqual(txt(pk[0]), "2", "the peak's count");
            assert.strictEqual(pk[0].getAttribute("data-wv-pp-peak"), "2008", "over the tallest bar");
            assert.lengthOf(svg.querySelectorAll(".wv-pp-wkgridline"), 0, "a peak of 2: no gridline");
            chartInside(svg, "the default width");
            assert.isAtMost(ch, 70, "the chart's height kept");
            // A bigger record, drawn by the same code at the pane's floor and wider; two lines never closer than a label (peak 8: 5 alone).
            // The most recent year's count too (cut 3a, MJT 2026-12-20 22:25: "Also show a number above the most recent
            // year"): `last` its figure, "" when that bar is the peak (one label). The dense record: 40 years, the peak
            // the year before the last, 4-px slots at 176 px -- the two counts side by side, never on each other.
            // The year axis (ppage140 cut 3b, MJT 2026-12-20 22:49: "I need more than the first and last years"): round
            // years between the first and the last, every 5, 10, 20... years -- the step from the chart's width --, each
            // centred under its year with a 1-px tick; no two labels within 8 px; one that would touch an end dropped.
            {
                const yrs = [];
                for (let y = 1987; y <= 2025; y++) yrs.push({ year: y, n: 1 + (y % 5) });
                const seen = {};
                for (const w of [176, 200, 260, 350, 600, 1000, 1900]) {
                    const box = sec().appendChild(doc.createElementNS("http://www.w3.org/1999/xhtml", "div"));
                    box.style.width = w + "px";
                    const vv = {};
                    wv._wvPeoplePaneChart(win, box, { years: yrs }, vv, false);
                    vv.paneDraw();
                    if (vv.paneRO) vv.paneRO.disconnect();
                    const ax = box.querySelector(".wv-pp-wkaxis");
                    const spans = Array.from(ax.querySelectorAll("span:not(.wv-pp-wktick)"));
                    const labels = spans.map(txt);
                    seen[w] = labels.join(" ");
                    const lbl = "axis at " + w + " px: " + seen[w];
                    assert.strictEqual(labels[0], "1987", lbl + ": the first year");
                    assert.strictEqual(labels[labels.length - 1], "2025", lbl + ": the last year");
                    const mids = labels.slice(1, -1).map(Number);
                    const step = mids.length > 1 ? mids[1] - mids[0] : 0;
                    for (const [k, m] of mids.entries()) {
                        assert.strictEqual(m % 5, 0, lbl + ": a round year");
                        if (k) assert.strictEqual(m - mids[k - 1], step, lbl + ": one step");
                    }
                    if (step) assert.include([5, 10, 20, 25, 50, 100], step, lbl);
                    // Never touching: the label boxes 8 px apart or more, all inside the chart.
                    const rs = spans.map((e) => e.getBoundingClientRect());
                    const svgR = box.querySelector("svg").getBoundingClientRect();
                    for (const [k, r] of rs.entries()) {
                        assert.isAbove(r.width, 0, lbl + ": laid out");
                        assert.isAtLeast(r.left, svgR.left - 0.5, lbl + ": inside the chart, " + labels[k]);
                        assert.isAtMost(r.right, svgR.right + 0.5, lbl + ": inside the chart, " + labels[k]);
                        if (k) assert.isAtLeast(r.left - rs[k - 1].right, 7.5, lbl + ": " + labels[k - 1] + " and " + labels[k] + " apart");
                    }
                    // Each round year centred under its bar, a tick there from the baseline.
                    const ticks = Array.from(ax.querySelectorAll(".wv-pp-wktick")).map((e) => e.getBoundingClientRect());
                    assert.lengthOf(ticks, mids.length, lbl + ": a tick per round year");
                    for (const [k, m] of mids.entries()) {
                        const bar = box.querySelector(".wv-pp-wkslot[data-wv-pp-year='" + m + "'] .wv-pp-wbar").getBoundingClientRect();
                        const r = rs[k + 1], c = (r.left + r.right) / 2, bc = (bar.left + bar.right) / 2;
                        assert.approximately(c, bc, 1.5, lbl + ": " + m + " under its bar");
                        assert.approximately((ticks[k].left + ticks[k].right) / 2, bc, 1, lbl + ": its tick under its bar");
                        assert.approximately(ticks[k].top, svgR.bottom, 2, lbl + ": the tick from the baseline");
                    }
                    box.remove();
                }
                // Wide: every 5 years; the narrowest pane: still a round year between the two ends.
                assert.strictEqual(seen[1900], "1987 1990 1995 2000 2005 2010 2015 2020 2025", "1900 px: every 5 years");
                assert.isAbove(seen[176].split(" ").length, 2, "the narrowest pane: a round year between the ends: " + seen[176]);
            }
            const dense = [];
            for (let y = 1985; y <= 2022; y++) dense.push([y, 3 + (y % 4)]);
            dense.push([2023, 30], [2024, 29]);
            for (const [years, w, peak, grid, first, last] of /** @type {Array<[number[][], number, string, string[], string, string]>} */ ([
                [[[2001, 29], [2002, 7], [2003, 29], [2004, 12]], 176, "29", ["10", "20"], "2001", "12"],
                [[[2001, 29], [2002, 7], [2003, 29], [2004, 12]], 400, "29", ["10", "20"], "2001", "12"],
                [[[2010, 4], [2011, 1]], 176, "4", ["2"], "2010", "1"],
                [[[2012, 2], [2013, 3], [2015, 8]], 176, "8", ["5"], "2015", ""],
                [[[2010, 3], [2012, 1]], 176, "3", ["1", "2"], "2010", "1"],
                [[[2020, 1]], 176, "1", [], "2020", ""],
                [[[1990, 1], [2020, 240]], 176, "240", ["100"], "2020", ""],
                [dense, 176, "30", ["10", "20"], "2023", "29"],
                [dense, 260, "30", ["10", "20"], "2023", "29"],
                [[[2019, 100], [2020, 50]], 176, "100", ["50"], "2019", "50"],
            ])) {
                const box = sec().appendChild(doc.createElementNS("http://www.w3.org/1999/xhtml", "div"));
                box.style.width = w + "px";
                const vv = {};
                wv._wvPeoplePaneChart(win, box, { years: years.map(([year, n]) => ({ year, n })) }, vv, false);
                vv.paneDraw();
                if (vv.paneRO) vv.paneRO.disconnect();
                const s = box.querySelector("svg"), lbl = "peak " + peak + " at " + w + " px";
                assert.strictEqual(txt(s.querySelector(".wv-pp-wkpeak")), peak, lbl + ": the peak's count");
                assert.strictEqual(s.querySelector(".wv-pp-wkpeak").getAttribute("data-wv-pp-peak"), first, lbl + ": over the first tallest bar");
                assert.deepEqual(Array.from(s.querySelectorAll(".wv-pp-wkgridlbl")).map(txt), grid, lbl + ": the gridlines' values");
                assert.deepEqual(Array.from(s.querySelectorAll(".wv-pp-wkgridline")).map((r) => r.getAttribute("data-wv-pp-grid")), grid, lbl + ": a line per value");
                for (const g of grid) {
                    // Multiples of a 1-2-5 step (1, 2, 5, 10, 20, 50, 100...), under the peak.
                    assert.match(grid[0], /^[125]0*$/, lbl + ": a 1-2-5 step");
                    assert.strictEqual(Number(g) % Number(grid[0]), 0, lbl + ": a multiple of the step");
                    assert.isBelow(Number(g), Number(peak), lbl + ": under the peak");
                }
                const lt = Array.from(s.querySelectorAll(".wv-pp-wklast"));
                if (!last) assert.lengthOf(lt, 0, lbl + ": the last year is the peak, one label");
                else {
                    const slots = Array.from(s.querySelectorAll(".wv-pp-wkslot"));
                    assert.lengthOf(lt, 1, lbl + ": the last year's count");
                    assert.strictEqual(txt(lt[0]), last, lbl + ": the last year's count");
                    assert.strictEqual(lt[0].getAttribute("data-wv-pp-last"), slots[slots.length - 1].getAttribute("data-wv-pp-year"), lbl + ": over the last bar");
                    // On no bar: its baseline above every bar under its figures.
                    const lb = lt[0].getBBox(), ly = Number(lt[0].getAttribute("y"));
                    for (const bar of s.querySelectorAll(".wv-pp-wbar")) {
                        const bb = bar.getBBox();
                        if (bb.x < lb.x + lb.width && bb.x + bb.width > lb.x) assert.isAtMost(ly, bb.y - 1, lbl + ": the last count above the bar at " + bb.x);
                    }
                }
                // No two figures on each other (the peak's, the last year's, the gridlines'): their boxes' ink apart.
                // The ink of a figure: its box less the font's line spacing (descent ~0.25 em under the baseline).
                // On macOS its box has 2 px more at each side than the figure (a figure put at x = 0 has its box from -2 to
                // 13.67, GitHub's Mac, 2026-12-24; chartInside says why): taken off, the two at 176 px are 1.7 px apart.
                const pad = Zotero.isMac ? 2 : 0;
                const ink = Array.from(s.querySelectorAll("text")).map((t) => {
                    const y = Number(t.getAttribute("y")), b = t.getBBox();
                    return { t: txt(t) + " (" + t.getAttribute("class") + ")", x0: b.x + pad, x1: b.x + b.width - pad, y0: y - 7, y1: y };
                });
                for (let i = 0; i < ink.length; i++) {
                    for (let j = i + 1; j < ink.length; j++) {
                        const A = ink[i], B = ink[j];
                        const apart = A.x1 <= B.x0 + 0.5 || B.x1 <= A.x0 + 0.5 || A.y1 <= B.y0 + 0.5 || B.y1 <= A.y0 + 0.5;
                        assert.isOk(apart, lbl + ": " + A.t + " and " + B.t + " overlap " + JSON.stringify([A, B]));
                    }
                }
                assert.strictEqual(s.getAttribute("height"), "41", lbl + ": the chart's height unchanged");
                chartInside(s, lbl);
                // The lines and figures never take the pointer: under each, the slot's hit area. In view first: a point
                // outside the window hits nothing (run ppc2, Z11, 2026-12-20: null at the pane's bottom).
                s.scrollIntoView({ block: "center" });
                // Only what the pane shows: a chart wider than the pane (400 px here; its slots share the whole width
                // since ipcolor140 cut 2) runs past the pane's edge, where a point hits the pane's parent.
                const clip = sec().getBoundingClientRect();
                let probed = 0;
                for (const el of s.querySelectorAll(".wv-pp-wkgridline, .wv-pp-wkpeak, .wv-pp-wklast, .wv-pp-wkgridlbl")) {
                    const r = el.getBoundingClientRect();
                    const px = r.left + Math.min(r.width / 2, 4);
                    if (px >= clip.right - 1 || px <= clip.left + 1) continue;
                    probed++;
                    const hit = doc.elementFromPoint(px, r.top + r.height / 2);
                    assert.isOk(hit && hit.closest && hit.closest(".wv-pp-wkslot"), lbl + ": a slot under " + el.getAttribute("class") + ", not " + (hit && hit.getAttribute && hit.getAttribute("class")));
                }
                assert.isAbove(probed, 0, lbl + ": at least one figure in view, probed");
                // Lines behind the bars: drawn before the slots.
                const gl = s.querySelector(".wv-pp-wkgrid");
                assert.isBelow(Array.from(s.children).indexOf(gl), Array.from(s.children).indexOf(s.querySelector(".wv-pp-wkslot")), lbl + ": the lines first");
                box.remove();
            }
            // 3. Co-authors: by works shared, the researcher never; Birrel is a researcher of the tab: avatar, opens his page.
            const chips = Array.from(sec().querySelectorAll(".wv-pp-cochip"));
            assert.deepEqual(chips.map((c) => [txt(c.querySelector(".wv-pp-coname")), txt(c.querySelector(".wv-pp-cocount"))]), [["Coauthor", "4"], ["Birrel", "2"]]);
            assert.isNull(chips[0].querySelector(".wv-pp-avatar"), "not a researcher: no avatar");
            assert.isNull(chips[0].getAttribute("role"), "not a researcher: no click of its own");
            assert.include(String(chips[0].getAttribute("aria-description")).replace(/[\u2068\u2069]/g, ""), "Carl Coauthor: 4 publications together");
            assert.strictEqual(txt(chips[1].querySelector(".wv-pp-avatar")), "JB", "Birrel's initials");
            assert.strictEqual(chips[1].getAttribute("data-wv-pp-person"), R.Birrel.id);
            // 4. Venues and collections.
            const rows = (kind) => Array.from(sec().querySelectorAll("[data-wv-pp-wk='" + kind + "'] .wv-pp-wkrow")).map((r) => [txt(r.querySelector(".wv-pp-wkname")), txt(r.querySelector(".wv-pp-wkcount"))]);
            assert.deepEqual(rows("venues"), [["Journal of Testing", "3"], ["Testing Letters", "2"]]);
            assert.deepEqual(rows("collections"), [["WV-TEST works coll X", "2"], ["WV-TEST works coll Y", "1"]]);
            // Each count's bar (ppage140 cut 5, MJT 2026-12-20 22:57: "Do journals have an icon that would make this part
            // more visual?"): along the row's foot from its left edge, the count's share of the block's largest (|d| <= 1
            // px), the works chart's blue; the journal's tooltip names its works on one line.
            for (const kind of ["venues", "collections"]) {
                const rs = Array.from(sec().querySelectorAll("[data-wv-pp-wk='" + kind + "'] .wv-pp-wkrow"));
                const ns = rs.map((r) => Number(txt(r.querySelector(".wv-pp-wkcount"))));
                const max = Math.max(...ns);
                for (const [k, r] of rs.entries()) {
                    const bar = r.querySelector(".wv-pp-wkshare");
                    assert.ok(bar, kind + ": a bar on row " + k);
                    const rb = r.getBoundingClientRect(), bb = bar.getBoundingClientRect();
                    assert.approximately(bb.width, rb.width * ns[k] / max, 1, kind + ": row " + k + "'s bar proportional to " + ns[k] + "/" + max);
                    assert.approximately(bb.left, rb.left, 0.5, kind + ": from the row's left edge");
                    assert.isAtMost(bb.bottom, rb.bottom + 0.5, kind + ": inside its row");
                    assert.isAbove(bb.height, 0, kind + ": drawn");
                    const pr = sec().appendChild(doc.createElementNS("http://www.w3.org/1999/xhtml", "span"));
                    pr.style.color = "var(--color-accent, AccentColor)";
                    assert.strictEqual(win.getComputedStyle(bar).backgroundColor, win.getComputedStyle(pr).color, kind + ": Zotero's accent: a number, not where the papers are");
                    pr.remove();
                }
            }
            assert.strictEqual(String(sec().querySelector("[data-wv-pp-wk='venues'] .wv-pp-wkrow").getAttribute("aria-description")).replace(/[\u2068\u2069]/g, ""), "Journal of Testing: 3 publications", "the journal's tooltip");
            // 5. The latest five, newest first, G's two copies one row with "×2". Their own section after "In your
            // libraries, by author name" (ppage140 cut 3, MJT 2026-12-20 22:24: the rows come from OpenAlex when its works
            // are known, so the by-name heading no longer covers them); no OpenAlex works cached here: your libraries'
            // rows, each with the Publications table's mark at its end (in your libraries: never the empty ring).
            assert.lengthOf(sec().querySelectorAll(".wv-pp-wklatest, [data-wv-pp-wk='latest']"), 0, "not under the by-name heading");
            assert.strictEqual(txt(lat().querySelector(".wv-pp-sectitle")), "Latest publications in your libraries", "their own heading, which says whose list it is");
            assert.strictEqual(sec().nextElementSibling, lat(), "right after the library section");
            assert.strictEqual(lat().querySelector("[data-wv-pp-wk='latest']").getAttribute("data-wv-pp-latest-src"), "library", "no OpenAlex works: your libraries' latest");
            const latest = Array.from(lat().querySelectorAll(".wv-pp-wklatest"));
            for (const r of latest) {
                const mk = r.querySelector(".wv-pp-wmark");
                assert.isOk(mk && mk.querySelector("svg, img, *"), "a mark on every row");
                // At the row's end, as the table places it (its own column at the row's end since ptable140 cut 3; master
                // 2026-12-20 23:31), on the year's line, never over the year's digits (MJT 2026-12-14 "the dot covering
                // the year: 026").
                assert.strictEqual(r.lastElementChild, mk, "the mark last in its row, as the table places it");
                const mr = mk.getBoundingClientRect(), yr = r.querySelector(".wv-pp-wkyear").getBoundingClientRect(), tr = r.querySelector(".wv-pp-wktitle").getBoundingClientRect();
                assert.isAtLeast(mr.left, tr.right - 0.5, "after the title");
                assert.isAtLeast(mr.left, yr.right, "clear of the year's digits");
                assert.isAtMost(Math.abs((mr.top + mr.bottom) / 2 - (yr.top + yr.bottom) / 2), 2, "on the year's line, centred on it");
                assert.approximately(mr.right, r.getBoundingClientRect().right - parseFloat(win.getComputedStyle(r).paddingRight), 0.5, "at the row's end");
                assert.notStrictEqual(r.getAttribute("data-wv-pp-kind"), "none", "in your libraries");
                assert.strictEqual(r.getAttribute("data-in"), "true");
            }
            assert.deepEqual(latest.map((r) => txt(r.querySelector(".wv-pp-wkyear")) + " " + txt(r.querySelector(".wv-pp-wktitle"))),
                ["2008 WV-TEST work G", "2008 WV-TEST work F", "2006 WV-TEST work E", "2005 WV-TEST work D", "2004 WV-TEST work C"]);
            assert.strictEqual(txt(latest[0].querySelector(".wv-pp-wkdup")), "×2");
            assert.isNull(latest[1].querySelector(".wv-pp-wkdup"), "one copy: no badge");
            const cs = win.getComputedStyle(latest[0].querySelector(".wv-pp-wktitle"));
            assert.deepEqual([cs.whiteSpace, cs.textOverflow], ["nowrap", "ellipsis"]);
            // The authors and the journal after the title, muted, on the same line (ppcols140 part 13, MJT 2026-12-20
            // 15:43: "Also give the authors and publication, while still keeping it on a one line format").
            const part = (r, c) => r.querySelector(".wv-pp-wk" + c);
            assert.deepEqual(latest.map((r) => [part(r, "auth") ? txt(part(r, "auth")) : null, part(r, "venue") ? txt(part(r, "venue")) : null]),
                [["Testworks", null], ["Testworks, Coauthor", null], ["Testworks", "Testing Letters"], ["Testworks, Birrel", "Journal of Testing"], ["Testworks, Coauthor", "Testing Letters"]]);
            const D = latest[3];
            assert.strictEqual(win.getComputedStyle(part(D, "auth")).color, win.getComputedStyle(part(D, "venue")).color, "both muted alike");
            assert.notStrictEqual(win.getComputedStyle(part(D, "auth")).color, win.getComputedStyle(part(D, "title")).color, "muted, not the link's colour");
            // Two lines (ppage140, MJT 2026-12-20 21:44: "In the researcher pane, probably better use a 2 lines
            // format"): the title and its ×N, then the authors and the journal under the title's start. On line 2 the
            // journal gives way first, then the authors; on line 1 the title takes the "…", the ×N stays right after
            // it. Strictly in turn: a part not yet cut keeps its whole width to the app unit (1/60 px), since Gecko
            // draws the "…" for any overflow (ppcols140, 2026-12-20 16:04).
            part(D, "title").textContent = "Folds in Ribbons: Double-Threshold Tearing of Draining Paper Films";
            part(D, "auth").textContent = "Shots, Wang, Thoranel";
            part(D, "venue").textContent = "Journal of Fluid Mechanics 1012, A14";
            const wOf = (c) => part(D, c).getBoundingClientRect().width;
            const whole = (c) => part(D, c).scrollWidth <= part(D, c).clientWidth;
            D.style.width = "4000px";
            const nat = { year: wOf("year"), title: wOf("title"), auth: wOf("auth"), venue: wOf("venue") };
            const GAP = 6;
            const at = (w) => { D.style.width = w + "px"; return { year: wOf("year"), title: wOf("title"), auth: wOf("auth"), venue: wOf("venue") }; };
            // The mark at the row's end: its 10 px and a gap.
            const MK = D.querySelector(".wv-pp-wmark").getBoundingClientRect().width + GAP;
            let m = at(MK + nat.year + GAP + nat.auth + GAP + nat.venue / 2);
            assert.isBelow(m.venue, nat.venue - 2, "line 2: the journal gives way first");
            assert.isAtLeast(m.auth, nat.auth - 0.01, "the authors whole: " + JSON.stringify([m, nat]));
            assert.isTrue(whole("auth"), "no ellipsis on the authors");
            m = at(MK + nat.year + GAP + nat.auth / 2);
            assert.isAtMost(m.venue, 1, "the journal gone");
            assert.isBelow(m.auth, nat.auth - 2, "then the authors");
            assert.isBelow(m.title, nat.title - 2, "line 1: the title cut");
            assert.isAtLeast(m.year, nat.year - 0.5, "the year whole");
            D.style.width = "";
            // Each row: exactly two line boxes (a line box: the title's own, nowrap), the ×N on line 1 right after the
            // title and inside the row, line 2 starting under the title's start (not the year's). `label`: the width.
            const twoLines = (label) => {
                for (const r of lat().querySelectorAll(".wv-pp-wklatest")) {
                    const t = r.querySelector(".wv-pp-wktitle").getBoundingClientRect();
                    const l1 = r.querySelector(".wv-pp-wkthead").getBoundingClientRect();
                    const rest = r.querySelector(".wv-pp-wkrest");
                    const cs = win.getComputedStyle(r);
                    const inner = r.getBoundingClientRect().height - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
                    const name = label + ", " + txt(r.querySelector(".wv-pp-wktitle")).slice(0, 24);
                    assert.isAtMost(Math.abs(l1.height - t.height), 0.5, name + ": line 1 is one line box " + JSON.stringify([l1.height, t.height]));
                    if (rest) {
                        const l2 = rest.getBoundingClientRect();
                        assert.isAtMost(Math.abs(inner - 2 * t.height), 1, name + ": two line boxes " + JSON.stringify([inner, t.height]));
                        assert.isAtLeast(l2.top, l1.bottom - 0.5, name + ": line 2 under line 1");
                        assert.isAtMost(Math.abs(l2.left - t.left), 0.5, name + ": line 2 under the title's start " + JSON.stringify([l2.left, t.left]));
                    }
                    const dup = r.querySelector(".wv-pp-wkdup");
                    if (dup) {
                        const d = dup.getBoundingClientRect(), rr = r.getBoundingClientRect();
                        assert.isTrue(d.top >= l1.top - 0.5 && d.bottom <= l1.bottom + 0.5, name + ": ×N on line 1 " + JSON.stringify([d.top, d.bottom, l1.top, l1.bottom]));
                        assert.isAtLeast(d.left, t.right - 0.5, name + ": ×N after the title");
                        assert.isAtMost(d.left - t.right, 7, name + ": ×N right after the title (the 6-px gap)");
                        assert.isAtMost(d.right, rr.right + 0.5, name + ": ×N inside the row");
                        assert.notInclude(win.getComputedStyle(dup, "::before").content, "·", name + ": no dot before the ×N");
                    }
                }
            };
            // The works' header, wrapped: no line starts with a "·" (MJT 2026-12-20 21:44). The dot of a part that starts
            // a line lies in the 15-px strip its clip box cuts off; every other part's dot is inside.
            const noOrphanDot = (label) => {
                const clip = sec().querySelector(".wv-pp-wkheadclip").getBoundingClientRect();
                const parts = Array.from(sec().querySelectorAll("[data-wv-pp-wkhead] > span")).map((s) => s.getBoundingClientRect());
                const tops = [...new Set(parts.map((p) => Math.round(p.top)))];
                for (const top of tops) {
                    const line = parts.filter((p) => Math.round(p.top) === top).sort((a, b) => a.left - b.left);
                    assert.isAtMost(Math.abs(line[0].left + 15 - clip.left), 0.5, label + ": the line at " + top + " starts with its dot clipped " + JSON.stringify([line[0].left, clip.left]));
                    for (const p of line.slice(1)) assert.isAtLeast(p.left, clip.left, label + ": a dot between two parts, inside");
                }
                return tops.length;
            };
            // A long title on G (×2): cut, the ×2 kept right after it on line 1.
            part(latest[0], "title").textContent = "Double crown during drop impact on an immiscible liquid film of finite thickness";
            twoLines("the pane's default width");
            noOrphanDot("the pane's default width");
            // MJT 2026-12-02, on an item link's tooltip "zotero://select/library/items/…": "Use the Weavero tooltip".
            // The item's card after the pointer's rest (every copy of the work), no address tooltip.
            const link = latest[0];
            assert.match(link.getAttribute("data-wv-url"), /^zotero:\/\/select\/library\/items\/[A-Z0-9]{8}$/, "the link itself");
            assert.isNull(link.getAttribute("title"), "no address for a tooltip");
            link.dispatchEvent(new win.MouseEvent("mouseenter", { bubbles: false }));
            link.dispatchEvent(new win.MouseEvent("mousemove", { bubbles: true }));   // A pointer that enters also moves (the card arms on the first move: lib/hover.ts).
            const card = await wvT.waitFor(() => doc.querySelector("[data-wv-pp-whcard]"), 4000, 30);
            assert.isOk(card, "the item's card");
            assert.isOk(card.querySelector(".wv-refs-card"), "the References card");
            assert.include(txt(card), "WV-TEST work G");
            // The same button line as the Researchers item pane's card and the References cards, right under the
            // reference and above the abstract, in place of the library line (cardbtn140, MJT 2026-12-20 20:11:
            // "Make sure that the design always stays consistent").
            const rc = card.querySelector(".wv-refs-card");
            assert.isNull(rc.querySelector(".wv-refs-card-lib"), "no library line: the button line instead");
            const bl = rc.querySelector(":scope > .wv-pp-ip-btns");
            assert.isOk(bl, "the button line in the card");
            assert.isTrue(!!bl.previousElementSibling && bl.previousElementSibling.classList.contains("wv-refs-card-ref"), "right after the reference");
            const abs = rc.querySelector(":scope > .wv-refs-card-abs");
            if (abs) assert.isTrue(!!(bl.compareDocumentPosition(abs) & 4), "above the abstract");
            assert.isOk(bl.querySelector('[data-wv-pp-ip-act="library"]'), "the library button");
            assert.isOk(bl.querySelector('[data-wv-pp-ip-act="copy-as"]'), "Copy As ▾ at its end");
            const lr = bl.getBoundingClientRect(), cr = rc.getBoundingClientRect();
            for (const b of bl.querySelectorAll("[data-wv-pp-ip-act]")) {
                const r = b.getBoundingClientRect();
                assert.isTrue(r.left >= cr.left - 0.5 && r.right <= cr.right + 0.5 && r.width > 0, b.getAttribute("data-wv-pp-ip-act") + " inside the card: " + JSON.stringify([r.left, r.right, cr.left, cr.right]));
            }
            assert.isAtMost(bl.scrollWidth, bl.clientWidth + 0.5, "nothing past the line's end (" + lr.width + " px)");
            link.dispatchEvent(new win.MouseEvent("mouseleave", { bubbles: false }));
            assert.isOk(await wvT.waitFor(() => (doc.querySelector("[data-wv-pp-whcard]") ? null : true), 4000, 30), "gone after the pointer leaves");
            // The pane drawn again under an open card (its link is removed, and sends no mouseleave): the card goes with it.
            // The row the pane shows now, read again: a card comes only on a row still in the pane.
            const again = lat().querySelector(".wv-pp-wklatest");
            assert.isOk(again && again.isConnected, "the latest work's row");
            again.dispatchEvent(new win.MouseEvent("mouseenter", { bubbles: false }));
            again.dispatchEvent(new win.MouseEvent("mousemove", { bubbles: true }));   // A pointer that enters also moves (the card arms on the first move: lib/hover.ts).
            assert.isOk(await wvT.waitFor(() => doc.querySelector("[data-wv-pp-whcard]"), 4000, 30), "the card again (row in the pane " + again.isConnected + ")");
            wv._wvPeoplePaneFill(win);
            assert.isNull(doc.querySelector("[data-wv-pp-whcard]"), "no card left over a redrawn pane");
            // 6. No Show All in the Items List (popwin140 cut 2): no button, no method.
            assert.isNull(sec().querySelector("[data-wv-pp-act='show-all'], .wv-pp-wkall"), "no Show All in the Items List");
            assert.isUndefined(wv._wvPeoplePaneShowAll, "its method gone");
            // At the pane's floor (200 px): nothing wider than the pane, the chart within its box.
            Zotero.Prefs.set("weavero.people.pane", JSON.stringify({ w: 200 }));
            wv._wvPeopleTabRender(win);
            assert.isOk(await wvT.waitFor(() => (pane() && Math.round(pane().getBoundingClientRect().width) === 200 && pane().getAttribute("data-wv-pp-person") === R.Works.id ? true : null), 4000, 30), "a 200-px pane");
            assert.isOk(await wvT.waitFor(() => (sec() && sec().querySelector("[data-wv-pp-chart] svg") ? true : null), 4000, 30), "the chart at 200 px");
            assert.isAtMost(pane().scrollWidth, pane().clientWidth, "no sideways scroll at 200 px");
            const host = sec().querySelector("[data-wv-pp-chart]");
            assert.isAtMost(Number(host.querySelector("svg").getAttribute("width")), host.clientWidth, "the chart within its box");
            for (const el of sec().querySelectorAll(".wv-pp-wkrow, .wv-pp-cochips, [data-wv-pp-wkhead]")) {
                assert.isAtMost(Math.round(el.getBoundingClientRect().right), Math.round(sec().getBoundingClientRect().right) + 0.5, "within the section: " + el.className);
            }
            for (const el of lat().querySelectorAll(".wv-pp-wklatest")) {
                assert.isAtMost(Math.round(el.getBoundingClientRect().right), Math.round(lat().getBoundingClientRect().right) + 0.5, "within the section: " + el.className);
            }
            // Two lines per latest work and no orphan dot in the header, at the floor and at 350 px (MJT's shot of
            // 2026-12-20 21:44 was a ~350-px pane), G's title long enough to be cut.
            const svg200 = sec().querySelector("[data-wv-pp-chart] svg");
            assert.lengthOf(svg200.querySelectorAll(".wv-pp-wkpeak"), 1, "the peak's count at 200 px");
            chartInside(svg200, "200 px");
            const longG = () => { const g = lat().querySelector(".wv-pp-wklatest .wv-pp-wktitle"); g.textContent = "Double crown during drop impact on an immiscible liquid film of finite thickness"; };
            longG();
            twoLines("200 px");
            assert.isAtLeast(noOrphanDot("200 px"), 2, "at 200 px the header wraps");
            Zotero.Prefs.set("weavero.people.pane", JSON.stringify({ w: 350 }));
            wv._wvPeopleTabRender(win);
            assert.isOk(await wvT.waitFor(() => (pane() && Math.round(pane().getBoundingClientRect().width) === 350 && pane().getAttribute("data-wv-pp-person") === R.Works.id && sec() && lat() && lat().querySelector(".wv-pp-wklatest") ? true : null), 4000, 30), "a 350-px pane");
            longG();
            twoLines("350 px");
            noOrphanDot("350 px");
            Zotero.Prefs.set("weavero.people.pane", JSON.stringify({ w: 200 }));
            wv._wvPeopleTabRender(win);
            assert.isOk(await wvT.waitFor(() => (pane() && Math.round(pane().getBoundingClientRect().width) === 200 && sec() && sec().querySelector("[data-wv-pp-chart] svg") ? true : null), 4000, 30), "200 px again");
            // A wider pane: the chart is drawn again at the new width.
            const w200 = Number(sec().querySelector("[data-wv-pp-chart] svg").getAttribute("width"));
            Zotero.Prefs.set("weavero.people.pane", JSON.stringify({ w: 420 }));
            wv._wvPeopleTabRender(win);
            assert.isOk(await wvT.waitFor(() => { const s = sec() && sec().querySelector("[data-wv-pp-chart] svg"); return s && Number(s.getAttribute("width")) > w200 ? true : null; }, 4000, 30), "wider at 420 px");
            Zotero.Prefs.clear("weavero.people.pane");
            wv._wvPeopleTabRender(win);
            assert.isOk(await wvT.waitFor(() => (pane() && pane().getAttribute("data-wv-pp-person") === R.Works.id && sec() && sec().querySelector("[data-wv-pp-wkhead]") ? true : null), 4000, 30), "the pane again");
            // Venues and collections flow into columns as the width allows, the heading across them (MJT 2026-12-20 21:34).
            for (const kind of ["venues", "collections"]) {
                const b = sec().querySelector("[data-wv-pp-wk='" + kind + "']");
                if (!b) continue;
                const cs = win.getComputedStyle(b);
                assert.notEqual(cs.columnWidth, "auto", kind + ": a column width");
                assert.equal(win.getComputedStyle(b.querySelector(".wv-pp-wksub")).columnSpan, "all", kind + ": the heading spans the columns");
            }
            // Birrel's chip opens his page.
            sec().querySelector(".wv-pp-cochip[data-wv-pp-person]").click();
            assert.isOk(await wvT.waitFor(() => (q(".wv-pp-main[data-wv-pp-record='" + R.Birrel.id + "']") ? true : null), 4000, 30), "Birrel's page");
            q("[data-wv-pp-act='back']").click();
            assert.isOk(await wvT.waitFor(() => (rowOf(R.Lostrel.id) ? true : null), 4000, 30));
            await show(R.Works.id);
            // A collection's row: that collection selected in the library tab (Show in Library's path).
            sec().querySelector("[data-wv-pp-wk='collections'] .wv-pp-wkrow").click();
            assert.isOk(await wvT.waitFor(() => {
                try { const ZP = win.ZoteroPane; const r = typeof ZP.getCollectionTreeRows === "function" ? ZP.getCollectionTreeRows()[0] : ZP.getCollectionTreeRow(); return String(win.Zotero_Tabs.selectedType).startsWith("library") && r && r.ref && r.ref.id === X.id ? true : null; } catch (e) { return null; }
            }, 8000, 40), "collection X selected in the library tab");
            await backToTab();
            // Parity (DEC-46): the tab's view mode shows the pane's whole "In your libraries" block.
            assert.isAtLeast(await parity(R.Works.id), 12, "the library block compared");
            await show(R.Works.id);
        }
        finally {
            try { Zotero.Prefs.clear("weavero.people.pane"); } catch (e) {}
            try { const box = sb(); if (box && box.value) { box.value = ""; await win.ZoteroPane.search(); } } catch (e) {}
            for (const it of made) { try { await it.eraseTx(); } catch (e) {} }
            for (const c of colls) { try { await c.eraseTx(); } catch (e) {} }
            try { if (R.Works) await wv._wvPeopleRemove(R.Works.id); delete R.Works; } catch (e) {}
        }
    });

    // DEC-46 Q6 (settled 2026-12-19 on the options page's recommendation): the tab, wide, lists more of what your
    // libraries hold than the side pane -- 12 co-authors, 8 venues, 8 collections against 6, 3 and 3; the latest five
    // in both. The pane's lists are the start of the tab's (the parity rule). Written before the code: on 1.4.0-dev.24
    // the tab showed 6, 3 and 3.
    it("the tab lists more than the pane: 8 co-authors, 5 venues and 5 collections where the pane stops at 6, 3 and 3", async function () {
        wvT.method("_wvPeoplePaneWorks");
        const made = [], colls = [];
        try {
            R.Caps = await wv._wvPeopleCreate("Testcaps", "Cora");
            await wv._wvPeopleSave([R.Caps]);
            for (let i = 0; i < 5; i++) {
                const c = new Zotero.Collection({ name: "WV-TEST caps coll " + i });
                await c.saveTx();
                colls.push(c);
            }
            const me = { lastName: "Testcaps", firstName: "Cora", creatorType: /** @type {"author"} */ ("author") };
            // Eight co-authors, the first on the most works: Ca on all eight works, Cb on seven... Ch on one.
            const co = Array.from({ length: 8 }, (_, i) => ({ lastName: "Co" + String.fromCharCode(97 + i), firstName: "X", creatorType: /** @type {"author"} */ ("author") }));
            for (let i = 0; i < 8; i++) {
                const it = new Zotero.Item("journalArticle");
                it.setField("title", "WV-TEST caps work " + i);
                it.setField("date", String(2001 + i));
                it.setField("publicationTitle", "WV-TEST Venue " + (i % 5));
                it.setCreators([me, ...co.slice(0, 8 - i)]);
                it.addToCollection(colls[i % 5].id);
                await it.saveTx();
                made.push(it);
            }
            await wvT.waitFor(() => (wv._wvPpLibT ? true : null), 3000, 20);
            assert.isOk(await wvT.waitFor(() => (!wv._wvPpLibT && !wv._wvPpLibBuilding && !wv._wvPpRenderPending ? true : null), 8000, 30), "the index's own rebuild after the saves is done");
            await wv._wvPeopleLibIndexBuild();
            const counts = (host) => {
                const l = host && host.querySelector("[data-wv-pp-libitems]");
                if (!l || !l.querySelector("[data-wv-pp-wkhead]")) return null;
                return [l.querySelectorAll(".wv-pp-cochip").length, l.querySelectorAll("[data-wv-pp-wk='venues'] .wv-pp-wkrow").length,
                    l.querySelectorAll("[data-wv-pp-wk='collections'] .wv-pp-wkrow").length, host.querySelectorAll("[data-wv-pp-sec='latest'] .wv-pp-wklatest").length];
            };
            // The pane.
            v0();
            assert.isOk(await wvT.waitFor(() => (rowOf(R.Caps.id) ? true : null), 4000, 30), "in the table");
            const v = wv._wvPeopleViewOf(win);
            v.checked = new Set(); v.paneSel = R.Caps.id;
            const inPane = await wvT.waitFor(() => { if (!(pane() && pane().getAttribute("data-wv-pp-person") === R.Caps.id && counts(pane()))) { wv._wvPeoplePaneFill(win); return null; } return counts(pane()); }, 8000, 60);
            assert.deepEqual(inPane, [6, 3, 3, 5], "the pane: 6 co-authors, 3 venues, 3 collections, the latest five");
            // The tab's view mode.
            wv._wvPeopleTabOpen(win, { personID: R.Caps.id });
            const page = () => q(".wv-pp-main[data-wv-pp-record='" + R.Caps.id + "']");
            const inTab = await wvT.waitFor(() => (page() && page().getAttribute("data-wv-pp-mode") === "view" ? counts(page()) : null), 8000, 60);
            // ppage140 (MJT 2026-12-20 21:37, "Remove from the full page display of a researcher page. Keep only in the
            // smaller researcher pane"): no "Latest works" on the full page -- the Publications list them below --; the
            // pane keeps its five (above). Supersedes DEC-46 Q11 (a latest row clicked in the tab selected it in the
            // Publications). Show All in the Items List is gone from both (popwin140 cut 2, MJT 2026-12-22 08:03: the Publications
            // list the by-name items themselves).
            assert.deepEqual(inTab, [8, 5, 5, 0], "the tab: every co-author, venue and collection up to 12, 8 and 8; no latest works");
            assert.isNull(page().querySelector(".wv-pp-wklatest, [data-wv-pp-wk='latest']"), "the full page: no Latest works block");
            assert.isNull(page().querySelector("[data-wv-pp-libitems] [data-wv-pp-act='show-all']"), "the full page: no Show All in the Items List");
            const names = (host, sel) => Array.from(host.querySelectorAll("[data-wv-pp-libitems] " + sel)).map(txt);
            assert.deepEqual(names(page(), ".wv-pp-coname").slice(0, 6), ["Coa", "Cob", "Coc", "Cod", "Coe", "Cof"], "most works together first");
            q("[data-wv-pp-act='back']").click();
            assert.isOk(await wvT.waitFor(() => (rowOf(R.Lostrel.id) ? true : null), 4000, 30), "back to the table");
            v.checked = new Set(); v.paneSel = R.Caps.id;
            assert.isOk(await wvT.waitFor(() => { if (!(pane() && pane().getAttribute("data-wv-pp-person") === R.Caps.id && counts(pane()))) { wv._wvPeoplePaneFill(win); return null; } return true; }, 8000, 60), "the pane again");
            const latestRow = pane().querySelector(".wv-pp-wklatest");
            assert.include(txt(latestRow), "WV-TEST caps work 7", "the side pane keeps the latest works, the newest first");
            assert.isNull(pane().querySelector("[data-wv-pp-act='show-all']"), "and no Show All in the Items List");
            wv._wvPeopleTabOpen(win, { personID: R.Caps.id });
            assert.isOk(await wvT.waitFor(() => (page() ? true : null), 8000, 60), "the page again");
            q("[data-wv-pp-act='back']").click();
            assert.isOk(await wvT.waitFor(() => (rowOf(R.Lostrel.id) ? true : null), 4000, 30), "back to the table");
        }
        finally {
            for (const it of made) { try { await it.eraseTx(); } catch (e) {} }
            for (const c of colls) { try { await c.eraseTx(); } catch (e) {} }
            try { if (R.Caps) await wv._wvPeopleRemove(R.Caps.id); delete R.Caps; } catch (e) {}
        }
    });

    // Review of 2026-12-02, three of its findings checked in Zotero: (1) the venues are read through Zotero's base
    // fields -- a conference paper's proceedings title, never its publisher; a preprint's repository; a thesis's
    // university; (2) a conference paper with an article's title and year, without its DOI, is another work; (3) a
    // library whose items Zotero has not loaded yet (a group library after a start): no partial summary, but
    // "Loading…", and the pane filled once they are, by itself. The load is stubbed at Weavero's seam
    // (_wvPpLibItemsLoaded / _wvPpLibItemsLoad): the runner has no group library, and Zotero's own library object is
    // never stubbed -- its views wait on it too.
    it("the venues through Zotero's base fields; a conference paper is not the article; a library not loaded yet: Loading…, then the works", async function () {
        for (const m of ["_wvPeoplePaneWorks", "_wvPeoplePaneWorksPending", "_wvPpLibItemsLoaded", "_wvPpLibItemsLoad"]) wvT.method(m);
        const made = [];
        const sec = () => (pane() ? pane().querySelector("[data-wv-pp-libitems]") : null);
        const lat = () => (pane() ? pane().querySelector("[data-wv-pp-sec='latest']") : null);
        let release = null, open = null;
        try {
            R.Venues = await wv._wvPeopleCreate("Testvenue", "Vera");
            await wv._wvPeopleSave([R.Venues]);
            const me = { lastName: "Testvenue", firstName: "Vera", creatorType: "author" };
            const mk = async (type, title, date, fields) => {
                const it = new Zotero.Item(type);
                it.setField("title", title);
                it.setField("date", date);
                for (const [k, val] of Object.entries(fields || {})) it.setField(k, val);
                it.setCreators(/** @type {any} */ ([me]));
                await it.saveTx();
                made.push(it);
            };
            await mk("conferencePaper", "WV-TEST conf one", "2010", { proceedingsTitle: "Proceedings of Testing", publisher: "Testpub" });
            await mk("conferencePaper", "WV-TEST conf two", "2011", { proceedingsTitle: "Proceedings of Testing" });
            await mk("preprint", "WV-TEST preprint", "2012", { repository: "TestArxiv" });
            await mk("thesis", "WV-TEST thesis", "2013", { university: "Test University" });
            await mk("journalArticle", "WV-TEST same title", "2014", { DOI: "10.5555/wv-same" });
            await mk("conferencePaper", "WV-TEST same title", "2014", {});
            await wv._wvPeopleLibIndexBuild();
            // (3) My Library's items "not loaded": the load waits for the test.
            const userLib = Zotero.Libraries.userLibraryID;
            let loaded = false, asked = 0;
            const gate = new Promise((r) => { open = r; });
            wv._wvPpLibItemsLoaded = (l) => (l === userLib ? loaded : true);
            wv._wvPpLibItemsLoad = () => { asked++; return gate; };
            release = () => { delete wv._wvPpLibItemsLoaded; delete wv._wvPpLibItemsLoad; };
            const v = wv._wvPeopleViewOf(win);
            v.checked = new Set();
            v.paneSel = R.Venues.id;
            wv._wvPeopleTabRender(win);
            const waiting = await wvT.waitFor(() => {
                const s = sec();
                const el = s && pane().getAttribute("data-wv-pp-person") === R.Venues.id ? s.querySelector("[data-wv-pp-wk='loading']") : null;
                if (!el) wv._wvPeoplePaneFill(win);
                return el;
            }, 8000, 60);
            assert.isOk(waiting, "Loading…");
            assert.strictEqual(txt(waiting), "Loading…");
            assert.strictEqual(txt(sec().querySelector(".wv-pp-sectitle")), "In your libraries, by author name");
            assert.strictEqual(txt(sec().querySelector("[data-wv-pp-wkitems]")), "6 items", "the index's count stays");
            assert.isNull(sec().querySelector("[data-wv-pp-wkhead]"), "no partial summary");
            assert.isNull(wv._wvPeoplePaneWorks(R.Venues), "nothing read while the library loads");
            wv._wvPeoplePaneFill(win);
            assert.strictEqual(asked, 1, "one load, however often the pane is filled");
            loaded = true;
            open();
            assert.isOk(await wvT.waitFor(() => (sec() && sec().querySelector("[data-wv-pp-wkhead]") ? true : null), 4000, 30), "the works once the items are loaded, the pane filled by itself");
            release();
            release = null;
            // (1) and (2).
            assert.deepEqual(Array.from(sec().querySelectorAll("[data-wv-pp-wkhead] > span")).map(txt), ["6 items", "6 publications", "2010–2014", "6 in My Library", "0 in group libraries"]);
            const rows = Array.from(sec().querySelectorAll("[data-wv-pp-wk='venues'] .wv-pp-wkrow")).map((r) => [txt(r.querySelector(".wv-pp-wkname")), txt(r.querySelector(".wv-pp-wkcount"))]);
            assert.deepEqual(rows, [["Proceedings of Testing", "2"], ["Test University", "1"], ["TestArxiv", "1"]], "proceedings, university, repository; never the publisher");
            const latest = Array.from(lat().querySelectorAll(".wv-pp-wklatest")).map((r) => txt(r.querySelector(".wv-pp-wkyear")) + " " + txt(r.querySelector(".wv-pp-wktitle")));
            assert.deepEqual(latest, ["2014 WV-TEST same title", "2014 WV-TEST same title", "2013 WV-TEST thesis", "2012 WV-TEST preprint", "2011 WV-TEST conf two"]);
            assert.lengthOf(lat().querySelectorAll(".wv-pp-wkdup"), 0, "the article and the conference paper: two works, no ×2");
        }
        finally {
            // The stubbed load let go in every case: a load left pending would hold the next ones.
            if (release) release();
            if (open) open();
            for (const it of made) { try { await it.eraseTx(); } catch (e) {} }
            try { if (R.Venues) await wv._wvPeopleRemove(R.Venues.id); delete R.Venues; } catch (e) {}
        }
    });

    // MJT 2026-12-02: "Is the font size in the researchers tab consistent with the rest of the UI, and
    // adjustable in a similar way?" The same 13 px, but View > Font Size and the density reach registered
    // Zotero.UIProperties roots only, and the tab was none. Its content box is one now (as Zotero registers a
    // library tab's content, elements/libraryView.js), its sizes are shares of Zotero's font size, its rows
    // take the density as Zotero's (virtualized-table.jsx _getRowHeight: 6 px more when comfortable).
    // Last in the file: it closes the tab.
    it("the tab follows Zotero's font size and density: its box a registered UI root while it is open, released when it closes", async function () {
        wvT.method("_wvPeopleUIRoot");
        wvT.method("_wvPeopleTableFontSize");
        const UIP = /** @type {any} */ (Zotero.UIProperties);
        const roots = () => Array.from(UIP._roots).map((r) => { try { return r.deref(); } catch (e) { return null; } }).filter(Boolean);
        const box = () => { const t = wv._wvPeopleTabOf(win); return t ? doc.getElementById(t.id) : null; };
        const px = (el) => parseFloat(win.getComputedStyle(el).fontSize);
        const rowH = () => { const r = q(".wv-pp-table .row"); return r ? Math.round(r.getBoundingClientRect().height) : 0; };
        const v = wv._wvPeopleViewOf(win);
        v.sel = null; v.view = "table"; v.filter = "all"; v.fix = null; v.q = ""; v.checked = new Set();
        wv._wvPeopleTabRender(win);
        assert.isOk(await wvT.waitFor(() => (rowOf(R.Lostrel.id) ? true : null), 8000, 40), "the table");
        const b = box();
        assert.isOk(b && b.contains(root()), "the tab's box");
        assert.lengthOf(roots().filter((r) => r === b), 1, "registered, once whatever the redraws");
        // Zotero's size at the start: the document's rem x Zotero's Font Size.
        const rem = parseFloat(win.getComputedStyle(doc.documentElement).fontSize);
        const k0 = Number(Zotero.Prefs.get("fontSize")) || 1;
        assert.closeTo(px(root()), rem * k0, 0.02, "the tab's text is Zotero's size");
        const h0 = rowH();
        assert.isAbove(h0, 0, "a row");
        const textH = Number(wv._wvPeopleTableOf(win)._renderedTextHeight) || 16;
        await wvT.withPref("fontSize", "1.3", async () => {
            await wvT.withPref("uiDensity", "comfortable", async () => {
                // Zotero's own pref observers call UIProperties.setAll() (xpcom/prefs.js): nothing is called here.
                assert.isOk(await wvT.waitFor(() => (root() && Math.abs(px(root()) - rem * 1.3) < 0.02 ? true : null), 4000, 30), "the text follows Font Size: " + (root() && px(root())));
                assert.strictEqual(box().getAttribute("zoteroUIDensity"), "comfortable", "the density on the box");
                // A smaller text keeps its share (the navigation's group title, 0.85 em), an avatar grows with it.
                const head = q(".wv-pp-navhead");
                if (head) assert.closeTo(px(head), rem * 1.3 * 0.85, 0.05, "a small text follows");
                // (A row under the pointer shows its checkbox in the avatar's place: any avatar drawn.)
                const av = qa(".wv-pp-table .row .wv-pp-avatar").find((a) => a.getBoundingClientRect().width > 0);
                assert.isOk(av, "an avatar");
                assert.closeTo(av.getBoundingClientRect().width, 2 * rem * 1.3, 0.6, "the avatar, 2 x the font size");
                // The rows: lib/people-list.ts wvPpRowHeight (its own cases: test/unit/people-list.unit.ts).
                const want = Math.max(Math.round(26 * 1.3) + 4, Math.round(textH * 1.3) + 14) + 6;
                assert.isOk(await wvT.waitFor(() => (rowH() === want ? true : null), 4000, 30), "the rows at 1.3, comfortable: " + rowH() + ", wanted " + want);
                assert.isAbove(want, h0);
                assert.strictEqual(parseFloat(win.getComputedStyle(q(".wv-pp-navitem")).paddingTop), 7, "the navigation rows, comfortable");
            });
        });
        assert.isOk(await wvT.waitFor(() => (root() && Math.abs(px(root()) - rem * k0) < 0.02 && rowH() === h0 ? true : null), 4000, 30), "back with the settings: " + (root() && px(root())) + ", " + rowH());
        assert.lengthOf(roots().filter((r) => r === b), 1, "still once");
        // Released with the tab; a new tab's box is registered in its turn.
        wv._wvPeopleTabClose(win);
        assert.isOk(await wvT.waitFor(() => (roots().includes(b) ? null : true), 4000, 30), "released when the tab closes");
        wv._wvPeopleTabOpen(win, {});
        assert.isOk(await wvT.waitFor(() => (box() && roots().includes(box()) ? true : null), 8000, 40), "a new tab's box registered");
        assert.notStrictEqual(box(), b);
    });
});
