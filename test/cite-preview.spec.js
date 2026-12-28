/* global describe, it, before, after, afterEach, assert, Zotero, Components, PathUtils, IOUtils, Services, InspectorUtils */

// The picture of the place where the paper cites a reference (branch citeprev, MJT 2026-12-02,
// design B; src/modules/cite-preview.ts, geometry lib/cite-preview.ts and its unit tests):
// pointing at a page of "Cited on p. 775" (a reference's menu without a card) or at a place of the
// column beside a reference's card (plan row AC) shows that part of the page beside the menu, the
// citation tinted. The engine also serves an anchor outside a menu (`menu` null: the house dwell,
// placed clear of its pane); since MJT 2026-12-20 16:11 the References section draws no places,
// so stand-in anchors (openPlaces) drive that path here.
//
// The PDF is written here, in Courier 10 (6 points a character), so that every box is known:
// page 1 one column of 78 characters (x 72-540, a line every 14 points from y 720), page 2 two
// columns of 36 (72-288 and 324-540). The entry's places are built on it by hand.
//
// What these cases hold: the dwell, one picture at a time, gone on leaving (a render under way
// too), on a press, a wheel, its anchor's going and Escape, the menu still open, its size and the
// focus untouched, the number and the menu never covered, the anchor's own tooltip set aside and
// given back, nothing from the library's stand-in or with the References setting off, the menu's
// keys, the reader's theme.

