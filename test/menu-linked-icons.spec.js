/* global describe, it, before, after, assert, Zotero, wvT, IOUtils, PathUtils, InspectorUtils */

// Empty squares in menus (hotfix 1.3.5; menu audit 2026-12-13, Zotero
// 11.0-beta.10; MJT 2026-12-14 "Now just fix in Weavero").
//
// 1. Weavero's own: a LINKED PDF / EPUB's `getImageSrc()` names
//    `attachment-pdflink.svg` / `-epublink.svg`, files Zotero's skin lacks
//    (its kebab-case puts no dash between two capital runs; the files are
//    `attachment-pdf-link.svg`). Every Weavero menu entry and bookmark row
//    that took the raw URL drew an empty square: the bookmark row menu's
//    Open in New Tab / Window, the bookmark icon (`_bmIconInfo`: pins,
//    dropdown rows), the reader's bookmark menus. lib/menu.ts
//    `wvItemIconURL` / `wvAttIconFix` make it loadable; a pin's dropdown
//    <img> falls back to the bookmark fallback icon.
// 2. Zotero's own (WV-TEMP-MENUSQ, upstream-fixes.ts): the collection menu's
//    Open in New Tab / Window and Mark Feed as Read draw an empty icon box. A
//    sheet per main window, for what Zotero does not draw itself: it does since
//    11.0.1-beta.1 (a5bb8a089, 5a135c454), and each entry has one icon either way.

