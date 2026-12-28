/* global describe, it, before, beforeEach, after, afterEach, assert, Zotero, Components, wvT */

// An outline entry whose place in the document is edited keeps its level in the outline (J11, found by reading 2026-12-26). It
// was filed again as a NEW entry is, at the level of the entry above it: a chapter whose pin was moved by a hair became a
// sub-section of the chapter before, its own sub-sections one deeper. Real drags of the pin, invented headings.
describe("Weavero — an outline entry keeps its level when its place is edited", function () {
    this.timeout(90000);
    const Cu = Components.utils;
    let wv, win, reader, att, idoc, iwin;
    const entries = () => { const d = wv._wvOutlineDoc(att.libraryID, att.key); return (d && d.entries) || []; };
    const indexOf = (title) => entries().findIndex((e) => e.title === title);
    const place = (title) => { const e = entries()[indexOf(title)]; return e ? JSON.stringify(e.resolvedPosition || e.position) : null; };
    const shape = () => entries().map((e) => "> ".repeat(e.indentLevel || 0) + e.title);
    const scope = () => wv._wvOutlineUndoScope({ libraryID: att.libraryID, itemKey: att.key });
    const page = () => {
        const v = Cu.waiveXrays(reader._internalReader)._primaryView;
        return { doc: v._iframeWindow.document, win: Cu.unwaiveXrays(v._iframeWindow) };
    };
    const pin = () => page().doc.querySelector(".wv-reader-pin");

    /** A trusted mouse event at a point of the window `w`. */
    function mouse(w, type, x, y, held) {
        const u = w.windowUtils;
        if (typeof u.sendMouseEvent === "function") u.sendMouseEvent(type, x, y, 0, type === "mousemove" ? 0 : 1, 0, false, 0, 1, false, false, held);
        else w.synthesizeMouseEvent(type, x, y, { button: 0, clickCount: type === "mousemove" ? 0 : 1, buttons: held });
    }
    function press(w, el) {
        const r = el.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
        mouse(w, "mousemove", x, y, 0); mouse(w, "mousedown", x, y, 1); mouse(w, "mouseup", x, y, 0);
    }
    /** The pin in sight, once it is still, taken by its head, moved by `dx`, `dy` pixels and let go. */
    async function drag(dx, dy) {
        let last = "";
        const still = await wvT.waitFor(() => {
            const b = pin() && pin().getBoundingClientRect(), now = b ? [b.left, b.top, b.width].join() : "", same = !!now && now === last;
            last = now;
            return same && pin().contains(page().doc.elementFromPoint(b.left + b.width / 2, b.top + 10));
        }, 5000, 100);
        const all = Array.from(page().doc.querySelectorAll(".wv-reader-pin")), b0 = pin() && pin().getBoundingClientRect();
        const under = b0 && page().doc.elementFromPoint(b0.left + b0.width / 2, b0.top + 10);
        assert.isOk(still, "fixture: the pin still, and under the pointer (" + all.length + " pins, at " + last + "; there: " + (under && (under.localName + "." + under.className)) + ")");
        const w = page().win, r = pin().getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + 10;
        mouse(w, "mousemove", x, y, 0);
        mouse(w, "mousedown", x, y, 1);
        for (const f of [0.4, 0.8, 1]) mouse(w, "mousemove", x + dx * f, y + dy * f, 1);
        mouse(w, "mouseup", x + dx, y + dy, 0);
    }
    async function open(type, text) {
        att = await wvT[{ pdf: "createTestPDFItem", snapshot: "createTestSnapshotItem", epub: "createTestEPUBItem" }[type]]("wv-level");
        reader = await wvT.openReaderTab(att.id);
        iwin = reader._iframeWindow; idoc = iwin.document;
        if (type === "pdf") assert.isOk(await wvT.waitFor(() => { try { return wv._wvPdfPageViewReady(reader, 0); } catch (e) { return false; } }, 30000, 100), "fixture: the page");
        else assert.isOk(await wvT.domViewOf(reader, text), "fixture: the page");
        try { reader._internalReader.toggleSidebar(true); } catch (e) {}
        assert.isOk(await wvT.waitFor(() => idoc.getElementById("viewOutline") && idoc.querySelector(".wv-outline-reader-view"), 20000, 50), "fixture: the outline's view");
    }
    async function outline(tree) {
        await wv._wvOutlineEnsureCurated(att.libraryID, att.key, "embedded", tree, { ownStep: true });
        wv._wvUndoClear(scope());
        idoc.getElementById("viewOutline").click();
        await wv._wvReaderRenderOutline(reader, idoc);
        idoc.querySelectorAll(".wv-readingmode-note").forEach((n) => n.remove());   // the case before said it too
        assert.isOk(await wvT.waitFor(() => { const r = idoc.querySelector(".wv-outline-row"); return r && r.getBoundingClientRect().width > 0; }, 8000, 50), "fixture: the outline in sight");
    }
    async function clean() {
        // The pin a drag draws again may come a moment later: none for the next case.
        await wvT.waitFor(() => { wv._wvPinRemove(page().doc, { force: true }); return !pin(); }, 3000, 100);
        await wv._wvOutlineRevert(att.libraryID, att.key);
        wv._wvUndoClear(scope());
    }
    async function close() {
        wvT.closeReaderTab(reader);
        await wvT.erase(att);
        wvT.pointerAway(win);   // left where the last press was
    }
    /** The new place of `title` saved, and the outline filed again. */
    async function saved(title, was) {
        assert.isOk(await wvT.waitFor(() => place(title) !== was && wv._wvUndoPeek(scope()).undo, 8000, 30), "saved, from " + was);
        await wvT.sleep(200); // fixed-wait: the drawing that follows the save
    }

    before(function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        for (const m of ["_wvOutlineShowEntryPin", "_wvOutlineEditPinPosition", "_wvOutlineBeginSelectRegion", "_wvOutlineShowDomEntryPin", "_wvOutlineEnsureCurated"]) wvT.method(m);
        win = Zotero.getMainWindow();
    });

    describe("in a PDF", function () {
        const at = (y) => ({ pageIndex: 0, rects: [[60, y, 60, y]], anchor: "point" });
        const leaf = (title, y) => ({ title, position: at(y), items: [] });
        const BEFORE = ["4 Results", "> 4.1 Small drops", "> 4.2 Large drops", "5 Conclusion", "> 5.1 Outlook", "References"];
        /** The height of `pt` points of the page (200 points high) on the screen. */
        const px = (pt) => page().doc.querySelector(".page").getBoundingClientRect().height * pt / 200;
        before(async function () { await open("pdf"); });
        after(async function () { await close(); });
        beforeEach(async function () {
            await outline([
                { title: "4 Results", position: at(160), items: [leaf("4.1 Small drops", 135), leaf("4.2 Large drops", 110)] },
                { title: "5 Conclusion", position: at(85), items: [leaf("5.1 Outlook", 60)] },
                leaf("References", 35)]);
            assert.deepEqual(shape(), BEFORE, "fixture");
        });
        afterEach(clean);
        async function show(title) {
            const e = entries()[indexOf(title)];
            // A page drawn anew takes its pin away (1.3 on Zotero 11, after an undo): once more then.
            for (let n = 0; n < 4; n++) {
                wv._wvOutlineShowEntryPin(reader, idoc, att.libraryID, att.key, e.id, e.position);
                assert.isOk(await wvT.waitFor(pin, 8000, 30), "fixture: the pin");
                await wvT.sleep(300); // fixed-wait: it must still be there
                if (pin()) return;
            }
            assert.fail("fixture: the pin does not stay");
        }
        async function edit(title) {
            const i = indexOf(title);
            wv._wvOutlineEditPinPosition(reader, idoc, entries()[i], i, true);
            const done = await wvT.waitFor(() => page().doc.querySelector(".wv-reader-pin-approve"), 8000, 30);
            assert.isOk(done, "fixture: the pin with Done");
        }
        const done = () => press(page().win, page().doc.querySelector(".wv-reader-pin-approve"));

        it("the pin of a chapter dragged by 3 points: the outline is as it was, and one undo brings the pin back", async function () {
            const was = place("5 Conclusion");
            await show("5 Conclusion");
            await drag(14, px(3));
            await saved("5 Conclusion", was);
            const moved = shape();
            await wv._wvUndo(scope());
            assert.deepEqual(shape(), BEFORE, "after one undo");
            assert.equal(place("5 Conclusion"), was);
            assert.deepEqual(moved, BEFORE);
        });

        it("Edit Position, its pin moved by 3 points, Done: the outline is as it was", async function () {
            const was = place("5 Conclusion");
            await edit("5 Conclusion");
            await drag(14, px(3));
            done();
            await saved("5 Conclusion", was);
            assert.deepEqual(shape(), BEFORE);
        });

        it("Edit Position and Done, nothing moved: the outline is as it was", async function () {
            await edit("5 Conclusion");
            done();
            assert.isOk(await wvT.waitFor(() => Array.from(idoc.querySelectorAll(".wv-readingmode-note")).some((n) => n.textContent.includes("Pin position saved.")), 8000, 20), "said");
            assert.deepEqual(shape(), BEFORE);
        });

        it("Edit Position and Done, nothing moved, other entries at the very same place: the order is as it was", async function () {
            await clean();
            const all = ["Preface", "One", "Two", "Three", "Last"];
            await outline(all.map((t, i) => leaf(t, i === 0 ? 150 : i === 4 ? 50 : 100)));
            for (const t of ["One", "Two", "Three"]) {
                idoc.querySelectorAll(".wv-readingmode-note").forEach((n) => n.remove());
                await edit(t);
                done();
                assert.isOk(await wvT.waitFor(() => Array.from(idoc.querySelectorAll(".wv-readingmode-note")).some((n) => n.textContent.includes("Pin position saved.")), 8000, 20), "said, for " + t);
                assert.deepEqual(shape(), all, "after " + t);
            }
        });

        it("a selected text taken as the target, at the same place: the outline is as it was", async function () {
            const was = place("5 Conclusion"), i = indexOf("5 Conclusion");
            wv._wvOutlineArmSelectRegion = (_r, _d, then) => then({ position: { pageIndex: 0, rects: [[60, 80, 120, 90]] } });
            try {
                await wv._wvOutlineBeginSelectRegion(reader, idoc, entries()[i], i, true);
                await saved("5 Conclusion", was);
            }
            finally { delete wv._wvOutlineArmSelectRegion; }
            assert.deepEqual(shape(), BEFORE);
        });

        it("a chapter dragged between two sections of another joins them, its own section below it; one undo takes it all back", async function () {
            const was = place("5 Conclusion");
            await show("5 Conclusion");
            await drag(14, -px(37));   // from 85 to 122: between 4.1 and 4.2
            await saved("5 Conclusion", was);
            assert.deepEqual(shape(), ["4 Results", "> 4.1 Small drops", "> 5 Conclusion", "> > 5.1 Outlook", "> 4.2 Large drops", "References"]);
            await wv._wvUndo(scope());
            assert.deepEqual(shape(), BEFORE, "after one undo");
            assert.equal(place("5 Conclusion"), was);
        });

        it("a chapter dragged after another chapter and its sections stays a chapter", async function () {
            const was = place("References");
            await show("References");
            await drag(14, -px(62));   // from 35 to 97: after 4.2, before 5
            await saved("References", was);
            assert.deepEqual(shape(), ["4 Results", "> 4.1 Small drops", "> 4.2 Large drops", "References", "5 Conclusion", "> 5.1 Outlook"]);
        });

        it("a section dragged after the last chapter stays a section, under it", async function () {
            const was = place("4.2 Large drops");
            await show("4.2 Large drops");
            await drag(14, px(90));   // from 110 to 20
            await saved("4.2 Large drops", was);
            assert.deepEqual(shape(), ["4 Results", "> 4.1 Small drops", "5 Conclusion", "> 5.1 Outlook", "References", "> 4.2 Large drops"]);
        });
    });

    describe("in a PDF, entries that name a page and no place on it", function () {
        const page1 = (title, anchor) => ({ title, position: { pageIndex: 0, anchor }, items: [] });
        const BEFORE = ["Cover", "Preface", "Results", "Notes", "Index"];
        let ask = null;
        before(async function () { await open("pdf"); ask = wv._wvOutlineEditPositionDialog; });
        after(async function () { wv._wvOutlineEditPositionDialog = ask; await close(); });
        beforeEach(async function () {
            await outline([page1("Cover", "top"), page1("Preface", "top"), { title: "Results", position: { pageIndex: 0, rects: [[60, 100, 60, 100]], anchor: "point" }, items: [] },
                page1("Notes", "bottom"), page1("Index", "bottom")]);
            assert.deepEqual(shape(), BEFORE, "fixture");
        });
        afterEach(clean);
        for (const [title, bottom] of [["Cover", false], ["Preface", false], ["Notes", true], ["Index", true]]) {
            it("Edit Position on " + title + ", the same page and side chosen: the order is as it was", async function () {
                wv._wvOutlineEditPositionDialog = async () => ({ page: 1, bottom });
                const i = indexOf(title);
                await wv._wvOutlineEditPosition(reader, idoc, entries()[i], i, true);
                assert.deepEqual(shape(), BEFORE);
            });
        }
        it("Edit Position on Results, nothing moved: it stays before the ones at the page's bottom", async function () {
            const e = entries()[indexOf("Results")];
            await wv._wvOutlineReplaceByPosition(reader, idoc, att.libraryID, att.key, e.id);
            assert.deepEqual(shape(), BEFORE);
        });
        it("Cover sent to the page's bottom: it does move, after the others there", async function () {
            wv._wvOutlineEditPositionDialog = async () => ({ page: 1, bottom: true });
            await wv._wvOutlineEditPosition(reader, idoc, entries()[0], 0, true);
            assert.deepEqual(shape(), ["Preface", "Results", "Notes", "Index", "Cover"]);
        });
    });

    describe("in an EPUB", function () {
        const BEFORE = ["Chapter One", "> Its first paragraph", "Its second"];
        let at = null;
        before(async function () {
            await open("epub", "WV-TEST chapter one");
            const v = Cu.waiveXrays(reader._internalReader)._primaryView;
            at = (id) => {
                const r = page().doc.getElementById(id).getBoundingClientRect(), a = wv._wvDomAnchorFromContentPoint(v, r.left + 8, r.top + Math.min(12, r.height / 2));
                assert.isOk(a && a.selector && a.selector.conformsTo, "fixture: a place in the book, as Weavero saves it");
                return Object.assign(JSON.parse(JSON.stringify(a.selector)), { anchor: "point" });
            };
        });
        after(async function () { await close(); });
        afterEach(clean);
        it("the pin of an entry dragged along its line: the new place is saved, the outline as it was", async function () {
            await outline([{ title: "Chapter One", position: at("ch1-h"), items: [{ title: "Its first paragraph", position: at("c1p1"), items: [] }] },
                { title: "Its second", position: at("c1p2"), items: [] }]);
            assert.deepEqual(shape(), BEFORE, "fixture");
            const title = "Its first paragraph", was = place(title), e = entries()[indexOf(title)];
            assert.isTrue(wv._wvOutlineShowDomEntryPin(reader, e, e.position, true), "fixture: the pin");
            assert.isOk(await wvT.waitFor(pin, 8000, 30), "fixture: the pin");
            await drag(60, 0);
            await saved(title, was);
            assert.deepEqual(shape(), BEFORE);
            const now = entries()[indexOf(title)];
            assert.isTrue(wv._wvOutlineShowDomEntryPin(reader, now, now.position, true), "the pin is drawn again at the place saved");
        });
    });

    describe("in a web page's snapshot", function () {
        const at = (sel) => ({ type: "CssSelector", value: sel, anchor: "point" });
        const BEFORE = ["One", "> One, first", "Two", "> Two, first", "Three"];
        before(async function () { await open("snapshot", "third paragraph"); });
        after(async function () { await close(); });
        beforeEach(async function () {
            await outline([
                { title: "One", position: at("#h1"), items: [{ title: "One, first", position: at("#p1"), items: [] }] },
                { title: "Two", position: at("#h2"), items: [{ title: "Two, first", position: at("#p2"), items: [] }] },
                { title: "Three", position: at("#p3"), items: [] }]);
            assert.deepEqual(shape(), BEFORE, "fixture");
        });
        afterEach(clean);
        it("the pin of a chapter dragged along its own heading: the outline is as it was", async function () {
            const was = place("Two"), e = entries()[indexOf("Two")];
            assert.isTrue(wv._wvOutlineShowDomEntryPin(reader, e, e.position, true), "fixture: the pin");
            assert.isOk(await wvT.waitFor(pin, 8000, 30), "fixture: the pin");
            await drag(30, 0);
            await saved("Two", was);
            assert.deepEqual(shape(), BEFORE);
        });
        it("a press elsewhere in the page takes the pin away, and saves nothing", async function () {
            const was = place("Two"), e = entries()[indexOf("Two")];
            assert.isTrue(wv._wvOutlineShowDomEntryPin(reader, e, e.position, true), "fixture: the pin");
            assert.isOk(await wvT.waitFor(pin, 8000, 30), "fixture: the pin");
            press(page().win, page().doc.querySelector("#p3"));
            assert.isOk(await wvT.waitFor(() => !pin(), 3000, 30), "the pin is gone");
            assert.equal(place("Two"), was);
        });
    });
});
