/* global describe, it, before, after, assert, Zotero, Services, wvT */

// Zotero's ItemTreeColumnManager warnings "The 'defaultIn' property is
// deprecated. Use 'enabledTreeIDs' instead." and the same for 'disableIn'
// (z11rel140, 2026-12-22: MJT's error console showed 6 of each at start-up on
// 11.0-beta.15). They are not caused by Weavero's `defaultIn`: Zotero's
// pluginAPIBase.mjs (_validateObject) loops over the API's own option
// definitions and runs each checkHook with the plugin's value, undefined
// included, and itemTreeManager.js's two hooks log without looking at it. So
// every registerColumn call, by any plugin, logs both lines (read on the 10.0,
// 11.0 and main branches, 2026-12-22: the same code in each). And
// `enabledTreeIDs` is no replacement: it picks the item TREE ("main", the main
// pane, which also shows the feeds), while `defaultIn` picks the VIEW TYPES
// where a column shows by default (itemTree.jsx _getColumns). Weavero keeps
// `defaultIn` for its two feed columns.
//
// (a) the guard: the Relevance and In Library columns stay in the main tree,
//     offered in a feed view and shown there by default, off elsewhere.
// (b) the canary: a bare registration (no defaultIn, no disableIn) still gets
//     both warnings. Retire when: Zotero's hooks test their value (this test
//     then fails, saying so): drop (b), and close the register's entry.

describe("Weavero — item-tree columns: feed columns kept, Zotero's defaultIn/disableIn warnings", function () {
    this.timeout(120000);
    let wv, win, feed = null;
    const DEFAULT_IN = "The 'defaultIn' property is deprecated";
    const DISABLE_IN = "The 'disableIn' property is deprecated";

    const iv = () => win.ZoteroPane.itemsView;
    /** Zotero's ItemTreeManager, with the calls zotero-types does not declare (getCustomColumns). */
    const itm = () => /** @type {any} */ (Zotero.ItemTreeManager);
    async function showRow(id) {
        const cv = win.ZoteroPane.collectionsView;
        await cv.selectByID(id);
        assert.ok(await wvT.waitFor(() => cv.selectedTreeRow && cv.selectedTreeRow.id === id, 15000, 50), "collection-tree row " + id + " selected");
        await iv().waitForLoad();
        await wvT.waitFor(() => iv().collectionTreeRows && iv().collectionTreeRows[0] && iv().collectionTreeRows[0].id === id, 10000, 50);
    }
    /** A line in the run's log, as the helpers write theirs (000-helpers.spec.js sayLoad). */
    const say = (line) => {
        try { Zotero.debug(line); } catch (e) {}
        try { if (typeof globalThis.debug === "function") globalThis.debug(line); } catch (e) {}
    };
    /** The console's messages that carry `text`, as a count. */
    const consoleCount = (text) => Services.console.getMessageArray().filter(m => String(m.message || "").includes(text)).length;

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        win = Zotero.getMainWindow();
        if (!Zotero.ItemTreeManager || typeof Zotero.ItemTreeManager.registerColumn !== "function") wvT.absent("Zotero.ItemTreeManager");
    });

    after(async function () {
        try { await showRow("L" + Zotero.Libraries.userLibraryID); } catch (e) {}
        try { if (feed) await feed.eraseTx(); } catch (e) {}
    });

    it("(a) the Relevance and In Library columns: main tree, offered and shown by default in a feed view, off in My Library", async function () {
        assert.ok(wv._wvFdColKey, "the Relevance column registered");
        assert.ok(wv._wvFdLibColKey, "the In Library column registered");
        const mine = itm().getCustomColumns().filter(c => c.pluginID === "weavero@mjthoraval");
        // How many columns Weavero registered, so the start-up's warnings can be counted against them
        // (two lines each, whoever registers). The console keeps only its latest messages: a diagnostic.
        say("[wv-test] column registrations by Weavero: " + mine.length + " (" + mine.map(c => c.dataKey).join(", ") + "); console now holds "
            + consoleCount(DEFAULT_IN) + " defaultIn and " + consoleCount(DISABLE_IN) + " disableIn warnings; Zotero " + Zotero.version);
        for (const key of [wv._wvFdColKey, wv._wvFdLibColKey]) {
            const opt = mine.find(c => c.dataKey === key);
            assert.ok(opt, key + " is one of Weavero's registered columns");
            assert.deepEqual(opt.enabledTreeIDs, ["main"], key + ": the main tree only (Zotero's default)");
            assert.sameMembers(opt.defaultIn || [], ["feed", "feeds"], key + ": shown by default in the feed views");
            assert.ok(itm().getCustomColumns("main").some(c => c.dataKey === key), key + " offered to the main tree");
        }
        assert.strictEqual(iv().props.id, "main", "the main pane's items tree is the tree id 'main'");

        feed = /** @type {any} */ (new Zotero.Feed());
        feed.name = "WV-TEST column-warn feed";
        feed.description = "";
        feed.url = "https://wv-colwarn-test.invalid/" + Zotero.Utilities.randomString() + ".xml";
        feed.refreshInterval = 24 * 60;
        feed.cleanupReadAfter = 60;
        feed.cleanupUnreadAfter = 90;
        await feed.saveTx();
        await showRow("L" + feed.libraryID);
        const v = iv();
        for (const key of [wv._wvFdColKey, wv._wvFdLibColKey]) {
            const col = v._getColumns().find(c => c.dataKey === key);
            assert.ok(col, key + " is a column of the feed view");
            assert.notOk(col.disabled, key + " is not disabled in the feed view");
            // Without a stored choice, Zotero shows a column whose defaultIn matches the view (itemTree.jsx _getColumns).
            assert.isTrue(v._matchesViewType(col.defaultIn || []), key + ": its defaultIn matches the feed view, so it shows by default");
        }

        await showRow("L" + Zotero.Libraries.userLibraryID);
        for (const key of [wv._wvFdColKey, wv._wvFdLibColKey]) {
            const col = iv()._getColumns().find(c => c.dataKey === key);
            if (col && iv()._matchesViewType) assert.isTrue(!!col.disabled, key + " is off in My Library");
        }
    });

    it("(b) canary: a bare column registration still logs Zotero's defaultIn AND disableIn warnings (Zotero's hooks ignore their value)", async function () {
        const seen = [];
        const listener = { observe(m) { const s = String((m && m.message) || ""); if (s.includes("ItemTreeColumnManager")) seen.push(s); } };
        Services.console.registerListener(listener);
        let key = /** @type {any} */ (false);
        try {
            key = itm().registerColumn({
                dataKey: "wvcanary",
                label: "WV canary",
                pluginID: "wv-column-canary@test.invalid",
                dataProvider: () => "",
            });
            assert.ok(key, "the bare column registered");
            await wvT.waitFor(() => seen.some(s => s.includes(DEFAULT_IN)) && seen.some(s => s.includes(DISABLE_IN)), 3000, 50);
        }
        finally {
            Services.console.unregisterListener(listener);
            if (key) itm().unregisterColumn(key);
        }
        const d = seen.filter(s => s.includes(DEFAULT_IN)).length;
        const x = seen.filter(s => s.includes(DISABLE_IN)).length;
        say("[wv-test] a bare registration logged " + d + " defaultIn and " + x + " disableIn warnings; Zotero " + Zotero.version);
        assert.isTrue(d >= 1 && x >= 1,
            "Zotero no longer warns on a registration without defaultIn/disableIn (" + d + ", " + x + "): its hooks were fixed. "
            + "Retire this canary and close the register's entry (and say so in the next Zotero version report).");
    });
});
