// The two other lists a look-up reads in part (awardscut141; the master 2026-12-23 12:51): the grants OpenAlex says a person holds,
// 200 a page, and Europe PMC's publications, 1,000 an answer. Invented people and grants; the shapes are the two services'.
import { expect } from "chai";
import { WV_PP_AWARDS_MAX, WV_PP_EPMC_MAX, wvPpAwardsCut, wvPpAwardsJoin, wvPpAwardsNext, wvPpAwardsRead, wvPpAwardsWhole, wvPpEpmcCut, wvPpEpmcFirst, wvPpEpmcMore, wvPpEpmcUpto } from "../../src/lib/people-part";
import { wvPpEpmcListUrl } from "../../src/lib/people-epmc";
import { WV_PP_API } from "../../src/lib/people-sources";

const times = <T>(n: number, f: (i: number) => T): T[] => Array.from({ length: n }, (_x, i) => f(i));
const grants = (count: number, from: number, to: number) => ({ meta: { count }, results: times(to - from, (i) => ({ id: "https://openalex.org/G" + (from + i), start_year: 2026 - Math.floor((from + i) / 20) })) });
const BY = { date: "2026-12-23", oa: ["A1"], orcid: "0000-0002-1825-0097" }, IDS = { openalex: ["A1", "A2"], orcid: [BY.orcid] };
const read = (...as: Array<ReturnType<typeof grants>[] | null>) => wvPpAwardsRead(as.map((p) => (p ? wvPpAwardsJoin(p) : null)), BY)!;

