/* global describe, it, before, after, assert, Zotero, Services, ChromeUtils, IOUtils, wvT */

// A bookmark's hover card in the collections column's Bookmarks tab, across a plugin reload (loadfx, 2026-12-07;
// MJT saw a hover card stay over the left pane after a reload). The cursor is put on a row with the window's
// own mouse path (windowUtils.sendMouseEvent: the pres shell keeps that position, as it keeps a real cursor's),
// the card opens, the plugin reloads with the cursor still there; then the cursor leaves for the far corner of
// the window, and no card may stay open. What happened on the way (a card right after the reload, its anchor
// row in the document or not) goes to WV_HOVER_OUT as JSON when that is set.

describe("Weavero — a bookmark's hover card does not outlive a reload", function () {
    this.timeout(180000);
    const P = "WVHCR ";
    const LAYOUT = "weavero.bookmarksLayout";
    let win, doc, lib, addon, A = null, L;
    let layoutHad, savedTree = null, paneFound = null;

    const wv = () => /** @type {any} */ (wvT.plugin());
    const colPane = () => lib.wvViewEl(doc, "zotero-collections-pane");
    const pane = () => { const c = colPane(); return c ? c.querySelector(":scope > .wv-bmpane") : null; };
    const rowOf = (id) => { const p = pane(); return p ? p.querySelector(".wv-bmp-row[data-wv-bm-id='" + id + "']") : null; };
    const panel = () => doc.getElementById("wv-bm-hovercard-panel");
    const cardOpen = () => { const p = panel(); return !!p && (p.state === "open" || p.state === "showing"); };
    const anyCard = () => !!doc.querySelector(".wv-bm-hovercard");
    // Zotero 10 (Firefox 140) only: windowUtils.sendMouseEvent. Zotero 11 (Firefox 153) has neither it nor
    // synthesizeMouseEvent, only sendNativeMouseEvent, which moves the machine's real cursor (listed by this
    // spec's first run, 2026-12-07): the test is skipped there (allowlisted, 000-helpers.spec.js).
    const canPoint = () => typeof /** @type {any} */ (win.windowUtils).sendMouseEvent === "function";
    const moveTo = (x, y) => /** @type {any} */ (win.windowUtils).sendMouseEvent("mousemove", x, y, 0, 0, 0);
    const centre = (el) => { const r = el.getBoundingClientRect(); return [r.left + Math.min(40, r.width / 2), r.top + r.height / 2]; };
    /** The cursor moves on the bookmark's row, `dx` px from its place: did the card open? Again only if the list was drawn
     *  meanwhile: the row moved on is gone then, and the new one waits for a move, by design. The pane does so some 30 ms
     *  after its first showing, once its files are read (bookmarks-pane.ts), and this case, run alone, moved before
     *  that: red 11 times of 12 (2026-12-31). */
    const opensByMove = async (dx) => {
        for (let i = 0; i < 5; i++) {
            const row = await wvT.waitFor(() => rowOf("wvhcr-a"), 3000, 20);
            if (!row) return false;
            const [x, y] = centre(row);
            moveTo(x + dx + 2 * (i % 2), y);
            const got = await wvT.waitFor(() => (cardOpen() ? "open" : row.isConnected ? null : "drawn again"), 4000, 20);
            if (got !== "drawn again") return got === "open";
        }
        return false;
    };

    before(async function () {
        if (!wvT.plugin()) wvT.absent("plugin");
        lib = wvT.lib();
        for (const m of ["_wvBmpOn", "_wvBmpRender", "_wvBmpCapture", "_wvBmpRestore", "_bmInit", "_bmPersistSilent", "_wvReaderShowBmHoverCard"]) wvT.method(m);
        const { AddonManager } = ChromeUtils.importESModule("resource://gre/modules/AddonManager.sys.mjs");
        addon = await AddonManager.getAddonByID("weavero@mjthoraval");
        if (!addon) wvT.absent("the Weavero add-on in AddonManager");
        win = Zotero.getMainWindow();
        doc = win.document;
        L = Zotero.Libraries.userLibraryID;
        layoutHad = Services.prefs.getBranch("extensions.zotero.").prefHasUserValue(LAYOUT) ? Zotero.Prefs.get(LAYOUT) : undefined;
        Zotero.Prefs.set(LAYOUT, "tabs");
        A = new Zotero.Collection({ libraryID: L, name: P + "Alpha" });
        await A.saveTx();
        await wv()._bmInit();
        savedTree = JSON.parse(JSON.stringify(wv()._bmDoc.bookmarks));
        wv()._bmDoc.bookmarks.splice(0, wv()._bmDoc.bookmarks.length,
            { id: "wvhcr-a", type: "collection", libraryID: L, collectionKey: A.key, label: P + "Alpha", created: new Date().toISOString() },
            { id: "wvhcr-u", type: "treerow", rowID: "U" + L, libraryID: L, label: P + "Unfiled", originalLabel: P + "Unfiled", created: new Date().toISOString() });
        await wv()._bmPersistSilent();
        paneFound = wv()._wvBmpCapture(win) || null;
        wv()._wvBmpRestore(win, { tab: "bookmarks" });
        wv()._wvBmpRender(win);
    });

    after(async function () {
        try { wvT.pointerAway(win); } catch (e) {}   // the corner every spec leaves it in
        const p = wv();
        try { if (p) p._wvReaderHideBmHoverCard(doc); } catch (e) {}
        try { if (p) p._wvBmpRestore(win, paneFound); } catch (e) {}
        try { if (layoutHad === undefined) Zotero.Prefs.clear(LAYOUT); else Zotero.Prefs.set(LAYOUT, layoutHad); } catch (e) {}
        try { if (p && savedTree) { p._bmDoc.bookmarks.splice(0, p._bmDoc.bookmarks.length, ...savedTree); await p._bmPersistSilent(); } } catch (e) {}
        try { if (A) await A.eraseTx(); } catch (e) {}
    });

    // The rule itself (lib/hover.ts), on every Zotero: an enter alone (what Gecko's synthesized move gives a node
    // that appears under a resting cursor) opens nothing; the first move inside does, once per visit.
    it("wvOnRealHover: nothing on an enter alone; once on the first move of each visit", function () {
        if (typeof lib.wvOnRealHover !== "function") wvT.absent("lib.wvOnRealHover");
        const el = doc.createElementNS("http://www.w3.org/1999/xhtml", "div");
        doc.documentElement.appendChild(el);
        try {
            let n = 0;
            lib.wvOnRealHover(el, () => { n++; });
            const fire = (type) => el.dispatchEvent(new win.MouseEvent(type, { bubbles: type !== "mouseenter" && type !== "mouseleave" }));
            fire("mouseenter");
            assert.equal(n, 0, "an enter alone");
            fire("mousemove");
            fire("mousemove");
            assert.equal(n, 1, "the first move of the visit, once");
            fire("mouseleave");
            fire("mouseenter");
            assert.equal(n, 1, "a new enter alone");
            fire("mousemove");
            assert.equal(n, 2, "the first move of the next visit");
        }
        finally { el.remove(); }
    });

    it("a card open when the plugin reloads: none opens again until the mouse moves, none stays once it leaves", async function () {
        if (!canPoint()) this.skip();   // version: no windowUtils.sendMouseEvent on Zotero 11 (see moveTo)
        // macOS only: skipped in 1.3.0, entry M11 of the maintainer's macOS list for 1.3.1 (macOS release CI: the
        // synthetic move on the row did not open the card within 4 s). Every other system runs it.
        if (Zotero.isMac) this.skip();   // platform: macOS, M11 (allowlisted, test/000-helpers.spec.js)
        const rec = { zotero: Zotero.version, steps: [] };
        const note = (what) => {
            const p = panel();
            rec.steps.push({ what, open: cardOpen(), cards: doc.querySelectorAll(".wv-bm-hovercard").length,
                anchorIn: !!(p && p.anchorNode && p.anchorNode.isConnected), row: !!rowOf("wvhcr-a") });
        };
        try {
            const row0 = await wvT.waitFor(() => rowOf("wvhcr-a"), 8000, 50);
            assert.ok(row0, "fixture: the Bookmarks tab shows the bookmark's row");
            const opened = await opensByMove(0);
            note("hovered");
            assert.isTrue(opened, "fixture: the cursor on the row opens its card (450 ms)");

            /** @type {any} */ (Zotero)._weaveroReady = false;
            await addon.reload();
            await wvT.waitFor(() => /** @type {any} */ (Zotero)._weaveroReady === true, 60000, 50);
            note("ready");
            // The tab, if the reload did not keep it (recorded: the window's state should).
            rec.tabKept = !!(await wvT.waitFor(() => rowOf("wvhcr-a"), 3000, 50));
            if (!rec.tabKept) { wv()._wvBmpRestore(win, { tab: "bookmarks" }); wv()._wvBmpRender(win); }
            await wvT.sleep(2000);   // fixed-wait: the late passes after readiness and a 450-ms hover timer
            note("ready+2s, cursor still");
            // MJT 2026-12-07, "Only on a real mouse move": the row rebuilt under the resting cursor gets Gecko's
            // synthesized mouseenter, no mousemove (lib/hover.ts) -- no card until the mouse moves.
            rec.quietWhileStill = !cardOpen() && !anyCard();

            // A real move of 2 px inside the row: the card opens.
            rec.opensOnMove = await opensByMove(2);
            note("moved 2 px on the row");

            moveTo(win.innerWidth - 5, win.innerHeight - 5);
            await wvT.sleep(1000);   // fixed-wait: the card's 200-ms hide grace, with room
            note("cursor away +1s");
            rec.stuck = cardOpen() || anyCard();
        }
        finally {
            let out = null;
            try { out = Services.env.get("WV_HOVER_OUT"); } catch (e) {}
            if (out && Services.appinfo.OS === "WINNT") out = out.replace(/\//g, "\\");
            Zotero.debug("[wv-test] hovercard reload: " + JSON.stringify(rec));
            if (out) { try { await IOUtils.writeUTF8(out, JSON.stringify(rec, null, 1)); } catch (e) {} }
        }
        assert.isTrue(rec.quietWhileStill, "no card on the rebuilt row while the mouse has not moved: " + JSON.stringify(rec.steps));
        assert.isTrue(rec.opensOnMove, "a real move on the row opens its card: " + JSON.stringify(rec.steps));
        assert.isFalse(rec.stuck, "no hover card left once the cursor is away: " + JSON.stringify(rec.steps));
    });
});