describe("Weavero — no empty squares for linked PDFs and Zotero's collection menu", function () {
    this.timeout(60000);
    let wv, lib, win, att, path;

    // Does `url` load? A chrome:// file that is not there rejects (or is not ok).
    async function loads(url) {
        try {
            const r = await win.fetch(url);
            return !!(r && r.ok);
        }
        catch (e) {
            return false;
        }
    }

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        lib = wvT.lib();
        if (!lib || typeof lib.wvAttIconFix !== "function") wvT.absent("lib.wvAttIconFix");
        if (typeof lib.wvItemIconURL !== "function") wvT.absent("lib.wvItemIconURL");
        wvT.method("_bmIconInfo");
        win = Zotero.getMainWindow();
        path = PathUtils.join(PathUtils.tempDir, "wv-test-linked-" + Date.now() + ".pdf");
        await IOUtils.writeUTF8(path, wvT.minimalPDFBytes());
        att = await Zotero.Attachments.linkFromFile({ file: Zotero.File.pathToFile(path) });
    });

    after(async function () {
        try { if (att) await att.eraseTx(); } catch (e) {}
        try { if (path) await IOUtils.remove(path); } catch (e) {}
    });

    it("a linked PDF's raw icon URL does not load, Weavero's does (the bug, then the fix)", async () => {
        const raw = att.getImageSrc();
        assert.match(raw, /attachment-pdf-?link/, "a linked PDF's icon: " + raw);
        const fixed = lib.wvItemIconURL(att);
        assert.isTrue(await loads(fixed), "Weavero's URL loads: " + fixed);
        if (/attachment-pdflink/.test(raw)) {
            assert.isFalse(await loads(raw), "Zotero's raw URL is the missing file: " + raw);
        }
    });

    it("the rewrite covers PDF and EPUB, @2x included, and leaves other icons alone", () => {
        const base = "chrome://zotero/skin/item-type/16/dark/";
        assert.equal(lib.wvAttIconFix(base + "attachment-pdflink.svg"), base + "attachment-pdf-link.svg");
        assert.equal(lib.wvAttIconFix(base + "attachment-epublink@2x.svg"), base + "attachment-epub-link@2x.svg");
        assert.equal(lib.wvAttIconFix(base + "attachment-pdf.svg"), base + "attachment-pdf.svg");
        assert.equal(lib.wvAttIconFix(""), "");
        assert.equal(lib.wvItemIconURL(null), "");
        assert.equal(lib.wvItemIconURL({ getImageSrc() { throw new Error("x"); } }), "");
    });

    it("a bookmark of a linked PDF gets an icon that loads (_bmIconInfo)", async () => {
        const ic = wv._bmIconInfo({ type: "item", libraryID: att.libraryID, itemKey: att.key }, win);
        assert.ok(ic && ic.image, "an icon");
        assert.notMatch(ic.image, /attachment-(pdf|epub)link/, "never the missing file");
        assert.isTrue(await loads(ic.image), "loads: " + ic.image);
    });

    it("Zotero's collection menu: Open in New Tab / Window have one icon each, Zotero's or the stand-in's", async function () {
        const doc = win.document;
        const menu = doc.getElementById("zotero-collectionmenu");
        if (!menu) wvT.absent("#zotero-collectionmenu");
        // Zotero gives the entries their ids when it first builds the menu, as a
        // right-click does (zoteroPane.js buildCollectionContextMenu: `menuitem.id =
        // option.id`, by child index); a fresh profile has never built it.
        // Zotero 10's build returns at once while no collection row is selected
        // (`getCollectionTreeRow()` null), so wait for the row first.
        const zp = /** @type {any} */ (win.ZoteroPane);
        try { await zp.collectionsView.selectLibrary(Zotero.Libraries.userLibraryID); }
        catch (e) {}
        const rowOf = () => (typeof zp.getCollectionTreeRows === "function" ? zp.getCollectionTreeRows()[0] : zp.getCollectionTreeRow());
        assert.ok(await wvT.waitFor(() => !!rowOf(), 10000), "a collection row is selected");
        await zp.buildCollectionContextMenu();
        // Zotero 10 has no Open in New Tab / Window in this menu (10.0.10's
        // _collectionContextMenuOptions starts with "sync"; the entries came with
        // Zotero 11's own windows, openCollectionsInNewTab): there the stand-in's
        // icon rules must match none of the menu's entries.
        const hasOpenEntries = typeof zp.openCollectionsInNewTab === "function";
        if (hasOpenEntries) {
            assert.ok(await wvT.waitFor(() => !!menu.querySelector(":scope > #openInNewTab"), 5000),
                "Zotero's build gave the entries their ids");
        }
        const sheet = doc.getElementById("wv-menusq-fix");
        // A part of the sheet for each thing Zotero does not draw, none for what it does.
        const has = (/** @type {string} */ key) => lib.wvMenuSqZoteroHas(doc, key), text = sheet ? String(sheet.textContent) : "";
        assert.deepEqual([text.includes("#openInNewTab"), text.includes("#openInNewWindow"), text.includes("#markReadFeed")],
            [!has("new-tab"), !has("new-window"), !has("blank")], "the parts of the stand-in sheet");
        if (!sheet) assert.isTrue(hasOpenEntries, "Zotero 10 draws none of them: the sheet is wanted");
        // A closed menu's entries have no computed style (no layout before the
        // first open), so InspectorUtils.getMatchingCSSRules lists nothing there:
        // walk the sheet's own rules, check each media condition holds in this
        // window and each selector matches the live entry.
        /** @type {Array<{sel: string, icon: string, media: string[]}>} */
        const rules = [];
        const walk = (/** @type {any} */ list, /** @type {string[]} */ media) => {
            for (const r of Array.from(/** @type {any[]} */ (list || []))) {
                if (r.media && r.cssRules) walk(r.cssRules, media.concat([String(r.media.mediaText)]));
                else if (r.selectorText) rules.push({ sel: String(r.selectorText), icon: String(r.style.getPropertyValue("--menuitem-icon") || ""), media });
            }
        };
        if (sheet) walk(/** @type {any} */ (sheet).sheet && /** @type {any} */ (sheet).sheet.cssRules, []);
        if (!hasOpenEntries) {
            const iconRules = rules.filter(r => r.icon);
            assert.isAbove(iconRules.length, 0, "the sheet carries its icon rules");
            const hit = Array.from(menu.children).filter(el => iconRules.some(r => el.matches(r.sel)));
            assert.lengthOf(hit, 0, "no Zotero 10 entry takes an icon rule: "
                + hit.map(el => el.id || el.getAttribute("label")).join(", "));
            return;
        }
        for (const [id, file] of [["openInNewTab", "new-tab.svg"], ["openInNewWindow", "new-window.svg"]]) {
            const el = menu.querySelector(":scope > #" + id);
            if (!el) wvT.absent("#" + id);
            const fits = rules.filter(r => r.icon.includes(file) && el.matches(r.sel)), ours = fits.filter(r => r.media.every(m => win.matchMedia(m).matches));
            const theirs = el.classList.contains("zotero-menuitem-" + file.replace(".svg", ""));
            // A Mac's menus carry no icons (Zotero's macOS-hide-menu-icons): the stand-in is written for the same entries, and holds on none there.
            if (Zotero.isMac) { assert.deepEqual([fits.length, ours.length], [theirs ? 0 : 1, 0], id + ": [the stand-in's rules for it, those that hold on a Mac]"); continue; }
            assert.strictEqual(ours.length + (theirs ? 1 : 0), 1, id + ": one icon, Zotero's (" + theirs + ") or ours ("
                + rules.map(r => r.sel + " @" + r.media.join(",") + " -> " + r.icon).join(" | ") + ")");
            assert.isTrue(await loads("chrome://zotero/skin/16/universal/" + file), file + " exists");
        }
    });

    it("the menu drawn: a picture in the two entries, none and no broken one in Mark Feed as Read", async function () {
        const doc = win.document, menu = /** @type {any} */ (doc.getElementById("zotero-collectionmenu")), zp = /** @type {any} */ (win.ZoteroPane);
        if (typeof zp.openCollectionsInNewTab !== "function") return;   // Zotero 10: no such entries, and Gecko 140 draws no broken picture
        if (Zotero.isMac) this.skip();   // macOS draws this menu itself, without icons: nothing of it to measure (the rules: the case before)
        await zp.collectionsView.selectLibrary(Zotero.Libraries.userLibraryID);
        menu.openPopupAtScreen(win.mozInnerScreenX + 40, win.mozInnerScreenY + 40, true);
        try {
            assert.ok(await wvT.waitFor(() => menu.state === "open" || null, 10000), "fixture: the menu open");
            const feed = menu.querySelector(":scope > #markReadFeed");
            assert.ok(feed, "fixture: Zotero's entry");
            // Zotero shows it on a feed's row; shown here on the library's, for its look alone.
            const was = feed.hidden;
            feed.hidden = false;
            try {
                const bad = [];
                for (const [id, file] of [["openInNewTab", "new-tab.svg"], ["openInNewWindow", "new-window.svg"], ["markReadFeed", ""]]) {
                    const el = menu.querySelector(":scope > #" + id);
                    const icons = Array.from(el.querySelectorAll(":scope > .menu-icon")).filter((x) => x.getClientRects().length);
                    const cs = icons[0] && win.getComputedStyle(icons[0]), of = win.getComputedStyle(el);
                    const at = { boxes: icons.length, shown: cs && cs.visibility, icon: String(of.getPropertyValue("--menuitem-icon")).trim(), content: cs && cs.content, image: cs && cs.listStyleImage, width: icons[0] && icons[0].getBoundingClientRect().width };
                    if (typeof globalThis.debug === "function") globalThis.debug("[wv-menusq] " + id + " " + JSON.stringify(at));
                    const blank = at.shown === "hidden" || at.icon.includes("data:image/svg+xml");
                    if (at.boxes !== 1 || (file ? at.shown !== "visible" || !at.icon.includes(file) : !blank)) bad.push([id, at]);
                }
                assert.deepEqual(bad, [], "[entry, what is drawn]");
            }
            finally { feed.hidden = was; }
        }
        finally {
            menu.hidePopup();
            await wvT.waitFor(() => menu.state === "closed" || null, 5000);
        }
    });

    it("what Zotero draws itself is read once for a build of Zotero, then kept", () => {
        const doc = win.document, PREF = "weavero._menuSquaresKnown", was = Zotero.Prefs.get(PREF);
        const text = () => { const s = doc.getElementById("wv-menusq-fix"); return s ? s.textContent : ""; };
        const again = () => { wv._wvUnwireMenuSquaresFix(win); wv._wvWireMenuSquaresFix(win); return text(); };
        try {
            Zotero.Prefs.clear(PREF);
            const read = again();
            const kept = String(Zotero.Prefs.get(PREF));
            assert.match(kept, new RegExp("^" + Zotero.version.replace(/[.+]/g, "\\$&") + "/\\d+"), "kept, under this build");
            assert.strictEqual(again(), read, "the same sheet from what is kept");
            Zotero.Prefs.set(PREF, kept.split(" ")[0] + " new-tab new-window blank");
            assert.strictEqual(again(), "", "what is kept is what is used");
            Zotero.Prefs.set(PREF, "another/1 new-tab new-window blank");
            assert.strictEqual(again(), read, "another build of Zotero: read again");
            assert.strictEqual(String(Zotero.Prefs.get(PREF)), kept, "and kept again");
            // Another plugin's rule for the entry is not Zotero's.
            assert.isTrue(Array.from(doc.styleSheets).some((s) => String(s.href || "").startsWith("chrome://zotero")), "fixture: Zotero's sheets have such an address");
            const other = doc.createElementNS("http://www.w3.org/1999/xhtml", "style");
            other.textContent = "menuitem:where(.menuitem-iconic) { --menuitem-icon: none; }";
            const set = Zotero.Prefs.set;
            doc.documentElement.appendChild(other);
            try {
                Zotero.Prefs.clear(PREF);
                assert.strictEqual(again(), read, "another plugin's sheet does not count");
                assert.strictEqual(String(Zotero.Prefs.get(PREF)), kept);
                Zotero.Prefs.clear(PREF);
                Zotero.Prefs.set = () => { throw new Error("wv-test: cannot be kept"); };
                assert.strictEqual(again(), read, "not kept: the sheet is there all the same");
            }
            finally { Zotero.Prefs.set = set; other.remove(); }
        }
        finally { if (was === undefined) Zotero.Prefs.clear(PREF); else Zotero.Prefs.set(PREF, was); again(); }
    });

    it("the sheet goes with the unwire and comes back with the wire", () => {
        const doc = win.document;
        wv._wvUnwireMenuSquaresFix(win);
        assert.notOk(doc.getElementById("wv-menusq-fix"), "removed");
        wv._wvWireMenuSquaresFix(win);
        assert.strictEqual(!!doc.getElementById("wv-menusq-fix"), !["new-tab", "new-window", "blank"].every((k) => lib.wvMenuSqZoteroHas(doc, k)), "back, where Zotero lacks one");
    });
});
