// Node-tier unit tests for the pure parts of src/lib/ref-citedby.ts (Cited by:
// the reverse index, its shards, the Bloom filter that decides which PDFs are
// matched again when the library changes, the full-text route's entries) --
// plain Node via `npm run test:unit`, no Zotero. The in-Zotero cited-by specs
// keep the section and the store's files.
//
// The filter is a PRE-filter of lib/ref-match.ts: when it says a PDF cannot cite
// an item, that PDF is not matched again until the weekly full pass. So a false
// "no" for a reference the matcher does name is a missed Cited by row. The
// invariant below ties the two: every documented match in ref-match.unit.ts's
// style must pass wvCbMayCite.
import { wvCbChunksSteps, wvCbSectionsSteps, wvCbRun, wvCbEntriesUsable, wvCbEntryTokens, wvCbSection } from "../../src/lib/ref-citedby";
import { expect } from "chai";
import {
    wvCbIndexNew, wvCbPut, wvCbDrop, wvCbCiters, wvCbEntryOf, wvCbShardOf, wvCbShardDoc, wvCbShardLoad, wvCbFilterOf, wvCbFilterHas,
    wvCbFilterEncode, wvCbFilterDecode, wvCbFilterOfEntries, wvCbItemKeys, wvCbMayCite, wvCbEntryKeys, wvCbTextEntries, wvCbChunks, WvCbTokenSink,
    wvCbWorksSteps, wvCbWorks, WV_STEP_MS, wvStepClock, wvCbUnsure, wvCbBookOnly,
} from "../../src/lib/ref-citedby";
import type { WvCbWorkItem } from "../../src/lib/ref-citedby";
import type { WvCbRec } from "../../src/lib/ref-citedby";
import { wvRefIndexNew, wvRefIndexPut, wvRefMatch, wvRefArxivIds, wvRefCompact, wvRefDOIs } from "../../src/lib/ref-match";
import type { WvRefItem } from "../../src/lib/ref-match";

/** The longest step, in ms, of a work cut by COUNT, which makes the same steps at each run: the least time of each step in
 *  five runs, then the longest of those. A computer busy for a moment lengthens one step of one run; a long step is long in all. */
function longestStep(steps: () => Generator<unknown, unknown, unknown>): number {
    const least: number[] = [];
    let n = 0;
    for (let run = 0; run < 5; run++) {
        const g = steps();
        let k = 0;
        for (let done = false; !done; k++) { const t0 = performance.now(); done = !!g.next().done; const ms = performance.now() - t0; least[k] = run ? Math.min(least[k], ms) : ms; }
        expect(k, "the same steps at each run").to.equal(n = n || k);
    }
    return Math.max(...least);
}

const rec = (c: number[][], s = "sdt:1:1"): WvCbRec => ({ s, src: "sdt", p: 0, l: 1, g: 1, c });

