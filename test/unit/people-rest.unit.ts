// lib/people-rest.ts: a list of publications read from OpenAlex in part, and the rest of it (worksall141).
import { expect } from "chai";
import { WV_PP_WORKS_MAX, WV_PP_YEAR_NONE, wvPpCutOf, wvPpGrantsOver, wvPpHatch, wvPpOldest, wvPpReach, wvPpWalkLeft, wvPpWalkNext, wvPpWalkSplit, wvPpWorksFirst, wvPpWorksRest, wvPpYearRead } from "../../src/lib/people-rest";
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

    it("the hatch stays in its box", () => {
        const d = wvPpHatch(10, 5, 40, 20, 5), at = [...d.matchAll(/[ML]([\d.]+) ([\d.]+)/g)].map((m) => [Number(m[1]), Number(m[2])]);
        expect(at.length).to.be.greaterThan(10);
        for (const [x, y] of at) { expect(x).to.be.within(10, 50); expect(y).to.be.within(5, 25); }
        expect(wvPpHatch(0, 0, 0, 0, 5)).to.equal("");
    });
});
