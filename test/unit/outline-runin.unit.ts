// Node-tier unit tests for src/lib/outline-build.ts, rule 2.15: numbered run-in
// headings (plan work/citefind-plan-2026-12-04.md section 6; MJT's case 2,
// Billingham 2005, SIAM J. Appl. Math. 66(2), KLAIR2XT: every section heading
// is a paragraph whose first run is bold -- "1. Introduction. In the time
// since..." -- and the extracted outline had only "Appendix. ..." and
// "REFERENCES"). Plain Node via `npm run test:unit`, no Zotero.
//
// The SIAM fixture below is synthetic text on the real pack's shape, read from
// MJT's structure cache on 2026-12-04 (read-only, outside Zotero): the block
// indexes, pages, block types, the leads' style runs and the leads' own words;
// the paragraphs' bodies are filler.
import { expect } from "chai";
import { wvOlLead, wvOlRunIns, wvOlSectionLabel, wvOlRunInChain, wvOutlineBuild, wvOlGlyphWidths, wvOlCharBoxes, wvOlItems, wvOlNorm } from "../../src/lib/outline-build";
import type { WvOlBlock, WvOlNode } from "../../src/lib/outline-build";
import { wvOutlineFromSdt } from "../../src/lib/outline-sdt";

const BODY = "the text of the paragraph goes on well past forty characters, as a real paragraph does.";
const flat = (tree: WvOlNode[]): Array<[string, number]> => { const o: Array<[string, number]> = []; const w = (l: WvOlNode[], d: number) => { for (const n of l || []) { o.push([n.title, d]); w(n.items, d + 1); } }; w(tree, 0); return o; };
const pagesOf = (n: number) => Array.from({ length: n }, () => ({ viewRect: [0, 0, 612, 792] }));

/** A paragraph node as the structure data holds it: runs with their style ("b", "i", "bi", "" plain). */
type Run = [string, string];
const para = (runs: Run[]) => ({
    type: "paragraph",
    content: runs.map(([style, text]) => ({ text, ...(style ? { style: { ...(style.includes("b") ? { bold: true } : {}), ...(style.includes("i") ? { italic: true } : {}) } } : {}) })),
});

/** A summarized paragraph block with its lead-in (what lib/outline-sdt.ts hands the builder). */
const runInBlock = (i: number, page: number, lead: string, style = "b", body = BODY): WvOlBlock => ({
    i, type: "paragraph", text: lead + " " + body, pageRects: [[page, 72, 400, 540, 440]], lead, leadStyle: style, line: [page, 72, 431, 540, 440],
});
const filler = (i: number, page: number): WvOlBlock => ({ i, type: "paragraph", text: "Body text " + i + " " + BODY, pageRects: [[page, 72, 300, 540, 340]] });
const headingBlock = (i: number, page: number, text: string): WvOlBlock => ({ i, type: "heading", text, pageRects: [[page, 72, 600, 540, 612]] });

/** `n` blocks; `known` {i: block}; the others filler on the page of the block before them. */
function doc(n: number, known: Record<number, WvOlBlock>): WvOlBlock[] {
    const out: WvOlBlock[] = [];
    let page = 0;
    for (let i = 0; i < n; i++) {
        const b = known[i];
        if (b) { page = (b.pageRects as number[][])[0][0]; out.push(b); }
        else out.push(filler(i, page));
    }
    return out;
}

describe("lib/outline-build -- rule 2.15: a bold lead goes on over bold-italic maths (a)", () => {
    it("SIAM 3: '3. Asymptotic solution for' + bold-italic 't' + '1: Structure and matching.'", () => {
        const L = wvOlLead(para([["b", "3. Asymptotic solution for"], ["", " "], ["bi", "t"], ["", " "], ["b", "1: Structure and matching."], ["", " "], ["", "We will now construct the small time asymptotic solution."]]));
        expect(L.lead).to.equal("3. Asymptotic solution for t 1: Structure and matching.");
        expect(L.style).to.equal("b");
    });
    it("SIAM 7.1: bold, bold-italic, bold again, then the plain body", () => {
        const L = wvOlLead(para([["b", "7.1. Inner solution for"], ["", " "], ["bi", "−y"], ["b", "0"], ["b", "̄ 1."], ["", " "], ["", "We seek to solve (7.9) to (7.15)."]]));
        expect(L.lead).to.equal("7.1. Inner solution for −y0̄ 1.");
        expect(L.style).to.equal("b");
    });
    it("a lead that starts bold-italic still stops at the change of style (the 2.8 case 'P =')", () => {
        const L = wvOlLead(para([["bi", "P ="], ["", " "], ["b", "= plate aspect ratio"], ["", " and the rest."]]));
        expect(L.lead).to.equal("P =");
        expect(L.style).to.equal("bi");
    });
    it("a bold lead stops at an italic (not bold) run, as before", () => {
        const L = wvOlLead(para([["b", "Methods"], ["", " "], ["i", "in vivo"], ["", " were used."]]));
        expect(L.lead).to.equal("Methods");
    });
    it("a bold lead stops at the plain body, as before", () => {
        const L = wvOlLead(para([["b", "1. Introduction."], ["", " "], ["", "In the time since Keller and Miksis [2]"]]));
        expect(L.lead).to.equal("1. Introduction.");
    });
});