describe("lib/ref-citedby -- the reverse index", () => {
    it("put, replace, drop: citers follow, seq moves", () => {
        const ix = wvCbIndexNew();
        wvCbPut(ix, 100, rec([[0, 7, 8], [3, 9]]));
        wvCbPut(ix, 200, rec([[1, 7]]));
        expect([wvCbCiters(ix, 7), wvCbCiters(ix, 8), wvCbCiters(ix, 9)]).to.deep.equal([[100, 200], [100], [100]]);
        expect([wvCbEntryOf(ix, 100, 8), wvCbEntryOf(ix, 100, 9), wvCbEntryOf(ix, 100, 5), wvCbEntryOf(ix, 999, 7)]).to.deep.equal([0, 3, -1, -1]);
        const seq = ix.seq;
        wvCbPut(ix, 100, rec([[0, 9]]));
        expect(ix.seq).to.be.above(seq);
        expect([wvCbCiters(ix, 7), wvCbCiters(ix, 8), wvCbCiters(ix, 9)]).to.deep.equal([[200], [], [100]]);
        expect(wvCbDrop(ix, 200)).to.equal(true);
        expect(wvCbDrop(ix, 200)).to.equal(false);
        expect(ix.rev.has(7)).to.equal(false);
    });
    it("a caller's change to the citers list does not reach the index", () => {
        const ix = wvCbIndexNew();
        wvCbPut(ix, 1, rec([[0, 5]]));
        wvCbCiters(ix, 5).push(99);
        expect(wvCbCiters(ix, 5)).to.deep.equal([1]);
    });
    it("shards: every attachment in one, negative ids too; a shard's document reads back; another version is ignored", () => {
        for (const att of [0, 1, 15, 16, -1, -17, 123456789]) {
            const s = wvCbShardOf(att, 16);
            expect(s).to.be.within(0, 15);
            expect((s - att) % 16).to.equal(0);
        }
        const ix = wvCbIndexNew();
        for (const att of [1, 2, 17, 33]) wvCbPut(ix, att, rec([[0, att + 1000]]));
        ix.gen = 4;
        const doc = wvCbShardDoc(ix, 1, 16, 3);
        expect(Object.keys(doc.recs).sort()).to.deep.equal(["1", "17", "33"]);
        const back = wvCbIndexNew();
        expect(wvCbShardLoad(back, JSON.parse(JSON.stringify(doc)), 3)).to.equal(3);
        expect([back.gen, wvCbCiters(back, 1017)]).to.deep.equal([4, [17]]);
        expect(wvCbShardLoad(wvCbIndexNew(), doc, 2)).to.equal(0);
        expect(wvCbShardLoad(wvCbIndexNew(), { v: 3, recs: { x: rec([]), 5: { s: 1, c: [] }, 6: rec([[0, 1]]) } }, 3)).to.equal(1);
    });
    it("a match is uncertain when every entry that cites the item fits several works; the flag and the choices it was made with survive the disk", () => {
        const ix = wvCbIndexNew();
        // Entry 0 fits several works (7 shown, 8 its copy); 1 surely cites 9; 2 and 3 cite 5, only 2 unsure.
        wvCbPut(ix, 1, { ...rec([[0, 7, 8], [1, 9], [2, 5], [3, 5]]), u: [0, 2], k: "h>7" });
        wvCbPut(ix, 17, rec([[0, 7]]));
        const answers = (i: typeof ix) => [7, 8, 9, 5, 0, 4].map((id) => wvCbUnsure(i, 1, id)).concat(wvCbUnsure(i, 17, 7), wvCbUnsure(i, 99, 7));
        const want = [true, true, false, false, false, false, false, false];
        expect(answers(ix), "an entry's index is no item id (0)").to.deep.equal(want);
        const back = wvCbIndexNew();
        wvCbShardLoad(back, JSON.parse(JSON.stringify(wvCbShardDoc(ix, 1, 16, 3))), 3);
        expect(answers(back)).to.deep.equal(want);
        expect([back.recs.get(1)!.k, back.recs.get(17)!.k, back.recs.get(17)!.u]).to.deep.equal(["h>7", undefined, undefined]);
    });
    it("a book is cited by its chapters alone when every entry that names it is on a chapter; it survives the disk", () => {
        const ix = wvCbIndexNew();
        // Entries 0 and 1 cite chapters of book 7 (8 its copy); 2 a chapter of 5, 3 the book 5 itself.
        wvCbPut(ix, 1, { ...rec([[0, 7, 8], [1, 7, 8], [2, 5], [3, 5], [4, 9]]), b: [0, 1, 2] });
        wvCbPut(ix, 17, rec([[0, 7]]));
        const answers = (i: typeof ix) => [7, 8, 5, 9, 0].map((id) => wvCbBookOnly(i, 1, id)).concat(wvCbBookOnly(i, 17, 7), wvCbBookOnly(i, 99, 7));
        const want = [true, true, false, false, false, false, false];
        expect(answers(ix)).to.deep.equal(want);
        const back = wvCbIndexNew();
        wvCbShardLoad(back, JSON.parse(JSON.stringify(wvCbShardDoc(ix, 1, 16, 3))), 3);
        expect(answers(back)).to.deep.equal(want);
        expect(back.recs.get(17)!.b).to.equal(undefined);
        expect(wvCbUnsure(ix, 1, 7), "sure of the book").to.equal(false);
    });
    const wi = (id: number, title: string, first: string, year: string, o: Partial<WvCbWorkItem> = {}): WvCbWorkItem => ({ id, lib: 1, title, ct: wvRefCompact(title), dois: [], first, year, ...o });
    const worksOf = (list: WvCbWorkItem[], pdfs: Array<[number, number, WvCbRec["src"]]>, pref = 1, user = 1) => {
        const ix = wvCbIndexNew(), items = new Map(list.map((x) => [x.id, x]));
        for (const [att, p, src] of pdfs) wvCbPut(ix, att, { s: src + ":1:1", src, p, l: 1, g: 1, c: [[0, 5]] });
        return wvCbWorks(ix, 5, (id) => items.get(id), pref, user);
    };
    it("never the paper itself; of a paper's PDFs, the one with real entries opens", () => {
        const r = worksOf([wi(5, "The cited paper itself", "orme", "2001"), wi(10, "Drops on cold films", "quill", "2012")],
            [[104, 5, "ft"], [100, 10, "ft"], [101, 10, "sdt"], [102, 10, "ft"]]);
        expect(r.map((w) => [w.ids, w.att, w.src])).to.deep.equal([[[10], 101, "sdt"]]);
    });
    it("a work's copies: the cited item's library, then My Library, then the groups; the first one's PDF opens", () => {
        const c = (id: number, lib: number) => wi(id, "Drops on cold films", "quill", "2012", { lib, dois: ["10.9999/c"] });
        const r = worksOf([c(12, 3), c(10, 1), c(11, 7)], [[200, 12, "ft"], [201, 10, "ft"], [202, 11, "ft"]], 7, 1);
        expect(r.map((w) => [w.ids, w.att])).to.deep.equal([[[11, 10, 12], 202]]);
    });
    it("newest first, then by title, then the oldest item; no year last", () => {
        const l = [wi(20, "Zinc ripples in a tank", "quill", "2012"), wi(50, "Aged yarn of thin films", "quill", ""), wi(31, "Abacus of drops", "tansley", "2012"),
            wi(40, "Aged bubbles in oil", "quill", "1999"), wi(30, "Abacus of drops", "quill", "2012"), wi(60, "Old bells underwater", "quill", "2020")];
        expect(worksOf(l, l.map((x) => [100 + x.id, x.id, "ft"])).map((w) => w.ids[0])).to.deep.equal([60, 30, 31, 20, 40, 50]);
    });
    it("an entry's keys: Adobe's small capitals and old-style figures; a Chinese title, none when too short", () => {
        const k = wvCbEntryKeys("H\uf761\uf772\uf76c\uf76f\uf777, F. H. \uf731\uf739\uf736\uf737 The splash of a drop. J. Tests 38, 3866.");
        expect([k[0], k[1]]).to.deep.equal(["harlow", "1967"]);
        expect(wvCbEntryKeys("[2] 奎艾达, 满林. 液滴撞击薄液膜的试验研究[J]. 试验学报, 2010, 28(1): 10-20.")[2]).to.equal("液滴撞击薄液膜的试验研究");
        expect(wvCbEntryKeys("[5] 奎艾. 水论. 1999.")[2]).to.equal("");
    });
    it("entries read by other code are not used; a shard of an older generation does not lower the index's", () => {
        const doc = { v: 1, s: "ft:1:1", src: "ft", lf: "code-a", kf: "k", x: ["[1] A. Quill"], k: [] };
        expect(wvCbEntriesUsable(doc, 1, "ft:1:1", "code-a")).to.deep.equal(["[1] A. Quill"]);
        expect(wvCbEntriesUsable(doc, 1, "ft:1:1", "code-b")).to.equal(null);
        const ix = wvCbIndexNew();
        for (const gen of [4, 2]) wvCbShardLoad(ix, { v: 3, gen, recs: {} }, 3);
        expect(ix.gen).to.equal(4);
    });
    it("an item's keys: each word and pair once, its year a number", () => {
        const k = wvCbItemKeys({ title: "Drop impact on drop impact", ct: "dropimpactondropimpact", dois: [], first: "quill", year: "2016" });
        expect([k.words, k.pairs, k.year, k.ctLen]).to.deep.equal([["drop", "impact"], ["drop_impact", "impact_drop"], 2016, 22]);
    });
    it("a name of several words is one word anywhere in an entry", () => {
        const s = new Set<string>();
        wvCbEntryTokens("Quill, I. R., Orme, J. M. & van der Meer, D. 2013 Splash of a disc. J. Tests 7, 5.", s);
        expect(s.has("vandermeer")).to.equal(true);
    });
    it("2,500 citers, a clock that never runs out: a step each 1,000, in every loop", () => {
        const ix = wvCbIndexNew(), items = new Map<number, WvCbWorkItem>();
        for (let i = 0; i < 2500; i++) {
            items.set(10000 + i, { id: 10000 + i, lib: 1, title: "synthetic citer " + i, ct: "syntheticciter" + i, dois: ["10.9999/s-" + i], first: "citer", year: "2001" });
            wvCbPut(ix, 50000 + i, { s: "ft:1:1", src: "ft", p: 10000 + i, l: 1, g: 1, c: [[0, 5]] });
        }
        const g = wvCbWorksSteps(ix, 5, (id) => items.get(id), 1, 1, undefined, { due: () => false, over: () => false, resumed: () => {} });
        let yields = 0;
        while (!g.next().done) yields++;
        expect(yields).to.equal(9);
    });
});

