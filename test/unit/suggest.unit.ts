// Node-tier unit tests for src/lib/suggest.ts: the papers a set of yours leads to that are in none of your libraries (the
// in-Zotero guard is test/suggested.spec.js). Invented works only.
import { expect } from "chai";
import {
    WV_SG_ALONE, WV_SG_CLASSIC_LEAST, WV_SG_CLASSIC_YEARS, WV_SG_NEW_YEARS, wvSgCounts, wvSgHide, wvSgHideDoc, wvSgHideRead, wvSgIn, wvSgIsOut, wvSgOut, wvSgKeptDoc, wvSgKeptRead, wvSgKeysOf, wvSgLeftSteps, wvSgAskRelated,
    WV_SG_REASONS, wvSgAsked, wvSgReasonCounts, wvSgReasons, wvSgDirsSteps, wvSgMapAt, wvSgPlan, wvSgRadius, wvSgRelated, wvSgRowsSteps, wvSgScore, wvSgUnhide, wvSgWantSteps, wvSgFit, wvSgLinks, wvSgSamples,
} from "../../src/lib/suggest";
import type { WvSgRow } from "../../src/lib/suggest";
import { wvSlSortSteps, wvSlWorkKeys } from "../../src/lib/set-lists";
import type { WvSlCited } from "../../src/lib/set-lists";
import type { WvCbSteps } from "../../src/lib/ref-citedby";
import { wvCfNone, wvCfTest } from "../../src/lib/conn-filter";
import { wvScopeNext } from "../../src/lib/scope-chip";
import type { WvScopeState } from "../../src/lib/scope-chip";
import { WV_PP_API } from "../../src/lib/people-sources";

const all = <T>(g: WvCbSteps<T>): T => { let r = g.next(); while (!r.done) r = g.next(); return r.value; };
const NAMES = ["Adlerby", "Brisketh", "Corvane", "Dunmorel", "Eskerby", "Farrowin"];
const TITLES = ["Rim growth of a droplet hitting a frozen pond", "Splash thresholds on roughened copper plates", "Entrapped air rings beneath viscous droplets", "Spreading laws of shear thinning paint drops", "Crown formation in shallow layers of oil", "High speed imaging of the first contact time"];
const work = (n: number, year = 2000 + n, doi = "10.5555/wv-" + n) => ({ id: "W" + (100 + n), doi, title: TITLES[n], year: String(year), authors: ["Jorunn " + NAMES[n]], pub: "Annals of Tests" });
/** A work in no library, as the reference lists of papers `by` print it. */
const cited = (n: number, by: number[], doi = "10.5555/wv-" + n, year = 2000 + n): WvSlCited => {
    const k = wvSlWorkKeys({ ...work(n, year, doi) });
    return { key: doi ? "d:" + doi : "t:" + k[0] + "|" + k[1] + "|" + k[2], ids: [], by, inSet: false, att: 7, entry: n, doi, first: k[0], year, head: k[2] };
};
const names = (l: WvSlCited[]): Map<string, WvSlCited> => new Map(l.flatMap((r) => [[r.key, r], ["t:" + r.first + "|" + r.year + "|" + r.head, r]] as Array<[string, WvSlCited]>));
const rows = (refs: WvSlCited[], citing: Array<{ work: ReturnType<typeof work>; by: number[] }> = [], near: typeof citing = []): WvSgRow[] => all(wvSgRowsSteps(refs, names(refs), citing, near));

