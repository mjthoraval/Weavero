/* global describe, it, before, beforeEach, after, assert, Zotero, wvT */

// Zotero gives a reader's page 1000 turns of 10 ms and never tries again (reader.js _waitForReader). Weavero's look at a
// tab stuck at loading (tabs.ts, the select wrap) loaded it again 6 s after its select, while Zotero still waited: two
// readers in one tab, the first without its page, and Zotero.Reader.getByTabID gives the first. Found from a red of
// GitHub's macOS (26 Dec, split-panes 19, 20, 21, 21b), whose cases and words a withheld page gives on Linux; the Mac's
// own log does not say whether the second reader was there. Real opens, the page kept from Zotero as each case says.
// The same for a load slow before its reader is made (29 Dec 2026): it was loaded again 6 s after the select, and both came.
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

    it("its page there, and Zotero's start fails: about a minute later the tab is loaded once more, and works", async function () {
        const late = await selectLate(); let failed = 0;
        late.reader._getReadAloudEnabledVoices = async function () { failed++; throw new Error("wv-test: the start fails"); };
        late.give();
        assert.isOk(await wvT.waitFor(() => (failed ? true : null), 5000, 20), "fixture: the start failed");
        // The minute counts from the first look, 6 s after the select: 45 s of it are taken off here.
        if (await wvT.waitFor(() => late.reader._wvStartSeen || null, 9000, 50)) late.reader._wvStartSeen -= 45000;
        await late.at(14000);
        assert.deepEqual(state(), { type: "reader-loading", readers: ["empty"], frames: 1, found: "empty" }, "not yet: a start may be slow");
        await wvT.waitFor(() => { const s = state(); return s.type === "reader" && s.readers.includes("whole") ? true : null; }, 25000, 100);
        assert.deepEqual(state(), ONE);
        assert.notStrictEqual(readersOf(b)[0], late.reader, "a new one");
        assert.strictEqual(ZT.selectedID, tabOf(b).id, "and its tab is selected again");
    });

    it("begun before Weavero was there, Zotero 17 s at its wait for the page: it is not loaded a second time", async function () {
        const p = Z.Weavero.plugin, mine = Z.Reader.open, native = Z.Reader._wvMwOrigOpen; let held = null;
        assert.isFunction(native, "fixture: Zotero's own open");
        p._wvUnwireRestoreTracing(win);
        Z.Reader.open = /** @this {any} */ async function (...args) {
            const r = await native.apply(this, args);
            if (r && !held) { held = r; const was = r._waitForReader; r._waitForReader = async function () { await wvT.sleep(17000); return was.call(this); }; }   // fixed-wait: the slow page itself
            return r;
        };
        try {
            ZT.select(tabOf(b).id);
            assert.isOk(await wvT.waitFor(() => held, 5000, 20), "fixture: its reader");
        }
        finally {
            Z.Reader.open = mine; p._wvWireRestoreTracing(win);
            // Put back, the tracing stands over the last-view guard on Zotero_Tabs.close; at a start it is under it. The guard goes on
            // again after it, so the window is left as it was found: window-unwire.spec.js compares the layers in their order.
            p._wvUnwireMainEntry(win, "last-view-close-guard"); p._wvWireMainEntry(win, "last-view-close-guard");
        }
        await wvT.sleep(13000);   // fixed-wait: past the looks at 6 s and 12 s
        assert.deepEqual([tabOf(b).type, readersOf(b).length, readersOf(b)[0] === held], ["reader-loading", 1, true], "its reader alone, still waiting");
        await wvT.waitFor(() => (state().found === "whole" && state().type === "reader" ? true : null), 20000, 50);
        assert.deepEqual(state(), ONE);
        assert.strictEqual(readersOf(b)[0], held, "the reader that waited");
    });

    it("never: once Zotero has given it up, the tab gets a new reader in the place of the dead one", async function () {
        // Zotero gives up after 1000 rests of 10 ms, each longer on a slow computer (GitHub's Mac, 2027-01-01: still waiting after 30 s).
        const t0 = Date.now();
        for (let i = 0; i < 50; i++) await Zotero.Promise.delay(10);
        const rests = Math.min(100000, 1000 * (Date.now() - t0) / 50);
        const late = await selectLate();
        await wvT.waitFor(() => { const s = state(); return s.type === "reader" && s.readers.includes("whole") ? true : null; }, Math.max(30000, Math.round(1.5 * rests) + 10000), 100);
        assert.deepEqual(state(), ONE);
        assert.notStrictEqual(readersOf(b)[0], late.reader, "a new one");
        assert.strictEqual(ZT.selectedID, tabOf(b).id, "and its tab is selected again");
    });

    /** `host.open` kept waiting `ms` for the first call that names a tab, then as it is; `calls()`: how many named one. */
    function heldOpen(host, ms) {
        const was = host.open; let n = 0;
        const mine = /** @this {any} */ async function (...args) { if (args[2] && args[2].tabID && ++n === 1) await wvT.sleep(ms); return was.apply(this, args); };   // fixed-wait: the slow load itself
        host.open = mine;
        return { calls: () => n, off: () => { if (host.open === mine) host.open = was; } };
    }
    /** One reader that works, and none left once the tab is unloaded: a second one used to stay, dead, first in Zotero's list. */
    async function oneThenNone() {
        await wvT.waitFor(() => (state().found === "whole" && state().type === "reader" ? true : null), 15000, 50);
        await wvT.sleep(2000);   // fixed-wait: a second load's reader, if one had been started
        assert.deepEqual(state(), ONE);
        ZT.select(tabOf(a).id);
        ZT.unload(tabOf(b).id);
        await wvT.waitFor(() => (!readersOf(b).length ? true : null), 5000, 50);
        assert.strictEqual(readersOf(b).length, 0, "its tab unloaded, no reader stays behind");
    }

    it("a load 1.5 s long, 5.7 s after an earlier select of its tab: that select's own look does not load it a second time", async function () {
        const t0 = Date.now();
        ZT.select(tabOf(b).id);
        assert.isOk(await wvT.waitFor(() => (state().found === "whole" && state().type === "reader" ? true : null), 5000, 20), "fixture: loaded");
        ZT.select(tabOf(a).id);
        ZT.unload(tabOf(b).id);
        assert.isOk(await wvT.waitFor(() => (!readersOf(b).length ? true : null), 5000, 20), "fixture: b's reader gone");
        await wvT.sleep(Math.max(0, t0 + 5700 - Date.now()));
        const held = heldOpen(Z.Reader, 1500);
        try { ZT.select(tabOf(b).id); await wvT.sleep(3000); }   // fixed-wait: past the earlier select's look
        finally { held.off(); }
        assert.strictEqual(held.calls(), 1, "loads started");
        await oneThenNone();
    });

    it("a load 7.5 s long before its reader is made: it is not loaded a second time", async function () {
        const held = heldOpen(Z.Reader, 7500);
        try { ZT.select(tabOf(b).id); await wvT.sleep(9000); }   // fixed-wait: past the look at 6 s, and the load's end
        finally { held.off(); }
        assert.strictEqual(held.calls(), 1, "loads started");
        await oneThenNone();
    });

    it("a load that waits 20 s for its library's items: it is not loaded a second time", async function () {
        const lib = /** @type {any} */ (Zotero.Libraries.get(b.libraryID)), asked = [];
        // Others ask for the library's items too (Weavero's indexes, a list drawn): who asked is kept, and a load is Zotero's own open.
        lib.waitForDataLoad = async function (...args) { asked.push(String(new Error().stack).split("\n").slice(1, 6).join(" < ")); await wvT.sleep(20000); return Object.getPrototypeOf(lib).waitForDataLoad.apply(this, args); };   // fixed-wait: the slow library itself
        try { ZT.select(tabOf(b).id); await wvT.sleep(19000); }   // fixed-wait: three looks go by
        finally { delete lib.waitForDataLoad; }
        const loads = asked.filter((x) => /\bopen@[^<]*reader\.js/.test(x.split(" < ")[0])), others = asked.filter((x) => !loads.includes(x));
        if (others.length) /** @type {any} */ (globalThis).debug("[wv-test] late page: the library's items asked for by others: " + others.join(" || "));
        assert.strictEqual(loads.length, 1, "loads started; all who asked: " + asked.join(" || "));
        assert.deepEqual([tabOf(b).type, readersOf(b).length], ["reader-loading", 0], "still waiting");
        await oneThenNone();
    });

    it("a load that was refused: the tab is loaded once more, and works", async function () {
        const was = Z.Reader.open; let n = 0;
        const mine = /** @this {any} */ async function (...args) { if (args[2] && args[2].tabID && ++n === 1) throw new Error("wv-test: refused"); return was.apply(this, args); };
        Z.Reader.open = mine;
        try {
            ZT.select(tabOf(b).id);
            await wvT.waitFor(() => (n > 1 ? true : null), 20000, 50);
        }
        finally { if (Z.Reader.open === mine) Z.Reader.open = was; }
        assert.strictEqual(n, 2, "loads started");
        await oneThenNone();
    });

    it("its file not there at the select, and back 2 s later: the tab is loaded once more, and works", async function () {
        const item = /** @type {any} */ (Zotero.Items.get(b.id)), t0 = Date.now(); let refused = 0;
        const own = item.getFilePathAsync;
        item.getFilePathAsync = async function (...args) { if (Date.now() - t0 < 2000) { refused++; return false; } return own.apply(this, args); };
        try {
            ZT.select(tabOf(b).id);
            await wvT.waitFor(() => (state().found === "whole" && state().type === "reader" ? true : null), 30000, 50);
        }
        finally { delete item.getFilePathAsync; }
        assert.isAbove(refused, 0, "fixture: Zotero was refused the file");
        await oneThenNone();
    });

    it("its file 8 s slow to answer, its tab selected twice within a second: two looks close together do not load it a second time", async function () {
        const item = /** @type {any} */ (Zotero.Items.get(b.id)), own = item.getFilePathAsync, held = heldOpen(Z.Reader, 0), t0 = Date.now(); let slow = 0;
        item.getFilePathAsync = async function (...args) {
            if (Date.now() - t0 < 3000) { slow++; await wvT.sleep(Math.max(0, t0 + 8000 - Date.now())); }   // fixed-wait: the slow drive itself
            return own.apply(this, args);
        };
        try {
            for (const it of [b, a, b]) { ZT.select(tabOf(it).id); await wvT.sleep(300); }   // fixed-wait: a user's clicks
            await wvT.sleep(Math.max(0, t0 + 7500 - Date.now()));
            assert.deepEqual([tabOf(b).type, readersOf(b).length], ["reader-loading", 1], "fixture: still waiting for its file");
            await wvT.waitFor(() => (state().found === "whole" && state().type === "reader" ? true : null), 15000, 50);
        }
        finally { delete item.getFilePathAsync; held.off(); }
        assert.isAbove(slow, 0, "fixture: Zotero waited for the file");
        assert.strictEqual(held.calls(), 1, "loads started");
        await oneThenNone();
    });

    it("a second reader opened all the same into a tab that has one: the first stays, alone", async function () {
        ZT.select(tabOf(b).id);
        assert.isOk(await wvT.waitFor(() => (state().found === "whole" && state().type === "reader" ? true : null), 15000, 50), "fixture: loaded");
        const first = readersOf(b)[0];
        const got = await Z.Reader.open(b.id, null, { tabID: tabOf(b).id, allowDuplicate: true, openInWindow: false });
        assert.strictEqual(readersOf(b)[0], first, "the first stays");
        assert.strictEqual(got, first, "and is the one given to who asked");
        await oneThenNone();
    });

    it("a note's load 7.5 s long: it is not started a second time", async function () {
        const note = new Zotero.Item("note"); note.setNote("<p>wv-late-note</p>"); await note.saveTx();
        const N = /** @type {any} */ (Zotero.Notes), tab = () => ZT._tabs.find((x) => x.data && x.data.itemID === note.id);
        let held = null;
        try {
            const { id } = ZT.add({ type: "note-unloaded", title: "wv-late-note", data: { itemID: note.id }, select: false });
            held = heldOpen(N, 7500);
            ZT.select(id);
            await wvT.sleep(9000);   // fixed-wait: past the look at 6 s, and the load's end
            await wvT.waitFor(() => (tab().type === "note" ? true : null), 10000, 50);
            assert.deepEqual([held.calls(), tab().type, win.document.getElementById(id).querySelectorAll("note-editor").length], [1, "note", 1], "loads started, the tab, its editors");
        }
        finally {
            if (held) held.off();
            if (tab()) { ZT.select(tabOf(a).id); ZT.close(tab().id); }
            await wvT.erase(note);
        }
    });
});