describe("lib/outline-build -- rule 2.15: section labels (b, critique B9)", () => {
    // [text, heading?, expected parts or null, rest]
    const rows: Array<[string, boolean, string[] | null, string]> = [
        ["1. Introduction.", false, ["1"], "Introduction."],
        ["3.1. Leading order equations.", false, ["3", "1"], "Leading order equations."],
        ["2.1 Methods.", false, ["2", "1"], "Methods."],
        ["4.2.3. Fine points.", false, ["4", "2", "3"], "Fine points."],
        ["A.1. Drops.", false, ["A", "1"], "Drops."],
        ["A.1 Drops.", false, ["A", "1"], "Drops."],
        ["A. Proofs.", false, ["A"], "Proofs."],
        ["A study of the flow.", false, null, ""],
        ["A Study of the flow", true, null, ""],
        ["2 Methods.", false, null, ""],
        ["2 Methods", true, ["2"], "Methods"],
        ["2005. Smith and Jones.", false, null, ""],
        ["1.Introduction.", false, null, ""],
        ["Introduction.", false, null, ""],
        ["IV. Results.", false, null, ""],
        ["a. Lower case.", false, null, ""],
    ];
    for (const [t, heading, want, rest] of rows) {
        it(JSON.stringify(t) + (heading ? " (heading)" : "") + " -> " + JSON.stringify(want), () => {
            const got = wvOlSectionLabel(t, heading);
            if (want == null) expect(got).to.equal(null);
            else { expect(got && got.num).to.deep.equal(want); expect(got && got.rest).to.equal(rest); }
        });
    }
});

describe("lib/outline-build -- rule 2.15: which leads wvOlRunIns takes (b, c)", () => {
    const leads: Array<[string, boolean, string[] | null, string]> = [
        ["1. Introduction.", true, ["1"], "a label, then one word"],
        ["8. Conclusions.", true, ["8"], "a label, then one word"],
        ["4. Solution of the outer problem.", true, ["4"], "RUNIN_STOP's 'solution' in a phrase, after a label"],
        ["5. Problem formulation.", true, ["5"], "RUNIN_STOP's 'problem' in a phrase, after a label"],
        ["3. Asymptotic solution for t 1: Structure and matching.", true, ["3"], "the lead joined over bold-italic"],
        ["2. Proof.", false, null, "the environment form after a label"],
        ["3. Theorem 2.1 (Main).", false, null, "the environment form after a label: a number"],
        ["4. Remark (on scales).", false, null, "the environment form after a label: a bracket"],
        ["Theorem 2.1 (Main).", false, null, "unlabelled: today's stop list"],
        ["Proof.", false, null, "unlabelled, one word"],
        ["Solution of the outer problem.", false, null, "unlabelled: today's stop list, unchanged"],
        ["A study of the flow.", true, null, "not a label (B9): today's unlabelled test"],
        ["1. lower case start.", false, null, "the capital test runs after the label"],
        ["2.1. 12 34 56 78.", false, null, "the letter-ratio test runs after the label"],
        ["1.", false, null, "a label and nothing after it"],
        ["Samples.", false, null, "unlabelled, one word"],
        ["the drop fell slowly.", false, null, "unlabelled, no capital"],
        ["Re 120 We 340.", false, null, "too few letters"],
        ["How the small drops of the second tank move when the pump is off all day.", false, null, "16 words"],
        ["2. How the small drops of the second tank move when the pump is off all day.", false, null, "a label and 16 words"],
        ["A. Proof.", true, ["A"], "a letter label keeps the unlabelled tests"],
    ];
    for (const [lead, taken, num, why] of leads) {
        it(JSON.stringify(lead) + " -> " + (taken ? "taken" : "refused") + " (" + why + ")", () => {
            const got = wvOlRunIns([runInBlock(5, 0, lead)], undefined, undefined, pagesOf(3));
            expect(got.length).to.equal(taken ? 1 : 0);
            if (taken) expect(got[0].num).to.deep.equal(num);
        });
    }
    it("the body after a labelled lead still needs 40 characters", () => {
        expect(wvOlRunIns([runInBlock(5, 0, "1. Introduction.", "b", "Too short.")], undefined, undefined, pagesOf(3))).to.have.length(0);
    });
    it("captions, front matter, a lone em dash, a running header, the reference list, bold-italic: none", () => {
        const dash = (i: number, head: string, type = "paragraph"): WvOlBlock => ({ i, type, text: head + "\u2014The drops fall and " + BODY, pageRects: [[0, 72, 400, 540, 440]] });
        const of = (bs: WvOlBlock[], running?: Set<string>, before?: number) => wvOlRunIns(bs, running, before, pagesOf(3)).map((r) => r.title);
        const LONG = "How the small drops of the second tank move when the pump is off all day";
        expect(of([dash(5, "Slow drops"), dash(9, "Fast drops")]), "control").to.deep.equal(["Slow drops", "Fast drops"]);
        expect(of([dash(5, "Slow drops", "caption"), dash(9, "Fast drops", "caption")])).to.deep.equal([]);
        expect(of([dash(5, "Abstract"), dash(9, "Keywords")])).to.deep.equal([]);
        expect(of([dash(5, LONG), dash(9, LONG + " long")])).to.deep.equal([]);
        expect(of([dash(5, "Acknowledgments")])).to.deep.equal([]);
        const a = runInBlock(5, 0, "Sample preparation."), b = runInBlock(9, 1, "Image analysis.");
        expect(of([a, b], new Set([wvOlNorm(b.text)]))).to.deep.equal(["Sample preparation"]);
        expect(of([a, b], undefined, 7)).to.deep.equal(["Sample preparation"]);
        expect(of([runInBlock(5, 0, "Key idea.", "bi")])).to.deep.equal([]);
    });
});

