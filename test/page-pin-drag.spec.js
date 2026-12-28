/* global describe, it, before, beforeEach, after, afterEach, assert, Zotero, Components, wvT */

// The pin of an outline entry in a web page can be dragged (2026-12-26). On 1.4.0-dev.350 a press ON the pin took it away, as a
// press elsewhere in the page does (wvWithin did not know the pin through its other wrapper), and the new place was not saved.
describe("Weavero — the pin of a web page can be dragged", function () {
    this.timeout(90000);
    const Cu = Components.utils;
    let wv, win, reader, att, idoc;
    const entry = () => { const d = wv._wvOutlineDoc(att.libraryID, att.key); return ((d && d.entries) || []).find((e) => e.title === "Two"); };
    const place = () => { const e = entry(); return e ? JSON.stringify(e.resolvedPosition || e.position) : null; };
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

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        for (const m of ["_wvOutlineShowDomEntryPin", "_wvOutlineEnsureCurated", "_wvOutlineRevert"]) wvT.method(m);
        win = Zotero.getMainWindow();
        att = await wvT.createTestSnapshotItem("wv-page-pin");
        reader = await wvT.openReaderTab(att.id);
        idoc = reader._iframeWindow.document;
        assert.isOk(await wvT.domViewOf(reader, "third paragraph"), "fixture: the page");
        try { reader._internalReader.toggleSidebar(true); } catch (e) {}
        assert.isOk(await wvT.waitFor(() => idoc.getElementById("viewOutline") && idoc.querySelector(".wv-outline-reader-view"), 20000, 50), "fixture: the outline's view");
    });
    after(async function () {
        wvT.closeReaderTab(reader);
        await wvT.erase(att);
        wvT.pointerAway(win);   // left where the last press was
    });
    beforeEach(async function () {
        const at = (sel) => ({ type: "CssSelector", value: sel, anchor: "point" });
        await wv._wvOutlineEnsureCurated(att.libraryID, att.key, "embedded",
            [{ title: "One", position: at("#h1"), items: [] }, { title: "Two", position: at("#h2"), items: [] }]);
        idoc.getElementById("viewOutline").click();
        await wv._wvReaderRenderOutline(reader, idoc);
        assert.isTrue(wv._wvOutlineShowDomEntryPin(reader, entry(), entry().position, true), "fixture: the pin");
        assert.isOk(await wvT.waitFor(pin, 8000, 30), "fixture: the pin");
    });
    afterEach(async function () {
        await wvT.waitFor(() => { wv._wvPinRemove(page().doc, { force: true }); return !pin(); }, 3000, 100);
        await wv._wvOutlineRevert(att.libraryID, att.key);
    });

    it("dragged along its heading: the new place is saved", async function () {
        const was = place();
        await drag(30, 0);
        assert.isOk(await wvT.waitFor(() => place() !== was, 8000, 30), "saved, from " + was);
        await wvT.sleep(200); // fixed-wait: the drawing that follows the save
    });
    it("a press elsewhere in the page takes the pin away, and saves nothing", async function () {
        const was = place();
        press(page().win, page().doc.querySelector("#p3"));
        assert.isOk(await wvT.waitFor(() => !pin(), 3000, 30), "the pin is gone");
        assert.equal(place(), was);
    });
});
