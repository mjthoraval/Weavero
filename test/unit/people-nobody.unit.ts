// A look-up when OpenAlex answers 404 for a profile (the master's order, 2026-12-27; the answer read the same day for an iD that is
// nobody's: HTTP 404, "Author orcid:... not found"):
//   - asked by the ORCID iD: nobody there has it. An answer, not a failure;
//   - asked by its own id, which the record holds: it was joined to another or removed. Said, and nothing kept is taken away:
//     its works were asked for all the same, and the empty list that came took the place of the one kept.
// Joined to another, OpenAlex answers for the old id with that one (read 2026-12-28 on the example of its own help page): the
// profile is the other's, HTTP 200, and the works asked by the old id are the other's, `meta.merged_ids` saying so. Such a profile
// is not one it has no more: its publications go on being read.
// The module's own steps, without a Zotero. The people and works are invented.
import { expect } from "chai";
import { wvL10nStub } from "../../src/lib/l10n";
import { wvPpNewRecord, WvPpRecord } from "../../src/lib/people-record";

/* eslint-disable @typescript-eslint/no-explicit-any */
const G: any = globalThis;
const STUBS = ["PathUtils", "IOUtils", "Zotero", "Components", "Services", "ChromeUtils"];
const saved: Record<string, any> = {};
const A = "A5099900001", B = "A5099900002", C = "A5099900003", ORCID = "0000-0000-0007-1010", O = "https://openalex.org/";
let people: any;