describe("lib/outline-build -- rule 2.15: the numbering chain (d)", () => {
    const c = (i: number, n: string) => ({ i, num: n.split(".") });
    const kept = (cands: Array<{ i: number; num: string[] }>, known: Array<{ i: number; num: string[] }> = []) => [...wvOlRunInChain(cands, known)].sort((a, b) => a - b);
    it("SIAM: 1..8 with 3.1, 4.1, 4.2, 6.1, 7.1, 7.2 all kept; A.1, A.2 without an A refused", () => {
        const cands = [c(8, "1"), c(18, "2"), c(34, "3"), c(39, "3.1"), c(61, "4"), c(79, "4.1"), c(97, "4.2"), c(116, "5"), c(153, "6"), c(175, "6.1"),
            c(200, "7"), c(224, "7.1"), c(237, "7.2"), c(269, "8"), c(272, "A.1"), c(279, "A.2")];
        expect(kept(cands)).to.deep.equal([8, 18, 34, 39, 61, 79, 97, 116, 153, 175, 200, 224, 237, 269]);
    });
    it("a bold list, its items in adjacent blocks, is no section run", () => {
        expect(kept([c(10, "1"), c(11, "2"), c(12, "3")])).to.deep.equal([]);
    });
    it("a list inside a section run: the list goes, the sections stay", () => {
        expect(kept([c(10, "1"), c(20, "2"), c(21, "1"), c(22, "2"), c(30, "3"), c(40, "4")])).to.deep.equal([10, 20, 30, 40]);
    });
    it("fewer than 3 top-level members: nothing", () => {
        expect(kept([c(10, "1"), c(30, "2"), c(35, "2.1")])).to.deep.equal([]);
    });
    it("the longest chain in order: a stray number outside it goes", () => {
        expect(kept([c(5, "7"), c(10, "1"), c(20, "2"), c(30, "3")])).to.deep.equal([10, 20, 30]);
    });
    it("no number twice: a run-in repeating a heading's number goes; the chain counts the headings", () => {
        expect(kept([c(3, "1"), c(20, "2"), c(30, "3")], [c(10, "1")])).to.deep.equal([20, 30]);
        expect(kept([c(20, "2"), c(30, "3"), c(40, "3")], [c(10, "1")])).to.deep.equal([20, 30]);
    });
    it("N.M only under N: after N, before the next top-level member", () => {
        expect(kept([c(10, "1"), c(20, "2"), c(30, "3"), c(35, "2.1")])).to.deep.equal([10, 20, 30]);
        expect(kept([c(10, "1"), c(20, "2"), c(25, "2.1"), c(27, "2.1.1"), c(28, "2.2.1"), c(30, "3")])).to.deep.equal([10, 20, 25, 27, 30]);
    });
    it("sub-sections under numbered headings (the headings make the chain)", () => {
        expect(kept([c(15, "1.1"), c(25, "2.1"), c(26, "2.2")], [c(10, "1"), c(20, "2"), c(30, "3")])).to.deep.equal([15, 25, 26]);
    });
    it("A.1 kept under a lettered A (a heading or a letter run-in)", () => {
        expect(kept([c(10, "1"), c(20, "2"), c(30, "3"), c(45, "A.1"), c(50, "A.2")], [c(40, "A")])).to.deep.equal([10, 20, 30, 45, 50]);
    });
});

