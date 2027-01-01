/* global describe, it, before, after, expect, Zotero, Components, wvT, PathUtils, IOUtils */

// Regression tests for the popup-panel infrastructure used by
// openCommentPopup / openRelationsPopup. These cover four bugs
// that surfaced when the popup was extended to work in the
// standalone reader window:
//
//   1. _resolvePopupWin — must derive the host window from the
//      anchor's ownerDocument so the popup lands in whatever
//      window the click came from. Hardcoding Zotero.getMainWindow()
//      breaks the standalone reader case.
//
//   2. Icon embedding — chrome:// URLs in <img src> are blocked by
//      the browser when the host doc is resource:// (e.g. the
//      reader's reader.html). Icons must be fetched via privileged
//      JS and embedded as data: URIs.
//
//   3. Outside-click dismiss — DOM mousedown events don't cross
//      document boundaries. The dismiss listener must be attached
//      to every document reachable in the window tree, not just
//      the popup's host doc.
//
//   4. Toggle on re-click — second click on the SAME anchor that
//      opened the popup should close it (matches stock dropdown /
//      popover behaviour). Tracked via panel._wvOpenedFor.
//
// History: regressions 1-3 were latent gaps that became visible in
// v0.8.1-dev.46+ when the popup was relocated into the reader's
// resource:// document. #4 was a missing feature, added in
// v0.8.1-dev.51. See also feedback_weavero_install_cache.md for
// the install / hot-reload workflow these tests run inside.

