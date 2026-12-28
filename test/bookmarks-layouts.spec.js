/* global describe, it, before, after, assert, Zotero, Services */

// THE CONTRACT every bookmarks layout keeps (bm-layouts.ts; plan work/bookmarks-layouts-plan-2026-12-05.md, section
// C, "the prototype gate": a layout is shown to MJT only once this spec passes for it). Every layout of the registry
// is looped over, so a new layout is tested the day it is registered; a stub (`built: false`) is tested as the layout
// it shows (its fallback, tabs).
//
// (1) mounted, it shows the seeded bookmarks (in the column, or -- v125 -- in the dropdown);
// (2) two windows: a click in window B opens the bookmark in B, window A unchanged;
// (3) a live switch to every other layout leaves no node, class, attribute or sheet of the old one, and Zotero's
//     own toolbar buttons back where they were;
// (4) at a 200-px collections pane, Zotero's magnifier and New Collection stay on the toolbar's row, in it;
// (5) teardown (what destroy() runs) leaves nothing of any layout;
// (6) with the Extras master off, the v1.2.5 layout is shown whatever the choice (written before (5), run in file order).
//
// The runner's bookmarks.json holds this spec's entries while it runs (put back after); the collection it makes is
// erased at the end; window B is opened and closed by the spec. Written 2026-12-05 without a run (no runner on the
// machine it was written on): the master runs it.

