/* global describe, it, before, after, assert, Zotero */

// Survey 2026-10-06, the one-line option gates:
// - Ctrl+T / Cmd+T swallowed the key before any check (master off, or the
//   plugin gone, left Ctrl+T dead and other plugins' bindings blocked);
// - `itemCountBreakdown` ran with its Sort and Filters master off;
// - Selection Target / Added By decorations stopped repainting whenever the
//   items-list LINK surface was off (they rode the link pass's early return);
// - a `Prefs.get("weavero.…", true)` read goes to the ROOT branch (the second
//   argument is the global flag, not a default), so the registered pref was
//   never read (`previewLinkZones` could not be turned off).

describe("Weavero — option gates", () => {
    let wv, win;
    const savedPrefs = {};
    const setPref = (k, v) => {
        if (!(k in savedPrefs)) savedPrefs[k] = Zotero.Prefs.get(k);
        Zotero.Prefs.set(k, v);
    };
    const restorePrefs = () => {
        for (const k of Object.keys(savedPrefs)) {
            try { if (savedPrefs[k] === undefined) Zotero.Prefs.clear(k); else Zotero.Prefs.set(k, savedPrefs[k]); } catch (_) {}
            delete savedPrefs[k];
        }
    };

    before(function () {
        wv = Zotero.Weavero && Zotero.Weavero.plugin;
        if (!wv) wvT.absent('!wv');
        win = Zotero.getMainWindow();
    });

    after(() => { restorePrefs(); });

    it("Ctrl+T is taken only with the Tabs and Windows master on; the handler is stamped and removable", () => {
        assert.isFunction(wv._wvWireMainNewTabShortcut);
        assert.isFunction(wv._wvUnwireMainNewTabShortcut);
        let picks = 0;
        const own = Object.prototype.hasOwnProperty.call(wv, "_wvMainNewTabPicker");
        const orig = wv._wvMainNewTabPicker;
        wv._wvMainNewTabPicker = () => { picks++; };
        try {
            wv._wvWireMainNewTabShortcut(win);
            assert.isOk(win._wvMainNewTabKeyH && win._wvMainNewTabKeyH._wvTag, "stamped handler stored on the window");
            const fire = () => {
                const ev = new win.KeyboardEvent("keydown", { key: "t", ctrlKey: !Zotero.isMac, metaKey: Zotero.isMac, bubbles: true, cancelable: true });
                win.dispatchEvent(ev);
                return ev.defaultPrevented;
            };
            // The tabs menu's switch since the G5 Settings (MJT 2026-12-09): the Tabs and Windows section until then.
            setPref("weavero.tabsMenu", false);
            assert.isFalse(fire(), "switch off: the key is not swallowed");
            assert.equal(picks, 0);
            setPref("weavero.tabsMenu", true);
            assert.isTrue(fire(), "switch on: the key is taken");
            assert.equal(picks, 1, "and the picker runs");
            wv._wvUnwireMainNewTabShortcut(win);
            assert.isNotOk(win._wvMainNewTabKeyH);
            assert.isFalse(fire(), "unwired: nothing listens");
            wv._wvWireMainNewTabShortcut(win);   // leave it wired for the session
        }
        finally {
            if (own) wv._wvMainNewTabPicker = orig; else delete wv._wvMainNewTabPicker;
        }
    });

    // Since the G5 Settings (MJT 2026-12-09): its own switch alone; the old Sort and Filters
    // section switch is no longer read.
    it("the item-count breakdown follows its own switch, not the old Sort and Filters one", () => {
        assert.isFunction(wv._wvCountBreakdownEnabled);
        setPref("weavero.itemCountBreakdown", true);
        setPref("weavero.enableFilters", false);
        assert.isTrue(wv._wvCountBreakdownEnabled(), "the old section switch is not read");
        setPref("weavero.itemCountBreakdown", false);
        assert.isFalse(wv._wvCountBreakdownEnabled(), "its switch off: off");
    });

    // netgate140 (MJT 2026-12-22 18:29, "Automatic, with a visible switch"): part of the Citing Papers section.
    it("OpenAlex is asked by itself only with its own switch, Citing Papers', References' and OpenAlex's own on", () => {
        const KEYS = ["citedByOnlineAuto", "referencesCitedBy", "enableReferences", "sources.openalex"];
        const all = (v) => { for (const k of KEYS) setPref("weavero." + k, v); };
        try {
            all(true);
            assert.isTrue(wv._wvCbOaAuto(), "all on");
            for (const k of KEYS) {
                setPref("weavero." + k, false);
                assert.isFalse(wv._wvCbOaAuto(), k + " off");
                setPref("weavero." + k, true);
            }
            assert.sameMembers([...wv._wvPrefGateKeys("citedByOnlineAuto")], ["referencesCitedBy", "enableReferences", "sources.openalex"]);
        }
        finally { restorePrefs(); }
    });

    it("row decorations are repainted even when the items-list link surface is off (source contract)", () => {
        const src = String(wv._markCellLinks);
        // `_stripItemsList(docArg)` since the per-window pass (step 4).
        const early = src.indexOf("_stripItemsList(");
        const firstReturn = src.indexOf("return;", early);
        assert.isAbove(early, -1);
        const dec = src.indexOf("_applySelectionTargetVisuals", early);
        assert.isAbove(dec, -1);
        assert.isBelow(dec, firstReturn, "the decoration pass runs before the early return");
    });

    // MJT 2026-10-13 (survey §3.5): ONE pref per content checkbox. The icon
    // mode read hidden copies (enableIconUrls / -Markdown / -AppLinks) that
    // Settings dual-wrote and "healed" on open -- a drifted copy decided the
    // icon mode until then.
    it("the icon mode reads the visible checkbox's pref, never a hidden copy", () => {
        setPref("weavero.enableLinksAndRelations", true);
        setPref("weavero.enableInlineUrls", false);
        setPref("weavero.enableIconUrls", true);           // a drifted copy
        assert.isFalse(wv._getEnableIconUrls(), "URLs off in Settings: off in icon mode too");
        setPref("weavero.enableCommentMarkdown", false);
        setPref("weavero.enableIconMarkdown", true);
        assert.isFalse(wv._getEnableIconMarkdown());
        setPref("weavero.enableAppLinks", true);
        setPref("weavero.enableIconAppLinks", false);
        assert.isTrue(wv._getEnableIconAppLinks(), "App links on: on in icon mode");
        setPref("weavero.enableInlineUrls", true);
        assert.isTrue(wv._getEnableIconUrls());
    });

    // MJT 2026-10-13 (survey §3.5): a Read Status selection kept filtering
    // after its option went off or Reading List went away -- the section is
    // hidden then, so it could not be cleared. Now DORMANT: kept, ignored.
    it("a Read Status selection is ignored while its option is off or Reading List is inactive", () => {
        const g = wv._emptyFilterGroup ? wv._emptyFilterGroup() : {};
        g.readStatus = ["Read"];
        const rlWas = Object.prototype.hasOwnProperty.call(wv, "_wvReadingListActive");
        const rlOrig = wv._wvReadingListActive;
        try {
            wv._wvReadingListActive = () => true;
            setPref("weavero.enableFilters", true);
            setPref("weavero.enableReadStatusFilter", true);
            assert.isTrue(wv._isGroupActive(g), "option on + plugin active: it filters");
            setPref("weavero.enableReadStatusFilter", false);
            assert.isFalse(wv._isGroupActive(g), "option off: dormant");
            setPref("weavero.enableReadStatusFilter", true);
            wv._wvReadingListActive = () => false;
            assert.isFalse(wv._isGroupActive(g), "Reading List inactive: dormant");
            assert.deepEqual(g.readStatus, ["Read"], "the selection itself is kept");
        }
        finally { if (rlWas) wv._wvReadingListActive = rlOrig; else delete wv._wvReadingListActive; }
    });

    it("no plugin method reads a weavero.* pref from the root branch (the second argument is the global flag)", () => {
        // Deliberately root-branch, read and written consistently: the
        // legacy by-position window titles and their migration flag.
        const allowed = new Set(["windowTitles", "windowTitlesMigrated"]);
        const offenders = [];
        const seen = new Set();
        let proto = Object.getPrototypeOf(wv);
        while (proto && proto !== Object.prototype) {
            for (const name of Object.getOwnPropertyNames(proto)) {
                if (seen.has(name)) continue;
                seen.add(name);
                let fn;
                try { const d = Object.getOwnPropertyDescriptor(proto, name); fn = d && d.value; } catch (_) { continue; }
                if (typeof fn !== "function") continue;
                const src = String(fn);
                const re = /Prefs\.get\("weavero\.([A-Za-z0-9_.]+)",\s*true\)/g;
                let m;
                while ((m = re.exec(src))) { if (!allowed.has(m[1])) offenders.push(name + ": " + m[1]); }
            }
            proto = Object.getPrototypeOf(proto);
        }
        assert.deepEqual(offenders, [], "root-branch reads of weavero.* prefs");
    });
});

