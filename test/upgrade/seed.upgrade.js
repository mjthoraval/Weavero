/* global Zotero, Services, IOUtils, PathUtils */
// Update-path test, DATA CREATION (test/upgrade/run.mjs; the driver loads this
// file into the PREVIOUS release's Zotero session). Creates representative
// data in every store Weavero keeps, through Weavero's own methods -- the ones
// its menus and panels call -- so each file is written by that release's own
// code. A store whose methods the release lacks (People, Feeds and saved-search
// folders arrived in 1.3.0, backups too) is skipped and named.
//
// Returns `seeded`: per store, the ids and values check.upgrade.js looks for
// after the update. Every record carries "WVU" in its name so a reader of the
// files can tell the test's data apart.
//
// Inventory of the stores and where src/ writes them: test/upgrade/README.md.

var wvUpgradeSeed = async function (ctx) {
    const p = ctx.plugin();
    const seeded = {};
    const has = (m) => typeof p[m] === "function";
    // Not `instanceof Error`: Weavero's errors come from another global.
    const stackOf = (e) => {
        const s = e && typeof e === "object" ? /** @type {{ stack?: unknown }} */ (e).stack : null;
        return typeof s === "string" ? s : "";
    };
    const step = async (store, needs, fn) => {
        const missing = needs.filter((m) => !has(m));
        if (missing.length) { ctx.note("seed " + store + ": skipped, this release has no " + missing.join(", ")); return; }
        try {
            seeded[store] = await fn();
            ctx.check("seed " + store, true, seeded[store]);
        }
        catch (e) { ctx.check("seed " + store, false, String(e) + " " + stackOf(e)); }
    };

    // ---- library fixtures: a collection, a paper with two PDFs, annotations, a note
    const minimalPDF = () => {
        const objs = [
            "1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
            "2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n",
            "3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 200 200] >>\nendobj\n",
        ];
        let body = "%PDF-1.4\n";
        const offsets = [];
        for (const o of objs) { offsets.push(body.length); body += o; }
        const xrefPos = body.length;
        let xref = "xref\n0 4\n0000000000 65535 f \n";
        for (const off of offsets) xref += String(off).padStart(10, "0") + " 00000 n \n";
        return body + xref + "trailer\n<< /Size 4 /Root 1 0 R >>\nstartxref\n" + xrefPos + "\n%%EOF\n";
    };
    const lib = Zotero.Libraries.userLibraryID;
    const coll = new Zotero.Collection({ libraryID: lib, name: "WVU collection" });
    await coll.saveTx();
    const paper = new Zotero.Item("journalArticle");
    paper.libraryID = lib;
    paper.setField("title", "WVU paper");
    paper.setCreators([{ firstName: "Wvu", lastName: "Upgradetest", creatorType: "author" }]);
    paper.setField("DOI", "10.1000/wvu.1");
    paper.addToCollection(coll.id);
    await paper.saveTx();
    const pdf = async (name) => {
        const path = PathUtils.join(PathUtils.tempDir, name + "-" + Date.now() + ".pdf");
        await IOUtils.writeUTF8(path, minimalPDF());
        const att = await Zotero.Attachments.importFromFile({ file: Zotero.File.pathToFile(path), parentItemID: paper.id });
        await IOUtils.remove(path, { ignoreAbsent: true });
        return att;
    };
    const att = await pdf("wvu-main");
    const att2 = await pdf("wvu-second");
    const ann = async (text, y) => {
        const a = new Zotero.Item("annotation");
        a.libraryID = lib;
        a.parentID = att.id;
        a.annotationType = "highlight";
        a.annotationText = text;
        a.annotationComment = "";
        a.annotationColor = "#ffd400";
        a.annotationPageLabel = "1";
        a.annotationSortIndex = "00000|" + String(200 - y).padStart(6, "0") + "|00000";
        a.annotationPosition = JSON.stringify({ pageIndex: 0, rects: [[20, y, 120, y + 10]] });
        await a.saveTx();
        return a;
    };
    const a1 = await ann("WVU first highlight", 150);
    const a2 = await ann("WVU second highlight", 100);
    const note = new Zotero.Item("note");
    note.libraryID = lib;
    note.parentID = paper.id;
    note.setNote("<h1>WVU heading</h1><p>WVU body</p><h1>WVU second heading</h1><p>more</p>");
    await note.saveTx();
    seeded.fixtures = { lib, coll: coll.key, paper: paper.key, att: att.key, att2: att2.key, ann: [a1.key, a2.key], note: note.key };
    const K = (k) => lib + ":" + k;

    // ---- bookmarks.json: library bookmarks (Bookmarks menu / pane) ---------
    await step("bookmarks", ["_bmInit", "_bmAddFolder", "_bmBookmarkLibrary", "_bmBookmarkCollection", "_bmAddItemSync", "_bmPersist", "_bmFlatten", "_bmRenameBookmark", "_bmSetComment"], async () => {
        await p._bmInit();
        const ids = () => new Set(p._bmFlatten().map((n) => n.id));
        const added = (before) => p._bmFlatten().map((n) => n.id).filter((id) => !before.has(id));
        const folder = await p._bmAddFolder("WVU folder");
        const sub = await p._bmAddFolder("WVU subfolder", folder);
        let b = ids();
        await p._bmBookmarkLibrary(lib);
        const libBm = added(b)[0];
        b = ids();
        await p._bmBookmarkCollection(coll);
        const collBm = added(b)[0];
        b = ids();
        p._bmAddItemSync(paper);
        await p._bmPersist();
        const itemBm = added(b)[0];
        await p._bmRenameBookmark(itemBm, "WVU renamed paper");
        await p._bmSetComment(itemBm, "WVU bookmark comment");
        return { file: "bookmarks.json", ids: [folder, sub, libBm, collBm, itemBm], renamed: { id: itemBm, label: "WVU renamed paper", comment: "WVU bookmark comment" } };
    });

    // ---- bookmarks.json: reader bookmarks (the reader's Bookmarks tab) -----
    await step("readerBookmarks", ["_bmReaderAdd", "_bmReaderAddFolder", "_bmReaderList"], async () => {
        const rf = await p._bmReaderAddFolder(lib, att.key, "local", "WVU reader folder");
        const e = await p._bmReaderAdd(lib, att.key, { type: "position", viewType: "pdf", position: { pageIndex: 0, rects: [[20, 150, 120, 160]] }, label: "WVU position bookmark" });
        return { file: "bookmarks.json", key: K(att.key), ids: [rf, e.id] };
    });

    // ---- outlines.json: a curated outline + per-document settings ----------
    await step("outlines", ["_wvOutlineEnsureCurated", "_wvOutlineSetFileSettings", "_wvOutlineDoc"], async () => {
        await p._wvOutlineEnsureCurated(lib, att.key, "pdf", [
            { title: "WVU Introduction", position: { pageIndex: 0 }, items: [{ title: "WVU Background", position: { pageIndex: 0 } }] },
            { title: "WVU Results", position: { pageIndex: 0 } },
        ]);
        await p._wvOutlineSetFileSettings(lib, att.key, { pageNumbers: false, textSize: "small" });
        const d = p._wvOutlineDoc(lib, att.key);
        return { file: "outlines.json", key: K(att.key), titles: d.entries.map((x) => x.title), ids: d.entries.map((x) => x.id), settings: { pageNumbers: false, textSize: "small" } };
    });

    // ---- ann-order.json: the manual annotation order of a document ---------
    await step("annOrder", ["_wvAnnOrderWrite", "_wvAnnOrderEntry"], async () => {
        // The order the user dragged: second highlight first.
        await p._wvAnnOrderWrite(lib, att.key, { mode: "manual", dir: "asc", keys: [a2.key, a1.key] });
        return { file: "ann-order.json", key: K(att.key), mode: "manual", keys: [a2.key, a1.key] };
    });

    // ---- note-view.json: the folds of a note -------------------------------
    await step("noteView", ["_wvNvLoad", "_wvNvSave"], async () => {
        const nv = await p._wvNvLoad();
        nv.folds[K(note.key)] = [{ t: "WVU heading", l: 1, n: 0 }];
        p._wvNvSave();
        // The debounced writer (note-nav.ts, 400 ms) has put the fold on disk.
        await ctx.waitFor(async () => {
            const d = await ctx.readJSON(PathUtils.join(ctx.storeDir(), "note-view.json"), null);
            return !!(d && d.folds && d.folds[K(note.key)]);
        }, 15000, "note-view.json holding the fold");
        return { file: "note-view.json", key: K(note.key), folds: nv.folds[K(note.key)] };
    });

    // ---- the window's hidden collections (Collections pane: Hide) -----------
    // Kept per window: windows.json (anchorHidden) on Zotero 9/10, the window's
    // own state on Zotero 11 (window-state.ts), the saved window's
    // wvMainState below. Read back through _wvHidState, wherever it is kept.
    await step("hiddenCollections", ["_wvHidHide", "_wvHidState"], async () => {
        const win = Zotero.getMainWindow();
        const hc = new Zotero.Collection({ libraryID: lib, name: "WVU hidden collection" });
        await hc.saveTx();
        await p._wvHidHide([hc], win);
        const key = "C" + hc.key;
        const st = p._wvHidState(win);
        if (!st || !st.hidden || !(st.hidden[String(lib)] || []).includes(key)) throw new Error("not hidden after _wvHidHide: " + JSON.stringify(st));
        return { lib, key, coll: hc.key };
    });

    // ---- tab-sessions.json: a named session ---------------------------------
    await step("tabSessions", ["_wvTabSessionSaveAs", "_wvTabSessionSetActiveId", "_wvTabSessionList"], async () => {
        const s = await p._wvTabSessionSaveAs("WVU session");
        // Not the tracked session: its windows would follow the workspace.
        await p._wvTabSessionSetActiveId(null);
        return { file: "tab-sessions.json", id: s.id, name: "WVU session" };
    });

    // ---- saved-windows.json: a saved (parked) window ------------------------
    await step("savedWindows", ["_wvSavedWindowsInit", "_wvSavedWindowsPersist", "_wvSavedWindowsList"], async () => {
        await p._wvSavedWindowsInit();
        const win = Zotero.getMainWindow();
        // The record _wvSaveAndCloseWindow writes (tabs.ts), without closing
        // the only main window (it refuses to): the window's tabs, geometry
        // and its Weavero layout (wvMainState: hidden collections, columns,
        // pane sizes, funnel...), captured the way it captures them.
        let wvMainState;
        if (typeof p._wvTabSessionCaptureMainState === "function") {
            const ms = p._wvTabSessionCaptureMainState(win);
            if (ms && Object.keys(ms).length) wvMainState = ms;
        }
        const entry = {
            id: "swin-wvu-" + Date.now().toString(36),
            name: "WVU saved window", kind: "main",
            tabs: (win.Zotero_Tabs && win.Zotero_Tabs.getState()) || [], count: 1,
            geom: typeof p._wvWindowGeom === "function" ? p._wvWindowGeom(win) : null,
            glyph: null, wvMainState, sessionId: null, savedAt: Date.now(),
        };
        p._wvSavedWinDoc.windows.push(entry);
        await p._wvSavedWindowsPersist();
        return { file: "saved-windows.json", id: entry.id, name: entry.name, wvMainState: wvMainState ? JSON.parse(JSON.stringify(wvMainState)) : null };
    });

    // ---- weavero.tabGroups pref + tab-groups.json: a saved tab group --------
    // A group of the second PDF's tab, then the tab menu's Save and Close
    // Group (tab-groups.ts _wvTabGroupSaveAndClose): parked, members kept, its
    // tab closed.
    await step("tabGroups", ["_tabGroupCreate", "_tabGroupsGet", "_wvTabGroupAddTab", "_wvTabGroupSaveAndClose"], async () => {
        const win = Zotero.getMainWindow();
        const tabOf = () => win.Zotero_Tabs._tabs.find((t) => t.data && t.data.itemID === att2.id);
        await Zotero.Reader.open(att2.id, null, { allowDuplicate: false });
        const tab = await ctx.waitFor(tabOf, 30000, "the second PDF's tab");
        // Its reader loaded before the tab closes: closed at once it never gets a window, and Zotero's wait for one
        // (reader.js _waitForReader, 1000 turns of 10 ms) gives up later. Weavero's, when it had begun (every 2 s
        // it takes up new readers), then says so in the log, after the update on a slow run (2026-12-25).
        const reader = /** @type {any} */ (Zotero.Reader.getByTabID(tab.id));
        await ctx.waitFor(() => !!(reader && reader._iframeWindow), 30000, "the second PDF's reader");
        await reader._initPromise;
        const g = p._tabGroupCreate("WVU group", "green", { libraryID: lib, itemKey: att2.key });
        p._wvTabGroupAddTab(win, tab.id, g.id);
        p._wvTabGroupSaveAndClose(win, g.id);
        await ctx.waitFor(() => !tabOf(), 15000, "the group's tab closed");
        const mine = p._tabGroupsGet().find((x) => x.id === g.id);
        const members = ((mine && mine.members) || []).map((m) => ({ libraryID: m.libraryID, itemKey: m.itemKey }));
        if (!mine || !mine.saved || !members.some((m) => m.itemKey === att2.key)) throw new Error("Save and Close Group left no saved group with its member: " + JSON.stringify(mine || null));
        return { file: "tab-groups.json", pref: "tabGroups", id: g.id, name: "WVU group", color: "green", members };
    });

    // ---- a pinned reader tab (the tab menu's Pin Tab) ------------------------
    // An OPEN tab, pinned through Weavero: Weavero keeps the pin in its
    // weavero.pinnedTabs pref, or hands it to Zotero's own pinned tabs where
    // Zotero has them (Zotero_Tabs.setPinned, tabs.ts _wvSetTabPinned). A pin
    // whose tab is not open is dropped by design (sessions.ts), so the tab is
    // opened first.
    await step("pinnedTab", ["_wvSetTabPinned", "_pinnedTabsHas"], async () => {
        const win = Zotero.getMainWindow();
        await Zotero.Reader.open(att.id, null, { allowDuplicate: false });
        const tab = await ctx.waitFor(() => win.Zotero_Tabs._tabs.find((t) => t.data && t.data.itemID === att.id), 30000, "the reader tab");
        if (!p._wvSetTabPinned(win, tab, true)) throw new Error("_wvSetTabPinned answered false");
        await ctx.waitFor(() => {
            const t = win.Zotero_Tabs._tabs.find((x) => x.data && x.data.itemID === att.id);
            // `pinned`: Zotero 11's own pin (Zotero_Tabs.setPinned), not in Zotero 10's types.
            return (!!t && !!(/** @type {{ pinned?: boolean }} */ (/** @type {unknown} */ (t))).pinned) || p._pinnedTabsHas(lib, att.key);
        }, 15000, "the tab pinned");
        return { itemKey: att.key, zoteroPins: "setPinned" in win.Zotero_Tabs };
    });

    // ---- outline-eval.json: a developer outline verdict ---------------------
    await step("outlineEval", ["_wvOeSetClassification", "_wvOeGetClassification"], async () => {
        await p._wvOeSetClassification(lib, att.key, { verdict: "good", note: "WVU verdict" });
        return { file: "outline-eval.json", key: K(att.key), verdict: "good" };
    });

    // ---- the item: the default-attachment marker tag (Set as Default) --------
    await step("defaultAttachment", ["_wvSetDefaultChild", "_wvIsDefaultChild"], async () => {
        const ok = await p._wvSetDefaultChild(att2);
        if (!ok) throw new Error("_wvSetDefaultChild answered false");
        return { item: att2.key, tags: att2.getTags().map((t) => t.tag) };
    });

    // ---- people.json: a researcher (People, 1.3.0) --------------------------
    await step("people", ["_wvPeopleCreate", "_wvPeopleSetFlag", "_wvPeopleLoad"], async () => {
        const r = await p._wvPeopleCreate("Upgradetest", "Wvu", { followed: true });
        await p._wvPeopleSetFlag(r.id, "check", true);
        return { file: "people.json", id: r.id, followed: true, check: true };
    });

    // ---- people.json: the Google Scholar profile, a field of the record in 1.3.x ---
    await step("peopleScholar", ["_wvPeopleScholarSet"], async () => {
        const id = seeded.people.id, scholar = "WvuAbCdEfGh1";
        if (!(await p._wvPeopleScholarSet(id, scholar))) throw new Error("the profile was not kept");
        return { file: "people.json", id, scholar };
    });

    // ---- citing/<record>.json: which citing papers are new ------------------
    await step("citing", ["_wvCitingStoreWrite", "_wvCitingStoreRead"], async () => {
        const id = seeded.people.id, t = "2026-12-01T10:00:00.000Z";
        const citers = { "L1/WVUNEW22": { first: t, seen: false, dois: ["10.1000/wvu.3"] }, "L1/WVUSEEN2": { first: t, seen: true } };
        await p._wvCitingStoreWrite(id, { v: 1, base: t, cited: [5], diffs: [{ date: t, added: 2, seq: 3 }], citers });
        return { file: "citing/" + id + ".json", id, citers };
    });

    // ---- feeds/settings.json: names, followed authors, watched papers -------
    await step("feeds", ["_wvFdSettingsSet", "_wvFdSettingsGet"], async () => {
        const lists = { myNames: ["Wvu Upgradetest"], followed: ["Ada Lovelace"], watched: ["10.1000/wvu.2 WVU watched paper"] };
        await p._wvFdSettingsSet(lists);
        return Object.assign({ file: "feeds/settings.json" }, lists);
    });

    // ---- feeds/alerts.json: the alerts file export (Feeds settings: Export) --
    await step("feedsExport", ["_wvFdExport"], async () => {
        await p._wvFdExport();
        const d = await ctx.readJSON(PathUtils.join(ctx.storeDir(), "feeds", "alerts.json"), null);
        if (!d || !JSON.stringify(d).includes("Ada Lovelace")) throw new Error("feeds/alerts.json lacks the followed author: " + JSON.stringify(d).slice(0, 300));
        return { file: "feeds/alerts.json", holds: "Ada Lovelace" };
    });

    // ---- search-folders.json: a folder of saved searches ---------------------
    await step("searchFolders", ["_wvSfLoad", "_wvSfNewFolder", "_wvSfAssign", "_wvSfPersist"], async () => {
        await p._wvSfLoad();
        const s = new Zotero.Search({ libraryID: lib, name: "WVU saved search" });
        s.addCondition("title", "contains", "WVU");
        await s.saveTx();
        const fid = p._wvSfNewFolder(lib, "WVU search folder", null);
        if (!fid) throw new Error("_wvSfNewFolder made no folder");
        p._wvSfAssign([s], fid);
        await p._wvSfPersist();
        return { file: "search-folders.json", folder: fid, name: "WVU search folder", search: s.key };
    });

    // ---- prefs: choices made in Settings -> Weavero --------------------------
    await step("prefs", [], async () => {
        // Each away from its default; a mix of features, sections and kinds.
        const flips = {
            enableChainBadge: false, enableLibrariesHighlight: false, collectionsPathTooltip: false,
            collectionsIndentGuides: false, tagSelectorHandle: false, autoHideEmptyReaderBookmarks: true,
            autoHideEmptyLibraryBookmarks: true, annListShowInk: false, outlinePageNumbers: false,
            bookmarkPageNumbers: false, previewEntryHighlight: false, noteFolding: false,
            windowTitleGlyphs: true, sessionSortReverse: true, splitViewFooter: false,
            defattSortFirstAuto: false, itemCountBreakdown: false, annCardDateAdded: true,
            annCardDateModified: true, enableAddedByColors: false, selectedTabRing: false,
            sessionSort: "name", collectionsStickyMax: 4, titleLinesCount: 3,
        };
        for (const k of Object.keys(flips)) Zotero.Prefs.set("weavero." + k, flips[k]);
        return { values: flips };
    });

    // ---- legacy prefs: keys an older release left, for the NEW version's
    // migrations (index.ts _wvRegisterDefaultPrefs renames at startup,
    // reader-panels.ts clears readerAnnSort at the first ann-order load). Set
    // after the previous version's own startup migration and after its
    // ann-order load (annOrder above), so the new version is the one that
    // migrates them at the update.
    await step("legacyPrefs", [], async () => {
        // devNewMainWindow at its default (true): Multiple main windows stays on
        // for the rest of the test; the two others away from theirs.
        const old = { devNewMainWindow: true, devSessionAutoReopen: false, showNativeAnnSelector: false, readerAnnSort: "date" };
        for (const k of Object.keys(old)) Zotero.Prefs.set("weavero." + k, old[k]);
        // What the migrations must leave: the old keys gone; the new key
        // carries the value (showNativeAnnSelector inverted), unless the
        // user had already set the new key.
        const userSet = (k) => Services.prefs.prefHasUserValue("extensions.zotero.weavero." + k);
        const want = {};
        for (const [o, n] of [["devNewMainWindow", "newMainWindow"], ["devSessionAutoReopen", "sessionAutoReopen"]]) want[n] = userSet(n) ? Zotero.Prefs.get("weavero." + n) : old[o];
        want.hideNativeAnnSelector = userSet("hideNativeAnnSelector") ? Zotero.Prefs.get("weavero.hideNativeAnnSelector") : !old.showNativeAnnSelector;
        return { old, want, gone: Object.keys(old) };
    });

    // ---- backups/: a manual backup (Settings -> Back Up Now, 1.3.0) ---------
    await step("backups", ["_wvBackupNow", "_wvBkList"], async () => {
        const r = await p._wvBackupNow("manual", { quiet: true });
        if (!r || !r.ok) throw new Error("the manual backup failed: " + JSON.stringify(r));
        return { name: r.name };
    });

    return seeded;
};
