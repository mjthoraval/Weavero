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
import { expect } from "chai";
import {
    wvCbIndexNew, wvCbPut, wvCbDrop, wvCbCiters, wvCbEntryOf, wvCbShardOf, wvCbShardDoc, wvCbShardLoad, wvCbFilterOf, wvCbFilterHas,
    wvCbFilterEncode, wvCbFilterDecode, wvCbFilterOfEntries, wvCbItemKeys, wvCbMayCite, wvCbEntryKeys, wvCbTextEntries, wvCbChunks, WvCbTokenSink,
    wvCbWorksSteps, wvCbWorks, WV_STEP_MS, wvStepClock, wvCbUnsure,
} from "../../src/lib/ref-citedby";
import type { WvCbWorkItem } from "../../src/lib/ref-citedby";
import type { WvCbRec } from "../../src/lib/ref-citedby";
import { wvRefIndexNew, wvRefIndexPut, wvRefMatch } from "../../src/lib/ref-match";
import type { WvRefItem } from "../../src/lib/ref-match";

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
