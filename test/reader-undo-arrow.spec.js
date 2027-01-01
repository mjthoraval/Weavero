/* global describe, it, before, beforeEach, afterEach, assert, Zotero, Components, wvT */

// Weavero's Undo and Redo arrows in the reader's toolbar, beside changes made elsewhere (scan of 31 Dec 2026, finding D1).
// Zotero 11 keeps ONE history for the whole application (undoHistory.js) and the reader's steps are in it; the arrow read
// its name from the reader's own list, then asked Zotero to undo its newest step, whatever that one was. Now it names and runs
// that newest step, as Ctrl+Z and Edit > Undo do, and says whose it is when it is not this paper's (zotero-undo.ts).
// Zotero 10's reader has a history of its own, and the arrow keeps to it: `one` is false there.
// Real readers, real Zotero.UndoHistory, no stand-in (test/reader-global-undo.spec.js has the stand-ins).
//
// The rule asked of the arrow is the same whichever way it is repaired: lit, it does what it names and says what it did;
// grey, it does nothing. Each test writes what it saw to the log: "[wv-test] undo arrow".
describe("Weavero — the reader's Undo arrow does what it names", function () {
    this.timeout(120000);
    const Cu = Components.utils;
    const UH = () => /** @type {any} */ (Zotero).UndoHistory;
    const OLD = "WV-TEST title before", NEW = "WV-TEST title after";
    let made = [], group = null;
    const one = () => typeof UH().registerProvider === "function";

    before(async function () {
        if (!wvT.plugin()) wvT.absent("plugin");
        for (const m of ["_wvTabUndoRedo", "_wvReaderPointLabel", "_wvUndoButtonsRefresh"]) wvT.method(m);
        assert.isAbove(Number(UH()._maxSteps), 0, "fixture: Zotero's undo is on");
        // A made-up group in the throwaway profile (app-link-once.spec.js, the same range), erased in `after`.
        let id;
        do { id = Zotero.Utilities.rand(100000, 1000000); } while (Zotero.Groups.getLibraryIDFromGroupID(id));
        group = /** @type {any} */ (new Zotero.Group());
        Object.assign(group, { id, name: "WV-TEST group", description: "", editable: true, filesEditable: true, version: Zotero.Utilities.rand(1000, 10000), archived: false });
        await group.saveTx();
    });

    after(async () => { if (group) await group.eraseTx(); });

    beforeEach(() => { made = []; UH().clear(); });

    afterEach(async () => {
        // The sidebar as it was, last opened first: Zotero opens the next document with it as it is now.
        for (const o of made.slice().reverse()) if (o.reader && o.was === false && sidebar(o)) sidebarButton(o);
        for (const o of made) if (o.reader) wvT.closeReaderTab(o.reader);
        for (const o of made) await wvT.erase(o.item);
        UH().clear();
    });

    const am = (o) => o.reader._internalReader._annotationManager;
    const doc = (o) => o.reader._iframeWindow.document;
    const arrow = (o, dir) => doc(o).querySelector(".toolbar [data-wv-undo='" + dir + "']");
    const lit = (o, dir) => !arrow(o, dir).classList.contains("wv-undo-off");
    const note = (o) => { const n = doc(o).querySelector(".wv-readingmode-note"); return n ? String(n.textContent) : ""; };
    const sidebar = (o) => !!o.reader._internalReader._state.sidebarOpen;
    /** Zotero's own button, as a person opens the sidebar: Zotero keeps that for the tabs. The reader's toggleSidebar() alone is not
     *  kept, and the next change of tab closes the sidebar again (xpcom/reader.js _updateLayout; run of 31 Dec 2026). */
    const sidebarButton = (o) => /** @type {HTMLElement} */ (doc(o).getElementById("sidebarToggle")).click();
    const annotations = (o) => (o.reader ? am(o)._annotations.length : 0);
    const title = (o) => o.item.getField("title");

    /** A paper with its PDF, open in a tab of its own, both arrows there. */
    const paper = async (name, called = OLD) => {
        const item = await wvT.createItem("journalArticle", { title: called });
        const o = { item, reader: /** @type {any} */ (null), was: true };
        made.push(o);
        const att = await wvT.createTestPDFItem(name, { parentItemID: item.id });
        o.reader = await wvT.openReaderTab(att.id);
        assert.isOk(o.reader, "fixture: the reader's tab");
        await Cu.waiveXrays(o.reader._internalReader)._primaryView.initializedPromise;
        assert.isOk(await wvT.waitFor(() => arrow(o, "undo") && arrow(o, "redo"), 20000), "fixture: the two arrows");
        // The message goes at the foot of the sidebar's pane: open, whatever the reader before left.
        o.was = sidebar(o);
        if (!o.was) sidebarButton(o);
        const pane = () => [...doc(o).querySelectorAll("#sidebarContent > .viewWrapper")].some((v) => v.getClientRects().length);
        assert.isOk(await wvT.waitFor(pane, 10000), "fixture: the sidebar is open");
        return o;
    };
    /** A highlight made in the reader, saved by it. */
    const highlight = async (o) => {
        const n = annotations(o);
        const a = am(o).addAnnotation(Cu.cloneInto({ type: "highlight", color: "#ffd400", sortIndex: "00000|000000|00000", pageLabel: "1",
            text: "WV-TEST", position: { pageIndex: 0, rects: [[20, 20, 60, 30]] } }, o.reader._iframeWindow));
        assert.isOk(a, "fixture: the highlight is made");
        const lib = o.item.libraryID, key = String(a.id);
        assert.isOk(await wvT.waitFor(() => Zotero.Items.getByLibraryAndKey(lib, key), 15000), "fixture: the highlight is saved");
        assert.strictEqual(annotations(o), n + 1);
        await recorded();
    };
    /** Zotero has saved and told all of the last change: nothing written for half a second. Zotero 11.0.1 lets the next save begin
     *  while the one before is still being told to its observers, and its history then drops the step of the second (db.js
     *  executeTransaction, undoHistory.js _onTransactionCommit): a title changed right after a highlight had no step (runs of
     *  31 Dec 2026). A person is never that quick. */
    const recorded = async () => {
        const DB = /** @type {any} */ (Zotero.DB);
        let still = 0;
        for (let i = 0; i < 100 && still < 5; i++) {
            const n = DB._commitCount;
            await DB._transactionPromise;
            await wvT.sleep(100);   // fixed-wait: that nothing more is written has no event
            still = DB._commitCount === n && !DB._transactionID ? still + 1 : 0;
        }
        assert.strictEqual(still, 5, "fixture: the database is still");
    };
    /** Zotero's newest step is an edit of a title. */
    const titleStep = () => assert.strictEqual((UH()._undoStack.slice(-1)[0] || {}).action, "undo-action-edit-field", "fixture: the title's step is in Zotero's history");
    /** The title changed as the item pane does it: a step of Zotero's history. */
    const retitle = async (o) => {
        o.item.setField("title", NEW);
        await o.item.saveTx({ undoAction: "undo-action-edit-field", undoActionArgs: { field: Zotero.ItemFields.getLocalizedString("title"), count: 1 } });
        assert.strictEqual(title(o), NEW, "fixture: the title is changed");
        titleStep();
    };
    /** The name the reader's newest step has with Weavero. */
    const stepName = (o, dir) => {
        const st = dir === "undo" ? am(o)._undoStack : am(o)._redoStack;
        return st.length ? wvT.plugin()._wvReaderPointLabel(st[st.length - 1]) : "";
    };
    const state = (all) => all.map((o) => ({ title: title(o), annotations: annotations(o) }));

    /** What the arrow of `o` looks like now, then a click on it, then what changed in `all`. */
    const press = async (what, o, dir, all) => {
        // The arrow has a moment to follow the last change: a grey one that lights late is not this test's matter.
        await wvT.sleep(600);   // fixed-wait: an arrow that stays grey has no event
        const saw = { dir, lit: lit(o, dir), name: String(arrow(o, dir).getAttribute("title")), step: stepName(o, dir),
            zotero: (dir === "undo" ? UH()._undoStack : UH()._redoStack).map((e) => e.action), said: "", there: /** @type {string[]} */ ([]), was: state(all), is: /** @type {any[]} */ ([]) };
        doc(o).querySelectorAll(".wv-readingmode-note").forEach((n) => n.remove());
        arrow(o, dir).click();
        const same = () => JSON.stringify(state(all)) === JSON.stringify(saw.was);
        await wvT.waitFor(() => !same(), 4000, 50);
        // The message lives 3.2 s and comes right after the step.
        const others = all.filter((p) => p !== o && p.reader);
        await wvT.waitFor(() => note(o) || others.some(note), 1500, 50);
        saw.said = note(o);
        saw.there = others.map(note);
        await wvT.sleep(300);   // fixed-wait: that nothing more is taken back has no event
        saw.is = state(all);
        const line = "[wv-test] undo arrow | " + what + " | " + JSON.stringify(saw);
        Zotero.debug(line);
        try { if (typeof globalThis.debug === "function") globalThis.debug(line); } catch (e) {}
        return saw;
    };
    /** Lit: the reader's step it names is the one that moved. Grey: nothing moved. */
    const honest = (saw, mine, others) => {
        const moved = saw.was.map((w, i) => JSON.stringify(w) !== JSON.stringify(saw.is[i]));
        const readerStep = saw.was[mine].annotations !== saw.is[mine].annotations;
        const other = saw.was[mine].title !== saw.is[mine].title || others.some((i) => moved[i]);
        const seen = "\n" + JSON.stringify(saw);
        if (!saw.lit) {
            assert.isFalse(moved.includes(true), "a grey arrow changes nothing" + seen);
            return;
        }
        assert.isTrue(moved.includes(true), "a lit arrow does something" + seen);
        // The step's name alone: with a paper's after it, it is another document's.
        const names = !!saw.step && nameOf(saw) === tip(saw.dir, saw.step), says = !!saw.step && saw.said.endsWith(saw.step);
        if (other) {
            assert.isFalse(names, "the arrow named this document's step, and another change was taken back" + seen);
            assert.isFalse(says, "the message says this document's step was taken back, and it was another change" + seen);
        }
        if (names || says) assert.isTrue(readerStep, "this document's step, named or said, is the one that moved" + seen);
        assert.isFalse(readerStep && other, "one click, one step" + seen);
    };

    it("alone in the history: the highlight goes, and comes back with Redo", async () => {
        const o = await paper("wv-undo-alone");
        await highlight(o);
        const u = await press("alone, undo", o, "undo", [o]);
        assert.isTrue(u.lit, "the Undo arrow is lit after a highlight\n" + JSON.stringify(u));
        honest(u, 0, []);
        assert.strictEqual(annotations(o), 0, "the highlight is gone");
        const r = await press("alone, redo", o, "redo", [o]);
        assert.isTrue(r.lit, "the Redo arrow is lit after an undo\n" + JSON.stringify(r));
        honest(r, 0, []);
        assert.strictEqual(annotations(o), 1, "the highlight is back");
    });

    it("a highlight, then the paper's title changed: Undo", async () => {
        const o = await paper("wv-undo-title");
        await highlight(o);
        await retitle(o);
        honest(await press("title newer, undo", o, "undo", [o]), 0, []);
    });

    it("the title changed, then a highlight, both undone: Redo", async () => {
        const o = await paper("wv-redo-title");
        await retitle(o);
        await highlight(o);
        const u = await press("before the redo, undo", o, "undo", [o]);
        honest(u, 0, []);
        assert.strictEqual(annotations(o), 0, "fixture: the arrow took the highlight back");
        // Edit > Undo in the library: the title, Zotero's newest step now.
        assert.isTrue(await UH().undo(), "fixture: Zotero undoes the title");
        assert.strictEqual(title(o), OLD, "fixture: the title is as before");
        honest(await press("title newer, redo", o, "redo", [o]), 0, []);
    });

    it("a highlight here, then one in another tab: Undo here", async () => {
        const a = await paper("wv-undo-tab-a"), b = await paper("wv-undo-tab-b");
        a.reader._window.Zotero_Tabs.select(a.reader.tabID);
        await highlight(a);
        a.reader._window.Zotero_Tabs.select(b.reader.tabID);
        await highlight(b);
        a.reader._window.Zotero_Tabs.select(a.reader.tabID);
        honest(await press("other tab newer, undo", a, "undo", [a, b]), 0, [1]);
    });

    it("a highlight, then Zotero's history emptied (a sync does it): Undo", async () => {
        const o = await paper("wv-undo-emptied");
        await highlight(o);
        UH().clear();   // syncRunner.js
        honest(await press("history emptied, undo", o, "undo", [o]), 0, []);
    });

    it("a highlight, Zotero's history emptied, then the title changed: Undo", async () => {
        const o = await paper("wv-undo-emptied-title");
        await highlight(o);
        UH().clear();
        await retitle(o);
        honest(await press("emptied then title, undo", o, "undo", [o]), 0, []);
    });

    /** The tooltip's first line for a step called `label`. */
    const tip = (dir, label) => { const wv = wvT.plugin(); return wv._wvUndoActionLabel(dir, label) + " (" + wv._wvNativeEditAccel(dir) + ")"; };
    const nameOf = (saw) => saw.name.split("\n")[0];
    const HL = "Add Highlight Annotation";
    /** A paper that is not open. */
    const closed = async (called, libraryID = Zotero.Libraries.userLibraryID) => {
        const item = /** @type {any} */ (new Zotero.Item("journalArticle"));
        item.libraryID = libraryID;
        item.setField("title", called);
        await item.saveTx({ skipSelect: true });
        const o = { item, reader: null };
        made.push(o);
        return o;
    };

    // The name says which change goes: Zotero's words, then whose it is when that is not the paper on screen.
    const editTitle = () => String(/** @type {any} */ (Zotero).ftl.formatValueSync("undo-action-edit-field", { field: Zotero.ItemFields.getLocalizedString("title"), count: 1 }));
    // The paper is called by its title of the moment: `t`.
    for (const [what, place, change] of /** @type {[string, (t: string) => string, (o: any) => Promise<any[]>][]} */ ([
        ["this paper's own title", () => "", async (o) => { await retitle(o); return []; }],
        ["the title of a paper that is not open", (t) => " (“" + t + "”)", async () => {
            const p = await closed("WV-TEST before");
            p.item.setField("title", "WV-TEST other paper");
            await p.item.saveTx({ undoAction: "undo-action-edit-field", undoActionArgs: { field: Zotero.ItemFields.getLocalizedString("title"), count: 1 } });
            return [p];
        }],
        ["the title of a paper in another library", (t) => " (“" + t + "”, WV-TEST group)", async () => {
            const p = await closed("WV-TEST before", group.libraryID);
            p.item.setField("title", "WV-TEST other paper");
            await p.item.saveTx({ undoAction: "undo-action-edit-field", undoActionArgs: { field: Zotero.ItemFields.getLocalizedString("title"), count: 1 } });
            return [p];
        }],
        ["the titles of two papers at once", () => " (" + /** @type {any} */ (Zotero.Libraries.get(Zotero.Libraries.userLibraryID)).name + ")", async () => {
            const both = [await closed("WV-TEST before 1"), await closed("WV-TEST before 2")];
            await Zotero.DB.executeTransaction(async () => {
                for (const p of both) { p.item.setField("title", "WV-TEST after"); await p.item.save(); }
                UH().stageAction("undo-action-edit-field", { field: Zotero.ItemFields.getLocalizedString("title"), count: 1 });
            });
            return both;
        }],
    ])) it("after a highlight, " + what + " changed: named, and taken back; then the highlight", async () => {
        const o = await paper("wv-undo-named", "WV-TEST on screen");
        await highlight(o);
        const all = [o, ...await change(o)], titles = all.map(title);
        titleStep();
        const saw = await press(what + ", undo", o, "undo", all);
        const seen = "\n" + JSON.stringify(saw);
        if (!one()) {
            assert.strictEqual(nameOf(saw), tip("undo", HL), "Zotero 10: the arrow keeps to this document" + seen);
            assert.deepEqual([annotations(o), all.map(title)], [0, titles], "Zotero 10: the highlight went, no title" + seen);
            return;
        }
        assert.strictEqual(nameOf(saw), tip("undo", editTitle() + place("WV-TEST other paper")), "the arrow's name" + seen);
        assert.include(saw.said, editTitle() + place("WV-TEST other paper"), "the message" + seen);
        assert.strictEqual(annotations(o), 1, "the highlight stays" + seen);
        all.forEach((p, i) => { if (place("") ? p !== o : p === o) assert.notStrictEqual(title(p), titles[i], "the title is as before" + seen); });
        // It can be done again, by the other arrow, under the same name; then both go, the newest first.
        const again = await press(what + ", redo", o, "redo", all);
        assert.strictEqual(nameOf(again), tip("redo", editTitle() + place("WV-TEST before")), "the Redo arrow's name\n" + JSON.stringify(again));
        assert.deepEqual(all.map(title), titles, "the title again\n" + JSON.stringify(again));
        await press(what + ", undo again", o, "undo", all);
        const last = await press(what + ", the highlight", o, "undo", all);
        assert.strictEqual(nameOf(last), tip("undo", HL), "then the highlight's name\n" + JSON.stringify(last));
        assert.strictEqual(annotations(o), 0, "the highlight is gone\n" + JSON.stringify(last));
    });

    it("a highlight in another tab, the newest: named with its paper, taken back and said there (Zotero 11)", async () => {
        const a = await paper("wv-undo-here", "WV-TEST here"), b = await paper("wv-undo-there", "WV-TEST there");
        const tabs = a.reader._window.Zotero_Tabs;
        tabs.select(a.reader.tabID);
        await highlight(a);
        tabs.select(b.reader.tabID);
        await highlight(b);
        tabs.select(a.reader.tabID);
        const saw = await press("other tab, named", a, "undo", [a, b]), seen = "\n" + JSON.stringify(saw);
        assert.strictEqual(nameOf(saw), tip("undo", one() ? HL + " (“WV-TEST there”)" : HL), "the arrow's name" + seen);
        assert.deepEqual([annotations(a), annotations(b)], one() ? [1, 0] : [0, 1], "[here, there]" + seen);
        assert.strictEqual(tabs.selectedID, (one() ? b : a).reader.tabID, "the tab of the change is on screen" + seen);
        // The message is where the change is: in that tab alone.
        assert.include(one() ? saw.there[0] : saw.said, one() ? HL + " (“WV-TEST there”)" : HL, "the message" + seen);
        assert.strictEqual(one() ? saw.said : saw.there[0], "", "no message in the other tab" + seen);
    });

    it("Zotero's history emptied: both arrows grey at once, and no row of it in the History menu (Zotero 11)", async () => {
        const o = await paper("wv-undo-grey");
        await highlight(o);
        assert.isOk(await wvT.waitFor(() => lit(o, "undo"), 5000), "fixture: lit");
        UH().clear();
        assert.strictEqual(lit(o, "undo"), !one(), "the Undo arrow");
        assert.isFalse(lit(o, "redo"), "the Redo arrow");
        assert.lengthOf(wvT.plugin()._wvTabUndoList(o.reader, doc(o), 100), one() ? 0 : 1, "rows");
    });

    it("a highlight, a step of Weavero's, a highlight: undone newest first, redone in the order they were made", async () => {
        const wv = wvT.plugin(), o = await paper("wv-undo-order"), ran = [];
        const scope = wv._wvOutlineUndoScope(wv._wvReaderAtt(o.reader));
        wv._wvUndoRegisterType("spec.arrow", { undo() { ran.push("undo"); }, redo() { ran.push("redo"); } });
        try {
            await highlight(o);
            await wvT.sleep(30);   // fixed-wait: two steps at two times of the clock
            wv._wvUndoPush(scope, { label: "WV-TEST step", type: "spec.arrow" });
            await wvT.sleep(30);   // fixed-wait: as above
            await highlight(o);
            const seen = [];
            for (const dir of ["undo", "undo", "undo", "redo", "redo", "redo"]) {
                await wvT.sleep(200);   // fixed-wait: a step is stamped as it lands, and the arrow follows
                seen.push([nameOf({ name: String(arrow(o, dir).getAttribute("title")) }) === tip(dir, HL) ? "highlight" : "step", dir]);
                const was = annotations(o), n = ran.length;
                arrow(o, dir).click();
                assert.isOk(await wvT.waitFor(() => annotations(o) !== was || ran.length !== n, 5000, 50), "a step ran: " + JSON.stringify(seen));
                seen[seen.length - 1].push(annotations(o));
            }
            assert.deepEqual(seen, [["highlight", "undo", 1], ["step", "undo", 1], ["highlight", "undo", 0],
                ["highlight", "redo", 1], ["step", "redo", 1], ["highlight", "redo", 2]], "[named, way, highlights left]");
            assert.deepEqual(ran, ["undo", "redo"]);
        }
        finally { wv._wvUndoClear(scope); }
    });

    it("the History menu: its rows are what can run, and a row takes along those above it (Zotero 11)", async () => {
        const wv = wvT.plugin(), o = await paper("wv-undo-menu", "WV-TEST on screen"), p = await closed("WV-TEST before");
        await highlight(o);
        p.item.setField("title", "WV-TEST other paper");
        await p.item.saveTx({ undoAction: "undo-action-edit-field", undoActionArgs: { field: Zotero.ItemFields.getLocalizedString("title"), count: 1 } });
        await highlight(o);
        await wvT.sleep(200);   // fixed-wait: the kind of the last highlight is read a moment after it
        wv._wvTabShowHistoryMenu(o.reader, doc(o), arrow(o, "undo"));
        const rows = [...doc(o).querySelectorAll(".wv-ctx-hist[data-wv-dir='undo']")];
        const names = rows.map((r) => r.children[2].textContent);
        assert.deepEqual(names, one() ? [HL, editTitle() + " (“WV-TEST other paper”)", HL] : [HL, HL]);
        /** @type {HTMLElement} */ (rows[1]).click();
        assert.isOk(await wvT.waitFor(() => annotations(o) === 1 && (!one() || title(p) === "WV-TEST before"), 6000, 50),
            "the row and those that go with it ran: " + JSON.stringify([annotations(o), title(p)]));
        assert.strictEqual(title(p), one() ? "WV-TEST before" : "WV-TEST other paper");
        assert.notInclude(note(o), "Stopped");
    });
});
