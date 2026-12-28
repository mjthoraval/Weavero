/* global describe, it, before, beforeEach, after, assert, Zotero, wvT */

// Zotero gives a reader's page 1000 turns of 10 ms and never tries again (reader.js _waitForReader). Weavero's look at a
// tab stuck at loading (tabs.ts, the select wrap) loaded it again 6 s after its select, while Zotero still waited: two
// readers in one tab, the first without its page, and Zotero.Reader.getByTabID gives the first. Found from a red of
// GitHub's macOS (26 Dec, split-panes 19, 20, 21, 21b), whose cases and words a withheld page gives on Linux; the Mac's
// own log does not say whether the second reader was there. Real opens, the page kept from Zotero as each case says.
describe("Weavero — a reader whose page comes late, or never, has one reader in its tab", function () {
    this.timeout(180000);
    const Z = /** @type {any} */ (Zotero);
    let win, ZT, a, b;
    const tabOf = (it) => ZT._tabs.find((x) => x.data && x.data.itemID === it.id);
    const readersOf = (it) => Z.Reader._readers.filter((r) => r.itemID === it.id);
    const whole = (r) => { try { return !!r._iframeWindow.document.querySelector(".toolbar > .end"); } catch (e) { return false; } };
    /** b's tab: its state, its readers (whole: with a page and its toolbar), its frames, and the one Zotero finds by the tab's id. */
    const state = () => {
        const t = tabOf(b);
        return { type: t.type, readers: readersOf(b).map((r) => (whole(r) ? "whole" : "empty")), frames: win.document.getElementById(t.id).querySelectorAll("browser").length, found: whole(Z.Reader.getByTabID(t.id)) ? "whole" : "empty" };
    };
    const ONE = { type: "reader", readers: ["whole"], frames: 1, found: "whole" };

    before(async function () {
        win = Zotero.getMainWindow(); ZT = win.Zotero_Tabs;
        a = await wvT.createTestPDFItem("wv-late-a");
        b = await wvT.createTestPDFItem("wv-late-b");
    });
    // A tab with two readers leaves one behind when it closes: taken away here, so that each case is judged alone.
    async function close() {
        for (const it of [a, b]) { const t = it && tabOf(it); if (t) ZT.close(t.id); }
        const gone = () => (![a, b].some((it) => it && readersOf(it).length) ? true : null);
        if (await wvT.waitFor(gone, 3000, 50)) return;
        const left = [a, b].flatMap((it) => (it ? readersOf(it) : []));
        Zotero.debug("[wv-test] late page: " + left.length + " reader(s) left behind by a closed tab, taken away");
        for (const r of left) { try { r.uninit(); } catch (e) { Zotero.debug("[wv-test] late page: uninit: " + e); } }
        Z.Reader._readers = Z.Reader._readers.filter((r) => !left.includes(r));
        assert.isOk(gone(), "fixture: no reader of the two left");
    }
    // A case tried again starts from the same two tabs: b's unloaded, as Zotero does for a tab not used for a while.
    beforeEach(async function () {
        await close();
        for (const it of [b, a]) {
            await Z.Reader.open(it.id, null, { openInWindow: false });
            assert.isOk(await wvT.waitFor(() => (readersOf(it).some(whole) ? true : null), 30000, 50), "fixture: a reader that works");
        }
        ZT.unload(tabOf(b).id);
        assert.strictEqual(tabOf(b).type, "reader-unloaded", "fixture: b's tab unloaded");
        assert.isOk(await wvT.waitFor(() => (!readersOf(b).length ? true : null), 10000, 50), "fixture: b's reader gone");
    });
    after(async function () { await close(); await wvT.erase(a, b); });

    /** b's tab selected, its page kept from Zotero (the first one only): `give()` hands it over. `at(ms)`: that long after the select. */
    async function selectLate() {
        /** @type {any} */ let page = null, held = null;
        const hide = (ev) => { try { const r = !page && readersOf(b).find((x) => x._iframe && x._iframe.contentWindow && x._iframe.contentWindow.document === ev.target); if (r && /reader\/reader\.html/.test(String(ev.target.location.href))) { page = ev.target; held = r; ev.stopImmediatePropagation(); } } catch (e) {} };
        win.addEventListener("DOMContentLoaded", hide, true);
        const t0 = Date.now();
        try {
            ZT.select(tabOf(b).id);
            assert.isOk(await wvT.waitFor(() => page, 5000, 20), "fixture: its page, kept from Zotero");
        }
        finally { win.removeEventListener("DOMContentLoaded", hide, true); }
        return { reader: held, give: () => held._handleLoad({ target: page }), at: (ms) => wvT.sleep(Math.max(0, t0 + ms - Date.now())) };
    }

    it("2 s late, its tab selected 5 s before it was unloaded: that select's own look does not load it a second time", async function () {
        ZT.select(tabOf(a).id);
        await close();
        for (const it of [a, b]) await Z.Reader.open(it.id, null, { openInWindow: false });
        const t0 = Date.now();
        assert.isOk(await wvT.waitFor(() => (readersOf(b).some(whole) && readersOf(a).some(whole) ? true : null), 30000, 50), "fixture: readers that work");
        ZT.select(tabOf(a).id);
        ZT.unload(tabOf(b).id);
        assert.isOk(await wvT.waitFor(() => (!readersOf(b).length ? true : null), 10000, 50), "fixture: b's reader gone");
        await wvT.sleep(Math.max(0, t0 + 5000 - Date.now()));
        const late = await selectLate();
        await late.at(2000);
        assert.deepEqual(state(), { type: "reader-loading", readers: ["empty"], frames: 1, found: "empty" }, "waiting for its page, alone in its tab");
        late.give();
        await wvT.waitFor(() => (state().found === "whole" && state().type === "reader" ? true : null), 10000, 50);
        assert.deepEqual(state(), ONE);
    });

    it("7.5 s late, within Zotero's own limit: it is not loaded a second time", async function () {
        const late = await selectLate();
        await late.at(7500);
        assert.deepEqual(state(), { type: "reader-loading", readers: ["empty"], frames: 1, found: "empty" }, "waiting for its page, alone in its tab");
        late.give();
        await wvT.waitFor(() => (state().found === "whole" && state().type === "reader" ? true : null), 10000, 50);
        assert.deepEqual(state(), ONE);
        assert.strictEqual(readersOf(b)[0], late.reader, "the reader that waited");
    });

    it("its page there, Zotero still at its start 16.5 s after: it is not loaded a second time", async function () {
        const late = await selectLate();
        // What Zotero awaits between the page's arrival and the end of its own start (reader.js _open, 10 and 11).
        let go, asked = false; const was = late.reader._getReadAloudEnabledVoices;
        late.reader._getReadAloudEnabledVoices = function () { asked = true; return new Promise((r) => { go = r; }).then(() => was.call(this)); };
        late.give();
        assert.isOk(await wvT.waitFor(() => (asked ? true : null), 5000, 20), "fixture: Zotero held at its start");
        await late.at(16500);
        assert.deepEqual(state(), { type: "reader-loading", readers: ["empty"], frames: 1, found: "empty" }, "its reader alone, still starting");
        go();
        await wvT.waitFor(() => (state().found === "whole" && state().type === "reader" ? true : null), 10000, 50);
        assert.deepEqual(state(), ONE);
        assert.strictEqual(readersOf(b)[0], late.reader, "the reader that waited");
    });

    it("never: once Zotero has given it up, the tab gets a new reader in the place of the dead one", async function () {
        const late = await selectLate();
        await wvT.waitFor(() => { const s = state(); return s.type === "reader" && s.readers.includes("whole") ? true : null; }, 30000, 100);
        assert.deepEqual(state(), ONE);
        assert.notStrictEqual(readersOf(b)[0], late.reader, "a new one");
        assert.strictEqual(ZT.selectedID, tabOf(b).id, "and its tab is selected again");
    });
});
