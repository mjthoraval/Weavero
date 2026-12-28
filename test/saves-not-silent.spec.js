/* global describe, it, before, beforeEach, afterEach, assert, Zotero, IOUtils, PathUtils, Services, wvT */

// A save of the user's data that is refused, and that nothing said (MJT 24 December 2026, "stop Weavero from silently
// ignoring errors when it saves the user's data"). Said once, in a notice that stays, until a write succeeds:
//  - windows.json, which windows and tabs are open (Zotero 9 / 10): they did not all come back at the next start;
//  - the tab groups and the pins, which are settings: Gecko refuses one at times until Zotero restarts;
//  - a shortcut of the outline, in Settings: it said "Saved." or "Removed.".
// What the user can do nothing about goes to Zotero's error log: a file of ours that cannot be removed, the copy kept
// before a tab group leaves its file. And what depends on it is not done: Zotero's columns file is not cleaned without
// its copy, the Researchers tab's record is not taken for written.
// The other stores: test/store-edits-not-lost.spec.js; a staged restore: test/backups.spec.js.
// With WV_TEST_OUT: pictures in <WV_TEST_OUT>/saves/<name>-<light|dark>-z<major>.png.

describe("Weavero — a save that is refused is not passed over in silence", function () {
    this.timeout(30000);
    /** @type {any} */ let wv;
    /** @type {any} */ let lib;
    let dir = "";
    /** @type {Array<() => unknown>} */ const undo = [];
    /** @type {string[]} */ let logged = [];
    const doc = () => wvT.win().document;
    const toast = (store) => doc().getElementById("wv-" + store + "-unsaved-toast");
    const put = (o, k, v) => {
        const had = Object.prototype.hasOwnProperty.call(o, k), prev = o[k];
        o[k] = v;
        undo.push(() => { if (had) o[k] = prev; else delete o[k]; });
    };
    /** `path` can be neither removed nor replaced: a folder with a file in it holds its name. */
    const inTheWay = async (path) => { await IOUtils.makeDirectory(path); await IOUtils.writeUTF8(PathUtils.join(path, "x"), "x"); };
    const clear = (path) => IOUtils.remove(path, { recursive: true, ignoreAbsent: true });
    /** Gecko refuses these settings, as it does a name cleared since Zotero started. */
    const refusePrefs = (re) => {
        const P = /** @type {any} */ (Zotero.Prefs), set = P.set;
        const box = { on: true };
        put(P, "set", function (k, ...a) { if (box.on && re.test(String(k))) throw new Error("NS_ERROR_UNEXPECTED (simulated)"); return set.call(P, k, ...a); });
        return box;
    };

    async function shot(w, el, name) {
        if (!Services.env.exists("WV_TEST_OUT")) return;
        const out = PathUtils.join(Services.env.get("WV_TEST_OUT"), "saves");
        await IOUtils.makeDirectory(out, { ignoreExisting: true, createAncestors: true });
        try {
            for (const dark of [0, 1]) {
                Services.prefs.setIntPref("ui.systemUsesDarkTheme", dark);
                await wvT.sleep(400);   // fixed-wait: the theme's repaint has no signal
                const r = el.getBoundingClientRect();
                const bmp = await wvT.picture(w, new w.DOMRect(Math.max(0, r.left - 12), Math.max(0, r.top - 12), r.width + 24, r.height + 24), 2);
                const c = w.document.createElementNS("http://www.w3.org/1999/xhtml", "canvas");
                c.width = bmp.width; c.height = bmp.height;
                c.getContext("2d").drawImage(bmp, 0, 0);
                const blob = await new Promise((ok) => c.toBlob(ok));
                await IOUtils.write(PathUtils.join(out, name + (dark ? "-dark" : "-light") + "-z" + parseInt(Zotero.version, 10) + ".png"), new Uint8Array(await blob.arrayBuffer()));
            }
        }
        finally { Services.prefs.clearUserPref("ui.systemUsesDarkTheme"); }
    }

    before(async () => {
        wv = wvT.plugin();
        lib = wvT.lib();
        if (!wv || !lib) wvT.absent("plugin");
        for (const m of ["_wvWindowStoreWrite", "_tabGroupsSet", "_tabGroupsGet", "_pinnedTabsAdd", "_pinnedTabsGet", "_wvPinNameSet", "_wvPinNamesGet", "_wvCleanupTreePrefsGarbage", "_wvPeopleTabsPersist", "_wvRcPersist"]) wvT.method(m);
    });

    beforeEach(async () => {
        dir = PathUtils.join(PathUtils.tempDir, "wv-test-saves-" + Date.now());
        await IOUtils.makeDirectory(dir);
        for (const s of ["windows", "groups", "pins", "closed"]) { const t = toast(s); if (t) t.click(); }
        put(wv, "_wvUnsavedTold", null);
        logged = [];
        const Z = /** @type {any} */ (Zotero), log = Z.logError;
        put(Z, "logError", function (e) { logged.push(String(e)); if (!/simulated|wv-test-saves|treePrefs|people-tabs/i.test(String(e))) log.call(Z, e); });
    });

    afterEach(async () => {
        while (undo.length) /** @type {() => unknown} */ (undo.pop())();
        for (const s of ["windows", "groups", "pins", "closed"]) { const t = toast(s); if (t) t.click(); }
        await clear(dir);
    });

    it("the open windows: said once, not while Zotero quits; the write that lands closes the notice", async () => {
        const path = PathUtils.join(dir, "windows.json"), store = { version: 4, windows: [] };
        put(wv, "_wvWindowStorePath", () => path);
        put(wv, "_wvWindowStoreUnread", false);
        put(wv, "_wvWindowStoreReading", 0);
        const write = async () => { await wv._wvWindowStoreWrite(store); };
        await inTheWay(path);
        put(wv, "_wvQuitting", true);
        await write();
        assert.isNull(toast("windows"), "nobody is left to read it");
        wv._wvQuitting = false;
        await write();
        const t = toast("windows");
        assert.ok(t, "said");
        assert.include(t.textContent, "could not save which windows and tabs are open");
        await shot(wvT.win(), t, "windows");
        t.click();
        await write();
        assert.isNull(toast("windows"), "once");
        await clear(path);
        await write();
        assert.deepEqual(JSON.parse(await IOUtils.readUTF8(path)), store);
        await clear(path); await inTheWay(path);
        await write();
        assert.ok(toast("windows"), "a failure after that is said");
        await clear(path);
        await write();
        assert.isNull(toast("windows"), "written: the notice is gone");
    });

    it("the tab groups: a change Zotero does not take is said, and the groups stay what they were", async () => {
        const was = wv._tabGroupsGet();
        undo.push(() => wv._tabGroupsSet(was));
        const box = refusePrefs(/^weavero\.tabGroups$/);
        undo.push(() => { box.on = false; });
        wv._tabGroupCreate("WV-TEST-REFUSED", "blue");
        const t = toast("groups");
        assert.ok(t, "said");
        assert.include(t.textContent, "did not accept this change");
        assert.include(t.textContent, "Tab groups");
        assert.deepEqual(wv._tabGroupsGet(), was);
        assert.ok(logged.some((x) => x.includes("simulated")), "and in the error log, with its reason");
        await shot(wvT.win(), t, "groups");
        box.on = false;
        wv._tabGroupCreate("WV-TEST-TAKEN", "blue");
        assert.isNull(toast("groups"), "taken again: the notice is gone");
        assert.isTrue(wv._tabGroupsGet().some((g) => g.name === "WV-TEST-TAKEN"));
    });

    // The file itself: test/recently-closed.spec.js, test/store-edits-not-lost.spec.js.
    it("Recently Closed, its file from a newer Weavero: said with the list's name", async () => {
        put(wv, "_wvRcReadOnly", "weavero-unsaved-newer");
        await wv._wvRcPersist();
        const t = toast("closed");
        assert.ok(t, "said");
        assert.include(t.textContent, "Recently Closed");
        assert.include(t.textContent, "saved by a newer version of Weavero");
        await shot(wvT.win(), t, "closed-newer");
        t.click();
    });

    it("the pins and the pins that show their name: the same", async () => {
        const box = refusePrefs(/^weavero\.pinnedTab/);
        undo.push(() => { box.on = false; });
        const L = Zotero.Libraries.userLibraryID, has = (list) => list.some((e) => e.itemKey === "WVTEST00");
        undo.push(() => { box.on = false; wv._pinnedTabsRemove(L, "WVTEST00"); wv._wvPinNameSet(L, "WVTEST00", false); });
        for (const add of [() => wv._pinnedTabsAdd(L, "WVTEST00"), () => wv._wvPinNameSet(L, "WVTEST00", true)]) {
            box.on = true;
            add();
            assert.isFalse(has(wv._pinnedTabsGet()) && has(wv._wvPinNamesGet()));
            const t = toast("pins");
            assert.ok(t, "said");
            assert.include(t.textContent, "Pinned tabs");
            if (add.toString().includes("_pinnedTabsAdd")) await shot(wvT.win(), t, "pins");
            box.on = false;
            add();
            assert.isNull(toast("pins"), "taken: the notice is gone");
        }
        assert.isTrue(has(wv._pinnedTabsGet()) && has(wv._wvPinNamesGet()));
    });

    // The two are settings of their own with one notice: the pins refused, a pin's name saved after it closed the notice,
    // and the pins were gone at the next start with nothing said any more (review of dev.341, 2026-12-26).
    it("the pins refused, a pin's name saved: the notice stays until the pins are saved, and the other way round", async () => {
        const L = Zotero.Libraries.userLibraryID;
        const pin = () => wv._pinnedTabsAdd(L, "WVTEST00"), name = () => wv._wvPinNameSet(L, "WVTEST00", true);
        for (const [re, refused, other] of /** @type {Array<[RegExp, () => void, () => void]>} */ ([[/^weavero\.pinnedTabs$/, pin, name], [/^weavero\.pinnedTabNames$/, name, pin]])) {
            const box = refusePrefs(re);
            undo.push(() => { box.on = false; wv._pinnedTabsRemove(L, "WVTEST00"); wv._wvPinNameSet(L, "WVTEST00", false); });
            refused();
            assert.ok(toast("pins"), "said");
            other();
            assert.ok(toast("pins"), "still not saved: " + re);
            box.on = false;
            refused();
            assert.isNull(toast("pins"), "saved: the notice is gone");
            wv._pinnedTabsRemove(L, "WVTEST00"); wv._wvPinNameSet(L, "WVTEST00", false);
        }
    });

    it("Zotero's columns file is not cleaned when its copy cannot be made", async () => {
        const Z = /** @type {any} */ (Zotero), path = PathUtils.join(dir, "treePrefs.json");
        put(Z, "Profile", new Proxy(Z.Profile, { get: (o, k) => (k === "dir" ? dir : o[k]) }));
        const text = JSON.stringify({ "item-tree-main-default": { title: { width: 1 } }, "null::wv1": { title: { width: 2 } } });
        await IOUtils.writeUTF8(path, text);
        await inTheWay(path + ".bak");
        put(wv, "_wvTreePrefsCleaned", false);
        await wv._wvCleanupTreePrefsGarbage();
        assert.strictEqual(await IOUtils.readUTF8(path), text, "as it was");
        await clear(path + ".bak");
        wv._wvTreePrefsCleaned = false;
        await wv._wvCleanupTreePrefsGarbage();
        assert.strictEqual(await IOUtils.readUTF8(path + ".bak"), text, "copied");
        assert.deepEqual(Object.keys(JSON.parse(await IOUtils.readUTF8(path))), ["item-tree-main-default"], "then cleaned");
    });

    it("the Researchers tab's record: one that was not written is written at the next tab event", async () => {
        const path = PathUtils.join(dir, "people-tabs.json");
        put(wv, "_wvPeopleTabsPath", () => path);
        put(wv, "_wvPpTabsRead", true);
        put(wv, "_wvPpTabsLast", null);
        const save = async () => { wv._wvPeopleTabsPersist(true); await lib.wvStoreChain(path); await wvT.sleep(0); };   // fixed-wait: one turn, for what follows the write
        await inTheWay(path);
        await save();
        await clear(path);
        await save();
        assert.isTrue(await IOUtils.exists(path), "written, though nothing changed since");
    });

    it("a file of ours that cannot be removed: tried again, then in the error log", async () => {
        const path = PathUtils.join(dir, "held.json");
        await inTheWay(path);
        const wait = lib.wvStoreRemove(path);
        await wvT.sleep(150);   // fixed-wait: past the first try, before the last
        await clear(path);
        await IOUtils.writeUTF8(path, "{}");
        await wait;
        assert.isFalse(await IOUtils.exists(path), "held for a moment only: removed");
        assert.deepEqual(logged, []);
        await inTheWay(path);
        await lib.wvStoreRemove(path);
        assert.isTrue(await IOUtils.exists(path), "fixture: still there");
        assert.lengthOf(logged, 1, "logged");
    });

    it("the copy kept before a tab group leaves its file: refused, it is in the error log and the write goes on", async () => {
        const path = PathUtils.join(dir, "groups.json");
        await lib.wvStoreWrite(path, { n: 1 });
        // A copy onto a folder goes into it: the name is taken there too.
        await IOUtils.makeDirectory(path + ".bak");
        await inTheWay(PathUtils.join(path + ".bak", "groups.json"));
        await lib.wvStoreWrite(path, { n: 2 }, { rotateBak: () => true });
        assert.lengthOf(logged, 1);
        assert.strictEqual(JSON.parse(await IOUtils.readUTF8(path)).n, 2);
    });

    it("Settings, a shortcut of the outline: Remove says when it is not removed", async () => {
        const key = "weavero.outlineKey.pin", had = Zotero.Prefs.get(key);
        const spec = JSON.stringify({ code: "KeyT", label: "T", ctrl: false, alt: false, shift: false, meta: false });
        Zotero.Prefs.set(key, spec);
        const pw = /** @type {any} */ (Zotero.Utilities.Internal.openPreferences("general"));
        /** @type {{ on: boolean } | null} */ let box = null;
        try {
            const paneID = () => [...pw.Zotero_Preferences.panes.keys()].find((k) => /weavero@mjthoraval/.test(k));
            assert.ok(await wvT.waitFor(() => pw.Zotero_Preferences && !!paneID(), 10000, 50), "Weavero's pane registered");
            await pw.Zotero_Preferences.navigateToPane(paneID());
            const row = await wvT.waitFor(() => pw.document.querySelector('.wv-okey-row[data-wv-okey="pin"]'), 15000, 50);
            const clearBtn = row.querySelector(".wv-okey-clear"), msg = row.querySelector(".wv-okey-msg");
            assert.ok(await wvT.waitFor(() => !clearBtn.disabled && row.querySelector(".wv-okey-input").value === "T", 15000, 50), "shown");
            box = refusePrefs(/^weavero\.outlineKey\./);
            clearBtn.click();
            assert.include(msg.textContent, "did not accept this change");
            assert.strictEqual(row.querySelector(".wv-okey-input").value, "T", "still there");
            // For the picture: the row has no box of its own, and its section may be folded.
            const block = row.closest(".wv-block");
            row.closest(".main-section").classList.add("wv-searching");
            block.scrollIntoView({ block: "center" });
            await shot(pw, block, "shortcut");
            box.on = false;
            clearBtn.click();
            assert.strictEqual(msg.textContent, "Removed.");
        }
        finally {
            if (box) box.on = false;
            try { pw.close(); } catch (e) {}
            await wvT.waitFor(() => !Services.wm.getEnumerator("zotero:pref").hasMoreElements(), 8000, 50);
            Zotero.Prefs.set(key, typeof had === "string" ? had : "");
        }
    });
});
