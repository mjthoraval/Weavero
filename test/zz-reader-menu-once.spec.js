/* global describe, it, before, after, assert, Zotero, Components, ChromeUtils, wvT */

// The reader's annotation menu had Weavero's entries twice (GitHub issue 106, 2026-12-31). One menu is one `customEvent` of
// the PDF's page, sent by Zotero to every handler registered for it: twice is two handlers, or two listeners on the page.
// Counted here after everything that starts, stops or moves: the handlers of Weavero's in Zotero.Reader, the page's
// listeners, and the entries drawn in the menu. Named zz-: Weavero is started again.
describe("Weavero — its entries once in the reader's annotation menu", function () {
    this.timeout(240000);
    const Z = /** @type {any} */ (Zotero), ID = "weavero@mjthoraval";
    const els = Components.classes["@mozilla.org/eventlistenerservice;1"].getService(Components.interfaces.nsIEventListenerService);
    let addon, main, pdf, ann, label, faked = false;

    const reader = () => Z.Reader._readers.find((r) => { try { return r.itemID === pdf.id && !r._isUninitialized; } catch (e) { return false; } }) || null;
    /** Weavero's handlers in Zotero.Reader, by event. */
    function handlers() {
        const out = {};
        for (const l of Z.Reader._registeredListeners) if (l.pluginID === ID) out[l.type] = (out[l.type] || 0) + 1;
        return out;
    }
    const twice = () => Object.entries(handlers()).filter(([, n]) => n !== 1).map(([t, n]) => t + " x " + n);

    async function open() {
        await Z.Reader.open(pdf.id);
        const up = await wvT.waitFor(() => { const x = reader(); return x && x._internalReader && x._iframeWindow ? x : null; }, 30000);
        assert.isOk(up, "fixture: the PDF open");
        up._internalReader.setSidebarView("annotations");
        up._internalReader.toggleSidebar(true);
        const r = await wvT.waitFor(() => { const x = reader(); return x && x._internalReader && x._iframeWindow && x._iframeWindow.document.querySelector(".annotation .more") ? x : null; }, 30000);
        assert.isOk(r, "fixture: its annotation in the sidebar");
        return r;
    }
    async function close() {
        const ids = main.Zotero_Tabs._tabs.filter((t) => t.data && t.data.itemID === pdf.id).map((t) => t.id);
        if (ids.length) main.Zotero_Tabs.close(ids);
        await wvT.waitFor(() => !reader() || null, 5000);
    }
    /** The menu of the annotation's "more" button, drawn by the page itself: how many times Weavero's entry stands in it. */
    async function entries(r) {
        const w = r._iframeWindow, rows = () => [...w.document.querySelectorAll(".context-menu button.row")];
        w.document.querySelector(".annotation .more").dispatchEvent(new w.MouseEvent("click", { bubbles: true, cancelable: true, view: w }));
        assert.isOk(await wvT.waitFor(() => rows().length || null, 5000), "fixture: the annotation's menu");
        const n = rows().filter((b) => b.textContent.trim() === label).length;
        r._internalReader.closeContextMenu();
        assert.isOk(await wvT.waitFor(() => !rows().length || null, 5000), "fixture: the menu closed again");
        return n;
    }
    const pageListeners = (r) => els.getListenerInfoFor(r._iframeWindow).filter((l) => l.type === "customEvent").length;

    async function ready(what) {
        assert.isOk(await wvT.waitFor(() => (Z._weaveroReady === true && wvT.plugin()) || null, 60000), what);
        await wvT.sleep(1000);   // fixed-wait: a second registration, were there one, would come after the first
    }

    before(async function () {
        if (!wvT.plugin()) wvT.absent("plugin");
        const { AddonManager } = ChromeUtils.importESModule("resource://gre/modules/AddonManager.sys.mjs");
        addon = await AddonManager.getAddonByID(ID);
        if (!addon) wvT.absent("the Weavero add-on in AddonManager");
        main = Zotero.getMainWindow();
        pdf = await wvT.createTestPDFItem("wv-menu-once");
        ann = await Z.Annotations.saveFromJSON(pdf, {
            key: Z.DataObjectUtilities.generateKey(), type: "highlight", text: "WV-TEST", comment: "", color: "#ffd400", pageLabel: "1",
            sortIndex: "00000|000000|00000", position: { pageIndex: 0, rects: [[20, 100, 120, 112]] }, tags: [],
        });
        label = wvT.lib().wvStr("weavero-menu-reader-ann-add-related", { count: 1 });
    });
    after(async function () {
        // The real version noted again by Zotero, then off and on in its own way: whatever a red left behind goes.
        if (faked) { Z._weaveroReady = false; await Z.Plugins._addonObserver.onInstalled(addon); }
        await ready("Weavero, its own version");
        await addon.disable();
        await wvT.waitFor(() => !Z.Weavero || null, 15000);
        await addon.enable();
        await ready("Weavero is on again");
        await close();
        wvT.purgeDeadReaders();
        await wvT.erase(ann, pdf);
    });

    it("as Zotero started it", async function () {
        const r = await open();
        assert.deepEqual([twice(), pageListeners(r), await entries(r)], [[], 1, 1], "handlers not once, the page's listeners, the entries");
    });

    it("a PDF moved to a window of its own and back, without loading it again", async function () {
        // Zotero 11 has windows of its own: nothing is moved this way there.
        if (wvT.nativeWindows()) {
            const r = await open();
            assert.isFalse(await wvT.plugin()._wvSwapTearOffToWindow(main, r, pdf.id));
            assert.deepEqual([pageListeners(r), await entries(r)], [1, 1]);
            return;
        }
        const found = [];
        for (let i = 0; i < 4; i++) {
            const r = await open(), p = wvT.plugin(), id = r.tabID;
            const w = await p._wvSwapTearOffToWindow(main, r, pdf.id);
            assert.isOk(w, "fixture: moved out");
            await wvT.sleep(i * 700);   // fixed-wait: back at once, and later and later in the donor's own opening
            const out = [pageListeners(r), await entries(r)];
            p._wvWTMoveTabToMain(w, w._wvWT.tabs[0].id, main);
            assert.isOk(await wvT.waitFor(() => (r._window === main && w.closed && reader() === r) || null, 20000), "fixture: moved back, " + id);
            await wvT.sleep(2500);   // fixed-wait: the donor's opening, were it to go on, ends within it
            found.push(out.concat(pageListeners(r), await entries(r)));
            await close();
        }
        assert.deepEqual(found, [[1, 1, 1, 1], [1, 1, 1, 1], [1, 1, 1, 1], [1, 1, 1, 1]], "each time: listeners and entries moved out, then moved back");
    });

    it("Weavero loaded again, and turned off and on", async function () {
        const found = [];
        await open();
        for (const act of [() => addon.reload(), async () => { await addon.disable(); await wvT.waitFor(() => !Z.Weavero || null, 15000); await addon.enable(); }]) {
            Z._weaveroReady = false;
            await act();
            await ready("Weavero is back");
            const r = await open();
            found.push([twice(), pageListeners(r), await entries(r)]);
        }
        assert.deepEqual(found, [[[], 1, 1], [[], 1, 1]]);
    });

    // On Zotero 10, an update that lands while Zotero is still starting its plugins: Zotero does not know yet that Weavero
    // is there (it notes each version as it reaches it, plugins.js init), so it stops nothing (onInstalling), starts the new
    // version (onInstalled), and then the one of its list. bootstrap.js stops the first itself, and Zotero's own clean-up at
    // a plugin's shutdown never runs. Zotero 11 leaves out a plugin already started; here the second start is asked for, so
    // the case holds on both.
    it("another version started by Zotero that had not stopped the one running", async function () {
        const other = new Proxy(addon, { get(t, k) { if (k === "version") return "0.0.1-wvtest"; const v = t[k]; return typeof v === "function" ? v.bind(t) : v; } });
        const before = wvT.plugin();
        Z._weaveroReady = false;
        faked = true;
        await Z.Plugins._addonObserver.onInstalled(other);
        await ready("the other version is on");
        assert.notStrictEqual(wvT.plugin(), before, "fixture: another instance");
        assert.isTrue(before._wvDestroyed, "fixture: the first one was stopped");
        const r = await open();
        assert.deepEqual([twice(), pageListeners(r), await entries(r)], [[], 1, 1], "handlers not once, the page's listeners, the entries");
    });
});