// The second batch of option fixes (survey §3.5). Source contracts: each
// names the shape the fix must keep, and fails on the pre-fix code.
describe("Weavero — option contracts (source)", () => {
    let wv;

    before(function () {
        wv = Zotero.Weavero && Zotero.Weavero.plugin;
        if (!wv) wvT.absent('!wv');
    });

    it("a failed title-bar apply never rewrites the user's master pref", () => {
        assert.notInclude(wvT.src("_applyCompactTitleBar"), 'Prefs.set("weavero.compactTitleBar"');
    });

    it("the Plugins Manager chrome re-apply needs 'Plugins Manager extras' like a fresh open does", () => {
        assert.include(wvT.src("_wvPMReapplyChrome"), "_getEnablePluginsSearch");
    });

    it("'Open in' offers groups and 'New Group' only while tab groups are on", () => {
        const s = wvT.src("_appendOpenInToItemsMenu");
        assert.include(s, "groupsOn");
        assert.isAbove(s.indexOf("groupsOn"), -1);
        // The entry's label is its weavero.ftl id since localisation step 2
        // (93bb6ea7); the English "New Group" is no longer in the code.
        assert.isAbove(s.indexOf('"weavero-menu-new-group"'), -1, "the New Group entry is still built here");
        assert.isBelow(s.indexOf("groupsOn"), s.indexOf('"weavero-menu-new-group"'), "the gate is decided before the entry is built");
    });

    it("the reader undo wrap, history stamps and undo buttons are wired by the panels entry, not the outline takeover", () => {
        const entry = wvT.src("_wvProcessReaderPanels");
        assert.match(entry, wvT.code("_wvReaderWrapUndo(reader)"));
        assert.match(entry, wvT.code("_wvReaderEnsureUndoButtons(reader, idoc)"));
        assert.notMatch(wvT.src("_wvReaderEnsureOutlinePanel"), wvT.code("_wvReaderWrapUndo(reader)"));
    });

    // Settings greys the "Reader annotations pane" boxes under EXTRAS; since
    // prefs.4 that is also the master that switches the pane off (it was
    // Sort and Filters: boxes live while their feature was off, and the other
    // way round). MJT 2026-10-17.
    it("the annotations pane follows its Extras master and re-applies on it; sort teardown re-arms it", async () => {
        assert.include(wvT.src("_wvWireAnnListPrefWatch"), '"weavero.enableVisualExtras"');
        assert.include(wvT.src("_wvAnnSortTeardown"), "__wvAnnListSig = null");
        // Since the G5 Settings (MJT 2026-12-09): the pane's parts follow their own switches; the
        // old Extras section switch is no longer read.
        await wvT.withPref("weavero.enableVisualExtras", false, async () => {
            assert.isTrue(wv._wvAnnPaneEnabled(), "the old Extras switch is not read");
        });
        await wvT.withPref("weavero.enableFilters", false, async () => {
            assert.isTrue(wv._wvAnnPaneEnabled(), "Sort and Filters off: the pane is not its business");
        });
    });

    it("the Links and Relations master strips notes; the window-identity prefs have a live branch", () => {
        // The observer's branches live in the dispatch table since the
        // PREFS consolidation (src/modules/prefs-observers.ts, slice 2).
        const entries = wv._wvPrefObservers();
        const runsFor = (key) => entries.filter(e => e.keys && e.keys.includes("extensions.zotero.weavero." + key)).map(e => String(e.run));
        assert.isOk(runsFor("enableLinksAndRelations").some(s => s.includes("_stripNotes")), "the master's own entry strips notes");
        assert.isOk(runsFor("windowIcons").some(s => s.includes("_wvRefreshWindowIcons(off)")), "windowIcons has a live entry");
    });
});

