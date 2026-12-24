/* global describe, it, before, after, assert, Zotero, ChromeUtils, wvT */
// After a disable, a right-click on an item opens Zotero's item menu (B-01 of the GUI exploration,
// 2026-12-13, marjane, Zotero 11.0-beta.10 + Weavero 1.3.3): with Weavero switched off in the
// Plugins Manager, a right-click on any item opened NO menu, and the console said "Uncaught (in
// promise) undefined" at zoteroPane.js onItemsContextMenuOpen (`await buildItemContextMenu()`), on
// every try. The collection and column-header menus kept working; enabling Weavero again brought
// the menu back. The rejection came from Zotero_LocateMenu.buildContextMenu, whose last step is
// `document.l10n.translateFragment(menu)` (locateMenu.js) over the whole item menu.
//
// The check: build the item menu (and show it once) with Weavero on, disable Weavero, wait past
// the 10-s scope nuke of zotero#6080, then build it again -- it must resolve, the menu must keep
// no element pointing at a weavero.ftl message, and translating the menu must resolve. On a
// failure the message names every element of the menu Fluent refuses to translate.
// Runs last (zzz-): it disables and re-enables the plugin.
describe("Weavero — after a disable, the item menu still opens (B-01)", function () {
    this.timeout(180000);
    let addon = null, main = null, item = null, att = null;
    let built = null, leftIds = null, frag = null, bad = null, links = null;

    /** Every element of `menu` whose own translation Fluent refuses (its id and what was said). */
    async function refusedOf(doc, menu) {
        const out = [];
        for (const el of [menu, ...menu.querySelectorAll("[data-l10n-id]")]) {
            if (!el.getAttribute || !el.getAttribute("data-l10n-id")) continue;
            try { await doc.l10n.translateElements([el]); }
            catch (e) {
                out.push((el.id || el.localName) + " data-l10n-id=" + el.getAttribute("data-l10n-id")
                    + " args=" + el.getAttribute("data-l10n-args") + " -> " + String(e));
            }
        }
        return out;
    }

    before(async function () {
        if (!wvT.plugin()) wvT.absent("plugin");
        main = Zotero.getMainWindow();
        const { AddonManager } = ChromeUtils.importESModule("resource://gre/modules/AddonManager.sys.mjs");
        addon = await AddonManager.getAddonByID("weavero@mjthoraval");
        if (!addon) wvT.absent("the Weavero add-on in AddonManager");
        // A book with a PDF, as on marjane (the book, the article: every item failed there).
        item = await wvT.createItem("book", { title: "WV-TEST disable item menu" });
        att = await wvT.createTestPDFItem("wv-disable-item-menu", { parentItemID: item.id });
        const target = item;
        const ZP = main.ZoteroPane;
        main.Zotero_Tabs.select(main.Zotero_Tabs._tabs.find(t => String(t.type).startsWith("library")).id);
        await ZP.selectItem(target.id);
        await wvT.waitFor(() => (ZP.getSelectedItems(true) || []).includes(target.id), 4000, 30);
        const doc = main.document;
        const menu = doc.getElementById("zotero-itemmenu");
        // Once with Weavero on: the build, then the menu shown, so every popupshowing of Weavero's
        // runs on it, then hidden.
        await ZP.buildItemContextMenu();
        menu.openPopupAtScreen(main.screenX + 200, main.screenY + 200, true);
        await wvT.waitFor(() => menu.state === "open", 4000, 30);
        menu.hidePopup();
        await wvT.waitFor(() => menu.state === "closed", 4000, 30);
        try {
            await addon.disable();
            await wvT.waitFor(() => !(/** @type {any} */ (Zotero).Weavero), 10000, 100);
            // Past the 10-s nuke of a disabled plugin's scope (zotero#6080) and the disable's deferred close (1.5 s).
            await wvT.sleep(12000);   // fixed-wait: the scope nuke and the deferred close have no event to wait on
            await ZP.selectItem(target.id);
            try { await ZP.buildItemContextMenu(); built = "ok"; }
            catch (e) { built = "rejected: " + String(e); }
            leftIds = [...menu.querySelectorAll("[data-l10n-id^='weavero-']")]
                .map(el => (el.id || el.localName) + "=" + el.getAttribute("data-l10n-id"));
            links = [...doc.querySelectorAll("link[rel='localization']")].map(l => l.getAttribute("href"))
                .filter(h => /weavero/i.test(h));
            try { await doc.l10n.translateFragment(menu); frag = "ok"; }
            catch (e) { frag = "rejected: " + String(e); }
            bad = await refusedOf(doc, menu);
        }
        finally {
            try {
                if (addon && !addon.isActive) {
                    /** @type {any} */ (Zotero)._weaveroReady = false;
                    await addon.enable();
                    await wvT.waitFor(() => /** @type {any} */ (Zotero)._weaveroReady === true, 60000, 100);
                }
            } catch (e) {}
        }
    });

    after(async function () {
        try { if (att) await att.eraseTx(); } catch (e) {}
        try { if (item) await item.eraseTx(); } catch (e) {}
    });

    it("the item menu builds after the disable", function () {
        assert.strictEqual(built, "ok", "buildItemContextMenu after the disable: " + built
            + "; refused: " + JSON.stringify(bad) + "; weavero ids left: " + JSON.stringify(leftIds)
            + "; weavero.ftl links: " + JSON.stringify(links));
    });

    it("no element of the item menu points at a weavero.ftl message, and Fluent translates the menu", function () {
        assert.deepEqual(leftIds, [], "weavero-… ids left in #zotero-itemmenu");
        assert.deepEqual(links, [], "weavero.ftl still linked in the main window");
        assert.strictEqual(frag, "ok", "translateFragment(#zotero-itemmenu): " + frag + "; refused: " + JSON.stringify(bad));
        assert.deepEqual(bad, [], "elements Fluent refuses to translate");
    });
});
