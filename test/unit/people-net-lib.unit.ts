// The people of a whole library for the map of all the researchers (lib/people-net-lib.ts). Invented people and papers only.
import { expect } from "chai";
import { wvPpLibIndexBuild, wvPpLibStatOf } from "../../src/lib/people-list";
import { wvPmPairsSteps } from "../../src/lib/people-map";
import { wvPnLines, wvPnPlacesSteps } from "../../src/lib/people-net";
import { WvPlKept, WvPlModel, wvPlModelSteps } from "../../src/lib/people-net-lib";
import { WvPwKey, wvPwKeyOf } from "../../src/lib/people-works";
import { wvCbRun } from "../../src/lib/ref-citedby";

interface Paper { title: string; year?: number | null; doi?: string; by: string[]; editors?: string[]; type?: string }
/** The index of `papers`, item 1 the first; "Last, First". */
function library(papers: Paper[]) {
    const ids: Map<string, number> = new Map(), creators: Array<{ id: number; last: string; first: string }> = [], pairs: Array<{ cid: number; item: number; authored: boolean; thesis: boolean }> = [], idents: Map<number, WvPwKey> = new Map();
    const cid = (n: string): number => { let c = ids.get(n); if (!c) { ids.set(n, c = ids.size + 1); const [last, first] = n.split(", "); creators.push({ id: c, last, first: first || "" }); } return c; };
    papers.forEach((p, i) => {
        for (const [l, authored] of [[p.by, true], [p.editors || [], false]] as Array<[string[], boolean]>) for (const n of l) pairs.push({ cid: cid(n), item: i + 1, authored, thesis: false });
        idents.set(i + 1, wvPwKeyOf({ doi: p.doi || "", title: p.title, year: p.year === undefined ? 2001 : p.year, type: p.type || "journalArticle", venue: "" }));
    });
    return { ix: wvPpLibIndexBuild(creators, pairs), idents };
}
const model = (papers: Paper[], kept: WvPlKept[] = [], years?: [number, number]): WvPlModel => { const L = library(papers); return wvCbRun(wvPlModelSteps(L.ix, L.idents, kept, years ? { years } : {})); };
const said = (M: WvPlModel): string[] => M.people.map((p) => (p.rec ? "*" : "") + p.last + ", " + p.first + " " + p.works.length);
const METTE: WvPlKept = { id: "m1", last: "Thoranel", first: "Mette-Jane" };

describe("the people of a whole library", () => {
    it("the authors, with the most papers first; editors are not", () => {
        expect(said(model([{ title: "a", by: ["Halden, Ingmar", "Osterby, Saoirse"], editors: ["Quade, Tamsin"] }, { title: "b", by: ["Osterby, Saoirse"] }]))).to.deep.equal(["Osterby, Saoirse 2", "Halden, Ingmar 1"]);
    });
    it("the copies of one paper count once, with everybody who signs one of them", () => {
        const M = model([{ title: "Slow gels", doi: "10.1/a", by: ["Halden, Ingmar"] }, { title: "Slow gels", by: ["Halden, Ingmar", "Osterby, Saoirse"] }, { title: "Other", by: ["Halden, Ingmar"] }]);
        expect(said(M)).to.deep.equal(["Halden, Ingmar 2", "Osterby, Saoirse 1"]);
        expect(M.years.length).to.equal(2);
    });
    it("no two names are made one by guess; case and accents say nothing", () => {
        expect(said(model([{ title: "a", by: ["Halden, Ingmar"] }, { title: "b", by: ["Halden, I."] }, { title: "c", by: ["HALDÉN, Ingmar"] }]))).to.deep.equal(["Halden, Ingmar 2", "Halden, I. 1"]);
    });
    it("a researcher kept has the papers the Researchers list counts as theirs", () => {
        const papers = [{ title: "a", by: ["Thoranel, Mette-Jane"] }, { title: "b", by: ["Thoranel, M."] }, { title: "c", by: ["Thoranel, Mads"] }], M = model(papers, [METTE]);
        expect(said(M)).to.deep.equal(["*Thoranel, Mette-Jane 2", "Thoranel, Mads 1"]);
        expect(M.people[0].works.length).to.equal(wvPpLibStatOf(METTE, library(papers).ix).n);
    });
    it("a name that fits two of them is neither's, unless one is written exactly so", () => {
        const two = [METTE, { id: "m2", last: "Thoranel", first: "Mads" }];
        expect(said(model([{ title: "a", by: ["Thoranel, M."] }, { title: "b", by: ["Thoranel, Mads"] }], two))).to.deep.equal(["*Thoranel, Mads 1", "*Thoranel, Mette-Jane 0", "Thoranel, M. 1"]);
        expect(said(model([{ title: "a", by: ["Thoranel, M."] }], [METTE, { id: "m3", last: "Thoranel", first: "M." }]))).to.deep.equal(["*Thoranel, M. 1", "*Thoranel, Mette-Jane 0"]);
    });
    it("a name in Chinese characters is one person however it is cut", () => {
        expect(said(model([{ title: "a", by: ["奎, 艾达"] }, { title: "b", by: ["奎艾达"] }]))).to.deep.equal(["奎, 艾达 2"]);
    });
    it("an institution and Anonymous are nobody", () => {
        expect(said(model([{ title: "a", by: ["Bureau of Slow Gels", "Anonymous", "Anonymous, Anonymous", "Halden, Ingmar"] }]))).to.deep.equal(["Halden, Ingmar 1"]);
    });
    it("only the papers of the years chosen, and of the library chosen", () => {
        const papers = [{ title: "a", year: 1990, by: ["Halden, Ingmar"] }, { title: "b", year: 2005, by: ["Osterby, Saoirse"] }, { title: "c", year: null, by: ["Quade, Tamsin"] }];
        expect(said(model(papers, [METTE], [2000, 2010]))).to.deep.equal(["*Thoranel, Mette-Jane 0", "Osterby, Saoirse 1"]);
        const L = library(papers); L.idents.delete(1);
        expect(said(wvCbRun(wvPlModelSteps(L.ix, L.idents, [])))).to.deep.equal(["Osterby, Saoirse 1", "Quade, Tamsin 1"]);
    });
});

