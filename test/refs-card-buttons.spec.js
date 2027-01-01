/* global describe, it, before, beforeEach, after, afterEach, assert, Zotero, wvT, PathUtils, IOUtils, Components, Services */
// The reference card's new button line (DEC-55, Weavero 1.3.8; MJT 2026-12-17):
//   - 13:24 "move the in In My Library to the same line as the opening buttons, left aligned, so
//     that it is more clear that it is a button opening something": the card has no library line
//     any more; the button line under the abstract starts with the library button (the library's
//     icon and its name, "My Library"; without "In" / "Only in" since 2026-12-18 16:48), a click
//     away from the copy there;
//   - 2026-12-18 15:42 "Also use the same colors as in the right-click menu options": every button
//     wears its entry's icon in the items list's right-click menu, in that menu's colour -- but the
//     library button, back to the collections pane's library icon in colour (16:45);
//   - 13:26 several libraries: the button's name is the FIRST library (the citing paper's when it
//     holds a copy, else the shown copy) and "+N ▾" opens a small "Show in Library" menu of all of
//     them, each with its icon; a long name is cut with "…", whole in the tooltip;
//   - 13:22 "the buttons for Show Online, View in Library and Open in an External Viewer in that
//     popup. With options in the settings to choose which of the 6 open options to show. All by
//     default": New Tab, Split View, New Window, View Online, External Viewer, in this order (Zotero's
//     item menu: locateMenu.js ViewOptions; MJT 2026-12-18 15:42), each
//     behind a tick (five: the sixth, View in Library, is the library button), then Copy As ▾;
//     only the buttons that work for the item (no PDF / EPUB: no open buttons, no External
//     Viewer; no URL and no DOI: no View Online);
//   - 2026-12-18 16:52-16:53 "+N ▾" is a button of its own, 4 px from the library button; a press
//     elsewhere on the card closes an open "+N ▾" or Copy As ▾ menu and leaves the card;
//   - 16:54 the library of the paper being read is marked: "this library" after its name in the "+N"
//     menu, "(this paper's library)" in the tooltips;
//   - the keys: Left / Right and Tab / Shift+Tab walk the line, Enter, Space or Right opens "+N ▾"
//     as it opens Copy As ▾, Escape closes it.
// The review of card138 (2026-12-17 20:44) added: the five
// ticks hang on no switch (the Feeds card uses this menu with Relations off, F1); "+1" reads "1 other
// library" (F3); the library button's accessible name is its words (F5); View Online with no main
// window (F4); two libraries of one name stay two (F6).
// 2026-12-19 06:55 (MJT, "You haven't added the option to open the attachment in an external viewer"):
// each attachment's row below the card has the buttons that apply to a file, in the same order -- New
// Tab, Split View, New Window, External Viewer (a PDF or EPUB) --, behind the same ticks; no View Online
// there, which opens the paper's page, not the file.
// Nothing is opened on the test machine: Zotero.launchFile, ZoteroPane.loadURI and Show in Library
// are recorders for the duration of a test.
describe("Weavero — references: the card's button line, the library button and the open buttons (DEC-55)", function () {
    this.timeout(120000);
    let wv, win, doc, zp;
    const made = [];
    let group, groupLong, sameA, sameB;
    let citing, withPdf, withPdfPdf, threeU, threeG, threeL, onlyG, twoG1, twoG2, fullL, fullG, noFile, nothing, linkOnly, sameG1, sameG2;
    let several, sOwn, sPdf, sEpub, sSnap, sCsv;
    let calls = [];
    let orig = /** @type {any} */ ({});
    const ACTS = ["tab", "split", "window", "online", "viewer"];
    const PREF = { tab: "referencesCardTab", split: "referencesCardSplit", window: "referencesCardWindow", online: "referencesCardOnline", viewer: "referencesCardExternal" };
    const LONG = "Drop Impact Analysis Reading Group of the Laboratory of Hydrodynamics";
    // weavero-menu-copy-as in the six languages.
    const COPY_AS = ["Kopieren als", "Copy As", "Copiar como", "Copier comme", "Copia come", "复制为"];

    async function article(fields, libraryID) {
        const it = new Zotero.Item("journalArticle");
        it.libraryID = libraryID || Zotero.Libraries.userLibraryID;
        for (const [k, v] of Object.entries(fields)) it.setField(k, v);
        it.setCreators([{ creatorType: "author", lastName: "Oguz", firstName: "H. N." }]);
        await it.saveTx();
        made.unshift(it);
        return it;
    }
    async function pdfOf(parent) {
        const dir = PathUtils.join(PathUtils.tempDir, "wv-card138-" + Date.now() + "-" + Math.floor(Math.random() * 1e6));
        await IOUtils.makeDirectory(dir);
        const path = PathUtils.join(dir, "Main text.pdf");
        await IOUtils.writeUTF8(path, wvT.minimalPDFBytes());
        const att = await Zotero.Attachments.importFromFile({ file: Zotero.File.pathToFile(path), parentItemID: parent.id });
        att.attachmentContentType = "application/pdf";
        await att.saveTx();
        made.unshift(att);
        try { await IOUtils.remove(dir, { recursive: true }); } catch (e) {}
        return att;
    }
    /** A stored file under `parent`, of the type given. */
    async function fileOf(parent, name, type) {
        const dir = PathUtils.join(PathUtils.tempDir, "wv-card138-" + Date.now() + "-" + Math.floor(Math.random() * 1e6));
        await IOUtils.makeDirectory(dir);
        const path = PathUtils.join(dir, name);
        await IOUtils.writeUTF8(path, "WV-TEST " + name);
        const att = await Zotero.Attachments.importFromFile({ file: Zotero.File.pathToFile(path), parentItemID: parent.id });
        att.attachmentContentType = type;
        await att.saveTx();
        made.unshift(att);
        try { await IOUtils.remove(dir, { recursive: true }); } catch (e) {}
        return att;
    }
    async function makeGroup(name) {
        const g = new Zotero.Group();
        let id = Zotero.Utilities.rand(10000, 1000000);
        while (Zotero.Groups.get(id)) id = Zotero.Utilities.rand(10000, 1000000);
        Object.assign(g, { id, name, description: "", editable: true, filesEditable: true, version: Zotero.Utilities.rand(1000, 10000), archived: false });
        await g.saveTx();
        return g;
    }

    /** A reader's stand-in in the main window, its paper in My Library; `split`: Split applies (the
     *  library pane's stand-in, cited-by.ts _wvCbSecCtx). */
    const ctxOf = (split) => split ? { wvLib: true, itemID: citing.id, _window: win, tabID: null, type: "pdf" } : { _window: win, itemID: citing.id, tabID: null };
    /** The open windows, the active one named: a window another spec left open or active takes the keys and closes
     *  the menu (macOS, Zotero 10: 1.3.11's CI of 2026-12-23, 1.3.12's of 2026-12-27). */
    function windowsNow() {
        const href = (w) => { try { return w === win ? "the main window" : String(w.location.href); } catch (e) { return "?"; } };
        const out = [], active = /** @type {any} */ (Services.focus.activeWindow), en = Services.wm.getEnumerator(null);
        while (en.hasMoreElements()) {
            const w = /** @type {any} */ (en.getNext());
            out.push(href(w) + (w.closed ? " (closed)" : "") + (w.document && w.document.hidden ? " (hidden)" : ""));
        }
        return "active window: " + (active ? href(active) : "none") + "; open: " + out.join(", ");
    }
    /** The main window active again: focus() until it is; false after 3 s. */
    const mainActive = async () => !!(await wvT.waitFor(() => Services.focus.activeWindow === win || (win.focus(), null), 3000, 100));
    /** The menu, the main window active under it. Opened again, three times at most, only when another window came to
     *  the front meanwhile: a menu that does not open under the active main window is a failure at once. */
    async function openMenu(items, ctx) {
        const btn = doc.getElementById("tab-bar-container") || doc.documentElement, lost = [];
        for (let attempt = 1; ; attempt++) {
            const old = doc.getElementById("wv-refs-menu");
            if (old) await closeMenu(old);
            await mainActive();
            // The front lost, even for a moment, is the window system's doing, not the menu's.
            let away = Services.focus.activeWindow !== win;
            const onAway = (e) => { if (e.target === win || e.target === doc) away = true; };
            win.addEventListener("deactivate", onAway, true);
            let m = null;
            try {
                wv._wvRefsMenu(ctx || ctxOf(true), items.map(i => i.id), "none", btn);
                m = await wvT.waitFor(() => { const p = doc.getElementById("wv-refs-menu"); return p && p.state === "open" ? p : null; }, 5000, 20);
                await wvT.sleep(100);   // fixed-wait: the menu's first layout settles (refs-menu-children.spec.js openMenu)
                if (Services.focus.activeWindow !== win) {
                    away = true;
                    await mainActive();
                    await wvT.sleep(150);   // fixed-wait: a window that comes to the front can close its menu a few ms later.
                }
            }
            finally { win.removeEventListener("deactivate", onAway, true); }
            if (m && m.isConnected && m.state === "open") return m;
            lost.push(windowsNow());
            assert.ok(away && attempt < 3, "the menu on screen: " + JSON.stringify(lost));
        }
    }
    async function closeMenu(m) {
        try {
            for (const s of Array.from(m.querySelectorAll("menupopup")).reverse()) {
                if (s.state !== "open" && s.state !== "showing") continue;
                s.hidePopup();
                await wvT.waitFor(() => s.state === "closed" || null, 3000, 20);
            }
        } catch (e) {}
        try { m.hidePopup(); } catch (e) {}
        await wvT.waitFor(() => !doc.getElementById("wv-refs-menu"), 3000, 20);
    }
    const actOf = (el) => el.getAttribute("data-wv-refs-act");
    const rowOf = (m) => m.querySelector("menugroup.wv-refs-btn-row");
    const acts = (m) => Array.from(rowOf(m).children).map(actOf);
    const plain = (s) => String(s || "").replace(/[\u2068\u2069]/g, "");
    /** An attachment's entry in the menu, and its row's buttons (none: a plain entry). */
    const attEntry = (m, it) => m.querySelector('[data-wv-refs-act="child"][data-wv-refs-child="' + it.id + '"]');
    const attBtns = (m, it) => { const e = attEntry(m, it); return e && e.parentElement.localName === "menugroup" ? Array.from(e.parentElement.querySelectorAll(":scope > menuitem.wv-refs-att-btn")) : []; };
    const libBtn = (m) => rowOf(m).querySelector(':scope > menuitem[data-wv-refs-act="library"]');
    const moreBtn = (m) => rowOf(m).querySelector(':scope > menu[data-wv-refs-act="libraries"]');
    const labelEl = (el) => Array.from(el.querySelectorAll(":scope > .menu-text, :scope > .menu-highlightable-text")).find(l => win.getComputedStyle(l).display !== "none");
    const L = () => wvT.lib();
    const userLibName = () => /** @type {any} */ (Zotero.Libraries.get(Zotero.Libraries.userLibraryID)).name;

    /** A trusted key in the main window (the popup manager takes no scripted key). */
    function key(k) {
        const Cc = Components.classes, Ci = Components.interfaces;
        const t = Cc["@mozilla.org/text-input-processor;1"].createInstance(Ci.nsITextInputProcessor);
        if (!t.beginInputTransactionForTests(win)) throw new Error("text input processor busy");
        const codes = { ArrowDown: 40, ArrowUp: 38, ArrowLeft: 37, ArrowRight: 39, Enter: 13, Tab: 9, Escape: 27, " ": 32 };
        const ev = new win.KeyboardEvent("", { key: k, code: k === " " ? "Space" : k, keyCode: codes[k] });
        t.keydown(ev);
        t.keyup(ev);
    }
    /** Scripted pointer events at the middle of `el` (Gecko's menu code takes them as a pointer's). */
    function pointer(el, types) {
        const r = el.getBoundingClientRect();
        for (const type of types) el.dispatchEvent(new win.MouseEvent(type, { bubbles: true, cancelable: true, view: win, button: 0, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 }));
    }
    /** The highlighted entry of `m`'s button line, once it stops moving. */
    async function settled(m) {
        let last = "", same = 0;
        for (let i = 0; i < 25 && same < 4; i++) {
            await wvT.sleep(50);
            const a = rowOf(m).querySelector(":scope > [_moz-menuactive]");
            const now = a ? actOf(a) : "";
            same = now === last ? same + 1 : 0;
            last = now;
        }
        return last;
    }
    async function highlight(_m, el) {
        for (let i = 0; i < 20 && !el.hasAttribute("_moz-menuactive"); i++) { pointer(el, ["mousemove"]); await wvT.sleep(50); }
        assert.ok(el.hasAttribute("_moz-menuactive"), "fixture: " + actOf(el) + " highlighted");
    }

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        wvT.method("_wvRefsMenu");
        wvT.method("_wvRefsLibButtons");
        win = Zotero.getMainWindow(); doc = win.document; zp = win.ZoteroPane;
        // What an earlier spec left open would come to the front over the menus here.
        const left = () => ["zotero:reader", "zotero:note"].flatMap((t) => { const out = [], en = Services.wm.getEnumerator(t); while (en.hasMoreElements()) out.push(/** @type {any} */ (en.getNext())); return out.filter((w) => !w.closed); });
        for (const w of left()) { try { w.close(); } catch (e) {} }
        await wvT.waitFor(() => !left().length || null, 10000, 50);
        orig = { loadURI: zp.loadURI, launchFile: Zotero.launchFile, split: Zotero.Prefs.get("weavero.enableSplitView") };
        Zotero.Prefs.set("weavero.enableSplitView", true);
        if (!Zotero.Users.getCurrentUserID()) await Zotero.Users.setCurrentUserID(1);
        if (!Zotero.Users.getName(Zotero.Users.getCurrentUserID())) await Zotero.Users.setName(Zotero.Users.getCurrentUserID(), "Name");
        group = await makeGroup("wv-card-group");
        groupLong = await makeGroup(LONG);
        citing = await article({ title: "WV-TEST card buttons, the citing paper", date: "2026" });
        // One library, a PDF and a URL: every button.
        withPdf = await article({ title: "Surface-tension effects in the contact of liquid surfaces", date: "1989", publicationTitle: "Journal of Fluid Mechanics",
            url: "https://example.org/wv-card-oguz", abstractNote: "The process by which two surfaces of the same liquid establish contact is studied." });
        withPdfPdf = await pdfOf(withPdf);
        // Three libraries: My Library (the citing paper's), and two groups.
        threeU = await article({ title: "WV-TEST three libraries", date: "2001", DOI: "10.5555/wv.card.three", abstractNote: "The process by which two surfaces of the same liquid establish contact, as when two drops collide or raindrops fall on water, is studied. ".repeat(8) });
        threeG = await article({ title: "WV-TEST three libraries", date: "2001", DOI: "10.5555/wv.card.three" }, group.libraryID);
        threeL = await article({ title: "WV-TEST three libraries", date: "2001", DOI: "10.5555/wv.card.three" }, groupLong.libraryID);
        // Only in a group with a long name.
        onlyG = await article({ title: "WV-TEST only in a group", date: "2002", DOI: "10.5555/wv.card.only" }, groupLong.libraryID);
        // In two groups, not in My Library (the citing paper's).
        twoG1 = await article({ title: "WV-TEST two groups", date: "2006", DOI: "10.5555/wv.card.twog" }, group.libraryID);
        twoG2 = await article({ title: "WV-TEST two groups", date: "2006", DOI: "10.5555/wv.card.twog" }, groupLong.libraryID);
        // The fullest line: a long library name, another library, a PDF and a page.
        fullL = await article({ title: "WV-TEST every button", date: "2008", DOI: "10.5555/wv.card.full" }, groupLong.libraryID);
        fullG = await article({ title: "WV-TEST every button", date: "2008", DOI: "10.5555/wv.card.full" }, group.libraryID);
        await pdfOf(fullL);
        // No file, a DOI: View Online only.
        noFile = await article({ title: "WV-TEST no file", date: "2003", DOI: "10.5555/wv.card.nofile" });
        // No file, no URL, no DOI.
        nothing = await article({ title: "WV-TEST nothing to open", date: "2004" });
        // A PDF and a linked page, no URL and no DOI of its own: Zotero's View Online takes the
        // link's URL (locateMenu.js, any attachment's URL), the tab menu's rule only the best's.
        linkOnly = await article({ title: "WV-TEST a PDF and a link", date: "2005" });
        await pdfOf(linkOnly);
        await /** @type {any} */ (Zotero.Attachments).linkFromURL({ url: "https://example.org/wv-card-linked", parentItemID: linkOnly.id, title: "Data page" });
        // Every kind of file under one item that also has a page: a PDF, an EPUB, a snapshot, a table.
        several = await article({ title: "WV-TEST several files", date: "2009", url: "https://example.org/wv-card-several" });
        // The card's own file (Zotero's best: the oldest PDF), then a second PDF.
        sOwn = await pdfOf(several);
        sOwn.setField("dateAdded", "2020-01-01 10:00:00");
        await sOwn.saveTx();
        sPdf = await pdfOf(several);
        sEpub = await fileOf(several, "Book edition.epub", "application/epub+zip");
        sSnap = await fileOf(several, "Publisher page.html", "text/html");
        sCsv = await fileOf(several, "Table S1.csv", "text/csv");
        // Two groups of the same name, each holding a copy, none in My Library (the review's F6).
        sameA = await makeGroup("wv-card-same");
        sameB = await makeGroup("wv-card-same");
        sameG1 = await article({ title: "WV-TEST same-named groups", date: "2007", DOI: "10.5555/wv.card.same" }, sameA.libraryID);
        sameG2 = await article({ title: "WV-TEST same-named groups", date: "2007", DOI: "10.5555/wv.card.same" }, sameB.libraryID);
    });

    /** The main, reader and note windows open now (Zotero 11 opens a document's window as a main window). */
    const docWindows = () => ["zotero:reader", "zotero:note", "navigator:browser"].flatMap((t) => { const out = [], en = Services.wm.getEnumerator(t); while (en.hasMoreElements()) out.push(/** @type {any} */ (en.getNext())); return out.filter((w) => !w.closed); });
    let atCase = new Set();

    // The main window active before each case; every failure says the windows, whichever assertion failed.
    beforeEach(async function () {
        atCase = new Set(docWindows());
        await mainActive();
        const t = /** @type {any} */ (this.currentTest), fn = t && t.fn;
        if (!fn || fn._wvNamesWindows) return;
        t.fn = async function () {
            const atStart = windowsNow();
            try { return await fn.call(this); }
            catch (/** @type {any} */ e) {
                if (e && /Error/.test(String(e.name))) { try { e.message += " [" + windowsNow() + "; at the start, " + atStart + "]"; } catch (x) {} }
                throw e;
            }
        };
        t.fn._wvNamesWindows = true;
    });

    afterEach(async function () {
        zp.loadURI = orig.loadURI;
        Zotero.launchFile = orig.launchFile;
        for (const k of ["_wvRefsShowInLibrary", "_wvMayLaunchExternal", "_wvAttachmentIconURL"]) delete wv[k];
        // A window a failed case opened would cover the main window in the next ones (macOS, 1.3.13's CI of 2026-12-28).
        const extra = () => docWindows().filter((w) => !atCase.has(w));
        for (const w of extra()) { try { w.close(); } catch (e) {} }
        await wvT.waitFor(() => !extra().length || null, 10000, 50);
    });

    after(async function () {
        const p = doc && doc.getElementById("wv-refs-menu");
        if (p) await closeMenu(p);
        Zotero.Prefs.set("weavero.enableSplitView", orig.split === undefined ? true : orig.split);
        await wvT.erase(...made);
        for (const g of [group, groupLong, sameA, sameB]) { try { if (g) await g.eraseTx(); } catch (e) {} }
    });

    it("one library: the card has no library line; ONE line -- the library button at its start, then New Tab, Split View, New Window, View Online, External Viewer and Copy As at its end", async function () {
        const m = await openMenu([withPdf]);
        try {
            const card = m.querySelector(".wv-refs-card");
            assert.ok(card, "the card");
            assert.isNull(card.querySelector(".wv-refs-card-lib"), "no library line in the menu's card");
            assert.deepEqual(acts(m), ["library", ...ACTS, "copy-as"], "the line's buttons, in Zotero's order");
            const lib = libBtn(m);
            assert.equal(plain(lib.getAttribute("label")), userLibName(), "the library's name alone (MJT 2026-12-18 16:48)");
            assert.match(String(lib.getAttribute("image")), /^chrome:\/\/zotero\/skin\/collection-tree\/16\/(light|dark)\/library\.svg$/, "My Library's icon, in colour");
            assert.equal(plain(lib.getAttribute("tooltiptext")), "Show in " + userLibName() + " (this paper's library)", "its tooltip names the action, the library, and that it is the paper's own");
            assert.equal(plain(lib.getAttribute("aria-label")), "In " + userLibName(), "a screen reader says the sentence, with the words on screen in it (review F5)");
            assert.equal(lib.getAttribute("data-wv-refs-copy"), String(withPdf.id));
            assert.isNull(moreBtn(m), "one library: no +N");
            // Words, tooltips and Zotero's icons on the two new buttons.
            const viewer = rowOf(m).querySelector('[data-wv-refs-act="viewer"]'), online = rowOf(m).querySelector('[data-wv-refs-act="online"]');
            assert.equal(viewer.getAttribute("tooltiptext"), L().wvStr("weavero-refs-act-viewer", null, "title"));
            assert.equal(online.getAttribute("tooltiptext"), L().wvStr("weavero-refs-act-online", null, "title"));
            assert.match(String(viewer.getAttribute("image")), /^chrome:\/\/zotero\/skin\/item-type\/16\/(light|dark)\/attachment-pdf\.svg$/, "the PDF's icon, as the items list's Open in External Viewer");
            assert.equal(online.getAttribute("image"), "chrome://zotero/skin/16/universal/globe.svg", "Zotero's View Online icon (_menu.scss view-online)");
            for (const u of [viewer.getAttribute("image"), online.getAttribute("image"), lib.getAttribute("image")]) {
                assert.include(String(await Zotero.File.getContentsFromURLAsync(u)), "<svg", "the icon's file is there: " + u);
            }
            // One line: every button on the same row, the library at the start, the rest at the end.
            const row = rowOf(m).getBoundingClientRect();
            const rects = Array.from(rowOf(m).children).map(c => c.getBoundingClientRect());
            const mid = (r) => r.top + r.height / 2;
            for (const [i, r] of rects.entries()) assert.approximately(mid(r), mid(rects[0]), 1, "on one line: " + acts(m)[i]);
            const cs = win.getComputedStyle(rowOf(m));
            assert.approximately(rects[0].left - row.left, parseFloat(cs.paddingLeft), 1, "the library button at the line's start");
            assert.approximately(row.right - rects[rects.length - 1].right, parseFloat(cs.paddingRight), 1, "Copy As at its end");
            assert.isAbove(rects[1].left - rects[0].right, 8, "a gap between the library button and the open buttons");
            assert.approximately(rects[0].height, rects[1].height, 0.5, "the library button as tall as the icon buttons");
            // Copy As shows its words (devline 926d2492, DEC-50).
            const copy = rowOf(m).querySelector('[data-wv-refs-act="copy-as"]');
            assert.ok(labelEl(copy) && labelEl(copy).getBoundingClientRect().width > 10, "Copy As's words shown");
            // The library button's look: framed by Zotero's --fill-quinary line, 5-px corners.
            const ls = win.getComputedStyle(lib);
            assert.equal(ls.borderTopStyle, "solid");
            assert.equal(ls.borderTopLeftRadius, "5px");
        }
        finally { await closeMenu(m); }
    });

    it("three libraries: the name part shows the citing paper's library, \"+2 ▾\" opens \"Show in Library\" with all three, each with its icon; a click shows that copy", async function () {
        const m = await openMenu([threeG, threeU, threeL]);
        try {
            assert.deepEqual(acts(m).slice(0, 2), ["library", "libraries"], "the two buttons");
            const lib = libBtn(m), more = moreBtn(m);
            assert.equal(plain(lib.getAttribute("label")), userLibName(), "the first: the citing paper's library");
            assert.equal(lib.getAttribute("data-wv-refs-copy"), String(threeU.id), "its copy there");
            assert.equal(plain(more.getAttribute("label")), "+2");
            assert.equal(plain(more.getAttribute("aria-label")), "2 other libraries");
            assert.equal(more.getAttribute("aria-haspopup"), "menu", "a menu button");
            // Two buttons, 4 px apart, each with its whole frame (MJT 2026-12-18 16:53, "more clear that
            // it is a separate button"), of one height, their words on one line.
            const a = lib.getBoundingClientRect(), b = more.getBoundingClientRect();
            assert.approximately(b.left - a.right, 4, 0.5, "4 px between the two buttons");
            assert.approximately(b.top, a.top, 0.5, "one top");
            assert.approximately(b.height, a.height, 0.5, "one height");
            const wa = labelEl(lib).getBoundingClientRect(), wb = labelEl(more).getBoundingClientRect();
            assert.approximately(wb.bottom, wa.bottom, 1, "their words on one line");
            const csA = win.getComputedStyle(lib), csB = win.getComputedStyle(more);
            for (const side of ["Top", "Right", "Bottom", "Left"]) {
                assert.isAbove(parseFloat(csB["border" + side + "Width"]), 0, "+N's frame: " + side);
                assert.equal(csB["border" + side + "Width"], csA["border" + side + "Width"], side + ": the same line");
                assert.equal(csB["border" + side + "Color"], csA["border" + side + "Color"], side + ": the same colour");
            }
            for (const c of ["borderTopLeftRadius", "borderTopRightRadius", "borderBottomLeftRadius", "borderBottomRightRadius"]) {
                assert.equal(csA[c], "5px", "the library button's corner, " + c);
                assert.equal(csB[c], "5px", "+N's corner, " + c);
            }
            // Each its own highlight.
            await highlight(m, more);
            assert.notOk(lib.hasAttribute("_moz-menuactive"), "+N highlighted: the library button is not");
            await highlight(m, lib);
            assert.notOk(more.hasAttribute("_moz-menuactive"), "the library button highlighted: +N is not");
            // Its menu.
            calls = [];
            wv._wvRefsShowInLibrary = async (it) => { calls.push(["library", it.id]); return true; };
            const sub = more.querySelector(":scope > menupopup");
            pointer(more, ["mousedown"]);
            assert.ok(await wvT.waitFor(() => sub.state === "open" || null, 3000, 20), "a click opens it");
            assert.equal(more.getAttribute("aria-expanded"), "true");
            const cap = sub.querySelector(":scope > menucaption");
            assert.equal(plain(cap.getAttribute("label")), L().wvStr("weavero-refs-card-libs-caption", null, "label"), "its heading: Show in Library");
            const entries = Array.from(sub.querySelectorAll(":scope > menuitem"));
            assert.deepEqual(entries.map(e => plain(e.getAttribute("label"))), [userLibName(), "wv-card-group", LONG], "every library, the name part's (the citing paper's) first");
            assert.match(String(entries[0].getAttribute("image")), /\/library\.svg$/, "My Library's icon");
            assert.match(String(entries[1].getAttribute("image")), /\/library-group\.svg$/, "a group's icon");
            assert.isTrue(sub.hasAttribute("nonnative"), "Gecko draws it, never macOS (lib/menu.ts wvMenuNonNative)");
            entries[1].doCommand();
            assert.ok(await wvT.waitFor(() => calls.length || null, 3000, 20), "the entry shows its copy");
            assert.deepEqual(calls, [["library", threeG.id]], "the group's copy");
        }
        finally { const p = doc.getElementById("wv-refs-menu"); if (p) await closeMenu(p); }
    });

    it("only in a group with a long name: the name cut with an ellipsis within its width, the whole name in the tooltip; the line stays one line", async function () {
        const m = await openMenu([onlyG]);
        try {
            const lib = libBtn(m);
            assert.equal(plain(lib.getAttribute("label")), LONG, "the group's name alone");
            assert.equal(plain(lib.getAttribute("tooltiptext")), "Show in " + LONG, "the full name in the tooltip");
            assert.equal(plain(lib.getAttribute("aria-label")), "Only in " + LONG, "a screen reader hears \"Only in\" (review F5)");
            assert.match(String(lib.getAttribute("image")), /\/library-group\.svg$/, "a group's own icon");
            const t = labelEl(lib);
            assert.ok(t, "its words shown");
            assert.equal(win.getComputedStyle(t).textOverflow, "ellipsis");
            // Cut: the words need more room than their box has (a XUL label crops without
            // overflowing, so scrollWidth equals clientWidth there; measure the words instead).
            const cs = win.getComputedStyle(t);
            const ctx = doc.createElementNS("http://www.w3.org/1999/xhtml", "canvas").getContext("2d");
            ctx.font = cs.fontStyle + " " + cs.fontWeight + " " + cs.fontSize + " " + cs.fontFamily;
            const need = ctx.measureText(plain(lib.getAttribute("label"))).width, box = t.getBoundingClientRect().width;
            assert.isAbove(need, box + 1, "cut (" + need + " px of words in " + box + " px)");
            assert.isAtMost(lib.getBoundingClientRect().width, 190.5, "within its max width");
            const rects = Array.from(rowOf(m).children).map(c => c.getBoundingClientRect());
            for (const r of rects) assert.approximately(r.top + r.height / 2, rects[0].top + rects[0].height / 2, 1, "one line");
        }
        finally { await closeMenu(m); }
    });

    it("two groups, none the citing paper's: the first's name beside \"+1\", \"In <group>\" to a screen reader -- \"Only in\" is for ONE library (the master's decision, 2026-12-17 14:54); each group with Zotero's group icon", async function () {
        const m = await openMenu([twoG1, twoG2]);
        try {
            const lib = libBtn(m), more = moreBtn(m);
            assert.ok(more, "the +N part");
            assert.equal(plain(lib.getAttribute("label")), "wv-card-group", "the group's name alone");
            assert.equal(plain(lib.getAttribute("aria-label")), "In wv-card-group", "\"In\", not \"Only in\", with several libraries");
            assert.equal(plain(more.getAttribute("label")), "+1");
            // One other library, in the singular (review F3: "1 other libraries").
            assert.equal(plain(more.getAttribute("tooltiptext")), "1 other library");
            assert.equal(plain(more.getAttribute("aria-label")), "1 other library");
            assert.match(String(lib.getAttribute("image")), /\/library-group\.svg$/, "Zotero's group library icon");
            for (const e of Array.from(more.querySelectorAll("menupopup > menuitem"))) assert.match(String(e.getAttribute("image")), /\/library-group\.svg$/, plain(e.getAttribute("label")) + ": Zotero's group library icon");
        }
        finally { await closeMenu(m); }
    });

    it("two groups of the same name stay two: \"In wv-card-same\" beside \"+1\", the menu lists both, each a click away from its own copy (review F6)", async function () {
        const m = await openMenu([sameG1, sameG2]);
        try {
            const lib = libBtn(m), more = moreBtn(m);
            assert.ok(more, "the +N part: two libraries, not one");
            assert.equal(plain(lib.getAttribute("label")), "wv-card-same", "the group's name alone");
            assert.equal(plain(lib.getAttribute("aria-label")), "In wv-card-same", "\"In\": two libraries hold it, not \"Only in\"");
            assert.equal(plain(more.getAttribute("label")), "+1");
            const entries = Array.from(more.querySelectorAll(":scope > menupopup > menuitem"));
            assert.deepEqual(entries.map(e => e.getAttribute("data-wv-refs-lib")).sort(), [String(sameA.libraryID), String(sameB.libraryID)].sort(), "both groups");
            assert.deepEqual(entries.map(e => e.getAttribute("data-wv-refs-copy")).sort(), [String(sameG1.id), String(sameG2.id)].sort(), "each its own copy");
        }
        finally { await closeMenu(m); }
    });

    it("the five buttons hang on no switch: with Relations (and References) off the menu keeps them -- the Feeds card uses this menu (review F1)", async function () {
        await wvT.withPref("weavero.enableRelations", false, async () => {
            const m = await openMenu([withPdf]);
            try { assert.deepEqual(acts(m), ["library", ...ACTS, "copy-as"], "Relations off"); }
            finally { await closeMenu(m); }
        });
        await wvT.withPref("weavero.enableReferences", false, async () => {
            const m = await openMenu([withPdf]);
            try { assert.deepEqual(acts(m), ["library", ...ACTS, "copy-as"], "References off"); }
            finally { await closeMenu(m); }
        });
        for (const a of ACTS) assert.isTrue(wv._wvPref(PREF[a]), PREF[a] + " answers its own value with Links and relations' switches on");
        await wvT.withPref("weavero.enableLinksAndRelations", false, async () => {
            for (const a of ACTS) assert.isTrue(wv._wvPref(PREF[a]), PREF[a] + " still on with Links and relations off");
        });
    });

    it("View Online with no main window and no pane in its window: the system's browser (Zotero.launchURL) (review F4)", async function () {
        const got = [];
        const origMain = Zotero.getMainWindow, origLaunch = Zotero.launchURL;
        Zotero.getMainWindow = () => null;
        Zotero.launchURL = (u) => { got.push(String(u)); };
        let ok;
        try { ok = await wv._wvRefsViewOnline(withPdf, null); }
        finally { Zotero.getMainWindow = origMain; Zotero.launchURL = origLaunch; }
        assert.isTrue(ok, "done");
        assert.deepEqual(got, ["https://example.org/wv-card-oguz"], "the item's URL, in the system's browser");
    });

    it("no file: no New Tab, Split View, New Window or External Viewer; a DOI: View Online; no URL and no DOI: the library button and Copy As alone", async function () {
        let m = await openMenu([noFile]);
        try { assert.deepEqual(acts(m), ["library", "online", "copy-as"], "a DOI: View Online"); }
        finally { await closeMenu(m); }
        m = await openMenu([nothing]);
        try { assert.deepEqual(acts(m), ["library", "copy-as"], "nothing to open"); }
        finally { await closeMenu(m); }
    });

    it("each tick off takes its button away, the others stay; all five off: the library button and Copy As", async function () {
        for (const a of ACTS) {
            await wvT.withPref("weavero." + PREF[a], false, async () => {
                const m = await openMenu([withPdf]);
                try { assert.deepEqual(acts(m), ["library", ...ACTS.filter(x => x !== a), "copy-as"], PREF[a] + " off"); }
                finally { await closeMenu(m); }
            });
        }
        const offAll = async (i, fn) => i < ACTS.length ? wvT.withPref("weavero." + PREF[ACTS[i]], false, () => offAll(i + 1, fn)) : fn();
        await offAll(0, async () => {
            const m = await openMenu([withPdf]);
            try { assert.deepEqual(acts(m), ["library", "copy-as"], "all off"); }
            finally { await closeMenu(m); }
        });
    });

    it("View Online opens the item's page through ZoteroPane.loadURI; External Viewer hands the PDF to the system (launchFile), after the check that refuses a program", async function () {
        const got = [];
        zp.loadURI = (u) => { got.push(["loadURI", String(u)]); };
        Zotero.launchFile = (p) => { got.push(["launchFile", String(p)]); };
        wv._wvMayLaunchExternal = async (att) => { got.push(["check", att.id]); return true; };
        let m = await openMenu([withPdf]);
        rowOf(m).querySelector('[data-wv-refs-act="online"]').doCommand();
        assert.ok(await wvT.waitFor(() => got.length || null, 3000, 20), "View Online did something");
        assert.deepEqual(got.splice(0), [["loadURI", "https://example.org/wv-card-oguz"]], "the item's URL");
        await closeMenu(m);
        m = await openMenu([withPdf]);
        rowOf(m).querySelector('[data-wv-refs-act="viewer"]').doCommand();
        assert.ok(await wvT.waitFor(() => got.length >= 2 || null, 3000, 20), "External Viewer did something");
        assert.deepEqual(got.splice(0), [["check", withPdfPdf.id], ["launchFile", String(await withPdfPdf.getFilePathAsync())]], "the PDF, checked, then launched");
        await closeMenu(m);
        // A DOI alone: its doi.org page.
        m = await openMenu([noFile]);
        rowOf(m).querySelector('[data-wv-refs-act="online"]').doCommand();
        assert.ok(await wvT.waitFor(() => got.length || null, 3000, 20));
        assert.deepEqual(got.splice(0), [["loadURI", "https://doi.org/10.5555/wv.card.nofile"]], "the DOI's page");
        await closeMenu(m);
        // Neither: a linked attachment's page, as Zotero's View Online (any attachment's URL).
        m = await openMenu([linkOnly]);
        assert.deepEqual(acts(m), ["library", "tab", "split", "window", "online", "viewer", "copy-as"], "View Online for the link");
        rowOf(m).querySelector('[data-wv-refs-act="online"]').doCommand();
        assert.ok(await wvT.waitFor(() => got.length || null, 3000, 20));
        assert.deepEqual(got.splice(0), [["loadURI", "https://example.org/wv-card-linked"]], "the link's page");
        await closeMenu(m);
    });

    // N3 (small140, 2026-12-22): a button that opens nothing says so, in Weavero's own notice, once; what is said
    // elsewhere already (a program refused, a failed download) is not said twice.
    it("View Online and External Viewer that open nothing say it, in Weavero's notice, once", async function () {
        const note = () => doc.getElementById("wv-refs-fail");
        const drop = () => { const n = note(); if (n) n.remove(); };
        const words = () => plain(note() && note().textContent);
        const run = async (act, id) => { drop(); return wv._wvRefsAct(ctxOf(true), act, [id], "none"); };
        const R = Zotero.Sync.Runner, down = R.downloadFile, alerted = R.alert;
        const says = (id, name) => plain(L().wvStr(id, { name }));
        const sync = Services.prefs.getBoolPref("extensions.zotero.sync.storage.enabled");
        try {
            // The page: the system refuses it.
            zp.loadURI = () => { throw new Error("WV-TEST no browser"); };
            assert.isFalse(await run("online", withPdf.id));
            assert.ok(note(), "View Online: a notice");
            assert.ok(note().classList.contains("wv-notice"), "Weavero's own (lib/notice.ts)");
            assert.include(words(), says("weavero-misc-link-local-file-failed", "https://example.org/wv-card-oguz"), "which page");
            // The file: the system cannot launch it.
            wv._wvMayLaunchExternal = async () => true;
            Zotero.launchFile = () => { throw new Error("WV-TEST no application"); };
            assert.isFalse(await run("viewer", withPdf.id));
            assert.ok(note(), "External Viewer, no application: a notice");
            assert.include(words(), says("weavero-misc-link-local-file-failed", withPdfPdf.attachmentFilename), "which file");
            // A program refused: said by the check itself, not again here.
            wv._wvMayLaunchExternal = async () => false;
            assert.isFalse(await run("viewer", withPdf.id));
            assert.isNull(note(), "refused: said once, by the check");
            // The file is gone from the disk, its library without file syncing: nothing to download.
            Zotero.Prefs.set("sync.storage.enabled", false);
            const lost = await article({ title: "WV-TEST lost file", date: "2010" });
            const lostPdf = await pdfOf(lost);
            await IOUtils.remove(String(await lostPdf.getFilePathAsync()));
            wv._wvMayLaunchExternal = async () => true;
            for (const [id, what] of [[lost.id, "the card's button"], [lostPdf.id, "the row's button"]]) {
                assert.isFalse(await run("viewer", id));
                assert.ok(note(), "no file, " + what + ": a notice");
                assert.include(words(), says("weavero-misc-link-local-file-missing", lostPdf.attachmentFilename), what + ": which file");
            }
            assert.equal(doc.querySelectorAll("#wv-refs-fail").length, 1, "one notice");
            // A download that failed: Zotero's alert said it.
            Zotero.Prefs.set("sync.storage.enabled", true);
            let alerts = 0;
            R.downloadFile = async () => { throw new Error("WV-TEST offline"); };
            R.alert = () => { alerts++; };
            assert.isFalse(await run("viewer", lostPdf.id));
            assert.equal(alerts, 1, "Zotero's alert");
            assert.isNull(note(), "not said again");
            // One that works leaves none.
            Zotero.launchFile = () => {};
            assert.isTrue(await run("viewer", withPdf.id));
            assert.isNull(note(), "opened: nothing to say");
        }
        finally { R.downloadFile = down; R.alert = alerted; Zotero.Prefs.set("sync.storage.enabled", sync); drop(); }
    });

    // small141 (2026-12-23): New Tab, Split View and New Window ended without a word when the file was gone or
    // nothing opened; so did the Citing Papers rows' buttons, a file's own row and Show in Library.
    describe("an open that opens nothing says it, in Weavero's notice, once", function () {
        const note = () => doc.getElementById("wv-refs-fail");
        const drop = () => { const n = note(); if (n) n.remove(); };
        const words = () => plain(note() && note().textContent);
        const says = (id, name) => plain(L().wvStr(id, { name }));
        const MISSING = "weavero-misc-link-local-file-missing", FAILED = "weavero-misc-link-local-file-failed";
        const OPENS = ["tab", "split", "window"];
        const R = () => Zotero.Sync.Runner;
        let lost, lostPdf, down, alerted, sync, readerOpen;
        const own = ["_wvAskOpenExternal", "_wvRunsAsProgram", "_wvShowLinkRefused", "_buildSelectLink"];

        before(async function () {
            for (const m of [...own, "_wvCbAct", "_wvCbOpenAt", "_wvRefsOpenChild"]) wvT.method(m);
            lost = await article({ title: "WV-TEST lost paper", date: "2010" });
            lostPdf = await pdfOf(lost);
            await IOUtils.remove(String(await lostPdf.getFilePathAsync()));
        });
        beforeEach(function () {
            down = R().downloadFile; alerted = R().alert;
            sync = Services.prefs.getBoolPref("extensions.zotero.sync.storage.enabled");
            readerOpen = Zotero.Reader.open;
            Zotero.Prefs.set("sync.storage.enabled", false);   // nothing to download
            drop();
        });
        afterEach(function () {
            R().downloadFile = down; R().alert = alerted;
            if (Zotero.Reader.open !== readerOpen) Zotero.Reader.open = readerOpen;
            Zotero.Prefs.set("sync.storage.enabled", sync);
            for (const k of own) delete wv[k];
            drop();
        });
        /** `run` opened nothing and said `text`, once. */
        const silentNoMore = async (run, text, what) => {
            drop();
            assert.isFalse(await run(), what + ": nothing opened");
            assert.ok(note(), what + ": a notice");
            assert.include(words(), text, what + ": its words");
            assert.equal(doc.querySelectorAll("#wv-refs-fail").length, 1, what + ": one notice");
        };

        it("the file gone from the disk: New Tab, Split View and New Window, from the card's button and the row's; the file named", async function () {
            for (const act of OPENS) for (const [id, from] of [[lost.id, "the card"], [lostPdf.id, "the row"]]) {
                await silentNoMore(() => wv._wvRefsAct(ctxOf(true), act, [id], "none"), says(MISSING, lostPdf.attachmentFilename), act + ", " + from);
            }
        });
        it("the Citing Papers rows' buttons and their click, and a click on the file's own row, say the same", async function () {
            for (const act of OPENS) await silentNoMore(() => wv._wvCbAct(ctxOf(true), act, lost.id, lostPdf.id), says(MISSING, lostPdf.attachmentFilename), "Citing Papers, " + act);
            await silentNoMore(() => wv._wvCbOpenAt(ctxOf(true), lostPdf.id, citing.id), says(MISSING, lostPdf.attachmentFilename), "Citing Papers, the row's click");
            await silentNoMore(() => wv._wvRefsOpenChild(ctxOf(true), lostPdf.id, "none"), says(MISSING, lostPdf.attachmentFilename), "the file's row");
        });
        it("a file's own row in a library whose items are not loaded yet: loaded first, never rejected without a word nor called gone", async function () {
            const I = /** @type {any} */ (Zotero.Items), had = Object.prototype.hasOwnProperty.call(I, "get"), get0 = I.get;
            let loaded = false, loads = 0;
            I.get = function (...a) {
                if (!loaded && a[0] === lostPdf.id) throw new Error("WV-TEST items of the library not loaded");
                return get0.apply(this, a);
            };
            wv._wvRefsLibLoad = async () => { loads++; loaded = true; };
            try { await silentNoMore(() => wv._wvRefsOpenChild(ctxOf(true), lostPdf.id, "none"), says(MISSING, lostPdf.attachmentFilename), "the file's row, not loaded"); }
            finally { if (had) I.get = get0; else delete I.get; delete wv._wvRefsLibLoad; }
            assert.equal(loads, 1, "its library loaded");
        });
        it("the file is there and nothing opens: said too", async function () {
            Zotero.Reader.open = async () => { throw new Error("WV-TEST no reader"); };
            for (const act of OPENS) {
                await silentNoMore(() => wv._wvRefsAct(ctxOf(true), act, [withPdf.id], "none"), says(FAILED, withPdfPdf.attachmentFilename), act);
                await silentNoMore(() => wv._wvCbAct(ctxOf(true), act, withPdf.id, withPdfPdf.id), says(FAILED, withPdfPdf.attachmentFilename), "Citing Papers, " + act);
            }
        });
        it("Show in Library that cannot show the item; an item that is gone", async function () {
            wv._buildSelectLink = () => null;
            await silentNoMore(() => wv._wvRefsAct(ctxOf(true), "library", [withPdf.id], "none"), says(FAILED, withPdf.getDisplayTitle()), "Show in Library");
            delete wv._buildSelectLink;
            const gone = await article({ title: "WV-TEST erased", date: "2011" });
            const id = gone.id;
            await gone.eraseTx();
            made.splice(made.indexOf(gone), 1);
            for (const act of ["library", ...OPENS, "online", "viewer"]) await silentNoMore(() => wv._wvRefsAct(ctxOf(true), act, [id], "none"), plain(L().wvStr("weavero-misc-item-gone", null, null)), "erased, " + act);
            await silentNoMore(() => wv._wvCbAct(ctxOf(true), "tab", id, 0), plain(L().wvStr("weavero-misc-item-gone", null, null)), "erased, Citing Papers");
        });
        it("never twice, never for the user's own Cancel: a download that failed (Zotero's alert), a program refused (its own notice), \"Open in another application?\" cancelled", async function () {
            Zotero.Prefs.set("sync.storage.enabled", true);
            let alerts = 0, refused = 0;
            R().downloadFile = async () => { throw new Error("WV-TEST offline"); };
            R().alert = () => { alerts++; };
            for (const act of OPENS) {
                drop(); alerts = 0;
                assert.isFalse(await wv._wvRefsAct(ctxOf(true), act, [lost.id], "none"));
                assert.equal(alerts, 1, act + ": Zotero's alert");
                assert.isNull(note(), act + ": not said again");
            }
            // The download that brings nothing, with no error: said.
            R().downloadFile = async () => false;
            await silentNoMore(() => wv._wvRefsAct(ctxOf(true), "tab", [lost.id], "none"), says(MISSING, lostPdf.attachmentFilename), "a download that brought nothing");
            drop();
            wv._wvAskOpenExternal = () => false;
            assert.isFalse(await wv._wvRefsAct(ctxOf(true), "tab", [sCsv.id], "none"));
            assert.isNull(note(), "cancelled: nothing to say");
            wv._wvRunsAsProgram = async () => true;
            wv._wvShowLinkRefused = () => { refused++; };
            assert.isFalse(await wv._wvRefsAct(ctxOf(true), "tab", [sCsv.id], "none"));
            assert.equal(refused, 1, "refused: its own notice");
            assert.isNull(note(), "and only that one");
        });
    });

    // The attachment rows (MJT 2026-12-19 06:55).
    const ROW = ["tab", "split", "window", "viewer"];
    it("an attachment's row has the buttons that apply to a file: New Tab, Split View, New Window, External Viewer in this order for a PDF or EPUB, no External Viewer for a snapshot, none for another file; never View Online", async function () {
        const m = await openMenu([several]);
        try {
            assert.deepEqual(acts(m), ["library", ...ACTS, "copy-as"], "fixture: the card has all five, View Online included");
            assert.deepEqual(attBtns(m, sPdf).map(actOf), ROW, "the PDF's row");
            assert.deepEqual(attBtns(m, sEpub).map(actOf), ROW, "the EPUB's row");
            assert.deepEqual(attBtns(m, sSnap).map(actOf), ["tab", "split", "window"], "a snapshot: no External Viewer, as the card");
            assert.ok(attEntry(m, sCsv), "fixture: the table's entry");
            assert.deepEqual(attBtns(m, sCsv).map(actOf), [], "a table: no buttons, its click opens it in the system's application");
            // The card's button: its icon, its words; the EPUB's under its own file's icon.
            const card = rowOf(m).querySelector('[data-wv-refs-act="viewer"]');
            const p = attBtns(m, sPdf)[3], e = attBtns(m, sEpub)[3];
            assert.equal(p.getAttribute("image"), card.getAttribute("image"), "the PDF icon, the card's");
            assert.match(String(e.getAttribute("image")), /^chrome:\/\/zotero\/skin\/item-type\/16\/(light|dark)\/attachment-epub\.svg$/, "the EPUB icon");
            for (const b of [p, e]) {
                assert.include(String(await Zotero.File.getContentsFromURLAsync(b.getAttribute("image"))), "<svg", "the icon's file is there");
                assert.equal(b.getAttribute("tooltiptext"), card.getAttribute("tooltiptext"), "the card's words");
                assert.equal(b.getAttribute("aria-label"), card.getAttribute("aria-label"), "and its accessible name");
                assert.isFalse(b.hasAttribute("data-wv-open-watch"), "never marked as open: another application's window is not Weavero's to know");
            }
            // At the row's end after New Window, on its line, of the other buttons' size, inside the menu, the
            // icon in the middle of its box.
            await highlight(m, attEntry(m, sPdf));
            assert.ok(await wvT.waitFor(() => win.getComputedStyle(p).visibility === "visible" || null, 2000, 30), "shown with the row's highlight");
            const r = attBtns(m, sPdf).map(b => b.getBoundingClientRect()), row = p.parentElement.getBoundingClientRect();
            assert.isAtLeast(r[3].left, r[2].right - 0.5, "after New Window");
            assert.approximately(r[3].right, row.right, 1, "at the row's end");
            assert.approximately(r[3].width, r[2].width, 0.5, "as wide as New Window");
            assert.approximately(r[3].height, r[2].height, 0.5, "as tall");
            const ic = p.querySelector(":scope > .menu-icon").getBoundingClientRect();
            assert.approximately(ic.width, 16, 0.5, "a 16-px icon");
            assert.approximately(ic.left + ic.width / 2, r[3].left + r[3].width / 2, 0.5, "centred across");
            assert.approximately(ic.top + ic.height / 2, r[3].top + r[3].height / 2, 0.5, "centred down");
            assert.isAbove(attEntry(m, sPdf).getBoundingClientRect().width, 100, "the name keeps room");
        }
        finally { await closeMenu(m); }
    });

    // MJT 2026-12-22 (small140): the card's buttons open that very file, a few lines above.
    it("the row of the card's own file has no buttons: the card's open that file; the row stays, a click on it opens the file", async function () {
        const best = await several.getBestAttachment();
        assert.equal(best && best.id, sOwn.id, "fixture: the card's file");
        const m = await openMenu([several]);
        const own = Object.prototype.hasOwnProperty.call(wv, "_wvRefsOpenChild"), orig0 = wv._wvRefsOpenChild, got = [];
        try {
            assert.includeMembers(acts(m), ["tab", "split", "window", "viewer"], "the card has them");
            assert.deepEqual(attBtns(m, sOwn).map(actOf), [], "its row: none");
            assert.deepEqual(attBtns(m, sPdf).map(actOf), ROW, "the other PDF's row keeps them");
            const e = attEntry(m, sOwn), o = attEntry(m, sPdf);
            assert.approximately(e.getBoundingClientRect().height, o.getBoundingClientRect().height, 0.5, "as tall as the others");
            assert.approximately(e.getBoundingClientRect().left, o.getBoundingClientRect().left, 0.5, "aligned with them");
            wv._wvRefsOpenChild = async (_r, id) => { got.push(id); return true; };
            e.doCommand();
            // A menu entry's command runs a moment later, not inside doCommand().
            assert.ok(await wvT.waitFor(() => got.length || null, 3000, 20), "it did something");
            assert.deepEqual(got, [sOwn.id], "a click opens it");
        }
        finally { if (own) wv._wvRefsOpenChild = orig0; else delete wv._wvRefsOpenChild; await closeMenu(m); }
    });

    it("each tick of the card's buttons takes the button off the attachment rows too, the others stay; all off: plain rows a click still opens", async function () {
        for (const a of ACTS) {
            await wvT.withPref("weavero." + PREF[a], false, async () => {
                const m = await openMenu([several]);
                try {
                    assert.deepEqual(attBtns(m, sPdf).map(actOf), ROW.filter(x => x !== a), PREF[a] + " off: the PDF's row");
                    assert.deepEqual(attBtns(m, sSnap).map(actOf), ["tab", "split", "window"].filter(x => x !== a), PREF[a] + " off: the snapshot's row");
                }
                finally { await closeMenu(m); }
            });
        }
        const offAll = async (i, fn) => i < ACTS.length ? wvT.withPref("weavero." + PREF[ACTS[i]], false, () => offAll(i + 1, fn)) : fn();
        await offAll(0, async () => {
            const m = await openMenu([several]);
            try {
                assert.deepEqual(attBtns(m, sPdf).map(actOf), [], "all off: no button");
                assert.ok(attEntry(m, sPdf).getBoundingClientRect().width > 100, "the row itself stays");
            }
            finally { await closeMenu(m); }
        });
    });

    it("a row's External Viewer hands THAT attachment's file to the system (launchFile), after the check that refuses a program; by the keys too", async function () {
        const got = [];
        Zotero.launchFile = (p) => { got.push(["launchFile", String(p)]); };
        wv._wvMayLaunchExternal = async (att) => { got.push(["check", att.id]); return true; };
        for (const it of [sPdf, sEpub]) {
            const m = await openMenu([several]);
            try {
                const b = attBtns(m, it).find(x => actOf(x) === "viewer");
                assert.ok(b, "the row's External Viewer");
                b.doCommand();
                assert.ok(await wvT.waitFor(() => got.length >= 2 || null, 3000, 20), "it did something");
                assert.deepEqual(got.splice(0), [["check", it.id], ["launchFile", String(await it.getFilePathAsync())]], "that file, checked, then launched");
            }
            finally { await closeMenu(m); }
        }
        // A refused one is not launched.
        wv._wvMayLaunchExternal = async (att) => { got.push(["check", att.id]); return false; };
        assert.isFalse(await wv._wvRefsAct(ctxOf(true), "viewer", [sEpub.id], "none", null), "refused");
        assert.deepEqual(got.splice(0), [["check", sEpub.id]], "nothing launched");
        wv._wvMayLaunchExternal = async (att) => { got.push(["check", att.id]); return true; };
        // Right and Tab reach it from the row, after New Window; Enter runs it. Enter is the one key here that
        // Gecko's popup manager runs itself (Right / Tab / Left are Weavero's window listener): the main window
        // must be the active one, and a failure says what the window held. The 1.3.8 CI's Windows release job
        // failed "Enter runs it" three times in a new shard order (run 50490825867); the same order passed on
        // Linux and on a Windows Zotero 10 here, the main window active (2026-12-19). The 1.3.9 CI's (run
        // 50534257945, job 155927438965) failed the same way, 3 of 3: the main window was active before the
        // menu opened, reader.xhtml was at Enter -- the spec before it in that shard opens and closes a reader
        // window (reader-window-pane-ui.spec.js). So the main window is made active again WITH THE MENU UP, as
        // refs.spec.js does before its keys, and once more just before Enter; a menu the change of window
        // closed is opened again and the keys walked again, at most three times, each loss named in the
        // failure (entertest, 2026-12-19).
        const activeName = () => { try { const a = /** @type {Window} */ (/** @type {unknown} */ (Services.focus.activeWindow)); return a === win ? "the main window" : (a ? String(a.location.href) : "none"); } catch (e) { return "?"; } };
        /** The main window active again: focus() until it is (coll-funnel.spec.js); false after 3 s. */
        const mainActive = async () => !!(await wvT.waitFor(() => Services.focus.activeWindow === win || (win.focus(), null), 3000, 100));
        const lost = [];
        let m = null, line = [], activeAtEnter = "";
        try {
            for (let attempt = 1; ; attempt++) {
                assert.ok(await mainActive(), "fixture: the main window is the active window, the keys' target; active: " + activeName());
                m = await openMenu([several]);
                let ready = await mainActive() && m.state === "open";
                if (ready) {
                    const entry = attEntry(m, sEpub);
                    line = [entry, ...attBtns(m, sEpub)];
                    await highlight(m, entry);
                    for (let i = 1; i < line.length; i++) {
                        key(i % 2 ? "ArrowRight" : "Tab");
                        assert.ok(await wvT.waitFor(() => line[i].hasAttribute("_moz-menuactive") || null, 2000, 30), (i % 2 ? "Right" : "Tab") + " to " + actOf(line[i]) + "; active: " + activeName());
                    }
                    assert.equal(actOf(line[4]), "viewer", "the last one");
                    key("ArrowLeft");
                    assert.ok(await wvT.waitFor(() => line[3].hasAttribute("_moz-menuactive") || null, 2000, 30), "Left: back to New Window; active: " + activeName());
                    key("ArrowRight");
                    assert.ok(await wvT.waitFor(() => line[4].hasAttribute("_moz-menuactive") || null, 2000, 30), "Right: External Viewer again; active: " + activeName());
                    activeAtEnter = activeName();
                    ready = await mainActive() && m.state === "open" && line[4].hasAttribute("_moz-menuactive");
                }
                if (ready) break;
                lost.push({ attempt, active: activeName(), activeBefore: activeAtEnter, menu: m.state });
                Zotero.debug("[wv-test] refs-card-buttons: the keys' menu lost the main window, again: " + JSON.stringify(lost[lost.length - 1]));
                assert.isBelow(attempt, 3, "the main window stays the active one for the keys: " + JSON.stringify(lost));
                await closeMenu(m);
            }
            const enterSeen = [];
            const onKey = (e) => { if (e.key === "Enter") enterSeen.push(e.type + (e.defaultPrevented ? " (prevented)" : "")); };
            win.addEventListener("keydown", onKey, true);
            win.addEventListener("keypress", onKey, true);
            let ran;
            // What the window held at the key itself: a later "active" alone cannot tell a window that came
            // forward before Enter from one that came forward because of it.
            const atKey = { active: activeName(), menu: m.state, viewerHighlighted: line[4].hasAttribute("_moz-menuactive") };
            try {
                key("Enter");
                ran = await wvT.waitFor(() => got.length >= 2 || null, 3000, 20);
            }
            finally {
                win.removeEventListener("keydown", onKey, true);
                win.removeEventListener("keypress", onKey, true);
            }
            const openPops = () => {
                const out = [];
                const en = Services.wm.getEnumerator(null);
                while (en.hasMoreElements()) {
                    const w = /** @type {Window} */ (/** @type {unknown} */ (en.getNext()));
                    try {
                        for (const p of /** @type {Array<Element & { state?: string }>} */ (Array.from(w.document.querySelectorAll("menupopup, panel")))) {
                            if (p.state === "open" || p.state === "showing") out.push((p.id || p.localName) + " in " + (w === win ? "the main window" : String(w.location.href)));
                        }
                    }
                    catch (e) {}
                }
                return out;
            };
            assert.ok(ran, "Enter runs it: " + JSON.stringify({ active: activeName(), menu: m.state, viewerHighlighted: line[4].hasAttribute("_moz-menuactive"), enterAtWindow: enterSeen, open: openPops(), got, atKey, lost }));
            assert.deepEqual(got.splice(0), [["check", sEpub.id], ["launchFile", String(await sEpub.getFilePathAsync())]], "the EPUB");
        }
        finally { const p = doc.getElementById("wv-refs-menu"); if (p) await closeMenu(p); }
    });

    // The retry of an arrow key's move outlived the next key: Left, then Right 20 to 45 ms later, and the
    // highlight went back and forth for 0.6 s; Enter opened a new window instead of External Viewer (2026-12-23).
    it("Left, then Right a moment later: the highlight stays on the button Right reached, and Enter runs that one", async function () {
        const own = wv._wvRefsAct, ran = [];
        const hot = (line) => line.map((x, i) => x.hasAttribute("_moz-menuactive") ? i : "").join("");
        try {
            wv._wvRefsAct = async (_r, act) => { ran.push(act); return true; };
            for (const d of [20, 30, 40]) {
                await wvT.waitFor(() => Services.focus.activeWindow === win || (win.focus(), null), 3000, 50);
                const m = await openMenu([several]);
                try {
                    const line = [attEntry(m, sEpub), ...attBtns(m, sEpub)];
                    assert.equal(actOf(line[4]), "viewer", "fixture: the last one");
                    await highlight(m, line[4]);
                    await wvT.sleep(150);   // fixed-wait: the fixture's own moves are over
                    key("ArrowLeft");
                    const t0 = win.performance.now();
                    while (win.performance.now() - t0 < d) await new Promise(r => win.setTimeout(r, 1));
                    key("ArrowRight");
                    assert.ok(await wvT.waitFor(() => line[4].hasAttribute("_moz-menuactive") || null, 2000, 5), d + " ms: External Viewer highlighted");
                    const seen = [];
                    const mo = new win.MutationObserver(() => { const h = hot(line); if (h && h !== "4") seen.push(h); });
                    for (const x of line) mo.observe(x, { attributes: true, attributeFilter: ["_moz-menuactive"] });
                    await wvT.sleep(800);   // fixed-wait: past the twelve retries of 50 ms
                    mo.disconnect();
                    assert.deepEqual(seen, [], d + " ms: the highlight never went back");
                    ran.length = 0;
                    key("Enter");
                    await wvT.waitFor(() => ran.length || null, 3000, 20);
                    assert.deepEqual(ran, ["viewer"], d + " ms: Enter");
                }
                finally { await closeMenu(m); }
            }
        }
        finally { wv._wvRefsAct = own; }
    });

    // A key with nowhere to go left the earlier key's retry running: on the row's last button, Left whose move Gecko lost, then
    // Right (the highlight still on the last one, no button after it), and 50 ms after Left the highlight went to the one before
    // (2026-12-29). The other rounds lose no move: Right, once or twice, comes while Left's is still on its way, and that one lands after it.
    it("Left, then Right before the highlight has moved: it stays on the last button, and Enter runs that one", async function () {
        const own = wv._wvRefsAct, ran = [];
        try {
            wv._wvRefsAct = async (_r, act) => { ran.push(act); return true; };
            for (const [lost, rights] of /** @type {Array<[boolean, number]>} */ ([[true, 1], [false, 1], [false, 2]])) {
                await wvT.waitFor(() => Services.focus.activeWindow === win || (win.focus(), null), 3000, 50);
                const m = await openMenu([several]);
                try {
                    const line = [attEntry(m, sEpub), ...attBtns(m, sEpub)], name = (lost ? "Left's move lost" : "Left's move on its way") + ", Right x" + rights + ": ";
                    assert.equal(actOf(line[4]), "viewer", "fixture: the last one");
                    await highlight(m, line[4]);
                    await wvT.sleep(150);   // fixed-wait: the fixture's own moves are over
                    const seen = [], t0 = win.performance.now();
                    const mo = new win.MutationObserver(() => { const on = line.findIndex((x) => x.hasAttribute("_moz-menuactive")); if (on !== 4) seen.push(on + " at " + Math.round(win.performance.now() - t0) + " ms"); });
                    for (const x of line) mo.observe(x, { attributes: true, attributeFilter: ["_moz-menuactive"] });
                    let dropped = 0;
                    if (lost) line[3].dispatchEvent = function () { dropped++; delete this.dispatchEvent; return true; };
                    key("ArrowLeft");
                    assert.isTrue(line[4].hasAttribute("_moz-menuactive"), name + "fixture: not moved yet");
                    for (let i = 0; i < rights; i++) key("ArrowRight");
                    await wvT.sleep(800);   // fixed-wait: past the twelve retries of 50 ms
                    mo.disconnect();
                    if (lost) assert.equal(dropped, 1, "fixture: one move lost");
                    assert.isTrue(line[4].hasAttribute("_moz-menuactive"), name + "the last button is highlighted; elsewhere: " + JSON.stringify(seen));
                    if (lost) assert.deepEqual(seen, [], name + "the highlight never left it");
                    ran.length = 0;
                    key("Enter");
                    await wvT.waitFor(() => ran.length || null, 3000, 20);
                    assert.deepEqual(ran, ["viewer"], name + "Enter");
                }
                finally { await closeMenu(m); }
            }
        }
        finally { wv._wvRefsAct = own; }
    });

    // rc.11 review, minor 1 (2026-12-19): the row's icon lookup had no catch of its own, and a throw
    // there dropped the whole row -- the entry a click opens with it.
    it("an attachment whose icon cannot be read keeps its row: its entry, its buttons, External Viewer under the page icon", async function () {
        const own = wv._wvAttachmentIconURL;
        wv._wvAttachmentIconURL = function (att) {
            if (att && att.id === sEpub.id) throw new Error("WV-TEST no icon");
            return own.call(this, att);
        };
        const m = await openMenu([several]);
        try {
            assert.ok(attEntry(m, sEpub), "the EPUB's entry stays");
            assert.deepEqual(attBtns(m, sEpub).map(actOf), ROW, "with its row's buttons");
            assert.equal(attBtns(m, sEpub)[3].getAttribute("image"), "chrome://zotero/skin/16/universal/page.svg", "External Viewer under the page icon");
            assert.deepEqual(attBtns(m, sPdf).map(actOf), ROW, "the PDF's row as before");
        }
        finally { await closeMenu(m); }
    });

    it("the keys: Right and Tab walk the line, Left and Shift+Tab back; Enter opens \"+2 ▾\", Escape closes it; Space and Right open it too", async function () {
        await wvT.waitFor(() => Services.focus.activeWindow === win || (win.focus(), null), 3000, 100);
        const m = await openMenu([threeU, threeG, threeL]);
        try {
            await highlight(m, libBtn(m));
            const want = acts(m);
            const seen = [await settled(m)];
            for (let i = 1; i < want.length; i++) { key(i % 2 ? "ArrowRight" : "Tab"); seen.push(await settled(m)); }
            assert.deepEqual(seen, want, "Right / Tab: every button of the line, in order");
            for (let i = want.length - 2; i >= 0; i--) { key("ArrowLeft"); assert.equal(await settled(m), want[i], "Left back to " + want[i]); }
            key("ArrowRight");
            assert.equal(await settled(m), "libraries", "on +2");
            const sub = moreBtn(m).querySelector(":scope > menupopup");
            key("Enter");
            assert.ok(await wvT.waitFor(() => sub.state === "open" || null, 3000, 20), "Enter opens its menu");
            key("Escape");
            assert.ok(await wvT.waitFor(() => sub.state === "closed" || null, 3000, 20), "Escape closes it");
            assert.equal(m.state, "open", "the card's menu stays");
            await highlight(m, moreBtn(m));
            key(" ");
            assert.ok(await wvT.waitFor(() => sub.state === "open" || null, 3000, 20), "Space opens it");
            key("Escape");
            assert.ok(await wvT.waitFor(() => sub.state === "closed" || null, 3000, 20));
            // Right opens it as it opens Copy As ▾ (the decision of 14:00; review F2: it walked on).
            await highlight(m, moreBtn(m));
            key("ArrowRight");
            assert.ok(await wvT.waitFor(() => sub.state === "open" || null, 3000, 20), "Right opens it");
            assert.ok(moreBtn(m).hasAttribute("_moz-menuactive"), "the highlight did not walk on to the next button");
            key("Escape");
            assert.ok(await wvT.waitFor(() => sub.state === "closed" || null, 3000, 20));
            assert.equal(await settled(m), "libraries", "back on +2");
            // Its menu open, the arrows are that menu's: Left closes it, Right does nothing; until then both walked
            // along the line behind it (small140, 2026-12-22).
            for (const b of [moreBtn(m), rowOf(m).querySelector(':scope > menu[data-wv-refs-act="copy-as"]')]) {
                const of = b.querySelector(":scope > menupopup"), name = actOf(b);
                await highlight(m, b);
                key("Enter");
                assert.ok(await wvT.waitFor(() => of.state === "open" || null, 3000, 20), name + ": open");
                if (b === moreBtn(m)) {
                    key("ArrowRight");
                    assert.equal(await settled(m), name, name + ": Right in its menu does not walk on");
                    assert.equal(of.state, "open", name + ": and leaves it open");
                }
                key("ArrowLeft");
                assert.ok(await wvT.waitFor(() => of.state === "closed" || null, 3000, 20), name + ": Left closes its menu");
                assert.equal(m.state, "open", name + ": the card's menu stays");
                assert.equal(await settled(m), name, name + ": the highlight back on its button");
            }
            key("ArrowLeft");
            assert.equal(await settled(m), "online", "then Left walks the line again");
        }
        finally { await closeMenu(m); }
        // Every button of a full line, by Right and by Tab.
        for (const k of ["ArrowRight", "Tab"]) {
            const m2 = await openMenu([withPdf]);
            try {
                await highlight(m2, libBtn(m2));
                const want = acts(m2);
                const seen = [await settled(m2)];
                for (let i = 1; i < want.length; i++) { key(k); seen.push(await settled(m2)); }
                assert.deepEqual(seen, want, k + ": every button of the line");
            }
            finally { await closeMenu(m2); }
        }
    });

    it("a press elsewhere on the card closes \"+2 ▾\" and does what it does there, the card stays; inside the menu it closes nothing; Escape closes the menu alone; Copy As ▾ the same (MJT 2026-12-18 16:52)", async function () {
        await wvT.waitFor(() => Services.focus.activeWindow === win || (win.focus(), null), 3000, 100);
        const m = await openMenu([threeU, threeG, threeL]);
        const press = ["pointerdown", "mousedown", "pointerup", "mouseup", "click"];
        const libs = moreBtn(m), copyAs = rowOf(m).querySelector(':scope > menu[data-wv-refs-act="copy-as"]');
        const subOf = (b) => b.querySelector(":scope > menupopup");
        const opened = async (b) => {
            pointer(b, ["mousedown"]);
            assert.ok(await wvT.waitFor(() => subOf(b).state === "open" || null, 3000, 20), actOf(b) + " opens on a click");
            await wvT.sleep(60);   // fixed-wait: its popupshown has run
        };
        const closed = async (b, why) => {
            assert.ok(await wvT.waitFor(() => subOf(b).state === "closed" || null, 1500, 20), actOf(b) + " closed by " + why);
            assert.equal(m.state, "open", "the card stays after " + why);
            assert.equal(b.getAttribute("aria-expanded"), "false", actOf(b) + " not expanded after " + why);
        };
        try {
            const title = m.querySelector(".wv-refs-card-reftext"), abs = m.querySelector(".wv-refs-card-abs"), moreWord = m.querySelector(".wv-refs-card-more");
            assert.ok(title && abs && moreWord && !moreWord.hidden, "fixture: a title, an abstract and its More");
            for (const b of [libs, copyAs]) {
                await opened(b);
                pointer(abs, press);
                await closed(b, "a press on the abstract");
                await opened(b);
                pointer(title, press);
                await closed(b, "a press on the title");
                // Inside its own menu, between the entries: nothing closes.
                await opened(b);
                pointer(subOf(b), ["pointerdown"]);
                await wvT.sleep(200);   // fixed-wait: nothing may follow
                assert.equal(subOf(b).state, "open", actOf(b) + ": a press inside its menu leaves it open");
                key("Escape");
                await closed(b, "Escape");
            }
            // The press keeps its own effect: More opens the abstract, the other menu button its menu.
            const card = m.querySelector(".wv-refs-card");
            await opened(libs);
            pointer(moreWord, press);
            await closed(libs, "a press on More");
            assert.ok(card.classList.contains("wv-refs-card-open"), "More opened the abstract");
            await opened(libs);
            pointer(copyAs, ["pointerdown", "mousedown"]);
            await closed(libs, "a press on Copy As");
            assert.ok(await wvT.waitFor(() => subOf(copyAs).state === "open" || null, 3000, 20), "and Copy As opened");
            // A second press on the button itself still closes its menu, and it opens again.
            pointer(copyAs, ["pointerdown", "mousedown"]);
            await closed(copyAs, "a second press on its button");
            await opened(copyAs);
        }
        finally { await closeMenu(m); }
    });

    it("the library of the paper being read is marked: \"this library\" after its name in the \"+N\" menu, muted, and in the tooltips; none when it holds no copy, none in Feeds; light and dark (MJT 2026-12-18 16:54)", async function () {
        const was = Services.prefs.prefHasUserValue("ui.systemUsesDarkTheme") ? Services.prefs.getIntPref("ui.systemUsesDarkTheme") : null;
        const MARK = "this library", TIP = " (this paper's library)";
        const read = async (items, ctx, what, look) => {
            const m = await openMenu(items, ctx);
            try {
                const more = moreBtn(m), sub = more.querySelector(":scope > menupopup");
                pointer(more, ["mousedown"]);
                assert.ok(await wvT.waitFor(() => sub.state === "open" || null, 3000, 20), what + ": +N opens");
                const entries = Array.from(sub.querySelectorAll(":scope > menuitem"));
                if (look) look(m, entries);
                return {
                    button: plain(libBtn(m).getAttribute("tooltiptext")),
                    list: entries.map(e => [plain(e.getAttribute("label")), e.getAttribute("acceltext") || "", plain(e.getAttribute("tooltiptext"))]),
                };
            }
            finally { await closeMenu(m); }
        };
        const row = (name, here) => [name, here ? MARK : "", "Show in " + name + (here ? TIP : "")];
        const me = userLibName();
        const ctxFor = (id) => ({ wvLib: true, itemID: id, _window: win, tabID: null, type: "pdf" });
        try {
            for (const dark of [0, 1]) {
                Services.prefs.setIntPref("ui.systemUsesDarkTheme", dark);
                await wvT.sleep(300);   // fixed-wait: the theme change reaches the window's style
                const theme = dark ? "dark" : "light";
                // The card shows a group's copy (its first), the paper is in My Library.
                const got = await read([threeG, threeU, threeL], null, theme, (m, entries) => {
                    const e = entries[0], words = Array.from(e.querySelectorAll(".menu-accel")).find(x => x.getBoundingClientRect().width > 0);
                    assert.ok(words, theme + ": the mark is drawn");
                    assert.equal(words.getAttribute("value") || words.textContent, MARK, theme + ": its words");
                    const name = labelEl(e), probe = doc.createElement("div");
                    probe.style.color = "var(--fill-secondary)";
                    m.appendChild(probe);
                    const muted = win.getComputedStyle(probe).color;
                    probe.remove();
                    assert.equal(win.getComputedStyle(words).color, muted, theme + ": muted, as the card's lesser words");
                    const a = name.getBoundingClientRect(), b = words.getBoundingClientRect();
                    assert.isAtLeast(b.left, a.right + 4, theme + ": after the name");
                    assert.isAtMost(b.left, a.right + 16, theme + ": right after it, not at the menu's end");
                    assert.isAtMost(b.right, e.getBoundingClientRect().right, theme + ": inside its entry");
                });
                assert.deepEqual(got, { button: "Show in " + me + TIP, list: [row(me, true), row("wv-card-group", false), row(LONG, false)] }, theme + ": the paper in My Library");
            }
            // The paper in a group with a long name, its copy last: marked, the mark whole beside the cut name.
            const inGroup = await read([threeU, threeG, threeL], ctxFor(onlyG.id), "in a group", (_m, entries) => {
                const w = Array.from(entries[0].querySelectorAll(".menu-accel")).find(x => x.getBoundingClientRect().width > 0);
                assert.ok(w && w.getBoundingClientRect().right <= entries[0].getBoundingClientRect().right + 0.5, "the mark inside the entry");
            });
            assert.deepEqual(inGroup.list.filter(r => r[1]), [row(LONG, true)], "the group's entry alone is marked");
            assert.equal(inGroup.button, "Show in " + LONG + TIP);
            // The paper's library holds no copy: nothing is marked.
            assert.deepEqual(await read([twoG1, twoG2], null, "no copy here"), { button: "Show in wv-card-group", list: [row("wv-card-group", false), row(LONG, false)] }, "absent: no mark");
            // Feeds: no paper is being read (feeds-badge.ts _wvFdCardShow, itemID 0).
            const feeds = await read([threeU, threeG, threeL], ctxFor(0), "Feeds");
            assert.equal(feeds.button, "Show in " + me, "Feeds: the plain tooltip");
            assert.deepEqual(feeds.list.map(r => r[1]), ["", "", ""], "Feeds: no mark");
        }
        finally {
            if (was === null) Services.prefs.clearUserPref("ui.systemUsesDarkTheme");
            else Services.prefs.setIntPref("ui.systemUsesDarkTheme", was);
        }
    });

    // N1 (small140, 2026-12-22): on a full line the name had to give way inside a 420-px card ("Drop…"). The card
    // now grows with its line, the reference's text and the abstract filling it; they never widen it themselves.
    it("a long library name, \"+1 ▾\", every open button and Copy As in each language: one line, inside the card, the name to its full 190 px, the card's text as wide as the menu", async function () {
        const widths = {};
        const m = await openMenu([fullL, fullG]);
        try {
            const row = rowOf(m), kids = Array.from(row.children), copyAs = kids[kids.length - 1];
            assert.deepEqual(acts(m), ["library", "libraries"].concat(ACTS, ["copy-as"]), "fixture: the fullest line");
            for (const words of COPY_AS) {
                copyAs.setAttribute("label", words);
                await wvT.sleep(150);   // fixed-wait: the line laid out again, the menu sized to it
                const cardEl = m.querySelector(".wv-refs-card"), card = cardEl.getBoundingClientRect(), menu = m.getBoundingClientRect();
                const r = kids.map(k => k.getBoundingClientRect());
                widths[words] = [Math.round(menu.width), Math.round(card.width), Math.round(r[0].width), Math.round(labelEl(kids[0]).getBoundingClientRect().width)];
                Zotero.debug("[wv-small140] N1 " + words + ": menu, card, library button, its name = " + JSON.stringify(widths[words]));
                for (let i = 0; i < r.length; i++) {
                    assert.approximately(r[i].top + r[i].height / 2, r[0].top + r[0].height / 2, 1, words + ": " + actOf(kids[i]) + " on the line");
                    if (i) assert.isAtLeast(r[i].left - r[i - 1].right, 1.5, words + ": " + actOf(kids[i]) + " clear of the button before it");
                }
                assert.approximately(r[1].left - r[0].right, 4, 0.5, words + ": 4 px before +1");
                assert.isAtMost(r[r.length - 1].right, card.right + 1, words + ": inside the card");
                assert.isAtLeast(r[0].width, 189, words + ": the library's name at its full width -- menu, card, button, name: " + JSON.stringify(widths));
                assert.isAtLeast(card.width, 420, words + ": the card never narrower than 420 px");
                assert.isAtMost(card.width, 560, words + ": nor much wider than its line");
                assert.isAtMost(menu.width - card.width, 16, words + ": the card fills the menu");
                const text = m.querySelector(".wv-refs-card-ref").getBoundingClientRect();
                assert.approximately(text.width, card.width - 18, 1, words + ": the reference as wide as the card");
            }
        }
        finally { await closeMenu(m); }
        // A short line: 420 px, however long the title and the abstract.
        const m2 = await openMenu([nothing]);
        try { assert.approximately(m2.querySelector(".wv-refs-card").getBoundingClientRect().width, 420, 0.5, "a short line keeps 420 px"); }
        finally { await closeMenu(m2); }
    });

    it("\"More\" on a card wider than 420 px: there when the abstract is cut, and only then, at every length (N1: the double that decides it has the card's own width)", async function () {
        const word = "contact ", wrong = [], seen = new Set();
        for (let n = 30; n <= 90; n += 4) {
            fullL.setField("abstractNote", word.repeat(n).trim());
            await fullL.saveTx({ skipSelect: true });
            const m = await openMenu([fullL, fullG]);
            try {
                const abs = m.querySelector(".wv-refs-card-abs"), more = m.querySelector(".wv-refs-card-more");
                assert.ok(abs && more, "fixture: an abstract and its More");
                const cut = abs.scrollHeight > abs.clientHeight + 1;
                seen.add(cut);
                if (cut === more.hidden) wrong.push(n + " words: cut " + cut + ", More " + !more.hidden);
            }
            finally { await closeMenu(m); }
        }
        fullL.setField("abstractNote", "");
        await fullL.saveTx({ skipSelect: true });
        assert.equal(seen.size, 2, "fixture: some cut, some whole");
        assert.deepEqual(wrong, []);
    });

    it("light and dark: the library button's frame and words in Zotero's colours of the theme", async function () {
        const was = Services.prefs.prefHasUserValue("ui.systemUsesDarkTheme") ? Services.prefs.getIntPref("ui.systemUsesDarkTheme") : null;
        const seen = {};
        try {
            for (const dark of [0, 1]) {
                Services.prefs.setIntPref("ui.systemUsesDarkTheme", dark);
                await wvT.sleep(300);   // fixed-wait: the theme change reaches the window's style
                const m = await openMenu([threeU, threeG]);
                try {
                    const lib = libBtn(m);
                    const probe = doc.createElement("div");
                    probe.style.color = "var(--fill-quinary)";
                    m.appendChild(probe);
                    const quinary = win.getComputedStyle(probe).color;
                    probe.remove();
                    assert.equal(win.getComputedStyle(lib).borderTopColor, quinary, "the frame in --fill-quinary (" + (dark ? "dark" : "light") + ")");
                    assert.match(String(lib.getAttribute("image")), new RegExp("/" + (dark ? "dark" : "light") + "/library\\.svg$"), "the theme's library icon");
                    seen[dark] = [quinary, win.getComputedStyle(labelEl(lib)).color];
                }
                finally { await closeMenu(m); }
            }
            assert.notEqual(seen[0][1], seen[1][1], "the words' colour follows the theme");
        }
        finally {
            if (was === null) Services.prefs.clearUserPref("ui.systemUsesDarkTheme");
            else Services.prefs.setIntPref("ui.systemUsesDarkTheme", was);
        }
    });

    it("the right-click menu's icons: every button but the library's wears the icon of its entry in the items list's menu, in that menu's colour, light and dark (MJT 2026-12-18 15:42); the library button the left pane's, in colour (16:45)", async function () {
        wvT.method("_wvItemsMenuOpenIcons");
        const was = Services.prefs.prefHasUserValue("ui.systemUsesDarkTheme") ? Services.prefs.getIntPref("ui.systemUsesDarkTheme") : null;
        // The entries as the items list's menu has them: Zotero's own classes (_menu.scss), the Open
        // entries as Weavero draws them there (tab-split.ts _wvItemsMenuOpenIcons), and Weavero's Open
        // in External Viewer, made for each theme below (pane.ts _appendExternalViewerToItemsMenu).
        const menu = doc.createXULElement("menupopup");
        const entry = (cls, set) => {
            const mi = doc.createXULElement("menuitem");
            mi.setAttribute("class", "menuitem-iconic " + cls);
            if (set) set(mi);
            menu.appendChild(mi);
            return mi;
        };
        const openIn = (where) => (mi) => {
            mi.setAttribute("data-l10n-id", "item-menu-viewAttachment");
            mi.setAttribute("data-l10n-args", JSON.stringify({ attachmentType: "pdf", numAttachments: 1, openIn: where }));
        };
        const of = /** @type {any} */ ({
            tab: entry("zotero-menuitem-attachments-pdf", openIn("tab")),
            split: entry("zotero-menuitem-attachments-pdf", (mi) => { mi.id = "wv-itemmenu-split"; mi.setAttribute("data-l10n-args", JSON.stringify({ type: "pdf" })); }),
            window: entry("zotero-menuitem-attachments-pdf", openIn("window")),
            online: entry("zotero-menuitem-view-online"),
        });
        entry("zotero-menuitem-show-file");   // the entry External Viewer goes after
        doc.documentElement.appendChild(menu);
        const colours = [];
        try {
            wv._wvItemsMenuOpenIcons(doc, menu, win);
            for (const dark of [0, 1]) {
                Services.prefs.setIntPref("ui.systemUsesDarkTheme", dark);
                await wvT.sleep(300);   // fixed-wait: the theme change reaches the window's style
                const oldV = menu.querySelector("#wv-itemmenu-open-external");
                if (oldV) oldV.remove();
                await wvT.withPref("weavero.enableOpenExternalViewer", true, async () => { wv._appendExternalViewerToItemsMenu(doc, menu, [withPdf], win); });
                of.viewer = menu.querySelector("#wv-itemmenu-open-external");
                assert.ok(of.viewer, "fixture: the menu's Open in External Viewer");
                // Read while the menu is open: a popup never shown yet gives its entries no style.
                const want = {};
                menu.openPopupAtScreen(win.screenX + 40, win.screenY + 40, true);
                try {
                    assert.ok(await wvT.waitFor(() => menu.state === "open" || null, 5000, 20), "fixture: the menu on screen");
                    for (const a of Object.keys(of)) {
                        const e = win.getComputedStyle(of[a]);
                        const css = /url\("?([^"]+?)"?\)/.exec(e.getPropertyValue("--menuitem-icon") || e.listStyleImage);
                        want[a] = { url: of[a].getAttribute("image") || (css && css[1]), fill: win.getComputedStyle(of[a].querySelector(":scope > .menu-icon") || of[a]).fill };
                    }
                }
                finally {
                    menu.hidePopup();
                    await wvT.waitFor(() => menu.state === "closed" || null, 3000, 20);
                }
                const m = await openMenu([withPdf]);
                try {
                    const theme = dark ? "dark" : "light";
                    const L0 = rowOf(m).querySelector(':scope > [data-wv-refs-act="library"]');
                    assert.equal(L0.getAttribute("image"), "chrome://zotero/skin/collection-tree/16/" + theme + "/library.svg", "library: the collections pane's icon, in colour (" + theme + ")");
                    for (const a of ACTS) {
                        const b = rowOf(m).querySelector(':scope > [data-wv-refs-act="' + a + '"]');
                        const { url, fill } = want[a];
                        assert.ok(url, a + ": the menu's entry has an icon");
                        assert.equal(b.getAttribute("image"), url, a + ": the icon of its entry in the menu (" + theme + ")");
                        // A file's icon carries its own colours; the others take the menu's.
                        if (a === "viewer") { assert.include(url, "/" + theme + "/attachment-pdf.svg", "the theme's PDF icon"); continue; }
                        const icon = b.querySelector(":scope > .menu-icon") || b.querySelector("image, img");
                        assert.ok(icon, a + ": its icon's element");
                        const s = win.getComputedStyle(icon);
                        // Zotero's rule paints a menu's icons currentColor on macOS (_menu.scss).
                        if (!Zotero.isMac) assert.equal(s.fill, fill, a + ": in its entry's colour (" + theme + ")");
                        assert.include(s.getPropertyValue("-moz-context-properties"), "fill", a + ": the colour reaches the drawing");
                        if (a === "online") colours.push(s.fill);
                    }
                }
                finally { await closeMenu(m); }
            }
            assert.notEqual(colours[0], colours[1], "the colour follows the theme");
        }
        finally {
            menu.remove();
            if (was === null) Services.prefs.clearUserPref("ui.systemUsesDarkTheme");
            else Services.prefs.setIntPref("ui.systemUsesDarkTheme", was);
        }
    });

    // Every surface now asks for the card without it (noLib) and adds its button line (cardbtn140; the
    // Researchers hover card: people-pane.spec.js); the default stays for any other caller.
    it("the card keeps its library line when asked without noLib (_wvRefsCardOf's default)", async function () {
        wvT.method("_wvRefsCardOf");
        const card = wv._wvRefsCardOf(doc, [threeU, threeG]);
        assert.ok(card && card.querySelector(".wv-refs-card-lib"), "the library line stays there");
    });

    it("Settings: one row of five ticks under References, each bound to its pref, every pref on by default; never greyed (the Feeds card uses them too, review F1)", async function () {
        for (const a of ACTS) {
            assert.isTrue(Services.prefs.getDefaultBranch("extensions.zotero.weavero.").getBoolPref(PREF[a]), PREF[a] + " on by default");
        }
        const rootURI = await wvT.rootURI();
        const html = await (await fetch(rootURI + "prefs.html")).text();
        assert.include(html, "referencesCardTab", "the pane holds the ticks");
        assert.match(html, /<vbox id="wv-refs-card-buttons-block" class="wv-block wv-subblock" data-gated-by="enableReferences" data-wv-no-grey="true" data-wv-in="g5-literature g11-references">\s*<vbox class="wv-dep">\s*<html:div class="wv-show-row">\s*<html:span class="wv-show-label" data-l10n-id="weavero-pref-relations-references-card-buttons"\/>/,
            "its own search block, folded and searched with References, never greyed (data-wv-no-grey), one row");
        // Its words name both cards.
        assert.match(L().wvStr("weavero-pref-relations-references-card-buttons-desc", null, null), /Feeds/, "the description names the Feeds card too");
        const block = html.slice(html.indexOf("weavero-pref-relations-references-card-buttons\""));
        for (const a of ACTS) assert.include(block.slice(0, 2000), "extensions.zotero.weavero." + PREF[a], PREF[a] + " in the one row");
        const at = ACTS.map(a => block.indexOf("extensions.zotero.weavero." + PREF[a] + '"'));
        assert.deepEqual(at, at.slice().sort((x, y) => x - y), "the ticks in the buttons' order");
    });
});
