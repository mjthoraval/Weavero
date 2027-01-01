/* global describe, it, before, after, afterEach, assert, Zotero, Components, IOUtils, PathUtils, wvT */

// Delete erases what is selected in Zotero's reader. An annotation our filter hides stayed selected there when no press and no focus came
// between: dropped on a crossed-out color from the page, or hidden as the filter ran again after a change made elsewhere (2027-01-01). A press
// in the strip or in the funnel's popup moves the focus, and Zotero then deselects everything by itself: so the presses here are Gecko's.
// A local group of the runner's throwaway profile; annotations made for each case.
describe("Weavero — an annotation the filter hides is no longer selected: Delete leaves it", function () {
    this.timeout(120000);
    const Y = "#ffd400", R = "#ff6666", P = "#a28ae5", PREFS = ["hideNativeAnnSelector", "enableReaderAnnFilter"];
    const saved = {};
    let group, att, reader, keys, asked;
    const idoc = () => reader._iframeWindow.document;
    const ir = () => Components.utils.waiveXrays(reader._internalReader);
    const numbers = (ids) => ids.map((k) => keys.indexOf(String(k)) + 1).sort().join("");
    const listed = () => numbers(Array.from(ir()._state.annotations || []).filter((a) => !a._hidden).map((a) => a.id));
    const selected = () => numbers(Array.from(ir()._state.selectedAnnotationIDs));
    const item = (n) => /** @type {any} */ (Zotero.Items.getByLibraryAndKey(group.libraryID, keys[n - 1]));
    /** Still in the library, and not in the bin. */
    const there = () => numbers(keys.filter((_k, i) => { const a = item(i + 1); return a && !a.deleted; }));
    /** A press of the mouse through Gecko: its pointer events, focus and all, as the user's. */
    const press = async (el, o = {}) => {
        assert.isOk(el, "fixture: something to press: " + (o.what || "nothing found"));
        if (!o.still) { el.scrollIntoView({ block: "nearest" }); await wvT.sleep(60); }   // fixed-wait: scrolled
        const w = Components.utils.unwaiveXrays(el.ownerDocument.defaultView), u = w.windowUtils, r = el.getBoundingClientRect(), x = r.left + (o.x || r.width / 2), y = r.top + (o.y || r.height / 2), m = (o.alt ? 1 : 0) + (o.ctrl ? 2 : 0);
        for (const type of ["mousemove", "mousedown", "mouseup"]) {
            const n = type === "mousemove" ? 0 : 1;
            if (typeof u.sendMouseEvent === "function") u.sendMouseEvent(type, x, y, 0, n, m);
            else w.synthesizeMouseEvent(type, x, y, { button: 0, clickCount: n, modifiers: m });
        }
        await wvT.sleep(150);   // fixed-wait: what the press does is done
    };
    const rowOf = (n) => idoc().querySelector('[data-sidebar-annotation-id="' + keys[n - 1] + '"]');
    /** Chosen in the list, as a user does: a click, then Ctrl+clicks. */
    const select = async (...ns) => {
        assert.isOk(await wvT.waitFor(() => ns.every(rowOf), 10000, 50), "fixture: the rows are drawn"); await wvT.sleep(300);   // fixed-wait: and at their place
        for (const [i, n] of ns.entries()) await press(rowOf(n), { x: 14, y: 10, ctrl: i > 0 });
        assert.strictEqual(selected(), ns.join(""), "fixture: selected by presses in the list");
    };
    /** Chosen on the page itself, by a press on it. */
    const onPage = async (n) => {
        const d = ir()._primaryView._iframeWindow.document, pg = await wvT.waitFor(() => { const e = d.querySelector(".page"); return e && e.getBoundingClientRect().width > 50 && e.querySelector("canvas") ? e : null; }, 10000, 50);
        assert.isOk(pg, "fixture: the page drawn"); await wvT.sleep(600);   // fixed-wait: and at its place
        const k = pg.getBoundingClientRect().width / 200; await press(pg, { x: 70 * k, y: (34 + 30 * (n - 1)) * k, still: true });
        assert.isOk(await wvT.waitFor(() => selected() === String(n), 3000, 50), "fixture: selected by a press on the page, it is " + selected());
    };
    const strip = async (color) => { const f = () => [...idoc().querySelectorAll("#annotationsView .selector .colors button")].find((b) => b.innerHTML.toLowerCase().includes(color)); const b = await wvT.waitFor(f, 5000, 50); assert.isOk(b, "fixture: " + color + " in the strip"); return b; };
    const lists = async (want, what) => { await wvT.waitFor(() => listed() === want, 5000, 30); assert.strictEqual(listed(), want, what); await wvT.sleep(700); assert.strictEqual(listed(), want, what + ", and it lasts"); };   // fixed-wait: Zotero's own refresh and the filter after it (400 ms) have passed
    /** Delete, as the reader hears it; its question for two and more is answered yes, and noted. */
    const del = async () => {
        const v = idoc().defaultView;
        (idoc().activeElement || idoc().body).dispatchEvent(new v.KeyboardEvent("keydown", Components.utils.cloneInto({ key: "Delete", code: "Delete", bubbles: true, cancelable: true }, v)));
        await wvT.sleep(1200);   // fixed-wait: what it erases is erased
    };
    /** A paper with a highlight of each color, in a reader with its annotations pane open. */
    async function paper(...colors) {
        const top = /** @type {any} */ (new Zotero.Item("journalArticle"));
        top.libraryID = group.libraryID; top.setField("title", "WV-TEST unselect"); await top.saveTx({ skipSelect: true });
        const path = PathUtils.join(PathUtils.tempDir, "wv-unselect-" + top.id + ".pdf");
        await IOUtils.writeUTF8(path, wvT.minimalPDFBytes());
        att = await Zotero.Attachments.importFromFile({ file: Zotero.File.pathToFile(path), parentItemID: top.id });
        await IOUtils.remove(path, { ignoreAbsent: true });
        keys = [];
        for (const color of colors) {
            const i = keys.length, a = /** @type {any} */ (new Zotero.Item("annotation"));
            a.libraryID = group.libraryID; a.parentID = att.id; a.annotationType = "highlight"; a.annotationText = ["alpha", "walrus", "quintet"][i];
            a.annotationColor = color; a.annotationPageLabel = "1"; a.annotationSortIndex = "00000|00010" + i + "|00000";
            a.annotationPosition = JSON.stringify({ pageIndex: 0, rects: [[20, 160 - 30 * i, 120, 172 - 30 * i]] });
            a.annotationAuthorName = ["Alice", "Bob", "Carol"][i]; a.addTag(["first", "second", "third"][i]);
            await a.saveTx({ skipSelect: true });
            keys.push(a.key);
        }
        reader = await wvT.openReaderTab(att.id);
        assert.isOk(reader, "fixture: the reader");
        const all = keys.map((_k, i) => i + 1).join("");
        assert.isOk(await wvT.waitFor(() => { try { return !!idoc().querySelector(".wv-reader-filter-btn") && listed() === all; } catch (e) { return false; } }, 30000, 100), "fixture: its annotations, the funnel");
        if (!ir()._state.sidebarOpen) ir().toggleSidebar(true);
        if (ir()._state.sidebarView !== "annotations") ir().setSidebarView("annotations");
        asked = [];
        ir()._onConfirm = Components.utils.exportFunction((_title, text) => { asked.push(String(text)); return true; }, reader._iframeWindow);
    }
    /** The annotation dragged and let go on a value of the strip. */
    const dropOn = async (to) => {
        const v = idoc().defaultView;
        v.wrappedJSObject._draggingAnnotationIDs = Components.utils.cloneInto([keys[0]], v);
        for (const type of ["dragover", "drop"]) { const d = new v.DataTransfer(); d.setData("zotero/annotation", JSON.stringify([{ id: keys[0], attachmentItemID: att.id }])); to.dispatchEvent(new v.DragEvent(type, { bubbles: true, cancelable: true, dataTransfer: d })); }
    };

    before(async function () {
        wvT.plugin();
        for (const m of ["_wvReaderSyncHidden", "_wvApplyReaderFilter", "_wvReaderFilterState"]) wvT.method(m);
        for (const k of PREFS) saved[k] = Zotero.Prefs.get("weavero." + k);
        Zotero.Prefs.set("weavero.hideNativeAnnSelector", false);
        Zotero.Prefs.set("weavero.enableReaderAnnFilter", true);
        if (!Zotero.Users.getCurrentUserID()) await Zotero.Users.setCurrentUserID(1);
        group = /** @type {any} */ (new Zotero.Group());
        Object.assign(group, { id: Zotero.Utilities.rand(100000, 900000), name: "WV-TEST unselect " + Zotero.Utilities.randomString(4), description: "", editable: true, filesEditable: true, version: 1 });
        await group.saveTx();
    });
    afterEach(function () { try { wvT.closeReaderTab(reader); } catch (e) { /* ignored: never opened */ } reader = null; });
    after(async function () {
        for (const k of PREFS) if (saved[k] === undefined) Zotero.Prefs.clear("weavero." + k); else Zotero.Prefs.set("weavero." + k, saved[k]);
        if (group) await group.eraseTx();
    });

    /** Purple crossed out by a press in the strip: 3 is hidden. */
    async function start() { await paper(Y, R, P); await press(await strip(P), { alt: true }); await lists("12", "fixture: purple crossed out"); }
    /** 1 takes the crossed-out color in another window, or by a sync, and stays in sight; then 3, hidden, changes: the filter runs again. */
    async function elsewhere() {
        const was = selected();
        item(1).annotationColor = P; await item(1).saveTx(); await wvT.sleep(900);   // fixed-wait: Zotero's refresh, and a filter that would follow it
        assert.deepEqual([listed(), selected()], ["12", was], "fixture: still in sight, still selected");
        item(3).annotationComment = "changed elsewhere"; await item(3).saveTx();
        await lists("2", "fixture: 1 is hidden too");
    }
    const after1 = async () => { const sel = selected(); await del(); return { sel, there: there(), asked: asked.length }; };

    it("selected on the page, dropped on a crossed-out color of the strip: it takes the color and goes; Delete does nothing", async function () {
        await start(); await onPage(1); await dropOn(await strip(P)); await lists("2", "fixture: gone");
        assert.deepEqual(await after1(), { sel: "", there: "123", asked: 0 });
    });
    it("selected, and hidden as the filter runs again after a change made elsewhere: Delete does nothing", async function () {
        await start(); await select(1); await elsewhere();
        assert.deepEqual(await after1(), { sel: "", there: "123", asked: 0 });
    });
    it("two selected, one of them hidden so: the one in sight stays selected, and Delete takes it alone", async function () {
        await start(); await select(1, 2); await elsewhere();
        assert.deepEqual(await after1(), { sel: "2", there: "13", asked: 0 });
    });
    it("its small popup open on the page: it closes as the annotation is hidden, and opens again on another", async function () {
        await start(); ir().toggleSidebar(false); await wvT.sleep(600);   // fixed-wait: the page laid out anew
        const pop = () => idoc().querySelector(".annotation-popup");
        await onPage(1); assert.isOk(await wvT.waitFor(pop, 4000, 30), "fixture: the popup");
        await elsewhere();
        assert.isNull(pop(), "closed");
        await onPage(2); assert.isOk(await wvT.waitFor(pop, 4000, 30), "open on the other");
        assert.strictEqual(there(), "123");
    });
    it("the page split in two by Zotero: hidden and no longer selected in both halves", async function () {
        await start(); ir().toggleHorizontalSplit(true);
        const halves = (k) => ["_primaryView", "_secondaryView"].map((v) => numbers(Array.from((ir()[v] && ir()[v][k]) || []).map((a) => a.id || a)));
        assert.isOk(await wvT.waitFor(() => halves("_annotations").join() === "12,12", 20000, 50), "fixture: both halves: " + halves("_annotations"));
        await select(1, 2);
        assert.deepEqual(halves("_selectedAnnotationIDs"), ["12", "12"], "fixture: selected in both");
        await elsewhere();
        assert.deepEqual([halves("_annotations"), halves("_selectedAnnotationIDs")], [["2", "2"], ["2", "2"]]);
    });
});
