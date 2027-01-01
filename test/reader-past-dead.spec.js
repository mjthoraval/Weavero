/* global describe, it, before, after, assert, Zotero, wvT */

// Zotero unloads a tab by closing it, and takes its reader off its list when the notice of that comes. Within a transaction
// the notice waits for the commit, and is lost if the transaction is rolled back (notifier.js): the dead reader stays, first,
// and Zotero.Reader.getByTabID gave it for the tab loaded again (found by a probe, 29 Dec 2026, with Weavero off too).
describe("Weavero — a tab's reader, asked for past a dead one", function () {
    this.timeout(120000);
    const Z = /** @type {any} */ (Zotero);
    let win, ZT, a, b;
    const tabOf = (it) => ZT._tabs.find((x) => x.data && x.data.itemID === it.id);
    const readersOf = (it) => Z.Reader._readers.filter((r) => r.itemID === it.id);
    const whole = (r) => { try { return !!r._iframeWindow.document.querySelector(".toolbar > .end"); } catch (e) { return false; } };
    const works = (it) => wvT.waitFor(() => { const t = tabOf(it); return t && t.type === "reader" && readersOf(it).some(whole) ? true : null; }, 30000, 50);
    async function both() {
        for (const it of [a, b]) { const t = tabOf(it); if (t) ZT.close(t.id); }
        await wvT.waitFor(() => (!readersOf(a).length && !readersOf(b).length ? true : null), 5000, 50);
        for (const it of [b, a]) {
            await Z.Reader.open(it.id, null, { openInWindow: false });
            assert.isOk(await works(it), "fixture: a reader that works");
        }
        return tabOf(b).id;
    }

    before(async function () {
        win = Zotero.getMainWindow(); ZT = win.Zotero_Tabs;
        a = await wvT.createTestPDFItem("wv-past-a");
        b = await wvT.createTestPDFItem("wv-past-b");
    });
    after(async function () {
        for (const it of [a, b]) { const t = it && tabOf(it); if (t) ZT.close(t.id); }
        await wvT.sleep(500);   // fixed-wait: Zotero's own notices of the closed tabs
        const left = [a, b].flatMap((it) => (it ? readersOf(it) : []));
        for (const r of left) { try { r.uninit(); } catch (e) { Zotero.debug("[wv-test] past a dead reader: uninit: " + e); } }
        Z.Reader._readers = Z.Reader._readers.filter((r) => !left.includes(r));
        await wvT.erase(a, b);
    });

    it("the notice lost with its transaction: the tab loaded again gives its living reader, and closed leaves none", async function () {
        const id = await both();
        let said = "";
        try { await Zotero.DB.executeTransaction(async () => { ZT.unload(id); await Zotero.DB.queryAsync("SELECT 1"); throw new Error("wv-test: rolled back"); }); }
        catch (e) { said = String(/** @type {any} */ (e).message); }
        assert.strictEqual(said, "wv-test: rolled back", "fixture");
        await wvT.sleep(1000);   // fixed-wait: a notice that must not come
        const dead = readersOf(b);
        assert.strictEqual(dead.length, 1, "fixture: Zotero kept the dead reader");
        assert.isNotOk(Z.Reader.getByTabID(id), "the tab unloaded has none");
        ZT.select(id);
        assert.isOk(await works(b), "loaded again");
        const got = Z.Reader.getByTabID(id);
        assert.notStrictEqual(got, dead[0], "not the dead one");
        assert.isTrue(whole(got), "the one on screen");
        ZT.select(tabOf(a).id);
        ZT.close(id);
        await wvT.waitFor(() => (!readersOf(b).length ? true : null), 5000, 50);
        assert.strictEqual(readersOf(b).length, 0, "both gone from Zotero's list");
    });

    it("the notice late, the tab loaded again meanwhile: the dead reader goes, the living one stays", async function () {
        const id = await both();
        const old = readersOf(b)[0];
        await Zotero.DB.executeTransaction(async () => {
            ZT.unload(id); await wvT.sleep(300);   // fixed-wait: Zotero takes the old page off a turn later
            ZT.select(id);
            assert.isOk(await works(b), "fixture: loaded again with the transaction open");
            assert.strictEqual(readersOf(b).length, 2, "fixture: the dead one and the living one");
            assert.isTrue(whole(Z.Reader.getByTabID(id)), "asked for meanwhile: the living one");
        });
        await wvT.waitFor(() => (!readersOf(b).includes(old) ? true : null), 5000, 50);
        assert.strictEqual(readersOf(b).length, 1, "one left");
        assert.isTrue(whole(readersOf(b)[0]) && whole(Z.Reader.getByTabID(id)), "the living one");
    });

    it("moved to another main window without a reload: not taken for closed, its document opened again shows it there", async function () {
        const wv = wvT.plugin(), id = await both(), S = readersOf(b)[0], mains = Zotero.getMainWindows();
        const B = await wvT.openMainWindow(), R = Z.Reader, was = R.open; let donor = null;
        assert.isOk(B, "fixture: a second main window");
        // The reader the move opens there and leaves empty: its end is its tab's.
        const mine = /** @this {any} */ async function (...args) { donor = await was.apply(this, args); return donor; };
        try {
            R.open = mine;
            assert.isTrue(await wv._wvSwapMoveToMain(win, B, { itemID: b.id, sourceTabId: id }, 1, 0), "fixture: moved");
            if (R.open === mine) R.open = was;
            assert.isTrue(!!donor && donor !== S, "fixture: the reader left empty");
            const moved = B.Zotero_Tabs._tabs.find((x) => x.data && x.data.itemID === b.id);
            assert.isOk(moved, "fixture: its tab in the other window");
            assert.deepEqual(readersOf(b).map((r) => r === S), [true], "fixture: the same reader, alone");
            assert.isFalse(S._isTabClosed, "its first tab closed, it lives in the second");
            assert.strictEqual(Z.Reader.getByTabID(moved.id), S, "found by its tab");
            if (!wvT.nativeWindows()) {   // Zotero 11 opens a document once a window
                // Asked from the first window, whose tabs do not have it: only its reader tells that it is open.
                assert.isOk(await wvT.waitFor(() => Zotero.getMainWindow() === win || (win.focus(), null), 5000, 100), "fixture: the first window in front");
                await Z.Reader.open(b.id, null, { openInWindow: false });
                await wvT.sleep(1500);   // fixed-wait: a second reader that must not come
                assert.deepEqual(readersOf(b).map((r) => r === S), [true], "opened again: no second reader");
                assert.isNotOk(tabOf(b), "and no second tab");
            }
            B.Zotero_Tabs.close(moved.id);
            assert.isTrue(S._isTabClosed, "its tab closed: now it is");
            assert.isNotOk(donor._blockingObserver, "and the reader left empty watches no requests any more");
            await wvT.waitFor(() => (!readersOf(b).length ? true : null), 5000, 50);
            assert.strictEqual(readersOf(b).length, 0, "and it is gone");
        }
        finally { if (R.open === mine) R.open = was; await wvT.closeMainWindowsBut(mains); }
    });
});
