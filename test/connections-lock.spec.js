/* global describe, it, before, after, assert, Zotero, Services, PathUtils, IOUtils, wvT */

// The section Connections LOCKED in the item pane: its lists fill its height (src/modules/connections-fill.ts; MJT 2026-12-27 14:14,
// "Adjust so that it takes the full height when locked": 698 px of room, 528 used).
//
// The fixture, all invented: P has a PDF that prints 25 references, titles of one line and of three, and 30 citing papers on
// OpenAlex (a stub, wv._wvPeopleGet); Q has 5 references and no other; S cites two papers of the library, which print 25 each: they are
// suggested beside it.
//
// With WV_TEST_OUT: pictures in <WV_TEST_OUT>/section-lock/<state>-<light|dark>-z<major>.png, looked at at each change.

describe("Weavero — the locked section Connections fills its height", function () {
    this.timeout(180000);
    const PREF = "weavero.itemPaneConnections", CONN = "weavero-connections", HEIGHTS = "weavero.paneLock.heights", made = [], saved = [], calls = [];
    let wv, win, zp, P, Q, S, att, paneWas = true, width = [null, ""], size = [0, 0];

    const line = (a, y, t, j) => [a + ", J. & Second, K. " + y + " " + t + ".", j + "."];
    function fixturePDF(title, entries) {
        const esc = (s) => s.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
        const put = (x, y, size, text) => "BT /F1 " + size + " Tf " + x + " " + y + " Td (" + esc(text) + ") Tj ET\n";
        let p1 = put(72, 740, 14, title), y = 700;
        for (const t of ["We study drops and films, as others did before us.", "The experiments follow the methods of earlier work.", "Our results agree with the literature cited below."]) { p1 += put(72, y, 10, t); y -= 14; }
        let p2 = put(72, 740, 12, "References");
        y = 715;
        entries.forEach(([a, c], i) => { p2 += put(72, y, 8, "[" + (i + 1) + "]") + put(90, y, 8, a); y -= 10; p2 += put(90, y, 8, c); y -= 14; });
        const page = (n) => "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 792 792] /Resources << /Font << /F1 5 0 R >> >> /Contents " + n + " 0 R >>";
        const objs = ["<< /Type /Catalog /Pages 2 0 R >>", "<< /Type /Pages /Kids [3 0 R 4 0 R] /Count 2 >>", page(6), page(7),
            "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>",
            "<< /Length " + p1.length + " >>\nstream\n" + p1 + "endstream", "<< /Length " + p2.length + " >>\nstream\n" + p2 + "endstream"];
        let body = "%PDF-1.4\n";
        const offs = [];
        objs.forEach((o, i) => { offs.push(body.length); body += (i + 1) + " 0 obj\n" + o + "\nendobj\n"; });
        const xref = body.length;
        return body + "xref\n0 " + (objs.length + 1) + "\n0000000000 65535 f \n" + offs.map((o) => String(o).padStart(10, "0") + " 00000 n \n").join("")
            + "trailer\n<< /Size " + (objs.length + 1) + " /Root 1 0 R >>\nstartxref\n" + xref + "\n%%EOF\n";
    }
    async function article([name, year, title], doi) {
        const it = new Zotero.Item("journalArticle");
        it.libraryID = Zotero.Libraries.userLibraryID;
        it.setField("title", title);
        it.setField("date", String(year));
        if (doi) it.setField("DOI", doi);
        it.setCreators([{ creatorType: "author", lastName: name, firstName: "J." }]);
        await it.saveTx({ skipSelect: true });
        made.push(it);
        return it;
    }
    async function pdfOf(item, entries) {
        const path = PathUtils.join(PathUtils.tempDir, "wv-lock-" + item.id + "-" + Date.now() + ".pdf");
        await IOUtils.writeUTF8(path, fixturePDF(item.getField("title"), entries));
        const a = await Zotero.Attachments.importFromFile({ file: Zotero.File.pathToFile(path), parentItemID: item.id });
        await IOUtils.remove(path);
        await Zotero.Fulltext.indexItems([a.id], { complete: true });
        made.push(a);
        return a;
    }

    const until = (f, what, ms = 20000) => wvT.waitFor(() => { try { return f() || null; } catch (e) { return null; } }, ms, 50).then((r) => { assert.isOk(r, what); return r; });
    /** The item pane looked at: the library's, or another one. */
    let pane = null;
    const det = () => pane || zp.itemPane.querySelector("item-details");
    const sec = () => Array.from(det().querySelectorAll("item-pane-custom-section")).find((s) => String(s.dataset.pane).endsWith("-" + CONN));
    const body = () => sec().querySelector("collapsible-section > :not(.head)"), host = () => sec().querySelector(".wv-conn");
    const kind = (k) => sec().querySelector('.wv-conn-kind[data-kind="' + k + '"]'), rows = (k) => Array.from(kind(k).querySelectorAll(".wv-refs-sec-row, .wv-bl-row, .wv-cs-row"));
    const all = (k) => { const a = kind(k).querySelector(".wv-conn-all"); return a && !a.hidden ? a : null; };
    const text = (el) => (el ? String(el.textContent).replace(/[\u2066-\u2069]/g, "").trim() : null);
    const press = (el) => el.dispatchEvent(new el.ownerDocument.defaultView.MouseEvent("click", { bubbles: true, cancelable: true, button: 0 }));
    const box = (el) => el.getBoundingClientRect(), high = (k) => rows(k).reduce((n, r) => n + box(r).height, 0);
    const counts = () => ["references", "citing"].map((k) => (kind(k) ? rows(k).length : "-")).join("/");
    const lit = async (v) => { Zotero.Prefs.set(PREF + ".shown", v); wv._wvConnSecRefresh(); await wvT.sleep(100); };   // fixed-wait: drawn in the next task.
    const lock = async (h, where = "", view = "library") => {
        Zotero.Prefs.set(HEIGHTS, JSON.stringify({ [CONN]: h }));
        wv._wvPaneLockSetPref(view, h ? [where + CONN] : []);
        wv._wvPaneLockApplyAll();
        await wvT.sleep(200);   // fixed-wait: the new height is heard of in the next frame.
    };
    const said = () => counts() + ", room " + body().clientHeight + ", used " + Math.round(box(host().lastElementChild).bottom - box(body()).top);
    /** The lists take the whole height: what is left under them is less than a row of any that has more; none is cut. */
    const full = (what, least) => {
        const b = body(), end = box(b).bottom - (parseFloat(b.ownerDocument.defaultView.getComputedStyle(b).paddingBottom) || 0), left = end - box(host().lastElementChild).bottom, more = ["references", "citing", "suggested"].filter((k) => kind(k) && rows(k).length && all(k));
        what += " (" + said() + ")";
        if (box(sec()).height < 150) assert.fail(what + ": the section has no height: " + box(sec()).height);
        assert.isAtLeast(left, -0.5, what + ": nothing under the edge");
        assert.isAtMost(b.scrollHeight, b.clientHeight, what + ": nothing to scroll");
        assert.isAbove(more.length, 0, what + ": there are more");
        const tallest = Math.max(...more.flatMap((k) => rows(k).map((r) => box(r).height)));
        assert.isBelow(left, tallest + 2, what + ": no room for a row more");
        for (const k of more) assert.isAtLeast(rows(k).length, least, what + ": " + k + " has its usual rows");
        if (more.length === 2) assert.isAtMost(Math.abs(high(more[0]) - high(more[1])), 2 * tallest, what + ": shared");
        return left;
    };
    async function shot(state) {
        const out = Services.env.get("WV_TEST_OUT");
        if (!out) return;
        const dir = PathUtils.join(out, "section-lock"), w = det().ownerDocument.defaultView;
        await IOUtils.makeDirectory(dir, { createAncestors: true });
        for (const dark of [0, 1]) {
            Services.prefs.setIntPref("ui.systemUsesDarkTheme", dark);
            await wvT.sleep(500);   // fixed-wait: the theme settles before the picture.
            const r = box(det()), bmp = await w.browsingContext.currentWindowGlobal.drawSnapshot(new w.DOMRect(r.left, r.top, r.width, r.height), 2, "white");
            const c = w.document.createElementNS("http://www.w3.org/1999/xhtml", "canvas");
            c.width = bmp.width; c.height = bmp.height;
            c.getContext("2d").drawImage(bmp, 0, 0);
            const blob = await new Promise((res) => c.toBlob(res, "image/png"));
            await IOUtils.write(PathUtils.join(dir, state + "-" + (dark ? "dark" : "light") + "-z" + String(Services.appinfo.version).split(".")[0] + ".png"), new Uint8Array(await blob.arrayBuffer()));
        }
        Services.prefs.clearUserPref("ui.systemUsesDarkTheme");
        await wvT.sleep(200);   // fixed-wait: the theme back.
    }

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        for (const m of ["_wvConnSecBuild", "_wvPaneLockApplyAll", "_wvPeopleGet", "_wvCbPass", "_wvCbKeptForget"]) wvT.method(m);
        win = Zotero.getMainWindow();
        zp = win.ZoteroPane;
        paneWas = !!win.ZoteroContextPane.collapsed;
        // The runner's window is 600 px high: a section of 733 px has no place in it. GitHub's Mac has a screen of 768 px.
        if (Zotero.isMac && win.screen.availHeight < 1250) this.skip();   // platform: allowlisted, test/000-helpers.spec.js
        size = [win.outerWidth, win.outerHeight];
        win.resizeTo(1200, 1300);
        await until(() => win.innerHeight > 1200, "a high window");
        for (const p of [PREF, PREF + ".folded", PREF + ".shown", PREF + ".locked", "weavero.citedByOnlineAuto", "weavero.suggestedTab", "weavero.paneLock.library", "weavero.paneLock.reader", HEIGHTS]) saved.push([p, Zotero.Prefs.get(p)]);
        Zotero.Prefs.set("weavero.citedByOnlineAuto", true);
        Zotero.Prefs.set("weavero.suggestedTab", false);
        Zotero.Prefs.set(PREF + ".locked", "taken");
        Zotero.Prefs.set(PREF + ".folded", "");
        Zotero.Prefs.set(PREF + ".shown", "");
        const names = "Abelwin Bortrik Cadmore Delquist Ebberly Fanshore Gildwick Tamsin Ilverson Jespwick Kelmarsh Lorrimar Medwyck Norquill Osterby Pellwood Quarmby Brisketh Selborne Thornbye Ulverby Velmarsh Wadworth Yarmouth Zanderby".split(" ");
        P = await article(["Marrowby", 2021, "A long survey of splashes"], "10.5555/wv-lock-0");
        att = await pdfOf(P, names.map((n, i) => line(n, 1980 + i, i % 3 ? "Notes on splashes of kind " + n.toLowerCase() : "Notes on the splashes and the many bubbles of kind " + n.toLowerCase() + " under drops", "J. Test Mech. " + (100 + i) + ", 1-" + (2 + i))));
        Q = await article(["Nobodin", 2020, "A short paper with five references"]);
        await pdfOf(Q, names.slice(0, 5).map((n, i) => line(n, 1980 + i, "Notes on splashes of kind " + n.toLowerCase(), "J. Test Mech. 9, 1-9")));
        /** @type {any[]} */
        const two = [["Tamworthy", 2007, "Rim growth of a droplet hitting a frozen pond"], ["Brisbury", 2003, "Splash thresholds on rough and porous walls"]];
        for (const [n, a] of two.entries()) await pdfOf(await article(a), names.map((x, i) => line(x + (n ? "berg" : "son"), 1981 + i, (n ? "Films of oil that " : "Jets of brine that ") + x.toLowerCase() + " measured in " + (i + 2) + " cells", "J. Test Mech. " + (200 + 50 * n + i) + ", 1-9")));
        S = await article(["Wendling", 2022, "Two papers and what they lead to"]);
        await pdfOf(S, two.map((a) => line(a[0], a[1], a[2], "J. Test Mech. 310, 11-40")));
        await wv._wvRefsIndexEnsure();
        await wv._wvRefsFlush();
        await wvT.waitFor(() => !wv._wvCbRunning, 120000, 50);
        await wv._wvCbPass("spec");
        await wvT.waitFor(() => !wv._wvCbRunning, 120000, 50);
        await wv._wvCbKeptForget();
        wv._wvOaHold = null;
        const list = Array.from({ length: 30 }, (_x, i) => ({ id: "https://openalex.org/W7910" + (100 + i), doi: "https://doi.org/10.5555/wv-lock-on-" + i, display_name: (i % 4 ? "Later drops, number " : "A much longer title of a later paper on the drops, the films and the bubbles that they leave, number ") + i, publication_year: 2024,
            primary_location: { source: { display_name: "Test Journal of Drops" } }, authorships: [{ author: { display_name: "Vera Wexcombe" + String.fromCharCode(97 + (i % 26)) } }] }));
        wv._wvPeopleGet = async (url) => {
            calls.push(url);
            const u = decodeURIComponent(url);
            if (/doi:.*wv-lock-0/.test(u)) return { id: "https://openalex.org/W7809", doi: "https://doi.org/10.5555/wv-lock-0", cited_by_count: 30 };
            return { meta: { count: /cites:/.test(u) ? 30 : 0, next_cursor: null }, results: /cites:/.test(u) ? list : [] };
        };
        if (zp.itemPane.collapsed) zp.itemPane.collapsed = false;
        const p = win.document.getElementById("zotero-item-pane");
        width = [p.getAttribute("width"), p.style.width];
        p.setAttribute("width", "367");   // the lines have about 330 px, as in MJT's window
        p.style.width = "367px";
        Zotero.Prefs.set(PREF, "one");
        await zp.selectItem(P.id);
        // OpenAlex is asked once the line of the citing papers is in view.
        await until(() => { if (rows("citing").length !== 3) kind("citing").scrollIntoView({ block: "center" }); return rows("references").length === 3 && rows("citing").length === 3; }, "both lists, three rows each", 60000)
            .catch((e) => { throw new Error(e.message + ": " + (sec() && host() ? counts() + ", " + text(host()).slice(0, 300) : "no section")); });
    });

    after(async function () {
        pane = null;
        if (!size[0]) return;   // skipped: nothing was made
        delete wv._wvPeopleGet;
        wv._wvOaHold = null;
        await wv._wvCbKeptForget();
        for (const [p, v] of saved) { if (v === undefined) Zotero.Prefs.clear(p); else Zotero.Prefs.set(p, v); }
        wv._wvPaneLockApplyAll();
        const p = win.document.getElementById("zotero-item-pane");
        if (width[0] === null) p.removeAttribute("width"); else p.setAttribute("width", width[0]);
        p.style.width = width[1];
        win.ZoteroContextPane.collapsed = paneWas;
        win.document.getElementById("zotero-context-pane").setAttribute("collapsed", "true");
        win.resizeTo(size[0], size[1]);
        await wvT.erase(...made.slice().reverse());
    });

    it("not locked: three rows each; two lists lit, four each", async function () {
        assert.strictEqual(counts(), "3/3");
        await lit("references,citing");
        assert.strictEqual(counts(), "4/4");
    });

    it("locked at the bottom, two lists lit: both fill the section's height, sharing it; the last “Show All” near its edge", async function () {
        await lock(733);
        await shot("bottom-lit");
        full("733 px", 4);
        assert.isAbove(rows("references").length + rows("citing").length, 8, "more than before");
        assert.strictEqual(text(all("references")), "Show All 25");
        assert.strictEqual(text(all("citing")), "Show All 30");
        const n = rows("references").map((r) => r.getAttribute("data-wv-conn-row"));
        assert.strictEqual(new Set(n).size, n.length, "each once");
    });

    it("drawn and filled in one go: never seen with room left", async function () {
        const h = host();
        h.replaceChildren();
        wv._wvConnSecBuild(body(), P);
        full("right after it is drawn", 4);
    });

    it("it follows the divider: fewer rows, more rows, and the ones that stay are not drawn again; nobody is asked", async function () {
        const first = rows("citing")[0], asked = calls.length, most = counts();
        for (const h of [690, 800, 1000, 733]) { await lock(h); full(h + " px", 4); }
        assert.strictEqual(counts(), most, "as it was");
        await shot("bottom-lit-again");
        // By the hand, in steps.
        await lock(1000);
        const high1 = rows("citing").length;
        const p = sec(), r = box(p), x = r.left + r.width / 2, y = r.top + 2, to = (type, dy, buttons) => (type === "mousedown" ? p : win.document.documentElement).dispatchEvent(new win.MouseEvent(type, { bubbles: true, cancelable: true, button: 0, buttons, clientX: x, clientY: y + dy }));
        to("mousedown", 0, 1);
        for (let dy = 20; dy <= 260; dy += 20) { to("mousemove", dy, 1); await new Promise((res) => win.requestAnimationFrame(() => win.requestAnimationFrame(res))); full("dragged by " + dy, 4); }
        to("mouseup", 260, 0);
        await wvT.sleep(200);   // fixed-wait: the height is kept.
        full("let go", 4);
        assert.isBelow(rows("citing").length, high1, "fewer than at the start of the drag");
        assert.isTrue(rows("citing")[0] === first && first.isConnected, "the first row is the same element");
        assert.lengthOf(calls.slice(asked), 0, "nothing asked");
        await lock(733);
    });

    it("higher by a little each time, and lower then higher: the same rows, in the same order, as drawn anew at that height", async function () {
        const keys = () => ["references", "citing"].map((k) => rows(k).map((r) => r.getAttribute("data-wv-conn-row") || text(r)).join("\n")), seen = [];
        await lock(560);
        // Drawn anew: a list keeps the heights of the rows it once had, and the cases above had it at 1000 px. Only a row not yet measured shows the fault.
        host().replaceChildren();
        wv._wvConnSecBuild(body(), P);
        const first = rows("references")[0];
        for (let h = 560; h <= 740; h += 12) { await lock(h); seen.push(["grown to ", h, keys()]); }
        for (const h of [900, 520, 960, 620]) { await lock(h); seen.push(["then ", h, keys()]); }
        assert.isAbove(new Set(seen.map((x) => x[2].join())).size, 4, "the rows changed on the way");
        assert.isTrue(rows("references")[0] === first && first.isConnected, "one list all the way, not drawn anew");
        for (const [what, h, got] of seen) {
            await lock(h);
            host().replaceChildren();
            wv._wvConnSecBuild(body(), P);
            assert.deepEqual(got, keys(), what + h);
        }
        await lock(733);
    });

    it("made higher by the hand, on its divider: no row is left out", async function () {
        const keys = () => ["references", "citing"].map((k) => rows(k).map((r) => r.getAttribute("data-wv-conn-row") || text(r)).join("\n"));
        await lock(560);
        host().replaceChildren();   // as when the paper is selected: no row measured yet but its own
        wv._wvConnSecBuild(body(), P);
        const first = rows("references")[0], from = rows("references").length + rows("citing").length;
        const p = sec(), r = box(p), x = r.left + r.width / 2, y = r.top + 2, to = (type, dy, buttons) => (type === "mousedown" ? p : win.document.documentElement).dispatchEvent(new win.MouseEvent(type, { bubbles: true, cancelable: true, button: 0, buttons, clientX: x, clientY: y + dy }));
        to("mousedown", 0, 1);
        for (let dy = -12; dy >= -180; dy -= 12) { to("mousemove", dy, 1); await new Promise((res) => win.requestAnimationFrame(() => win.requestAnimationFrame(res))); }
        to("mouseup", -180, 0);
        await wvT.sleep(200);   // fixed-wait: the height is kept.
        const got = keys(), was = said();
        assert.isAbove(rows("references").length + rows("citing").length, from, "more rows than before: " + was);
        assert.isTrue(rows("references")[0] === first && first.isConnected, "one list all the way, not drawn anew");
        host().replaceChildren();
        wv._wvConnSecBuild(body(), P);
        assert.deepEqual(got, keys(), "as drawn anew at that height: " + was);
        await lock(733);
    });

    it("a height that has no room for the usual rows: those are there, and it scrolls", async function () {
        await lock(160);
        assert.strictEqual(counts(), "4/4");
        assert.isAbove(body().scrollHeight, body().clientHeight, "it scrolls");
        await shot("bottom-low");
        await lock(733);
        full("high again", 4);
    });

    it("a row that has the keyboard goes: the keyboard is on that list's “Show All”", async function () {
        await lock(1000);
        const last = rows("citing").pop(), el = last.matches("[tabindex]") ? last : last.querySelector("[tabindex]");
        el.focus();
        assert.isTrue(last.contains(win.document.activeElement), "on the last row");
        await lock(700);
        assert.isTrue(!last.isConnected, "that row went");
        assert.isTrue(win.document.activeElement === all("citing"), "not lost");
        await lock(733);
    });

    it("a list folded, or put away: the others take its place; none lit: all of them; a tile: what passes it", async function () {
        await lit("");
        full("none lit", 3);
        await shot("bottom-all");
        const was = rows("citing").length;
        Zotero.Prefs.set(PREF + ".folded", "references");
        wv._wvConnSecRefresh();
        await until(() => !rows("references").length, "folded");
        full("one folded", 3);
        assert.isAbove(rows("citing").length, was, "it has the other's");
        Zotero.Prefs.set(PREF + ".folded", "");
        await lit("overview,citing");
        full("the Overview and one list", 4);
        await lit("-overview");
        full("without the Overview", 3);
        await lit("references,citing");
        full("two lit again", 4);
        // Its whole list: as it is when it is not locked.
        press(all("references"));
        await until(() => rows("references").length === 25, "whole");
        assert.strictEqual(rows("citing").length, 4);
        press(kind("references").querySelector(".wv-conn-less"));
        await until(() => rows("references").length < 25, "a few again");
        full("after Show Less", 4);
    });

    it("another paper, with fewer rows than its share: all of them, and no “Show All”; back: full again", async function () {
        await lit("");
        await zp.selectItem(Q.id);
        await until(() => rows("references").length === 5, "all five");
        assert.isNull(all("references"));
        await shot("bottom-short");
        await zp.selectItem(P.id);
        await until(() => rows("references").length > 3, "the first again");
        full("back", 3);
    });

    it("locked at the top: the same; unlocked: the usual rows, at once", async function () {
        await lit("references,citing");
        await lock(733, "top:");
        full("at the top", 4);
        await shot("top-lit");
        await lock(0);
        await until(() => counts() === "4/4", "unlocked");
        await lock(733);
        await until(() => rows("references").length > 4, "locked again");
        full("locked again", 4);
        await lock(0);
        await lit("");
    });

    /** How often the section is built, and its lines and rows change, while `run` goes and until nothing has for a second. */
    const work = async (run) => {
        const own = Object.prototype.hasOwnProperty.call(wv, "_wvConnSecBuild"), was = wv._wvConnSecBuild, n = { builds: 0, rows: 0, by: /** @type {string[]} */ ([]) }, t0 = Date.now();
        wv._wvConnSecBuild = function (...a) { n.builds++; n.by.push((Date.now() - t0) + " ms: " + String(new Error().stack).split("\n").slice(1, 5).map((l) => l.replace(/@.*$/, "")).join(" < ")); return was.apply(this, a); };
        const mo = new win.MutationObserver((l) => { n.rows += l.reduce((k, m) => k + Array.from(m.addedNodes).filter((x) => x.nodeType === 1 && (x.matches(".wv-refs-sec-row, .wv-bl-row, .wv-cs-row") || x.classList.contains("wv-conn-kind"))).length, 0); });
        mo.observe(body(), { childList: true, subtree: true });
        try {
            await run();
            let last = "", since = Date.now();
            await until(() => { const s = JSON.stringify(n); if (s !== last) { last = s; since = Date.now(); } return Date.now() - since > 1000; }, "it settles", 30000);
        }
        finally { mo.disconnect(); if (own) wv._wvConnSecBuild = was; else delete wv._wvConnSecBuild; }
        return n;
    };

    it("Suggested, small, then high: its rows come too, their words read as there is room for them; it settles", async function () {
        Zotero.Prefs.set("weavero.suggestedTab", true);
        try {
            await lit("");
            await lock(420);
            await zp.selectItem(S.id);
            await until(() => rows("suggested").length >= 3 && all("suggested") && /^\d+ Suggested/.test(text(kind("suggested").querySelector(".wv-conn-count"))), "suggested, all counted", 60000)
                .catch((e) => { throw new Error(e.message + ": " + (host() ? text(host()).slice(0, 500) : "no section")); });
            await wvT.sleep(500);   // fixed-wait: more of them, if there is room.
            full("420 px", 3);
            const few = rows("suggested").length, of = Number(text(all("suggested")).replace(/\D/g, ""));
            assert.isAbove(of, 20, "more than there is room for");
            const n = await work(() => lock(900));
            Zotero.debug("[Weavero spec] Suggested higher: " + JSON.stringify(n));
            full("900 px: " + JSON.stringify(n), 3);
            assert.isAbove(rows("suggested").length, few, "more of them");
            assert.isAtMost(n.builds, 3, "not built over and over");
            await shot("bottom-suggested");
            const m = await work(async () => { for (const h of [885, 860, 870, 900]) await lock(h); });
            full("a little lower and back", 3);
            assert.isAtMost(m.builds, 1, "their words are there");
        }
        finally { Zotero.Prefs.set("weavero.suggestedTab", false); await lock(0); await zp.selectItem(P.id); await until(() => rows("citing").length === 3, "the first again"); }
    });

    // The usual height, 200 px, has no room for a row more: this shows that nothing is drawn over and over, not that the lists fill it
    // (green without the filling too, 2026-12-27). The filling is in the other cases.
    it("locked for the first time, with no height of its own kept: it settles at once, at the usual height", async function () {
        for (const [who, it] of [["many", P], ["few", Q]]) {
            await zp.selectItem(it.id);
            await until(() => rows("references").length >= 3, who);
            await work(async () => {});   // What comes after it: a late answer draws the section once more.
            Zotero.Prefs.clear(HEIGHTS);
            const n = await work(async () => { wv._wvPaneLockSetPref("library", [CONN]); wv._wvPaneLockApplyAll(); });
            const h = box(sec()).height, r = said();
            assert.isAtMost(n.builds, 2, who + ": " + JSON.stringify(n) + ", " + r);
            assert.isAtMost(n.rows, 20, who + ": " + JSON.stringify(n) + ", " + r);
            assert.approximately(h, 200, 1, who + ": the usual height, whatever is in it");
            const again = await work(async () => { wv._wvPaneLockApplyAll(); });
            assert.deepEqual([again.rows, box(sec()).height, said()], [0, h, r], who + ": as it was");
            await lock(0);
        }
        await zp.selectItem(P.id);
        await until(() => rows("citing").length === 3, "the first again");
    });

    it("a sort chosen while it is not locked, then locked, then not: the same order, the first of it", async function () {
        const was = Zotero.Prefs.get("weavero.listSort.connReferences"), keys = () => rows("references").map((r) => r.getAttribute("data-wv-conn-row")), who = () => rows("references").map((r) => text(r.querySelector(".wv-refs-sec-text")).match(/[A-Z][a-z]+/)[0]);
        try {
            await lit("references,citing");
            wv._wvLfSetSort("connReferences", "year:asc");
            wv._wvConnSecRefresh();
            await until(() => who()[0] === "Abelwin", "the oldest first").catch((e) => { throw new Error(e.message + ": " + who()); });
            const four = keys();
            assert.lengthOf(four, 4);
            await lock(733);
            full("locked", 4);
            assert.deepEqual(keys().slice(0, 4), four, "the same first ones");
            assert.deepEqual(who(), "Abelwin Bortrik Cadmore Delquist Ebberly Fanshore Gildwick Tamsin Ilverson Jespwick Kelmarsh Lorrimar Medwyck Norquill Osterby Pellwood Quarmby Brisketh Selborne Thornbye Ulverby Velmarsh Wadworth Yarmouth Zanderby".split(" ").slice(0, who().length), "the next of the same order");
            wv._wvLfSetSort("connReferences", "year:desc");
            wv._wvConnSecRefresh();
            await until(() => who()[0] === "Zanderby", "the newest first");
            full("sorted while locked", 4);
            const now = keys().slice(0, 4);
            await lock(0);
            await until(() => counts() === "4/4", "unlocked");
            assert.deepEqual(keys(), now, "its first four");
        }
        finally { wv._wvLfSetSort("connReferences", was || "paper"); await lock(0); await lit(""); }
    });

    it("the time of one drawing, locked at 733 px, two long lists: written down (section-lock/times-z<major>.json)", async function () {
        await lit("references,citing");
        await lock(733);
        const out = Services.env.get("WV_TEST_OUT"), took = {};
        for (const [what, h] of [["locked, 733 px", 733], ["locked, 1100 px", 1100], ["not locked", 0]]) {
            await lock(h);
            const ts = [];
            for (let i = 0; i < 25; i++) {
                await new Promise((res) => win.requestAnimationFrame(() => win.setTimeout(res, 0)));
                host().replaceChildren();
                body().getBoundingClientRect();
                const t = win.performance.now();
                wv._wvConnSecBuild(body(), P);
                host().getBoundingClientRect();
                ts.push(win.performance.now() - t);
            }
            const l = ts.slice(5).sort((a, b) => a - b);
            took[what] = { median: (l[9] + l[10]) / 2, least: l[0], most: l[19], rows: counts() };
        }
        Zotero.debug("[Weavero spec] one drawing: " + JSON.stringify(took));
        if (out) { await IOUtils.makeDirectory(PathUtils.join(out, "section-lock"), { createAncestors: true }); await IOUtils.writeUTF8(PathUtils.join(out, "section-lock", "times-z" + String(Services.appinfo.version).split(".")[0] + ".json"), JSON.stringify(took, null, 1)); }
        await lit("");
        assert.isBelow(took["locked, 733 px"].median, 500, JSON.stringify(took));
    });

    // The master, 2026-12-31: a new pane's first word on its size draws it at once; a locked section too, and once.
    it("a locked section's new pane, as wide as the last or not: drawn once, once more for another width, then no more", async function () {
        const got = [], loops = [], loop = (e) => { if (/ResizeObserver/.test(String(e.message))) loops.push(e.message); };
        await lit("references,citing");
        await lock(733);
        win.addEventListener("error", loop);
        try {
            for (const [known, w, times] of [[330, 330, 1], [330, 300, 1], [330, 200, 2], [200, 330, 2]]) {
                const h = host(), b = body(), name = known + " px known, " + w + " there";
                h.style.width = known + "px";
                await wvT.sleep(500);   // fixed-wait: the watch on its size.
                const n = await work(async () => {
                    wv._wvConnSecInit({ body: b, doc: win.document, setSectionButtonStatus: () => {} });
                    h.replaceChildren();
                    h.style.width = w + "px";
                    wv._wvConnSecBuild(b, P);
                });
                assert.strictEqual(n.builds, times, name + ": drawn");
                assert.match(counts(), /^\d+\/\d+$/, name + ": both lists");
                assert.deepEqual(loops, [], name + ": said by the window");
                got.push(known + ">" + w + ": " + n.builds + ", " + said());
            }
        }
        finally { win.removeEventListener("error", loop); host().style.width = ""; await lit(""); await lock(733); }
        this.test.title += " (" + got.join("; ") + ")";
    });

    it("beside a PDF, in a tab and in a window of its own: the same", async function () {
        await lit("references,citing");
        const reader = await wvT.openReaderTab(att.id);
        try {
            if (win.ZoteroContextPane.collapsed) win.ZoteroContextPane.collapsed = false;
            pane = await until(() => Array.from(win.document.querySelectorAll("item-details")).find((d) => d.tabID === reader.tabID || d.dataset.tabId === reader.tabID), "its pane");
            await lock(800, "", "reader");
            await until(() => rows("references").length > 4 && rows("citing").length > 4, "filled", 60000).catch((e) => { throw new Error(e.message + ": " + said()); });
            full("in a tab", 4);
        }
        finally { pane = null; reader.close(); await until(() => win.Zotero_Tabs.selectedType === "library", "back in the library"); }
        // On Zotero 11 a main window with the reader's tab, on Zotero 10 a window of its own kind.
        const theirs = () => /** @type {any[]} */ (Zotero.Reader._readers).find((r) => r.itemID === att.id && r._window && r._window !== win && !r._window.closed);
        await Zotero.Reader.open(att.id, null, { openInWindow: true, allowDuplicate: true });
        const own = await until(() => theirs() && theirs()._window, "a reader window", 60000);
        try {
            own.resizeTo(1200, 1300);
            pane = await until(() => {
                if (own.ZoteroContextPane && own.ZoteroContextPane.collapsed) own.ZoteroContextPane.collapsed = false;
                const id = theirs().tabID, d = own.document.getElementById("wv-reader-item-details") || Array.from(own.document.querySelectorAll("item-details")).find((x) => id && (x.tabID === id || x.dataset.tabId === id));
                return d && d.item && d.item.id === P.id && d;
            }, "its pane", 60000);
            await until(() => sec() && kind("citing"), "the section", 60000);
            await lock(800, "", "reader");
            await until(() => { if (!rows("citing").length) kind("citing").scrollIntoView({ block: "center" }); return rows("citing").length > 4; }, "filled", 60000).catch((e) => { throw new Error(e.message + ": " + said()); });
            await until(() => rows("references").length > 4 && rows("citing").length > 4, "its references", 60000).catch((e) => { throw new Error(e.message + ": " + said() + "; " + text(kind("references")).slice(0, 60)); });
            full("in a window", 4);
            // The look of the tiles is not from a sheet of the main window alone.
            const tile = body().querySelector('.wv-conn-show > .wv-scope-count[data-kind="references"]'), ic = tile.querySelector(".wv-conn-ic"), its = own.getComputedStyle(ic);
            assert.equal(text(tile), "25", "the tile's number");
            assert.deepEqual([box(ic).width, box(ic).height], [16, 16], "the tile's icon has its size");
            assert.match(its.backgroundImage, /url\(/, "the tile's icon");
            assert.equal(own.getComputedStyle(tile).borderTopWidth, "1px", "the tile's box");
            await shot("window");
        }
        finally { pane = null; own.close(); await lock(0, "", "reader"); await lit(""); }
    });
});
