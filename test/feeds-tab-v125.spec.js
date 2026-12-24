/* global describe, it, before, after, assert, Zotero, Services, wvT */

// The Feeds tab's default follows the bookmarks layout shown (prefs-table.ts `layoutDef`, registered again on
// Zotero's default branch by _wvPrefLayoutDefaultsSync from bookmarks-pane.ts _wvBmpWatch's observer of
// bookmarksLayout and enableVisualExtras). MJT 2026-12-06, "Ok for your recommendations", on: "the 'As in v1.2.5'
// layout keeps the exact old look: the Feeds tab stays off there unless turned on by hand; all other layouts keep
// Feeds on by default". So in v125 with the default: no view switch in the collections toolbar and the Researchers
// button in its 1.2.5 place (right after Weavero's Bookmarks button, people-toolbar.ts); ticked by hand there: the
// [Collections][Feeds] strip; a value ticked by hand survives a trip through another layout.
// FAILS on 7198f88a (leftTabFeeds `def: true` in every layout: the strip in v125 with the default).
//
// Gecko (Preferences.cpp, agent-read on main and esr140): a user value EQUAL to the default is not written to
// prefs.js (Pref::UserValueToStringForSaving), and setting a value equal to the default clears the user value
// (Pref::SetUserValue). So the pref alone kept a value ticked in v125 across layout switches in a session, but not
// across a restart made while another layout was chosen. Closed 2026-12-06 (branch feedschoice): Settings' box also
// stores the user's choice in a hidden int, leftTabFeedsChoice (-1 none, 0 off, 1 on: never equal to its default,
// always saved), which stands in for the layout's default (prefs-table.ts `choice`); a value of the pref set by hand
// becomes the choice at the next start. The last four tests: the box, the two restart paths, the migration. A
// restart is simulated (restart() below): the user values Gecko would save, then the startup's registration and
// migration. They FAIL on 347a5769 (no _wvPrefChoiceSet; the choice is lost at such a restart).

