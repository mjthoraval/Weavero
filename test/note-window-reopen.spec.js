/* global describe, it, before, after, afterEach, assert, Zotero, Services, wvT */

// A note opened in a window of its own just after the window that had it was closed (2026-12-29). The closed window's editor
// leaves Zotero.Notes' list only once its window has gone and it has saved, in a transaction: found there before that, it was
// focused, and no window came. The case holds that last step for a moment, as a busy database does.
// Zotero 11 has no window of a note alone (wvT.NATIVE_RETIRED): a main window opens, the note in its tab.

describe("Weavero — a note's window, closed and opened again at once (Zotero 10: Zotero 11 has no window of a note alone)", function () {
    this.timeout(60000);
    const N = /** @type {any} */ (Zotero.Notes), HELD_MS = 1500, PREF = "weavero.noteOpenInDeckWindow";
    let note, pref, leave, had = new Set();
    const all = () => {
        const out = [], en = Services.wm.getEnumerator(null);
        while (en.hasMoreElements()) out.push(en.getNext());
        return out.filter((w) => !w.closed);
    };
    const windows = () => {
        const out = [], en = Services.wm.getEnumerator("zotero:note");
        while (en.hasMoreElements()) out.push(en.getNext());
        return out.filter((w) => !w.closed && w.name === "zotero-note-" + note.id);
    };
    const open = () => N.open(note.id, undefined, { openInWindow: true });
    /** The note's editors in windows of their own. A note just made is selected, and the main window's item pane shows it in an
     *  editor of its own, in the same list: that one stays, rightly (2026-12-29). */
    const editors = () => N._editorInstances.filter((r) => r.itemID === note.id && r.viewMode === "window");

    before(async function () {
        if (!wvT.plugin()) wvT.absent("plugin");
        pref = Zotero.Prefs.get(PREF);
        Zotero.Prefs.set(PREF, false);   // Zotero's own note window
        note = new Zotero.Item("note");
        note.libraryID = Zotero.Libraries.userLibraryID;
        note.setNote("<p>WV-TEST note window</p>");
        await note.saveTx();
        leave = N.unregisterEditorInstance;
        had = new Set(all());
    });
    afterEach(async function () {
        N.unregisterEditorInstance = leave;
        // Every window a case opened, of whatever kind.
        const mine = () => all().filter((w) => !had.has(w));
        for (const w of mine()) w.close();
        await wvT.waitFor(() => (!mine().length && !editors().length) || null, 10000, 100);
        assert.deepEqual({ windows: mine().map((w) => String(w.location.href)), editors: editors().length }, { windows: [], editors: 0 }, "nothing opened here stays: no window, no editor of one in Zotero's list");
    });
    after(async function () {
        if (pref === undefined) Zotero.Prefs.clear(PREF); else Zotero.Prefs.set(PREF, pref);
        await wvT.erase(note);
    });

    it("its old editor still in Zotero's list: a window comes, with the note", async function () {
        await open();
        const [first] = windows();
        assert.isOk(first, "fixture: the note's window");
        let held = 0;
        N.unregisterEditorInstance = async function (r) { held++; await wvT.sleep(HELD_MS); return leave.call(N, r); };   // fixed-wait: a busy database
        first.close();
        assert.lengthOf(editors(), 1, "fixture: the closed window's editor is still listed");
        await open();
        const now = windows();
        assert.strictEqual(now.length, 1, "one window with the note");
        assert.isTrue(now[0] !== first, "a new one");
        assert.isAtLeast(held, 1, "the old editor's leaving was the one held");
    });

    it("the window still open: it is used again, no second one comes, and nothing is waited for", async function () {
        await open();
        const [first] = windows(), t0 = Date.now();
        await open();
        assert.isBelow(Date.now() - t0, 2000, "at once");
        await wvT.sleep(500);   // fixed-wait: a second window would come here
        const now = windows();
        assert.strictEqual(now.length, 1, "one window with the note");
        assert.isTrue(now[0] === first, "the same one");
    });
});
