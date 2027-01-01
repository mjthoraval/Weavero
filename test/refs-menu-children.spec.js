/* global describe, it, before, after, afterEach, assert, Zotero, wvT, PathUtils, IOUtils, Components, Services */
// The reference menu opens the cited item's own attachments and notes (MJT 2026-11-24, on
// the menu of Carslaw & Jaeger 1959, a book whose only attachment is a DjVu file: "When the
// item cited in the reference has some attachment files or item notes, I would like to get
// options to open them"; his pick of the layout, "Listed in the menu"). Under Show in
// Library, one row per attachment and per child note, each with the icon the items list
// draws for it and its name:
//   - EVERY attachment has its row (MJT 2026-12-02, "I should also be able to see all the
//     attachments in the reference card"), in the order of Zotero's Attachments section:
//     the user's default first where the section puts it (a file always, a link with the
//     "default first" setting on), else Zotero's best, then the item's own order
//     (lib/ref-children.ts); the PDF or EPUB the buttons open (refs.ts _wvRefsChildren) too.
//     Every file the reader shows (a PDF, an EPUB, an HTML snapshot -- "Should also work for
//     snapshots", MJT 2026-11-24) is a row a click opens, with the card's New Tab / Split
//     View / New Window buttons at its end, and External Viewer on a PDF or EPUB (MJT 2026-12-19;
//     its ticks and its launch: refs-card-buttons.spec.js), shown on hover or with the highlight
//     (MJT 2026-12-03; until then a submenu of the first three);
//   - every icon of the menu is DRAWN, not only laid out (iconsDrawn: Firefox 153's lazy menu
//     icons, the empty band of 2026-12-02);
//   - any other file opens as Zotero opens an attachment (ZoteroPane.viewAttachment: the
//     system's application for DjVu, Word ...) with NO question, as Zotero's double-click
//     (MJT 2026-11-24, "Open, no question"); a program is still refused with the links'
//     notice (url.ts _wvMayOpenAttachment, `askExternal: false` for these rows only);
//   - a linked URL opens through Weavero's link launcher (url.ts _launchURL);
//   - a note opens in a note tab, ZoteroPane.openNote(id, { openInWindow: false }) ONLY
//     (CLAUDE.md, hard invariant);
//   - a file missing from the disk: greyed out, "File Not Found" (Zotero's words) as its
//     tooltip, ONLY when it cannot be fetched -- a linked file, or a stored one in a library
//     without file syncing; else enabled, and Zotero downloads it first (MJT 2026-11-24,
//     "Enabled, downloads": a file row through viewAttachment, a document of the reader's
//     through Zotero.Sync.Runner.downloadFile, as viewAttachment does);
//   - more than eight rows in a section (attachments or notes): seven, then "Show N More",
//     which shows the rest in place, the menu left open (2026-12-02; it replaced the one
//     "Attachments and Notes" submenu past five rows of 2026-11-24);
//   - a caption over the rows (MJT 2026-11-25, on the same menu: "There should be a clear
//     Attachments title for the attachments below the item. Otherwise, it appears confusing in
//     this form"): "Attachment" / "Attachments" over the attachments, "Note" / "Notes" over the
//     notes -- the toolkit's `menucaption`, the heading of a <select>'s option group, not an
//     entry: Up and Down pass it, the pointer does not highlight it, a click runs nothing,
//     nothing focuses it, and it is drawn in the entries' own colour in light and dark; its
//     count is every row of its section, shown or not.
// The menu is ONE whatever opened it (a mark, a row's ⋯, a right-click, the library pane's
// rows): _wvRefsMenu, called here with the library pane's stand-in and a reader's. Nothing is
// opened on the test machine: every opener is a recorder for the duration of a test.
describe("Weavero — references: the menu opens the cited item's attachments and notes", function () {
    this.timeout(120000);
    let wv, win, doc, zp;
    const made = [];
    const dirs = [];
    let calls = [], asked = [], refused = [], answer = false;
    let orig = /** @type {any} */ ({});
    let cj, cjDjvu, cjNote;
    let multi, mPdfA, mPdfB, mEpub, mSnap, mLink;
    let snapOnly, soSnap;
    let trio, trioLink, trioPdf, trioCsv;
    let urlA, urlANoUrl, urlAOther, urlNone, urlNoneBare, urlNoneWith;
    let defItem, dPdf, dEpub, dLink;
    let twelve, twelveKids, nineNotes, nineNotesKids;
    let many, manyKids, five, fiveKids;
    let gone, gonePdf, goneDjvu, goneLinked;
    let exe, exeFile;

    async function article(title) {
        const it = new Zotero.Item("book");
        it.libraryID = Zotero.Libraries.userLibraryID;
        it.setField("title", title);
        it.setField("date", "1959");
        it.setCreators([{ creatorType: "author", lastName: "Carslaw", firstName: "H. S." }]);
        await it.saveTx();
        made.push(it);
        return it;
    }
    async function tmpFile(name, body) {
        const dir = PathUtils.join(PathUtils.tempDir, "wv-refs-children-" + Date.now() + "-" + Math.floor(Math.random() * 1e6));
        await IOUtils.makeDirectory(dir);
        dirs.push(dir);
        const path = PathUtils.join(dir, name);
        await IOUtils.writeUTF8(path, body || "WV-TEST");
        return path;
    }
    /** A stored file under `parent`, of content type `ct`, added at `added` (Zotero's best
     *  order reads dateAdded). */
    async function fileAtt(parent, name, ct, added, body) {
        const path = await tmpFile(name, body);
        const att = await Zotero.Attachments.importFromFile({ file: Zotero.File.pathToFile(path), parentItemID: parent.id });
        if (ct) att.attachmentContentType = ct;
        if (added) att.setField("dateAdded", added);
        await att.saveTx();
        made.unshift(att);
        return att;
    }
    async function pdfAtt(parent, name, added) {
        return fileAtt(parent, name, "application/pdf", added, wvT.minimalPDFBytes());
    }
    async function snapshotAtt(parent, title, added) {
        const path = await tmpFile("snapshot.html", "<html><head><title>" + title + "</title></head><body><p>WV-TEST snapshot</p></body></html>");
        const A = /** @type {any} */ (Zotero.Attachments);
        const att = await A.importSnapshotFromFile({ file: path, url: "https://example.org/wv-snapshot", title, contentType: "text/html", charset: "utf-8", parentItemID: parent.id, singleFile: true });
        if (added) { att.setField("dateAdded", added); await att.saveTx(); }
        made.unshift(att);
        return att;
    }
    async function noteOf(parent, html) {
        const n = new Zotero.Item("note");
        n.libraryID = parent.libraryID;
        n.parentID = parent.id;
        n.setNote(html);
        await n.saveTx();
        made.unshift(n);
        return n;
    }

    /** The library pane's stand-in (cited-by.ts _wvCbSecCtx): Split applies there. */
    const libCtx = () => ({ wvLib: true, itemID: 0, _window: win, tabID: null, type: "pdf" });
    /** A reader's stand-in in the main window with no tab: no Split (_wvRefsCanSplit). */
    const readerCtx = () => ({ _window: win, itemID: null, tabID: null });

    async function openMenu(item, ctx) {
        const old = doc.getElementById("wv-refs-menu");
        if (old) await closeMenu(old);
        wvT.pointerAway(win);   // no row pointed at but by the test
        const btn = doc.getElementById("tab-bar-container") || doc.documentElement;
        wv._wvRefsMenu(ctx || libCtx(), [item.id], "none", btn);
        const m = await wvT.waitFor(() => { const p = doc.getElementById("wv-refs-menu"); return p && p.state === "open" ? p : null; }, 5000, 20);
        assert.ok(m, "the menu on screen");
        await wvT.sleep(100);
        return m;
    }
    /** The whole menu closed, its open submenus first: on macOS (Zotero 10) a menu's hidePopup()
     *  with a submenu open closes only the submenu and the menu stays up (macOS CI probe,
     *  2026-12-08: Copy As closed at 252 ms, the menu still open 3 s later). macOS fades each
     *  close (~0.3 s): the 3-s waits cover it. */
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
    /** The menu's children as kinds: the card, its button row, separators, captions by their
     *  words, entries by their act; a document's row with its buttons (MJT 2026-12-03) "row:child". */
    //  The card's button row is the card's own child since cardbtn140 (MJT 2026-12-20 20:08, right
    //  under the reference): read as "btns" right after "card" when the card holds it; where in the
    //  card it sits is held by refs.spec.js's rowGeometry ("the row in the card, right after the
    //  reference"), refs-cards.spec.js's "one reference: its card in the popup" case and the menus'
    //  asserts in cited-by.spec.js and feeds.spec.js ("the row right under the reference").
    const shapeOf = (m) => Array.from(m.children).flatMap(el => el.classList.contains("wv-refs-card") ? (el.querySelector(":scope > menugroup.wv-refs-btn-row") ? ["card", "btns"] : ["card"]) : [el]).map(el => typeof el === "string" ? el : el.localName === "menugroup" ? (el.classList.contains("wv-refs-btn-row") ? "btns" : el.classList.contains("wv-refs-att-row") ? "row:child" : "row")
        : el.localName === "menuseparator" ? "-" : el.localName === "menucaption" ? "cap:" + el.getAttribute("label") : el.localName + ":" + (actOf(el) || "?"));
    /** A popup's rows, by their entry: the row's own, or the first of a document's row. */
    const rowsIn = (popup) => Array.from(popup.querySelectorAll(':scope > [data-wv-refs-act="child"], :scope > menugroup.wv-refs-att-row > [data-wv-refs-act="child"]'));
    /** A document's row's buttons, after its entry. */
    const rowBtns = (row) => Array.from(row.parentElement.querySelectorAll(":scope > menuitem.wv-refs-att-btn"));
    const shown = (el) => win.getComputedStyle(el).visibility === "visible";
    const rowIds = (popup) => rowsIn(popup).map(r => Number(r.getAttribute("data-wv-refs-child")));
    const rowOf = (m, it) => m.querySelector('[data-wv-refs-act="child"][data-wv-refs-child="' + it.id + '"]');
    const btnActs = (m) => Array.from(m.querySelectorAll(":scope > .wv-refs-card > menugroup.wv-refs-btn-row > *")).map(actOf);
    /** The icon file the items list draws for `it` (item.js getItemTypeIconName; the stored
     *  other file is drawn as `document`, _item-tree.scss $-itemTypesMap). */
    const iconFileOf = (it) => {
        let f = String(it.getItemTypeIconName()).replace(/([a-z0-9])([A-Z])/g, "$1-$2").replace(/([A-Z]+)([A-Z][a-z])/g, "$1-$2").toLowerCase();
        return f === "attachment-file" ? "document" : f;
    };
    async function assertIcon(row, it, label) {
        const url = String(row.getAttribute("image"));
        assert.match(url, new RegExp("^chrome://zotero/skin/item-type/16/(light|dark)/" + iconFileOf(it) + "\\.svg$"), label + ": the items list's icon (" + url + ")");
        assert.ok(row.classList.contains(row.localName === "menu" ? "menu-iconic" : "menuitem-iconic"), label + ": drawn as an icon");
        const txt = await Zotero.File.getContentsFromURLAsync(url);
        assert.include(String(txt), "<svg", label + ": the icon's file is there");
    }
    /** Firefox 143 and later (Zotero 11) make a menu entry's `image` a lazy `<html:img>` (bug 1979338). */
    const lazyMenuIcons = () => parseInt(String(Services.appinfo.platformVersion), 10) >= 143;
    /** Every icon the open menu shows is DRAWN: its picture loaded (naturalWidth), not only its
     *  16-px box laid out. Zotero 11 (Firefox 153) makes a menu entry's icon an
     *  `<html:img loading="lazy">` (toolkit elements/menu.js), and Firefox 153 ESR leaves a lazy
     *  icon in a popup unloaded where its intersection check clips it away (Mozilla bug 2084270,
     *  wontfix on ESR 153; Firefox's own workaround, bug 2009279, loads them eagerly): MJT's
     *  reference menu of 2026-12-02 showed the button row as an empty band and the link's row
     *  without its icon -- the boxes were there, nothing in them. */
    async function iconsDrawn(m, label) {
        // Zotero 10 (Firefox 140) draws an entry's `image` as a xul:image, never lazy: nothing to check.
        if (!lazyMenuIcons()) return;
        const imgs = () => Array.from(m.querySelectorAll(":scope > menugroup > * > img.menu-icon, :scope > .wv-refs-card > menugroup > * > img.menu-icon, :scope > :is(menu, menuitem):not([hidden]) > img.menu-icon"))
            .filter(i => i.hasAttribute("srcset"));
        assert.isAbove(imgs().length, 0, label + ": icons to check");
        // The clipping that leaves a lazy icon unloaded does not happen in the headless Linux
        // runner (its icons loaded before the fix, 2026-12-02 run cards1202red), so the guard
        // also checks the cure itself: no icon left lazy.
        assert.deepEqual(imgs().filter(i => i.getAttribute("loading") === "lazy").map(i => i.parentNode.getAttribute("data-wv-refs-act") || i.parentNode.getAttribute("label")), [],
            label + ": every icon loads eagerly (Firefox 153 ESR may never load a lazy one in a popup, Mozilla bug 2084270)");
        const ok = await wvT.waitFor(() => imgs().every(i => i.complete && i.naturalWidth > 0) || null, 3000, 50);
        assert.ok(ok, label + ": every icon drawn " + JSON.stringify(imgs().map(i => [i.parentNode.getAttribute("data-wv-refs-act") || i.parentNode.getAttribute("label"), i.getAttribute("loading"), i.complete, i.naturalWidth])));
    }

    /** File syncing on or off for every library, for the rest of the test (afterEach gives it back). */
    function setSyncing(on) {
        const L = /** @type {any} */ (Zotero.Sync.Storage.Local);
        L.getEnabledForLibrary = () => !!on;
    }

    function install() {
        calls = []; asked = []; refused = []; answer = false;
        zp.viewAttachment = async (id) => { calls.push(["viewAttachment", id]); };
        zp.openNote = async (id, opts) => { calls.push(["openNote", id, JSON.parse(JSON.stringify(opts === undefined ? null : opts))]); };
        wv._wvAskOpenExternal = (_w, name) => { asked.push(name); return answer; };
        wv._wvShowLinkRefused = (msg) => { refused.push(String(msg)); };
        wv._launchURL = (url) => { calls.push(["launchURL", url]); };
        wv._wvRefsAct = async (_rd, act, ids) => { calls.push([act, ids[0]]); return true; };
    }

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        wvT.method("_wvRefsMenu");
        win = Zotero.getMainWindow(); doc = win.document; zp = win.ZoteroPane;
        orig = { viewAttachment: zp.viewAttachment, openNote: zp.openNote,
            syncEnabled: /** @type {any} */ (Zotero.Sync.Storage.Local).getEnabledForLibrary,
            download: /** @type {any} */ (Zotero.Sync.Runner).downloadFile };
        // MJT's case: a book whose only attachment is a DjVu file, here with a note too.
        cj = await article("Conduction of heat in solids");
        cjDjvu = await fileAtt(cj, "Carslaw Jaeger 1959.djvu", "image/vnd.djvu");
        cjNote = await noteOf(cj, "<h1>Reading notes on chapter 2</h1><p>WV-TEST</p>");
        // Several documents the reader shows: two PDFs (the older the best), an EPUB, a
        // snapshot, and a linked URL.
        multi = await article("WV-TEST several documents");
        mPdfA = await pdfAtt(multi, "Main text.pdf", "2020-01-01 10:00:00");
        mPdfB = await pdfAtt(multi, "Supplementary material.pdf", "2021-01-01 10:00:00");
        mEpub = await fileAtt(multi, "Book edition.epub", "application/epub+zip", "2022-01-01 10:00:00");
        mSnap = await snapshotAtt(multi, "Publisher page", "2023-01-01 10:00:00");
        mLink = await /** @type {any} */ (Zotero.Attachments).linkFromURL({ url: "https://example.org/wv-data", parentItemID: multi.id, title: "Data repository" });
        made.unshift(mLink);
        // A link added first, then a PDF and a table (MJT's case of 2026-12-02 with one more
        // file): Zotero's best is the PDF; the item's own order (by title) puts the link
        // before the table.
        trio = await article("WV-TEST a link, a PDF and a table");
        trioLink = await /** @type {any} */ (Zotero.Attachments).linkFromURL({ url: "https://example.org/wv-trio-page", parentItemID: trio.id, title: "Data repository page" });
        made.unshift(trioLink);
        trioPdf = await pdfAtt(trio, "Main text.pdf");
        trioCsv = await fileAtt(trio, "Table S1.csv", "text/csv");
        // Zotero's best by URL is three-way (item.js getBestAttachments, `value=? DESC`: SQLite puts
        // NULL last): the item's URL, then ANOTHER URL, then none. Two PDFs under an item with a
        // URL: an older one with no URL, a newer one with another URL -- Zotero takes the newer.
        // And under an item with no URL, two files: the older with none, the newer with one.
        urlA = await article("WV-TEST a PDF with another URL");
        urlA.setField("url", "https://example.org/wv-item-page");
        await urlA.saveTx();
        urlANoUrl = await pdfAtt(urlA, "Dropped in.pdf", "2020-01-01 10:00:00");
        urlAOther = await pdfAtt(urlA, "Saved by the Connector.pdf", "2021-01-01 10:00:00");
        urlAOther.setField("url", "https://example.org/wv-publisher.pdf");
        await urlAOther.saveTx();
        urlNone = await article("WV-TEST no URL, a file with one");
        urlNoneBare = await fileAtt(urlNone, "Table S1.csv", "text/csv", "2020-01-01 10:00:00");
        urlNoneWith = await fileAtt(urlNone, "Table S2.csv", "text/csv", "2021-01-01 10:00:00");
        urlNoneWith.setField("url", "https://example.org/wv-table-s2.csv");
        await urlNoneWith.saveTx();
        // The user's default (review 2026-12-02): an older PDF (Zotero's best), an EPUB and a
        // link, the default set on the EPUB or the link by the test.
        defItem = await article("WV-TEST a default attachment");
        dPdf = await pdfAtt(defItem, "Main text.pdf", "2019-01-01 10:00:00");
        dEpub = await fileAtt(defItem, "Book edition.epub", "application/epub+zip", "2020-01-01 10:00:00");
        dLink = await /** @type {any} */ (Zotero.Attachments).linkFromURL({ url: "https://example.org/wv-def-page", parentItemID: defItem.id, title: "Publisher page" });
        made.unshift(dLink);
        // A web page saved as a snapshot, nothing else.
        snapOnly =await article("WV-TEST a snapshot alone");
        soSnap = await snapshotAtt(snapOnly, "Saved web page");
        // Six rows (four files, two notes) and five.
        many = await article("WV-TEST six children");
        manyKids = [];
        for (const n of ["Table S1.csv", "Table S2.csv", "Table S3.csv", "Table S4.csv"]) manyKids.push(await fileAtt(many, n, "text/csv"));
        for (const t of ["First note", "Second note"]) manyKids.push(await noteOf(many, "<h1>" + t + "</h1>"));
        five = await article("WV-TEST five children");
        fiveKids = [];
        for (const n of ["Table S1.csv", "Table S2.csv", "Table S3.csv"]) fiveKids.push(await fileAtt(five, n, "text/csv"));
        for (const t of ["First note", "Second note"]) fiveKids.push(await noteOf(five, "<h1>" + t + "</h1>"));
        // Past the cap of eight rows (lib/ref-children.ts WV_REF_ROWS_CAP): twelve files (and two
        // notes), nine notes.
        twelve = await article("WV-TEST twelve files");
        twelveKids = [];
        for (let i = 10; i <= 21; i++) twelveKids.push(await fileAtt(twelve, "Table S" + i + ".csv", "text/csv"));
        for (const t of ["First note", "Second note"]) await noteOf(twelve, "<h1>" + t + "</h1>");
        nineNotes = await article("WV-TEST nine notes");
        nineNotesKids = [];
        for (let i = 1; i <= 9; i++) nineNotesKids.push(await noteOf(nineNotes, "<h1>Note " + i + "</h1>"));
        // Files gone from the disk: the PDF the grid opens and a DjVu (stored), and a linked
        // file (no server ever holds it).
        gone = await article("WV-TEST files missing");
        gonePdf = await pdfAtt(gone, "Gone.pdf");
        goneDjvu = await fileAtt(gone, "Gone.djvu", "image/vnd.djvu");
        const linkedPath = await tmpFile("Linked scan.djvu");
        goneLinked = await /** @type {any} */ (Zotero.Attachments).linkFromFile({ file: Zotero.File.pathToFile(linkedPath), parentItemID: gone.id });
        goneLinked.attachmentContentType = "image/vnd.djvu";
        await goneLinked.saveTx();
        made.unshift(goneLinked);
        for (const a of [gonePdf, goneDjvu, goneLinked]) { const p = await a.getFilePathAsync(); if (p) await IOUtils.remove(p); }
        // A program attached to an item.
        exe = await article("WV-TEST a program");
        exeFile = await fileAtt(exe, "Supplementary data.exe", "application/octet-stream");
    });

    afterEach(function () {
        zp.viewAttachment = orig.viewAttachment;
        zp.openNote = orig.openNote;
        /** @type {any} */ (Zotero.Sync.Storage.Local).getEnabledForLibrary = orig.syncEnabled;
        /** @type {any} */ (Zotero.Sync.Runner).downloadFile = orig.download;
        for (const k of ["_wvAskOpenExternal", "_wvShowLinkRefused", "_launchURL", "_wvRefsAct", "_wvRefsOpenTab"]) delete wv[k];
    });

    after(async function () {
        const p = doc && doc.getElementById("wv-refs-menu");
        if (p) await closeMenu(p);
        await wvT.erase(...made);
        for (const d of dirs) { try { await IOUtils.remove(d, { recursive: true }); } catch (e) {} }
    });

    it("a cited book with a DjVu file and a note: under Show in Library, a row for each, with the items list's icon and its name, each under its caption", async function () {
        const m = await openMenu(cj);
        try {
            assert.deepEqual(shapeOf(m), ["card", "btns", "-", "cap:Attachment", "menuitem:child", "cap:Note", "menuitem:child"],
                "the card and its buttons, then the file under \"Attachment\" and the note under \"Note\"");
            assert.deepEqual(btnActs(m), ["library", "copy-as"], "no PDF or EPUB: Show in Library and Copy As");
            assert.deepEqual(rowIds(m), [cjDjvu.id, cjNote.id], "the attachment, then the note");
            const f = rowOf(m, cjDjvu), n = rowOf(m, cjNote);
            assert.equal(f.getAttribute("data-wv-refs-kind"), "file");
            assert.equal(n.getAttribute("data-wv-refs-kind"), "note");
            assert.equal(f.getAttribute("label"), cjDjvu.getField("title"), "the attachment's title, as the Attachments section shows it");
            assert.equal(n.getAttribute("label"), cjNote.getNoteTitle(), "the note's title");
            assert.equal(n.getAttribute("label"), "Reading notes on chapter 2");
            await assertIcon(f, cjDjvu, "the DjVu file");
            assert.include(["attachment-image", "document"], iconFileOf(cjDjvu), "a DjVu is drawn as an image (Zotero 11) or a document");
            await assertIcon(n, cjNote, "the note");
            assert.equal(iconFileOf(cjNote), "note");
            assert.isFalse(f.hasAttribute("disabled") && f.getAttribute("disabled") !== "false", "the file is there: enabled");
            await iconsDrawn(m, "the DjVu's menu");
        }
        finally { await closeMenu(m); }
    });

    // MJT 2026-12-02, Barenblatt & Zel'dovich 1972 cited in a book, its menu: the card, an
    // empty band, then "Attachment" over one row, the link -- "Why the empty space? I should
    // also be able to see all the attachments in the reference card". The band was the button
    // row with none of its icons drawn (iconsDrawn); the PDF the buttons open had no row.
    it("an item with a link, a PDF and a file: three rows under \"Attachments\", Zotero's best (the PDF) first, each with its icon drawn; no empty band", async function () {
        const best = await trio.getBestAttachment();
        assert.equal(best && best.id, trioPdf.id, "fixture: Zotero's best is the PDF");
        const m = await openMenu(trio);
        try {
            const rest = trio.getAttachments().filter(id => id !== trioPdf.id);
            assert.deepEqual(rowIds(m), [trioPdf.id, ...rest], "every attachment, the best first, then the item's own order");
            assert.deepEqual(rest, [trioLink.id, trioCsv.id], "fixture: the link before the table in the item's order");
            assert.deepEqual(shapeOf(m), ["card", "btns", "-", "cap:Attachments", "row:child", "menuitem:child", "menuitem:child"]);
            // DEC-55: the library button first; View Online for the link's page (Zotero's View Online
            // takes any attachment's URL, locateMenu.js).
            assert.deepEqual(btnActs(m), ["library", "tab", "split", "window", "online", "viewer", "copy-as"], "the buttons still open the PDF");
            for (const it of [trioPdf, trioLink, trioCsv]) {
                const r = rowOf(m, it);
                assert.equal(r.getAttribute("label"), it.getField("title"), it.getField("title") + ": its title, as the Attachments section");
                await assertIcon(r, it, it.getField("title"));
            }
            await iconsDrawn(m, "the three rows and the buttons");
            // No empty band: the card holds what it shows, no picture box without a picture, and
            // the button row right under it shows its buttons.
            const card = m.querySelector(":scope > .wv-refs-card");
            assert.isNull(card.querySelector(".wv-refs-card-ga"), "no picture: no box for one");
            const kids = Array.from(card.children).filter(k => win.getComputedStyle(k).display !== "none");
            const cs = win.getComputedStyle(card);
            // Each part's own margins counted: the button row, in the card since cardbtn140, keeps 4 px
            // above it (refs.ts CARD_CSS).
            const vm = (k) => { const ks = win.getComputedStyle(k); return parseFloat(ks.marginTop) + parseFloat(ks.marginBottom); };
            const inner = kids.reduce((s, k) => s + k.getBoundingClientRect().height + vm(k), 0) + (kids.length - 1) * (parseFloat(cs.rowGap) || 0)
                + parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom);
            assert.approximately(card.getBoundingClientRect().height, inner, 1.5, "the card is as tall as what it shows (" + kids.map(k => k.className + " " + Math.round(k.getBoundingClientRect().height)).join(", ") + ")");
            const row = m.querySelector(":scope > .wv-refs-card > menugroup.wv-refs-btn-row");
            const refEl = card.querySelector(":scope > .wv-refs-card-ref");
            assert.approximately(row.getBoundingClientRect().top, refEl.getBoundingClientRect().bottom + parseFloat(win.getComputedStyle(row).marginTop), 1, "the buttons right under the reference (cardbtn140)");
            assert.isAtMost(row.getBoundingClientRect().height, 32, "the button row one button high (" + row.getBoundingClientRect().height + ")");
        }
        finally { await closeMenu(m); }
    });

    // Review 2026-12-02: Zotero's getBestAttachments sorts `value=? DESC`, and SQLite puts NULL
    // last, so an attachment with ANOTHER URL ranks above one with none (lib/ref-children.ts
    // wvRefSqlEqRank). Asserted against Zotero's own getBestAttachment().
    it("Zotero's best by URL is three-way: the item's URL, then another URL, then none (the first row and the buttons)", async function () {
        for (const [item, want, other, label] of [[urlA, urlAOther, urlANoUrl, "item with a URL, two PDFs"], [urlNone, urlNoneWith, urlNoneBare, "item with no URL, two files"]]) {
            const best = await item.getBestAttachment();
            assert.equal(best && best.id, want.id, label + ": fixture, Zotero's best is the newer file, the one with a URL");
            install();
            const m = await openMenu(item);
            try {
                assert.deepEqual(rowIds(m), [want.id, other.id], label + ": Zotero's best first");
                if (want === urlAOther) {
                    m.querySelector('menugroup > menuitem[data-wv-refs-act="tab"]').doCommand();
                    assert.ok(await wvT.waitFor(() => calls.length, 3000, 20));
                    assert.deepEqual(calls.splice(0), [["tab", want.id]], label + ": the buttons open Zotero's best");
                }
            }
            finally { await closeMenu(m); }
        }
    });

    // Review 2026-12-02: Weavero's getBestAttachment returns the user's default whenever it is a
    // FILE, whatever the "default first" setting says, and Zotero's Attachments section puts
    // getBestAttachment() first (attachmentsBox.js _updateAttachmentIDs); the setting only
    // decides a linked URL's place (attachments.ts _wvDefPaneHoist). An EPUB default with the
    // setting off came first in the section and second in the menu. The section's own order is
    // read through Zotero's code with Weavero's layer on it (the window's attachments-box class).
    it("the user's default attachment: the rows in the Attachments section's own order, the \"default first\" setting on or off, the default a file or a link", async function () {
        wvT.method("_wvSetDefaultChild");
        async function sectionOrder(item) {
            let C = win.customElements.get("attachments-box");
            if (!C) { doc.createXULElement("attachments-box"); C = win.customElements.get("attachments-box"); }
            assert.ok(C, "Zotero's Attachments section");
            const box = /** @type {any} */ ({ _item: item });
            await C.prototype._updateAttachmentIDs.call(box);
            return box._attachmentIDs;
        }
        const name = (id) => /** @type {any} */ (Zotero.Items.get(id)).getField("title");
        const got = [];
        for (const def of [dEpub, dLink]) {
            assert.isTrue(await wv._wvSetDefaultChild(Zotero.Items.get(def.id)), "fixture: " + name(def.id) + " set as the default");
            assert.ok(await wvT.waitFor(() => wv._wvDefattDerived(defItem).pickID === def.id || null, 3000, 20), "fixture: Weavero reads the new default");
            for (const on of [true, false]) {
                await wvT.withPref("weavero.defattSortFirstDefault", on, async () => {
                    const want = await sectionOrder(defItem);
                    const m = await openMenu(defItem);
                    try { got.push({ def: name(def.id), on, section: want.map(name), menu: rowIds(m).map(name) }); }
                    finally { await closeMenu(m); }
                });
            }
        }
        assert.deepEqual(got.filter(g => JSON.stringify(g.section) !== JSON.stringify(g.menu)), [], "the menu's rows in the section's order: " + JSON.stringify(got));
        // The review's case is among them: the EPUB default first with the setting off.
        const epubOff = got.find(g => g.def === name(dEpub.id) && !g.on);
        assert.equal(epubOff && epubOff.section[0], name(dEpub.id), "fixture: the section puts the EPUB default first, setting off");
        const linkOff = got.find(g => g.def === name(dLink.id) && !g.on);
        assert.equal(linkOff && linkOff.section[0], name(dPdf.id), "fixture: a link default with the setting off stays behind Zotero's best");
    });

    it("each row opens its attachment as before: the best PDF's row a click (the card has its buttons), the link through the launcher", async function () {
        install();
        let m = await openMenu(trio);
        try {
            // The PDF the card's buttons open: no buttons of its own (small140, 2026-12-22), a click opens it.
            assert.deepEqual(rowBtns(rowOf(m, trioPdf)), []);
            rowOf(m, trioPdf).doCommand();
            assert.ok(await wvT.waitFor(() => calls.length, 3000, 20));
            assert.deepEqual(calls.splice(0), [["viewAttachment", trioPdf.id]], "the PDF's row opens the PDF");
        }
        finally { await closeMenu(m); }
        m = await openMenu(trio);
        rowOf(m, trioLink).doCommand();
        assert.ok(await wvT.waitFor(() => calls.length, 3000, 20));
        assert.deepEqual(calls.splice(0), [["launchURL", "https://example.org/wv-trio-page"]]);
        await closeMenu(m);
    });

    it("the DjVu's row opens it as Zotero opens an attachment (ZoteroPane.viewAttachment), with no question (MJT, \"Open, no question\")", async function () {
        install();
        answer = false;   // a question would be answered Cancel: nothing would open
        const m = await openMenu(cj);
        rowOf(m, cjDjvu).doCommand();
        assert.ok(await wvT.waitFor(() => calls.length, 3000, 20), "opened");
        assert.deepEqual(asked, [], "nothing asked");
        assert.deepEqual(calls, [["viewAttachment", cjDjvu.id]], "Zotero's own attachment opening, on the DjVu");
        await closeMenu(m);
        // Everywhere else the question stays: the same file through the links' check.
        install();
        answer = false;
        assert.isFalse(await wv._wvMayOpenAttachment(cjDjvu, win), "the check itself still asks, and Cancel refuses");
        assert.deepEqual(asked, ["Carslaw Jaeger 1959.djvu"], "asked with the file's own name");
    });

    it("the note's row opens the note in a note tab: ZoteroPane.openNote with openInWindow false", async function () {
        install();
        const m = await openMenu(cj);
        rowOf(m, cjNote).doCommand();
        assert.ok(await wvT.waitFor(() => calls.length, 3000, 20), "opened");
        assert.deepEqual(calls, [["openNote", cjNote.id, { openInWindow: false }]]);
        await closeMenu(m);
    });

    it("several documents: the grid opens the best PDF; every document is a row a click opens, with the card's New Tab / Split View / New Window buttons at its end but on the card's own file, the best first; the link a row", async function () {
        const best = await multi.getBestAttachment();
        assert.equal(best && best.id, mPdfA.id, "fixture: Zotero's best is the older PDF");
        install();
        const m = await openMenu(multi);
        try {
            assert.deepEqual(btnActs(m), ["library", "tab", "split", "window", "online", "viewer", "copy-as"], "the buttons open the best PDF (DEC-55: the library button first, View Online for the link)");
            // Every attachment (MJT 2026-12-02, "I should also be able to see all the attachments"),
            // as Zotero's Attachments section lists them: the best first, then the item's order.
            const kids = [mPdfA.id, ...multi.getAttachments().filter(id => id !== mPdfA.id)];
            assert.deepEqual(shapeOf(m), ["card", "btns", "-", "cap:Attachments", ...kids.map(id => id === mLink.id ? "menuitem:child" : "row:child")],
                "under the buttons, \"Attachments\", then a row per document (its entry and its buttons) and the link (an entry)");
            assert.isNull(m.querySelector('menu[data-wv-refs-act="child"]'), "no row is a submenu any more (MJT 2026-12-03)");
            assert.deepEqual(rowIds(m), kids, "every attachment, the best first, then Zotero's order");
            await iconsDrawn(m, "several documents");
            for (const [it, kind] of [[mPdfA, "reader"], [mPdfB, "reader"], [mEpub, "reader"], [mSnap, "reader"], [mLink, "link"]]) {
                const r = rowOf(m, it);
                assert.equal(r.getAttribute("data-wv-refs-kind"), kind, it.getField("title") + ": " + kind);
                assert.equal(r.getAttribute("label"), it.getField("title"), it.getField("title") + ": its title");
                await assertIcon(r, it, it.getField("title"));
            }
            assert.equal(iconFileOf(mSnap), "attachment-snapshot", "the snapshot's own icon");
            assert.equal(iconFileOf(mLink), "attachment-web-link", "the link's own icon");
            // The grid opens the best PDF itself.
            m.querySelector('menugroup > menuitem[data-wv-refs-act="tab"]').doCommand();
            assert.ok(await wvT.waitFor(() => calls.length, 3000, 20));
            assert.deepEqual(calls.splice(0), [["tab", mPdfA.id]], "the grid's New Tab: the best PDF");
        }
        finally { await closeMenu(m); }
        // Each reader row (the best PDF's too): a click opens it as Zotero's Attachments section
        // does; at its end the card's buttons, in its order, on that document -- same icons,
        // words and command -- hidden until the row is pointed at or highlighted, their room kept.
        const L = new (win.Localization)(["weavero.ftl"], true);
        const titleOf = (id) => L.formatMessagesSync([id])[0].attributes.find(x => x.name === "title").value;
        for (const it of [mPdfA, mPdfB, mEpub, mSnap]) {
            const m2 = await openMenu(multi);
            try {
                const label = it.getField("title");
                const r = rowOf(m2, it);
                assert.equal(r.localName, "menuitem", label + ": the row is an entry");
                const btns = rowBtns(r);
                // The card's own file: its buttons are the card's (small140, 2026-12-22).
                if (it === mPdfA) assert.deepEqual(btns, [], label + ": no buttons, the card opens it");
                else {
                assert.deepEqual(btns.map(actOf), ["tab", "split", "window"].concat(it === mSnap ? [] : ["viewer"]), label + ": New Tab, Split View, New Window, and External Viewer on a PDF or EPUB");
                const top = Array.from(m2.querySelectorAll(":scope > .wv-refs-card > menugroup.wv-refs-btn-row > menuitem"));
                for (const b of btns) {
                    const same = top.find(t => actOf(t) === actOf(b));
                    // External Viewer wears the icon of the file it opens: here the row's own.
                    if (actOf(b) === "viewer") await assertIcon(b, it, label + ": External Viewer");
                    else assert.equal(b.getAttribute("image"), same.getAttribute("image"), label + ": " + actOf(b) + " wears the card's button's icon");
                    assert.equal(b.getAttribute("tooltiptext"), titleOf("weavero-refs-act-" + actOf(b)), label + ": " + actOf(b) + ": the card's button's words");
                    assert.equal(b.getAttribute("aria-label"), b.getAttribute("tooltiptext"), label + ": and its accessible name");
                    assert.isFalse(shown(b), label + ": " + actOf(b) + " hidden while the row is not pointed at");
                    assert.isAbove(b.getBoundingClientRect().width, 0, label + ": its room kept");
                }
                const w0 = r.getBoundingClientRect().width;
                // Pointed at: the buttons show, and nothing moves.
                assert.ok(await wvT.waitFor(() => { if (r.hasAttribute("_moz-menuactive")) return true; pointer(r, ["mousemove"]); return null; }, 2000, 50), label + ": the row takes the highlight");
                assert.ok(await wvT.waitFor(() => btns.every(shown) || null, 2000, 30), label + ": its buttons show");
                assert.approximately(r.getBoundingClientRect().width, w0, 0.5, label + ": the row's name keeps its room");
                const R = btns.map(b => b.getBoundingClientRect()), rr = r.getBoundingClientRect();
                for (let i = 0; i < R.length; i++) {
                    assert.isAtLeast(R[i].left, (i ? R[i - 1].right : rr.right) - 0.5, label + ": at the row's end, side by side");
                    assert.approximately(R[i].top + R[i].height / 2, rr.top + rr.height / 2, 1, label + ": on the row's line");
                    const ic = btns[i].querySelector(":scope > .menu-icon");
                    assert.approximately(ic.getBoundingClientRect().width, 16, 0.5, label + ": a 16-px icon");
                }
                btns[2].doCommand();
                assert.ok(await wvT.waitFor(() => calls.length, 3000, 20));
                assert.deepEqual(calls.splice(0), [["window", it.id]], label + ": New Window opens that document");
                }
            }
            finally { await closeMenu(m2); }
            const m3 = await openMenu(multi);
            try {
                rowOf(m3, it).doCommand();
                assert.ok(await wvT.waitFor(() => calls.length, 3000, 20));
                assert.deepEqual(calls.splice(0), [["viewAttachment", it.id]], it.getField("title") + ": a click on the row opens it as Zotero's Attachments section does");
            }
            finally { await closeMenu(m3); }
        }
        const m3 = await openMenu(multi);
        rowOf(m3, mLink).doCommand();
        assert.ok(await wvT.waitFor(() => calls.length, 3000, 20));
        assert.deepEqual(calls.splice(0), [["launchURL", "https://example.org/wv-data"]], "the link through Weavero's link launcher");
        await closeMenu(m3);
    });

    it("a snapshot alone: no grid, Show in Library, then the snapshot's row with the reader's buttons; Split only where it applies", async function () {
        install();
        let m = await openMenu(snapOnly);
        try {
            assert.deepEqual(shapeOf(m), ["card", "btns", "-", "cap:Attachment", "row:child"]);
            // DEC-55: View Online for the snapshot's page (its URL).
            assert.deepEqual(btnActs(m), ["library", "online", "copy-as"]);
            const r = rowOf(m, soSnap);
            assert.equal(r.getAttribute("data-wv-refs-kind"), "reader");
            await assertIcon(r, soSnap, "the snapshot");
            const entries = rowBtns(r);
            assert.deepEqual(entries.map(actOf), ["tab", "split", "window"]);
            // The card has no open buttons here (no PDF or EPUB): the row's are drawn the same way.
            for (const e of entries) assert.match(String(e.getAttribute("image")), /^data:image\/svg\+xml,/, actOf(e) + ": the buttons' drawing");
            entries[1].doCommand();
            assert.ok(await wvT.waitFor(() => calls.length, 3000, 20));
            assert.deepEqual(calls.splice(0), [["split", soSnap.id]], "Split View opens the snapshot");
        }
        finally { await closeMenu(m); }
        // From a reader with no tab to be beside: no Split, as the grid.
        m = await openMenu(snapOnly, readerCtx());
        try {
            assert.deepEqual(rowBtns(rowOf(m, soSnap)).map(actOf), ["tab", "window"], "New Tab and New Window");
        }
        finally { await closeMenu(m); }
    });

    // Merge review 2026-12-04 (trial1202): with Zotero set to open PDFs in another application,
    // the card's New Tab / Split View were greyed (refs-ui-3) but a PDF's row kept its own two
    // live -- a click did nothing, silently. Each PDF row's are greyed the same way, saying why,
    // and stay so once the disk check of the file (refsMarkMissing) has answered; New Window
    // stays, and the EPUB's row (its own setting off) keeps all three.
    it("Zotero set to open PDFs in another application: each PDF row's New Tab and Split View greyed as the card's, New Window kept; the EPUB's row untouched", async function () {
        install();
        await wvT.withPref("fileHandler.pdf", "system", async () => {
            const m = await openMenu(multi);
            try {
                const off = (b) => b.hasAttribute("disabled");
                const top = Array.from(m.querySelectorAll(":scope > .wv-refs-card > menugroup.wv-refs-btn-row > menuitem"));
                assert.deepEqual(top.filter(off).map(actOf), ["tab", "split"], "fixture: the card's New Tab and Split View greyed");
                // The file's disk check (fileExists) answers on a later turn: wait it out.
                await wvT.sleep(300); // fixed-wait: refsMarkMissing's async fileExists, which enabled the buttons again
                assert.deepEqual(rowBtns(rowOf(m, mPdfA)), [], "the card's own file: no buttons");
                for (const it of [mPdfB]) {
                    const label = it.getField("title");
                    const btns = rowBtns(rowOf(m, it));
                    assert.deepEqual(btns.map(actOf), ["tab", "split", "window", "viewer"], label + ": the row's buttons");
                    assert.deepEqual(btns.filter(off).map(actOf), ["tab", "split"], label + ": New Tab and Split View greyed, New Window and External Viewer kept");
                    for (const b of btns.filter(off)) assert.include(String(b.getAttribute("tooltiptext")), "another application", label + ": " + actOf(b) + "'s tooltip says why");
                }
                assert.deepEqual(rowBtns(rowOf(m, mEpub)).filter(off).map(actOf), [], "the EPUB's row: nothing greyed");
            }
            finally { await closeMenu(m); }
        });
    });

    it("a document's row by the keys (trusted): Down reaches the row past the buttons above, its buttons show with the highlight, Right / Tab go along it, Left back, Down past its buttons to the next row, Enter opens", async function () {
        install();
        await wvT.waitFor(() => Services.focus.activeWindow === win || (win.focus(), null), 3000, 100);
        const m = await openMenu(multi);
        try {
            const keyOf = { ArrowDown: 40, ArrowUp: 38, ArrowLeft: 37, ArrowRight: 39, Enter: 13, Tab: 9 };
            const press = (k) => {
                const Cc = Components.classes, Ci = Components.interfaces;
                const t = Cc["@mozilla.org/text-input-processor;1"].createInstance(Ci.nsITextInputProcessor);
                if (!t.beginInputTransactionForTests(win)) throw new Error("text input processor busy");
                const ev = new win.KeyboardEvent("", { key: k, code: k, keyCode: keyOf[k] });
                t.keydown(ev);
                t.keyup(ev);
            };
            const now = () => settled(m);
            const rows = rowsIn(m);
            // The documents' rows with buttons: not the card's own file's, the first one (small140, 2026-12-22).
            const docRows = rows.filter(r => r.parentElement.classList.contains("wv-refs-att-row") && rowBtns(r).length);
            assert.isAtLeast(docRows.length, 2, "fixture: two documents' rows");
            // Down: the card's buttons, then the first row -- never a row's hidden buttons.
            const seen = [];
            for (let i = 0; i < btnActs(m).length + 2; i++) { key("ArrowDown"); seen.push(await now()); }
            const topActs = btnActs(m);
            const want = [...topActs, ...rows.map(r => r.getAttribute("label"))].slice(0, seen.length);
            assert.deepEqual(seen, want, "Down: the card's buttons, then the rows, one by one");
            // Back to the first document's row.
            for (let i = 0; i < 20 && !docRows[0].hasAttribute("_moz-menuactive"); i++) { key("ArrowUp"); await now(); }
            assert.ok(docRows[0].hasAttribute("_moz-menuactive"), "Up back to the first row");
            const btns = rowBtns(docRows[0]);
            assert.ok(await wvT.waitFor(() => btns.every(shown) || null, 2000, 30), "its buttons show with the highlight");
            assert.isFalse(rowBtns(docRows[1]).some(shown), "the next row's stay hidden");
            press("ArrowRight");
            assert.equal(await now(), "tab", "Right: New Tab");
            press("Tab");
            assert.equal(await now(), "split", "Tab: Split View");
            press("ArrowLeft");
            assert.equal(await now(), "tab", "Left: back");
            press("ArrowDown");
            // The next row as the menu lists them: here a link's plain row, between the two documents'
            // (Zotero's Attachments order).
            const nextRow = rows[rows.indexOf(docRows[0]) + 1];
            assert.equal(await now(), nextRow.getAttribute("label"), "Down from a button: the next row, past this row's other buttons");
            press("ArrowUp");
            assert.equal(await now(), docRows[0].getAttribute("label"), "Up: the row above, its entry");
            press("Enter");
            assert.ok(await wvT.waitFor(() => calls.length, 3000, 20), "Enter opens");
            assert.deepEqual(calls.splice(0), [["viewAttachment", Number(docRows[0].getAttribute("data-wv-refs-child"))]], "the row's document, as Zotero's Attachments section opens it");
        }
        finally { const p = doc.getElementById("wv-refs-menu"); if (p) await closeMenu(p); }
    });

    it("up to eight rows a section: every row in the menu, under its caption; no submenu", async function () {
        let m = await openMenu(many);
        try {
            assert.deepEqual(shapeOf(m), ["card", "btns", "-", "cap:Attachments", "menuitem:child", "menuitem:child", "menuitem:child", "menuitem:child", "cap:Notes", "menuitem:child", "menuitem:child"],
                "four files and two notes: in the menu, each under its caption");
            assert.deepEqual(rowIds(m), many.getAttachments().concat(many.getNotes()), "attachments then notes, in Zotero's order");
            assert.sameMembers(rowIds(m), manyKids.map(k => k.id));
            assert.isNull(m.querySelector(':scope > [data-wv-refs-act="children"]'), "no submenu");
            install();
            answer = false;
            rowOf(m, manyKids[1]).doCommand();
            assert.ok(await wvT.waitFor(() => calls.length, 3000, 20), "a row opens");
            assert.deepEqual(calls.splice(0), [["viewAttachment", manyKids[1].id]]);
            assert.deepEqual(asked, [], "with no question");
        }
        finally { await closeMenu(m); }
        m = await openMenu(five);
        try {
            assert.deepEqual(shapeOf(m), ["card", "btns", "-", "cap:Attachments", "menuitem:child", "menuitem:child", "menuitem:child", "cap:Notes", "menuitem:child", "menuitem:child"],
                "five rows: in the menu, the three files under \"Attachments\", the two notes under \"Notes\"");
            assert.deepEqual(rowIds(m), five.getAttachments().concat(five.getNotes()));
            assert.sameMembers(rowIds(m), fiveKids.map(k => k.id));
        }
        finally { await closeMenu(m); }
    });

    /** The rows of a section shown (not hidden), by id. */
    const shownIds = (m) => rowsIn(m).filter(r => win.getComputedStyle(r).display !== "none").map(r => Number(r.getAttribute("data-wv-refs-child")));
    const moreOf = (m, kind) => m.querySelector(':scope > menuitem[data-wv-refs-act="more"][data-wv-refs-more="' + kind + '"]');

    it("past eight rows a section: seven, then \"Show N More\", which shows the rest in place and leaves the menu open", async function () {
        for (const [item, kids, kind, cap] of [[twelve, twelveKids, "attachments", "Attachments"], [nineNotes, nineNotesKids, "notes", "Notes"]]) {
            install();
            const m = await openMenu(item);
            try {
                const all = kind === "notes" ? item.getNotes() : item.getAttachments();
                assert.sameMembers(all, kids.map(k => k.id), kind + ": fixture");
                const caps = Array.from(m.querySelectorAll(":scope > menucaption")).map(c => c.getAttribute("label"));
                assert.include(caps, cap, kind + ": the caption counts every row, shown or not");
                assert.deepEqual(rowIds(m).filter(id => all.includes(id)), all, kind + ": every row is in the menu, in Zotero's order");
                assert.deepEqual(shownIds(m).filter(id => all.includes(id)), all.slice(0, 7), kind + ": the first seven shown");
                const more = moreOf(m, kind);
                assert.ok(more, kind + ": the entry for the rest");
                assert.equal(more.getAttribute("label"), "Show " + (all.length - 7) + " More", kind + ": its words");
                assert.equal(more.getAttribute("closemenu"), "none", kind + ": it leaves the menu open");
                // The entry right after the seventh row.
                const shownRows = rowsIn(m).filter(r => all.includes(Number(r.getAttribute("data-wv-refs-child"))) && win.getComputedStyle(r).display !== "none");
                assert.strictEqual(shownRows[6].nextElementSibling, more, kind + ": after the seventh row");
                // Its words under the rows' titles, not under their icons with the captions
                // (review 2026-12-02): Zotero's "⋯" in its icon column, a file that is there.
                assert.equal(more.getAttribute("image"), "chrome://zotero/skin/16/universal/options.svg", kind + ": Zotero's options icon");
                assert.include(String(await Zotero.File.getContentsFromURLAsync(more.getAttribute("image"))), "<svg", kind + ": the icon's file is there");
                const textLeft = (el) => Math.min(...Array.from(el.querySelectorAll(":scope > label")).map(l => l.getBoundingClientRect()).filter(r => r.width > 0).map(r => r.left));
                assert.approximately(textLeft(more), textLeft(shownRows[0]), 1, kind + ": its words start where the rows' titles start (" + textLeft(more) + " vs " + textLeft(shownRows[0]) + ")");
                await iconsDrawn(m, kind + ": the menu with its cap");
                // The pointer's way (Gecko's menu code takes a scripted mouseup as a pointer's:
                // XULButtonElement -> the popup manager's ExecuteMenu, which reads closemenu=none).
                // Zotero's customElements.js closes a menupopup on any command from it (a capture
                // listener on the document, found by the stack below in run cards1202green3): the
                // entry's command is taken at the window first (refs.ts refsMenuMoreCommand).
                // Who closes the menu, if anything does: the stack of its popuphiding.
                const hid = [];
                const onHiding = (e) => { if (e.target === m) hid.push(String(new Error().stack).split("\n").slice(0, 12).join(" | ")); };
                win.addEventListener("popuphiding", onHiding, true);
                // macOS: Zotero gives every menupopup, at its first opening, a capture listener in
                // the SYSTEM group for `command` and `click` that readies the fade-out it expects
                // (customElements.js, Zotero.isMac: animate="false-once", pointer-events none); a
                // stop in the default group does not reach it, and a click is never stopped. Off
                // macOS the same listener is installed here, Zotero's code as it is (review of
                // 2026-12-02): the menu left open must still take the pointer.
                const macCb = (e) => {
                    const st = m.getAttribute("animate");
                    if (st === "false") return;
                    if (st === "false-once") { e.preventDefault(); e.stopPropagation(); return; }
                    m.setAttribute("animate", "false-once");
                    m.style.pointerEvents = "none";
                };
                const macOpts = { capture: true, mozSystemGroup: true };
                const emulate = !Zotero.isMac;
                if (emulate) { m.addEventListener("command", macCb, macOpts); m.addEventListener("click", macCb, macOpts); }
                try {
                    pointer(more, ["mousemove", "mousedown", "mouseup", "click"]);
                    assert.ok(await wvT.waitFor(() => shownIds(m).filter(id => all.includes(id)).length === all.length || null, 3000, 20),
                        kind + ": every row shown (" + shownIds(m).length + "; menu " + m.state + "; closed by: " + JSON.stringify(hid) + ")");
                    // The fade guard undone: the menu answers the pointer again.
                    assert.ok(await wvT.waitFor(() => (win.getComputedStyle(m).pointerEvents !== "none" && m.getAttribute("animate") !== "false-once") || null, 2000, 20),
                        kind + ": the open menu takes the pointer after Show N More (pointer-events " + win.getComputedStyle(m).pointerEvents + ", animate " + m.getAttribute("animate") + ")");
                    await wvT.sleep(100);   // fixed-wait: a late system-group pass would set it again
                    assert.notEqual(win.getComputedStyle(m).pointerEvents, "none", kind + ": still takes the pointer");
                }
                finally {
                    win.removeEventListener("popuphiding", onHiding, true);
                    if (emulate) { m.removeEventListener("command", macCb, macOpts); m.removeEventListener("click", macCb, macOpts); }
                }
                const gone = moreOf(m, kind);
                assert.ok(!gone || win.getComputedStyle(gone).display === "none", kind + ": the entry gone");
                assert.equal(m.state, "open", kind + ": the menu still open");
                assert.deepEqual(calls, [], kind + ": nothing opened");
                await iconsDrawn(m, kind + ": the rows shown in place");
            }
            finally { await closeMenu(m); }
        }
    });

    /** The window's pointer to (x, y), as a real move: Gecko then knows where it rests (no real cursor moved). */
    const realMove = (x, y) => {
        const u = win.windowUtils;
        if (typeof u.sendMouseEvent === "function") u.sendMouseEvent("mousemove", x, y, 0, 0, 0);
        else win.synthesizeMouseEvent("mousemove", x, y, { button: 0, clickCount: 0 });
    };

    // da40a1783: a document's row (its entry and its buttons) is a menugroup without the rows' own act; the rows shown
    // stopped at the first one.
    it("past eight rows with a PDF among the hidden ones: \"Show N More\" shows them all", async function () {
        const item = await article("WV-TEST eleven files, three of them PDFs");
        for (let i = 10; i <= 17; i++) await fileAtt(item, "Table S" + i + ".csv", "text/csv");
        await pdfAtt(item, "Main text.pdf", "2020-01-01 10:00:00");
        const late = await pdfAtt(item, "Table S16b.pdf", "2021-01-01 10:00:00");
        const last = await pdfAtt(item, "Table S18.pdf", "2022-01-01 10:00:00");
        install();
        // The pointer away from the menu (openMenu): an earlier spec leaves it where that one pressed (wvT.realClick), and
        // resting on the entry it takes the highlight away (the next case).
        const m = await openMenu(item);
        try {
            const all = rowIds(m);
            assert.sameMembers(all, item.getAttachments(), "fixture: every file has its row");
            // A PDF's entry stands in its row's group, and the group is what is hidden: read by what is drawn.
            const drawn = () => rowsIn(m).filter(r => r.getClientRects().length).map(r => Number(r.getAttribute("data-wv-refs-child")));
            assert.deepEqual(drawn(), all.slice(0, 7), "seven shown, a document's row past them hidden too");
            const at = all.indexOf(late.id);
            assert.isTrue(at >= 7 && at < all.length - 1, "fixture: a PDF among the hidden rows, not the last (row " + (at + 1) + " of " + all.length + ")");
            assert.equal(all[all.length - 1], last.id, "fixture: a PDF the last of them");
            const more = moreOf(m, "attachments");
            assert.equal(more.getAttribute("label"), "Show " + (all.length - 7) + " More", "it counts the hidden ones, the PDF included");
            // Up from the entry under the hidden rows (the first one where none is, as Up wraps): Show N More, not the
            // last hidden row's.
            const stops = Array.from(m.querySelectorAll("menuitem, menu")).filter(e => e.closest("menupopup") === m && e.getClientRects().length && !e.classList.contains("wv-refs-att-btn"));
            // macOS's menus do not wrap (nsXULPopupManager.cpp): with nothing under Show N More, Down from the row above it.
            const at0 = stops.indexOf(more), down = Zotero.isMac && at0 === stops.length - 1;
            const under = down ? stops[at0 - 1] : stops[(at0 + 1) % stops.length];
            pointer(under, ["mousemove"]);
            await wvT.waitFor(() => under.hasAttribute("_moz-menuactive") || null, 3000, 20);
            const t = Components.classes["@mozilla.org/text-input-processor;1"].createInstance(Components.interfaces.nsITextInputProcessor);
            const key = (k, code) => { assert.isTrue(t.beginInputTransactionForTests(win), "text input processor"); const ev = new win.KeyboardEvent("", { key: k, code: k, keyCode: code }); t.keydown(ev); t.keyup(ev); };
            const active = () => Array.from(m.querySelectorAll("menuitem[_moz-menuactive], menu[_moz-menuactive]"));
            if (down) key("ArrowDown", win.KeyboardEvent.DOM_VK_DOWN); else key("ArrowUp", win.KeyboardEvent.DOM_VK_UP);
            assert.isOk(await wvT.waitFor(() => more.hasAttribute("_moz-menuactive") || null, 3000, 20), (down ? "Down" : "Up") + " from " + under.getAttribute("label") + ": Show N More (" + active().map(e => e.getAttribute("label")).join() + ")");
            pointer(more, ["mousemove", "mousedown", "mouseup", "click"]);
            await wvT.waitFor(() => drawn().length === all.length || null, 3000, 20);
            assert.deepEqual(drawn(), all, "every row shown, in Zotero's order");
            assert.equal(m.state, "open", "the menu still open");
            assert.isFalse(more.getClientRects().length > 0, "the entry gone");
            // From the entry that is gone, Down goes to the first row it showed.
            key("ArrowDown", win.KeyboardEvent.DOM_VK_DOWN);
            const next = rowsIn(m)[7];
            assert.isOk(await wvT.waitFor(() => next.hasAttribute("_moz-menuactive") || null, 3000, 20), "Down: the first row shown (" + active().map(e => e.getAttribute("label")).join() + ")");
        }
        finally { await closeMenu(m); }
    });

    // Clicked with the mouse, the entry goes and the first row it showed comes under the resting pointer: Gecko's mouseout
    // cleared the highlight (XULButtonElement.cpp), and Down started at the top of the menu (2026-12-24, 1.3.10 too).
    it("\"Show N More\" clicked with the mouse, the pointer left on it: Down goes to the first row shown, Up to the last one before; a row pointed at since then counts", async function () {
        const rowAt = (m, i) => rowsIn(m).filter(r => twelve.getAttachments().includes(Number(r.getAttribute("data-wv-refs-child"))))[i];
        const on = (m) => Array.from(m.querySelectorAll("menuitem[_moz-menuactive], menu[_moz-menuactive]")).map(e => e.getAttribute("label")).join();
        for (const { k, i } of [{ k: "ArrowDown", i: 7 }, { k: "ArrowUp", i: 6 }, { k: "left", i: -1 }]) {
            install();
            const m = await openMenu(twelve);
            try {
                const more = moreOf(m, "attachments"), b = more.getBoundingClientRect(), x = b.left + b.width / 2, y = b.top + b.height / 2;
                // Gecko takes the first move after a menu's opening for the opening's own: two.
                realMove(x - 1, y);
                await wvT.sleep(250);   // fixed-wait: past Gecko's 200 ms of tolerance (XULButtonElement.cpp kTolerance)
                realMove(x, y);
                assert.ok(await wvT.waitFor(() => more.hasAttribute("_moz-menuactive") || null, 3000, 20), k + ": the pointer highlights the entry");
                wvT.realClick(win, more);
                assert.ok(await wvT.waitFor(() => shownIds(m).filter(id => twelve.getAttachments().includes(id)).length === twelveKids.length || null, 3000, 20), k + ": every row shown");
                // Without this the case would prove nothing: the pointer took the highlight away.
                const none = await wvT.waitFor(() => !on(m) || null, 3000, 20);
                if (Zotero.isMac && !none) this.skip();   // platform: allowlisted, test/000-helpers.spec.js
                assert.ok(none, k + ": nothing highlighted under the resting pointer (" + on(m) + ")");
                if (i >= 0) {
                    wvT.realKey(win, k);
                    assert.ok(await wvT.waitFor(() => rowAt(m, i).hasAttribute("_moz-menuactive") || null, 3000, 20), k + ": " + rowAt(m, i).getAttribute("label") + ", not " + on(m));
                    // The keys go on from there.
                    wvT.realKey(win, k);
                    const j = i + (k === "ArrowDown" ? 1 : -1);
                    assert.ok(await wvT.waitFor(() => rowAt(m, j).hasAttribute("_moz-menuactive") || null, 3000, 20), k + " again: " + rowAt(m, j).getAttribute("label") + ", not " + on(m));
                }
                else {
                    // A row pointed at, then the pointer off the menu: Down is Firefox's again, from the top.
                    const r = rowAt(m, 9).getBoundingClientRect();
                    realMove(r.left + r.width / 2, r.top + r.height / 2);
                    assert.ok(await wvT.waitFor(() => rowAt(m, 9).hasAttribute("_moz-menuactive") || null, 3000, 20), "the row pointed at is highlighted");
                    realMove(2, 2);
                    assert.ok(await wvT.waitFor(() => !on(m) || null, 3000, 20), "the pointer off the menu: nothing highlighted");
                    wvT.realKey(win, "ArrowDown");
                    assert.ok(await wvT.waitFor(() => on(m) || null, 3000, 20), "Down highlights an entry");
                    assert.isFalse(rowsIn(m).some(q => q.hasAttribute("_moz-menuactive")), "from the top of the menu, not a row (" + on(m) + ")");
                }
            }
            finally { realMove(2, 2); await closeMenu(m); }
        }
    });

    // Gecko drops a move now and then, and refsMoveHighlight tries again 50 ms later, then once more after the move that
    // worked: a second Down in between was taken back to the first row (one red in a run of 100 specs, 2026-12-25).
    it("\"Show N More\" clicked with the mouse, Down's first move lost: a second Down right after stays on the next row", async function () {
        const rowAt = (m, i) => rowsIn(m).filter(r => twelve.getAttachments().includes(Number(r.getAttribute("data-wv-refs-child"))))[i];
        install();
        const m = await openMenu(twelve);
        try {
            const more = moreOf(m, "attachments"), b = more.getBoundingClientRect(), x = b.left + b.width / 2, y = b.top + b.height / 2;
            realMove(x - 1, y);
            await wvT.sleep(250);   // fixed-wait: past Gecko's 200 ms of tolerance (XULButtonElement.cpp kTolerance)
            realMove(x, y);
            assert.ok(await wvT.waitFor(() => more.hasAttribute("_moz-menuactive") || null, 3000, 20), "the pointer highlights the entry");
            wvT.realClick(win, more);
            assert.ok(await wvT.waitFor(() => shownIds(m).filter(id => twelve.getAttachments().includes(id)).length === twelveKids.length || null, 3000, 20), "every row shown");
            const none = await wvT.waitFor(() => !m.querySelector("[_moz-menuactive]") || null, 3000, 20);
            if (Zotero.isMac && !none) this.skip();   // platform: allowlisted, test/000-helpers.spec.js
            assert.ok(none, "nothing highlighted under the resting pointer");
            const first = rowAt(m, 7), next = rowAt(m, 8);
            let lost = 0;
            first.dispatchEvent = () => { lost++; delete first.dispatchEvent; return true; };
            // The second Down as soon as the first one's row is highlighted.
            const second = new Promise((done) => {
                const mo = new win.MutationObserver(() => { if (first.hasAttribute("_moz-menuactive")) { mo.disconnect(); done(true); } });
                mo.observe(first, { attributes: true, attributeFilter: ["_moz-menuactive"] });
                win.setTimeout(() => { mo.disconnect(); done(false); }, 3000);
            });
            wvT.realKey(win, "ArrowDown");
            assert.isTrue(await second, "the first Down reaches the first row shown, at the second try");
            assert.equal(lost, 1, "fixture: its first move was lost");
            wvT.realKey(win, "ArrowDown");
            assert.ok(await wvT.waitFor(() => next.hasAttribute("_moz-menuactive") || null, 3000, 5), "the second Down reaches the next row");
            await wvT.sleep(300);   // fixed-wait: room for the late retry (50 ms after the move) to take it back
            assert.isTrue(next.hasAttribute("_moz-menuactive"), "it stays there, not back on " + first.getAttribute("label"));
        }
        finally { realMove(2, 2); await closeMenu(m); }
    });

    // Review 2026-12-02: the window's capture `command` listener of a menu with Show N More went
    // only at that menu's popuphidden, and only while no other menu had taken its place; a menu
    // replaced while up (its builder removes it) hears that late or never, and the listener stayed
    // on the window holding the removed menu. Now every new opening takes it off first.
    it("a menu with Show N More replaced while up by one without: no listener left on the window for the first", async function () {
        const Cu = Components.utils;
        const scope = Cu.getGlobalForObject(wv._wvWireTag);
        const ours = () => Array.from(Services.els.getListenerInfoFor(win)).filter((li) => {
            try { return li.type === "command" && li.capturing && typeof li.listenerObject === "function" && Cu.getGlobalForObject(li.listenerObject) === scope; }
            catch (e) { return false; }
        }).length;
        const old = doc.getElementById("wv-refs-menu");
        if (old) await closeMenu(old);
        const n0 = ours();
        install();
        const m = await openMenu(twelve);
        assert.ok(moreOf(m, "attachments"), "fixture: the first menu has Show N More");
        assert.isAbove(ours(), n0, "its command listener on the window while it is up");
        // Another reference's menu, with no Show N More, while the first is still up.
        wv._wvRefsMenu(libCtx(), [cj.id], "none", doc.getElementById("tab-bar-container") || doc.documentElement);
        const m2 = await wvT.waitFor(() => { const p = doc.getElementById("wv-refs-menu"); return p && p.state === "open" && !p.querySelector('[data-wv-refs-act="more"]') ? p : null; }, 5000, 20);
        assert.ok(m2, "the second menu up");
        try {
            await wvT.sleep(200);   // fixed-wait: room for a late popuphidden of the first menu
            assert.equal(ours(), n0, "no command listener left for the first menu");
        }
        finally { await closeMenu(m2); }
    });

    // ---- the captions are not entries (MJT 2026-11-25) ----
    /** A trusted key in the main window: the popup manager takes no scripted key (the text
     *  input processor, as refs.spec.js drives the grid). */
    function key(k) {
        const Cc = Components.classes, Ci = Components.interfaces;
        const t = Cc["@mozilla.org/text-input-processor;1"].createInstance(Ci.nsITextInputProcessor);
        if (!t.beginInputTransactionForTests(win)) throw new Error("text input processor busy");
        const codes = { ArrowDown: 40, ArrowUp: 38 };
        const ev = new win.KeyboardEvent("", { key: k, code: k, keyCode: codes[k] });
        t.keydown(ev);
        t.keyup(ev);
    }
    /** What the menu highlights: an entry by its act (a row by its name), a caption as "caption". */
    const activeIn = (m) => Array.from(m.querySelectorAll(":scope > [_moz-menuactive], :scope > menugroup > [_moz-menuactive], :scope > .wv-refs-card > menugroup > [_moz-menuactive]"))
        .map(el => el.localName === "menucaption" ? "caption" : actOf(el) === "child" ? el.getAttribute("label") : actOf(el) || el.localName);
    /** The highlight once it stops moving. */
    async function settled(m) {
        let last = "", same = 0;
        for (let i = 0; i < 25 && same < 4; i++) {
            await wvT.sleep(50);
            const now = activeIn(m).join("+");
            same = now === last ? same + 1 : 0;
            last = now;
        }
        return last;
    }
    /** Scripted pointer events at the middle of `el` (Gecko's menu code takes a scripted
     *  mousemove, mousedown and mouseup as a pointer's; refs.spec.js). */
    function pointer(el, types) {
        const r = el.getBoundingClientRect();
        for (const type of types) el.dispatchEvent(new win.MouseEvent(type, { bubbles: true, cancelable: true, view: win, button: 0, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 }));
    }

    it("the captions are not entries: Up and Down pass them, the pointer does not highlight them, a click runs nothing and leaves the menu open, nothing focuses them", async function () {
        install();
        answer = true;
        await wvT.waitFor(() => Services.focus.activeWindow === win || (win.focus(), null), 3000, 100);
        const m = await openMenu(five);
        try {
            const caps = Array.from(m.querySelectorAll(":scope > menucaption"));
            assert.deepEqual(caps.map(c => c.getAttribute("label")), ["Attachments", "Notes"], "a caption over the files, one over the notes");
            for (const c of caps) {
                const label = c.getAttribute("label");
                assert.isFalse(c.hasAttribute("tabindex"), label + ": no tabindex");
                assert.isNull(actOf(c), label + ": no act");
                const t = c.querySelector(".menu-text");
                assert.equal(t && t.getAttribute("value"), label, label + ": its words drawn (toolkit menu.js MozMenuCaption)");
            }
            // Up and Down: the entries, never a caption.
            const names = rowsIn(m).map(r => r.getAttribute("label"));
            assert.equal(names.length, 5, "five rows");
            const seen = [];
            for (let i = 0; i < 7; i++) { key("ArrowDown"); seen.push(await settled(m)); }
            for (let i = 0; i < 6; i++) { key("ArrowUp"); seen.push(await settled(m)); }
            assert.deepEqual(seen, ["library", "copy-as", ...names, ...names.slice(0, 4).reverse(), "copy-as", "library"], "Up and Down: the buttons (Show in Library, Copy As), the five rows and back, the captions passed");
            // The pointer: an entry takes the highlight, a caption never.
            const r0 = rowsIn(m)[0];
            assert.ok(await wvT.waitFor(() => { if (r0.hasAttribute("_moz-menuactive")) return true; pointer(r0, ["mousemove"]); return null; }, 2000, 50), "an entry is highlighted under the pointer (the check is live)");
            for (const c of caps) {
                for (let i = 0; i < 4; i++) { pointer(c, ["mousemove"]); await wvT.sleep(60); }
                assert.isFalse(c.hasAttribute("_moz-menuactive"), c.getAttribute("label") + ": not highlighted under the pointer");
                assert.equal(win.getComputedStyle(c).backgroundColor, "rgba(0, 0, 0, 0)", c.getAttribute("label") + ": no highlight drawn");
            }
            // A click: nothing runs, the menu stays.
            for (const c of caps) {
                pointer(c, ["mousemove", "mousedown", "mouseup", "click"]);
                await wvT.sleep(300);
                assert.equal(m.state, "open", c.getAttribute("label") + ": a click leaves the menu open");
            }
            assert.deepEqual(calls, [], "and runs nothing");
            // Nothing focuses it.
            for (const c of caps) {
                try { c.focus(); } catch (e) {}
                assert.notStrictEqual(doc.activeElement, c, c.getAttribute("label") + ": not focusable");
            }
        }
        finally { await closeMenu(m); }
    });

    // ONE heading look for the menu's captions (MJT 2026-12-11 21:49, on the Copy As caption: "Copy As should
    // get a distinct look so that it is not confused with the options to choose below"; design Principle 1,
    // state U1 of work/mockups/copyas-caption-2026-12-11, kept for Attachments / Notes when the Copy As
    // captions went, 22:10 / 22:20): Zotero's section heads (_collapsibleSection.scss .head) --
    // --fill-secondary, semibold, the entries' size, never faded. Until then the captions took the entries'
    // own colour (this test asserted it), and a bold line in that colour read as one more entry.
    it("the captions read in light and dark: Zotero's muted heading (--fill-secondary, semibold, not faded), their words whole, before the rows' icons by Zotero's own indent, no drawing", async function () {
        const P = Services.prefs, PREF = "ui.systemUsesDarkTheme";
        const had = P.prefHasUserValue(PREF) ? P.getIntPref(PREF) : null;
        // What --fill-secondary resolves to in this window and theme, read on a probe of the same document.
        const fillSecondary = () => {
            const probe = doc.createElementNS("http://www.w3.org/1999/xhtml", "span");
            probe.style.color = "var(--fill-secondary)";
            doc.documentElement.appendChild(probe);
            try { return win.getComputedStyle(probe).color; }
            finally { probe.remove(); }
        };
        const looksMuted = (c, theme, want, entry) => {
            const label = c.getAttribute("label");
            const cs = win.getComputedStyle(c);
            const es = win.getComputedStyle(entry);
            const t = c.querySelector(".menu-text");
            assert.notEqual(want, es.color, theme + ": fixture: --fill-secondary differs from the entries' colour (" + want + ")");
            assert.equal(cs.color, want, theme + ": " + label + " in --fill-secondary (" + cs.color + ")");
            assert.equal(win.getComputedStyle(t).color, want, theme + ": " + label + "'s words drawn in it too");
            assert.equal(cs.opacity, "1", theme + ": " + label + " not faded");
            assert.isAtLeast(Number(cs.fontWeight), 600, theme + ": " + label + " semibold (" + cs.fontWeight + ")");
            assert.equal(cs.fontSize, es.fontSize, theme + ": " + label + " at the entries' size");
            return t;
        };
        const pane = await paneOffsets(five);
        try {
            for (const dark of [0, 1]) {
                P.setIntPref(PREF, dark);
                await wvT.sleep(300);
                const theme = dark ? "dark" : "light";
                assert.equal(win.matchMedia("(prefers-color-scheme: dark)").matches, !!dark, theme + ": the theme is on");
                const want = fillSecondary();
                const m = await openMenu(five);
                try {
                    const caps = Array.from(m.querySelectorAll(":scope > menucaption"));
                    assert.equal(caps.length, 2, theme + ": two captions");
                    // A row of the menu (the card + buttons design left no Show in Library entry).
                    const entry = rowsIn(m).find(r => !isOff(r) && !r.hasAttribute("_moz-menuactive"));
                    assert.ok(entry, theme + ": an enabled entry, not highlighted, to compare with");
                    const ctx = doc.createElementNS("http://www.w3.org/1999/xhtml", "canvas").getContext("2d");
                    const rowIcon = rowsIn(m)[0].querySelector(".menu-icon");
                    for (const c of caps) {
                        const label = c.getAttribute("label");
                        const t = looksMuted(c, theme, want, entry);
                        const tr = t.getBoundingClientRect();
                        ctx.font = win.getComputedStyle(t).font;
                        assert.isAbove(tr.height, 0, theme + ": " + label + " drawn");
                        assert.isAtLeast(tr.width + 1, ctx.measureText(label).width, theme + ": " + label + "'s words whole");
                        const kind = c.getAttribute("data-wv-refs-caption"), start = rowIcon.getBoundingClientRect().left - pane[kind].icon;
                        assert.approximately(tr.left, start, 1, theme + ": " + label + " starts before its rows' icons by Zotero's indent");
                        assert.isNull(c.querySelector("svg"), theme + ": " + label + ": no inline drawing (src/lib/head-icon.ts: Zotero 10's engine)");
                    }
                }
                finally { await closeMenu(m); }
            }
        }
        finally {
            if (had === null) P.clearUserPref(PREF);
            else P.setIntPref(PREF, had);
            await wvT.sleep(300);
        }
    });

    /** Where Zotero's own item pane draws `item`, in px from each section heading's icon (its start; the abstract's end from the
     *  section's): read in the running Zotero, so each version is followed by itself. */
    async function paneOffsets(item) {
        const until = (f, what) => wvT.waitFor(() => { try { return f() || null; } catch (e) { return null; } }, 15000, 30).then((r) => { assert.isOk(r, "the item pane: " + what); return r; });
        win.Zotero_Tabs.select("zotero-pane");
        await zp.selectItems([item.id]);
        // The last row: the one Zotero opens by default, first there, has Weavero's mark (▷) before its title.
        const sec = async (tag, sel, count) => {
            const b = await until(() => { const x = zp.itemPane.querySelector("item-details " + tag); return x && !x.hidden && x.item && x.item.id === item.id && x; }, tag);
            b.querySelector("collapsible-section").open = true;
            b.scrollIntoView({ block: "start" });
            const el = await until(() => { const all = b.querySelectorAll(sel), x = all[count - 1]; return all.length === count && x.getBoundingClientRect().width > 0 && x; }, sel), t = b.querySelector(".head .title"), words = doc.createRange();
            words.selectNodeContents(t);
            const at = t.getBoundingClientRect().left;   // the icon is the title's ::before
            return { b, el, off: (x) => x - at, words: words.getBoundingClientRect().left - at };
        };
        const out = {};
        for (const [kind, tag, sel, count] of [["attachments", "attachments-box", "attachment-row .attachment-btn", item.getAttachments().length], ["notes", "notes-box", ".row .box", item.getNotes().length]]) {
            const s = await sec(tag, sel, count), label = doc.createRange();
            label.selectNodeContents(s.el.querySelector(".label"));
            out[kind] = { head: s.words, box: s.off(s.el.getBoundingClientRect().left), icon: s.off(s.el.querySelector(".icon").getBoundingClientRect().left), words: s.off(label.getBoundingClientRect().left) };
        }
        const s = await sec("abstract-box", "editable-text > .input", 1), r = s.el.getBoundingClientRect(), cs = win.getComputedStyle(s.el);
        out.abstract = { head: s.words, words: s.off(r.left + parseFloat(cs.borderLeftWidth) + parseFloat(cs.paddingLeft)),
            end: s.b.querySelector("collapsible-section").getBoundingClientRect().right - (r.right - parseFloat(cs.borderRightWidth) - parseFloat(cs.paddingRight)) };
        // The icon is taken to stand at the title's edge: 16 px and 4 before the words.
        for (const k of Object.keys(out)) assert.approximately(out[k].head, 20, 1, "fixture: the item pane's " + k + " heading, its words after its icon");
        return out;
    }
    /** The same in the open menu `m`; `rtl`: from the other side. */
    function menuOffsets(m, rtl) {
        const side = (r) => (rtl ? -r.right : r.left), words = (el) => Math.min(...Array.from(el.querySelectorAll(":scope > label")).map(l => l.getBoundingClientRect()).filter(r => r.width > 0).map(side));
        const out = {}, abs = m.querySelector(".wv-refs-card-abs"), cap = m.querySelector(".wv-refs-card-abscap"), more = m.querySelector(".wv-refs-card-more");
        for (const c of m.querySelectorAll(":scope > menucaption")) {
            const at = side(c.querySelector(".menu-text").getBoundingClientRect()), kind = c.getAttribute("data-wv-refs-caption");
            const rows = rowsIn(m).filter(r => (r.getAttribute("data-wv-refs-kind") === "note") === (kind === "notes") && r.getBoundingClientRect().width > 0).concat(moreOf(m, kind) || []);
            out[kind] = { rows: rows.map(r => ({ is: r.getAttribute("label"), box: side(r.getBoundingClientRect()) - at, icon: side(r.querySelector(":scope > .menu-icon").getBoundingClientRect()) - at, words: words(r) - at })) };
        }
        if (abs) {
            const at = side(cap.getBoundingClientRect()), text = doc.createRange();
            text.selectNodeContents(abs);
            // The first words are where the text starts; the box, where its lines end.
            const r = abs.getBoundingClientRect(), cs = win.getComputedStyle(abs), c = cap.getBoundingClientRect();
            out.abstract = { words: Math.min(...Array.from(text.getClientRects()).map(side)) - at, more: more.hidden ? null : side(more.getBoundingClientRect()) - at,
                end: rtl ? r.left + parseFloat(cs.paddingLeft) - c.left : c.right - (r.right - parseFloat(cs.paddingRight)) };
        }
        return out;
    }

    // MJT 2026-12-31 07:14: "proper indent to match the item pane format".
    it("the rows and the abstract stand under their headings as in Zotero's own item pane, from either side, their highlight too", async function () {
        const LONG = "An invented title that is far longer than the menu is wide, so that its end has to be cut, ".repeat(3).trim();
        const it = await article("WV-TEST the item pane's indent");
        it.setField("abstractNote", "An invented abstract about drops that is long enough to be cut after its first four lines. ".repeat(12).trim());
        await it.saveTx();
        // The card's own buttons open the first PDF, whose row has none; the second's has them.
        await pdfAtt(it, "Main text.pdf", "2020-01-01 10:00:00");
        const pdf = await pdfAtt(it, "Supplement.pdf", "2021-01-01 10:00:00");
        pdf.setField("title", LONG); await pdf.saveTx();
        for (let i = 1; i <= 9; i++) await fileAtt(it, "Table T" + i + ".csv", "text/csv");
        await noteOf(it, "<h1>A short note</h1>"); await noteOf(it, "<h1>" + LONG + "</h1>");
        const want = await paneOffsets(it), px = (v) => Math.round(v * 10) / 10, wide = await openMenu(five);
        this.test.title += " | Zotero: " + ["attachments", "notes"].map(k => k + " heading's words " + px(want[k].head) + ", row " + px(want[k].box) + ", icon " + px(want[k].icon) + ", words " + px(want[k].words)).join("; ")
            + "; abstract's words " + px(want.abstract.words) + ", its end " + px(want.abstract.end);
        const width = wide.getBoundingClientRect().width;
        await closeMenu(wide);
        // Every difference is said, not the first alone.
        const bad = [], near = (a, b, what) => { if (!(Math.abs(a - b) <= 1)) bad.push(what + ": " + a + ", not " + b); }, yes = (c, what) => { if (!c) bad.push(what); };
        for (const rtl of [false, true]) {
            // Opened that way round: an open menu whose direction changes loses its rows.
            const sheet = doc.createElementNS("http://www.w3.org/1999/xhtml", "style");
            sheet.textContent = rtl ? "#wv-refs-menu { direction: rtl; }" : "";
            doc.documentElement.appendChild(sheet);
            let m = null;
            try {
                m = await openMenu(it);
                assert.equal(win.getComputedStyle(rowsIn(m)[0]).direction, rtl ? "rtl" : "ltr", "fixture: the menu's direction");
                const got = menuOffsets(m, rtl), way = rtl ? "right to left: " : "", all = m.getBoundingClientRect();
                for (const kind of ["attachments", "notes"]) {
                    assert.lengthOf(got[kind].rows, kind === "notes" ? 2 : 8, way + "fixture: " + kind);
                    for (const r of got[kind].rows) for (const p of ["box", "icon", "words"]) near(r[p], want[kind][p], way + kind + ", " + r.is.slice(0, 20) + ": its " + p);
                }
                near(got.abstract.words, want.abstract.words, way + "the abstract's text");
                assert.isNotNull(got.abstract.more, way + "fixture: a cut abstract, its More");
                near(got.abstract.more, want.abstract.words, way + "its More, under it");
                near(got.abstract.end, want.abstract.end, way + "the text's end");
                for (const r of rowsIn(m).map(x => [x, x.getBoundingClientRect()]).filter(x => x[1].width > 0)) yes(r[1].left >= all.left && r[1].right <= all.right, way + "outside the menu: " + r[0].getAttribute("label").slice(0, 20));
                // The PDF's row: its open buttons after its cut name, all inside the row, the row inside the menu.
                const line = rowOf(m, pdf), name = line.getBoundingClientRect(), group = line.parentElement.getBoundingClientRect(), btns = rowBtns(line).map(b => b.getBoundingClientRect());
                assert.isAbove(name.width, 0, way + "fixture: the PDF's row among the first seven");
                assert.isAtLeast(btns.length, 3, way + "fixture: the PDF's buttons");
                yes(group.left >= all.left && group.right <= all.right, way + "the PDF's row outside the menu");
                for (const b of btns) yes(b.width >= 24 && b.left >= group.left - 0.5 && b.right <= group.right + 0.5 && (rtl ? b.right <= name.left + 0.5 : b.left >= name.right - 0.5), way + "a button cut, before the name or outside the row: " + [b.left, b.right, name.left, name.right, group.left, group.right].join(" "));
                near(all.width, width, way + "the menu's width, with long titles");
                this.test.title += " | the menu" + (rtl ? ", right to left" : "") + ": attachments " + ["box", "icon", "words"].map(p => px(got.attachments.rows[0][p])).join(", ") + "; notes " + ["box", "icon", "words"].map(p => px(got.notes.rows[0][p])).join(", ") + "; abstract " + px(got.abstract.words) + ", its end " + px(got.abstract.end) + "; " + btns.length + " buttons";
            }
            finally { if (m) await closeMenu(m); sheet.remove(); }
        }
        assert.deepEqual(bad, [], "as in the item pane, whole, inside the menu");
    });

    // MJT 2026-12-31 07:54, "Yes" to "should I also make 'Abstract' bold like the other two?".
    it("the menu's three headings look the same: size, weight, colour, letters, light and dark", async function () {
        const DARK = "ui.systemUsesDarkTheme", had = Services.prefs.prefHasUserValue(DARK) ? Services.prefs.getIntPref(DARK) : null;
        const it = await article("WV-TEST three headings");
        it.setField("abstractNote", "An invented abstract about drops."); await it.saveTx();
        await fileAtt(it, "Table H1.csv", "text/csv"); await fileAtt(it, "Table H2.csv", "text/csv"); await noteOf(it, "<h1>A note</h1>");
        try {
            for (const dark of [0, 1]) {
                Services.prefs.setIntPref(DARK, dark);
                await wvT.sleep(300);   // fixed-wait: the theme
                const m = await openMenu(it), tone = dark ? "dark" : "light";
                try {
                    const look = (el) => { const cs = win.getComputedStyle(el); return [cs.fontSize, cs.fontWeight, cs.color, cs.fontFamily, cs.fontStyle, cs.opacity].join(" | "); };
                    const caps = Array.from(m.querySelectorAll(":scope > menucaption")), abs = m.querySelector(".wv-refs-card-abscap");
                    assert.lengthOf(caps, 2, "fixture: Attachments and Note");
                    for (const c of caps) assert.equal(look(abs), look(c.querySelector(".menu-text")), tone + ": Abstract as " + c.getAttribute("label"));
                    this.test.title += " | " + tone + " " + look(abs).split(" | ").slice(0, 3).join(" ");
                }
                finally { await closeMenu(m); }
            }
        }
        finally { if (had === null) Services.prefs.clearUserPref(DARK); else Services.prefs.setIntPref(DARK, had); await wvT.sleep(300); /* fixed-wait: the theme back */ }
    });

    const isOff = (el) => el.hasAttribute("disabled") && el.getAttribute("disabled") !== "false";

    it("a file missing from the disk that cannot be fetched (no file syncing): its row greyed out with Zotero's words, nothing opens; the grid too when its PDF is gone", async function () {
        install();
        answer = true;
        setSyncing(false);
        const m = await openMenu(gone);
        try {
            const r = rowOf(m, goneDjvu);
            assert.ok(await wvT.waitFor(() => isOff(r), 3000, 20), "the DjVu's row disabled");
            assert.equal(r.getAttribute("tooltiptext"), "File Not Found", "Zotero's words");
            assert.ok(await wvT.waitFor(() => isOff(rowOf(m, goneLinked)), 3000, 20), "the linked file's row too");
            for (const act of ["tab", "split", "window"]) {
                const c = m.querySelector('menugroup > menuitem[data-wv-refs-act="' + act + '"]');
                assert.ok(isOff(c), act + ": disabled (the PDF is gone)");
                assert.equal(c.getAttribute("tooltiptext"), "File Not Found", act + ": the same words");
            }
            // Greyed by refsMarkMissing after its own async fileExists, which the waits above (on
            // other rows) do not cover: wait for this row too (rc.11 review, minor 3, 2026-12-19).
            assert.ok(await wvT.waitFor(() => isOff(rowOf(m, gonePdf)), 3000, 20), "the gone PDF's own row: greyed");
            assert.deepEqual(rowBtns(rowOf(m, gonePdf)), [], "with no buttons: the card's are greyed above");
            // Show in Library is the button line's library button now (DEC-55, 2026-12-17).
            const show = m.querySelector('menugroup.wv-refs-btn-row > menuitem[data-wv-refs-act="library"][data-wv-refs-lib]');
            assert.ok(show, "Show in Library stays: the library button, a click from the copy");
            assert.isFalse(isOff(show),"the library button stays enabled when the file is gone");
            await wv._wvRefsOpenChild(libCtx(), goneDjvu.id, "none");
            assert.deepEqual(calls, [], "a command that gets there anyway opens nothing");
            assert.deepEqual(asked, [], "and asks nothing");
        }
        finally { await closeMenu(m); }
    });

    it("a stored file missing from the disk in a library WITH file syncing: enabled, and Zotero downloads it first; a linked one stays greyed (MJT, \"Enabled, downloads\")", async function () {
        install();
        setSyncing(true);
        const m = await openMenu(gone);
        try {
            const r = rowOf(m, goneDjvu);
            const l = rowOf(m, goneLinked);
            assert.ok(await wvT.waitFor(() => isOff(l), 3000, 20), "the linked file: greyed (no server holds it)");
            assert.equal(l.getAttribute("tooltiptext"), "File Not Found");
            await wvT.sleep(300);
            assert.isFalse(isOff(r), "the stored DjVu: enabled");
            assert.isFalse(r.hasAttribute("tooltiptext"), "no tooltip");
            for (const act of ["tab", "split", "window"]) {
                const c = m.querySelector('menugroup > menuitem[data-wv-refs-act="' + act + '"]');
                assert.isFalse(isOff(c), act + ": enabled (its stored PDF can be fetched)");
            }
            r.doCommand();
            assert.ok(await wvT.waitFor(() => calls.length, 3000, 20), "opened");
            assert.deepEqual(calls.splice(0), [["viewAttachment", goneDjvu.id]], "through Zotero's own opening, which downloads it first");
            assert.deepEqual(asked, [], "with no question");
        }
        finally { await closeMenu(m); }
    });

    it("the grid or a row on a document of the reader's whose stored file is gone: Zotero's download first, then the open; nothing when it cannot be fetched", async function () {
        delete wv._wvRefsAct;
        const opened = [], fetched = [];
        wv._wvRefsOpenTab = async (it) => { opened.push(it.id); return true; };
        const R = /** @type {any} */ (Zotero.Sync.Runner);
        R.downloadFile = async (it) => {
            fetched.push(it.id);
            const p = it.getFilePath();
            await IOUtils.writeUTF8(p, wvT.minimalPDFBytes());
            return { localChanges: true };
        };
        try {
            setSyncing(false);
            assert.isFalse(await wv._wvRefsAct(libCtx(), "tab", [gonePdf.id], "none"), "no file syncing: not opened");
            assert.deepEqual([fetched, opened], [[], []], "nothing fetched, nothing opened");
            setSyncing(true);
            assert.isTrue(await wv._wvRefsAct(libCtx(), "tab", [gonePdf.id], "none"), "file syncing: opened");
            assert.deepEqual(fetched, [gonePdf.id], "downloaded first (Zotero.Sync.Runner.downloadFile, as viewAttachment does)");
            assert.deepEqual(opened, [gonePdf.id], "then opened");
        }
        finally {
            const p = await gonePdf.getFilePathAsync();
            if (p) await IOUtils.remove(p);
        }
    });

    // refs-ui-2 (review 2026-12-02): Tab / Split / Window on a reference row act on the
    // REGULAR item; _wvRefsEnsureFile let every non-attachment pass, and Zotero.Reader.open
    // never downloads -- a reader tab that never loaded. The item now stands for the
    // attachment it opens (its best), fetched first; a Cited by row's open too.
    it("a missing file of a reference's paper is fetched first: the row's buttons on the regular item, and a Cited by row", async function () {
        delete wv._wvRefsAct;
        wvT.method("_wvRefsEnsureFile");
        wvT.method("_wvCbAct");
        const best = await gone.getBestAttachment();
        assert.ok(best && best.id === gonePdf.id, "fixture: the paper's best attachment is its gone PDF");
        const opened = [], fetched = [];
        wv._wvRefsOpenTab = async (it) => { opened.push(it.id); return true; };
        const R = /** @type {any} */ (Zotero.Sync.Runner);
        R.downloadFile = async (it) => {
            fetched.push(it.id);
            await IOUtils.writeUTF8(it.getFilePath(), wvT.minimalPDFBytes());
            return { localChanges: true };
        };
        try {
            setSyncing(false);
            assert.isFalse(await wv._wvRefsAct(libCtx(), "tab", [gone.id], "none"), "no file syncing: the paper is not opened on a file that is not there");
            assert.deepEqual([fetched, opened], [[], []], "nothing fetched, nothing opened");
            setSyncing(true);
            assert.isTrue(await wv._wvRefsAct(libCtx(), "tab", [gone.id], "none"), "file syncing: opened");
            assert.deepEqual(fetched, [gonePdf.id], "its best PDF downloaded first");
            assert.deepEqual(opened, [gone.id], "then the paper opened");
            // A Cited by row's Tab: the citing paper and its PDF, the file gone again.
            await IOUtils.remove(await gonePdf.getFilePathAsync());
            fetched.length = 0; opened.length = 0;
            assert.isTrue(await wv._wvCbAct(libCtx(), "tab", gone.id, gonePdf.id), "Cited by's Tab: opened");
            assert.deepEqual(fetched, [gonePdf.id], "fetched first");
            assert.deepEqual(opened, [gonePdf.id], "then opened");
        }
        finally {
            delete wv._wvRefsOpenTab;
            const p = await gonePdf.getFilePathAsync();
            if (p) await IOUtils.remove(p);
        }
    });

    it("a program attached to the cited item: its row is refused with the links' notice, nothing asked, nothing opened", async function () {
        install();
        answer = true;
        const m = await openMenu(exe);
        try {
            rowOf(m, exeFile).doCommand();
            assert.ok(await wvT.waitFor(() => refused.length, 3000, 20), "refused");
            assert.include(refused[0], "Supplementary data.exe", "naming the file");
            assert.deepEqual(asked, [], "nothing asked");
            await wvT.sleep(200);
            assert.deepEqual(calls, [], "nothing opened");
        }
        finally { await closeMenu(m); }
    });

    it("the same menu from a reader's mark or row: the rows, the same commands", async function () {
        install();
        answer = true;
        const m = await openMenu(cj, readerCtx());
        try {
            assert.deepEqual(rowIds(m), [cjDjvu.id, cjNote.id]);
            rowOf(m, cjNote).doCommand();
            assert.ok(await wvT.waitFor(() => calls.length, 3000, 20));
            assert.deepEqual(calls, [["openNote", cjNote.id, { openInWindow: false }]]);
        }
        finally { await closeMenu(m); }
    });

    // Gecko draws the menu, never macOS (1.3.0-beta.1 CI, macOS with Zotero 11, 2026-11-28): Firefox 153 shows
    // every menupopup as a native macOS menu unless it carries `nonnative` -- one opened at a screen point with
    // or without the context flag, and each submenu (nsXULPopupManager.cpp ShowNativeMenuInternal) -- and a
    // native menu keeps only plain entries (nsMenuX.mm): no card, no button row, an empty sliver for a cited item
    // with only its PDF. Zotero opts out the same way (zoteroSearch.js). Firefox 140 (Zotero 10) has no such
    // attribute and makes only a CONTEXT menu native: there the right-click opens it without that flag on macOS.
    it("Gecko draws the menu, never macOS: the menu and every submenu in it carry nonnative, from a mark, a right-click and a row's Copy As", async function () {
        const nn = (p) => !!p && p.getAttribute("nonnative") === "true";
        const nameOf = (p) => { const o = p.parentNode; return (o && o.getAttribute && (o.getAttribute("data-wv-refs-act") || o.getAttribute("label"))) || "?"; };
        // From a mark or a row's ⋯: the menu, Copy As (a document's row has no submenu since
        // 2026-12-03: its buttons are entries of the menu itself).
        let m = await openMenu(multi);
        try {
            assert.isTrue(nn(m), "the menu: nonnative (" + m.getAttribute("nonnative") + ")");
            const subs = Array.from(m.querySelectorAll("menupopup"));
            assert.include(subs.map(nameOf), "copy-as", "Copy As's submenu among the menu's: " + subs.map(nameOf).join(" | "));
            assert.isNull(m.querySelector('menu[data-wv-refs-act="child"]'), "no document's row is a submenu");
            for (const sub of subs) assert.isTrue(nn(sub), "the submenu of " + nameOf(sub) + ": nonnative");
            const ca = m.querySelector(':scope > .wv-refs-card > menugroup > menu[data-wv-refs-act="copy-as"]');
            ca.open = true;
            const caPop = ca.querySelector(":scope > menupopup");
            assert.ok(await wvT.waitFor(() => caPop.state === "open", 3000, 20), "Copy As opens (" + caPop.state + ")");
            assert.isTrue(nn(caPop), "Copy As, open: nonnative");
        }
        finally { await closeMenu(m); }
        // A right-click: at a screen point, as a context menu off macOS only. The window's kept menu (refs.ts
        // refsMenuPopup) is the one opened: its open is recorded.
        const idle = doc.getElementById("wv-refs-menu-idle");
        assert.ok(idle, "the window's kept menu, idle");
        const flags = [];
        idle.openPopupAtScreen = function (x, y, ctx, ...rest) {
            flags.push(ctx);
            return win.XULPopupElement.prototype.openPopupAtScreen.call(this, x, y, ctx, ...rest);
        };
        m = null;
        try {
            wv._wvRefsMenu(libCtx(), [cj.id], "none", doc.documentElement, { at: [Math.round(win.mozInnerScreenX + 200), Math.round(win.mozInnerScreenY + 200)] });
            m = await wvT.waitFor(() => { const p = doc.getElementById("wv-refs-menu"); return p && p.state === "open" ? p : null; }, 5000, 20);
            assert.ok(m, "the menu on screen");
            assert.strictEqual(m, idle, "the kept menu opened");
            assert.deepEqual(flags, [!Zotero.isMac], "the context flag " + (Zotero.isMac ? "off on macOS (Firefox 140 makes a context menu native)" : "on, as a right-click's"));
            assert.isTrue(nn(m), "the menu: nonnative");
            await wvT.sleep(100);
            const card = m.querySelector(":scope > .wv-refs-card");
            assert.ok(card, "the card");
            assert.isAbove(card.getBoundingClientRect().width, 0, "the card laid out: Gecko drew the menu (a native one lays nothing out)");
        }
        finally {
            delete idle.openPopupAtScreen;
            if (m) await closeMenu(m);
        }
        // A popup row's Copy As: a menu of its own.
        wv._wvRefsCopyAsMenu(readerCtx(), [cj.id], doc.getElementById("tab-bar-container") || doc.documentElement);
        m = await wvT.waitFor(() => { const p = doc.getElementById("wv-refs-menu"); return p && p.state === "open" ? p : null; }, 5000, 20);
        try {
            assert.ok(m, "Copy As on screen");
            assert.isTrue(nn(m), "Copy As alone: nonnative");
        }
        finally { if (m) await closeMenu(m); }
    });

    // MJT 2026-12-11 06:08 (via the master), on a reference card's Copy As: "It is not clear what the Copy As menu
    // is doing, as it is only an icon. It should get a top line Copy As" -- and the button's own "Copy As" tooltip
    // came up over the menu's first entry. The "Copy As" caption that answered it (06:17) went at 22:10 (DEC-50,
    // state W1 of work/mockups/copyas-caption-2026-12-11): "(wildcard) The button reads 'Copy As ▾'; no heading
    // in the menu" -- for the card's button -- and at 22:20 for the citation popup rows' too: "Put Copy As text in
    // the button, as my first choice, to make it consistent. I will see later if it fits well or if it takes too
    // much space". So both buttons carry the words and neither menu has a caption: Citation first. The button's
    // tooltip is set aside while its menu is open (design §4.6), back once it closes. The rows' button's words
    // and their room: refs.spec.js "a popup row's Copy As".
    it("Copy As says what it is: the card's button reads 'Copy As ▾', the words whole for every locale; neither the card's nor a row's Copy As menu has a caption; the button's tooltip off while its menu is open", async function () {
        const want = wvT.lib().wvStr("weavero-menu-copy-as", null, "label");
        const shape = (p) => {
            const kids = Array.from(p.children);
            return { first: kids[0] && kids[0].localName, caption: kids[0] && kids[0].getAttribute("label"), next: kids[1] && kids[1].localName,
                keys: kids.filter(k => k.localName === "menuitem").map(k => k.getAttribute("data-wv-key")) };
        };
        const check = (p, where) => {
            const s = shape(p);
            assert.lengthOf(p.querySelectorAll("menucaption"), 0, where + ": no caption (its button says it): " + JSON.stringify(s));
            assert.strictEqual(s.first, "menuitem", where + ": an entry first: " + JSON.stringify(s));
            assert.strictEqual(s.keys[0], "citation", where + ": Citation the first entry: " + JSON.stringify(s));
            return s;
        };
        const ctx = doc.createElementNS("http://www.w3.org/1999/xhtml", "canvas").getContext("2d");
        // The label the toolkit shows (menu.css hides one of the two by itself).
        const shownText = (ca) => Array.from(ca.querySelectorAll(":scope > :is(.menu-text, .menu-highlightable-text)")).find(t => win.getComputedStyle(t).display !== "none" && t.getBoundingClientRect().width > 0) || null;
        // Every locale's words, read from the shipped files (the card is 420 px wide whatever the locale).
        const rootURI = await wvT.rootURI();
        const words = { "en-US": want };
        for (const loc of ["fr-FR", "de", "es-ES", "zh-CN", "it-IT"]) {
            const ftl = await (await fetch(rootURI + "locale/" + loc + "/weavero.ftl")).text();
            const mm = ftl.match(/^weavero-menu-copy-as =\s*\n\s*\.label = (.+)$/m);
            assert.ok(mm, loc + ": weavero-menu-copy-as in its weavero.ftl");
            words[loc] = mm[1].trim();
        }
        // The card's button row: its Copy As, a menu button with its words and a tooltip.
        const m = await openMenu(multi);
        try {
            const ca = m.querySelector(':scope > .wv-refs-card > menugroup > menu[data-wv-refs-act="copy-as"], :scope menugroup.wv-refs-btn-row > menu[data-wv-refs-act="copy-as"]');
            assert.ok(ca, "fixture: the card's Copy As");
            assert.strictEqual(ca.getAttribute("label"), want, "its words");
            const row = ca.parentNode;
            const btns = Array.from(row.children).filter(b => /^(menu|menuitem)$/.test(b.localName));
            const card = m.querySelector(".wv-refs-card");
            assert.ok(card, "fixture: the card");
            // Icon, 4 px, the words, 4 px, the chevron (W1), the words whole and in one line, the row on one
            // line inside the card -- for every locale's words, the longest included (design §3.2).
            const figures = [];
            const had = ca.getAttribute("label");
            try {
                for (const [loc, w] of Object.entries(words)) {
                    ca.setAttribute("label", w);
                    await wvT.waitFor(() => { const t = shownText(ca); return !!(t && (t.getAttribute("value") || t.textContent) === w); }, 2000, 20);
                    const t = shownText(ca);
                    assert.ok(t, loc + ": the words shown on the button");
                    const icon = ca.querySelector(":scope > .menu-icon");
                    const tr = t.getBoundingClientRect(), ir = icon.getBoundingClientRect(), br = ca.getBoundingClientRect();
                    const rr = row.getBoundingClientRect(), cr = card.getBoundingClientRect();
                    ctx.font = win.getComputedStyle(t).font;
                    const need = ctx.measureText(w).width;
                    assert.isAtLeast(tr.width + 1, need, loc + ": '" + w + "' whole (" + tr.width + " / " + need + " px)");
                    const fs = parseFloat(win.getComputedStyle(t).fontSize);
                    assert.isBelow(tr.height, 2 * fs, loc + ": on one line (" + tr.height + " px at " + fs + " px)");
                    assert.approximately(tr.left - ir.right, 4, 1, loc + ": 4 px from the icon to the words");
                    const after = win.getComputedStyle(ca, "::after");
                    assert.include(after.backgroundImage, "chevron-8.svg", loc + ": the ▾ still drawn");
                    const tops = btns.map(b => Math.round(b.getBoundingClientRect().top));
                    assert.isAtMost(Math.max(...tops) - Math.min(...tops), 1, loc + ": the buttons on one line: " + tops.join(","));
                    assert.isAtLeast(rr.left + 0.5, cr.left, loc + ": the row inside the card (start)");
                    assert.isAtLeast(btns[0].getBoundingClientRect().left + 0.5, rr.left, loc + ": no button pushed out (start)");
                    assert.isAtMost(br.right, rr.right + 0.5, loc + ": Copy As inside the row (end)");
                    figures.push(loc + " '" + w + "': button " + Math.round(br.width) + " px, words " + Math.round(tr.width) + " px, row " + Math.round(btns[btns.length - 1].getBoundingClientRect().right - btns[0].getBoundingClientRect().left) + " / " + Math.round(cr.width) + " px card");
                }
            }
            finally {
                ca.setAttribute("label", had);
            }
            // The run's log prints a passed test's title: the figures go there (the report's width numbers).
            this.test.title += " -- [wv-test] copyas widths: " + figures.join("; ");
            Zotero.debug("[wv-test] copyas widths: " + figures.join("; "));
            const tip = ca.getAttribute("tooltiptext");
            assert.strictEqual(tip, want, "its tooltip names it while closed");
            const caPop = ca.querySelector(":scope > menupopup");
            ca.open = true;
            assert.ok(await wvT.waitFor(() => caPop.state === "open", 3000, 20), "Copy As opens (" + caPop.state + ")");
            check(caPop, "the card's Copy As");
            assert.isFalse(ca.hasAttribute("tooltiptext"), "no tooltip over its own open menu: " + ca.getAttribute("tooltiptext"));
            caPop.hidePopup();
            assert.ok(await wvT.waitFor(() => caPop.state === "closed" || null, 3000, 20), "Copy As closed");
            assert.strictEqual(ca.getAttribute("tooltiptext"), tip, "the tooltip back once it closed");
        }
        finally { await closeMenu(m); }
        // A reference row's button: the menu of its own (_wvRefsCopyAsMenu); its tooltip a `title`.
        const anchor = doc.getElementById("tab-bar-container") || doc.documentElement;
        const hadTitle = anchor.getAttribute("title");
        anchor.setAttribute("title", want);
        try {
            wv._wvRefsCopyAsMenu(readerCtx(), [cj.id], anchor);
            const m2 = await wvT.waitFor(() => { const p = doc.getElementById("wv-refs-menu"); return p && p.state === "open" ? p : null; }, 5000, 20);
            try {
                assert.ok(m2, "the row's Copy As on screen");
                check(m2, "a row's Copy As");
                assert.isFalse(anchor.hasAttribute("title"), "no tooltip over its own open menu: " + anchor.getAttribute("title"));
            }
            finally { if (m2) await closeMenu(m2); }
            assert.strictEqual(anchor.getAttribute("title"), want, "the button's tooltip back once its menu closed");
        }
        finally {
            if (hadTitle === null) anchor.removeAttribute("title");
            else anchor.setAttribute("title", hadTitle);
        }
    });

    // A wheel outside closes the menu and goes on to what is under the pointer (MJT 2026-12-06: "When the
    // reference card is opened, I cannot scroll the tabs when moving the mouse there"). While a menupopup is open,
    // Gecko's widget layer eats every wheel outside it before any DOM event exists (Windows nsWindow.cpp
    // DealWithPopups, GTK nsWindow::CheckForRollup: nsXULPopupManager::ShouldConsumeOnMouseWheelEvent is true for
    // all but an arrow panel); the menu's one switch is `rolluponmousewheel="true"`, read on the TOP open menu
    // (ShouldRollupOnMouseWheelEvent). The wheel itself cannot be run here: the runner's synthesized native wheel
    // (sendNativeMouseScrollEvent) is judged against the real cursor's position (GetMessagePos), and the headless
    // Linux runner has no popup widget at all. So the attribute is checked on the menu and on every submenu, from
    // each opener; the real wheel is the hand check in docs/real-input-testing.md.
    it("a wheel outside closes the menu: the menu and every submenu in it carry rolluponmousewheel, from a mark, a right-click and a row's Copy As", async function () {
        const rw = (p) => !!p && p.getAttribute("rolluponmousewheel") === "true";
        const nameOf = (p) => { const o = p.parentNode; return (o && o.getAttribute && (o.getAttribute("data-wv-refs-act") || o.getAttribute("label"))) || "?"; };
        let m = await openMenu(multi);
        try {
            assert.isTrue(rw(m), "the menu: rolluponmousewheel (" + m.getAttribute("rolluponmousewheel") + ")");
            const subs = Array.from(m.querySelectorAll("menupopup"));
            assert.isAbove(subs.length, 0, "the menu has a submenu (Copy As)");
            for (const sub of subs) assert.isTrue(rw(sub), "the submenu of " + nameOf(sub) + ": rolluponmousewheel");
            const ca = m.querySelector(':scope > .wv-refs-card > menugroup > menu[data-wv-refs-act="copy-as"]');
            ca.open = true;
            const caPop = ca.querySelector(":scope > menupopup");
            assert.ok(await wvT.waitFor(() => caPop.state === "open", 3000, 20), "Copy As opens (" + caPop.state + ")");
            assert.isTrue(rw(caPop), "Copy As, open (the top menu Gecko asks): rolluponmousewheel");
        }
        finally { await closeMenu(m); }
        // A right-click: the window's kept menu, at a screen point.
        m = null;
        try {
            wv._wvRefsMenu(libCtx(), [cj.id], "none", doc.documentElement, { at: [Math.round(win.mozInnerScreenX + 200), Math.round(win.mozInnerScreenY + 200)] });
            m = await wvT.waitFor(() => { const p = doc.getElementById("wv-refs-menu"); return p && p.state === "open" ? p : null; }, 5000, 20);
            assert.ok(m, "the menu on screen");
            assert.isTrue(rw(m), "the right-click's menu: rolluponmousewheel");
        }
        finally { if (m) await closeMenu(m); }
        // A popup row's Copy As: a menu of its own.
        wv._wvRefsCopyAsMenu(readerCtx(), [cj.id], doc.getElementById("tab-bar-container") || doc.documentElement);
        m = await wvT.waitFor(() => { const p = doc.getElementById("wv-refs-menu"); return p && p.state === "open" ? p : null; }, 5000, 20);
        try {
            assert.ok(m, "Copy As on screen");
            assert.isTrue(rw(m), "Copy As alone: rolluponmousewheel");
        }
        finally { if (m) await closeMenu(m); }
    });
    // MJT 2026-12-20 17:01, "The strange alignments looks weird" (a reference not in the libraries, its
    // card and Cited on column, then Open in Browser): on Windows the row's hover began ~10 px in and
    // ended ~50 px before the menu's end, under the column. The toolkit caps every entry at
    // --menuitem-max-width (42em, toolkit/themes/shared/menu.css): 504 px at Windows' 12-px menu font,
    // less than the card and its column; Linux's larger font hid it. Here the cap is brought under the
    // menu's width, as on Windows: every plain row under the card spans the menu, the same inset at
    // both ends, Zotero's own entries' inset, its words ending inside it.
    it("the rows under a card span the menu, the same inset at both ends, as Zotero's own entries -- even under the toolkit's width cap (Windows)", async function () {
        const R = (el) => el.getBoundingClientRect();
        const at = () => [Math.round(win.mozInnerScreenX + 200), Math.round(win.mozInnerScreenY + 200)];
        // Zotero's own entry's inset, in a plain menu of the same window.
        const zp2 = doc.createXULElement("menupopup");
        const zmi = doc.createXULElement("menuitem");
        zmi.setAttribute("label", "A long entry that sets this plain menu's width, as wide as a card");
        zp2.appendChild(zmi);
        (doc.querySelector("popupset") || doc.documentElement).appendChild(zp2);
        let zInset;
        try {
            zp2.openPopupAtScreen(at()[0], at()[1], false);
            assert.ok(await wvT.waitFor(() => zp2.state === "open" || null, 5000, 20), "the plain menu opens");
            zInset = R(zmi).left - R(zp2).left;
            assert.closeTo(R(zp2).right - R(zmi).right, zInset, 1, "Zotero's entry: the same inset at both ends");
        }
        finally { try { zp2.hidePopup(); } catch (e) {} zp2.remove(); }
        const cites = [{ page: 9, label: "10", rects: [[9, 100, 500, 120, 510]], pre: "as shown by ", cite: "[46]", post: " for drops." }];
        const entry = { text: "46 M. Awad and R. Khanna, Efficient Learning Machines (Apress, Berkeley, 2015).", rects: [], label: "46", cites };
        const menus = [
            { what: "not in the libraries (MJT's case)", open: () => wv._wvRefsWebMenu(readerCtx(), entry, doc.documentElement, at(), true) },
            { what: "a work you have, with its attachment and note", open: () => wv._wvRefsMenu(readerCtx(), [cj.id], "none", doc.documentElement, { at: at(), entry, report: "references" }) },
        ];
        const pane = await paneOffsets(cj);
        for (const { what, open } of menus) {
            const old = doc.getElementById("wv-refs-menu");
            if (old) await closeMenu(old);
            open();
            const m = await wvT.waitFor(() => { const p = doc.getElementById("wv-refs-menu"); return p && p.state === "open" ? p : null; }, 5000, 20);
            assert.ok(m, what + ": the menu on screen");
            try {
                // Windows' cap: under the menu's width (420-px card + its column).
                // (getBoundingClientRect lays the menu out again: no wait.)
                m.style.setProperty("--menuitem-max-width", "30em");
                const pop = R(m), col = m.querySelector(".wv-refs-cites-col");
                assert.ok(col, what + ": fixture: the Cited on column");
                assert.isAbove(pop.width, win.getComputedStyle(m.querySelector(":scope > menuitem")).fontSize.replace("px", "") * 30, what + ": fixture: the cap is under the menu's width");
                const rows = Array.from(m.querySelectorAll(":scope > :is(menuitem, menu)")).filter((x) => !/^(child|more)$/.test(x.getAttribute("data-wv-refs-act") || ""));
                assert.isAbove(rows.length, 0, what + ": plain rows");
                for (const row of rows) {
                    const r = R(row), name = what + ", " + (row.getAttribute("data-wv-refs-act") || row.getAttribute("label"));
                    const left = r.left - pop.left, right = pop.right - r.right;
                    assert.closeTo(right, left, 1, name + ": the same inset at both ends (" + left + " / " + right + ")");
                    // macOS: Zotero's plain menu has no inset at its sides, a menu with a card keeps its padding (5 px).
                    assert.closeTo(left, Zotero.isMac && !zInset ? 5 : zInset, 1, name + ": Zotero's own entries' inset");
                    assert.isAbove(r.right, R(col).left + 1, name + ": it runs under the column, to the menu's end");
                    for (const part of Array.from(row.querySelectorAll(".menu-accel-container, .menu-text, .menu-highlightable-text"))) {
                        if (!R(part).width) continue;
                        assert.isAtMost(R(part).right, r.right - parseFloat(win.getComputedStyle(row).paddingRight) + 1, name + ": its words end at its padding (" + part.className + ")");
                    }
                }
                // The cited item's rows also run to the end, 5 px more; at their start they stand under their heading as in Zotero's item
                // pane (MJT 2026-12-31 07:14), 16 px further.
                for (const row of Array.from(m.querySelectorAll(':scope > :is(menuitem[data-wv-refs-act="child"], menugroup.wv-refs-att-row)'))) {
                    const r = R(row);
                    assert.closeTo(r.left - pop.left - (pop.right - r.right), 16, 1, what + ", a child row: to the end, and in by the indent at its start");
                }
                const got = menuOffsets(m);
                assert.sameMembers(Object.keys(got).filter((k) => k !== "abstract"), what.startsWith("a work") ? ["attachments", "notes"] : [], what + ": fixture: the headings");
                for (const k of Object.keys(got)) if (k !== "abstract") for (const r of got[k].rows) for (const p of ["box", "icon", "words"]) assert.approximately(r[p], pane[k][p], 1, what + ", beside the column, " + k + ": its " + p);
            }
            finally { m.style.removeProperty("--menuitem-max-width"); await closeMenu(m); }
        }
    });
});
