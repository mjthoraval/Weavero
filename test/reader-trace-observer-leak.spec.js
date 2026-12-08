/* global describe, it, before, after, assert, Zotero, wvT */

// The reader page's edit trace lets go of the plugin at teardown (master, 2026-12-07, from a read of reader.ts:
// `traceContent` made one MutationObserver per annotation comment's `.content` and never disconnected them).
//
// Each observer's callback called the instance's `_dbg`, so every reload left the old instance alive in each
// open reader page, held by one observer per comment, for as long as the page lived -- and the next reload added
// another set (it fits the readiness growth MJT saw over three reloads on 2026-12-06: 7.4 -> 9.3 -> 11.7 s).
// Since loadfx the trace is ONE observer per page, kept in the page's record (`_readerObservers`) and
// disconnected by `_wvReaderPageTeardown`, the path every reload and disable takes for each open reader.
//
// The check: an annotation with a comment in an open reader; the instance's `_dbg` recorded (an own property,
// deleted after). A change in the comment's `.content` reaches the trace while the page is wired (the fixture);
// after `_wvReaderPageTeardown(reader)` the same change must reach nothing of the instance.
// FAILS on 1.3.0-citetab.12 (the trace still logs after the teardown).

describe("Weavero — a reader page's edit trace lets go of the plugin at teardown", function () {
    this.timeout(120000);
    let att, ann, reader, idoc, p;
    const CONTENT_SEL = ".annotation-row .comment .content, .annotation .comment .content";

    before(async function () {
        p = wvT.plugin();
        if (!p) wvT.absent("plugin");
        wvT.method("_wvReaderPageTeardown");
        att = await wvT.createTestPDFItem("wv-trace-leak");
        ann = /** @type {any} */ (new Zotero.Item("annotation"));
        ann.libraryID = att.libraryID;
        ann.parentID = att.id;
        ann.annotationType = "highlight";
        ann.annotationText = "wv trace leak";
        ann.annotationComment = "a comment the trace observes";
        ann.annotationColor = "#ffd400";
        ann.annotationPageLabel = "1";
        ann.annotationSortIndex = "00000|000550|00000";
        ann.annotationPosition = JSON.stringify({ pageIndex: 0, rects: [[20, 150, 150, 162]] });
        await ann.saveTx();
        reader = await wvT.openReaderTab(att.id);
        if (!reader) throw new Error("reader did not open");
        try { reader._internalReader.toggleSidebar(true); } catch (e) {}
        try { reader._internalReader.setSidebarView("annotations"); } catch (e) {}
        idoc = reader._iframeWindow.document;
        await wvT.waitFor(() => !!idoc.querySelector(CONTENT_SEL), 30000, 100);
        // The page wired by this instance (its record), and the trace's first pass done.
        await wvT.waitFor(() => !!(p._readerObservers && p._readerObservers.get(reader)), 15000, 100);
        await wvT.sleep(500);   // fixed-wait: the sidebar's first scans (rAF, 80 ms debounce) pass the comment to the trace
    });

    after(async function () {
        try { delete p._dbg; } catch (e) {}
        try { delete p._getDebug; } catch (e) {}
        try { wvT.closeReaderTab(reader); } catch (e) {}
        await wvT.erase(ann, att);
    });

    /** Change the comment's text node and back; the trace's lines it caused. */
    const poke = async (seen) => {
        const c = idoc.querySelector(CONTENT_SEL);
        assert.ok(c, "the comment's .content is in the sidebar");
        const n0 = seen.length;
        const t = idoc.createTextNode(" ");
        c.appendChild(t);
        await wvT.sleep(50);   // the observers' microtask and a task after it
        t.remove();
        await wvT.sleep(50);
        return seen.slice(n0).filter(s => s.indexOf("[Weavero][edit] content-mutation") >= 0);
    };

    it("after _wvReaderPageTeardown, a change in a comment reaches nothing of the instance", async function () {
        const seen = [];
        // Debug output on for the instance (the trace builds its lines only then), its lines recorded.
        p._getDebug = function () { return true; };
        p._dbg = function (msg) { seen.push(String(msg)); };
        const wired = await poke(seen);
        assert.isAbove(wired.length, 0, "fixture: while the page is wired, a change in a comment reaches the edit trace");
        p._wvReaderPageTeardown(reader);
        const after = await poke(seen);
        assert.deepEqual(after, [], "nothing of the instance hears the page after its teardown: " + after.slice(0, 3).join(" | "));
    });
});
