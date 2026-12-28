/* global describe, it, before, after, assert, Zotero, wvT, PathUtils, IOUtils, Services */

// The user's own Semantic Scholar key (srcauto140; MJT 2026-12-22 13:08: "Can I add a key for Semantic Scholar or other
// similar sources?"), the OpenAlex key's twin (people-openalex-key.spec.js). Semantic Scholar
// (semanticscholar.org/product/api, read 2026-12-22): the key in the x-api-key header; 1 request per second over all
// endpoints; an unknown key a 403.
// Guards:
//  - the request path (GET and POST) adds the key only when Settings has one, only to api.semanticscholar.org, never in
//    the URL nor in a debug line, never where a redirect would take it;
//  - with a key, one request a second at most, whoever asks; without one, no wait;
//  - Settings has its masked field under OpenAlex's, with the link to Semantic Scholar's form;
//  - refused for now (429): every request with the key waits, the page says it with a Stop, which ends it, as leaving does
//    (keycheck140, MJT's master 2026-12-22 16:51: "leaving the page stops it");
//  - a refused key is said; busy without a key says where to add one.
// The key here is a made-up string: nothing leaves the machine (Zotero.HTTP.request and _wvPeoplePost are stubbed). Which
// hosts get it, the turns: test/unit/s2-key.unit.ts.