describe("lib/outline-build -- rule 2.15 on the SIAM paper (KLAIR2XT's shape)", () => {
    const TITLE = "THE INITIAL SURFACE TENSION–DRIVEN FLOW OF A WEDGE OF VISCOUS FLUID∗";
    const META = { title: "The Initial Surface Tension–Driven Flow of a Wedge of Viscous Fluid", creators: [{ lastName: "Billingham", firstName: "J." }] };
    const LEADS: Record<number, [number, string, string?]> = {
        4: [0, "Abstract."], 5: [0, "Key words."], 6: [0, "AMS subject classifications."], 7: [0, "DOI."],
        8: [0, "1. Introduction."], 10: [0, "∗", "i"], 12: [0, "†", "i"],
        18: [1, "2. The initial/boundary value problem."],
        34: [2, "3. Asymptotic solution for t 1: Structure and matching."],
        39: [2, "3.1. Leading order equations and matching conditions."],
        61: [4, "4. Solution of the outer problem."],
        79: [5, "4.1. The slender wedge, α 1."],
        97: [6, "4.2. Numerical solutions."],
        116: [8, "5. Solution of the inner problem."],
        150: [11, "α → π", "i"],
        153: [12, "6. Asymptotic solution of the inner problem for α 1."],
        175: [13, "6.1. Inner-inner region."],
        200: [15, "7. Asymptotic solution of the inner problem for π − α 1."],
        224: [17, "7.1. Inner solution for −y0̄ 1."],
        237: [18, "7.2. The inner-inner region for π − α = 1."],
        269: [21, "8. Conclusions."],
        271: [21, "Appendix. Inapplicability to the coalescence of drops and bubbles."],
        272: [21, "A.1. Drops."],
        279: [22, "A.2. Bubbles."],
    };
    function siam(): WvOlBlock[] {
        const known: Record<number, WvOlBlock> = { 2: headingBlock(2, 0, TITLE), 283: headingBlock(283, 22, "REFERENCES") };
        // The front matter's short leads: their paragraphs are short too (the pack's lengths).
        const short: Record<number, string> = { 6: "35C20, 76D45", 7: "10.1137/050622419" };
        for (const [i, [page, lead, style]] of Object.entries(LEADS)) {
            known[Number(i)] = runInBlock(Number(i), page, lead, style || "b", short[Number(i)] || BODY);
        }
        return doc(300, known);
    }
    const CAT = [{ title: TITLE, ref: [2], children: [] }, { title: "REFERENCES", ref: [283], children: [] }];
    const WANT: Array<[string, number]> = [
        ["1. Introduction", 0], ["2. The initial/boundary value problem", 0], ["3. Asymptotic solution for t 1: Structure and matching", 0],
        ["3.1. Leading order equations and matching conditions", 1], ["4. Solution of the outer problem", 0], ["4.1. The slender wedge, α 1", 1],
        ["4.2. Numerical solutions", 1], ["5. Solution of the inner problem", 0], ["6. Asymptotic solution of the inner problem for α 1", 0],
        ["6.1. Inner-inner region", 1], ["7. Asymptotic solution of the inner problem for π − α 1", 0], ["7.1. Inner solution for −y0̄ 1", 1],
        ["7.2. The inner-inner region for π − α = 1", 1], ["8. Conclusions", 0],
        ["Appendix. Inapplicability to the coalescence of drops and bubbles", 0], ["REFERENCES", 0],
    ];
    it("16 entries: sections 1-8 at the top, 3.1, 4.1, 4.2, 6.1, 7.1, 7.2 under them, Appendix and REFERENCES at the top", () => {
        const got = flat(wvOutlineBuild(CAT, siam(), pagesOf(23), META));
        expect(got).to.deep.equal(WANT);
        expect(got.length).to.equal(16);
    });
    it("from the raw structure nodes (wvOutlineFromSdt): the leads' style runs give the same 16 entries", async () => {
        const runsOf: Record<number, Run[]> = {
            34: [["b", "3. Asymptotic solution for"], ["", " "], ["bi", "t"], ["", " "], ["b", "1: Structure and matching."]],
            79: [["b", "4.1. The slender wedge,"], ["", " "], ["bi", "α"], ["", " "], ["b", "1."]],
            153: [["b", "6. Asymptotic solution of the inner problem for"], ["", " "], ["bi", "α"], ["", " "], ["b", "1."]],
            200: [["b", "7. Asymptotic solution of the inner problem for"], ["", " "], ["bi", "π − α"], ["", " "], ["b", "1."]],
            224: [["b", "7.1. Inner solution for"], ["", " "], ["bi", "−y"], ["b", "0"], ["b", "̄ 1."]],
            237: [["b", "7.2. The inner-inner region for"], ["", " "], ["bi", "π − α"], ["", " "], ["b", "= 1."]],
        };
        const raw: Array<Record<string, unknown>> = [];
        let page = 0;
        for (let i = 0; i < 300; i++) {
            const L = LEADS[i];
            if (i === 2 || i === 283) {
                page = i === 2 ? 0 : 22;
                raw.push({ type: "heading", anchor: { pageRects: [[page, 72, 600, 540, 612]] }, content: [{ text: i === 2 ? TITLE : "REFERENCES" }] });
            }
            else if (L) {
                page = L[0];
                const lead: Run[] = runsOf[i] || [[L[2] || "b", L[1]]];
                const body = i === 6 ? "35C20, 76D45" : i === 7 ? "10.1137/050622419" : BODY;
                raw.push({ ...para(lead.concat([["", " "], ["", body]])), anchor: { pageRects: [[page, 72, 400, 540, 440]] } });
            }
            else raw.push({ type: "paragraph", anchor: { pageRects: [[page, 72, 300, 540, 340]] }, content: [{ text: "Body text " + i + " " + BODY }] });
        }
        const rd = { getCatalog: async () => ({ outline: CAT, pages: pagesOf(23) }), getTopLevelBlockCount: () => raw.length, getBlocks: async (a: number, b: number) => raw.slice(a, b + 1) };
        const d = await wvOutlineFromSdt(rd, META);
        expect(flat(d.extracted)).to.deep.equal(WANT);
    });
    it("each run-in sits on its own block's page", () => {
        const pages: Array<[string, number | null]> = [];
        const w = (l: WvOlNode[]) => { for (const n of l) { pages.push([n.title, n.position ? n.position.pageIndex : null]); w(n.items); } };
        w(wvOutlineBuild(CAT, siam(), pagesOf(23), META));
        expect(pages.slice(0, 4)).to.deep.equal([["1. Introduction", 0], ["2. The initial/boundary value problem", 1],
            ["3. Asymptotic solution for t 1: Structure and matching", 2], ["3.1. Leading order equations and matching conditions", 2]]);
        expect(pages[pages.length - 1]).to.deep.equal(["REFERENCES", 22]);
    });
});

