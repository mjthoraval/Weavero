/* global describe, it, before, beforeEach, after, afterEach, assert, Zotero, Services, Components, PathUtils, IOUtils, wvT */

// The reader's side panels, what the review of 1.4.0 of 31 Dec 2026 found by reading, each on a real reader: a bookmark renamed
// in its row, a bookmark let go on the button of its own list, Tab in the filter popup, the outline of Reading Mode over an
// edited one, a split document, words of another document, the region editor left by Escape, and the annotations list's filter.
// The PDF and its words are made here. The same review's relation of two annotations converted together:
// annotation-convert-related.spec.js; Modified By in a group: reader-filter-names.spec.js.

describe("Weavero — the reader's side panels, review of 31 Dec 2026", function () {
    this.timeout(180000);
    const Cu = Components.utils;
    const SCOPE = "weavero.readerBmScope", SHOW = "weavero.showLibraryBookmarksInReader";
    const HEADS = ["1. Alphahead", "2. Betahead", "3. Gammahead", "4. Deltahead"];
    let wv, att, reader, ir, iwin, idoc;
    const prefsWas = {};

    function pdf() {
        const text = (font, x, y, size, t) => "BT /" + font + " " + size + " Tf " + x + " " + y + " Td (" + t + ") Tj ET\n";
        const o = [], n = HEADS.length, kids = HEADS.map((_h, i) => (3 + i) + " 0 R").join(" ");
        o[1] = "<< /Type /Catalog /Pages 2 0 R /Outlines 20 0 R >>";
        o[2] = "<< /Type /Pages /Kids [" + kids + "] /Count " + n + " >>";
        HEADS.forEach((h, i) => {
            const p = text("F2", 72, 720, 14, h) + ["Drops falling on soft solids spread, splash or bounce depending on the impact speed and the",
                "stiffness of the substrate. We study the first instants of the impact with high-speed imaging"].map((l, k) => text("F1", 72, 698 - 13 * k, 10, l)).join("");
            o[3 + i] = "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 18 0 R /F2 19 0 R >> >> /Contents " + (10 + i) + " 0 R >>";
            o[10 + i] = "<< /Length " + p.length + " >>\nstream\n" + p + "endstream";
            o[21 + i] = "<< /Title (" + h + ") /Parent 20 0 R" + (i ? " /Prev " + (20 + i) + " 0 R" : "") + (i < n - 1 ? " /Next " + (22 + i) + " 0 R" : "") + " /Dest [" + (3 + i) + " 0 R /XYZ 72 735 0] >>";
        });
        o[18] = "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>";
        o[19] = "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>";
        o[20] = "<< /Type /Outlines /First 21 0 R /Last " + (20 + n) + " 0 R /Count " + n + " >>";
        let body = "%PDF-1.4\n", x = "xref\n0 " + o.length + "\n0000000000 65535 f \n";
        for (let i = 1; i < o.length; i++) { x += String(body.length).padStart(10, "0") + " 00000 n \n"; body += i + " 0 obj\n" + (o[i] || "null") + "\nendobj\n"; }
        return body + x + "trailer\n<< /Size " + o.length + " /Root 1 0 R >>\nstartxref\n" + body.length + "\n%%EOF\n";
    }

    const viewer = (v) => v._iframeWindow.PDFViewerApplication.pdfViewer;
    /** The box of `word` as document `d` shows it, or null. */
    function boxOf(d, word) {
        const walk = d.createTreeWalker(d.body, 4 /* text */);
        for (let n = walk.nextNode(); n; n = walk.nextNode()) {
            const at = String(n.data).indexOf(word);
            if (at < 0) continue;
            const r = d.createRange();
            r.setStart(n, at); r.setEnd(n, at + word.length);
            const b = r.getBoundingClientRect();
            if (b.width > 5 && b.height > 5) return b;
        }
        return null;
    }
    const shows = (v, word) => { try { return boxOf(v._iframeWindow.document, word); } catch (e) { return null; } };
    /** The user presses the button on `word` in `view`; `held` runs while it is down. */
    async function press(view, word, held) {
        const w = Cu.unwaiveXrays(view._iframeWindow), u = w.windowUtils;
        const b = await wvT.waitFor(() => shows(view, word), 15000, 50);
        assert.isOk(b, "fixture: the word " + word + " is shown");
        w.focus();
        await wvT.sleep(150);   // fixed-wait: the reader's focus handling, which names the half.
        for (const t of ["mousedown", "mouseup"]) {
            const x = b.left + b.width / 2, y = b.top + b.height / 2;
            if (typeof u.sendMouseEvent === "function") u.sendMouseEvent(t, x, y, 0, 1, 0);
            else w.synthesizeMouseEvent(t, x, y, { button: 0, clickCount: 1 });
            if (held && t === "mousedown") held();
        }
        await wvT.sleep(150);   // fixed-wait: the reader settles the press.
    }
    /** A drag of `from` let go at `part` of the height of `to`, as a real one goes: a drop only where the dragover was taken. */
    function drag(from, to, part = 0.5) {
        assert.isOk(from && to, "fixture: something to drag, and somewhere");
        const b = to.getBoundingClientRect(), dataTransfer = new iwin.DataTransfer();
        const send = (type, el) => {
            const e = new iwin.DragEvent(type, { bubbles: true, cancelable: true, composed: true, dataTransfer, clientX: b.left + Math.min(30, b.width / 2), clientY: b.top + b.height * part });
            el.dispatchEvent(e);
            return e.defaultPrevented;
        };
        send("dragstart", from);
        let taken;
        try { taken = send("dragover", to); if (taken) send("drop", to); }
        finally { send("dragend", from); }
        return taken;
    }
    async function annotation(text, y, by) {
        const a = /** @type {any} */ (new Zotero.Item("annotation"));
        Object.assign(a, { libraryID: att.libraryID, parentID: att.id, annotationType: "highlight", annotationText: text, annotationColor: "#ffd400", annotationPageLabel: "1" });
        a.annotationSortIndex = "00000|" + String(700 - y).padStart(6, "0") + "|00000";
        a.annotationPosition = JSON.stringify({ pageIndex: 0, rects: [[72, y, 160, y + 12]] });
        if (by) a.annotationAuthorName = by;
        await a.saveTx();
        return a;
    }

    before(async function () {
        wv = wvT.plugin();
        for (const m of ["_wvBmStartInlineRename", "_wvReaderRenderBmList", "_wvRfPopupFocusables", "_wvOutlineReorder", "_wvOutlineCurrentPageIndex", "_wvRegionEditorOpen",
            "_wvAnnPaneApply", "_wvAnnPaneHiddenKeys", "_wvReaderApplyHideAnnotations", "_wvOutlineCreateEntry"]) wvT.method(m);
        for (const p of [SCOPE, SHOW]) prefsWas[p] = Services.prefs.prefHasUserValue("extensions.zotero." + p) ? Zotero.Prefs.get(p) : undefined;
        Zotero.Prefs.set(SHOW, true);
        Zotero.Prefs.set(SCOPE, "document");
        const path = PathUtils.join(PathUtils.tempDir, "wv-panels-" + Date.now() + ".pdf");
        await IOUtils.writeUTF8(path, pdf());
        att = await Zotero.Attachments.importFromFile({ file: Zotero.File.pathToFile(path) });
        await IOUtils.remove(path);
        await annotation("WV-TEST one", 640);
        // With a name of its own, as one copied from a group keeps it.
        assert.strictEqual((await annotation("WV-TEST two", 600, "WV-TEST Someone")).annotationAuthorName, "WV-TEST Someone", "fixture: the name is kept");
        reader = await wvT.openReaderTab(att.id);
        assert.isOk(reader, "fixture: the reader");
        ir = Cu.waiveXrays(reader._internalReader); iwin = reader._iframeWindow; idoc = iwin.document;
        assert.isOk(await wvT.waitFor(() => { try { return viewer(ir._primaryView).pagesCount === 4 && shows(ir._primaryView, "Alphahead") && ir._primaryView._annotations.length === 2; } catch (e) { return false; } }, 30000, 50), "fixture: the PDF, its text and its annotations");
        reader._internalReader.toggleSidebar(true);
        assert.isOk(await wvT.waitFor(() => idoc.querySelector(".wv-bm-reader-tab") && idoc.querySelector(".wv-reader-filter-btn"), 20000, 50), "fixture: Weavero's tab and funnel");
    });
    after(async function () {
        for (const p of [SCOPE, SHOW]) { if (prefsWas[p] === undefined) Zotero.Prefs.clear(p); else Zotero.Prefs.set(p, prefsWas[p]); }
        wv._wvBmRowDrag = wv._wvLibRowDrag = null;
        try {
            const doc = wv._bmReaderDoc(att.libraryID, att.key);
            for (const b of doc ? [...doc.local, ...doc.global] : []) await wv._bmReaderRemove(att.libraryID, att.key, b.id);
            wv._wvUndoClear(wv._wvBmUndoScope("rb:" + att.libraryID + ":" + att.key));
        }
        finally {
            wvT.closeReaderTab(reader);
            await wvT.sleep(300);   // fixed-wait: the reader's own closing writes
            await wvT.erase(att);
        }
    });

    describe("a bookmark of This Document", function () {
        const url = (id) => ({ id: "wv-TestPr" + id, type: "url", url: "https://example.org/wv-test-" + id, label: "WV-TEST " + id, created: "2026-01-01T10:00:00.000Z" });
        const tree = (nodes) => nodes.map((n) => (n.type === "folder" ? "F[" + tree(n.children || []) + "]" : String(n.label).replace("WV-TEST ", ""))).join(" ");
        const stored = () => tree(wv._bmReaderDoc(att.libraryID, att.key).global);
        const row = (id) => idoc.querySelector(".wv-bm-reader-row[data-wv-bm-id='wv-TestPr" + id + "']");
        const field = () => /** @type {any} */ (idoc.querySelector(".wv-bm-rename-input"));
        const button = (scope) => idoc.querySelector(".wv-bm-scope-btn[data-scope='" + scope + "']");

        before(async function () {
            await wv._bmInit();
            await wv._bmReaderAdd(att.libraryID, att.key, url("Z"), { allowDuplicate: true });
            idoc.querySelector(".wv-bm-reader-tab").click();
        });
        beforeEach(async function () {
            Zotero.Prefs.set(SCOPE, "document");
            wv._bmReaderDoc(att.libraryID, att.key).global = [{ id: "wv-TestPrF", type: "folder", name: "WV-TEST F", expanded: true, children: [url("A"), url("B")] }, url("C")];
            wv._wvReaderRenderBmList(reader, idoc);
            assert.isOk(await wvT.waitFor(() => row("A") && row("A").getBoundingClientRect().width > 0, 8000, 50), "fixture: the rows in sight");
            assert.strictEqual(stored(), "F[A B] C", "fixture");
        });

        for (const [what, type, more] of [["a click", "click", {}], ["a double click", "dblclick", {}], ["Shift+click", "click", { shiftKey: true }]]) {
            it("being renamed in its row: " + what + " in the field stays in the field", async function () {
                wv._wvBmStartInlineRename(reader, idoc, row("A"), { att: { libraryID: att.libraryID, itemKey: att.key }, entry: wv._bmReaderDoc(att.libraryID, att.key).global[0].children[0] });
                const input = field();
                input.focus();
                assert.strictEqual(idoc.activeElement, input, "fixture: the focus in it");
                input.value = "WV-TEST half ty";
                input.dispatchEvent(new iwin.MouseEvent(type, Object.assign({ bubbles: true, cancelable: true, composed: true, button: 0 }, more)));
                await wvT.sleep(200); // fixed-wait: a field that must not close has nothing to wait for.
                assert.deepEqual([field() === input, idoc.activeElement === input, stored()], [true, true, "F[A B] C"], "[the field is there, it has the focus, nothing saved]");
                input.value = "WV-TEST whole";
                input.dispatchEvent(new iwin.KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
                assert.isOk(await wvT.waitFor(() => !field() && stored() === "F[whole B] C", 5000, 20), "Enter saves it: " + stored());
            });
        }

        it("let go on the button of its own list: refused, and it stays in its folder", async function () {
            assert.isOk(button("document") && button("library"), "fixture: both buttons");
            const taken = drag(row("A"), button("document"));
            await wvT.sleep(300); // fixed-wait: a move that must not come has nothing to wait for.
            assert.deepEqual([taken, stored()], [false, "F[A B] C"], "[taken, the list]");
        });

        it("on the empty part of the list it still goes to the end", async function () {
            assert.isTrue(drag(row("A"), idoc.querySelector(".wv-bm-reader-list").closest(".viewWrapper"), 0.98), "taken");
            assert.isOk(await wvT.waitFor(() => stored() === "F[B] C A", 5000, 20), stored());
        });
    });

    it("the filter popup, no filter set: Tab stops only where the focus can go", async function () {
        wv._wvOpenReaderFilterPopup(reader, idoc, idoc.querySelector(".wv-reader-filter-btn"));
        const popup = await wvT.waitFor(() => idoc.getElementById("wv-reader-filter-popup-v2"), 5000, 20);
        assert.isOk(popup, "fixture: the popup");
        try {
            const stops = wv._wvRfPopupFocusables(popup), stuck = [];
            assert.isAbove(stops.length, 3, "fixture: its controls");
            for (const el of stops) {
                popup.focus();
                wv._wvRfFocusEl(el);
                if (idoc.activeElement !== el) stuck.push(el.className + " \"" + (el.textContent || el.title) + "\"");
            }
            assert.deepEqual(stuck, []);
        }
        finally { wv._wvCloseReaderFilterPopup(idoc); }
    });

    describe("the outline", function () {
        const panel = () => idoc.querySelector("#sidebarContainer.wv-outline-tab-on .wv-outline-reader-view");
        const rows = () => Array.from(panel().querySelectorAll(".wv-outline-row"));
        const doc = () => wv._wvOutlineDoc(att.libraryID, att.key);
        const titles = () => doc().entries.map((e) => e.title);

        before(async function () {
            idoc.getElementById("viewOutline").click();
            assert.isOk(await wvT.waitFor(() => panel() && rows().length >= 4, 20000, 50), "fixture: the outline");
        });
        after(async function () {
            try { await wv._wvOutlineRevert(att.libraryID, att.key); }
            finally { wv._wvUndoClear(wv._wvOutlineUndoScope({ libraryID: att.libraryID, itemKey: att.key })); }
        });

        it("words dragged in from another document make no entry here; this document's do", async function () {
            const was = Object.prototype.hasOwnProperty.call(wv, "_wvOutlineCreateEntry") ? wv._wvOutlineCreateEntry : undefined, got = [];
            wv._wvOutlineCreateEntry = async (_r, _d, title) => { got.push(title); return null; };
            try {
                for (const [text, of] of [["theirs", att.id + 1000], ["ours", att.id], ["unsigned", undefined]]) {
                    const dataTransfer = new iwin.DataTransfer();
                    dataTransfer.setData("zotero/annotation", JSON.stringify([{ type: "highlight", text, attachmentItemID: of, position: { pageIndex: 0, rects: [[72, 698, 160, 710]] } }]));
                    panel().dispatchEvent(new iwin.DragEvent("drop", { bubbles: true, cancelable: true, dataTransfer }));
                }
                await wvT.sleep(100); // fixed-wait: an entry that must not come has nothing to wait for.
            }
            finally { if (was) wv._wvOutlineCreateEntry = was; else delete wv._wvOutlineCreateEntry; }
            assert.deepEqual(got, ["ours", "unsigned"]);
        });

        it("Reading Mode's own outline in front of an edited one: a heading dragged there moves nothing in the edited one", async function () {
            const src = await wv._wvOutlineForCopy(reader);
            await wv._wvOutlineEnsureCurated(att.libraryID, att.key, src.source || "extracted", src.tree);
            doc().entries.unshift({ id: "wv-TestPrOl", title: "WV-TEST mine", indentLevel: 0, position: { pageIndex: 0, rects: [[72, 760, 100, 772]] } });
            const before = titles();
            try {
                await ir._setReadingMode(true, true);
                assert.isOk(await wvT.waitFor(() => wv._wvOutlineRmEntries(reader).length >= 4, 60000, 100), "fixture: Reading Mode's outline");
                reader._wvOutlineViewSource = "rm";
                await wv._wvReaderRenderOutline(reader, idoc);
                assert.isOk(await wvT.waitFor(() => rows().length >= 4 && rows().every((r) => r._wvOl && !r._wvOl.curatedView), 10000, 50), "fixture: it is the one shown");
                drag(rows()[3], rows()[1], 0.1);
                await wvT.sleep(500); // fixed-wait: a move that must not come has nothing to wait for.
                assert.deepEqual(titles(), before);
            }
            finally {
                await ir._setReadingMode(true, false);
                await wvT.waitFor(() => !wv._wvReadingModeActive(reader), 10000, 50);
            }
            // The same choice left behind by Reading Mode: the edited outline is the one shown, and a drag moves its entries.
            reader._wvOutlineViewSource = "rm";
            await wv._wvReaderRenderOutline(reader, idoc);
            assert.isOk(await wvT.waitFor(() => rows().length === before.length && rows().every((r) => r._wvOl && r._wvOl.curatedView), 10000, 50), "fixture: the edited outline again");
            drag(rows()[3], rows()[1], 0.1);
            const moved = [before[0], before[3], before[1], before[2], ...before.slice(4)];
            assert.isOk(await wvT.waitFor(() => titles().join() === moved.join(), 5000, 50), "moved: " + titles().join(" | "));
        });
    });

    describe("the document split in two", function () {
        const page = async (v, n) => { viewer(v).currentPageNumber = n; assert.isOk(await wvT.waitFor(() => viewer(v).currentPageNumber === n && shows(v, HEADS[n - 1].slice(3)), 10000, 50), "fixture: page " + n); };
        const inHalf = async (v, n, first) => {
            await press(v, HEADS[n - 1].slice(3));
            assert.isOk(await wvT.waitFor(() => (ir._state.primary !== false) === first, 5000, 50), "fixture: the user is in the " + (first ? "first" : "second") + " half");
        };
        before(async function () {
            ir.toggleHorizontalSplit(true);
            assert.isOk(await wvT.waitFor(() => shows(ir._secondaryView, "head"), 30000, 50), "fixture: the second half");
            await wvT.sleep(800);   // fixed-wait: both halves laid out again.
        });
        after(async function () {
            ir.disableSplitView();
            await wvT.waitFor(() => !ir._secondaryView, 5000, 50);
        });

        it("Top of Page is the page of the half the user is in", async function () {
            await page(ir._primaryView, 1);
            await page(ir._secondaryView, 3);
            await inHalf(ir._secondaryView, 3, false);
            assert.strictEqual(wv._wvOutlineCurrentPageIndex(reader), 2, "in the second half");
            await inHalf(ir._primaryView, 1, true);
            assert.strictEqual(wv._wvOutlineCurrentPageIndex(reader), 0, "in the first half");
        });

        it("Reading Mode in the second half only, the user in the first: the first half's page", async function () {
            try {
                await ir._setReadingMode(false, true);
                assert.isOk(await wvT.waitFor(() => { const v = ir._secondarySDTView; return ir._state.secondaryReadingModeEnabled && !ir._state.readingModeLoading && v && shows(v, "Alphahead"); }, 60000, 100), "fixture: Reading Mode in the second half");
                await page(ir._primaryView, 4);
                await inHalf(ir._primaryView, 4, true);
                assert.strictEqual(wv._wvOutlineCurrentPageIndex(reader), 3);
            }
            finally {
                await ir._setReadingMode(false, false);
                await wvT.waitFor(() => !wv._wvReadingModeActive(reader), 10000, 50);
            }
        });
    });

    it("the region editor closed by Escape while a handle is held: words can be selected again", async function () {
        const v = ir._primaryView, w = v._iframeWindow, d = w.document;
        viewer(v).currentPageNumber = 1;
        const begun = async () => { let got = false; await press(v, "Alphahead", () => { got = !!v.action; }); return got; };
        assert.isTrue(await begun(), "fixture: a press on a word begins a selection");
        await wv._wvRegionEditorOpen(reader, idoc, { pageIndex: 0, rects: [[72, 698, 160, 710]] }, { editorId: "wv-panels", onCommit() {} });
        const handle = await wvT.waitFor(() => d.querySelector(".wv-region-editor .wv-region-handle"), 5000, 50);
        assert.isOk(handle, "fixture: the editor");
        handle.dispatchEvent(new w.PointerEvent("pointerdown", Cu.cloneInto({ bubbles: true, cancelable: true, composed: true, button: 0, buttons: 1, pointerId: 1, isPrimary: true }, w)));
        d.body.dispatchEvent(new w.KeyboardEvent("keydown", Cu.cloneInto({ key: "Escape", bubbles: true, cancelable: true }, w)));
        assert.isNotOk(d.querySelector(".wv-region-editor"), "fixture: closed");
        // The button let go, the handle gone from under it: the reader hears of it, and waits for it before the next press.
        d.body.dispatchEvent(new w.PointerEvent("pointerup", Cu.cloneInto({ bubbles: true, cancelable: true, composed: true, button: 0, buttons: 0, pointerId: 1, isPrimary: true }, w)));
        assert.isTrue(await begun(), "a press on a word begins a selection");
    });

    describe("the annotations list's own filter", function () {
        const setPane = async (patch) => { Object.assign(wv._wvAnnPaneState(reader), patch); await wv._wvAnnPaneApply(reader); };
        const drawn = () => ir._primaryView._annotations.length;
        const cards = () => idoc.querySelectorAll("#annotationsView .annotation[data-sidebar-annotation-id]").length;
        before(async function () {
            idoc.getElementById("viewAnnotations").click();
            assert.isOk(await wvT.waitFor(() => cards() === 2 && drawn() === 2, 10000, 50), "fixture: both annotations: " + cards() + ", " + drawn());
        });
        afterEach(async function () {
            wv._wvReaderApplyHideAnnotations(reader, false);
            await wv._wvAnnPaneClear(reader);
            assert.isOk(await wvT.waitFor(() => cards() === 2 && drawn() === 2, 10000, 50), "both annotations again: " + cards() + ", " + drawn());
        });

        it("with the annotations hidden in the reader, those left out of the list stay hidden on the page", async function () {
            wv._wvReaderApplyHideAnnotations(reader, true);
            assert.isOk(await wvT.waitFor(() => drawn() === 0, 5000, 20), "fixture: hidden");
            await setPane({ types: ["note"] });
            assert.isOk(await wvT.waitFor(() => cards() === 0, 10000, 50), "fixture: none in the list");
            await wvT.sleep(400); // fixed-wait: a drawing that must not come has nothing to wait for.
            assert.strictEqual(drawn(), 0, "on the page");
            wv._wvReaderApplyHideAnnotations(reader, false);
            assert.isOk(await wvT.waitFor(() => drawn() === 2, 5000, 20), "shown again, the list's own filter leaves the page alone: " + drawn());
            assert.strictEqual(cards(), 0, "and still filters the list");
        });

        it("the document split while they are hidden: once shown again, the list's own filter leaves both halves alone", async function () {
            wv._wvReaderApplyHideAnnotations(reader, true);
            ir.toggleHorizontalSplit(true);
            try {
                const second = await wvT.waitFor(() => ir._secondaryView, 20000, 20);
                assert.isOk(second, "fixture: the second half");
                await second.initializedPromise;
                const both = () => [drawn(), second._annotations.length].join();
                assert.isOk(await wvT.waitFor(() => both() === "0,0", 5000, 20), "fixture: hidden in both: " + both());
                await setPane({ types: ["note"] });
                assert.isOk(await wvT.waitFor(() => cards() === 0, 10000, 50), "fixture: none in the list");
                await wvT.sleep(400); // fixed-wait: a drawing that must not come has nothing to wait for.
                assert.strictEqual(both(), "0,0", "still hidden in both");
                wv._wvReaderApplyHideAnnotations(reader, false);
                await wvT.waitFor(() => both() === "2,2", 5000, 20);
                assert.strictEqual(both(), "2,2", "[first half, second half]");
            }
            finally {
                ir.disableSplitView();
                await wvT.waitFor(() => !ir._secondaryView, 5000, 50);
            }
        });

        for (const [what, key] of [["Modified By", "modifiedBy"], ["Added By", "addedBy"], ["not Added By", "addedByExcl"]]) {
            it("a default that names a person, " + what + ", in My Library, where the popup shows no such row: it leaves nothing out", async function () {
                await setPane({ [key]: ["WV-TEST Someone"] });
                await wvT.sleep(400); // fixed-wait: a list that must not empty has nothing to wait for.
                assert.deepEqual([wv._wvAnnPaneHiddenKeys(reader), cards()], [[], 2], "[left out, in the list]");
            });
        }
    });

    // Last, and in a group of its own: a suite's own cases run before its groups, and this one closes a tab.
    describe("the filter popup of a tab that is closed", function () {
        it("a tab closed with its filter popup open: the main window has its keys back", async function () {
            const win = Zotero.getMainWindow();
            /** Whether the window's own Alt (its menu bar) is taken away. */
            const taken = () => {
                const e = new win.KeyboardEvent("keydown", { key: "Alt", altKey: true, bubbles: true, cancelable: true });
                win.document.documentElement.dispatchEvent(e);
                return e.defaultPrevented;
            };
            assert.isFalse(taken(), "fixture: nobody takes it");
            const other = await wvT.createTestPDFItem("wv-panels-gone");
            let r = null;
            try {
                r = await wvT.openReaderTab(other.id);
                const d = r._iframeWindow.document;
                wv._wvOpenReaderFilterPopup(r, d, d.querySelector(".toolbar") || d.body);
                assert.isOk(await wvT.waitFor(() => d.getElementById("wv-reader-filter-popup-v2"), 5000, 20), "fixture: the popup");
                assert.isTrue(taken(), "fixture: taken while the popup is open");
                wvT.closeReaderTab(r);
                r = null;
                await wvT.waitFor(() => !taken(), 5000, 50);
                assert.isFalse(taken(), "Alt is the window's again");
            }
            finally {
                if (r) wvT.closeReaderTab(r);
                await wvT.sleep(300);   // fixed-wait: the reader's own closing writes
                await wvT.erase(other);
            }
        });
    });
});
