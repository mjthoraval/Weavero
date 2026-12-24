/* global describe, it, before, after, assert, Zotero, Services, PathUtils, IOUtils, wvT */

// The G5 Settings migration (MJT 2026-12-09, Q4 "Ok for a"; src/modules/settings-migrate.ts,
// src/lib/settings-g5.ts). The 1.3.x section switches are no longer read; each feature
// answers to its own switch, and a section that was off turned its features' switches
// off once. THE GUARD: for every getter that read a section, on a profile with that
// section off (false, and the text "false" Tabs and Windows also took), the getter
// answers after the migration what 1.3.x answered before it.
//
// BEFORE is not measured here: it is the recording of 1.3.x's own answers that
// test/prefs-getters.spec.js held until this branch (its EXPECTED, recorded on the
// pre-G5 code), the column for each section key set to false and to "false", copied
// below. AFTER: the same stub as that spec (Zotero.Prefs.get answers from a map), the
// map holding the section off plus what the migration's plan writes.

describe("Weavero — G5 Settings migration", () => {
    let wv, lib, realGet;
    // getter -> section -> [1.3.x answer with the section false, with the text "false"]
    const BEFORE = {
        "_getEnableItemsList": {"enableLinksAndRelations": ["false", "true"]},
        "_getEnableRightPane": {"enableLinksAndRelations": ["false", "true"]},
        "_getEnableAnnotationAddedBy": {"enableVisualExtras": ["false", "true"]},
        "_getEnableAddedByColors": {"enableVisualExtras": ["false", "true"]},
        "_getEnableNotes": {"enableLinksAndRelations": ["false", "true"]},
        "_getEnableNotesPane": {"enableLinksAndRelations": ["false", "true"]},
        "_getEnableNotesList": {"enableLinksAndRelations": ["false", "true"]},
        "_getEnableReaderSidebar": {"enableLinksAndRelations": ["false", "true"]},
        "_getEnableReaderView": {"enableLinksAndRelations": ["false", "true"]},
        "_getEnableReaderViewIcons": {"enableLinksAndRelations": ["false", "true"]},
        "_getEnableOutlineTextHighlight": {"enableVisualExtras": ["false", "true"]},
        "_getOutlinePageNumbers": {"enableVisualExtras": ["false", "true"]},
        "_getBookmarkPageNumbers": {"enableBookmarks": ["false", "true"]},
        "_getEnableCommentMarkdown": {"enableLinksAndRelations": ["false", "true"]},
        "_getEnableInlineUrls": {"enableLinksAndRelations": ["false", "true"]},
        "_getEnableIconUrls": {"enableLinksAndRelations": ["false", "true"]},
        "_getEnableIconMarkdown": {"enableLinksAndRelations": ["false", "true"]},
        "_getEnableIconAppLinks": {"enableLinksAndRelations": ["false", "false"]},
        "_getTabsAndWindowsMaster": {"enableTabsAndWindows": ["false", "false"]},
        "_getCompactTitleBar": {"enableTabsAndWindows": ["false", "false"]},
        "_wvMultiMainOn": {"enableTabsAndWindows": ["false", "false"]},
        "_getAdvSearchShortcutNewWindow": {"enableTabsAndWindows": ["false", "false"]},
        "_getCollectionsTreeAid(collectionsStickyParents)": {"enableVisualExtras": ["false", "true"]},
        "_getCollectionsTreeAid(collectionsPathTooltip)": {"enableVisualExtras": ["false", "true"]},
        "_getCollectionsTreeAid(collectionsIndentGuides)": {"enableVisualExtras": ["false", "true"]},
        "_getCollectionsPaneToggle": {"enableVisualExtras": ["false", "true"]},
        "_getReaderLayoutMenu": {"enableVisualExtras": ["false", "true"]},
        "_getTagSelectorHandle": {"enableVisualExtras": ["false", "true"]},
        "_getPaneDragNoCollapse": {"enableVisualExtras": ["false", "true"]},
        "_getCompactTitleBarMain": {"enableTabsAndWindows": ["false", "false"]},
        "_getCompactTitleBarReader": {"enableTabsAndWindows": ["false", "false"]},
        "_getCompactTitleBarNote": {"enableTabsAndWindows": ["false", "false"]},
        "_getCompactTitleBarPluginsManager": {"enableTabsAndWindows": ["false", "false"]},
        "_getEnableLinksAndRelations": {"enableLinksAndRelations": ["false", "true"]},
        "_getEnableVisualExtras": {"enableVisualExtras": ["false", "true"]},
        "_getEnableBookmarks": {"enableBookmarks": ["false", "true"]},
        "_getEnableLibraryBookmarks": {"enableBookmarks": ["false", "true"]},
        "_getEnableReaderBookmarks": {"enableBookmarks": ["false", "true"]},
        "_getAutoHideEmptyReaderBookmarks": {"enableBookmarks": ["false", "false"]},
        "_getAutoHideEmptyLibraryBookmarks": {"enableBookmarks": ["false", "false"]},
        "_getShowLibraryBookmarksInReader": {"enableBookmarks": ["false", "true"]},
        "_getEnableUriUtilities": {"enableLinksAndRelations": ["false", "true"]},
        "_getEnableCopyItemLink": {"enableLinksAndRelations": ["false", "true"]},
        "_getEnableCopyCollectionLink": {"enableLinksAndRelations": ["false", "true"]},
        "_getEnableRelations": {"enableLinksAndRelations": ["false", "true"], "enableRelations": ["false", "true"]},
        "_getEnableAddRelatedMenu": {"enableLinksAndRelations": ["false", "true"], "enableRelations": ["false", "true"]},
        "_getEnableChainBadge": {"enableLinksAndRelations": ["false", "true"], "enableRelations": ["false", "true"]},
        "_getEnableOpenRelatedSubmenu": {"enableLinksAndRelations": ["false", "true"], "enableRelations": ["false", "true"]},
        "_getEnableRelatedColumn": {"enableVisualExtras": ["false", "true"]},
        "_getEnableLibrariesHighlight": {"enableLinksAndRelations": ["false", "true"], "enableRelations": ["false", "true"]},
        "_getEnableBacklinks": {"enableLinksAndRelations": ["false", "true"], "enableRelations": ["false", "true"]},
        "_getEnableBacklinksColumn": {"enableVisualExtras": ["false", "true"]},
        "_getEnableLinks": {"enableLinksAndRelations": ["false", "true"], "enableRelations": ["false", "true"]},
        "_getEnableLinksColumn": {"enableVisualExtras": ["false", "true"]},
        "_getEnableOpenExternalViewer": {"enableVisualExtras": ["false", "true"]},
        "_getEnablePluginsSearch": {"enableVisualExtras": ["false", "true"]},
        "_getEnableFilters": {"enableFilters": ["false", "true"]},
        "_getEnableItemsTreeFilter": {"enableFilters": ["false", "true"]},
        "_getEnableAnnSort": {"enableFilters": ["false", "true"]},
        "_getEnableReadStatusFilter": {"enableFilters": ["false", "true"]},
        "_getEnableSelectionTarget": {"enableFilters": ["false", "true"]},
        "_getEnableTabsLibraryFilter": {"enableFilters": ["false", "true"]},
        "_getEnableTabsFileTypeFilter": {"enableFilters": ["false", "true"]},
        "_getEnableAnnotationsCountColumn": {"enableVisualExtras": ["false", "true"]},
        "_getSelectedTabRing": {"enableVisualExtras": ["false", "true"]},
        "_getEnableGroupLibraryGlyph": {"enableVisualExtras": ["false", "true"]},
        "_getEnableTagsCountAuto": {"enableVisualExtras": ["false", "true"]},
        "_tagsColumnWidth": {"enableVisualExtras": ["34", "48"]},
        "_getEnableTabGroups": {"enableTabsAndWindows": ["false", "false"]},
        "_getEnableWindowTitleGlyphs": {"enableTabsAndWindows": ["false", "false"]},
        "_getWindowTitleNameMode": {"enableTabsAndWindows": ["\"off\"", "\"off\""]},
        "_getEnableWindowIcons": {"enableTabsAndWindows": ["false", "false"]},
        "_getEnableSeparateTaskbarButtons": {"enableTabsAndWindows": ["false", "false"]},
    };
    const show = (v) => v === undefined ? "<unset>" : JSON.stringify(v);
    const call = (g) => {
        const m = /^(\w+)\((\w+)\)$/.exec(g);
        return m ? wv[m[1]](m[2]) : wv[g]();
    };
    const withPrefs = (map, fn) => {
        Zotero.Prefs.get = function (key, global) {
            const k = String(key);
            if (!global && k.startsWith("weavero.")) {
                return Object.prototype.hasOwnProperty.call(map, k) ? map[k] : undefined;
            }
            return realGet.apply(this, arguments);
        };
        try { return fn(); }
        catch (e) { return "<getter threw " + e + ">"; }
        finally { Zotero.Prefs.get = realGet; }
    };

    before(function () {
        wv = Zotero.Weavero && Zotero.Weavero.plugin;
        if (!wv) wvT.absent("!wv");
        lib = wvT.lib();
        for (const n of ["wvG5MigrationPlan", "WV_G5_SECTION_SWITCHES"]) if (!lib[n]) wvT.absent("lib." + n);
        for (const n of ["_wvSettingsG5Migrate", "_wvSettingsG5Pending", "_wvSettingsG5Done"]) if (typeof wv[n] !== "function") wvT.absent("plugin." + n);
        realGet = Zotero.Prefs.get;
    });
    after(function () { if (realGet) Zotero.Prefs.get = realGet; });

    // The six section getters themselves: no longer read (index.ts, "Always true"); every
    // feature getter below them answers to its own switch, which the migration wrote.
    const SECTION_GETTERS = ["_getTabsAndWindowsMaster", "_getEnableLinksAndRelations", "_getEnableVisualExtras",
        "_getEnableBookmarks", "_getEnableRelations", "_getEnableFilters"];

    it("the six section getters answer on: the sections are no longer read", function () {
        const map = { "weavero.enableTabsAndWindows": false, "weavero.enableLinksAndRelations": false,
            "weavero.enableVisualExtras": false, "weavero.enableBookmarks": false, "weavero.enableRelations": false,
            "weavero.enableFilters": false };
        for (const g of SECTION_GETTERS) assert.equal(withPrefs(map, () => show(call(g))), "true", g);
    });

    it("every getter that read a section answers after the migration what 1.3.x answered with that section off", function () {
        this.timeout(30000);
        const diffs = [];
        let n = 0;
        for (const [g, bySec] of Object.entries(BEFORE)) {
            if (SECTION_GETTERS.includes(g)) continue;
            for (const [sec, [vFalse, vText]] of Object.entries(bySec)) {
                for (const [stored, want] of [[false, vFalse], ["false", vText]]) {
                    const map = { ["weavero." + sec]: stored };
                    const plan = lib.wvG5MigrationPlan((k) => map["weavero." + k]);
                    for (const k of plan.off) map["weavero." + k] = false;
                    const got = withPrefs(map, () => show(call(g)));
                    n++;
                    if (got !== want) diffs.push(g + " with " + sec + "=" + JSON.stringify(stored) + ": 1.3.x " + want + ", now " + got);
                }
            }
        }
        assert.isAtLeast(n, 140, "the fixture covers the getters");
        // Every differing answer in the message: the reporter cuts a long array to "[ …(N) ]".
        assert.equal(diffs.length, 0, diffs.length + " of " + n + " answers differ:\n  " + diffs.join("\n  "));
    });

    // The same promise for what no getter in BEFORE covers (pre-merge review of g5cf-m,
    // 2026-12-11): the migrated map, the plan's `off` written false and its `reset` cleared.
    const migrated = (sections) => {
        const map = {};
        for (const [k, v] of Object.entries(sections)) map["weavero." + k] = v;
        const plan = lib.wvG5MigrationPlan((k) => map["weavero." + k]);
        for (const k of plan.off) map["weavero." + k] = false;
        for (const k of plan.reset) delete map["weavero." + k];
        return map;
    };

    it("Extras off: the annotations pane shows every annotation, as 1.3.x did (its type boxes and default filter inert)", function () {
        // 1.3.x: with Extras off the pane's filtering never ran (_wvAnnPaneEnabled false), so a
        // type box unticked or a saved default filter hid nothing. G5 runs it always.
        const map = migrated({ enableVisualExtras: false, annListShowInk: false, annListShowNote: false,
            annPaneDefault: JSON.stringify({ typesExcl: ["ink", "note"], colorsExcl: ["#ffd400"] }) });
        const got = withPrefs(map, () => ({
            ink: wv._getAnnListShow("ink"), note: wv._getAnnListShow("note"),
            def: Object.keys(wv._wvAnnPaneCanon(wv._wvAnnPaneDefaultState())),
            funnel: wv._wvAnnPaneFunnelShown(), handle: wv._wvAnnSelHandleOn(),
        }));
        assert.deepEqual(got, { ink: true, note: true, def: [], funnel: false, handle: false }, JSON.stringify(got));
        // Extras on: nothing cleared, the user's filter still applies.
        const on = migrated({ enableFilters: false, annListShowInk: false });
        assert.isFalse(withPrefs(on, () => wv._getAnnListShow("ink")), "another section off: the type box kept");
    });

    it("Sort and Filters off, Tabs and Windows on: the tabs menu, File's New Tab and the Ctrl+T picker stay; the menu's filters go", function () {
        // 1.3.x: the menu, File's New Tab / New Reader Window and Ctrl+T followed Tabs and Windows
        // alone (pane.ts master() and the Ctrl+T handler now read tabsMenu); only the menu's two
        // filters followed Sort and Filters.
        const map = migrated({ enableFilters: false });
        const got = withPrefs(map, () => ({ tabsMenu: wv._wvPref("tabsMenu"),
            lib: wv._getEnableTabsLibraryFilter(), ft: wv._getEnableTabsFileTypeFilter() }));
        assert.deepEqual(got, { tabsMenu: true, lib: false, ft: false }, JSON.stringify(got));
        const tw = migrated({ enableTabsAndWindows: false });
        assert.isFalse(withPrefs(tw, () => wv._wvPref("tabsMenu")), "Tabs and Windows off: the tabs menu's switch off");
    });

    // Review of 1.4.0, 2026-12-23: in 1.3.x the notes pane's links, the Notes list's and the Added By
    // colours each had a switch of their own under the section alone; 1.4.0's development builds read
    // them under "links in note editors" and "Added by" too, so they went from who had only those off.
    // The defaults are a dev build's and a beta's: the version decides them (_wvPrefDefault).
    const OWN = { enableNotes: "_getEnableNotes", enableNotesPane: "_getEnableNotesPane", enableNotesList: "_getEnableNotesList",
        enableAnnotationAddedBy: "_getEnableAnnotationAddedBy", enableAddedByColors: "_getEnableAddedByColors" };
    const OWN_SECTION = { enableNotes: "enableLinksAndRelations", enableNotesPane: "enableLinksAndRelations",
        enableNotesList: "enableLinksAndRelations", enableAnnotationAddedBy: "enableVisualExtras", enableAddedByColors: "enableVisualExtras" };
    for (const version of ["1.4.0-dev.287", "1.4.0-beta.1"]) {
        it("the notes and Added By switches answer after the update what 1.3.x answered, whichever were off (" + version + ")", function () {
            wvT.method("_wvPrefDefault");
            const diffs = [];
            const keys = Object.keys(OWN), secs = ["enableLinksAndRelations", "enableVisualExtras"];
            let n = 0;
            // Every combination of the five switches, with each section on and off.
            for (let m = 0; m < 1 << keys.length; m++) for (const secOff of [null, ...secs]) {
                const user = {};
                keys.forEach((k, i) => { if (m & (1 << i)) user["weavero." + k] = false; });
                if (secOff) user["weavero." + secOff] = false;
                const plan = lib.wvG5MigrationPlan((k) => user["weavero." + k]);
                const map = { ...user };
                for (const k of plan.off) map["weavero." + k] = false;
                for (const k of keys) if (!(("weavero." + k) in map)) map["weavero." + k] = wv._wvPrefDefault(k, version);
                for (const k of keys) {
                    // 1.3.11's row: { def: true, masters: [its section] }.
                    const want = user["weavero." + k] !== false && OWN_SECTION[k] !== secOff;
                    const got = withPrefs(map, () => wv[OWN[k]]());
                    n++;
                    if (got !== want) diffs.push(k + " with " + JSON.stringify(user) + ": 1.3.x " + want + ", now " + got);
                }
            }
            assert.equal(n, 32 * 3 * 5);
            assert.equal(diffs.length, 0, diffs.length + " of " + n + " answers differ:\n  " + diffs.slice(0, 12).join("\n  "));
        });
    }

    it("with every section on, the migration writes nothing and only sets its flag", function () {
        const map = {};
        const plan = lib.wvG5MigrationPlan((k) => map["weavero." + k]);
        assert.deepEqual(plan.off, []);
    });

    describe("on real prefs", () => {
        const B = "extensions.zotero.weavero.";
        // Every pref the migration can write (each section and each of its switches) is
        // saved once, before the first test, and put back after the last: a migration
        // with Extras off writes 32 switches false, and the inner Restore block's own
        // snapshot, taken after that, is false already -- the whole rest of the run went
        // on with Extras' features off (setg5k, 9 Dec: the tab tooltip and Tags-count specs).
        let KEYS = ["settingsG5Migrated", "settingsG5", "settingsG5Own", "settingsG5SectionsOff", "titleLinesCount"];
        let saved;
        const snap = () => {
            const o = {};
            for (const k of KEYS) {
                const t = Services.prefs.getPrefType(B + k);
                if (!Services.prefs.prefHasUserValue(B + k)) o[k] = undefined;
                else o[k] = t === Services.prefs.PREF_BOOL ? Services.prefs.getBoolPref(B + k)
                    : t === Services.prefs.PREF_INT ? Services.prefs.getIntPref(B + k) : Services.prefs.getStringPref(B + k);
            }
            return o;
        };
        // A Restore clears every setting the copy does not hold: the runner's own (updates.auto false, by
        // zotero-plugin.config.ts) went with it, and updates-beta.spec.js was red after this file (final318, 24 Dec).
        let allWas = new Map();
        const userValues = () => new Map(Services.prefs.getBranch(B).getChildList("").filter((k) => Services.prefs.prefHasUserValue(B + k)).map((k) => {
            const t = Services.prefs.getPrefType(B + k), type = t === Services.prefs.PREF_BOOL ? "Bool" : t === Services.prefs.PREF_INT ? "Int" : "String";
            return [k, [type, Services.prefs["get" + type + "Pref"](B + k)]];
        }));
        const put = (o) => {
            for (const k of KEYS) {
                try { Services.prefs.clearUserPref(B + k); } catch (e) {}
                const v = o[k];
                if (v === undefined) continue;
                if (typeof v === "boolean") Services.prefs.setBoolPref(B + k, v);
                else if (typeof v === "number") Services.prefs.setIntPref(B + k, v);
                else Services.prefs.setStringPref(B + k, v);
            }
        };
        const user = (k) => Services.prefs.prefHasUserValue(B + k);
        const sectionsOff = () => (user("settingsG5SectionsOff") ? Services.prefs.getStringPref(B + "settingsG5SectionsOff") : null);
        const files = [];
        before(function () {
            const sw = lib.WV_G5_SECTION_SWITCHES;
            KEYS = [...new Set(KEYS.concat(Object.keys(sw), ...Object.values(sw), ...Object.values(lib.WV_G5_SECTION_RESET)))];
            assert.isAbove(KEYS.length, 60, "every section and switch saved: " + KEYS.length);
            saved = snap();
            allWas = userValues();
        });
        after(async function () {
            put(saved);
            for (const [k, [type, v]] of allWas) if (userValues().get(k)?.[1] !== v) Services.prefs["set" + type + "Pref"](B + k, v);
            for (const f of files) { try { await IOUtils.remove(f); } catch (e) {} }
        });

        it("a section off: a saved copy first, then its switches off; values and the section kept", async function () {
            this.timeout(20000);
            put({ enableBookmarks: false, enableVisualExtras: false, titleLinesCount: 5, annListShowInk: false,
                annPaneDefault: JSON.stringify({ typesExcl: ["ink"] }) });
            assert.isTrue(wv._wvSettingsG5Pending(), "pending: two sections off");
            const KEY = B + "openalexApiKey", FAKE = "wvFAKEkey0000";
            let rep;
            try { Services.prefs.setStringPref(KEY, FAKE); rep = await wv._wvSettingsG5Migrate(); }
            finally { Services.prefs.setStringPref(KEY, ""); }
            if (rep.path) files.push(rep.path);
            assert.equal(rep.result, "done", JSON.stringify(rep));
            assert.deepEqual(rep.failed, []);
            assert.deepEqual(rep.reset, ["annListShowInk", "annPaneDefault"], "the pane's inert filter settings cleared");
            assert.isFalse(user("annListShowInk"), "the type box back to its default, shown");
            assert.isFalse(user("annPaneDefault"), "no saved default filter");
            assert.isTrue(await IOUtils.exists(rep.path), "the copy is on disk: " + rep.path);
            const copy = JSON.parse(await IOUtils.readUTF8(rep.path));
            assert.include(JSON.stringify(copy), "\"enableBookmarks\":false", "the copy holds the section as it was");
            assert.notInclude(JSON.stringify(copy), FAKE, "and not the user's own service key");
            assert.isFalse(Services.prefs.getBoolPref(B + "enableLibraryBookmarks"), "Bookmarks' features off");
            assert.isFalse(Services.prefs.getBoolPref(B + "enableReaderBookmarks"));
            assert.isFalse(Services.prefs.getBoolPref(B + "outlineOptions"), "Extras' features off, the new switches too");
            assert.equal(Services.prefs.getIntPref(B + "titleLinesCount"), 5, "a value is never written");
            assert.isFalse(Services.prefs.getBoolPref(B + "enableBookmarks"), "the old section pref stays in place");
            assert.isTrue(wv._wvSettingsG5Done(), "the flag");
            assert.equal(sectionsOff(), "enableBookmarks,enableVisualExtras", "the sections found off, recorded");
            assert.isFalse(wv._wvSettingsG5Pending(), "and once only");
            assert.equal((await wv._wvSettingsG5Migrate()).result, "already");
        });

        // The text "false" (a Tabs and Windows row written by hand or by another tool) is covered by
        // the first test through the stub: Gecko refuses a user value of another type than the
        // registered default, so a spec cannot store it on the real branch.
        it("a copy that fails: nothing written, the flag unset, the next start tries again", async function () {
            this.timeout(20000);
            put({ enableBookmarks: false });
            const own = Object.prototype.hasOwnProperty.call(wv, "_wvPrSave");
            wv._wvPrSave = async () => false;
            let rep;
            try { rep = await wv._wvSettingsG5Migrate(); }
            finally { if (!own) delete wv._wvPrSave; }
            assert.equal(rep.result, "write");
            assert.isFalse(user("enableLibraryBookmarks"), "nothing written");
            assert.isFalse(user("settingsG5Migrated"), "no flag");
            assert.isNull(sectionsOff(), "no record");
            assert.isTrue(wv._wvSettingsG5Pending(), "pending again");
        });

        // Review of 1.4.0, 2026-12-18: at startup the copy waits behind a backup's restore, and one that
        // fails puts the user's settings back meanwhile. The plan made before was written over them.
        it("the settings put back while the copy was written: the migration follows them, not its first plan", async function () {
            this.timeout(20000);
            const during = async (fn) => {
                const own = Object.prototype.hasOwnProperty.call(wv, "_wvPrSave");
                const orig = wv._wvPrSave;
                let first = true;
                wv._wvPrSave = async function (...a) {
                    const ok = await orig.apply(this, a);
                    if (first) { first = false; fn(); }
                    return ok;
                };
                let rep;
                try { rep = await wv._wvSettingsG5Migrate(); }
                finally { if (own) wv._wvPrSave = orig; else delete wv._wvPrSave; }
                if (rep.path) files.push(rep.path);
                return rep;
            };
            put({ enableBookmarks: false });
            let rep = await during(() => put({ settingsG5Migrated: true, settingsG5: true }));
            assert.equal(rep.result, "already", "settings already migrated came back: " + JSON.stringify(rep));
            assert.isFalse(user("enableLibraryBookmarks"), "nothing written over them");
            put({ enableBookmarks: false });
            rep = await during(() => put({}));
            assert.equal(rep.result, "none", "no section off any more: " + JSON.stringify(rep));
            assert.isFalse(user("enableLibraryBookmarks"), "nothing written");
            assert.isTrue(wv._wvSettingsG5Done(), "the flag");
            put({ enableBookmarks: false });
            rep = await during(() => put({ enableVisualExtras: false }));
            assert.equal(rep.result, "done", JSON.stringify(rep));
            assert.isFalse(user("enableLibraryBookmarks"), "Bookmarks is on again: its features stay");
            assert.isFalse(Services.prefs.getBoolPref(B + "outlineOptions"), "Extras is off now: its features go");
            assert.equal(sectionsOff(), "enableVisualExtras", "the record follows the plan that ran");
            const copy = JSON.parse(await IOUtils.readUTF8(rep.path));
            assert.include(JSON.stringify(copy), "\"enableVisualExtras\":false", "the copy holds the settings migrated");
        });

        it("no section off: no copy, no await, the flag alone", function () {
            put({});
            assert.isFalse(wv._wvSettingsG5Pending());
            assert.isTrue(wv._wvSettingsG5Done(), "the flag set by the check itself");
            assert.isTrue(Services.prefs.getBoolPref(B + "settingsG5"), "and the mark");
            assert.equal(sectionsOff(), "", "recorded: none was off");
            put({ settingsG5Migrated: true });
            assert.isFalse(wv._wvSettingsG5Pending());
            assert.isNull(sectionsOff(), "migrated before the record existed: not known, never written as none");
        });

        describe("the switches that followed another one in 1.4.0's development builds", () => {
            const KIDS = ["enableNotesList", "enableNotesPane", "enableAddedByColors"];
            const G5 = { settingsG5Migrated: true, settingsG5: true };
            const PARENTS_OFF = { enableNotes: false, enableAnnotationAddedBy: false };
            const set = (k, v) => Services.prefs.setBoolPref(B + k, v);
            const kids = () => KIDS.map((k) => (user(k) ? Services.prefs.getBoolPref(B + k) : null));
            const answers = () => [wv._getEnableNotesList(), wv._getEnableNotesPane(), wv._getEnableAddedByColors()];

            it("from 1.3.x: they stay on, the switches that were off stay off, nothing is written", function () {
                put(PARENTS_OFF);
                assert.isFalse(wv._wvSettingsG5Pending(), "no section off");
                assert.deepEqual(kids(), [null, null, null], "not written");
                assert.deepEqual(answers(), [true, true, true]);
                assert.isFalse(wv._getEnableNotes());
                assert.isFalse(wv._getEnableAnnotationAddedBy());
                assert.isFalse(wv._wvSettingsG5Pending(), "the next start");
                assert.deepEqual(answers(), [true, true, true], "the same");
            });

            it("from such a development build: what was not shown stays off, once; one turned on since stays on", function () {
                put({ ...G5, ...PARENTS_OFF });
                assert.isFalse(wv._wvSettingsG5Pending());
                assert.deepEqual(kids(), [false, false, false], "off with the switch they followed");
                set("enableNotesPane", true);
                assert.isFalse(wv._wvSettingsG5Pending(), "the next start");
                assert.deepEqual(answers(), [false, true, false], "the user's choice stays");
                put({ ...G5, enableNotesList: false });
                assert.isFalse(wv._wvSettingsG5Pending());
                assert.deepEqual(kids(), [false, null, null], "nothing to settle: nothing written");
            });

            it("a restored copy of such a build is settled the same; one made since is put back as it is", async function () {
                this.timeout(30000);
                const restore = async (copy) => {
                    put({ ...G5, settingsG5Own: true });
                    const rr = await wv._wvPrRestoreRun(copy, "a copy");
                    if (rr.path) files.push(rr.path);
                    assert.isTrue(rr.ok, JSON.stringify(rr));
                };
                await restore({ settingsG5: true, ...PARENTS_OFF });
                assert.isFalse(wv._getEnableNotes(), "fixture: the copy's settings are in place");
                assert.deepEqual(answers(), [false, false, false], "a development build's copy");
                await restore({ settingsG5: true, settingsG5Own: true, ...PARENTS_OFF });
                assert.isFalse(wv._getEnableNotes(), "fixture: the copy's settings are in place");
                assert.deepEqual(answers(), [true, true, true], "a copy made since");
                await restore({ ...PARENTS_OFF });
                assert.deepEqual(answers(), [true, true, true], "a copy of 1.3.x");
            });

            it("a restore that failed: the mark goes back with the user's settings", function () {
                put({ ...G5, settingsG5Own: true, ...PARENTS_OFF });
                const was = wv._wvSettingsG5Done();
                wv._wvSettingsG5Rearm({ settingsG5: true });
                assert.isFalse(Services.prefs.getBoolPref(B + "settingsG5Own"), "fixture: to be settled");
                wv._wvSettingsG5PutBack(was);
                assert.isTrue(Services.prefs.getBoolPref(B + "settingsG5Own"));
                assert.deepEqual(answers(), [true, true, true], "nothing written over the user's settings");
            });
        });

        // Master 2026-12-09 18:38: "Reset All Settings, Restore and the backups' import rerun
        // the migration". A restore keeps the flag (it describes the profile), so the copy's own
        // mark decides: settings from before G5 are migrated again, settings in the G5 shape never.
        describe("a Restore of settings from before G5", () => {
            let extras, saved2;
            const isOff = (k) => {
                // The value in effect: a switch that is off by default in this version (a beta's
                // `betaOff` ones, prefs-table.ts) is off with no value of the user's.
                const t = Services.prefs.getPrefType(B + k);
                if (t === Services.prefs.PREF_INVALID) return false;
                return t === Services.prefs.PREF_STRING ? Services.prefs.getStringPref(B + k) === "false" : Services.prefs.getBoolPref(B + k) === false;
            };
            const readCopy = async (path) => {
                const p = lib.wvPrParse(JSON.parse(await IOUtils.readUTF8(path)));
                assert.isTrue(p.ok, "the copy parses: " + path);
                return p.prefs;
            };
            before(function () {
                extras = lib.WV_G5_SECTION_SWITCHES.enableVisualExtras;
                saved2 = {};
                for (const k of extras) saved2[k] = user(k) ? Services.prefs.getBoolPref(B + k) : undefined;
            });
            after(function () {
                for (const k of extras) {
                    try { Services.prefs.clearUserPref(B + k); } catch (e) {}
                    if (saved2[k] !== undefined) Services.prefs.setBoolPref(B + k, saved2[k]);
                }
            });

            it("the before-g5 copy restored: Extras' 32 switches are off again", async function () {
                this.timeout(30000);
                for (const k of extras) { try { Services.prefs.clearUserPref(B + k); } catch (e) {} }
                put({ enableVisualExtras: false });
                const rep = await wv._wvSettingsG5Migrate();
                if (rep.path) files.push(rep.path);
                assert.equal(rep.result, "done", JSON.stringify(rep));
                assert.equal(extras.length, 32, "Extras gated 32 switches");
                assert.deepEqual(extras.filter(k => !isOff(k)), [], "migrated: all 32 off");
                const copy = await readCopy(rep.path);
                assert.isTrue(lib.wvG5SavedIsPreG5(copy), "the before-g5 copy carries no G5 mark");
                // The user changes things, then restores the copy: the restore clears the 32
                // switches (the copy has none of them) and puts the old section back.
                for (const k of extras.slice(0, 5)) Services.prefs.setBoolPref(B + k, true);
                const rr = await wv._wvPrRestoreRun(copy, "the before-g5 copy");
                if (rr.path) files.push(rr.path);
                assert.isTrue(rr.ok, JSON.stringify(rr));
                assert.isFalse(Services.prefs.getBoolPref(B + "enableVisualExtras"), "the old section is back, off");
                assert.deepEqual(extras.filter(k => !isOff(k)), [], "the migration ran again: all 32 off");
                assert.isTrue(wv._wvSettingsG5Done(), "the flag");
                assert.isTrue(Services.prefs.getBoolPref(B + "settingsG5"), "the mark");
            });

            it("a copy in the G5 shape is not migrated again: a switch turned back on stays on", async function () {
                this.timeout(30000);
                // From the state the test above left: migrated, the old section still off.
                assert.isTrue(Services.prefs.getBoolPref(B + "settingsG5"), "migrated (previous test)");
                Services.prefs.setBoolPref(B + extras[0], true);
                const path = await wv._wvPrFreePath("restore", new Date());
                files.push(path);
                assert.isTrue(await wv._wvPrSave(path, lib.wvPrUserPrefs(), "before-restore", []), "a copy saved");
                const copy = await readCopy(path);
                assert.isFalse(lib.wvG5SavedIsPreG5(copy), "the copy carries the mark");
                Services.prefs.setBoolPref(B + extras[0], false);
                const rr = await wv._wvPrRestoreRun(copy, "a G5 copy");
                if (rr.path) files.push(rr.path);
                assert.isTrue(rr.ok, JSON.stringify(rr));
                assert.isTrue(Services.prefs.getBoolPref(B + extras[0]), extras[0] + " stays on, as in the copy");
                assert.deepEqual(extras.slice(1).filter(k => !isOff(k)), [], "the others stay off");
            });
        });
    });
});