describe("lib/outline-build -- rule 2.15: levels and what stays as it was (e)", () => {
    it("a numbered run-in parents a later unlabelled one", () => {
        const known: Record<number, WvOlBlock> = {
            10: runInBlock(10, 0, "1. Introduction."), 20: runInBlock(20, 1, "2. Methods."), 25: runInBlock(25, 1, "Sample preparation."),
            30: runInBlock(30, 2, "3. Results."), 40: runInBlock(40, 3, "4. Discussion."),
        };
        expect(flat(wvOutlineBuild([], doc(50, known), pagesOf(5), {}))).to.deep.equal([
            ["1. Introduction", 0], ["2. Methods", 0], ["Sample preparation", 1], ["3. Results", 0], ["4. Discussion", 0],
        ]);
    });
    it("a bold numbered list in adjacent paragraphs adds nothing", () => {
        const known: Record<number, WvOlBlock> = {
            2: headingBlock(2, 0, "Introduction"), 10: runInBlock(10, 0, "1. Mass conservation."), 11: runInBlock(11, 0, "2. Momentum balance."),
            12: runInBlock(12, 0, "3. Energy balance."), 20: headingBlock(20, 1, "Conclusions"),
        };
        expect(flat(wvOutlineBuild([], doc(30, known), pagesOf(3), {}))).to.deep.equal([["Introduction", 0], ["Conclusions", 0]]);
    });
    it("a bold numbered list with an equation between its items adds nothing (review 2026-12-04, F10)", () => {
        const math = (i: number, page: number): WvOlBlock => ({ i, type: "math", text: "∇ · u = 0 (" + i + ")", pageRects: [[page, 200, 500, 400, 520]] });
        const known: Record<number, WvOlBlock> = {
            2: headingBlock(2, 0, "Introduction"), 10: runInBlock(10, 0, "1. Mass conservation."), 11: math(11, 0),
            12: runInBlock(12, 0, "2. Momentum balance."), 13: math(13, 0), 14: runInBlock(14, 0, "3. Energy balance."), 15: math(15, 0),
            20: headingBlock(20, 1, "Conclusions"),
        };
        expect(flat(wvOutlineBuild([], doc(30, known), pagesOf(3), {}))).to.deep.equal([["Introduction", 0], ["Conclusions", 0]]);
    });
    it("the chain's own adjacency test: a caller's predicate replaces 'the next block'", () => {
        const c = (i: number, n: string) => ({ i, num: n.split(".") });
        const cands = [c(10, "1"), c(12, "2"), c(14, "3")];
        expect([...wvOlRunInChain(cands, [])].sort((a, b) => a - b)).to.deep.equal([10, 12, 14]);
        expect([...wvOlRunInChain(cands, [], (a, b) => b - a <= 2)]).to.deep.equal([]);
    });
    it("a lettered run-in after numbered ones is an appendix at the top, not under the last section (review 2026-12-04, F9)", () => {
        const known: Record<number, WvOlBlock> = {
            10: runInBlock(10, 0, "1. Introduction."), 20: runInBlock(20, 1, "2. Methods."), 30: runInBlock(30, 2, "3. Results."),
            40: runInBlock(40, 3, "4. Conclusions."), 45: runInBlock(45, 4, "A. Derivation of the inner solution."),
            48: runInBlock(48, 4, "Matching conditions."), 50: runInBlock(50, 4, "B. Numerical method."),
        };
        expect(flat(wvOutlineBuild([], doc(60, known), pagesOf(5), {}))).to.deep.equal([
            ["1. Introduction", 0], ["2. Methods", 0], ["3. Results", 0], ["4. Conclusions", 0],
            ["A. Derivation of the inner solution", 0], ["Matching conditions", 1], ["B. Numerical method", 0],
        ]);
    });
    it("a Roman-numbered document keeps today's outline: its numbered run-ins are not added", () => {
        const known: Record<number, WvOlBlock> = {
            2: headingBlock(2, 0, "I. INTRODUCTION"), 10: headingBlock(10, 1, "II. METHODS"), 15: runInBlock(15, 1, "1. Setup."),
            25: runInBlock(25, 2, "2. Data."), 30: headingBlock(30, 3, "III. RESULTS"), 35: runInBlock(35, 3, "3. Fits."),
        };
        expect(flat(wvOutlineBuild([], doc(40, known), pagesOf(4), {}))).to.deep.equal([["I. INTRODUCTION", 0], ["II. METHODS", 0], ["III. RESULTS", 0]]);
    });
    it("unlabelled run-ins as before: under the section heading before them", () => {
        const known: Record<number, WvOlBlock> = {
            2: headingBlock(2, 0, "Introduction"), 10: headingBlock(10, 1, "Methods"), 15: runInBlock(15, 1, "Sample preparation."),
            20: runInBlock(20, 1, "Image analysis."),
        };
        expect(flat(wvOutlineBuild([], doc(30, known), pagesOf(3), {}))).to.deep.equal([["Introduction", 0], ["Methods", 0], ["Sample preparation", 1], ["Image analysis", 1]]);
    });
});

