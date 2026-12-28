/* global describe, it, before, beforeEach, afterEach, after, assert, Zotero, Services, wvT */

// A command of the collections menu on a collection that is not selected, then the browser: what the browser saves goes to
// the collection Zotero shows as selected. On Zotero 10 it went to the right-clicked one, until the next click or key in
// Zotero's window (rolling review 12271937-2, I1; 2026-12-27). What is asked is what Zotero's connector asks:
// Zotero.Server.Connector.getSaveTarget(). Zotero's own commands and dialogs run here. The runner's window is never really
// left for another program: `leave()` says so to Weavero, by the window's own event.
describe("Weavero — a collections menu command, then the browser: saved where Zotero shows it", function () {
    this.timeout(40000);
    let wv, win, doc, cv, shown, other, item;
    const URLS = { bib: "chrome://zotero/content/bibliography.xhtml", exp: "chrome://zotero/content/exportOptions.xhtml", neu: "chrome://zotero/content/newCollectionDialog.xhtml", ask: "chrome://global/content/commonDialog.xhtml" };
    const zotero11 = () => !!(cv.tree && cv.tree.props && cv.tree.props.skipContextMenuSelection);
    const target = () => { const c = /** @type {any} */ (Zotero).Server.Connector.getSaveTarget().collection; return c ? c.name : null; };
    const row = (c) => doc.getElementById("collection-tree-row-" + cv.getRowIndexByID("C" + c.id));
    const evt = (type, o) => Object.assign({ type, button: 0, shiftKey: false, ctrlKey: false, metaKey: false, altKey: false, preventDefault() {}, stopPropagation() {} }, o);
    const dialogOf = (url) => Array.from(Services.wm.getEnumerator(null)).find((w) => w.location.href === url && w.document.readyState === "complete") || null;
    const FRONT = "_wvNobodyInFront";
    const leave = () => { wv[FRONT] = () => true; win.dispatchEvent(new win.Event("deactivate")); };
    const back = () => { delete wv[FRONT]; };
    /** Right-click `c`, choose the item `id`; `run`, what that item does. */
    function choose(c, id, run) {
        const g = doc._wvCollTreeGestures, menu = doc.getElementById("zotero-collectionmenu");
        g.onRightDown(evt("mousedown", { button: 2, target: row(c) }));
        g.onShowing({ target: menu });
        g.onHidden({ target: menu });
        const it = doc.createXULElement("menuitem"); it.id = id;
        g.onCommand(evt("command", { target: it }));
        if (zotero11()) return null;   // Zotero 11 hands the row to its own menu: the selection is not touched
        assert.equal(target(), c.name, "fixture: the command works on the right-clicked collection");
        return run ? run() : null;
    }
    /** The command's dialog, once open: the browser clicked, 1.5 s later (longer than a command is given) the save target
     *  noted, then `answer(w)`. Set BEFORE the command: a dialog holds its caller. A modal dialog also stops the timers of
     *  the window it opens over, and Zotero's question (confirmEx without a window) opens over the ACTIVE one, which can be
     *  the runner's page: no wait of the page, nor Mocha's limit, ends there. So Zotero's window is made the active one, and
     *  the steps run on a timer of the application's, without a promise. A dialog that is late or does not close is closed
     *  here, and `end()` says which. */
    function dialog(url, what, answer) {
        const timer = /** @type {any} */ (Components.classes["@mozilla.org/timer;1"]).createInstance(Ci.nsITimer);
        const t0 = Date.now();
        let w = null, seen = 0, answered = 0, held = "", error = "", over = false;
        win.focus();
        const stop = (why) => {
            error = why;
            if (why) Zotero.debug("[wv-test] collection-left: " + why);
            timer.cancel();
            over = true;
        };
        const names = () => Array.from(Services.wm.getEnumerator(null)).map((x) => x.location.href).join(", ");
        timer.initWithCallback({ notify() {
            try {
                const now = Date.now();
                if (!w) {
                    w = dialogOf(url);
                    if (w) { seen = now; leave(); }   // the browser clicked with the dialog open
                    else if (now - t0 > 15000) {
                        const late = Array.from(Services.wm.getEnumerator(null)).find((x) => /ommonDialog/.test(x.location.href));
                        stop("fixture: no dialog " + url + "; windows: " + names());
                        if (late) late.close();
                    }
                }
                else if (!answered) {
                    if (now - seen < 1500) return;
                    held = target();
                    answered = now;
                    answer(w);
                }
                else if (w.closed || !dialogOf(url)) stop("");
                else if (now - answered > 5000) { stop("fixture: the answer did not close " + url); w.close(); }
            }
            catch (e) { stop("fixture: " + wvT.errorText(e)); if (w && !w.closed) w.close(); }
        } }, 50, Ci.nsITimer.TYPE_REPEATING_SLACK);
        return { async end() {
            await wvT.waitFor(() => over, 25000, 50);
            timer.cancel();
            assert.equal(error, "");
            assert.isTrue(over, "fixture: the dialog's steps ended");
            assert.equal(held, other.name, "held while " + what + " is open");
        } };
    }
    /** Zotero's selection, its paint and the save target are the collection shown. */
    async function atHome(what) {
        await wvT.waitFor(() => target() === shown.name, 5000, 50);
        assert.equal(target(), shown.name, what + ": where the browser saves");
        assert.deepEqual([...cv.selection.selected].map((i) => cv.getRow(i).id), ["C" + shown.id], what + ": the row Zotero works with");
        assert.deepEqual(Array.from(doc.querySelectorAll("#collection-tree .row.selected")).map((e) => e.id), [row(shown).id], what + ": the row painted");
        assert.deepEqual((win.ZoteroPane.itemsView.collectionTreeRows || []).map((r) => r.id), ["C" + shown.id], what + ": the list");
    }

    before(async function () {
        wv = wvT.plugin(); win = Zotero.getMainWindow(); doc = win.document; cv = win.ZoteroPane.collectionsView;
        if (!doc._wvCollTreeGestures) this.skip();
        await Zotero.Styles.init();
        const make = async (name) => { const c = new Zotero.Collection(); c.name = name + Date.now(); await c.saveTx(); return c; };
        shown = await make("wv-left-shown-");
        item = new Zotero.Item("book"); item.setField("title", "Wv left"); await item.saveTx();
    });
    beforeEach(async function () {
        other = new Zotero.Collection(); other.name = "wv-left-other-" + Date.now(); await other.saveTx();
        await Zotero.DB.executeTransaction(() => other.addItem(item.id));
        await cv.selectByID("C" + shown.id);
        await wvT.waitFor(() => target() === shown.name && row(other) && (win.ZoteroPane.itemsView.collectionTreeRows || []).map((r) => r.id).join() === "C" + shown.id, 8000, 50);
        assert.equal(target(), shown.name, "fixture: the start");
    });
    afterEach(async function () {
        back();
        cv._editing = null;
        for (const u of Object.values(URLS)) { const w = dialogOf(u); if (w) w.close(); }
        doc._wvCollTreeGestures.settle();
        try { await other.eraseTx(); } catch (e) { /* ignored: erased by the case */ }
    });
    after(async function () {
        await cv.selectLibrary(Zotero.Libraries.userLibraryID);
        for (const o of [shown, item]) if (o) await o.eraseTx();
    });

    for (const [what, id, url, run] of /** @type {[string, string, string, () => unknown][]} */ ([
        ["Create Bibliography", "createBibCollection", URLS.bib, () => win.Zotero_File_Interface.bibliographyFromCollection()],
        ["Export", "exportCollection", URLS.exp, () => win.Zotero_File_Interface.exportCollection()],
        ["New Subcollection", "newSubcollection", URLS.neu, () => win.ZoteroPane.newCollection(win.ZoteroPane.getSelectedCollections()[0].key)]])) {
        it(what + ", cancelled", async function () {
            const asked = zotero11() ? null : dialog(url, "the dialog", (w) => w.close());
            await choose(other, id, run);
            if (asked) await asked.end();
            leave();
            await atHome(what);
        });
    }

    for (const yes of [false, true]) {
        it("Delete, its question answered " + (yes ? "Yes" : "No"), async function () {
            const asked = zotero11() ? null : dialog(URLS.ask, "the question", (w) => {
                const d = w.document.getElementById("commonDialog");
                if (yes) d.acceptDialog(); else d.cancelDialog();
            });
            await choose(other, "deleteCollection", () => win.ZoteroPane.deleteSelectedCollection());
            if (asked) await asked.end();
            leave();
            await atHome("Delete");
            if (!zotero11()) assert.equal(!!other.deleted, yes, "the right-clicked collection");
            assert.isFalse(!!shown.deleted, "never the one shown");
        });
    }

    it("Delete whose question is late: held until it has come", async function () {
        choose(other, "deleteCollection", null);
        leave();
        await wvT.sleep(2500);   // fixed-wait: well past the time other commands are given
        assert.equal(target(), zotero11() ? shown.name : other.name);
        back();
        doc._wvCollTreeGestures.settle();   // a click in Zotero
        await atHome("a click");
    });

    it("Rename under way: held; given back once it is over", async function () {
        choose(other, "editSelectedCollection", null);
        if (!zotero11()) cv._editing = cv.getRow(cv.getRowIndexByID("C" + other.id));
        leave();
        await wvT.sleep(2000);   // fixed-wait: longer than a command is given
        assert.equal(target(), zotero11() ? shown.name : other.name, "while typing");
        cv._editing = null;
        await atHome("Rename");
    });

    it("the browser clicked with the menu still open", async function () {
        const g = doc._wvCollTreeGestures, menu = doc.getElementById("zotero-collectionmenu");
        g.onRightDown(evt("mousedown", { button: 2, target: row(other) }));
        g.onShowing({ target: menu });
        leave();
        g.onHidden({ target: menu });
        await atHome("the menu");
    });

    it("Zotero still in front: the command keeps its row", async function () {
        choose(other, "exportCollection", null);
        wv[FRONT] = () => false;
        win.dispatchEvent(new win.Event("deactivate"));
        await wvT.sleep(2000);   // fixed-wait: longer than a command is given
        assert.equal(target(), zotero11() ? shown.name : other.name);
    });
});