describe("lib/ref-citedby -- the Bloom filter", () => {
    const tokens = Array.from({ length: 600 }, (_, i) => "tok" + i + (i % 7 ? "_x" : ""));
    it("no false negatives: every token put in is found, before and after encoding", () => {
        const f = wvCbFilterOf(new Set(tokens));
        for (const t of tokens) expect(wvCbFilterHas(f, t), t).to.equal(true);
        const d = wvCbFilterDecode(wvCbFilterEncode(f));
        expect(d).to.not.equal(null);
        for (const t of tokens) expect(wvCbFilterHas(d!, t), t).to.equal(true);
    });
    it("the encoded filter answers exactly as the bytes do, and re-encodes to the same text", () => {
        const f = wvCbFilterOf(new Set(tokens));
        const s = wvCbFilterEncode(f);
        const d = wvCbFilterDecode(s)!;
        for (let i = 0; i < 2000; i++) expect(wvCbFilterHas(d, "other" + i)).to.equal(wvCbFilterHas(f, "other" + i));
        expect(wvCbFilterEncode(d)).to.equal(s);
    });
    it("the false-positive rate stays low on tokens never put in", () => {
        const f = wvCbFilterOf(new Set(tokens));
        let fp = 0;
        const N = 5000;
        for (let i = 0; i < N; i++) if (wvCbFilterHas(f, "absent-" + i)) fp++;
        // Below 5 % (measured well under it; a regression of the hashing would blow past it).
        expect(fp / N).to.be.below(0.05);
    });
    it("the token sink route gives the same filter as a Set", () => {
        const sink = new WvCbTokenSink();
        for (const t of tokens.concat(tokens)) sink.add(t);
        expect(sink.size).to.equal(tokens.length);
        expect(wvCbFilterEncode(wvCbFilterOf(sink))).to.equal(wvCbFilterEncode(wvCbFilterOf(new Set(tokens))));
    });
    it("decoding refuses what is not a filter, or a cut one", () => {
        const s = wvCbFilterEncode(wvCbFilterOf(new Set(["a", "b"])));
        for (const bad of ["", "x", "64.3", "63.3." + s.split(".")[2], s.slice(0, -4), "64.0." + s.split(".")[2], null]) expect(wvCbFilterDecode(bad), String(bad)).to.equal(null);
    });
});

describe("lib/ref-citedby -- wvCbMayCite(): never a false no for what the matcher names", () => {
    type Case = [string, Omit<WvRefItem, "lib">, string];
    const cases: Case[] = [
        ["title", { id: 1, title: "Inverse Leidenfrost effect: levitating drops on liquid nitrogen", first: "Adda-Bedia", date: "2016" },
            "ADDA-BEDIA, M. et al. 2016 Inverse Leidenfrost effect: levitating drops on liquid nitrogen. Langmuir 32, 4179."],
        ["short title + author", { id: 2, title: "Fluid mechanics", first: "Landau", date: "1987" }, "[3] L. D. Landau and E. M. Lifshitz, Fluid Mechanics (Pergamon, 1987)."],
        // No year in the entry: only the title's word pairs can let it through.
        ["title + author, no year", { id: 21, title: "Fluid mechanics", first: "Landau", date: "1987" }, "[3] L. D. Landau and E. M. Lifshitz, Fluid Mechanics (Pergamon, Oxford)."],
        ["long title, no year", { id: 22, title: "Inverse Leidenfrost effect: levitating drops on liquid nitrogen", first: "Adda-Bedia", date: "2016" },
            "ADDA-BEDIA, M. et al. Inverse Leidenfrost effect: levitating drops on liquid nitrogen. Langmuir."],
        ["DOI + author", { id: 3, title: "Lime plaster cover of the dead", DOI: "10.1017/ehs.2019.9", first: "Friesem", date: "2019" }, "[4] Friesem D, et al. Evol. Hum. Sci. doi:10.1017/ehs.2019.9"],
        ["DOI + year one off", { id: 4, title: "Lime plaster cover of the dead", DOI: "10.1017/ehs.2019.9", first: "Friesem", date: "2019" }, "[4] Evol. Hum. Sci. 1, e9 (2020). doi:10.1017/ehs.2019.9"],
        ["volume + page", { id: 5, title: "Singular jets and bubbles in drop impact", first: "Bartolo", date: "2006", volume: "96", pages: "124501" }, "[7] D. Bartolo, C. Josserand, and D. Bonn, Phys. Rev. Lett. 96, 124501 (2006)."],
        ["particle surname", { id: 6, title: "Splash wave and crown breakup after disc impact on a liquid surface", first: "van der Meer", date: "2013", volume: "724", pages: "553" }, "[66] D. van der Meer, I. R. Peters, J. Fluid Mech. 724, 553 (2013)."],
        ["approximate title", { id: 7, title: "Character-level language modeling with deeper self-attention", first: "Al-Rfou", date: "2018" },
            "Rami Al-Rfou, Dokook Choe, Noah Constant, Mandy Guo, and Llion Jones. 2018. Character-level lan- guage modling with deeper self-attention. arXiv preprint."],
        ["arXiv id", { id: 8, title: "Bouncing or Merging in Drop-Bath Impacts", DOI: "10.48550/arXiv.2611.07942", first: "Lewin-Jones", date: "2026" }, "[12] P. Lewin-Jones et al., arXiv:2611.07942v1 (2026)."],
        ["OCR year", { id: 9, title: "On the capillary phenomena of jets", first: "Rayleigh", date: "1879", volume: "29", pages: "71-97" }, "[6] Lord RAYLEIGH,Proc.R. Sot. I879 29 71."],
    ];
    for (const [name, item, text] of cases) {
        it(name, () => {
            const ix = wvRefIndexNew();
            wvRefIndexPut(ix, { lib: 1, ...item });
            const m = wvRefMatch(ix, text);
            expect(m && m.ids[0], "the matcher names it (else this case proves nothing)").to.equal(item.id);
            const r = ix.items.get(item.id)!;
            expect(wvCbMayCite(wvCbFilterOfEntries([text, "[99] Z. Other, Unrelated work, J. Y 1, 2 (1999)."]), wvCbItemKeys(r))).to.equal(true);
        });
    }
    it("and a list about something else is ruled out", () => {
        const ix = wvRefIndexNew();
        wvRefIndexPut(ix, { id: 1, lib: 1, title: "Inverse Leidenfrost effect: levitating drops on liquid nitrogen", first: "Adda-Bedia", date: "2016" });
        const f = wvCbFilterOfEntries(["[1] A. Smith, Protein folding by language models, Nature 1, 2 (2021).", "[2] B. Jones, Graph neural networks, ICML (2020)."]);
        expect(wvCbMayCite(f, wvCbItemKeys(ix.items.get(1)!))).to.equal(false);
    });
});