describe("lib/outline-build -- rule 7: a sub-heading in a smaller font stays under its section (xloop)", () => {
    // One-line heading boxes of the same height (10.2); each letter `adv` wide (its median advance, as
    // outline-sdt.ts puts wvOlGlyphWidths on a heading block), the box as wide as its letters.
    const hb = (i: number, page: number, text: string, adv: number): WvOlBlock => {
        const glyphs: Record<string, number> = {};
        for (const ch of text) if (/\p{L}/u.test(ch)) glyphs[ch] = adv;
        return { i, type: "heading", text, pageRects: [[page, 200, 700, 200 + adv * text.length, 710.2]], glyphs };
    };
    const cat = [
        { title: "Introduction", ref: [2] },
        { title: "Materials and methods", ref: [10], children: [{ title: "Parasite culture", ref: [12] }, { title: "Gelatin zymography assay", ref: [15] }] },
        { title: "Results", ref: [20] },
    ];
    it("wvOlGlyphWidths reads each letter's median advance from the text map (PMC8719666's two headings, as stored)", () => {
        const blk = (text: string, tm: string) => ({ type: "heading", content: [{ text, style: { bold: true }, anchor: { textMap: tm } }] });
        const h1 = wvOlGlyphWidths(blk("Materials and methods", "[[0,2,200,704,327.7,714,10,[0,6.6],[0,4],[0,6.5],[0,4.6],[0,3.3],[0,6.6],[0,3.4],[0,4.3],[5,6.4],[0,7.3],[0,5],[5,10.6],[0,6.6],[0,4],[0,7.3],[0,7.3],[0,7.3],[0,6.6]]]"));
        const h2 = wvOlGlyphWidths(blk("Parasite culture", "[[0,2,200,686,279,696,7.3,[0,5.5],[0,5],[0,5.4],[0,4.6],[0,3.5],[0,4],[0,3.5],[4.4,5],[0,6.7],[0,3.3],[0,4],[0,6.7],[0,5],[-0.3,5.3]]]"));
        expect(h1 && h1.a).to.equal(6.6);
        expect(h2 && h2.a).to.equal(5.5);
        // A text map shorter than the text: no widths rather than letters paired with the wrong advances.
        expect(wvOlGlyphWidths(blk("Parasite culture", "[[0,2,200,686,279,696,7.3,[0,5.5]]]"))).to.equal(null);
    });
    it("PLOS: the subsections' glyphs are narrower (4.9 against 6.1): Zotero's nesting is kept", () => {
        const known: Record<number, WvOlBlock> = {
            2: hb(2, 0, "Introduction", 6.1), 10: hb(10, 1, "Materials and methods", 6.1), 12: hb(12, 1, "Parasite culture", 4.9),
            15: hb(15, 1, "Gelatin zymography assay", 4.9), 20: hb(20, 2, "Results", 6.1),
        };
        expect(flat(wvOutlineBuild(cat, doc(30, known), pagesOf(3), {}))).to.deep.equal([
            ["Introduction", 0], ["Materials and methods", 0], ["Parasite culture", 1], ["Gelatin zymography assay", 1], ["Results", 0],
        ]);
    });
    it("the same font for all (6.1): rule 7 still moves Zotero's sub-entries up", () => {
        const known: Record<number, WvOlBlock> = {
            2: hb(2, 0, "Introduction", 6.1), 10: hb(10, 1, "Materials and methods", 6.1), 12: hb(12, 1, "Parasite culture", 6.1),
            15: hb(15, 1, "Gelatin zymography assay", 6.0), 20: hb(20, 2, "Results", 6.1),
        };
        expect(flat(wvOutlineBuild(cat, doc(30, known), pagesOf(3), {}))).to.deep.equal([
            ["Introduction", 0], ["Materials and methods", 0], ["Parasite culture", 0], ["Gelatin zymography assay", 0], ["Results", 0],
        ]);
    });
    it("narrower boxes per character but the same letters' widths: still moved up", () => {
        const known: Record<number, WvOlBlock> = {
            2: hb(2, 0, "Introduction", 6.1), 10: hb(10, 1, "Materials and methods", 6.1), 12: hb(12, 1, "Parasite culture", 6.1),
            15: hb(15, 1, "Gelatin zymography assay", 6.1), 20: hb(20, 2, "Results", 6.1),
        };
        // The child's box per character as a narrow-letter title would have it; its letters as wide as the parent's.
        (known[12].pageRects as number[][])[0][3] = 200 + 4.0 * "Parasite culture".length;
        expect(flat(wvOutlineBuild(cat, doc(30, known), pagesOf(3), {}))).to.deep.equal([
            ["Introduction", 0], ["Materials and methods", 0], ["Parasite culture", 0], ["Gelatin zymography assay", 0], ["Results", 0],
        ]);
    });
    it("PMC8719727: the body under the abstract's 'Conclusions'; 'Methods' goes to the top, its subsections one level under it", () => {
        // Zotero: Abstract > Conclusions > (Introduction, Methods > (Study design, Data source), Results).
        const nest = [{ title: "Abstract", ref: [1], children: [{ title: "Conclusions", ref: [3], children: [
            { title: "Introduction", ref: [5] },
            { title: "Methods", ref: [10], children: [{ title: "Study design", ref: [12] }, { title: "Data source", ref: [15] }] },
            { title: "Results", ref: [20] },
        ] }] }];
        const tall = (b: WvOlBlock, h: number): WvOlBlock => { (b.pageRects as number[][])[0][4] = 700 + h; return b; };
        const known: Record<number, WvOlBlock> = {
            1: tall(hb(1, 0, "Abstract", 6.1), 12), 3: tall(hb(3, 0, "Conclusions", 6.1), 9.8), 5: hb(5, 0, "Introduction", 6.1),
            10: hb(10, 1, "Methods", 6.1), 12: hb(12, 1, "Study design", 4.9), 15: hb(15, 1, "Data source", 4.9), 20: hb(20, 2, "Results", 6.1),
        };
        const out = flat(wvOutlineBuild(nest, doc(30, known), pagesOf(3), {}));
        expect(out.find((r) => r[0] === "Study design")).to.deep.equal(["Study design", 1]);
        expect(out.find((r) => r[0] === "Data source")).to.deep.equal(["Data source", 1]);
        expect(out.find((r) => r[0] === "Methods")).to.deep.equal(["Methods", 0]);
    });
    it("letters not shared, too few shared, a label, a parent without a box", () => {
        const pair = (a: WvOlBlock, b: WvOlBlock) => flat(wvOutlineBuild([{ title: a.text, ref: [10], children: [{ title: b.text, ref: [12] }] }], doc(30, { 10: a, 12: b }), pagesOf(3), {}));
        expect(pair(hb(10, 1, "Methods", 6.1), hb(12, 1, "Growth in invented dishes", 4.9))).to.deep.equal([["Methods", 0], ["Growth in invented dishes", 1]]);
        expect(pair(hb(10, 1, "DROPS", 6.1), hb(12, 1, "FILMS", 4.9))).to.deep.equal([["DROPS", 0], ["FILMS", 0]]);
        expect(pair(hb(10, 1, "Rigid surfaces", 6.1), hb(12, 1, "(a) The slow case", 6.1))).to.deep.equal([["Rigid surfaces", 0], ["(a) The slow case", 1]]);
        const bs = doc(30, { 10: hb(10, 1, "Round drops", 6.1), 12: hb(12, 1, "Slow drops", 6.1) }).map((b) => (b.i === 10 ? { ...b, pageRects: null } : b));
        expect(flat(wvOutlineBuild([{ title: "Round drops", ref: [10], children: [{ title: "Slow drops", ref: [12] }] }], bs, pagesOf(3), {})), "a parent without a box").to.deep.equal([["Round drops", 0], ["Slow drops", 1]]);
    });
});

