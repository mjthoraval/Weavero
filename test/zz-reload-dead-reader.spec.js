/* global describe, it, before, after, assert, Zotero, ChromeUtils, wvT */

// GitHub, macOS, Zotero 11, 25 Dec: every restart of Weavero in one run took nearly a minute. Zotero gives a reader's
// page 1000 turns of 10 ms and never tries again (reader.js _waitForReader); such a reader stays in its list, its tab
// empty. Weavero's start waited for each open reader before its windows: 10 s and more without its buttons, columns and
// menus (on Linux, both Zoteros). A reader without a page is now left to wire itself. Real reloads.
describe("Weavero — a reader that never started does not hold Weavero's start", function () {
    this.timeout(180000);
    const Z = /** @type {any} */ (Zotero);
    const wv = () => /** @type {any} */ (wvT.plugin());
    let addon, win, good, dead;
    const tabOf = (it) => win.Zotero_Tabs._tabs.find((x) => x.data && x.data.itemID === it.id);
    const readerOf = (it) => Z.Reader._readers.find((r) => r.itemID === it.id) || null;
    /** Weavero's record of `it`'s reader: wired, not only claimed. */
    const wired = (it) => { const r = readerOf(it), o = r && wv()._readerObservers.get(r); return !!o && !o.pending; };

    before(async function () {
        wvT.method("_wvInitOpenReaders");
        const { AddonManager } = ChromeUtils.importESModule("resource://gre/modules/AddonManager.sys.mjs");
        addon = await AddonManager.getAddonByID("weavero@mjthoraval");
        if (!addon) wvT.absent("the Weavero add-on in AddonManager");
        win = Zotero.getMainWindow();
        good = await wvT.createTestPDFItem("wv-dr-good");
        dead = await wvT.createTestPDFItem("wv-dr-dead");
    });

    /** Neither PDF open (a case tried again starts from nothing too). */
    async function close() {
        for (const it of [good, dead]) { const t = it && tabOf(it); if (t) win.Zotero_Tabs.close(t.id); }
        await wvT.waitFor(() => (![good, dead].some((it) => it && readerOf(it)) ? true : null), 10000, 50);
    }
    beforeEach(close);
    after(async function () { await close(); await wvT.erase(good, dead); });

    async function openGood() {
        await Z.Reader.open(good.id, null, { openInWindow: false });
        assert.isOk(await wvT.waitFor(() => (wired(good) ? true : null), 30000, 50), "fixture: a reader that works");
    }
    /** The second PDF open, its page kept from Zotero: the page. */
    async function openDead() {
        /** @type {any} */ let page = null;
        // Its own page only: Zotero loads the same address for frames of no open reader too, now and then before this one.
        const hide = (ev) => { try { if (!page && ev.target === readerOf(dead)._iframe.contentWindow.document && /reader\/reader\.html/.test(String(ev.target.location.href))) { page = ev.target; ev.stopImmediatePropagation(); } } catch (e) {} };
        win.addEventListener("DOMContentLoaded", hide, true);
        try {
            await Z.Reader.open(dead.id, null, { openInWindow: false });
            assert.isOk(await wvT.waitFor(() => page, 20000, 50), "fixture: its page, kept from Zotero");
        }
        finally { win.removeEventListener("DOMContentLoaded", hide, true); }
        assert.isTrue(!readerOf(dead)._iframeWindow, "fixture: a reader without its page");
        return page;
    }
    async function restart() {
        Z._weaveroReady = false;
        await addon.reload();
        assert.isOk(await wvT.waitFor(() => (Z._weaveroReady === true && wv() ? true : null), 60000, 50), "Weavero again");
    }
    /** All of ours in a reader: the names in its two pages, the keys of its record. */
    function ours(it) {
        const doc = readerOf(it)._iframeWindow.document, inner = doc.querySelector("iframe"), names = new Set();
        for (const d of [doc, inner && inner.contentDocument]) for (const e of d ? d.querySelectorAll("*") : [])
            for (const n of [e.id, ...e.classList]) if (/^(wv|weavero)/.test(n)) names.add((d === doc ? "page " : "view ") + n);
        return { names: [...names].sort(), record: Object.keys(wv()._readerObservers.get(readerOf(it))).sort() };
    }

    it("the start goes on, the readers that have their page are wired in it, the late one once its page comes", async function () {
        await openGood();
        const page = await openDead();
        await restart();
        const step = wv()._wvInitTimes.find((x) => x[0] === "phase 5 open readers");
        assert.isOk(step, "the step's time");
        assert.isBelow(step[1], 5000, "the open readers do not hold the start: " + JSON.stringify(wv()._wvInitTimes.filter((x) => x[1] > 300)));
        assert.isTrue(wired(good), "the reader that works is wired when Weavero is ready");
        assert.isFalse(wired(dead), "fixture: the other one is not");
        readerOf(dead)._handleLoad({ target: page });
        assert.isOk(await wvT.waitFor(() => (wired(dead) ? true : null), 40000, 100), "wired once its page has come");
    });

    it("a page that comes 8 s late, after a restart: the reader has all that one in time has", async function () {
        await openGood();
        const t0 = Date.now(), page = await openDead();
        await restart();
        await wvT.sleep(Math.max(0, 8000 - (Date.now() - t0)));   // fixed-wait: still inside Zotero's own 10 s
        assert.isFalse(wired(dead), "fixture: no page yet");
        readerOf(dead)._handleLoad({ target: page });
        assert.isOk(await wvT.waitFor(() => (wired(dead) ? true : null), 40000, 50), "wired once its page has come");
        const same = () => { try { return JSON.stringify(ours(dead)) === JSON.stringify(ours(good)); } catch (e) { return false; } };
        for (const it of [good, dead]) { win.Zotero_Tabs.select(tabOf(it).id); await wvT.waitFor(() => (same() ? true : null), 8000, 100); }
        assert.include(ours(good).names, "page wv-reader-filter-btn", "fixture: the funnel is among them");
        assert.deepEqual(ours(dead), ours(good));
    });

    it("a page that never comes: a second restart leaves nothing of the first instance at it", async function () {
        await openGood();   // the first reader opened is given a page Zotero had ready: not the one kept away here
        await openDead();
        await restart();
        const one = wv(), r = readerOf(dead);
        assert.isOk(await wvT.waitFor(() => (one._readerObservers.get(r) ? true : null), 10000, 50), "fixture: the first instance waits for the page");
        await restart();
        assert.isTrue(wv() !== one, "fixture: another instance");   // plain values: an instance in a failure cannot be printed
        let calls = 0;
        one._setupReaderObserver = async () => { calls++; };
        assert.isTrue(one._pollInterval === null, "its search for new readers has ended");
        assert.isOk(await wvT.waitFor(() => (!one._readerObservers.get(r) ? true : null), 60000, 100), "its wait ends, the reader let go");
        await wvT.sleep(5000);   // fixed-wait: two rounds of the search, had it gone on
        assert.strictEqual(calls, 0, "never taken up again by the first instance");
        assert.isTrue(one._readerObservers.get(r) === undefined, "nothing of it at the reader");
    });
});
