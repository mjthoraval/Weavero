/* global describe, it, before, after, beforeEach, afterEach, assert, Zotero, wvT, Services, Cc, Ci, TextEncoder */

// Add to My Library when Crossref is slow or says "wait" (addsure149; the master, 2026-12-26 14:03): the paper is not lost, the
// popup says what happens, Try Again asks for the papers that failed alone, Cancel stops those not started (add-crossref.ts,
// lib/crossref-gate.ts, whose waits test/unit/crossref-gate.unit.ts covers with a made clock).
// Crossref and doi.org are a server of this file's own: every request that would leave this computer is led there, Weavero's and
// those of Zotero's own lookup (Zotero.Translate.Search with its own translators, not a stand-in). Nothing goes online.

describe("Weavero — Add, when Crossref is slow or asks to wait", function () {
    this.timeout(150000);
    let wv, win, MY, srv, origFind, origLookup, obs, pages;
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
    /** Where doi.org leads instead of Crossref, for which DOIs, and what is answered there; what arXiv answers. */
    let agency = "", agencyOf = /./, agencySays = /** @type {any} */ (() => ({})), arxiv = /** @type {any} */ (() => ({ status: 404 }));
    /** arXiv's PDFs, which Zotero downloads with the paper: refused, unless the case says so; null: never answered. */
    let files = /** @type {any} */ (() => ({ status: 404 }));

    function serve(s) {
        const url = new URL(s.url), accept = s.accept;
        const r = { host: url.host, path: url.pathname + url.search, at: Date.now(), accept, head: s.head };
        log.push(r);
        const nth = () => log.filter((x) => x.host === r.host && x.path === r.path).length;
        if (url.host === "export.arxiv.org") { const a = arxiv(r.path, nth()); return a && Object.assign({ status: 200, ms: 30 }, a); }
        if (/(^|\.)arxiv\.org$/.test(url.host)) { const a = files(r.path, nth()); return a && Object.assign({ status: 200, ms: 30 }, a); }
        if (url.host === "doi.org" && agency && agencyOf.test(decodeURIComponent(url.pathname))) return { status: 302, location: "https://" + agency + url.pathname };
        if (agency && url.host === agency) return Object.assign({ status: 200, body: record(decodeURIComponent(url.pathname.slice(1))) }, agencySays(r.path, nth()));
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
        // The copy of a paper's web page has cases of its own: Zotero's never ends when the page is refused with an empty answer, as it is here.
        pages = Zotero.Prefs.get("automaticSnapshots");
        Zotero.Prefs.set("automaticSnapshots", false);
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
                    // Asked of this server itself, not led here: the icon of a page that Zotero copies. Unanswered, the copy would wait for it.
                    const u = q.get("u"), a = u ? serve({ url: u, accept: (/^accept: (.*)$/im.exec(head) || [])[1], head }) : { status: 404 };
                    if (a && a.crossref) most = Math.max(most, ++open);
                    if (!a) return;   // never answered
                    win.setTimeout(() => {
                        if (a.crossref) open--;
                        const body = a.status === 200 ? a.body : a.page || "", bytes = new TextEncoder().encode(body).length;
                        const r = "HTTP/1.1 " + a.status + " X\r\nContent-Type: " + (a.type || "application/json") + "; charset=utf-8\r\nContent-Length: " + bytes + "\r\nCache-Control: no-store\r\nConnection: close\r\n"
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

    beforeEach(function () { log = []; ends = []; open = most = 0; unknown = []; titles = {}; agency = ""; agencyOf = /./; agencySays = () => ({}); arxiv = files = () => ({ status: 404 }); });
    afterEach(async function () {
        crossref = () => ({});
        if (wv._wvAmCrForget) wv._wvAmCrForget();
        delete wv._wvAmAxStep;
        delete wv._wvAmFileMost;
        await Promise.race([Promise.allSettled(ends), wvT.sleep(60000)]);   // fixed-wait: the most an Add that failed its case may take to end.
        try { const p = panel(); if (p) { p.hidePopup(); p.remove(); } } catch (e) {}
        const s = /** @type {any} */ (new Zotero.Search());
        s.libraryID = MY;
        s.addCondition("title", "contains", "WV-TEST crossref");
        for (const id of await s.search()) await /** @type {any} */ (Zotero.Items.get(id)).eraseTx();
    });

    after(function () {
        if (obs) Services.obs.removeObserver(obs, "http-on-modify-request");
        if (pages === undefined) Zotero.Prefs.clear("automaticSnapshots"); else Zotero.Prefs.set("automaticSnapshots", pages);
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

    // ---- a paper Crossref is not asked for (addpaper374, 2026-12-31): Zotero 10 asked again for an hour, as long as told to wait -------
    const feed = (id, doi) => '<?xml version="1.0" encoding="UTF-8"?><feed xmlns="http://www.w3.org/2005/Atom" xmlns:arxiv="http://arxiv.org/schemas/atom"><entry><id>http://arxiv.org/abs/' + id + 'v1</id><published>2021-01-01T00:00:00Z</published><updated>2021-01-01T00:00:00Z</updated><title>WV-TEST crossref arXiv ' + id
        + '</title><summary>Invented.</summary><author><name>Ada Adder</name></author>' + (doi ? "<arxiv:doi>" + doi + "</arxiv:doi>" : "") + '<link href="http://arxiv.org/abs/' + id + 'v1" rel="alternate" type="text/html"/><arxiv:primary_category term="physics.flu-dyn"/><category term="physics.flu-dyn"/></entry></feed>';
    const addAx = (id) => ended(wv._wvAmAdd(win, { doi: "", arxiv: id }, "WV-TEST crossref arXiv " + id));
    const at = (host) => log.filter((r) => r.host === host).map((r) => r.at);
    const count = async () => { const s = /** @type {any} */ (new Zotero.Search()); s.libraryID = MY; s.addCondition("title", "contains", "WV-TEST crossref"); return (await s.search()).length; };

    it("a DataCite DOI refused: asked again three times in all, said, with Cancel; Crossref's papers wait for none of it; Try Again adds it", async function () {
        agency = "data.crosscite.org";
        agencyOf = /10\.5281/;
        agencySays = () => ({ status: 503 });
        const p = ended(wv._wvAmAdd(win, { doi: "10.5281/wv.zen", arxiv: "" }, "WV-TEST crossref zen"));
        assert.ok(await says(/^doi\.org asked to wait: trying again shortly…$/, 4000), "said: " + lines() + " " + told());
        assert.ok(button("cancel"), "Cancel");
        const t = Date.now();
        assert.equal((await addDoi("beside")).state, "saved", told());
        assert.isBelow(asked("beside")[0].at - t, 2500, "Crossref's paper is asked for at once: " + told());
        const job = await p;
        assert.equal(job.state, "failed", told());
        assert.equal(job.error, "doi.org refused the request for now: nothing was added");
        assert.lengthOf(at(agency), 3, told());
        agencySays = () => ({});
        await wv._wvAmAgain(job);
        assert.equal(job.state, "saved", job.error);
    });

    it("arXiv does not answer: said, over within its limit, and Crossref's papers wait for none of it", async function () {
        arxiv = () => null;
        const t = Date.now(), p = addAx("2101.00011");
        assert.ok(await wvT.waitFor(() => at("export.arxiv.org").length, 8000, 20), "arXiv asked: " + told());
        assert.ok(await says(/^arXiv is slow, still waiting…$/, 9000), "said: " + lines());
        const t1 = Date.now();
        assert.equal((await addDoi("besideax")).state, "saved", told());
        assert.isBelow(asked("besideax")[0].at - t1, 2500, "Crossref's turn is free: " + told());
        const job = await p;
        assert.equal(job.state, "failed", told());
        assert.equal(job.error, "arXiv did not answer: nothing was added");
        assert.isBelow(Date.now() - t, 50000);
        arxiv = () => ({ body: feed("2101.00011") });
        await wv._wvAmAgain(job);
        assert.equal(job.state, "saved", job.error);
    });

    it("arXiv asks to wait an hour: nobody waits an hour, and it is said", async function () {
        arxiv = () => ({ status: 503, retry: "3600" });
        wv._wvAmAxStep = 12000;   // 40 s for the user
        const t = Date.now(), job = await addAx("2101.00012");
        assert.equal(job.state, "failed", told());
        assert.match(job.error, /^arXiv (did not answer|asked to wait until .+): nothing was added$/);
        assert.isBelow(Date.now() - t, 20000);
        assert.isTrue(job.retry);
    });

    it("an arXiv number with a journal's DOI: Crossref asked in its turn, once arXiv has answered; the journal's record is saved", async function () {
        arxiv = () => ({ ms: 2500, body: feed("2101.00013", DOI("axj")) });
        crossref = () => ({ ms: 1500 });
        const p = addAx("2101.00013");
        assert.ok(await wvT.waitFor(() => at("export.arxiv.org").length, 8000, 20), "arXiv asked: " + told());
        await wv._wvAmAddMany(win, ["n1", "n2", "n3"].map((k) => ({ ids: { doi: DOI(k) }, hint: k })));
        const job = await p;
        assert.equal(job.state, "saved", job.error + " " + told());
        assert.equal(job.item.itemType, "journalArticle");
        assert.equal(doiOf(job), DOI("axj"));
        assert.isBelow(asked("n1")[0].at, at("export.arxiv.org")[0] + 2400, "not kept waiting by arXiv: " + told());
        assert.equal(most, 1, "one at a time at Crossref, this one too");
    });

    it("the journal's record refused without end: over within its limit, and one that comes later is not saved", async function () {
        let on = false;
        arxiv = () => ({ body: feed("2101.00014", DOI("axlate")) });
        crossref = () => (on ? {} : { status: 503 });
        wv._wvAmAxStep = 12000;
        const t = Date.now(), job = await addAx("2101.00014");
        assert.isBelow(Date.now() - t, 25000);
        // Zotero 11 gives up by itself and keeps arXiv's own record; Zotero 10 goes on asking.
        const n = await count();
        assert.equal(n, job.state === "saved" ? 1 : 0, job.state + " " + job.error);
        if (job.state !== "saved") assert.equal(job.error, "Crossref did not answer: nothing was added");
        on = true;
        await wvT.sleep(20000);   // fixed-wait: Zotero 10's next question, 17.5 s after its first (http.js), and its answer
        assert.equal(await count(), n, "nothing saved behind the popup: " + told());
    });

    it("Cancel while arXiv is waited for: over at once, and its answer, come later, is not saved", async function () {
        arxiv = () => ({ ms: 12000, body: feed("2101.00015") });
        const n = await count(), t = Date.now(), p = addAx("2101.00015");
        assert.ok(await wvT.waitFor(() => button("cancel"), 9000, 20), "Cancel, once it is slow: " + lines());
        const t1 = Date.now();
        button("cancel").doCommand();
        const job = await p;
        assert.isBelow(Date.now() - t1, 1500, "at once");
        assert.equal(job.state, "cancelled", job.error);
        assert.notOk(button("again"), "cancelled is not failed");
        await wvT.sleep(Math.max(0, t + 15000 - Date.now()));   // fixed-wait: until after arXiv's answer, 12 s
        assert.equal(await count(), n, "nothing saved behind the popup: " + told());
    });

    it("several, three of them arXiv papers that nobody answers: the others are added meanwhile, and Cancel ends them at once", async function () {
        arxiv = () => null;
        const p = wv._wvAmAddMany(win, [...["2101.00016", "2101.00018", "2101.00019"].map((k) => ({ ids: { doi: "", arxiv: k }, hint: k })), ...["ax1", "ax2"].map((k) => ({ ids: { doi: DOI(k) }, hint: k }))]);
        assert.ok(await wvT.waitFor(() => /\b2 added\b/.test(txt(panel().querySelector(".wv-am-report"))), 15000, 50), "the two others: " + lines() + " " + told());
        assert.equal(at("export.arxiv.org").length, 1, "arXiv is still waited for: " + told());
        assert.ok(button("cancel"), "Cancel");
        const t = Date.now();
        button("cancel").doCommand();
        const job = await p;
        assert.isBelow(Date.now() - t, 1500, "at once");
        assert.deepEqual(job.parts.map((x) => x.state), ["cancelled", "cancelled", "cancelled", "saved", "saved"]);
    });

    it("several arXiv papers whose journal's record Crossref refuses without end: arXiv is not blamed for it, and its next paper is asked for", async function () {
        const own = "2101.00025";
        arxiv = (p) => { const id = (/id_list=([\d.]+)/.exec(p) || [])[1]; return { body: feed(id, id === own ? "" : DOI("axj" + id)) }; };
        crossref = () => ({ status: 503 });
        wv._wvAmAxStep = 12000;
        const p = wv._wvAmAddMany(win, ["2101.00021", "2101.00022", "2101.00023", "2101.00024", own].map((k) => ({ ids: { doi: "", arxiv: k }, hint: k })));
        ends.push(p);
        const job = await p;
        // Zotero 11 keeps arXiv's own record for all; Zotero 10 goes on asking Crossref, which two papers in a row are enough to give up.
        assert.equal(job.parts[4].state, "saved", job.parts.map((x) => x.state + " " + x.error).join(" | ") + " " + told());
        for (const x of job.parts) if (x.state !== "saved") assert.match(x.error, /^(Crossref did not answer: nothing was added|Not asked: Crossref was not answering)$/);
    });

    it("an arXiv paper with a journal's DOI, while Crossref asks to wait: said on its line, and it stays said", async function () {
        arxiv = () => ({ body: feed("2101.00017", DOI("axheld")) });
        crossref = (p, n) => (p.includes("held0") && n === 1 ? { status: 429, retry: "20" } : {});
        const first = addDoi("held0");
        assert.ok(await says(/^Crossref asked to wait: trying again shortly…$/, 8000), "fixture: " + lines() + " " + told());
        const p = addAx("2101.00017");
        assert.ok(await wvT.waitFor(() => at("export.arxiv.org").length, 8000, 20), "arXiv asked: " + told());
        assert.ok(await says(/^Crossref asked to wait: trying again shortly…$/, 3000), "said: " + lines());
        await wvT.sleep(6000);   // fixed-wait: past the 5 s after which a request is said to be slow
        assert.include(lines().join(" | "), "Crossref asked to wait: trying again shortly…");
        assert.equal((await p).state, "saved", told());
        assert.equal((await first).state, "saved", told());
    });

    it("Crossref asks to wait while an arXiv paper stands in its queue: said on that paper's line", async function () {
        arxiv = () => ({ body: feed("2101.00026", DOI("axqueue")) });
        crossref = (p, n) => (p.includes("queue0") && n === 1 ? { ms: 4000, status: 429, retry: "15" } : {});
        const first = addDoi("queue0");
        assert.ok(await wvT.waitFor(() => asked("queue0").length, 8000, 20), "fixture: " + told());
        const p = addAx("2101.00026");
        assert.ok(await wvT.waitFor(() => at("export.arxiv.org").length, 3000, 20), "fixture: arXiv asked before the refusal: " + told());
        assert.ok(await says(/^Crossref asked to wait: trying again shortly…$/, 9000), "said: " + lines() + " " + told());
        assert.equal((await p).state, "saved", told());
        assert.equal((await first).state, "saved", told());
    });

    it("arXiv's own record, kept when Crossref refuses the journal's, does not count as an answer of Crossref", async function () {
        arxiv = () => ({ body: feed("2101.00027", DOI("axcount")) });
        crossref = () => ({ status: 503 });
        wv._wvAmAxStep = 12000;
        const work = wv._wvAmWork, own = Object.prototype.hasOwnProperty.call(wv, "_wvAmWork");
        // One paper before it found Crossref silent.
        wv._wvAmWork = function (job, todo) { job.crGroups = { crossref: { bad: 1 } }; return work.call(this, job, todo); };
        let job;
        try { job = await ended(wv._wvAmAddMany(win, [{ ids: { doi: "", arxiv: "2101.00027" }, hint: "count" }])); }
        finally { if (own) wv._wvAmWork = work; else delete wv._wvAmWork; }
        // Zotero 11 gives up and keeps arXiv's record; Zotero 10 goes on asking until the limit, one more silence.
        assert.equal(job.crGroups.crossref.bad, job.parts[0].state === "saved" ? 1 : 2, job.parts[0].state + " " + job.parts[0].error);
    });

    // ---- the file of a paper that is in the library (addpaper374): Zotero downloads arXiv's PDF as part of its save ---------------
    const PDF = "%PDF-1.4\n1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 200 200] >>\nendobj\ntrailer\n<< /Size 4 /Root 1 0 R >>\n%%EOF\n";
    const pdfs = () => log.filter((r) => /(^|\.)arxiv\.org$/.test(r.host) && r.host !== "export.arxiv.org");
    const pdfLine = () => { const r = panel() && panel().querySelector(".wv-am-pdf"); return r ? r.getAttribute("data-wv-am-pdf") : ""; };
    /** Ends every request still without an answer: its asker is told that the connection is gone, and the next try is refused. */
    const drop = () => { files = () => ({ status: 404 }); for (const [t] of sockets.splice(0)) { try { t.close(0); } catch (e) {} } };

    it("arXiv's PDF comes: attached to the paper, which is said to be added before it", async function () {
        arxiv = () => ({ body: feed("2101.00031") });
        files = () => ({ ms: 4000, body: PDF });
        const p = addAx("2101.00031");
        assert.ok(await wvT.waitFor(() => pdfs().length, 8000, 20), "asked: " + told());
        const t = Date.now();
        assert.ok(await wvT.waitFor(() => /Saved to/.test(txt(panel())) && pdfLine() === "looking", 2500, 20), "added, its file looked for: " + txt(panel()) + " " + pdfLine());
        assert.isBelow(Date.now() - t, 3000);
        const job = await p, kids = job.item.getAttachments().map((id) => /** @type {any} */ (Zotero.Items.get(id)));
        assert.deepEqual(kids.map((k) => k.attachmentContentType), ["application/pdf"], told());
        assert.equal(pdfLine(), "attached");
    });

    it("arXiv's PDF refused: the paper is added, then “No file found”", async function () {
        arxiv = () => ({ body: feed("2101.00032") });
        const job = await addAx("2101.00032");
        assert.equal(job.state, "saved", job.error);
        assert.isAtLeast(pdfs().length, 1, "asked: " + told());
        assert.lengthOf(job.item.getAttachments(), 0);
        assert.equal(pdfLine(), "none");
    });

    it("arXiv's PDF never comes: the paper is said to be added at once, and the next paper is added meanwhile", async function () {
        arxiv = () => ({ body: feed("2101.00033") });
        files = () => null;
        const p = addAx("2101.00033");
        try {
            assert.ok(await wvT.waitFor(() => /Saved to/.test(txt(panel())), 6000, 20), "added: " + txt(panel()) + " " + told());
            assert.equal(pdfLine(), "looking");
            assert.equal(await count(), 1);
            assert.ok(await wvT.waitFor(() => pdfs().length, 5000, 20), "fixture: its file is asked for: " + told());
            assert.equal((await addDoi("beside2")).state, "saved", told());
            assert.equal(await count(), 2);
        }
        finally { drop(); }
        assert.equal((await p).state, "saved");
    });

    it("the copy of the paper's web page never ends: its PDF is attached and said, and the Add is over", async function () {
        arxiv = () => ({ body: feed("2101.00036") });
        files = (q) => (/pdf/.test(q) ? { body: PDF } : { status: 404 });
        const A = /** @type {any} */ (Zotero.Attachments), real = A.importFromURL, copies = [];
        A.importFromURL = function (o) { if (o.contentType !== "text/html") return real.apply(this, [o]); copies.push(o); return new Promise(() => {}); };
        Zotero.Prefs.set("automaticSnapshots", true);
        try {
            const job = await Promise.race([addAx("2101.00036"), wvT.sleep(20000)]);   // fixed-wait: the most it may take, when it does not end
            assert.isOk(job, "over: " + txt(panel()) + " " + told());
            assert.equal(job.state, "saved", job.error);
            assert.equal(pdfLine(), "attached");
            assert.deepEqual(copies.map((o) => [o.parentItemID, /\/abs\//.test(o.url)]), [[job.item.id, true]], "the page is copied, once, after the PDF");
        }
        finally { A.importFromURL = real; Zotero.Prefs.set("automaticSnapshots", false); }
    });

    const PAGES = /** @type {Record<string, () => any>} */ ({
        "comes": () => ({ type: "text/html", body: "<!DOCTYPE html><html><head><title>WV-TEST page</title></head><body><p>Invented.</p></body></html>" }),
        "is refused with an empty answer (404)": () => ({ status: 404 }),   // Zotero's copy never ends then
        "never answers": () => null,
        "is refused with a page (404)": () => ({ status: 404, type: "text/html", page: "<!DOCTYPE html><html><head><title>WV-TEST not found</title></head><body><p>Not here.</p></body></html>" }),
    });
    for (const name of Object.keys(PAGES)) {
        it("the paper's web page " + name + ": the Add is over with its PDF, the popup closes, the paper stays", async function () {
            const id = "2101.0007" + Object.keys(PAGES).indexOf(name);
            arxiv = () => ({ body: feed(id) });
            files = (q) => (/pdf/.test(q) ? { body: PDF } : PAGES[name]());
            Zotero.Prefs.set("automaticSnapshots", true);
            try {
                const job = await Promise.race([addAx(id), wvT.sleep(20000)]);   // fixed-wait: the most it may take, when it does not end
                assert.isOk(job, "over: " + txt(panel()) + " " + told());
                assert.equal(job.state, "saved", job.error);
                assert.equal(pdfLine(), "attached");
                const types = () => job.item.getAttachments().map((k) => /** @type {any} */ (Zotero.Items.get(k)).attachmentContentType).sort();
                if (name === "comes") assert.ok(await wvT.waitFor(() => types().join() === "application/pdf,text/html", 30000, 50), "the page's copy follows: " + types() + " " + told());
                else assert.deepEqual(types(), ["application/pdf"]);
                assert.ok(pdfs().some((r) => /\/abs\//.test(r.path)) || await wvT.waitFor(() => pdfs().some((r) => /\/abs\//.test(r.path)), 5000, 20), "fixture: the page is asked for: " + told());
                /** @type {any} */ (panel().querySelector(".wv-am-done")).click();
                assert.ok(await wvT.waitFor(() => !panel() || panel().state === "closed", 5000, 20), "the popup closes");
                assert.isTrue(Zotero.Items.exists(job.item.id) && !job.item.deleted, "the paper stays");
            }
            finally { Zotero.Prefs.set("automaticSnapshots", false); drop(); }
        });
    }

    it("a library that keeps no files: the paper's web page is not copied, nor its PDF", async function () {
        arxiv = () => ({ body: feed("2101.00037") });
        const lib = /** @type {any} */ (Zotero.Libraries.get(MY)), A = /** @type {any} */ (Zotero.Attachments), real = A.importFromURL, asked = [];
        A.importFromURL = async (o) => { asked.push(o.url); return null; };
        Object.defineProperty(lib, "filesEditable", { value: false, configurable: true });
        Zotero.Prefs.set("automaticSnapshots", true);
        try {
            const items = await wv._wvAmLookup({ key: "arXiv", value: "2101.00037" }, { libraryID: MY, collectionID: null });
            assert.lengthOf(items, 1);
            await wvT.sleep(500);   // fixed-wait: the copy would begin at once
            assert.deepEqual(asked, []);
        }
        finally { delete lib.filesEditable; A.importFromURL = real; Zotero.Prefs.set("automaticSnapshots", false); }
        assert.isTrue(lib.filesEditable, "the fixture taken back");
    });

    it("a record that names a link and no file: the link is with the paper when the save is over, so a move takes it along", async function () {
        const T = /** @type {any} */ (Zotero.Translate), Search = T.Search;
        T.Search = class {
            setIdentifier() {}
            async getTranslators() { return [{ label: "WV-TEST" }]; }
            setTranslator() {}
            async translate() { return [{ itemType: "journalArticle", title: "WV-TEST crossref link", DOI: DOI("link"), creators: [], tags: [], notes: [], attachments: [{ title: "Its page", url: "https://journal.example/link", mimeType: "text/html", snapshot: false }] }]; }
        };
        let items;
        try { items = await wv._wvAmLookup({ key: "DOI", value: DOI("link") }, { libraryID: MY, collectionID: null }); }
        finally { T.Search = Search; }
        assert.lengthOf(items, 1);
        assert.lengthOf(items[0].getAttachments(), 1, "at the moment the save is said to be over");
    });

    it("arXiv's PDF never comes: waited for no longer than the limit, then another is looked for as for any paper", async function () {
        arxiv = () => ({ body: feed("2101.00034") });
        files = () => null;
        wv._wvAmFileMost = 4000;
        const looked = [], find = Zotero.Attachments.addAvailableFile;
        Zotero.Attachments.addAvailableFile = async (it) => { looked.push(it.id); return false; };
        const t = Date.now();
        try {
            const job = await addAx("2101.00034");
            assert.isBelow(Date.now() - t, 12000, told());
            assert.equal(job.state, "saved", job.error);
            assert.notOk(job.finding, "it can be moved now");
            assert.deepEqual(looked, [job.item.id]);
            assert.equal(pdfLine(), "none");
        }
        finally { Zotero.Attachments.addAvailableFile = find; drop(); }
    });

    it("the save waits longer for the database than the limit for the file: the Add ends", async function () {
        arxiv = () => ({ body: feed("2101.00035") });
        wv._wvAmFileMost = 1;
        const S = /** @type {any} */ (Zotero.Translate).ItemSaver.prototype, save = S.saveItems;
        S.saveItems = async function (...a) { await wvT.sleep(300); return save.apply(this, a); };   // fixed-wait: a long write before this one
        try {
            const job = await Promise.race([addAx("2101.00035"), wvT.sleep(15000)]);   // fixed-wait: the most it may take, when it does not end
            assert.isOk(job, "over: " + txt(panel()));
            assert.equal(job.state, "saved", job.error);
        }
        finally { S.saveItems = save; }
    });

    it("Cancel while an arXiv paper is being saved: its PDF, which never comes, keeps the others waiting no more", async function () {
        arxiv = (q) => ({ body: feed((/id_list=([\d.]+)/.exec(q) || [])[1]) });
        files = () => null;
        wv._wvAmAxStep = 60000;
        const S = /** @type {any} */ (Zotero.Translate).ItemSaver.prototype, save = S.saveItems;
        let at = 0;
        S.saveItems = function (...a) { if (!at) { at = Date.now(); button("cancel").doCommand(); } return save.apply(this, a); };
        const report = () => txt(panel() && panel().querySelector(".wv-am-report"));
        try {
            const p = ended(wv._wvAmAddMany(win, [1, 2, 3, 4, 5].map((k) => ({ ids: { doi: "", arxiv: "2101.0006" + k }, hint: String(k) }))));
            assert.ok(await wvT.waitFor(() => at, 15000, 20), "fixture: one is being saved");
            assert.ok(await wvT.waitFor(() => /^\d added · \d cancelled$/.test(report()), 5000, 20), "over: " + report() + " " + told());
            drop();
            const states = (await p).parts.map((x) => x.state);
            assert.include(states, "saved");
            assert.include(states, "cancelled");
            assert.notInclude(states, "saving");
        }
        finally { S.saveItems = save; drop(); }
    });

    it("five arXiv papers whose PDFs never come: three downloads at once, all five added; Cancel ends the wait of those left", async function () {
        const ids = (n) => ["2101.0004", "2101.0005"][n];
        arxiv = (q) => ({ body: feed((/id_list=([\d.]+)/.exec(q) || [])[1]) });
        files = () => null;
        wv._wvAmAxStep = 4000;
        const add = (n) => ended(wv._wvAmAddMany(win, [1, 2, 3, 4, 5].map((k) => ({ ids: { doi: "", arxiv: ids(n) + k }, hint: String(k) }))));
        const report = () => txt(panel() && panel().querySelector(".wv-am-report"));
        try {
            const p = add(0);
            assert.ok(await wvT.waitFor(() => pdfs().length === 3, 15000, 20), "three: " + told());
            await wvT.sleep(1500);   // fixed-wait: a fourth would be asked for at once
            assert.lengthOf(pdfs(), 3, told());
            assert.ok(await wvT.waitFor(() => /^5 added/.test(report()), 20000, 50), "all: " + report() + " " + told());
            drop();
            assert.deepEqual((await p).parts.map((x) => x.state), ["saved", "saved", "saved", "saved", "saved"]);
            log = [];
            files = () => null;
            wv._wvAmAxStep = 60000;
            const q = add(1);
            assert.ok(await wvT.waitFor(() => pdfs().length === 3 && button("cancel"), 15000, 20), "again three: " + told());
            const t = Date.now();
            button("cancel").doCommand();
            assert.ok(await wvT.waitFor(() => /3 added · 2 cancelled/.test(report()), 3000, 20), "over: " + report());
            assert.isBelow(Date.now() - t, 3000);
            drop();
            await q;
        }
        finally { drop(); }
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

    it("a printed arXiv number of plainly another paper: not added, and said, alone and among several; its neighbour is added; no title printed, it is added as before", async function () {
        const T = { "2101.00061": "Markers of illness among hospital patients in winter", "2101.00062": work("other").t, "2101.00063": "Markers of illness among hospital patients in winter" };
        arxiv = (p) => { const id = Object.keys(T).find((x) => p.includes(x)); return { body: feed(id).replace(/<title>[^<]*/, "<title>WV-TEST crossref " + T[id]) }; };
        const by = (text, id) => wv._wvAmRefIds(null, { text: text + ". arXiv:" + id });
        const said = /^The printed arXiv number is another paper’s, “WV-TEST crossref Markers of illness among hospital patients in winter”: nothing was added$/;
        const saved = async () => { const s = /** @type {any} */ (new Zotero.Search()); s.libraryID = MY; s.addCondition("title", "contains", "Markers of illness"); return (await s.search()).length; };
        const one = await ended(wv._wvAmAdd(win, by(REFS.slow, "2101.00061"), REFS.slow));
        assert.equal(one.state, "failed", told());
        assert.match(lines()[0], said);
        const job = await ended(wv._wvAmAddMany(win, [{ ids: by(REFS.slow, "2101.00061"), hint: "a" }, { ids: by(REFS.other, "2101.00062"), hint: "b" }]));
        assert.deepEqual(job.parts.map((x) => x.state), ["failed", "saved"], told());
        assert.match(lines()[0], said);
        assert.equal(asked("/works?").length, 0, "no search for it, as for a DOI");
        assert.equal(await saved(), 0, "nothing was saved");
        const bare = "Rivera NK, Zhang Y, Okafor A, Phys. Rev. E 84, 016302 (2011)";
        const short = await ended(wv._wvAmAdd(win, by(bare, "2101.00063"), bare));
        assert.equal(short.state, "saved", "nothing to compare it with: " + short.error);
    });

    it("an arXiv number nobody knows: said to be not found, no Try Again, no search by the reference's words; arXiv's own error the same; beside a DOI nobody knows, its words are next", async function () {
        const none = '<?xml version="1.0" encoding="UTF-8"?><feed xmlns="http://www.w3.org/2005/Atom"></feed>';
        const wrong = none.replace("></feed>", "><entry><id xmlns=\"http://www.w3.org/2005/Atom\">http://arxiv.org/api/errors#incorrect_id_format_for_x</id><title>Error</title><summary>incorrect id format for x</summary></entry></feed>");
        for (const [k, body] of [none, wrong].entries()) {
            arxiv = () => ({ body });
            const n = "2101.0006" + (4 + k), job = await ended(wv._wvAmAdd(win, wv._wvAmRefIds(null, { text: REFS.slow + ". arXiv:" + n }), REFS.slow));
            assert.equal(job.state, "failed", told());
            assert.include(lines()[0], "Zotero could not find a record for arXiv " + n);
            assert.notOk(button("again"), "asked again, it is not there either");
            assert.equal(asked("/works?").length, 0, told());
        }
        unknown = [DOI("wrong")];
        const job = await ended(wv._wvAmAdd(win, wv._wvAmRefIds(null, { text: REFS.slow + ". doi:" + DOI("wrong") + ". arXiv:2101.00066" }), REFS.slow));
        assert.equal(job.state, "saved", job.error + " " + told());
        assert.equal(doiOf(job), DOI("slow"), "found by its words");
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

    /** An article of My Library that says `doi`, saved outside Add. */
    async function article(k, doi) {
        const it = /** @type {any} */ (new Zotero.Item("journalArticle"));
        it.libraryID = MY;
        it.setField("title", "WV-TEST crossref " + k);
        it.setField("DOI", doi);
        await it.saveTx({ skipSelect: true });
        return it;
    }
    const inMy = async (k) => {
        const s = /** @type {any} */ (new Zotero.Search());
        s.libraryID = MY;
        s.addCondition("title", "contains", "WV-TEST crossref " + k);
        return (await s.search()).length;
    };

    it("the paper comes in from elsewhere while its record is asked for: no second copy, alone and among several (refpopup359)", async function () {
        for (const k of ["late1", "late2"]) {
            crossref = (p) => (p.includes(k) ? { ms: 2500 } : {});
            titles = { [DOI(k)]: k };
            const p = k === "late1" ? addDoi(k) : ended(wv._wvAmAddMany(win, [{ ids: { doi: DOI(k), arxiv: "" }, hint: k }]));
            assert.ok(await wvT.waitFor(() => asked(k).length, 10000, 20), k + ": its record is asked for");
            const it = await article(k, DOI(k)), r = await p, job = r.parts ? r.parts[0] : r;
            assert.equal(job.state, "duplicate", k + ": " + job.error);
            assert.equal(job.item && job.item.id, it.id, k);
            assert.equal(await inMy(k), 1, k + ": one copy");
            assert.equal(asked(k).length, 1, told());
        }
    });

    it("a PMID whose record says a DOI the library has: that item, nothing saved (refpopup359)", async function () {
        const it = await article("bypmid", DOI("bypmid"));
        let fits = null;
        wv._wvAmLookup = async function (_ident, _t, _found, f) { fits = await f({ title: "WV-TEST crossref bypmid", DOI: DOI("bypmid").toUpperCase(), creators: [] }); return []; };
        let job;
        try { job = await ended(wv._wvAmAdd(win, { doi: "", pmid: "123457" }, "pmid")); }
        finally { if (origLookup) wv._wvAmLookup = origLookup; else delete wv._wvAmLookup; }
        assert.equal(fits, false, "its record is not to be saved");
        assert.equal(job.state, "duplicate", job.error);
        assert.equal(job.item.id, it.id);
    });

    // The search failed without a word and answered "not there": the paper was saved, a second copy when it was there.
    it("the last look in the library fails: nothing saved, the popup says so, and Try Again adds it (refpopup359)", async function () {
        const S = /** @type {any} */ (Zotero.Search).prototype, search = S.search;
        for (const k of ["broke1", "broke2", "brokepmid"]) {
            const many = k === "broke2", pmid = k === "brokepmid";
            let armed = false, failed = 0;
            // From the moment the record is asked for: the check before it has passed.
            crossref = (p) => { if (p.includes(k)) armed = true; return {}; };
            titles = { [DOI(k)]: k };
            S.search = function (...a) {
                if (armed && Object.values(this.getConditions()).some((c) => /** @type {any} */ (c).condition === "DOI")) { failed++; return Promise.reject(new Error("WV-TEST the search fails")); }
                return search.apply(this, a);
            };
            if (pmid) wv._wvAmLookup = async function (_ident, _t, _found, f) { armed = true; assert.ok(await f({ title: "WV-TEST crossref " + k, DOI: DOI(k), creators: [] })); return []; };
            let r;
            try {
                r = await (many ? ended(wv._wvAmAddMany(win, [{ ids: { doi: DOI(k), arxiv: "" }, hint: k }]))
                    : pmid ? ended(wv._wvAmAdd(win, { doi: "", pmid: "123458" }, k)) : addDoi(k));
            }
            finally {
                S.search = search;
                if (origLookup) wv._wvAmLookup = origLookup; else delete wv._wvAmLookup;
            }
            const job = r.parts ? r.parts[0] : r;
            assert.equal(failed, 1, k + ": fixture, the last look failed");
            assert.equal(job.state, "failed", k + ": " + job.error);
            assert.equal(await inMy(k), 0, k + ": nothing saved");
            assert.ok(await says(/^Zotero could not save (DOI|PMID) /), k + ": said: " + lines());
            assert.ok(button("again"), k + ": Try Again");
            if (pmid) continue;
            assert.equal(asked(k).length, 1, k + ": Crossref is not asked again: " + told());
            await ended(wv._wvAmAgain(r));
            assert.equal(job.state, "saved", k + ": " + job.error);
            assert.equal(await inMy(k), 1, k + ": one copy");
        }
    });

    it("an item whose DOI is kept with \"%2F\" is found before anything is asked (refpopup359)", async function () {
        const it = await article("escaped", DOI("escaped").replace("/", "%2F")), job = await addDoi("escaped");
        assert.equal(job.state, "duplicate", job.error);
        assert.equal(job.item.id, it.id);
        assert.equal(log.length, 0, told());
    });

    it("an item whose DOI was kept with the sentence's dot is found before anything is asked", async function () {
        const it = await article("dotted", DOI("dotted") + "."), job = await addDoi("dotted");
        assert.equal(job.state, "duplicate", job.error);
        assert.equal(job.item.id, it.id);
        assert.equal(log.length, 0, told());
    });

    it("a record whose DOI ends with the sentence's dot, as arXiv's may: the library's item is found, kept with the dot or without", async function () {
        for (const [k, end] of [["dotboth", "."], ["dotrecord", ""]]) {
            const it = await article(k, DOI(k) + end), found = await wv._wvAmFindDoi(MY, DOI(k) + ".");
            assert.equal(found && found.id, it.id, k);
        }
    });
});