describe("lib/ref-citedby -- the full-text route", () => {
    it("entries under a References heading, one per number", () => {
        const text = "Introduction\nDrops impact things. We study them.\n\nReferences\n[1] A. Smith, Drop impact on films, J. Fluid Mech. 12, 34 (2001).\n[2] B. Jones, Splash of a drop, Phys. Rev. Lett. 5, 6 (2003).\n[3] C. van der Meer, Bubbles, Phys. Fluids 7, 8 (2005).\n";
        expect(wvCbTextEntries(text)).to.deep.equal({ how: "heading", entries: [
            "[1] A. Smith, Drop impact on films, J. Fluid Mech. 12, 34 (2001).", "[2] B. Jones, Splash of a drop, Phys. Rev. Lett. 5, 6 (2003).", "[3] C. van der Meer, Bubbles, Phys. Fluids 7, 8 (2005).",
        ] });
    });
    it("a list numbered \"1)\" is cut at its numbers in any script (from refs-match.spec.js)", () => {
        const jp = "1)日本老年医学会 フレイルに関する日本老年医学会からのステートメント.http://www.jpn-geriat-soc.or.jp/,(accessed 2018-02-15).\n"
            + "2)荒井秀典 編集主幹 フレイルをどのように診断するか.フレイル診療ガイド 2018 年版,東京,2018,p4―8.\n"
            + "3)Dent E, Lien C, Lim WS, et al.: The Asia-Pacific clinical practice guideline for the management of frailty. J Am Med Dir Assoc 2017; 18 (7): 564―575.\n"
            + "4)厚生労働省老健局老人保健課.基本チェックリストの考え方について.2006.";
        expect(wvCbChunks(jp).map((e) => e.slice(0, 2))).to.deep.equal(["1)", "2)", "3)", "4)"]);
        const ay = "Abel T (2008) Measuring health literacy. Eur J Public Health 18:12–20\nBerens EM (2016) Health literacy in Germany: 1) a survey. Bundesgesundheitsblatt 59:1–9\nCohen M (2001) A title. J X 3:4–5";
        expect(wvCbChunks(ay).filter((e) => /^\d\)/.test(e)).length).to.equal(0);
    });
    // citedby-1 (review 2026-12-02): the author pattern let a space close one apart
    // accent or open the next, so a failing name tried 2^n readings -- 22 accents
    // took 1.9 s, 24 took 7.7 s, Zotero frozen at each start on such a PDF.
    it("spaced accents: 40 of them in a row are read in linear time", () => {
        const run = " " + Array(40).fill("˜").join(" ");
        const text = "Abel, T. 2008 Measuring things. Eur. J. Phys. 18, 12. A" + run + " x\nBerens, E. 2016 A survey. J. Fluid Mech. 59, 1. Cohen, M." + run + ", 2001.";
        const t0 = Date.now();
        wvCbChunks(text);
        expect(Date.now() - t0, "ms for 40 spaced accents").to.be.below(50);
    });
    it("spaced accents: the real names still start their entries", () => {
        const names = ["CASTREJ ́ON-PITA, J. R.", "Mart ́ınez-Baza ́n, C.", "Og ̃ uz, H. N.", "MOL ́A ˇCEK, J."];
        const text = "Abel, T. 2008 Measuring things. Eur. J. Phys. 18, 12. "
            + names.map((n, i) => n + " " + (1990 + i) + " Drops and bubbles " + i + ". J. Fluid Mech. " + (100 + i) + ", " + (200 + i) + ".").join(" ");
        const starts = wvCbChunks(text).map((e) => e.trim());
        for (const n of names) expect(starts.some((e) => e.startsWith(n)), n + " in " + JSON.stringify(starts)).to.equal(true);
    });
    it("an entry's keys: first author with its particle joined, year, DOIs, volume|page", () => {
        const k = wvCbEntryKeys("[3] C. van der Meer, Bubbles in a bath of oil, Phys. Fluids 7, 8 (2005). doi:10.1063/1.X");
        expect([k[0], k[1], k[3], k[4]]).to.deep.equal(["vandermeer", "2005", "10.1063/1.x", "7|8"]);
        expect(wvCbEntryKeys("")).to.deep.equal(["", "", "", "", ""]);
    });
    it("a list \"1. Name\" with no heading is found and cut", () => {
        const es = ["1. Quill, A. Drops on cold films. J. Tests 12, 34 (2001).", "2. Orme, B. Rims of thin sheets. J. Tests 5, 61 (2003).", "3. Tansley, C. Frost on a window. J. Tests 7, 81 (2005)."];
        const t = "Some text of the paper.\n".repeat(30) + es.join("\n");
        expect(wvCbTextEntries(t)).to.deep.equal({ how: "numbered", entries: es });
        expect(wvCbSection(t)).to.deep.equal({ start: t.indexOf("1. Quill"), how: "numbered" });
        expect(wvCbSection("Some text.")).to.deep.equal({ start: -1, how: "none" });
    });
    it("a list \"[1]\" with no heading, a note without a year first", () => {
        const es = ["[1] See Supplemental Material at http://nowhere.example for the films.", "[2] A. Quill, Phys. Tests 12, 34 (2001).", "[3] B. Orme, Phys. Tests 5, 6 (2003)."];
        expect(wvCbTextEntries("Some text of the paper.\n".repeat(30) + es.join("\n"))).to.deep.equal({ how: "numbered", entries: es });
    });
    it("the next number in turn cuts after bare pages, and with no space after its period", () => {
        const t = "1. Quill A (2001) Drops on cold films. J Tests 12:34–56 2. Orme B (2003) Rims of thin sheets. J Tests 5:61–69\n3. Tansley C (2005) Frost on a window. J Tests 7:81–88\n"
            + "4. Cole D (2007) Oil on a pond. J Tests 9:101–110\n5. Abel E (2008) Ripples in a tank. J Tests 10:11–19\n6. Morel F (2009) Bells in water. J Tests 11:21–29.\n7.Kahn G (2010) Bubbles in a gap. J Tests 13:31–39.";
        expect(wvCbChunks(t).map((e) => e.slice(0, 2))).to.deep.equal(["1.", "2.", "3.", "4.", "5.", "6.", "7."]);
    });
    it("\"1A. Quill\" (AIP) and \"(1) Quill, A.;\" (ACS) are cut at their numbers", () => {
        const aip = "1A. Quill and B. Orme, J. Tests 12, 34 (2001).\n2C. Tansley, J. Tests 5, 6 (2003).\n3D. Cole, J. Tests 7, 8 (2005).\n4Fundamentals of Invented Printing, edited by E. Kahn (Nowhere, 2007).";
        expect(wvCbChunks(aip)).to.deep.equal(aip.split("\n"));
        const acs = "(1) Quill, A.; Orme, B. J. Tests 1990, 19, 93-99.\n(2) Tansley, C. J. Tests 2001, 20, 3-9.\n(3) Cole, D. J. Tests 2003, 21, 5-8.";
        expect(wvCbChunks(acs)).to.deep.equal(acs.split("\n"));
    });
    it("an entry over 700 characters is cut at a sentence's end, or at 700", () => {
        expect(wvCbChunks("the drops spread on the wall. ".repeat(60)).map((e) => e.length)).to.deep.equal([689, 689, 419]);
        expect(wvCbChunks("x".repeat(1500)).map((e) => e.length)).to.deep.equal([700, 700, 100]);
    });
    it("a book with a list a chapter: 3,000 entries at most in all", () => {
        const list = Array.from({ length: 1700 }, (_, i) => `[${i + 1}] A. Quill, Drop number ${i + 1}, J. Tests ${i + 1}, 5 (2001).`).join("\n");
        const t = "Some text of the book.\n".repeat(600) + "References\n" + list + "\nReferences\n" + list;
        expect(t.length, "fixture: a book").to.be.above(150000);
        expect(wvCbTextEntries(t).entries.length).to.equal(3000);
    });
});

