/* global describe, it, before, after, afterEach, assert, Zotero, Components, wvT */

// "Hide Annotations in the Reader" on a web page and on an EPUB: hidden, then shown again, the highlights are back at
// once (G-20261228-20). Zotero's own showAnnotations(false) empties the element that React draws them in, and React,
// which knows nothing of it, never fills it again: they stayed away until the tab was opened anew.
describe("Weavero — highlights of a web page and an EPUB, hidden and shown again (G-20261228-20)", function () {
    this.timeout(120000);
    const Cu = Components.utils, YELLOW = "#ffd400", RED = "#ff6666";
    const wv = wvT.plugin();

    for (const [type, make, text, ids] of /** @type {Array<[string, () => Promise<any>, string, string[]]>} */ ([
        // A page saved from the web: Zotero makes Reading Mode's text for no other (item.js isSnapshotAttachment).
        ["snapshot", () => Zotero.Attachments.importFromSnapshotContent({ url: "https://example.com/wv-hide-snap.html", snapshotContent: wvT.minimalSnapshotHTML("wv-hide-snap") }), "WV-TEST first paragraph", ["p1", "p2"]],
        ["epub", () => wvT.createTestEPUBItem("wv-hide-epub"), "WV-TEST chapter one", ["c1p1", "c1p2"]],
    ])) {
        describe(type, function () {
            let att = null, reader = null, ir = null;
            const keys = [];
            /** Which highlights `view` shows: their boxes on the page. */
            const seen = (view) => {
                const o = view && view._iframeDocument && view._iframeDocument.getElementById("annotation-overlay"), root = o && o.shadowRoot;
                return keys.filter((k) => !!root && Array.from(root.querySelectorAll('[data-annotation-id="' + k + '"]')).some((e) => e.getClientRects().length > 0));
            };
            const shows = async (view, want, what) => {
                await wvT.waitFor(() => (seen(view).join() === want.join() ? true : null), 5000, 50);
                await wvT.sleep(200);   // fixed-wait: it stays so.
                assert.deepEqual(seen(view), want, what);
            };
            /** The same for the panes of a split reader, by the first highlight, at their top: half as high, a pane of an EPUB
             *  draws only the highlights near what it shows, and the second may be too far down. */
            const pane = async (view, on, what) => {
                const first = () => seen(view).includes(keys[0]);
                await wvT.waitFor(() => ((on ? first() : !seen(view).length) ? true : null), 5000, 50);
                await wvT.sleep(200);   // fixed-wait: it stays so.
                assert.deepEqual([first(), on || seen(view).length === 0], [on, true], what);
            };
            /** The highlights Reading Mode's pane is to draw. The reader leaves out one more than 50 px outside what the pane shows
             *  (reader dom-view.tsx _renderAnnotations, rect.ts isPageRectVisible). In a pane half as high the second is
             *  33 px outside when this file runs alone, and 64 px behind the specs of a full part (nb5y, hdi1, 2026-12-29). 10 px either way: the text's box is not the highlight's. */
            const drawn = (view) => {
                const d = view._iframeDocument, p = Array.from(d.querySelectorAll("p")).find((e) => String(e.textContent).startsWith("WV-TEST second paragraph"));
                assert.isOk(p, "fixture: Reading Mode has the second paragraph");
                const h = view._iframeWindow.innerHeight, top = p.getBoundingClientRect().top, past = Math.round(top - h);
                /** @type {any} */ (globalThis).debug("[wv-test] Reading Mode's pane: " + view._iframeWindow.innerWidth + " px wide, " + h + " px high, the second paragraph at " + Math.round(top) + ", " + past + " px past its end; highlights drawn: " + seen(view).length);
                return past > 60 || (past > 40 && seen(view).length < 2) ? [keys[0]] : keys;
            };
            const hide = (on) => wv._wvReaderApplyHideAnnotations(reader, on);
            const filter = (colors) => ir.setFilter(Cu.cloneInto({ colors }, reader._iframeWindow));

            before(async function () {
                for (const m of ["_wvReaderApplyHideAnnotations", "_wvReaderAnnotationsHidden", "_wvReaderHideAnnotationsTeardown"]) wvT.method(m);
                att = await make();
                reader = await wvT.openReaderTab(att.id);
                const pv = await wvT.domViewOf(reader, text);
                assert.isOk(pv, "fixture: the document is shown");
                ir = Cu.waiveXrays(reader._internalReader);
                for (const [i, id] of ids.entries()) {
                    const range = pv._iframeDocument.createRange();
                    range.selectNodeContents(pv._iframeDocument.getElementById(id));
                    const key = /** @type {any} */ (Zotero).DataObjectUtilities.generateKey();
                    await Zotero.Annotations.saveFromJSON(att, /** @type {any} */ ({ key, type: "highlight", color: i ? RED : YELLOW, text: "invented", comment: "", pageLabel: "", tags: [],
                        sortIndex: String(pv._getSortIndex(range)), position: JSON.parse(JSON.stringify(pv.toSelector(range))), dateModified: new Date().toISOString() }));
                    keys.push(key);
                }
                await shows(pv, keys, "fixture: both highlights are shown");
            });
            afterEach(async function () {
                hide(false);
                if (ir._primarySDTView) await ir._setReadingMode(true, false);
                filter([]);
                if (ir._secondaryView) ir.disableSplitView();
                await wvT.waitFor(() => (seen(ir._primaryView).length === 2 ? true : null), 3000, 50);
            });
            after(async function () {
                wvT.closeReaderTab(reader);
                await wvT.sleep(300);   // fixed-wait: the reader leaves.
                await wvT.erase(att);
            });

            it("hidden, shown, twice: they go and come back", async function () {
                for (const n of ["first", "second"]) {
                    hide(true);
                    await shows(ir._primaryView, [], "hidden, " + n + " time");
                    hide(false);
                    await shows(ir._primaryView, keys, "shown again, " + n + " time");
                }
            });

            it("filtered while hidden: still hidden, and shown again as the filter says", async function () {
                hide(true);
                filter([RED]);
                await shows(ir._primaryView, [], "hidden");
                hide(false);
                await shows(ir._primaryView, [keys[1]], "the filter's one");
                filter([]);
                await shows(ir._primaryView, keys, "the filter off");
            });

            it("a pane split off, before and while they are hidden: hidden in both, shown again in both", async function () {
                for (const before of [true, false]) {
                    const split = async () => {
                        ir.toggleHorizontalSplit(true);
                        assert.isOk(await wvT.waitFor(() => { const d = ir._secondaryView && ir._secondaryView._iframeDocument; return d && d.body && String(d.body.textContent).includes(text) && d.getElementById("annotation-overlay") ? true : null; }, 20000, 100), "fixture: the second pane");
                    };
                    if (before) { await split(); await pane(ir._secondaryView, true, "fixture: shown in the second pane"); }
                    hide(true);
                    if (!before) await split();
                    const what = before ? "split first" : "split while hidden";
                    await pane(ir._primaryView, false, what + ": first pane");
                    await pane(ir._secondaryView, false, what + ": second pane");
                    hide(false);
                    await pane(ir._primaryView, true, what + ": first pane, shown again");
                    await pane(ir._secondaryView, true, what + ": second pane, shown again");
                    ir.disableSplitView();
                    await wvT.waitFor(() => (!ir._secondaryView ? true : null), 5000, 50);
                }
            });

            // Zotero offers Reading Mode on web pages and PDFs, not on EPUBs.
            if (type === "snapshot") {
                it("split, Reading Mode in the pane not used last: hidden there too, and shown again", async function () {
                    ir.toggleHorizontalSplit(true);
                    assert.isOk(await wvT.waitFor(() => { const d = ir._secondaryView && ir._secondaryView._iframeDocument; return d && d.body && String(d.body.textContent).includes(text) && d.getElementById("annotation-overlay") ? true : null; }, 20000, 100), "fixture: the second pane");
                    await ir._setReadingMode(true, true);
                    const sdt = await wvT.waitFor(() => { const v = ir._primarySDTView, d = v && v._iframeDocument; return d && d.body && String(d.body.textContent).includes(text) ? v : null; }, 60000, 100);
                    assert.isOk(sdt, "fixture: Reading Mode shows the text");
                    await pane(sdt, true, "fixture: Reading Mode shows the first highlight");
                    const there = drawn(sdt);
                    // One missing: does it come once the reader measures its places again? It keeps them until the pane changes size
                    // (dom-view.tsx _getBoundingPageRectCached, _handleViewUpdate). Said, and still a red.
                    if (!(await wvT.waitFor(() => (seen(sdt).join() === there.join() ? true : null), 5000, 50))) {
                        const before = seen(sdt).length;
                        drawn(sdt);
                        sdt._handleViewUpdate();
                        await wvT.sleep(300);   // fixed-wait: React draws.
                        assert.fail("fixture: Reading Mode drew " + before + " of " + there.length + " highlights in 5 s, and " + seen(sdt).length + " once its places were measured again");
                    }
                    await shows(sdt, there, "fixture: Reading Mode shows its highlights");
                    /** The pane used last: the first, in Reading Mode, or the second. */
                    const used = (first) => { ir._lastViewPrimary = first; };
                    used(false);
                    hide(true);
                    await shows(ir._secondaryView, [], "the pane used last");
                    await shows(sdt, [], "Reading Mode, the other pane used last");
                    hide(false);
                    await shows(sdt, there, "Reading Mode, shown again");
                    for (const [what, show] of /** @type {Array<[string, () => void]>} */ ([["the other pane", () => hide(false)], ["Weavero stopped", () => wv._wvReaderHideAnnotationsTeardown(reader)]])) {
                        used(true);
                        hide(true);
                        await shows(sdt, [], "hidden from Reading Mode's pane");
                        used(false);
                        show();
                        await shows(sdt, there, "Reading Mode, shown again: " + what);
                        await shows(ir._secondaryView, keys, "the second pane, shown again: " + what);
                    }
                });
            }

            it("Weavero stopped while they are hidden: they are back", async function () {
                hide(true);
                await shows(ir._primaryView, [], "hidden");
                wv._wvReaderHideAnnotationsTeardown(reader);
                await shows(ir._primaryView, keys, "shown");
            });
        });
    }
});
