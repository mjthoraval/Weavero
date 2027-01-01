/* global wvT, Services */
// Issue #78, re-review 2026-12-12 (wf_c11b1a83): since a funnel change runs
// Zotero's pass again (_wvTabsMenuFunnelChanged -> panel.refreshList), two
// regressions it brought are guarded here, on the REAL List all Tabs panel:
// (1) Zotero's pass ends in resetFocus(), which put the focus in its search
// field after a chip was toggled from the keyboard -- the arrows then moved the
// tab selection; (2) a library header's tick removed its own header once its
// library was excluded (its tabs leave Zotero's list), so the choice could only
// be undone with Clear.
// Round 2 (wf_8bcc802b, 2026-12-12): S1 an include kept only its own header,
// not the others' (no second include from a tick); S2 a mouse click in the
// funnel when Zotero drew no row left the focus nowhere; S3 only the tag chips
// kept the keyboard (not the file-type tiles, the library chips, Clear); S4
// under a typed search the headers went (no Library tab row); N1 the guard
// came only with a tag field; N2 the library chips (Sort by Library off).
// Round 3 check (wf_3b317fcd): R1 Zotero's "No tabs" row dropped by the regroup;
// R2 a press elsewhere closing the funnel left the focus nowhere; R3 the
// one-library case and N2's include case.
// A second library: a local group with a made-up id below 1,000,000 (never a
// real group; coll-funnel.spec.js makes them the same way), erased at the end.