describe("lib/ref-citedby -- the works' steps stay short", () => {
    it("the step clock: true only at a check (every 16 turns) once the budget has run; over() reads it at once; resumed() restarts it", () => {
        let t = 0;
        const c = wvStepClock(4, () => t);
        for (let i = 1; i <= 15; i++) { t += 1; expect(c.due(), "turn " + i + ": no check yet").to.equal(false); }
        t += 1;
        expect(c.due(), "turn 16, 16 ms run: the check says so").to.equal(true);
        c.resumed();
        // Steps of 3/16 ms: exact in binary, so the sums below are exactly 3 and 4 ms.
        for (let i = 1; i <= 16; i++) { t += 0.1875; expect(c.due(), "turn " + i + " after the resume, " + (i * 0.1875).toFixed(4) + " ms: under the budget").to.equal(false); }
        expect(c.over(), "3 ms: under").to.equal(false);
        t += 1;
        expect(c.over(), "4 ms: the budget has run").to.equal(true);
        c.resumed();
        expect(c.over(), "just resumed").to.equal(false);
    });

    it("a step of wvCbWorksSteps ends once it has run its time: 2,000 citers on a fake clock; the works are the one-call works (citing.3)", () => {
        // The step count (WORKS_STEP) is kept: a step ALSO ends once it has run its time,
        // so a caller's slices keep their shape. A FAKE clock, never the machine's: each
        // lookup advances it 0.1 ms. The real-time check stays in Zotero (citing-pass.spec.js).
        let t = 0;
        const clk = wvStepClock(WV_STEP_MS, () => t);
        const items = new Map<number, WvCbWorkItem>();
        const ix = wvCbIndexNew();
        for (let i = 0; i < 2000; i++) {
            const id = 5000000 + i;
            items.set(id, { id, lib: 1, title: "synthetic citer " + i, ct: "syntheticciter" + i, dois: ["10.9999/s-" + i], first: "citer", year: String(1990 + (i % 35)) });
            wvCbPut(ix, 6000000 + i, { s: "ft:1:1", src: "ft", p: id, l: 1, g: 1, c: [[0, 5]] });
        }
        const g = wvCbWorksSteps(ix, 5, (id) => { t += 0.1; return items.get(id); }, 1, 1, undefined, clk);
        const durs: number[] = [];
        let r;
        for (;;) {
            const t0 = t;
            r = g.next();
            durs.push(t - t0);
            if (r.done) break;
        }
        // At most one check period (16 turns of 0.1) past the budget; some steps ended by the clock.
        expect(Math.max(...durs), "the longest step, fake ms (" + durs.length + " steps)").to.be.at.most(WV_STEP_MS + 16 * 0.1 + 1e-9);
        expect(durs.filter((d) => d >= WV_STEP_MS).length, "steps ended by the clock").to.be.above(0);
        expect(JSON.stringify(r.value)).to.equal(JSON.stringify(wvCbWorks(ix, 5, (id) => items.get(id), 1, 1)), "the same works, in the same order");
    });
});

describe("lib/ref-citedby -- the title of a Chinese entry", () => {
    it("is what stands before its type mark, not its authors, nor its journal", () => {
        for (const [t, want] of [["[6] 奎艾达, 满林. 基于PIV的液滴内部流动测量[J]. 试验学报, 2012, 30(3): 31-40.", "基于piv的液滴内部流动测量"],
            ["[4] 奎艾达, 满林德, 欧阳满, 等. 液膜破裂[J]. 试验学报, 2011, 29(2): 21-30.", "液膜破裂"], ["[5] 奎艾达，满林．液滴 撞击3.5 mm液膜[D]．北京：某大学，2010．", "液滴撞击35mm液膜"],
            ["[7] 奎艾达,满林.液膜的破裂过程[J/OL].试验学报,2011.", "液膜的破裂过程"]]) expect(wvCbEntryKeys(t)[2], t).to.equal(want);
        expect(wvCbEntryKeys("[8] QUILL A, TAMSEN O. Drops falling on cold walls[J]. J. Tests, 2011, 2: 3-4.")[2]).to.equal("dropsfallingoncoldwalls");
    });
});

describe("lib/ref-citedby -- a volume's contents after the references", () => {
    it("are cut off for a review whose name holds commas too", () => {
        for (const name of ["Fluid Mechanics", "Ecology, Evolution, and Systematics", "Control, Robotics, and Autonomous Systems"]) {
            const t = Array.from({ length: 60 }, (_x, i) => "Drops fall on films in case " + i + " and spread there.").join("\n")
                + "\nReferences\nQuill A. 2001. Drops on walls. J. Test 1:1-9\nTansley B. 2002. Films on walls. J. Test 2:1-9\nAnnual Review of " + name + "\nVolume 45, 2014\nContents\nFlows of dense media\nOrvil Tamsen 1\n";
            const { regions } = wvCbRun(wvCbSectionsSteps(t));
            expect(regions.map(([a, b]) => t.slice(a, b).trim().slice(-10)), name).to.deep.equal(["Test 2:1-9"]);
        }
    });
});

