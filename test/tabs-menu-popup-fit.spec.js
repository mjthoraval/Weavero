/* global describe, it, before, after, assert, Zotero, wvT */

// MJT 2026-12-22 22:28, List All Tabs with its funnel open: "A click on the * tag makes the tags disappear from the
// popup." The popup sits INSIDE the tabs menu's panel, which clips it, and the menu's list was as tall as its rows only
// (_wvTabsMenuFitListHeight): with a tag chosen few rows stay, the menu got short, and the popup was cut at its bottom --
// the last libraries and every tag out of reach, the chosen one included. Now the menu is at least as tall as the popup
// open in it, the gear's too, in the main window and in a reader window; the popup scrolls when the window is too short.

describe("Weavero — List all Tabs: the funnel's and the gear's popups are never cut by the menu", function () {
    this.timeout(90000);
    let wv, lib, win, doc, ZT, panel, saved, size0;
    const made = [], groups = [], tabIds = [], prefs0 = {};
    // What gives a reader window its tab strip, whatever another spec or the platform's default left.
    const PREFS = ["weavero.enableTabsAndWindows", "weavero.compactTitleBar", "weavero.compactTitleBarReader"];
    const STAR = "★", DUP = "wvfitdup";

    /** A surface: the main window's tabs menu, or a reader window's tab list. */
    const mainS = () => ({ win, panel, list: () => panel.querySelector("#zotero-tabs-menu-list"),
        btn: (k) => doc.getElementById("wv-tabs-menu-" + k + "-btn"), pop: (k) => panel.querySelector("#wv-tabs-menu-" + k + "-popup"), field: () => panel._filterInput });
    const readerS = (w, p) => ({ win: w, panel: p, list: () => p.querySelector("#wv-wtl-list"),
        btn: (k) => p.querySelector("#wv-wtl-" + k + "-btn"), pop: (k) => p.querySelector("#wv-wtl-" + k + "-popup"), field: () => p.querySelector("#wv-wtl-filter") });
    const click = (S, el, init) => el.dispatchEvent(new S.win.MouseEvent("click", Object.assign({ bubbles: true, cancelable: true, detail: 1 }, init || {})));
    const chip = (S, tag) => [...S.pop("filetype").querySelectorAll(".wv-tabs-tag-chip")].find((c) => c.dataset.tag === tag) || null;
    /** What the panel shows: its content box (the panel's own box holds the shadow's margin too). */
    const box = (S) => {
        const part = S.panel.shadowRoot && S.panel.shadowRoot.querySelector("[part~='content']");
        return (part || S.panel).getBoundingClientRect();
    };
    const settle = async (S) => { await wvT.sleep(120); await new Promise((r) => S.win.requestAnimationFrame(() => S.win.requestAnimationFrame(r))); };   // fixed-wait: the menu's fit, a task and a frame after the rows.
    const controls = (pop) => [...pop.querySelectorAll("button, input, label")].filter((e) => e.getBoundingClientRect().height > 0);
    const nameOf = (e) => e.dataset.tag || e.getAttribute("data-wv-fkey") || e.className || e.localName;
    /** The controls of `pop` out of the panel's box; with `scroll`, after the popup's own scrolling (never the panel's). */
    const cut = (S, pop, scroll) => {
        const out = [], b = box(S);
        for (const c of controls(pop)) {
            if (scroll) {
                for (const s of [c.closest(".wv-tabs-menu-tag-row"), pop]) {
                    if (!s) continue;
                    const cr = c.getBoundingClientRect(), sr = s.getBoundingClientRect();
                    if (cr.bottom > sr.bottom - 1) s.scrollTop += cr.bottom - sr.bottom + 1;
                    else if (cr.top < sr.top + 1) s.scrollTop -= sr.top + 1 - cr.top;
                }
            }
            const r = c.getBoundingClientRect(), p = pop.getBoundingClientRect();
            if (r.bottom > b.bottom + 0.5 || r.top < b.top - 0.5 || r.left < b.left - 0.5 || r.right > b.right + 0.5) out.push(nameOf(c) + " " + Math.round(r.top) + "-" + Math.round(r.bottom) + " of " + Math.round(b.bottom));
            else if (scroll && (r.bottom > p.bottom + 0.5 || r.top < p.top - 0.5)) out.push(nameOf(c) + " out of the popup");
        }
        const pb = pop.getBoundingClientRect().bottom;
        if (pb > b.bottom + 0.5) out.push("the popup ends at " + Math.round(pb) + ", the menu at " + Math.round(b.bottom));
        return out;
    };
    /** A press at `el`'s middle reaches it (where the document answers for a panel's content at all). */
    const pressReaches = (S, el) => {
        const at = (e) => { const r = e.getBoundingClientRect(); return S.win.document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); };
        const f = S.field(), g = at(f);
        if (!g || !(g === f || f.contains(g))) return true;
        const h = at(el);
        return !!h && (h === el || el.contains(h));
    };
    /** The popup's and the menu's edges at each frame while `act` runs: the popup's top, and how far it goes past the menu. */
    const frames = async (S, kind, act) => {
        const seen = [];
        let on = true;
        const look = () => {
            const p = S.pop(kind);
            if (p) { const r = p.getBoundingClientRect(); seen.push([Math.round(r.top), Math.max(0, Math.round(r.bottom - box(S).bottom))]); }
            if (on) S.win.requestAnimationFrame(look);
        };
        look();
        act();
        await settle(S);
        on = false;
        return seen;
    };
    const rowsTall = (S) => {
        const l = S.list(), had = l.style.getPropertyValue("height");
        l.style.removeProperty("height");
        const h = l.scrollHeight;
        l.style.setProperty("height", had, "important");
        return h;
    };
    const fresh = () => {
        wv._tabsMenuFileTypeFilter = { include: new Set(), exclude: new Set() };
        wv._tabsMenuLibraryFilter = new Map();
        wv._tabsMenuTagFilter = { include: new Set(), exclude: new Set() };
    };
    const openMain = async () => {
        if (panel.state !== "open") panel.openPopup(doc.getElementById("tab-bar-container"), "after_start", 0, 0, false, false);
        assert.isOk(await wvT.waitFor(() => (panel.state === "open" ? true : null), 5000, 50), "fixture: the tabs menu open");
        await settle(mainS());
    };
    const closeMain = async () => {
        lib.wvDismissOff(wv, "_wvFileTypeOutsideClose");
        lib.wvDismissOff(wv, "_wvSettingsOutsideClose");
        for (const k of ["filetype", "settings"]) { const p = mainS().pop(k); if (p) p.remove(); }
        try { panel.hidePopup(); } catch (e) {}
        await wvT.waitFor(() => (panel.state === "closed" ? true : null), 5000, 50);
    };
    /** With `stub` in place of the open tabs' tags. */
    const withTags = async (stub, fn) => {
        const own = Object.prototype.hasOwnProperty.call(wv, "_wvTabsTagTabs"), orig = wv._wvTabsTagTabs;
        wv._wvTabsTagTabs = stub;
        try { await fn(); }
        finally { if (own) wv._wvTabsTagTabs = orig; else delete wv._wvTabsTagTabs; }
    };
    const manyTags = (n) => [{ libraryID: Zotero.Libraries.userLibraryID, names: Array.from({ length: n }, (_, i) => "wvfit long tag name " + String(i).padStart(2, "0")), kind: "note" }];

    before(async function () {
        wv = wvT.plugin();
        lib = wvT.lib();
        for (const m of ["_wvTabsMenuFitListHeight", "_toggleTabsMenuFileTypePopup", "_toggleTabsMenuSettingsPopup", "_wvWTToggleFileTypePopup", "_wvWTEnsureTabListPanel", "_wvTabsTagTabs"]) wvT.method(m);
        win = wvT.win();
        doc = win.document;
        ZT = win.Zotero_Tabs;
        panel = doc.getElementById("zotero-tabs-menu-panel");
        if (!panel) wvT.absent("#zotero-tabs-menu-panel");
        saved = { ft: wv._tabsMenuFileTypeFilter, lf: wv._tabsMenuLibraryFilter, tf: wv._tabsMenuTagFilter };
        size0 = { w: win.outerWidth, h: win.outerHeight };
        for (const p of PREFS) {
            prefs0[p] = Zotero.Prefs.get(p);
            Zotero.Prefs.set(p, true);
        }
        // Three libraries: local groups with made-up ids below 1,000,000 (never a real group).
        for (const name of ["WV-TEST fit library one", "WV-TEST fit library two"]) {
            /** @type {any} */
            const g = new Zotero.Group();
            g.id = Zotero.Utilities.rand(100000, 1000000);
            g.name = name;
            g.description = "";
            g.editable = true;
            g.filesEditable = true;
            g.version = Zotero.Utilities.rand(1000, 10000);
            g.archived = false;
            await g.saveTx();
            groups.push(g);
        }
        const libs = [Zotero.Libraries.userLibraryID, ...groups.map((g) => g.libraryID)];
        for (let i = 0; i < 14; i++) {
            const n = new Zotero.Item("note");
            n.libraryID = libs[i % 3];
            n.setNote("<p>WV-TEST fit note " + i + "</p>");
            if (i === 0) n.addTag(STAR);
            if (i >= 1 && i <= 4) n.addTag(DUP);
            await n.saveTx();
            made.push(n);
            tabIds.push(ZT.add({ type: "note-unloaded", title: "WV-TEST fit tab " + i, data: { itemID: n.id }, select: false }).id);
        }
        fresh();
    });

    after(async function () {
        try { await closeMain(); } catch (e) {}
        try { win.resizeTo(size0.w, size0.h); } catch (e) {}
        for (const p of PREFS) {
            if (prefs0[p] === undefined) Zotero.Prefs.clear(p);
            else Zotero.Prefs.set(p, prefs0[p]);
        }
        wv._tabsMenuFileTypeFilter = saved.ft;
        wv._tabsMenuLibraryFilter = saved.lf;
        if (saved.tf === undefined) delete wv._tabsMenuTagFilter;
        else wv._tabsMenuTagFilter = saved.tf;
        try { wv._applyTabBarFilter(win, panel); } catch (e) {}
        try { ZT.close(tabIds); } catch (e) {}
        await wvT.erase(...made);
        for (const g of groups) { try { await g.eraseTx(); } catch (e) {} }
    });

    /** The master's case, on either surface. */
    const tagCase = async (S) => {
        const btn = S.btn("filetype");
        btn.click();
        const pop = await wvT.waitFor(() => S.pop("filetype"), 3000, 50);
        assert.isOk(pop, "the funnel's popup");
        await settle(S);
        assert.lengthOf(pop.querySelectorAll(".wv-tabs-menu-lib-chip"), 3, "fixture: three libraries");
        assert.isOk(chip(S, STAR), "fixture: the tag's chip");
        assert.deepEqual(cut(S, pop), [], "opened");
        // The tag chosen: one tab is left.
        const top0 = Math.round(pop.getBoundingClientRect().top);
        const seen = await frames(S, "filetype", () => click(S, chip(S, STAR)));
        assert.strictEqual(chip(S, STAR).dataset.selected, "true", "the tag chosen");
        assert.isBelow(rowsTall(S), pop.getBoundingClientRect().height, "fixture: the rows left are shorter than the popup");
        assert.deepEqual(cut(S, pop), [], "with few rows left");
        const all = pop.querySelectorAll(".wv-tabs-tag-chip");
        assert.isTrue(pressReaches(S, all[all.length - 1]), "a press on the last tag reaches it");
        assert.deepEqual(seen.filter((f) => f[0] !== top0 || f[1] > 0), [], "no jump and no cut in any frame (popup's top, px past the menu; at rest " + top0 + ")");
        // The chip takes its choice off.
        click(S, chip(S, STAR));
        assert.isFalse(wv._wvTabsFilterAnyActive(), "the filter off by a second click");
        await settle(S);
        assert.deepEqual(cut(S, pop), [], "with every row back");
        // The popup closed with few rows: the menu fits them again.
        click(S, chip(S, STAR));
        await settle(S);
        btn.click();
        assert.isNull(S.pop("filetype"), "closed by its button");
        await settle(S);
        assert.closeTo(S.list().getBoundingClientRect().height, rowsTall(S), 1, "the menu as tall as its rows");
        // The gear's popup, over the same few rows.
        S.btn("settings").click();
        const gear = await wvT.waitFor(() => S.pop("settings"), 3000, 50);
        assert.isOk(gear, "the gear's popup");
        await settle(S);
        assert.deepEqual(cut(S, gear), [], "the gear's popup");
        S.btn("settings").click();
        await settle(S);
        assert.closeTo(S.list().getBoundingClientRect().height, rowsTall(S), 1, "and the menu's height again");
    };

    it("the main window: a tag chosen leaves few rows, the whole popup stays; the chip takes the choice off; the menu fits its rows once the popup is closed; the gear's popup too", async function () {
        fresh();
        await openMain();
        try { await tagCase(mainS()); }
        finally { fresh(); await closeMain(); }
    });

    // Found with the case above: the flat list's pass (Sort Tabs by Library off, the default) marked Zotero's rows with
    // their item's type and library but not its id, and the tag choice, which reads the id, hid every one of them.
    it("a tag chosen keeps the rows of this window's tabs that carry it, sorted by library or not", async function () {
        const had = wv._tabsMenuGroupByLibrary;
        const shown = () => [...mainS().list().querySelectorAll(".row[data-tab-id]")].filter((r) => r.getBoundingClientRect().height > 0).map((r) => r.dataset.tabId).filter((id) => tabIds.includes(id));
        try {
            for (const sorted of [false, true]) {
                wv._tabsMenuGroupByLibrary = sorted;
                fresh();
                await openMain();
                const S = mainS();
                S.btn("filetype").click();
                await wvT.waitFor(() => S.pop("filetype"), 3000, 50);
                for (const [tag, ids] of /** @type {Array<[string, string[]]>} */ ([[STAR, [tabIds[0]]], [DUP, tabIds.slice(1, 5)]])) {
                    click(S, chip(S, tag));
                    await settle(S);
                    assert.sameMembers(shown(), ids, tag + (sorted ? ", sorted by library" : ", the flat list"));
                    click(S, chip(S, tag));
                    await settle(S);
                }
                assert.sameMembers(shown(), tabIds, "no tag: every tab");
                await closeMain();
            }
        }
        finally { wv._tabsMenuGroupByLibrary = had; fresh(); await closeMain(); }
    });

    it("the popup grows once open: many tags, the tag field, no row left", async function () {
        fresh();
        await withTags(() => manyTags(3), async () => {
            await openMain();
            const S = mainS();
            try {
                S.btn("filetype").click();
                const pop = await wvT.waitFor(() => S.pop("filetype"), 3000, 50);
                await settle(S);
                const h0 = pop.getBoundingClientRect().height;
                assert.isNull(pop.querySelector(".wv-tabs-tag-field"), "3 tags: no field");
                wv._wvTabsTagTabs = () => manyTags(40);
                // No open tab carries it: Zotero's "no tabs" row alone.
                click(S, chip(S, "wvfit long tag name 01"));
                await settle(S);
                assert.isOk(pop.querySelector(".wv-tabs-tag-field"), "40 tags: the field");
                assert.isAbove(pop.getBoundingClientRect().height, h0 + 40, "fixture: the popup grew");
                assert.deepEqual(cut(S, pop, true), [], "every control within reach");
            }
            finally { fresh(); await closeMain(); }
        });
    });

    it("Zotero's own height limit on the menu (set near the screen's edge) holds for the popup too", async function () {
        fresh();
        await openMain();
        const S = mainS();
        try {
            S.btn("filetype").click();
            const pop = await wvT.waitFor(() => S.pop("filetype"), 3000, 50);
            await settle(S);
            // As tabsMenuPanel.js _handleShowing does.
            panel.style.maxHeight = "220px";
            click(S, chip(S, STAR));
            await settle(S);
            assert.isAbove(pop.scrollHeight, pop.clientHeight, "fixture: the popup is taller than the limit");
            assert.deepEqual(cut(S, pop, true), [], "every control within reach");
        }
        finally { panel.style.removeProperty("max-height"); fresh(); await closeMain(); }
    });

    it("a window too short for the popup: the popup scrolls inside, every control within reach, and a choice keeps the scroll", async function () {
        fresh();
        win.resizeTo(size0.w, 420);
        assert.isOk(await wvT.waitFor(() => (win.innerHeight <= 430 ? true : null), 5000, 50), "fixture: a short window (" + win.innerHeight + ")");
        try {
            await withTags(() => manyTags(40), async () => {
                await openMain();
                const S = mainS();
                try {
                    S.btn("filetype").click();
                    const pop = await wvT.waitFor(() => S.pop("filetype"), 3000, 50);
                    await settle(S);
                    assert.isAbove(pop.scrollHeight, pop.clientHeight + 20, "fixture: the popup is taller than the room (" + pop.scrollHeight + " in " + pop.clientHeight + ", window " + win.innerHeight + ")");
                    assert.deepEqual(cut(S, pop, true), [], "every control within reach");
                    const row = () => pop.querySelector(".wv-tabs-menu-tag-row");
                    pop.scrollTop = pop.scrollHeight;
                    row().scrollTop = row().scrollHeight;
                    const at = [Math.round(pop.scrollTop), Math.round(row().scrollTop)], last = "wvfit long tag name 39";
                    const y = Math.round(chip(S, last).getBoundingClientRect().top);
                    click(S, chip(S, last));
                    await settle(S);
                    assert.deepEqual([Math.round(pop.scrollTop), Math.round(row().scrollTop)], at, "the scroll kept");
                    assert.closeTo(Math.round(chip(S, last).getBoundingClientRect().top), y, 1, "the chip pressed stays under the pointer");
                }
                finally { fresh(); await closeMain(); }
            });
        }
        finally {
            win.resizeTo(size0.w, size0.h);
            await wvT.waitFor(() => (Math.abs(win.outerHeight - size0.h) < 3 ? true : null), 5000, 50);
        }
    });

    it("a reader window's tab list: the same", async function () {
        fresh();
        const parent = await wvT.createItem("journalArticle", { title: "WV-TEST fit reader parent" });
        const pdf = await wvT.createTestPDFItem("wv-fit-reader", { parentItemID: parent.id });
        const reader = await Zotero.Reader.open(pdf.id, null, { openInWindow: true });
        const rw = reader && reader._window;
        try {
            assert.isOk(rw, "fixture: a reader window");
            await reader._initPromise;
            const b = await wvT.waitFor(() => rw.document.querySelector(".wv-window-tablist-btn"), 15000, 100);
            assert.isOk(b, "fixture: its List all Tabs button");
            b.click();
            const p = await wvT.waitFor(() => { const x = /** @type {any} */ (rw.document.getElementById("wv-window-tablist-panel")); return x && x.state === "open" ? x : null; }, 8000, 50);
            assert.isOk(p, "fixture: its tab list open");
            const S = readerS(rw, p);
            await settle(S);
            await tagCase(S);
        }
        finally {
            fresh();
            lib.wvDismissOff(rw, "_wvWTFileTypeOutsideClose");
            lib.wvDismissOff(rw, "_wvWTSettingsOutsideClose");
            try { rw.close(); } catch (e) {}
            wvT.purgeDeadReaders();
            await wvT.erase(pdf, parent);
        }
    });
});