describe("the map of a whole library: time", () => {
    /** `n` papers by teams; one in 300 signed by 400 people. */
    function big(n: number) {
        let sd = 7; const rnd = () => (sd = sd * 16807 % 2147483647) / 2147483647, name = (i: number) => "Wv" + (i * 7919 % 100003).toString(36).replace(/\d/g, (d) => "abcdefghij"[+d]) + "en, " + ["Ada", "Bo", "Cleo", "Dag", "Elin", "Finn"][i % 6] + " " + "KLMNOPQR"[i % 8] + ".";
        const papers: Paper[] = [];
        for (let i = 0; i < n; i++) { const team = Math.floor(rnd() * rnd() * n / 6), k = i % 300 === 299 ? 400 : 1 + Math.floor(rnd() * 7); papers.push({ title: "Paper " + i, year: 1980 + i % 45, doi: i % 3 ? "10.1/" + i : "", by: Array.from(new Set(Array.from({ length: k }, () => name(team * 9 + Math.floor(rnd() * (k > 9 ? 3000 : 9)))))) }); }
        return papers;
    }
    for (const [n, drawn] of [[5000, 300], [5000, 500], [20000, 500]]) it(n + " papers, " + drawn + " people drawn: no step over 50 ms", function () {
        this.timeout(60000);
        this.retries(2);   // the limit stays; a loaded machine stops a run now and then
        const { ix, idents } = library(big(n)), names = Array.from(ix.byLast.values()).flat().filter((_c, i) => i % 40 === 0).slice(0, 300), kept = names.map((c, i) => ({ id: "k" + i, last: c.last, first: c.first }));
        let most = 0, all = 0; const parts: string[] = [];
        const run = <T>(what: string, g: Generator<unknown, T, unknown>): T => { let t = performance.now(), long = 0, sum = 0; for (;;) { const s = g.next(), now = performance.now(); long = Math.max(long, now - t); sum += now - t; t = performance.now(); if (s.done) { most = Math.max(most, long); all += sum; parts.push(what + " " + Math.round(sum) + " (longest " + Math.round(long) + ")"); return s.value; } } };
        const M = run("people", wvPlModelSteps(ix, idents, kept) as Generator<unknown, WvPlModel, unknown>), shown = M.people.slice(0, drawn).map((_p, i) => i);
        const pairs = run("pairs", wvPmPairsSteps(M, shown) as Generator<unknown, Array<Map<number, number>>, unknown>);
        const t = performance.now(), L = wvPnLines(pairs, { each: 3 }); parts.push("lines " + Math.round(performance.now() - t));
        run("places", wvPnPlacesSteps({ keys: shown.map((i) => M.people[i].key), rad: shown.map((i) => 3 + Math.min(9, Math.sqrt(M.people[i].works.length))), pairs, w: 1110, h: 720 }) as Generator<unknown, unknown, unknown>);
        console.log("      " + M.people.length + " people, " + L.lines.length + " lines; ms: " + parts.join(", ") + "; all " + Math.round(all));
        expect(M.people.length).to.be.above(drawn);
        expect(most).to.be.below(50);
    });
});
