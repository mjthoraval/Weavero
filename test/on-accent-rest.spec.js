/* global describe, it, before, after, assert, Zotero, Services, PathUtils, IOUtils, wvT */

// White was forced on the accent outside the researcher pages too (accwhite361, 2026-12-30; test/on-accent.spec.js, whose rule and
// accents these are): the reader's bookmarks and filters, its Done beside a pin, the dialogs' first button, the library's
// bookmark filters and the ∩ of selected collections, the ticks of List all Tabs and the current tab in a reader window's.
// Each thing is made here with its own classes, in its own document: --color-accent is set anew in the reader's page. At rest
// and under the pointer, light and dark.
//
// With WV_TEST_OUT: <WV_TEST_OUT>/on-accent-rest/<where>-<accent>-<light|dark>-z<major>.png and <where>-z<major>.txt, on a tree of
// before too.

describe("Weavero — text and marks on the accent, outside the researcher pages, are readable whatever the accent", function () {
    this.timeout(120000);
    let wv, win, att, reader;
    const DARK = "ui.systemUsesDarkTheme", made = [], H = "http://www.w3.org/1999/xhtml";
    const ACCENTS = { system: "", blue: "#4072e5", cyan: "#00ddff", orange: "#e95420", yellow: "#ffd500", grey: "#808080", black: "#000000", white: "#ffffff" };

    // A color as it is painted, whatever its form (a relative color computes to color(xyz-d65 ...)).
    let pen = null;
    const rgba = (color) => {
        if (!pen) { const c = win.document.createElementNS(H, "canvas"); c.width = c.height = 1; pen = c.getContext("2d", { willReadFrequently: true }); }
        pen.clearRect(0, 0, 1, 1);
        pen.fillStyle = "#010203";
        pen.fillStyle = color;
        pen.fillRect(0, 0, 1, 1);
        const d = pen.getImageData(0, 0, 1, 1).data;
        return [d[0], d[1], d[2], d[3] / 255];
    };
    const css = (el, pseudo) => el.ownerDocument.defaultView.getComputedStyle(el, pseudo || null);
    const over = (c, bg) => bg.map((v, i) => c[i] * c[3] + v * (1 - c[3]));
    const lum = (c) => { const [r, g, b] = c.map((v) => v / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
    const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
    /** The contrast of `color` with the ground of `box`, `alpha` its opacities, the box's own brightness counted. */
    const contrast = (color, box, alpha) => {
        const f = css(box).filter, m = /^brightness\(([\d.]+)\)$/.exec(f), k = m ? Number(m[1]) : 1;
        assert.isTrue(!!m || f === "none", "fixture: a filter this file can count: " + f);
        const ground = rgba(css(box).backgroundColor).slice(0, 3), ink = rgba(color), lit = (c) => c.map((v) => Math.min(255, v * k));
        return ratio(lit(over([ink[0], ink[1], ink[2], ink[3] * alpha], ground)), lit(ground));
    };
    const make = (doc, tag, cls, parent, attrs = {}, text = "") => {
        const e = doc.createElementNS(H, tag);
        e.className = cls;
        for (const k of Object.keys(attrs)) e.setAttribute(k, attrs[k]);
        if (text) e.textContent = text;
        parent.appendChild(e);
        return e;
    };
    const stage = (doc, parent) => {
        const s = make(doc, "div", "", parent, { style: "position: fixed; inset: 0 auto auto 0; z-index: 2147483647; width: 260px; padding: 8px; display: flex; flex-wrap: wrap; gap: 8px; background: Canvas; color: CanvasText;" });
        made.push(s);
        return s;
    };
    const out = async (name, bytes) => {
        const dir = Services.env.get("WV_TEST_OUT") ? PathUtils.join(Services.env.get("WV_TEST_OUT"), "on-accent-rest") : "";
        if (!dir) return;
        await IOUtils.makeDirectory(dir, { createAncestors: true });
        const [stem, ext] = name.split("."), path = PathUtils.join(dir, stem + "-z" + String(Services.appinfo.version).split(".")[0] + "." + ext);
        if (typeof bytes === "string") await IOUtils.writeUTF8(path, bytes); else await IOUtils.write(path, bytes);
    };
    const shot = async (name, s) => {
        if (!Services.env.get("WV_TEST_OUT")) return;
        const w = s.ownerDocument.defaultView, r = s.getBoundingClientRect();
        const bmp = await w.browsingContext.currentWindowGlobal.drawSnapshot(new win.DOMRect(r.left + w.scrollX, r.top + w.scrollY, r.width, r.height), 1, "white");
        const c = win.document.createElementNS(H, "canvas");
        c.width = bmp.width; c.height = bmp.height;
        c.getContext("2d").drawImage(bmp, 0, 0);
        const blob = await new Promise((res) => c.toBlob(res, "image/png"));
        await out(name + ".png", new Uint8Array(await blob.arrayBuffer()));
    };

    /** Each of `things` ([what, its box with the accent, its texts and marks: an element, or [element, pseudo, property]]) on every accent. */
    async function measure(where, s, things, pictures = true) {
        const low = [], told = [], at0 = make(s.ownerDocument, "span", "", s, { style: "background: var(--color-accent, transparent);" });
        try {
            for (const dark of [0, 1]) {
                Services.prefs.setIntPref(DARK, dark);
                await wvT.sleep(400);   // fixed-wait: the theme settles.
                for (const name of Object.keys(ACCENTS)) {
                    if (ACCENTS[name]) s.style.setProperty("--color-accent", ACCENTS[name]); else s.style.removeProperty("--color-accent");
                    const at = where + ", " + name + "-" + (dark ? "dark" : "light");
                    if (!ACCENTS[name]) told.push(at + ": the accent is " + css(at0).backgroundColor);
                    for (const [what, box, texts] of things) for (const hover of [false, true]) {
                        if (hover) win.InspectorUtils.addPseudoClassLock(box, ":hover"); else win.InspectorUtils.clearPseudoClassLocks(box);
                        const ground = rgba(css(box).backgroundColor), when = at + ", " + what + (hover ? ", under the pointer" : "");
                        // Until accwhite361 a dialog's first button went grey under the pointer, its text still white.
                        if (hover && ground[3] <= 0.99) { low.push(when + ": its ground is gone, " + ground[3].toFixed(2)); continue; }
                        assert.isAbove(ground[3], 0.99, when + ": fixture, it has its ground");
                        if (name === "cyan") assert.isTrue(ground[1] > ground[0] + 60 && ground[2] > ground[0] + 60, when + ": fixture, the ground is the accent's: " + ground);
                        for (const t of texts) {
                            const [el, pseudo, prop] = Array.isArray(t) ? t : [t, null, "color"];
                            let alpha = 1;
                            for (let e = el; e && e !== s; e = e.parentElement) alpha *= Number(css(e).opacity);
                            const k = contrast(css(el, pseudo)[prop], box, alpha), line = when + (el === box ? "" : " ." + el.className) + " " + k.toFixed(2);
                            told.push(line);
                            if (k < 4.5) low.push(line);
                        }
                    }
                    for (const [, box] of things) win.InspectorUtils.clearPseudoClassLocks(box);
                    if (pictures) await shot(where + "-" + name + "-" + (dark ? "dark" : "light"), s);
                }
            }
        }
        finally { Services.prefs.clearUserPref(DARK); }
        await out(where + ".txt", told.join("\n") + "\n");
        assert.deepEqual(low, [], "4.5:1 at least");
    }
    /** A tick of List all Tabs: its mark is a border of its ::after. */
    const tick = (doc, parent) => { const t = make(doc, "button", "wv-tabs-menu-library-tick", parent, { "data-selected": "true" }); return ["a library's tick", t, [[t, "::after", "borderRightColor"]]]; };

    before(async function () {
        wv = wvT.plugin();
        for (const m of ["_bmEnsurePopupStyles", "_bmEnsureEditDialogStyles", "_wvReaderShowPin"]) wvT.method(m);
        win = wvT.win();
        att = await wvT.createTestPDFItem("wv-on-accent");
        reader = await wvT.openReaderTab(att.id);
        assert.isOk(await wvT.waitFor(() => reader._iframeWindow.document.getElementById("wv-reader-panels-style"), 20000, 50), "fixture: our sheet in the reader's page");
    });

    after(function () {
        try { Services.prefs.clearUserPref(DARK); } catch (e) {}
        for (const e of made) { try { e.remove(); } catch (x) {} }
        try { wv._wvPinRemove(reader._internalReader._primaryView._iframeWindow.document, { force: true }); } catch (e) {}
        try { wvT.closeReaderTab(reader); } catch (e) {}
    });

    it("the reader's page: the bookmarks' scope, the chips and the pin of the filters, a day of the calendar, a dialog's first button", async function () {
        const doc = reader._iframeWindow.document, s = stage(doc, doc.body), all = [];
        const one = (what, tag, cls, attrs, text) => { const e = make(doc, tag, cls, s, attrs, text); all.push([what, e, [e]]); return e; };
        one("the scope", "button", "wv-bm-scope-btn wv-bm-scope-active", {}, "Library");
        one("a chip", "span", "wv-bm-chip selected", {}, "Tag");
        one("the filters' pin", "button", "wv-bm-chip-pin wv-bm-chip-pin-on", {}, "P");
        one("a day", "button", "wv-rf-cal-day", { "data-selected": "true" }, "12");
        one("a day of the next month", "button", "wv-rf-cal-day wv-dim", { "data-selected": "true" }, "1");
        one("a dialog's first button", "button", "wv-bm-url-dialog-btn wv-bm-url-dialog-btn-primary", {}, "OK");
        await measure("reader", s, all);
    });

    it("the page of the PDF: Done beside a pin being placed", async function () {
        const page = () => reader._internalReader._primaryView._iframeWindow.document, done = () => page().querySelector(".wv-reader-pin-approve");
        // A page drawn anew takes its pin away: once more then.
        for (let n = 0; n < 4 && !done(); n++) {
            wv._wvReaderShowPin(reader, { pageIndex: 0, rects: [[100, 500, 101, 501]] }, undefined, { approve: { label: "Done", onClick() {} } });
            await wvT.waitFor(done, 5000, 30);
            await wvT.sleep(300);   // fixed-wait: it must still be there.
        }
        assert.isOk(done(), "fixture: the pin with Done");
        const b = done();
        await measure("pdf", b.parentElement, [["Done", b, [b]]], false);
    });

    it("the main window: the bookmarks' filter chips, the edit dialog's Save, the ∩ of selected collections, a tick of List all Tabs", async function () {
        const doc = win.document, had = !!doc.getElementById("wv-bookmarks-style"), all = [], s = stage(doc, doc.documentElement);
        wv._bmEnsurePopupStyles(doc);
        wv._bmEnsureEditDialogStyles(doc);
        try {
            const box = make(doc, "div", "", s, { id: "wv-bookmarks-chip-inner" }), chip = make(doc, "span", "wv-bm-chip selected", box, {}, "Tag");
            all.push(["a chip", chip, [chip]]);
            const save = make(doc, "button", "wv-bm-editdlg-btn wv-bm-editdlg-btn-primary", s, {}, "Save");
            all.push(["Save", save, [save]]);
            const head = make(doc, "div", "cell library-header", s), both = make(doc, "button", "wv-collset-btn", head, { "data-selected": "true" }, "∩");
            all.push(["the ∩", both, [both, make(doc, "span", "wv-collset-count", both, {}, ": 2")]]);
            all.push(tick(doc, s));
            await measure("main", s, all);
        }
        finally { if (!had) { const st = doc.getElementById("wv-bookmarks-style"); if (st) st.remove(); } }
    });

    it("a reader window's List all Tabs: the current tab, its annotation count and its pin, a tick", async function () {
        const pdf = await wvT.createTestPDFItem("wv-on-accent-win"), prefs0 = {};
        for (const k of ["weavero.enableTabsAndWindows", "weavero.compactTitleBar", "weavero.compactTitleBarReader"]) { prefs0[k] = Zotero.Prefs.get(k); Zotero.Prefs.set(k, true); }
        let rw = null;
        try {
            const r = /** @type {any} */ (await Zotero.Reader.open(pdf.id, null, { openInWindow: true }));
            rw = r && r._window;
            assert.isOk(rw, "fixture: a reader window");
            await r._initPromise;
            const b = await wvT.waitFor(() => rw.document.querySelector(".wv-window-tablist-btn"), 15000, 100);
            assert.isOk(b, "fixture: its List all Tabs button");
            b.click();
            const list = await wvT.waitFor(() => { const p = rw.document.getElementById("wv-window-tablist-panel"); return p && p.state === "open" ? p.querySelector("#wv-wtl-list") : null; }, 5000, 50);
            assert.isOk(list, "fixture: its list open");
            const doc = rw.document, s = make(doc, "div", "", list);
            // The current tab's row has the class alone; the one the arrow keys are on has the attribute.
            const row = (what, cls, attrs) => {
                const r = make(doc, "div", cls, s, attrs);
                return [what, r, [make(doc, "span", "wv-wtl-row-title", r, {}, "Paper"), make(doc, "span", "wv-tabs-menu-anncount", r, {}, "3"), make(doc, "span", "wv-tabs-menu-pin-icon", r, {}, "P")]];
            };
            await measure("readerwindow", s, [row("the current tab", "row selected", {}), row("the row the arrow keys are on", "row", { "data-selected": "true" }), tick(doc, s)], false);
        }
        finally {
            for (const k of Object.keys(prefs0)) { if (prefs0[k] === undefined) Zotero.Prefs.clear(k); else Zotero.Prefs.set(k, prefs0[k]); }
            try { if (rw) rw.close(); } catch (e) {}
        }
    });
});
