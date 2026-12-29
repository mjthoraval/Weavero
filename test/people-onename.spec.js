/* global describe, it, before, after, assert, Zotero, wvT */

// rolling358, the review of the pieces of 1.4.0. In a real Zotero: a doctorate beside medicine is a PhD, and one taken away before is back
// at the next look-up; the answer to "which one?" for one researcher leaves the user's own line for another of that name; an author is
// theirs whichever way the item and the record cut the name. The rules: test/unit/people-degree, people-list, people-cutways.unit.ts.
// No request leaves this file; invented people.

describe("Weavero — Researchers: a doctorate beside medicine, two of one name, one name cut two ways", function () {
    this.timeout(120000);
    let wv, win;
    const recs = [], items = [], undo = [];
    const ORCID = "0000-0002-1825-0097";
    const line = (fact, value, source, status, extra) => Object.assign({ fact, value, source, status, date: "2026-12-01" }, extra || {});
    const make = async (last, first, lines) => { const r = await wv._wvPeopleCreate(last, first); r.check = false; r.lines = lines || []; recs.push(r); await wv._wvPeopleSave([r]); return r; };
    const study = (role, org, year) => ({ summaries: [{ "education-summary": { "role-title": role, "end-date": { year: { value: String(year) } }, organization: { name: org, address: { country: "NL" } } } }] });
    let degree = "";
    const answer = async (url) => {
        if (url.startsWith("https://pub.orcid.org/")) return { person: {}, "activities-summary": { educations: { "affiliation-group": degree ? [study(degree, "Peat University", 2005)] : [] } } };
        if (/^https:\/\/api\.openalex\.org\/[a-z]+\?/.test(url)) return { meta: { count: 0 }, results: [] };
        if (url.startsWith("https://inspirehep.net/api/authors?")) return { hits: { total: 0, hits: [] } };
        if (url.startsWith("https://www.ebi.ac.uk/europepmc/")) return { hitCount: 0, resultList: { result: [] } };
        if (url.startsWith("https://theses.fr/")) return { personnes: [] };
        if (url.startsWith("https://query.wikidata.org/")) return { results: { bindings: [] } };
        if (/data\.gouv\.fr\//.test(url)) return { data: [], meta: { total: 0 } };
        return {};
    };

    before(async function () {
        wv = wvT.plugin();
        for (const m of ["_wvPeopleRefresh", "_wvPeopleGet", "_wvPeopleWhichSaid", "_wvPeopleItemsByName", "_wvPeopleFindByName", "_wvPeopleNamed"]) wvT.method(m);
        win = Zotero.getMainWindow();
        const own = Object.prototype.hasOwnProperty.call(wv, "_wvPeopleGet"), was = wv._wvPeopleGet;
        wv._wvPeopleGet = (url) => answer(String(url));
        undo.push(() => { if (own) wv._wvPeopleGet = was; else delete wv._wvPeopleGet; });
        await wv._wvPeopleLoad();
    });

    after(async function () {
        for (const u of undo.reverse()) { try { u(); } catch (e) {} }
        try { wv._wvPeopleTabClose(win); } catch (e) {}
        for (const it of items) { try { await it.eraseTx(); } catch (e) {} }
        for (const r of recs) { try { await wv._wvPeopleRemove(r.id); } catch (e) {} }
        try { const ZT = win.Zotero_Tabs; ZT.select(ZT._tabs.find((t) => String(t.type).startsWith("library")).id); } catch (e) {}
    });

    const phd = (r) => r.lines.filter((l) => l.fact.startsWith("phd.") && l.status !== "rejected").map((l) => l.fact + " " + l.value).sort();

    it("a PhD in a field beside medicine, or whose text names the supervisor, is back at the next look-up, and stays", async function () {
        for (const role of ["Doctorate in Biomedical Engineering", "Doctorat en physique médicale", "PhD in Physics (supervisor: O. Farrow)"]) {
            // As 1.4.0-beta.4 leaves it: the iD, and no PhD.
            const r = await make("Ondarra", "Ute", [line("orcid", ORCID, "me", "chosen")]);
            degree = role;
            for (const n of ["first", "second"]) {
                await wv._wvPeopleRefresh(r.id);
                assert.include(phd(r), "phd.year 2005", role + ", " + n);
                assert.isTrue(phd(r).some((x) => x.includes("Peat University")), role + ", " + n);
            }
            // On disk too, and read again.
            wv._wvPeopleDB = null;
            await wv._wvPeopleLoad();
            assert.include(phd(wv._wvPeopleGetRec(r.id)), "phd.year 2005", role + ", read again");
        }
        const md = await make("Ondarra", "Ute", [line("orcid", ORCID, "me", "chosen")]);
        degree = "Doctor of Medicine";
        await wv._wvPeopleRefresh(md.id);
        assert.deepEqual(phd(md), []);
    });

    it("the answer for one leaves the user's own line for the other of that name, on disk too", async function () {
        const NAME = "Dorvin Lostrel", A = { openalex: "A5000000001" }, B = { idref: "222222222" };
        const one = await make("Lostrel", "Dorvin", [line("openalex", A.openalex, "me", "chosen")]);
        const two = await make("Lostrel", "Dorvin", [line("orcid", ORCID, "me", "chosen")]);
        const s = await make("Quenoe", "Davin", [line("link.student", NAME, "me", "chosen", { ref: A }), line("link.student", NAME, "thesesfr", "confirmed", { ref: { idref: "111111111" } }), line("link.student", NAME, "thesesfr", "confirmed", { ref: B })]);
        await wv._wvPeopleWhichSaid(win, { name: NAME, ref: B, rec: s.id, facts: ["link.student"], lines: [] }, two.id);
        wv._wvPeopleDB = null;
        await wv._wvPeopleLoad();
        const mine = wv._wvPeopleGetRec(s.id).lines.filter((l) => l.fact === "link.student" && l.source === "me").map((l) => l.ref);
        assert.deepInclude(mine, A);
        assert.isTrue(mine.some((x) => x.orcid === ORCID && x.idref === B.idref && !x.openalex));
        assert.lengthOf(mine, 2);
        assert.deepEqual(wv._wvPeopleNamed(NAME, A).map((r) => r.id), [one.id]);
    });

    it("an item's author is the researcher's whichever way each name was cut", async function () {
        // As Zotero cuts a name written in one string.
        const cut = (name) => { const c = Zotero.Utilities.cleanAuthor(name, "author", false); return [c.lastName, c.firstName]; };
        assert.deepEqual(cut("Hung Van Nguyen"), ["Nguyen", "Hung Van"]);
        assert.deepEqual(cut("Ludrin van der Quenoe"), ["Quenoe", "Ludrin van der"]);
        for (const [name, last, first] of [["Hung Van Nguyen", "Van Nguyen", "Hung"], ["Ludrin van der Quenoe", "van der Quenoe", "Ludrin"]]) {
            const [l, f] = cut(name);
            for (const [rec, author] of [[[last, first], [l, f]], [[l, f], [last, first]]]) {
                const how = rec.join(" | ") + " and " + author.join(" | "), r = await make(rec[0], rec[1]);
                const it = new Zotero.Item("journalArticle");
                it.libraryID = Zotero.Libraries.userLibraryID;
                it.setField("title", "WV-TEST one name");
                it.setCreators([{ creatorType: "author", lastName: author[0], firstName: author[1] }]);
                await it.saveTx();
                items.push(it);
                assert.include(await wv._wvPeopleItemsByName(r.last, r.first, r, true), it.id, how);
                assert.deepEqual(wv._wvPeopleFindByName(author[0], author[1]).filter((h) => h.rec.id === r.id).map((h) => h.match), ["exact"], how);
                assert.include(wv._wvPeopleNamed(name).map((x) => x.id), r.id, how);
                // The record keeps its name as it was.
                assert.deepEqual([r.last, r.first], rec);
                await wv._wvPeopleRemove(r.id);
            }
        }
    });
});
