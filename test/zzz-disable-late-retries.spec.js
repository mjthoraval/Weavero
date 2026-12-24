/* global describe, it, before, after, assert, Zotero, Services, ChromeUtils, Components, wvT */
// A reader still loading when Weavero is disabled gets nothing of Weavero's afterwards.
//
// The reader's wiring waits for its view with a retry chain on the sandbox clock (lib/timers.ts
// wvTimeout), which destroy() does not cancel. A chain still waiting at the disable went on, found
// the view ready and wired it AFTER the teardown had given the reader its own functions back: a full
// run on Zotero 11 (dev.210, 2026-12-23) ended with "reader1._primaryView._onSetOverlayPopup is
// Weavero's function" in zzz-disable-leftovers.spec.js, once, by the luck of the timing. Here the
// timing is certain: a real reader stands behind an object that says "still loading" until the
// disable is done. The other waits of the reader with the same gap are held to the same: the URL
// tips, the outline's click, the heading's mark, the pin, the flash of a hidden annotation.
// RUNS LATE (zzz-): it disables and re-enables the plugin.
describe("Weavero — a reader still loading at a disable gets nothing of Weavero's afterwards", function () {
    this.timeout(180000);
    const Cu = Components.utils;
    const els = Components.classes["@mozilla.org/eventlistenerservice;1"].getService(Components.interfaces.nsIEventListenerService);
    let addon = null, main = null, pdf = null, wv = null, wvGlobal = null;
    let atDisable = null, after1 = null;
    const drawn = [];
    const sleep = (ms) => new Promise(r => main.setTimeout(r, ms));
    const ours = (fn) => { try { return Cu.getGlobalForObject(fn) === wvGlobal; } catch (e) { return false; } };

    /** What of Weavero's is on the real reader now. */
    function onReader(reader) {
        const out = [];
        const pv = Cu.waiveXrays(reader._internalReader)._primaryView;
        if (!pv || !pv._iframeWindow) return out;
        for (const k of ["_onSetOverlayPopup", "navigate"]) {
            const d = Object.getOwnPropertyDescriptor(pv, k);
            if (d && typeof d.value === "function" && ours(d.value)) out.push("the view's " + k);
        }
        for (const [t, name] of [[pv._iframeWindow, "the PDF frame"], [reader._iframeWindow, "the reader page"]]) {
            for (const li of els.getListenerInfoFor(t)) {
                if (li.type === "pointermove" && ours(li.listenerObject)) out.push(name + "'s pointermove listener");
            }
        }
        return out;
    }

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        main = Zotero.getMainWindow();
        wvGlobal = Cu.getGlobalForObject(wv);
        assert.notStrictEqual(wvGlobal, Cu.getGlobalForObject(Zotero), "fixture: Weavero's global is its own");
        const { AddonManager } = ChromeUtils.importESModule("resource://gre/modules/AddonManager.sys.mjs");
        addon = await AddonManager.getAddonByID("weavero@mjthoraval");
        if (!addon) wvT.absent("the Weavero add-on in AddonManager");
        pdf = await wvT.createTestPDFItem("wv-disable-late-retries");
        const real = await wvT.openReaderTab(pdf.id);
        assert.isOk(await wvT.waitFor(() => { const o = onReader(real); return o.length >= 4 || null; }, 15000),
            "fixture: the reader is wired (all four): " + onReader(real).join(", "));

        // The same reader, "still loading" until `loaded`.
        let loaded = false;
        const late = {
            get _internalReader() { return loaded ? real._internalReader : null; },
            get _iframeWindow() { return loaded ? real._iframeWindow : null; },
        };
        // A page still rendering until `loaded`, for the three that draw.
        const pageFrame = () => ({ PDFViewerApplication: { pdfViewer: { _pages: [{ div: {}, viewport: loaded ? {} : null, renderingState: loaded ? 3 : 1 }] } } });
        const drawView = { _wvHlSeq: 1, get _iframeWindow() { return pageFrame(); } };
        const drawReader = { _internalReader: { _primaryView: drawView } };
        const shownReader = { _internalReader: { _primaryView: { _iframeWindow: { PDFViewerApplication: { pdfViewer: { _pages: [{ div: {}, renderingState: 3 }] } } } } } };
        const mine = (x) => x === late || x === drawReader || x === shownReader || x === drawView;
        // Recorded for this spec's own readers, and only once the instance is gone.
        const record = (name) => {
            const orig = wv[name];
            wv[name] = function (host, ...a) {
                if (!mine(host)) return orig.call(this, host, ...a);
                if (wv._wvDestroyed) drawn.push(name + (host === shownReader ? " (the flash's end)" : ""));
                return undefined;
            };
        };
        for (const n of ["_wvOutlinePaint", "_wvReaderShowPin", "_wvReaderSyncHidden", "_wvApplyReaderFilter"]) {
            assert.isFunction(wv[n], "fixture: " + n);
            record(n);
        }
        const answer = (name, isMine, value) => { const orig = wv[name]; wv[name] = function (...a) { return isMine(a[0]) ? value : orig.apply(this, a); }; };
        const state = {};
        answer("_wvReaderFilterActive", mine, true);
        answer("_wvReaderAnnotations", mine, [{ key: "WVTESTAA", annotationPosition: "{\"pageIndex\":0}" }]);
        answer("_wvReaderEffectiveState", mine, state);
        answer("_wvReaderNativeIncludes", mine, { colors: [], authors: [], tags: [] });
        answer("_wvReaderPluginMatch", (x) => x === state, false);

        try {
            wv._wvWirePreviewLinkZones(late);
            wv._wvWireExternalLinkTip(late);
            wv._wvWireReaderDocLinkTip(late);
            wv._wvOutlineInstallRecovery(late);
            wv._wvOutlineHighlightInPlace(drawView, 0, [[0, 0, 1, 1]], 1);
            wv._wvShowPinWhenReady(drawReader, { pageIndex: 0 });
            wv._wvReaderFlashHiddenAnnotation(drawReader, "WVTESTAA");
            wv._wvReaderFlashHiddenAnnotation(shownReader, "WVTESTAA");
            await addon.disable();
            assert.isOk(await wvT.waitFor(() => !(/** @type {any} */ (Zotero)).Weavero || null, 10000), "fixture: disabled");
            assert.isTrue(wv._wvDestroyed, "fixture: the instance is destroyed");
            atDisable = onReader(real);
            loaded = true;
            await sleep(2500);   // fixed-wait: every chain's next attempt (at most 250 ms) and the flash's end (1.8 s)
            // The same attempt made by hand: on a slow machine the disable may outlast the chains.
            for (const f of [
                () => wv._wvWirePreviewLinkZones(late, 5), () => wv._wvWireExternalLinkTip(late, 5),
                () => wv._wvWireReaderDocLinkTip(late, 5), () => wv._wvOutlineInstallRecovery(late, 5),
                () => wv._wvOutlineHighlightInPlace(drawView, 0, [[0, 0, 1, 1]], 1, 5),
                () => wv._wvShowPinWhenReady(drawReader, { pageIndex: 0 }, undefined, 5),
            ]) f();
            after1 = onReader(real);
        }
        finally {
            if (addon && !addon.isActive) {
                /** @type {any} */ (Zotero)._weaveroReady = false;
                await addon.enable();
                for (let i = 0; i < 600 && /** @type {any} */ (Zotero)._weaveroReady !== true; i++) await sleep(100);   // fixed-wait: poll
            }
        }
    });

    after(async function () {
        try {
            const r = (/** @type {any} */ (Zotero.Reader)._readers || []).find((x) => pdf && x.itemID === pdf.id);
            if (r) wvT.closeReaderTab(r);
        } catch (e) {}
        await sleep(800);   // fixed-wait: the tab's own close
        if (pdf) await wvT.erase(pdf);
    });

    it("the disable itself gives the loaded reader everything back", () => {
        assert.deepEqual(atDisable, []);
    });

    it("a reader that finishes loading after the disable is not wired", () => {
        assert.deepEqual(after1, [], "wired by the disabled instance");
    });

    it("nothing is drawn or hidden by the disabled instance: the heading's mark, the pin, the flash of a hidden annotation", () => {
        assert.deepEqual([...new Set(drawn)], []);
    });

    it("the plugin is back", () => {
        assert.strictEqual(/** @type {any} */ (Zotero)._weaveroReady, true);
    });
});