describe("lib/outline-build -- a CRediT statement and a publisher's badge are no headings (xloop)", () => {
    it("the contributor roles under Author Contributions add nothing (PLOS, Europe PMC)", () => {
        const known: Record<number, WvOlBlock> = {
            2: headingBlock(2, 0, "Introduction"), 10: headingBlock(10, 1, "Methods"), 20: headingBlock(20, 2, "Author Contributions"),
            21: runInBlock(21, 2, "Conceptualization:"), 22: runInBlock(22, 2, "Data curation:"), 23: runInBlock(23, 2, "Formal analysis:"),
            24: runInBlock(24, 2, "Writing – original draft:"), 25: runInBlock(25, 2, "Writing – review & editing:"),
        };
        expect(flat(wvOutlineBuild([], doc(30, known), pagesOf(3), {}))).to.deep.equal([["Introduction", 0], ["Methods", 0], ["Author Contributions", 0]]);
    });
    it("one role alone is still a run-in heading ('Formal analysis.' in a Methods section)", () => {
        const known: Record<number, WvOlBlock> = {
            2: headingBlock(2, 0, "Introduction"), 10: headingBlock(10, 1, "Methods"), 15: runInBlock(15, 1, "Sample preparation."),
            20: runInBlock(20, 1, "Formal analysis."),
        };
        expect(flat(wvOutlineBuild([], doc(30, known), pagesOf(3), {}))).to.deep.equal([["Introduction", 0], ["Methods", 0], ["Sample preparation", 1], ["Formal analysis", 1]]);
    });
    it("'OPEN ACCESS' in capitals is dropped; a section on open access stays", () => {
        const known: Record<number, WvOlBlock> = {
            1: headingBlock(1, 0, "OPEN ACCESS"), 2: headingBlock(2, 0, "Introduction"), 10: headingBlock(10, 1, "Open access"),
        };
        expect(flat(wvOutlineBuild([], doc(20, known), pagesOf(2), {}))).to.deep.equal([["Introduction", 0], ["Open access", 0]]);
    });
});

describe("lib/outline-build -- a maths label alone is no heading (MJT 2026-12-14: 'Case 1.', 'Proof.', 'Lemma 2.' are not outline entries)", () => {
    it("labels set as heading blocks are dropped; real headings with the same words stay", () => {
        const titles = [
            "1 Introduction", "Proof.", "Proof", "Lemma 2.", "Case 1.", "Theorem 3.1 (Main result).", "Solution", "Step 2",
            "Example 4.2", "Hypothèse 1.1.1.", "Notation 1.1.1.", "Answer.",
            "2 Proof of Theorem 1", "Case studies", "Lemma and applications", "Proofs", "Définition", "Case 1", "Problem 2", "3 Conclusions",
        ];
        const known: Record<number, WvOlBlock> = {};
        titles.forEach((t, k) => { known[2 + 3 * k] = headingBlock(2 + 3 * k, k, t); });
        const got = flat(wvOutlineBuild([], doc(3 * titles.length + 2, known), pagesOf(titles.length), {})).map((r) => r[0]);
        expect(got).to.deep.equal(["1 Introduction", "2 Proof of Theorem 1", "Case studies", "Lemma and applications", "Proofs", "Définition", "Case 1", "Problem 2", "3 Conclusions"]);
    });
});

describe("lib/outline-build -- rule 4b's reach: the PDF's own bookmarks, and what was under a dropped label", () => {
    const pos = (p: number) => ({ position: { pageIndex: p, rects: [[72, 600, 540, 612]] } });
    it("the author's own bookmarks keep their labels: rule 4b reads Weavero's entries, never the bookmarks", () => {
        const own = ["1 Introduction", "Theorem 3.1 (Main result)", "Step 1", "2 Conclusions"].map((title, p) => ({ title, source: "native", target: pos(p), children: [] }));
        const got = flat(wvOutlineBuild(own, doc(20, {}), pagesOf(4), {})).map((r) => r[0]);
        expect(got).to.deep.equal(["1 Introduction", "Theorem 3.1 (Main result)", "Step 1", "2 Conclusions"]);
    });
    it("a sub-heading Zotero nested under a dropped 'Theorem 2.1' moves up to the label's own level", () => {
        const known: Record<number, WvOlBlock> = {
            2: headingBlock(2, 0, "2 Main results"), 5: headingBlock(5, 0, "Theorem 2.1"), 8: headingBlock(8, 1, "Consequences for the flow"), 12: headingBlock(12, 2, "3 Conclusions"),
        };
        const cat = [
            { title: "2 Main results", ref: [2], children: [{ title: "Theorem 2.1", ref: [5], children: [{ title: "Consequences for the flow", ref: [8], children: [] }] }] },
            { title: "3 Conclusions", ref: [12], children: [] },
        ];
        expect(flat(wvOutlineBuild(cat, doc(20, known), pagesOf(3), {}))).to.deep.equal([["2 Main results", 0], ["Consequences for the flow", 1], ["3 Conclusions", 0]]);
    });
});