describe("Weavero — Researchers: the user's Semantic Scholar key", function () {
    this.timeout(60000);
    const FAKE = "wvFAKEkey0000";
    /** The setting that holds the key (lib/s2-key.ts). */
    let PREF = "";
    const S2 = "https://api.semanticscholar.org/graph/v1/";
    const ALONE = "Semantic Scholar refuses most requests made without a key.";
    let wv, lib;
    const setKey = (v) => wvT.key("s2", v);
    const refusal = (status, body, after) => Object.assign(new Error("HTTP " + status), {
        status, xmlhttp: { response: body || null, getResponseHeader: (n) => (n === "Retry-After" && after !== undefined ? String(after) : null) },
    });

    before(async function () {
        wv = wvT.plugin();
        lib = wvT.lib();
        if (!lib || typeof lib.WV_S2_KEY_PREF !== "string") wvT.absent("WV_S2_KEY_PREF");
        PREF = lib.WV_S2_KEY_PREF;
        for (const m of ["_wvPeopleGet", "_wvPeoplePost", "_wvS2Wait", "_wvPeopleS2FromTab"]) wvT.method(m);
        setKey("");
        await wv._wvPeopleLoad();
    });
    // Set back to "", never cleared: a cleared pref cannot be created again before a restart.
    after(function () { try { setKey(""); } catch (e) {} });

    /** `fn` with Zotero.HTTP.request stubbed; what was asked (with when) and every debug line. */
    const recorded = async (fn) => {
        const H = Zotero.HTTP, orig = H.request, origDebug = Zotero.debug, asked = [], logged = [];
        H.request = /** @type {any} */ (async (method, url, opts) => { asked.push({ method, url: String(url), at: Date.now(), opts: Object.assign({}, opts || {}), headers: Object.assign({}, (opts && opts.headers) || {}) }); return { response: [] }; });
        Zotero.debug = function (m, ...rest) { logged.push(typeof m === "string" ? m : JSON.stringify(m)); return origDebug.call(this, m, ...rest); };
        try { await fn(asked); }
        finally { H.request = orig; Zotero.debug = origDebug; setKey(""); }
        return { asked, logged };
    };

    it("sent only when set, only to Semantic Scholar's API, in the header; never in a URL, a debug line or along a redirect", async function () {
        assert.strictEqual(typeof Zotero.Prefs.get(PREF), "string", "registered");
        const { asked, logged } = await recorded(async () => {
            await wv._wvPeopleGet(S2 + "author/1?fields=name");
            await wv._wvPeoplePost(S2 + "paper/batch?fields=abstract", { ids: ["DOI:10.5555/a"] });
            setKey("  " + FAKE + " ");
            await wv._wvPeopleGet(S2 + "author/1?fields=name");
            await wv._wvPeoplePost(S2 + "paper/batch?fields=abstract", { ids: ["DOI:10.5555/a"] });
            await wv._wvPeopleGet("https://api.openalex.org/authors/A5000000001");
            await wv._wvPeopleGet("https://pub.orcid.org/v3.0/0000-0002-1825-0097/record");
            // A host that only looks like it is no service of the list: not asked at all (netset141, lib/net-gate.ts).
            const no = await wv._wvPeoplePost("https://api.semanticscholar.org.example.com/graph/v1/paper/batch", {}).then(() => "", (e) => String(e.message));
            assert.match(no, /^not one of Weavero's services/);
        });
        assert.deepEqual(asked.map((a) => a.headers["x-api-key"] || ""), ["", "", FAKE, FAKE, "", ""]);
        for (const a of asked) {
            assert.notInclude(a.url, FAKE);
            assert.notInclude(String(a.opts.body || ""), FAKE);
            assert.isNotOk(a.opts.debug, "Zotero writes the headers to its debug output when asked for it");
            assert.strictEqual(a.headers.Accept, "application/json", "the other headers kept");
        }
        assert.isTrue([2, 3].every((i) => asked[i].opts.followRedirects === false));
        for (const l of logged) assert.notInclude(l, FAKE);
    });

    it("with a key, a redirect elsewhere is not followed, nor any for a question in the body: a failure, never an empty answer", async function () {
        const H = Zotero.HTTP, orig = H.request, said = [], asked = [];
        try {
            setKey(FAKE);
            for (const [to, ask] of /** @type {[string, () => Promise<any>][]} */ ([["https://example.com/author/2", () => wv._wvPeopleGet(S2 + "author/1")], [S2 + "paper/batch2", () => wv._wvPeoplePost(S2 + "paper/batch", {})]])) {
                H.request = /** @type {any} */ (async (_m, url) => { asked.push(String(url)); return { status: 301, response: null, getResponseHeader: () => to }; });
                said.push(await ask().then((r) => ["answer", r], (e) => ["failure", e.status]));
            }
        }
        finally { H.request = orig; setKey(""); }
        assert.deepEqual(said, [["failure", 301], ["failure", 301]]);
        assert.deepEqual(asked, [S2 + "author/1", S2 + "paper/batch"]);
    });

    it("with a key, requests asked together start a second apart, in one queue; without one, at once", async function () {
        const both = () => Promise.all([wv._wvPeopleGet(S2 + "author/1"), wv._wvPeoplePost(S2 + "paper/batch", {}), wv._wvPeopleGet(S2 + "author/2")]);
        const free = (await recorded(both)).asked;
        assert.isBelow(free[2].at - free[0].at, 900);
        const { asked } = await recorded(async () => { setKey(FAKE); await both(); });
        assert.lengthOf(asked, 3);
        for (const i of [1, 2]) assert.isAtLeast(asked[i].at - asked[i - 1].at, 1000, "request " + i);
    });

    // safe140 (2026-12-22): 973 ms were seen between two sends: the second had left late, the third at its planned time.
    it("one that leaves late: the next one still leaves a second after it", async function () {
        this.timeout(20000);
        const { asked } = await recorded(async () => {
            setKey(FAKE);
            await wv._wvPeopleGet(S2 + "author/0");
            const all = Promise.all([1, 2].map((i) => wv._wvPeopleGet(S2 + "author/" + i)));
            await wvT.sleep(700);   // fixed-wait: both wait for their turn, 1.1 s after the first.
            // Zotero busy past the second's turn (1.1 s after the first), as a long redraw does.
            for (const end = Date.now() + 1000; Date.now() < end;);
            await all;
        });
        assert.lengthOf(asked, 3);
        assert.isAtLeast(asked[1].at - asked[0].at, 1500, "the second left late");
        assert.isAtLeast(asked[2].at - asked[1].at, 1000, "the third");
    });

    it("Settings > Weavero > Researchers: its field under OpenAlex's, masked, bound, written trimmed; its link is Semantic Scholar's form", async function () {
        setKey(FAKE);
        const pw = Zotero.Utilities.Internal.openPreferences("general");
        try {
            const paneID = () => [...pw.Zotero_Preferences.panes.keys()].find((k) => /weavero@mjthoraval/.test(k));
            assert.ok(await wvT.waitFor(() => !!paneID(), 10000, 50), "Weavero's pane registered");
            await pw.Zotero_Preferences.navigateToPane(paneID());
            const d = pw.document;
            const inp = /** @type {any} */ (await wvT.waitFor(() => { const e = /** @type {any} */ (d.getElementById("wv-s2-key")); return e && e.value === FAKE ? e : null; }, 15000, 50));
            assert.ok(inp, "bound: the key read from its pref");
            assert.strictEqual(inp.type, "password");
            const oa = d.getElementById("wv-oa-key");
            assert.strictEqual(inp.closest(".wv-block"), oa.closest(".wv-block"), "one block");
            assert.isOk(oa.compareDocumentPosition(inp) & pw.Node.DOCUMENT_POSITION_FOLLOWING, "right under OpenAlex's");
            const row = (e) => /** @type {any} */ (d.getElementById(e.id + "-desc"));
            assert.strictEqual(row(inp).querySelector("a[data-l10n-name='key-page']").getAttribute("href"), lib.WV_S2_KEY_PAGE);
            // Each link opens its own page, also once the line was translated again (Fluent puts a copy of the link there).
            for (const e of [oa, inp]) {
                const was = row(e).querySelector("a[data-l10n-name='key-page']"); await d.l10n.translateElements([row(e)]);
                assert.notStrictEqual(row(e).querySelector("a[data-l10n-name='key-page']"), was, "a copy of the link");
            }
            const opened = [], orig = Zotero.launchURL;
            Zotero.launchURL = (u) => { opened.push(String(u)); };
            try { for (const e of [oa, inp]) row(e).querySelector("a[data-l10n-name='key-page']").click(); }
            finally { Zotero.launchURL = orig; }
            assert.deepEqual(opened, [lib.WV_OA_KEY_PAGE, lib.WV_S2_KEY_PAGE]);
            inp.value = "  " + FAKE + "2 ";
            inp.dispatchEvent(new pw.Event("change", { bubbles: true }));
            assert.ok(await wvT.waitFor(() => (wv._wvKeyText("s2") === FAKE + "2" ? true : null), 3000, 30), "written trimmed");
            assert.strictEqual(wv._wvKeyText("openalex"), "", "OpenAlex's untouched");
        }
        finally { try { pw.close(); } catch (e) {} setKey(""); }
    });

    it("the link after a refusal without a key: Settings opened at the field, its folds open", async function () {
        const wins = () => [...Services.wm.getEnumerator("zotero:pref")];
        assert.lengthOf(wins(), 0, "no Settings window before");
        wv._wvKeyOpen("s2");
        const pw = await wvT.waitFor(() => wins()[0] || null, 10000, 50);
        try {
            assert.ok(pw, "Settings");
            const seen = await wvT.waitFor(() => {
                const e = pw.document.getElementById("wv-s2-key"), r = e && e.getBoundingClientRect();
                return r && r.height > 0 && r.top >= 0 && r.bottom <= pw.innerHeight ? e : null;
            }, 20000, 50);
            assert.ok(seen, "the field, in view");
        }
        finally { try { pw.close(); } catch (e) {} }
    });

    it("a refused key is said; without one, that most requests are refused; with one, busy", async function () {
        const rec = await wv._wvPeopleCreate("Wvskey", "Ada");
        rec.check = false;
        await wv._wvPeopleSave([rec]);
        await wv._wvPeopleCacheWrite(rec.id, { v: 1, date: "2026-12-22", raw: {}, worksCount: 1, works: [{ id: "W99990001", doi: "10.5555/skey.1", title: "A made-up paper", year: 2020, venue: "", authors: ["Ada Wvskey"], nAuthors: 1, volume: "", issue: "", pages: "" }] });
        const said = async (key, err) => {
            setKey(key);
            wv._wvPeoplePost = async () => { throw err; };
            const r = await wv._wvPeopleS2FromTab(rec.id);
            const st = wv._wvPpS2Status.get(rec.id);
            assert.notInclude(st.msg + (st.tip || "") + r.error, FAKE, "the key in no message");
            return [r.why, st.msg.replace(/[⁨⁩]/g, "")];
        };
        try {
            assert.deepEqual(await said(FAKE, refusal(403, { message: "Forbidden" })), ["key", "Key refused by Semantic Scholar: check that you copied it whole."]);
            // Past the minute the waits may take: said at once.
            assert.deepEqual(await said("", refusal(429, null, 90)), ["busyNoKey", ALONE]);
            assert.isTrue(wv._wvPpS2Status.get(rec.id).noKey);
            assert.deepEqual(await said(FAKE, refusal(429, null, 90)), ["busy", "Semantic Scholar is busy. Try again in a minute."]);
            assert.strictEqual((await said(FAKE, new Error("sent " + FAKE)))[0], "error");
        }
        finally { delete wv._wvPeoplePost; setKey(""); await wv._wvPeopleRemove(rec.id); }
    });

    describe("busy, with a key (429)", function () {
        let rec, win, posts;
        const txt = (e) => String((e && e.textContent) || "").replace(/[\u2068\u2069]/g, "");
        const q = (sel) => { const r = wv._wvPeopleRootOf(win); return r ? r.querySelector(sel) : null; };
        const stop = () => /** @type {any} */ (q(".wv-pp-hstatus [data-wv-pp-two='s2'] [data-wv-pp-act='s2-stop']"));
        // Look Up Online: the other sources answer nothing here, then it asks Semantic Scholar (rhead142).
        const ask = () => { const e = /** @type {any} */ (q(".wv-pp-head [data-wv-pp-act='lookup']")); return e && e.getAttribute("aria-busy") !== "true" && !q("[data-wv-pp-two]") ? e : null; };
        before(async function () {
            win = Zotero.getMainWindow();
            rec = await wv._wvPeopleCreate("Wvsbusy", "Ada");
            rec.check = false;
            await wv._wvPeopleSave([rec]);
            await wv._wvPeopleCacheWrite(rec.id, { v: 1, date: "2026-12-22", raw: {}, worksCount: 1, works: [{ id: "W99990002", doi: "10.5555/sbusy.1", title: "Another made-up paper", year: 2020, venue: "", authors: ["Ada Wvsbusy"], nAuthors: 1, volume: "", issue: "", pages: "" }] });
        });
        beforeEach(async function () {
            posts = [];
            setKey(FAKE);
            wv._wvPeopleRefresh = async () => ({ added: 0, errors: [], notes: [], candidates: null, date: "2026-12-25" });
            wv._wvPeoplePost = async () => { posts.push(Date.now()); throw refusal(429, null, 4); };
            wv._wvPeopleTabOpen(win, { personID: rec.id });
            assert.ok(await wvT.waitFor(ask, 8000, 30), "the page, its button");
        });
        // The stub stays until nothing is waiting any more: nothing leaves the machine.
        afterEach(async function () {
            try { wv._wvPeopleTabClose(win); } catch (e) {}
            const ended = await wvT.waitFor(() => { const st = wv._wvPpS2Status.get(rec.id); return st && st.busy ? null : true; }, 8000, 20);
            if (ended) { delete wv._wvPeoplePost; delete wv._wvPeopleRefresh; }
            setKey("");
            assert.ok(ended, "nothing left waiting");
        });
        after(async function () {
            await wv._wvPeopleRemove(rec.id);
            try { const ZT = win.Zotero_Tabs; ZT.select(ZT._tabs.find((t) => String(t.type).startsWith("library")).id); } catch (e) {}
        });

        it("the page says it, with Stop; another request with the key waits too", async function () {
            ask().click();
            assert.ok(await wvT.waitFor(stop, 4000, 20), "a Stop beside the words");
            const msg = q("[data-wv-pp-two]");
            assert.strictEqual(txt(msg), "Semantic Scholar is busy: asking again in 4 s… Stop");
            assert.ok(msg.closest("[role='status']"), "said to a screen reader");
            const { asked } = await recorded(async () => { setKey(FAKE); await wv._wvPeopleGet(S2 + "author/1"); });
            assert.lengthOf(asked, 1);
            assert.isAtLeast(asked[0].at - posts[0], 3900, "after the pause, not a second after the last request");
        });

        it("Stop: not asked again, nothing said, the button back", async function () {
            ask().click();
            (await wvT.waitFor(stop, 4000, 20)).click();
            assert.ok(await wvT.waitFor(ask, 2000, 20), "asked no more, well before the 4 s");
            assert.lengthOf(posts, 1);
            assert.isNull(q(".wv-pp-s2msg"));
            assert.isNull(q("[data-wv-pp-two]"), "nor in the header");
        });

        it("the tab closed: not asked again", async function () {
            ask().click();
            assert.ok(await wvT.waitFor(stop, 4000, 20));
            wv._wvPeopleTabClose(win);
            assert.ok(await wvT.waitFor(() => (wv._wvPpS2Status.get(rec.id).busy ? null : true), 2000, 20), "ended");
            assert.lengthOf(posts, 1);
        });
    });
});
