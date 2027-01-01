/* global describe, it, before, after, assert, Zotero, Services, PathUtils, IOUtils, wvT */

// The tools of the lower part's tabs on the line of the tabs, and the heads of the Grants' sections (taboneline150; MJT 2026-12-26: "A lot
// of empty space. Optimize", "The sections currently read as title of grants. Improve the display"). What gives way when there is no room,
// by the numbers alone: test/unit/people-ptools.unit.ts; the tiles' counts: test/unit/people-gtable.unit.ts.
// Invented people and grants; no request leaves this file.
//
// With WV_TEST_OUT: pictures in <WV_TEST_OUT>/ptools/<state>-<light|dark>-z<major>.png.

describe("Weavero — Researchers: the tools on the line of the lower part's tabs", function () {
    this.timeout(120000);
    let wv, lib, win, saved, unroom = null;
    const undo = [];
    const DARK = "ui.systemUsesDarkTheme", PREFS = ["weavero.people.grantColumns", "weavero.people.psplit.state", "weavero.people.psplit"];
    const ID = "p-tol-1", YEAR = new Date().getFullYear();
    const plain = (s) => String(s || "").replace(/[⁨⁩]/g, "").replace(/\s+/g, " ").trim();
    const root = () => wv._wvPeopleRootOf(win);
    const q = (s) => { const r = root(); return r ? r.querySelector(s) : null; };
    const qa = (s) => { const r = root(); return r ? Array.from(r.querySelectorAll(s)) : []; };
    const seen = (el) => !!el && el.getClientRects().length > 0;
    const R = (el) => el.getBoundingClientRect();
    const until = (f, what) => wvT.waitFor(() => (f() ? true : null), 8000, 40).then((r) => assert.isOk(r, typeof what === "function" ? what() : what));
    const stub = (name, fn) => { const own = Object.prototype.hasOwnProperty.call(wv, name), was = wv[name]; wv[name] = fn; undo.push(() => { if (own) wv[name] = was; else delete wv[name]; }); };
    const mouse = (el, type, o) => el.dispatchEvent(new win.MouseEvent(type, { bubbles: true, cancelable: true, view: win, detail: 1, ...o }));
    const press = (el, o) => { for (const t of ["mousedown", "mouseup", "click"]) mouse(el, t, o); };
    const tools = (t) => q(".wv-pp-bpane .wv-pp-ptool[data-wv-pp-toolsof='" + t + "']");
    const line = () => q(".wv-pp-bpane > .wv-pp-sectitle");
    const tabs = () => R(q(".wv-pp-bpane .wv-pp-ptabs"));
    const lines = () => { const p = wv._wvPpGtProbe(win); return p ? p.lines : []; };
    const heads = () => lines().filter((l) => l.startsWith("["));
    const head = (g) => q(".wv-pp-gtable .windowed-list .row[data-wv-pp-gtgroup='" + g + "']");
    const tile = (k) => q(".wv-pp-gtiles [data-wv-pp-ttile='" + k + "']");
    const FIRST = { works: ".wv-pp-wtable", tree: ".wv-pp-treepane .wv-pp-lt-row", grants: ".wv-pp-gtable", map: ".wv-pp-mappane .wv-pm-main" };

    const SURE = 6, TOCHECK = 4, PAPERS = 60, RUNNING = 3;
    const grant = (i, title, more, years) => ({ fact: "grant", value: title + " " + (i + 1), source: "openalex", status: "suggested", date: "2026-12-20", years, grant: { by: i % 2 ? "Wold Research Council" : "Foundation for Gravel", no: "WG-" + title.length + "-" + i, ...more } });
    const LINES = [...Array.from({ length: SURE }, (_x, i) => grant(i, "Drops that never land", { lead: true }, i < RUNNING ? (YEAR - 1) + "–" + (YEAR + 1) : "2009–2012")),
        ...Array.from({ length: TOCHECK }, (_x, i) => grant(i, "Rain on imaginary roofs", {}, "2011–2014"))];
    const TREE = [["advisor", "Ansel Orr", "2006"], ["student", "Brandvold, Teo", "2014"], ["student", "Idowu-Hale, Bram", "2016"]]
        .map(([k, value, years]) => ({ fact: "link." + k, value, years, source: "orcid", status: "confirmed", date: "2026-12-20" }));
    const GRANTS = Array.from({ length: PAPERS }, (_x, i) => ({ id: "G8" + i, name: i % 5 ? "Invented grant on films number " + (i + 1) : "", no: "N-" + (1000 + i), by: "Ministry of Weather", n: 1 + ((PAPERS - i) >> 3) }));

    // Set again when a redraw put a new page in its place meanwhile, as wide as before.
    const widthTo = async (w) => {
        const px = w ? w + "px" : "";
        for (let i = 0; i < 6; i++) {
            const m = q(".wv-pp-main");
            m.style.flex = w ? "0 0 " + px : ""; m.style.minWidth = px; m.style.maxWidth = px;
            await wvT.sleep(350);   // fixed-wait: the container queries, the tools' fit, then the table's own.
            if (q(".wv-pp-main") === m) return;
        }
        assert.fail("the page never held " + (px || "its own width"));
    };
    const shot = async (state) => {
        const out = Services.env.get("WV_TEST_OUT");
        if (!out) return;
        const dir = PathUtils.join(out, "ptools");
        await IOUtils.makeDirectory(dir, { createAncestors: true });
        for (const dark of [0, 1]) {
            Services.prefs.setIntPref(DARK, dark);
            await wvT.sleep(400);   // fixed-wait: the theme settles before the picture.
            const r = R(q(".wv-pp-bpane"));
            const bmp = await win.browsingContext.currentWindowGlobal.drawSnapshot(new win.DOMRect(r.left, r.top, r.width, r.height), 1, "white");
            const c = win.document.createElementNS("http://www.w3.org/1999/xhtml", "canvas");
            c.width = bmp.width; c.height = bmp.height;
            c.getContext("2d").drawImage(bmp, 0, 0);
            const blob = await new Promise((res) => c.toBlob(res, "image/png"));
            await IOUtils.write(PathUtils.join(dir, state + "-" + (dark ? "dark" : "light") + "-z" + String(Services.appinfo.version).split(".")[0] + ".png"), new Uint8Array(await blob.arrayBuffer()));
        }
        Services.prefs.clearUserPref(DARK);
    };
    const show = async (t) => {
        wv._wvPeoplePtabSet(win, t);
        await until(() => seen(q(FIRST[t])) && tools(t), t + ": its content and its tools");
        await wvT.sleep(200);   // fixed-wait: the tools' fit after the tab's first drawing.
    };
    const fresh = async (t) => {
        for (const p of PREFS) { try { Zotero.Prefs.clear(p); } catch (e) {} }
        const v = wv._wvPeopleViewOf(win);
        if (v) { v.grants = null; v.ptab = null; }
        wv._wvPeopleTabOpen(win, { personID: ID });
        wv._wvPeopleTabRender(win);
        await until(() => q(".wv-pp-main[data-wv-pp-record='" + ID + "']") && seen(q(".wv-pp-wtable .row")), "the page");
        await show(t);
        if (t === "grants") await until(() => head("sure"), "its rows");
    };

    before(async function () {
        wv = wvT.plugin();
        lib = wvT.lib();
        for (const m of ["_wvPpGtSet", "_wvPpGtMarks", "_wvPpGtProbe", "_wvPpGtFunnelClose", "_wvPeoplePtabSet", "_wvPeopleTabOpen", "_wvPeopleTabRender", "_wvPeopleCacheWrite", "_wvPeopleViewOf"]) wvT.method(m);
        win = Zotero.getMainWindow();
        unroom = await wvT.room(win, Math.max(win.outerWidth, 1700), Math.max(win.outerHeight, 1000));
        stub("_wvPeopleGet", async () => ({}));
        stub("_launchURL", () => {});
        try { wv._wvPeopleTabClose(win); } catch (e) {}
        await wv._wvPeopleLoad();
        const db = wv._wvPeopleDB;
        saved = db.people.slice();
        db.people.length = 0;
        const r = lib.wvPpNewRecord(ID, "Thoranel", "Mette-Jane");
        r.followed = true;
        r.check = false;
        r.lines = JSON.parse(JSON.stringify([...LINES, ...TREE]));
        db.people.push(r);
        await wv._wvPeopleCacheWrite(ID, { v: 1, date: "2026-12-22T07:00:00.000Z", raw: {}, worksCount: 20, grants: GRANTS,
            works: Array.from({ length: 20 }, (_x, i) => ({ id: "W99160" + i, doi: "10.5555/wv-tol-" + i, title: "WV-TEST tol paper " + (i + 1), year: 2024 - i, venue: "Journal of Imaginary Flows", authors: ["Mette-Jane Thoranel", "Ze Bee"], nAuthors: 2, type: "journalArticle", volume: "", issue: "", pages: "", cited: 3 * i })) });
    });

    after(async function () {
        try { Services.prefs.clearUserPref(DARK); } catch (e) {}
        for (const p of PREFS) { try { Zotero.Prefs.clear(p); } catch (e) {} }
        for (const u of undo.reverse()) { try { u(); } catch (e) {} }
        try { await widthTo(0); } catch (e) {}
        try { wv._wvPeopleTabClose(win); } catch (e) {}
        if (saved) { const db = wv._wvPeopleDB; db.people.length = 0; db.people.push(...saved); }
        try { if (unroom) await unroom(); } catch (e) {}
        try { const ZT = win.Zotero_Tabs; ZT.select(ZT._tabs.find((t) => String(t.type).startsWith("library")).id); } catch (e) {}
    });

    it("the three tabs: the tools on the tabs' line, at the table's right edge; the content right under it, at one height", async function () {
        await fresh("works");
        const at = {};
        for (const t of ["works", "tree", "grants"]) {
            await show(t);
            const tb = tools(t), r = R(tb), l = R(line());
            assert.strictEqual(tb.parentElement, line(), t + ": on the line");
            assert.isTrue(r.top >= l.top - 0.5 && r.bottom <= l.bottom + 0.5, t + ": inside it");
            assert.isAtLeast(r.left, tabs().right, t + ": after the tabs");
            assert.closeTo(r.right, R(q(FIRST[t])).right, 1.5, t + ": its right edge is the content's");
            for (const o of ["works", "tree", "grants"]) if (o !== t) assert.isFalse(seen(tools(o)), t + ": without the tools of " + o);
            const f = tb.querySelector(".wv-pp-search"), sign = f && f.shadowRoot && f.shadowRoot.querySelector("[part~='search-sign']");
            if (seen(f)) {
                assert.isOk(sign, t + ": the search's magnifier");
                const cs = win.getComputedStyle(sign);
                assert.isAtLeast(R(sign).height - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom), Zotero.isMac ? 14.5 : 15.5, t + ": the magnifier whole");   // 15 px on GitHub's Mac (2026-12-28)
            }
            at[t] = [R(q(FIRST[t])).top - l.bottom, l.height, tabs().left];
            await shot("tab-" + t);
        }
        Zotero.debug("[wv-test] ptools above: " + JSON.stringify(at));
        for (const t of ["tree", "grants"]) at[t].forEach((x, i) => assert.closeTo(x, at.works[i], 0.6, t + " as the Publications: " + JSON.stringify(at)));
        assert.isAtMost(at.works[0], 10, "no empty line over the table: " + JSON.stringify(at));
    });

    it("the keys go from the tabs to their tools, then to the table", async function () {
        await fresh("grants");
        const after = (a, b) => assert.isOk(a.compareDocumentPosition(b) & win.Node.DOCUMENT_POSITION_FOLLOWING, "in this order");
        const order = [q(".wv-pp-bpane [role='tab'][aria-selected='true']"), tile("sure"), tile("now"), q("[data-wv-pp-gsearch]"), q("[data-wv-pp-gfunnel]"), q(".wv-pp-gtable .virtualized-table")];
        order.forEach((e, i) => { assert.isOk(e, "part " + i); if (i) after(order[i - 1], e); });
    });

    it("what filters stands at the end of the line on each tab, right before the search, the free space before it; what is no filter keeps its place; the same on the row under the tabs and right to left", async function () {
        await fresh("works");
        const told = [], GAP = 8;
        const kids = (tb) => Array.from((tb.querySelector(":scope > .wv-pp-tbrow") || tb).children).filter((e) => seen(e) && R(e).width > 0);
        // "Based On" (.wv-pm-base) says whose map it is: no filter, it stays at the start.
        const filters = (e) => e.matches(".wv-pp-gtiles, .wv-pm-tiles, .wv-pp-wsgroup, .wv-pm-choice:not(.wv-pm-base)");
        const look = async (w, rtl) => {
            await widthTo(w);
            let lines = 0;
            for (const t of ["works", "tree", "map", "grants"]) {
                await show(t);
                const tb = tools(t), on = tb.parentElement === line(), what = w + (rtl ? " rtl " : " ") + t + (on ? " line" : " under"), all = kids(tb);
                // From the line's start to its end, whichever way it is read.
                const box = R(tb), from = (e) => (rtl ? box.right - R(e).right : R(e).left - box.left), to = (e) => (rtl ? box.right - R(e).left : R(e).right - box.left);
                assert.isAtLeast(all.length, 1, what + ": its tools");
                // Row by row: under the tabs they may take two.
                const rows = [];
                for (const e of all) { const m = (R(e).top + R(e).bottom) / 2, r = rows.find((x) => Math.abs(x.m - m) < 8); if (r) r.els.push(e); else rows.push({ m, els: [e] }); }
                told.push(what + " " + rows.map((r) => r.els.map((e) => Math.round(from(e)) + "-" + Math.round(to(e))).join(" ")).join(" / ") + " of " + Math.round(box.width));
                if (on) assert.strictEqual(rows.length, 1, what + ": one row");
                for (const r of rows) {
                    // The tree has no filter: at the end on the line, as before, and at the start under it.
                    const f = t === "tree" ? (on ? r.els : []) : r.els.filter(filters);
                    if (!f.length) continue;
                    assert.closeTo(to(f[f.length - 1]), box.width, 1.5, what + ": to the end -- " + told[told.length - 1]);
                    if (t !== "tree") f.slice(1).forEach((e, i) => assert.closeTo(from(e) - to(f[i]), GAP, 1, what + ": one beside the other -- " + told[told.length - 1]));
                    const still = r.els.filter((e) => !f.includes(e));
                    if (still.length) assert.closeTo(from(still[0]), 0, 1.5, what + ": what is no filter where it was, at the start -- " + told[told.length - 1]);
                }
                // Where the tools end: at the right edge of the tab's own content, checked by the first case of this file.
                if (on) lines++;
            }
            return lines;
        };
        try {
            assert.strictEqual(await look(1500), 4, "a wide page: all on the line");
            for (const t of ["works", "tree", "map", "grants"]) { await show(t); await shot("end-" + t + "-wide"); }
            await look(1100);
            await look(620);
            for (const t of ["works", "tree", "map", "grants"]) { await show(t); await shot("end-" + t + "-narrow"); }
            await look(420);
            root().style.direction = "rtl";
            await look(1500, true);
            await show("grants");
            await shot("end-grants-rtl");
            await look(620, true);
        }
        finally {
            root().style.direction = "";
            (globalThis.debug || Zotero.debug)("[wv-test] ptools end: " + told.join(", "));
            await widthTo(0);
        }
    });

    it("narrower: the hint of the search is never cut, nothing lies on the tabs, which keep their width; then the magnifier, which opens the field", async function () {
        await fresh("grants");
        const wide = tabs().width, told = [];
        try {
            for (const w of [1500, 1200, 1000, 900, 800, 700, 620, 560, 480]) {
                await widthTo(w);
                const tb = tools("grants"), f = q("[data-wv-pp-gsearch]"), on = tb.parentElement === line(), mag = tb.getAttribute("data-wv-pp-tfield") === "mag";
                told.push(w + (on ? " line" : " under") + (mag ? " mag " : " field ") + qa("[data-wv-pp-ttile]").filter(seen).length);
                if (w >= 620) assert.closeTo(tabs().width, wide, 1, w + ": the tabs as wide");
                if (on) {
                    const kids = Array.from(tb.querySelectorAll(".wv-pp-tbrow > *, .wv-pp-tinfo > *")).filter(seen).map(R);
                    for (const k of kids) assert.isTrue(k.left >= tabs().right - 0.5 && k.right <= R(line()).right + 0.5, w + ": beside the tabs, inside the line -- " + told.join(", "));
                }
                if (!mag) {
                    const input = f.inputField || f.querySelector("input"), s = win.document.createElementNS("http://www.w3.org/1999/xhtml", "span"), cs = win.getComputedStyle(input);
                    s.textContent = f.getAttribute("placeholder");
                    s.style.cssText = "position: absolute; visibility: hidden; white-space: pre; font: " + cs.font + ";";
                    q(".wv-pp-bpane").appendChild(s);
                    const need = R(s).width;
                    s.remove();
                    assert.isAtLeast(R(input).width - parseFloat(cs.paddingInlineStart) - parseFloat(cs.paddingInlineEnd), need - 0.5, w + ": the whole hint");
                }
                assert.isTrue(seen(q("[data-wv-pp-gfunnel]")), w + ": the funnel");
            }
            Zotero.debug("[wv-test] ptools widths: " + told.join(", "));
            assert.isTrue(told.some((t) => /mag/.test(t)), "folded somewhere: " + told.join(", "));
            const w = Number(told.find((t) => /line mag/.test(t)).split(" ")[0]);
            await widthTo(w);
            const b = q(".wv-pp-ptool[data-wv-pp-toolsof='grants'] [data-wv-pp-tfind]"), f = q("[data-wv-pp-gsearch]"), was = R(q("[data-wv-pp-gfunnel]")).left;
            assert.isTrue(seen(b) && !seen(f), "the magnifier alone");
            assert.strictEqual(b.getAttribute("aria-label"), f.getAttribute("aria-label"));
            b.click();
            await until(() => seen(f) && f.contains(win.document.activeElement), "open, with the keys");
            assert.closeTo(R(q("[data-wv-pp-gfunnel]")).left, was, 0.5, "nothing moved");
            await shot("mag-open");
            f.dispatchEvent(new win.KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
            await until(() => !seen(f) && win.document.activeElement === b, "Escape: folded, the keys on the magnifier");
        }
        finally { await widthTo(0); }
    });

    it("the Publications' names too long beside the paper's pane: the row over both, the pane from its line, read from the same place; beside it again with room, no back and forth, and never under the hand that drags the pane's handle", async function () {
        await fresh("works");
        const pane = q(".wv-pp-bpane"), ip = () => q(".wv-pp-bpane .wv-pp-ip"), body = () => ip().querySelector(".wv-pp-ip-body"), over = () => pane.hasAttribute("data-wv-pp-hwide");
        const labs = qa(".wv-pp-bpane .wv-pp-ptablab"), was = labs.map((e) => e.textContent), told = [];
        let rtl = false, held = null;
        const look = async (w) => {
            if (w) await widthTo(w);
            else await wvT.sleep(350);   // fixed-wait: as widthTo.
            const l = R(line()), p = R(ip()), at = w + (over() ? " over" : " beside");
            told.push(at);
            for (const e of labs) assert.isAtMost(e.scrollWidth, e.clientWidth + 1, at + ": whole: " + e.textContent);
            if (over()) {
                assert.closeTo(p.top, l.bottom, 1, at + ": the pane from the row's line");
                assert.closeTo(rtl ? l.left : l.right, rtl ? p.left : p.right, 1, at + ": the row to the page's end");
            }
            else assert.isTrue(p.top <= l.top + 0.5 && (rtl ? p.right <= l.left + 0.5 : l.right <= p.left + 0.5), at + ": the pane beside the row");
            assert.isAtLeast(R(q(".wv-pp-wtable")).top, l.bottom - 0.5, at + ": the table under the row");
            return over();
        };
        try {
            const row = q(".wv-pp-wtable .row");
            mouse(row, "mousedown"); mouse(row, "mouseup");
            await until(() => body() && ip().getAttribute("data-wv-pp-ip") !== "none", "the paper in the pane");
            assert.isFalse(await look(1500), "a wide page: beside");
            await shot("row-beside");
            // A pane with more than its height, scrolled.
            const tall = win.document.createElementNS("http://www.w3.org/1999/xhtml", "div");
            tall.style.cssText = "flex: none; height: 3000px;";
            body().appendChild(tall);
            body().scrollTop = 400;
            assert.isTrue(await look(900), "900 px: over");
            assert.strictEqual(body().scrollTop, 400, "the pane where it was read");
            tall.remove();
            body().scrollTop = 0;
            await shot("row-over");
            assert.isTrue(await look(780), "780 px: over");
            // Narrower and wider by 1 px a step about the limit: the same place at a width whatever came before, and it stays there.
            const turn = async (from, to, want) => { for (let w = from; from < to ? w <= to : w >= to; w += from < to ? 1 : -1) if ((await look(w)) === want) return w; return 0; };
            let near = 900;
            while (near < 1100 && (await look(near))) near += 20;
            const back = await turn(near - 20, near, false), again = await turn(back + 3, back - 6, true);
            assert.isTrue(back > 0 && again === back - 1, "beside from " + back + " px, over from " + again);
            for (const w of [again, back]) {
                await look(w);
                let turns = 0;
                const mo = new win.MutationObserver((l) => { turns += l.length; });
                mo.observe(pane, { attributes: true, attributeFilter: ["data-wv-pp-hwide"] });
                await wvT.sleep(600);   // fixed-wait: a place that goes back and forth would show in these frames.
                mo.disconnect();
                assert.strictEqual(turns, 0, w + " px: it stays where it is");
            }
            // The handle dragged over the limit, wider then narrower: the row as it was until it is let go.
            const h = q(".wv-pp-bpane .wv-split[data-wv-split='ipane']"), pointer = (t, x) => h.dispatchEvent(new win.PointerEvent(t, { bubbles: true, cancelable: true, view: win, pointerId: 1, button: 0, buttons: t === "pointerup" ? 0 : 1, clientX: x, clientY: R(h).top + 40 }));
            assert.isFalse(await look(back + 40), "before the drag: beside");
            for (const by of [-120, 120]) {
                const from = R(h).right - 7, was0 = over(), top = R(ip()).top, w0 = R(ip()).width;
                held = () => { held = null; pointer("pointerup", from + by); };
                pointer("pointerdown", from);
                for (const d of [by / 3, by / 1.5, by]) {
                    pointer("pointermove", from + d);
                    await wvT.sleep(120);   // fixed-wait: the frames in which the row would change.
                    assert.strictEqual(over(), was0, "dragged by " + d + ": the row as it was");
                    assert.closeTo(R(ip()).top, top, 0.5, "dragged by " + d + ": the pane at its height");
                }
                assert.closeTo(R(ip()).width - w0, -by, 1.5, "the pane follows the hand");
                held();
                assert.strictEqual(await look(0), !was0, "let go after " + by + ": the row that fits");
            }
            // Right to left.
            root().style.direction = "rtl";
            rtl = true;
            assert.isTrue(await look(900), "right to left, 900 px: over");
            await shot("row-over-rtl");
            assert.isFalse(await look(1500), "right to left, a wide page: beside");
            root().style.direction = "";
            rtl = false;
            // Longer names, at once.
            labs.forEach((e, i) => { e.textContent = was[i] + " lang"; });
            assert.isTrue(await look(1000), "longer names: over");
            await widthTo(700);
            assert.isFalse(over(), "one column: the pane is under the list, no row to widen");
        }
        finally {
            if (held) held();   // a failure during the drag: let go, or the page stays held for the next cases.
            root().style.direction = "";
            try { Zotero.Prefs.clear("weavero.people.ipaneW"); } catch (e) {}
            (globalThis.debug || Zotero.debug)("[wv-test] ptools row: " + told.join(", "));
            labs.forEach((e, i) => { e.textContent = was[i]; });
            await widthTo(0);
        }
    });

    it("tabs with longer names, as in another language: the tools give way by what is left, the names stay whole", async function () {
        await fresh("grants");
        const labs = qa(".wv-pp-bpane .wv-pp-ptablab"), was = labs.map((e) => e.textContent);
        try {
            await widthTo(Math.round(1000 * labs.length / 3));
            labs.forEach((e, i) => { e.textContent = was[i] + " in einer sehr langen Sprache"; });
            await wvT.sleep(350);   // fixed-wait: the tools' fit after the tabs' new width.
            for (const e of labs) assert.isAtMost(e.scrollWidth, e.clientWidth + 1, "whole: " + e.textContent);
            for (const k of qa(".wv-pp-ptool[data-wv-pp-toolsof='grants'] .wv-pp-tbrow > *").filter(seen)) assert.isTrue(R(k).left >= tabs().right - 0.5 || R(k).top >= tabs().bottom - 0.5, "beside the tabs or under them");
        }
        finally { labs.forEach((e, i) => { e.textContent = was[i]; }); await widthTo(0); }
    });

    it("no room for the tabs' names: the same for each, a shorter one cut only once the longer ones are down to its width; the whole name in the tooltip, the window's button in its tab, the row's own width as before", async function () {
        await fresh("works");
        const btns = qa(".wv-pp-bpane .wv-pp-ptab"), labs = qa(".wv-pp-bpane .wv-pp-ptablab"), was = labs.map((e) => e.textContent), head = line(), row = q(".wv-pp-bpane .wv-pp-ptabs"), told = [];
        // What a tab has for its name and its number.
        const room = (b) => { const c = win.getComputedStyle(b); return b.clientWidth - parseFloat(c.paddingLeft) - parseFloat(c.paddingRight) - (seen(b.querySelector(".wv-pp-ptabicon")) ? 16 + parseFloat(c.columnGap) : 0); };
        // The row's width as headRoom reads it, each name at its own width.
        const own = () => { head.setAttribute("data-wv-pp-tmeas", "true"); const w = R(row).width; head.removeAttribute("data-wv-pp-tmeas"); return w; };
        const cutAt = async (w, rtl) => {
            await widthTo(w);
            const has = btns.map(room), cut = labs.map((e) => e.scrollWidth > e.clientWidth + 1);
            told.push(w + (rtl ? " rtl " : " ") + labs.map((e) => e.clientWidth + "/" + e.scrollWidth).join(" "));
            cut.forEach((c, i) => { if (c) has.forEach((o, j) => assert.isAtMost(o, has[i] + 1.5, w + ": " + labs[i].textContent + " is cut, " + labs[j].textContent + " has no more room: " + has.map(Math.round))); });
            cut.forEach((c, i) => { if (c) assert.strictEqual(btns[i].title.split("\n")[0], was[i], w + ": the whole name in the tooltip"); });
            const t = R(q(".wv-pp-bpane .wv-pp-ptabs")), h = R(head);
            assert.isTrue(t.left >= h.left - 0.5 && t.right <= h.right + 0.5, w + ": the row in the page");
            return cut;
        };
        const front = async (tab) => {
            wv._wvPeoplePtabSet(win, tab);
            await wvT.sleep(300);   // fixed-wait: the window's button of the tab in front, the tools' fit.
            const b = q(".wv-pp-bpane .wv-pp-ptab[data-wv-pp-ptabof='" + tab + "']"), p = b.nextElementSibling, r = R(b), k = R(p), n = R(b.querySelector(".wv-pp-ptablab")), rtl = win.getComputedStyle(b).direction === "rtl";
            assert.isTrue(seen(p) && win.getComputedStyle(p).visibility === "visible", tab + ": its window's button");
            assert.isTrue(k.left >= r.left - 0.5 && k.right <= r.right + 0.5, tab + ": the button in its tab");
            assert.isTrue(rtl ? k.right <= n.left + 0.5 : k.left >= n.right - 0.5, tab + ": the button beside the name");
        };
        const sheet = win.document.createElementNS("http://www.w3.org/1999/xhtml", "style");
        try {
            for (const more of ["", " lang"]) {
                labs.forEach((e, i) => { e.textContent = was[i] + more; });
                await widthTo(1500);
                for (const e of labs) assert.isAtMost(e.scrollWidth, e.clientWidth + 1, "1500 px: whole: " + e.textContent);
                const now = own();
                sheet.textContent = ".wv-pp-sectitle > .wv-pp-ptabs > .wv-pp-ptab { flex: 0 1 auto !important; max-width: none !important; }";
                q(".wv-pp-bpane").appendChild(sheet);
                const before = own();
                sheet.remove();
                assert.closeTo(now, before, 0.5, "each name at its own width: the row over the paper's pane from the same width as before");
                assert.isAtLeast((await cutAt(560)).filter(Boolean).length, 1, "560 px: a name is cut");
                assert.strictEqual((await cutAt(560))[1], true, "560 px: the longest one first");
                await cutAt(480);
                await cutAt(440);
                assert.isAtLeast((await cutAt(371)).filter(Boolean).length, 3, "371 px: names cut");
                for (const t of ["tree", "map", "works"]) await front(t);
            }
            await shot("names-shared");
            root().style.direction = "rtl";
            await cutAt(371, true);
            for (const t of ["tree", "works"]) await front(t);
            await shot("names-shared-rtl");
        }
        finally {
            sheet.remove();
            root().style.direction = "";
            (globalThis.debug || Zotero.debug)("[wv-test] ptools shared: " + told.join(", "));
            labs.forEach((e, i) => { e.textContent = was[i]; });
            await widthTo(0);
        }
    });

    it("the tiles and the funnel are one choice: a click shows a section whole, Alt+click hides it, letting go puts the folds back", async function () {
        await fresh("grants");
        const words = () => qa(".wv-pp-gtiles .wv-scope-count").map((e) => plain(e.getAttribute("aria-label")));
        assert.deepEqual(words(), ["Theirs " + SURE, "To Check " + TOCHECK, "In Their Papers " + PAPERS, "Running Now " + RUNNING]);
        for (const e of qa(".wv-pp-gtiles .wv-scope-count")) assert.isAbove(e.title.split("\n").length, 2, "its count, where it comes from, what a click does");
        const start = ["[sure " + SURE + "]", "[probable " + TOCHECK + "]", "[papers " + PAPERS + " closed]"];
        assert.deepEqual(heads(), start);
        press(tile("papers"));
        await until(() => lines().length === PAPERS + 1, () => "its rows at once: " + heads());
        assert.deepEqual(heads(), ["[papers " + PAPERS + "]"]);
        assert.strictEqual(tile("papers").getAttribute("aria-pressed"), "true");
        assert.isTrue(q("[data-wv-pp-gfunnel]").classList.contains("wv-pp-funnel-active"), "the funnel's dot");
        assert.lengthOf(qa("[data-wv-pp-gfbar] .wv-filter-chip"), 1, "one chip");
        assert.include(plain(q("[data-wv-pp-gfchipof='part']").textContent), "In Their Papers");
        await shot("tile-papers");
        q("[data-wv-pp-gfunnel]").click();
        const pop = await wvT.waitFor(() => win.document.getElementById("wv-pp-gfilter-popup"), 4000, 40), opt = (k) => pop.querySelector("[data-wv-pp-gfpart='" + k + "']");
        assert.strictEqual(opt("papers").dataset.selected, "true", "the same in the funnel");
        mouse(opt("papers"), "click");
        await until(() => heads().length === 3 && !tile("papers").dataset.selected, "let go in the funnel: the tile too");
        assert.deepEqual(heads(), start, "the folds as they were");
        mouse(tile("now"), "click");
        await until(() => heads().join() === "[sure " + RUNNING + "]", () => "running: " + heads());
        assert.isOk(win.document.getElementById("wv-pp-gfilter-popup"), "the popup stays for a tile");
        assert.strictEqual(opt("now").dataset.selected, "true", "and follows");
        wv._wvPpGtFunnelClose(win);
        q("[data-wv-pp-gfbar] .wv-filter-clear").click();
        await until(() => heads().join() === start.join(), "cleared");
        mouse(tile("probable"), "click", { altKey: true });
        await until(() => heads().length === 2, "hidden");
        assert.deepEqual(heads(), [start[0], start[2]], "the others folded as they were");
        assert.strictEqual(tile("probable").dataset.excluded, "true");
        tile("probable").focus();
        tile("probable").dispatchEvent(new win.KeyboardEvent("keydown", { key: "Enter", altKey: true, bubbles: true, cancelable: true }));
        await until(() => heads().join() === start.join(), "let go with the keys");
        assert.strictEqual(win.document.activeElement, tile("probable"), "which stay on the tile");
    });

    it("a section's head is a band, not a row: over every column, its own ground, never the stripe or the selection's; the titles under its words; what it means at the right", async function () {
        await fresh("grants");
        const h = head("sure"), band = h.querySelector(".wv-sechead-band"), row = q(".wv-pp-gtable .windowed-list .row[data-wv-pp-grant]");
        const bg = (e) => win.getComputedStyle(e).backgroundColor, text = (e) => { const g = win.document.createRange(); g.selectNodeContents(e); return g.getBoundingClientRect(); };
        assert.closeTo(R(band).left, R(row).left, 0.6);
        assert.closeTo(R(band).right, R(row).right, 0.6, "through every column");
        const rows = qa(".wv-pp-gtable .windowed-list .row[data-wv-pp-grant]");
        for (const r of rows.slice(0, 2)) assert.notStrictEqual(bg(band), bg(r), "another ground than the rows'");
        assert.strictEqual(win.getComputedStyle(h.querySelector(".cell-text")).fontWeight, "600");
        assert.closeTo(text(row.querySelector(".cell.title .cell-text")).left, text(h.querySelector(".cell-text")).left, 1, "the titles start where its words do");
        assert.isBelow(text(h.querySelector(".wv-sechead-n")).left - text(h.querySelector(".cell-text")).right, 12, "the count close to them");
        const say = h.querySelector(".wv-sechead-say");
        assert.isAtMost(R(band).right - text(say).right, 12, "what it means at the right");
        assert.isAbove(plain(say.textContent).length, 10);
        assert.deepEqual([h.getAttribute("role"), h.getAttribute("aria-level"), h.getAttribute("aria-expanded")], ["row", "1", "true"]);
        assert.match(plain(h.textContent), /^Theirs ?6/, "a screen reader hears its count");
        // Room over the next one, none over the first.
        assert.closeTo(R(band).top, R(h).top, 0.6);
        assert.closeTo(R(head("probable").querySelector(".wv-sechead-band")).top - R(head("probable")).top, 6, 0.6);
        assert.closeTo(R(rows[0]).top, R(h).bottom, 0.6, "no row over another");
        // A click anywhere on it folds; it never takes the selection's fill.
        press(band);
        await until(() => heads()[0] === "[sure " + SURE + " closed]", () => "folded: " + heads());
        assert.isFalse(head("sure").classList.contains("selected"), "not a selected row");
        press(head("sure").querySelector(".wv-sechead-band"));
        await until(() => heads()[0] === "[sure " + SURE + "]", "open again");
        try {
            await widthTo(480);
            // Under a window's title bar the list is a row shorter, and draws the last section's head only once scrolled to.
            const body = q(".wv-pp-gtable .virtualized-table-body");
            await until(() => { body.scrollTop = body.scrollHeight; return head("papers"); }, "the last section's head");
            const b = head("papers").querySelector(".wv-sechead-band"), name = b.querySelector(".wv-sechead-name"), s = b.querySelector(".wv-sechead-say"), w = b.querySelector(".cell-text"), cs = win.getComputedStyle(b);
            assert.deepEqual(Array.from(b.children), [name, s], "fixture: its words, what it means");
            // What the two take side by side: each at its own width, whatever the font, and the gap the page's own rule keeps between them.
            const px = (p) => parseFloat(cs[p]) || 0, gap = px("columnGap"), sides = px("paddingLeft") + px("paddingRight") + px("borderLeftWidth") + px("borderRightWidth");
            for (const e of [name, s]) e.style.flex = "none";
            const need = R(name).width + gap + R(s).width;
            for (const e of [name, s]) e.style.flex = "";
            assert.isAbove(gap, 0, "fixture: a gap");
            const stands = (what) => {
                const B = R(b), N = R(name), S = R(s), room = B.width - sides, under = S.top >= B.bottom - 0.6, at = what + ": " + need.toFixed(2) + " px in " + room.toFixed(2);
                assert.strictEqual(under, need > room + 0.02, at + (under ? ", there was room for what it means" : ", no room: what it means goes first"));
                assert.isAtMost(w.scrollWidth, w.clientWidth + 1, at + ": its words whole");
                assert.isTrue(N.left >= B.left - 0.6 && N.right <= B.right + 0.6, at + ": they and the count in the band");
                if (under) return;
                assert.closeTo(S.top, N.top, 0.6, at + ": on one line");
                assert.isAtLeast(S.left - N.right, gap - 0.6, at + ": nothing over another");
                assert.isAtMost(s.scrollWidth, s.clientWidth + 1, at + ": what it means whole");
                assert.isAtMost(S.right, B.right + 0.6, at + ": and in the band");
            };
            stands("480 px");
            // Both sides of the limit, in any font: a pixel more than the two take, a pixel less.
            b.style.flex = "none";
            try { for (const more of [1, -1]) { b.style.width = need + sides + more + "px"; stands("the band " + (more > 0 ? "a pixel wider" : "a pixel narrower")); } }
            finally { b.style.flex = ""; b.style.width = ""; }
            await shot("narrow");
        }
        finally { await widthTo(0); }
    });

    it("the head stays at the top while its rows scroll, and folds from there; the keys stop on a head and fold it", async function () {
        await fresh("grants");
        press(head("papers").querySelector(".wv-sechead-band"));
        await until(() => lines().length === 3 + SURE + TOCHECK + PAPERS, "all open");
        const body = q(".wv-pp-gtable .virtualized-table-body"), pin = () => q(".wv-pp-gtable .virtualized-table-sticky-section-header .row");
        assert.isFalse(seen(pin()), "none at rest");
        body.scrollTop = body.scrollHeight;
        await until(() => seen(pin()) && pin().getAttribute("data-wv-pp-gtgroup") === "papers", "its section's");
        assert.closeTo(R(pin()).top, R(body).top, 1, "at the top");
        const rows = qa(".wv-pp-gtable .windowed-list .row"), last = rows.sort((a, b) => R(a).top - R(b).top).pop();
        assert.isAtMost(R(last).bottom, R(body).bottom + 0.6, "the last row whole at the end");
        await shot("pinned");
        press(pin().querySelector(".wv-sechead-band"));
        await until(() => heads()[2] === "[papers " + PAPERS + " closed]" && seen(head("papers")), "folded from the top, its head in view");
        const table = q(".wv-pp-gtable .virtualized-table"), key = (k) => table.dispatchEvent(new win.KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true }));
        table.focus();
        key("ArrowRight");
        await until(() => heads()[2] === "[papers " + PAPERS + "]", "Right opens it");
        key("ArrowLeft");
        await until(() => heads()[2] === "[papers " + PAPERS + " closed]", "Left closes it");
        assert.isTrue(head("papers").hasAttribute("data-wv-sec-at"), "marked as the one the keys are on");
        assert.isFalse(head("papers").classList.contains("selected"));
    });

    it("the tiles stand on Weavero's gray card, one for the sections, one for the years; chosen and left out have their own ground; light, dark and in forced colors; the two of Connections look the same", async function () {
        await fresh("grants");
        // Weavero's own class for the dark theme follows the setting a moment later (reader.ts, the main window's root).
        const media = (m) => win.matchMedia(m).matches, inDark = () => win.document.documentElement.classList.contains("wv-ui-dark"), cs = (k) => win.getComputedStyle(tile(k)), clear = (c) => /^(transparent|rgba\(.*, 0\))$/.test(c);
        press(tile("sure"));
        await until(() => tile("sure").dataset.selected, "chosen");
        mouse(tile("probable"), "click", { altKey: true });
        await until(() => tile("probable").dataset.excluded, "left out");
        try {
            for (const dark of [0, 1]) {
                Services.prefs.setIntPref(DARK, dark);
                await until(() => media("(prefers-color-scheme: dark)") === !!dark && inDark() === !!dark, "the theme " + dark);
                const what = (dark ? "dark" : "light") + ": ", rest = cs("papers");
                assert.isTrue(clear(rest.backgroundColor), what + "at rest no ground of its own");
                for (const k of ["papers", "now"]) assert.isFalse(clear(win.getComputedStyle(tile(k).parentNode).backgroundColor), what + "its card's, " + k);
                assert.notStrictEqual(cs("sure").backgroundColor, rest.backgroundColor, what + "chosen");
                assert.notStrictEqual(cs("probable").backgroundImage, "none", what + "left out: crossed out");
            }
            await wvT.forcedTiles(win, { rest: () => tile("papers"), on: () => tile("sure"), out: () => tile("probable"), shot: () => shot("tiles-forced") });
        }
        finally { Services.prefs.clearUserPref(DARK); wv._wvPpGtSet(win, ID, { part: { inc: [], exc: [] } }); }
        await shot("tiles-rest");
        press(tile("sure"));
        mouse(tile("probable"), "click", { altKey: true });
        await until(() => tile("probable").dataset.excluded && tile("sure").dataset.selected, "both again");
        await shot("tiles-chosen");
        assert.strictEqual(tile("sure").parentNode, tile("papers").parentNode, "the sections: one card");
        assert.notStrictEqual(tile("now").parentNode, tile("papers").parentNode, "the years: another");
        // The same look, value by value, chosen and not.
        const PROPS = ["backgroundColor", "borderTopColor", "borderTopWidth", "borderTopLeftRadius", "paddingInlineStart", "paddingTop", "columnGap", "fontSize", "color"];
        const look = (e) => PROPS.map((p) => p + " " + win.getComputedStyle(e)[p]), of = (on, off) => ({ on: look(on), off: look(off), card: look(off.parentNode), high: Math.round(R(off.parentNode).height) });
        // Both in the light theme, and in it for good: the one before was dark, and a theme changes a moment after its setting.
        const light = async () => { Services.prefs.setIntPref(DARK, 0); await until(() => !media("(prefers-color-scheme: dark)") && !inDark() && !media("(forced-colors: active)"), "the light theme"); };
        await light();
        const grants = of(tile("sure"), tile("papers"));
        wv._wvPpGtSet(win, ID, { part: { inc: [], exc: [] } });
        await show("map");
        const two = (k) => q(".wv-pm-tile[data-kind='" + k + "']");
        await until(() => two("kept") && seen(two("kept")) && R(two("kept")).height > 0, "the two tiles");
        await shot("tiles-map-rest");
        try {
            press(two("kept"));
            await until(() => two("kept").dataset.selected === "true", "chosen on the map");
            await light();
            assert.deepEqual(of(two("kept"), two("ring")), grants, "Connections' two as the Grants'");
            await shot("tiles-map-chosen");
        }
        finally {
            Services.prefs.clearUserPref(DARK);
            // Left chosen, the next try's press would let it go.
            if (two("kept") && two("kept").dataset.selected) press(two("kept"));
        }
        await until(() => !two("kept").dataset.selected, "let go");
    });

    it("another researcher with a long list, then back: the search, the tiles and the funnel act on the one shown, also while the page changes", async function () {
        const two = "p-tol-2", db = wv._wvPeopleDB, rec = lib.wvPpNewRecord(two, "Quillfeather", "Osric"), v = () => wv._wvPeopleViewOf(win);
        rec.followed = true; rec.check = false;
        rec.lines = JSON.parse(JSON.stringify([...Array.from({ length: 5 }, (_x, i) => grant(i, "Kelp in slow water", { lead: true }, "2012–2015")), ...Array.from({ length: 8 }, (_x, i) => grant(i, "Moss on warm stones", {}, "2010–2013"))]));
        db.people.push(rec);
        await wv._wvPeopleCacheWrite(two, { v: 1, date: "2026-12-22T07:00:00.000Z", raw: {}, worksCount: 900, grants: GRANTS.slice(0, 30).map((g) => ({ ...g, id: g.id + "b" })),
            works: Array.from({ length: 900 }, (_x, i) => ({ id: "W99170" + i, doi: "10.5555/wv-tol2-" + i, title: "WV-TEST tol second " + (i + 1), year: 2024 - i % 30, venue: "Annals of Small Drops", authors: ["Osric Quillfeather"], nAuthors: 1, type: "journalArticle", volume: "", issue: "", pages: "", cited: i })) });
        const search = (words) => { const f = q("[data-wv-pp-gsearch]"); f.value = words; f.dispatchEvent(new win.Event("command", { bubbles: true })); };
        const shown = () => { const m = q(".wv-pp-main[data-wv-pp-record]"); return m ? m.getAttribute("data-wv-pp-record") : ""; };
        // To `id`: at once, and in each frame until its page is whole, a press on what is in sight counts for the researcher in sight.
        let during = 0;
        const go = async (id) => {
            wv._wvPeopleTabOpen(win, { personID: id });
            for (let i = 0; i < 40; i++) {
                const t = tile("probable"), who = shown();
                if (t && seen(t)) {
                    if (who !== id) during++;
                    press(t);
                    const g = v().grants;
                    assert.strictEqual(g.rec, who, "a tile pressed on the way, frame " + i);
                    assert.isTrue(g.part.inc.includes("probable") || g.part.inc.length === 0);
                    wv._wvPpGtSet(win, who, { part: { inc: [], exc: [] } });
                }
                await new Promise((r) => win.requestAnimationFrame(r));
            }
            await until(() => shown() === id, "the page of " + id);
            await show("grants");
            await until(() => head("sure"), "its rows");
        };
        const acts = async (id, sure, check, word, found) => {
            const start = heads().map((h) => h.replace(" closed", ""));
            assert.deepEqual(start.slice(0, 2), ["[sure " + sure + "]", "[probable " + check + "]"], id + ": its own grants");
            assert.lengthOf(qa(".wv-pp-bpane .wv-pp-ptool[data-wv-pp-toolsof='grants']"), 1);
            assert.strictEqual(q("[data-wv-pp-gsearch]").value, "", id + ": no word of the one before");
            search(word);
            await until(() => heads().join() === found, () => id + ", searched: " + heads());
            assert.deepEqual([v().grants.rec, v().grants.q], [id, word]);
            search("");
            await until(() => heads().length === start.length, id + ": all again");
            press(tile("probable"));
            await until(() => heads().join() === "[probable " + check + "]", () => id + ", a tile: " + heads());
            q("[data-wv-pp-gfunnel]").click();
            const pop = await wvT.waitFor(() => win.document.getElementById("wv-pp-gfilter-popup"), 4000, 40), opt = pop.querySelector("[data-wv-pp-gfpart='probable']");
            assert.strictEqual(pop._wvRec, id);
            assert.include(plain(opt.textContent), String(check), id + ": its number in the funnel");
            mouse(opt, "click");
            await until(() => heads().length === start.length, id + ": let go in the funnel");
            assert.strictEqual(v().grants.rec, id);
            wv._wvPpGtFunnelClose(win);
        };
        try {
            await fresh("grants");
            search("films");
            await until(() => heads().length === 1, "words searched for the first one");
            await go(two);
            await acts(two, 5, 8, "kelp", "[sure 5]");
            search("moss");
            await until(() => heads().join() === "[probable 8]", "words searched for the second one");
            await go(ID);
            await acts(ID, SURE, TOCHECK, "roofs", "[probable " + TOCHECK + "]");
            (globalThis.debug || Zotero.debug)("[wv-test] tools pressed while the one before was still in sight: " + during);
        }
        finally { const i = db.people.indexOf(rec); if (i >= 0) db.people.splice(i, 1); }
    });

    it("another page and back, another tab and back: one set of tools each time, the words searched kept", async function () {
        await fresh("grants");
        const f = q("[data-wv-pp-gsearch]");
        f.value = "films";
        f.dispatchEvent(new win.Event("command", { bubbles: true }));
        await until(() => heads().join() === "[papers " + GRANTS.filter((g) => g.name).length + "]", () => "found: " + heads());
        await show("works");
        await show("tree");
        await show("grants");
        wv._wvPeopleTabRender(win);
        await until(() => tools("grants") && seen(head("papers")), "drawn again");
        await until(() => tools("works"), "the publications' too, once their list is read");
        for (const t of ["works", "grants"]) assert.lengthOf(qa(".wv-pp-bpane .wv-pp-ptool[data-wv-pp-toolsof='" + t + "']"), 1, t);
        assert.strictEqual(q("[data-wv-pp-gsearch]").value, "films");
        q("[data-wv-pp-gsearch]").value = "";
        q("[data-wv-pp-gsearch]").dispatchEvent(new win.Event("command", { bubbles: true }));
        await until(() => heads().length === 3, "all again");
    });
});