describe("lib/suggest — what a set of papers leads to", () => {
    it("the three ways are one row per work: by its DOI, by its OpenAlex id, by its author, year and title", () => {
        const got = rows([cited(0, [0, 1, 2]), cited(1, [0, 1], "")], [{ work: work(0), by: [3] }, { work: work(2), by: [1] }], [{ work: work(1), by: [1, 4] }, { work: work(2), by: [0] }]);
        expect(got).to.have.length(3);
        const by = (n: number) => got.find((r) => r.work && r.work.id === "W" + (100 + n))!;
        expect([by(0).cited, by(0).citing, by(0).near, by(0).lead]).to.deep.equal([[0, 1, 2], [3], [], [0, 1, 2, 3]]);
        expect([by(1).cited, by(1).citing, by(1).near, by(1).lead]).to.deep.equal([[0, 1], [], [1, 4], [0, 1, 4]]);
        expect([by(2).cited, by(2).citing, by(2).near, by(2).lead]).to.deep.equal([[], [1], [0], [0, 1]]);
        expect(by(1).doi, "the DOI OpenAlex knows").to.equal("10.5555/wv-1");
    });
    it("a year far ahead is not known, as in the filter: such a work is not new", () => {
        const now = new Date().getFullYear(), got = rows([cited(0, [0], undefined, 2999), cited(1, [0], undefined, now + 1)], [{ work: work(2, 2999), by: [1] }]);
        expect(got.map((r) => r.year).sort((a, b) => a - b)).to.deep.equal([0, 0, now + 1]);
        expect(got.filter((r) => wvSgIn("new", r, now))).to.have.length(1);
    });
    it("a work of your libraries is none of them", () => {
        expect(rows([{ ...cited(0, [0, 1]), ids: [12] }, cited(1, [0])]).map((r) => r.ref!.entry)).to.deep.equal([1]);
    });
    it("for one paper with those linked to it: what it cites or is cited by is left out and counted, what is only similar to it stays", () => {
        const refs = [cited(0, [0, 1, 2]), cited(1, [1, 2]), cited(2, [0])], less = { of: 0, n: 0 };
        const got = all(wvSgRowsSteps(refs, names(refs), [{ work: work(3), by: [0, 2] }, { work: work(4), by: [1] }], [{ work: work(5), by: [0] }], 3, less));
        expect(got.map((r) => (r.work ? r.work.id : r.key)).sort()).to.deep.equal(["W104", "W105", "d:10.5555/wv-1"]);
        expect(less.n, "0 and 2, which it cites; 3, which cites it").to.equal(3);
        expect(got.map((r) => r.rank)).to.deep.equal([0, 1, 2]);
    });
    it("a second way in counts more than one more paper by the same way", () => {
        for (const n of [1, 2, 4, 9]) {
            expect(wvSgScore(n, 1, 0), "citing, beside " + n).to.be.above(wvSgScore(n + 1, 0, 0));
            expect(wvSgScore(n, 0, 1), "similar, beside " + n).to.be.above(wvSgScore(n + 1, 0, 0));
        }
        expect(wvSgScore(3, 0, 0)).to.be.above(wvSgScore(2, 0, 0));
        expect(wvSgScore(1, 0, 0), "a citation says more than a likeness").to.be.above(wvSgScore(0, 0, 1));
    });
    it("in one order, whatever order they come in; each has its place in it", () => {
        const refs = [cited(0, [0]), cited(1, [0, 1, 2]), cited(2, [0, 1]), cited(3, [3, 4]), cited(4, [2])], near = [{ work: work(5), by: [0] }];
        const a = rows(refs, [], near), b = rows(refs.slice().reverse(), [], near);
        expect(a.map((r) => r.key)).to.deep.equal(b.map((r) => r.key));
        expect(a.map((r) => r.rank)).to.deep.equal([0, 1, 2, 3, 4, 5]);
        expect(a.map((r) => (r.ref ? r.ref.entry : 5)), "three papers, two (the newer first), one, then the likeness").to.deep.equal([1, 3, 2, 4, 0, 5]);
    });
    it("in a large set, a work only one paper leads to is left out, unless OpenAlex finds it similar", () => {
        const refs = [cited(0, [0, 1]), cited(1, [2])], citing = [{ work: work(2), by: [3] }], near = [{ work: work(3), by: [4] }];
        const of = (papers: number) => all(wvSgRowsSteps(refs, names(refs), citing, near, papers));
        expect(of(WV_SG_ALONE - 1)).to.have.length(4);
        const l = of(WV_SG_ALONE);
        expect(l.map((r) => (r.work ? r.work.id : r.key))).to.deep.equal(["d:10.5555/wv-0", "W103"]);
        expect(l.map((r) => r.rank)).to.deep.equal([0, 1]);
    });
    it("sorts as Array.sort does, in steps", () => {
        let seed = 3;
        const l = Array.from({ length: 2000 }, (_x, i) => ({ v: (seed = seed * 16807 % 2147483647) % 50, i })), want = l.slice().sort((a, b) => a.v - b.v || a.i - b.i);
        expect(all(wvSlSortSteps(l, (a, b) => a.v - b.v || a.i - b.i))).to.deep.equal(want);
        expect(all(wvSlSortSteps([], () => 0))).to.deep.equal([]);
    });
    it("the four views, their limits in one place", () => {
        expect([WV_SG_NEW_YEARS, WV_SG_CLASSIC_YEARS, WV_SG_CLASSIC_LEAST]).to.deep.equal([2, 15, 2]);
        const r = (year: number, a: number[], c: number[] = []): WvSgRow => ({ key: "x", work: null, ref: null, doi: "", year, cited: a, citing: [], near: c, lead: Array.from(new Set([...a, ...c])), score: 1, rank: 0 });
        expect([2024, 2025, 2026, 2027].map((y) => wvSgIn("new", r(y, [1]), 2026))).to.deep.equal([false, true, true, true]);
        expect([wvSgIn("classics", r(2011, [1, 2]), 2026), wvSgIn("classics", r(2012, [1, 2]), 2026), wvSgIn("classics", r(1990, [1]), 2026), wvSgIn("classics", r(0, [1, 2]), 2026)]).to.deep.equal([true, false, false, false]);
        expect([wvSgIn("beaten", r(2000, [], [1]), 2026), wvSgIn("beaten", r(2000, [1], [1]), 2026), wvSgIn("beaten", r(2000, [1]), 2026)]).to.deep.equal([true, false, false]);
        expect(wvSgCounts([r(2026, [1]), r(1990, [1, 2]), r(2000, [], [3])], 2026)).to.deep.equal({ best: 3, new: 1, classics: 1, beaten: 1 });
    });
    // MJT 2026-12-27: "There are different reasons to be in this graph".
    it("why each is suggested, and how many for each reason; one with two reasons counts for both", () => {
        const r = (key: string, cited: number[], citing: number[], near: number[]): WvSgRow => ({ key, work: null, ref: null, doi: "", year: 2020, cited, citing, near, lead: [], score: 1, rank: 0 });
        const l = [r("a", [0, 1], [], []), r("b", [], [2], []), r("c", [], [], [3]), r("d", [0], [], [1]), r("e", [1], [2], [3]), r("f", [], [], [])];
        expect(l.map(wvSgReasons)).to.deep.equal([["references"], ["citing"], ["similar"], ["references", "similar"], ["references", "citing", "similar"], []]);
        expect(wvSgReasonCounts(l)).to.deep.equal({ references: 3, citing: 2, similar: 3 });
        expect(wvSgReasonCounts([])).to.deep.equal({ references: 0, citing: 0, similar: 0 });
        expect([...WV_SG_REASONS]).to.deep.equal(["references", "citing", "similar"]);
        // As in the Connections window: one chosen reason that holds is enough, one hidden reason is too much.
        const pass = (st: WvScopeState): string => { const t = wvCfTest({ ...wvCfNone(), kinds: st }); return l.filter((x) => t({ paper: x.key, kinds: wvSgReasons(x), hay: "", year: 0, cites: undefined, of: {} })).map((x) => x.key).join(""); };
        const one = wvScopeNext({ inc: [], exc: [] }, "citing", false), two = wvScopeNext(one, "similar", false);
        expect([pass({ inc: [], exc: [] }), pass(one), pass(two), pass(wvScopeNext(two, "citing", false))]).to.deep.equal(["abcdef", "be", "bcde", "cde"]);
        expect([pass(wvScopeNext({ inc: [], exc: [] }, "similar", true)), pass(wvScopeNext(one, "similar", true))]).to.deep.equal(["abf", "b"]);
    });
    it("asked and none found is another state than not asked", () => {
        const c = (near: number, cites: number, similar = false) => ({ near, cites: { size: cites }, rows: rows([cited(0, [0, 1])], [], similar ? [{ work: work(1), by: [0] }] : []) }), left = (near: number, citing: number) => ({ near: Array(near).fill(0), citing: Array(citing).fill(0) });
        const got = (...x: Parameters<typeof wvSgAsked>) => { const a = wvSgAsked(...x); return [a.references, a.citing, a.similar].join(" "); };
        expect(got(c(0, 0), left(4, 4))).to.equal("yes no no");
        expect(got(c(0, 0), left(0, 0)), "no DOI, or OpenAlex is off").to.equal("yes never never");
        expect(got(c(4, 0), left(0, 4)), "nothing is similar: 0").to.equal("yes no yes");
        expect(got(c(4, 2), left(0, 2)), "asked for some of them").to.equal("yes yes yes");
        expect(got(c(4, 0), left(2, 0)), "the papers answered, the works not").to.equal("yes never no");
        expect(got(c(4, 0, true), left(2, 0))).to.equal("yes never yes");
        expect(got(null, left(0, 0))).to.equal("yes never never");
        // While it is asked (2026-12-30): the answers of some papers are in, no row is made of them yet. A 0 there was not true.
        expect(got(c(0, 0), left(4, 4), "citing"), "no answer yet").to.equal("yes now no");
        expect(got(c(0, 2), left(4, 2), "citing"), "some answers").to.equal("yes now no");
        expect(got(c(0, 4), left(4, 0), "citing"), "all of them, being added").to.equal("yes now no");
        expect(got(c(4, 0), left(0, 4), "near"), "the same for the similar ones").to.equal("yes no now");
        expect(got(c(4, 0, true), left(2, 0), "near"), "rows of an earlier press: their number stays").to.equal("yes never yes");
        expect(got(c(4, 2), left(0, 2), "citing"), "the other way was asked before: 0 is true").to.equal("yes now yes");
    });
    it("sorts whatever the number of pieces", () => {
        for (const n of [1, 256, 257, 600, 1300]) {
            const l = Array.from({ length: n }, (_x, i) => (i * 7919) % n), want = l.slice().sort((a, b) => a - b);
            expect(all(wvSlSortSteps(l, (a, b) => a - b)), String(n)).to.deep.equal(want);
        }
    });
    it("two DOIs are two works, though author, year and title agree; one DOI under two OpenAlex ids is one", () => {
        expect(rows([cited(0, [0, 1], "10.5555/other")], [], [{ work: work(0), by: [2] }])).to.have.length(2);
        const got = rows([], [{ work: work(2), by: [1] }], [{ work: { ...work(2), id: "W900" }, by: [0] }]);
        expect(got.map((r) => r.lead)).to.deep.equal([[0, 1]]);
    });
    it("the year OpenAlex gives, as a number; equals always in the same order", () => {
        const year = (y: string) => rows([], [{ work: { ...work(2), year: y }, by: [1] }])[0].year;
        expect([year("2002"), year("")]).to.deep.equal([2002, 0]);
        expect(rows([cited(0, [0, 1], "10.5555/wv-0", 0)], [], [{ work: work(0, 2025), by: [2] }])[0].year, "printed without one").to.equal(2025);
        const a = cited(0, [0], "10.5555/wv-0", 2010), b = cited(1, [1], "10.5555/wv-1", 2010);
        for (const l of [[a, b], [b, a]]) expect(rows(l).map((r) => r.key)).to.deep.equal([a.key, b.key]);
    });
});

