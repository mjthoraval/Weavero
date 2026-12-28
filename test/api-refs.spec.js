/* global describe, it, before, after, assert, Zotero, PathUtils, IOUtils, wvT */

// Zotero.Weavero.api getReferences and getCitedBy (src/modules/plugin-api-refs.ts, src/lib/api-refs.ts; docs/plugin-api.md,
// "References and citing papers"; the Weavero master, 2026-12-27): what Weavero keeps of a paper's references and of the papers
// citing it, as plain data. The shapes and the rules of a work are in test/unit/api-refs.unit.ts; here, that the calls find what is
// kept, and that they ask nothing and read no PDF.
//
// The fixture, in My Library: X and Y; Q, whose PDF (never opened) lists [1] X, [2] Y, [3] W, a work not in the library; N, a paper
// with nothing. Invented works only.

describe("Weavero — public API: getReferences and getCitedBy", function () {
    this.timeout(240000);
    const made = [], WORK = ["authors", "authorsComplete", "doi", "ids", "journal", "pages", "title", "volume", "year"];
    const plain = (v) => JSON.parse(JSON.stringify(v)), ref = (it) => ({ groupID: null, key: it.key });
    const ISO = /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/, NO_ITEM = { groupID: null, key: "ZZZZ2345" };
    const X_DOI = "10.5555/wv-api-x", Y_DOI = "10.5555/wv-api-y";
    let wv, api, X, Y, Q, Qpdf, N, note, asked = [], undo = [];

    function fixturePDF(entries) {
        const esc = s => s.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
        const line = (x, y, size, text) => "BT /F1 " + size + " Tf " + x + " " + y + " Td (" + esc(text) + ") Tj ET\n";
        const p1 = line(72, 740, 14, "WV-TEST a paper that cites") + line(72, 700, 10, "We study drops and films, as others did before us [1, 2].") + line(72, 686, 10, "The experiments follow the methods of earlier work [3].");
        let p2 = line(72, 740, 12, "References"), y = 715;
        entries.forEach(([a, c], i) => { p2 += line(72, y, 9, "[" + (i + 1) + "]") + line(90, y, 9, a) + line(90, y - 11, 9, c); y -= 26; });
        const page = (n) => "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 5 0 R >> >> /Contents " + n + " 0 R >>";
        const objs = ["<< /Type /Catalog /Pages 2 0 R >>", "<< /Type /Pages /Kids [3 0 R 4 0 R] /Count 2 >>", page(6), page(7), "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>",
            ...[p1, p2].map(p => "<< /Length " + p.length + " >>\nstream\n" + p + "endstream")];
        let body = "%PDF-1.4\n", x = "xref\n0 " + (objs.length + 1) + "\n0000000000 65535 f \n";
        objs.forEach((o, i) => { x += String(body.length).padStart(10, "0") + " 00000 n \n"; body += (i + 1) + " 0 obj\n" + o + "\nendobj\n"; });
        return body + x + "trailer\n<< /Size " + (objs.length + 1) + " /Root 1 0 R >>\nstartxref\n" + body.length + "\n%%EOF\n";
    }
    async function article(fields, first, last) {
        const it = await wvT.createItem("journalArticle", fields);
        it.setCreators([{ creatorType: "author", firstName: first, lastName: last }, { creatorType: "editor", firstName: "Ed", lastName: "Itor" }]);
        await it.saveTx();
        made.push(it);
        return it;
    }
    async function until(fn, ms) {
        for (const end = Date.now() + ms; Date.now() < end; await wvT.sleep(200)) if (await fn()) return true;   // fixed-wait: between two looks (wvT.waitFor awaits no promise)
        return false;
    }
    async function pass() {
        assert.isOk(await wvT.waitFor(() => !wv._wvCbRunning, 120000, 50), "fixture: no pass under way");
        assert.equal(await Promise.race([wv._wvCbPass("spec", [Qpdf.id]).then(() => "ended"), wvT.sleep(60000).then(() => "stuck")]), "ended", "fixture: the pass");   // fixed-wait: the pass's limit
    }
    const day = () => new Date().toISOString().slice(0, 10);
    /** What OpenAlex answered for the paper of DOI `doi`, kept as Citing Papers keeps it. */
    async function keepCiting(doi, o) {
        wv._wvCbKeep(Object.assign({ doi, at: Date.now() - 3600000, date: day(), wid: "W8800001", cited: 3, citedDate: day(), count: 3, read: 3, listed: 3, pages: 1, next: "", capped: false, unknown: false, works: [] }, o));
        assert.isTrue(await until(async () => { const k = await wv._wvCbKeptOf({ id: -1, getField: (f) => (f === "DOI" ? doi : "") }); return !!k; }, 10000), "fixture: the answer kept");
    }

    before(async function () {
        wv = wvT.plugin();
        api = Zotero.Weavero && Zotero.Weavero.api;
        if (!wv) wvT.absent("plugin");
        if (!api || typeof api.getReferences !== "function" || typeof api.getCitedBy !== "function") wvT.absent("api.getReferences / getCitedBy");
        try { wvT.lib().wvClearTimeout(wv._wvCbPassT); wv._wvCbPassT = null; } catch (e) {}
        X = await article({ title: "Drop impact on a heated plate in a vacuum chamber", date: "2016", volume: "812", pages: "101-120", publicationTitle: "Journal of Test Mechanics", DOI: X_DOI }, "Ada", "Adams");
        Y = await article({ title: "Bubble entrapment beneath falling droplets of viscous oil", date: "2019", DOI: Y_DOI }, "Mo", "Davis");
        Q = await article({ title: "WV-TEST a paper that cites", date: "2024-03-01", volume: "7", pages: "1-9", publicationTitle: "Annals of Tests", DOI: "10.5555/WV-api-q" }, "Quin", "Tester");
        N = await article({ title: "WV-TEST a paper with nothing", date: "2020" }, "No", "Body");
        note = new Zotero.Item("note");
        note.setNote("<p>WV-TEST</p>");
        await note.saveTx();
        made.push(note);
        const path = PathUtils.join(PathUtils.tempDir, "wv-api-refs-" + Date.now() + ".pdf");
        await IOUtils.writeUTF8(path, fixturePDF([
            ["Adams, J., Brown, K. & Clark, L. 2016 Drop impact on a heated plate in a vacuum chamber.", "J. Test Mech. 812, 101-120."],
            ["Davis, M. & Evans, P. 2019 Bubble entrapment beneath falling droplets of viscous oil.", "Phys. Rev. Test 4, 053601."],
            ["Quinn, R. 2017 Capillary waves on a stretched liquid sheet at high speed.", "J. Test Mech. 820, 1-20."]]));
        Qpdf = await Zotero.Attachments.importFromFile({ file: Zotero.File.pathToFile(path), parentItemID: Q.id });
        await IOUtils.remove(path);
        // Zotero indexes an import twice. fixed-wait: a file that no longer changes is known by time alone.
        assert.isTrue(await until(async () => { const a = await wv._wvCbFtStampOf(Qpdf); await wvT.sleep(1500); return !!a && a === await wv._wvCbFtStampOf(Qpdf); }, 30000), "fixture: the full text settled");
        await wv._wvRefsFlush();
        // Every way out counted.
        for (const [o, m] of [[wv, "_wvOaGet"], [wv, "_wvCbOaGet"], [wv, "_wvRefsOnlineFetch"], [Zotero.HTTP, "request"]]) {
            const own = Object.getOwnPropertyDescriptor(o, m), was = o[m];
            // The runner tells its own server of each case through Zotero.HTTP too: that address alone is left out.
            o[m] = function (...a) { if (m !== "request" || !/^http:\/\/localhost:\d+\/update$/.test(String(a[1]))) asked.push(m + " " + a.slice(0, 2).map(String).join(" ")); return was.apply(this, a); };
            undo.push(() => { if (own) Object.defineProperty(o, m, own); else delete o[m]; });
        }
    });
    after(async function () {
        for (const f of undo) f();
        try { await wv._wvCbKeptForget(); await wv._wvRefsOnlineForget(); } catch (e) {}
        await wvT.erase(...made);
    });

    it("a PDF Weavero has not read: \"not-read\", and the call does not read it", async function () {
        let passes = 0;
        const was = wv._wvCbPass;
        wv._wvCbPass = function (...a) { passes++; return was.apply(this, a); };
        try {
            assert.deepEqual(await api.getReferences({ item: ref(Q) }), { ok: true, state: "not-read", source: null, attachment: null, asOf: null, total: 0, truncated: false, references: [] });
            await api.getCitedBy({ item: ref(X) });
        }
        finally { delete wv._wvCbPass; }
        assert.equal(passes, 0);
    });

    it("getReferences: the list of the paper's PDF, each reference with what it says and the items it is", async function () {
        await pass();
        const r = await api.getReferences({ item: ref(Q) });
        assert.deepEqual(plain(r), r, "plain data");
        assert.deepEqual(Object.keys(r).sort(), ["asOf", "attachment", "ok", "references", "source", "state", "total", "truncated"]);
        assert.deepEqual([r.ok, r.state, r.source, r.total, r.truncated, r.attachment], [true, "known", "pdf", 3, false, ref(Qpdf)], JSON.stringify(r));
        assert.match(r.asOf, ISO);
        for (const x of r.references) assert.deepEqual(Object.keys(x).sort(), ["index", "items", "label", "match", "text", ...WORK].sort());
        assert.deepEqual(r.references.map(x => [x.index, x.match, x.items, x.year, x.volume, x.authors, x.authorsComplete]), [
            [0, "sure", [ref(X)], 2016, "812", ["Adams"], false], [1, "sure", [ref(Y)], 2019, "4", ["Davis"], false], [2, null, [], 2017, "820", ["Quinn"], false]]);
        assert.include(r.references[2].text, "Capillary waves on a stretched liquid sheet");
        assert.deepEqual((await api.getReferences({ item: ref(Qpdf) })).references, r.references, "by the PDF itself, the same");
    });

    it("getReferences: a part of the list, its total beside it", async function () {
        let matched = 0, r;
        const was = wv._wvRefsMatchText;
        wv._wvRefsMatchText = function (...a) { matched++; return was.apply(this, a); };
        try { r = await api.getReferences({ item: ref(Q), limit: 1, offset: 1 }); }
        finally { delete wv._wvRefsMatchText; }
        assert.equal(matched, 1, "only the reference asked for is matched");
        assert.deepEqual([r.total, r.truncated, r.references.map(x => x.index)], [3, true, [1]]);
        const end = await api.getReferences({ item: ref(Q), limit: 5, offset: 3 });
        assert.deepEqual([end.total, end.truncated, end.references], [3, false, []]);
    });

    it("getReferences: with no PDF, the list got from Crossref before; without one, \"no-source\"", async function () {
        assert.equal((await api.getReferences({ item: ref(Y) })).state, "no-source");
        assert.equal((await api.getReferences({ item: ref(N) })).state, "no-source");
        const e = (o) => Object.assign({ doi: "", author: "", year: "", title: "", journal: "", volume: "", page: "", raw: "", label: "", guess: false }, o);
        wv._wvRefsOnlineKeep({ doi: Y_DOI, at: Date.now() - 3600000, date: day(), unknown: false, short: false, unsure: false,
            refs: [e({ doi: X_DOI, author: "Adams, J. & Clark, L.", names: ["J. Adams", "L. Clark"], year: "2016", title: "Drop impact on a heated plate in a vacuum chamber", journal: "J. Test Mech.", volume: "812", page: "101" }), e({ author: "Quinn, Rob", year: "2017", title: "Capillary waves" })] });
        assert.isTrue(await until(async () => (await api.getReferences({ item: ref(Y) })).state === "known", 10000), "the kept list is found");
        const r = await api.getReferences({ item: ref(Y) });
        assert.deepEqual([r.source, r.attachment, r.total], ["crossref", null, 2]);
        assert.match(r.asOf, ISO);
        const { text, ...x } = r.references[0];
        assert.include(text, "Drop impact");
        assert.deepEqual(x, { index: 0, label: null, title: "Drop impact on a heated plate in a vacuum chamber", year: 2016, authors: ["J. Adams", "L. Clark"], authorsComplete: true,
            journal: "J. Test Mech.", volume: "812", pages: "101", doi: X_DOI, ids: {}, match: "sure", items: [ref(X)] });
        assert.deepEqual([r.references[1].authors, r.references[1].authorsComplete], [["Quinn, Rob"], false], "the publisher's own text, not split");
    });

    it("getCitedBy: the citing papers of the libraries, OpenAlex's never asked for said so", async function () {
        const r = await api.getCitedBy({ item: ref(X) });
        assert.deepEqual(plain(r), r, "plain data");
        assert.deepEqual(Object.keys(r).sort(), ["citing", "libraries", "ok", "online", "state", "total", "truncated"]);
        assert.deepEqual(r.online, [{ service: "openalex", state: "not-asked", asOf: null, count: null, whole: false }]);
        assert.include(["known", "partial"], r.libraries.state);
        assert.isAtLeast(r.libraries.pdfsRead, 1);
        assert.deepEqual(r.citing, [{ index: 0, from: ["pdf"], title: "WV-TEST a paper that cites", year: 2024, authors: ["Quin Tester"], authorsComplete: true, journal: "Annals of Tests", volume: "7", pages: "1-9",
            doi: "10.5555/wv-api-q", ids: {}, match: "sure", items: [ref(Q)], attachment: ref(Qpdf) }], "an editor is no author");
        assert.deepEqual((await api.getCitedBy({ item: ref(N) })).online[0].state, "no-doi");
    });

    it("getCitedBy: with OpenAlex's kept answer, one row a paper, newest first", async function () {
        const w = (id, title, year, doi, o) => Object.assign({ id, doi, title, year, authors: ["Flo Right"], pub: "Test Physics" }, o);
        await keepCiting(X_DOI, { count: 5, next: "more", works: [w("W8800002", "WV-TEST a paper that cites", "2024", "10.5555/wv-api-q"), w("W8800003", "WV-TEST frost under a drop", "2025", "10.5555/wv-api-f", { volume: "3" })] });
        // Looked for before it was kept: Citing Papers remembers that there was none.
        wv._wvCbOnlineForget(X.id);
        const r = await api.getCitedBy({ item: ref(X) });
        const { asOf, ...service } = r.online[0];
        assert.deepEqual(service, { service: "openalex", state: "known", count: 5, whole: false }, "a list read in part");
        assert.match(asOf, ISO);
        assert.deepEqual(r.citing.map(x => [x.index, x.from, x.ids, x.match, x.items]), [[0, ["openalex"], { openalex: "W8800003" }, null, []], [1, ["pdf", "openalex"], { openalex: "W8800002" }, "sure", [ref(Q)]]]);
        for (const x of r.citing) assert.deepEqual(Object.keys(x).sort(), ["attachment", "from", "index", "items", "match", ...WORK].sort());
        assert.deepEqual([r.citing[0].title, r.citing[0].year, r.citing[0].authors, r.citing[0].volume, r.citing[0].attachment], ["WV-TEST frost under a drop", 2025, ["Flo Right"], "3", null]);
        const one = await api.getCitedBy({ item: ref(X), limit: 1, offset: 1 });
        assert.deepEqual([one.total, one.truncated, one.citing.map(x => x.index)], [2, false, [1]]);
    });

    it("turned off in Settings: said, with nothing told from the PDFs", async function () {
        await wvT.withPref("weavero.referencesCitedBy", false, async () => {
            const r = await api.getCitedBy({ item: ref(N) });
            assert.deepEqual([r.ok, r.state, r.libraries.state, r.total], [true, "off", "off", 0]);
        });
    });

    it("an error as data, never a throw", async function () {
        const bad = { get item() { throw new Error("boom"); } };
        for (const [call, list] of [["getReferences", "references"], ["getCitedBy", "citing"]]) {
            for (const a of [undefined, null, 42, {}, { item: { key: 42 } }, { item: ref(Q), limit: 0 }, { item: ref(Q), limit: 1001 }, { item: ref(Q), offset: -1 }, bad])
                assert.deepEqual(await api[call](a), { ok: false, error: "bad-arguments", [list]: [] });
            assert.deepEqual(await api[call]({ item: NO_ITEM }), { ok: false, error: "no-such-item", [list]: [] });
            assert.deepEqual(await api[call]({ item: { groupID: 987654321, key: X.key } }), { ok: false, error: "no-such-group", [list]: [] });
            assert.deepEqual(await api[call]({ item: ref(note) }), { ok: false, error: "not-a-paper", [list]: [] });
        }
        assert.equal((await api.getCitedBy({ item: ref(Qpdf) })).error, "not-a-paper");
        const was = wv._wvDestroyed;
        let a, b;
        try { wv._wvDestroyed = true; a = api.getReferences({ item: ref(Q) }); b = api.getCitedBy({ item: ref(X) }); }
        finally { wv._wvDestroyed = was; }
        assert.deepEqual(await a, { ok: false, error: "not-running", references: [] });
        assert.deepEqual(await b, { ok: false, error: "not-running", citing: [] });
    });

    it("nothing was asked of any service", () => { assert.deepEqual(asked, []); });
});
