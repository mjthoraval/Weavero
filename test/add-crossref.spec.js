/* global describe, it, before, after, beforeEach, afterEach, assert, Zotero, wvT, Services, Cc, Ci, TextEncoder */

// Add to My Library when Crossref is slow or says "wait" (addsure149; the master, 2026-12-26 14:03): the paper is not lost, the
// popup says what happens, Try Again asks for the papers that failed alone, Cancel stops those not started (add-crossref.ts,
// lib/crossref-gate.ts, whose waits test/unit/crossref-gate.unit.ts covers with a made clock).
// Crossref and doi.org are a server of this file's own: every request that would leave this computer is led there, Weavero's and
// those of Zotero's own lookup (Zotero.Translate.Search with its own translators, not a stand-in). Nothing goes online.

describe("Weavero — Add, when Crossref is slow or asks to wait", function () {
    this.timeout(150000);
    let wv, win, MY, srv, origFind, origLookup, obs;
    /** Every request led here: what was asked, when, and how many Crossref had open at once. */
    let log = [];
    let open = 0, most = 0;
    /** What Crossref answers: (path, how many times it was asked) => {status, retry, ms, body} or null for never. */
    let crossref = /** @type {any} */ (() => ({}));
    const sockets = [];
    const txt = (el) => String((el && el.textContent) || "").replace(/[⁨⁩]/g, "");
    const panel = () => win.document.getElementById("wv-am-panel");
    const button = (what) => panel() && panel().querySelector('.wv-am-acts [data-wv-am="' + what + '"]');
    const lines = () => (panel() ? Array.from(panel().querySelectorAll(".wv-am-item")).map((l) => txt(l.querySelector(".wv-am-note"))) : []);
    const says = (re, ms) => wvT.waitFor(() => lines().some((l) => re.test(l)), ms || 10000, 20);
    const DOI = (k) => "10.5555/wv.cr." + k;
    const asked = (part) => log.filter((r) => r.host === "api.crossref.org" && r.path.includes(part));
    const search = (p) => p.startsWith("/works?");
    /** What was asked, and when, for a failure's message. */
    const told = () => log.map((r) => ((r.at - log[0].at) / 1000).toFixed(1) + " s " + r.host + r.path).join(" | ");
    /** The Adds of a case: the next one starts once they ended. */
    let ends = [];
    const ended = (p) => { ends.push(p); return p; };

    // Two references as printed, without a DOI, and Crossref's answer to each.
    const REFS = {
        slow: "Rivera NK, Zhang Y, Okafor A. 2011. Effect of chamber pressure on the breakup of a liquid sheet. Exp. Fluids 51:483–91",
        other: "Rivera NK, Zhang Y. 2012. Wetting of rough walls by thin viscous films in rotation. Exp. Fluids 52:101–12",
    };
    const work = (k) => (k === "slow" ? { DOI: DOI("slow"), y: 2011, t: "Effect of chamber pressure on the breakup of a liquid sheet", v: "51", p: "483-491", by: ["Zhang", "Okafor"] }
        : { DOI: DOI("other"), y: 2012, t: "Wetting of rough walls by thin viscous films in rotation", v: "52", p: "101-112", by: ["Zhang"] });
    const found = (path) => {
        const w = work(/Wetting/.test(decodeURIComponent(path)) ? "other" : "slow");
        return JSON.stringify({ message: { items: [{ DOI: w.DOI, score: 80, type: "journal-article", author: [{ family: "Rivera", given: "N. K.", sequence: "first" }, ...w.by.map((family) => ({ family, given: family === "Zhang" ? "Y." : "A.", sequence: "additional" }))],
            issued: { "date-parts": [[w.y]] }, title: [w.t], "container-title": ["Experiments in Fluids"], volume: w.v, page: w.p }] } });
    };
    const record = (doi) => JSON.stringify({ type: "article-journal", title: "WV-TEST crossref " + (titles[doi] || doi), DOI: doi, author: [{ family: "Adder", given: "Ada" }], issued: { "date-parts": [[2020]] }, "container-title": "Invented Letters" });

    /** What Crossref does not know; the titles of its records, where a case says them. */
    let unknown = [], titles = {};
    /** Where doi.org leads instead of Crossref. */
    let agency = "";

    function serve(s) {
        const url = new URL(s.url), accept = s.accept;
        const r = { host: url.host, path: url.pathname + url.search, at: Date.now(), accept, head: s.head };
        log.push(r);
        if (url.host === "doi.org" && agency) return { status: 302, location: "https://" + agency + url.pathname };
        if (agency && url.host === agency) return { status: 200, body: record(decodeURIComponent(url.pathname.slice(1))) };
        if (url.host === "doi.org") return { status: 302, location: "https://api.crossref.org/v1/works" + url.pathname + "/transform" };
        if (url.host !== "api.crossref.org") return { status: 404 };
        const doi = decodeURIComponent((/^\/v1\/works\/(.+)\/transform$/.exec(url.pathname) || [])[1] || "");
        const n = log.filter((x) => x.host === r.host && x.path === r.path).length;
        const a = crossref(r.path, n);
        if (a && !a.status && doi && unknown.includes(doi)) a.status = 404;
        return a && Object.assign({ status: 200, ms: 30, crossref: true, body: doi ? record(doi) : found(r.path) }, a);
    }

    before(async function () {
        wv = wvT.plugin();
        win = Zotero.getMainWindow();
        MY = Zotero.Libraries.userLibraryID;
        await Zotero.Translators.init();
        origFind = Zotero.Attachments.addAvailableFile;
        Zotero.Attachments.addAvailableFile = async () => false;
        origLookup = Object.prototype.hasOwnProperty.call(wv, "_wvAmLookup") ? wv._wvAmLookup : undefined;
        srv = Cc["@mozilla.org/network/server-socket;1"].createInstance(Ci.nsIServerSocket);
        srv.init(-1, true, -1);
        srv.asyncListen({
            onSocketAccepted(_s, t) {
                const inp = t.openInputStream(0, 0, 0).QueryInterface(Ci.nsIAsyncInputStream), out = t.openOutputStream(Ci.nsITransport.OPEN_BLOCKING, 0, 0);
                const sis = Cc["@mozilla.org/scriptableinputstream;1"].createInstance(Ci.nsIScriptableInputStream);
                sis.init(inp);
                // The streams too: one that is garbage-collected closes the connection, and Gecko then sends its request again.
                sockets.push([t, inp, out, sis]);
                let head = "";
                const more = () => inp.asyncWait({ onInputStreamReady() {
                    try { head += sis.read(sis.available()); } catch (e) { return; }
                    if (!head.includes("\r\n\r\n")) { more(); return; }
                    const q = new URL("http://x" + head.split(" ")[1]).searchParams;
                    const a = serve({ url: q.get("u"), accept: (/^accept: (.*)$/im.exec(head) || [])[1], head });
                    if (a && a.crossref) most = Math.max(most, ++open);
                    if (!a) return;   // never answered
                    win.setTimeout(() => {
                        if (a.crossref) open--;
                        const body = a.status === 200 ? a.body : "", bytes = new TextEncoder().encode(body).length;
                        const r = "HTTP/1.1 " + a.status + " X\r\nContent-Type: application/json; charset=utf-8\r\nContent-Length: " + bytes + "\r\nCache-Control: no-store\r\nConnection: close\r\n"
                            + (a.retry ? "Retry-After: " + a.retry + "\r\n" : "") + (a.location ? "Location: " + a.location + "\r\n" : "") + "\r\n" + unescape(encodeURIComponent(body));
                        try { out.write(r, r.length); out.close(); } catch (e) { /* the asker is gone */ }
                    }, a.ms || 0);
                } }, 0, 0, Services.tm.mainThread);
                more();
            },
            onStopListening() {},
        });
        obs = { observe(s) {
            const c = s.QueryInterface(Ci.nsIHttpChannel);
            if (/^(127\.0\.0\.1|localhost)$/.test(c.URI.asciiHost)) return;
            c.redirectTo(Services.io.newURI("http://127.0.0.1:" + srv.port + "/?u=" + encodeURIComponent(c.URI.spec)));
        } };
        Services.obs.addObserver(obs, "http-on-modify-request");
        await win.ZoteroPane.collectionsView.selectLibrary(MY);
    });

    beforeEach(function () { log = []; ends = []; open = most = 0; unknown = []; titles = {}; agency = ""; });
    afterEach(async function () {
        crossref = () => ({});
        if (wv._wvAmCrForget) wv._wvAmCrForget();
        await Promise.race([Promise.allSettled(ends), wvT.sleep(60000)]);   // fixed-wait: the most an Add that failed its case may take to end.
        try { const p = panel(); if (p) { p.hidePopup(); p.remove(); } } catch (e) {}
        const s = /** @type {any} */ (new Zotero.Search());
        s.libraryID = MY;
        s.addCondition("title", "contains", "WV-TEST crossref");
        for (const id of await s.search()) await /** @type {any} */ (Zotero.Items.get(id)).eraseTx();
    });

    after(function () {
        if (obs) Services.obs.removeObserver(obs, "http-on-modify-request");
        if (srv) srv.close();
        for (const [t] of sockets) { try { t.close(0); } catch (e) {} }
        Zotero.Attachments.addAvailableFile = origFind;
        if (origLookup) wv._wvAmLookup = origLookup; else delete wv._wvAmLookup;
    });

    const addRef = (k) => ended(wv._wvAmAdd(win, { doi: "", arxiv: "", ref: REFS[k] }, REFS[k]));
    const addDoi = (k) => ended(wv._wvAmAdd(win, { doi: DOI(k), arxiv: "" }, "WV-TEST crossref " + k));
    const doiOf = (job) => String(job.item && job.item.getField("DOI")).toLowerCase();

    it("a title search answered after 7 s: waited for, said to be slow after 5 s, and added", async function () {
        crossref = (p) => (search(p) ? { ms: 7000 } : {});
        const p = addRef("slow");
        assert.ok(await says(/^Crossref is slow, still waiting…$/), "said: " + lines());
        const job = await p;
        assert.equal(job.state, "saved", job.error);
        assert.equal(doiOf(job), DOI("slow"));
        assert.equal(asked("/works?").length, 1, "asked once");
    });

    it("a title search refused once, without a time: asked again after 5 s, said meanwhile, and added", async function () {
        crossref = (p, n) => (search(p) && n === 1 ? { status: 429 } : {});
        const p = addRef("slow");
        assert.ok(await says(/^Crossref asked to wait: trying again shortly…$/), "said: " + lines());
        const job = await p, at = asked("/works?").map((r) => r.at);
        assert.equal(job.state, "saved", job.error);
        assert.equal(at.length, 2);
        assert.isAtLeast(at[1] - at[0], 4900);
    });

    it("refused with Retry-After: not asked before it", async function () {
        crossref = (p, n) => (search(p) && n === 1 ? { status: 429, retry: "7" } : {});
        const job = await addRef("slow"), at = asked("/works?").map((r) => r.at);
        assert.equal(job.state, "saved", job.error);
        assert.equal(at.length, 2);
        assert.isAtLeast(at[1] - at[0], 6900);
    });

    it("a DOI refused with Retry-After: the paper waiting behind it is not asked for before it either", async function () {
        crossref = (p, n) => (p.includes("held1") && n === 1 ? { status: 429, retry: "7", ms: 1500 } : {});
        const job = await wv._wvAmAddMany(win, ["held1", "held2"].map((k) => ({ ids: { doi: DOI(k) }, hint: k })));
        assert.deepEqual(job.parts.map((p) => p.state), ["saved", "saved"], told());
        const first = asked("held1")[0].at, next = log.filter((r) => r.at > first);
        assert.isOk(next.length, told());
        // 1.5 s for the refusal to come, then the 7 s it asks for.
        for (const r of next) assert.isAtLeast(r.at - first, 8400, told());
    });

    it("a DOI refused with Retry-After after Cancel: the next Add waits for it too", async function () {
        crossref = (p) => (p.includes("gone1") ? { status: 429, retry: "7", ms: 3000 } : {});
        const p = wv._wvAmAddMany(win, ["gone1", "gone2"].map((k) => ({ ids: { doi: DOI(k) }, hint: k })));
        assert.ok(await wvT.waitFor(() => asked("gone1").length === 1 && button("cancel"), 8000, 20), "under way: " + told());
        button("cancel").doCommand();
        const job = await ended(p), first = asked("gone1")[0].at;
        assert.deepEqual(job.parts.map((x) => x.state), ["cancelled", "cancelled"], told());
        assert.equal((await addDoi("after")).state, "saved");
        assert.isAtLeast(asked("after")[0].at - first, 9900, told());
        assert.equal(log.filter((r) => r.path.includes("gone2")).length, 0);
    });

    it("doi.org leads to another agency: asked with the headers Zotero's own lookup sends there", async function () {
        agency = "agency.example";
        const sent = () => log.map((r) => r.host + "\n" + r.head.replace(/^GET .*$/m, "").split("\r\n").filter(Boolean).sort().join("\n"));
        assert.equal((await addDoi("agency")).state, "saved", told());
        const ours = sent();
        assert.deepEqual(log.map((r) => r.host), ["doi.org", agency]);
        assert.isOk(log[1].accept, "an Accept header after the redirect");
        assert.equal(log[1].accept, log[0].accept);
        log = [];
        const items = await wv._wvAmLookup({ key: "DOI", value: DOI("agency") }, { libraryID: MY, collectionID: null });
        assert.lengthOf(items, 1, "fixture: Zotero alone finds it");
        assert.deepEqual(ours, sent());
    });

    it("a DOI refused twice, which Zotero 10 would ask for again for an hour: looked up again, not more often, and added", async function () {
        crossref = (_p, n) => (n <= 2 ? { status: 429 } : {});
        const p = addDoi("busy");
        assert.ok(await says(/^Crossref asked to wait/), "said: " + lines());
        const job = await p;
        assert.equal(job.state, "saved", job.error);
        assert.equal(asked("busy").length, 3, told());
    });

    it("a DOI refused to the end: a plain reason, not “not found”; Try Again adds it", async function () {
        crossref = () => ({ status: 429 });
        const job = await addDoi("refused");
        assert.equal(job.state, "failed");
        assert.equal(lines()[0], "Crossref refused the request for now: nothing was added");
        assert.equal(asked("refused").length, 3, told());
        assert.ok(button("again"), "Try Again");
        crossref = () => ({});
        button("again").doCommand();
        assert.ok(await wvT.waitFor(() => job.state === "saved", 30000, 50), "added: " + job.state + " " + job.error);
        assert.notOk(button("again"), "and gone");
    });

    it("a DOI Crossref does not know: not found, asked once, no Try Again", async function () {
        crossref = () => ({ status: 404 });
        const job = await addDoi("nobody");
        assert.equal(job.state, "failed");
        assert.match(lines()[0], /^Zotero could not find a record for DOI /);
        assert.equal(asked("nobody").length, 1, told());
        assert.notOk(button("again"));
    });

    it("several at once: Crossref has one request at a time, searches a second apart; a paper it is not asked about does not wait; no address in any request", async function () {
        // A PMID is PubMed's: its lookup is a stand-in here, Zotero's own for the others.
        const real = wv._wvAmLookup;
        let pmidAt = 0;
        wv._wvAmLookup = async function (ident, t, ...rest) {
            if (ident.key !== "PMID") return real.call(this, ident, t, ...rest);
            const it = /** @type {any} */ (new Zotero.Item("journalArticle"));
            it.libraryID = t.libraryID;
            it.setField("title", "WV-TEST crossref pmid");
            await it.saveTx({ skipSelect: true });
            pmidAt = Date.now();
            return [it];
        };
        crossref = (p) => ({ ms: p.includes("one") ? 4000 : 300 });
        const t0 = Date.now();
        const part = (ids, hint) => ({ ids, hint });
        let job;
        try {
            job = await wv._wvAmAddMany(win, [part({ doi: DOI("one") }, "one"), part({ ref: REFS.slow }, "slow"), part({ ref: REFS.other }, "other"), part({ doi: DOI("two") }, "two"), part({ doi: "", pmid: "123456" }, "pmid")]);
        }
        finally { if (origLookup) wv._wvAmLookup = origLookup; else delete wv._wvAmLookup; }
        assert.deepEqual(job.parts.map((p) => p.state), ["saved", "saved", "saved", "saved", "saved"], job.parts.map((p) => p.error).join(" | "));
        assert.equal(most, 1, "open at Crossref at once");
        const at = asked("/works?").map((r) => r.at);
        assert.equal(at.length, 2);
        assert.isAtLeast(at[1] - at[0], 950);
        assert.isBelow(pmidAt - t0, 3500, "the PMID did not wait for Crossref");
        for (const r of log) assert.notMatch(decodeURIComponent(r.path) + r.head, /mailto|^from:|^cookie:|[\w.]+@[\w-]+\.\w+/im, r.path);
    });

    it("never answered: tried twice, then the reason; Try Again asks for that paper alone", async function () {
        crossref = (p) => (p.includes("dead") ? null : {});
        const p = wv._wvAmAddMany(win, [{ ids: { doi: DOI("alive") }, hint: "alive" }, { ids: { doi: DOI("dead") }, hint: "dead" }]);
        assert.ok(await says(/^Crossref is slow, still waiting…$/, 20000), "slow: " + lines());
        assert.ok(await says(/^Crossref did not answer: trying again shortly…$/, 40000), "again: " + lines());
        const job = await p;
        assert.deepEqual(job.parts.map((x) => x.state), ["saved", "failed"]);
        assert.equal(lines()[1], "Crossref did not answer: nothing was added");
        assert.equal(asked("dead").length, 2, told());
        open = 0;
        crossref = () => ({});
        log = [];
        button("again").doCommand();
        assert.ok(await wvT.waitFor(() => job.parts[1].state === "saved", 30000, 50), "added: " + job.parts[1].error);
        assert.equal(asked("alive").length, 0, "the one there already is not asked for");
    });

    it("Cancel: the paper under way ends, the others are not asked for, and the popup counts both", async function () {
        crossref = () => ({ ms: 3000 });
        const p = wv._wvAmAddMany(win, ["c1", "c2", "c3", "c4", "c5"].map((k) => ({ ids: { doi: DOI(k) }, hint: k })));
        assert.ok(await wvT.waitFor(() => asked("c1").length && button("cancel"), 10000, 20), "Cancel");
        button("cancel").doCommand();
        assert.notOk(button("cancel"), "pressed once");
        const job = await p;
        assert.deepEqual(job.parts.map((x) => x.state), ["saved", "cancelled", "cancelled", "cancelled", "cancelled"]);
        assert.equal(txt(panel().querySelector(".wv-am-report")), "1 added · 4 cancelled");
        assert.equal(log.filter((r) => r.host === "api.crossref.org").length, 1, "nothing asked after it");
        assert.notOk(button("again"), "cancelled is not failed");
    });

    // ---- a printed DOI that gives nothing, or another paper --------------------------------------------------------------
    const printed = (k, doi) => wv._wvAmRefIds(null, { text: REFS[k] + ". doi:" + doi });

    it("a printed DOI nobody knows: the reference is looked up by its text, once, and its paper added", async function () {
        unknown = [DOI("wrong")];
        const job = await ended(wv._wvAmAdd(win, printed("slow", DOI("wrong")), REFS.slow));
        assert.equal(job.state, "saved", job.error + " " + told());
        assert.equal(doiOf(job), DOI("slow"));
        assert.equal(asked("/works?").length, 1, told());
    });

    it("a printed DOI nobody knows, and no paper for the text: the DOI is what was not found", async function () {
        unknown = [DOI("wrong")];
        crossref = (p) => (search(p) ? { body: JSON.stringify({ message: { items: [] } }) } : {});
        const job = await ended(wv._wvAmAdd(win, printed("slow", DOI("wrong")), REFS.slow));
        assert.equal(job.state, "failed");
        assert.match(lines()[0], /^Zotero could not find a record for DOI 10\.5555\/wv\.cr\.wrong/);
        assert.notOk(button("again"));
    });

    it("a printed DOI of plainly another paper: not added, and said, alone and among several; its neighbour is added", async function () {
        titles = { [DOI("other1")]: "Markers of illness among hospital patients in winter", [DOI("other2")]: "Markers of illness among hospital patients in winter", [DOI("slow")]: work("slow").t };
        const said = /^The printed DOI is another paper’s, “WV-TEST crossref Markers of illness among hospital patients in winter”: nothing was added$/;
        const one = await ended(wv._wvAmAdd(win, printed("slow", DOI("other1")), REFS.slow));
        assert.equal(one.state, "failed", told());
        assert.match(lines()[0], said);
        const job = await ended(wv._wvAmAddMany(win, [{ ids: printed("other", DOI("other2")), hint: "a" }, { ids: printed("slow", DOI("slow")), hint: "b" }]));
        assert.deepEqual(job.parts.map((x) => x.state), ["failed", "saved"], told());
        assert.match(lines()[0], said);
        assert.equal(asked("/works?").length, 0, "no search for it");
        const s = /** @type {any} */ (new Zotero.Search());
        s.libraryID = MY;
        s.addCondition("title", "contains", "Markers of illness");
        assert.lengthOf(await s.search(), 0, "nothing was saved, not even for a moment's trash");
    });

    it("asked to wait ten minutes: it ends at once and says until when; the next paper too, without a request", async function () {
        crossref = () => ({ status: 429, retry: "600" });
        const t0 = Date.now();
        const job = await addRef("slow");
        assert.isBelow(Date.now() - t0, 5000);
        assert.equal(job.state, "nomatch");
        assert.match(lines()[0], /^Crossref asked to wait until .*\d.*: nothing was added$/);
        const n = log.length;
        const next = await addDoi("after");
        assert.equal(next.state, "failed");
        assert.match(next.error.replace(/[⁨⁩]/g, ""), /^Crossref asked to wait until /);
        assert.equal(log.length, n, "nothing asked");
    });
});