describe("lib/suggest — Not Interested", () => {
    it("known again by any of its names, whichever way it comes next time", () => {
        const both = rows([cited(0, [0, 1])], [{ work: work(0), by: [2] }])[0], ref = rows([cited(0, [0, 1])])[0], co = rows([], [{ work: work(0, 2000, ""), by: [2] }])[0];
        const put = wvSgHide({}, "u", { keys: wvSgKeysOf(both), text: "x", url: "", at: 1 });
        for (const r of [both, ref, co]) expect(wvSgKeysOf(r).some((k) => put.u[0].keys.includes(k)), r.key).to.equal(true);
        expect(wvSgKeysOf(rows([cited(1, [0])])[0]).some((k) => put.u[0].keys.includes(k)), "another work").to.equal(false);
        // The quick test asked of every row says the same; one set aside by its title alone too.
        for (const keys of [put.u[0].keys, put.u[0].keys.filter((k) => k.startsWith("t:")), []]) {
            const out = wvSgOut([{ keys, text: "", url: "", at: 1 }]);
            for (const r of [both, ref, co, rows([cited(1, [0])])[0]]) expect(wvSgIsOut(out, r), r.key + " in " + keys.length).to.equal(wvSgKeysOf(r).some((k) => keys.includes(k)));
        }
    });
    it("another work with a DOI of its own is not set aside with it, though first author, year and title start agree", () => {
        const a = rows([cited(0, [0, 1])])[0], b = rows([cited(0, [0, 1], "10.5555/part-2")])[0], bare = rows([cited(0, [0, 1], "")])[0];
        const out = wvSgOut([{ keys: wvSgKeysOf(a), text: "", url: "", at: 1 }]);
        expect([wvSgIsOut(out, a), wvSgIsOut(out, b), wvSgIsOut(out, bare)]).to.deep.equal([true, false, true]);
        // "Part 2" printed without its DOI, which OpenAlex gives: the row goes by its title key, the same as "Part 1"'s.
        const two = rows([cited(0, [0, 1], "")], [{ work: { ...work(0), id: "W900", doi: "10.5555/part-2" }, by: [2] }])[0];
        expect([two.key.slice(0, 2), two.doi]).to.deep.equal(["t:", "10.5555/part-2"]);
        expect(wvSgIsOut(out, two), "Part 1 set aside, Part 2 stays").to.equal(false);
        expect(wvSgIsOut(wvSgOut([{ keys: wvSgKeysOf(two), text: "", url: "", at: 1 }]), two), "Part 2 itself").to.equal(true);
        // By its journal, volume and page: no year needed to know it again, but one DOI.
        const v = (doi: string): WvSgRow => ({ ...two, key: "v:annals|12|34", doi, work: null, ref: null }), outV = wvSgOut([{ keys: ["v:annals|12|34", "d:10.5555/part-1"], text: "", url: "", at: 1 }]);
        expect([wvSgIsOut(outV, v("")), wvSgIsOut(outV, v("10.5555/part-1")), wvSgIsOut(outV, v("10.5555/part-2"))]).to.deep.equal([true, true, false]);
        // Both set aside: both stay so, and Undo of one leaves the other.
        const s = wvSgHide(wvSgHide({}, "u", { keys: wvSgKeysOf(a), text: "A", url: "", at: 1 }), "u", { keys: wvSgKeysOf(b), text: "B", url: "", at: 2 });
        expect(s.u.map((x) => x.text)).to.deep.equal(["B", "A"]);
        expect(wvSgUnhide(s, "u", s.u[0].keys).u.map((x) => x.text)).to.deep.equal(["A"]);
    });
    it("kept for each library, once, the last one first; Undo takes that one out", () => {
        const a = { keys: ["d:10.5555/a", "w:W1"], text: "A", url: "https://doi.org/10.5555/a", at: 1 }, b = { keys: ["d:10.5555/b"], text: "B", url: "", at: 2 };
        let s = wvSgHide(wvSgHide(wvSgHide({}, "u", a), "u", b), "g12", a);
        s = wvSgHide(s, "u", { ...a, keys: ["w:W1"], at: 3 });
        expect(s.u.map((x) => x.text)).to.deep.equal(["A", "B"]);
        expect(wvSgHideRead(JSON.parse(JSON.stringify(wvSgHideDoc(s))))).to.deep.equal(s);
        s = wvSgUnhide(s, "u", ["w:W1"]);
        expect([s.u.map((x) => x.text), s.g12.map((x) => x.text)]).to.deep.equal([["B"], ["A"]]);
        expect(wvSgUnhide(s, "u", b.keys)).to.not.have.property("u");
    });
    it("a file that is none gives none; a bad line is left out", () => {
        for (const bad of [null, 3, {}, { libs: [] }, { libs: { u: "x" } }]) expect(wvSgHideRead(bad)).to.deep.equal({});
        expect(wvSgHideRead({ libs: { u: [{ keys: [] }, { keys: ["w:W1"], text: "A", url: "", at: 1 }, null, { keys: [3] }] } }).u).to.have.length(1);
    });
    it("one name is enough: its DOI, its OpenAlex id, or its author, year and title", () => {
        const out = (keys: string[]) => wvSgOut([{ keys, text: "", url: "", at: 1 }]);
        const r = rows([cited(1, [0, 1], "")], [], [{ work: work(1), by: [2] }])[0];
        for (const k of ["d:10.5555/wv-1", "w:W101"]) expect(wvSgIsOut(out([k]), r), k).to.equal(true);
        expect(wvSgIsOut(out(["d:10.5555/wv-2", "w:W102"]), r), "another work").to.equal(false);
        const ref = rows([cited(0, [0, 1])])[0], co = rows([], [{ work: work(0, 2000, ""), by: [2] }])[0];
        expect(wvSgIsOut(out(wvSgKeysOf(ref)), co), "by its title").to.equal(true);
    });
});

