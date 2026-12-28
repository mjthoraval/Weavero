/* global describe, it, before, beforeEach, after, assert, Zotero, Components, Services, wvT, PathUtils, IOUtils */

// Asking Wikidata and HAL without being blocked (wdpolite140).
// MJT 2026-12-22 18:05: "Keep. Just test to make sure it is not going to be blocked."
//   - a 429 or a 503 of Wikidata's query service, of its mirror or of HAL is remembered for its Retry-After (a minute
//     without one): no request to that host before then, for any researcher and from any window; the user reads which
//     source and when to try again;
//   - two Wikidata queries are never under way at the same time;
//   - requests to Wikidata name Weavero, its version and its public page after Zotero's own words
//     (foundation.wikimedia.org, User-Agent Policy), nothing about the user; proved on a server of this spec's own.
// No request leaves the machine. Written before the code. With WV_TEST_OUT: pictures in <WV_TEST_OUT>/polite/.

describe("Weavero — Researchers: a source that refuses is left alone until the time it gives", function () {
    this.timeout(90000);
    let wv, win, a, b, calls = [], answer = {};
    const Cc = Components.classes, Ci = Components.interfaces;
    const EMPTY = { head: { vars: [] }, results: { bindings: [] } };
    const storePath = () => PathUtils.join(Zotero.DataDirectory.dir, "weavero", "people.json");
    const txt = (el) => String((el && el.textContent) || "").replace(/[⁨⁩]/g, "");
    const refuse = (status, after = null) => Object.assign(new Error("HTTP " + status), { status, xmlhttp: { getResponseHeader: (n) => (n === "Retry-After" ? after : null) } });
    const hostOf = (u) => (/^https:\/\/([^/]+)\//.exec(u) || [])[1];
    const asked = (h) => calls.filter((c) => hostOf(c) === h).length;
    const WD = "query.wikidata.org", MIRROR = "qlever.dev", HAL = "api.archives-ouvertes.fr";
    const status = () => { const r = wv._wvPeopleRootOf(win); return r ? txt(r.querySelector(".wv-pp-status:not([data-wv-pp-readonly])")) : ""; };
    // The words of each language's clock: "18:32" or "6:32 PM".
    const TIME = "\\d{1,2}:\\d\\d(\\s?[AP]M)?";

    const DARK = "ui.systemUsesDarkTheme";
    const shot = async (state, el) => {
        const out = Services.env.get("WV_TEST_OUT");
        if (!out) return;
        const dir = PathUtils.join(out, "polite");
        await IOUtils.makeDirectory(dir, { createAncestors: true });
        for (const dark of [0, 1]) {
            Services.prefs.setIntPref(DARK, dark);
            await wvT.sleep(350);   // fixed-wait: the theme settles before the picture.
            const at = el();
            at.scrollIntoView({ block: "center" });
            await wvT.sleep(150);   // fixed-wait: the scroll painted.
            const r = wv._wvPeopleRootOf(win).querySelector(".wv-pp-main").getBoundingClientRect();
            const bmp = await win.browsingContext.currentWindowGlobal.drawSnapshot(new win.DOMRect(r.left, r.top, Math.min(r.width, 1100), Math.min(r.height, 900)), 1, "white");
            const c = win.document.createElementNS("http://www.w3.org/1999/xhtml", "canvas");
            c.width = bmp.width; c.height = bmp.height;
            c.getContext("2d").drawImage(bmp, 0, 0);
            const blob = await new Promise((res) => c.toBlob(res, "image/png"));
            await IOUtils.write(PathUtils.join(dir, state + "-" + (dark ? "dark" : "light") + "-z" + String(Services.appinfo.version).split(".")[0] + ".png"), new Uint8Array(await blob.arrayBuffer()));
        }
        Services.prefs.clearUserPref(DARK);
    };

    before(async function () {
        wv = wvT.plugin();
        for (const m of ["_wvPeopleTabOpen", "_wvPeopleRefreshFromTab", "_wvPeopleRefresh", "_wvPeopleLoad", "_wvPeopleSourcesComplete"]) wvT.method(m);
        win = Zotero.getMainWindow();
        try { await IOUtils.remove(storePath(), { ignoreAbsent: true }); } catch (e) {}
        wv._wvPeopleDB = null;
        await wv._wvPeopleLoad();
        a = await wv._wvPeopleCreate("Ondarra", "Ute");
        a.lines.push({ fact: "orcid", value: "0000-0002-1825-0097", source: "me", status: "chosen" });
        b = await wv._wvPeopleCreate("Marlow", "Kit");
        b.lines.push({ fact: "orcid", value: "0000-0000-0007-1010", source: "me", status: "chosen" });
        await wv._wvPeopleSave([a, b]);
        wv._wvPeopleTabOpen(win, { personID: a.id });
        assert.isOk(await wvT.waitFor(() => (wv._wvPeopleRootOf(win) ? true : null), 8000, 40), "the tab");
    });

    beforeEach(function () {
        calls = [];
        answer = {};
        wv._wvHostHold = {};
        wv._wvPeopleGet = async (url) => {
            const u = String(url), h = hostOf(u);
            calls.push(u);
            if (answer[h]) return answer[h](u);
            return h === WD || h === MIRROR ? EMPTY : null;
        };
    });

    after(async function () {
        try { Services.prefs.clearUserPref(DARK); } catch (e) {}
        try { delete wv._wvPeopleGet; } catch (e) {}
        wv._wvHostHold = {};
        for (const r of [a, b]) { try { wv._wvPpStatus.delete(r.id); } catch (e) {} try { if (wv._wvPpDsAuto) wv._wvPpDsAuto.delete(r.id); } catch (e) {} }
        try { wv._wvPeopleTabClose(win); } catch (e) {}
        try { for (const r of wv._wvPeopleAllSync().slice()) await wv._wvPeopleRemove(r.id); } catch (e) {}
        try { await IOUtils.remove(storePath(), { ignoreAbsent: true }); } catch (e) {}
        try { await IOUtils.remove(PathUtils.join(Zotero.DataDirectory.dir, "weavero", "people-cache"), { recursive: true, ignoreAbsent: true }); } catch (e) {}
        wv._wvPeopleDB = null;
        try { const ZT = win.Zotero_Tabs; ZT.select(ZT._tabs.find((t) => String(t.type).startsWith("library")).id); } catch (e) {}
    });

    it("Wikidata and its mirror refusing: said with the time, and neither is asked for the next researcher before it", async function () {
        answer[WD] = () => { throw refuse(429, "600"); };
        answer[MIRROR] = () => { throw refuse(429, "186"); };
        const t0 = Date.now();
        await wv._wvPeopleRefreshFromTab(win, a.id);
        assert.deepEqual([asked(WD), asked(MIRROR)], [1, 1], "each asked once, never again in a loop");
        assert.match(status(), new RegExp("Wikidata: too many requests\\. Try again after " + TIME + "\\."), status());
        assert.closeTo(wv._wvHostHold[WD].until - t0, 600000, 5000, "ten minutes, as it asked");
        await shot("status", () => wv._wvPeopleRootOf(win).querySelector(".wv-pp-status:not([data-wv-pp-readonly])"));
        assert.closeTo(wv._wvHostHold[MIRROR].until - t0, 186000, 5000);
        // The next researcher, and the same one again: the other sources are asked, these two are not.
        await wv._wvPeopleRefreshFromTab(win, b.id);
        await wv._wvPeopleRefreshFromTab(win, a.id);
        assert.deepEqual([asked(WD), asked(MIRROR)], [1, 1], "left alone");
        assert.strictEqual(asked("pub.orcid.org"), 3, "ORCID asked each time");
        assert.match(status(), new RegExp("Wikidata: too many requests\\. Try again after " + TIME), "said again, not asked: " + status());
        // The mirror's time is over, Wikidata's not: the mirror alone.
        wv._wvHostHold[MIRROR].until = Date.now() - 1;
        answer[MIRROR] = null;
        await wv._wvPeopleRefreshFromTab(win, a.id);
        assert.deepEqual([asked(WD), asked(MIRROR)], [1, 2]);
        // Wikidata's too: asked, and it answers.
        wv._wvHostHold[WD].until = Date.now() - 1;
        answer[WD] = null;
        await wv._wvPeopleRefreshFromTab(win, a.id);
        assert.deepEqual([asked(WD), asked(MIRROR)], [2, 2]);
        assert.notInclude(status(), "Wikidata", "nothing to say: " + status());
        assert.notOk(wv._wvHostHold[WD], "forgotten once over");
    });

    it("two requests to HAL at once, refused for an hour, then without a time: the hour stands, for both", async function () {
        const url = "https://" + HAL + "/ref/author/?q=x", go = [];
        answer[HAL] = () => new Promise((_ok, no) => go.push(no));
        const t0 = Date.now(), one = wv._wvHostGet(url).catch((e) => e), two = wv._wvHostGet(url).catch((e) => e);
        assert.isOk(await wvT.waitFor(() => go.length === 2 || null, 5000, 10), "both under way");
        go[0](refuse(429, "3600"));
        const first = await one;
        go[1](refuse(503));
        const second = await two;
        assert.closeTo(wv._wvHostHold[HAL].until - t0, 3600000, 5000);
        assert.deepEqual([first.wvUntil, second.wvUntil, second.status], [wv._wvHostHold[HAL].until, wv._wvHostHold[HAL].until, 503]);
    });

    it("HAL not answering for now (503), without a time: a minute, in its own words; the other sources go on", async function () {
        answer[HAL] = () => { throw refuse(503); };
        const t0 = Date.now();
        await wv._wvPeopleRefreshFromTab(win, a.id);
        assert.closeTo(wv._wvHostHold[HAL].until - t0, 60000, 5000);
        assert.match(status(), new RegExp("HAL is not answering for now\\. Try again after " + TIME + "\\."), status());
        await wv._wvPeopleRefreshFromTab(win, b.id);
        assert.strictEqual(asked(HAL), 1, "not asked for the next one");
        assert.strictEqual(asked(WD), 2, "Wikidata is");
    });

    it("a failure that is no refusal holds nothing", async function () {
        answer[HAL] = () => { throw refuse(500, "600"); };
        await wv._wvPeopleRefreshFromTab(win, a.id);
        await wv._wvPeopleRefreshFromTab(win, a.id);
        assert.strictEqual(asked(HAL), 2);
        assert.include(status(), "HAL could not be reached: HTTP 500.");
    });

    it("the Data Sources page says the time too", async function () {
        answer[WD] = () => { throw refuse(429, "600"); };
        answer[MIRROR] = () => { throw refuse(429, "600"); };
        await wv._wvPeopleSourcesComplete(win, a.id);
        const auto = wv._wvPpDsAuto && wv._wvPpDsAuto.get(a.id);
        const g = auto && auto.gave.find((x) => x.source === "wikidata");
        assert.isOk(g, JSON.stringify(auto && auto.gave));
        assert.strictEqual(g.got[0].what, "busyAt");
        assert.match(g.got[0].at, new RegExp("^" + TIME + "$"));
        // On the page.
        wv._wvPeopleRootOf(win).querySelector(".wv-pp-actions [data-wv-pp-act='sources']").click();
        const said = () => wv._wvPeopleRootOf(win).querySelector("[data-wv-pp-ds-gave-src='wikidata']");
        assert.isOk(await wvT.waitFor(() => (said() ? true : null), 6000, 40), "the line");
        assert.match(txt(said()), new RegExp("^Wikidata – busy, try again after " + TIME + "$"));
        await shot("sources", said);
        wv._wvPeopleSourcesClose(win);
    });

    it("two look-ups at once: their Wikidata queries one after the other, the mirror's in the same queue", async function () {
        let now = 0, most = 0;
        // Each answer comes once both look-ups have gone past theses.fr, the source just before: both want Wikidata by then.
        const slow = (then) => async () => {
            now++; most = Math.max(most, now);
            assert.isOk(await wvT.waitFor(() => (asked("theses.fr") >= 2 ? true : null), 8000, 20), "both there");
            await new Promise((r) => Services.tm.dispatchToMainThread(() => r(null)));
            now--;
            return then();
        };
        answer[WD] = slow(() => { throw new Error("timed out"); });
        answer[MIRROR] = slow(() => EMPTY);
        await Promise.all([wv._wvPeopleRefresh(a.id), wv._wvPeopleRefresh(b.id)]);
        assert.deepEqual([asked(WD), asked(MIRROR)], [2, 2]);
        assert.strictEqual(most, 1, "never two at the same time");
    });

    it("to Wikidata the request names Weavero after Zotero's own words, and it arrives so; to others nothing is added", async function () {
        delete wv._wvPeopleGet;
        const http = /** @type {any} */ (Zotero.HTTP), real = http.request, sent = [];
        http.request = async (_m, url, o) => { sent.push([hostOf(url), o.headers]); return { response: EMPTY }; };
        try { for (const h of [WD, MIRROR, HAL]) await wv._wvPeopleGet("https://" + h + "/x"); }
        finally { http.request = real; }
        const ua = sent[0][1]["User-Agent"];
        assert.match(ua, /Zotero\/\S+ Weavero\/\S+ \(https:\/\/github\.com\/mjthoraval\/Weavero\)$/);
        assert.include(ua, "Weavero/" + wv._version);
        for (const [h, hs] of sent.slice(1)) assert.notProperty(hs, "User-Agent", h);
        // The same headers to a server of our own: what Zotero.HTTP lets through.
        let head = "";
        const srv = Cc["@mozilla.org/network/server-socket;1"].createInstance(Ci.nsIServerSocket);
        srv.init(-1, true, -1);
        srv.asyncListen({
            onSocketAccepted(_s, t) {
                const inp = t.openInputStream(0, 0, 0).QueryInterface(Ci.nsIAsyncInputStream), out = t.openOutputStream(Ci.nsITransport.OPEN_BLOCKING, 0, 0);
                const sis = Cc["@mozilla.org/scriptableinputstream;1"].createInstance(Ci.nsIScriptableInputStream);
                sis.init(inp);
                const more = () => inp.asyncWait({ onInputStreamReady() {
                    try { head += sis.read(sis.available()); } catch (e) { return; }
                    if (!head.includes("\r\n\r\n")) { more(); return; }
                    const r = "HTTP/1.1 200 OK\r\nContent-Type: application/json\r\nContent-Length: 2\r\nConnection: close\r\n\r\n{}";
                    out.write(r, r.length);
                    out.close();
                } }, 0, 0, Services.tm.mainThread);
                more();
            },
            onStopListening() {},
        });
        try { await http.request("GET", "http://127.0.0.1:" + srv.port + "/x", { headers: sent[0][1], responseType: "json", anon: true, timeout: 10000, errorDelayMax: 0 }); }
        finally { srv.close(); }
        const line = (/^user-agent: (.*)$/im.exec(head) || [])[1] || "";
        assert.match(line.trim(), /Firefox\/\d+\.\d+ Zotero\/\S+ Weavero\/\S+ \(https:\/\/github\.com\/mjthoraval\/Weavero\)$/, head);
        assert.strictEqual(line.split("Weavero/").length, 2, "once");
        assert.notMatch(head, /^(from|cookie|referer|authorization):/im, "nothing about the user");
    });
});