// prefs.4 (MJT 2026-10-17, "Ok to fix as you suggest"): the master that
// greys a box in Settings is the master that switches its feature off.
// Each test FAILS on prefs.3. test/prefs-gates.spec.js holds Settings and the
// table together; these check the runtime behind the rows.
describe("Weavero — a box's section master switches its feature off", () => {
    let wv, win;
    before(function () {
        wv = Zotero.Weavero && Zotero.Weavero.plugin;
        if (!wv) wvT.absent("!wv");
        win = Zotero.getMainWindow();
    });

    // Until the G5 Settings (MJT 2026-12-09): Extras switched all of these off; each now follows
    // its feature's own switch, and the migration wrote those off where Extras was.
    it("each feature's own switch takes its options: outline options, undo arrows, heading highlight, columns", async () => {
        await wvT.withPref("weavero.outlineKey.pin", JSON.stringify({ code: "KeyP", label: "P", ctrl: false, alt: true, shift: true, meta: false }), async () => {
            assert.isTrue(wv._wvReaderUndoButtonsOn(), "on: the arrows");
            assert.notEqual(wv._wvOutlineKeyText("pin"), "", "on: the shortcut is live");
            await wvT.withPref("weavero.enableVisualExtras", false, async () => {
                assert.isTrue(wv._wvReaderUndoButtonsOn(), "the old Extras switch is not read");
                assert.notEqual(wv._wvOutlineKeyText("pin"), "", "nor for the shortcut");
            });
            await wvT.withPref("weavero.readerUndoButtons", false, async () => {
                assert.isFalse(wv._wvReaderUndoButtonsOn(), "Undo buttons off: no arrows");
            });
            await wvT.withPref("weavero.enableOutlineTextHighlight", false, async () => {
                assert.isFalse(wv._getEnableOutlineTextHighlight(), "no heading highlight");
            });
            await wvT.withPref("weavero.outlineOptions", false, async () => {
                assert.isFalse(wv._wvOutlinePagesShown(null), "no page numbers");
                assert.equal(wv._wvOutlineTextSizeOf(null), "zotero", "Zotero's own outline size");
                assert.equal(wv._wvOutlineKeyText("pin"), "", "the shortcut is inert");
            });
            await wvT.withPref("weavero.itemsTreeColumns", false, async () => {
                assert.isFalse(wv._getEnableTagsCountAuto(), "the Tags column's automatic-tag count goes with the columns");
            });
        });
    });

    it("collapse-to-quick-search is its own Sort and Filters option, not the items-tree filter pane's", async () => {
        const host = win.ZoteroPane.libraryView || win.ZoteroPane;   // Zotero 11: the library view on screen
        if (!win.document.getElementById("zotero-advanced-search-pane-deck")) wvT.absent("no in-window Advanced Search");
        await wvT.withPref("weavero.enableItemsTreeFilter", false, async () => {
            wv._setupItemsListFilter(win);
            assert.isOk(host._wvOrigToggleAdvancedSearchState, "the collapse wrapper stays with the pane off");
        });
        wv._setupItemsListFilter(win);
        assert.isOk(host._wvOrigToggleAdvancedSearchState);
    });

    it("the tabs menu keeps its Sessions / Tab Groups / other-windows sections with the per-library filter off", async () => {
        const panel = win.document.getElementById("zotero-tabs-menu-panel");
        if (!panel) wvT.absent("no tabs menu panel");
        await wvT.withPref("weavero.enableTabsLibraryFilter", false, async () => {
            wv._teardownTabsMenuLibrarySort(win);
            wv._setupTabsMenuLibrarySort(win);
            assert.isTrue(!!panel._wvLibrarySortInstalled, "the sections patch is installed");
        });
    });

    // App links' own switch since the G5 Settings (MJT 2026-12-09): Links and Relations until then.
    it("App links off switches off their skip-confirm (Firefox's prompt comes back)", async () => {
        const W = "network.protocol-handler.warn-external.mailto";
        await wvT.withPref("weavero.enableAppLinks", true, () =>
            wvT.withPref("weavero.enableMailtoScheme", true, () =>
                wvT.withPref("weavero.enableAppLinksSkipConfirm", true, async () => {
                    wv._applyAppLinkConfirmPref();
                    assert.isFalse(Services.prefs.getBoolPref(W, true), "all on: the prompt is skipped");
                    await wvT.withPref("weavero.enableAppLinks", false, async () => {
                        wv._applyAppLinkConfirmPref();
                        assert.isFalse(Services.prefs.prefHasUserValue(W), "App links off: Firefox's own prompt again");
                    });
                })));
        wv._applyAppLinkConfirmPref();
    });
});