describe("lib/suggest — asking OpenAlex for the similar papers of a set", () => {
    it("one request for each 100 papers, with their DOIs and nothing else", () => {
        const url = WV_PP_API.openalexRelated(["10.5555/a(1)", "10.5555/b"]);
        expect(url).to.match(/^https:\/\/api\.openalex\.org\/works\?filter=doi:/);
        expect(decodeURIComponent(url)).to.include("filter=doi:10.5555/a(1)|10.5555/b&per_page=100&select=id,doi,related_works,locations");
        expect(url).to.not.match(/mailto|api_key/);
    });
    it("what it answers, by DOI; one it does not have is asked no more either", () => {
        const got = wvSgRelated({ results: [{ id: "https://openalex.org/W1", doi: "https://doi.org/10.5555/A", related_works: ["https://openalex.org/W5", "https://openalex.org/W1"] }, null] }, ["10.5555/a", "10.5555/b"]);
        expect(got && Array.from(got)).to.deep.equal([["10.5555/a", ["W5"]], ["10.5555/b", []]]);
        expect(wvSgRelated({ error: "x" }, ["10.5555/a"])).to.equal(null);
    });
    it("a preprint that has been published: the answer comes under the journal's DOI, the preprint among its places", () => {
        const w = (n: number, doi: string, places: string[], near: number) => ({ id: "https://openalex.org/W" + n, doi: "https://doi.org/" + doi, related_works: ["https://openalex.org/W" + near], locations: places.map((landing_page_url) => ({ landing_page_url })) });
        const ax = "10.48550/arxiv.2101.00001", bio = "10.1101/2021.01.01.000001";
        const read = (l: object[], dois: string[]) => Array.from(wvSgRelated({ results: l }, dois) || []);
        expect(read([w(1, "10.5555/journal-a", ["https://doi.org/10.5555/journal-a", "http://arxiv.org/abs/2101.00001v2"], 8), w(2, "10.5555/journal-b", ["https://doi.org/" + bio], 9)], [ax, bio]))
            .to.deep.equal([[ax, ["W8"]], [bio, ["W9"]]]);
        // The paper's own record wins, wherever it stands; two others that both name it: nothing sure.
        const own = w(1, ax, [], 8), other = w(2, "10.5555/journal-b", ["https://arxiv.org/abs/2101.00001"], 9), third = w(3, "10.5555/journal-c", ["https://arxiv.org/pdf/2101.00001"], 7);
        for (const l of [[own, other], [other, own], [other, third, own]]) expect(read(l, [ax])).to.deep.equal([[ax, ["W8"]]]);
        expect(read([other, third], [ax])).to.deep.equal([[ax, []]]);
        expect(read([{ ...other, locations: null }], [ax])).to.deep.equal([[ax, []]]);
    });
    it("asked as OpenAlex takes it: a DOI with a comma quoted, no address over 8,190 bytes, two records of one DOI; every paper answered", async () => {
        const long = (i: number): string => `10.5555/(sici)1097-0363(19990115)${"<a%b>".repeat(8)}3.0.co;2-${i}`, dois = [...Array.from({ length: 150 }, (_x, i) => (i % 10 ? "10.5555/p" + i : `10.5555/p,${i}`)), ...Array.from({ length: 90 }, (_x, i) => long(i))];
        expect(WV_PP_API.openalexRelated(dois.slice(150)).length).to.be.above(8190);
        const urls: string[] = [], near: Map<string, string[]> = new Map();
        // OpenAlex, invented: what it refuses, and pages of 100 of the works that have these DOIs, the first of them twice.
        const ask = async (url: string): Promise<unknown> => {
            urls.push(url);
            const all = decodeURIComponent(/filter=doi:([^&]*)/.exec(url)![1].replace(/%22([^|]*?)%22/g, (_x, d: string) => d.replace(/%2C/g, "%01"))).split("|"), page = Number((/&page=(\d+)/.exec(url) || ["", "1"])[1]);
            if (url.length > 8190 || all.some((d) => d.includes(",")) || all.length > 100) throw new Error("400");
            const works = [all[0], ...all].map((d) => ({ doi: "https://doi.org/" + d.replace(/\u0001/g, ","), related_works: ["https://openalex.org/W5"] }));
            return { meta: { count: works.length }, results: works.slice(100 * (page - 1), 100 * page) };
        };
        await wvSgAskRelated(ask, dois, () => true, (m) => { for (const [d, ids] of m) near.set(d, ids); });
        expect(near.size).to.equal(240);
        expect(Array.from(near.values()).every((ids) => ids.join() === "W5")).to.equal(true);
        expect(urls.filter((u) => u.includes("&page=2")).length).to.be.at.least(1);
        // Stopped: nothing more is asked. No list: said.
        urls.length = 0;
        await wvSgAskRelated(ask, dois, () => !urls.length, () => {});
        expect(urls).to.have.length(1);
        let said = "";
        await wvSgAskRelated(async () => ({ error: "x" }), ["10.5555/a"], () => true, () => {}).catch((e: Error) => { said = e.message; });
        expect(said).to.equal("not a list");
    });
    it("a DOI with a comma is quoted, or the whole request is refused", () => {
        expect(WV_PP_API.openalexRelated(["10.5555/a,b", "10.5555/c"])).to.contain("filter=doi:%2210.5555/a%2Cb%22|10.5555/c&");
    });
    it("an answer that was cut off says nothing of a paper it lacks", () => {
        const got = wvSgRelated({ meta: { count: 3 }, results: [{ doi: "https://doi.org/10.5555/a", related_works: [] }, { doi: "https://doi.org/10.5555/b", related_works: ["https://openalex.org/W5"] }] }, ["10.5555/a", "10.5555/b", "10.5555/c"]);
        expect(Array.from(got!)).to.deep.equal([["10.5555/a", []], ["10.5555/b", ["W5"]]]);
    });
    it("how many requests, before the click: a page a hundred papers, then a page a hundred works, ten at most", () => {
        expect(wvSgPlan(0)).to.equal(0);
        expect(wvSgPlan(1)).to.equal(2);
        expect(wvSgPlan(42)).to.equal(1 + 5);
        expect(wvSgPlan(500)).to.equal(5 + 10);
    });
    it("the works most papers are close to are asked first, those known already not again", () => {
        const near = new Map([["a", ["W1", "W2", "W3"]], ["b", ["W2", "W3"]], ["c", ["W3", "W4"]]]);
        // The limit is on all of them, not on each click: asked again, nothing more is wanted.
        expect(all(wvSgWantSteps(near, new Set(["W2"]), 3))).to.deep.equal(["W3", "W1"]);
        expect(all(wvSgWantSteps(near, new Set(["W1", "W2", "W3"]), 3))).to.deep.equal([]);
    });
    it("what is left to ask: papers not asked, and those whose similar works never came", () => {
        const kept = (papers: Array<[string, string[]]>, works: number[] = [], gone: string[] = []) => ({ papers: new Map(papers.map(([d, ids]) => [d, { at: 1, ids }] as [string, { at: number; ids: string[] }])), works: new Map(works.map((n) => ["W" + (100 + n), work(n)] as [string, ReturnType<typeof work>])), gone: new Set(gone) });
        const dois = ["10.5555/a", "", "10.5555/b", "10.5555/c"];
        expect(all(wvSgLeftSteps(dois, kept([])))).to.deep.equal({ papers: [0, 2, 3], requests: wvSgPlan(3) });
        // All asked and all there, or known not to be there: nothing is left.
        const all_: Array<[string, string[]]> = [["10.5555/a", ["W101", "W102"]], ["10.5555/b", ["W102", "W9"]], ["10.5555/c", []]];
        expect(all(wvSgLeftSteps(dois, kept(all_, [1, 2], ["W9"])))).to.deep.equal({ papers: [], requests: 0 });
        // Stopped, or refused, between the two: the papers are known, what is similar to them is not.
        expect(all(wvSgLeftSteps(dois, kept(all_, [1])))).to.deep.equal({ papers: [0, 2], requests: 1 });
        expect(all(wvSgLeftSteps(dois, kept(all_.slice(0, 2), [1, 2])))).to.deep.equal({ papers: [2, 3], requests: 2 });
        // A larger set asked before took its own first ones only; a small one of its papers has its own.
        const many: Array<[string, string[]]> = Array.from({ length: 300 }, (_x, i) => ["10.5555/m" + i, Array.from({ length: 10 }, (_y, k) => "W" + (1000 + i * 10 + k))]);
        const big = kept(many), want = all(wvSgWantSteps(new Map(many), new Set()));
        for (const id of want) big.works.set(id, work(1));
        expect(all(wvSgLeftSteps(many.map((x) => x[0]), big)), "the large set has its first ones").to.deep.equal({ papers: [], requests: 0 });
        const without = many.map((x) => x[0]).filter((d) => !big.papers.get(d)!.ids.some((id) => big.works.has(id))).slice(0, 5);
        expect(without).to.have.length(5);
        expect(all(wvSgLeftSteps(without, big))).to.deep.equal({ papers: [0, 1, 2, 3, 4], requests: 1 });
    });
    it("kept 30 days, only the works some paper still leads to", () => {
        const day = 86400000, now = 100 * day, kept = { papers: new Map([["10.5555/a", { at: now, ids: ["W101", "W9"] }], ["10.5555/old", { at: now - 31 * day, ids: ["W102"] }]]), works: new Map([["W101", work(1)], ["W102", work(2)]]), gone: new Set(["W9", "W8"]) };
        const back = wvSgKeptRead(JSON.parse(JSON.stringify(wvSgKeptDoc(kept, now))), now);
        expect(Array.from(back.papers.keys())).to.deep.equal(["10.5555/a"]);
        expect(Array.from(back.works.keys())).to.deep.equal(["W101"]);
        expect(Array.from(back.gone)).to.deep.equal(["W9"]);
        expect(back.works.get("W101")).to.deep.equal(work(1));
        expect(wvSgKeptRead(null, now).papers.size).to.equal(0);
    });
    it("read back: a damaged, undated or old line is left out, the good one is whole", () => {
        const day = 86400000, now = 100 * day;
        const papers = { "10.5555/ok": { at: now, ids: ["W1"] }, "10.5555/none": null, "10.5555/bad": { at: now, ids: ["x"] }, "10.5555/undated": { ids: ["W1"] }, "10.5555/old": { at: now - 31 * day, ids: ["W1"] } };
        expect(Array.from(wvSgKeptRead({ papers }, now).papers)).to.deep.equal([["10.5555/ok", { at: now, ids: ["W1"] }]]);
    });
});