describe("lib/people-part: the grants", () => {
    it("a page is asked for by its number, the first without", () => {
        expect(WV_PP_API.openalexAwards(["A1"], 1)).to.equal(WV_PP_API.openalexAwards(["A1"])).and.not.contain("&page=");
        expect(WV_PP_API.openalexAwards(["A1"], 3).endsWith("&page=3")).to.equal(true);
        expect(WV_PP_API.openalexAwardsByOrcid(BY.orcid, 2).endsWith("&page=2")).to.equal(true);
    });

    it("the newest 200 of 320: cut, back to the year of the last one; 200 of 200 is all", () => {
        const a = read([grants(320, 0, 200)], null);
        expect([a.read, a.total, a.from]).to.deep.equal([200, 320, 2017]);
        expect(wvPpAwardsCut(a, IDS)).to.deep.equal({ read: 200, total: 320, from: 2017, max: false });
        expect(wvPpAwardsCut(read([grants(200, 0, 200)], null), IDS)).to.equal(null);
        expect(wvPpAwardsCut(read([grants(320, 0, 200), grants(320, 200, 320)], null), IDS), "both pages").to.equal(null);
        expect(wvPpAwardsRead([null, null], BY)).to.equal(null);
        for (const x of [null, undefined]) expect(wvPpAwardsCut(x, IDS)).to.equal(null);
    });

    it("of the two questions, the one with more left; an answer without its count says no more than it holds", () => {
        expect(read([grants(210, 0, 200)], [grants(400, 0, 200)]).total).to.equal(400);
        expect(read([grants(210, 0, 200)], [grants(30, 0, 30)]).total).to.equal(210);
        const { results } = grants(0, 0, 3);
        expect(wvPpAwardsCut(wvPpAwardsRead([wvPpAwardsJoin([{ results }])], BY), IDS)).to.equal(null);
    });

    it("a full page without its count is not all of them; a short one is; what is no list is no page", () => {
        const page = (from: number, to: number) => ({ results: grants(0, from, to).results });
        const cut = (...ps: unknown[]) => wvPpAwardsCut(wvPpAwardsRead([wvPpAwardsJoin(ps)], BY), IDS);
        expect(cut(page(0, 200))).to.deep.equal({ read: 200, total: 0, from: 2017, max: false });
        expect(cut(page(0, 200), page(200, 230))).to.equal(null);
        expect(wvPpAwardsJoin([{ message: "odd" }])).to.equal(null);
        // Nothing by their iD: that answer is whole, not one that does not say.
        expect(read([grants(320, 0, 200)], [grants(0, 0, 0)]).total).to.equal(320);
        expect(read([grants(0, 0, 0)], [grants(320, 0, 200)]).total).to.equal(320);
        const open = wvPpAwardsRead([wvPpAwardsJoin([page(0, 200)])], BY)!, all = read([grants(320, 0, 200), grants(320, 200, 320)], null);
        expect(wvPpAwardsCut(wvPpAwardsNext(all, open), IDS), "read to its end before").to.equal(null);
        expect(wvPpAwardsRead([wvPpAwardsJoin([page(0, 200)]), wvPpAwardsJoin([grants(900, 0, 200)])], BY)!.total, "of two, the one that cannot say").to.equal(0);
    });

    it("all their grants on the first page, or not: what a rejected profile's grants are taken back by", () => {
        const some = (n: number, count?: number) => ({ meta: count === undefined ? {} : { count }, results: Array.from({ length: n }, (_x, k) => ({ id: "G" + k })) });
        expect(wvPpAwardsWhole([some(3, 3), null]), "one question, not asked by an iD").to.equal(true);
        expect(wvPpAwardsWhole([some(3, 3), some(0, 0)])).to.equal(true);
        expect(wvPpAwardsWhole([some(3), null]), "no count, not a full page").to.equal(true);
        expect(wvPpAwardsWhole([some(200, 320), null])).to.equal(false);
        expect(wvPpAwardsWhole([some(200), null]), "a full page without its count").to.equal(false);
        expect(wvPpAwardsWhole([some(3, 3), some(200)])).to.equal(false);
        expect(wvPpAwardsWhole([some(3, 3), { error: "no list" }]), "an answer that is no list").to.equal(false);
    });
    it("a list that moved between two pages gives a grant twice: once here, and every page read is all of them", () => {
        const j = wvPpAwardsJoin([grants(320, 0, 200), grants(320, 199, 319)])!;
        expect([j.results.length, j.read]).to.deep.equal([319, 320]);
        expect(wvPpAwardsCut(wvPpAwardsRead([j], BY), IDS)).to.equal(null);
    });

    it("no grant with a year: cut, no year to say", () => {
        const g = { meta: { count: 300 }, results: times(200, (i) => ({ id: "G" + i, start_year: null })) };
        expect(wvPpAwardsCut(wvPpAwardsRead([wvPpAwardsJoin([g])], BY), IDS)!.from).to.equal(0);
    });

    it("the next look-up reads the first page again: what was read further stays read, when the same was asked", () => {
        const first = read([grants(320, 0, 200)], null), all = read([grants(320, 0, 200), grants(320, 200, 320)], null);
        expect(wvPpAwardsCut(wvPpAwardsNext(all, first), IDS), "whole then, whole now").to.equal(null);
        const some = read([grants(700, 0, 200), grants(700, 200, 400)], null), next = wvPpAwardsNext(some, read([grants(701, 0, 200)], null));
        expect([next.read, next.total, next.from]).to.deep.equal([400, 701, 2007]);
        expect(wvPpAwardsNext({ ...all, oa: ["A2"] }, first)).to.equal(first);
        expect(wvPpAwardsNext(null, first)).to.equal(first);
    });

    it("a profile asked by is no longer theirs: nothing is said; as many as Weavero reads: said", () => {
        const a = read([grants(320, 0, 200)], null);
        expect(wvPpAwardsCut(a, { openalex: ["A2"], orcid: [BY.orcid] })).to.equal(null);
        expect(wvPpAwardsCut({ ...a, oa: [] }, { openalex: [], orcid: [] })).to.equal(null);
        expect(wvPpAwardsCut({ ...a, read: WV_PP_AWARDS_MAX, total: 1400 }, IDS)!.max).to.equal(true);
    });
});

// 40 a year from 2026 on, the newest first.
const yearOf = (i: number) => 2026 - Math.floor(i / 40);
const row = (i: number, y = yearOf(i)) => ({ id: String(1000 + i), source: "MED", pmid: String(1000 + i), doi: "10.5555/part." + i, title: "Invented work " + i, authorString: "Ondarra U.", pubYear: String(y) });
const answer = (hitCount: number, from: number, to: number) => ({ hitCount, resultList: { result: times(to - from, (i) => row(from + i)) } });
const WHO = { date: "2026-12-23", by: BY.orcid };

