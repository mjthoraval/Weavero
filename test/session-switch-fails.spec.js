/* global describe, it, before, after, afterEach, assert, Zotero, wvT */

// A switch, or New Session, that fails once the documents are closed. Neither the session left nor the
// one asked for is what is open then: a record made of it would erase one of the two (review
// 2026-12-26). Each case makes it fail, opens a document, lets the recording go, and looks at both.

describe("Weavero — a switch that fails is recorded over no session", function () {
    this.timeout(120000);
    const AUTO = "__wv_autosave__";
    let wv, win, items = [], doc0, undo = [];
    const native = () => !!wvT.nativeWindows();
    const tabsOf = (w, id) => (w && !w.closed && w.Zotero_Tabs) ? w.Zotero_Tabs._tabs.filter(t => t.data && t.data.itemID === id) : [];
    const open = i => Zotero.getMainWindows().some(w => tabsOf(w, items[i].id).length > 0);
    const keysOf = s => ((s && s.windows) || []).flatMap(w => (w.tabs || []).map(t => t.itemKey)).sort();
    const K = (...n) => n.map(i => items[i].key).sort();
    const rec = i => ({ type: "reader", title: "t" + i, libraryID: items[i].libraryID, itemKey: items[i].key, location: null, selected: false });
    const S = (id, l) => ({ id, name: id, created: 1, modified: 1, lastUsed: 1, tabGroups: [], windows: [{ kind: "main", tabs: l.map(rec) }] });
    const pending = () => !!(wv._wvPendingDevWindow || (wv._wvDevSpawnQueue && wv._wvDevSpawnQueue.length));

    async function store(sessions, active) {
        if (wv._wvTabSessionTrackingCancel) wv._wvTabSessionTrackingCancel();
        wv._wvTabSessionDoc = { version: 1, activeSessionId: active || null, zpin: 1, sessions };
        await wv._wvTabSessionPersist();
    }
    async function openDoc(i) {
        await Zotero.Reader.open(items[i].id, null, /** @type {any} */ (native() ? { window: win } : { openInBackground: false }));
        assert.isOk(await wvT.waitFor(() => tabsOf(win, items[i].id)[0], 15000), "document " + i + " open");
    }
    const inFile = async () => { await wv._wvTabSessionWriteChain; return JSON.parse(await IOUtils.readUTF8(wv._wvTabSessionPath())); };
    /** Replaces `o[name]` until the test ends; `make` gets the real one. */
    function swap(o, name, make) {
        const own = Object.prototype.hasOwnProperty.call(o, name), real = o[name];
        o[name] = make(real);
        undo.push(() => { if (own) o[name] = real; else delete o[name]; });
    }

    before(async function () {
        wv = wvT.plugin();
        if (!wv || !wv._wvTabSessionReconstruct) wvT.absent("_wvTabSessionReconstruct");
        win = Zotero.getMainWindows()[0];
        await wv._wvTabSessionInit();
        doc0 = JSON.stringify(wv._wvTabSessionDoc);
        for (const n of ["a", "b", "c", "d", "e"]) items.push(await wvT.createTestPDFItem("wv-swfail-" + n));
    });

    afterEach(async function () {
        this.timeout(60000);
        while (undo.length) undo.pop()();
        await wvT.waitFor(() => !pending() && !wv._wvTabSessionDoc.switchingTo, 15000);
        for (const w of Zotero.getMainWindows().slice(1)) { try { w.close(); } catch (e) {} }
        await wvT.waitFor(() => Zotero.getMainWindows().length === 1, 10000);
        win = Zotero.getMainWindows()[0];
        for (const it of items) for (const t of tabsOf(win, it.id)) { try { win.Zotero_Tabs.close(t.id); } catch (e) {} }
        await store(JSON.parse(doc0).sessions, JSON.parse(doc0).activeSessionId);
        for (const w of Zotero.getMainWindows()) for (const b of w.document.querySelectorAll(".wv-notice-toast")) wvT.lib().wvNoticeClose(b);
        await wvT.sleep(300);   // fixed-wait: the closes above finish their tab-notifier work before the next test opens tabs
    });

    after(async function () {
        this.timeout(30000);
        for (const it of items) { try { await wvT.erase(it); } catch (e) {} }
    });

    /** Where it fails. */
    const WHERE = /** @type {Array<[string, () => void]>} */ ([
        ["once the documents are closed", () => {
            const name = native() ? "_wvTabSessionTearDownNative" : "_wvTabSessionTearDown";
            assert.isFunction(wv[name], "fixture: " + name);
            swap(wv, name, real => /** @this {any} */ function (...a) {
                const r = real.apply(this, a), bad = () => { throw new Error("wv-test: closed"); };
                return r && typeof r.then === "function" ? r.then(bad) : bad();
            });
        }],
        ["with its documents back", () => swap(wv, "_wvTabSessionReconstruct", real => /** @this {any} */ async function (...a) {
            await real.apply(this, a);
            throw new Error("wv-test: back");
        })],
        ["Zotero opens none of its documents", () => swap(win.Zotero_Tabs, "add", real => /** @this {any} */ function (t, ...a) {
            const id = t && t.data && t.data.itemID;
            if (id === items[2].id || id === items[3].id) throw new Error("wv-test: add");
            return real.call(this, t, ...a);
        })],
        ["Zotero opens all but one of its documents", () => swap(win.Zotero_Tabs, "add", real => /** @this {any} */ function (t, ...a) {
            if (t && t.data && t.data.itemID === items[2].id) throw new Error("wv-test: add");
            return real.call(this, t, ...a);
        })],
    ]);

    // Review of 27 December 2026 (S2): looked at once ALL its windows were back, a document of the first
    // one that the user had closed meanwhile was taken for one that did not open, and the switch failed.
    it("a document of the first window closed while the other windows open: the switch is made", async () => {
        const b = S("b", [2, 3]);
        b.windows.push(native() ? { kind: "main", tabs: [rec(1)] } : { kind: "reader", tabs: [rec(1)] });
        await store([S("a", [0]), b], "a");
        await openDoc(0);
        const next = native() ? [wv, "_wvWindowsOpened"] : [wv, "_wvTabSessionReconstructReaderWindow"];
        assert.isFunction(next[0][next[1]], "fixture: " + next[1]);
        let closed = false;
        swap(next[0], next[1], real => /** @this {any} */ function (...a) {
            for (const t of tabsOf(win, items[3].id)) { win.Zotero_Tabs.close(t.id); closed = true; }
            return real.apply(this, a);
        });
        await wv._wvTabSessionSwitch("b");
        while (undo.length) undo.pop()();
        assert.isTrue(closed, "fixture: it was open, and the user closed it");
        assert.isTrue(open(2), "the other document is open");
        assert.isFalse(open(3), "the closed one stays closed");
        assert.equal(wv._wvTabSessionGetActiveId(), "b", "the session is the current one");
        assert.isFalse(Zotero.getMainWindows().some(w => w.document.getElementById("wv-session-wait-toast")), "and no message says it failed");
        for (const w of [...Services.wm.getEnumerator("zotero:reader")]) w.close();
    });

    for (const [who, id] of [["the automatic session", AUTO], ["a session of the user's", "a"]]) {
        for (const [where, fail] of WHERE) {
            it(who + " is current, the switch fails: " + where, async () => {
                await store([S(id, [0, 1]), S("b", [2, 3])], id);
                await openDoc(0);
                await openDoc(1);
                fail();
                try { await wv._wvTabSessionSwitch("b"); } catch (e) {}
                while (undo.length) undo.pop()();
                assert.isFalse(open(0) || open(1), "fixture: the session left is closed");
                const said = Zotero.getMainWindows().map(w => w.document.getElementById("wv-session-wait-toast")).find(Boolean);
                assert.isOk(said, "the user is told");
                assert.include(said.textContent, wvT.lib().wvStr("weavero-session-not-whole"));
                await openDoc(4);
                await wv._wvTabSessionTrackingFlush({ force: true });
                await wvT.sleep(900);   // fixed-wait: the recording planned by the document opened (700 ms) has run
                for (const [what, doc] of [["in memory", wv._wvTabSessionDoc], ["in the file", await inFile()]]) {
                    const of = n => keysOf(doc.sessions.find(s => s.id === n));
                    assert.deepEqual(of(id), K(0, 1), "the session left, " + what);
                    assert.includeMembers(of("b"), K(2, 3), "the session asked for, " + what);
                }
                await wv._wvTabSessionSwitch(id);
                assert.isTrue(await wvT.waitFor(() => open(0) && open(1), 15000), "the session left opens again, whole");
            });
        }
        it(who + " is current, Zotero fails once on a document: the switch is made, whole", async () => {
            await store([S(id, [0, 1]), S("b", [2, 3])], id);
            await openDoc(0);
            let n = 0, coming = false;
            swap(win.Zotero_Tabs, "restoreState", real => /** @this {any} */ function (l) {
                n++;
                coming = (/** @type {any} */ (win)._wvDevComing || {}).tabs === l;
                return real.call(this, l.slice(0, 2)).then(() => { throw new Error("wv-test: stopped"); });
            });
            await wv._wvTabSessionSwitch("b");
            while (undo.length) undo.pop()();
            if (!native()) assert.equal(n, 1, "fixture: Zotero's own restore stopped");
            if (!native()) assert.isTrue(coming, "closed meanwhile, the window is saved with what comes into it (window-closing.ts)");
            assert.isTrue(open(2) && open(3), "both documents are open");
            assert.equal(wv._wvTabSessionGetActiveId(), "b");
            assert.isFalse(Zotero.getMainWindows().some(w => w.document.getElementById("wv-session-wait-toast")), "and says nothing");
            await wv._wvTabSessionTrackingFlush({ force: true });
            assert.deepEqual(keysOf(wv._wvTabSessionDoc.sessions.find(s => s.id === "b")), K(2, 3));
        });
        it(who + " is current, New Session fails", async () => {
            await store([S(id, [0, 1]), S("b", [2, 3])], id);
            await openDoc(0);
            await openDoc(1);
            WHERE[0][1]();
            await wv._wvTabSessionNewEmpty(win);
            while (undo.length) undo.pop()();
            await openDoc(4);
            await wv._wvTabSessionTrackingFlush({ force: true });
            const doc = await inFile();
            assert.deepEqual(keysOf(doc.sessions.find(s => s.id === id)), K(0, 1), "the session left");
            assert.deepEqual(keysOf(doc.sessions.find(s => s.id === "b")), K(2, 3), "the other one");
        });
    }
});
