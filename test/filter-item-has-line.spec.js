/* global describe, it, before, beforeEach, after, assert, Zotero, Services, PathUtils, IOUtils, wvT */

// The "Item Has:" line itself, in the filter panel (MJT 2026-12-29, design option E: "an expand button that would add another
// line [...] It would stay opened until closed, so that it always appears useful and always hide when not needed";
// src/modules/filter-item-has.ts): its arrow beside the paperclip, its buttons, its chips. The rule: filter-item-has.spec.js.
// With WV_TEST_OUT: pictures in <WV_TEST_OUT>/itemhas/<state>-<width>-<light|dark>-z<major>.png, their measures beside them.
describe("Weavero — the Item Has line of the filter panel", function () {
    this.timeout(90000);
    const PREF = "weavero.filterItemHasOpen";
    const KINDS = ["attachmentPDF", "attachmentEPUB", "attachmentSnapshot", "attachmentImage", "attachmentVideo", "attachmentFile"];
    const SHOW = "Show the line that filters by the kinds of files an item has";
    let wv, win, doc;
    const popup = () => doc.getElementById("wv-filter-popup");
    const inner = () => popup().querySelector(".wv-filter-panel-inner");
    const q = (s) => inner().querySelector(s);
    const arrow = () => q(".wv-itemhas-arrow"), line = () => q(".wv-itemhas-line"), clip = () => q("[data-wv-dim='hasAttachment']");
    const kind = (k) => q(".wv-itemhas-line [data-wv-kind='" + k + "']");
    const click = (el, alt) => el.dispatchEvent(new win.MouseEvent("click", { bubbles: true, cancelable: true, button: 0, altKey: !!alt, view: win }));
    const bar = (w) => [...(w || win).document.querySelectorAll("#wv-filter-bar .wv-filter-chip")].map((c) => ["field", "op", "value"].map((s) => c.querySelector(".wv-chip-" + s).textContent).join(" "));
    const lists = () => { const g = wv._activeGroup(); return [g.itemFiles, g.itemFilesExclude]; };
    /** The buttons that are on: "+PDF", "-EPUB". */
    const on = () => [...inner().querySelectorAll(".wv-itemhas-line [data-wv-kind]")].filter((b) => b.dataset.selected || b.dataset.excluded).map((b) => (b.dataset.selected ? "+" : "-") + b.dataset.wvKind.slice(10));
    const close = async () => { const p = popup(); if (p && p.state !== "closed") p.hidePopup(); await wvT.waitFor(() => { const x = popup(); return !x || x.state === "closed"; }, 5000, 50); };
    async function open() {
        await close();
        wv._openFilterPanel();
        assert.isOk(await wvT.waitFor(() => { const x = popup(); return !!x && x.state === "open" && !!x.querySelector(".wv-filter-popup-headbar"); }, 10000, 50), "the filter panel opened");
        if (!clip()) wvT.absent("the paperclip tile");
    }

    before(function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        win = wvT.win(); doc = win.document;
    });
    beforeEach(async function () {
        await close();
        wv._clearAllFilters();
        Zotero.Prefs.set(PREF, false);   // never cleared: a pref without a default cannot be made again before a restart
        await open();
        if (!arrow()) wvT.absent("the arrow beside the paperclip");
    });
    after(async function () {
        await close();
        wv._clearAllFilters();
        Zotero.Prefs.set(PREF, false);
    });

    // KNOWN FLAW, on a Mac only (2027-01-01): Zotero gives every button there a margin of 0 -2px -1px (_button.scss), the paperclip keeps it: the
    // arrow lies over its last 2 px and ends 1 px higher. To go, with `into` and `lower`, when the paperclip's margin is repaired in filter-item-has.ts. Elsewhere: side by side.
    const into = () => (Zotero.isMac ? Math.max(-2, Math.min(0, parseFloat(win.getComputedStyle(clip()).marginInlineEnd) || 0)) : 0);
    const lower = () => (Zotero.isMac ? Math.max(-1, Math.min(0, parseFloat(win.getComputedStyle(clip()).marginBottom) || 0)) : 0);
    it("closed at first: the arrow touches the paperclip, and no line", function () {
        assert.isNull(line());
        assert.strictEqual(arrow().getAttribute("aria-expanded"), "false");
        assert.strictEqual(arrow().title, SHOW);
        const a = arrow().getBoundingClientRect(), c = clip().getBoundingClientRect();
        assert.closeTo(a.left, c.right + into(), 0.6, "side by side");
        if (lower()) assert.closeTo(a.height, c.height + lower(), 0.05, "as tall as the paperclip, less a Mac's 1 px");
        assert.deepEqual([a.width, lower() ? 0 : a.height], [17, lower() ? 0 : c.height], "17 px wide, as tall as the paperclip");
        assert.strictEqual(win.getComputedStyle(arrow(), "::after").content, "none", "no dot");
        const t = q(".wv-itemhas-tw").getBoundingClientRect();
        assert.closeTo(t.left + t.width / 2, a.left + a.width / 2, 0.5, "the chevron in the middle, across");
        assert.closeTo(t.top + t.height / 2, a.top + a.height / 2, 0.5, "and down");
    });

    it("a click opens the line, which stays until the next one", async function () {
        click(arrow());
        assert.isOk(line());
        assert.deepEqual([arrow().getAttribute("aria-expanded"), arrow().title], ["true", "Hide this line"]);
        assert.deepEqual([...line().querySelectorAll("button")].map((b) => b.dataset.wvKind), KINDS, "no web link, no linked file");
        assert.strictEqual(q(".wv-itemhas-words").textContent, "Item Has:");
        assert.strictEqual(q(".wv-itemhas-words").title, "Click: the item has one of these. Alt+click: the item has none of these.");
        assert.deepEqual(KINDS.map((k) => kind(k).title), [
            "PDF — items with at least one PDF file. Alt+click: items with no PDF file.",
            "EPUB — items with at least one EPUB file. Alt+click: items with no EPUB file.",
            "Snapshot — items with at least one snapshot. Alt+click: items with no snapshot.",
            "Image — items with at least one image file. Alt+click: items with no image file.",
            "Video — items with at least one video file. Alt+click: items with no video file.",
            "Other File — items with at least one file of another kind. Alt+click: items with no file of another kind."]);
        assert.isAtLeast(line().getBoundingClientRect().top, clip().getBoundingClientRect().bottom, "under the paperclip");
        assert.isAtMost(line().getBoundingClientRect().bottom, q("[data-wv-section='attachmentFileType']").getBoundingClientRect().top, "over the band of files");
        await open();
        assert.isOk(line(), "open again with the panel");
        assert.isTrue(Services.prefs.getBoolPref("extensions.zotero." + PREF), "written, so a restart finds it");
        click(arrow());
        assert.isNull(line());
        assert.strictEqual(arrow().title, SHOW);
        await open();
        assert.isNull(line(), "closed again with the panel");
        // The setting changed by another window's panel while this one was open: a click still does what its arrow shows.
        Zotero.Prefs.set(PREF, true);
        click(arrow());
        assert.isOk(line(), "closed here: a click opens it");
        Zotero.Prefs.set(PREF, false);
        click(arrow());
        assert.isNull(line(), "open here: a click closes it");
        assert.isFalse(Zotero.Prefs.get(PREF));
    });

    it("click and Alt+click, the two together, and their chips", function () {
        click(arrow());
        const steps = [
            ["attachmentPDF", false, ["+PDF"], ["Item has PDF"]],
            ["attachmentPDF", false, [], []],
            ["attachmentPDF", true, ["-PDF"], ["Item has no PDF"]],
            ["attachmentEPUB", true, ["-PDF", "-EPUB"], ["Item has none of PDF, EPUB"]],
            ["attachmentEPUB", true, ["-PDF"], ["Item has no PDF"]],
            // A plain click on an excluded one brings it back, the others stay (lib/tri-state.ts).
            ["attachmentEPUB", true, ["-PDF", "-EPUB"], ["Item has none of PDF, EPUB"]],
            ["attachmentEPUB", false, ["-PDF"], ["Item has no PDF"]],
            ["attachmentPDF", false, [], []],
            ["attachmentPDF", false, ["+PDF"], ["Item has PDF"]],
            ["attachmentEPUB", false, ["+PDF", "+EPUB"], ["Item has any of PDF, EPUB"]],
            ["attachmentEPUB", true, ["+PDF", "-EPUB"], ["Item has PDF", "Item has no EPUB"]],
        ];
        for (const [k, alt, want, chips] of steps) {
            click(kind(k), alt);
            assert.deepEqual([on(), bar()], [want, chips], (alt ? "Alt+" : "") + "click on " + k);
        }
        assert.isUndefined(clip().dataset.selected, "the paperclip is not lit");
        assert.isNull(q("[data-wv-section='attachmentFileType'] [data-selected], [data-wv-section='attachmentFileType'] [data-excluded]"), "nor the band of files");
    });

    it("closed with a filter on: it stays on, the arrow has a dot and says what", function () {
        click(arrow());
        click(kind("attachmentPDF"), true);
        click(arrow());
        assert.isNull(line());
        assert.deepEqual(bar(), ["Item has no PDF"]);
        assert.strictEqual(arrow().title, "On: Item has no PDF. Click to show the line.");
        const dot = win.getComputedStyle(arrow(), "::after");
        assert.deepEqual([dot.content, dot.width, dot.height], ["\"\"", "6px", "6px"]);
        click(arrow());
        assert.deepEqual([on(), arrow().title], [["-PDF"], "Hide this line"]);
        assert.strictEqual(win.getComputedStyle(arrow(), "::after").content, "none", "no dot while it is open");
        click(kind("attachmentEPUB"));
        click(arrow());
        assert.strictEqual(arrow().title, "On: Item has EPUB; Item has no PDF. Click to show the line.");
    });

    it("Clear turns the buttons off and leaves the line open; the × of a chip takes its own", function () {
        click(arrow());
        click(kind("attachmentPDF")); click(kind("attachmentEPUB"), true);
        doc.querySelectorAll("#wv-filter-bar .wv-filter-chip .wv-chip-remove")[1].click();
        assert.deepEqual([lists(), bar()], [[["attachmentPDF"], []], ["Item has PDF"]]);
        popup().querySelector(".wv-filter-popup-headbar .wv-filter-clear-btn").click();
        assert.deepEqual([lists(), on(), bar()], [[[], []], [], []]);
        assert.isOk(line(), "open still");
    });

    it("the line is the active group's", async function () {
        const g = (patch) => Object.assign(wv._emptyFilterGroup(), patch);
        click(arrow());
        wv._filterState = { groups: [g({ itemFiles: ["attachmentPDF"] }), g({ itemFilesExclude: ["attachmentEPUB"] })], activeGroupIndex: 1 };
        await open();
        assert.deepEqual(on(), ["-EPUB"]);
        click(kind("attachmentVideo"), true);
        assert.deepEqual(wv._filterState.groups.map((x) => [x.itemFiles, x.itemFilesExclude]), [[["attachmentPDF"], []], [[], ["attachmentEPUB", "attachmentVideo"]]]);
    });

    it("the band's PDF button says what its own Alt+click keeps", function () {
        const tip = (k) => q("[data-wv-section='attachmentFileType'] [data-item-type='" + k + "']").parentElement.title;
        assert.strictEqual(tip("attachmentPDF"), "PDF — PDF attachments. Alt+click: attachments of any other kind. For the items without a PDF, use the line under the paperclip.");
        assert.deepEqual([tip("attachmentEPUB"), tip("attachmentSnapshot")], ["EPUB", "Snapshot"], "the others unchanged");
    });

    it("from the keyboard: Alt+Enter is Alt+click, and the focus stays on the button", function () {
        click(arrow());
        kind("attachmentPDF").focus();
        kind("attachmentPDF").dispatchEvent(new win.KeyboardEvent("keydown", { key: "Enter", altKey: true, bubbles: true, cancelable: true }));
        assert.deepEqual(on(), ["-PDF"]);
        assert.strictEqual(doc.activeElement, kind("attachmentPDF"));
        arrow().focus();
        arrow().click();
        assert.strictEqual(doc.activeElement, arrow());
        const stops = [clip(), arrow()];
        assert.isTrue(stops.every((b) => b.localName === "button" && b.tabIndex === 0), "Tab stops, in order");
    });

    it("fits a wide and the narrowest panel, left to right and right to left", function () {
        click(arrow());
        const box = inner();
        const old = box.getAttribute("style");
        try {
            for (const dir of ["ltr", "rtl"]) for (const w of [316, 220]) {
                box.style.minWidth = box.style.maxWidth = w + "px"; box.style.direction = dir;
                const say = dir + " " + w + " px: ";
                const r = (el) => el.getBoundingClientRect(), b = r(box), words = r(q(".wv-itemhas-words")), band = r(q(".wv-itemhas-band")), c = r(clip()), a = r(arrow());
                for (const x of [words, band, a]) { assert.isAtLeast(x.left, b.left - 0.5, say + "inside"); assert.isAtMost(x.right, b.right + 0.5, say + "inside"); }
                if (w === 316) assert.isBelow(Math.abs(words.top + words.height / 2 - band.top - band.height / 2), 1.5, say + "the words beside the buttons");
                else assert.isAtMost(words.bottom, band.top + 0.5, say + "the words above the buttons");
                assert.isTrue(dir === "ltr" ? a.left >= c.right + into() - 0.6 : a.right <= c.left - into() + 0.6, say + "the arrow after the paperclip");
                assert.closeTo(a.top, c.top, 0.6, say + "on its line");
                assert.closeTo(dir === "ltr" ? b.right - band.right : band.left - b.left, 0, 12, say + "the buttons at the end");
            }
        }
        finally { if (old == null) box.removeAttribute("style"); else box.setAttribute("style", old); }
    });

    it("a feed has no paperclip, no arrow and no line", function () {
        Zotero.Prefs.set(PREF, true);
        const s = doc.createElementNS("http://www.w3.org/1999/xhtml", "div");
        wv._renderParentHasFieldsSection(doc, s, () => {}, true);
        assert.isOk(s.querySelector("[data-wv-dim='hasDOI']"), "fixture: the row is drawn");
        assert.isNull(s.querySelector(".wv-itemhas-arrow, .wv-itemhas-line, [data-wv-dim='hasAttachment']"));
    });

    it("two windows: the filters are apart, the open line is one setting", async function () {
        const B = await wvT.openMainWindow();
        try {
            assert.isOk(await wvT.waitFor(() => !!B.document.getElementById("wv-filter-bar"), 15000), "fixture: the other window's bar");
            const A = win;
            wv._wvWithFilterWin(A, () => { wv._activeGroup().itemFilesExclude = ["attachmentPDF"]; wv._renderFilterBar(); });
            Zotero.Prefs.set(PREF, true);
            const s = B.document.createElementNS("http://www.w3.org/1999/xhtml", "div");
            wv._wvWithFilterWin(B, () => { wv._renderFilterBar(); wv._renderParentHasFieldsSection(B.document, s, () => {}); });
            assert.isOk(s.querySelector(".wv-itemhas-line"), "open there too");
            assert.isNull(s.querySelector(".wv-itemhas-line [data-selected], .wv-itemhas-line [data-excluded]"), "nothing on there");
            assert.deepEqual([bar(A), bar(B)], [["Item has no PDF"], []]);
        }
        finally { B.close(); await wvT.waitFor(() => !Zotero.getMainWindows().includes(B), 8000); }
    });

    // For the eye (design review). An open panel is a window of its own, which drawSnapshot does not paint: a copy of its box,
    // under the same id, in the main window. The copy is held to the panel's own measures, so it shows what the panel shows.
    describe("pictures, light and dark (only with WV_TEST_OUT)", function () {
        const DARK = "ui.systemUsesDarkTheme", HTML = "http://www.w3.org/1999/xhtml";
        const dir = () => (Services.env.exists("WV_TEST_OUT") ? PathUtils.join(Services.env.get("WV_TEST_OUT"), "itemhas") : "");
        const PARTS = ["[data-wv-dim='hasAttachment']", ".wv-itemhas-arrow", ".wv-itemhas-tw", ".wv-itemhas-words", ".wv-itemhas-band", "[data-wv-section='attachmentFileType']"];
        /** Each part of the line in `box`: left, top, width, height from the box's corner. */
        const measures = (box) => {
            const b = box.getBoundingClientRect(), out = {};
            for (const p of PARTS) { const el = box.querySelector(p), r = el && el.getBoundingClientRect(); if (r) out[p] = [r.left - b.left, r.top - b.top, r.width, r.height].map((n) => Math.round(n * 100) / 100); }
            return out;
        };
        async function save(name, rect, more) {
            const bmp = await wvT.picture(win, rect, 2), c = /** @type {any} */ (doc.createElementNS(HTML, "canvas"));
            c.width = bmp.width; c.height = bmp.height;
            c.getContext("2d").drawImage(bmp, 0, 0);
            const bin = atob(c.toDataURL("image/png").split(",")[1]), bytes = new Uint8Array(bin.length);
            for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
            const file = PathUtils.join(dir(), name + "-z" + parseInt(Zotero.version, 10));
            await IOUtils.makeDirectory(dir(), { ignoreExisting: true });
            await IOUtils.write(file + ".png", bytes);
            await IOUtils.writeUTF8(file + ".json", JSON.stringify(more, null, 1));
        }
        async function shoot(name, width) {
            const box = inner();
            box.style.minWidth = box.style.maxWidth = width + "px";
            const cs = win.getComputedStyle(box), was = measures(box), host = /** @type {any} */ (doc.createElementNS(HTML, "div"));
            host.id = "wv-filter-popup";
            host.setAttribute("style", "position: fixed; left: 40px; top: 40px; z-index: 2147483647; padding: 8px; border-radius: 6px; border: 1px solid rgba(127,127,127,0.4); background: var(--material-sidepane, Menu);");
            for (const p of ["color", "font-family", "font-size", "font-weight", "line-height"]) host.style.setProperty(p, cs.getPropertyValue(p));
            const copy = box.cloneNode(true), from = box.querySelectorAll("input");
            copy.querySelectorAll("input").forEach((f, i) => { f.value = from[i].value; f.checked = from[i].checked; });
            // Each box of the copy takes the panel's own height: the window gives the same font another "normal" line (17.33 for
            // 16), which added up downwards, by the fonts of the computer (30 Dec).
            const src = box.querySelectorAll("*"), dst = copy.querySelectorAll("*");
            src.forEach((el, i) => {
                const h = el.getBoundingClientRect().height, d = win.getComputedStyle(el).display;
                if (!h || el.namespaceURI !== HTML || d === "inline" || d === "contents") return;
                dst[i].style.boxSizing = "border-box";
                dst[i].style.height = dst[i].style.minHeight = dst[i].style.maxHeight = h + "px";
            });
            const words = copy.querySelector(".wv-itemhas-words");
            if (words) words.style.lineHeight = was[".wv-itemhas-words"][3] + "px";
            host.append(copy);
            doc.documentElement.append(host);
            try {
                await wvT.sleep(300);   // fixed-wait: the copy's layout and the theme's repaint
                const now = measures(copy), r = host.getBoundingClientRect();
                await save(name, new win.DOMRect(r.left - 12, r.top - 12, r.width + 24, r.height + 24), { panel: was, copy: now });
                // Left, width and middle: a text's own line box is a pixel taller or not with the font (17.33 for 16, 30 Dec), around one middle.
                const at = ([left, top, width, height]) => [left, width, top + height / 2];
                assert.sameMembers(Object.keys(now), Object.keys(was), name + ": the same parts");
                for (const p of Object.keys(was)) at(was[p]).forEach((n, i) => assert.closeTo(at(now[p])[i], n, 1, name + ": the copy is the panel, " + p + ", " + ["left", "width", "middle"][i]));
            }
            finally { host.remove(); }
        }
        const made = [];
        after(async function () { await wvT.erase(...made); });

        it("the panel at 316 and 220 px, the line closed, open, with a choice, and closed over it; the list and its chips", async function () {
            if (!dir()) return;
            // The papers of the approved drawing, names invented.
            for (const [title, who, files] of /** @type {[string, string, string[]][]} */ ([
                ["Air film under a falling droplet", "Arden", ["pdf"]], ["Breakup of a slender jet", "Esmond", ["pdf", "html"]],
                ["Crown shapes in thin layers", "Corvin", ["html"]], ["Levelling of wet paint", "Jessop", ["epub"]],
                ["Nozzle shape and jet angle", "Farrow", ["web"]], ["Spreading on rough walls", "Dallow", []]])) {
                const p = await wvT.createItem("journalArticle", { title });
                p.setCreators([{ creatorType: "author", lastName: who, firstName: "A." }]);
                await p.saveTx({ skipSelect: true });
                made.push(p);
                for (const f of files) {
                    const a = /** @type {any} */ (new Zotero.Item("attachment"));
                    a.libraryID = p.libraryID; a.parentID = p.id;
                    a.attachmentLinkMode = Zotero.Attachments[f === "web" ? "LINK_MODE_LINKED_URL" : f === "html" ? "LINK_MODE_IMPORTED_URL" : "LINK_MODE_IMPORTED_FILE"];
                    a.attachmentContentType = { pdf: "application/pdf", html: "text/html", epub: "application/epub+zip", web: "text/html" }[f];
                    if (f === "web") a.setField("url", "https://example.invalid/nozzle"); else a.attachmentPath = "storage:a." + f;
                    a.setField("title", "wv file");
                    await a.saveTx({ skipSelect: true });
                }
            }
            try {
                for (const dark of [0, 1]) {
                    const tone = dark ? "dark" : "light";
                    Services.prefs.setIntPref(DARK, dark);
                    assert.isOk(await wvT.waitFor(() => win.matchMedia("(prefers-color-scheme: dark)").matches === !!dark, 3000, 50), "fixture: " + tone);
                    for (const w of [316, 220]) {
                        wv._clearAllFilters();
                        Zotero.Prefs.set(PREF, false);
                        await open();
                        await wvT.sleep(400);   // fixed-wait: the tag values load (async), then render (filter-suggest-lazy.spec.js)
                        await shoot("1-closed-" + w + "-" + tone, w);
                        click(arrow());
                        await shoot("2-open-" + w + "-" + tone, w);
                        click(kind("attachmentPDF"), true);
                        await shoot("3-no-pdf-" + w + "-" + tone, w);
                        click(arrow());
                        await shoot("4-closed-over-no-pdf-" + w + "-" + tone, w);
                    }
                    await close();
                    if (wv._wvRecentlyAddedItemIDs) wv._wvRecentlyAddedItemIDs.clear();   // what was just made stays ten seconds
                    await wv._applyItemsListFilter({ cascade: true, deliberate: true });
                    await wvT.sleep(800);   // fixed-wait: the rows drawn
                    const r = doc.getElementById("wv-filter-bar").getBoundingClientRect();
                    await save("5-list-" + tone, new win.DOMRect(r.left, r.top, r.width, 240), { chips: bar() });
                    assert.deepEqual(bar(), ["Item has no PDF"]);
                }
            }
            finally { Services.prefs.clearUserPref(DARK); }
        });
    });
});
