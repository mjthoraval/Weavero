/* global describe, it, before, beforeEach, after, assert, Zotero, Services, wvT */

// The note outline in a narrow note window (noteout140, 2026-12-22). A note's window opens 400 px wide, Zotero's own and the
// one of a researcher's note (people-notewin.ts): the outline (200 px) left the text half of it. Contracts, one rule for both:
//  - opened less than 520 px wide, the window starts with its outline closed; that start is not kept as a choice;
//  - its width is read once, as it opens: narrowed or widened by hand after, the outline stays as it is;
//  - the toolbar's button opens it as ever, and that choice wins in the next windows, narrow ones too.
// Zotero 11 has no window of a note alone: "Open Note in New Window" opens a window like the main one with the note in a tab
// (notes.js _openInNewWindow), never under 570 px wide (zotero.scss, #main-window's min-width). Zotero's own window is
// checked where there is one.
describe("Weavero — note outline: a narrow note window", function () {
    this.timeout(120000);
    let wv, win, note, person, had, geom, size;
    const URL = "chrome://zotero/content/note.xhtml", ID = "zotero-note-window", GEOM = "extensions.zotero.weavero.people.noteWindow";
    const hasNoteWindow = (/** @type {any} */ (Zotero).platformMajorVersion || 0) < 153;
    const wins = [];
    const edOf = (w) => w.document.querySelector("note-editor");
    const panel = (w) => edOf(w).querySelector(".wv-note-outline");
    const btn = (w) => edOf(w).querySelector("iframe#editor-view").contentDocument.querySelector(".toolbar .start > .wv-nn-outline-toggle");
    const isOpen = (w) => {
        const p = panel(w), open = !p.hasAttribute("data-wv-closed");
        assert.strictEqual(w.getComputedStyle(p).display !== "none", open, "the panel is drawn as its state says");
        assert.strictEqual(btn(w).getAttribute("aria-pressed"), String(open), "the button says the same");
        return open;
    };
    /** How far the window's editor has come, for a failure's message: which step never came says whose it is. */
    const stages = (w) => {
        const f = () => edOf(w).querySelector("iframe#editor-view"), page = () => f().contentWindow.wrappedJSObject, d = () => f().contentDocument;
        const steps = {
            item: () => edOf(w).item, "Zotero's editor": () => edOf(w)._editorInstance, address: () => d().location.href,
            "the page's editor": () => page()._currentEditorInstance, view: () => page()._currentEditorInstance._editorCore.view,
            toolbar: () => d().querySelector(".toolbar .start"), "Weavero's code": () => page().__wvInstallNoteLinkify,
            landed: () => d()._wvNnCodeLanded, panel: () => panel(w), button: () => btn(w),
        };
        return Object.entries(steps).map(([k, get]) => { try { const v = get(); return k + ": " + (typeof v === "string" ? v : v ? "yes" : "no"); } catch (e) { return k + ": no (" + String(e).slice(0, 60) + ")"; } }).join(", ");
    };
    const drawn = async (w, what) => {
        const ok = await wvT.waitFor(() => { try { wv._processNoteEditors(); return panel(w) && btn(w) ? true : null; } catch (e) { return null; } }, 30000, 100);
        assert.isOk(ok, what + ": the outline and its button" + (ok ? "" : " -- " + stages(w)));
        return w;
    };
    /** Each kind's window, opened `width` px wide. */
    const KINDS = {
        "a library note's window": async (width) => {
            Services.xulStore.setValue(URL, ID, "width", String(width));
            Services.xulStore.setValue(URL, ID, "height", "400");
            win.ZoteroPane.openNote(note.id, { openInWindow: true });
            return wvT.waitFor(() => { const w = /** @type {any} */ (Services.wm.getMostRecentWindow("zotero:note")); return w && w.location.href === URL && w.document.readyState === "complete" ? w : null; }, 15000, 50);
        },
        "a researcher's note window": async (width) => {
            Services.prefs.setStringPref(GEOM, JSON.stringify({ x: 40, y: 40, w: width, h: 400 }));
            return wv._wvPpNotewinOpen(win, person.id);
        },
    };
    const openAt = async (kind, width) => {
        const w = await KINDS[kind](width);
        assert.isOk(w, kind);
        wins.push(w);
        await drawn(w, kind);
        assert.closeTo(w.innerWidth, width, 25, kind + ": its width");
        return w;
    };
    const closeAll = async () => {
        while (wins.length) { const w = wins.pop(); try { w.close(); } catch (e) {} await wvT.waitFor(() => (w.closed ? true : null), 5000, 50); }
        await wvT.waitFor(() => (wv._wvPpNotewinHolds(person.id) ? null : true), 8000, 50);
        await wvT.sleep(300);   // fixed-wait: the closed editor's save.
    };

    before(async function () {
        wv = wvT.plugin();
        for (const m of ["_wvNnOutlineOpen", "_wvPpNotewinOpen", "_wvPpNotewinHolds", "_wvPeopleCreate", "_wvPeopleSave", "_wvPeopleRemove"]) wvT.method(m);
        win = Zotero.getMainWindow();
        had = wv._wvNv.outline.open;
        size = ["width", "height"].map((k) => (Services.xulStore.hasValue(URL, ID, k) ? Services.xulStore.getValue(URL, ID, k) : null));
        geom = Services.prefs.getStringPref(GEOM, "");
        note = new Zotero.Item("note");
        note.libraryID = Zotero.Libraries.userLibraryID;
        note.setNote('<div data-schema-version="9"><h1>WV-OUTLINE-WINDOW Drops</h1><p>First text.</p><h2>Films</h2><p>Second text.</p></div>');
        await note.saveTx();
        person = await wv._wvPeopleCreate("Narrowick", "Ottoline");
        person.check = false;
        await wv._wvPeopleSave([person]);
    });

    beforeEach(async function () { await closeAll(); wv._wvNv.outline.open = undefined; });

    after(async function () {
        await closeAll();
        wv._wvNv.outline.open = had;
        wv._wvNvSave();
        ["width", "height"].forEach((k, i) => { if (size[i] === null) Services.xulStore.removeValue(URL, ID, k); else Services.xulStore.setValue(URL, ID, k, size[i]); });
        if (geom) Services.prefs.setStringPref(GEOM, geom); else Services.prefs.clearUserPref(GEOM);
        try { await wv._wvPeopleRemove(person.id); } catch (e) {}
        await wvT.sleep(1200);   // fixed-wait: a closed editor's save, before its note goes (note-outline.spec.js).
        await note.eraseTx();
    });

    for (const kind of Object.keys(KINDS)) {
        if (kind === "a library note's window" && !hasNoteWindow) continue;
        it(kind + ": opened at 400 px, the outline is closed, and no choice is kept; at 600 px it is open", async function () {
            let w = await openAt(kind, 400);
            assert.isFalse(isOpen(w), "at 400 px");
            assert.isUndefined(wv._wvNv.outline.open, "no choice kept");
            await closeAll();
            w = await openAt(kind, 600);
            assert.isTrue(isOpen(w), "at 600 px");
        });

        it(kind + ": narrowed or widened by hand, the outline stays as it is", async function () {
            for (const { from, to, open } of [{ from: 600, to: 420, open: true }, { from: 400, to: 700, open: false }]) {
                const w = await openAt(kind, from);
                w.resizeTo(to, w.outerHeight);
                assert.isOk(await wvT.waitFor(() => (Math.abs(w.innerWidth - to) < 30 ? true : null), 5000, 50), "the window at " + to + " px: " + w.innerWidth);
                wv._wvNoteNavRefreshAll();
                await drawn(w, kind);
                assert.strictEqual(isOpen(w), open, from + " px, then " + to);
                await closeAll();
            }
        });

        it(kind + ": the button opens it at 400 px, and the next window at 400 px opens with it", async function () {
            let w = await openAt(kind, 400);
            btn(w).click();
            assert.isTrue(isOpen(w), "the button");
            assert.deepEqual(wv._wvNv.outline.open, { window: true }, "the choice");
            await closeAll();
            w = await openAt(kind, 400);
            assert.isTrue(isOpen(w), "the next one");
        });
    }

    // The editor's view is there before the page's toolbar, which React draws in a task of its own. Weavero's code
    // landing in between drew the outline without its button, and no later sweep drew it (found on the code, 2026-12-23,
    // after two runs on Zotero 10 where the first window's outline or button never came).
    it("the page's toolbar comes after Weavero's code: the outline's button comes with it, without an edit", async function () {
        const w = await openAt("a researcher's note window", 400);
        const d = edOf(w).querySelector("iframe#editor-view").contentDocument;
        const start = d.querySelector(".toolbar .start");
        btn(w).remove();
        start.className = "wv-test-late";   // no `.toolbar .start` yet
        d._wvNnCodeLanded = "";
        wv._processNoteEditors();
        assert.isOk(await wvT.waitFor(() => d._wvNnCodeLanded || null, 5000, 20), "the code landed");
        assert.isNull(d.querySelector(".wv-nn-outline-toggle"), "no toolbar, no button");
        start.className = "start";
        assert.isOk(await wvT.waitFor(() => btn(w), 5000, 50), "the button");
        assert.isFalse(isOpen(w), "closed at 400 px, as it opened");
    });
});
