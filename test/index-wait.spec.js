/* global describe, it, before, after, beforeEach, assert, Zotero, wvT */

// The library's reference index cannot be built: one wait for every part that asks for it, longer after each failure, over at
// once when a file is added or the user asks (idxwait355, 2026-12-27: Cited By started a build every 2 s, without end).
describe("Weavero — the reference index not to be built: one wait for all who ask", function () {
    this.timeout(120000);
    let wv, paper, had, own, builds, bad;
    const made = [];

    /** `go` with Crossref answering nothing. */
    const mute = async (go) => {
        const o = Object.prototype.hasOwnProperty.call(wv, "_wvRefsOnlineFetch"), was = wv._wvRefsOnlineFetch;
        wv._wvRefsOnlineFetch = async () => null;
        try { await go(); }
        finally { if (o) wv._wvRefsOnlineFetch = was; else delete wv._wvRefsOnlineFetch; }
    };
    /** The user's press on the References section's online line. */
    const press = () => mute(async () => {
        const doi = "10.5555/wvt-index-wait", box = Zotero.getMainWindow().document.createElementNS("http://www.w3.org/1999/xhtml", "div");
        wv._wvRefsOnlineDraw(box, { wvOnline: doi });
        /** @type {HTMLElement} */ (box.querySelector(".wv-refs-online-go")).click();
        assert.ok(await wvT.waitFor(() => { const st = wv._wvRefsOnlineOf(doi); return st && !st.busy; }, 5000, 5), "Crossref was asked");
    });
    /** Asked until it is not built any more: the wait has begun. */
    const fail = async () => {
        bad = true;
        for (let i = 0; i < 6; i++) await wv._wvRefsIndexEnsure();
        const n = builds;
        assert.isNull(await wv._wvRefsIndexEnsure());
        return n;
    };

    before(async function () {
        wv = wvT.plugin();
        for (const m of ["_wvRefsIndexEnsure", "_wvRefsLoad", "_wvCbPass", "_wvCbOn", "_wvCbLoad", "_wvRefsOnlineGo", "_wvRefsOnlineDraw", "_wvRefsOnlineOf"]) wvT.method(m);
        assert.isTrue(wv._wvCbOn(), "Cited By is on");
        made.push(paper = await wvT.createItem("journalArticle", { title: "WVIXW a paper of Mette-Jane Thoranel" }));
        assert.isOk(await wv._wvRefsIndexEnsure());
        await wv._wvCbLoad();
        own = Object.prototype.hasOwnProperty.call(wv, "_wvRefsLoad"); had = wv._wvRefsLoad;
        wv._wvRefsLoad = async function (ix, ids, ...more) {
            if (ids === null) { builds++; if (bad) throw new Error("wvT: the library cannot be read"); }
            return had.call(this, ix, ids, ...more);
        };
    });
    beforeEach(async function () {
        // Whatever failed before is forgotten: the index built once.
        bad = false; builds = 0;
        wv._wvRefsIx = null;
        await press();
        assert.isOk(await wv._wvRefsIndexEnsure(), "the index, before");
        wv._wvRefsIx = null; builds = 0;
    });
    after(async function () {
        if (wv && had) {
            bad = false;
            await press();
            await wv._wvRefsIndexEnsure();
            if (own) wv._wvRefsLoad = had; else delete wv._wvRefsLoad;
        }
        await wvT.erase(...made);
    });

    it("Cited By with a change of the library to take: no build every 2 s; the index readable again, it comes by itself", async function () {
        bad = true;
        wv._wvCbChanged = new Set([...(wv._wvCbChanged || []), paper.id]);
        await wv._wvCbPass("wvT", undefined, true);
        assert.isAtLeast(builds, 1, "it asked");
        await wvT.sleep(9000);   // fixed-wait: how often it asks in that time
        // Asked at 0 s and 2 s, then once more at 27 s.
        assert.isAtMost(builds, 3, "the index built again and again");
        bad = false;
        assert.ok(await wvT.waitFor(() => wv._wvRefsIx, 40000, 50), "built with nobody asking, builds " + builds);
        assert.ok(await wvT.waitFor(() => !(wv._wvCbChanged && wv._wvCbChanged.has(paper.id)), 20000, 50), "the change is taken");
    });

    it("failed once, as at a start of Zotero that goes wrong: nobody waits longer than before", async function () {
        const load = wv._wvRefsLoad, once = () => {
            let first = true;
            wv._wvRefsIx = null;
            wv._wvRefsLoad = function (ix, ids, ...more) {
                if (ids === null && first) { first = false; return Promise.reject(new Error("wvT: failed once")); }
                return load.call(this, ix, ids, ...more);
            };
        };
        try {
            once();
            assert.isNull(await wv._wvRefsIndexEnsure());
            assert.isOk(await wv._wvRefsIndexEnsure(), "the next to ask builds at once");
            once();
            wv._wvCbChanged = new Set([...(wv._wvCbChanged || []), paper.id]);
            await wv._wvCbPass("wvT", undefined, true);
            assert.isNull(wv._wvRefsIx || null);
            const t0 = Date.now();
            assert.ok(await wvT.waitFor(() => wv._wvRefsIx, 10000, 20), "Cited By asks again by itself");
            globalThis.debug("[wv-test] index-wait: failed once, back after " + (Date.now() - t0) + " ms");
            assert.isBelow(Date.now() - t0, 5000, "2 s, and the build");
        }
        finally { wv._wvRefsLoad = load; }
    });

    it("everyone who asks shares it: in the wait nobody builds; the user's press ends it, the next to ask builds", async function () {
        const n = await fail();
        assert.isAtMost(n, 2, "six asked, one after the other");
        assert.isNull(wv._wvRefsIndexNow());
        assert.equal(builds, n);
        bad = false;
        await press();
        assert.isOk(await wv._wvRefsIndexEnsure(), "after the press");
        assert.equal(builds, n + 1);
    });

    it("Crossref asked for the lists of many papers, one after the other: the wait goes on, no build for each", async function () {
        const n = await fail();
        await mute(async () => {
            for (const k of ["a", "b", "c"]) {
                await wv._wvRefsOnlineGo("10.5555/wvt-index-wait-" + k);
                assert.isNull(await wv._wvRefsIndexEnsure());
            }
        });
        assert.equal(builds, n, "builds for three papers");
    });

    it("a file added ends it; an item without a file does not", async function () {
        const n = await fail();   // a wait of 20 s from here
        bad = false;
        made.push(await wvT.createItem("journalArticle", { title: "WVIXW no file" }));
        assert.isNull(await wv._wvRefsIndexEnsure(), "an item alone");
        assert.equal(builds, n);
        made.push(await wvT.createTestPDFItem("wv-index-wait", { parentItemID: paper.id }));
        assert.ok(await wvT.waitFor(() => wv._wvRefsIndexNow(), 5000, 50), "after the file");
    });
});
