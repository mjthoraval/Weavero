/* global describe, it, before, after, assert, Zotero, wvT, PathUtils, IOUtils */

// The user's own OpenAlex key, and OpenAlex's daily limit said in words (oakey140; MJT 2026-12-20 22:51, asked
// "OpenAlex key": "Both (Recommended)" -- a Settings field where each user can paste their own free OpenAlex key, used
// when present, plus a short "OpenAlex daily limit reached" line instead of empty sections).
// OpenAlex (help.openalex.org/api/authentication, /api/errors, 2026-12-16; seen live 2026-12-20 22:53 with a made-up
// key): without a key one $0.10 budget a day for the whole network; the key in `Authorization: Bearer` (or api_key);
// a spent budget is a 429 whose body's `reason` is "daily_budget"; an unknown key a 401.
// Guards:
//  - the request path adds the key only when Settings has one, only to api.openalex.org, in the header -- never in
//    the URL, never in a debug line;
//  - a spent budget is asked once, not again (no retry storm), and the researcher page says it where its
//    publications would be, with where to add a key; with a key, that the key's own budget is spent; a refused key
//    said; a new key in Settings ends the hold;
//  - a per-second 429 is asked again (the polite rule) and holds nothing;
//  - Look Up Online Again says it in its status line.
// The key here is a made-up string: nothing leaves the machine (Zotero.HTTP.request and _wvPeopleGet are stubbed).

