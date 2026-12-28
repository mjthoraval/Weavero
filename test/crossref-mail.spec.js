/* global describe, it, before, after, beforeEach, afterEach, assert, Zotero, Services, IOUtils, PathUtils, wvT, Cc, Ci, TextEncoder */

// The user's own e-mail address for Crossref (crossmail150; MJT 2026-12-26 18:42, "Ok" to an optional field, empty by default, sent
// only to Crossref): Settings > Weavero > Literature > Data Sources, and where the address goes. The requests are really sent, to
// a server of this file's own, which reads their headers: Zotero.HTTP.request is given its address in place of each service's.
// Nothing goes online (a request that would is stopped and noted). Addresses at example.org, made up. The words an address may
// have and the gate's turns: test/unit/crossref-mail.unit.ts, crossref-gate.unit.ts.
//
// With WV_TEST_OUT: pictures in <WV_TEST_OUT>/crossref-mail/<state>-<light|dark>-z<major>.png.

describe("Weavero — an email address for Crossref", function () {
    this.timeout(90000);
    const PREF = "weaveroKeys.crossrefEmail", MAIL = "reader.one@example.org", OTHER = "ada@lab.example.org";
    const DARK = "ui.systemUsesDarkTheme", FOLDS = ["_prefsOpenG5", "_prefsOpenG11"].map((k) => "extensions.zotero.weavero." + k);
    const WORKS = "https://api.crossref.org/works", REC = "https://api.crossref.org/v1/works/";
    const named = (r) => (/^user-agent: (.*)$/im.exec(r.head) || [])[1] || "";
    let wv, win, srv, obs, orig;
    let log = [], away = [], open = 0, most = 0;
    /** What the server answers: (host, path) => {status, ms, location, headers, body}. */
    let answer = /** @type {any} */ (() => ({}));
    const sockets = [];
    const setMail = (v) => Zotero.Prefs.set(PREF, v);
    const local = (url) => String(url).replace(/^https:\/\//, "http://127.0.0.1:" + srv.port + "/");
    const ask = (q) => wv._wvRefsWebFetch(WORKS + "?wv=" + q);
    const fails = async (/** @type {any} */ p) => /** @type {any} */ (await failing(p));
    const failing = async (p) => { try { await p; } catch (e) { return e; } assert.fail("it did not fail"); };

    before(async function () {
        wv = wvT.plugin();
        win = Zotero.getMainWindow();
        for (const m of ["_wvRefsWebFetch", "_wvRefsOnlineFetch", "_wvPeopleGet", "_wvPeoplePost", "_wvBkExport", "_wvRefsReportUrl"]) wvT.method(m);
        await wv._wvPeopleLoad();
        srv = Cc["@mozilla.org/network/server-socket;1"].createInstance(Ci.nsIServerSocket);
        srv.init(-1, true, -1);
        srv.asyncListen({
            onSocketAccepted(_s, t) {
                const inp = t.openInputStream(0, 0, 0).QueryInterface(Ci.nsIAsyncInputStream), out = t.openOutputStream(Ci.nsITransport.OPEN_BLOCKING, 0, 0);
                const sis = Cc["@mozilla.org/scriptableinputstream;1"].createInstance(Ci.nsIScriptableInputStream);
                sis.init(inp);
                // Kept: a stream that is garbage-collected closes its connection, and Gecko sends the request again.
                sockets.push([t, inp, out, sis]);
                let head = "";
                const more = () => inp.asyncWait({ onInputStreamReady() {
                    try { head += sis.read(sis.available()); } catch (e) { return; }
                    if (!head.includes("\r\n\r\n")) { more(); return; }
                    const m = /^\/([^/]+)(\/.*)$/.exec(head.split(" ")[1]), r = { host: m ? m[1] : "", path: m ? m[2] : "", head: head.split("\r\n\r\n")[0] };
                    log.push(r);
                    const a = answer(r.host, r.path) || {}, cr = r.host === "api.crossref.org";
                    if (cr) most = Math.max(most, ++open);
                    win.setTimeout(() => {
                        if (cr) open--;
                        const body = a.body || "{}";
                        const h = "HTTP/1.1 " + (a.status || 200) + " X\r\nContent-Type: application/json; charset=utf-8\r\nContent-Length: " + new TextEncoder().encode(body).length + "\r\nCache-Control: no-store\r\nConnection: close\r\n"
                            + Object.entries(a.headers || {}).map(([k, v]) => k + ": " + v + "\r\n").join("") + "\r\n" + unescape(encodeURIComponent(body));
                        try { out.write(h, h.length); out.close(); } catch (e) { /* the asker is gone */ }
                    }, a.ms || 0);
                } }, 0, 0, Services.tm.mainThread);
                more();
            },
            onStopListening() {},
        });
        obs = { observe(s) {
            const c = s.QueryInterface(Ci.nsIHttpChannel);
            if (/^(127\.0\.0\.1|localhost)$/.test(c.URI.asciiHost)) return;
            let agent = "";
            try { agent = c.getRequestHeader("User-Agent"); } catch (e) {}
            away.push({ host: c.URI.asciiHost, agent });
            if (/crossref|doi\.org|openalex|semanticscholar|example/.test(c.URI.asciiHost)) c.cancel(0x804B0002);
        } };
        Services.obs.addObserver(obs, "http-on-modify-request");
        orig = Zotero.HTTP.request;
        Zotero.HTTP.request = /** @type {any} */ (function (method, url, ...rest) { return orig.call(Zotero.HTTP, method, local(url), ...rest); });
    });

    // `open` is not set to 0: an answer still under way takes itself off it.
    beforeEach(function () { log = []; away = []; most = 0; answer = () => ({}); wv._wvAmCrForget(); });
    afterEach(function () {
        setMail("");
        wv._wvAmCrForget();
        const out = away.filter((r) => /crossref|doi\.org|openalex|semanticscholar|example/.test(r.host) || /@/.test(r.agent));
        assert.deepEqual(out, [], "left this computer");
    });
    after(function () {
        // Set back to "", never cleared: a cleared pref cannot be created again before a restart.
        try { setMail(""); } catch (e) {}
        if (orig) Zotero.HTTP.request = orig;
        if (obs) Services.obs.removeObserver(obs, "http-on-modify-request");
        if (srv) srv.close();
        for (const [t] of sockets) { try { t.close(0); } catch (e) {} }
    });

    it("none at first; with one, every request of Weavero to Crossref has it in its User-Agent, after Zotero's own, and none in its address", async function () {
        assert.strictEqual(Zotero.Prefs.get(PREF), "", "registered, empty");
        await ask("none");
        const own = named(log[0]);
        assert.match(own, /Zotero\/|Mozilla\//);
        assert.notMatch(log[0].head, /mailto|@/i);
        setMail(MAIL);
        await ask("mail");
        await wv._wvRefsOnlineFetch(WORKS + "/10.5555%2Fwv.mail", 10000);
        assert.lengthOf(log, 3);
        for (const r of log.slice(1)) {
            assert.strictEqual(named(r), own + " (mailto:" + MAIL + ")", r.path);
            assert.notMatch(decodeURIComponent(r.path), /mailto|@/i, "its address");
            assert.strictEqual(r.head.split(MAIL).length, 2, "once, in that header alone");
            assert.notMatch(r.head, /^(cookie|from|referer):/im);
        }
    });

    it("no other service gets it: OpenAlex, Semantic Scholar, ORCID, and Zotero's own lookup of a DOI (doi.org, then Crossref)", async function () {
        setMail(MAIL);
        await wv._wvPeopleGet("https://api.openalex.org/works/W1?select=id");
        await wv._wvPeopleGet("https://api.semanticscholar.org/graph/v1/author/1?fields=name");
        await wv._wvPeoplePost("https://api.semanticscholar.org/graph/v1/paper/batch?fields=abstract", { ids: ["DOI:10.5555/a"] });
        await wv._wvPeopleGet("https://pub.orcid.org/v3.0/0000-0000-0000-0000/record");
        answer = (host, path) => (host === "doi.org" ? { status: 302, headers: { Location: local(REC + path.slice(1) + "/transform") } }
            : { body: JSON.stringify({ type: "article-journal", title: "WV-TEST mail", DOI: "10.5555/wv.mail", author: [{ family: "Adder", given: "Ada" }], issued: { "date-parts": [[2020]] } }) });
        const t = /** @type {any} */ (new Zotero.Translate.Search());
        t.setIdentifier({ DOI: "10.5555/wv.mail" });
        t.setTranslator(await t.getTranslators());
        const items = await t.translate({ libraryID: false });
        assert.strictEqual(items[0].title, "WV-TEST mail");
        const hosts = log.map((r) => r.host);
        for (const h of ["api.openalex.org", "api.semanticscholar.org", "pub.orcid.org", "doi.org", "api.crossref.org"]) assert.include(hosts, h);
        for (const r of log) assert.notMatch(decodeURIComponent(r.path) + r.head, /mailto|@/i, r.host);
    });

    it("a redirect: on Crossref's own host it is asked there, once; to another host it is not followed, a failure without the address", async function () {
        setMail(MAIL);
        answer = (_h, path) => (/wv=moved/.test(path) ? { status: 301, headers: { Location: REC + "10.5555%2Fnew" } } : { body: '{"at":"new"}' });
        assert.deepEqual(JSON.parse(JSON.stringify(await ask("moved"))), { at: "new" });
        assert.deepEqual(log.map((r) => r.path), ["/works?wv=moved", "/v1/works/10.5555%2Fnew"]);
        for (const r of log) assert.include(named(r), MAIL);
        for (const to of ["https://example.org/elsewhere", "http://api.crossref.org/works?plain=1", "https://doi.org/10.5555/x"]) {
            log = [];
            answer = () => ({ status: 302, headers: { Location: to } });
            const e = await fails(ask("away"));
            assert.lengthOf(log, 1, to);
            assert.notInclude(String(e) + JSON.stringify(e) + e.stack, MAIL);
        }
        // Moved again and again on Crossref's host: two requests at most.
        log = [];
        answer = (_h, path) => ({ status: 302, headers: { Location: WORKS + "?again=" + path.length } });
        await fails(ask("loop"));
        assert.lengthOf(log, 2);
    });

    it("in no debug line, no error, no report, no backup and no export", async function () {
        setMail(MAIL);
        const said = [], origDebug = Zotero.debug, origLog = Zotero.logError;
        const text = (m) => { if (typeof m === "string") return m; let j = ""; try { j = JSON.stringify(m); } catch (e) {} return String(m) + " " + j + " " + ((m && m.stack) || ""); };
        Zotero.debug = function (m, ...rest) { said.push(text(m)); return origDebug.call(this, m, ...rest); };
        Zotero.logError = function (m, ...rest) { said.push(text(m)); return origLog.call(this, m, ...rest); };
        const dir = PathUtils.join(PathUtils.tempDir, "wv-crossref-mail-" + Date.now()), file = PathUtils.join(dir, "export.json");
        let backup = null;
        try {
            await ask("fine");
            for (const status of [400, 404, 429, 500]) {
                answer = () => ({ status, body: '{"message":"no"}' });
                const e = await fails(ask("bad" + status));
                said.push(text(e));
            }
            answer = () => ({ ms: 3000 });
            said.push(text(await fails(wv._wvRefsWebFetch(WORKS + "?wv=slow", 500))));
            assert.isAbove(said.filter((l) => /\/works\?wv=/.test(l)).length, 4, "the requests are in the debug output");
            await IOUtils.makeDirectory(dir);
            const x = await wv._wvBkExport(file);
            assert.isOk(x && x.ok, "exported");
            const exported = await IOUtils.readUTF8(file);
            assert.isAbove(exported.length, 100);
            backup = await wv._wvBackupNow("manual", { quiet: true });
            assert.isTrue(backup.ok, "backed up: " + backup.error);
            const settings = await IOUtils.readUTF8(PathUtils.join(backup.dir, "settings.json"));
            const report = decodeURIComponent(String(wv._wvRefsReportUrl({ surface: "references", refText: "Adder A. 2020. Invented Letters 1:1", citing: null })).replace(/\+/g, " "));
            assert.include(report, "Invented Letters");
            const kept = Services.console.getMessageArray().map((m) => String(m && m.message)).join("\n");
            for (const [what, t] of [["debug lines and errors", said.join("\n")], ["the export", exported], ["the backup", settings], ["the report", report], ["the error console", kept]]) {
                assert.notInclude(t, MAIL, what);
                assert.notInclude(t, "crossrefEmail", what);
            }
        }
        finally {
            Zotero.debug = origDebug;
            Zotero.logError = origLog;
            await IOUtils.remove(dir, { recursive: true, ignoreAbsent: true });
            if (backup && backup.dir) await IOUtils.remove(backup.dir, { recursive: true, ignoreAbsent: true });
        }
    });

    it("three requests at a time with an address, one without; typed or cleared, it counts from the next request", async function () {
        answer = () => ({ ms: 1500 });
        // An answer the case before gave up on is still under way at the server.
        assert.ok(await wvT.waitFor(() => open === 0 || null, 10000, 20), "the server is idle");
        const four = async (q) => { most = 0; log = []; await Promise.all([1, 2, 3, 4].map((i) => wv._wvRefsWebFetch(REC + "10.5555%2F" + q + i))); return most; };
        assert.strictEqual(await four("without"), 1);
        setMail(MAIL);
        assert.strictEqual(await four("with"), 3);
        assert.isTrue(log.every((r) => named(r).includes(MAIL)));
        // While one is under way.
        log = [];
        const first = ask("before");
        await wvT.waitFor(() => log.length === 1 || null, 5000, 20);
        setMail(OTHER);
        await ask("after");
        await first;
        assert.include(named(log[0]), MAIL);
        assert.include(named(log[1]), OTHER);
        assert.notInclude(named(log[1]), MAIL);
        setMail("");
        await ask("cleared");
        assert.notMatch(log[2].head, /mailto|@/i);
        // What the setting holds is looked at again as it is sent: nothing that is no address.
        for (const bad of ["reader.one", "a@example.org\r\nX-Other: 1", "a@example.org, b@example.org"]) {
            log = [];
            setMail(bad);
            await ask("bad");
            assert.notMatch(log[0].head, /mailto|@|X-Other/i, JSON.stringify(bad));
        }
    });

    it("the limits Crossref's answers give are kept to: one at a time when they say so", async function () {
        setMail(MAIL);
        answer = () => ({ ms: 800, headers: { "X-Rate-Limit-Limit": "2", "X-Rate-Limit-Interval": "1s", "X-Concurrency-Limit": "1" } });
        await wv._wvRefsWebFetch(REC + "10.5555%2Fsays");
        most = 0;
        await Promise.all([1, 2, 3].map((i) => wv._wvRefsWebFetch(REC + "10.5555%2Fthen" + i)));
        assert.strictEqual(most, 1);
    });

    it("Settings > Data Sources: empty and never filled in; an address is kept trimmed, anything else is said and not used", async function () {
        const saved = FOLDS.map((p) => [p, Services.prefs.prefHasUserValue(p) ? Services.prefs.getStringPref(p) : null]);
        let pw = null;
        try {
            Services.prefs.setStringPref(FOLDS[1], "@A,@B,g11-sources");
            pw = Zotero.Utilities.Internal.openPreferences("zotero-prefpane-general");
            const id = await wvT.waitFor(() => [...pw.Zotero_Preferences.panes.keys()].find((k) => /weavero@mjthoraval/.test(k)) || null, 15000, 50);
            assert.isOk(id, "Weavero's pane registered");
            const doc = pw.document;
            await pw.Zotero_Preferences.navigateToPane(id);
            assert.isOk(await wvT.waitFor(() => doc.querySelector(".wv-pane[data-wv-fold-ready]"), 15000, 50), "the folds bound");
            const g = doc.getElementById("wv-g5-literature");
            if (g.classList.contains("wv-collapsed")) g.querySelector(".wv-collapse-arrow").click();
            const inp = doc.getElementById("wv-cr-mail"), line = doc.getElementById("wv-cr-mail-state");
            assert.isOk(inp && line, "the field and its line");
            await wvT.waitFor(() => inp.getBoundingClientRect().height > 0 || null, 15000, 50);
            assert.isAbove(inp.getBoundingClientRect().height, 0, "in Data Sources");
            const shot = async (state) => {
                const out = Services.env.get("WV_TEST_OUT");
                if (!out) return;
                await IOUtils.makeDirectory(PathUtils.join(out, "crossref-mail"), { createAncestors: true });
                inp.scrollIntoView({ block: "center", behavior: "instant" });
                for (const dark of [0, 1]) {
                    Services.prefs.setIntPref(DARK, dark);
                    await wvT.sleep(400);   // fixed-wait: the theme settles before the picture.
                    const r = doc.documentElement.getBoundingClientRect();
                    const bmp = await pw.browsingContext.currentWindowGlobal.drawSnapshot(new pw.DOMRect(0, 0, r.width, pw.innerHeight), 1, "white");
                    const c = doc.createElementNS("http://www.w3.org/1999/xhtml", "canvas");
                    c.width = bmp.width; c.height = bmp.height;
                    c.getContext("2d").drawImage(bmp, 0, 0);
                    const blob = await new Promise((res) => c.toBlob(res, "image/png"));
                    await IOUtils.write(PathUtils.join(out, "crossref-mail", state + "-" + (dark ? "dark" : "light") + "-z" + String(Services.appinfo.version).split(".")[0] + ".png"), new Uint8Array(await blob.arrayBuffer()));
                }
                Services.prefs.clearUserPref(DARK);
            };
            const type = (v) => { inp.value = v; inp.dispatchEvent(new pw.Event("change", { bubbles: true })); };
            assert.strictEqual(inp.value, "", "empty");
            assert.strictEqual(inp.getAttribute("autocomplete"), "off");
            assert.strictEqual(line.textContent, "");
            await shot("empty");
            type("  " + MAIL + " ");
            assert.strictEqual(Zotero.Prefs.get(PREF), MAIL, "kept trimmed");
            assert.strictEqual(inp.value, MAIL);
            assert.strictEqual(line.textContent, "");
            await shot("address");
            type("reader.one at example.org");
            assert.strictEqual(Zotero.Prefs.get(PREF), "", "the one before is not used either");
            assert.strictEqual(inp.value, "reader.one at example.org", "left to be mended");
            assert.strictEqual(line.textContent, "This is not an email address. It is not used.");
            assert.strictEqual(inp.getAttribute("aria-invalid"), "true");
            await shot("refused");
            type("");
            assert.strictEqual(line.textContent, "", "nothing typed is nothing wrong");
            assert.isFalse(inp.hasAttribute("aria-invalid"));
            assert.strictEqual(Zotero.Prefs.get(PREF), "");
            assert.lengthOf(log, 0, "no request from the field");
        }
        finally {
            try { Services.prefs.clearUserPref(DARK); } catch (e) {}
            try { if (pw && !pw.closed) pw.close(); } catch (e) {}
            await wvT.waitFor(() => !Services.wm.getEnumerator("zotero:pref").hasMoreElements() || null, 8000, 50);
            for (const [p, v] of saved) { try { if (v === null) Services.prefs.clearUserPref(p); else Services.prefs.setStringPref(p, v); } catch (e) {} }
        }
    });
});
