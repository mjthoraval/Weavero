/* global describe, it, before, after, beforeEach, assert, Zotero, Components, IOUtils, PathUtils, wvT */

// The strip at the foot of the reader's annotations pane: Alt+click excludes a color, a tag or a name, and the excluded value
// stays in its place, crossed (option A, MJT 2026-12-30). Before, it left the strip: nothing there said it was hidden or
// brought it back. The nine annotations are the drawing's. In a local group of the runner's throwaway profile: names are
// shown in groups only. What each row holds: unit/annotation-strip.unit.ts.
describe("Weavero — the annotations strip: Alt+click excludes", function () {
    this.timeout(180000);
    const Y = "#ffd400", R = "#ff6666", B = "#2ea8e5", P = "#a28ae5";
    const NAMES = { [Y]: "yellow", [R]: "red", [B]: "blue", [P]: "purple" };
    let wv, group, att, reader, keys;
    const saved = {};
    const PREFS = ["hideNativeAnnSelector", "annSelectorHandle", "enableReaderAnnFilter"];
    const idoc = () => reader._iframeWindow.document;
    const ir = () => Components.utils.waiveXrays(reader._internalReader);
    const listed = () => Array.from(ir()._state.annotations || []).filter((a) => !a._hidden).map((a) => String(a.id));
    const numbers = () => listed().map((k) => keys.indexOf(k) + 1).sort().join("");
    const strip = () => idoc().querySelector("#annotationsView .selector");
    const buttons = (kind) => [...idoc().querySelectorAll("#annotationsView .selector ." + kind + " button")];
    const nameOf = (b) => { const p = b.closest(".colors") && b.querySelector("path"); return p ? NAMES[p.getAttribute("fill")] || p.getAttribute("fill") : b.textContent; };
    const row = (kind) => buttons(kind).map((b) => (b.getAttribute("data-wv-strip") === "out" ? "-" : b.classList.contains("selected") ? "+" : "")
        + (b.classList.contains("inactive") ? "(" + nameOf(b) + ")" : nameOf(b))).join(" | ");
    const rows = () => ["colors", "tags", "authors"].map(row);
    const at = (name) => { const b = [...idoc().querySelectorAll("#annotationsView .selector button")].find((x) => nameOf(x) === name); assert.isOk(b, name + " in the strip: " + rows().join(" // ")); return b; };
    const press = (name, alt) => at(name).dispatchEvent(new (idoc().defaultView).MouseEvent("click", { bubbles: true, cancelable: true, button: 0, altKey: !!alt }));
    const settled = async (what, want) => {
        await wvT.waitFor(() => numbers() === want, 4000, 30);
        assert.strictEqual(numbers(), want, what);
    };
    const is = async (what, want) => {
        await wvT.waitFor(() => JSON.stringify(rows()) === JSON.stringify(want), 3000, 30);
        assert.deepEqual(rows(), want, what);
    };
    const REST = ["yellow | red | blue | purple", "Key point | methods | results | to check", "Alice | Bob"];
    /** The annotations pane open in this reader: a reader opened or shown later has its sidebar as Zotero keeps it for all. */
    const pane = async () => {
        if (!ir()._state.sidebarOpen) ir().toggleSidebar(true);
        if (ir()._state.sidebarView !== "annotations") ir().setSidebarView("annotations");
        assert.isOk(await wvT.waitFor(() => { const v = idoc().getElementById("annotationsView"); return v && !v.classList.contains("hidden"); }, 5000, 30), "fixture: the annotations pane");
    };
    const reset = async () => {
        await pane();
        const st = wv._wvReaderFilterState(reader);
        for (const k of ["colorsExcl", "tagsExcl", "addedByExcl"]) st[k].length = 0;
        await wv._wvApplyReaderFilter(reader, { colors: [], tags: [], authors: [] });
        await settled("fixture: all nine", "123456789");
        await is("fixture: Zotero's strip", REST);
    };

    before(async function () {
        wv = wvT.plugin();
        for (const m of ["_wvReaderFilterState", "_wvApplyReaderFilter", "_wvAnnSelHandleEnsure", "_wvReaderFunnelSync"]) wvT.method(m);
        for (const k of PREFS) saved[k] = Zotero.Prefs.get("weavero." + k);
        Zotero.Prefs.set("weavero.hideNativeAnnSelector", false);
        Zotero.Prefs.set("weavero.annSelectorHandle", true);
        Zotero.Prefs.set("weavero.enableReaderAnnFilter", true);
        if (!Zotero.Users.getCurrentUserID()) await Zotero.Users.setCurrentUserID(1);
        group = /** @type {any} */ (new Zotero.Group());
        Object.assign(group, { id: Zotero.Utilities.rand(100000, 900000), name: "WV-TEST strip " + Zotero.Utilities.randomString(4), description: "", editable: true, filesEditable: true, version: 1 });
        await group.saveTx();
        const paper = /** @type {any} */ (new Zotero.Item("journalArticle"));
        paper.libraryID = group.libraryID; paper.setField("title", "WV-TEST strip"); await paper.saveTx({ skipSelect: true });
        const path = PathUtils.join(PathUtils.tempDir, "wv-strip-" + paper.id + ".pdf");
        await IOUtils.writeUTF8(path, wvT.minimalPDFBytes());
        att = await Zotero.Attachments.importFromFile({ file: Zotero.File.pathToFile(path), parentItemID: paper.id });
        await IOUtils.remove(path, { ignoreAbsent: true });
        await Zotero.Tags.setColor(group.libraryID, "Key point", "#ff8c19", 0);
        // By the runner's own user: editable, so that they can be dragged. The name is the one stored in the annotation.
        keys = [];
        for (const [color, who, tag] of [[Y, "Alice", "Key point"], [Y, "Alice", "methods"], [Y, "Bob", "Key point"], [R, "Bob", "results"], [R, "Alice", "Key point"],
            [B, "Alice", "methods"], [B, "Bob", "results"], [P, "Alice", "to check"], [P, "Bob", "to check"]]) {
            const i = keys.length, a = /** @type {any} */ (new Zotero.Item("annotation"));
            a.libraryID = group.libraryID; a.parentID = att.id; a.annotationType = "highlight"; a.annotationText = "WV-TEST strip " + (i + 1);
            a.annotationColor = color; a.annotationPageLabel = "1"; a.annotationSortIndex = "00000|00010" + i + "|00000";
            a.annotationPosition = JSON.stringify({ pageIndex: 0, rects: [[100, 390 - 20 * i, 400, 402 - 20 * i]] });
            a.annotationAuthorName = who;
            a.addTag(tag);
            await a.saveTx({ skipSelect: true });
            keys.push(a.key);
        }
        reader = await wvT.openReaderTab(att.id);
        assert.isOk(reader, "fixture: the reader");
        await wvT.waitFor(() => { try { return idoc().getElementById("sidebarContainer") && ir()._state; } catch (e) { return false; } }, 30000, 100);
        await pane();
        assert.isOk(await wvT.waitFor(() => !!idoc().querySelector(".wv-reader-filter-btn") && listed().length === 9 && buttons("colors").length === 4, 30000, 100), "fixture: nine annotations, the strip");
    });
    after(async function () {
        for (const k of PREFS) if (saved[k] !== undefined) Zotero.Prefs.set("weavero." + k, saved[k]);
        try { wvT.closeReaderTab(reader); } catch (e) { /* ignored: never opened */ }
        await group.eraseTx();
    });
    beforeEach(reset);

    it("Alt+click on purple: hidden in the list and on the page, still in its place and crossed, what only it has faded; the strip no higher; again: back", async function () {
        const high = strip().getBoundingClientRect().height;
        press("purple", true);
        await settled("without 8 and 9", "1234567");
        await is("purple crossed, to check faded", ["yellow | red | blue | -purple", "Key point | methods | results | (to check)", "Alice | Bob"]);
        assert.deepEqual([...wv._wvReaderFilterState(reader).colorsExcl], [P], "the funnel's own state");
        assert.strictEqual(strip().getBoundingClientRect().height, high, "no added height");
        const b = at("purple"), s = idoc().defaultView.getComputedStyle(b), z = at("blue").getBoundingClientRect();
        assert.include(s.boxShadow, "220, 72, 72", "the red edge");
        assert.include(idoc().defaultView.getComputedStyle(b, "::after").backgroundImage, "gradient", "the slash");
        assert.deepEqual([b.getBoundingClientRect().width, b.getBoundingClientRect().height], [z.width, z.height], "as large as Zotero's");
        assert.include(b.title, "excluded");
        assert.strictEqual(b.getAttribute("role"), "checkbox");
        assert.strictEqual(b.getAttribute("aria-description"), "excluded");
        press("purple", true);
        await settled("all again", "123456789");
        await is("Zotero's strip again", REST);
        assert.isNull(idoc().querySelector("#annotationsView [class*='wv-strip']"), "nothing of Weavero's left in it");
    });

    it("a plain click on an excluded value takes its exclusion away, the others stay; on another value of the kind it shows only that", async function () {
        for (const n of ["red", "purple", "Key point", "Bob"]) press(n, true);
        await settled("2 and 6", "26");
        await is("A4", ["yellow | -red | blue | -purple", "-Key point | methods | (results) | (to check)", "Alice | -Bob"]);
        press("red");
        await settled("red back, of Alice and without Key point: none more", "26");
        await is("red alone is back", ["yellow | (red) | blue | -purple", "-Key point | methods | (results) | (to check)", "Alice | -Bob"]);
        press("Bob");
        press("Key point");
        await settled("purple alone still out", "1234567");
        press("blue");
        await settled("blue shown only, as the funnel: no exclusion of colors left", "67");
        const shown = "(yellow) | (red) | +blue | (purple)";
        await wvT.waitFor(() => row("colors") === shown, 3000, 30);   // React draws the strip a moment after the list.
        assert.strictEqual(row("colors"), shown, "blue shown only, in the strip");
        press("blue");
        await settled("all", "123456789");
    });

    it("a person: both names stay; with a color shown only (A5, A7)", async function () {
        press("Alice", true);
        await settled("Bob's", "3479");
        await is("A5", ["yellow | red | blue | purple", "Key point | (methods) | results | to check", "-Alice | Bob"]);
        press("blue");
        await settled("blue, and not Alice's", "7");
        await is("A7", ["(yellow) | (red) | +blue | (purple)", "(Key point) | (methods) | results | (to check)", "-Alice | Bob"]);
        press("Alice");
        await settled("Alice back, blue still shown only", "67");
        press("blue");
        await settled("all", "123456789");
    });

    it("the strip and the funnel above the page are one state, both ways", async function () {
        const btn = idoc().querySelector(".wv-reader-filter-btn"), pop = () => idoc().getElementById("wv-reader-filter-popup-v2");
        wv._wvOpenReaderFilterPopup(reader, idoc(), btn);
        const out = () => (pop() ? pop().querySelectorAll(".wv-rf-colors-row [data-excluded='true']").length : -1);
        assert.isOk(await wvT.waitFor(() => out() === 0, 5000, 50), "fixture: the popup");
        press("purple", true);
        assert.isTrue(await wvT.waitFor(() => out() === 1, 3000, 30), "crossed in the open funnel too");
        assert.isTrue(btn.classList.contains("wv-rf-active"), "the funnel's dot");
        const tile = pop().querySelector(".wv-rf-colors-row [data-excluded='true']");
        tile.dispatchEvent(new (idoc().defaultView).MouseEvent("click", { bubbles: true, cancelable: true }));
        await settled("back from the funnel", "123456789");
        await is("and in the strip", REST);
        wv._wvCloseReaderFilterPopup(idoc());
    });

    it("React draws the strip again: the exclusion keeps its place", async function () {
        press("red", true);
        await settled("without 4 and 5", "1236789");
        const a = /** @type {any} */ (Zotero.Items.getByLibraryAndKey(group.libraryID, keys[0]));
        a.addTag("wvstrip new"); await a.saveTx();
        await wvT.waitFor(() => row("tags").includes("wvstrip new"), 4000, 30);
        assert.strictEqual(row("colors"), "yellow | -red | blue | purple");
        assert.strictEqual(row("tags"), "Key point | methods | results | to check | wvstrip new");
        a.removeTag("wvstrip new"); await a.saveTx();
        await wvT.waitFor(() => !row("tags").includes("wvstrip new"), 4000, 30);
        press("red", true);
        await settled("all", "123456789");
    });

    it("the keyboard: Alt+Enter excludes, Enter brings back, and the focus stays on the value", async function () {
        const key = (el, o) => { const e = new (idoc().defaultView).KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true, ...o }); el.dispatchEvent(e); return e; };
        idoc().defaultView.focus();
        at("purple").focus();
        assert.isTrue(key(at("purple"), { altKey: true }).defaultPrevented);
        await settled("excluded", "1234567");
        await wvT.waitFor(() => idoc().activeElement === at("purple"), 2000, 30);
        assert.strictEqual(idoc().activeElement, at("purple"), "the crossed one has the focus");
        press("purple");   // what Enter does on a button
        await settled("back", "123456789");
        await wvT.waitFor(() => idoc().activeElement === at("purple"), 2000, 30);
        assert.strictEqual(idoc().activeElement, at("purple"), "the last exclusion gone: Zotero's own button has it");
    });

    it("folded: a red slash on the handle, and its words; blue too when something is shown only (A9)", async function () {
        const handle = () => idoc().querySelector("#annotationsView .wv-sel-handle");
        const state = () => (handle() ? handle().getAttribute("data-wv-mark") + handle().getAttribute("data-wv-out") : "");
        const reaches = async (want, words) => {
            await wvT.waitFor(() => state() === want, 4000, 30);
            assert.strictEqual(state(), want);
            assert.include(handle().title, words);
        };
        try {
            Zotero.Prefs.set("weavero.hideNativeAnnSelector", true);
            await reaches("00", "Show");
            const wide = handle().getBoundingClientRect().width;
            press("Alice", true);
            await reaches("01", "excluded");
            assert.strictEqual(handle().getBoundingClientRect().width, wide, "the slash gives the pane no scrollbar");
            press("blue");
            await reaches("11", "excluded");
            assert.include(handle().title, "selection is active");
            press("Alice", true);
            await reaches("10", "selection is active");
        }
        finally { Zotero.Prefs.set("weavero.hideNativeAnnSelector", false); }
    });

    describe("the right-click menu", function () {
        let shown, open0;
        // Zotero's hook, and the menu it would open: a real one would wait for a hand.
        before(function () { open0 = reader._openContextMenu; reader._openContextMenu = (p) => { shown = p; return Promise.resolve(); }; });
        after(function () { reader._openContextMenu = open0; });
        const right = async (el) => {
            shown = null;
            const r = el.getBoundingClientRect();
            el.dispatchEvent(new (idoc().defaultView).MouseEvent("contextmenu", { bubbles: true, cancelable: true, button: 2, clientX: r.x + 3, clientY: r.y + 3 }));
            assert.isOk(await wvT.waitFor(() => shown, 3000, 20), "the menu");
            return Array.from(shown.itemGroups).map((g) => Array.from(g).map((i) => (i.checked ? "* " : "") + i.label + (i.disabled ? " (gray)" : "")));
        };
        const choose = (label) => { for (const g of Array.from(shown.itemGroups)) for (const i of Array.from(g)) if (i.label === label) { i.onCommand(); return; } assert.fail("no " + label); };

        it("Exclude Color, Tag or Person by what is under the pointer; checked on an excluded one; Clear Exclusions (A10, A11)", async function () {
            assert.deepEqual(await right(at("purple")), [["Clear Selection (gray)"], ["Exclude Color", "Clear Exclusions (gray)"]]);
            choose("Exclude Color");
            await settled("purple out", "1234567");
            await is("crossed", ["yellow | red | blue | -purple", "Key point | methods | results | (to check)", "Alice | Bob"]);
            assert.deepEqual((await right(at("purple")))[1], ["* Exclude Color", "Clear Exclusions"]);
            assert.strictEqual((await right(at("methods")))[1][0], "Exclude Tag");
            choose("Exclude Tag");
            await settled("methods too", "13457");
            assert.strictEqual((await right(at("Bob")))[1][0], "Exclude Person");
            assert.deepEqual((await right(strip()))[1], ["Clear Exclusions"], "beside the values");
            choose("Clear Exclusions");
            await settled("all", "123456789");
            await is("Zotero's strip again", REST);
        });
    });

    describe("annotations dropped on a value", function () {
        const item = (n) => /** @type {any} */ (Zotero.Items.getByLibraryAndKey(group.libraryID, keys[n - 1]));
        /** What Zotero puts in a drag of annotations (xpcom/reader.js onSetDataTransferAnnotations). */
        const carried = (ns, of = att.id) => { const t = new (idoc().defaultView).DataTransfer(); t.setData("zotero/annotation", JSON.stringify(ns.map((n) => ({ id: keys[n - 1], attachmentItemID: of })))); return t; };
        /** Zotero never forgets the annotations dragged last, in this window. */
        const last = (ns) => { const w = idoc().defaultView; w.wrappedJSObject._draggingAnnotationIDs = Components.utils.cloneInto(ns.map((n) => keys[n - 1]), w); };
        const send = (type, name, dataTransfer, o) => { const e = new (idoc().defaultView).DragEvent(type, { bubbles: true, cancelable: true, dataTransfer, ...o }); at(name).dispatchEvent(e); return e; };
        const drop = (name, ns, o) => {
            last(ns);
            assert.isTrue(send("dragover", name, carried(ns)).defaultPrevented, "the drop is taken");
            assert.isTrue(at(name).classList.contains("dragged-over"), "and shown");
            send("drop", name, carried(ns), o);
        };
        const undo = async (dir) => {
            const c = wv._wvTabUndoChoice(reader, dir, idoc());
            assert.isOk(c && c.kind === "weavero" && c.scope.startsWith("annstrip:"), "the drop is what " + dir + " takes: " + JSON.stringify(c));
            await wv._wvUndoRun(c.scope, dir);
        };

        it("on the excluded purple: it turns purple and leaves the list at once; Undo brings it back, Redo takes it out (A13)", async function () {
            press("purple", true);
            await settled("purple out", "1234567");
            // Zotero's notice of the save finds it named already: the re-filter after the notice goes by that.
            const id = item(1).id, named = /** @type {boolean[]} */ ([]);
            reader._wvStripDropped = undefined;
            const watch = Zotero.Notifier.registerObserver({ notify: (_e, _t, ids) => { if (String(ids).split(",").includes(String(id))) named.push(!!(reader._wvStripDropped && reader._wvStripDropped.has(keys[0]))); } }, ["item"], "wvTestStrip");
            try {
                drop("purple", [1]);
                assert.isTrue(await wvT.waitFor(() => item(1).annotationColor === P, 4000, 20), "saved");
                await settled("left the list", "234567");
            }
            finally { Zotero.Notifier.unregisterObserver(watch); }
            assert.isAbove(named.length, 0, "fixture: the notice");
            assert.isTrue(named[0], "named before the notice");
            await wvT.sleep(700);   // fixed-wait: Zotero's own refresh of the reader and the re-filter after it (400 ms) have passed
            assert.strictEqual(numbers(), "234567", "and stays out");
            await undo("undo");
            assert.isTrue(await wvT.waitFor(() => item(1).annotationColor === Y, 4000, 20), "undone: yellow");
            await settled("listed again", "1234567");
            await undo("redo");
            assert.isTrue(await wvT.waitFor(() => item(1).annotationColor === P, 4000, 20), "redone: purple");
            await settled("out again", "234567");
            await undo("undo");
            await settled("back", "1234567");
        });

        it("on an excluded tag, and with Shift to take it away; on a faded value it stays listed", async function () {
            press("purple", true);
            await settled("purple out", "1234567");
            drop("to check", [2]);
            assert.isTrue(await wvT.waitFor(() => item(2).hasTag("to check"), 4000, 20), "the faded tag added");
            await is("a value like the others now", ["yellow | red | blue | -purple", "Key point | methods | results | to check", "Alice | Bob"]);
            assert.strictEqual(numbers(), "1234567", "still listed");
            press("to check", true);
            await settled("the tag excluded: out", "134567");
            press("to check");
            await settled("back", "1234567");
            press("methods", true);
            await settled("2 and 6 out", "13457");
            drop("methods", [1]);
            await settled("1 out", "3457");
            press("methods");
            await settled("back", "1234567");
            for (const [n, t] of [[1, "methods"], [2, "to check"]]) { const a = item(n); a.removeTag(t); await a.saveTx(); }
        });

        describe("and undone after another change (2026-12-30)", function () {
            const G = "#5fb236", colors = (...ns) => ns.map((n) => item(n).annotationColor);
            const note = () => { const n = /** @type {any} */ (idoc().querySelector(".wv-readingmode-note")); return n && n.textContent; };
            const seen = () => { const n = idoc().querySelector(".wv-readingmode-note"), r = n && n.getBoundingClientRect(), h = idoc().defaultView.innerHeight; return !!r && r.height > 0 && r.top >= 0 && r.bottom <= h; };
            /** As a sync or another window does. */
            const paint = async (n, color) => { const a = item(n); a.annotationColor = color; await a.saveTx(); };
            const key = (dir) => { for (const n of idoc().querySelectorAll(".wv-readingmode-note")) n.remove(); return wv._wvTabUndoRedo(reader, idoc(), dir); };
            const dropped = async (ns) => {
                press("purple", true);
                await settled("fixture: purple out", "1234567");
                drop("purple", ns);
                assert.isTrue(await wvT.waitFor(() => ns.every((n) => item(n).annotationColor === P), 4000, 20), "fixture: purple");
                assert.isTrue(await wvT.waitFor(() => { const c = wv._wvTabUndoChoice(reader, "undo", idoc()); return c && String(c.scope).startsWith("annstrip:"); }, 4000, 20), "fixture: the step");
            };
            afterEach(async function () {
                const am = ir()._annotationManager;
                await wvT.waitFor(() => !am._unsavedAnnotations.size && !am._savingInProgress, 5000, 30);
                for (const n of [1, 2]) if (item(n).annotationColor !== Y) await paint(n, Y);
                for (const s of [...wv._wvUndoStacks().keys()]) if (s.startsWith("annstrip:")) wv._wvUndoClear(s);
            });

            it("a color given later stays: Undo does nothing, and says so where it is seen", async function () {
                await dropped([1]);
                await paint(1, G);
                assert.isNull(await key("undo"), "not done");
                assert.deepEqual(colors(1), [G], "the later color");
                assert.strictEqual(note(), "Stopped: could not undo Change Annotation Color");
                assert.isTrue(seen(), "in the pane that is shown");
            });

            it("the same for Redo", async function () {
                await dropped([1]);
                assert.isNotNull(await key("undo"), "undone");
                assert.deepEqual(colors(1), [Y]);
                await paint(1, G);
                assert.isNull(await key("redo"), "not done");
                assert.deepEqual(colors(1), [G], "the later color");
                assert.strictEqual(note(), "Stopped: could not redo Change Annotation Color");
                assert.isTrue(seen(), "in the pane that is shown");
            });

            it("two annotations, one changed since: that one stays, the other is undone and redone", async function () {
                await dropped([1, 2]);
                await paint(2, G);
                assert.isNotNull(await key("undo"), "done");
                assert.deepEqual(colors(1, 2), [Y, G]);
                assert.isNotNull(await key("redo"), "done");
                assert.deepEqual(colors(1, 2), [P, G]);
            });

            it("a tag's step is undone whatever else changed", async function () {
                press("to check", true);
                await settled("fixture: the tag out", "1234567");
                drop("to check", [1]);
                assert.isTrue(await wvT.waitFor(() => item(1).hasTag("to check"), 4000, 20), "fixture: the tag");
                await settled("fixture: left the list", "234567");
                const a = item(1); a.annotationColor = G; a.addTag("results"); await a.saveTx();
                try {
                    assert.isNotNull(await key("undo"), "undone");
                    assert.deepEqual([item(1).hasTag("to check"), item(1).hasTag("results"), item(1).annotationColor], [false, true, G]);
                    assert.isNotNull(await key("redo"), "redone");
                    assert.deepEqual([item(1).hasTag("to check"), item(1).hasTag("results"), item(1).annotationColor], [true, true, G]);
                }
                finally { const b = item(1); b.removeTag("to check"); b.removeTag("results"); await b.saveTx(); }
            });

            it("a change of the reader's own not saved yet, then the drop: the drop's color stays, and Undo gives the reader's", async function () {
                press("purple", true);
                await settled("fixture: purple out", "1234567");
                const am = ir()._annotationManager;
                // The second change in ten seconds waits for a second; the first is saved at once (_triggerSaving).
                am._lastSaveTime = Date.now();
                am.updateAnnotations(Components.utils.cloneInto([{ id: keys[0], color: B }], idoc().defaultView));
                assert.isTrue(am._unsavedAnnotations.has(keys[0]), "fixture: on its way");
                drop("purple", [1]);
                assert.isTrue(await wvT.waitFor(() => !am._unsavedAnnotations.size && !am._savingInProgress, 6000, 20), "fixture: the reader has saved");
                await wvT.waitFor(() => item(1).annotationColor === P, 3000, 20);
                assert.deepEqual(colors(1), [P], "the drop came last");
                await settled("left the list", "234567");
                await undo("undo");
                assert.deepEqual(colors(1), [B], "the color before the drop");
            });

            it("what was undone is said in the pane that is open: a strip step and an outline step from Annotations, an outline step from the outline", async function () {
                const at0 = { libraryID: att.libraryID, itemKey: att.key }, titles = () => ((wv._wvOutlineDoc(at0.libraryID, at0.itemKey) || {}).entries || []).map((e) => e.title);
                const said = async (what, text) => { await wvT.waitFor(seen, 2000, 20); assert.strictEqual(note(), text, what); assert.isTrue(seen(), what + ": seen in the open pane"); };
                await dropped([1]);
                assert.isNotNull(await key("undo"), "a strip step");
                assert.isFalse(idoc().getElementById("annotationsView").classList.contains("hidden"), "Annotations stays open");
                await said("a strip step", "Undone: Change Annotation Color");
                try {
                    for (const from of ["annotations", "outline"]) {
                        if (from === "annotations") await pane();
                        // Each time: undoing the first edit of a copy takes the copy away with it.
                        await wv._wvOutlineEnsureCurated(at0.libraryID, at0.itemKey, "extracted", []);
                        await wv._wvOutlineInsertEntry(at0.libraryID, at0.itemKey, { title: "WV-TEST drop", indentLevel: 0, position: { pageIndex: 0, rects: [[0, 0, 10, 10]] },
                            resolvedPosition: null, regionTitle: "WV-TEST drop", url: null, source: { title: "WV-TEST drop", origin: "user" } }, 0);
                        assert.deepEqual(titles(), ["WV-TEST drop"], "fixture: the entry");
                        assert.strictEqual(await key("undo"), "Add Outline Entry", "from " + from);
                        assert.deepEqual(titles(), []);
                        await said("an outline step from " + from, "Undone: Add Outline Entry");
                    }
                }
                finally {
                    await wv._wvOutlineRevert(at0.libraryID, at0.itemKey);
                    wv._wvUndoClear(wv._wvOutlineUndoScope(at0));
                    await pane();
                }
            });

            it("a save of the reader's that lasts: Undo waits, says it could not, and keeps the step; after it, Undo works; Redo the same", async function () {
                await dropped([1]);
                const am = ir()._annotationManager;
                await wvT.waitFor(() => !am._unsavedAnnotations.size && !am._savingInProgress, 5000, 30);
                for (const [dir, before, after] of [["undo", P, Y], ["redo", Y, P]]) {
                    am._savingInProgress = true;
                    try {
                        assert.isNull(await key(dir), dir + ": not now");
                        assert.deepEqual(colors(1), [before], dir + ": nothing done");
                        assert.strictEqual(note(), "Stopped: could not " + dir + " Change Annotation Color");
                    }
                    finally { am._savingInProgress = false; }
                    assert.isNotNull(await key(dir), dir + ": now it is done");
                    assert.deepEqual(colors(1), [after]);
                }
            });

            it("said over the thumbnails too", async function () {
                await dropped([1]);
                await paint(1, G);
                ir().setSidebarView("thumbnails");
                assert.isTrue(await wvT.waitFor(() => idoc().getElementById("annotationsView").classList.contains("hidden"), 3000, 30), "fixture: thumbnails");
                assert.isNull(await key("undo"));
                assert.isTrue(seen(), "in the pane that is shown");
                const r = idoc().querySelector(".wv-readingmode-note").getBoundingClientRect(), top = idoc().elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
                assert.isTrue(!!top && top.classList.contains("wv-readingmode-note"), "with nothing over it: " + (top && top.className));
            });

            it("a save of the reader's that does not end: the drop does nothing", async function () {
                press("purple", true);
                await settled("fixture: purple out", "1234567");
                const am = ir()._annotationManager;
                am._savingInProgress = true;
                try {
                    drop("purple", [1]);
                    await wvT.sleep(2600);   // fixed-wait: nothing may come; the drop gives up after 2 s
                    assert.deepEqual(colors(1), [Y]);
                }
                finally { am._savingInProgress = false; }
            });
        });

        it("a drag that carries no annotation of this document changes nothing, whatever was dragged before", async function () {
            press("purple", true);
            await settled("purple out", "1234567");
            const data = (type, text) => { const t = new (idoc().defaultView).DataTransfer(); if (type) t.setData(type, text); return t; };
            last([1]);
            for (const [what, t] of /** @type {[string, () => DataTransfer][]} */ ([["nothing", () => data("", "")], ["words", () => data("text/plain", "drop")]])) {
                assert.isFalse(send("dragover", "purple", t()).defaultPrevented, what + ": refused");
                assert.isFalse(at("purple").classList.contains("dragged-over"), what + ": not shown as taken");
                send("drop", "purple", t());
            }
            idoc().defaultView.wrappedJSObject._draggingAnnotationIDs = Components.utils.cloneInto([undefined], idoc().defaultView);
            assert.isFalse(send("dragover", "purple", data("zotero/annotation", JSON.stringify([{ type: "highlight", attachmentItemID: att.id }]))).defaultPrevented, "words of a snapshot: refused");
            last([2]);
            send("dragover", "purple", carried([2], att.id + 1));
            send("drop", "purple", carried([2], att.id + 1));
            assert.isFalse(at("purple").classList.contains("dragged-over"), "the mark goes with the drop");
            await wvT.sleep(500);   // fixed-wait: nothing may come
            assert.deepEqual([1, 2].map((n) => item(n).annotationColor), [Y, Y]);
            assert.strictEqual(numbers(), "1234567");
        });
    });

    it("the funnel switched off in Settings: Alt+click, the marks and the menu's entries go with it, and come back with it", async function () {
        press("purple", true);
        await settled("purple out", "1234567");
        try {
            Zotero.Prefs.set("weavero.enableReaderAnnFilter", false);
            await settled("the exclusion rests", "123456789");
            await is("Zotero's strip", REST);
            press("red", true);
            await settled("Zotero's own click: only red", "45");
            press("red");
            await settled("and all", "123456789");
        }
        finally { Zotero.Prefs.set("weavero.enableReaderAnnFilter", true); }
        await settled("back as it was", "1234567");
        await is("crossed again", ["yellow | red | blue | -purple", "Key point | methods | results | (to check)", "Alice | Bob"]);
    });

    it("one color: a strip only while something is excluded (A8), with its handle and its menu", async function () {
        const other = await wvT.createTestPDFItem("WV-TEST strip one"), was = reader, wasKeys = keys;
        const a = /** @type {any} */ (new Zotero.Item("annotation"));
        Object.assign(a, { libraryID: other.libraryID, parentID: other.id });
        a.annotationType = "highlight"; a.annotationText = "WV-TEST one"; a.annotationColor = Y; a.annotationPageLabel = "1"; a.annotationSortIndex = "00000|000100|00000";
        a.annotationPosition = JSON.stringify({ pageIndex: 0, rects: [[100, 390, 400, 402]] });
        await a.saveTx({ skipSelect: true });
        try {
            reader = await wvT.openReaderTab(other.id);
            keys = [a.key];
            assert.isOk(await wvT.waitFor(() => { try { return !!idoc().querySelector(".wv-reader-filter-btn") && listed().length === 1; } catch (e) { return false; } }, 30000, 100), "fixture");
            await pane();
            assert.isNull(strip(), "nothing excluded: none, as Zotero");
            wv._wvReaderFilterState(reader).colorsExcl.push(Y);
            await wv._wvApplyReaderFilter(reader);
            await settled("the list empty", "");
            await is("the way back", ["-yellow", "", ""]);
            const h = idoc().querySelector("#annotationsView .wv-sel-handle");
            assert.strictEqual(h && h.nextElementSibling, strip(), "with the handle");
            press("yellow");
            await settled("back", "1");
            assert.isTrue(await wvT.waitFor(() => !strip(), 3000, 30), "and the strip gone");
        }
        finally {
            try { wvT.closeReaderTab(reader); } catch (e) { /* ignored: never opened */ }
            reader = was; keys = wasKeys;
            await Zotero.Reader.open(att.id, null, { allowDuplicate: false });
            await wvT.erase(other);
        }
    });

    it("the reader given back to Zotero (reload, disable): nothing of Weavero's in the strip", async function () {
        press("purple", true);
        await is("crossed", ["yellow | red | blue | -purple", "Key point | methods | results | (to check)", "Alice | Bob"]);
        wv._wvReaderRewirePanels(reader, idoc());
        assert.isNull(idoc().querySelector("#annotationsView .selector :is([class*='wv-strip'], [data-wv-strip])"));
        assert.isNull(strip().getAttribute("title"));
        wv._wvProcessReaderPanels(idoc());
        await is("and drawn again by the next pass", ["yellow | red | blue | -purple", "Key point | methods | results | (to check)", "Alice | Bob"]);
    });
});
