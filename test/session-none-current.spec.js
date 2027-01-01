/* global describe, it, before, after, afterEach, assert, Zotero, wvT */

// No session is current: sessions never used, a backup put back, a switch that failed or was cut
// short, the current session deleted. The next New Session or switch then replaces what is open,
// and (independent review, 2026-12-26):
//  - with no document open it recorded nothing, and the saved tab groups were erased (G10);
//  - with documents open it recorded them over the automatic session, which can hold the user's
//    main work (G2).

describe("Weavero — with no session current, a change of session loses nothing", function () {
    this.timeout(120000);
    const AUTO = "__wv_autosave__", GROUP = "wvg-none-current";
    let wv, win, items = [], doc0, pins0, groups0;
    const native = () => !!wvT.nativeWindows();
    const tabsOf = (w, id) => (w && !w.closed && w.Zotero_Tabs) ? w.Zotero_Tabs._tabs.filter(t => t.data && t.data.itemID === id) : [];
    const open = i => Zotero.getMainWindows().some(w => tabsOf(w, items[i].id).length > 0);
    const list = () => wv._wvTabSessionList();
    const sess = id => list().find(s => s.id === id);
    const keysOf = s => ((s && s.windows) || []).flatMap(w => (w.tabs || []).map(t => t.itemKey)).sort();
    const K = (...n) => n.map(i => items[i].key).sort();
    const rec = i => ({ type: "reader", title: "t" + i, libraryID: items[i].libraryID, itemKey: items[i].key, location: null, selected: true });
    const S = (id, wins) => ({ id, name: id, created: 1, modified: 1, lastUsed: 1, tabGroups: [], windows: wins.map(l => ({ kind: "main", tabs: l.map(rec) })) });
    const CHANGES = /** @type {Array<[string, () => Promise<void>]>} */ ([
        ["a switch", () => wv._wvTabSessionSwitch("c")], ["New Session", () => wv._wvTabSessionNewEmpty(win)]]);

    async function store(sessions, active, more) {
        if (wv._wvTabSessionTrackingCancel) wv._wvTabSessionTrackingCancel();
        wv._wvTabSessionDoc = Object.assign({ version: 1, activeSessionId: active || null, zpin: 1, sessions }, more || {});
        await wv._wvTabSessionPersist();
    }
    async function openDoc(i) {
        await Zotero.Reader.open(items[i].id, null, /** @type {any} */ (native() ? { window: win } : { openInBackground: false }));
        assert.isOk(await wvT.waitFor(() => tabsOf(win, items[i].id)[0], 15000), "document " + i + " open");
    }
    const pending = () => !!(wv._wvPendingDevWindow || (wv._wvDevSpawnQueue && wv._wvDevSpawnQueue.length));
    const inFile = async () => { await wv._wvTabSessionWriteChain; return JSON.parse(await IOUtils.readUTF8(wv._wvTabSessionPath())); };

    before(async function () {
        wv = wvT.plugin();
        if (!wv || !wv._wvTabSessionNewEmpty) wvT.absent("_wvTabSessionNewEmpty");
        win = Zotero.getMainWindows()[0];
        await wv._wvTabSessionInit();
        doc0 = JSON.stringify(wv._wvTabSessionDoc);
        pins0 = JSON.stringify(wv._pinnedTabsGet ? wv._pinnedTabsGet() : []);
        groups0 = JSON.stringify(wv._tabGroupsGet());
        for (const n of ["a", "b", "c", "d", "e"]) items.push(await wvT.createTestPDFItem("wv-nonecur-" + n));
    });

    afterEach(async function () {
        this.timeout(60000);
        await wvT.waitFor(() => !pending() && !wv._wvTabSessionDoc.switchingTo, 15000);
        for (const w of Zotero.getMainWindows().slice(1)) { try { w.close(); } catch (e) {} }
        await wvT.waitFor(() => Zotero.getMainWindows().length === 1, 10000);
        win = Zotero.getMainWindows()[0];
        for (const it of items) for (const t of tabsOf(win, it.id)) { try { win.Zotero_Tabs.close(t.id); } catch (e) {} }
        if (wv._pinnedTabsSet) wv._pinnedTabsSet(JSON.parse(pins0));
        wv._tabGroupsSet(JSON.parse(groups0));
        await store(JSON.parse(doc0).sessions, JSON.parse(doc0).activeSessionId);
        for (const b of win.document.querySelectorAll(".wv-notice-toast")) b.remove();
        await wvT.sleep(300);   // fixed-wait: the closes above finish their tab-notifier work before the next test opens tabs
    });

    after(async function () {
        this.timeout(30000);
        for (const it of items) { try { await wvT.erase(it); } catch (e) {} }
    });

    describe("no document is open", () => {
        /** A group put away with Save and Close Group: closed, its documents kept in it. */
        const park = () => wv._tabGroupsSet([{ id: GROUP, name: "WV-TEST kept", color: "blue", collapsed: true, saved: true,
            members: [0, 1].map(i => ({ libraryID: items[i].libraryID, itemKey: items[i].key })) }]);
        const has = l => (l || []).some(g => g && g.id === GROUP && (g.members || []).length === 2);

        for (const [what, go] of CHANGES) {
            it(what + " keeps the saved tab groups, and they can be opened again", async () => {
                await store(what === "a switch" ? [S("c", [[3]])] : [], null);
                park();
                assert.isTrue(has(wv._tabGroupsGet()), "fixture: the group is there");
                assert.isFalse([0, 1, 2, 3, 4].some(open), "fixture: no document is open");
                await go();
                assert.isTrue(what === "a switch" ? open(3) : !!wv._wvTabSessionGetActiveId(), "fixture: it went through");
                const holder = list().find(s => has(s.tabGroups));
                assert.isTrue(has(wv._tabGroupsGet()) || !!holder, "the group is in a session, or still in the list");
                if (!holder) return;
                assert.isTrue((await inFile()).sessions.some(s => has(s.tabGroups)), "and in the file");
                await wv._wvTabSessionSwitch(holder.id);
                assert.isTrue(has(wv._tabGroupsGet()), "back when that session is opened");
            });
        }

        it("the automatic session opened: its own windows, and the groups in a session of their own", async () => {
            await store([S(AUTO, [[4]])], null);
            park();
            await wv._wvTabSessionSwitch(AUTO);
            assert.isOk(await wvT.waitFor(() => open(4), 15000), "fixture: it opened");
            assert.isOk(list().find(s => s.id !== AUTO && has(s.tabGroups)), "the groups");
        });

        it("New Session: the groups do not go over the automatic session", async () => {
            await store([S(AUTO, [[4]])], null);
            park();
            await wv._wvTabSessionNewEmpty(win);
            assert.deepEqual(keysOf(sess(AUTO)), K(4));
            assert.isOk(list().find(s => s.id !== AUTO && has(s.tabGroups)), "the groups");
        });
    });

    // The rolling review of 27 December 2026 (I2): nothing was recorded, and all but the first were closed.
    describe("several library tabs and no document (Zotero 11)", () => {
        const libs = () => win.Zotero_Tabs._tabs.filter(t => String(t.type).startsWith("library"));
        const shown = s => ((s && s.windows && s.windows[0].libraryTabs) || []).map(t => (((t.data || {}).state || {}).collections || [])[0]);
        let first;
        before(function () { if (!native()) this.skip(); });   // version: one library tab before Zotero 11
        afterEach(function () {
            if (!native()) return;
            const all = libs(), stays = all.find(t => t.id === first) || all[0];
            win.Zotero_Tabs.select(stays.id);
            for (const t of all) if (t !== stays) win.Zotero_Tabs.close(t.id);
        });

        for (const [what, go] of CHANGES) {
            it("sessions never used, then " + what + ": they are kept, and come back", async () => {
                first = libs()[0].id;
                await store(what === "a switch" ? [S("c", [[3]])] : [], null);
                const lib = Zotero.Libraries.userLibraryID;
                for (const row of ["T" + lib, "D" + lib]) {
                    win.Zotero_Tabs.addLibraryTab({ title: "wv-" + row, select: false, state: { collections: [row], focusedCollection: row } });
                }
                assert.lengthOf(libs(), 3, "fixture: three library tabs");
                assert.isFalse([0, 1, 2, 3, 4].some(open), "fixture: no document is open");
                await go();
                win = Zotero.getMainWindows()[0];
                assert.lengthOf(libs(), 1, "fixture: it went through");
                const holder = list().find(s => shown(s).length === 3);
                assert.isOk(holder, "a session has the three library tabs");
                assert.sameMembers(shown(holder).slice(1), ["T" + lib, "D" + lib], "with what each showed");
                assert.isTrue((await inFile()).sessions.some(s => shown(s).length === 3), "and in the file");
                await wv._wvTabSessionSwitch(holder.id);
                win = Zotero.getMainWindows()[0];
                first = libs()[0].id;
                assert.lengthOf(libs(), 3, "back when that session is opened");
            });
        }
    });

    describe("a further window with library tabs only (Zotero 11)", () => {
        const libs = w => w.Zotero_Tabs._tabs.filter(t => String(t.type).startsWith("library"));
        before(function () { if (!native()) this.skip(); });   // version: such a window is Zotero 11's

        for (const current of [false, true]) {
            it((current ? "a session is current" : "no session is current") + ": New Session records it, and it comes back", async () => {
                await store(current ? [S("a", [[]])] : [], current ? "a" : null);
                const w2 = await wvT.openMainWindow();
                assert.isOk(w2, "fixture: a second window");
                const row = "T" + Zotero.Libraries.userLibraryID;
                w2.Zotero_Tabs.addLibraryTab({ title: "wv-" + row, select: false, state: { collections: [row], focusedCollection: row } });
                assert.lengthOf(libs(w2), 2, "fixture: with two library tabs");
                assert.isFalse([0, 1, 2, 3, 4].some(open), "fixture: no document is open");
                await wv._wvTabSessionNewEmpty(win);
                assert.lengthOf(Zotero.getMainWindows(), 1, "fixture: it went through");
                const has = s => ((s && s.windows) || []).some(w => (w.libraryTabs || []).length === 2);
                const holder = list().find(has);
                assert.isOk(holder, "a session has that window");
                if (current) assert.equal(holder.id, "a", "the one that was current");
                assert.isTrue((await inFile()).sessions.some(has), "and in the file");
                await wv._wvTabSessionSwitch(holder.id);
                assert.isOk(await wvT.waitFor(() => Zotero.getMainWindows().length === 2, 15000), "both windows are back");
                assert.sameMembers(Zotero.getMainWindows().map(w => libs(w).length), [1, 2], "with their library tabs");
            });
        }
    });

    describe("the automatic session holds the user's work", () => {
        const main = () => S(AUTO, [[0, 1]]);
        /** Every way to "no session is current", with the documents open then (`now`). */
        const WAYS = /** @type {Array<[string, number[], () => Promise<void>]>} */ ([
            ["a backup put back", [4], async () => { await store([main(), S("c", [[3]])], null); await openDoc(4); }],
            ["the current session deleted", [4], async () => {
                await store([main(), S("b", [[2]]), S("c", [[3]])], "b");
                await openDoc(4);
                await wv._wvTabSessionDelete("b");
            }],
            ["a switch that failed", [2], async () => {
                await store([main(), S("b", [[2]]), S("c", [[3]])], AUTO);
                await openDoc(0);
                await openDoc(1);
                const real = wv._wvTabSessionReconstruct;
                wv._wvTabSessionReconstruct = async function (...a) { delete wv._wvTabSessionReconstruct; await real.apply(this, a); throw new Error("wv-test"); };
                try { await wv._wvTabSessionSwitch("b"); } catch (e) {} finally { delete wv._wvTabSessionReconstruct; }
            }],
            ["a switch cut short by Zotero's end", [4], async () => {
                await openDoc(4);
                await store([main(), S("b", [[2]]), S("c", [[3]])], AUTO, { switchingTo: "b" });
                await wv._wvTabSessionResume();
            }],
        ]);

        for (const [way, now, reach] of WAYS) {
            for (const [what, go] of CHANGES) {
                it(way + ", then " + what + ": it keeps its documents, and what was open is kept too", async () => {
                    if (way.startsWith("a switch cut") && !wv._wvTabSessionResume) wvT.absent("_wvTabSessionResume");
                    await reach();
                    assert.isNull(wv._wvTabSessionGetActiveId(), "fixture: no session is current");
                    assert.isTrue(now.every(open), "fixture: what is open");
                    await go();
                    assert.isFalse(now.some(open), "fixture: it went through");
                    assert.deepEqual(keysOf(sess(AUTO)), K(0, 1), "the automatic session");
                    assert.includeMembers(list().flatMap(keysOf), K(...now), "what was open is in a session");
                    assert.deepEqual(keysOf(sess("c")), K(3));
                });
            }
        }

        it("sessions never used: what is open becomes the automatic session", async () => {
            await store([], null);
            await openDoc(0);
            await wv._wvTabSessionNewEmpty(win);
            assert.deepEqual(keysOf(sess(AUTO)), K(0));
            assert.lengthOf(list(), 2);
        });
    });
});