describe("modules/people -- a profile OpenAlex does not have (404)", function () {
    this.timeout(30000);
    let p: any, rec: WvPpRecord, cache: any, asked: string[], joined = false;

    before(async () => {
        for (const k of STUBS) saved[k] = G[k];
        G.PathUtils = { join: (...a: string[]) => a.join("/"), parent: (x: string) => x.slice(0, x.lastIndexOf("/")) }; G.Components = {}; G.Services = {}; G.ChromeUtils = { importESModule: () => ({}) };
        G.IOUtils = {};
        G.Zotero = { debug: () => {}, logError: () => {}, Prefs: { get: () => undefined }, DataDirectory: { dir: "/data" }, getMainWindows: () => [] };
        ({ peopleMethods: people } = await import("../../src/modules/people") as any);
        wvL10nStub((id: string) => id);
    });
    beforeEach(() => { joined = false; });
    after(() => { wvL10nStub(null); for (const k of STUBS) { if (saved[k] === undefined) delete G[k]; else G[k] = saved[k]; } });

    const work = (n: number, by: string) => ({ id: O + "W" + n, doi: null, display_name: "An invented work " + n, publication_year: 2020, type: "article", cited_by_count: 0,
        authorships: [{ author: { id: O + by, display_name: "Mette-Jane Thoranel" }, raw_author_name: "M.-J. Thoranel" }], primary_location: null, biblio: {}, awards: [] });
    const profile = (id: string) => ({ id: O + id, display_name: "Mette-Jane Thoranel", works_count: 1, last_known_institutions: [], affiliations: [] });
    const fail = (status: number) => Object.assign(new Error("HTTP " + status), { status });
    /** `gone`: what each profile asked for answers instead of itself. */
    const answer = (url: string, gone: Record<string, number>): any => {
        if (joined && url.includes("/authors/A")) return profile(C);
        if (joined && url.includes("/works?")) return { meta: { count: 3, merged_ids: [{ id: O + A, merge_into_id: O + C }] }, results: [work(1, C), work(3, C), work(6, C)] };
        if (url.includes("/authors/")) { for (const [id, status] of Object.entries(gone)) if (url.includes("/authors/" + id)) throw fail(status); return profile(url.includes(B) ? B : A); }
        // OpenAlex has no work of a profile it has not.
        if (url.includes("/works?")) { const r = [work(1, A), work(2, B)].filter((w) => [A, B].some((x) => url.includes(x) && !gone[x] && w.authorships[0].author.id === O + x)); return { meta: { count: r.length }, results: r }; }
        if (url.includes("/awards?")) return { meta: { count: 0 }, results: [] };
        if (url.includes("pub.orcid.org")) return { person: {}, "activities-summary": {} };
        if (url.includes("archives-ouvertes")) return { response: { numFound: 0, docs: [] } };
        if (url.includes("europepmc")) return { hitCount: 0, resultList: { result: [] } };
        if (url.includes("id2idref")) return { sudoc: null };
        if (url.includes("theses.fr")) return { totalHits: 0, personnes: [] };
        if (url.includes("inspirehep")) return { hits: { total: 0, hits: [] } };
        if (url.includes("data.gouv")) return { data: [], meta: { total: 0 } };
        if (url.includes("sparql") || url.includes("qlever")) return { head: { vars: [] }, results: { bindings: [] } };
        if (url.includes("zbmath")) throw fail(404);
        throw new Error("no answer made for " + url);
    };
    const look = async (lines: any[], gone: Record<string, number>, was: any = null) => {
        class P {}
        Object.defineProperties(P.prototype, people);
        p = new (P as any)();
        rec = wvPpNewRecord("p1", "Thoranel", "Mette-Jane");
        rec.lines = lines;
        cache = was; asked = [];
        Object.assign(p, { _wvPeopleDB: { people: [rec] }, _wvPeopleLoad: async () => {}, _wvPeopleSave: async () => true, _wvPeopleRestStop: () => {}, _wvPeopleRenderAll: () => {}, _wvPpLibIx: { ix: null },
            _wvPeopleGrantsSaid: async (_r: any, g: any) => g, _wvPeopleCacheRead: async () => cache, _wvPeopleCacheWrite: async (_id: string, d: any) => { cache = d; },
            _wvPeopleGet: async (url: string) => { asked.push(url); return answer(url, gone); } });
        G.Zotero.Weavero = { plugin: p };
        return p._wvPeopleRefresh("p1");
    };
    const own = (fact: string, value: string) => ({ fact, value, source: "me", status: "chosen" });
    const errors = (r: any) => r.errors.map((e: any) => [e.source, e.error]);
    const kept = (id: string, n: number, more: object = {}) => ({ id: "W" + n, doi: "", title: "An invented work " + n, year: 2020, venue: "", authors: ["Mette-Jane Thoranel"], nAuthors: 1, type: "journalArticle", cited: 0, aids: id.slice(1), ...more });
    const listed = (ids: string[], works: any[], more: object = {}) => ({ v: 1, date: "2026-12-01T07:00:00.000Z", raw: { openalex: Object.fromEntries(ids.map((x) => [x, profile(x)])) },
        works, worksCount: works.length, worksBy: ids, worksFrom: 0, ...more });
    const ids = () => (cache.works || []).map((w: any) => w.id).sort();

    it("by the ORCID iD: nobody there, no failure; the other sources are asked", async () => {
        const r = await look([own("orcid", ORCID)], { ["orcid:" + ORCID]: 404 });
        expect(asked.some((u) => u.includes("/authors/orcid:")), "fixture: asked by the iD").to.equal(true);
        expect(errors(r)).to.deep.equal([]);
        expect([r.asked.openalex.found, r.candidates], "asked, and nothing found").to.deep.equal([false, null]);
        expect(rec.lines.some((l) => l.fact === "openalex")).to.equal(false);
        expect(asked.some((u) => u.includes("pub.orcid.org")) && asked.some((u) => u.includes("inspirehep")), "the others").to.equal(true);
    });
    it("by the ORCID iD: OpenAlex down is still a failure", async () => {
        const r = await look([own("orcid", ORCID)], { ["orcid:" + ORCID]: 500 });
        expect(errors(r)).to.deep.equal([["OpenAlex", "HTTP 500"]]);
        expect(r.asked.openalex).to.equal(undefined);
    });
    it("by its own id: said, and its works, its profile and its lines stay", async () => {
        const post = { fact: "institution", value: "Fen Institute", source: "openalex", status: "suggested" };
        const r = await look([own("openalex", A), post], { [A]: 404 }, listed([A], [kept(A, 1), kept(A, 3)], { grants: [{ no: "G-1", by: "Fen Fund", works: ["W1"] }] }));
        expect(errors(r)).to.deep.equal([["OpenAlex", "HTTP 404"]]);
        expect(ids()).to.deep.equal(["W1", "W3"]);
        expect([cache.worksCount, cache.worksBy, cache.grants.length], "the list of before").to.deep.equal([2, [A], 1]);
        expect(cache.raw.openalex[A], "the profile").to.deep.equal(profile(A));
        expect(rec.lines.map((l) => l.value)).to.include.members([A, "Fen Institute"]);
        expect(String(cache.worksDate).slice(0, 10), "the day it was read").to.equal("2026-12-01");
        expect(asked.filter((u) => u.includes("/works?") || u.includes("/awards?")), "nothing more is asked by it").to.deep.equal([]);
    });
    it("one of two by its own id: the other's works are read, its own stay", async () => {
        const r = await look([own("openalex", A), own("openalex", B)], { [A]: 404 }, listed([A, B], [kept(A, 1), kept(A, 3), kept(B, 4)]));
        expect(errors(r)).to.deep.equal([["OpenAlex", "HTTP 404"]]);
        expect(ids(), "W4, no more B's, goes; W2 is new").to.deep.equal(["W1", "W2", "W3"]);
        expect([...cache.worksBy].sort()).to.deep.equal([A, B]);
    });
    it("one of two by its own id: how far the grants of both were read stays said", async () => {
        const awards = { date: "2026-12-01", oa: [A, B], orcid: "", read: 200, total: 350, from: 2010 };
        await look([own("openalex", A), own("openalex", B)], { [A]: 404 }, listed([A, B], [kept(A, 1), kept(B, 2)], { awards }));
        expect(cache.awards).to.deep.equal(awards);
    });
    it("one of two, the list kept from 1.3.x, which does not say whose works they are: all stay", async () => {
        const w = (n: number) => { const x: any = kept(A, n); delete x.aids; return x; };
        const was: any = listed([A, B], [w(1), w(3)]);
        delete was.worksBy; delete was.worksFrom;
        await look([own("openalex", A), own("openalex", B)], { [A]: 404 }, was);
        expect(ids()).to.deep.equal(["W1", "W2", "W3"]);
    });
    it("joined to another: the works go on being read by the old id, the other is suggested, and nothing is a failure", async () => {
        joined = true;
        const ids4 = () => rec.lines.filter((l) => l.fact === "openalex").map((l) => [l.value, l.status]);
        let r = await look([own("openalex", A)], {}, listed([A], [kept(A, 1), kept(A, 3)]));
        expect([errors(r), ids()], "W6 is new").to.deep.equal([[], ["W1", "W3", "W6"]]);
        expect(ids4()).to.deep.equal([[A, "chosen"], [C, "suggested"]]);
        r = await look(rec.lines, {}, cache);
        expect([errors(r), r.added, ids(), cache.worksCount], "by both, each work once").to.deep.equal([[], 0, ["W1", "W3", "W6"], 3]);
        expect(ids4(), "suggested once").to.deep.equal([[A, "chosen"], [C, "suggested"]]);
    });
    it("control, a profile it has: a work OpenAlex lists no more goes", async () => {
        const r = await look([own("openalex", B)], {}, listed([B], [kept(B, 4)]));
        expect([errors(r), ids()]).to.deep.equal([[], ["W2"]]);
    });
});
