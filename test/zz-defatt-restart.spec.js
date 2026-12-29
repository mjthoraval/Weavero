/* global describe, it, before, after, assert, Zotero, ChromeUtils, wvT */

// A default attachment or note chosen BEFORE a restart, then moved to another paper: its mark goes, as for one chosen in
// the same session (rolling review of 2026-12-27, 12271924-1 I1). At Zotero's start the items of a library that is
// not open are registered, not loaded, and Items.get throws for them (dataObjects.js get). Here a real reload of the plugin, with the papers of this file
// playing the ones not loaded yet; the guard's memory, kept on the Zotero object, goes as it does when Zotero closes.
// RUNS LATE (zz-): a reload re-initializes the plugin for every spec after.
describe("Weavero — a default chosen before a restart and moved to another paper loses its mark", function () {
    this.timeout(180000);
    const Z = /** @type {any} */ (Zotero), I = /** @type {any} */ (Zotero.Items);
    const made = [];
    /** @type {any} */ let addon = null;
    const wv = () => /** @type {any} */ (wvT.plugin());
    const marked = (it) => wv()._wvIsDefaultChild(I.get(it.id));
    const paper = async (title) => {
        const p = await wvT.createItem("journalArticle", { title: "wv restart " + title });
        const n = /** @type {any} */ (new Zotero.Item("note"));
        n.libraryID = p.libraryID; n.parentID = p.id; n.setNote("wv restart note of " + title);
        await n.saveTx();
        made.push(n, p);
        return { p, n };
    };
    /** Starts the plugin again while the items `cold` are not loaded; they are when it resolves. */
    const restart = async (cold) => {
        const had = Object.prototype.hasOwnProperty.call(I, "get"), get = I.get, ids = new Set(cold.map((x) => x.id));
        I.get = function (which) {
            // Not to Zotero's own code: its views have these papers on screen here; at a real start they load them first.
            const from = String(new Error().stack).split("\n")[1] || "";
            if (!from.includes("://zotero/")) for (const id of [].concat(which)) if (ids.has(Number(id))) throw new Z.Exception.UnloadedDataException("Item " + id + " not yet loaded");
            return get.apply(this, arguments);
        };
        try {
            Z._weaveroReady = false;
            await addon.disable();
            delete Z._wvDefattParentCache;
            await addon.enable();
            assert.isOk(await wvT.waitFor(() => Z._weaveroReady === true, 60000, 100), "the plugin is back");
            await wvT.waitFor(() => cold.every((x) => !x.isNote() || Z._wvDefattParentCache?.has(x.id)), 3000, 100);
        }
        finally { if (had) I.get = get; else delete I.get; }
    };

    before(async function () {
        if (!wv()) wvT.absent("plugin");
        const { AddonManager } = ChromeUtils.importESModule("resource://gre/modules/AddonManager.sys.mjs");
        addon = await AddonManager.getAddonByID("weavero@mjthoraval");
        if (!addon) wvT.absent("the Weavero add-on in AddonManager");
    });
    after(async () => { await wvT.erase(...made); });

    it("moved by hand, and moved by a merge of its paper: no mark left, the other paper's own default stays", async () => {
        const from = await paper("from"), to = await paper("to"), twin = await paper("twin"), master = await paper("master");
        for (const x of [from, twin, master]) assert.isTrue(await wv()._wvSetDefaultChild(x.n), "fixture: a default chosen");
        await restart([from, to, twin, master].flatMap((x) => [x.p, x.n]));
        assert.deepEqual([from, twin, master].map((x) => marked(x.n)), [true, true, true], "the restart alone changes nothing");

        from.n.parentID = to.p.id;
        await from.n.saveTx();
        assert.isOk(await wvT.waitFor(() => !marked(from.n), 6000, 100), "moved by hand: the mark goes");

        await Zotero.Items.merge(master.p, [twin.p]);
        assert.equal(I.get(twin.n.id).parentItemID, master.p.id, "fixture: the note moved with the merge");
        assert.isOk(await wvT.waitFor(() => !marked(twin.n), 6000, 100), "moved by a merge: the mark goes");
        assert.isTrue(marked(master.n), "the default of the paper kept stays");
    });
});