describe("Weavero — the picture of the place a reference is cited at", function () {
    this.timeout(120000);
    const Cu = Components.utils;
    const made = [];
    let wv, win, reader, pv, appearance = null, ctxWas = null;
    let places = null;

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

    /** Stand-in anchors outside a menu: a fixed box at the window's right (class "wv-refs-sec",
     *  the pane the engine keeps the picture clear of), one row per place of the entry, its
     *  sentence as its tooltip; the pointer on a row is the engine's no-menu path (`menu` null,
     *  the house dwell). Since MJT 2026-12-20 16:11 ("This Cited in the text does not belong to
     *  the References sections of the item pane") the section draws no places: these anchors
     *  drive the engine's no-menu path directly. */
    function openPlaces(rd = reader, ent = entry()) {
        const doc = win.document;
        const box = doc.createElementNS("http://www.w3.org/1999/xhtml", "div");
        box.className = "wv-refs-sec";
        box.style.cssText = "position: fixed; right: 0; top: 120px; width: 320px; z-index: 10; background: Canvas;";
        doc.documentElement.appendChild(box);
        places = box;
        return ent.cites.map((c, k) => {
            const pl = doc.createElementNS("http://www.w3.org/1999/xhtml", "div");
            pl.textContent = "p. " + c.label + " " + c.pre + c.cite + c.post;
            pl.setAttribute("title", c.pre + c.cite + c.post);
            pl.style.cssText = "padding: 4px; white-space: nowrap; overflow: hidden;";
            pl.addEventListener("mouseenter", () => wv._wvCpEnter(pl, rd, ent.cites, k, null));
            pl.addEventListener("mouseleave", () => wv._wvCpLeave(pl));
            box.appendChild(pl);
            return pl;
        });
    }
    function dropPlaces() {
        if (!places) return;
        places.remove();
        places = null;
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
        const places = Array.from(menu.querySelectorAll("menugroup.wv-refs-cites-col menuitem[data-wv-refs-act='cited-at']"));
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
        made.length = 0;   // a rerun alone runs this again: the first pass's are erased
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        for (const m of ["_wvCpEnter", "_wvCpLeave", "_wvCpShow", "_wvCpPicture", "_wvCpForget", "_wvCpDestroy", "_wvRefsWebMenu"]) wvT.method(m);
        win = Zotero.getMainWindow();
        // A pointer an earlier spec left at the right would lie on a stand-in row: that row's picture would come instead.
        wvT.pointerAway(win);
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
        dropPlaces();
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

    it("an anchor outside a menu: after the dwell, its picture at the pane's left, its tooltip set aside; leaving takes it away", async function () {
        const pls = openPlaces();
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
        assert.isFalse(meet(b, boxOf(places)), "never over its pane");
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
        const pls = openPlaces(reader, ent);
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
        const pls = openPlaces();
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
        const pls = openPlaces();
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
        const pls = openPlaces();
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
        const places = Array.from(col.querySelectorAll("menuitem[data-wv-refs-act='cited-at']"));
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

    // DEC-51 (MJT 2026-12-12 05:41, "B"): in a reference's menu -- the card's "Cited on" column --
    // a place's picture after about 100 ms, not the house dwell (an anchor outside a menu keeps its
    // 500 ms, the first case above), the next place's after the same; the column's pictures made ahead once the
    // menu is up, stopped by its close.

    /** How `mi`'s picture comes once the menu's highlight is on it (DOMMenuItemActive). The delay is judged by
     *  ORDER, not by a clock: two timers of the kind the engine uses (Timer.sys.mjs, Zotero's setTimeout for
     *  plugins) are set in the same event, 90 ms just before the engine's own and 120 ms just after. Timers run in
     *  the order they are due, so a machine that is late is late for all three. `order`: the two timers and the
     *  engine's start on the picture (_wvCpShow), as they came. `rest`: from there to the picture in the document
     *  (a MutationObserver, no poll): its decoding and its drawing, the machine's own time; `over`: that took longer
     *  than `within` ms, the runner's lag counted (wvT.budget). */
    async function timedPicture(mi, within) {
        const { setTimeout: timer, clearTimeout: noTimer } = ChromeUtils.importESModule("resource://gre/modules/Timer.sys.mjs");
        const order = [], timers = [], now = () => win.performance.now();
        let t0 = 0, started = 0, came = 0, over = null, b = null;
        const before = (e) => { if (e.target === mi && !t0) { t0 = now(); timers.push(timer(() => order.push("90 ms"), 90)); } };
        const after = (e) => { if (e.target === mi && timers.length === 1) timers.push(timer(() => order.push("120 ms"), 120)); };
        const show = wv._wvCpShow;
        wv._wvCpShow = function (st) {
            if (st.anchor === mi && !started) { started = now(); order.push("the picture's start"); b = wvT.budget(within); }
            return show.apply(this, arguments);
        };
        win.addEventListener("DOMMenuItemActive", before, true);
        win.addEventListener("DOMMenuItemActive", after);
        const mo = new win.MutationObserver((recs) => {
            for (const r of recs) for (const n of r.addedNodes) {
                if (n.id === "wv-cite-preview" && started && !came) { came = now(); over = b.over(); }
            }
        });
        mo.observe(win.document.documentElement, { childList: true });
        try {
            await pointAt(mi);
            assert.ok(await wvT.waitFor(() => came && order.length === 3, 5000, 10), "its picture came (" + order.join(", ") + ")");
        }
        finally {
            mo.disconnect();
            win.removeEventListener("DOMMenuItemActive", before, true);
            win.removeEventListener("DOMMenuItemActive", after);
            timers.forEach((t) => noTimer(t));
            delete wv._wvCpShow;
        }
        const wait = Math.round(started - t0), rest = Math.round(came - started);
        return { order, over, said: wait + " + " + rest + " ms" };
    }

    // GitHub's macOS, 2026-12-26 (job 160443184735): red three times, 189, 161 and 157 ms against a limit of 150 from
    // the highlight to the picture. That left 50 ms for the machine, and a stall under 50 ms is not counted as lag.
    it("DEC-51: the card's column -- a place's picture after ~100 ms, not the house dwell; the next place's after the same", async function () {
        wvT.method("_wvCpMake");
        wv._wvCpForget(reader);
        const make = wv._wvCpMake;
        let begun = 0, made = 0;
        wv._wvCpMake = function () { begun++; return make.apply(this, arguments).then((r) => { if (r) made++; return r; }); };
        const got = [];
        try {
            const { menu, places } = await openMenu();
            assert.ok(await wvT.waitFor(() => made === 4, 15000, 20), "the four places' pictures made ahead (" + made + ")");
            for (const k of [0, 1, 3]) {
                const t = await timedPicture(places[k], 300);
                got.push(t.said);
                assert.equal(t.order.join(", "), "90 ms, the picture's start, 120 ms", "place " + k + ": after ~100 ms: not at once (a pointer crossing the rows flashes nothing), not the house dwell (" + t.said + ")");
                assert.isFalse(t.over, "place " + k + ": then at once, no second wait (" + t.said + ")");
            }
            assert.equal(begun, 4, "each the picture made ahead, none made again");
            assert.equal(menu.state, "open");
        }
        finally { delete wv._wvCpMake; }
        this.test.title += " [measured, wait + picture: " + got.join(", ") + "]";
    });

    it("DEC-51: the column's pictures are made ahead when the menu opens, in its order; its close stops them -- nothing made after", async function () {
        wvT.method("_wvCpRender");
        wvT.method("_wvCpPrerender");
        wv._wvCpForget(reader);   // nothing kept from the cases before: every picture is made
        const orig = wv._wvCpRender;
        const log = [];
        let closedAt = 0;
        wv._wvCpRender = function (job) {
            const rec = { pre: !!job.pre, index: job.index, at: win.performance.now(), drew: 0, cancelled: false, out: "" };
            log.push(rec);
            const setTask = job.setTask;
            job.setTask = (t) => {
                setTask(t);
                if (t) {
                    rec.drew = win.performance.now();
                    const cancel = t.cancel;
                    t.cancel = function () { rec.cancelled = true; return cancel.apply(this, arguments); };
                    // The menu closes while the second picture renders.
                    const m = win.document.getElementById("wv-refs-menu");
                    if (rec.pre && log.filter(r => r.pre).length === 2 && m && !closedAt) { m.hidePopup(); closedAt = win.performance.now(); }
                }
            };
            return orig.call(this, job).then((r) => { rec.out = r ? "picture" : "none"; return r; }, (e) => { rec.out = "error"; throw e; });
        };
        try {
            // Opened as openMenu() does, without waiting to see it open: it closes itself during
            // the second picture, possibly before a poll would have seen it open (run cdg1).
            const anchor = win.document.createElementNS("http://www.w3.org/1999/xhtml", "div");
            win.document.documentElement.appendChild(anchor);
            wv._wvRefsWebMenu(reader, entry(), anchor, [win.mozInnerScreenX + 60, win.mozInnerScreenY + 160]);
            anchor.remove();
            assert.ok(await wvT.waitFor(() => closedAt > 0, 15000, 20), "the menu closed during the second picture");
            await wvT.sleep(1500);   // fixed-wait: pictures that must not be made after the close
            const pres = log.filter(r => r.pre);
            assert.deepEqual(pres.map(r => r.index), [0, 1], "in the column's order, the first two only");
            assert.equal(pres[0].out, "picture", "the first one made");
            assert.isTrue(pres[1].cancelled, "the render under way cancelled at the close");
            assert.equal(pres[1].out, "none", "and nothing kept of it");
            assert.isEmpty(pres.filter(r => r.at > closedAt || (r.drew > closedAt)), "no picture begun, no render started after the close");
        }
        finally { delete wv._wvCpRender; }
    });

    it("DEC-51: a long \"Cited on\" list -- the menu opens as fast with its pictures made ahead as without; one picture's time", async function () {
        wvT.method("_wvCpPrerender");
        wvT.method("_wvCpRender");
        const long = entry();
        long.cites = [];
        for (let k = 0; k < 40; k++) long.cites.push(cite(0, 2 + k, 10 + (k % 20)));
        const orig = wv._wvCpRender;
        const picMs = [];
        /** When this opening's first picture ahead was begun (0: none yet). */
        let begun = 0;
        wv._wvCpRender = function (job) {
            const t = win.performance.now();
            if (job.pre && !begun) begun = t;
            return orig.call(this, job).then((r) => { if (job.pre && r) picMs.push(win.performance.now() - t); return r; });
        };
        /** One opening: to its popupshown, then to the first frame after it; and the longest gap
         *  between two frames from then until `gaps.stop` (the menu's highlight cannot follow the
         *  pointer during a gap). */
        const gaps = { stop: false, max: 0 };
        const openOnce = async () => {
            let shown = 0, frame = 0;
            begun = 0;
            gaps.stop = false;
            gaps.max = 0;
            const tick = (last) => win.requestAnimationFrame(() => {
                const t = win.performance.now();
                if (!frame) frame = t;
                gaps.max = Math.max(gaps.max, t - last);
                if (!gaps.stop) tick(t);
            });
            const onShown = (e) => {
                if (e.target.id === "wv-refs-menu" && !shown) {
                    shown = win.performance.now();
                    tick(shown);
                }
            };
            win.document.addEventListener("popupshown", onShown, true);
            const anchor = win.document.createElementNS("http://www.w3.org/1999/xhtml", "div");
            win.document.documentElement.appendChild(anchor);
            const t0 = win.performance.now();
            try {
                wv._wvRefsWebMenu(reader, long, anchor, [win.mozInnerScreenX + 60, win.mozInnerScreenY + 160]);
                assert.ok(await wvT.waitFor(() => frame > 0, 5000, 5), "the menu opened and was drawn");
            }
            finally { anchor.remove(); win.document.removeEventListener("popupshown", onShown, true); }
            return { shown: shown - t0, frame: frame - t0, after: frame - shown, frameAt: frame, begun: 0 };
        };
        const med = (a) => { const s = a.slice().sort((x, y) => x - y); const n = s.length; return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2; };
        const off = [], on = [];
        try {
            // Alternated, 5 each: without the pre-render (stubbed out, as devline opens) and with it.
            for (let i = 0; i < 10; i++) {
                wv._wvCpForget(reader);
                // Each opening starts without the previous trials' garbage (the pictures and
                // canvases a trial with pictures made ahead leaves): a collection inside the next
                // opening counted against whichever arm came next (run cdtr2: with 31 ms, without
                // 10 ms, and popupshown 9 / 17 ms -- before any pre-render code runs).
                Cu.forceGC();
                Cu.forceCC();
                const ahead = i % 2 === 1;
                if (!ahead) wv._wvCpPrerender = function () {};
                picMs.length = 0;
                try {
                    const r = await openOnce();
                    (ahead ? on : off).push(r);
                    if (ahead) assert.ok(await wvT.waitFor(() => picMs.length >= 6, 15000, 20), "the column's 6 pictures made ahead (" + picMs.length + ")");
                    else await wvT.sleep(1000);   // fixed-wait: the frames of an open menu with nothing made, for the same comparison
                    r.gap = gaps.max;
                    r.begun = begun;
                }
                finally { gaps.stop = true; delete wv._wvCpPrerender; await closeMenu(); }
            }
        }
        finally { delete wv._wvCpRender; }
        const mOff = med(off.map(r => r.frame)), mOn = med(on.map(r => r.frame));
        const shownOff = med(off.map(r => r.shown)), shownOn = med(on.map(r => r.shown));
        const pic = med(picMs);
        this.test.title += " [open to first frame, median of 5: without " + Math.round(mOff) + " ms, with " + Math.round(mOn) + " ms;"
            + " to popupshown " + Math.round(shownOff) + " / " + Math.round(shownOn) + " ms; one picture made ahead " + Math.round(pic) + " ms (median of the last trial's 6);"
            + " longest frame gap while open, median of 5: without " + Math.round(med(off.map(r => r.gap))) + " ms, with " + Math.round(med(on.map(r => r.gap))) + " ms]";
        // What the pre-render can cost the opening comes after popupshown, where it starts (refs.ts): the
        // times are compared from there. Before it the two arms run the same code, and on macOS that part
        // alone moved by up to 58 ms between them, either way (to popupshown, without / with: 42 / 21 ms,
        // 28 / 19, 17 / 75, 13 / 53; Windows and Linux within 1 ms): red twice on GitHub's macOS, 2026-12-26.
        for (const r of on) assert.isAtLeast(r.begun, r.frameAt, "no picture is begun before the open menu's first frame");
        for (const r of off) assert.equal(r.begun, 0, "fixture: none begun in the arm without");
        const aOff = med(off.map(r => r.after)), aOn = med(on.map(r => r.after));
        // Two frames of 60 Hz: where popupshown falls in a frame is chance (0 to 14 ms measured). The
        // defect this guards was a first frame 507 ms late (run cdg1).
        assert.isAtMost(aOn, aOff + 34, "the pre-render costs the opening nothing: popupshown to first frame with " + Math.round(aOn) + " ms, without " + Math.round(aOff) + " ms");
    });

    // MJT 2026-12-26 23:01: "I would prefer a scroll bar instead of the 4 more".
    it("the column scrolls: the picture goes with the first step, and comes back for the place then under the pointer, never another's; the places come into sight have theirs ready, no more pictures kept than before", async function () {
        const long = entry();
        long.cites = [];
        for (let k = 0; k < 30; k++) long.cites.push(cite(0, 2 + k, 10 + (k % 20)));
        const anchor = win.document.createElementNS("http://www.w3.org/1999/xhtml", "div");
        win.document.documentElement.appendChild(anchor);
        wv._wvRefsWebMenu(reader, long, anchor, [win.mozInnerScreenX + 60, win.mozInnerScreenY + 160]);
        anchor.remove();
        const menu = await wvT.waitFor(() => { const m = win.document.getElementById("wv-refs-menu"); return m && m.state === "open" ? m : null; }, 5000, 50);
        const pls = Array.from(menu.querySelectorAll("menugroup.wv-refs-cites-col menuitem[data-wv-refs-act='cited-at']"));
        assert.equal(pls.length, 30, "every place in the column");
        const list = pls[0].parentNode, seen = (p) => { const r = p.getBoundingClientRect(), b = list.getBoundingClientRect(); return r.top >= b.top - 1 && r.bottom <= b.bottom + 1; };
        const lock = (el, on) => InspectorUtils[on ? "addPseudoClassLock" : "removePseudoClassLock"](el, ":hover");
        const make = wv._wvCpMake, made = [];
        wv._wvCpMake = function (job) { made.push(job.index); return make.apply(this, arguments); };
        let held = null;
        try {
            lock(held = pls[1], true);
            await pointAt(pls[1]);
            assert.ok(await shownPic(), "the second place's picture");
            // Ten lines on: the pointer, where it was, is on another place.
            const step = pls[10].getBoundingClientRect().top - pls[0].getBoundingClientRect().top;
            list.dispatchEvent(new win.WheelEvent("wheel", { bubbles: true, deltaY: 1 }));
            assert.ok(host(), "a wheel that moves nothing (the list at its end) takes nothing away");
            lock(pls[1], false);
            lock(held = pls[11], true);
            list.scrollTop += step;
            assert.ok(await gone(), "gone as the list scrolls");
            assert.ok(await wvT.waitFor(() => pls[11].hasAttribute("_moz-menuactive"), 3000, 20), "the highlight on the place under the pointer");
            const h = await shownPic();
            assert.equal(h && h.querySelector("img").alt, "Before [1] after, line 13.", "its picture, not the second place's");
            assert.isTrue(seen(pls[11]), "in sight");
            // Off the lines (the pointer on the header, say): nothing comes back.
            lock(pls[11], false);
            held = null;
            list.scrollTop += step;
            assert.ok(await gone(), "gone as it scrolls");
            await wvT.sleep(600);   // fixed-wait: a picture that must not come back
            assert.isNull(host(), "no place under the pointer: no picture");
            const now = pls.filter(seen).map((p) => pls.indexOf(p)).slice(0, 5);
            assert.ok(await wvT.waitFor(() => now.every((k) => made.includes(k)), 15000, 30), "those in sight made ahead: " + now + " / " + made);
            assert.equal(menu.state, "open");
        }
        finally { if (held) lock(held, false); delete wv._wvCpMake; }
    });

    // MJT 2026-12-26 23:01: "The preview goes to the back of the first popup".
    it("a list opened from a menu: the picture is clear of the menu and of the list, at the window's end edge and at its start edge", async function () {
        if (Zotero.isMac) this.skip();   // macOS draws the right-click menu itself: no picture beside it
        wvT.method("_wvRowWebMenu");
        const got = [];
        for (const edge of ["end", "start"]) {
            const anchor = win.document.createElementNS("http://www.w3.org/1999/xhtml", "div");
            win.document.documentElement.appendChild(anchor);
            const open = async (x) => {
                wv._wvRowWebMenu(Object.assign(Object.create(reader), { _window: win }), entry(), anchor, { at: [Math.round(win.mozInnerScreenX + x), Math.round(win.mozInnerScreenY + 160)] });
                const pop = await wvT.waitFor(() => { const m = win.document.getElementById("wv-row-menu"); return m && m.state === "open" ? m : null; }, 5000, 30);
                assert.ok(pop, "the right-click menu");
                const m = pop.querySelector("menu[data-wv-refs-act='cites']"), sub = m.querySelector("menupopup");
                m.openMenu(true);
                assert.ok(await wvT.waitFor(() => sub.state === "open", 5000, 30), "its list");
                return { pop, sub };
            };
            const close = async (pop) => { pop.hidePopup(); await wvT.waitFor(() => !win.document.getElementById("wv-row-menu"), 3000, 30); };
            try {
                let o = await open(20);
                if (edge === "end") {
                    // Menu and list against the window's end edge: the room is before the menu, where the list alone would put it over the menu.
                    const wide = Math.max(boxOf(o.sub).x2, boxOf(o.pop).x2) - boxOf(o.pop).x1;
                    await close(o.pop);
                    o = await open(win.innerWidth - wide - 30);
                }
                await pointAt(o.sub.querySelectorAll("menuitem")[1]);
                const h = await shownPic();
                assert.ok(h, edge + ": the picture (window " + win.innerWidth + " px)");
                const b = boxOf(h);
                assert.isTrue(inWindow(b), edge + ": inside the window: " + say(b));
                assert.isFalse(meet(b, boxOf(o.sub)), edge + ": clear of the list: " + say(b) + " / " + say(boxOf(o.sub)));
                assert.isFalse(meet(b, boxOf(o.pop)), edge + ": clear of the menu it opened from: " + say(b) + " / " + say(boxOf(o.pop)));
                got.push(edge + " " + h.getAttribute("data-wv-side"));
                await close(o.pop);
            }
            finally { anchor.remove(); const m = win.document.getElementById("wv-row-menu"); if (m) m.hidePopup(); }
        }
        this.test.title += " [" + got.join(", ") + "]";
    });

    it("the menu closed: the picture goes with it", async function () {
        const { menu, pages } = await openMenu();
        await pointAt(pages[0]);
        assert.ok(await shownPic());
        menu.hidePopup();
        assert.ok(await gone(), "gone");
    });

    // Removed (MJT 2026-12-20 16:11): "the section by the keys" -- the visible focus and blur of a
    // section's place were the section's wiring, gone with its places; Escape is held by "the menu
    // by the keys", and a menu's highlight by the card's column case.

    it("gone on a press, a wheel, and when its anchor leaves the document", async function () {
        const pls = openPlaces();
        for (const type of ["mousedown", "wheel"]) {
            mouse(pls[0], "mouseenter");
            assert.ok(await shownPic(), "shown");
            pls[0].dispatchEvent(type === "wheel" ? new win.WheelEvent("wheel", { bubbles: true, deltaY: 1 }) : new win.MouseEvent("mousedown", { bubbles: true, button: 0 }));
            assert.isNull(host(), "gone on " + type);
            mouse(pls[0], "mouseleave");
        }
        // The anchor taken out of the document with no mouseleave (its list drawn again, its pane
        // gone): the engine's watch (_wvCpWatch, every 250 ms) finds it gone and takes the picture.
        mouse(pls[0], "mouseenter");
        assert.ok(await shownPic());
        dropPlaces();
        assert.ok(await gone(), "gone with its anchor");
    });

    it("stays when a frame's document in the window unloads: only the window's own unload takes it", async function () {
        // The dark-page case lost its picture to such an unload on Zotero 10, one run in three
        // before 2026-12-12 (runs cdtr1-2: an unload of a 207-ms-old document, right after the
        // picture was drawn): the window's capture listener hears every frame's unload.
        const pls = openPlaces();
        mouse(pls[0], "mouseenter");
        const h = await shownPic();
        assert.ok(h, "shown");
        let foreign = 0;
        const hear = (e) => { if (e.target !== win.document) foreign++; };
        win.addEventListener("unload", hear, true);
        const fr = win.document.createElementNS("http://www.w3.org/1999/xhtml", "iframe");
        try {
            // A page of Zotero's own: a data: page never loads in this window, and a blank frame's
            // unload is never heard on Zotero 11 (runs cdfxa, cdffa, cdffb, 2026-12-16).
            const page = "chrome://zotero/content/integration/simpleEditor.html";
            fr.setAttribute("src", page);
            win.document.documentElement.appendChild(fr);
            assert.ok(await wvT.waitFor(() => fr.contentDocument && fr.contentDocument.documentURI === page && fr.contentDocument.readyState === "complete", 5000, 20), "the frame's page is loaded");
            assert.strictEqual(host(), h, "still shown once the frame has its page");
            fr.remove();
            assert.ok(await wvT.waitFor(() => foreign > 0, 3000, 20), "the frame's unload reached the window (the case this guards)");
        }
        finally { win.removeEventListener("unload", hear, true); fr.remove(); }
        assert.strictEqual(host(), h, "the picture stays");
        mouse(pls[0], "mouseleave");
        assert.ok(await gone(), "gone on leaving, as before");
        dropPlaces();
    });

    // citeland141 (MJT 2026-12-23 12:09): from the library there is no page to draw; the stored sentence stands there.
    it("from the library's pane (no reader): the place's sentence at the picture's place, the citation marked, then the picture; Escape takes it and leaves the menu open, the focus never moves", async function () {
        const lib = { wvLib: true, itemID: made[0].id, _window: win };
        const c = entry().cites;
        const { menu, places: pls } = await openMenu(lib);
        const active = Services.focus.focusedElement;
        await pointAt(pls[0]);
        const h = await wvT.waitFor(host, 3000, 20);
        assert.ok(h, "the sentence");
        const t = h.querySelector(".wv-cp-text");
        assert.strictEqual(t.textContent, c[0].pre + c[0].cite + c[0].post);
        assert.strictEqual(t.querySelector(".wv-cp-cite").textContent, c[0].cite);
        assert.notInclude(["rgba(0, 0, 0, 0)", "transparent"], win.getComputedStyle(t.querySelector(".wv-cp-cite")).backgroundColor, "marked");
        const b = boxOf(h);
        assert.isTrue(inWindow(b), "inside the window: " + say(b));
        assert.isFalse(meet(b, boxOf(menu)), "never over the menu");
        assert.isAtMost(t.scrollHeight, h.clientHeight + 1, "whole");
        assert.isAtMost(t.scrollWidth, h.clientWidth + 1, "whole");
        assert.equal(win.getComputedStyle(h).pointerEvents, "none", "takes no press");
        assert.equal(win.getComputedStyle(h).borderTopLeftRadius, "6px", "the picture's frame");
        assert.isFalse(pls[0].hasAttribute("tooltiptext"), "its tooltip set aside");
        assert.equal(pls[0].getAttribute("aria-describedby"), "wv-cite-preview");
        // Then the page itself, drawn from the file without a reader, in the sentence's place.
        const im = await wvT.waitFor(() => host() && host().querySelector("img"), 15000, 30);
        assert.ok(im, "the picture");
        assert.equal(im.alt, c[0].pre + c[0].cite + c[0].post);
        const shown = await pixels(im.src), perPt = shown.w / (parseFloat(im.style.width) / 1.5);
        assert.ok(tintIn(shown, perPt, 0, 1), "the citation marked on it");
        assert.isFalse(meet(boxOf(host()), boxOf(menu)), "never over the menu");
        assert.isTrue(wv._wvCpLibOn(), "its worker, for the next places");
        await pointAt(pls[3]);
        // Its worker runs by now: the picture may take the sentence's place between two looks (GitHub's macOS, 2026-12-25).
        const next = c[3].pre + c[3].cite + c[3].post;
        assert.ok(await wvT.waitFor(() => { const h2 = host(), i2 = h2 && h2.querySelector("img"); return (h2 && (i2 ? i2.alt : h2.textContent) === next) || null; }, 3000, 20), "the next place's");
        assert.equal(win.document.querySelectorAll("#wv-cite-preview").length, 1, "one at a time");
        press("Escape", 27);
        assert.isNull(host(), "gone");
        assert.equal(menu.state, "open", "the menu stays");
        assert.strictEqual(Services.focus.focusedElement, active, "the focus where it was");
        await closeMenu();
        assert.isFalse(wv._wvCpLibOn(), "the menu closed: the worker ended");
    });

    // The page is drawn twice for a place (its corner, then the lines): a menu closed between the two
    // had its worker ended, and the second drawing started another one that nothing ended.
    it("from the library: the menu closed between the two drawings of a place starts no worker again", async function () {
        const proto = /** @type {any} */ (Zotero).PDFWorker.constructor.prototype, init = proto._init, bitmap = win.createImageBitmap;
        /** @type {any[]} */ const started = [];
        let closed = 0;
        const { menu, places: pls } = await openMenu({ wvLib: true, itemID: made[0].id, _window: win });
        try {
            proto._init = function () { const had = this._worker; init.call(this); if (!had && this._worker) started.push(this); };
            win.createImageBitmap = async (/** @type {any[]} */ ...a) => {
                const b = await bitmap.apply(win, a);
                if (!closed++) { menu.hidePopup(); await wvT.waitFor(() => !wv._wvCpLibOn(), 3000, 10); }
                return b;
            };
            await pointAt(pls[0]);
            assert.isOk(await wvT.waitFor(() => closed || null, 15000, 20), "the first drawing is there");
            await wvT.sleep(800);   // fixed-wait: what must not come
            assert.isFalse(wv._wvCpLibOn(), "the menu closed: the worker ended");
            assert.strictEqual(started.length, 1, "one worker started in all");
            assert.deepEqual(started.map((w) => !!w._worker), [false], "and none left running");
        } finally {
            proto._init = init;
            win.createImageBitmap = bitmap;
            for (const w of started) if (w._worker) { w._worker.terminate(); w._worker = null; }
            await closeMenu();
        }
    });

    // Master 2026-12-23 14:24: "it follows the theme the user's READER would show its pages in".
    it("from the library: the picture in the colours the reader would show the page in: its dark theme, another one chosen while it is up, white where white pages are kept; light as printed", async function () {
        const lib = { wvLib: true, itemID: made[0].id, _window: win };
        const DARKPREF = "extensions.zotero.reader.darkTheme", SYSTEM = "ui.systemUsesDarkTheme";
        const had = Services.prefs.prefHasUserValue(SYSTEM) ? Services.prefs.getIntPref(SYSTEM) : null;
        const srcOf = () => { const i = host() && host().querySelector("img"); return i ? i.src : ""; };
        /** The next picture that is not `was`: its paper, and its most inked pixel. */
        const look = async (was) => {
            assert.ok(await wvT.waitFor(() => srcOf() && srcOf() !== was, 15000, 30), "a picture");
            const src = srcOf(), px = await pixels(src), paper = Array.from(px.data.slice(0, 3));
            let ink = paper, far = 0;
            for (let i = 0; i < px.data.length; i += 4) {
                const d = Math.abs(px.data[i] - paper[0]) + Math.abs(px.data[i + 1] - paper[1]) + Math.abs(px.data[i + 2] - paper[2]);
                if (d > far) { far = d; ink = Array.from(px.data.slice(i, i + 3)); }
            }
            return { src, paper, ink };
        };
        const point = async () => { const pls = openPlaces(lib); mouse(pls[0], "mouseenter"); return look(""); };
        const leave = () => { wv._wvCpLeave(); dropPlaces(); };
        try {
            Services.prefs.setIntPref(SYSTEM, 0);
            assert.ok(await wvT.waitFor(() => !win.matchMedia("(prefers-color-scheme: dark)").matches, 5000, 50));
            const light = await point();
            assert.deepEqual(light.paper, [255, 255, 255], "light: as printed");
            // The system goes dark under it, then another theme is chosen: drawn again each time.
            Services.prefs.setIntPref(SYSTEM, 1);
            const dark = await look(light.src);
            assert.deepEqual(dark.paper, [0x2E, 0x34, 0x40], "the reader's Dark");
            assert.isAbove(dark.ink[1], 190, "light letters: " + dark.ink);
            Services.prefs.setStringPref(DARKPREF, "black");
            const black = await look(dark.src);
            assert.deepEqual(black.paper, [0, 0, 0], "the reader's Black");
            Services.prefs.setStringPref(DARKPREF, "");
            const white = await look(black.src);
            assert.deepEqual(white.paper, [255, 255, 255], "white pages kept in dark");
            assert.equal(white.src, light.src, "the very picture of light");
        } finally {
            leave();
            Services.prefs.clearUserPref(DARKPREF);
            if (had === null) Services.prefs.clearUserPref(SYSTEM); else Services.prefs.setIntPref(SYSTEM, had);
        }
    });

    it("the reader's built-in themes are those the library's picture knows (lib/reader-theme.ts, a copy)", async function () {
        const inner = Cu.waiveXrays(reader._internalReader);
        try {
            for (const id of ["dark", "black", "snow", "sepia"]) {
                Services.prefs.setStringPref("extensions.zotero.reader.lightTheme", id);
                inner.setLightTheme(id);
                const theme = await wvT.waitFor(() => { const t = Cu.waiveXrays(pv._iframeWindow).theme; return t && t.id === id ? t : null; }, 5000, 50);
                assert.ok(theme, id + " is one of the reader's");
                const ours = wv._wvCpLibTheme({ matchMedia: () => ({ matches: false }) });
                assert.deepEqual([ours.background, ours.foreground].map((c) => c.toUpperCase()), [String(theme.background).toUpperCase(), String(theme.foreground).toUpperCase()], id);
            }
        } finally {
            Services.prefs.clearUserPref("extensions.zotero.reader.lightTheme");
            inner.setLightTheme("");
            await wvT.waitFor(() => !pv._iframeWindow.theme, 5000, 50);
        }
    });

    it("from the library: a file not on this computer: the sentence stays, no worker is started", async function () {
        const ent = entry();
        const it = new Zotero.Item("attachment");
        it.attachmentLinkMode = Zotero.Attachments.LINK_MODE_IMPORTED_FILE;
        it.attachmentFilename = "wv-not-here.pdf";
        it.attachmentContentType = "application/pdf";
        await it.saveTx();
        try {
            const pls = openPlaces({ wvLib: true, itemID: it.id, _window: win }, ent);
            mouse(pls[0], "mouseenter");
            assert.ok(await wvT.waitFor(host, 3000, 20), "the sentence");
            await wvT.sleep(800);   // fixed-wait: what must not come
            assert.isFalse(wv._wvCpLibOn(), "nothing started");
            assert.isNull(host().querySelector("img"));
        } finally { dropPlaces(); wv._wvCpLeave(); await wvT.erase(it); }
    });

    it("from the library: a place with no sentence keeps its tooltip, nothing shown; so does every place with the References section's setting off", async function () {
        const lib = { wvLib: true, itemID: made[0].id, _window: win };
        const ent = entry();
        ent.cites[0] = Object.assign({}, ent.cites[0], { pre: "", post: "" });
        let pls = openPlaces(lib, ent);
        mouse(pls[0], "mouseenter");
        assert.isTrue(pls[0].hasAttribute("title"), "the tooltip stays");
        await wvT.sleep(800);   // fixed-wait: what must not come, past the dwell
        assert.isNull(host());
        dropPlaces();
        await wvT.withPref("weavero.referencesSection", false, async () => {
            for (const rd of [lib, undefined]) {
                pls = openPlaces(rd);
                mouse(pls[0], "mouseenter");
                assert.isTrue(pls[0].hasAttribute("title"));
                await wvT.sleep(800);   // fixed-wait: the same
                assert.isNull(host(), "the References section's setting is its gate");
                dropPlaces();
            }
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
            const pls = openPlaces();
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

    it("the theme changes while the picture is up: drawn again in the new one, both ways, the pointer at rest and the menu open", async function () {
        // A light picture stayed on the page gone dark until its place was pointed at again (seen on
        // 11.0 and 10.0.11, 2026-12-23): the system's switch at sunset needs no pointer.
        pv.setDarkTheme(Cu.cloneInto({ id: "wv-test", label: "t", background: "#2E3440", foreground: "#D8DEE9" }, pv._iframeWindow));
        const DARK = [0x2E, 0x34, 0x40], LIGHT = [255, 255, 255];
        const corner = async () => { const h = await shownPic(); return h ? Array.from((await pixels(h.querySelector("img").src)).data.slice(0, 3)) : null; };
        /** The page's scheme set, the picture up replaced by another one with this background. */
        const turns = async (scheme, want, what) => {
            const srcOf = () => { const h = host(), i = h && h.querySelector("img"); return i ? i.src : ""; };
            const was = srcOf();
            pv.setColorScheme(scheme);
            await wvT.waitFor(() => srcOf() && srcOf() !== was, 5000, 50);
            assert.deepEqual(await corner(), want, what);
            assert.lengthOf(win.document.querySelectorAll("#wv-cite-preview"), 1, what + ": one picture");
        };
        try {
            const pls = openPlaces();
            mouse(pls[0], "mouseenter");
            assert.deepEqual(await corner(), LIGHT, "fixture: light on the white page");
            await turns("dark", DARK, "beside a pane: dark once the page is");
            assert.isFalse(pls[0].hasAttribute("title"), "its tooltip still set aside");
            await turns("light", LIGHT, "beside a pane: light again");
            mouse(pls[0], "mouseleave");
            assert.ok(await gone(), "gone on leaving, as before");
            assert.isTrue(pls[0].hasAttribute("title"), "its tooltip back");
            dropPlaces();
            const { menu, places: at } = await openMenu();
            await pointAt(at[0]);
            assert.deepEqual(await corner(), LIGHT, "fixture: light beside the menu");
            await turns("dark", DARK, "beside a menu: dark once the page is");
            assert.strictEqual(menu.state, "open", "the menu stays open");
        }
        finally { pv.setColorScheme("light"); await wvT.waitFor(() => !pv._iframeWindow.theme, 5000, 50); }
    });

    // Removed (MJT 2026-12-20 16:11): "a click still goes to the place" -- the click was the
    // section's place's own; a menu's place goes to it by its command (refs-cites.spec.js, the
    // card's column cases), and a press takes the picture away ("gone on a press").

    it("the reader's teardown drops its picture; the plugin's end its sheet", async function () {
        const pls = openPlaces();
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
