/* global describe, it, before, after, assert, Zotero, ChromeUtils, PathUtils, IOUtils, wvT */

// lib/store.ts: a file's writes run one after another, across Weavero's instances. A disable dropped the table of the
// pending ones (index.ts _wvReleaseGlobalState): enabled again, Weavero wrote at once, and the earlier write, still
// waiting, landed after it -- the file went back to the older state. The table now goes with its last write (2026-12-24).

describe("Weavero -- disabled and enabled while a file is being written", function () {
    this.timeout(120000);
    const G = /** @type {any} */ (Zotero);
    const path = PathUtils.join(Zotero.DataDirectory.dir, "weavero", "wvt-reenable.json");
    let addon, release = () => {}, timer;

    before(async function () {
        const { AddonManager } = ChromeUtils.importESModule("resource://gre/modules/AddonManager.sys.mjs");
        addon = await AddonManager.getAddonByID("weavero@mjthoraval");
        if (!addon) wvT.absent("the Weavero add-on in AddonManager");
        if (!wvT.lib()) wvT.absent("Weavero's lib");
    });
    after(async function () {
        clearTimeout(timer);
        release();
        if (addon.userDisabled) await addon.enable();
        await wvT.waitFor(() => (G._weaveroReady === true && !G._wvStoreChains) || null, 30000);
        await IOUtils.remove(path, { ignoreAbsent: true });
    });

    it("the earlier write lands first, the last one stays; then nothing is left on the Zotero global", async function () {
        // An earlier write of the file that lasts, as a refused one does between its attempts.
        const t = G._wvStoreChains || (G._wvStoreChains = Object.create(null));
        t[path] = new Promise((r) => { release = () => r(undefined); });
        const older = wvT.lib().wvStoreWrite(path, { v: "older" });
        G._weaveroReady = false;
        await addon.disable();
        await addon.enable();
        // Weavero's start may wait for the writes pending: let go after 10 s at the latest.
        timer = setTimeout(release, 10000);
        assert.isOk(await wvT.waitFor(() => (G._weaveroReady === true && wvT.lib()) || null, 60000), "Weavero again");
        const newer = wvT.lib().wvStoreWrite(path, { v: "newer" });
        await Zotero.Promise.delay(500);   // fixed-wait: time for the new write to land first, were it not behind the earlier one
        release();
        await Promise.all([older, newer]);
        assert.strictEqual(JSON.parse(await IOUtils.readUTF8(path)).v, "newer");
        assert.isOk(await wvT.waitFor(() => !G._wvStoreChains || null, 15000), "the table is gone with its last write");
    });

    // lib/store.ts, "ANOTHER HAND ON THE FILE": what the instance before wrote is no other program's change.
    for (const how of ["reload", "disable, then enable"]) it("a save under way when Weavero is replaced (" + how + "): the next instance's saves copy nothing aside", async function () {
        const STORES = [
            ["_bmInit", (/** @type {any} */ p) => p._bmPersistSilent()],
            ["_wvOutlineInit", (/** @type {any} */ p) => p._wvOutlinePersistSilent()],
            ["_wvTabSessionInit", (/** @type {any} */ p) => p._wvTabSessionPersist(true)],
            ["_wvSavedWindowsInit", (/** @type {any} */ p) => p._wvSavedWindowsPersist(true)],
        ];
        const copies = async () => (await IOUtils.getChildren(PathUtils.parent(path))).filter((p) => /\.replaced-\d+$/.test(p)).sort();
        const old = G.Weavero.plugin;
        for (const [load] of STORES) await old[/** @type {string} */ (load)]();
        for (const [, save] of STORES) await /** @type {any} */ (save)(old);
        const had = await copies();
        // The last save of the instance before: in what the next one reads, not only written.
        old._wvOutlineRoot.settings = Object.assign(old._wvOutlineRoot.settings || {}, { "1:WVTREENA": { textSize: how } });
        const last = STORES.map(([, save]) => /** @type {any} */ (save)(old));
        G._weaveroReady = false;
        if (how === "reload") await addon.reload();
        else { await addon.disable(); await addon.enable(); }
        assert.isOk(await wvT.waitFor(() => (G._weaveroReady === true && G.Weavero && G.Weavero.plugin && G.Weavero.plugin !== old) || null, 60000), "Weavero again, another instance");
        const now = G.Weavero.plugin;
        for (const [load] of STORES) await now[/** @type {string} */ (load)]();
        assert.strictEqual(((now._wvOutlineRoot.settings || {})["1:WVTREENA"] || {}).textSize, how, "the last save is not lost");
        delete now._wvOutlineRoot.settings["1:WVTREENA"];
        for (let i = 0; i < 2; i++) for (const [, save] of STORES) await /** @type {any} */ (save)(now);
        await Promise.all(last);
        assert.deepEqual(await copies(), had);
    });
});
