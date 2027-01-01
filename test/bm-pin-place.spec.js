/* global describe, it, before, afterEach, assert, Zotero, Components, PathUtils, IOUtils, wvT */

// The pin of a bookmarked place (review of 27 Dec 2026): in a web snapshot the click drew it without going there; dragged, it
// was not saved when the bookmark is the library's or another document's; dragged off an image in an EPUB, the next click
// went back to the image; and in a document split in two it was drawn in the first half, whichever was clicked.

describe("Weavero — the pin of a bookmarked place", function () {
    this.timeout(120000);
    let wv, att, reader, other, storeWas;
    const Cu = Components.utils;
    const view = (which) => Cu.waiveXrays(reader._internalReader)[which];
    const pinsOf = (v) => v._iframeWindow.document.querySelectorAll(".wv-reader-pin");

    before(() => {
        wv = wvT.plugin();
        for (const m of ["_wvNavigateReaderLocation", "_wvReaderAddCurrentBookmark", "_bmReaderUpdatePosition", "_wvWireDomPinDrag", "_wvReaderShowPin"]) wvT.method(m);
    });
    afterEach(async () => {
        if (reader) wvT.closeReaderTab(reader);
        for (const a of [att, other]) {
            if (!a) continue;
            try { for (const b of wv._bmReaderList(a.libraryID, a.key)) await wv._bmReaderRemove(a.libraryID, a.key, b.id); } catch (e) {}
            try { wv._wvUndoClear(wv._wvBmUndoScope("rb:" + a.libraryID + ":" + a.key)); } catch (e) {}
        }
        if (storeWas) { wv._bmDoc.bookmarks = storeWas; await wv._bmPersistSilent(); wv._wvUndoClear(wv._wvBmUndoScope("lib")); }
        await wvT.erase(...[att, other].filter(Boolean));
        reader = att = other = storeWas = null;
    });

    it("a web snapshot, far down the page: a click goes there and draws it", async function () {
        const path = PathUtils.join(PathUtils.tempDir, "wv-pin-place-" + Date.now() + ".html");
        await IOUtils.writeUTF8(path, "<!DOCTYPE html><html><head><meta charset=\"utf-8\"><title>WV-TEST</title></head><body>"
            + Array.from({ length: 200 }, (_, i) => "<p id=\"p" + i + "\">WV-TEST paragraph " + i + " of a long page.</p>").join("") + "</body></html>");
        try { att = await Zotero.Attachments.importFromFile({ file: Zotero.File.pathToFile(path) }); }
        finally { await IOUtils.remove(path); }
        reader = await wvT.openReaderTab(att.id);
        const v = await wvT.domViewOf(reader, "paragraph 199");
        assert.isOk(v, "fixture: the page");
        await v.initializedPromise;
        const top = () => v._iframeDocument.getElementById("p150").getBoundingClientRect().top, height = v._iframeWindow.innerHeight;
        assert.isAbove(top(), height, "fixture: out of sight");
        wv._wvNavigateReaderLocation(reader, { id: "wv-TestPp", type: "position", viewType: "snapshot", position: { type: "CssSelector", value: "#p150" } });
        assert.isOk(await wvT.waitFor(() => top() > 0 && top() < height / 2, 5000, 20), "in sight, at " + top());
        assert.lengthOf(pinsOf(v), 1);
    });

    describe("dragged in a PDF", function () {
        for (const where of ["the document's own", "the library's", "another document's, under Elsewhere"]) {
            it(where + ": the new place is saved, as one step", async function () {
                att = await wvT.createTestPDFItem("wv-pin-place");
                other = await wvT.createTestPDFItem("wv-pin-place-other");
                await wv._bmInit();
                const rec = { type: "position", viewType: "pdf", label: "WV-TEST mine", renamed: true, pageLabel: "1", location: { pageIndex: 0 }, position: { pageIndex: 0, rects: [[100, 100, 100, 100]] } };
                const from = { srcLibraryID: att.libraryID, srcItemKey: att.key };
                let bm, scope;
                if (where === "the library's") {
                    storeWas = wv._bmDoc.bookmarks;
                    bm = { id: "wv-TestPpL", created: "2026-01-01T10:00:00.000Z", ...rec, ...from };
                    wv._bmDoc.bookmarks = [bm];
                    await wv._bmPersistSilent();
                    scope = wv._wvBmUndoScope("lib");
                }
                else {
                    const home = where === "the document's own" ? att : other;
                    bm = await wv._bmReaderAdd(home.libraryID, home.key, home === att ? rec : { ...rec, ...from });
                    scope = wv._wvBmUndoScope("rb:" + home.libraryID + ":" + home.key);
                }
                wv._wvUndoClear(scope);
                reader = await wvT.openReaderTab(att.id);
                assert.isOk(await wvT.waitFor(() => { try { return wv._wvPdfPageViewReady(reader, 0); } catch (e) { return false; } }, 30000, 100), "fixture: the page");
                wv._wvNavigateReaderLocation(reader, bm);
                const pin = () => pinsOf(view("_primaryView"))[0];
                let last = "";
                assert.isOk(await wvT.waitFor(() => {
                    if (!pin()) { wv._wvReaderShowPin(reader, bm.position, bm.id); return false; }
                    const b = pin().getBoundingClientRect(), now = [b.left, b.top, b.width].join(), same = now === last;
                    last = now;
                    return same && b.width > 0;
                }, 10000, 100), "fixture: the pin, still");
                const w = Cu.unwaiveXrays(view("_primaryView")._iframeWindow), b = pin().getBoundingClientRect(), x = b.left + b.width / 2, y = b.top + 10;
                assert.isTrue(b.top > 0 && b.bottom + 40 < w.innerHeight, "fixture: in sight, " + b.top + " to " + b.bottom + " of " + w.innerHeight);
                const send = (el, type, dx, dy) => el.dispatchEvent(new w.PointerEvent(type, { clientX: x + dx, clientY: y + dy, button: 0, pointerId: 1, bubbles: true, cancelable: true }));
                send(pin(), "pointerdown", 0, 0);
                for (const f of [0.4, 0.8, 1]) send(w.document, "pointermove", 60 * f, 40 * f);
                send(w.document, "pointerup", 60, 40);
                const at = () => { const e = wv._bmReaderFind(att.libraryID, att.key, bm.id).entry; return e.position.rects[0]; };
                assert.isOk(await wvT.waitFor(() => at()[0] > 101, 8000, 20), "saved, not still at " + at());
                assert.isBelow(at()[1], 99, "lower on the page");
                await wvT.waitFor(() => wv._wvUndoStacks().get(scope)?.undo.length, 3000, 20);
                assert.lengthOf(wv._wvUndoStacks().get(scope).undo, 1);
                await wv._wvUndo(scope);
                assert.deepEqual(at(), [100, 100, 100, 100], "undone");
            });
        }
    });

    describe("in an EPUB, off an image", function () {
        const IMAGE = { type: "FragmentSelector", value: "epubcfi(/6/4!/4/6)" }, TEXT = "epubcfi(/6/4!/4/2/1:4)";
        const put = (stubs, run) => {
            const had = Object.keys(stubs).map((k) => ({ k, d: Object.getOwnPropertyDescriptor(wv, k) }));
            Object.assign(wv, stubs);
            const back = () => { for (const { k, d } of had) { if (d) Object.defineProperty(wv, k, d); else delete wv[k]; } };
            return Promise.resolve().then(run).finally(back);
        };

        it("let go on text: the image's place is no longer kept", async function () {
            let saved = null;
            const d = Zotero.getMainWindow().document.implementation.createHTMLDocument("wv-pin-place"), pin = d.createElement("div");
            pin.style.left = "100px"; pin.style.top = "200px";
            d.body.appendChild(pin);
            const send = (el, type, x, y) => { const e = d.createEvent("Event"); e.initEvent(type, true, true); Object.assign(e, { clientX: x, clientY: y, button: 0, pointerId: 1 }); el.dispatchEvent(e); };
            await put({
                _wvDomAnchorFromContentPoint: () => ({ cfi: TEXT, position: null, sortIndex: "00001|00000004" }),
                _wvReaderAtt: () => ({ libraryID: 1, itemKey: "WVTESTAA" }),
                _bmReaderUpdatePosition: async (_l, _k, _id, u) => { saved = u; },
            }, async () => {
                wv._wvWireDomPinDrag({ scrollX: 0, scrollY: 0, setTimeout: () => 0 }, d, pin, 100, 200, { _internalReader: { _primaryView: {} } },
                    { id: "wv-test", position: IMAGE, location: { cfi: "epubcfi(/6/4!/4/6)", mediaOffset: { rx: 0.5, ry: 0.5 } } }, () => {}, () => {});
                send(pin, "pointerdown", 500, 500);
                send(d, "pointermove", 540, 530);
                send(d, "pointerup", 540, 530);
                await wvT.waitFor(() => saved, 3000, 20);
            });
            assert.deepEqual(saved, { position: null, location: { cfi: TEXT }, sortIndex: "00001|00000004", sortIndexDom: JSON.stringify([null, TEXT]) });
        });

        it("undone while its save still runs: the undo stays", async function () {
            let end = () => {}, saving = false, over = 0;
            const save = new Promise((r) => { end = () => r(undefined); });
            const d = Zotero.getMainWindow().document.implementation.createHTMLDocument("wv-pin-place"), pin = d.createElement("div");
            pin.style.left = "100px"; pin.style.top = "200px";
            d.body.appendChild(pin);
            const send = (el, type, x, y) => { const e = d.createEvent("Event"); e.initEvent(type, true, true); Object.assign(e, { clientX: x, clientY: y, button: 0, pointerId: 1 }); el.dispatchEvent(e); };
            const bm = { id: "wv-test", position: null, location: { cfi: "epubcfi(/6/4!/4/6)" } };
            await put({
                _wvDomAnchorFromContentPoint: () => ({ cfi: TEXT, position: null, sortIndex: "00001|00000004" }),
                _wvReaderAtt: () => ({ libraryID: 1, itemKey: "WVTESTAA" }),
                _bmReaderUpdatePosition: (_l, _k, _id, u) => { Object.assign(bm, u); saving = true; return save; },
            }, async () => {
                const said = () => { if (saving) over++; };
                wv._wvWireDomPinDrag({ scrollX: 0, scrollY: 0, setTimeout: () => 0 }, d, pin, 100, 200, { _internalReader: { _primaryView: {} } }, bm, said, said);
                send(pin, "pointerdown", 500, 500);
                send(d, "pointermove", 540, 530);
                send(d, "pointerup", 540, 530);
                assert.isOk(await wvT.waitFor(() => saving, 3000, 20), "fixture: the save begun");
                assert.strictEqual(bm.location.cfi, TEXT, "fixture: moved");
                bm.location = { cfi: "epubcfi(/6/4!/4/6)" };   // what the undo does: the same record, its old place
                end();
                assert.isOk(await wvT.waitFor(() => over > 0, 3000, 20), "fixture: the drag over");
            });
            assert.deepEqual(bm.location, { cfi: "epubcfi(/6/4!/4/6)" });
        });

        it("one saved before with both places: a click goes to the text", async function () {
            const went = [], pinned = [];
            await put({
                _wvClearStalePin: () => {}, _wvReaderPushHistoryPoint: () => {},
                _wvDomQuarterPlace: (_v, b) => { went.push(b.location.cfi); return {}; },
                _wvReaderShowEpubPinWhenReady: (_r, cfi) => { pinned.push(cfi); },
                _wvReaderShowSnapshotPin: () => { pinned.push("the image"); return true; },
            }, () => wv._wvNavigateReaderLocation({ _type: "epub", _internalReader: { _primaryView: {} }, navigate: () => { went.push("the image"); } },
                { id: "wv-test", type: "position", viewType: "epub", position: IMAGE, location: { cfi: TEXT } }));
            assert.deepEqual([went, pinned], [[TEXT], [TEXT]]);
        });
    });

    for (const kind of ["PDF", "snapshot"]) {
        it("a " + kind + " split in two: a place bookmarked in the second half has its pin there", async function () {
            att = kind === "PDF" ? await wvT.createTestPDFItem("wv-pin-place") : await wvT.createTestSnapshotItem("wv-pin-place");
            reader = await wvT.openReaderTab(att.id);
            const drawn = (v) => {
                try {
                    if (kind !== "PDF") return !!v._iframeDocument.getElementById("p1");
                    return v._iframeWindow.PDFViewerApplication.pdfViewer._pages[0].renderingState === 3;
                } catch (e) { return false; }
            };
            assert.isOk(await wvT.waitFor(() => drawn(view("_primaryView")), 30000, 50), "fixture: the first half");
            reader._internalReader.toggleHorizontalSplit(true);
            assert.isOk(await wvT.waitFor(() => { const s = view("_secondaryView"); return s && drawn(s) && s._iframe.getBoundingClientRect().height > 50; }, 30000, 50), "fixture: the second half");
            await view("_secondaryView").initializedPromise;
            await wvT.sleep(500); // fixed-wait: both halves laid out again.
            const second = view("_secondaryView"), f = second._iframe.getBoundingClientRect();
            const el = kind === "PDF" ? second._iframeWindow.PDFViewerApplication.pdfViewer._pages[0].div : second._iframeDocument.getElementById("p1");
            const b = el.getBoundingClientRect(), at = { x: f.left + b.left + 60, y: f.top + Math.max(b.top, 0) + (kind === "PDF" ? 60 : b.height / 2) };
            await wv._wvReaderAddCurrentBookmark(reader, reader._iframeWindow.document, at);
            assert.isOk(await wvT.waitFor(() => pinsOf(view("_primaryView")).length + pinsOf(second).length, 5000, 10), "fixture: a pin");
            assert.deepEqual([pinsOf(view("_primaryView")).length, pinsOf(second).length], [0, 1]);
        });
    }
});
