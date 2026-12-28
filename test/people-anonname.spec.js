/* global describe, it, before, after, assert, Zotero, Services, IOUtils, PathUtils, wvT */

// The first author of a researcher's paper was "Anonymous" (anonname141; MJT 2026-12-24: "Why anonymous?"): OpenAlex had filed
// it under a profile of that name, with the name printed on the paper beside it. The rule: test/unit/openalex-name.unit.ts.
// Here where it shows: the Publications table, the co-authors of the overview, the paper pane's heading and Info; and a list
// kept from before, which has the profile's name alone. Invented people and papers; no request leaves this file.
//
// With WV_TEST_OUT: pictures in <WV_TEST_OUT>/anonname/<name>-<light|dark>-z<major>.png.

describe("Weavero — Researchers: an author OpenAlex calls Anonymous", function () {
    this.timeout(90000);
    const ORCID = "0000-0002-1825-0097", OA = "A5000000001", NOBODY = "A5000000666", DARK = "ui.systemUsesDarkTheme";
    let wv, win, rec, item, view;
    const undo = [];
    const stub = (name, fn) => { const own = Object.prototype.hasOwnProperty.call(wv, name), was = wv[name]; wv[name] = fn; undo.push(() => { if (own) wv[name] = was; else delete wv[name]; }); };
    const au = (id, name, raw) => ({ author: { id: "https://openalex.org/" + id, display_name: name, orcid: null }, raw_author_name: raw });
    const work = (n, title, ...authorships) => ({ id: "https://openalex.org/W" + n, doi: "https://doi.org/10.5555/wv-anon." + n, display_name: title, publication_year: 2026, type: "article", authorships,
        primary_location: { source: { display_name: "Journal of Invented Flows", type: "journal" } }, biblio: {} });
    const UTE = au(OA, "Ute Ondarra", "Ute Ondarra");
    const WORKS = [work(1, "WV-TEST a drop that forgets its name", au(NOBODY, "Anonymous", "WEXCOMBE, Perrin K."), UTE), work(2, "WV-TEST a second drop", au(NOBODY, "Anonymous", "Dorvin Lostrel"), UTE)];
    const answer = async (url) => {
        if (url.startsWith("https://api.openalex.org/works?")) return { meta: { count: WORKS.length }, results: JSON.parse(JSON.stringify(WORKS)) };
        if (url.startsWith("https://api.openalex.org/awards")) return { meta: { count: 0 }, results: [] };
        if (url.startsWith("https://api.openalex.org/authors/")) return { id: "https://openalex.org/" + OA, display_name: "Ute Ondarra", works_count: 2, last_known_institutions: [] };
        if (url.startsWith("https://query.wikidata.org/")) return { results: { bindings: [] } };
        // Nothing there, as each of the two says it: an answer of another form is a failure (lib/people-answers.ts).
        if (url.startsWith("https://pub.orcid.org/")) return { person: {}, "activities-summary": {} };
        if (/data\.gouv\.fr\//.test(url)) return { data: [], meta: { total: 0 } };
        return {};
    };
    const plain = (s) => String(s || "").replace(/[\u2068\u2069]/g, "");
    const main = () => { const r = wv._wvPeopleRootOf(win); return r ? r.querySelector(".wv-pp-main[data-wv-pp-record='" + rec.id + "']") : null; };
    const until = (f, what) => wvT.waitFor(() => (f() ? true : null), 10000, 40).then((r) => assert.isOk(r, what));
    const rowOf = (n) => { const m = main(); return m ? m.querySelector(".wv-pp-wtable .row[data-wv-pp-work='W" + n + "']") : null; };
    const chips = () => Array.from(main().querySelectorAll(".wv-pp-cochip[data-wv-pp-coauthor]")).map((c) => c.getAttribute("data-wv-pp-coauthor")).sort();
    const show = async () => {
        wv._wvPeopleTabOpen(win, { personID: rec.id });
        await until(() => main() && rowOf(1) && rowOf(2) && chips().length, "their page, its two papers and their co-authors");
    };
    const shot = async (name) => {
        let dir = "";
        try { dir = Services.env.exists("WV_TEST_OUT") ? PathUtils.join(Services.env.get("WV_TEST_OUT"), "anonname") : ""; } catch (e) {}
        if (!dir) return;
        await IOUtils.makeDirectory(dir, { ignoreExisting: true });
        try {
            for (const dark of [0, 1]) {
                Services.prefs.setIntPref(DARK, dark);
                await wvT.sleep(500);   // fixed-wait: the theme's repaint before the picture.
                const r = main().getBoundingClientRect(), bmp = await win.browsingContext.currentWindowGlobal.drawSnapshot(new win.DOMRect(r.left, r.top, r.width, r.height), 1, dark ? "#1e1e1e" : "#fff");
                const c = /** @type {any} */ (win.document.createElementNS("http://www.w3.org/1999/xhtml", "canvas"));
                c.width = bmp.width; c.height = bmp.height;
                c.getContext("2d").drawImage(bmp, 0, 0);
                await IOUtils.write(PathUtils.join(dir, name + "-" + (dark ? "dark" : "light") + "-z" + Services.appinfo.version.split(".")[0] + ".png"), Uint8Array.from(atob(c.toDataURL("image/png").split(",")[1]), (ch) => ch.charCodeAt(0)));
            }
        }
        finally { Services.prefs.clearUserPref(DARK); }
    };

    before(async function () {
        wv = wvT.plugin();
        for (const m of ["_wvPeopleRefresh", "_wvPeopleTabOpen", "_wvPeopleRootOf", "_wvPeopleIpFill", "_wvPeopleCacheRead", "_wvPeopleCacheWrite"]) wvT.method(m);
        win = Zotero.getMainWindow();
        view = Zotero.Prefs.get("itemPaneHeader");
        await wv._wvPeopleLoad();
        stub("_wvPeopleGet", (url) => answer(String(url)));
        rec = await wv._wvPeopleCreate("Ondarra", "Ute");
        rec.lines.push({ fact: "orcid", value: ORCID, source: "me", status: "chosen", date: "2026-12-01" });
        await wv._wvPeopleSave([rec]);
        await wv._wvPeopleRefresh(rec.id);
    });

    after(async function () {
        for (const u of undo.reverse()) { try { u(); } catch (e) {} }
        Zotero.Prefs.set("itemPaneHeader", view || "title");
        try { wv._wvPeopleTabClose(win); } catch (e) {}
        try { await wv._wvPeopleRemove(rec.id); } catch (e) {}
        if (item) await wvT.erase(item);
    });

    it("the Publications and the co-authors give the name printed on the paper; two people of one \"Anonymous\" are two", async function () {
        await show();
        assert.include(plain(rowOf(1).textContent), "Wexcombe");
        assert.include(plain(rowOf(2).textContent), "Lostrel");
        assert.notInclude(plain(main().textContent), "Anonymous");
        assert.deepEqual(chips(), ["Lostrel, Dorvin", "Wexcombe, Perrin K."]);
    });

    it("the paper pane: its heading and Info", async function () {
        Zotero.Prefs.set("itemPaneHeader", "titleCreatorYear");
        const w = (await wv._wvPeopleCacheRead(rec.id)).works.find((x) => x.id === "W1");
        // The library read after the record's save draws the page again: its pane is filled anew with the list.
        await until(() => !wv._wvPpLibT && !wv._wvPpLibBuilding && !wv._wvPpRenderPending && rowOf(1), "the page at rest");
        const ip = main().querySelector("[data-wv-pp-sec='works'] .wv-pp-ip");
        wv._wvPeopleIpFill(win, ip, { r: { w, ids: null, kind: "web", type: "journalArticle", venue: w.venue, volume: "", issue: "", pages: "", url: "" } });
        await shot("page");
        assert.include(plain(ip.querySelector(".wv-pp-ip-words").textContent), "Wexcombe");
        assert.include(plain(ip.querySelector("collapsible-section[data-wv-ip-sec='info']").textContent), "Wexcombe");
        assert.notInclude(plain(ip.textContent), "Anonymous");
    });

    it("a list kept from before: the co-author is the one your library names at that place, without a look-up", async function () {
        item = await wvT.createItem("journalArticle", { title: WORKS[0].display_name, DOI: "10.5555/wv-anon.1", date: "2026" });
        item.setCreators([{ creatorType: "author", firstName: "Perrin K.", lastName: "Wexcombe" }, { creatorType: "author", firstName: "Ute", lastName: "Ondarra" }]);
        await item.saveTx();
        const c = await wv._wvPeopleCacheRead(rec.id), w1 = c.works.find((x) => x.id === "W1");
        w1.authors = ["Anonymous", "Ute Ondarra"]; w1.aids = NOBODY.slice(1) + " " + OA.slice(1);
        await wv._wvPeopleCacheWrite(rec.id, c);
        wv._wvPeopleTabClose(win);
        await show();
        await until(() => plain(rowOf(1).textContent).includes("Wexcombe"), "the row takes your library's creators: " + plain(rowOf(1).textContent));
        assert.deepEqual(chips(), ["Lostrel, Dorvin", "Wexcombe, Perrin K."], "no \"Anonymous\" beside the name your library gives");
    });
});
