/* global describe, it, before, after, assert, Zotero, wvT */

// Zotero 10: a new main window Weavero opens itself (Ctrl+N, the hamburger; no windows of Zotero's own)
// lands on My Library, and its enforcer (tabs.ts _wvInitDevMainWindow, enforceLib) selects it again every
// 250 ms, up to 10 passes, until a pass reads it -- Zotero's collection tree selects the GLOBAL
// lastViewedFolder when it mounts, after Weavero's first select (src-ts-windows.md, "a NEW main window's
// collection tree selects lastViewedFolder"). Until 2026-12-05 it also took back the USER's own click made
// before such a pass: up to ~2.5 s after the window opened, the window jumped back to My Library (found in
// bm-layout-tree.spec.js's second-window race, bmlT7). The user's trusted press or key in the window's
// collections column now ends it.
//
// A trusted press needs windowUtils.sendMouseEvent (Zotero 10 has it; Zotero 11 opens its own windows,
// so this path never runs there: NATIVE_RETIRED in 000-helpers.spec.js).

describe("Weavero — a new Zotero 10 main window keeps the user's first click", function () {
    this.timeout(90000);
    let wv, win, C1, C2, lvfHad;
    /** @type {any[]} */
    const opened = [];
    const lib = () => Zotero.Libraries.userLibraryID;
    const shownRow = (w) => { try { const r = w.ZoteroPane.getCollectionTreeRows(); return r && r[0] ? r[0].id : null; } catch (e) { return null; } };
    const open = async () => {
        const w = await wvT.openMainWindow(undefined, { early: true });   // The landing on My Library is what is tested here.
        assert.ok(w, "fixture: a new main window");
        opened.push(w);
        await wvT.front(win);
        return w;
    };
    const closeAll = async () => {
        for (const w of opened.splice(0)) {
            try { if (!w.closed) { w.close(); await wvT.waitFor(() => w.closed || null, 10000, 50); } } catch (e) {}
        }
        try { win.focus(); } catch (e) {}
    };
    const makeColl = async (name) => {
        const c = new Zotero.Collection({ name: "wv-devsel " + name + " " + Zotero.Utilities.randomString(), libraryID: lib() });
        await c.saveTx({ skipSelect: true });
        return c;
    };

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        win = Zotero.getMainWindow();
        lvfHad = Zotero.Prefs.get("lastViewedFolder");
        C1 = await makeColl("C1");
        C2 = await makeColl("C2");
    });

    after(async function () {
        await closeAll();
        try { if (lvfHad === undefined) Zotero.Prefs.clear("lastViewedFolder"); else Zotero.Prefs.set("lastViewedFolder", lvfHad); } catch (e) {}
        for (const c of [C1, C2]) { try { if (c && !c.deleted) await c.eraseTx(); } catch (e) {} }
        try { await win.ZoteroPane.collectionsView.selectLibrary(lib()); } catch (e) {}
    });

    it("with no click it lands on My Library, over Zotero's lastViewedFolder", async () => {
        Zotero.Prefs.set("lastViewedFolder", "C" + C2.id);
        const w = await open();
        // fixed-wait: the enforcer's 10 passes of 250 ms, then a margin; what is read is where it rests.
        await wvT.sleep(3500);
        assert.strictEqual(shownRow(w), "L" + lib(), "the new window on My Library (lastViewedFolder was C" + C2.id + ")");
        await closeAll();
    });

    it("a click on a collection in its first second is kept", async () => {
        // Zotero's mount select (lastViewedFolder, another collection) keeps the enforcer going past its
        // first pass, so the click lands while it still runs.
        Zotero.Prefs.set("lastViewedFolder", "C" + C2.id);
        const w = await open();
        const cv = w.ZoteroPane.collectionsView;
        const id = "C" + C1.id;
        const i = await wvT.waitFor(() => { const x = cv.getRowIndexByID(id); return x === false ? null : x + 1; }, 5000, 20);
        assert.ok(i, "fixture: C1's row in the new window (rows " + cv.rowCount + ")");
        // The press goes to the collection tree's box, not to C1's row: a second window the runner never
        // raises may draw no row at all (bmlT12 on Zotero 10: getElementByIndex null for 3 s), while its
        // layout -- what a trusted press hits -- is there. The row's own click then selects it, as Zotero's
        // mousedown handler would.
        const box = w.document.getElementById("zotero-collections-tree");
        assert.ok(box, "fixture: the collection tree's box");
        const r = box.getBoundingClientRect();
        assert.isAbove(r.width * r.height, 0, "fixture: the tree's box laid out (" + r.width + " x " + r.height + ")");
        const x = r.left + Math.min(40, r.width / 2), y = r.top + Math.min(20, r.height / 2);
        const wu = /** @type {any} */ (w).windowUtils;
        assert.isFunction(wu && wu.sendMouseEvent, "fixture: a trusted press (windowUtils.sendMouseEvent)");
        const shownAtClick = shownRow(w);
        wu.sendMouseEvent("mousedown", x, y, 0, 1, 0);
        wu.sendMouseEvent("mouseup", x, y, 0, 1, 0);
        await cv.selectByID(id);
        const took = await wvT.waitFor(() => shownRow(w) === id || null, 3000, 20);
        assert.ok(took, "the click selected C1 (shown " + shownRow(w) + ", " + shownAtClick + " at the click)");
        // fixed-wait: past the enforcer's last possible pass (10 x 250 ms from the window's first).
        await wvT.sleep(3000);
        assert.strictEqual(shownRow(w), id, "the user's click kept: no jump back to My Library (" + shownAtClick + " at the click)");
        await closeAll();
    });

    // Review 2026-12-06: the column also holds the collections toolbar (the left-tab strip, the default
    // layout, and its funnel), New Collection, the tree's scrollbar, the tags splitter and the tag
    // selector. A press there selects no row, yet it stopped the enforcer, and Zotero's lastViewedFolder
    // restore could then win. Only a press that can select a row counts (tabs.ts _wvDevWinUserSelAt).
    it("only a press that can select a row counts as the user's select", () => {
        const doc = win.document;
        const at = (el, type) => wv._wvDevWinUserSelAt(el, type || "mousedown");
        const tree = doc.getElementById("zotero-collections-tree");
        assert.ok(tree, "fixture: the collection tree's box");
        assert.isTrue(at(tree), "a press on the tree's box");
        assert.isTrue(at(tree, "keydown"), "a key in the tree");
        const row = tree.querySelector(".row");
        if (row) assert.isTrue(at(row), "a press on a row");
        // The tree's scrollbar: a press there targets its native-anonymous parts, stand-ins here.
        for (const name of ["scrollbar", "thumb", "slider", "scrollbarbutton"]) {
            const part = doc.createXULElement(name);
            tree.appendChild(part);
            try { assert.isFalse(at(part), "a press on the tree's " + name); }
            finally { part.remove(); }
        }
        const others = [
            ["the collections toolbar", doc.getElementById("zotero-collections-toolbar")],
            ["New Collection", doc.getElementById("zotero-tb-collection-add")],
            ["the left-tab strip", doc.querySelector("[id^='zotero-collections-pane'] .wv-lt-strip")],
            ["the tags splitter", doc.getElementById("zotero-tags-splitter")],
            ["the tag selector", doc.getElementById("zotero-tag-selector-container") || doc.getElementById("zotero-tag-selector")],
        ];
        assert.isAbove(others.filter(([, el]) => !!el).length, 2, "fixture: the column's other parts: " + others.map(([n, el]) => n + "=" + !!el).join(", "));
        for (const [name, el] of others) {
            if (!el) continue;
            assert.isFalse(at(el), "a press on " + name);
            assert.isFalse(at(el, "keydown"), "a key in " + name);
            if (el.firstElementChild) assert.isFalse(at(el.firstElementChild), "a press inside " + name);
        }
        // The bookmarks list beside the tree (bookmarks-pane.ts _wvBmpBuild), stand-ins in a scratch box.
        const box = doc.createElement("div");
        box.innerHTML = '<div class="wv-bmp-now"><span>x</span></div><div class="wv-bmp-list"><div class="wv-bmp-row"><span>b</span></div><div class="wv-bmp-row wv-bmp-folder"><span>f</span></div></div>';
        const [nowSpan, bmSpan, folderSpan] = Array.from(box.querySelectorAll("span"));
        assert.isTrue(at(nowSpan), "a press on the Current line");
        assert.isTrue(at(bmSpan), "a press on a bookmark row");
        assert.isFalse(at(folderSpan), "a press on a folder row (it only opens)");
        assert.isFalse(at(null), "no target");
    });

    it("a press on the tag selector leaves the landing on My Library", async () => {
        Zotero.Prefs.set("lastViewedFolder", "C" + C2.id);
        const w = await open();
        const ts = w.document.getElementById("zotero-tag-selector-container") || w.document.getElementById("zotero-tag-selector");
        assert.ok(ts, "fixture: the new window's tag selector");
        const r = ts.getBoundingClientRect();
        assert.isAbove(r.width * r.height, 0, "fixture: the tag selector laid out (" + r.width + " x " + r.height + ")");
        // Its corner, clear of any tag: a press that selects nothing.
        const x = r.left + 2, y = r.top + 2;
        const hits = [];
        const spy = (e) => { if (e.isTrusted) hits.push(e.target); };
        w.addEventListener("mousedown", spy, true);
        const hooked = () => wvT.lib().wvListenKeys(w).some(k => k.key === "lazy:devInit:userSel:mousedown");
        const shownAtPress = shownRow(w);
        try {
            assert.isTrue(hooked(), "fixture: the enforcer still running at the press (shown " + shownAtPress + ")");
            const wu = /** @type {any} */ (w).windowUtils;
            assert.isFunction(wu && wu.sendMouseEvent, "fixture: a trusted press (windowUtils.sendMouseEvent)");
            wu.sendMouseEvent("mousedown", x, y, 0, 1, 0);
            wu.sendMouseEvent("mouseup", x, y, 0, 1, 0);
        }
        finally { w.removeEventListener("mousedown", spy, true); }
        assert.equal(hits.length, 1, "fixture: one trusted press");
        assert.ok(hits[0].closest && hits[0].closest("#zotero-collections-pane"), "fixture: the press in the collections column (" + (hits[0].id || hits[0].localName) + ")");
        assert.isFalse(wv._wvDevWinUserSelAt(hits[0], "mousedown"), "fixture: on no row (" + (hits[0].id || hits[0].localName) + ")");
        // fixed-wait: the enforcer's 10 passes of 250 ms, then a margin; what is read is where it rests.
        await wvT.sleep(3500);
        assert.strictEqual(shownRow(w), "L" + lib(), "still landed on My Library (lastViewedFolder C" + C2.id + "; " + shownAtPress + " at the press)");
        await closeAll();
    });
});
