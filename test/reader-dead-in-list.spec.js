/* global describe, it, before, after, afterEach, assert, Zotero, Components, Services */

// Zotero can keep a reader whose page is gone in Zotero.Reader._readers (zotero bug 132342). Reading that page throws
// "can't access dead object": a pass over the open readers that does not catch it reader by reader ends there, and every
// reader after it is left out. Two uses:
//   - a Zotero 10 reader window with Zotero's own title bar (Hide title bar off) looks its reader up in that list to fill
//     its item pane (reader.ts _wvReaderPaneSync): with a dead one before, the pane stayed empty, a plugin reload
//     included (full193, 10.0.11, 2026-12-23: zz-reader-window-wiring). Zotero 11 has no reader windows;
//   - passes over every open reader (an option switched, the undo buttons, the marks of what is open, the outline after an
//     undo...), and two that look for one reader: a bookmark's page label, the filter popup that keeps Alt for itself.

describe("Weavero — a dead reader in Zotero's list", function () {
    this.timeout(120000);
    const list = () => /** @type {any[]} */ (Zotero.Reader._readers);
    const windows = () => { const out = [], en = Services.wm.getEnumerator("zotero:reader"); while (en.hasMoreElements()) { const w = /** @type {any} */ (en.getNext()); if (!w.closed) out.push(w); } return out; };
    /** A reader as Zotero leaves it when its page went: the page's window is a dead object. */
    const deadReader = () => {
        const sb = new (/** @type {any} */ (Components.utils).Sandbox)(Services.scriptSecurityManager.createNullPrincipal({}), { wantComponents: false });
        const page = Components.utils.evalInSandbox("({ top: null })", sb);
        Components.utils.nukeSandbox(sb);
        return { itemID: -1, _window: null, _iframeWindow: page, _internalReader: null, tabID: "wv-test-dead" };
    };
    it("the stand-in is a dead object", () => {
        assert.throws(() => deadReader()._iframeWindow.top, /dead object/);
    });

    describe("a reader window's item pane", () => {
        const PREF = "weavero.compactTitleBarReader";
        let saved, parent, pdf, stand = null;
        const opened = async () => {
            const before = new Set(windows());
            await Zotero.Reader.open(pdf.id, null, { openInWindow: true });
            const w = await wvT.waitFor(() => windows().find((x) => !before.has(x)) || null, 20000, 100);
            assert.isOk(w, "the reader window is open");
            assert.isOk(await wvT.waitFor(() => w.document.getElementById("wv-reader-item-details"), 20000, 100), "its item pane is built");
            return w;
        };
        const shut = async () => {
            for (const w of windows()) w.close();
            await wvT.waitFor(() => !windows().length, 10000, 100);
            try { wvT.purgeDeadReaders(); } catch (e) {}
        };

        before(async function () {
            if (wvT.nativeWindows()) this.skip();   // version: needs a Zotero with reader windows
            if (!wvT.plugin()) wvT.absent("plugin");
            saved = Zotero.Prefs.get(PREF);
            parent = await wvT.createItem("journalArticle", { title: "WV-TEST dead reader parent" });
            pdf = await wvT.createTestPDFItem("wv-dead-reader", { parentItemID: parent.id });
            Zotero.Prefs.set(PREF, false);
        });
        afterEach(async () => {
            if (stand) { const i = list().indexOf(stand); if (i >= 0) list().splice(i, 1); stand = null; }
            await shut();
        });
        after(async () => {
            if (!pdf) return;
            if (saved === undefined) Zotero.Prefs.clear(PREF); else Zotero.Prefs.set(PREF, saved);
            await wvT.erase(pdf, parent);
        });

        it("no dead reader: the pane shows the document's item (the baseline)", async () => {
            const w = await opened();
            const d = w.document.getElementById("wv-reader-item-details");
            assert.isOk(await wvT.waitFor(() => d.item && d.item.id === parent.id, 10000, 100), "bound to the parent item");
        });

        it("a dead reader before the window's own: the pane shows the document's item", async () => {
            stand = deadReader();
            list().unshift(stand);
            const w = await opened();
            const d = w.document.getElementById("wv-reader-item-details");
            assert.isOk(await wvT.waitFor(() => d.item && d.item.id === parent.id, 10000, 100), "bound to the parent item");
        });
    });

    // The other passes over every open reader: one dead reader must not end them for the readers after it. Two stand-ins,
    // a dead reader, then a living one whose page is a plain document; the pass must reach the second, and first does so
    // with no dead one in the list (the control).
    describe("every pass over the open readers goes past a dead one", () => {
        const ANN = "weavero.enableAnnSort";
        /** `run` with the living one alone in the list, then with the two, `method` recorded; whether `reached` holds for one
         *  of its calls. */
        const past = async (method, run, reached, html) => {
            await reaches(false, method, run, reached, html);
            await reaches(true, method, run, reached, html);
        };
        const reaches = async (withDead, method, run, reached, html) => {
            const wv = wvT.plugin();
            wvT.method(method);
            const doc = new (Zotero.getMainWindow().DOMParser)().parseFromString("<body>" + (html || "") + "</body>", "text/html");
            const living = { itemID: -2, _window: null, _iframeWindow: { document: doc, top: null }, _internalReader: null, tabID: "wv-test-living" };
            const dead = deadReader(), calls = [], had = Object.getOwnPropertyDescriptor(wv, method);
            Object.defineProperty(wv, method, { configurable: true, writable: true, value: (...a) => { calls.push(a); } });
            list().push(...(withDead ? [dead, living] : [living]));
            try {
                await run(wv);
                assert.isOk(await wvT.waitFor(() => calls.some((a) => reached(a, living, doc)) || null, 3000, 50), method + " for the living reader, " + (withDead ? "a dead one before it" : "no dead one") + " (" + calls.length + " calls)");
            }
            finally {
                for (const r of [dead, living]) { const i = list().indexOf(r); if (i >= 0) list().splice(i, 1); }
                if (had) Object.defineProperty(wv, method, had); else delete wv[method];
            }
        };
        it("the annotation links of the reader's sidebar, their option switched", () =>
            past("_processReaderSidebar", (wv) => wv._applySurfacePref("readerSidebar"), ([d], _r, doc) => d === doc));
        it("the marks of what is open", () =>
            past("_wvOpenMarkEl", (wv) => wv._wvOpenStatePass(), ([el], _r, doc) => el.ownerDocument === doc, "<i data-wv-open-watch=''></i>"));
        it("the undo buttons after a change", () =>
            past("_wvUndoButtonsRefresh", (wv) => wv._wvUndoAfterChange(), ([r], living) => r === living));
        it("the bookmark lists after an undo", () =>
            past("_wvReaderRenderBmList", (wv) => wv._wvBmUndoAfter("lib", []), ([r], living) => r === living));
        it("the outline after an undo", () =>
            past("_wvReaderRenderOutline", async (wv) => {
                const had = Object.getOwnPropertyDescriptor(wv, "_wvReaderAtt");
                wv._wvReaderAtt = (r) => (r && r.itemID < 0 ? { libraryID: 1, itemKey: "WVTESTDR" } : null);
                try { await wv._wvOutlineAfterUndo({ libraryID: 1, itemKey: "WVTESTDR" }, []); }
                finally { if (had) Object.defineProperty(wv, "_wvReaderAtt", had); else delete wv._wvReaderAtt; }
            }, ([r], living) => r === living));
        it("the annotation sort, its option switched", async () => {
            const was = Zotero.Prefs.get(ANN);
            try { await past("_wvAnnSortEnsure", () => { Zotero.Prefs.set(ANN, !Zotero.Prefs.get(ANN)); }, ([r], living) => r === living); }
            finally { if (was === undefined) Zotero.Prefs.clear(ANN); else Zotero.Prefs.set(ANN, was); }
        });
        it("an open filter popup, once its icons are read", () =>
            past("_wvRenderReaderFilterPopup", (wv) => { wv._wvReaderIconsReady = wv._wvReaderIconsPrefetching = false; wv._wvReaderPrefetchIcons(); },
                ([r], living) => r === living, "<div id='wv-reader-filter-popup-v2'></div>"));
    });

    // A bookmark on a page without an annotation shows the PDF's printed page number, read from an open reader of the document.
    describe("a bookmark's page label", () => {
        let att;
        before(async () => { att = await wvT.createTestPDFItem("wv-dead-reader-label"); });
        after(async () => { await wvT.erase(att); });
        const label = (...readers) => {
            list().push(...readers);
            try {
                return wvT.plugin()._bmReaderPageLabel({ type: "position", id: "wv-test", position: { pageIndex: 0 }, srcLibraryID: att.libraryID, srcItemKey: att.key }, { liveOnly: true });
            }
            finally { for (const r of readers) { const i = list().indexOf(r); if (i >= 0) list().splice(i, 1); } }
        };
        const living = () => ({ itemID: att.id, tabID: "wv-test-living", _internalReader: { _primaryView: { _pageLabels: ["xii"] } } });
        it("the document's reader alone (the control)", () => { assert.strictEqual(label(living()), "xii"); });
        it("a dead reader of the same document before it, its inner reader a dead object", () => {
            const dead = deadReader();
            assert.strictEqual(label(Object.assign(dead, { itemID: att.id, _internalReader: dead._iframeWindow }), living()), "xii");
        });
        it("a dead reader of the same document before it, its inner reader gone", () => {
            assert.strictEqual(label(Object.assign(deadReader(), { itemID: att.id }), living()), "xii");
        });
    });

    // The first edit of an outline notes what its copy started from, with the stamp of the structure data the document's open
    // reader read it at (bookmarks.ts _wvOutlineEnsureCurated).
    describe("what a copied outline started from", () => {
        let att;
        before(async () => { att = await wvT.createTestPDFItem("wv-dead-reader-stamp"); });
        after(async () => { await wvT.erase(att); });
        const version = async (...readers) => {
            const wv = wvT.plugin();
            list().push(...readers);
            try { return (await wv._wvOutlineEnsureCurated(att.libraryID, att.key, "zotero", [{ title: "One", items: [] }])).base.version; }
            finally {
                for (const r of readers) { const i = list().indexOf(r); if (i >= 0) list().splice(i, 1); }
                await wv._wvOutlineRevert(att.libraryID, att.key);
                wv._wvUndoClear(wv._wvOutlineUndoScope({ libraryID: att.libraryID, itemKey: att.key }));
            }
        };
        const kept = (sdtStamp) => ({ itemID: att.id, _wvOutlineCache: { source: "zotero", tree: [], sdtStamp } });
        const living = () => Object.assign({ tabID: "wv-test-living", _iframeWindow: { document: {}, top: null } }, kept("sdt:now|code:x"));
        it("the document's reader alone (the control)", async () => { assert.match(await version(living()), /\|sdt:now$/); });
        it("a dead reader of the same document before it, with an older outline kept", async () => {
            assert.match(await version(Object.assign(deadReader(), kept("sdt:old|code:x")), living()), /\|sdt:now$/);
        });
        it("a dead reader of the same document before it, its outline read before there was structure data", async () => {
            assert.match(await version(Object.assign(deadReader(), kept("")), living()), /\|sdt:now$/);
        });
    });

    // While a reader's filter popup is open in the window, Alt belongs to it (Alt+click excludes): an Alt tap does not show the
    // hidden menu bar (pane.ts isFilterPopupOpen).
    describe("Alt while a reader's filter popup is open", () => {
        const PREFS = ["weavero.enableTabsAndWindows", "weavero.compactTitleBar"], saved = {};
        let win, bar;
        const hidden = () => bar.getAttribute("wv-compact-hidden") === "true";
        /** Whether an Alt tap shows the menu bar, `readers` in the list. */
        const altShows = (...readers) => {
            list().push(...readers);
            try {
                for (const type of ["keydown", "keyup"]) win.document.documentElement.dispatchEvent(new win.KeyboardEvent(type, { key: "Alt", bubbles: true, cancelable: true }));
                return !hidden();
            }
            finally {
                for (const r of readers) { const i = list().indexOf(r); if (i >= 0) list().splice(i, 1); }
                bar.setAttribute("wv-compact-hidden", "true");
            }
        };
        const withPopup = (open) => {
            const doc = new win.DOMParser().parseFromString(open ? "<div id='wv-reader-filter-popup-v2'></div>" : "<i></i>", "text/html");
            return { itemID: -2, tabID: "wv-test-living", _iframe: { ownerDocument: { defaultView: win }, contentDocument: doc } };
        };
        before(async function () {
            if (Zotero.isMac) this.skip();   // platform: macOS keeps its menu bar
            win = Zotero.getMainWindow();
            for (const p of PREFS) { saved[p] = Zotero.Prefs.get(p); Zotero.Prefs.set(p, true); }
            bar = await wvT.waitFor(() => win.document.querySelector("[wv-compact-hidden='true']"), 10000, 100);
            assert.isOk(bar, "fixture: the menu bar is hidden");
        });
        after(() => { for (const p of Object.keys(saved)) { if (saved[p] === undefined) Zotero.Prefs.clear(p); else Zotero.Prefs.set(p, saved[p]); } });
        it("no popup: Alt shows the menu bar (the control)", () => { assert.isTrue(altShows(withPopup(false))); });
        it("the popup open: it does not", () => { assert.isFalse(altShows(withPopup(true))); });
        it("the popup open, a dead reader before it: it does not", () => {
            const dead = deadReader();
            assert.isFalse(altShows(Object.assign(dead, { _iframe: dead._iframeWindow }), withPopup(true)));
        });
    });
});
