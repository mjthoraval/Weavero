/* global describe, it, before, beforeEach, afterEach, assert, Zotero, Services, Components, wvT */

// What an undo or a redo did, said while the reader's sidebar is closed (src/lib/page-note.ts, undo.ts _wvTabUndoSay). The message went
// at the foot of the sidebar's pane, and with the sidebar closed nobody saw it. MJT 2026-12-31, "Message on the page": after an
// annotation, or a change made elsewhere, the sidebar stays closed and the same message is at the foot of the page for a few
// seconds; after an outline entry or a bookmark the sidebar opens on its pane, as before.
// Real readers, both Zoteros. "Seen" is asked of the point at the message's middle, never of its box alone: a first drawing had a
// box and was painted under the page.
describe("Weavero — an undo with the reader's sidebar closed is said on the page", function () {
    this.timeout(120000);
    const Cu = Components.utils, DARK = "ui.systemUsesDarkTheme";
    const UH = () => /** @type {any} */ (Zotero).UndoHistory;
    const one = () => typeof UH().registerProvider === "function";
    const HL = "Add Highlight Annotation";
    let wv, made = [], scopes = [], closers = [];

    before(function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        for (const m of ["_wvTabUndoRedo", "_wvTabUndoSay", "_wvTabUndoStopped", "_wvUndoPush"]) wvT.method(m);
        wv._wvUndoRegisterType("spec.pagenote", { undo() {}, redo() {} });
    });

    beforeEach(() => { made = []; scopes = []; closers = []; UH().clear(); });

    afterEach(async () => {
        for (const f of closers.reverse()) f();
        for (const s of scopes) wv._wvUndoClear(s);
        // The sidebar as it was: Zotero opens the next document with it as it is now.
        for (const o of made.slice().reverse()) if (o.reader && o.was !== undefined && sidebar(o) !== o.was) button(o);
        for (const o of made) if (o.reader) wvT.closeReaderTab(o.reader);
        for (const o of made) await wvT.erase(o.item);
        UH().clear();
    });

    const ir = (o) => o.reader._internalReader;
    const am = (o) => ir(o)._annotationManager;
    const doc = (o) => o.reader._iframeWindow.document;
    const tabs = (o) => o.reader._window.Zotero_Tabs;
    const arrow = (o, dir) => doc(o).querySelector(".toolbar [data-wv-undo='" + dir + "']");
    const notes = (o) => /** @type {HTMLElement[]} */ (Array.from(doc(o).querySelectorAll(".wv-readingmode-note")));
    const text = (o) => notes(o).map((n) => n.textContent).join(" | ");
    const onPage = (o) => notes(o).filter((n) => !!n.closest(".split-view"));
    const sidebar = (o) => !!ir(o)._state.sidebarOpen;
    /** Zotero's own button: only what it does is kept for the tabs (reader-undo-arrow.spec.js). */
    const button = (o) => /** @type {HTMLElement} */ (doc(o).getElementById("sidebarToggle")).click();
    const annotations = (o) => am(o)._annotations.length;
    /** What is painted at the middle of `n`; it lets clicks through, so it is asked with them caught. */
    const at = (n) => {
        const r = n.getBoundingClientRect(), was = n.style.pointerEvents;
        n.style.pointerEvents = "auto";
        try { return n.ownerDocument.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); }
        finally { n.style.pointerEvents = was; }
    };

    /** Zotero has saved and told all of the last change (reader-undo-arrow.spec.js `recorded`). */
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

    /** A paper with its PDF open in a tab of its own, one highlight on it, the sidebar closed or `open`. */
    const paper = async (name, open = false) => {
        const o = { item: await wvT.createItem("journalArticle", { title: "WV-TEST " + name }), reader: /** @type {any} */ (null), was: /** @type {boolean | undefined} */ (undefined) };
        made.push(o);
        const att = await wvT.createTestPDFItem("wv-page-note-" + name, { parentItemID: o.item.id });
        o.reader = await wvT.openReaderTab(att.id);
        assert.isOk(o.reader, "fixture: the reader's tab");
        await Cu.waiveXrays(ir(o))._primaryView.initializedPromise;
        assert.isOk(await wvT.waitFor(() => arrow(o, "undo") && arrow(o, "redo"), 20000), "fixture: the two arrows");
        o.was = sidebar(o);
        if (o.was !== open) button(o);
        assert.isOk(await wvT.waitFor(() => !!doc(o).getElementById("sidebarContent") === open, 10000), "fixture: the sidebar is " + (open ? "open" : "closed"));
        await highlight(o);
        await wvT.waitFor(() => !arrow(o, "undo").classList.contains("wv-undo-off"), 5000);
        return o;
    };
    /** A highlight made in the reader, saved by it. */
    const highlight = async (o) => {
        const a = am(o).addAnnotation(Cu.cloneInto({ type: "highlight", color: "#ffd400", sortIndex: "00000|000000|00000", pageLabel: "1",
            text: "WV-TEST", position: { pageIndex: 0, rects: [[20, 20, 60, 30]] } }, o.reader._iframeWindow));
        assert.isOk(a, "fixture: the highlight is made");
        assert.isOk(await wvT.waitFor(() => Zotero.Items.getByLibraryAndKey(o.item.libraryID, String(a.id)), 15000), "fixture: the highlight is saved");
        await recorded();
    };
    /** The observers of the page's message that are registered now, by their id. */
    const observers = () => {
        const N = /** @type {any} */ (Zotero.Notifier), add = N.registerObserver, off = N.unregisterObserver, live = new Map();
        N.registerObserver = function (o, _types, id) { const key = add.apply(this, arguments); if (id === "wv-page-note") live.set(key, o); return key; };
        N.unregisterObserver = function (key) { live.delete(key); return off.apply(this, arguments); };
        closers.push(() => { N.registerObserver = add; N.unregisterObserver = off; });
        return live;
    };
    /** A click on an arrow, then its message in `where`, whole and seen. */
    const press = async (o, dir, where = o) => {
        const was = notes(where);
        arrow(o, dir).click();
        assert.isOk(await wvT.waitFor(() => notes(where).some((n) => !was.includes(n)), 6000, 30), dir + ": a message\nsidebar open: " + sidebar(where));
        await wvT.sleep(200);   // fixed-wait: a note in a pane may still move to the pane Zotero draws (undo.ts, 150 ms)
        assert.lengthOf(notes(where), 1, "one message at a time");
        const n = notes(where)[0], top = at(n);
        assert.isTrue(top === n, "the message is seen, not under " + (top ? top.localName + "." + top.className : "nothing"));
        return n;
    };
    const shut = (o) => assert.deepEqual([sidebar(o), !!doc(o).getElementById("sidebarContent")], [false, false], "the sidebar stays closed");

    it("a highlight undone, then redone: the sidebar stays closed, the message is at the foot of the page, centred, and goes", async () => {
        const o = await paper("closed"), had = doc(o).activeElement;
        const n = await press(o, "undo");
        shut(o);
        assert.strictEqual(annotations(o), 0, "undone");
        assert.strictEqual(text(o), "Undone: " + HL);
        const r = n.getBoundingClientRect(), p = doc(o).querySelector(".split-view > .primary-view").getBoundingClientRect();
        assert.isAtMost(Math.abs((r.left + r.right) / 2 - (p.left + p.right) / 2), 1, "centred on the page");
        assert.isAtMost(Math.abs(p.bottom - r.bottom - 20), 1, "at its foot");
        assert.isAtMost(r.width, 420, "no wider than that");
        assert.isAtLeast(r.left, p.left, "inside the page");
        assert.isFalse(doc(o).elementFromPoint(r.x + r.width / 2, r.y + r.height / 2) === n, "a click goes through it, to the page");
        assert.isTrue(doc(o).activeElement === had, "it takes no focus");
        assert.isOk(await wvT.waitFor(() => !notes(o).length, 6000, 50), "gone by itself");

        await press(o, "redo");
        shut(o);
        assert.strictEqual(annotations(o), 1, "redone");
        assert.strictEqual(text(o), "Redone: " + HL);
        assert.lengthOf(Array.from(ir(o)._state.selectedAnnotationIDs), 0, "the annotation is not selected: its popup would open over the page");
        assert.isNull(doc(o).querySelector(".view-popup"), "no popup");
        assert.isOk(await wvT.waitFor(() => Cu.waiveXrays(ir(o))._primaryView._highlightedPosition, 1500, 20), "its place is lit");
    });

    it("Ctrl+Z and Edit > Undo on a highlight: shown and said as from the arrow, once", async () => {
        const o = await paper("key"), say = wv._wvTabUndoSay, said = [];
        wv._wvTabUndoSay = function (_d, words) { said.push(words); return say.apply(this, arguments); };
        closers.push(() => { delete wv._wvTabUndoSay; if (wv._wvTabUndoSay !== say) wv._wvTabUndoSay = say; });
        // What the key and the menu call: Zotero 11's one history (undoHistory.js cmd_undo), Zotero 10's reader.
        const key = (dir) => (one() ? UH()[dir]() : ir(o)[dir]());
        for (const [dir, words, left] of /** @type {["undo" | "redo", string, number][]} */ ([["undo", "Undone: " + HL, 0], ["redo", "Redone: " + HL, 1]])) {
            said.length = 0;
            key(dir);
            assert.isOk(await wvT.waitFor(() => annotations(o) === left && onPage(o).length === 1, 6000, 30), dir + ": on the page: " + text(o) + ", highlights " + annotations(o));
            await wvT.sleep(400);   // fixed-wait: that nothing more is said has no event
            assert.deepEqual(said, [words]);
            assert.isTrue(at(onPage(o)[0]) === onPage(o)[0], "seen");
            shut(o);
        }
        said.length = 0;
        await press(o, "undo");
        await wvT.sleep(400);   // fixed-wait: as above
        assert.deepEqual(said, ["Undone: " + HL], "from the arrow: once too");
    });

    it("a change made elsewhere (Zotero 11): the sidebar stays closed, the message on the page names the paper", async () => {
        const o = await paper("here"), other = await wvT.createItem("journalArticle", { title: "WV-TEST before" });
        made.push({ item: other, reader: null });
        other.setField("title", "WV-TEST after");
        await other.saveTx({ undoAction: "undo-action-edit-field", undoActionArgs: { field: Zotero.ItemFields.getLocalizedString("title"), count: 1 } });
        await recorded();
        await wvT.sleep(600);   // fixed-wait: the arrow follows the last change
        await press(o, "undo");
        shut(o);
        assert.lengthOf(onPage(o), 1, "on the page");
        // Zotero 10's arrow keeps to this document.
        assert.deepEqual([other.getField("title"), annotations(o)], one() ? ["WV-TEST before", 1] : ["WV-TEST after", 0]);
        if (one()) assert.include(text(o), "(“WV-TEST after”)"); else assert.strictEqual(text(o), "Undone: " + HL);
    });

    it("a change made in the library's tab (Zotero 11): Zotero goes there and shows it, and the reader's sidebar stays closed", async () => {
        const o = await paper("library"), other = await wvT.createItem("journalArticle", { title: "WV-TEST before" }), Z = tabs(o);
        made.push({ item: other, reader: null });
        const lib = Z._tabs.find((t) => String(t.type).startsWith("library")).id;
        Z.select(lib);
        assert.isOk(await wvT.waitFor(() => Z.selectedID === lib, 5000), "fixture: the library's tab");
        other.setField("title", "WV-TEST after");
        await other.saveTx({ undoAction: "undo-action-edit-field", undoActionArgs: { field: Zotero.ItemFields.getLocalizedString("title"), count: 1 } });
        await recorded();
        Z.select(o.reader.tabID);
        await wvT.sleep(600);   // fixed-wait: the arrow follows the last change
        arrow(o, "undo").click();
        assert.isOk(await wvT.waitFor(() => (one() ? other.getField("title") === "WV-TEST before" && Z.selectedID === lib : annotations(o) === 0), 6000, 50),
            "undone: " + other.getField("title") + ", " + annotations(o) + ", in " + (Z.selectedID === lib ? "the library" : "the reader"));
        shut(o);
    });

    it("a highlight in another tab: the message is on that tab's page alone (Zotero 11)", async () => {
        const a = await paper("tab a"), b = await paper("tab b");
        tabs(a).select(a.reader.tabID);
        assert.isOk(await wvT.waitFor(() => tabs(a).selectedID === a.reader.tabID, 5000), "fixture: the first tab");
        await wvT.sleep(600);   // fixed-wait: the arrow follows the last change
        const there = one() ? b : a, not = one() ? a : b;
        await press(a, "undo", there);
        assert.strictEqual(tabs(a).selectedID, there.reader.tabID, "the tab of the change is on screen");
        assert.lengthOf(onPage(there), 1, "on its page");
        assert.lengthOf(notes(not), 0, "none in the other tab");
        shut(a); shut(b);
    });

    it("the next message takes its place, and another tab chosen takes it away", async () => {
        const o = await paper("next"), live = observers();
        await press(o, "undo");
        await press(o, "redo");
        assert.strictEqual(text(o), "Redone: " + HL, "one message, the last");
        assert.isAbove(live.size, 0, "fixture: it is observed");
        // A tab chosen in another main window: told to every observer, this window's tab is still the reader's.
        for (const x of live.values()) x.notify("select", "tab", ["wv-test-other-window"], {});
        assert.lengthOf(notes(o), 1, "another window's tab changes nothing here");
        const Z = tabs(o);
        Z.select(Z._tabs.find((t) => String(t.type).startsWith("library")).id);
        assert.isOk(await wvT.waitFor(() => !notes(o).length, 1000, 20), "gone with the tab, before its time");
        assert.isOk(await wvT.waitFor(() => !live.size, 6000, 50), "nothing left registered: " + live.size);
    });

    it("the sidebar open: the message is in its pane, as before, and not on the page", async () => {
        const o = await paper("open", true);
        const n = await press(o, "undo");
        assert.isTrue(sidebar(o), "still open");
        assert.isOk(n.closest("#sidebarContent"), "in the sidebar");
        assert.lengthOf(onPage(o), 0);
        assert.strictEqual(text(o), "Undone: " + HL);
    });

    for (const [what, cls, scopeOf] of /** @type {[string, string, (o: any) => string][]} */ ([
        ["an outline entry", "wv-outline-tab-on", (o) => wv._wvOutlineUndoScope(wv._wvReaderAtt(o.reader))],
        ["a bookmark", "wv-bm-tab-on", (o) => { const t = wv._wvReaderAtt(o.reader); return wv._wvBmUndoScope("rb:" + t.libraryID + ":" + t.itemKey); }],
    ])) it(what + " undone: the sidebar opens on its pane, and the message is there", async () => {
        const o = await paper("step"), scope = scopeOf(o);
        scopes.push(scope);
        wv._wvUndoPush(scope, { label: "WV-TEST step", type: "spec.pagenote" });
        await wvT.sleep(300);   // fixed-wait: the arrow follows the last step
        const n = await press(o, "undo");
        assert.isTrue(sidebar(o), "opened");
        assert.isTrue(doc(o).getElementById("sidebarContainer").classList.contains(cls), "on its pane: " + doc(o).getElementById("sidebarContainer").className);
        assert.isOk(n.closest("#sidebarContent"), "the message in it");
        assert.lengthOf(onPage(o), 0, "none on the page");
        assert.strictEqual(text(o), "Undone: WV-TEST step");
    });

    it("two quick undos, the sidebar closed: the newest step, then the one before it, wherever it was made; none is lost", async () => {
        const o = await paper("quick"), scope = wv._wvOutlineUndoScope(wv._wvReaderAtt(o.reader)), ran = [];
        scopes.push(scope);
        wv._wvUndoRegisterType("spec.quick", { undo(d) { ran.push("undo " + d.n); }, redo(d) { ran.push("redo " + d.n); } });
        const push = (n) => wv._wvUndoPush(scope, { label: "WV-TEST step " + n, type: "spec.quick", data: { n } });
        push(1);
        await wvT.sleep(30);   // fixed-wait: two steps at two times of the clock
        await highlight(o);
        await wvT.sleep(30);   // fixed-wait: as above
        push(2);
        await wvT.sleep(300);   // fixed-wait: the arrow follows the last step
        shut(o);
        // The second click comes while the sidebar is still being opened for the first.
        arrow(o, "undo").click();
        arrow(o, "undo").click();
        assert.isOk(await wvT.waitFor(() => annotations(o) === 1, 6000, 30), "the highlight, the second newest: " + JSON.stringify([ran, annotations(o)]));
        await wvT.sleep(500);   // fixed-wait: that nothing more is undone has no event
        assert.deepEqual([ran, annotations(o)], [["undo 2"], 1], "[Weavero's steps run, highlights left]");
        assert.strictEqual(text(o), "Undone: " + HL);
        // And back, as quickly.
        arrow(o, "redo").click();
        arrow(o, "redo").click();
        assert.isOk(await wvT.waitFor(() => ran.length === 2, 6000, 30), JSON.stringify([ran, annotations(o)]));
        assert.deepEqual([ran, annotations(o)], [["undo 2", "redo 2"], 2]);
    });

    it("the message of a step that cannot be done is on the page too", async () => {
        const o = await paper("stopped");
        wv._wvTabUndoStopped(o.reader, doc(o), "undo", "WV-TEST step", 0);
        assert.isOk(await wvT.waitFor(() => onPage(o).length === 1, 2000, 20), "on the page");
        shut(o);
        assert.isTrue(at(onPage(o)[0]) === onPage(o)[0], "seen");
        assert.strictEqual(text(o), "Stopped: could not undo WV-TEST step");
    });

    it("under a popup of the reader, never over it", async () => {
        const o = await paper("popup");
        const n = await press(o, "undo"), r = n.getBoundingClientRect(), host = doc(o).querySelector(".split-view > .primary-view"), h = host.getBoundingClientRect();
        // The reader's class, so its own rules: the popups of a selection and of an annotation are drawn in this element.
        const pop = doc(o).createElement("div");
        pop.className = "view-popup";
        pop.style.cssText = "position:absolute;left:" + (r.left - h.left) + "px;top:" + (r.top - h.top) + "px;width:" + r.width + "px;height:" + r.height + "px;background:red";
        host.appendChild(pop);
        try { assert.isTrue(at(n) === pop, "the popup is in front"); }
        finally { pop.remove(); }
    });

    it("a split page: in the half marked as last used", async () => {
        const o = await paper("split");
        ir(o).toggleHorizontalSplit(true);
        assert.isOk(await wvT.waitFor(() => doc(o).querySelector(".split-view > .secondary-view") && ir(o)._secondaryView, 15000), "fixture: two halves");
        for (const [primary, half] of /** @type {[boolean, string][]} */ ([[false, ".secondary-view"], [true, ".primary-view"]])) {
            Cu.waiveXrays(ir(o))._lastViewPrimary = primary;   // what a click in a half sets (reader.js)
            const n = await press(o, primary ? "redo" : "undo");
            assert.isOk(n.closest(half), "in " + half + ", not in " + (n.parentElement && n.parentElement.className));
        }
        ir(o).toggleHorizontalSplit(false);
    });

    it("the words can be read, light and dark, on the page and in the sidebar: contrast of 4.5 at least", async () => {
        const o = await paper("words"), win = o.reader._iframeWindow, had = Services.prefs.prefHasUserValue(DARK) ? Services.prefs.getIntPref(DARK) : null;
        closers.push(() => { if (had === null) Services.prefs.clearUserPref(DARK); else Services.prefs.setIntPref(DARK, had); });
        const canvas = /** @type {any} */ (o.reader._window.document.createElementNS("http://www.w3.org/1999/xhtml", "canvas"));
        canvas.width = canvas.height = 1;
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        /** `colors` painted one over the other, on white: what is seen, as three numbers. */
        const paint = (colors) => {
            ctx.fillStyle = "#fff";
            ctx.fillRect(0, 0, 1, 1);
            for (const c of colors) { ctx.fillStyle = c; ctx.fillRect(0, 0, 1, 1); }
            return Array.from(ctx.getImageData(0, 0, 1, 1).data).slice(0, 3);
        };
        const light = (rgb) => { const [r, g, b] = rgb.map((v) => { const x = v / 255; return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
        const contrast = (n) => {
            const under = [];
            for (let el = n; el; el = el.parentElement) {
                const cs = win.getComputedStyle(el), tint = /rgba?\([^)]*\)/.exec(cs.backgroundImage);
                if (el === n && tint) under.unshift(tint[0]);
                under.unshift(cs.backgroundColor);
            }
            const a = light(paint(under)), b = light(paint([...under, win.getComputedStyle(n).color]));
            return Math.round(100 * (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)) / 100;
        };
        const seen = {}, low = [];
        for (const open of [false, true]) {
            if (sidebar(o) !== open) button(o);
            assert.isOk(await wvT.waitFor(() => !!doc(o).getElementById("sidebarContent") === open, 10000), "fixture: the sidebar");
            for (const dark of [0, 1]) {
                Services.prefs.setIntPref(DARK, dark);
                assert.isOk(await wvT.waitFor(() => win.matchMedia("(prefers-color-scheme: dark)").matches === !!dark, 5000, 50), "fixture: the theme");
                const n = await press(o, annotations(o) ? "undo" : "redo"), what = (open ? "sidebar" : "page") + ", " + (dark ? "dark" : "light");
                seen[what] = contrast(n);
                if (seen[what] < 4.5) low.push(what);
            }
        }
        Zotero.debug("[wv-test] undo message contrast " + JSON.stringify(seen));
        assert.deepEqual(low, [], JSON.stringify(seen));
        // A check of the measure itself: Zotero's lighter words, those it had, are found too pale.
        const n = notes(o)[0];
        Services.prefs.setIntPref(DARK, 0);
        assert.isOk(await wvT.waitFor(() => win.matchMedia("(prefers-color-scheme: light)").matches, 5000, 50));
        n.style.color = "var(--fill-secondary)";
        assert.isBelow(contrast(n), 4.5, "the words before this change");
    });
});
