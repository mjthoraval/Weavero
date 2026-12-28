// lib/people-rest.ts: a list of publications read from OpenAlex in part, and the rest of it (worksall141).
import { expect } from "chai";
import { WV_PP_WORKS_MAX, WV_PP_YEAR_NONE, wvPpCutOf, wvPpGrantsOver, wvPpHatch, wvPpOldest, wvPpReach, wvPpWalkLeft, wvPpWalkNext, wvPpWalkSplit, wvPpWorksFirst, wvPpWorksHad, wvPpWorksMore, wvPpWorksRest, wvPpYearRead } from "../../src/lib/people-rest";
import type { WvPpWork } from "../../src/lib/people-sources";

const work = (id: string, year: number | null, more: object = {}) => ({ id, year, doi: "", title: id, venue: "", authors: [], nAuthors: 0, ...more }) as unknown as WvPpWork;
/** `n` works of `year`, their ids after it. */
const some = (year: number, n: number, at = 0) => Array.from({ length: n }, (_, i) => work("W" + year + "-" + (at + i), year));
const ids = (l: readonly WvPpWork[]) => l.map((w) => w.id);

describe("people-rest: a list read in part", () => {
    it("is said cut, with where: from what the cache says, or for a cache of before from its count and its oldest year", () => {
        const works = [...some(2016, 3), ...some(2015, 2)];
        expect(wvPpCutOf({ works, worksCount: 5 })).to.equal(null);
        expect(wvPpCutOf({ works, worksCount: 14 })).to.deep.equal({ read: 5, total: 14, from: 2015, max: false });
        expect(wvPpCutOf({ works: [...works, ...some(2001, 1)], worksCount: 14, worksFrom: 2015 }), "an older one of before does not hide the gap").to.deep.equal({ read: 6, total: 14, from: 2015, max: false });
        expect(wvPpCutOf({ works, worksCount: 14, worksFrom: 0 }), "read to its end").to.equal(null);
        expect(wvPpCutOf({ works: some(2015, WV_PP_WORKS_MAX), worksCount: 6000, worksFrom: 2015 })).to.deep.include({ max: true });
        for (const none of [null, undefined, {}, { works: [] }, { works: [], worksCount: 5 }]) expect(wvPpCutOf(none)).to.equal(null);
        expect(wvPpOldest([work("a", null), work("b", 2003), work("c", 1999)])).to.equal(1999);
    });

    it("its oldest year is not whole; a paper without a year may be any", () => {
        const cut = { read: 5, total: 14, from: 2015, max: false };
        expect([2016, 2015, 2014, null].map((y) => wvPpYearRead(y, cut))).to.deep.equal([true, false, false, false]);
        expect([2016, null].map((y) => wvPpYearRead(y, null))).to.deep.equal([true, true]);
    });

    it("a look-up's first pages: whole at the end, else cut at their oldest year; what was known of older years stays", () => {
        const got = [...some(2020, 3), ...some(2018, 2)];
        expect(wvPpWorksFirst(got, { total: 5, whole: true })).to.deep.include({ worksCount: 5, worksFrom: 0, start: 0, older: false });
        expect(wvPpWorksFirst(got.concat(got[1]), { total: 40, whole: false })).to.deep.include({ worksCount: 40, worksFrom: 2018, start: 2018, older: false });
        // The list of before, whole, read in 2021: it is whole still, its older works are not read again yet.
        const was = { works: [...some(2020, 2), ...some(2018, 4), ...some(1999, 3)], worksCount: 9, worksFrom: 0 };
        const next = wvPpWorksFirst(got, { total: 40, whole: false, was, same: true, wasYear: 2021 });
        expect(next).to.deep.include({ worksFrom: 0, start: 2018, older: true });
        expect(ids(next.works)).to.deep.equal(["W2020-0", "W2020-1", "W2020-2", "W2018-0", "W2018-1", "W2018-2", "W2018-3", "W1999-0", "W1999-1", "W1999-2"]);
        // Asked by other profiles, or read before the year these stop at: a gap may be between the two.
        expect(wvPpWorksFirst(got, { total: 40, whole: false, was, same: false, wasYear: 2021 }).worksFrom).to.equal(2018);
        expect(wvPpWorksFirst(got, { total: 40, whole: false, was, same: true, wasYear: 2017 }).worksFrom).to.equal(2018);
        // A page did not come: a newer one the pages lack stays too, else it is gone from OpenAlex.
        const more = { ...was, works: [work("W2020-9", 2020), ...was.works] };
        const has = (short: boolean) => ids(wvPpWorksFirst(got, { total: 40, whole: false, short, was: more, same: true, wasYear: 2021 }).works).includes("W2020-9");
        expect([has(true), has(false)]).to.deep.equal([true, false]);
        // Cut before: as far back as it went.
        expect(wvPpWorksFirst(got, { total: 40, whole: false, was: { ...was, worksCount: 40, worksFrom: 1999 }, same: true, wasYear: 2021 })).to.deep.include({ worksFrom: 1999, worksCount: 40 });
    });

    it("the rest, page after page: the count grows, the oldest year goes back, the newest stay; whole at the end", () => {
        const first = { works: [...some(2020, 3), ...some(2018, 2)], worksCount: 12, worksFrom: 2018 };
        // 2018 again from its start: what the first pages held of it is not lost, nor twice.
        const p1 = [...some(2018, 3), ...some(2017, 1)];
        const a = wvPpWorksRest(first, p1, { who: ["A1"], start: 2018, count: 9, ended: false });
        expect(a).to.deep.include({ worksCount: 12, worksFrom: 2017 });
        expect(ids(a.works)).to.deep.equal(["W2020-0", "W2020-1", "W2020-2", "W2018-0", "W2018-1", "W2018-2", "W2017-0"]);
        const b = wvPpWorksRest(a, [...p1, ...some(2017, 1, 1), ...some(1990, 4)], { who: ["A1"], start: 2018, count: 9, ended: true });
        expect(b).to.deep.include({ worksCount: 12, worksFrom: 0 });
        expect(wvPpCutOf(b)).to.equal(null);
    });

    it("read to its end, a work of before that OpenAlex no longer gives is gone; one of the newer years stays", () => {
        const kept = { works: [work("new", 2020), work("gone", 2010), work("stays", 2011)], worksCount: 3, worksFrom: 0 };
        expect(ids(wvPpWorksRest(kept, [work("stays", 2011)], { who: ["A1"], start: 2018, count: 1, ended: false }).works)).to.deep.equal(["new", "stays", "gone"]);
        expect(ids(wvPpWorksRest(kept, [work("stays", 2011)], { who: ["A1"], start: 2018, count: 1, ended: true }).works)).to.deep.equal(["new", "stays"]);
    });

    // The review of 2026-12-23 (j5-people-data.md 3): the profiles changed between two readings.
    describe("by several profiles, not all read as far", () => {
        const of = (who: string, list: WvPpWork[]) => list.map((w) => ({ ...w, id: who + w.id, aids: who.replace(/\D/g, "") }));
        const both = (w: WvPpWork) => ({ ...w, aids: "1 2" });
        const c = { works: [...of("A1", some(2020, 3)), ...of("A2", some(2019, 2)), both(work("AB", 2018))], worksBy: ["A1", "A2"], worksCount: 20, worksFrom: 2018 };

        it("each is as far back as the list, or as its own reading; one the list was never read by, at no year", () => {
            expect(wvPpReach(c, ["A1", "A2", "A3"])).to.deep.equal([2018, 2018, WV_PP_YEAR_NONE]);
            expect(wvPpReach({ ...c, worksBack: { 1: 0, 2: 2018 } }, ["A1", "A2"])).to.deep.equal([0, 2018]);
            expect(wvPpReach({ works: c.works, worksCount: 6 }, ["A1", "A3"]), "a cache that does not say: by all of them").to.deep.equal([0, 0]);
            expect(wvPpReach({ works: c.works, worksCount: 6, raw: { openalex: { A1: {} } } }, ["A1", "A3"]), "by those it has the record of").to.deep.equal([0, WV_PP_YEAR_NONE]);
        });

        it("what to read next: the never read first, whole; then the others from the latest year; nothing when all is read", () => {
            expect(wvPpWalkNext(c, ["A1", "A3", "A2", "A4"], 3)).to.deep.equal({ who: ["A3", "A4"], start: WV_PP_YEAR_NONE });
            expect(wvPpWalkNext(c, ["A3", "A4", "A5", "A6"], 3)!.who).to.deep.equal(["A3", "A4", "A5"]);
            expect(wvPpWalkNext({ ...c, worksBack: { 1: 1990, 2: 2018 } }, ["A1", "A2"], 3)).to.deep.equal({ who: ["A2", "A1"], start: 2018 });
            expect(wvPpWalkNext({ ...c, worksBack: { 1: 0, 2: 2018 } }, ["A1", "A2"], 3)).to.deep.equal({ who: ["A2"], start: 2018 });
            expect(wvPpWalkNext({ ...c, worksBack: { 1: 0, 2: 2018 } }, ["A1"], 3)).to.equal(null);
        });

        it("a reading by one, to its end: the other's works stay, and so does how far they were read", () => {
            // A1 has 9 works up to 2018, one of them kept already (with A2): 8 of the 20 - 6 = 14 not read are A1's.
            const walk = [both(work("AB", 2018)), ...of("A1", some(2001, 8))], left = wvPpWalkLeft(c, ["A1"], 2018, 9);
            expect(left).to.equal(6);
            const half = wvPpWorksRest(c, walk.slice(0, 5), { who: ["A1"], start: 2018, count: 9, ended: false, left });
            expect(half).to.deep.include({ worksFrom: 2018, worksCount: 20, worksBack: { 1: 2001, 2: 2018 } });
            const end = wvPpWorksRest({ ...c, ...half }, walk, { who: ["A1"], start: 2018, count: 9, ended: true, left });
            expect(end).to.deep.include({ worksFrom: 2018, worksCount: 20, worksBack: { 1: 0, 2: 2018 }, worksBy: ["A1", "A2"] });
            expect(end.works.length).to.equal(14);
            expect(wvPpCutOf(end)).to.deep.equal({ read: 14, total: 20, from: 2018, max: false });
        });

        it("read to its end, only its own work is gone from OpenAlex's list, not the other's of the same years", () => {
            const old = { ...c, works: [...c.works, ...of("A1", some(1999, 1)), ...of("A2", some(1998, 1))] };
            expect(ids(wvPpWalkSplit(old, ["A1"], 2018).in)).to.deep.equal(["AB", "A1W1999-0"]);
            const end = ids(wvPpWorksRest(old, [both(work("AB", 2018))], { who: ["A1"], start: 2018, count: 1, ended: true }).works);
            expect([end.includes("A1W1999-0"), end.includes("A2W1998-0")]).to.deep.equal([false, true]);
        });

        it("one never read, from its newest work; stopped at once it is still never read", () => {
            const o = { who: ["A3"], start: WV_PP_YEAR_NONE, count: 4 }, walk = of("A3", some(2021, 4)), left = wvPpWalkLeft(c, o.who, o.start, o.count);
            expect(left, "all that was not read before").to.equal(14);
            const part = wvPpWorksRest(c, walk.slice(0, 2), { ...o, ended: false, left });
            expect(part).to.deep.include({ worksFrom: 2021, worksCount: 24, worksBy: ["A1", "A2", "A3"] });
            expect(wvPpWorksRest(c, walk, { ...o, ended: true, left })).to.deep.include({ worksFrom: 2018, worksCount: 24, worksBack: { 1: 2018, 2: 2018, 3: 0 } });
            expect(wvPpWorksRest(c, [], { ...o, ended: false, left }).worksBy).to.deep.equal(["A1", "A2"]);
        });

        // The review of 2026-12-23 (j6-people-data.md 4): a look-up asks for three profiles; here for A1 alone, of A1 and A2.
        it("a look-up that did not ask for one of them: its works stay, with how far they were read", () => {
            const was = { works: [...of("A1", some(2020, 3)), ...of("A2", some(2021, 2)), ...of("A1", some(2001, 1)), ...of("A2", some(1990, 1))], worksBy: ["A1", "A2", "A9"], worksCount: 7, worksFrom: 0, worksBack: { 1: 0, 2: 0 } };
            const got = of("A1", some(2020, 2)), o = { was, same: true, wasYear: 2026, who: ["A1"], ids: ["A1", "A2"] };
            const whole = wvPpWorksFirst(got, { ...o, total: 2, whole: true });
            expect(whole).to.deep.include({ worksCount: 5, worksFrom: 0, older: true, start: 0, worksBy: ["A1", "A2"], worksBack: { 1: 0, 2: 0 } });
            expect(ids(whole.works), "the asked one's that are gone go").to.deep.equal(["A2W2021-0", "A2W2021-1", "A1W2020-0", "A1W2020-1", "A2W1990-0"]);
            expect(wvPpWorksFirst(got, { ...o, total: 40, whole: false, same: false })).to.deep.include({ worksCount: 43, worksFrom: 2020, start: 2020, worksBack: { 1: 2020, 2: 0 } });
            const cut = { ...was, worksCount: 30, worksFrom: 1990, worksBack: { 1: 0, 2: 1990 } }, half = wvPpWorksFirst(got, { ...o, was: cut, total: 2, whole: true });
            expect(half, "the other was read in part: how many there are is not known").to.deep.include({ worksCount: 0, worksFrom: 1990, worksBack: { 1: 0, 2: 1990 } });
            expect(wvPpWalkNext({ ...cut, ...half }, ["A1", "A2"], 3)).to.deep.equal({ who: ["A2"], start: 1990 });
            // No longer theirs, or never read: as before.
            for (const x of [{ ...o, ids: ["A1"] }, { ...o, was: { ...was, worksBy: ["A1"] } }]) expect(wvPpWorksFirst(got, { ...x, total: 2, whole: true })).to.deep.include({ worksCount: 2, older: false });
        });

        it("one read whole, read again from its newest: whole all along, and what OpenAlex no longer gives goes at the end", () => {
            const was = { works: [...of("A1", some(2020, 3)), ...of("A2", some(2021, 3))], worksBy: ["A1", "A2"], worksCount: 6, worksFrom: 0, worksBack: { 1: 0, 2: 0 } }, o = { who: ["A2"], start: WV_PP_YEAR_NONE, count: 2 };
            const left = wvPpWalkLeft(was, o.who, o.start, o.count), walk = of("A2", some(2021, 2));
            expect(left).to.equal(0);
            const half = wvPpWorksRest(was, walk.slice(0, 1), { ...o, count: 3, ended: false, left });
            expect(half).to.deep.include({ worksFrom: 0, worksCount: 6 });
            const end = wvPpWorksRest(was, walk, { ...o, ended: true, left });
            expect(end).to.deep.include({ worksFrom: 0, worksCount: 5 });
        });

        it("a profile past the kept authors of a work counts as its author, whoever reads the work again", () => {
            const big = (own?: string) => work("big", 2015, { aids: "70 71", ...(own ? { own } : {}) }), old = { works: [big("1 2")], worksBy: ["A1", "A2"], worksCount: 1, worksFrom: 0 };
            expect(ids(wvPpWalkSplit(old, ["A2"], 2018).in)).to.deep.equal(["big"]);
            expect(wvPpWorksRest(old, [big("2")], { who: ["A2"], start: 2018, count: 1, ended: true }).works[0].own).to.equal("2 1");
            expect(wvPpWorksRest(old, [big()], { who: ["A2"], start: 2018, count: 1, ended: true }).works[0].own, "OpenAlex took it off that one").to.equal("1");
        });

        it("how many are left of the others cannot be told: the number is not made up, the list is not whole", () => {
            const left = wvPpWalkLeft({ ...c, worksCount: 7 }, ["A1"], 2018, 9);
            expect(left).to.equal(-1);
            const end = wvPpWorksRest(c, of("A1", some(2001, 9)), { who: ["A1"], start: 2018, count: 9, ended: true, left });
            expect(wvPpCutOf(end)).to.deep.include({ total: 0, from: 2018 });
        });
        it("a look-up cut short of the end keeps the older works of the profile it asked, too", () => {
            const was = { works: [...of("A1", some(2020, 3)), ...of("A2", some(2021, 2)), ...of("A1", some(2001, 1)), ...of("A2", some(1990, 1))], worksBy: ["A1", "A2"], worksCount: 7, worksFrom: 0, worksBack: { 1: 0, 2: 0 } };
            const next = wvPpWorksFirst(of("A1", some(2020, 2)), { total: 40, whole: false, was, same: false, wasYear: 2026, who: ["A1"], ids: ["A1", "A2"] });
            expect(ids(next.works)).to.deep.equal(["A2W2021-0", "A2W2021-1", "A1W2020-0", "A1W2020-1", "A1W2020-2", "A1W2001-0", "A2W1990-0"]);
        });
        it("one profile alone leaves nothing of the others'; without OpenAlex's count, how many are left is not known", () => {
            const one = { works: [...some(2020, 3), ...some(2018, 2)], worksBy: ["A1"], worksCount: 12, worksFrom: 2018 };
            expect(wvPpWalkLeft(one, ["A1"], 2018, 9)).to.equal(0);
            expect(wvPpWalkLeft(c, ["A1"], 2018, 0)).to.equal(-1);
        });
        it("a look-up by one of two who sign a paper past its kept authors: the other signs it still, and nothing is of before", () => {
            const big = (own: string) => work("big", 2015, { aids: "70 71", own }), was = { works: [big("1 2")], worksBy: ["A1", "A2"], worksCount: 1, worksFrom: 0, worksBack: { 1: 0, 2: 0 } };
            const next = wvPpWorksFirst([big("1")], { total: 1, whole: true, was, same: true, wasYear: 2026, who: ["A1"], ids: ["A1", "A2"] });
            expect([next.works.length, next.works[0].own, next.older]).to.deep.equal([1, "1 2", false]);
        });
    });

    it("OpenAlex does not say how many: cut all the same, without a number", () => {
        const got = [...some(2020, 3), ...some(2018, 2)], a = wvPpWorksFirst(got, { total: 0, whole: false });
        expect(a).to.deep.include({ worksCount: 0, worksFrom: 2018, start: 2018 });
        expect(wvPpCutOf(a)).to.deep.equal({ read: 5, total: 0, from: 2018, max: false });
        const b = wvPpWorksRest(a, some(2017, 2), { who: ["A1"], start: 2018, count: 0, ended: false });
        expect(b).to.deep.include({ worksCount: 0, worksFrom: 2017 });
        expect(wvPpCutOf(wvPpWorksRest(b, some(2017, 2), { who: ["A1"], start: 2018, count: 0, ended: true }))).to.equal(null);
    });

    it("the grants counted over every work read, not a page's twice; a list of before that does not say keeps its count", () => {
        const g = (id: string, n: number) => ({ id, n }) as unknown as Parameters<typeof wvPpGrantsOver>[0][number];
        const works = [work("a", 2020, { gr: "G1 G2" }), work("b", 2019, { gr: "G1" }), work("c", 2018, { gr: "" })];
        expect(wvPpGrantsOver([g("G2", 5), g("G1", 1), g("G1", 9), g("G3", 1)], works, ["A1"]).map((x) => [x.id, x.n])).to.deep.equal([["G1", 2], ["G2", 1]]);
        expect(wvPpGrantsOver([g("G2", 5)], [...works, work("d", 2001)], ["A1"]).map((x) => [x.id, x.n])).to.deep.equal([["G2", 5]]);
    });

    it("what a later list has more: by id and by DOI; not one of a year the list of before was not read back to; nothing at the first look-up", () => {
        const was = wvPpWorksHad({ works: [work("a", 2020, { doi: "10.5555/A" }), work("b", 2019), null] });
        const now = { works: [work("a2", 2020, { doi: "10.5555/a" }), work("b", 2019), work("c", 2021), work("d", 1999), work("e", null)] };
        expect(wvPpWorksMore(was, now), "a joined work has another id, the same DOI").to.equal(3);
        const cut = wvPpWorksHad({ works: some(2015, 3), worksCount: 9, worksFrom: 2015 });
        expect(wvPpWorksMore(cut, { works: [...some(2015, 5), ...some(2003, 4), work("n", 2016)] }), "2015 and before were not all read").to.equal(1);
        for (const none of [null, {}, { works: [] }]) expect(wvPpWorksMore(wvPpWorksHad(none), now)).to.equal(0);
        expect(wvPpWorksMore(was, null)).to.equal(0);
    });

    it("the hatch stays in its box", () => {
        const d = wvPpHatch(10, 5, 40, 20, 5), at = [...d.matchAll(/[ML]([\d.]+) ([\d.]+)/g)].map((m) => [Number(m[1]), Number(m[2])]);
        expect(at.length).to.be.greaterThan(10);
        for (const [x, y] of at) { expect(x).to.be.within(10, 50); expect(y).to.be.within(5, 25); }
        expect(wvPpHatch(0, 0, 0, 0, 5)).to.equal("");
    });
    it("a grant named twice: the latest word on it; by two profiles: whose papers name it", () => {
        const named = [{ id: "G1", name: "Drops", n: 1 }, { id: "G1", name: "Drops, old title", n: 9 }] as unknown as Parameters<typeof wvPpGrantsOver>[0];
        const works = [work("a", 2020, { gr: "G1", aids: "1 2" }), work("b", 2019, { gr: "G1", aids: "2" })];
        expect(wvPpGrantsOver(named, works, ["A1", "A2"])).to.deep.equal([{ id: "G1", name: "Drops", n: 2, asked: ["A1 A2", "A2"] }]);
    });
    it("the edges: a page that did not come, a work without a year, all read before the last page, a hole in the list", () => {
        const got = [...some(2020, 3), ...some(2018, 2)];
        expect(wvPpWorksFirst(got, { total: 40, whole: false, short: true, was: { works: [work("W2020-9", 2020), ...got], worksCount: 6, worksFrom: 0 }, same: true, wasYear: 2021 })).to.deep.include({ worksFrom: 2018, worksCount: 40 });
        const two = { works: [work("dated", 2020, { aids: "1" }), work("undated", null, { aids: "2" })], worksBy: ["A1", "A2"] };
        expect(ids(wvPpWalkSplit(two, ["A2"], WV_PP_YEAR_NONE).in)).to.deep.equal(["undated"]);
        const cut = { works: got, worksBy: ["A1"], worksCount: 12, worksFrom: 2018 };
        expect(wvPpWorksRest(cut, [...some(2018, 3), ...some(1990, 6)], { who: ["A1"], start: 2018, count: 9, ended: false })).to.deep.include({ worksFrom: 0, worksCount: 12 });
        expect(wvPpWorksMore(wvPpWorksHad({ works: [work("a", 2020)] }), { works: [null, work("c", 2021)] })).to.equal(1);
    });
    // Review 12271328-2, M1: OpenAlex took works away since; the works of before that are gone fill the count up.
    it("read in part, and OpenAlex has fewer works than before: the count does not make it whole", () => {
        const all = [...some(2020, 600), ...some(2000, 300), ...some(1989, 50)], was = { works: all, worksBy: ["A1"], worksCount: 1000, worksFrom: 1989, worksBack: { 1: 1989 } };
        const o = { total: 940, whole: false, was, same: true, wasYear: 2026 };
        const next = wvPpWorksFirst(some(2020, 600), o);
        expect(next).to.deep.include({ worksFrom: 1989, worksCount: 0, older: true });
        expect(wvPpCutOf(next)).to.deep.equal({ read: 950, total: 0, from: 1989, max: false });
        // Twelve new, ten gone, 995 of 1,000 read before: more in all than before, and as many as are there, yet not whole.
        const most = { ...was, works: [...some(2020, 600), ...some(2000, 345), ...some(1989, 50)] }, more = wvPpWorksFirst([...some(2026, 12), ...some(2020, 600)], { ...o, total: 1002, was: most });
        expect(more).to.deep.include({ worksFrom: 1989, worksCount: 0, older: true });
        expect(more.works.length).to.equal(1007);
        // By one of two profiles, the other read whole.
        const b = [...some(2020, 600), ...some(2000, 300), ...some(1989, 50)].map((w) => ({ ...w, aids: "1" })), theirs = [{ ...work("theirs", 1995), aids: "2" }] as unknown as WvPpWork[];
        const two = { works: [...b, ...theirs], worksBy: ["A1", "A2"], worksCount: 1001, worksFrom: 1989, worksBack: { 1: 1989, 2: 0 } };
        const half = (total: number) => wvPpWorksFirst(b.slice(0, 600), { ...o, total, was: two, who: ["A1"], ids: ["A1", "A2"] });
        expect(half(940)).to.deep.include({ worksFrom: 1989, worksCount: 0 });
        expect(half(1000)).to.deep.include({ worksFrom: 1989, worksCount: 1001 });
    });
    // 1.3.x wrote no `worksBy` and no `worksFrom`: whose list it was is not said, but that it was whole is.
    it("a whole list of 1.3.x, and a Refresh refused on its second page: whole still", () => {
        const got = [work("new", 2026), ...some(2020, 3)], works = [...some(2020, 3), work("gone", 2019), ...some(2010, 2)], was = { works, worksCount: 6 };
        const o = { total: 6, whole: false, short: true, was, same: false, wasYear: 2026, who: ["A1"], ids: ["A1"] };
        const next = wvPpWorksFirst(got, o);
        expect(next).to.deep.include({ worksCount: 7, worksFrom: 0, older: true });
        expect(wvPpCutOf(next)).to.equal(null);
        // Not when it was cut itself, was another profile's, was read before the year these stop at, or when OpenAlex has more by now.
        expect(wvPpWorksFirst(got, { ...o, was: { works, worksCount: 7 } })).to.deep.include({ worksCount: 0, worksFrom: 2020 });
        expect(wvPpWorksFirst(got, { ...o, was: { ...was, worksBy: ["A9"], worksFrom: 0 } })).to.deep.include({ worksCount: 0, worksFrom: 2020 });
        expect(wvPpWorksFirst(got, { ...o, wasYear: 2020 })).to.deep.include({ worksCount: 0, worksFrom: 2020 });
        expect(wvPpWorksFirst(got, { ...o, total: 9 })).to.deep.include({ worksCount: 9, worksFrom: 2020 });
    });
    it("read in part, and the count says no work is missing: whole", () => {
        const got = some(2020, 3), was = { works: [...got, ...some(2018, 2)], worksCount: 5, worksFrom: 2018 };
        expect(wvPpWorksFirst(got, { total: 5, whole: false, was, same: true, wasYear: 2026 })).to.deep.include({ worksFrom: 0, worksCount: 5 });
        expect(wvPpWorksFirst(got, { total: 3, whole: false })).to.deep.include({ worksFrom: 0, worksCount: 3 });
        // The list of before was whole: whole still, whatever is gone.
        expect(wvPpWorksFirst(got, { total: 4, whole: false, was: { ...was, worksFrom: 0 }, same: true, wasYear: 2026 }).worksFrom).to.equal(0);
    });
    it("a work without a year at the end does not make the list whole", () => {
        expect(wvPpOldest([work("a", 1999), work("b", 2003), work("c", null)])).to.equal(1999);
        expect(wvPpCutOf({ works: [...some(2016, 3), ...some(2015, 2), work("undated", null)], worksCount: 14 })).to.deep.include({ from: 2015 });
    });
});
