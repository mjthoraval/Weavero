/* global describe, it, before, after, assert, Zotero, wvT */

// A pinned tab in a main window comes back pinned when its session comes back.
// Transition test 2026-11-07: a session recorded every main-window tab unpinned, and
// the switch closed the pinned tab first, which dropped its pin -- lost on 11.0-beta.3
// and on zotero#6035 alike. Runs on every Zotero.

describe("Weavero — a session keeps its pinned tabs", () => {
    let wv, win, a, b, doc0, active0, pins0;
    // When a switch last restored a window's geometry (reader.ts _wvApplyWindowGeom): its
    // re-asserts (0.9, 3 and 8 s later) size the window back to the saved geometry, so a spec
    // that resized the window within those 8 s lost its size (split-panes.spec.js after this
    // file: 1920 x 1040 set, put back to 1000 x 600 at +0.5 s and +2.7 s; CI beta 2/3 on all
    // three OS, run 48171925597, probed on Zotero 11 2026-12-09). after() waits them out.
    let geomAt = 0;
    const tabOf = (w, id) => w.Zotero_Tabs._tabs.find(t => t.data && t.data.itemID === id);
    // Where Zotero pins any tab (zotero b08cc35a50) the pin is the tab's own, Weavero's
    // store only carries a pin to Zotero (tabs.ts _wvApplyZoteroPins).
    const zpins = () => !!(wvT.lib().wvZoteroPinsTabs && wvT.lib().wvZoteroPinsTabs());
    const pinned = id => {
        if (zpins()) return Zotero.getMainWindows().some(w => { const t = tabOf(w, id); return !!(t && t.pinned); });
        return wv._pinnedTabsGet().some(p => {
            const it = Zotero.Items.get(id);
            return it && p.libraryID === it.libraryID && p.itemKey === it.key;
        });
    };

    before(async function () {
        wv = wvT.plugin();
        if (!wv || !wv._wvTabSessionSwitch || !wv._pinTabByCommand) wvT.absent("_wvTabSessionSwitch / _pinTabByCommand");
        this.timeout(60000);
        win = Zotero.getMainWindows()[0];
        const geomOrig = wv._wvApplyWindowGeom;
        wv._wvApplyWindowGeom = function (...args) { geomAt = Date.now(); return geomOrig.apply(this, args); };
        await wv._wvTabSessionInit();
        doc0 = JSON.stringify(wv._wvTabSessionDoc);
        active0 = wv._wvTabSessionGetActiveId();
        pins0 = JSON.stringify(wv._pinnedTabsGet());
        a = await wvT.createTestPDFItem("wv-session-pin-a");
        b = await wvT.createTestPDFItem("wv-session-pin-b");
    });

    after(async function () {
        this.timeout(30000);
        for (const w of Zotero.getMainWindows().slice(1)) { try { w.close(); } catch (e) {} }
        await wvT.waitFor(() => Zotero.getMainWindows().length === 1, 10000);
        const m = Zotero.getMainWindows()[0], T = m.Zotero_Tabs;
        for (const id of [a && a.id, b && b.id]) { const t = id && tabOf(m, id); if (t) T.close(t.id); }
        wv._pinnedTabsSet(JSON.parse(pins0));
        wv._wvTabSessionDoc = JSON.parse(doc0);
        wv._wvTabSessionDoc.activeSessionId = active0;
        await wv._wvTabSessionPersist();
        // Out of the protection window the switch opened, so a later apply prunes as usual.
        wv._wvSessionPinsUntil = 0;
        for (const it of [a, b]) { if (it) await wvT.erase(it); }
        delete wv._wvApplyWindowGeom;
        // The last geometry re-assert (8 s after the last restore) passed before the next spec.
        const left = geomAt ? geomAt + 8000 + 1000 - Date.now() : 0;
        if (left > 0) await wvT.sleep(left);   // fixed-wait: the re-asserts' own timers (0.9 / 3 / 8 s), not a condition we can poll
    });

    // Transition test 2026-11-07: a window whose library tab was in front came back with
    // no tab selected at all, blank, on zotero#6035: a record lists documents only.
    it("a window restored from a session always has a selected tab", function () {
        const recs = [{ type: "reader", title: "A", libraryID: a.libraryID, itemKey: a.key, selected: false }];
        const tabs = wv._wvTabSessionToGetStateTabs(recs, "My Library");
        assert.isTrue(!!tabs[0].selected, "the library tab, when no document was in front");
        const tabs2 = wv._wvTabSessionToGetStateTabs([Object.assign({}, recs[0], { selected: true })], "My Library");
        assert.notOk(tabs2[0].selected, "not when a document was");
        assert.isTrue(!!tabs2[1].selected);
        const reader = wv._wvTabSessionStoredWindow({ kind: "reader", tabs: recs }, false);
        assert.isTrue(reader.tabs.length === 1 && !!reader.tabs[0].selected, "a window with no library tab: its first document");
    });

    // MJT 2026-11-22: "Apply the pin from Zotero the first time installed. Then keep the
    // user choice." Zotero 11 pins the library tab of a window it opens with no other main
    // window open, and at startup that of a saved session's only main window (zoteroPane.js
    // openInitialLibraryTab, session.js pinOnlyWindowLibraryTab; since 0883f08887). Weavero's
    // rule: a session saved before that gets My Library pinned once; one saved afterwards
    // keeps its state.
    it("sessions saved before Zotero pinned get My Library pinned once; later ones keep the user's choice", async function () {
        this.timeout(120000);
        const doc = wv._wvTabSessionDoc;
        const old = { id: "wv-zpin-old-" + Date.now(), name: "wv-zpin-old", created: 1, modified: 1, windows: [{ kind: "main", tabs: [] }] };
        delete doc.zpin;
        doc.sessions.push(old);
        if (!zpins()) {
            assert.isFalse(await wv._wvTabSessionMigrateZoteroPins(), "no migration where Zotero pins nothing");
            assert.notOk(doc.zpin, "and the store is not marked");
            assert.notOk(old.windows[0].pinHome);
            return;
        }
        assert.isTrue(await wv._wvTabSessionMigrateZoteroPins(), "migrated");
        assert.isTrue(!!old.windows[0].pinHome, "the old session's first window: My Library pinned");
        assert.equal(doc.zpin, 1, "the store is marked");
        assert.isFalse(await wv._wvTabSessionMigrateZoteroPins(), "once only");
        const homeOf = (w) => w.Zotero_Tabs._tabs.find(t => wvT.lib().wvIsLibraryTabID ? wvT.lib().wvIsLibraryTabID(t.id) : String(t.type).startsWith("library"));
        const homePinned = () => Zotero.getMainWindows().some(w => { const h = homeOf(w); return !!(h && h.pinned); });
        await wv._wvTabSessionSwitch(old.id);
        assert.isOk(await wvT.waitFor(() => homePinned() || null, 8000), "the old session comes back with My Library pinned");
        // The user unpins it and saves: that choice stays.
        const w0 = Zotero.getMainWindows().find(w => { const h = homeOf(w); return h && h.pinned; });
        /** @type {any} */ (w0.Zotero_Tabs).setPinned(homeOf(w0).id, false);
        const s = await wv._wvTabSessionSaveAs("wv-zpin-new");
        const nid = (s && s.id) || wv._wvTabSessionList().find(x => x.name === "wv-zpin-new").id;
        const nrec = wv._wvTabSessionList().find(x => x.id === nid);
        const nmain = nrec.windows.find(w => w.kind === "main" && !w.noLibrary);
        assert.notOk(nmain.pinHome, "a session saved now has no one-time pin");
        assert.notOk(nmain.libraryTabs && nmain.libraryTabs[0] && nmain.libraryTabs[0].pinned, "and records My Library unpinned");
        await wv._wvTabSessionSwitch(old.id);
        assert.isOk(await wvT.waitFor(() => homePinned() || null, 8000), "pinned again in the old session");
        await wv._wvTabSessionSwitch(nid);
        assert.isOk(await wvT.waitFor(() => !homePinned() || null, 8000), "unpinned in the session saved unpinned");
    });

    it("a switch away and back brings the pin back, and only that one", async function () {
        this.timeout(90000);
        await Zotero.Reader.open(a.id, null, /** @type {any} */ ({ openInBackground: false }));
        await Zotero.Reader.open(b.id, null, /** @type {any} */ ({ openInBackground: false }));
        await wvT.waitFor(() => tabOf(win, a.id) && tabOf(win, b.id), 10000);
        wv._pinTabByCommand(win, a);
        assert.isOk(await wvT.waitFor(() => pinned(a.id) || null, 5000), "pinned before");

        const s = await wv._wvTabSessionSaveAs("wv-session-pins");
        const id = (s && s.id) || wv._wvTabSessionList().find(x => x.name === "wv-session-pins").id;
        const rec = wv._wvTabSessionList().find(x => x.id === id);
        const main = rec.windows.find(w => w.kind === "main");
        const recA = main.tabs.find(t => t.itemKey === a.key), recB = main.tabs.find(t => t.itemKey === b.key);
        assert.isTrue(!!(recA && recA.pinned), "the session records the pin");
        assert.notOk(recB && recB.pinned, "and only that one");

        await wv._wvTabSessionNewEmpty(win);
        assert.isFalse(pinned(a.id), "the empty session has no pin");

        await wv._wvTabSessionSwitch(id);
        const w = Zotero.getMainWindows().find(x => tabOf(x, a.id));
        assert.isOk(w, "the tab is back");
        assert.isOk(await wvT.waitFor(() => pinned(a.id) || null, 8000), "and pinned");
        assert.isFalse(pinned(b.id), "the other is not");
        const t = tabOf(w, a.id);
        assert.isOk(await wvT.waitFor(() => (w._wvPinnedTabIDs && w._wvPinnedTabIDs.has(t.id)) || null, 8000), "drawn as a pin");
    });
});