describe("Weavero -- List all Tabs: the funnel keeps its focus and its controls across Zotero's redraw", function () {
    this.timeout(60000);
    let wv, win, doc, ZT, panel, parent, child, other, saved, group, gNote, savedSort;
    const tabIds = [];
    const TAG = "wvfunnelfocusa";
    const TAG_B = "wvfunnelfocusb";

    const list = () => panel._tabsList || panel.querySelector("#zotero-tabs-menu-list");
    // Zotero's own rows (its empty row carries no tab id).
    const drawnIds = () => Array.from(list().querySelectorAll(".row[index]")).map((r) => r.dataset.tabId).filter(Boolean);
    const anchor = () => doc.getElementById("wv-tabs-menu-filetype-btn") || panel.querySelector("button") || panel;
    const popupEl = () => panel.querySelector("#wv-tabs-menu-filetype-popup");
    const chipOf = (tag) => [...(popupEl() || doc).querySelectorAll(".wv-tabs-tag-chip")].find((b) => b.dataset.tag === tag) || null;
    const libHdr = (libID) => list().querySelector('.wv-tabs-menu-library-header[data-wv-lib="' + libID + '"]');
    const fkeyEl = (k) => [...((popupEl() || doc).querySelectorAll("[data-wv-fkey]"))].find((b) => b.getAttribute("data-wv-fkey") === k) || null;
    const libChip = (libID) => (popupEl() || doc).querySelector('.wv-tabs-menu-lib-chip[data-wv-lib="' + libID + '"]');
    const shownHdr = (libID) => {
        const h = libHdr(libID);
        return !!h && !h.closest(".wv-tabs-menu-scope-hidden");
    };
    const field = () => panel._filterInput || panel.querySelector("#zotero-tabs-menu-filter");
    const type = async (text) => {
        const input = field();
        input.value = text;
        input.dispatchEvent(new win.Event("input", { bubbles: true }));
        assert.isOk(await wvT.waitFor(() => panel._filterText === text.toLowerCase(), 3000), "the panel took the text");
    };
    const click = (el, init) => el.dispatchEvent(new win.MouseEvent("click", Object.assign({ bubbles: true, cancelable: true, detail: 1 }, init || {})));
    const tick = (libID) => libHdr(libID).querySelector(".wv-tabs-menu-library-tick");
    // Zotero's "No tabs" row stays with the headers a choice keeps, and its
    // field's aria-activedescendant still names a row in the list (R1).
    const emptyRowKept = (what) => {
        const row = list().querySelector("#zotero-tabs-menu-row-empty");
        assert.isOk(row, what + ": Zotero's empty row is still drawn");
        const id = field().getAttribute("aria-activedescendant");
        const named = id ? doc.getElementById(id) : null;
        assert.isOk(named && list().contains(named), what + ": the field's aria-activedescendant names a row of the list (" + id + ")");
        // First, where Zotero draws it: never under a header, where it read as
        // that library's own empty group (round 4 K1). A LIBRARY header: the
        // current window's header (.wv-curwin-header) shares the class and
        // rightly opens the window's scope, above the row.
        const hdr = list().querySelector(".wv-tabs-menu-library-header[data-wv-lib]");
        if (hdr) {
            assert.isOk(row.compareDocumentPosition(hdr) & win.Node.DOCUMENT_POSITION_FOLLOWING,
                what + ": the empty row comes before the first library header");
        }
    };
    const grouped = (on) => {
        wv._tabsMenuGroupByLibrary = on;
        panel.refreshList();
    };
    const closeFunnel = () => {
        try { if (wv._wvFileTypeOutsideClose) wv._wvFileTypeOutsideClose(); } catch (e) {}
        const p = popupEl();
        if (p) p.remove();
    };
    const fresh = () => {
        wv._tabsMenuFileTypeFilter = { include: new Set(), exclude: new Set() };
        wv._tabsMenuLibraryFilter = new Map();
        wv._tabsMenuTagFilter = { include: new Set(), exclude: new Set() };
    };

    before(async function () {
        tabIds.length = 0;   // a rerun alone runs this again: the first pass's are erased
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        for (const m of ["_wvTabsMenuFunnelChanged", "_toggleTabsMenuFileTypePopup"]) wvT.method(m);
        win = wvT.win();
        doc = win.document;
        ZT = win.Zotero_Tabs;
        panel = doc.getElementById("zotero-tabs-menu-panel");
        if (!panel) wvT.absent("#zotero-tabs-menu-panel");
        saved = { ft: wv._tabsMenuFileTypeFilter, lf: wv._tabsMenuLibraryFilter, tf: wv._tabsMenuTagFilter };
        parent = await wvT.createItem("journalArticle", { title: "WV-TEST funnel focus parent" });
        parent.addTag(TAG);
        await parent.saveTx();
        child = new Zotero.Item("note");
        child.libraryID = parent.libraryID;
        child.parentID = parent.id;
        child.setNote("<p>WV-TEST funnel focus child</p>");
        await child.saveTx();
        other = new Zotero.Item("note");
        other.libraryID = parent.libraryID;
        other.setNote("<p>WV-TEST funnel focus other</p>");
        other.addTag(TAG_B);
        await other.saveTx();
        tabIds.push(ZT.add({ type: "note-unloaded", title: "Funnel focus child", data: { itemID: child.id }, select: false }).id);
        tabIds.push(ZT.add({ type: "note-unloaded", title: "Funnel focus other", data: { itemID: other.id }, select: false }).id);
        group = /** @type {any} */ (new Zotero.Group());
        group.id = Zotero.Utilities.rand(100000, 1000000);
        group.name = "WV-TEST funnel focus group";
        group.description = "";
        group.editable = true;
        group.filesEditable = true;
        group.version = Zotero.Utilities.rand(1000, 10000);
        group.archived = false;
        await group.saveTx();
        gNote = new Zotero.Item("note");
        gNote.libraryID = group.libraryID;
        gNote.setNote("<p>WV-TEST funnel focus group note</p>");
        await gNote.saveTx();
        tabIds.push(ZT.add({ type: "note-unloaded", title: "Funnel focus group", data: { itemID: gNote.id }, select: false }).id);
        savedSort = wv._tabsMenuGroupByLibrary;
        fresh();
        // A real Enter presses a button in the active window only, and the runner's is not active when this file runs first.
        assert.isOk(await wvT.waitFor(() => Services.focus.activeWindow === win || (win.focus(), null), 5000, 100), "fixture: the window is active");
        panel.openPopup(doc.getElementById("tab-bar-container"), "after_start", 0, 0, false, false);
        assert.isOk(await wvT.waitFor(() => panel.state === "open", 5000), "the panel opened");
    });

    after(async function () {
        closeFunnel();
        wv._tabsMenuGroupByLibrary = savedSort;
        wv._tabsMenuFileTypeFilter = saved.ft;
        wv._tabsMenuLibraryFilter = saved.lf;
        if (saved.tf === undefined) delete wv._tabsMenuTagFilter;
        else wv._tabsMenuTagFilter = saved.tf;
        try { if (panel.state === "open") { panel.refreshList(); panel.hidePopup(); } } catch (e) {}
        try { ZT.close(tabIds); } catch (e) {}
        await wvT.erase(child, other, parent, gNote);
        try { if (group) await group.eraseTx(); } catch (e) {}
    });

    afterEach(async function () {
        closeFunnel();
        fresh();
        wv._tabsMenuGroupByLibrary = savedSort;
        try { if (panel.state === "open") await type(""); } catch (e) {}
        try { panel.refreshList(); } catch (e) {}
    });

    // Study r3-keyboard, finding 4 (2026-12-23), with real keys: Zotero's field took the focus back from both buttons
    // (_handleFilterBlur), and the gear's popup had no keys of its own.
    it("Tab reaches the funnel from Search Tabs, and Shift+Tab the gear", async function () {
        const at = () => { const a = doc.activeElement; return a ? a.localName + "#" + a.id : "none"; };
        const goes = async (id, shift) => {
            field().focus();
            for (let i = 0; i < 3 && at() !== "button#" + id; i++) { wvT.realKey(win, "Tab", { shift }); await wvT.sleep(60); } // fixed-wait: Zotero's field takes the focus back on the next tick (_handleFilterBlur)
            assert.strictEqual(at(), "button#" + id);
        };
        await goes("wv-tabs-menu-filetype-btn", false);
        wvT.realKey(win, "Enter");
        assert.isOk(await wvT.waitFor(() => popupEl(), 3000), "Enter opens the funnel");
        closeFunnel();
        await goes("wv-tabs-menu-settings-btn", true);
    });

    it("the gear's popup: Space on a choice keeps the focus there, Escape closes it and not the list", async function () {
        const gear = doc.getElementById("wv-tabs-menu-settings-btn");
        gear.focus();
        await wvT.sleep(60); // fixed-wait: as above
        wvT.realKey(win, "Enter");
        const pop = () => panel.querySelector("#wv-tabs-menu-settings-popup");
        assert.isOk(await wvT.waitFor(() => pop(), 3000), "the gear's popup");
        const box = () => pop().querySelector("input[type='checkbox']");
        box().focus();
        const was = box().checked;
        wvT.realKey(win, " ");
        await wvT.sleep(60); // fixed-wait: as above
        assert.strictEqual(box().checked, !was, "the choice changed");
        assert.strictEqual(doc.activeElement, box(), "the focus stays on it");
        wvT.realKey(win, " ");
        await wvT.sleep(60); // fixed-wait: as above
        assert.strictEqual(box().checked, was, "and back");
        wvT.realKey(win, "Escape");
        assert.isNull(pop(), "closed");
        assert.strictEqual(panel.state, "open", "the list stays open");
        assert.strictEqual(doc.activeElement, gear, "the focus is back on the gear");
    });

    // A real Escape: Gecko closes the panel that holds the popup before the popup hears it (first Zotero run, 2026-12-23).
    it("Escape in the funnel closes the funnel and not the list, from a tile and from its button; the next closes the list", async function () {
        const btn = doc.getElementById("wv-tabs-menu-filetype-btn");
        const keyed = () => wvT.lib().wvListenKeys(win).some((k) => k.key === "lazy:wv-tabs-menu-filetype-popup:esc");
        for (const at of [() => fkeyEl("ft:note"), () => btn]) {
            btn.focus();
            await wvT.sleep(60); // fixed-wait: as above
            wvT.realKey(win, "Enter");
            assert.isOk(await wvT.waitFor(() => popupEl(), 3000), "the funnel's popup");
            assert.isTrue(popupEl().contains(doc.activeElement), "opened from the keyboard, it has the focus");
            assert.isTrue(keyed(), "its Escape is heard on the window");
            at().focus();
            wvT.realKey(win, "Escape");
            assert.isNull(popupEl(), "the funnel closed");
            assert.strictEqual(panel.state, "open", "the list stays open");
            assert.strictEqual(doc.activeElement, btn, "the focus is on the funnel's button");
            assert.isOk(await wvT.waitFor(() => !keyed(), 3000), "no listener left on the window");
        }
        wvT.realKey(win, "Escape");
        assert.isOk(await wvT.waitFor(() => panel.state === "closed", 3000), "Escape again: Zotero closes its list");
        panel.openPopup(doc.getElementById("tab-bar-container"), "after_start", 0, 0, false, false);
        assert.isOk(await wvT.waitFor(() => panel.state === "open", 5000), "the panel open again");
    });

    it("a chip toggled from the keyboard keeps the focus, and ArrowRight moves among the chips", async function () {
        wv._toggleTabsMenuFileTypePopup(win, panel, anchor());
        const a = chipOf(TAG);
        assert.isOk(a, "fixture: a chip for the tag of an open tab");
        assert.isOk(chipOf(TAG_B), "fixture: a second chip");
        a.focus();
        assert.strictEqual(doc.activeElement, a, "fixture: the chip has the focus");
        // Space / Enter on a button: a click with detail 0 (the chip's keyboard path).
        a.dispatchEvent(new win.MouseEvent("click", { bubbles: true, cancelable: true, detail: 0 }));
        assert.isTrue(wv._tabsMenuTagFilter.include.has(TAG), "the tag included");
        assert.notInclude(drawnIds(), tabIds[1], "fixture: Zotero's pass ran (the untagged tab left its list)");
        const now = doc.activeElement;
        assert.isOk(now && now.classList && now.classList.contains("wv-tabs-tag-chip"), "the focus is on a chip, not Zotero's field");
        assert.strictEqual(now.dataset.tag, TAG, "the same chip, redrawn");
        await wvT.sleep(50); // fixed-wait: Zotero's field blur takes the focus back on the next tick (_handleFilterBlur)
        assert.strictEqual(doc.activeElement && doc.activeElement.dataset && doc.activeElement.dataset.tag, TAG, "still there after the next tick");
        doc.activeElement.dispatchEvent(new win.KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true, cancelable: true }));
        const next = doc.activeElement;
        assert.isOk(next && next.classList && next.classList.contains("wv-tabs-tag-chip"), "ArrowRight stays among the chips");
        assert.notStrictEqual(next.dataset.tag, TAG, "and moves to another chip");
    });

    it("Alt+Enter on a chip excludes its tag, the focus on the chip", async function () {
        wv._toggleTabsMenuFileTypePopup(win, panel, anchor());
        chipOf(TAG).focus();
        wvT.realKey(win, "Enter", { alt: true });
        assert.isTrue(wv._tabsMenuTagFilter.exclude.has(TAG), "excluded");
        await wvT.sleep(60); // fixed-wait: Zotero's field blur takes the focus back on the next tick (_handleFilterBlur)
        assert.strictEqual(doc.activeElement.dataset.tag, TAG, "the focus stays on it");
    });

    it("a library excluded by its header tick keeps its header, and the same tick undoes it", async function () {
        const libID = parent.libraryID;
        // The headers are drawn with Sort by Library on (off in a fresh profile).
        grouped(true);
        assert.isTrue(!!wv._getEnableTabsLibraryFilter(), "fixture: the library filter is on (its default)");
        const hdr0 = libHdr(libID);
        assert.isOk(hdr0, "fixture: the library's header is drawn (the Library tab beside its tabs)");
        const tick0 = hdr0.querySelector(".wv-tabs-menu-library-tick");
        tick0.dispatchEvent(new win.MouseEvent("click", { bubbles: true, cancelable: true, altKey: true }));
        assert.strictEqual(wv._tabsMenuLibraryFilter.get(libID), "exclude", "excluded");
        assert.notInclude(drawnIds(), tabIds[0], "fixture: its tabs left Zotero's list");
        const hdr1 = libHdr(libID);
        assert.isOk(hdr1, "its header is still drawn");
        assert.isFalse(hdr1.classList.contains("wv-tabs-menu-scope-hidden"), "and shown");
        const tick1 = hdr1.querySelector(".wv-tabs-menu-library-tick");
        assert.strictEqual(tick1.dataset.excluded, "true", "its tick shows the exclusion");
        tick1.dispatchEvent(new win.MouseEvent("click", { bubbles: true, cancelable: true, altKey: true }));
        assert.isFalse(wv._tabsMenuLibraryFilter.has(libID), "undone from the same place");
        assert.include(drawnIds(), tabIds[0], "its tabs back in Zotero's list");
    });

    it("one library included by its tick: another library keeps its header, and its tick includes it too (S1)", async function () {
        grouped(true);
        const me = parent.libraryID, g = group.libraryID;
        assert.isTrue(shownHdr(me) && shownHdr(g), "fixture: both libraries' headers");
        click(tick(me));
        assert.strictEqual(wv._tabsMenuLibraryFilter.get(me), "include", "My Library included");
        assert.notInclude(drawnIds(), tabIds[2], "fixture: the group's tab left Zotero's list");
        assert.isTrue(shownHdr(g), "the group's header is still drawn and shown");
        click(tick(g));
        assert.strictEqual(wv._tabsMenuLibraryFilter.get(g), "include", "the group included from its own tick");
        assert.include(drawnIds(), tabIds[2], "its tab back in Zotero's list");
    });

    it("under a typed search (no Library tab row), the ticks stay, also with every library excluded (S4)", async function () {
        grouped(true);
        await type("funnel focus");
        const libTabs = ZT._tabs.filter((t) => t.type === "library").map((t) => t.id);
        assert.isFalse(drawnIds().some((id) => libTabs.includes(id)), "fixture: the Library tab is out of Zotero's list");
        const me = parent.libraryID, g = group.libraryID;
        assert.isTrue(shownHdr(me) && shownHdr(g), "fixture: both headers under the search");
        click(tick(me), { altKey: true });
        assert.strictEqual(wv._tabsMenuLibraryFilter.get(me), "exclude", "My Library excluded");
        assert.isTrue(shownHdr(me), "its header stays with one library left");
        click(tick(g), { altKey: true });
        assert.strictEqual(wv._tabsMenuLibraryFilter.get(g), "exclude", "the group excluded too");
        assert.deepEqual(drawnIds().filter((id) => tabIds.includes(id)), [], "fixture: Zotero's pass drew none of them");
        assert.isTrue(shownHdr(me) && shownHdr(g), "both headers stay with nothing drawn");
        emptyRowKept("both excluded under the search");
        click(tick(g), { altKey: true });
        click(tick(me));
        assert.deepEqual([...wv._tabsMenuLibraryFilter], [], "both undone from their ticks, by Alt+click and by a plain click on");
        assert.includeMembers(drawnIds(), tabIds, "the tabs back");
    });

    it("from the keyboard, a file-type tile, a library chip and Clear keep the focus in the funnel (S3)", async function () {
        wv._toggleTabsMenuFileTypePopup(win, panel, anchor());
        const check = async (k, what) => {
            const now = doc.activeElement;
            assert.isOk(now && popupEl() && popupEl().contains(now), what + ": the focus is in the funnel, not Zotero's field");
            if (k) assert.strictEqual(now.getAttribute("data-wv-fkey"), k, what + ": on the same control, redrawn");
            await wvT.sleep(50); // fixed-wait: Zotero's field blur takes the focus back on the next tick (_handleFilterBlur)
            assert.isOk(popupEl().contains(doc.activeElement), what + ": still there after the next tick");
        };
        const tile = fkeyEl("ft:note");
        assert.isOk(tile, "fixture: the Note tile");
        tile.focus();
        click(tile, { detail: 0 });
        assert.isTrue(wv._tabsMenuFileTypeFilter.include.has("note"), "notes included");
        await check("ft:note", "the Note tile");
        const k = "lib:" + group.libraryID;
        const chip = fkeyEl(k);
        assert.isOk(chip, "fixture: the group's library chip");
        chip.focus();
        click(chip, { detail: 0 });
        assert.strictEqual(wv._tabsMenuLibraryFilter.get(group.libraryID), "include", "the group included");
        await check(k, "the library chip");
        const clear = fkeyEl("clear");
        clear.focus();
        click(clear, { detail: 0 });
        assert.strictEqual(wv._tabsMenuLibraryFilter.size + wv._tabsMenuFileTypeFilter.include.size, 0, "all cleared");
        await check(null, "Clear (hidden once nothing is left: the first control)");
    });

    it("a mouse click in the funnel when Zotero drew no row: the focus goes back to Zotero's field (S2)", async function () {
        await type("zzq no such tab anywhere");
        assert.deepEqual(drawnIds(), [], "fixture: Zotero's pass drew no row");
        wv._toggleTabsMenuFileTypePopup(win, panel, anchor());
        field().focus();
        const tile = fkeyEl("ft:note");
        tile.focus(); // where a mouse press puts it on Windows and Linux
        click(tile);
        assert.isTrue(wv._tabsMenuFileTypeFilter.include.has("note"), "notes included");
        await wvT.sleep(50); // fixed-wait: past Zotero's own next-tick refocus (_handleFilterBlur)
        assert.strictEqual(doc.activeElement, field(), "the focus is Zotero's field's, so typing goes on");
    });

    it("one library in the window, excluded by its tick, then a typed search: its header and tick stay and undo it (R3)", async function () {
        // The group's tab closed for this case: one library left in the window.
        ZT.close(tabIds[2]);
        try {
            grouped(true);
            const me = parent.libraryID;
            assert.isTrue(shownHdr(me), "fixture: its header (beside the Library tab)");
            click(tick(me), { altKey: true });
            assert.strictEqual(wv._tabsMenuLibraryFilter.get(me), "exclude", "excluded");
            await type("funnel focus");
            assert.deepEqual(drawnIds(), [], "fixture: Zotero's pass drew no tab (the Library tab out by the search)");
            assert.isTrue(shownHdr(me), "its header stays, alone");
            emptyRowKept("one library excluded under the search");
            click(tick(me), { altKey: true });
            assert.isFalse(wv._tabsMenuLibraryFilter.has(me), "undone from its tick");
            assert.includeMembers(drawnIds(), [tabIds[0], tabIds[1]], "its tabs back");
        }
        finally {
            tabIds[2] = ZT.add({ type: "note-unloaded", title: "Funnel focus group", data: { itemID: gNote.id }, select: false }).id;
        }
    });

    it("a press elsewhere in the panel closes the funnel: the focus goes back to Zotero's field (R2)", async function () {
        wv._toggleTabsMenuFileTypePopup(win, panel, anchor());
        field().focus();
        const tile = fkeyEl("ft:note");
        tile.focus(); // Tab from the field: the guard keeps it in the funnel
        assert.strictEqual(doc.activeElement, tile, "fixture: the tile has the focus");
        list().dispatchEvent(new win.MouseEvent("mousedown", { bubbles: true, cancelable: true, detail: 1 }));
        assert.isNull(popupEl(), "the funnel closed");
        await wvT.sleep(50); // fixed-wait: past Zotero's own next-tick refocus (_handleFilterBlur)
        assert.strictEqual(doc.activeElement, field(), "the focus is Zotero's field's");
    });

    it("the funnel's own button closes it with the focus inside: the focus goes back to Zotero's field (K2)", async function () {
        const btn = doc.getElementById("wv-tabs-menu-filetype-btn");
        assert.isOk(btn, "fixture: the funnel button is drawn");
        // Both orders of a real press: macOS buttons take no focus, so it
        // stays on the tile; Windows and Linux move it to the button as
        // mousedown's default action, before the click.
        for (const moves of [false, true]) {
            const what = moves ? "the press focuses the button" : "the focus stays on the tile";
            wv._toggleTabsMenuFileTypePopup(win, panel, btn);
            field().focus();
            const tile = fkeyEl("ft:note");
            tile.focus(); // Tab from the field: the guard keeps it in the funnel
            assert.strictEqual(doc.activeElement, tile, what + ": fixture: the tile has the focus");
            btn.dispatchEvent(new win.MouseEvent("mousedown", { bubbles: true, cancelable: true, detail: 1 }));
            if (moves) btn.focus();
            click(btn);
            assert.isNull(popupEl(), what + ": the funnel closed");
            await wvT.sleep(50); // fixed-wait: past Zotero's own next-tick refocus (_handleFilterBlur)
            assert.strictEqual(doc.activeElement, field(), what + ": the focus is Zotero's field's");
        }
    });

    it("Sort by Library off: one library included by its chip, another keeps its chip and is included from it (N2)", async function () {
        grouped(false);
        wv._toggleTabsMenuFileTypePopup(win, panel, anchor());
        const me = parent.libraryID, g = group.libraryID;
        assert.isOk(libChip(me) && libChip(g), "fixture: both chips");
        click(libChip(me));
        assert.strictEqual(wv._tabsMenuLibraryFilter.get(me), "include", "My Library included");
        assert.notInclude(drawnIds(), tabIds[2], "fixture: the group's tab left Zotero's list");
        assert.isFalse(wv._tabsMenuLibraryFilter.has(g), "fixture: no choice on the group");
        assert.isOk(libChip(g), "the group's chip is still drawn");
        click(libChip(g));
        assert.strictEqual(wv._tabsMenuLibraryFilter.get(g), "include", "the group included from its chip");
        assert.include(drawnIds(), tabIds[2], "its tab back");
    });

    it("Sort by Library off: a library excluded by its chip keeps its chip, and the chip undoes it (N2)", async function () {
        grouped(false);
        wv._toggleTabsMenuFileTypePopup(win, panel, anchor());
        const g = group.libraryID;
        assert.isOk(libChip(g), "fixture: the group's chip");
        click(libChip(g), { altKey: true });
        assert.strictEqual(wv._tabsMenuLibraryFilter.get(g), "exclude", "the group excluded");
        assert.notInclude(drawnIds(), tabIds[2], "fixture: its tab left Zotero's list");
        const again = libChip(g);
        assert.isOk(again, "its chip is still drawn");
        assert.strictEqual(again.dataset.excluded, "true", "and shows the exclusion");
        click(again, { altKey: true });
        assert.isFalse(wv._tabsMenuLibraryFilter.has(g), "undone from its chip");
        assert.include(drawnIds(), tabIds[2], "its tab back");
        click(libChip(g), { altKey: true });
        click(libChip(g));
        assert.isFalse(wv._tabsMenuLibraryFilter.has(g), "a plain click on its excluded chip brings it back too");
    });

    it("the plugin's teardown gives Zotero's list its own height back, and leaves no plugin on its panel", async function () {
        assert.isOk(await wvT.waitFor(() => list().style.height, 3000), "fixture: the list is fitted to the screen");
        assert.isString(panel._wvRowDnDWiredBy, "the panel names the instance, it does not hold it");
        try {
            wv._teardownTabsMenuLibrarySort(win);
            assert.strictEqual(list().style.height + list().style.overflowY, "", "nothing of Weavero's on the list");
            assert.isFalse("_wvRowDnDWiredBy" in panel, "nor on its panel");
        }
        finally { wv._setupTabsMenuLibrarySort(win); }
    });

    it("the library headers switched off in Settings: the rows keep their marks, and no redraw brings a header", async function () {
        const KEY = "weavero.enableTabsLibraryFilter", had = wv._getEnableTabsLibraryFilter();
        const row = () => list().querySelector('.row[data-tab-id="' + tabIds[2] + '"]');
        const flat = (what) => {
            assert.isNull(list().querySelector(".wv-tabs-menu-library-header[data-wv-lib]"), what + ": no library header");
            assert.isOk(row() && row().querySelector(".wv-grouplib-badge"), what + ": the group's tab says its library");
        };
        try {
            Zotero.Prefs.set(KEY, false);
            grouped(true); // Sort by Library itself stays on
            flat("drawn");
            wv._wvRegroupTabsMenu(panel);
            flat("redrawn");
        }
        finally { Zotero.Prefs.set(KEY, had); }
        grouped(true);
        assert.isOk(libHdr(group.libraryID), "switched on again: the headers are back");
        assert.isNull(row().querySelector(".wv-grouplib-badge"), "and the mark goes");
    });

    it("Other (the Researchers tab) has no tick, and a library chosen by its own leaves its row", async function () {
        if (!wv._wvPeopleOn()) wvT.absent("enablePeople on by default");
        wv._wvPeopleTabOpen(win, { select: false });
        const id = wv._wvPeopleTabOf(win).id;
        try {
            grouped(true);
            const other = () => list().querySelector('.wv-tabs-menu-library-header[data-wv-lib="__unknown__"]');
            assert.isOk(other(), "fixture: its header");
            assert.isNull(other().querySelector(".wv-tabs-menu-library-tick"), "no tick on it");
            click(tick(parent.libraryID));
            assert.strictEqual(wv._tabsMenuLibraryFilter.get(parent.libraryID), "include", "My Library included");
            assert.notInclude(drawnIds(), tabIds[2], "fixture: the group's tab is out");
            const row = list().querySelector('.row[data-tab-id="' + id + '"]');
            assert.isOk(row && !row.classList.contains("wv-tabs-menu-row-hidden"), "its row is still shown");
        }
        finally { wv._wvPeopleTabClose(win); }
    });
});