describe("Weavero — bookmarks layouts: the contract every layout keeps", function () {
    this.timeout(180000);
    let wv, lib, A, B, doc, coll, layoutHad, savedTree = null, stateWas = null;
    // The button's section shown (showList) writes its last choice and height, which a window opened later takes
    // (bm-section.ts): put back at the end.
    const SEC_PREFS = ["weavero.bmSection.last", "weavero.bmSection.lastH"];
    const secHad = {};
    const LAYOUT = "weavero.bookmarksLayout";
    // bm-layouts.ts WV_BM_LAYOUT_IDS: "button" the default since 2026-12-07 (DEC-21); "tabs" and "dock" out of
    // the Settings menu, reachable by the pref until the cleanup step.
    const IDS = ["button", "v125", "tree", "tabs", "dock"];
    const DEFAULT = "button";
    /** Layouts of the trial archived since (MJT 2026-12-06). */
    const REMOVED = ["rail", "drawer", "classic"];
    const P = "WVBML ";

    const colPaneOf = (w) => lib.wvViewEl(w.document, "zotero-collections-pane");
    const barOf = (w) => lib.wvViewEl(w.document, "zotero-collections-toolbar");
    const hostOf = (w) => { const c = colPaneOf(w); return c ? c.querySelector(".wv-bmpane") : null; };
    const rowsOf = (w) => { const h = hostOf(w); return h ? Array.from(h.querySelectorAll(".wv-bmp-row")) : []; };
    const rowIn = (w, id) => rowsOf(w).find(r => r.getAttribute("data-wv-bm-id") === id) || null;
    const focusedIn = (w) => { const cv = w.ZoteroPane.collectionsView; const r = cv.getRow(cv.selection.focused); return r ? r.id : null; };
    const click = (w, el) => el.dispatchEvent(new w.MouseEvent("click", { bubbles: true, cancelable: true, button: 0 }));
    const settle = async (pred, what, ms = 8000) => {
        const ok = await wvT.waitFor(() => { try { return pred() || null; } catch (e) { return null; } }, ms, 50);
        assert.ok(ok, what);
    };
    const frame = (w) => new Promise(res => w.requestAnimationFrame(() => res(undefined))).then(() => wvT.sleep(60));
    /** The layout a setting shows (a stub: its fallback). */
    const shownFor = async (id) => {
        Zotero.Prefs.set(LAYOUT, id);
        await frame(A);
        return wv._wvBmLayout();
    };
    /** Everything a layout can leave in a window, in one comparable object. */
    const footprint = (w) => {
        const d = w.document;
        const cp = colPaneOf(w), bar = barOf(w);
        const cls = (sel) => Array.from(d.querySelectorAll(sel)).map(e => e.localName + "." + Array.from(e.classList).sort().join(".")).sort();
        return {
            layoutAttr: cp ? cp.getAttribute("data-wv-bm-layout") : null,
            mode: cp ? cp.getAttribute("data-wv-bmp-mode") : null,
            sheets: Array.from(d.querySelectorAll("[id^='wv-bml-'], #wv-bmpane-style, #wv-lt-style")).map(e => e.id).sort(),
            column: cp ? cls("[id^='zotero-collections-pane'] :is(.wv-bmpane, .wv-bmpane-splitter, .wv-bmp-head, [class*='wv-bml-'])") : [],
            toolbar: bar ? Array.from(bar.children).filter(e => /(^| )wv-/.test(e.className || "") || /^wv-/.test(e.id || ""))
                .map(e => (e.id || "") + "|" + (e.hidden ? "h" : "") + (w.getComputedStyle(e).display === "none" ? "n" : "")).sort() : [],
            strayAttrs: Array.from(d.querySelectorAll("[data-wv-bm-layout]")).length,
        };
    };
    /** Zotero's own toolbar buttons: where they are. */
    const zGeom = (w) => {
        const bar = barOf(w);
        const out = {};
        for (const [k, sel] of [["newColl", "#zotero-tb-collection-add, .zotero-tb-collection-add"], ["mag", "#zotero-tb-collections-search, .zotero-tb-collections-search"]]) {
            const el = bar.querySelector(":is(" + sel + ")");
            const r = el ? el.getBoundingClientRect() : null;
            out[k] = r ? [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)].join(",") : "none";
        }
        return out;
    };
    /** The state that shows the list of layout `L` (tabs: the Bookmarks tab; button: its section, hidden on a new
     *  profile). */
    const showList = (w, L) => {
        if (L.id === "tabs") wv._wvBmpSetTab(w, "bookmarks");
        if (L.id === "button") wv._wvBmSecSet(w, { shown: true, top: false });
    };

    // The Feeds tab off, set explicitly (leftTabFeeds, on by default since 2026-12-06):
    // on, every layout gets the [Collections][Feeds] strip, v125 too. This spec holds the column without it; feeds-tab.spec.js holds it on.
    let feedsHad;
    before(async function () {
        feedsHad = Services.prefs.getBranch("extensions.zotero.").prefHasUserValue("weavero.leftTabFeeds") ? Zotero.Prefs.get("weavero.leftTabFeeds") : undefined;
        Zotero.Prefs.set("weavero.leftTabFeeds", false);
        assert.ok(await wvT.waitFor(() => !Zotero.getMainWindow().document.querySelector(".wv-lt-tab-feeds") || null, 8000, 50), "fixture: the Feeds tab off, no [Feeds] button");
    });

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        lib = wvT.lib();
        for (const m of ["_wvBmLayout", "_wvBmLayoutId", "_wvBmLayoutWireAll", "_wvBmpOn", "_wvBmpRender", "_wvBmpCapture", "_wvBmpRestore",
            "_wvBmpSetTab", "_wvBmpTeardown", "_openBookmarksPopup", "_bmHidePopup", "_bmInit", "_bmPersistSilent"]) wvT.method(m);
        A = Zotero.getMainWindow();
        doc = A.document;
        layoutHad = Services.prefs.getBranch("extensions.zotero.").prefHasUserValue(LAYOUT) ? Zotero.Prefs.get(LAYOUT) : undefined;
        for (const k of SEC_PREFS) secHad[k] = Services.prefs.getBranch("extensions.zotero.").prefHasUserValue(k) ? Zotero.Prefs.get(k) : undefined;
        stateWas = wv._wvBmpCapture(A) || null;
        const L = Zotero.Libraries.userLibraryID;
        coll = new Zotero.Collection({ libraryID: L, name: P + "Alpha" });
        await coll.saveTx();
        await wv._bmInit();
        savedTree = JSON.parse(JSON.stringify(wv._bmDoc.bookmarks));
        const now = new Date().toISOString();
        wv._bmDoc.bookmarks.splice(0, wv._bmDoc.bookmarks.length,
            { id: "wvbml-a", type: "collection", libraryID: L, collectionKey: coll.key, label: P + "Alpha", created: now },
            { id: "wvbml-f", type: "folder", name: P + "Folder", created: now, children: [] });
        await wv._bmPersistSilent();
        await A.ZoteroPane.collectionsView.selectLibrary(L);
    });

    after(async function () {
        try { wv._bmHidePopup(A); } catch (e) {}
        try { if (B && !B.closed) B.close(); } catch (e) {}
        try { if (layoutHad === undefined) Zotero.Prefs.clear(LAYOUT); else Zotero.Prefs.set(LAYOUT, layoutHad); } catch (e) {}
        try { wv._wvBmpRestore(A, stateWas); } catch (e) {}
        for (const k of SEC_PREFS) { try { if (secHad[k] === undefined) Zotero.Prefs.clear(k); else Zotero.Prefs.set(k, secHad[k]); } catch (e) {} }
        // The section's last choice put back above is a pref nothing watches: with no window slice left
        // (teardown, test (5)) the state reads it alone, and the section showList drew stayed in the
        // column while the state read hidden -- a 180-px list that held the next spec's collections
        // tree at a 60-px body (collection-open-in-window, 6 tests red, 1.3.8 CI macOS shard 2/2; linux-a
        // ci138l traced it, 2026-12-19). The layout wired again draws what the state says; checked at
        // the end, so a leftover fails here and not in another file.
        try { wv._wvBmLayoutWireAll(); } catch (e) {}
        const columnAsState = () => { try { return !!wv._wvBmSecState(A).shown === !!hostOf(A); } catch (e) { return false; } };
        const columnOk = await wvT.waitFor(() => columnAsState() || null, 5000, 50);
        const columnSaid = "section shown " + (() => { try { return wv._wvBmSecState(A).shown; } catch (e) { return "?"; } })() + ", list in the column " + !!hostOf(A);
        try { if (savedTree) { wv._bmDoc.bookmarks.splice(0, wv._bmDoc.bookmarks.length, ...savedTree); await wv._bmPersistSilent(); } } catch (e) {}
        try { wv._wvUndoClear(wv._wvBmUndoScope("lib")); } catch (e) {}
        try { if (coll) await coll.eraseTx(); } catch (e) {}
        try { await A.ZoteroPane.collectionsView.selectLibrary(Zotero.Libraries.userLibraryID); } catch (e) {}
        try { A.focus(); } catch (e) {}
        assert.ok(columnOk, "cleanup: the collections column shows what the section's state says (" + columnSaid + ")");
    });

    after(function () {
        try { if (feedsHad === undefined) Zotero.Prefs.clear("weavero.leftTabFeeds"); else Zotero.Prefs.set("weavero.leftTabFeeds", feedsHad); } catch (e) {}
    });

    it("the registry: the layouts in the Settings menu's order, each keeping the contract's shape; a stub shows a built one", async () => {
        const seen = [];
        for (const id of IDS) {
            const L = await shownFor(id);
            assert.equal(wv._wvBmLayoutId(), id, id + ": the setting read back");
            assert.isTrue(L.built, id + ": the shown layout is built (a stub shows its fallback): " + L.id);
            for (const f of ["mount", "apply", "unmount", "toolsBox", "row2Box"]) assert.equal(typeof L[f], "function", id + ": " + f);
            assert.include(["host", "tree", "none"], L.rowsIn, id + ": rowsIn");
            assert.include(["popup", "hidden", "row1", false], L.dropdownButton, id + ": dropdownButton");
            seen.push(id + "->" + L.id);
        }
        Zotero.Prefs.set(LAYOUT, "no-such-layout");
        assert.equal(wv._wvBmLayoutId(), DEFAULT, "an unknown id reads as the default: " + seen.join(" "));
        // The layouts archived on 2026-12-06 (MJT's decision; local tag archive/bm-layouts-all7-2026-12-06): a value a
        // user kept from the trial reads as the default.
        for (const gone of REMOVED) {
            Zotero.Prefs.set(LAYOUT, gone);
            assert.equal(wv._wvBmLayoutId(), DEFAULT, "a removed layout, \"" + gone + "\", reads as the default");
            assert.equal(wv._wvBmLayout().id, DEFAULT, "\"" + gone + "\": the default shown");
        }
        // The default as Zotero gives it (no user value): "Button and Section" (prefs-table.ts, MJT 2026-12-07, DEC-21).
        Zotero.Prefs.clear(LAYOUT);
        assert.equal(wv._wvBmLayoutId(), DEFAULT, "no value set: the default");
        assert.equal(wv._wvBmLayout().id, DEFAULT, "the default is shown");
    });

    // (1)
    it("(1) every layout, mounted, shows the seeded bookmarks: in the column, or (v125) in the dropdown", async () => {
        for (const id of IDS) {
            const L = await shownFor(id);
            showList(A, L);
            wv._wvBmpRender(A, true);
            if (L.rowsIn === "none" || !wv._wvBmpOn()) {
                assert.isNull(hostOf(A), id + ": no list in the column");
                const btn = barOf(A).querySelector(":scope > .wv-bm-tb-button");
                assert.ok(btn, id + ": the Bookmarks button");
                wv._openBookmarksPopup(btn);
                try {
                    const pop = await wvT.waitFor(() => doc.getElementById("wv-bookmarks-popup"), 4000, 50);
                    assert.ok(pop, id + ": the dropdown opens");
                    await settle(() => pop.textContent.includes(P + "Alpha"), id + ": the dropdown lists the seeded bookmark");
                }
                finally { wv._bmHidePopup(A); }
                continue;
            }
            if (L.rowsIn === "tree") {
                const tree = A.ZoteroPane.collectionsView;
                await settle(() => tree && Array.from({ length: tree.rowCount }, (_, i) => tree.getRow(i)).some(r => r && String(r.id).includes("wvbml-a")),
                    id + ": the seeded bookmark among the tree's rows");
                continue;
            }
            await settle(() => rowIn(A, "wvbml-a") && rowIn(A, "wvbml-f"), id + " (" + L.id + "): both seeded rows in the column's list");
            assert.equal(colPaneOf(A).getAttribute("data-wv-bm-layout"), L.id, id + ": the column names the layout shown");
        }
    });

    // (2) design skill 3.4: a control acts on its own window.
    it("(2) two windows: a bookmark clicked in window B opens in B; window A unchanged", async function () {
        B = await wvT.openMainWindow();
        assert.ok(B, "fixture: a second main window");
        try { A.focus(); } catch (e) {}
        await settle(() => B.ZoteroPane && B.ZoteroPane.collectionsView && colPaneOf(B), "fixture: B's collections column");
        const L = Zotero.Libraries.userLibraryID;
        // Zotero 10 (no windows of its own): B is Weavero's clean window, whose enforcer (tabs.ts
        // _wvInitDevMainWindow, enforceLib) selects My Library again every 250 ms, up to 10 passes, until a pass
        // reads My Library as B's selected row; only a TRUSTED press ends it sooner, and this spec's click is a
        // dispatched one. `_wvDevInitDone`, what openMainWindow waits for, is raised right after its first pass, so
        // the click on the tabs' row could be undone: "tabs: B's tree on the collection" red on Zotero 10 in 2 of 3
        // runs (pm4 r2, r3, 2026-12-06), the race bm-layout-tree.spec.js met and waits out the same way.
        if (!wvT.nativeWindows()) {
            await B.ZoteroPane.collectionsView.selectLibrary(L);
            const shownRow = () => { try { const r = B.ZoteroPane.getCollectionTreeRows(); return r && r[0] ? r[0].id : null; } catch (e) { return null; } };
            const onLib = await wvT.waitFor(() => shownRow() === "L" + L || null, 8000, 50);
            assert.ok(onLib, "fixture: B's selected row on My Library (it is " + shownRow() + ")");
            await wvT.sleep(400);   // fixed-wait: one 250-ms pass of the clean window's enforcer, the one that stops it
        }
        for (const id of IDS) {
            const Lay = await shownFor(id);
            await A.ZoteroPane.collectionsView.selectLibrary(L);
            await B.ZoteroPane.collectionsView.selectLibrary(L);
            const aWas = focusedIn(A);
            if (Lay.rowsIn !== "host" || !wv._wvBmpOn()) {
                // v125: B's button opens the dropdown in B (bm-window-scope.spec.js "(a)" has the rest).
                const btn = barOf(B).querySelector(":scope > .wv-bm-tb-button");
                if (!btn) continue;
                wv._openBookmarksPopup(btn);
                try {
                    assert.ok(await wvT.waitFor(() => B.document.getElementById("wv-bookmarks-popup"), 4000, 50), id + ": B's dropdown in B");
                    assert.isNull(doc.getElementById("wv-bookmarks-popup"), id + ": nothing in A");
                }
                finally { wv._bmHidePopup(B); }
                continue;
            }
            showList(B, Lay);
            wv._wvBmpRender(B, true);
            await settle(() => rowIn(B, "wvbml-a"), id + ": the row in B");
            click(B, rowIn(B, "wvbml-a"));
            // The message carries B's focused row, read at the failure.
            const onColl = await wvT.waitFor(() => { try { return focusedIn(B) === "C" + coll.id || null; } catch (e) { return null; } }, 8000, 50);
            assert.ok(onColl, id + ": B's tree on the collection (B's focused row: " + focusedIn(B) + ")");
            assert.equal(focusedIn(A), aWas, id + ": A's tree unchanged");
            if (Lay.id === "tabs") wv._wvBmpSetTab(B, "collections");
        }
        B.close();
        await wvT.waitFor(() => B.closed, 10000);
        try { A.focus(); } catch (e) {}
    });

    // (3)
    it("(3) a live switch to every other layout leaves nothing of the old one, and Zotero's buttons where they were", async () => {
        // The reference: each layout's footprint reached from v125 (the layout with no list), and Zotero's own
        // toolbar geometry under v125.
        await shownFor("v125");
        await frame(A);
        const zBase = zGeom(A);
        const ref = {};
        for (const id of IDS) {
            await shownFor("v125");
            await shownFor(id);
            await frame(A);
            ref[id] = footprint(A);
        }
        for (const from of IDS) {
            for (const to of IDS) {
                if (from === to) continue;
                await shownFor(from);
                await frame(A);
                await shownFor(to);
                await frame(A);
                assert.deepEqual(footprint(A), ref[to], from + " -> " + to + ": exactly what " + to + " leaves, nothing of " + from);
                if (to === "v125") assert.deepEqual(zGeom(A), zBase, from + " -> v125: Zotero's New Collection and magnifier where they were");
            }
        }
        await shownFor("v125");
        assert.isNull(colPaneOf(A).getAttribute("data-wv-bm-layout"), "v125: no layout on the column");
        assert.lengthOf(doc.querySelectorAll("[id^='wv-bml-'], .wv-bmpane, .wv-bmpane-splitter, .wv-lt-strip, .wv-lt-bmtools"), 0, "v125: nothing of any layout");
    });

    // (4) design skill: Zotero's own controls never pushed off their row.
    it("(4) at a 200-px collections pane, Zotero's magnifier and New Collection stay on the toolbar's row, inside it", async () => {
        const cp = colPaneOf(A);
        const widthWas = cp.style.width;
        try {
            cp.style.width = "200px";
            for (const id of IDS) {
                const L = await shownFor(id);
                showList(A, L);
                await frame(A);
                const bar = barOf(A);
                const br = bar.getBoundingClientRect(), cs = A.getComputedStyle(bar);
                const start = br.left + parseFloat(cs.paddingLeft), end = br.right - parseFloat(cs.paddingRight);
                const at = id + " (pane " + Math.round(cp.getBoundingClientRect().width) + " px)";
                const items = [];
                for (const sel of ["#zotero-tb-collection-add, .zotero-tb-collection-add", "#zotero-tb-collections-search, .zotero-tb-collections-search"]) {
                    const el = bar.querySelector(":is(" + sel + ")");
                    assert.ok(el, at + ": " + sel);
                    const r = el.getBoundingClientRect();
                    // A layout with a view switch (the tabs' strip) puts Zotero's own away in its Bookmarks view
                    // (hidden, never moved): left-tabs.ts, `display: none` on New Collection and the magnifier's box
                    // under `[data-wv-bmp-mode="only"]`. Only shown ones count there. A zero width there must still
                    // be that hide, never a squeeze.
                    if (r.width === 0 && L.viewSwitch) {
                        let hidden = false;
                        for (let n = el; n && n !== bar; n = n.parentElement) { if (A.getComputedStyle(n).display === "none") { hidden = true; break; } }
                        assert.isTrue(hidden, at + ": " + sel + " at 0 px is put away (display: none), not squeezed");
                        continue;
                    }
                    items.push([sel, r]);
                }
                for (const [sel, r] of items) {
                    assert.isAbove(r.width, 0, at + ": " + sel + " shown");
                    assert.isAtLeast(r.left, start - 0.5, at + ": " + sel + " inside the toolbar's start");
                    assert.isAtMost(r.right, end + 0.5, at + ": " + sel + " inside the toolbar's end");
                    assert.isAtMost(Math.abs(r.top - items[0][1].top), 1, at + ": " + sel + " on the row");
                }
            }
        }
        finally { cp.style.width = widthWas; }
    });

    // (6) The Extras master (review of the layouts archive, 2026-12-06): before the tabs became the default, the
    // default's list (classic, collectionsBookmarksPane `masters: [VE]`) went with that master, and a user with
    // Extras off saw the Bookmarks button only. bm-layouts.ts _wvBmLayout shows v125 then, whatever the choice, live.
    // Written 2026-12-06 without a run (no runner on the machine): the master runs it.
    // G5 Settings (2026-12-09): the layouts answer to their own switch, "bookmarksLayouts"
    // (the migration turned it off where Extras was off); the old Extras switch is not read.
    it("(6) the layouts' switch off: the v1.2.5 layout whatever the choice (no strip, no list, the Bookmarks button); on again, the choice back", async () => {
        const VE = "weavero.bookmarksLayouts";
        const veHad = Services.prefs.getBranch("extensions.zotero.").prefHasUserValue(VE) ? Zotero.Prefs.get(VE) : undefined;
        try {
            for (const id of [undefined, ...IDS]) {
                const at = id === undefined ? "the default" : id;
                if (id === undefined) Zotero.Prefs.clear(LAYOUT);
                else Zotero.Prefs.set(LAYOUT, id);
                Zotero.Prefs.set(VE, false);
                await frame(A);
                assert.equal(wv._wvBmLayout().id, "v125", at + ", switch off: v125 shown");
                await settle(() => !colPaneOf(A).querySelector(".wv-lt-strip, .wv-bmpane") && !colPaneOf(A).hasAttribute("data-wv-bm-layout"),
                    at + ", switch off: no strip, no list, no layout on the column");
                assert.isFalse(wv._wvBmpOn(), at + ", switch off: no list");
                await settle(() => barOf(A).querySelector(":scope > .wv-bm-tb-button"), at + ", switch off: the Bookmarks button");
                Zotero.Prefs.set(VE, true);
                await frame(A);
                const want = id === undefined ? DEFAULT : id;
                assert.equal(wv._wvBmLayout().id, want, at + ", switch on again: the choice shown");
                if (want === "tabs") await settle(() => colPaneOf(A).querySelector(".wv-lt-strip"), at + ", switch on again: the strip back");
            }
        }
        finally {
            try { if (veHad === undefined) Zotero.Prefs.clear(VE); else Zotero.Prefs.set(VE, veHad); } catch (e) {}
            await frame(A);
        }
    });

    // (5) destroy() runs _wvBmpTeardown (index.ts).
    it("(5) teardown leaves nothing of any layout; wiring again brings the layout back", async () => {
        for (const id of IDS) {
            const L = await shownFor(id);
            showList(A, L);
            wv._wvBmpRender(A, true);
            await frame(A);
            wv._wvBmpTeardown();
            assert.lengthOf(doc.querySelectorAll("[data-wv-bm-layout], [data-wv-bmp-mode], [id^='wv-bml-'], #wv-bmpane-style, #wv-lt-style, "
                + ".wv-bmpane, .wv-bmpane-splitter, .wv-bmp-head, .wv-lt-strip, .wv-lt-bmtools"), 0, id + ": nothing left");
            wv._wvBmLayoutWireAll();
            if (wv._wvBmpOn() && L.rowsIn === "host") await settle(() => hostOf(A), id + ": back after wiring");
        }
    });
});