describe("Weavero — popup infrastructure", () => {
    let wv, lib;
    before(function () {
        wv = Zotero.Weavero && Zotero.Weavero.plugin;
        lib = Zotero.Weavero && Zotero.Weavero.lib;
        if (!wv || !lib) wvT.absent('!wv || !lib');
    });

    // -------- 1. _resolvePopupWin -----------------------------------

    describe("_resolvePopupWin()", () => {
        it("returns Zotero.getMainWindow() when opts is empty", () => {
            const win = wv._resolvePopupWin({});
            expect(win).to.equal(Zotero.getMainWindow());
        });

        it("returns Zotero.getMainWindow() when opts is undefined", () => {
            const win = wv._resolvePopupWin();
            expect(win).to.equal(Zotero.getMainWindow());
        });

        it("returns opts.win verbatim when supplied", () => {
            const fakeWin = {};
            const win = wv._resolvePopupWin({ win: fakeWin });
            expect(win).to.equal(fakeWin);
        });

        it("derives window from anchorNode.ownerDocument.defaultView.top", () => {
            const main = Zotero.getMainWindow();
            const anchor = main.document.body;
            const win = wv._resolvePopupWin({ anchorNode: anchor });
            // body.ownerDocument.defaultView is the main window; its
            // .top is itself (top-level chrome window).
            expect(win).to.equal(main);
        });

        it("falls back to main window when anchorNode lacks ownerDocument", () => {
            const win = wv._resolvePopupWin({ anchorNode: {} });
            expect(win).to.equal(Zotero.getMainWindow());
        });
    });

    // -------- 2. Icon embedding -------------------------------------

    describe("_makeItemTypeIcon() / _makeChromeIcon()", () => {
        let main, doc, savedCache;
        // The file-name checks read the src set SYNCHRONOUSLY, which is the
        // chrome URL only while the plugin's data-URI cache has no entry for
        // it: any earlier spec that drew the same icon (count-popups.spec,
        // 2026-10-22) turned these into order-dependent failures. Start from
        // an empty cache and put the session's back afterwards.
        before(() => {
            main = Zotero.getMainWindow();
            doc = main.document;
            savedCache = wv._iconDataUriCache;
            wv._iconDataUriCache = null;
        });
        after(() => {
            if (savedCache) wv._iconDataUriCache = Object.assign(savedCache, wv._iconDataUriCache || {});
        });

        it("converts camelCase data-item-type to kebab-case file name", () => {
            // Verify by reading the constructed src URL.
            const img = wv._makeItemTypeIcon(doc, main, "journalArticle");
            const src = img.getAttribute("src");
            expect(src).to.match(/journal-article\.svg$/);
        });

        it("preserves PDF / EPUB acronyms when camel→kebab converting", () => {
            // attachmentPDF must produce attachment-pdf.svg, not
            // attachment-p-d-f.svg (mirrors Zotero's reverse mapping
            // in scss/components/_item-tree.scss line 380).
            const pdf = wv._makeItemTypeIcon(doc, main, "attachmentPDF");
            expect(pdf.getAttribute("src")).to.match(/attachment-pdf\.svg$/);
            const epub = wv._makeItemTypeIcon(doc, main, "attachmentEPUB");
            expect(epub.getAttribute("src")).to.match(/attachment-epub\.svg$/);
        });

        it("leaves single-word names untouched (webpage stays webpage)", () => {
            const img = wv._makeItemTypeIcon(doc, main, "webpage");
            expect(img.getAttribute("src")).to.match(/webpage\.svg$/);
        });

        it("returns an <img> element with class wv-rel-icon", () => {
            const img = wv._makeItemTypeIcon(doc, main, "document");
            expect(img.tagName.toLowerCase()).to.equal("img");
            expect(img.className).to.include("wv-rel-icon");
        });

        it("uses light or dark theme based on prefers-color-scheme", () => {
            // From a cold cache: a cached icon comes back as its data: URL
            // (the next test), and any spec that drew this icon first warms
            // it -- the compat tier's plugin specs do, 2026-11-04.
            for (const k of Object.keys(wv._iconDataUriCache || {})) { if (/\/document\.svg$/.test(k)) delete wv._iconDataUriCache[k]; }
            const img = wv._makeItemTypeIcon(doc, main, "document");
            const src = img.getAttribute("src");
            // Must contain either 'light' or 'dark' folder segment.
            expect(src).to.match(/\/(light|dark)\/document\.svg$/);
        });

        it("falls back to a data: URL after async fetch (resource-doc safety net)",
            async function () {
            // The chrome:// URL is set synchronously, then a
            // privileged fetch replaces it with a data: URI so the
            // image actually loads inside resource:// documents.
            // Two calls with the same arg must hit the cache and
            // return the data: URI immediately.
            const first = wv._makeItemTypeIcon(doc, main, "document");
            // Wait for the async fetch to populate the cache.
            for (let i = 0; i < 30; i++) {
                if (first.getAttribute("src").startsWith("data:")) break;
                await new Promise(r => main.setTimeout(r, 50));
            }
            expect(first.getAttribute("src")).to.match(/^data:image\/svg\+xml/);
            // Second call: cached → src is data: URL synchronously.
            const second = wv._makeItemTypeIcon(doc, main, "document");
            expect(second.getAttribute("src")).to.match(/^data:image\/svg\+xml/);
        });
    });

    // -------- 3. Outside-click dismiss ------------------------------

    describe("_attachOutsideClickDismiss()", () => {
        let main, doc, panel;
        before(() => {
            main = Zotero.getMainWindow();
            doc = main.document;
            // Create a sentinel panel so the handler has something to
            // gate on. We don't actually attach it to the DOM —
            // _attachOutsideClickDismiss only reads panel.style.display
            // and panel.contains().
            panel = doc.createElementNS(
                "http://www.w3.org/1999/xhtml", "div");
            panel.style.display = "block";
        });

        it("returns a function (teardown handle)", () => {
            const teardown = wv._attachOutsideClickDismiss(
                panel, doc, main, () => {}
            );
            expect(typeof teardown).to.equal("function");
            teardown();
        });

        it("collects more than one document when chrome windows are open", () => {
            // We can't directly inspect the docs Set, but we can
            // verify behaviour: registering on multiple docs means
            // teardown removes listeners from multiple docs without
            // throwing. Smoke-test that no exception escapes.
            const teardown = wv._attachOutsideClickDismiss(
                panel, doc, main, () => {}
            );
            expect(() => teardown()).to.not.throw();
        });

        it("uses window-mediator (NOT win.parent) to walk up", () => {
            // Regression note: an earlier draft used hostWin.parent
            // to walk up to top. In Zotero 10's reader, the iframe's
            // parent === self (process-isolated), so the walk
            // terminated immediately and PDF-iframe clicks didn't
            // dismiss the popup. The implementation now uses
            // nsIWindowMediator. Lock that contract by spot-checking
            // the source -- since 2026-10-20 the walk is
            // lib/dismiss.ts wvReachableDocs, which the method calls.
            const src = lib.wvReachableDocs.toString();
            expect(src).to.include("nsIWindowMediator");
            expect(wv._attachOutsideClickDismiss.toString()).to.include("wvReachableDocs");
        });

        it("uses a separate 'visited' set so collectDown recurses into already-added docs", () => {
            // Regression: the previous implementation early-returned
            // when a doc was already in the set, skipping iframe
            // recursion if the doc had been added by the walk-up
            // step. The fix tracks visited separately. Assert by
            // checking source for both `docs` and `visited` Sets.
            const src = lib.wvReachableDocs.toString();
            expect(src).to.include("visited");
            expect(src).to.include("docs");
        });
    });

    // -------- 4. Toggle on re-click ---------------------------------

    describe("popup toggle (_wvOpenedFor)", () => {
        it("openCommentPopup early-returns when same anchor opens twice",
            async function () {
            const main = Zotero.getMainWindow();
            const doc = main.document;
            // Zotero's main window is XUL: doc.body is NULL. Use
            // documentElement (the <window> root) as a stable anchor
            // — any non-null node works for the toggle's identity
            // check. (Don't try doc.body — early test versions did
            // and the toggle never fired because the anchor was null,
            // making opts.anchorNode falsy.)
            const anchor = doc.documentElement;
            // First open.
            wv.openCommentPopup("test comment", { anchorNode: anchor });
            /** @type {any} */
            const panel = doc.getElementById("weavero-panel");
            expect(panel).to.exist;
            expect(panel.style.display).to.equal("block");
            expect(panel._wvOpenedFor).to.equal(anchor);
            // Second open with same anchor → toggle close.
            wv.openCommentPopup("test comment", { anchorNode: anchor });
            expect(panel.style.display).to.equal("none");
            // Cleanup
            try { panel.hidePopup(); } catch (e) {}
        });

        it("openRelationsPopup early-returns when same anchor opens twice",
            async function () {
            // Need a real annotation item with isAnnotation()  - skip
            // this test if there's no convenient one; the logic is
            // identical to openCommentPopup (verified by source).
            const src = wv.openRelationsPopup.toString();
            expect(src).to.include("_wvOpenedFor");
            expect(src).to.include("hidePopup");
        });

        it("dismiss handler skips when mousedown lands on the opener anchor", () => {
            // Regression: without this skip, the icon click sequence
            // was: mousedown → outside-click handler closes popup →
            // click → toggle-check sees panel hidden → re-opens
            // popup. Net effect: no apparent change. The skip lets
            // the click handler run cleanly and toggle-close. The skip
            // lives in lib/dismiss.ts wvOutsideClick since 2026-10-20.
            const src = lib.wvOutsideClick.toString();
            expect(src).to.include("_wvOpenedFor");
            expect(wv._attachOutsideClickDismiss.toString()).to.include("wvOutsideClick");
        });
    });

    // -------- 4b. The collections funnel's panel ----------------------

    // The funnel above the collections pane (coll-funnel.ts, 1.3.0-collfunnel.1): its panel is
    // the CHILD of a type="menu" toolbarbutton, as the items filter's -- a click opens it, the
    // next closes it, a click outside or Escape closes it, all Zotero's own -- and it keeps
    // Gecko's autohide (no noautohide: nothing of the toolbar is part of it). A chip's click
    // redraws it in place, open.
    describe("the collections funnel's panel", () => {
        // Review 2026-11-28 (M): the in-place check compared one query with itself, nothing in
        // between -- it could not fail. Now the panel is opened and a chip clicked between them.
        // The Feeds tab off, set explicitly: on (its default since 2026-12-06) the Collections tab's
        // tree leaves the feeds out, and the funnel draws no Feeds chip (feeds-tab.spec.js).
        it("is its button's child, a type=\"menu\" toggle, auto-hiding; a chip redraws it in place, open", async function () {
            this.timeout(20000);
            await wvT.withPref("weavero.leftTabFeeds", false, async () => {
                const main = Zotero.getMainWindow();
                const btn = lib.wvViewEl(main.document, "zotero-collections-toolbar").querySelector(".wv-cf-tb-button");
                expect(btn, "the funnel button").to.exist;
                expect(btn.getAttribute("type")).to.equal("menu");
                /** @type {any} */
                const panel = btn.querySelector(":scope > panel");
                expect(panel, "its panel, a child of the button").to.exist;
                expect(panel.hasAttribute("noautohide"), "Gecko's own outside-click dismissal").to.equal(false);
                const was = wv._wvCfCapture(main);
                // The funnel sits at the end of the collections search field, and beside the magnifier only
                // while a filter is on (1.3.0-searchfunnel, "one magnifier, the funnel in the field"): with the
                // search closed and nothing filtered it has no frame to open a panel from. Until
                // 1.3.0-dev.118 the panel was opened on a closed search; now the search is opened first, as
                // its magnifier opens it.
                const bar = btn.parentNode;
                const field = bar.querySelector("[id^='zotero-collections-search']"), sbtn = bar.querySelector("[id^='zotero-tb-collections-search']");
                const hidden = () => main.getComputedStyle(btn).display === "none";
                try {
                    if (hidden()) {
                        expect(field && sbtn, "the collections search box and its magnifier").to.be.ok;
                        await wvT.sleep(400);   // fixed-wait: the magnifier swallows a click for 350 ms after a close (pane.ts)
                        sbtn.click();
                        expect(await wvT.waitFor(() => field.classList.contains("visible") || null, 5000, 50), "the collections search opened").to.be.ok;
                    }
                    expect(hidden(), "the funnel shown: a panel opens from it").to.equal(false);
                    panel.openPopup(btn, "", 0, 0, false, false);   // "": its own position, as a press opens it (cfPlace)
                    expect(await wvT.waitFor(() => panel.state === "open" || null, 5000, 50), "the panel opened").to.be.ok;
                    const inner = panel.querySelector(".wv-cf-inner");
                    const chip = inner.querySelector(".wv-cf-chip[data-cf-row='kinds'][data-cf-value='feeds']");
                    expect(chip, "the Feeds chip").to.exist;
                    chip.dispatchEvent(new main.MouseEvent("click", { bubbles: true, cancelable: true, button: 0, altKey: true }));
                    await wvT.sleep(250);
                    expect(panel.state, "still open after a chip's click").to.equal("open");
                    expect(panel.querySelector(".wv-cf-inner"), "one content box, redrawn in place").to.equal(inner);
                    const again = inner.querySelector(".wv-cf-chip[data-cf-row='kinds'][data-cf-value='feeds']");
                    expect(again && again.getAttribute("data-excluded"), "redrawn from the new state").to.equal("true");
                }
                finally {
                    try { panel.hidePopup(); } catch (e) {}
                    try { await wv._wvCfRestore(main, was || null); } catch (e) {}
                    try { if (field && field.classList.contains("visible")) { field.value = ""; field.blur(); main.ZoteroPane.hideCollectionSearch(); } } catch (e) {}
                }
            });
        });
    });

    // -------- 4c. The Researchers funnel's panel -----------------------

    // The funnel at the end of the Researchers tab's search (people-table.ts, MJT 2026-12-02: "Add Weavero
    // funnel to filter here"). Its panel is NOT the funnel's child: the tab's root, the funnel with it, is
    // drawn again at every change, so the panel hangs on the tab's box and takes the new funnel after each
    // redraw. Contracts: the host window is the funnel's own; a tile redraws the panel in place, open, on the
    // new funnel; it has no filter state of its own (a value chosen in it shows in the left pane's Browse by,
    // and the other way round); a second click on the funnel closes; a press outside closes, a press inside
    // -- its own scrollbar parts included (wvWithin) -- does not. Invented records only.
    describe("the Researchers funnel's panel", function () {
        this.timeout(60000);
        let main, doc;
        const PREFS = ["people.show", "people.filters", "people.columns", "people.pane"];
        const storePath = () => PathUtils.join(Zotero.DataDirectory.dir, "weavero", "people.json");
        const root = () => wv._wvPeopleRootOf(main);
        const q = (sel) => { const r = root(); return r ? r.querySelector(sel) : null; };
        const funnel = () => q("#wv-pp-rfunnel");
        const panel = () => /** @type {any} */ (doc.getElementById("wv-pp-rfilter-popup"));
        const tile = (key, val) => Array.from(panel().querySelectorAll("[data-wv-pp-rfkey='" + key + "']")).find((b) => (val == null ? true : b.getAttribute("data-wv-pp-rfval") === val));
        const click = (el, opts) => el.dispatchEvent(new main.MouseEvent("click", Object.assign({ bubbles: true, cancelable: true, button: 0 }, opts || {})));
        const press = (el) => el.dispatchEvent(new main.MouseEvent("mousedown", { bubbles: true, cancelable: true, button: 0 }));
        const L = (fact, value) => ({ fact, value, source: "me", status: "chosen" });

        before(async function () {
            for (const m of ["_wvPeopleTabOpen", "_wvPeopleViewOf", "_wvPeopleCreate", "_wvPeopleRFilterToggle", "_wvPeopleRFilterSync", "_wvPeopleRFilterClose"]) wvT.method(m);
            main = Zotero.getMainWindow(); doc = main.document;
            for (const k of PREFS) { try { Zotero.Prefs.clear("weavero." + k); } catch (e) {} }
            try { await IOUtils.remove(storePath(), { ignoreAbsent: true }); } catch (e) {}
            wv._wvPeopleDB = null;
            await wv._wvPeopleLoad();
            const a = await wv._wvPeopleCreate("Testalpha", "Ann");
            a.lines.push(L("institution", "Univ. One"), L("country", "FR"), L("orcid", "0000-0002-0000-0081"));
            a.tags = ["wv-test-tag"];
            const b = await wv._wvPeopleCreate("Testbeta", "Bob");
            b.lines.push(L("institution", "Univ. Two"), L("country", "NL"));
            const c = await wv._wvPeopleCreate("Testgamma", "Cy");
            c.lines.push(L("institution", "Univ. Two"));
            await wv._wvPeopleSave([a, b, c]);
            wv._wvPeopleTabOpen(main, {});
            const v = wv._wvPeopleViewOf(main);
            v.sel = null; v.view = "table"; v.filter = "all"; v.fix = null; v.q = ""; v.ff = {}; v.tagSel = []; v.browseOpen = ["institution"];
            wv._wvPeopleTabRender(main);
            expect(await wvT.waitFor(() => (funnel() ? true : null), 8000, 40), "the funnel").to.be.ok;
        });

        after(async function () {
            try { wv._wvPeopleRFilterClose(main); } catch (e) {}
            try { wv._wvPeopleTabClose(main); } catch (e) {}
            try { for (const r of wv._wvPeopleAllSync().slice()) await wv._wvPeopleRemove(r.id); } catch (e) {}
            try { await IOUtils.remove(storePath(), { ignoreAbsent: true }); } catch (e) {}
            wv._wvPeopleDB = null;
            for (const k of PREFS) { try { Zotero.Prefs.clear("weavero." + k); } catch (e) {} }
            try { const ZT = main.Zotero_Tabs; ZT.select(ZT._tabs.find((t) => String(t.type).startsWith("library")).id); } catch (e) {}
        });

        it("opens in the funnel's own window, under it; one panel: the on/off filters, a section per value filter, the tags", async function () {
            expect(panel(), "closed at first").to.equal(null);
            const f = funnel();
            // Through the button's own command (review 2026-12-02: the block called the toggle directly and passed
            // with the button's listener gone).
            f.doCommand();
            const p = await wvT.waitFor(() => panel(), 3000, 30);
            expect(p, "the panel").to.exist;
            expect(p.ownerDocument, "the funnel's document").to.equal(f.ownerDocument);
            expect(p.parentNode, "on the tab's box, outside the root a redraw replaces").to.equal(root().parentNode);
            expect(root().contains(p)).to.equal(false);
            expect(main.getComputedStyle(p).scrollbarColor, "its scrollbar follows the theme (popup-scrollbars.spec.js)").to.not.equal("auto");
            expect([f.getAttribute("open"), f.getAttribute("aria-expanded"), f.hasAttribute("tooltiptext")]).to.deep.equal(["true", "true", false]);
            const pr = p.getBoundingClientRect(), fr = f.getBoundingClientRect();
            expect(pr.top, "under the funnel").to.be.at.least(fr.bottom);
            expect(Math.abs(pr.right - fr.right), "its end on the funnel's").to.be.at.most(9);
            expect(Array.from(p.querySelectorAll("[data-wv-pp-fsec]")).map((s) => s.getAttribute("data-wv-pp-fsec")),
                "the sections: no section for a value nobody has").to.deep.equal(["toggles", "institution", "country", "tags"]);
            expect(Array.from(p.querySelectorAll("[data-wv-pp-fsec='toggles'] [data-wv-pp-rfkey]")).map((b) => b.getAttribute("data-wv-pp-rfkey")),
                "every on/off filter of the list").to.deep.equal(lib.WV_PP_TOGGLES.slice());
            expect(tile("institution", "Univ. Two").querySelector(".wv-pp-fn").textContent, "a value's count").to.equal("2");
            expect(tile("tags", "wv-test-tag"), "the tag selector's tag").to.exist;
            // The panel's one place for its gestures, a tag's too (psplit140 cut 6): the tiles' tooltips carry their facts only.
            expect(p.querySelector(".wv-filter-top-hint").textContent).to.equal("Alt+click to exclude; tags cannot be excluded");
            expect(tile("institution", "Univ. Two").getAttribute("title"), "a tile's facts only").to.equal("Univ. Two (2)");
            for (const b of Array.from(p.querySelectorAll("[data-wv-pp-rfkey]"))) expect(String(b.getAttribute("title")), "no gesture in a tile's tooltip").to.not.match(/click/i);
            // The keyboard starts in the panel.
            expect(doc.activeElement, "the focus in the panel at its opening").to.equal(p);
        });

        it("Escape closes it from wherever the focus is -- the panel, the search -- before the search hears it; the focus stays on a tile pressed from the keyboard", async function () {
            // A tile pressed: drawn again with the focus back on it (before, the focused tile was removed).
            const t0 = tile("country", "NL");
            t0.focus();
            click(t0);
            expect(await wvT.waitFor(() => (wv._wvPeopleTableIds(main).length === 1 ? true : null), 4000, 30), "filtered by the tile").to.be.ok;
            expect(t0.isConnected, "the tile was drawn again").to.equal(false);
            expect(doc.activeElement, "the focus on the same tile, drawn again").to.equal(tile("country", "NL"));
            click(tile("country", "NL"));
            expect(await wvT.waitFor(() => (wv._wvPeopleTableIds(main).length === 3 ? true : null), 4000, 30), "cleared again").to.be.ok;
            // Escape with the focus in the panel.
            const esc = (el) => el.dispatchEvent(new main.KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
            esc(doc.activeElement || panel());
            expect(panel(), "Escape in the panel closes it").to.equal(null);
            expect(doc.activeElement, "the focus back on the funnel").to.equal(funnel());
            // Escape with the caret in the search: the panel closes, the search keeps its text.
            funnel().doCommand();
            expect(await wvT.waitFor(() => panel(), 3000, 30), "open again").to.exist;
            const s = q(".wv-pp-search");
            const input = s && (s.inputField || s.querySelector("input") || s);
            input.focus();
            input.value = "Test";
            esc(input);
            expect(panel(), "Escape in the search closes the panel").to.equal(null);
            expect(input.value, "and does not clear the search").to.equal("Test");
            input.value = "";
            input.dispatchEvent(new main.Event("input", { bubbles: true }));
            // Closed: its Escape listener on the window went with it.
            expect(!!(main._wvListen && main._wvListen["lazy:pp-rfilter-esc"]), "no Escape listener left on the window").to.equal(false);
            funnel().doCommand();
            expect(await wvT.waitFor(() => panel(), 3000, 30), "open for the next test").to.exist;
        });

        it("a tag's tile: a click selects it, Alt+click does nothing (a tag is never excluded), the panel's hint says so", async function () {
            const tagTile = () => tile("tags", "wv-test-tag");
            // psplit140 cut 6: the tile says its facts, the panel's top hint says the gesture once.
            expect(tagTile().getAttribute("title"), "the tag and its count").to.equal("wv-test-tag (1)");
            expect(panel().querySelector(".wv-filter-top-hint").textContent, "the hint").to.include("cannot be excluded");
            click(tagTile(), { altKey: true });
            await wvT.sleep(60);
            expect(wv._wvPeopleViewOf(main).tagSel, "Alt+click selected nothing").to.deep.equal([]);
            expect(wv._wvPeopleTableIds(main).length, "the table as it was").to.equal(3);
        });

        it("a tile redraws it in place, open, on the new funnel; the state is the list's own: Browse by, the pills and the dot show it", async function () {
            const p = panel();
            const f0 = funnel();
            click(tile("institution", "Univ. Two"));
            expect(await wvT.waitFor(() => (wv._wvPeopleTableIds(main).length === 2 ? true : null), 4000, 30), "the table filtered").to.be.ok;
            expect(panel(), "the same panel, still open").to.equal(p);
            expect(f0.isConnected, "the funnel was drawn again").to.equal(false);
            expect(p._wvAnchor, "re-anchored on the new funnel").to.equal(funnel());
            expect([funnel().getAttribute("open"), funnel().classList.contains("wv-pp-rfunnel-active")]).to.deep.equal(["true", true]);
            expect(main.getComputedStyle(funnel().querySelector(".wv-pp-rfunnel-dot")).display, "the dot").to.equal("block");
            expect(tile("institution", "Univ. Two").getAttribute("data-selected"), "redrawn from the new state").to.equal("true");
            expect(JSON.parse(String(Zotero.Prefs.get("weavero.people.filters"))), "the list's own filters").to.deep.equal({ institution: ["Univ. Two"] });
            expect(q(".wv-pp-side [data-wv-pp-fkey='institution'][data-wv-pp-fval='Univ. Two']").getAttribute("data-state"), "the left pane's Browse by").to.equal("in");
            expect(q(".wv-pp-factive [data-wv-pp-fkey='institution']"), "its pill above the table").to.exist;
            // The other way round: Browse by's Alt+click shows in the panel (a click event alone: no press dismisses it here).
            click(q(".wv-pp-side [data-wv-pp-fkey='institution'][data-wv-pp-fval='Univ. One']"), { altKey: true });
            expect(await wvT.waitFor(() => (panel() && tile("institution", "Univ. One").getAttribute("data-excluded") === "true" ? true : null), 4000, 30), "excluded there, shown here").to.be.ok;
            // Clear: everything off, the panel stays.
            const cleared = async (why) => {
                click(panel().querySelector("[data-wv-pp-rfclear]"));
                expect(await wvT.waitFor(() => (wv._wvPeopleTableIds(main).length === 3 ? true : null), 4000, 30), why).to.be.ok;
                expect(panel(), "still open").to.equal(p);
                expect([wv._wvPeopleViewOf(main).tagSel.length, funnel().classList.contains("wv-pp-rfunnel-active"), String(Zotero.Prefs.get("weavero.people.filters"))]).to.deep.equal([0, false, "{}"]);
            };
            await cleared("the list's filters cleared");
            // A tag: the tag selector's own selection; it lights the funnel too.
            click(tile("tags", "wv-test-tag"));
            expect(await wvT.waitFor(() => (wv._wvPeopleTableIds(main).length === 1 ? true : null), 4000, 30), "the table, by the tag").to.be.ok;
            expect(wv._wvPeopleViewOf(main).tagSel, "the tag selector's selection").to.deep.equal(["wv-test-tag"]);
            expect(q(".wv-pp-tagsel [data-wv-pp-tag='wv-test-tag']").getAttribute("aria-checked"), "in the tag selector").to.equal("true");
            expect([tile("tags", "wv-test-tag").getAttribute("data-selected"), funnel().classList.contains("wv-pp-rfunnel-active")]).to.deep.equal(["true", true]);
            await cleared("the tags cleared too");
        });

        it("a press inside it never closes it; a second click on the funnel closes; a press outside closes; a page opened closes it", async function () {
            expect(panel(), "open from the test before").to.exist;
            // Inside: a tile, and the panel's own scrollbar part (not retargeted for a real press: the handler gets it as its target).
            press(panel().querySelector(".wv-filter-opt"));
            expect(panel(), "a press on a tile").to.exist;
            expect(lib.wvWithin(panel(), panel().querySelector(".wv-filter-options")), "wvWithin tells inside").to.equal(true);
            // The funnel itself: the press is kept for its click, which closes.
            press(funnel());
            expect(panel(), "a press on the funnel does not dismiss").to.exist;
            funnel().doCommand();
            expect(await wvT.waitFor(() => (panel() ? null : true), 3000, 30), "the second click closes").to.be.ok;
            expect([funnel().hasAttribute("open"), funnel().getAttribute("aria-expanded"), funnel().getAttribute("tooltiptext")]).to.deep.equal([false, "false", "Filter researchers"]);
            // Outside.
            wv._wvPeopleRFilterToggle(funnel());
            const p1 = panel();
            expect(p1).to.exist;
            expect(p1._wvDismissOff, "its dismisser").to.be.a("function");
            press(q(".wv-pp-main"));
            expect(panel(), "a press outside closes").to.equal(null);
            expect(p1._wvDismissOff, "the dismisser taken off with it").to.equal(null);
            // A page: no funnel on screen any more.
            wv._wvPeopleRFilterToggle(funnel());
            expect(panel()).to.exist;
            wv._wvPeopleTableOpen(main, wv._wvPeopleTableIds(main)[0], false);
            expect(await wvT.waitFor(() => (q(".wv-pp-main[data-wv-pp-record]") ? true : null), 4000, 30), "the page").to.be.ok;
            expect(panel(), "closed with the table").to.equal(null);
        });

        // Merge review 2026-12-04 (trial1202): the panel's window-level Escape listener acted in
        // any tab. Open, then Ctrl+Tab to the library: an Escape there (its quick search) was
        // swallowed and the focus sent to the funnel of the hidden People tab.
        it("Escape in another tab: the panel's listener leaves it alone; back in the People tab, Escape closes it", async function () {
            const ZT = main.Zotero_Tabs;
            const people = wv._wvPeopleTabOf(main);
            const libTab = ZT._tabs.find((t) => String(t.type).startsWith("library"));
            expect(people && libTab, "fixture: the People tab and a library tab").to.be.ok;
            const v = wv._wvPeopleViewOf(main);
            v.sel = null; v.view = "table";
            ZT.select(people.id);
            wv._wvPeopleTabRender(main);
            expect(await wvT.waitFor(() => (funnel() ? true : null), 8000, 40), "the table's funnel").to.be.ok;
            funnel().doCommand();
            expect(await wvT.waitFor(() => panel(), 3000, 30), "open").to.exist;
            const esc = (el) => el.dispatchEvent(new main.KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
            try {
                ZT.select(libTab.id);
                expect(await wvT.waitFor(() => (ZT.selectedID === libTab.id ? true : null), 3000, 30), "the library tab selected").to.be.ok;
                const qs = doc.getElementById("zotero-tb-search");
                const target = (qs && (qs.inputField || qs.querySelector("input"))) || doc.documentElement;
                const before = target.value;
                esc(target);
                expect(panel(), "an Escape in the library tab leaves the People tab's panel alone").to.exist;
                expect(doc.activeElement === funnel(), "the focus not sent to the hidden funnel").to.equal(false);
                if (before !== undefined) expect(target.value, "the quick search as it was").to.equal(before);
                ZT.select(people.id);
                expect(await wvT.waitFor(() => (ZT.selectedID === people.id ? true : null), 3000, 30), "back in the People tab").to.be.ok;
                esc(panel());
                expect(panel(), "Escape there closes it").to.equal(null);
            }
            finally {
                try { wv._wvPeopleRFilterClose(main); } catch (e) {}
            }
        });
    });

    // -------- 5. No tooltip over an open popup ------------------------

    // MJT 2026-11-03 (screenshot: an annotation row's Related icon clicked,
    // its "1 Related" tooltip drawn over the popup's header): "avoid having
    // the tooltip appear on top of that window". While the popup is open, a
    // tooltip whose trigger is outside it is refused at its popupshowing
    // (the pointer still rests on the icon that opened it); the popup's own
    // titles keep theirs. FAILED on 1.0.0-beta.2-dev.2.
    describe("no tooltip over an open popup", () => {
        it("a tooltip from outside the open popup is refused, one from inside it and any once it is closed shown", function () {
            expect(wv._wvPanelTooltipVeto, "the veto").to.be.a("function");
            const main = Zotero.getMainWindow();
            const doc = main.document;
            const anchor = doc.documentElement;
            wv.openCommentPopup("test comment", { anchorNode: anchor });
            /** @type {any} */
            const panel = doc.getElementById("weavero-panel");
            try {
                expect(panel.style.display).to.equal("block");
                const outside = doc.getElementById("zotero-items-tree") || doc.documentElement;
                expect(wv._wvPanelTooltipVeto(doc, outside), "a trigger outside the popup").to.equal(true);
                expect(wv._wvPanelTooltipVeto(doc, panel.firstElementChild || panel), "a trigger inside it").to.equal(false);
                expect(lib.wvListenKeys(doc).map((k) => k.key), "wired on the document").to.include("lazy:panelTooltip:popupshowing");
            }
            finally { try { panel.hidePopup(); } catch (e) {} }
            expect(wv._wvPanelTooltipVeto(doc, doc.documentElement), "the popup closed").to.equal(false);
        });
    });

    // Review of dev.358, 2026-12-27 (M5): the popup that follows its anchor was kept inside the size the
    // window had when it opened.
    describe("an open popup when its window gets smaller", () => {
        it("it is moved inside the window's new size", async function () {
            const main = Zotero.getMainWindow(), doc = main.document;
            const own = /** @type {PropertyDescriptor} */ (Object.getOwnPropertyDescriptor(main, "innerWidth")), full = main.innerWidth;
            const anchor = doc.createElementNS("http://www.w3.org/1999/xhtml", "div");
            anchor.style.cssText = "position:fixed;top:120px;right:4px;width:10px;height:10px;";
            doc.documentElement.appendChild(anchor);
            /** @type {any} */
            let panel = null;
            try {
                wv.openCommentPopup("WV-TEST an invented comment", { anchorNode: anchor });
                panel = doc.getElementById("weavero-panel");
                const right = () => panel.getBoundingClientRect().right;
                expect(right(), "fixture: at the right edge").to.be.within(full - 60, full);
                Object.defineProperty(main, "innerWidth", { configurable: true, get: () => full - 200 });
                main.dispatchEvent(new main.Event("resize"));
                await wvT.waitFor(() => right() <= full - 200, 3000);
                expect(right(), "inside the smaller window").to.be.at.most(full - 200);
            }
            finally {
                Object.defineProperty(main, "innerWidth", own);
                // Zotero stacks its panes under 930 px, and only a resize puts them back (set-lists, split-stacked: Zotero 10.0.11, 2027-01-01).
                main.dispatchEvent(new main.Event("resize"));
                if (panel) panel.hidePopup();
                anchor.remove();
            }
        });
    });
});