describe("Weavero — the Feeds tab's default follows the bookmarks layout (v125: off unless ticked by hand)", function () {
    this.timeout(90000);
    const LAYOUT = "weavero.bookmarksLayout";
    const FEEDS = "weavero.leftTabFeeds";
    const CHOICE = "weavero.leftTabFeedsChoice";
    const PP = "wv-pp-tb-button";
    const U = () => Services.prefs.getBranch("extensions.zotero.");
    const D = () => Services.prefs.getDefaultBranch("extensions.zotero.");
    let wv, win;
    // A pref set for the whole spec, put back in `after` (a user value kept, else cleared).
    const kept = [];
    const prefSet = (key, value) => {
        kept.push([key, U().prefHasUserValue(key) ? Zotero.Prefs.get(key) : undefined]);
        if (value === undefined) { try { Zotero.Prefs.clear(key); } catch (e) {} }
        else Zotero.Prefs.set(key, value);
    };
    const prefsBack = () => {
        for (const [key, had] of kept.splice(0).reverse()) {
            try { if (had === undefined) Zotero.Prefs.clear(key); else Zotero.Prefs.set(key, had); } catch (e) {}
        }
    };
    // The collections toolbar of the library view on screen (each library tab has its own on Zotero 11).
    const bar = () => {
        const v = win.ZoteroPane && win.ZoteroPane.libraryView;
        return (v && typeof v.getElement === "function") ? v.getElement("zotero-collections-toolbar") : win.document.getElementById("zotero-collections-toolbar");
    };
    // The view switch lives on row 1's own bar, a child of the collections pane, since the header redesign
    // (left-tabs.ts, tablock 2026-12-06), no longer in Zotero's toolbar: the selector of feeds-tab.spec.js.
    const strip = () => {
        const b = bar(), pane = b && b.closest("[id^='zotero-collections-pane']");
        return pane ? pane.querySelector(":scope > .wv-lt-bar > .wv-lt-strip") : null;
    };
    const bmBtn = () => bar().querySelector(":scope > :is(.wv-bm-tb-button, [id^='wv-bookmarks-toolbar-button'])");
    const ppBtn = () => bar().querySelector(":scope > #" + PP);
    const newColl = () => bar().querySelector(":scope > #zotero-tb-collection-add, :scope > .zotero-tb-collection-add");
    const settle = async (fn, what) => assert.ok(await wvT.waitFor(() => fn() || null, 8000, 50), what);
    const views = () => String((strip() && strip().getAttribute("data-wv-views")) || "").split(",").filter(Boolean);
    const defOn = () => D().getBoolPref(FEEDS);
    /** The 1.2.5 place: no view switch, Researchers right after Bookmarks, which follows New Collection. */
    const oldLook = () => !strip() && !!ppBtn() && !!bmBtn() && ppBtn().previousElementSibling === bmBtn()
        && bmBtn().previousElementSibling === newColl();
    const choice = () => Zotero.Prefs.get(CHOICE);
    /** No choice made and no value set by hand: the layout's default answers. */
    const choiceNone = () => {
        for (const k of [FEEDS, CHOICE]) { if (U().prefHasUserValue(k)) Zotero.Prefs.clear(k); }
        wv._wvPrefLayoutDefaultsSync();
    };
    const layout = async (id) => {
        Zotero.Prefs.set(LAYOUT, id);
        await settle(() => wv._wvBmLayout().id === id, "the " + id + " layout shown");
    };
    /** A restart, simulated: prefs.js keeps the user values that differ from their default (Gecko, above); the new
     *  session starts from them alone, then init registers the defaults and moves a value set by hand into the
     *  choice (index.ts init: _wvRegisterDefaultPrefs -> _wvRegisterTableDefaults, then _wvPrefChoiceMigrate).
     *  Returns what was saved and what the start moved. */
    const restart = () => {
        const saved = {};
        for (const k of [FEEDS, CHOICE]) {
            if (!U().prefHasUserValue(k)) continue;
            const v = Zotero.Prefs.get(k);
            const d = k === CHOICE ? D().getIntPref(k) : D().getBoolPref(k);
            if (v !== d) saved[k] = v;
        }
        for (const k of [FEEDS, CHOICE]) { if (U().prefHasUserValue(k)) Zotero.Prefs.clear(k); }
        for (const k of Object.keys(saved)) Zotero.Prefs.set(k, saved[k]);
        wv._wvRegisterTableDefaults();
        const moved = wv._wvPrefChoiceMigrate();
        return { saved, moved };
    };

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        for (const m of ["_wvPrefDefault", "_wvPrefLayoutDefaultsSync", "_wvPref", "_wvBmLayout", "_wvBmLayoutHasStrip",
            "_getEnableLibraryBookmarks", "_wvPrefChoiceSet", "_wvPrefChoiceMigrate", "_wvRegisterTableDefaults"]) wvT.method(m);
        win = Zotero.getMainWindow();
        // First, so that `after` puts it back last, after the layout (then the defaults are registered again).
        prefSet(CHOICE, undefined);
        prefSet(FEEDS, undefined);
        prefSet("weavero.enablePeople", true);
        prefSet("weavero.peopleToolbarButton", undefined);
        prefSet("weavero.enableVisualExtras", true);
        prefSet(LAYOUT, "v125");
        wv._wvPrefLayoutDefaultsSync();
        assert.isTrue(!!wv._getEnableLibraryBookmarks(), "fixture: the library bookmarks on (default)");
        await settle(() => wv._wvBmLayout().id === "v125", "fixture: the v125 layout shown");
    });

    after(async function () {
        if (!wv) return;
        prefsBack();
        try { wv._wvPrefLayoutDefaultsSync(); } catch (e) {}
        try { await wvT.waitFor(() => wv._wvPref("leftTabFeeds") === defOn() || null, 4000, 50); } catch (e) {}
    });

    it("v125 with the default: the Feeds tab off, no view switch, the Researchers button in its 1.2.5 place", async function () {
        assert.isFalse(U().prefHasUserValue(FEEDS), "fixture: the pref not set by hand");
        assert.isFalse(defOn(), "the default branch says off in v125");
        assert.isFalse(wv._wvPrefDefault("leftTabFeeds"), "the table's default for the layout shown");
        assert.isFalse(wv._wvPref("leftTabFeeds"), "the Feeds tab off");
        await settle(() => !strip(), "no view switch in the collections toolbar");
        assert.isFalse(wv._wvBmLayoutHasStrip(), "the registry says no switch");
        await settle(oldLook, "Researchers right after Bookmarks, which follows New Collection: "
            + Array.from(bar().children).map(e => e.id || e.className).join(" > "));
    });

    it("v125, ticked by hand: the [Collections][Feeds] strip", async function () {
        Zotero.Prefs.set(FEEDS, true);
        assert.isTrue(U().prefHasUserValue(FEEDS), "a user value: true differs from v125's default");
        assert.isTrue(wv._wvPref("leftTabFeeds"), "the Feeds tab on");
        await settle(() => !!strip() && wv._wvBmLayoutHasStrip(), "the view switch in the collections toolbar");
        await settle(() => views().includes("feeds") && views().includes("collections"), "[Collections][Feeds]: " + views());
        assert.isFalse(!!strip().querySelector("#" + PP), "never the Researchers button in the switch");
    });

    it("a value ticked by hand in v125 survives a trip through the tabs layout, and clearing it brings the old look back", async function () {
        Zotero.Prefs.set(FEEDS, true);
        Zotero.Prefs.set(LAYOUT, "tabs");
        await settle(() => wv._wvBmLayout().id === "tabs", "the tabs layout shown");
        assert.isTrue(defOn(), "the tabs' default: on");
        assert.isTrue(U().prefHasUserValue(FEEDS), "the value set by hand is kept (a new default leaves it)");
        assert.isTrue(wv._wvPref("leftTabFeeds"), "on in the tabs");
        Zotero.Prefs.set(LAYOUT, "v125");
        await settle(() => wv._wvBmLayout().id === "v125", "back on v125");
        assert.isFalse(defOn(), "v125's default: off");
        assert.isTrue(U().prefHasUserValue(FEEDS), "still set by hand");
        assert.isTrue(wv._wvPref("leftTabFeeds"), "still on in v125");
        await settle(() => !!strip() && views().includes("feeds"), "the strip back in v125: " + views());
        Zotero.Prefs.clear(FEEDS);
        assert.isFalse(wv._wvPref("leftTabFeeds"), "cleared: v125's default, off");
        await settle(oldLook, "cleared: no switch, Researchers in its 1.2.5 place: "
            + Array.from(bar().children).map(e => e.id || e.className).join(" > "));
    });

    // Bookmarks layouts' own switch since the G5 Settings (MJT 2026-12-09): the Extras master until then.
    it("the default follows each switch: the tabs on, v125 off, the layouts switch off shows v125's", async function () {
        assert.isFalse(U().prefHasUserValue(FEEDS), "fixture: not set by hand");
        Zotero.Prefs.set(LAYOUT, "tabs");
        await settle(() => defOn(), "the tabs: the default on");
        assert.isTrue(wv._wvPref("leftTabFeeds"), "on in the tabs with the default");
        await wvT.withPref("weavero.bookmarksLayouts", false, async () => {
            await settle(() => wv._wvBmLayout().id === "v125", "layouts off: v125 shown");
            assert.isFalse(defOn(), "layouts off: v125's default, off");
        });
        await settle(() => defOn(), "layouts back on: the tabs' default, on");
        Zotero.Prefs.set(LAYOUT, "v125");
        await settle(() => !defOn(), "v125: the default off");
        await settle(oldLook, "v125 with the default: the old look");
    });

    it("Settings: the box shows the layout's default until ticked; a tick or an untick is stored as the choice", async function () {
        choiceNone();
        await layout("v125");
        const pw = Zotero.Utilities.Internal.openPreferences("general");
        try {
            const paneID = () => [...pw.Zotero_Preferences.panes.keys()].find((k) => /weavero@mjthoraval/.test(k));
            assert.ok(await wvT.waitFor(() => !!paneID(), 10000, 50), "Weavero's pane registered");
            await pw.Zotero_Preferences.navigateToPane(paneID());
            const box = await wvT.waitFor(() => pw.document.querySelector('checkbox[preference="extensions.zotero.' + FEEDS + '"]'), 15000, 50);
            assert.ok(box, "the Feeds box");
            // The pane's script binds after the fragment is in (prefs/index.ts bindPrefChoices).
            assert.ok(await wvT.waitFor(() => box.getAttribute("data-wv-choice-bound") === "true", 15000, 50), "the pane's script bound the box");
            assert.ok(await wvT.waitFor(() => box.checked === false, 5000, 50), "v125, no choice: unticked (checked " + box.checked + ")");
            await layout("tabs");
            assert.ok(await wvT.waitFor(() => box.checked === true, 5000, 50), "the tabs, no choice: ticked, the layout's default (checked " + box.checked + ")");
            assert.strictEqual(choice(), -1, "no choice stored while the box follows the layout");
            box.click();
            assert.ok(await wvT.waitFor(() => choice() === 0, 5000, 50), "unticked: the choice off (" + choice() + ", checked " + box.checked + ")");
            assert.isFalse(box.checked, "the box unticked");
            assert.isFalse(wv._wvPref("leftTabFeeds"), "the Feeds tab off");
            assert.isFalse(defOn(), "the default branch holds the choice");
            assert.isFalse(U().prefHasUserValue(FEEDS), "the pref's own user value cleared: the choice answers");
            await layout("v125");
            await layout("tabs");
            assert.ok(await wvT.waitFor(() => box.checked === false, 5000, 50), "the tabs again: still unticked, the choice (checked " + box.checked + ")");
            box.click();
            assert.ok(await wvT.waitFor(() => choice() === 1, 5000, 50), "ticked: the choice on (" + choice() + ", checked " + box.checked + ")");
            assert.isTrue(wv._wvPref("leftTabFeeds"), "the Feeds tab on");
            await layout("v125");
            assert.ok(await wvT.waitFor(() => box.checked === true, 5000, 50), "v125 after the tick: ticked, the choice over v125's default (checked " + box.checked + ")");
            assert.isTrue(wv._wvPref("leftTabFeeds"), "on in v125");
        }
        finally {
            try { pw.close(); } catch (e) {}
        }
    });

    it("ticked in v125, restarted in the tabs layout: back in v125 the Feeds tab is still on", async function () {
        choiceNone();
        await layout("v125");
        assert.isFalse(wv._wvPref("leftTabFeeds"), "fixture: v125's default, off");
        wv._wvPrefChoiceSet("leftTabFeeds", true);   // what Settings' box calls (the test above)
        assert.isTrue(wv._wvPref("leftTabFeeds"), "ticked: on");
        await settle(() => !!strip() && views().includes("feeds"), "the strip in v125: " + views());
        await layout("tabs");
        assert.isTrue(wv._wvPref("leftTabFeeds"), "on in the tabs");
        const r = restart();
        assert.deepEqual(r.saved, { [CHOICE]: 1 }, "what prefs.js keeps: the choice (the pref equals the tabs' default)");
        assert.deepEqual(r.moved, [], "nothing set by hand to move");
        assert.isTrue(wv._wvPref("leftTabFeeds"), "after the restart, in the tabs: on");
        await layout("v125");
        assert.isTrue(defOn(), "v125: the default branch holds the choice, not v125's default");
        assert.isTrue(wv._wvPref("leftTabFeeds"), "back in v125: still on");
        await settle(() => !!strip() && views().includes("feeds"), "the [Collections][Feeds] strip in v125: " + views());
    });

    it("unticked in the tabs layout, restarted in v125: back in the tabs the Feeds tab is still off", async function () {
        choiceNone();
        await layout("tabs");
        assert.isTrue(wv._wvPref("leftTabFeeds"), "fixture: the tabs' default, on");
        wv._wvPrefChoiceSet("leftTabFeeds", false);
        assert.isFalse(wv._wvPref("leftTabFeeds"), "unticked: off");
        await settle(() => !views().includes("feeds"), "no Feeds tab in the strip: " + views());
        await layout("v125");
        assert.isFalse(wv._wvPref("leftTabFeeds"), "off in v125");
        const r = restart();
        assert.deepEqual(r.saved, { [CHOICE]: 0 }, "what prefs.js keeps: the choice (the pref equals v125's default)");
        await layout("tabs");
        assert.isFalse(defOn(), "the tabs: the default branch holds the choice, not the tabs' default");
        assert.isFalse(wv._wvPref("leftTabFeeds"), "back in the tabs: still off");
        await settle(() => !views().includes("feeds"), "no Feeds tab in the strip: " + views());
    });

    it("a value set by hand before the choice existed becomes the choice at the next start, then is cleared", async function () {
        choiceNone();
        await layout("v125");
        Zotero.Prefs.set(FEEDS, true);   // as an earlier build left it: the pref itself, ticked in v125
        assert.isTrue(U().prefHasUserValue(FEEDS), "fixture: a user value (true differs from v125's default)");
        let r = restart();
        assert.deepEqual(r.saved, { [FEEDS]: true }, "what prefs.js keeps: the pref's own value");
        assert.deepEqual(r.moved, ["leftTabFeeds"], "the start moved it");
        assert.strictEqual(choice(), 1, "now the choice");
        assert.isFalse(U().prefHasUserValue(FEEDS), "and the pref's own value cleared");
        assert.isTrue(wv._wvPref("leftTabFeeds"), "on in v125");
        // The gap it closes: a restart in the tabs, where the old value equalled the default and was lost.
        await layout("tabs");
        r = restart();
        assert.deepEqual(r.moved, [], "a second start moves nothing");
        await layout("v125");
        assert.isTrue(wv._wvPref("leftTabFeeds"), "back in v125 after a restart in the tabs: still on");
        // And unticked by hand in the tabs (false differs from the tabs' default): the next start makes it the choice.
        await layout("tabs");
        Zotero.Prefs.set(FEEDS, false);
        r = restart();
        assert.deepEqual(r.moved, ["leftTabFeeds"], "the start moved it");
        assert.strictEqual(choice(), 0, "the choice off");
        assert.isFalse(wv._wvPref("leftTabFeeds"), "off in the tabs");
    });

    // The Settings checkbox, for every layout (MJT 2026-12-06, "Checkbox back in Settings": in v125 the bar has no
    // menu, so without it the Feeds tab could not be turned on there). Driven through the box's own binding (a click:
    // Zotero's preference binding writes the pref), never by setting the pref.
    // Merged with feedschoice (release-1.3.0-beta.4, 2026-12-06): the box and the bar's menu are two paths to ONE
    // choice (prefs-table.ts `choice`, _wvPrefChoiceSet): a tick or an untick from either is stored in
    // leftTabFeedsChoice and the pref's own user value is cleared, so these tests start from no choice (choiceNone)
    // and check the choice stored, where tablock.6 checked a user value of the pref.
    // FAILS on 1.3.0-tablock.4 (no checkbox in Settings: "the Feeds tab checkbox in Settings").
    const BOX = 'checkbox[preference="extensions.zotero.weavero.leftTabFeeds"]';
    /** Settings opened on Weavero's pane; its Feeds tab checkbox. */
    const openSettings = async () => {
        const pw = Zotero.Utilities.Internal.openPreferences("general");
        const paneID = () => [...pw.Zotero_Preferences.panes.keys()].find((k) => /weavero@mjthoraval/.test(k));
        assert.ok(await wvT.waitFor(() => { try { return !!paneID(); } catch (e) { return false; } }, 10000, 50), "Weavero's pane registered");
        await pw.Zotero_Preferences.navigateToPane(paneID());
        const box = await wvT.waitFor(() => pw.document.querySelector(BOX), 15000, 50);
        // The pane's script binds the box to the choice after the fragment is in (prefs/index.ts bindPrefChoices).
        if (box) assert.ok(await wvT.waitFor(() => box.getAttribute("data-wv-choice-bound") === "true", 15000, 50), "the pane's script bound the box");
        return { pw, box };
    };
    const menu = () => win.document.getElementById("wv-lt-menu");
    const feedsEntry = () => menu() && menu().querySelector(":scope > #wv-lt-mi-show-feeds");
    /** The bar's menu opened by a right-click of the Collections tab (left-tabs-order.spec.js's way). */
    const openMenu = async () => {
        const b = strip().querySelector(":scope > .wv-lt-tab-collections");
        assert.ok(b, "the Collections tab in the strip");
        const r = b.getBoundingClientRect();
        b.dispatchEvent(new win.MouseEvent("contextmenu", { bubbles: true, cancelable: true, button: 2,
            clientX: r.left + 4, clientY: r.top + 4, screenX: win.mozInnerScreenX + r.left + 4, screenY: win.mozInnerScreenY + r.top + 4 }));
        await settle(() => menu() && menu().state === "open" && feedsEntry(), "the bar's menu open, with its Feeds entry");
    };
    const closeMenu = async () => {
        const m = menu();
        if (m && m.state !== "closed") { m.hidePopup(); await settle(() => m.state === "closed", "the menu closes"); }
    };

    it("v125: the Settings checkbox (its own binding) turns the Feeds tab on, and off again", async function () {
        choiceNone();
        Zotero.Prefs.set(LAYOUT, "v125");
        await settle(() => wv._wvBmLayout().id === "v125" && !defOn(), "fixture: v125, its default off");
        await settle(oldLook, "fixture: v125's old look");
        const { pw, box } = await openSettings();
        try {
            assert.ok(box, "the Feeds tab checkbox in Settings");
            assert.notEqual(box.closest(".wv-block"), null, "in a search block of its own (prefs-html.md)");
            await settle(() => box.checked === false, "the box reads v125's default: off");
            box.click();
            await settle(() => wv._wvPref("leftTabFeeds") === true, "the click turned the pref on");
            await settle(() => choice() === 1 && !U().prefHasUserValue(FEEDS),
                "the tick stored as the choice, on (" + choice() + "), the pref's own user value cleared");
            await settle(() => !!strip() && views().includes("feeds") && views().includes("collections"),
                "[Collections][Feeds] in v125: " + views());
            box.click();
            await settle(() => wv._wvPref("leftTabFeeds") === false, "the second click turned it off");
            await settle(() => choice() === 0, "the untick stored as the choice, off (" + choice() + ")");
            await settle(oldLook, "off: no switch, Researchers in its 1.2.5 place: "
                + Array.from(bar().children).map(e => e.id || e.className).join(" > "));
        }
        finally {
            try { pw.close(); } catch (e) {}
            try { choiceNone(); } catch (e) {}
        }
    });

    it("Tabs: the bar's menu and the Settings checkbox follow each other (one pref)", async function () {
        choiceNone();
        Zotero.Prefs.set(LAYOUT, "tabs");
        await settle(() => wv._wvBmLayout().id === "tabs" && defOn(), "fixture: the tabs layout, its default on");
        await settle(() => !!strip() && views().includes("feeds"), "fixture: the Feeds tab shown: " + views());
        const { pw, box } = await openSettings();
        try {
            assert.ok(box, "the Feeds tab checkbox in Settings");
            await settle(() => box.checked === true, "the box reads the tabs' default: on");
            await openMenu();
            assert.isTrue(feedsEntry().hasAttribute("checked"), "the menu's Feeds entry checked");
            feedsEntry().doCommand();
            await settle(() => wv._wvPref("leftTabFeeds") === false, "the menu turned the pref off");
            await settle(() => choice() === 0 && !U().prefHasUserValue(FEEDS),
                "the menu stored the choice, off (" + choice() + "), as the box does");
            await settle(() => box.checked === false, "the Settings box follows the menu: off");
            await settle(() => !views().includes("feeds"), "no [Feeds] in the strip: " + views());
            await closeMenu();
            box.click();
            await settle(() => wv._wvPref("leftTabFeeds") === true, "the Settings box turned the pref on");
            await settle(() => choice() === 1, "the box stored the choice, on (" + choice() + ")");
            await settle(() => views().includes("feeds"), "[Feeds] back in the strip: " + views());
            await openMenu();
            assert.isTrue(feedsEntry().hasAttribute("checked"), "the menu follows the Settings box: checked");
            await closeMenu();
        }
        finally {
            try { await closeMenu(); } catch (e) {}
            try { pw.close(); } catch (e) {}
            try { choiceNone(); } catch (e) {}
        }
    });

    // The bug feedschoice fixed, through the bar's menu (the merge's resolution, release-1.3.0-beta.4,
    // 2026-12-06): an off made there in the tabs layout, then a restart while v125 is chosen, where off is
    // the default -- a plain write of the pref is not saved by Gecko then, and the tabs layout showed the
    // Feeds tab again. FAILS with tablock.6's menu entry (Zotero.Prefs.set of the pref): no choice stored,
    // and back in the tabs the Feeds tab is on.
    it("an off made in the bar's menu (tabs layout), restarted in v125: back in the tabs the Feeds tab is still off", async function () {
        choiceNone();
        await layout("tabs");
        assert.isTrue(wv._wvPref("leftTabFeeds"), "fixture: the tabs' default, on");
        await settle(() => !!strip() && views().includes("feeds"), "fixture: the Feeds tab shown: " + views());
        try {
            await openMenu();
            assert.isTrue(feedsEntry().hasAttribute("checked"), "the menu's Feeds entry checked");
            feedsEntry().doCommand();
            await settle(() => wv._wvPref("leftTabFeeds") === false, "the menu turned the Feeds tab off");
            await closeMenu();
        }
        finally {
            try { await closeMenu(); } catch (e) {}
        }
        await settle(() => !views().includes("feeds"), "no Feeds tab in the strip: " + views());
        await layout("v125");
        assert.isFalse(wv._wvPref("leftTabFeeds"), "off in v125");
        const r = restart();
        assert.deepEqual(r.saved, { [CHOICE]: 0 }, "what prefs.js keeps: the choice (the pref equals v125's default)");
        await layout("tabs");
        assert.isFalse(defOn(), "the tabs: the default branch holds the choice, not the tabs' default");
        assert.isFalse(wv._wvPref("leftTabFeeds"), "back in the tabs after the restart: still off");
        await settle(() => !views().includes("feeds"), "no Feeds tab in the strip after the restart: " + views());
        choiceNone();
    });
});
