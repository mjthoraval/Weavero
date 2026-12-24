/* global describe, it, before, after, assert, Zotero, wvT, PathUtils, IOUtils */

// Feeds, DEC-48 (MJT 2026-12-15 20:39, Q5 "S-E"; page state SE1): the switches of the ranking move to the
// right-click of Zotero's Feeds row and of Weavero's Feeds tab -- Rank by Relevance (the feature's own switch),
// then Relevance Features ▸ with one checkbox per feature. Only on the Feeds row, never on a single feed. The
// pure rule (what the ranking reads with a feature off) is test/unit/feeds-follow.unit.ts; this file checks the
// entries Zotero's MenuManager holds, the Feeds tab's entries, the real collection menu on the Feeds row, and
// that the ranking's state follows the switches. Written before the module code (feeds48, slice 2a).

describe("Weavero — Feeds: the relevance switches in the Feeds right-click (DEC-48)", function () {
    this.timeout(60000);
    let wv, win, doc;
    const FEATURES = [["journals", "feedsJournals"], ["followed", "feedsFollowed"], ["own", "feedsOwnPapers"], ["keywords", "feedsKeywords"]];
    const feedsRow = { id: "F1", isFeeds: () => true, isFeed: () => false };
    const oneFeed = { id: "L99", isFeeds: () => false, isFeed: () => true };
    const ctxFor = (rows) => {
        const c = { menuElem: doc.createXULElement("menuitem"), collectionTreeRows: rows, v: null, en: null };
        c.setVisible = (v) => { c.v = v; };
        c.setEnabled = (e) => { c.en = e; };
        return c;
    };

    before(function () {
        wv = wvT.plugin();
        for (const m of ["_wvFdRegisterMenu", "_wvFdUnregisterMenu", "_wvFdMenuFill", "_wvFdMenuChecked", "_wvFdMenuToggle", "_wvFdRankState", "_wvFdOn"]) wvT.method(m);
        win = Zotero.getMainWindow();
        doc = win.document;
    });

    it("MenuManager holds Rank by Relevance, then Relevance Features ▸ with the four features in the drawing's order", function () {
        const menus = wv._wvFdMenus;
        // Slice 3a (page state SE1) adds Keyword Alerts and Watched Papers… and Alerts File ▸ after the two.
        assert.ok(Array.isArray(menus) && menus.length === 4, "four top-level entries, no separator (a top-level separator gets the registration refused)");
        assert.ok(wv._wvFdMenuID, "MenuManager accepted it");
        assert.strictEqual(menus[0].l10nID, "weavero-feeds-menu-rank");
        assert.strictEqual(menus[1].menuType, "submenu");
        assert.strictEqual(menus[1].l10nID, "weavero-feeds-menu-features");
        assert.deepEqual(menus[1].menus.map((m) => m.l10nID), FEATURES.map(([k]) => "weavero-feeds-menu-" + k));
        assert.strictEqual(menus[2].l10nID, "weavero-feeds-menu-alerts");
        assert.strictEqual(menus[3].menuType, "submenu");
        assert.strictEqual(menus[3].l10nID, "weavero-feeds-menu-file");
        assert.deepEqual(menus[3].menus.map((m) => m.l10nID), ["weavero-feeds-menu-file-import", "weavero-feeds-menu-file-export"]);
    });

    // Their only place since the Settings band lost its Alerts File (master's review 2026-12-16 04:08, point 2): the
    // result is said in Weavero's notice (index.ts _wvToast), the error text when it fails; a cancelled picker says nothing.
    it("Alerts File ▸ Import… / Export As… say their result in Weavero's notice, and why when it fails", async function () {
        const [imp, exp] = wv._wvFdMenus[3].menus;
        const toast = () => doc.getElementById("wv-fd-file-toast");
        // The notice's own lines are in its body (lib/notice.ts: icon, then the "Weavero" label and the body).
        const body = () => toast() && toast().querySelector(":scope > .wv-notice-main > .wv-notice-body");
        const lines = () => (body() ? [...body().children].map((c) => c.textContent) : []);
        const clear = () => { if (toast()) toast().remove(); };
        const run = async (entry, want) => {
            clear();
            entry.onCommand(null, ctxFor([feedsRow]));
            const got = await wvT.waitFor(() => toast() && lines().join(" | ") === want, 5000, 50);
            assert.ok(got, "the notice: " + JSON.stringify(lines()) + ", wanted " + want);
        };
        try {
            wv._wvFdImportFrom = async () => 3;
            await run(imp, "Alerts File | 3 entries added.");
            wv._wvFdExportAs = async () => "/somewhere/alerts.json";
            await run(exp, "Alerts File | Written: /somewhere/alerts.json");
            wv._wvFdExportAs = async () => { throw Object.assign(new Error("disk full"), { wvFdNotWritten: "/full/alerts.json" }); };
            await run(exp, "Alerts File | Not written: /full/alerts.json (disk full)");
            wv._wvFdImportFrom = async () => { throw new Error("Unexpected token"); };
            await run(imp, "Alerts File | That did not work: Unexpected token");
            // The picker cancelled: no notice.
            wv._wvFdImportFrom = async () => null;
            clear();
            imp.onCommand(null, ctxFor([feedsRow]));
            await wvT.sleep(300); // fixed-wait: a notice would follow the stub's promise; none must come
            assert.isNull(toast(), "a cancelled picker says nothing");
        }
        finally {
            delete wv._wvFdImportFrom;
            delete wv._wvFdExportAs;
            clear();
        }
    });

    it("shown on the Feeds row only: hidden on a single feed, on several rows and on no row", function () {
        for (const rows of [[oneFeed], [feedsRow, oneFeed], []]) {
            for (const m of wv._wvFdMenus) {
                const c = ctxFor(rows);
                m.onShowing(null, c);
                assert.isFalse(c.v, m.l10nID + " hidden for " + rows.map((r) => r.id).join("+"));
            }
        }
        const c = ctxFor([feedsRow]);
        wv._wvFdMenus[0].onShowing(null, c);
        assert.isTrue(c.v, "Rank by Relevance shown on the Feeds row");
        const s = ctxFor([feedsRow]);
        wv._wvFdMenus[1].onShowing(null, s);
        assert.isTrue(s.v, "Relevance Features shown on the Feeds row");
    });

    it("each entry is a checkbox ticked from its setting; a click turns the setting over", async function () {
        const rank = wv._wvFdMenus[0];
        for (const on of [true, false]) {
            await wvT.withPref("weavero.enableFeeds", on, async () => {
                const c = ctxFor([feedsRow]);
                rank.onShowing(null, c);
                assert.strictEqual(c.menuElem.getAttribute("type"), "checkbox");
                assert.strictEqual(c.menuElem.id, "wv-fd-mi-rank");
                assert.strictEqual(wvT.lib().wvBoolAttrOn(c.menuElem, "checked"), on, "Rank by Relevance ticked = enableFeeds " + on);
                const s = ctxFor([feedsRow]);
                wv._wvFdMenus[1].onShowing(null, s);
                assert.strictEqual(s.en, on, "Relevance Features greyed while the feeds are not ranked");
            });
        }
        for (const [i, [key, pref]] of FEATURES.entries()) {
            const entry = wv._wvFdMenus[1].menus[i];
            for (const on of [true, false]) {
                await wvT.withPref("weavero." + pref, on, async () => {
                    // A submenu child gets the parent's context (menuManager.js: the submenu's popupshowing).
                    const c = ctxFor([feedsRow]);
                    entry.onShowing(null, c);
                    assert.isTrue(c.v, key + " shown");
                    assert.strictEqual(c.menuElem.id, "wv-fd-mi-" + key);
                    assert.strictEqual(c.menuElem.getAttribute("type"), "checkbox");
                    assert.strictEqual(wvT.lib().wvBoolAttrOn(c.menuElem, "checked"), on, key + " ticked = " + pref + " " + on);
                    entry.onCommand(null, c);
                    assert.strictEqual(Zotero.Prefs.get("weavero." + pref), !on, key + ": the click turned " + pref + " over");
                });
            }
        }
    });

    it("the Feeds tab's right-click carries the same switches, Relevance Features as a submenu", async function () {
        await wvT.withPref("weavero.feedsOwnPapers", false, async () => {
            const pop = doc.createXULElement("menupopup");
            try {
                wv._wvFdMenuFill(doc, pop);
                const rank = pop.querySelector(":scope > #wv-fd-mi-rank");
                assert.ok(rank, "Rank by Relevance at the menu's level");
                assert.strictEqual(rank.getAttribute("type"), "checkbox");
                assert.strictEqual(wvT.lib().wvBoolAttrOn(rank, "checked"), wv._wvFdOn());
                assert.strictEqual(rank.previousElementSibling && rank.previousElementSibling.localName, "menuseparator", "set apart from the tab's own entries");
                const menu = pop.querySelector(":scope > menu#wv-fd-mi-features");
                assert.ok(menu, "Relevance Features ▸");
                assert.strictEqual(wvT.lib().wvBoolAttrOn(menu, "disabled"), !wv._wvFdOn());
                const items = Array.from(menu.querySelectorAll(":scope > menupopup > menuitem"));
                assert.deepEqual(items.map((m) => m.id), FEATURES.map(([k]) => "wv-fd-mi-" + k));
                for (const m of items) assert.strictEqual(m.getAttribute("type"), "checkbox");
                assert.isFalse(wvT.lib().wvBoolAttrOn(items[2], "checked"), "Your Papers unticked with feedsOwnPapers off");
                assert.isTrue(wvT.lib().wvBoolAttrOn(items[1], "checked"), "Followed Researchers ticked (default)");
                for (const m of [rank, menu, ...items]) assert.ok(m.getAttribute("label"), m.id + " labelled");
            }
            finally { pop.remove(); }
        });
    });

    it("the ranking reads no follows, own names or alerts with their switch off; the stored lists stay", async function () {
        const dir = PathUtils.join(Zotero.DataDirectory.dir, "weavero", "feeds");
        const path = PathUtils.join(dir, "settings.json");
        let orig = null;
        try { orig = await IOUtils.readUTF8(path); } catch (e) { orig = null; }
        try {
            wv._wvFdSettings = null;
            await wv._wvFdSettingsSet({ myNames: ["Wvfmn, Ann"], followed: ["Wvfmf, Bea"], alerts: ["wvfm alert"], watched: [], citedPersons: [] });
            const all = await wv._wvFdRankState();
            assert.deepEqual(all.s.alerts, ["wvfm alert"]);
            await wvT.withPref("weavero.feedsFollowed", false, async () => {
                await wvT.withPref("weavero.feedsKeywords", false, async () => {
                    await wvT.withPref("weavero.feedsOwnPapers", false, async () => {
                        const st = await wv._wvFdRankState();
                        assert.deepEqual(st.follows, [], "no follows");
                        assert.deepEqual(st.s.followed, [], "no typed follows");
                        assert.deepEqual(st.s.alerts, [], "no alerts");
                        assert.deepEqual(st.mine, [], "no own names");
                    });
                });
            });
            const s = await wv._wvFdSettingsGet();
            assert.deepEqual(s.followed, ["Wvfmf, Bea"], "the stored follows untouched");
            assert.deepEqual(s.alerts, ["wvfm alert"], "the stored alerts untouched");
        }
        finally {
            try {
                if (orig == null) await IOUtils.remove(path, { ignoreAbsent: true });
                else await IOUtils.writeUTF8(path, orig);
            } catch (e) {}
            wv._wvFdSettings = null;
        }
    });

    it("Zotero's collection menu on the Feeds row shows the two entries, after Zotero's own", async function () {
        this.timeout(30000);
        // A saved feed is enough for the Feeds row (never fetched: its address does not resolve).
        const f =/** @type {any} */ (new Zotero.Feed());
        f.name = "Wvfdmenu";
        f.url = "https://wv-fdmenu.invalid/" + Zotero.Utilities.randomString() + "/f.xml";
        f.refreshInterval = 24 * 60; f.cleanupReadAfter = 60; f.cleanupUnreadAfter = 90;
        await f.saveTx();
        const ZP = win.ZoteroPane;
        const cv = ZP.collectionsView;
        const menu = doc.getElementById("zotero-collectionmenu");
        try {
            await wvT.waitFor(() => cv.getRowIndexByID("F1") !== false, 5000);
            await cv.selectByID("F1");
            const row = cv.getRow(cv.selection.focused);
            assert.isTrue(row && row.isFeeds(), "the Feeds row selected");
            await ZP.buildCollectionContextMenu();
            const shown = new Promise((r) => menu.addEventListener("popupshown", r, { once: true }));
            menu.openPopupAtScreen(200, 200, true);
            const ok = await Promise.race([shown.then(() => true), new Promise((r) => win.setTimeout(() => r(false), 3000))]);
            assert.isTrue(ok, "Zotero's collection menu opened");
            const rank = menu.querySelector("#wv-fd-mi-rank");
            const feats = menu.querySelector("#wv-fd-mi-features");
            assert.ok(rank && feats, "both entries in the popup");
            assert.isFalse(rank.hidden || feats.hidden, "both shown");
            assert.strictEqual(rank.getAttribute("type"), "checkbox");
            assert.strictEqual(wvT.lib().wvBoolAttrOn(rank, "checked"), wv._wvFdOn());
            // After MenuManager's group separator, never among Zotero's own entries (Zotero's builder
            // addresses them by index; its first child is "sync" on 10, "openInNewTab" on 11).
            const grp = menu.querySelector(":scope > .zotero-custom-menu-group-separator");
            assert.ok(grp, "MenuManager's group separator");
            assert.ok(grp.compareDocumentPosition(rank) & 4, "after Zotero's own entries");
            assert.ok(rank.compareDocumentPosition(feats) & 4, "Rank by Relevance first");
            assert.strictEqual(rank.getAttribute("label"), "Rank by Relevance");
            assert.strictEqual(feats.getAttribute("label"), "Relevance Features");
        }
        finally {
            try { menu.hidePopup(); } catch (e) {}
            await wvT.waitFor(() => menu.state === "closed", 3000);
            try { await cv.selectLibrary(Zotero.Libraries.userLibraryID); } catch (e) {}
            try { await f.eraseTx(); } catch (e) {}
        }
    });

    it("unregistered at teardown, registered again", function () {
        wv._wvFdUnregisterMenu();
        try {
            assert.notOk(wv._wvFdMenuID, "unregistered");
            assert.notOk(wv._wvFdMenus);
        }
        finally { wv._wvFdRegisterMenu(); }
        assert.ok(wv._wvFdMenuID, "registered again");
    });
});
