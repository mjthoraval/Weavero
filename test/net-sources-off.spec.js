/* global describe, it, before, after, assert, Zotero, wvT, PathUtils, IOUtils, Services */

// A service turned off in Settings > Weavero > Literature > Data Sources (netset141; MJT 2026-12-23 06:36, "Kept and
// marked"): it is not asked any more, by any path; what it gave stays on the researcher's page, marked "theses.fr, off";
// nothing is deleted; it still counts in Sources disagree. Citing Papers with OpenAlex off: cited-by.spec.js. The gate
// itself, and that no request leaves the code outside it: test/unit/net-sources.unit.ts. The person is made up; every
// request is caught at Zotero.HTTP.request, under the gate, and answered "not found".
//
// With WV_TEST_OUT: pictures in <WV_TEST_OUT>/source-off/<state>-<light|dark>-z<major>.png.

describe("Weavero — Researchers: a source turned off is not asked, what it gave is kept and marked", function () {
    this.timeout(120000);
    const LOOK = ["openalex", "orcid", "hal", "zbmath", "thesesfr", "idref", "wikidata", "epmc", "inspire", "anr"];
    const HOSTS = { "api.openalex.org": "openalex", "pub.orcid.org": "orcid", "api.archives-ouvertes.fr": "hal", "api.zbmath.org": "zbmath", "theses.fr": "thesesfr", "www.idref.fr": "idref",
        "query.wikidata.org": "wikidata", "qlever.dev": "wikidata", "www.ebi.ac.uk": "epmc", "inspirehep.net": "inspire", "tabular-api.data.gouv.fr": "anr", "api.semanticscholar.org": "s2", "scholar.google.com": "scholar" };
    const DARK = "ui.systemUsesDarkTheme";
    let wv, win, doc, rec, http, real, asked = [];
    const storePath = () => PathUtils.join(Zotero.DataDirectory.dir, "weavero", "people.json");
    const root = () => wv._wvPeopleRootOf(win);
    const q = (sel) => { const r = root(); return r ? r.querySelector(sel) : null; };
    const txt = (el) => String((el && el.textContent) || "").replace(/[⁨⁩]/g, "").replace(/ /g, " ").trim();
    const until = (f, what) => wvT.waitFor(() => { try { return f() || null; } catch (e) { return null; } }, 8000, 30).then((r) => { assert.isOk(r, what); return r; });
    const L = (fact, value, source, status) => ({ fact, value, source, status: status || "confirmed", date: "2026-12-01" });
    const set = (id, on) => Zotero.Prefs.set("weavero.sources." + id, on);
    const fact = (key) => q(".wv-pp-main [data-wv-pp-fact='" + key + "']");
    const marks = () => [...root().querySelectorAll(".wv-pp-main .wv-pp-srcoff")].map(txt);
    const day = () => { try { return JSON.parse(String(Zotero.Prefs.get("weavero._sourcesToday"))).n; } catch (e) { return {}; } };

    const shot = async (state) => {
        const out = Services.env.exists("WV_TEST_OUT") ? Services.env.get("WV_TEST_OUT") : "";
        if (!out) return;
        const dir = PathUtils.join(out, "source-off");
        await IOUtils.makeDirectory(dir, { createAncestors: true });
        for (const dark of [0, 1]) {
            Services.prefs.setIntPref(DARK, dark);
            await wvT.sleep(400);   // fixed-wait: the theme settles before the picture.
            const bmp = await win.browsingContext.currentWindowGlobal.drawSnapshot(new win.DOMRect(0, 0, win.innerWidth, win.innerHeight), 1, "white");
            const c = doc.createElementNS("http://www.w3.org/1999/xhtml", "canvas");
            c.width = bmp.width; c.height = bmp.height;
            c.getContext("2d").drawImage(bmp, 0, 0);
            const blob = await new Promise((res) => c.toBlob(res, "image/png"));
            await IOUtils.write(PathUtils.join(dir, state + "-" + (dark ? "dark" : "light") + "-z" + String(Services.appinfo.version).split(".")[0] + ".png"), new Uint8Array(await blob.arrayBuffer()));
        }
        Services.prefs.clearUserPref(DARK);
    };

    /** The services the look-up's button asked, through the page's own path. */
    const lookUp = async () => {
        asked = [];
        await wv._wvPeopleRefresh(rec.id);
        return [...new Set(asked)];
    };

    before(async function () {
        wv = wvT.plugin();
        for (const m of ["_wvPeopleRefresh", "_wvPeopleTabOpen", "_wvPeopleDisagreeTexts", "_wvPeopleS2FromTab", "_wvPeopleScholarRead"]) wvT.method(m);
        win = Zotero.getMainWindow(); doc = win.document;
        for (const k of [...LOOK, "s2", "scholar"]) assert.isTrue(Zotero.Prefs.get("weavero.sources." + k), "fixture: " + k + " on");
        try { await IOUtils.remove(storePath(), { ignoreAbsent: true }); } catch (e) {}
        wv._wvPeopleDB = null;
        await wv._wvPeopleLoad();
        rec = await wv._wvPeopleCreate("Marlow", "Ines");
        rec.check = false;
        rec.lines.push(L("orcid", "0000-0002-1825-0097", "me", "chosen"), L("openalex", "A5000000001", "openalex"), L("idref", "12345678X", "idref"),
            L("position", "Professor", "orcid"), L("institution", "Northfield University", "orcid", "suggested"), L("institution", "Old Harbor Institute", "scholar", "suggested"),
            L("phd.institution", "Old Harbor Institute", "thesesfr"), L("phd.year", "2001", "thesesfr"), L("phd.year", "2002", "orcid", "suggested"));
        await wv._wvPeopleSave([rec]);
        http = /** @type {any} */ (Zotero.HTTP); real = http.request;
        http.request = async (_m, url, ...rest) => {
            if (/^http:\/\/localhost[:/]/.test(String(url))) return real.call(http, _m, url, ...rest);
            const h = /^https:\/\/([^/?#]+)/.exec(String(url));
            asked.push(HOSTS[h ? h[1] : ""] || String(url));
            throw Object.assign(new Error("HTTP 404"), { status: 404 });
        };
        wv._wvPeopleTabOpen(win, { personID: rec.id });
        await until(() => fact("position"), "the researcher's page");
    });

    after(async function () {
        if (http && real) http.request = real;
        try { Services.prefs.clearUserPref(DARK); } catch (e) {}
        for (const k of [...LOOK, "s2", "scholar"]) try { Zotero.Prefs.clear("weavero.sources." + k); } catch (e) {}
        try { Zotero.Prefs.clear("weavero._sourcesToday"); } catch (e) {}
        wv._wvHostHold = {};
        try { if (wv._wvPpStatus) wv._wvPpStatus.delete(rec.id); } catch (e) {}
        try { wv._wvPeopleTabClose(win); } catch (e) {}
        try { for (const r of wv._wvPeopleAllSync().slice()) await wv._wvPeopleRemove(r.id); } catch (e) {}
        try { await IOUtils.remove(storePath(), { ignoreAbsent: true }); } catch (e) {}
        try { await IOUtils.remove(PathUtils.join(Zotero.DataDirectory.dir, "weavero", "people-cache"), { recursive: true, ignoreAbsent: true }); } catch (e) {}
        wv._wvPeopleDB = null;
        try { const ZT = win.Zotero_Tabs; ZT.select(ZT._tabs.find((t) => String(t.type).startsWith("library")).id); } catch (e) {}
    });

    it("all on: a look-up asks every one, and each request is counted for the day", async function () {
        Zotero.Prefs.clear("weavero._sourcesToday");
        const got = await lookUp();
        assert.sameMembers(got, LOOK);
        const n = {};
        for (const k of asked) n[k] = (n[k] || 0) + 1;
        assert.deepEqual(day(), n, "the day's counts are the requests sent");
    });

    it("some off: a look-up asks the others alone, and its tooltip names them alone; all off: nobody", async function () {
        for (const k of ["orcid", "thesesfr", "wikidata", "openalex"]) set(k, false);
        const got = await lookUp();
        assert.sameMembers(got, LOOK.filter((k) => !["orcid", "thesesfr", "wikidata", "openalex"].includes(k)));
        await until(() => String(q(".wv-pp-head [data-wv-pp-act='lookup']").getAttribute("title")).endsWith("\nHAL, zbMATH Open, IdRef, Europe PMC, INSPIRE-HEP, ANR, Google Scholar, Semantic Scholar"), "the tooltip: " + q(".wv-pp-head [data-wv-pp-act='lookup']").getAttribute("title"));
        for (const k of LOOK) set(k, false);
        assert.deepEqual(await lookUp(), []);
        for (const k of LOOK) set(k, true);
    });

    it("nothing it gave is lost by a look-up while it is off", async function () {
        const of = () => wv._wvPeopleGetRec(rec.id).lines.filter((l) => l.source === "thesesfr").map((l) => [l.fact, l.value, l.status]);
        const was = of();
        assert.lengthOf(was, 2, "fixture");
        set("thesesfr", false);
        await lookUp();
        set("thesesfr", true);
        assert.deepEqual(of(), was);
    });

    it("the page: the facts it gave stay, marked, at once; on again, the marks go", async function () {
        await until(() => fact("phd.institution") || fact("phd"), "the PhD");
        assert.deepEqual(marks(), [], "no mark while all are on");
        const before = txt(q(".wv-pp-main")).length;
        set("thesesfr", false);
        await until(() => marks().length, "marked");
        assert.deepEqual([...new Set(marks())], ["theses.fr, off"]);
        assert.include(txt(q(".wv-pp-main")), "Old Harbor Institute");
        assert.isAtLeast(txt(q(".wv-pp-main")).length, before, "nothing went");
        await shot("facts");
        set("thesesfr", true);
        await until(() => !marks().length, "no mark");
    });

    it("no publications read yet: the empty list promises none from OpenAlex while it is off", async function () {
        const said = () => txt(q("[data-wv-pp-works='offline'] .wv-pp-muted"));
        await until(() => said() === "Look Up Online lists their publications from OpenAlex.", "on: " + said());
        set("openalex", false);
        await until(() => said() === "Their publications come from OpenAlex, which is off in Settings.", "off");
        set("openalex", true);
        await until(() => said() === "Look Up Online lists their publications from OpenAlex.", "on again");
    });

    it("a fact another source gives too is not marked: it is still told", async function () {
        set("orcid", false);
        await until(() => marks().includes("ORCID, off"), "the position is ORCID's alone: " + marks());
        const own = q(".wv-pp-main [data-wv-pp-srcoff='openalex']");
        assert.isNull(own, "OpenAlex is on");
        set("orcid", true);
        await until(() => !marks().length, "no mark");
    });

    it("it still counts in Sources disagree, its name marked there", function () {
        const on = wv._wvPeopleDisagreeTexts().get(rec.id);
        assert.isOk(on, "fixture: a disagreement");
        set("thesesfr", false); set("orcid", false);
        const off = String(wv._wvPeopleDisagreeTexts().get(rec.id)).replace(/[⁨⁩]/g, "");
        assert.include(off, "ORCID (off)");
        assert.equal(off.replace(/ \(off\)/g, ""), String(on).replace(/[⁨⁩]/g, ""), "the same values");
        set("thesesfr", true); set("orcid", true);
        assert.equal(wv._wvPeopleDisagreeTexts().get(rec.id), on);
    });

    it("the Source filter keeps it, marked the same way; so does the Data Sources page", async function () {
        set("thesesfr", false);
        q(".wv-pp-head [data-wv-pp-act='srcfilter']").click();
        const tile = await until(() => doc.querySelector("[data-wv-pp-srcf-src='thesesfr']"), "its tile");
        await until(() => /theses\.fr, off/.test(txt(tile)), "marked: " + txt(tile));
        await shot("filter");
        q(".wv-pp-head [data-wv-pp-act='srcfilter']").click();
        await until(() => !doc.querySelector("[data-wv-pp-srcf-src]"), "closed");
        q(".wv-pp-head [data-wv-pp-act='sources']").click();
        await until(() => q("[data-wv-pp-ds-ready]"), "the Data Sources page");
        assert.include([...root().querySelectorAll(".wv-pp-ds-name")].map(txt), "theses.fr, off");
        await shot("data-sources-page");
        wv._wvPeopleSourcesClose(win);
        set("thesesfr", true);
    });

    // The last case: it gives the researcher a paper with a DOI and a Google Scholar profile, without which neither is asked.
    it("Semantic Scholar and Google Scholar: on, Look Up Online on their page asks both; off, neither, and a direct call neither", async function () {
        const r = wv._wvPeopleGetRec(rec.id);
        r.lines.push(L("scholar", "wvTestAAAAAJ", "me", "chosen"));
        await wv._wvPeopleSave([r]);
        await wv._wvPeopleCacheWrite(rec.id, { v: 1, date: "2026-12-22", raw: {}, worksCount: 1, works: [{ id: "W99990003", doi: "10.5555/wv-srcoff.1", title: "A made-up paper", year: 2020, venue: "", authors: ["Ines Marlow"], nAuthors: 1, volume: "", issue: "", pages: "" }] });
        wv._wvPeopleTabClose(win);
        wv._wvPeopleTabOpen(win, { personID: rec.id });
        const named = () => ["Google Scholar", "Semantic Scholar"].filter((n) => String(q(".wv-pp-head [data-wv-pp-act='lookup']").title).split("\n").pop().split(", ").includes(n));
        const look = async () => { asked = []; await wv._wvPeopleLookUp(win, rec.id); return [...new Set(asked)].filter((k) => k === "s2" || k === "scholar"); };
        const both = async () => {
            asked = [];
            await wv._wvPeopleS2FromTab(rec.id).catch(() => null);
            await Promise.resolve(wv._wvPeopleScholarRead(rec.id)).catch(() => null);
            return [...new Set(asked)];
        };
        await until(() => named().length === 2, "on: both named by the button: " + named());
        assert.deepEqual(await look(), ["scholar", "s2"], "on: both are asked, one after the other");
        assert.sameMembers(await both(), ["s2", "scholar"], "on: both are asked");
        set("s2", false); set("scholar", false);
        await until(() => !named().length, "off: not named");
        assert.deepEqual(await look(), [], "off: Look Up Online asks neither");
        assert.deepEqual(await both(), [], "off: neither is asked");
        set("s2", true); set("scholar", true);
        await until(() => named().length === 2, "on again");
    });
});