describe("lib/ref-citedby -- papers of one title", () => {
    const of = (...its: Array<[first: string, year: string, doi?: string]>) => {
        const T = "introductiontothespecialissue", ix = wvCbIndexNew();
        const items = new Map(its.map(([first, year, doi], i) => [i + 1, { id: i + 1, lib: 1, title: T, ct: T, dois: doi ? [doi] : [], first, year, type: "journalArticle" }]));
        its.forEach((_x, i) => wvCbPut(ix, 101 + i, { s: "ft:1:1", src: "ft", p: i + 1, l: 1, g: 1, c: [[0, 50]] }));
        return wvCbRun(wvCbWorksSteps(ix, 50, (id) => items.get(id) || null, 1, 1)).map((w) => w.ids.join("+")).sort();
    };
    it("two authors' papers are not joined by a third that names neither author nor year", () => {
        expect(of(["quill", "2012"], ["", ""], ["tansley", "2015"])).to.deep.equal(["1+2", "3"]);
        expect(of(["quill", "2012"], ["", "2012"], ["quill", ""])).to.deep.equal(["1+2+3"]);
    });
    it("a copy of one of two joined by their DOI is still theirs, though the other names another author", () => {
        expect(of(["quill", "2012", "10.9999/a"], ["quil", "2012", "10.9999/a"], ["quill", "2012"])).to.deep.equal(["1+2+3"]);
    });
});

describe("lib/ref-citedby -- a Chinese title the line cut", () => {
    const k = wvCbItemKeys({ title: "液滴撞击薄液膜的试验研究", ct: "液滴撞击薄液膜的试验研究", dois: [], first: "奎艾达", year: "2010" });
    const may = (...entries: string[]) => wvCbMayCite(wvCbFilterOfEntries(entries), k);
    it("is foreseen by the filter, cut once or twice", () => {
        expect(may("[2] 奎艾达, 满林. 液滴撞击薄液膜的试验研究[J]. 试验学报, 2010, 28(1): 10-20.")).to.equal(true);
        expect(may("[2] 奎艾达, 满林. 液滴撞击薄 液膜的试验研究[J]. 试验学报, 2010, 28(1): 10-20.")).to.equal(true);
        expect(may("[2] 奎艾达, 满林. 液滴撞 击薄液膜 的试验研究[J]. 试验学报, 2010, 28(1): 10-20.")).to.equal(true);
        expect(may("[2] 奎艾达, 满林. 液滴撞击厚 液膜的试验研究[J]. 试验学报, 2010, 28(1): 10-20."), "another title").to.equal(false);
    });
});

describe("lib/ref-citedby -- wvCbMayCite(), rule by rule", () => {
    const may = (o: { title: string; first: string; year: string; dois?: string[]; axs?: string[]; vps?: string[] }, ...entries: string[]) =>
        wvCbMayCite(wvCbFilterOfEntries(entries), wvCbItemKeys({ ct: wvRefCompact(o.title), dois: [], ...o }));
    const FM = { title: "Fluid mechanics", first: "orme", year: "1987" };
    it("a short title wants its author, and all its words", () => {
        expect(may(FM, "[3] P. Quill and I. Tansley, Fluid Mechanics (Nowhere Press, 1987).")).to.equal(false);
        // Its author and year, one word of two, another volume and page.
        expect(may({ ...FM, vps: ["96|124501"] }, "[3] A. Orme, Theory of fluid films (Nowhere Press, 1987).")).to.equal(false);
    });
    it("another form of the title wants the item's year", () => {
        const it2 = { title: "Fluid mechanics of thin films", first: "quill", year: "2004" };
        expect(may(it2, "[2] A. Quill, Mechanics of thin films, J. Tests 3, 1 (1999).")).to.equal(false);
        expect(may(it2, "[2] A. Quill, Mechanics of thin films, J. Tests 3, 1 (2004).")).to.equal(true);
    });
    it("a DOI or an arXiv number wants the author or a near year", () => {
        const lime = { title: "Lime cover of the old dead", first: "quill", year: "1987" };
        const d = "[4] B. Other, Salt marsh birds, J. Nowhere 3, 5 (1999). doi:10.9999/nowhere.77", a = "[5] B. Other, Salt marsh birds, arXiv:2101.00001 (1999).";
        const dois = wvRefDOIs(d), axs = wvRefArxivIds(a);
        expect([dois.length, axs.length], "fixture").to.deep.equal([1, 1]);
        expect(may({ ...lime, dois }, d)).to.equal(false);
        expect(may({ ...lime, axs }, a)).to.equal(false);
    });
    it("a title of one word: the word and the author, no year needed", () => {
        const one = { title: "Turbulence", first: "orme", year: "1975" };
        expect(may(one, "[8] J. Orme, Turbulence (Nowhere Press, New York).")).to.equal(true);
        expect(may(one, "[8] J. Orme, Splitting of drops, J. Tests 3, 1 (1955).")).to.equal(false);
        expect(may(one, "[8] B. Quill, Salt marsh birds, J. Tests 3, 1 (1955).")).to.equal(false);
    });
    it("a title with no word to ask: the author and the year", () => {
        const num = { title: "1851", first: "orme", year: "1949" };
        expect(may(num, "[1] A. Quill, Drops on films, J. Tests 3, 1 (1999).")).to.equal(false);
        expect(may(num, "[1] G. Orme (1949), 1851. Nowhere Press.")).to.equal(true);
    });
    it("a title the entry stops inside of: its first pairs, with author and year", () => {
        const long = { title: "Inverse sliding effect: levitating drops on liquid nitrogen", first: "quill", year: "2016" };
        expect(may(long, "[5] A. Quill, Inverse sliding effect: levitating ... (2016).")).to.equal(true);
        expect(may(long, "[5] B. Orme, Inverse sliding effect: levitating ... (1999).")).to.equal(false);
    });
});