describe("lib/outline-build -- rule 2.15: the chain with headings, short sections, back matter", () => {
    const c = (i: number, n: string) => ({ i, num: n.split(".") });
    const build = (known: Record<number, WvOlBlock>, cat: any[] = []) => wvOutlineBuild(cat, doc(60, known), pagesOf(6), {});
    it("a stray number changes nothing; two numbered headings are no chain", () => {
        expect([...wvOlRunInChain([c(25, "2.1")], [c(10, "1"), c(20, "2"), c(22, "7"), c(30, "3")])]).to.deep.equal([25]);
        expect([...wvOlRunInChain([c(10, "1"), c(20, "2"), c(30, "3"), c(40, "7")], [])]).to.deep.equal([10, 20, 30]);
        expect([...wvOlRunInChain([c(25, "2.1")], [c(10, "1"), c(20, "2")])]).to.deep.equal([]);
    });
    it("a numbered run-in under numbered headings", () => {
        expect(flat(build({ 2: headingBlock(2, 0, "1 Introduction"), 10: headingBlock(10, 1, "2 Methods"), 15: runInBlock(15, 1, "2.1. Sample preparation."),
            20: headingBlock(20, 2, "3 Results") }))).to.deep.equal([["1 Introduction", 0], ["2 Methods", 0], ["2.1. Sample preparation", 1], ["3 Results", 0]]);
    });
    it("sections of one paragraph are no list", () => {
        expect(flat(build({ 10: runInBlock(10, 0, "1. Introduction."), 12: runInBlock(12, 0, "2. Methods."), 14: runInBlock(14, 0, "3. Results.") })))
            .to.deep.equal([["1. Introduction", 0], ["2. Methods", 0], ["3. Results", 0]]);
    });
    it("a lettered appendix parents A.1 and the run-ins after it", () => {
        const four = { 10: runInBlock(10, 0, "1. Introduction."), 20: runInBlock(20, 1, "2. Methods."), 30: runInBlock(30, 2, "3. Results."), 40: runInBlock(40, 3, "4. Conclusions.") };
        const A = { 45: runInBlock(45, 4, "A. Derivation of the inner solution.") };
        expect(flat(build({ ...four, ...A, 50: runInBlock(50, 4, "A.1. Drops.") })).slice(4)).to.deep.equal([["A. Derivation of the inner solution", 0], ["A.1. Drops", 1]]);
        expect(flat(build({ ...four, 42: runInBlock(42, 3, "4.1. Long runs."), ...A, 48: runInBlock(48, 4, "Matching conditions."), 50: runInBlock(50, 4, "Scaling of time.") })).slice(4))
            .to.deep.equal([["4.1. Long runs", 1], ["A. Derivation of the inner solution", 0], ["Matching conditions", 1], ["Scaling of time", 1]]);
    });
    it("back matter at the top; nothing from the reference list; no entry twice", () => {
        expect(flat(build({ 2: headingBlock(2, 0, "1 Introduction"), 10: headingBlock(10, 1, "2 Conclusions"), 15: runInBlock(15, 1, "Author contributions."),
            20: headingBlock(20, 2, "References"), 25: runInBlock(25, 2, "Winter and Summers.") })))
            .to.deep.equal([["1 Introduction", 0], ["2 Conclusions", 0], ["Author contributions", 0], ["References", 0]]);
        expect(flat(build({ 2: headingBlock(2, 0, "Introduction"), 15: runInBlock(15, 1, "Sample preparation.") },
            [{ title: "Introduction", ref: [2] }, { title: "Sample preparation", ref: [15] }]))).to.deep.equal([["Introduction", 0], ["Sample preparation", 0]]);
    });
    it("a lead that runs onto the next page is lit on its first page only", () => {
        const b = { ...runInBlock(15, 1, "Sample preparation."), leadBox: [[1, 72, 60, 200, 69], [2, 72, 700, 120, 709]] };
        const t = build({ 2: headingBlock(2, 0, "Methods"), 15: b });
        expect(t[0].items[0].position).to.deep.equal({ pageIndex: 1, rects: [[72, 60, 200, 69]] });
    });
});

describe("lib/outline-build -- the block readers", () => {
    const run = (text: string, tm?: unknown) => (tm ? { text, anchor: { textMap: tm } } : { text });
    const anchor = { pageRects: [[1, 72, 490, 300, 509]] };
    const FLOW = [0, 1, 72, 500, 88, 509, 4, 4, 4, 4];
    it("wvOlLead: no lead in plain text; an italic lead stops at bold-italic; the first line's box", () => {
        expect(wvOlLead(para([["", "Plain text of a paragraph."]])).lead).to.equal("");
        expect(wvOlLead(para([["i", "Motion of"], ["", " "], ["bi", "x"], ["i", " drops."]])).lead).to.equal("Motion of");
        expect(wvOlLead({ anchor: { pageRects: [[1, 266, 370, 504, 409]] }, content: [run("Drops.", [[0, 1, 275, 399.5, 419, 408.5, 4, 4, 4, 4, 4, 4]])] }).line)
            .to.deep.equal([1, 266, 399.5, 504, 408.5]);
    });
    it("wvOlCharBoxes: over a blank run, past an empty line, null without a box", () => {
        expect(wvOlCharBoxes({ anchor, content: [run("Flow", [FLOW]), run(" "), run("x", [[0, 1, 90, 500, 94, 509, 4]])] }, 5)).to.deep.equal([[1, 72, 500, 88, 509], [1, 90, 500, 94, 509]]);
        expect(wvOlCharBoxes({ anchor, content: [run("Flow", [[0, 1, 72, 512, 72, 521], FLOW])] }, 4)).to.deep.equal([[1, 72, 500, 88, 509]]);
        expect(wvOlCharBoxes({ content: [run("Flow", [FLOW])] }, 4)).to.equal(null);
    });
    it("wvOlGlyphWidths: letters only, and only with a width; wvOlItems: a paragraph is one line", () => {
        expect(wvOlGlyphWidths({ content: [run("Drop 2", [[0, 1, 1, 2, 3, 4, 5, 5, 5, 0, 3]])] })).to.deep.equal({ D: 5, r: 5, o: 5 });
        expect(wvOlItems({ type: "paragraph", content: [run("1"), run(" Drops and films 5")] })).to.deep.equal(["1 Drops and films 5"]);
    });
});