describe("Weavero — Researchers: the user's OpenAlex key and OpenAlex's daily limit", function () {
    this.timeout(90000);
    const FAKE = "wvFAKEkey0000";
    /** The setting that holds the key (lib/openalex.ts). */
    let PREF = "";
    const API = "https://api.openalex.org/authors?search=Wv%20Limit&per_page=8";
    let wv, lib, win, rec;
    const storePath = () => PathUtils.join(Zotero.DataDirectory.dir, "weavero", "people.json");
    const root = () => wv._wvPeopleRootOf(win);
    const q = (sel) => { const r = root(); return r ? r.querySelector(sel) : null; };
    const txt = (el) => String((el && el.textContent) || "").replace(/[⁨⁩]/g, "");
    /** Zotero.HTTP's refusal as it throws it: the status, the request (its JSON body, its Retry-After). */
    const refusal = (status, body, after) => Object.assign(new Error("HTTP " + status), {
        status, xmlhttp: { response: body || null, getResponseHeader: (n) => (n === "Retry-After" && after !== undefined ? String(after) : null) },
    });
    const BUDGET = () => refusal(429, { error: "Rate limit exceeded", message: "Daily budget spent", reason: "daily_budget" }, 3600);
    const setKey = (v) => wvT.key("openalex", v);
    const redraw = async () => { wv._wvPeopleTabRender(win); await wvT.waitFor(() => q("[data-wv-pp-sec='works'] .wv-pp-works[data-wv-pp-works]"), 6000, 30); };

    before(async function () {
        wv = wvT.plugin();
        lib = wvT.lib();
        if (!lib || typeof lib.wvOaHeaders !== "function") wvT.absent("wvOaHeaders");
        PREF = lib.WV_OA_KEY_PREF;
        for (const m of ["_wvOaGet", "_wvOaHoldNow", "_wvOaLimitLine", "_wvPeopleGet", "_wvPeopleCreate", "_wvPeopleTabOpen", "_wvPeopleTabRender", "_wvPeopleRefreshFromTab"]) wvT.method(m);
        win = Zotero.getMainWindow();
        setKey("");
        wv._wvOaHold = null;
        try { await IOUtils.remove(storePath(), { ignoreAbsent: true }); } catch (e) {}
        wv._wvPeopleDB = null;
        await wv._wvPeopleLoad();
    });

    after(async function () {
        try { delete wv._wvPeopleGet; } catch (e) {}
        // Set back to "", never cleared: a cleared pref cannot be created again before a restart.
        try { setKey(""); } catch (e) {}
        wv._wvOaHold = null;
        try { wv._wvPeopleTabClose(win); } catch (e) {}
        try { for (const r of wv._wvPeopleAllSync().slice()) await wv._wvPeopleRemove(r.id); } catch (e) {}
        try { await IOUtils.remove(storePath(), { ignoreAbsent: true }); } catch (e) {}
        try { await IOUtils.remove(PathUtils.join(Zotero.DataDirectory.dir, "weavero", "people-cache"), { recursive: true, ignoreAbsent: true }); } catch (e) {}
        wv._wvPeopleDB = null;
        try { const ZT = win.Zotero_Tabs; ZT.select(ZT._tabs.find((t) => String(t.type).startsWith("library")).id); } catch (e) {}
    });

    it("the pref is registered, a string, empty by default; Settings has its masked field", function () {
        assert.strictEqual(typeof Zotero.Prefs.get(PREF), "string");
        assert.strictEqual(lib.WV_OA_KEY_PAGE, "https://openalex.org/settings/api-key");
    });

    it("the request path sends the key only when set, only to OpenAlex's API, in the header; never in the URL nor a debug line", async function () {
        const H = Zotero.HTTP;
        const orig = H.request;
        const origDebug = Zotero.debug;
        const asked = [];
        const logged = [];
        H.request = /** @type {any} */ (async (method, url, opts) => { asked.push({ method, url: String(url), follow: !(opts && opts.followRedirects === false), headers: Object.assign({}, (opts && opts.headers) || {}) }); return { response: { ok: true } }; });
        Zotero.debug = function (m, ...rest) { logged.push(String(m)); return origDebug.call(this, m, ...rest); };
        try {
            setKey("");
            await wv._wvPeopleGet(API);
            assert.notProperty(asked[0].headers, "Authorization", "no key, no header");
            setKey("  " + FAKE + " ");
            await wv._wvPeopleGet(API);
            assert.strictEqual(asked[1].headers.Authorization, "Bearer " + FAKE, "the key, trimmed, in the header");
            assert.strictEqual(asked[1].headers.Accept, "application/json", "the other headers kept");
            assert.strictEqual(asked[1].url, API, "the URL unchanged");
            await wv._wvPeopleGet("https://pub.orcid.org/v3.0/0000-0002-1825-0097/record");
            assert.notProperty(asked[2].headers, "Authorization", "never to another host");
            await wv._wvPeopleGet("https://api.semanticscholar.org/graph/v1/author/1?fields=name");
            assert.notProperty(asked[3].headers, "Authorization", "nor to Semantic Scholar");
            assert.deepEqual(asked.map((a) => a.follow), [true, false, true, true], "with the key, a redirect is not followed");
            // What Zotero.HTTP gives for one: a status, and no answer.
            H.request = /** @type {any} */ (async () => ({ status: 301, getResponseHeader: () => null }));
            let moved = null;
            try { await wv._wvPeopleGet(API); } catch (e) { moved = e; }
            assert.strictEqual(moved && moved.status, 301, "said as a failure, not taken for an empty answer");
            // A failure that names the key (it never should): its words keep it out.
            H.request = async () => { throw new Error("GET https://api.openalex.org/x?api_key=" + FAKE + " failed"); };
            wv._wvOaHold = null;
            let err = null;
            try { await wv._wvOaGet(API); } catch (e) { err = e; }
            assert.isOk(err, "the failure goes up");
            for (const a of asked) assert.notInclude(a.url, FAKE, "never in a URL");
        }
        finally { H.request = orig; Zotero.debug = origDebug; setKey(""); }
        for (const l of logged) assert.notInclude(l, FAKE, "never in a debug line: " + l.slice(0, 120));
    });

    it("with the key, a redirect that stays on OpenAlex's host over https is asked once, with the key (a merged record's old number); any other is a failure, and nothing more is asked", async function () {
        const H = Zotero.HTTP, orig = H.request, AT = "https://api.openalex.org/authors/";
        /** What `_wvPeopleGet` gives and asks when the addresses of `moves` answer with a redirect. */
        const ask = async (moves) => {
            const asked = [];
            H.request = /** @type {any} */ (async (_m, url, opts) => {
                asked.push([String(url), opts.headers.Authorization, opts.followRedirects]);
                return moves[url] ? { status: 301, getResponseHeader: (n) => (n.toLowerCase() === "location" ? moves[url] : null) } : { status: 200, response: { id: String(url) } };
            });
            try { return { got: await wv._wvPeopleGet(AT + "A1").then((r) => r.id, (e) => e.status), asked }; }
            finally { H.request = orig; }
        };
        setKey(FAKE);
        try {
            const one = (id) => [AT + id, "Bearer " + FAKE, false];
            assert.deepEqual(await ask({ [AT + "A1"]: AT + "A2" }), { got: AT + "A2", asked: [one("A1"), one("A2")] });
            assert.deepEqual(await ask({ [AT + "A1"]: AT + "A2", [AT + "A2"]: AT + "A3" }), { got: 301, asked: [one("A1"), one("A2")] }, "once");
            for (const to of ["https://api.openalex.org.example.com/authors/A2", "https://example.com/authors/A2", "http://api.openalex.org/authors/A2", AT + "A1"]) {
                assert.deepEqual(await ask({ [AT + "A1"]: to }), { got: 301, asked: [one("A1")] }, to);
            }
        }
        finally { setKey(""); }
    });

    it("Settings > Weavero > Researchers: the key field is masked as Zotero's own password field, bound, written trimmed; its link is OpenAlex's key page", async function () {
        setKey(FAKE);
        const pw = Zotero.Utilities.Internal.openPreferences("general");
        try {
            const paneID = () => [...pw.Zotero_Preferences.panes.keys()].find((k) => /weavero@mjthoraval/.test(k));
            assert.ok(await wvT.waitFor(() => !!paneID(), 10000, 50), "Weavero's pane registered");
            await pw.Zotero_Preferences.navigateToPane(paneID());
            const d = pw.document;
            const inp = /** @type {any} */ (await wvT.waitFor(() => { const e = /** @type {any} */ (d.getElementById("wv-oa-key")); return e && e.value === FAKE ? e : null; }, 15000, 50));
            assert.ok(inp, "bound: the key read from its pref");
            assert.strictEqual(inp.type, "password", "masked, as preferences_account.xhtml's storage-password");
            const blk = inp.closest(".wv-block");
            assert.isNull(blk.getAttribute("data-gated-by"), "not grey with Researchers off: Citing Papers asks OpenAlex too");
            assert.include(blk.getAttribute("data-wv-in"), "g11-researchers");
            const a = blk.querySelector("a[data-l10n-name='key-page']");
            assert.strictEqual(a.getAttribute("href"), lib.WV_OA_KEY_PAGE);
            inp.value = "  " + FAKE + "2 ";
            inp.dispatchEvent(new pw.Event("change", { bubbles: true }));
            assert.ok(await wvT.waitFor(() => (wv._wvKeyText("openalex") === FAKE + "2" ? true : null), 3000, 30), "written trimmed");
            inp.value = "";
            inp.dispatchEvent(new pw.Event("change", { bubbles: true }));
            assert.ok(await wvT.waitFor(() => (wv._wvKeyState("openalex") === "none" ? true : null), 3000, 30), "emptied: no key");
        }
        finally { try { pw.close(); } catch (e) {} setKey(""); }
    });

    describe("a spent daily budget", function () {
        before(async function () {
            rec = await wv._wvPeopleCreate("Limit", "Wv");
            await wv._wvPeopleSave([rec]);
        });

        it("is asked once, then held: no request until the reset, none retried", async function () {
            setKey("");
            wv._wvOaHold = null;
            const asked = [];
            wv._wvPeopleGet = async (url) => { asked.push(String(url)); throw BUDGET(); };
            let e1 = null, e2 = null;
            try { await wv._wvOaGet(API); } catch (e) { e1 = e; }
            assert.strictEqual(e1 && e1.wvOa, "budget");
            assert.lengthOf(asked, 1, "not asked again: the budget refills at the reset, not in a minute");
            try { await wv._wvOaGet(API + "&page=2"); } catch (e) { e2 = e; }
            assert.strictEqual(e2 && e2.wvOa, "budget");
            assert.lengthOf(asked, 1, "the next call fails at once, without the network");
            const h = wv._wvOaHoldNow();
            assert.strictEqual(h.kind, "budget");
            assert.isFalse(h.keyed);
            assert.isAbove(h.until, Date.now() + 3500 * 1000, "held until OpenAlex's Retry-After");
            // Other services are not held.
            wv._wvPeopleGet = async (url) => { asked.push(String(url)); return { ok: 1 }; };
            assert.deepEqual(await wv._wvOaGet("https://pub.orcid.org/v3.0/x/record"), { ok: 1 });
        });

        it("the researcher page says it where the publications would be, with where to add a key", async function () {
            wv._wvPeopleTabOpen(win, { personID: rec.id });
            const line = await wvT.waitFor(() => q("[data-wv-pp-sec='works'] .wv-oa-limit"), 8000, 40);
            assert.isOk(line, "the line");
            assert.strictEqual(line.getAttribute("data-wv-oa-limit"), "budget");
            assert.strictEqual(txt(line), "OpenAlex daily limit reached. Add your own free key in Settings → Weavero → Literature → Researchers.");
            assert.notInclude(txt(q("[data-wv-pp-sec='works']")), "Look Up Online lists their publications", "not the empty section's words");
            assert.isTrue(line.classList.contains("wv-pp-muted"), "muted, as the section's other notes");
        });

        it("the side pane's Latest works says it too when no OpenAlex works are read yet; nothing once OpenAlex answers again", async function () {
            // ppage140 cut 6 (oakey140's brief): the same line, in the Latest works section, where it would stay hidden.
            const held = wv._wvOaHold;
            assert.isOk(wv._wvOaHoldNow(), "the budget still held");
            const doc = win.document;
            const host = doc.createElementNS("http://www.w3.org/1999/xhtml", "div");
            doc.documentElement.appendChild(host);
            try {
                wv._wvPeoplePaneLatest(win, host, rec, {});
                const sec = host.querySelector("[data-wv-pp-sec='latest']");
                const line = await wvT.waitFor(() => sec.querySelector(".wv-oa-limit"), 6000, 30);
                assert.isOk(line, "the line in Latest works");
                assert.strictEqual(line.getAttribute("data-wv-oa-limit"), "budget");
                assert.strictEqual(txt(line), "OpenAlex daily limit reached. Add your own free key in Settings → Weavero → Literature → Researchers.");
                assert.isFalse(sec.hidden, "the section shown for it");
                // OpenAlex answering: no line, the section hidden as before (nothing of this name, nothing read).
                wv._wvOaHold = null;
                host.textContent = "";
                // Its cache read seen through (the pane decides right after it, in the same turn).
                let read = false;
                const orig = wv._wvPeopleCacheRead;
                wv._wvPeopleCacheRead = async function (...a) { const r = await orig.apply(this, a); read = true; return r; };
                wv._wvPeoplePaneLatest(win, host, rec, {});
                const sec2 = host.querySelector("[data-wv-pp-sec='latest']");
                assert.isOk(await wvT.waitFor(() => (read ? true : null), 6000, 30), "the cache read");
                assert.isNull(sec2.querySelector(".wv-oa-limit"), "no line");
                assert.isTrue(sec2.hidden, "hidden, as before");
            }
            finally { host.remove(); wv._wvOaHold = held; delete wv._wvPeopleCacheRead; }
        });

        it("a new key ends the hold; its own budget spent is said so", async function () {
            setKey(FAKE);
            assert.isNull(wv._wvOaHoldNow(), "another key: the hold is over");
            await redraw();
            assert.isOk(await wvT.waitFor(() => (q("[data-wv-pp-sec='works'] .wv-pp-works[data-wv-pp-works]") && !q("[data-wv-pp-sec='works'] .wv-oa-limit") ? true : null), 6000, 30), "no line");
            const asked = [];
            wv._wvPeopleGet = async (url) => { asked.push(String(url)); throw BUDGET(); };
            try { await wv._wvOaGet(API); } catch (e) {}
            assert.lengthOf(asked, 1);
            await redraw();
            const line = await wvT.waitFor(() => q("[data-wv-pp-sec='works'] .wv-oa-limit"), 6000, 30);
            assert.strictEqual(line.getAttribute("data-wv-oa-keyed"), "true");
            assert.strictEqual(txt(line), "OpenAlex daily limit reached for your key. It refills within a day.");
            assert.notInclude(txt(line), FAKE);
        });

        it("a key OpenAlex refuses is said, and held until it changes", async function () {
            setKey(FAKE + "x");
            const asked = [];
            wv._wvPeopleGet = async (url) => { asked.push(String(url)); throw refusal(401, { error: "Invalid or missing API key" }); };
            let err = null;
            try { await wv._wvOaGet(API); } catch (e) { err = e; }
            assert.strictEqual(err && err.wvOa, "key");
            try { await wv._wvOaGet(API); } catch (e) {}
            assert.lengthOf(asked, 1, "not asked again with the same key");
            await redraw();
            const line = await wvT.waitFor(() => q("[data-wv-pp-sec='works'] .wv-oa-limit"), 6000, 30);
            assert.strictEqual(line.getAttribute("data-wv-oa-limit"), "key");
            assert.strictEqual(txt(line), "Key refused by OpenAlex: check that you copied it whole. Check the key in Settings.");
            setKey("");
            assert.isNull(wv._wvOaHoldNow(), "the key cleared: over");
        });

        it("a per-second 429 is asked again (Retry-After honoured) and holds nothing", async function () {
            setKey("");
            wv._wvOaHold = null;
            const asked = [];
            wv._wvPeopleGet = async (url) => {
                asked.push(String(url));
                if (asked.length === 1) throw refusal(429, { error: "Rate limit exceeded", reason: "requests_per_second", perSecondLimit: 10, retryAfter: 0.012 }, 0);
                return { meta: { count: 0 }, results: [] };
            };
            const out = await wv._wvOaGet(API);
            assert.deepEqual(out, { meta: { count: 0 }, results: [] });
            assert.lengthOf(asked, 2, "asked twice");
            assert.isNull(wv._wvOaHoldNow());
        });

        // safe140 (2026-12-22): the pages read before the refusal took the place of the whole list.
        it("a Refresh refused on its second page keeps the full list; with none before, what was read is kept", async function () {
            setKey("");
            const oaWork = (i) => ({ id: "https://openalex.org/W77" + i, doi: null, display_name: "WV-TEST limit paper " + i, publication_year: 2027 - Math.floor(i / 1000) * 10 - Math.floor((i % 1000) / 20), type: "article", cited_by_count: 1, authorships: [{ author: { display_name: "Wv Limit" } }] });
            const page = (n) => ({ meta: { count: 450 }, results: Array.from({ length: 200 }, (_, i) => oaWork(1000 * n + i)) });
            const asked = [];
            const stub = async (url) => {
                const u = String(url);
                asked.push(u);
                if (!/api\.openalex\.org\/works\?filter=author\.id/.test(u)) return null;
                if (/&page=2/.test(u)) throw BUDGET();
                return page(1);
            };
            const r2 = await wv._wvPeopleCreate("Refresh", "Wv");
            r2.lines.push({ fact: "openalex", value: "A5000000001", source: "me", status: "chosen" });
            await wv._wvPeopleSave([r2]);
            try {
                // The same works, the newest first, one of this year's gone from OpenAlex and one of its own not known yet.
                const old = Array.from({ length: 450 }, (_, i) => 1000 * (1 + Math.floor(i / 200)) + (i % 200)).map((n) => ({ id: n === 1003 ? "W880" : "W77" + n, doi: "", title: "WV-TEST kept paper " + n, year: oaWork(n).publication_year, venue: "", authors: ["Wv Refresh"], nAuthors: 1, cited: 1 }));
                await wv._wvPeopleCacheWrite(r2.id, { v: 1, date: "2026-12-01T07:00:00.000Z", raw: {}, works: old, worksCount: 450 });
                wv._wvOaHold = null;
                wv._wvPeopleGet = stub;
                const res = await wv._wvPeopleRefresh(r2.id);
                assert.isOk(asked.some((u) => /&page=2/.test(u)), "fixture: the second page asked");
                assert.isOk((res.errors || []).some((e) => e.oa === "budget"), "the refusal said");
                const c = await wv._wvPeopleCacheRead(r2.id);
                const has = new Set(c.works.map((w) => w.id));
                assert.deepEqual(old.filter((w) => !has.has(w.id)), [], "the full list stays");
                assert.isTrue(has.has("W771003"), "with the new one of the page that came");
                assert.strictEqual(c.works.length, 451);
                assert.strictEqual(c.worksCount, 451, "nothing said missing");
                // It bears the day it was read, on the page and in the figures made from it, not the refused Refresh's.
                const dated = async (what) => {
                    const c0 = await wv._wvPeopleCacheRead(r2.id);
                    assert.notInclude(String(c0.date), "2026-12-01", what + ": fixture, looked up today");
                    const m = await wv._wvPeopleMetricsSource(r2.id);
                    assert.strictEqual(m && m.source, "works", what + ": fixture, figures made from the list");
                    assert.strictEqual(m.fetchedAt.slice(0, 10), "2026-12-01", what + ": the figures'");
                    wv._wvPeopleTabOpen(win, { personID: r2.id });
                    const sec = await wvT.waitFor(() => win.document.querySelector(".wv-pp-main[data-wv-pp-record='" + r2.id + "'] [data-wv-pp-sec='works'][data-wv-pp-date]"), 10000, 50);
                    assert.strictEqual(sec && sec.getAttribute("data-wv-pp-date"), "2026-12-01", what + ": the list's");
                };
                await dated("refused on its second page");
                wv._wvOaHold = null;
                wv._wvPeopleGet = async (url) => { if (/api\.openalex\.org\/works\?filter=author\.id/.test(String(url))) throw BUDGET(); return null; };
                await wv._wvPeopleRefresh(r2.id);
                await dated("refused on its first page");
                // Read in full: today's again.
                wv._wvOaHold = null;
                wv._wvPeopleGet = async (url) => (/api\.openalex\.org\/works\?filter=author\.id/.test(String(url)) ? { meta: { count: 1 }, results: [oaWork(1)] } : null);
                await wv._wvPeopleRefresh(r2.id);
                const c1 = await wv._wvPeopleCacheRead(r2.id);
                assert.strictEqual(c1.works.length, 1);
                assert.isUndefined(c1.worksDate);
                assert.strictEqual((await wv._wvPeopleMetricsSource(r2.id)).fetchedAt, c1.date);
                wv._wvPeopleGet = stub;
                // Nothing before: the first page is better than none.
                await wv._wvPeopleCacheWrite(r2.id, { v: 1, date: "2026-12-01T07:00:00.000Z", raw: {} });
                wv._wvOaHold = null;
                await wv._wvPeopleRefresh(r2.id);
                const c2 = await wv._wvPeopleCacheRead(r2.id);
                assert.strictEqual(c2.works.length, 200);
                assert.strictEqual(c2.worksCount, 450, "and how many there are is known");
                // A longer list read by a profile rejected since is not theirs: the pages that came are better than none of it.
                const r3 = wv._wvPeopleGetRec(r2.id);
                r3.lines.push({ fact: "openalex", value: "A5000000002", source: "openalex", status: "rejected" });
                await wv._wvPeopleSave([r3]);
                await wv._wvPeopleCacheWrite(r2.id, { v: 1, date: "2026-12-01T07:00:00.000Z", raw: {}, works: old.map((w) => Object.assign({ aids: "A5000000002" }, w)), worksCount: 450, worksBy: ["A5000000002"] });
                wv._wvOaHold = null;
                await wv._wvPeopleRefresh(r2.id);
                const c3 = await wv._wvPeopleCacheRead(r2.id);
                assert.strictEqual(c3.works.length, 200, "theirs, read in part, not the other profile's");
                assert.deepEqual(c3.worksBy, ["A5000000001"]);
            }
            finally { wv._wvOaHold = null; await wv._wvPeopleRemove(r2.id); }
        });

        it("Look Up Online Again says it in its status line, once", async function () {
            setKey("");
            wv._wvOaHold = null;
            const asked = [];
            wv._wvPeopleGet = async (url) => { asked.push(String(url)); if (/api\.openalex\.org/.test(String(url))) throw BUDGET(); return null; };
            const res = await wv._wvPeopleRefreshFromTab(win, rec.id);
            const oa = (res.errors || []).filter((e) => e.source === "OpenAlex");
            assert.lengthOf(oa, 1, "one failure for OpenAlex");
            assert.strictEqual(oa[0].oa, "budget");
            const st = wv._wvPpStatus.get(rec.id);
            assert.include(st.text, "OpenAlex daily limit reached. Add your own free key in Settings → Weavero → Literature → Researchers.");
            assert.notInclude(st.text, "too many requests", "not the generic busy words");
            assert.lengthOf(asked.filter((u) => /api\.openalex\.org/.test(u)), 1, "OpenAlex asked once");
        });
    });
});
