/* global describe, it, before, after, beforeEach, assert, Zotero, wvT, Components */

// Issue #95 (Weavero 1.3.9, Zotero 10.0.11, Windows 11): one click on a web
// link in a PDF annotation's comment opened the site twice. The link opens
// from the press (mousedown), inside the main window's click delegate
// (pane.ts _setupTreeClickDelegate), and the press's click was swallowed
// only for 600 ms by the clock. The system launch runs inside that mousedown.
// Cause, confirmed on Windows (2026-12-22: Zotero 10.0.10, Weavero 1.3.9 alone):
// starting the browser holds the thread longer than that, so the press's mouseup
// and click go on to the items list. Two launches only when the annotation's row
// is ALREADY SELECTED: the mouseup changes nothing there, the link stays under the
// pointer and the click opens it again. On a row not selected, the mouseup selects
// it, the row is drawn again and the click is lost: one launch.
// Here Zotero.launchURL is replaced by a counter that holds the thread
// SLOW_MS, as a slow browser start does; one press must still give one launch.
// Presses as Gecko makes them where the runner can (windowUtils.sendMouseEvent,
// Zotero 10), else scripted mousedown / mouseup / click.

describe("Weavero — one press on a comment link, one launch (issue #95)", function () {
    this.timeout(150000);
    const Cu = Components.utils;
    const URL = "https://example.org/wv95";
    const SLOW_MS = 900;
    let wv, win, doc, ZP, P, A, X, realLaunch;
    let launches = [], slow = false;

    const ann = async (att, comment) => {
        const a = /** @type {any} */ (new Zotero.Item("annotation"));
        a.libraryID = att.libraryID;
        a.parentID = att.id;
        a.annotationType = "highlight";
        a.annotationText = "pressed words";
        a.annotationComment = comment;
        a.annotationColor = "#ffd400";
        a.annotationPageLabel = "1";
        a.annotationSortIndex = "00000|000001|00000";
        a.annotationPosition = JSON.stringify({ pageIndex: 0, rects: [[10, 10, 60, 20]] });
        await a.saveTx();
        return a;
    };

    /** One left press on `el` in window `w`: resolves once it launched, with what the window saw of it -- `seen`
     *  in the capture phase, before Weavero's document-level handlers, and `leaks`, the press's mouseup and click
     *  that came back up to the window, past those handlers, to the tree's own (Zotero's selection on mouseup, the
     *  link opened again on click). Both sendMouseEvent calls return after their events, the click included. */
    const press = async (w, el) => {
        const r = el.getClientRects()[0] || el.getBoundingClientRect();
        const x = r.left + Math.min(6, r.width / 2), y = r.top + r.height / 2;
        const seen = [], leaks = [];
        const name = (e) => e.type + ":" + (e.target && e.target.localName) + (e.isTrusted ? "" : "(s)");
        const onCap = (e) => { seen.push(name(e)); };
        const onUp = (e) => { leaks.push(name(e)); };
        const TYPES = ["pointerdown", "mousedown", "pointerup", "mouseup", "click"];
        for (const t of TYPES) w.addEventListener(t, onCap, true);
        for (const t of ["mouseup", "click"]) w.addEventListener(t, onUp, false);
        let how;
        try {
            const wu = w.windowUtils;
            if (wu && typeof wu.sendMouseEvent === "function") {
                how = "trusted";
                wu.sendMouseEvent("mousedown", x, y, 0, 1, 0);
                wu.sendMouseEvent("mouseup", x, y, 0, 1, 0);
            }
            else {
                how = "scripted";
                const opts = (down) => Cu.cloneInto({ bubbles: true, cancelable: true, composed: true,
                    clientX: x, clientY: y, screenX: x, screenY: y, button: 0, buttons: down ? 1 : 0, detail: 1 }, w);
                const at = () => w.document.elementFromPoint(x, y) || el;
                at().dispatchEvent(new w.MouseEvent("mousedown", opts(true)));
                const t = at();
                t.dispatchEvent(new w.MouseEvent("mouseup", opts(false)));
                t.dispatchEvent(new w.MouseEvent("click", opts(false)));
            }
            await wvT.waitFor(() => launches.length > 0 || null, 5000, 50);
        }
        finally {
            for (const t of TYPES) w.removeEventListener(t, onCap, true);
            for (const t of ["mouseup", "click"]) w.removeEventListener(t, onUp, false);
        }
        return { how, seen, leaks, at: [Math.round(x), Math.round(y)], linked: !!el.isConnected, launches: launches.slice() };
    };

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        win = Zotero.getMainWindow(); doc = win.document; ZP = win.ZoteroPane;
        P = await wvT.createItem("journalArticle", { title: "WV95 paper" });
        A = await wvT.createTestPDFItem("wv95-pdf", { parentItemID: P.id });
        X = await ann(A, "see " + URL + " end");
        realLaunch = Zotero.launchURL;
        /** @type {any} */ (Zotero).launchURL = (u) => {
            launches.push(String(u));
            if (slow) { const t0 = Date.now(); while (Date.now() - t0 < SLOW_MS) { /* a slow browser start */ } }
        };
    });

    after(function () { wvT.pointerAway(win); });   // left where the last press was
    after(async function () {
        /** @type {any} */ (Zotero).launchURL = realLaunch;
        await wvT.erase(P);
    });

    beforeEach(function () { launches = []; slow = false; });

    /** X's link in the items list, its row selected (`selected`) or not. */
    const treeLink = async (selected) => {
        const tree = doc.getElementById("item-tree-main") || doc.getElementById("item-tree-main-default");
        assert.isOk(tree, "the items tree");
        await ZP.selectItems([X.id]);
        const span = await wvT.waitFor(() => {
            try { wv._markCellLinks(doc); } catch (e) {}
            for (const row of tree.querySelectorAll(".annotation-row")) {
                const it = wv._getItemFromTreeRow(row);
                if (!it || it.id !== X.id) continue;
                return row.querySelector(".cell.annotation-comment .wv-url-span") || null;
            }
            return null;
        }, 30000, 300);
        assert.isOk(span, "X's row in the items list, its comment drawn with the link");
        if (selected) {
            assert.deepEqual(ZP.getSelectedItems(true), [X.id], "X's row selected");
            return span;
        }
        // Off the selected row, as a first press on it would be.
        await ZP.selectItems([P.id]);
        return wvT.waitFor(() => {
            try { wv._markCellLinks(doc); } catch (e) {}
            for (const row of tree.querySelectorAll(".annotation-row")) {
                const it = wv._getItemFromTreeRow(row);
                if (it && it.id === X.id) return row.querySelector(".cell.annotation-comment .wv-url-span") || null;
            }
            return null;
        }, 30000, 300);
    };

    it("the items list: one press, one launch", async function () {
        const span = await treeLink();
        assert.isOk(span, "the link still drawn");
        const r = await press(win, span);
        assert.deepEqual(r.launches, [URL], JSON.stringify(r));
        assert.deepEqual(r.leaks, [], "the whole press is Weavero's: no mouseup or click reaches the tree (" + JSON.stringify(r) + ")");
    });

    it("the items list: one press, one launch, when the launch holds the thread " + SLOW_MS + " ms (a slow browser start)", async function () {
        const span = await treeLink();
        assert.isOk(span, "the link still drawn");
        slow = true;
        const r = await press(win, span);
        assert.deepEqual(r.launches, [URL], "one launch (" + JSON.stringify(r) + ")");
        // Issue #95: after a launch past the 600-ms window, the press's mouseup went on to the tree, which selected
        // the row and drew it again; its click was lost (measured on dev.87). The press is Weavero's whatever the
        // launch took.
        assert.deepEqual(r.leaks, [], "the whole press is Weavero's after a slow launch: no mouseup or click reaches the tree (" + JSON.stringify(r) + ")");
    });

    it("the items list, the row already selected: one press, one launch, when the launch holds the thread " + SLOW_MS + " ms", async function () {
        const span = await treeLink(true);
        slow = true;
        const r = await press(win, span);
        // The reporter's two tabs: nothing to redraw on a row already selected, so the click found the link again.
        assert.deepEqual(r.launches, [URL], "one launch (" + JSON.stringify(r) + ")");
        assert.deepEqual(r.leaks, [], "no mouseup or click reaches the tree (" + JSON.stringify(r) + ")");
    });

    // The press's own click is swallowed, never a later one: Zotero turns Enter / Space on a focused button into
    // `.click()` (zoteroPane.js), a click no press comes before, and this delegate sees every click of the window.
    const half = (el, type, button) => {
        const r = el.getClientRects()[0] || el.getBoundingClientRect();
        const x = r.left + Math.min(6, r.width / 2), y = r.top + r.height / 2;
        el.dispatchEvent(new win.MouseEvent(type, { bubbles: true, cancelable: true, composed: true,
            clientX: x, clientY: y, screenX: x, screenY: y, button, buttons: type === "mousedown" ? (button === 1 ? 4 : 1) : 0, detail: 1 }));
    };
    /** Whether a button of the main window gets its click from the keyboard (`.click()`), and that click's detail. */
    const keyboardClick = () => {
        const b = doc.createElementNS("http://www.w3.org/1999/xhtml", "button");
        const got = [];
        b.addEventListener("click", (e) => { got.push(e.detail); });
        doc.documentElement.appendChild(b);
        try { b.click(); }
        finally { b.remove(); }
        return got;
    };
    for (const [what, button, released] of /** @type {[string, number, boolean][]} */ ([
        ["a middle press on the link, released", 1, true],
        ["a left press on the link, released elsewhere (no click)", 0, true],
        ["a left press on the link whose release never comes", 0, false],
    ])) {
        it("the items list, " + what + ": it opens once, and a later keyboard click on a button is not swallowed", async function () {
            const span = await treeLink();
            half(span, "mousedown", button);
            if (released) half(doc.getElementById("zotero-items-toolbar") || doc.documentElement, "mouseup", button);
            assert.isOk(await wvT.waitFor(() => launches.length || null, 5000, 50), "the press opened the link");
            // fixed-wait: past the 600 ms in which any click is taken for the press's own
            await wvT.sleep(900);
            assert.deepEqual(keyboardClick(), [0], "the button's click, by Enter or Space, reaches it");
            assert.deepEqual(launches, [URL], "one launch");
        });
    }

    it("the items list, a middle press on the link: a click elsewhere right after it is not swallowed", async function () {
        const span = await treeLink();
        const b = doc.createElementNS("http://www.w3.org/1999/xhtml", "button");
        const got = [];
        b.addEventListener("click", (e) => { got.push(e.detail); });
        doc.documentElement.appendChild(b);
        try {
            half(span, "mousedown", 1);
            half(span, "mouseup", 1);
            for (const type of ["mousedown", "mouseup", "click"]) half(b, type, 0);   // a mouse click, at once
        }
        finally { b.remove(); }
        assert.deepEqual(got, [1], "the button's click reaches it");
        assert.isOk(await wvT.waitFor(() => launches.length || null, 5000, 50), "the middle press opened the link");
        assert.deepEqual(launches, [URL], "one launch");
    });

    it("the reader's sidebar: one press, one launch, the launch slow or not", async function () {
        const reader = await wvT.openReaderTab(A.id);
        assert.isOk(reader, "the reader");
        try {
            try { reader._internalReader.toggleSidebar(true); } catch (e) {}
            const iwin = reader._iframeWindow, idoc = iwin.document;
            const link = () => {
                try { wv._processReaderSidebar(idoc); } catch (e) {}
                // Weavero's own drawing, or Annotation Markdown's: that plugin draws the comment itself, its links coloured by Weavero.
                const c = '[data-sidebar-annotation-id="' + X.key + '"] ';
                return idoc.querySelector(c + ".wv-md-preview .wv-url-span") || idoc.querySelector(c + ".annotation-markdown-rendered a.wv-link-http") || null;
            };
            for (const s of [false, true]) {
                const span = await wvT.waitFor(link, 30000, 300);
                assert.isOk(span, "X's comment drawn with its link in the sidebar");
                launches = []; slow = s;
                const r = await press(iwin, span);
                assert.deepEqual(r.launches, [URL], (s ? "slow" : "fast") + " launch: " + JSON.stringify(r));
            }
        }
        finally { slow = false; wvT.closeReaderTab(reader); }
    });
});