describe("lib/ref-citedby -- the full text's list ends at the appendix (a thesis, MJT 2026-12-27)", () => {
    const BODY = "Some text about rain on the roofs of a town, and of what the wind does.\n";
    const long = BODY.repeat(2400), short = BODY.repeat(40);
    const by = (names: string[], what: string) => names.map((n, k) => `${n}, A. B. (200${k}). ${what} of a town. Journal of Rain, ${k + 3}, 10–20.`);
    const refs = by(["Alder", "Birch", "Cole", "Dunn", "Yew"], "Rain on the roofs"), own = by(["Fox", "Gale", "Holm", "Reed"], "Snow on the roads");
    const code = "143 GfsBox { step = 0.01 start = 0.02 end = 0.03 }\n144 binary = 1 format = gfs }\n145 # Boundary conditions\n";
    const read = (t: string) => wvCbTextEntries(t).entries;
    const names = (t: string) => read(t).map((e) => /^\p{Lu}\p{Ll}+/u.exec(e)?.[0] || "?").join(" ");
    it("a long text and a short one: nothing of what stands in the appendices", () => {
        expect(long.length).to.be.above(150000);
        for (const body of [long, short]) {
            expect(read(body + "References\n" + refs.join("\n") + "\nAppendices\nAppendix A. Numerical simulations\n" + code + BODY.repeat(20) + "Appendix B. Publications\n" + own.join("\n"))).to.deep.equal(refs);
        }
    });
    it("in the six languages, and where only the page's running head says so", () => {
        for (const h of ["Appendix", "APPENDICES", "Appendix A", "Appendix A Drops", "Appendix B. Publications and conferences 157", "158 Appendix B. Publications and conferences", "Annexe 1 : Gouttes", "Annexes", "Anhang A: Tropfen", "Apéndice A", "Anexo 1", "Appendice A", "Allegato 1", "附录A 液滴"]) {
            expect(names(long + "References\n" + refs.join("\n") + "\n" + h + "\n" + code + BODY.repeat(9)), h).to.equal("Alder Birch Cole Dunn Yew");
        }
    });
    it("the author's own works, when the appendix's title or the line under it says so", () => {
        for (const h of ["Appendix B. Publications and conferences 157", "158 Appendix B. Publications and conferences", "Appendix B\nList of publications", "Annexe 1 : Publications", "Anhang B: Eigene Veröffentlichungen", "Anexo 1: Publicaciones"]) {
            expect(names(long + "References\n" + refs.join("\n") + "\n" + h + "\n" + own.join("\n")), h).to.equal("Alder Birch Cole Dunn Yew");
        }
    });
    it("works again after a bare appendix line stay, in any order and however their authors are written", () => {
        const all = ["Holm, H.", "Alder, A.", "Reed, R.", "Cole, C."], next: Array<(k: number) => string> = [(k) => ["Yarn, Y.", "Birch, B.", "Elm, E."][k], (k) => ["Yarn Y", "Birch B", "Elm E"][k], (k) => ["Y. Yarn", "B. Birch", "E. Elm"][k],
            (k) => ["Yves Yarn", "Bea Birch", "Eva Elm"][k], (k) => ["de Gand, G.", "van Fall, F.", "Łuk, L."][k], (k) => ["———.", "Dorn Survey Office", "Elm Reed, E."][k], (k) => ["Гало, Г.", "Дунин Д. Е.", "Øst, O."][k]];
        const ref = (n: string, k: number) => `${n} (200${k}). Rain on the roofs of town q${"abcdefg"[k]}z. Journal of Rain, ${k + 3}, 10–20.`;
        for (const f of next) for (const many of [1, 3]) for (const h of ["Appendix A", "Appendix A. Drops"]) {
            const got = read(short + "References\n" + all.map(ref).join("\n") + "\n" + h + "\n" + Array.from({ length: many }, (_x, k) => ref(f(k), k + 4)).join("\n")).join(" ");
            for (let k = 0; k < many; k++) expect(got, f(k) + " " + h).to.contain("q" + "efg"[k] + "z");
        }
    });
    it("a chapter's list, its own appendix, then \"References\" again: both lists", () => {
        for (const body of [long, short]) {
            expect(names(body + "References\n" + refs.join("\n") + "\nAppendix A. Drops\n" + BODY.repeat(20) + "References\n" + own.join("\n")), String(body.length)).to.equal("Alder Birch Cole Dunn Yew Fox Gale Holm Reed");
        }
    });
    it("an appendix before the list, or named in a contents page, ends nothing", () => {
        expect(names(short + "Appendix A. Drops\n" + BODY.repeat(5) + "References\n" + refs.join("\n"))).to.equal("Alder Birch Cole Dunn Yew");
        const toc = "Contents\nReferences\nAppendix A. Drops\n";
        expect(names(BODY.repeat(200) + toc + long + "References\n" + refs.join("\n"))).to.match(/Alder Birch Cole Dunn Yew$/);
    });
    it("a numbered list that goes on after such a line is one list", () => {
        const n = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_x, k) => `[${from + k}] A. Quill, Drop number ${from + k}, J. Tests ${from + k}, 5 (2001).`).join("\n");
        for (const body of [long, short]) expect(read(body + "References\n" + n(1, 5) + "\nAppendix A. Supplementary data\n" + n(6, 10))).to.have.length(10);
        expect(read(short + "References\n" + n(1, 5) + "\nAppendix A. Publications\n" + BODY + n(1, 4))).to.have.length(5);
    });
    it("a sentence or a reference that starts with the word ends nothing", () => {
        for (const t of ["Appendix A gives the rates for all the towns,", "Appendix, B. C. (2009). Rain on roads. Journal of Rain, 2, 10–20.", "Annex Press, Oslo, 2009.", "Appendix B, 12–14.", "Annex Press", "Annexe II regulations", "Annex BH, Reed RS. Growth of drops on"]) {
            expect(names(short + "References\n" + refs.join("\n") + "\n" + t + "\n" + own.join("\n")), t).to.match(/Alder Birch Cole Dunn Yew (?:\S+ )*Fox Gale Holm Reed$/);
        }
    });
    it("a title's line that starts with the word: the entry and those after it stay", () => {
        for (const w of ["Appendix Vergiliana", "Appendix Vermiformis in Children", "Annex VI Regulations", "Anhang Technische Regeln", "Annexe II", "Anexo Técnico", "Appendix A", "Annex I to Regulation (EU) on rain"]) {
            const wrapped = "Tullo, R. (2001). The minor poems of the\n" + w + "\nand their readers. Classic Rain 12, 33–40.";
            const got = read(short + "References\n" + refs.join("\n") + "\n" + wrapped + "\n" + own.join("\n"));
            expect(got.join(" "), w).to.contain("and their readers. Classic Rain 12, 33–40.");
            expect(got.join(" "), w).to.contain(own[3]);
        }
    });
    it("a list inside an appendix, its running head on the next page", () => {
        for (const h of ["Appendix B. Works", "Appendix"]) for (const body of [short, long]) {
            expect(names(body + h + "\nReferences\n" + refs.join("\n") + "\n\f158 " + h + "\n" + own.join("\n")), h).to.equal("Alder Birch Cole Dunn Yew Fox Gale Holm Reed");
        }
    });
    it("a numbered list that goes on, a number lost, far on, bare, or after a page's end", () => {
        const e = (k: number, l = `[${k}] `) => `${l}A. Quill, Drop number ${k}, J. Tests ${k}, 5 (2001).`;
        const all = (to: number, from: number, sep: string, l?: (k: number) => string) => read(short + "References\n" + [1, 2, 3, 4].slice(0, to).map((k) => e(k, l && l(k))).join("\n") + "\nAppendix" + sep + [0, 1, 2, 3, 4].map((k) => e(from + k, l && l(from + k))).join("\n")).join(" ");
        for (const got of [all(4, 5, "\f"), all(4, 6, "\n"), all(4, 5, "\n", (k) => k + " ")]) expect(got).to.contain("J. Tests 9, 5 (2001)");
    });
    it("a list by author that goes on in the alphabet, whatever stands around the line", () => {
        const a = by(["Alder", "Birch", "Cole", "Dunn"], "Rain on the roofs");
        for (const x of ["\nAppendix A\n", "\nAppendix A. Drops\n", "\n\f158 Appendix B. Works\n", "\nAppendix A\nTown 1 2 3\nField 4 5 6\n"]) expect(names(short + "References\n" + a.join("\n") + x + own.join("\n")), x).to.match(/^Alder Birch Cole Dunn (?:\S+ )*Fox Gale Holm Reed$/);
    });
    it("works again, written as the list's own entries are, stay whatever their style", () => {
        const first = "Anna Bea Carl Dora Eva Finn Gus Hugo".split(" "), sur = "Holm Alder Reed Cole Yarn Birch Vane Dunn".split(" ");
        const styles = [(k: number) => `${first[k]} ${sur[k]}. Rain on roof q${k}z. Journal of Rain ${k + 3}, 200${k}.`, (k: number) => `${sur[k].toUpperCase()} (${first[k][0]}.), Rain on roof q${k}z, Journal of Rain ${k + 3}, 200${k}.`,
            (k: number) => `[${sur[k].slice(0, 3)}0${k}] ${first[k]} ${sur[k]}. Rain on roof q${k}z. Journal of Rain ${k + 3}, 200${k}.`];
        for (const f of styles) {
            const all = Array.from({ length: 8 }, (_x, k) => f(k)), got = read(short + "References\n" + all.slice(0, 4).join("\n") + "\nAppendix A\n" + all.slice(4).join("\n")).join(" ");
            for (let k = 0; k < 8; k++) expect(got, f(k)).to.contain("q" + k + "z");
        }
    });
    it("a numbered list, then an appendix that cites it", () => {
        const n = [1, 2, 3, 4, 5].map((k) => `[${k}] A. Quill, Drop number ${k}, J. Tests ${k}, 5 (2001).`).join("\n");
        expect(read(short + "References\n" + n + "\nAppendix A\nAs shown in [3] the film drains. " + BODY.repeat(5))).to.have.length(5);
    });
    it("many such lines, or many empty ones, take no time", () => {
        const n = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_x, k) => `[${from + k}] A. Quill, Drop ${from + k}, J. Tests ${from + k}, 5 (2001).`);
        const t = short + "References\n" + n(1, 600).join("\nAppendix A" + "\n".repeat(60));
        const t0 = performance.now();
        expect(read(t).length).to.be.above(500);
        expect(performance.now() - t0).to.be.below(1500);
    });
    it("many short lines before many such lines: no long step", function () {
        this.timeout(20000);   // five runs of the whole text, some 2 s together
        const head = [1, 2, 3, 4].map((k) => `PELT${"ABCD"[k - 1]} (A.), Rain on roof ${k}, Journal of Rain ${k}, 200${k}.`).join("\n"), t = short + "References\n" + head + "\n" + ("1999)\n".repeat(100) + "Appendix A\n").repeat(200);
        read(t);
        expect(longestStep(() => wvCbSectionsSteps(t))).to.be.below(15);
    });
    it("works with no year, no page and no initials are kept in a list by author and year", () => {
        const films = Array.from({ length: 12 }, (_x, k) => `Roberta Tullo and Marcus Pell, invented films of kind ${"ABCDEFGHIJKL"[k]} between plates, manuscript in preparation, Nowhere.`);
        const got = read(short + "References\n" + refs.join("\n") + "\n" + films.join("\n")).join(" ");
        for (const f of films) expect(got).to.contain(f.slice(0, 60));
    });
    it("running prose after a list by author and year is no entry", () => {
        const prose = "The drops spread on the wall and the wind takes them away. ".repeat(60);
        const got = read(short + "References\n" + refs.join("\n") + "\n" + prose);
        expect(got.slice(0, 4)).to.deep.equal(refs.slice(0, 4));
        expect(got).to.have.length(5);
    });
    it("... while a list whose entries ran together keeps them all", () => {
        const run = Array.from({ length: 30 }, (_x, k) => `Kade B. C. and Lorn D. E. ${1960 + k} rain on roof ${k} and its edge; Oslo Papers ${k}, 1–9`).join(". ");
        const all = read(short + "References\n" + refs.join("\n") + "\n" + run).join(" ");
        for (let k = 0; k < 30; k++) expect(all).to.contain("rain on roof " + k + " and");
    });
});

