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
//    sheet per main window; the tripwire below fails the day Zotero draws them.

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

    it("Zotero's collection menu: the stand-in sheet gives Open in New Tab / Window their icons", async function () {
        if (Zotero.isMac) this.skip();   // macOS hides these menus' icons (Zotero's macOS-hide-menu-icons)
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
        // Tripwire: Zotero still draws none of them. The day it does, the gate
        // installs nothing for that entry -- retire WV-TEMP-MENUSQ then.
        for (const key of ["openInNewTab", "openInNewWindow", "mark-read-feed"]) {
            assert.isFalse(lib.wvMenuSqZoteroHas ? lib.wvMenuSqZoteroHas(doc, key) : false,
                "Zotero styles " + key + " itself now: retire WV-TEMP-MENUSQ (upstream-fixes.ts)");
        }
        assert.ok(sheet, "the stand-in sheet is in the main window");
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
        walk(/** @type {any} */ (sheet).sheet && /** @type {any} */ (sheet).sheet.cssRules, []);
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
            const ours = rules.find(r => r.icon.includes(file) && el.matches(r.sel)
                && r.media.every(m => win.matchMedia(m).matches));
            // Zotero 11.0.1 (a5bb8a089) gives the entry its own icon's class: the stand-in's rule then leaves it alone.
            const theirs = el.classList.contains("zotero-menuitem-" + file.replace(".svg", ""));
            assert.strictEqual(!!ours, !theirs, id + ": one icon, Zotero's (" + theirs + ") or a rule that gives it " + file + " ("
                + rules.map(r => r.sel + " @" + r.media.join(",") + " -> " + r.icon).join(" | ") + ")");
            assert.isTrue(await loads("chrome://zotero/skin/16/universal/" + file), file + " exists");
        }
    });

    it("the sheet goes with the unwire and comes back with the wire", () => {
        const doc = win.document;
        wv._wvUnwireMenuSquaresFix(win);
        assert.notOk(doc.getElementById("wv-menusq-fix"), "removed");
        wv._wvWireMenuSquaresFix(win);
        if (!Zotero.isMac) assert.ok(doc.getElementById("wv-menusq-fix"), "back");
    });
});