describe("lib/suggest — the map", () => {
    /** `n` suggestions, in the order of Best Matches, of 12 papers. */
    /** The map with all of them on it. */
    const whole = (l: number[][], rad: number[], n: number, w: number, h: number): ReturnType<typeof wvSgMapAt> => wvSgMapAt(all(wvSgDirsSteps(l, rad, n)), l, rad, n, w, h);
    const leads = (n: number): number[][] => Array.from({ length: n }, (_x, i) => Array.from({ length: 1 + (n - i) % 5 }, (_y, k) => (i * 5 + k * 3) % 12).filter((v, k, l) => l.indexOf(v) === k));
    for (const [w, h, n] of [[760, 560, 60], [420, 620, 30], [1300, 500, 80], [500, 500, 1], [600, 400, 2]]) it(`${n} on ${w} x ${h}: the distance from the middle is the order of Best Matches, exactly; nobody outside`, () => {
        const l = leads(n), P = whole(l, l.map((x) => wvSgRadius(x.length, 5)), 12, w, h);
        const far = P.spots.map((s) => Math.hypot(s.x - w / 2, s.y - h / 2));
        // As drawn: a tenth of a pixel.
        for (let i = 1; i < n; i++) expect(far[i] - far[i - 1], "place " + i).to.be.above(0.1);
        for (const s of [...P.spots, ...P.own]) {
            expect(s.x - s.r, "left").to.be.at.least(0); expect(s.x + s.r, "right").to.be.at.most(w);
            expect(s.y - s.r, "top").to.be.at.least(0); expect(s.y + s.r, "bottom").to.be.at.most(h);
        }
        // Your papers stand around the suggestions.
        for (const o of P.own) expect(Math.hypot(o.x - w / 2, o.y - h / 2)).to.be.above(far[n - 1]);
        expect(new Set(P.own.map((o) => o.paper))).to.deep.equal(new Set(l.flat()));
        const dots = [...P.spots, ...P.own];
        let over = 0;
        for (let i = 0; i < dots.length; i++) for (let k = 0; k < i; k++) if (Math.hypot(dots[i].x - dots[k].x, dots[i].y - dots[k].y) < dots[i].r + dots[k].r - 1) over++;
        expect(over, "dots on one another").to.be.at.most(Math.ceil(n / 30));
    });
    it("fewer of them: each stays in its direction, they only go apart, the last one at the circle's edge; your papers are those that lead to these", () => {
        const l = leads(300).map((x, i) => [...x, 12 + i % 90]), rad = l.map((x) => wvSgRadius(x.length, 6)), t = all(wvSgDirsSteps(l, rad, 102)), W = wvSgMapAt(t, l, rad, 102, 900, 700);
        for (const n of [12, 40, 150]) {
            const F = wvSgMapAt(t, l.slice(0, n), rad, 102, 900, 700), way = (s: { x: number; y: number }): number => Math.atan2(s.y - 350, s.x - 450), far = (s: { x: number; y: number }): number => Math.hypot(s.x - 450, s.y - 350);
            for (let i = 0; i < n; i++) {
                expect(Math.cos(way(F.spots[i]) - way(W.spots[i])), n + ": the same direction, " + i).to.be.closeTo(1, 1e-6);
                for (let k = 0; k < i; k++) expect(Math.hypot(F.spots[i].x - F.spots[k].x, F.spots[i].y - F.spots[k].y), n + ": " + i + " and " + k).to.be.at.least(Math.hypot(W.spots[i].x - W.spots[k].x, W.spots[i].y - W.spots[k].y) - 1e-6);
            }
            expect(far(F.spots[n - 1]), n + ": as far out as the last of all").to.be.closeTo(far(W.spots[299]), F.R / n);
            const to = new Set(l.slice(0, n).flat());
            expect(F.own.length + F.more).to.equal(to.size);
            for (const o of F.own) expect(to.has(o.paper)).to.equal(true);
            for (let i = 0; i < F.own.length; i++) for (let k = 0; k < i; k++) expect(Math.hypot(F.own[i].x - F.own[k].x, F.own[i].y - F.own[k].y), n + ": yours beside one another").to.be.above(7);
        }
        // One further on that stays: in its direction, at the edge, not beyond it.
        const one = wvSgMapAt(t, [...l.slice(0, 12), l[200]], [...rad.slice(0, 12), rad[200]], 102, 900, 700, 12, [...Array(12).keys(), 200]);
        expect(Math.hypot(one.spots[12].x - 450, one.spots[12].y - 350)).to.be.closeTo(one.R, 0.01);
    });
    it("papers of yours that lead to the same one stand apart, with room for their names; they stay there while all they lead to is shown", () => {
        // 0 to 3 lead to the first; 4 to 8 to the others.
        const l = [[0, 1, 2, 3], [4, 5, 6], [5, 7], [6, 8], [4, 8], [0, 7]], rad = l.map((x) => wvSgRadius(x.length, 4)), t = all(wvSgDirsSteps(l, rad, 9)), W = wvSgMapAt(t, l, rad, 9, 1000, 620);
        for (let i = 0; i < W.own.length; i++) for (let k = 0; k < i; k++) expect(Math.hypot(W.own[i].x - W.own[k].x, W.own[i].y - W.own[k].y), W.own[i].paper + " and " + W.own[k].paper).to.be.above(30);
        const F = wvSgMapAt(t, l.slice(0, 5), rad, 9, 1000, 620), at = (P: typeof W, p: number): { x: number; y: number } => P.own.find((o) => o.paper === p)!;
        // No farther than one that moves beside it pushes it.
        for (const p of [1, 2, 3, 5, 6]) expect(Math.hypot(at(F, p).x - at(W, p).x, at(F, p).y - at(W, p).y), "paper " + p).to.be.below(9);
        // Shown with one of the two it leads to, a paper stands nearer to that one.
        const off = (P: typeof W): number => { const o = at(P, 0), s = P.spots[0]; return Math.cos(Math.atan2(o.y - 310, o.x - 500) - Math.atan2(s.y - 310, s.x - 500)); };
        expect(off(F)).to.be.at.least(off(W) - 1e-9);
    });
    it("one set aside: all the others stay exactly where they are, your papers that led to it too", () => {
        const l = leads(300).map((x, i) => [...x, 12 + i % 90]), rad = l.map((x) => wvSgRadius(x.length, 6)), t = all(wvSgDirsSteps(l, rad, 102)), W = wvSgMapAt(t, l, rad, 102, 900, 700, 300, null, wvSgLinks(l, 102)), at = new Map(W.own.map((o) => [o.paper, o]));
        for (const n of [0, 4, 170]) {
            const some = l.filter((_x, i) => i !== n), F = wvSgMapAt(t, some, rad.filter((_x, i) => i !== n), 102, 900, 700, 300, [...l.keys()].filter((i) => i !== n), wvSgLinks(some, 102));
            expect(F.spots, n + ": the suggestions").to.deep.equal(W.spots.filter((_x, i) => i !== n));
            for (const o of F.own) if (at.has(o.paper)) expect(o, n + ": yours").to.deep.equal(at.get(o.paper));
        }
        // The only one a paper leads to: that paper goes with it, those beside it stay.
        const few = [[0, 1, 2, 3], [4, 5, 6], [5, 7], [6, 8], [4, 8], [0, 7]], r = few.map((x) => wvSgRadius(x.length, 4)), T = all(wvSgDirsSteps(few, r, 9)), A = wvSgMapAt(T, few, r, 9, 1000, 620, 6, null, wvSgLinks(few, 9)), B = wvSgMapAt(T, few.slice(1), r.slice(1), 9, 1000, 620, 6, [1, 2, 3, 4, 5], wvSgLinks(few.slice(1), 9));
        expect(B.own.map((o) => o.paper)).to.have.members([0, 4, 5, 6, 7, 8]);
        for (const o of B.own) expect(o).to.deep.equal(A.own.find((x) => x.paper === o.paper));
    });
    it("another size of the window: nobody turns, the order of the distances stays, nobody is outside", () => {
        const l = leads(300).map((x, i) => [...x, 12 + i % 90]), rad = l.map((x) => wvSgRadius(x.length, 6)), W = whole(l, rad, 102, 900, 700);
        for (const [w, h] of [[760, 560], [300, 300], [420, 900], [2400, 1300]]) {
            const F = whole(l, rad, 102, w, h), on = `${w} x ${h}: `;
            F.spots.forEach((s, i) => {
                expect(Math.cos(Math.atan2(s.y - h / 2, s.x - w / 2) - Math.atan2(W.spots[i].y - 350, W.spots[i].x - 450)), on + i).to.be.closeTo(1, 1e-9);
                expect(Math.hypot(s.x - w / 2, s.y - h / 2) / F.R, on + i).to.be.closeTo(Math.hypot(W.spots[i].x - 450, W.spots[i].y - 350) / W.R, 1e-9);
            });
            // Yours stand on an ellipse, out to the map's edge.
            expect(F.own.map((o) => o.paper)).to.deep.equal(W.own.map((o) => o.paper));
            F.own.forEach((o, i) => { const a = Math.atan2((o.y - h / 2) / (h / 2 - 9.5), (o.x - w / 2) / (w / 2 - 9.5)), was = Math.atan2((W.own[i].y - 350) / 340.5, (W.own[i].x - 450) / 440.5); expect(Math.cos(a - was), on + "yours, " + i).to.be.closeTo(1, 1e-9); });
            for (const s of [...F.spots, ...F.own]) expect(s.x - s.r >= 0 && s.y - s.r >= 0 && s.x + s.r <= w && s.y + s.r <= h, on + "inside").to.equal(true);
        }
    });
    it("the same papers give the same map; none gives none", () => {
        const l = leads(20), r = l.map(() => 5);
        expect(whole(l, r, 12, 700, 500)).to.deep.equal(whole(l, r, 12, 700, 500));
        expect(whole([], [], 0, 700, 500)).to.deep.equal({ spots: [], own: [], R: P0(700, 500), more: 0, fit: 1 });
    });
    const P0 = (w: number, h: number): number => whole([[0]], [4], 1, w, h).R;
    it("of a large set only the papers that lead to the most of them, the others counted", () => {
        const l = Array.from({ length: 40 }, (_x, i) => [0, 1, 2 + i, 50 + i, 100 + i]), P = whole(l, l.map(() => 5), 500, 800, 600);
        expect(P.own.length).to.equal(60);
        expect(P.more).to.equal(new Set(l.flat()).size - 60);
        expect(P.own.map((o) => o.paper)).to.include.members([0, 1]);
    });
    it("a dot's area follows the number of papers that lead to it", () => {
        const [a, b] = [wvSgRadius(8, 16), wvSgRadius(16, 16)];
        expect(b).to.equal(11);
        expect((a * a) / (b * b)).to.be.closeTo(0.5, 0.01);
        expect(wvSgRadius(1, 400)).to.equal(3);
    });
    it("as many on a map of any size: their dots are smaller where they are close together, the smallest one 1.6 px", () => {
        expect([wvSgFit(300, 760, 560), wvSgFit(12, 300, 300), wvSgFit(600, 3000, 2000)]).to.deep.equal([1, 1, 1]);
        expect(wvSgFit(600, 760, 560)).to.be.closeTo(560 / Math.sqrt(480000), 1e-9);
        expect(3 * wvSgFit(600, 90, 900)).to.be.closeTo(1.6, 1e-9);
    });
    it("the papers that lead to the most are on it, wherever they stand in the set", () => {
        const l = Array.from({ length: 40 }, (_x, i) => [498, 499, 2 + i, 50 + i, 100 + i]);
        expect(whole(l, l.map(() => 5), 500, 800, 600).own.map((o) => o.paper)).to.include.members([498, 499]);
    });
    it("the same works are asked for, whatever order they come in", () => {
        for (const ids of [["W9", "W2"], ["W2", "W9"]]) expect(all(wvSgWantSteps(new Map([["a", ids]]), new Set(), 1))).to.deep.equal(["W2"]);
    });
    it("the legend's sample dots: the smallest and the largest on the map, round numbers between, each larger than the one before", () => {
        const said = (l: number[]): string => wvSgSamples(l).map((x) => (x.upTo ? "≤" : "") + x.n).join(" ");
        expect(said([229, 3, 40, 100, 1, 17])).to.equal("≤17 50 150 229");
        expect(said([1, 2, 5, 5])).to.equal("1 2 3 5");
        expect(said([1, 1])).to.equal("1");
        expect(said([])).to.equal("");
        for (const most of [1, 2, 3, 7, 12, 30, 80, 229, 1000, 5000]) for (const least of [1, 2, 17, 200]) {
            if (least > most) continue;
            const l = wvSgSamples([least, most]), r = l.map((x) => wvSgRadius(x.n, most));
            expect(l[l.length - 1].n, most + " " + least).to.equal(most);
            expect(l.length).to.be.within(1, 4);
            for (let i = 1; i < r.length; i++) expect(r[i] - r[i - 1], most + " " + least + ": " + l.map((x) => x.n)).to.be.above(0);
            // "Up to": all of them have that size, and the next one a larger one.
            if (l[0].upTo) { expect(wvSgRadius(least, most)).to.equal(r[0]); expect(wvSgRadius(l[0].n + 1, most)).to.be.above(r[0]); }
            else expect(l[0].n).to.equal(least);
        }
    });
});