describe("lib/ref-citedby -- a list with long blank runs in it", () => {
    const n = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_x, k) => `[${from + k}] A. Quill, Drop number ${from + k}, J. Tests ${from + k}, 5 (2001).`);
    const by = ["Alder", "Birch", "Cole", "Dunn", "Yew"].map((w, k) => `${w}, A. B. (200${k}). Rain on the roofs of a town. Journal of Rain, ${k + 3}, 10–20.`);
    const blanks = ["\n", " ", " \n", "\n\f"].map((b) => b.repeat(100000 / b.length));
    it("is cut in short steps: 100,000 blank characters after it", () => {
        for (const l of [n(1, 9), by]) for (const b of blanks) {
            const t = l.join("\n") + b;
            expect(wvCbRun(wvCbChunksSteps(t))).to.deep.equal(l);
            // Some 500 ms each before; the bound is 15 in Zotero, wide here for a busy machine.
            expect(longestStep(() => wvCbChunksSteps(t)), JSON.stringify(b.slice(0, 2))).to.be.below(100);
        }
    });
    it("is found in a short time, wherever it stands, and its text has every entry", () => {
        const body = "Some text about rain on the roofs of a town.\n".repeat(200);
        for (const b of ["\n", " \n", "\n\f"]) {
            const t = body + "References\n" + n(1, 9).join("\n") + b.repeat(400000 / b.length), at = performance.now();
            expect(wvCbTextEntries(t).entries, JSON.stringify(b)).to.deep.equal(n(1, 9));
            expect(performance.now() - at, JSON.stringify(b)).to.be.below(1000);
        }
    });
    it("and between two entries: a line's end stays one", () => {
        for (const b of ["\n".repeat(500), " ".repeat(500) + "\n", "\n" + " ".repeat(500)]) {
            expect(wvCbRun(wvCbChunksSteps(n(1, 4).join("\n") + b + n(5, 9).join("\n")))).to.deep.equal(n(1, 9));
            expect(wvCbRun(wvCbChunksSteps([...by.slice(0, 3)].join("\n") + b + by.slice(3).join("\n")))).to.deep.equal(by);
        }
    });
});
