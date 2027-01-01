/* global describe, it, before, after, assert, Zotero, Services, PathUtils, IOUtils, wvT */

// The figures, tables and equations of an open PDF are looked for once, for its page and its Outline tab together, a few milliseconds at a time
// (modules/preview-figure.ts _wvDocKnown; objslice373, 2026-12-31). Before, each did it for itself and in one piece. What is found is the unit
// tests' (test/unit/doc-steps.unit.ts); here a real reader, its structure planted (`_wvOlvRead` on the instance): an invented book of 300 pages,
// more than the PDF has, so that its reading is long.

describe("Weavero \u2014 a PDF's figures are looked for once, in short steps", function () {
    this.timeout(180000);
    const VIEW = "extensions.zotero.weavero.outlineView";
    let wv, att, viewWas;
    const own = {};
    /** `name` of the plugin replaced until the case ends. */
    const plant = (name, fn) => { if (!(name in own)) own[name] = [Object.hasOwn(wv, name), wv[name]]; wv[name] = fn; };
    const back = () => { for (const [k, [had, was]] of Object.entries(own)) { if (had) wv[k] = was; else delete wv[k]; delete own[k]; } };

    function book(pages) {
        const node = (type, box, text, more) => Object.assign({ type, anchor: { pageRects: [box] }, content: [{ text }] }, more), side = { flowClass: "auxiliary" }, content = [];
        for (let p = 0; p < pages; p++) {
            content.push(node("heading", [p, 72, 728, 400, 745], (p + 1) + ". Part " + (p + 1)));
            for (let k = 0; k < 9; k++) content.push(node("paragraph", [p, 72, 680 - 40 * k, 540, 710 - 40 * k], "Drops falling on soft solids spread or bounce, as in figure " + (1 + ((p + k) * 3) % pages) + ". We compare them with equation (2." + (1 + ((p + k) * 5) % pages) + ") of the gel."));
            content.push(node("math", [p, 200, 290, 530, 304], "a = b + c (2." + (p + 1) + ")", side));
            content.push(node("image", [p, 150, 120, 450, 280], "", side), node("caption", [p, 72, 100, 400, 112], "Figure " + (p + 1) + ". The set-up of run " + (p + 1) + ".", side));
        }
        return { content, catalog: { pages: Array.from({ length: pages }, () => ({ viewRect: [0, 0, 612, 792] })) } };
    }
    /** A stand-in among the open readers. */
    const stand = (nr) => ({ _instanceID: "wv-test-reading-" + nr, _internalReader: {} });
    const readers = () => /** @type {any[]} */ (Zotero.Reader._readers);
    const out = (r) => { const at = readers().indexOf(r); if (at >= 0) readers().splice(at, 1); };
    /** Longer than a step may last: the reading pauses here on the fastest computer, which has read a whole book in less. */
    const long = () => { const t0 = Date.now(); while (Date.now() - t0 < 20); };
    /** The reading of the stand-in `r`, with `read` for its structure. */
    const reading = (r, read) => {
        plant("_wvReaderAtt", () => ({ att, libraryID: att.libraryID, itemKey: att.key }));
        plant("_wvOutlineSdtStamp", async () => "wv-test-state");
        plant("_wvOlvSecsLater", () => {});
        plant("_wvOlvRead", read);
        if (!("_wvOlvDrawn" in own)) plant("_wvOlvDrawn", () => true);   // it has no page of its own
        return wv._wvPrevFigObjs(r);
    };

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        for (const m of ["_wvPrevFigObjs", "_wvOlvRead", "_wvOlvLoad", "_wvOlvSecsLater", "_wvOlvDrawn"]) wvT.method(m);
        viewWas = Zotero.Prefs.get(VIEW, true);
        Zotero.Prefs.set(VIEW, "section", true);
        att = await wvT.createTestPDFItem("wv-one-reading");
        assert.ok((await /** @type {any} */ (Zotero).SDT.getPack(att.id, { isPriority: true })).ok, "Zotero built its structure data");
    });
    after(async function () {
        back();
        if (viewWas === undefined) Zotero.Prefs.clear(VIEW, true); else Zotero.Prefs.set(VIEW, viewWas, true);
        await wvT.erase(att);
    });

    it("the window has its turn again and again while a book's figures are looked for", async function () {
        const r = stand("turns"), s = book(300);
        let turns = 0, text = -1, over = false;
        const turn = () => { turns++; if (!over) Services.tm.dispatchToMainThread(turn); };
        readers().push(r);
        try {
            const objs = await reading(r, async () => { Services.tm.dispatchToMainThread(turn); await wvT.sleep(30); text = turns; return s; });
            const had = turns - text;
            over = true;
            assert.lengthOf(objs.figures, 300);
            assert.lengthOf(objs.equations, 300);
            assert.isAtLeast(had, 5, "turns of the main thread between the structure and its figures");
            this.test.title += " (" + had + " turns)";
        }
        catch (e) {
            // Seen once, 2026-12-31, Zotero 10.0.11, cause unknown: where it was.
            if (/recursion/.test(String(e))) throw new Error(e + ", at " + String(/** @type {Error} */ (e).stack).split("\n").slice(0, 15).join(" < "));
            throw e;
        }
        finally { over = true; out(r); back(); }
    });

    it("the reader closes in the middle: the rest is not looked at, and nothing is given", async function () {
        const r = stand("closing"), s = book(300), all = s.content.length;
        let pulls = 0;
        s.content = new Proxy(s.content, { get: (t, k) => { if (typeof k === "string" && /^\d+$/.test(k) && ++pulls === 20) { out(r); long(); } return t[k]; } });
        readers().push(r);
        try {
            assert.isNull(await reading(r, async () => s));
            assert.isAtLeast(pulls, 20, "fixture: it had begun");
            assert.isBelow(pulls, all, "of " + all + " blocks");
        }
        finally { out(r); back(); }
    });

    // As it was before, and stays: this one was green on the code before, the three others red.
    it("who asks while it is being read waits for the same; a reading that failed is made again", async function () {
        const r = stand("twice"), s = book(3);
        let reads = 0;
        readers().push(r);
        try {
            const read = async () => { reads++; await wvT.sleep(50); if (reads === 1) throw new Error("wv-test: the file is held"); return s; };
            const failed = await Promise.allSettled([reading(r, read), wv._wvPrevFigObjs(r)]);
            assert.deepEqual([failed.map((x) => x.status), reads], [["rejected", "rejected"], 1]);
            const [a, b] = await Promise.all([wv._wvPrevFigObjs(r), wv._wvPrevFigObjs(r)]);
            assert.lengthOf(a.figures, 3);
            assert.strictEqual(a, b);
            assert.equal(reads, 2);
        }
        finally { out(r); back(); }
    });

    it("a reading that was stopped is made again for who asks next; one that gave nothing is not", async function () {
        const r = stand("stopped"), s = book(300), whole = s.content, inner = r._internalReader;
        let pulls = 0, reads = 0;
        // The reader has no page for a moment, as when Zotero makes it anew.
        s.content = new Proxy(whole, { get: (t, k) => { if (typeof k === "string" && /^\d+$/.test(k) && ++pulls === 20) { r._internalReader = null; long(); } return t[k]; } });
        readers().push(r);
        try {
            const read = async () => { reads++; return s; };
            assert.isNull(await reading(r, read), "fixture: stopped");
            assert.isBelow(pulls, whole.length, "fixture: in the middle");
            r._internalReader = inner;
            const objs = await wv._wvPrevFigObjs(r);
            assert.ok(objs, "asked again, by a preview or the page");
            assert.lengthOf(objs.figures, 300);
            assert.equal(reads, 2);
            // Another state of the file, of which Zotero has nothing to say.
            plant("_wvOutlineSdtStamp", async () => "wv-test-nothing");
            plant("_wvOlvRead", async () => { reads++; return null; });
            assert.deepEqual([await wv._wvPrevFigObjs(r), await wv._wvPrevFigObjs(r), reads], [null, null, 3], "read once, and nothing in it");
        }
        finally { out(r); back(); }
    });

    it("where the text stands cannot be read: the page keeps its figures, and the document is not read again for it", async function () {
        const r = stand("layout"), s = book(3), whole = s.content;
        let reads = 0, bad = false, doc = null;
        s.content = new Proxy(whole, { get: (t, k) => { if (bad) throw new Error("wv-test: a broken block"); return t[k]; } });
        readers().push(r);
        try {
            const first = reading(r, async () => { reads++; return s; });
            // The first stop after the figures: what comes then is the layout.
            plant("_wvOlvSecsLater", (_r, had) => { doc = had; had.objs.then(() => { bad = true; }); });
            const objs = await first;
            assert.lengthOf(objs.figures, 3);
            assert.equal(await doc.lay.then(() => "read", (e) => e.message), "wv-test: a broken block", "fixture: the layout alone fails");
            bad = false;
            assert.strictEqual(await wv._wvPrevFigObjs(r), objs);
            assert.equal(reads, 1);
        }
        finally { out(r); back(); }
    });

    // With the Outline tab open a book was read while its PDF loaded, and its first page came later for it (opening374, 2026-12-31).
    /** The third thing a reading is given: it is told how many blocks there are, and says when to begin. */
    const told = (s, begun = () => {}) => async (_id, _gone, wait) => { await wait(s.content.length); begun(); return s; };
    // A short one was read before its page came, and its tiles were there with it: they came half a second later when it waited too.
    it("a document of few blocks is read at once, before the reader has a page", async function () {
        const r = stand("short"), s = book(40);
        plant("_wvOlvDrawn", () => false);
        readers().push(r);
        try {
            const t0 = Date.now(), objs = await reading(r, told(s));
            assert.lengthOf(objs.figures, 40);
            assert.isBelow(Date.now() - t0, 3000, "ms, no page ever there");
        }
        finally { out(r); back(); }
    });

    // With the Outline tab open a book was read while its PDF loaded, and its first page came later for it (opening374, 2026-12-31).
    it("one of many blocks, or of a number not known, is not read before the reader has a page; then at once", async function () {
        for (const blocks of [undefined, NaN]) {
            const r = stand("long " + blocks), s = book(300);
            let drawn = false, begun = 0, objs = null;
            plant("_wvOlvDrawn", (x) => { assert.strictEqual(x, r); return drawn; });
            readers().push(r);
            try {
                const asked = reading(r, blocks === undefined ? told(s, () => begun++) : async (_id, _gone, wait) => { await wait(blocks); begun++; return s; }).then((o) => { objs = o; });
                await wvT.sleep(700);   // fixed-wait: that nothing happens
                assert.deepEqual([begun, objs], [0, null], "no page yet");
                drawn = true;
                assert.ok(await wvT.waitFor(() => begun === 1, 1000), "a page is there");
                await asked;
                assert.lengthOf(objs.figures, 300);
            }
            finally { out(r); back(); }
        }
    });

    it("a reader that closes while its reading waits for a page: nothing is read, and nobody waits for it", async function () {
        const r = stand("no page"), s = book(300);
        plant("_wvOlvDrawn", () => false);
        readers().push(r);
        let pulls = 0;
        s.content = new Proxy(s.content, { get: (t, k) => { if (typeof k === "string" && /^\d+$/.test(k)) pulls++; return t[k]; } });
        try {
            const asked = reading(r, told(s)), t0 = Date.now();
            await wvT.sleep(200);   // fixed-wait: it waits for its page
            out(r);
            assert.isNull(await asked);
            assert.isBelow(Date.now() - t0, 3000, "ms");
            assert.equal(pulls, 0);
        }
        finally { out(r); back(); }
    });

    it("a PDF's own structure says how many blocks it has before one is read", async function () {
        const s = await wv._wvOlvRead(att.id, () => false), at = [];
        assert.ok(s, "fixture");
        assert.isNull(await wv._wvOlvRead(att.id, () => at.length > 0, async (n) => { at.push(n); }), "closed meanwhile: not read");
        assert.deepEqual(at, [s.content.length]);
    });

    it("a tab in the background: a short PDF's figures come at once, its sections ten seconds later at most", async function () {
        const s = book(3);
        let reads = 0, looks = 0, reader = null;
        // As where no page is drawn. It is looked for every 50 ms: the ten seconds are 200 looks, counted here, for each rest is longer on a
        // busy computer (GitHub's Mac, 2027-01-01: no sections 13 s later, and nothing wrong).
        plant("_wvOlvDrawn", (r) => { if (r && r.itemID === att.id) looks++; return false; });
        plant("_wvOlvRead", async (id) => { if (id === att.id) reads++; return s; });
        const front = Zotero.getMainWindow().Zotero_Tabs.selectedID;
        try {
            await Zotero.Reader.open(att.id, undefined, { openInBackground: true, allowDuplicate: true });
            assert.ok(await wvT.waitFor(() => { reader = readers().find((x) => x.itemID === att.id && x._internalReader); return !!reader; }, 30000), "the reader");
            assert.equal(Zotero.getMainWindow().Zotero_Tabs.selectedID, front, "fixture: behind");
            const t0 = Date.now(), objs = await wv._wvPrevFigObjs(reader);
            assert.lengthOf(objs.figures, 3);
            assert.isBelow(Date.now() - t0, 5000, "ms");
            const b = wvT.budget(40000);
            let o = objs;
            while (!(o && o.sections) && !b.over()) { await wvT.sleep(50); o = await wv._wvPrevFigObjs(reader); }
            assert.ok(o && o.sections, "the sections, after " + looks + " looks");
            assert.isAtMost(looks, 200, "looks for a page, 50 ms apart");
            assert.equal(reads, 1);
        }
        finally { back(); if (reader) wvT.closeReaderTab(reader); await wvT.sleep(500); }   // fixed-wait: the closed tab's reader lets go of its file
    });

    // The reference list unpacked the whole structure in one piece: 181 to 204 ms of the window's time at 300 pages (opening374, 2026-12-31).
    it("the reference list takes the structure a part at a time, never in one piece", async function () {
        const s = book(6), SDT = /** @type {any} */ (Zotero).SDT, starts = [0], was = ["getPack", "getReader"].map((k) => /** @type {[string, boolean, any]} */ ([k, Object.hasOwn(SDT, k), SDT[k]]));
        while (starts[starts.length - 1] < s.content.length) starts.push(Math.min(s.content.length, starts[starts.length - 1] + 10));
        let whole = 0, parts = 0;
        const pack = { header: { schemaVersion: "1.0" }, index: { chunkBlockStarts: starts }, getMetadata: async () => ({}), getCatalog: async () => s.catalog,
            getBlocks: async (a, b) => { parts++; return s.content.slice(a, b + 1); }, materialize: async () => { whole++; return s; } };
        plant("_wvRefsKeptList", async () => null);
        wv._wvRefsForget(att.id);
        try {
            SDT.getPack = undefined;   // then the pack is asked of getReader (lib/sdt.ts)
            SDT.getReader = async () => pack;
            assert.lengthOf(await wv._wvRefsEntries(att.id), 0, "it has no list");
            assert.deepEqual([whole, parts], [0, starts.length - 1]);
        }
        finally {
            for (const [k, own1, f] of was) { if (own1) SDT[k] = f; else delete SDT[k]; }
            back();
            wv._wvRefsForget(att.id);
        }
    });

    it("one reading for the page and the Outline tab of an open PDF; both have the figures", async function () {
        const s = book(4);
        let reads = 0, reader = null;
        plant("_wvOlvRead", async (id) => {
            if (id === att.id) reads++;
            await wvT.sleep(50);
            return s;
        });
        try {
            reader = await wvT.openReaderTab(att.id);
            assert.ok(reader, "the reader");
            reader._internalReader.toggleSidebar(true);
            reader._internalReader.setSidebarView("outline");
            const tile = () => reader._iframeWindow.document.querySelector(".wv-olv-tab[data-view=figure]");
            assert.ok(await wvT.waitFor(() => { const t = tile(); return !!t && !t.hidden && !t.hasAttribute("data-reading"); }, 30000), "the Outline tab has them");
            assert.equal(tile().querySelector(".wv-olv-count").textContent, "4");
            assert.lengthOf((await wv._wvPrevFigObjs(reader)).figures, 4);
            assert.equal(reads, 1, "readings of the structure");
        }
        finally { back(); if (reader) wvT.closeReaderTab(reader); await wvT.sleep(500); }   // fixed-wait: the closed tab's reader lets go of its file
    });
});