describe("lib/people-part: Europe PMC's publications", () => {
    it("the rest is asked for by year, one more than was reached", () => {
        expect(decodeURIComponent(wvPpEpmcListUrl(BY.orcid, wvPpEpmcUpto(2002)))).to.contain('AUTHORID:"' + BY.orcid + '" AND PUB_YEAR:[1000 TO 2003]');
        expect(wvPpEpmcListUrl(BY.orcid)).not.to.contain("PUB_YEAR");
    });

    it("1,000 of 1,400: cut, back to the last ones' year; the rest makes it whole, each work once", () => {
        const a = wvPpEpmcFirst(answer(1400, 0, 1000), null, WHO)!;
        expect(wvPpEpmcCut(a)).to.deep.equal({ read: 1000, total: 1400, from: 2002, max: false });
        // Of 2003 and before: i from 920.
        const b = wvPpEpmcMore(a, answer(480, 920, 1400))!;
        expect([b.works!.length, new Set(b.works!.map((w) => w.id)).size, b.from]).to.deep.equal([1400, 1400, 0]);
        expect(wvPpEpmcCut(b)).to.equal(null);
        expect(wvPpEpmcMore(a, { odd: true })).to.equal(null);
    });

    it("an old volume put online lately does not hide the years between", () => {
        const j = answer(1400, 0, 1000);
        j.resultList.result[3].pubYear = "1950";
        expect(wvPpEpmcFirst(j, null, WHO)!.from).to.equal(2002);
    });

    it("all in one answer: whole; a list of before that does not say its total: nothing is said", () => {
        expect(wvPpEpmcCut(wvPpEpmcFirst(answer(30, 0, 30), null, WHO))).to.equal(null);
        expect(wvPpEpmcCut({ by: BY.orcid, works: wvPpEpmcFirst(answer(30, 0, 30), null, WHO)!.works })).to.equal(null);
        expect(wvPpEpmcFirst({ odd: true }, null, WHO)).to.equal(null);
    });

    it("the next look-up keeps the older ones read before, by the same iD alone, and an abstract kept stays", () => {
        const a = wvPpEpmcFirst(answer(1400, 0, 1000), null, WHO)!, whole = wvPpEpmcMore(a, answer(480, 920, 1400))!;
        whole.works![5] = { ...whole.works![5], abs: "Kept.", absDate: "2026-12-01" };
        const again = wvPpEpmcFirst(answer(1401, 0, 1000), whole, WHO)!;
        expect([again.works.length, again.from, again.works[5].abs]).to.deep.equal([1400, 0, "Kept."]);
        expect(wvPpEpmcFirst(answer(1401, 0, 1000), whole, { ...WHO, by: "0000-0001-0000-0000" })!.works).to.have.length(1000);
        const part = wvPpEpmcMore(a, answer(4000, 920, 1300))!;
        expect(wvPpEpmcFirst(answer(4000, 0, 1000), { ...part, total: 4000 }, WHO)!.from, "as far as before").to.equal(part.from);
    });

    it("as many as Weavero reads: said, and no more is asked for", () => {
        const a = wvPpEpmcFirst(answer(9000, 0, 1000), null, WHO)!;
        expect(wvPpEpmcCut({ ...a, works: times(WV_PP_EPMC_MAX, (i) => ({ ...a.works[0], id: String(i) })) })!.max).to.equal(true);
    });
    it("a work Europe PMC no longer has goes; a whole list is never said cut; how far back the rest went", () => {
        const all = wvPpEpmcFirst(answer(30, 0, 30), null, WHO)!, less = wvPpEpmcFirst(answer(29, 0, 29), all, WHO)!;
        expect([less.works.length, less.total, less.from]).to.deep.equal([29, 29, 0]);
        expect([wvPpEpmcCut(null), wvPpEpmcCut({ ...all, works: all.works.slice(1) })]).to.deep.equal([null, null]);
        const a = wvPpEpmcFirst(answer(1400, 0, 1000), null, WHO)!;
        expect(wvPpEpmcMore(a, answer(4000, 920, 1300))!.from).to.equal(1994);
        const j = answer(1400, 0, 1000);
        j.resultList.result.splice(3, 1);
        const next = wvPpEpmcFirst(j, wvPpEpmcMore(a, answer(480, 920, 1400)), WHO)!;
        expect([next.works.length, next.works.some((w) => w.id === "1003")]).to.deep.equal([1399, false]);
    });
    it("the numbers kept: of an answer without its count, of a list read whole before, of two whole ones", () => {
        expect(wvPpAwardsJoin([{ results: grants(0, 0, 3).results }])!.meta.count).to.equal(3);
        const next = wvPpAwardsNext(read([grants(320, 0, 200), grants(320, 200, 320)], null), read([grants(320, 0, 200)], null));
        expect([next.read, next.total]).to.deep.equal([320, 320]);
        expect(read([grants(30, 0, 30)], [grants(50, 0, 50)]).total).to.equal(50);
    });
});
