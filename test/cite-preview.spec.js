/* global describe, it, before, after, afterEach, assert, Zotero, Components, PathUtils, IOUtils, Services */

// The picture of the place where the paper cites a reference (branch citeprev, MJT 2026-12-02,
// design B; src/modules/cite-preview.ts, geometry lib/cite-preview.ts and its unit tests):
// pointing at a page of "Cited on p. 775" (a reference's menu without a card), at a place of the
// column beside a reference's card (plan row AC), or at a place of the References section shows
// that part of the page beside the menu / the pane, the citation tinted.
//
// The PDF is written here, in Courier 10 (6 points a character), so that every box is known:
// page 1 one column of 78 characters (x 72-540, a line every 14 points from y 720), page 2 two
// columns of 36 (72-288 and 324-540). The entry's places are built on it by hand.
//
// What these cases hold: the dwell, one picture at a time, gone on leaving (a render under way
// too) and on Escape, the menu still open, its size and the focus untouched, the number and the
// menu never covered, the anchor's own tooltip set aside and given back, nothing from the
// library's stand-in or with the section off, the keyboard, the reader's theme.

describe("Weavero — the picture of the place a reference is cited at", function () {
    this.timeout(120000);
    const Cu = Components.utils;
    const made = [];
    let wv, win, reader, pv, appearance = null, ctxWas = null;
    let section = null;

    const COLS = 78, X0 = 72, Y0 = 720, STEP = 14, CW = 6;
    const words = "drop impact on a thin film of liquid spreads and splashes while air is trapped under it as bubbles ";
    const filler = (n, k) => { let s = ""; while (s.length < n + 60) s += words; return s.slice((k * 7) % 40, (k * 7) % 40 + n); };
    const putAt = (line, at, t) => line.slice(0, at) + t + line.slice(at + t.length);
    function fixturePDF() {
        const esc = s => s.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
        const line = (x, y, text) => "BT /F1 10 Tf " + x + " " + y + " Td (" + esc(text) + ") Tj ET\n";
        let p1 = "", p2 = "";
        for (let k = 0; k < 46; k++) {
            let t = filler(COLS, k);
            if (k === 20) t = putAt(t, 38, "[1]");
            if (k === 22) t = putAt(t, 10, "[1]");
            if (k === 40) t = putAt(t, 10, "[1]");
            p1 += line(X0, Y0 - STEP * k, t);
            p2 += line(X0, Y0 - STEP * k, filler(36, k));
            p2 += line(324, Y0 - STEP * k, k === 10 ? putAt(filler(36, k + 3), 12, "[1]") : filler(36, k + 3));
        }
        const page = (c) => "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 5 0 R >> >> /Contents " + c + " 0 R >>";
        const objs = [
            "<< /Type /Catalog /Pages 2 0 R >>",
            "<< /Type /Pages /Kids [3 0 R 4 0 R] /Count 2 >>",
            page(6), page(7),
            "<< /Type /Font /Subtype /Type1 /BaseFont /Courier /Encoding /WinAnsiEncoding >>",
            "<< /Length " + p1.length + " >>\nstream\n" + p1 + "endstream",
            "<< /Length " + p2.length + " >>\nstream\n" + p2 + "endstream",
        ];
        let body = "%PDF-1.4\n";
        const offs = [];
        objs.forEach((o, i) => { offs.push(body.length); body += (i + 1) + " 0 obj\n" + o + "\nendobj\n"; });
        const xref = body.length;
        let x = "xref\n0 " + (objs.length + 1) + "\n0000000000 65535 f \n";
        for (const o of offs) x += String(o).padStart(10, "0") + " 00000 n \n";
        return body + x + "trailer\n<< /Size " + (objs.length + 1) + " /Root 1 0 R >>\nstartxref\n" + xref + "\n%%EOF\n";
    }
    const cite = (page, k, at, x0 = X0) => ({
        page, label: String(page + 1), pre: "Before ", cite: "[1]", post: " after, line " + k + ".",
        rects: [[page, x0 + CW * at, Y0 - STEP * k - 2, x0 + CW * (at + 3), Y0 - STEP * k + 8]],
    });
    // [1]: lines 20, 22 and 40 of page 1, line 10 of page 2's right column.
    const entry = () => ({ text: "[1] Adams, J. 2016 Drop impact on a heated plate. J. Test Mech. 812, 101-120.", rects: [], label: "[1]",
        cites: [cite(0, 20, 38), cite(0, 22, 10), cite(0, 40, 10), cite(1, 10, 12, 324)] });

    const host = () => win.document.getElementById("wv-cite-preview");
    const shownPic = () => wvT.waitFor(() => { const h = host(); const i = h && h.querySelector("img"); return i && i.complete && i.naturalWidth ? h : null; }, 15000, 30);
    const gone = () => wvT.waitFor(() => !host(), 5000, 30);
    const boxOf = (el) => { const r = el.getBoundingClientRect(); return { x1: r.left, y1: r.top, x2: r.right, y2: r.bottom }; };
    const meet = (a, b) => a.x1 < b.x2 - 0.5 && a.x2 > b.x1 + 0.5 && a.y1 < b.y2 - 0.5 && a.y2 > b.y1 + 0.5;
    const inWindow = (b) => b.x1 >= 0 && b.y1 >= 0 && b.x2 <= win.innerWidth && b.y2 <= win.innerHeight;
    const say = (b) => JSON.stringify(Object.values(b).map(Math.round));
    // A pointer that enters also moves: the card arms on the first move, never on an enter alone (lib/hover.ts,
    // MJT 2026-12-07 "Only on a real mouse move").
    const mouse = (el, type) => {
        el.dispatchEvent(new win.MouseEvent(type, { bubbles: type !== "mouseenter" && type !== "mouseleave", view: win }));
        if (type === "mouseenter") el.dispatchEvent(new win.MouseEvent("mousemove", { bubbles: true, view: win }));
    };

    /** The References section with the entry, its places open, at the window's right. */
    function openSection(rd = reader, ent = entry()) {
        const doc = win.document;
        const body = doc.createElementNS("http://www.w3.org/1999/xhtml", "div");
        body.style.cssText = "position: fixed; right: 0; top: 120px; width: 320px; z-index: 10; background: Canvas;";
        doc.documentElement.appendChild(body);
        wv._wvRefsSecInit({ body, doc, refresh: () => {} });
        wv._wvRefsSecBuild(body, doc, rd, { rows: [{ i: 0, entry: ent, hit: null, shown: true }], have: 0, total: 1 });
        section = body;
        const tg = body.querySelector(".wv-refs-sec-cites");
        tg.dispatchEvent(new win.MouseEvent("click", { bubbles: true, cancelable: true, button: 0 }));
        return Array.from(body.querySelectorAll(".wv-refs-sec-place"));
    }
    function dropSection() {
        if (!section) return;
        try { wv._wvRefsSecDestroy({ body: section }); } catch (e) {}
        section.remove();
        section = null;
    }

    /** The menu of a reference in none of the libraries: the grey ring's card, its places in the
     *  card's column (MJT 2026-12-03, ring card; until then its last line, "Cited on pp. 1, 2").
     *  `places`: every entry of the column; `pages`: the first place on each page. */
    async function openMenu(rd = reader) {
        const anchor = win.document.createElementNS("http://www.w3.org/1999/xhtml", "div");
        win.document.documentElement.appendChild(anchor);
        wv._wvRefsWebMenu(rd, entry(), anchor, [win.mozInnerScreenX + 60, win.mozInnerScreenY + 160]);
        anchor.remove();
        const menu = await wvT.waitFor(() => { const m = win.document.getElementById("wv-refs-menu"); return m && m.state === "open" ? m : null; }, 5000, 50);
        assert.ok(menu, "the menu opened");
        const places = Array.from(menu.querySelectorAll("menugroup.wv-refs-cites-col > menuitem[data-wv-refs-act='cited-at']"));
        assert.deepEqual(places.map(p => p.getAttribute("label")), ["p. 1", "p. 1 (2)", "p. 1 (3)", "p. 2"], "its places");
        const pages = [places[0], places[3]];
        return { menu, pages, places };
    }
    /** The pointer on a menu's entry (Gecko takes a scripted mousemove, refs.ts refsGridKey);
     *  again until the menu highlights it. */
    async function pointAt(mi) {
        const ok = await wvT.waitFor(() => {
            if (mi.hasAttribute("_moz-menuactive")) return true;
            const r = mi.getBoundingClientRect();
            mi.dispatchEvent(new win.MouseEvent("mousemove", { bubbles: true, cancelable: true, view: win, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 }));
            return false;
        }, 5000, 60);
        assert.ok(ok, "the menu's highlight is on the entry");
    }
    /** A key as typed: trusted, through the window's own input path. */
    function press(key, code) {
        const tip = Components.classes["@mozilla.org/text-input-processor;1"].createInstance(Components.interfaces.nsITextInputProcessor);
        assert.ok(tip.beginInputTransactionForTests(win), "a key can be typed");
        const ev = new win.KeyboardEvent("", { key, code: key, keyCode: code });
        tip.keydown(ev);
        tip.keyup(ev);
    }
    async function closeMenu() {
        const m = win.document.getElementById("wv-refs-menu");
        if (m) { m.hidePopup(); await wvT.waitFor(() => !win.document.getElementById("wv-refs-menu"), 5000, 30); }
    }

    /** The picture's pixels. */
    async function pixels(src) {
        const im = new win.Image();
        im.src = src;
        await im.decode();
        const c = /** @type {any} */ (win.document.createElementNS("http://www.w3.org/1999/xhtml", "canvas"));
        c.width = im.naturalWidth;
        c.height = im.naturalHeight;
        const ctx = c.getContext("2d");
        ctx.drawImage(im, 0, 0);
        return { w: c.width, h: c.height, data: ctx.getImageData(0, 0, c.width, c.height).data };
    }
    // The jump mark on a white page (constants.ts WV_JUMP_MARK_*): #71ADFD at 40 % multiply =
    // rgb(198, 222, 254), computed 2026-12-04 (until then a light red, #f57b7b at 25 %).
    const isTint = (r, g, b) => b >= 240 && b - r >= 35 && g - r >= 10 && b - g >= 15 && r >= 170;
    /** The tinted boxes' extent, in points of the crop, between the parts `from` and `to` of its
     *  width. Runs of 4 tinted pixels and more: the coloured edges of the letters (subpixel text)
     *  can have the tint's colour, one or two pixels wide. */
    function tintIn(px, perPt, from, to) {
        let x1 = Infinity, x2 = -1, y1 = Infinity, y2 = -1;
        for (let y = 0; y < px.h; y++) {
            let run = 0;
            for (let x = Math.floor(from * px.w); x < to * px.w; x++) {
                const i = (y * px.w + x) * 4;
                run = isTint(px.data[i], px.data[i + 1], px.data[i + 2]) ? run + 1 : 0;
                if (run < 4) continue;
                if (x - 3 < x1) x1 = x - 3;
                if (x > x2) x2 = x;
                if (y < y1) y1 = y;
                if (y > y2) y2 = y;
            }
        }
        return x2 < 0 ? null : { x1: x1 / perPt, x2: (x2 + 1) / perPt, y1: y1 / perPt, y2: (y2 + 1) / perPt };
    }

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        for (const m of ["_wvCpEnter", "_wvCpLeave", "_wvCpShow", "_wvCpPicture", "_wvCpForget", "_wvCpDestroy", "_wvRefsSecBuild", "_wvRefsWebMenu"]) wvT.method(m);
        win = Zotero.getMainWindow();
        ctxWas = !!win.ZoteroContextPane.collapsed;
        win.ZoteroContextPane.collapsed = true;
        const path = PathUtils.join(PathUtils.tempDir, "wv-citeprev-" + Date.now() + ".pdf");
        await IOUtils.writeUTF8(path, fixturePDF());
        made.push(await Zotero.Attachments.importFromFile({ file: Zotero.File.pathToFile(path) }));
        try { await IOUtils.remove(path); } catch (e) {}
        reader = await wvT.openReaderTab(made[0].id);
        assert.ok(reader, "the fixture opened");
        const ir = Cu.waiveXrays(reader._internalReader);
        pv = await wvT.waitFor(() => {
            try { const v = ir._primaryView; return v && v._iframeWindow && v._iframeWindow.PDFViewerApplication.pdfViewer.pagesCount === 2 ? v : null; }
            catch (e) { return null; }
        }, 30000);
        assert.ok(pv, "the PDF view is up");
        // A white page whatever the runner's theme (preview-entry-highlight.spec.js does so).
        appearance = { forced: pv._forcedColorScheme, light: pv._lightTheme, dark: pv._darkTheme };
        pv.setLightTheme(null);
        pv.setColorScheme("light");
        await wvT.waitFor(() => !pv._iframeWindow.theme, 5000, 50);
    });

    afterEach(async function () {
        try { wv._wvCpLeave(); } catch (e) {}
        dropSection();
        await closeMenu();
    });

    after(async function () {
        try { if (appearance) { pv.setLightTheme(appearance.light || null); pv.setDarkTheme(appearance.dark || null); pv.setColorScheme(appearance.forced || null); } } catch (e) {}
        try { wvT.closeReaderTab(reader); } catch (e) {}
        try { win.Zotero_Tabs.select("zotero-pane"); } catch (e) {}
        try { if (ctxWas !== null) win.ZoteroContextPane.collapsed = ctxWas; } catch (e) {}
        await wvT.sleep(300);   // fixed-wait: the reader tab's teardown settles before its item is erased (refs-cites.spec.js waits so too)
        await wvT.erase(...made);
    });

    it("a place of the section: after the dwell, its picture at the pane's left, its tooltip set aside; leaving takes it away", async function () {
        const pls = openSection();
        assert.equal(pls.length, 4, "four places");
        const title = pls[0].getAttribute("title");
        assert.ok(title, "a tooltip of its own");
        const t0 = Date.now();
        mouse(pls[0], "mouseenter");
        assert.isFalse(pls[0].hasAttribute("title"), "its tooltip set aside: never both");
        assert.isNull(host(), "nothing before the dwell");
        const h = await shownPic();
        assert.ok(h, "the picture");
        assert.isAtLeast(Date.now() - t0, 450, "the house dwell, 500 ms");
        const b = boxOf(h);
        assert.isTrue(inWindow(b), "inside the window: " + say(b));
        assert.isFalse(meet(b, boxOf(pls[0])), "never over its place: " + say(b) + " / " + say(boxOf(pls[0])));
        assert.isFalse(meet(b, boxOf(section)), "never over the list");
        assert.equal(h.getAttribute("data-wv-side"), "left");
        const cs = win.getComputedStyle(h);
        assert.equal(cs.pointerEvents, "none", "takes no press");
        assert.equal(cs.position, "fixed");
        assert.equal(cs.borderTopLeftRadius, "6px", "Zotero's popup frame");
        assert.notEqual(cs.boxShadow, "none");
        assert.equal(h.querySelector("img").alt, "Before [1] after, line 20.", "its words for a screen reader");
        assert.equal(pls[0].getAttribute("aria-describedby"), "wv-cite-preview", "the place described by its picture while it shows");
        mouse(pls[0], "mouseleave");
        assert.isNull(host(), "gone on leaving");
        assert.equal(pls[0].getAttribute("title"), title, "the tooltip given back");
        assert.isFalse(pls[0].hasAttribute("aria-describedby"), "nothing described once it is gone");
    });

    it("the anchor's own tooltip set aside by the attribute it carries; a place without a box on its page keeps it, no picture", async function () {
        const doc = win.document;
        const el = doc.createElementNS("http://www.w3.org/1999/xhtml", "div");
        doc.documentElement.appendChild(el);
        try {
            // A menu's entry that carries a `title` (not a `tooltiptext`): set aside as well.
            const menu = { state: "open", getBoundingClientRect: () => el.getBoundingClientRect() };
            el.setAttribute("title", "a sentence");
            wv._wvCpEnter(el, reader, entry().cites, 0, menu);
            assert.isFalse(el.hasAttribute("title"), "set aside, menu or not");
            wv._wvCpLeave(el);
            assert.equal(el.getAttribute("title"), "a sentence", "given back");
            // No box on the place's page: nothing pointed at, the tooltip stays.
            const lost = Object.assign(entry().cites[0], { rects: [[1, 72, 500, 90, 510]] });
            wv._wvCpEnter(el, reader, [lost], 0, null);
            assert.isTrue(el.hasAttribute("title"), "the tooltip stays");
            await wvT.sleep(800);   // fixed-wait: a picture that must not come, past the dwell
            assert.isNull(host(), "no picture");
        }
        finally { wv._wvCpLeave(); el.remove(); }
    });

    it("a stored box off along its line (plan row AD): the tint and the reader's mark on the printed citation", async function () {
        // The place on line 20 stored 8.7 points left of its "[1]", as Zotero's structure data
        // stored "Josserand & Thoroddsen 2016" in Josserand 2016 p. 775.
        const ent = entry();
        const c0 = ent.cites[0];
        c0.rects = c0.rects.map((r) => [r[0], r[1] - 8.7, r[2], r[3] - 8.7, r[4]]);
        const pls = openSection(reader, ent);
        mouse(pls[0], "mouseenter");
        const h = await shownPic();
        assert.ok(h, "the picture");
        const px = await pixels(h.querySelector("img").src);
        const first = tintIn(px, px.w / 484, 0.4, 1);
        assert.ok(first, "tinted");
        assert.approximately(first.x1, 300 - 64, 3, "on its first character, not 8.7 points left: " + JSON.stringify(first));
        mouse(pls[0], "mouseleave");
        // The reader's mark of the place, drawn where its characters are.
        assert.ok(wv._wvRefsShowEntry(reader, { text: c0.cite, rects: c0.rects, cite: true }), "shown");
        const idoc = pv._iframeWindow.document;
        const box = await wvT.waitFor(() => idoc.querySelector(".wv-refs-entryhl-box"), 5000, 30);
        assert.ok(box, "marked");
        const left = Number(/calc\(([-\d.e]+)px/.exec(box.style.left)[1]);
        const width = Number(/calc\(([-\d.e]+)px/.exec(box.style.width)[1]);
        assert.approximately(left, 300, 1, "from its first character");
        assert.approximately(left + width, 318, 1, "to its last");
        // An entry of the list (no `cite`) keeps its stored boxes.
        assert.ok(wv._wvRefsShowEntry(reader, { text: "x", rects: c0.rects }), "shown");
        const box2 = await wvT.waitFor(() => idoc.querySelector(".wv-refs-entryhl-box"), 5000, 30);
        assert.approximately(Number(/calc\(([-\d.e]+)px/.exec(box2.style.left)[1]), 300 - 8.7, 0.5, "the stored box");
        wv._wvRefsEntryMarkClear(idoc);
    });

    it("the picture: the whole column's width, 4 lines above and below, the citation tinted, the entry's next one on the page too, the far one out", async function () {
        const pls = openSection();
        mouse(pls[0], "mouseenter");
        const h = await shownPic();
        assert.ok(h, "the picture");
        const img = h.querySelector("img");
        const px = await pixels(img.src);
        // The crop: x 64-548 (the column's 72-540 and 8 points of white each side).
        const perPt = px.w / 484;
        const tall = px.h / perPt;
        // Nine lines of 14: 8 steps of 14, a line's height, and the white above and below.
        assert.isAbove(tall, 8 * 14 + 6, "nine lines: " + tall);
        assert.isBelow(tall, 10 * 14, "no tenth line: " + tall);
        const first = tintIn(px, perPt, 0.4, 1), next = tintIn(px, perPt, 0, 0.4);
        assert.ok(first, "the citation tinted");
        assert.approximately(first.x1, 300 - 64, 3, "from its first character: " + JSON.stringify(first));
        assert.approximately(first.x2, 318 - 64, 3, "to its last");
        assert.isBelow(first.y2 - first.y1, 15, "its line alone");
        assert.approximately((first.y1 + first.y2) / 2, tall / 2, 8, "in the middle");
        assert.ok(next, "[1] two lines below tinted too");
        assert.approximately(next.x1, 72 + 60 - 64, 3, JSON.stringify(next));
        assert.isBelow(next.y2 - next.y1, 15, "once: not the one 20 lines below");
        assert.approximately((next.y1 + next.y2) / 2 - (first.y1 + first.y2) / 2, 28, 3, "two lines lower");
        // White outside the tint and the letters.
        assert.deepEqual(Array.from(px.data.slice(0, 3)), [255, 255, 255], "a white page");
    });

    it("two columns: the citation's own column only", async function () {
        const pls = openSection();
        mouse(pls[3], "mouseenter");
        const h = await shownPic();
        assert.ok(h, "the picture");
        const px = await pixels(h.querySelector("img").src);
        // x 316-548: the right column's 324-540 and 8 points each side = 232 points.
        const perPt = px.w / 232;
        const tall = px.h / perPt;
        assert.isAbove(tall, 8 * 14 + 6, "the column's width, nine lines: " + px.w + " x " + px.h);
        assert.isBelow(tall, 10 * 14, px.w + " x " + px.h);
        const t = tintIn(px, perPt, 0, 1);
        assert.ok(t, "tinted");
        assert.approximately(t.x1, 324 + 72 - 316, 3, JSON.stringify(t));
    });

    it("one at a time: the next place takes the first one's; a place left before its picture never shows it", async function () {
        const pls = openSection();
        mouse(pls[0], "mouseenter");
        assert.ok(await shownPic(), "the first");
        const src0 = host().querySelector("img").src;
        mouse(pls[0], "mouseleave");
        mouse(pls[3], "mouseenter");
        assert.isNull(host(), "the first one gone at once");
        const h = await shownPic();
        assert.ok(h, "the second");
        assert.notEqual(h.querySelector("img").src, src0, "another place");
        assert.equal(win.document.querySelectorAll("#wv-cite-preview").length, 1, "one picture");
        mouse(pls[3], "mouseleave");
        // The kept picture again, the same.
        mouse(pls[0], "mouseenter");
        assert.equal((await shownPic()).querySelector("img").src, src0, "the kept one");
        mouse(pls[0], "mouseleave");
        // Left during the dwell, and during the render: nothing.
        mouse(pls[2], "mouseenter");
        await wvT.sleep(200);   // fixed-wait: leaving within the 500-ms dwell is the case
        mouse(pls[2], "mouseleave");
        await wvT.sleep(900);   // fixed-wait: a picture that must not come, past the dwell and a render
        assert.isNull(host(), "left within the dwell: nothing");
        const tasks = [];
        const orig = wv._wvCpPicture;
        wv._wvCpPicture = function (st) {
            // The render begins (its task is kept to be cancelled): left at that moment.
            let task = null;
            Object.defineProperty(st, "task", { configurable: true, get: () => task, set: (t) => {
                task = t;
                if (t && !tasks.length) { tasks.push("begun"); mouse(pls[2], "mouseleave"); }
            } });
            return orig.call(this, st).then((r) => { tasks.push(r ? "picture" : "none"); return r; }, (e) => { tasks.push("cancelled"); throw e; });
        };
        try {
            mouse(pls[2], "mouseenter");
            await wvT.waitFor(() => tasks.length >= 2, 10000, 20);
            assert.deepEqual(tasks, ["begun", "cancelled"], "the render cancelled, nothing drawn");
            await wvT.sleep(300);   // fixed-wait: a picture that must not come
            assert.isNull(host(), "left during the render: nothing");
        }
        finally { delete wv._wvCpPicture; }
    });

    it("the menu: a page number pointed at shows its picture beside the menu -- still open, its size, its highlight and the focus untouched", async function () {
        const { menu, pages } = await openMenu();
        const size0 = boxOf(menu);
        const focus0 = Services.focus.focusedElement, active0 = win.document.activeElement, win0 = Services.focus.activeWindow;
        const tip = pages[0].getAttribute("tooltiptext");
        await pointAt(pages[0]);
        const h = await shownPic();
        assert.ok(h, "the picture");
        await wvT.sleep(400);   // fixed-wait: a menu a picture closes would close within these
        assert.equal(menu.state, "open", "the menu is still open");
        assert.isTrue(pages[0].hasAttribute("_moz-menuactive"), "its highlight still on the number");
        assert.equal(say(boxOf(menu)), say(size0), "the menu neither moved nor resized");
        assert.equal(Services.focus.focusedElement, focus0, "the focus untouched");
        assert.equal(win.document.activeElement, active0);
        assert.equal(Services.focus.activeWindow, win0);
        assert.isFalse(pages[0].hasAttribute("tooltiptext"), "its tooltip set aside");
        const b = boxOf(h);
        assert.isTrue(inWindow(b), "inside the window: " + say(b));
        assert.isFalse(meet(b, boxOf(menu)), "clear of the menu: " + say(b) + " / " + say(size0));
        // The place is where the menu is on the screen, not only in the document's numbers.
        const sr = menu.getOuterScreenRect();
        assert.approximately(sr.left - win.mozInnerScreenX, size0.x1, 12, "the menu's box is its place in the window");
        assert.approximately(sr.top - win.mozInnerScreenY, size0.y1, 12);
        // The other page: its own picture.
        const src0 = h.querySelector("img").src;
        await pointAt(pages[1]);
        const h2 = await wvT.waitFor(() => { const x = host(); const i = x && x.querySelector("img"); return i && i.src !== src0 ? x : null; }, 15000, 30);
        assert.ok(h2, "the second page's picture");
        assert.equal(pages[0].getAttribute("tooltiptext"), tip, "the first one's tooltip given back");
        assert.equal(win.document.querySelectorAll("#wv-cite-preview").length, 1, "one picture");
        // The highlight off the pages.
        await pointAt(menu.querySelector('menuitem[data-wv-refs-act="web"]'));
        assert.ok(await gone(), "gone with the highlight");
        assert.equal(menu.state, "open");
    });

    it("the menu by the keys: the focused page number shows it; Escape hides it first, the next Escape closes the menu", async function () {
        const { menu, pages, places } = await openMenu();
        // Down to the column's first place (the card's column comes first, then Open in Browser).
        const on = await wvT.waitFor(() => {
            if (pages[0].hasAttribute("_moz-menuactive")) return true;
            press("ArrowDown", 40);
            return false;
        }, 5000, 120);
        assert.ok(on, "Down reaches the place");
        const h = await shownPic();
        assert.ok(h, "its picture");
        press("Escape", 27);
        assert.ok(await gone(), "Escape hides the picture");
        await wvT.sleep(300);   // fixed-wait: a menu that must stay open
        assert.equal(menu.state, "open", "the menu stays");
        assert.isTrue(pages[0].hasAttribute("_moz-menuactive"), "on the same entry");
        // CHANGED ON PURPOSE (ring card, 2026-12-03): the places are under each other now, Down
        // goes to the next one (Right went along the "Cited on pp." line before); its picture comes.
        press("ArrowDown", 40);
        assert.ok(await wvT.waitFor(() => places[1].hasAttribute("_moz-menuactive"), 5000, 30), "Down moves to the next place");
        assert.ok(await shownPic(), "its picture");
        // Down past the places reaches Open in Browser.
        const web = menu.querySelector(':scope > menuitem[data-wv-refs-act="web"]');
        const atWeb = await wvT.waitFor(() => {
            if (web.hasAttribute("_moz-menuactive")) return true;
            press("ArrowDown", 40);
            return false;
        }, 5000, 120);
        assert.ok(atWeb, "Down reaches Open in Browser");
        assert.ok(await gone(), "off the places: the picture goes");
        await pointAt(places[1]);
        assert.ok(await shownPic(), "its picture again");
        press("Escape", 27);
        assert.ok(await gone(), "hidden");
        press("Escape", 27);
        assert.ok(await wvT.waitFor(() => menu.state === "closed", 5000, 30), "the next Escape closes the menu");
    });

    it("the card's column (plan row AC): a place pointed at shows its picture to the right of the column, the menu untouched; the keys too", async function () {
        wvT.method("_wvRefsMenu");
        const item = new Zotero.Item("journalArticle");
        item.setField("title", "WV-TEST cite column");
        await item.saveTx();
        made.push(item);
        const anchor = win.document.createElementNS("http://www.w3.org/1999/xhtml", "div");
        win.document.documentElement.appendChild(anchor);
        wv._wvRefsMenu(reader, [item.id], "none", anchor, { at: [win.mozInnerScreenX + 40, win.mozInnerScreenY + 120], entry: entry() });
        anchor.remove();
        const menu = await wvT.waitFor(() => { const m = win.document.getElementById("wv-refs-menu"); return m && m.state === "open" ? m : null; }, 5000, 50);
        assert.ok(menu, "the menu opened");
        const col = menu.querySelector("menugroup.wv-refs-cites-col");
        assert.ok(col, "the column beside the card");
        const places = Array.from(col.querySelectorAll(":scope > menuitem[data-wv-refs-act='cited-at']"));
        assert.deepEqual(places.map(p => p.getAttribute("label")), ["p. 1", "p. 1 (2)", "p. 1 (3)", "p. 2"], "one line per place");
        const size0 = boxOf(menu);
        await pointAt(places[0]);
        const h = await shownPic();
        assert.ok(h, "the picture");
        const b = boxOf(h);
        assert.isFalse(meet(b, size0), "clear of the menu: " + say(b) + " / " + say(size0));
        if (win.innerWidth - size0.x2 >= 640 + 24) {
            assert.equal(h.getAttribute("data-wv-side"), "right", "to the right of the menu, so of the column at its right edge");
            assert.isAtLeast(b.x1, boxOf(col).x2, "right of the column");
        }
        assert.equal(menu.state, "open", "the menu still open");
        assert.equal(say(boxOf(menu)), say(size0), "neither moved nor resized");
        // The next place by the keys: its own picture.
        const src0 = h.querySelector("img").src;
        press("ArrowDown", 40);
        assert.ok(await wvT.waitFor(() => places[1].hasAttribute("_moz-menuactive"), 5000, 30), "Down to the next place");
        assert.ok(await wvT.waitFor(() => { const x = host(); const i = x && x.querySelector("img"); return i && i.complete && i.src !== src0 ? x : null; }, 15000, 30), "its picture");
        press("Escape", 27);
        assert.ok(await gone(), "Escape hides the picture first");
        assert.equal(menu.state, "open", "the menu stays");
    });

    it("the menu closed: the picture goes with it", async function () {
        const { menu, pages } = await openMenu();
        await pointAt(pages[0]);
        assert.ok(await shownPic());
        menu.hidePopup();
        assert.ok(await gone(), "gone");
    });

    it("the section by the keys: the visible focus shows it at once, Escape hides it, moving on takes it", async function () {
        const pls = openSection();
        // When its making begins: at once on a visible focus, as a Links row's card (no dwell).
        let asked = 0;
        const t0 = Date.now();
        const orig = wv._wvCpShow;
        wv._wvCpShow = function (st) { if (!asked) asked = Date.now(); return orig.call(this, st); };
        try {
            pls[0].focus({ focusVisible: true });
            // An unfocused runner window fires no focus event (tests.md): the event itself then.
            if (!pls[0].matches(":focus-visible")) pls[0].matches = () => true;
            if (!win.document.hasFocus()) pls[0].dispatchEvent(new win.FocusEvent("focus"));
            assert.ok(await shownPic(), "the focused place's picture");
        }
        finally { delete wv._wvCpShow; }
        assert.ok(asked, "made");
        assert.isBelow(asked - t0, 300, "no dwell on the keyboard's focus");
        const ev = new win.KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });
        pls[0].dispatchEvent(ev);
        assert.isTrue(ev.defaultPrevented, "Escape is the picture's");
        assert.isNull(host(), "hidden");
        const ev2 = new win.KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });
        let heard = false;
        const hear = () => { heard = true; };
        win.document.addEventListener("keydown", hear, true);
        try { pls[0].dispatchEvent(ev2); }
        finally { win.document.removeEventListener("keydown", hear, true); }
        assert.isTrue(heard, "the next Escape is the window's again");
        pls[0].blur();
        mouse(pls[1], "mouseenter");
        assert.ok(await shownPic());
        pls[1].dispatchEvent(new win.FocusEvent("blur"));
        assert.isNull(host(), "gone when the focus moves on");
    });

    it("gone on a press, a wheel, and when the list is drawn again under the pointer", async function () {
        const pls = openSection();
        for (const type of ["mousedown", "wheel"]) {
            mouse(pls[0], "mouseenter");
            assert.ok(await shownPic(), "shown");
            pls[0].dispatchEvent(type === "wheel" ? new win.WheelEvent("wheel", { bubbles: true, deltaY: 1 }) : new win.MouseEvent("mousedown", { bubbles: true, button: 0 }));
            assert.isNull(host(), "gone on " + type);
            mouse(pls[0], "mouseleave");
        }
        mouse(pls[0], "mouseenter");
        assert.ok(await shownPic());
        dropSection();
        assert.ok(await gone(), "gone with its row");
    });

    it("stays when a frame's document in the window unloads: only the window's own unload takes it", async function () {
        // The dark-page case lost its picture to such an unload on Zotero 10, one run in three
        // before 2026-12-12 (runs cdtr1-2: an unload of a 207-ms-old document, right after the
        // picture was drawn): the window's capture listener hears every frame's unload.
        const pls = openSection();
        mouse(pls[0], "mouseenter");
        const h = await shownPic();
        assert.ok(h, "shown");
        const foreign = [];
        const hear = (e) => { if (e.target !== win.document) foreign.push(e.target.nodeName + " " + (e.target.URL || "")); };
        win.addEventListener("unload", hear, true);
        const fr = win.document.createElementNS("http://www.w3.org/1999/xhtml", "iframe");
        try {
            // No address: a data: page never loads in this window (runs cdfxa, cdffa, 2026-12-16).
            win.document.documentElement.appendChild(fr);
            assert.ok(await wvT.waitFor(() => fr.contentDocument && fr.contentDocument.readyState === "complete", 5000, 20), "the frame is ready");
            assert.strictEqual(host(), h, "still shown before the frame goes; unloads heard: " + JSON.stringify(foreign));
            // Sent by hand from the frame's document, on the way a real one takes: a frame with no address
            // may go without one (none in 3 s on 11.0, run cpn11, 2026-12-29).
            fr.contentDocument.dispatchEvent(new win.Event("unload"));
            assert.isNotEmpty(foreign, "the frame's unload reached the window (the case this guards)");
            fr.remove();
        }
        finally { win.removeEventListener("unload", hear, true); fr.remove(); }
        assert.strictEqual(host(), h, "the picture stays");
        mouse(pls[0], "mouseleave");
        assert.ok(await gone(), "gone on leaving, as before");
        dropSection();
    });

    it("from the library's pane (no reader open) and with the section's setting off: no picture, the tooltip stays", async function () {
        const lib = { wvLib: true, itemID: made[0].id, _window: win };
        let pls = openSection(lib);
        mouse(pls[0], "mouseenter");
        assert.isTrue(pls[0].hasAttribute("title"), "the sentence's tooltip stays");
        await wvT.sleep(1200);   // fixed-wait: a picture that must not come, past the dwell and a render
        assert.isNull(host(), "no renderer, no picture");
        dropSection();
        await wvT.withPref("weavero.referencesSection", false, async () => {
            pls = openSection();
            mouse(pls[0], "mouseenter");
            assert.isTrue(pls[0].hasAttribute("title"));
            await wvT.sleep(1200);   // fixed-wait: the same
            assert.isNull(host(), "the section's setting is its gate");
        });
    });

    it("follows the reader's theme: on a dark page the picture is dark, with Zotero's own preview's background", async function () {
        pv.setDarkTheme(Cu.cloneInto({ id: "wv-test", label: "t", background: "#2E3440", foreground: "#D8DEE9" }, pv._iframeWindow));
        pv.setColorScheme("dark");
        // Why no picture came, in the failure's message: the module's own debug lines (Zotero 10,
        // t5refs gate 2026-12-02: no picture on the dark page, no reason in the run's log).
        const said = [], dbg = Zotero.debug;
        Zotero.debug = function (m) { try { if (/\[Weavero\] cite preview/.test(String(m))) said.push(String(m).slice(0, 300)); } catch (e) {} return dbg.apply(this, /** @type {any} */ (arguments)); };
        try {
            assert.ok(await wvT.waitFor(() => pv._iframeWindow.theme, 5000, 50), "the dark theme is on");
            const pls = openSection();
            mouse(pls[0], "mouseenter");
            const h = await shownPic();
            assert.ok(h, "the picture" + (said.length ? " -- " + said.join(" | ") : " (no debug line)") + " Zotero " + Zotero.version);
            const px = await pixels(h.querySelector("img").src);
            const own = Cu.waiveXrays(await pv._pdfRenderer.renderPreviewPage(Cu.cloneInto({ pageIndex: 0, rects: [[300, 438, 318, 448]] }, pv._iframeWindow)));
            const zo = await pixels(String(own.image));
            const corner = (p) => Array.from(p.data.slice(0, 3));
            assert.deepEqual(corner(px), corner(zo), "the same background as Zotero's link preview");
            assert.isBelow(corner(px)[0], 80, "dark: " + corner(px));
        }
        finally { Zotero.debug = dbg; pv.setColorScheme("light"); await wvT.waitFor(() => !pv._iframeWindow.theme, 5000, 50); }
    });

    it("a click still goes to the place, and takes the picture away", async function () {
        const pls = openSection();
        const shows = [];
        wv._wvRefsShowEntry = (r, e) => { shows.push(JSON.stringify(e.rects)); return true; };
        try {
            mouse(pls[0], "mouseenter");
            assert.ok(await shownPic());
            pls[0].dispatchEvent(new win.MouseEvent("click", { bubbles: true, cancelable: true, button: 0 }));
            assert.deepEqual(shows, [JSON.stringify(entry().cites[0].rects)], "shown in the PDF");
            assert.isNull(host(), "the picture gone");
        }
        finally { delete wv._wvRefsShowEntry; }
    });

    it("the reader's teardown drops its picture; the plugin's end its sheet", async function () {
        const pls = openSection();
        mouse(pls[0], "mouseenter");
        assert.ok(await shownPic());
        wv._wvCpForget(reader);
        assert.isNull(host(), "gone with its reader");
        mouse(pls[1], "mouseenter");
        assert.ok(await shownPic());
        assert.ok(win.document.getElementById("wv-cite-preview-style"), "its sheet");
        wv._wvCpDestroy();
        assert.isNull(host(), "gone");
        assert.isNull(win.document.getElementById("wv-cite-preview-style"), "the sheet too");
    });
});
