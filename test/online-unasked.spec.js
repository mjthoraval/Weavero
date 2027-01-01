/* global describe, it, before, beforeEach, afterEach, after, assert, Zotero, wvT */

// What Weavero sends by itself, seen from outside: every request of the whole plugin, not one part's own function. All of them
// leave through Zotero.HTTP.request (lib/net-gate.ts; test/unit/net-sources.unit.ts fails when one is sent from another file),
// which is replaced here: it writes each address down and answers with invented, empty answers. Nothing goes online.
//
// The runner turns "Ask OpenAlex for citing papers automatically" and the update checks off for the whole suite
// (zotero-plugin.config.ts), so what a user has by default is seen by the few specs that turn them on: this one does.
describe("Weavero — what goes online without being asked for", function () {
    this.timeout(90000);
    const made = [], sent = [];
    let wv, lib, win, away, unroom, saved = null, fourBack = null, seq = 0;
    /** @type {any} */ let request;
    const AUTO = "weavero.citedByOnlineAuto", OPENALEX = "weavero.sources.openalex", BETA = "weavero.updates.beta";
    const TITLE = "WV-TEST ou a quiet paper on drizzle", LAST = "Quillonby";

    const until = async (fn, what) => assert.isOk(await wvT.waitFor(fn, 15000, 50), what);
    const section = (id) => win.document.querySelector('#zotero-item-pane item-pane-custom-section[data-pane$="' + id + '"]');
    const hosts = () => Array.from(new Set(sent.map((u) => new URL(u).host)));
    // fixed-wait: a request that must not come has nothing to wait for; one that comes leaves within a turn or two of its section in view.
    const quiet = () => wvT.sleep(1500);

    /** A paper not seen before: what was asked for another one is not asked again. */
    async function paper(withDOI) {
        const it = new Zotero.Item("journalArticle");
        it.libraryID = Zotero.Libraries.userLibraryID;
        it.setField("title", TITLE);
        const doi = "10.5555/wv-ou-" + (++seq);
        if (withDOI) it.setField("DOI", doi);
        it.setCreators([{ creatorType: "author", lastName: LAST, firstName: "Odo" }]);
        await it.saveTx();
        made.push(it);
        return { item: it, doi };
    }
    /** `item` selected, Weavero's section `id` brought into view as a user scrolls to it; false when it is not shown. */
    async function look(item, id) {
        await win.ZoteroPane.selectItem(away.id);
        await win.ZoteroPane.selectItem(item.id);
        return !!await wvT.waitFor(() => {
            const s = section(id), cs = s && !s.hidden && s.querySelector("collapsible-section");
            if (!cs || !(s.getBoundingClientRect().height > 0)) return null;
            if (!cs.open) cs.open = true;
            s.scrollIntoView({ block: "start" });
            return wv._wvCbSecInView(cs.querySelector('[data-type="body"]') || cs) || null;
        }, 6000, 50);
    }

    before(async function () {
        wv = wvT.plugin(); lib = wvT.lib();
        for (const m of ["_wvCbSecInView", "_wvCbKeptForget", "_wvUpdCheck", "_wvUpdSchedule", "_wvUpdInstalled", "_wvPeopleTabOpen", "_wvPeopleTabClose", "_wvPeopleRootOf", "_wvPeopleLoad"]) wvT.method(m);
        win = Zotero.getMainWindow();
        unroom = await wvT.room(win, 1500, 1000);
        win.Zotero_Tabs.select("zotero-pane");
        away = (await paper(false)).item;
        const H = /** @type {any} */ (Zotero.HTTP);
        request = H.request;
        H.request = async (method, url, options) => {
            // Zotero's own requests to its own server are not Weavero's (retracted papers: retracted-marks.spec.js).
            // The runner's reporter sends each result to its own page through this same function (people.spec.js).
            if (/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?\//.test(url) || /^https?:\/\/([^/]+\.)?zotero\.org\//.test(url) || !/^https?:/.test(url)) return request.call(H, method, url, options);
            sent.push(url);
            const doi = /\/works\/doi:([^?]+)/.exec(url);
            const response = /update(-beta)?\.json/.test(url) ? { addons: {} }
                : doi ? { id: "https://openalex.org/W66" + (1000 + sent.length), doi: "https://doi.org/" + decodeURIComponent(doi[1]), cited_by_count: 3 }
                    : { meta: { count: 0, next_cursor: null }, results: [] };
            return { status: 200, response, responseText: JSON.stringify(response), getResponseHeader: () => null };
        };
    });
    beforeEach(async function () { await wv._wvCbKeptForget(); sent.length = 0; });
    afterEach(async function () { if (fourBack) { const back = fourBack; fourBack = null; await back(); } });

    after(async function () {
        if (request) /** @type {any} */ (Zotero.HTTP).request = request;
        try { wv._wvPeopleTabClose(win); } catch (e) {}
        if (saved) { const db = wv._wvPeopleDB; db.people.length = 0; db.people.push(...saved); }
        try { await wv._wvCbKeptForget(); } catch (e) {}
        await wvT.erase(...made.slice().reverse());
        try { if (unroom) await unroom(); } catch (e) {}
    });

    for (const four of [false, true]) {
        const id = four ? "weavero-citedby" : "weavero-connections", where = four ? "Citing Papers, in the four sections" : "the section Connections";
        const layout = async () => { if (four) fourBack = await wvT.fourSections(); };

        it(where + ", as Weavero comes: OpenAlex alone is asked, by the paper's DOI, never by its title or author", async function () {
            await layout();
            await wvT.withPref(AUTO, true, async () => {
                const p = await paper(true);
                assert.isTrue(await look(p.item, id), "fixture: the section in view");
                await until(() => sent.length, "asked by itself");
                await quiet();
                assert.deepEqual(hosts(), ["api.openalex.org"], sent.join(" "));
                assert.include(decodeURIComponent(sent[0]).toLowerCase(), p.doi, "the paper in view");
                for (const u of sent) assert.notMatch(decodeURIComponent(u).replace(/\+/g, " "), /drizzle|quiet paper|Quillonby|@/i, "nothing else of it");
            });
        });

        it(where + ", “Ask OpenAlex for citing papers automatically” unticked: nobody is asked", async function () {
            await layout();
            await wvT.withPref(AUTO, false, async () => {
                const p = await paper(true);
                assert.isTrue(await look(p.item, id), "fixture: the section in view");
                await quiet();
                assert.deepEqual(sent, []);
            });
        });

        it(where + ", OpenAlex unticked among the services: nobody is asked", async function () {
            await layout();
            await wvT.withPref(AUTO, true, () => wvT.withPref(OPENALEX, false, async () => {
                const p = await paper(true);
                await look(p.item, id);   // the section can be hidden: nobody could fill it
                await quiet();
                assert.deepEqual(sent, []);
            }));
        });

        it(where + ", a paper without a DOI: nobody is asked, and its title goes nowhere", async function () {
            await layout();
            await wvT.withPref(AUTO, true, async () => {
                const p = await paper(false);
                await look(p.item, id);
                await quiet();
                assert.deepEqual(sent, []);
            });
        });
    }

    it("a researcher's page opened, and each of its tabs: nobody is asked before Look Up Online", async function () {
        await wv._wvPeopleLoad();
        const db = wv._wvPeopleDB;
        saved = db.people.slice();
        const rec = lib.wvPpNewRecord("p-ou-1", LAST, "Odo");
        Object.assign(rec, { lines: [{ fact: "orcid", value: "0000-0002-1825-0097", source: "me", status: "chosen" }], followed: true, check: false });
        db.people.length = 0;
        db.people.push(rec);
        await wvT.withPref(AUTO, true, async () => {
            wv._wvPeopleTabOpen(win, { personID: "p-ou-1" });
            const q = (s) => { const r = wv._wvPeopleRootOf(win); return r ? Array.from(r.querySelectorAll(s)) : []; };
            await until(() => q(".wv-pp-main[data-wv-pp-record='p-ou-1']").length && q("[role='tab']").length > 1, "fixture: the page and its tabs");
            const names = q("[role='tab']").map((t) => t.textContent);
            for (let i = 0; i < names.length; i++) {
                const t = q("[role='tab']")[i];
                t.click();
                await until(() => q("[role='tab']")[i].getAttribute("aria-selected") === "true", "the tab " + names[i]);
                // fixed-wait: a request that must not come has nothing to wait for.
                await wvT.sleep(400);
                assert.deepEqual(sent, [], "on " + names[i]);
            }
            await quiet();
            assert.deepEqual(sent, []);
        });
    });

    describe("the list of betas", function () {
        const own = new Map();
        const put = (name, fn) => { own.set(name, Object.getOwnPropertyDescriptor(wv, name)); wv[name] = fn; };
        beforeEach(function () {
            // A release, whatever build runs: a test build reads the list of releases by itself.
            put("_wvUpdInstalled", () => "1.4.0");
        });
        afterEach(function () {
            for (const [name, d] of own) { if (d) Object.defineProperty(wv, name, d); else delete wv[name]; }
            own.clear();
            lib.wvClearTimeout(wv._wvUpdT);
            wv._wvUpdT = null;
            wv._wvUpdChoice = null;
            for (const k of ["updates.lastCheck", "updates.lastResult"]) { try { Zotero.Prefs.clear("weavero." + k); } catch (e) {} }
        });

        it("“Get beta versions” not ticked: Weavero's own check reads nothing", async function () {
            await wvT.withPref(BETA, false, async () => {
                await wv._wvUpdCheck({ manual: false });
                assert.deepEqual(sent, []);
            });
        });

        it("ticked: the list on GitHub is read, and read again one hour later", async function () {
            const waits = [], real = Object.getPrototypeOf(wv)._wvUpdSchedule;
            put("_wvUpdSchedule", (ms) => { waits.push(ms); });
            await wvT.withPref(BETA, true, async () => {
                real.call(wv, 0);
                await until(() => waits.length, "the next check planned");
                assert.lengthOf(sent, 1, "one list: " + sent.join(" "));
                assert.match(sent[0], /^https:\/\/([\w-]+\.)*(github\.com|githubusercontent\.com|github\.io)\/.*update-beta\.json/);
                assert.deepEqual(waits, [60 * 60 * 1000], "in an hour");
            });
        });
    });
});
