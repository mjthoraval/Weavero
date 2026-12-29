// Node-tier unit tests for src/lib/doc-objects.ts (the figures, tables and equations of a PDF from
// Zotero's structure data: labels, the picture of each caption, equation numbers, the section each
// sits under, the search) -- plain Node via `npm run test:unit`, no Zotero. The boxes and texts are
// those of real packs (Zotero 11, processor 15), cut short.
import { expect } from "chai";
import { wvCpToView } from "../../src/lib/cite-preview";
import { wvDoLabel, wvDoTitle, wvDoEqLabel, wvDoBareNumbers, wvDocObjects, wvDoHeads, wvDoLayout, wvDoSections, wvDoStands, wvDoMatch, wvDoFit, wvDoTrim, wvDoToPage } from "../../src/lib/doc-objects";
import type { WvDocObject } from "../../src/lib/doc-objects";

type Box = [number, number, number, number, number];
interface Node { type: string; flowClass?: string; anchor: { pageRects: Box[] }; content: unknown[]; backRefs?: number[][] }
const node = (type: string, box: Box, text = "", more: Partial<Node> = {}): Node => ({ type, anchor: { pageRects: [box] }, content: [{ text }], ...more });
const cap = (box: Box, text: string, more: Partial<Node> = {}) => node("caption", box, text, { flowClass: "auxiliary", ...more });
const img = (box: Box, text = "") => node("image", box, text, { flowClass: "auxiliary" });
const tab = (box: Box, text = "a b c") => node("table", box, text, { flowClass: "auxiliary" });
const LOREM = "The numerical results are compared with the experiments, and the agreement between them is discussed below. ";
/** A paragraph as dense as real text. */
const par = (box: Box) => node("paragraph", box, LOREM.repeat(Math.ceil((box[3] - box[1]) * (box[4] - box[2]) / 60 / LOREM.length)));
const doc = (content: Node[], w = 493, h = 700, pages = 30) => ({ content, catalog: { pages: Array.from({ length: pages }, () => ({ viewRect: [0, 0, w, h] })) } });
const pics = (os: WvDocObject[]) => os.map((o) => o.num + ":" + (o.pic ? o.pic.page + "[" + o.pic.rect.map(Math.round).join(",") + "]" + (o.pic.guess ? "?" : "") : "-"));

describe("doc-objects: a caption's label", () => {
    const cases: Array<[string, string | null]> = [
        ["Figure 1. (a) Schematic (not to scale)", "figure 1 Figure 1"],
        ["FIG. 12. (a) Wel = rjet", "figure 12 FIG. 12"],
        ["Fig 7. Building 3.", "figure 7 Fig 7"],
        ["FIGURE 1 | Transcranial direct-current stimulation", "figure 1 FIGURE 1"],
        ["FIG. 1: Pinch-off of an air bubble", "figure 1 FIG. 1"],
        ["Figure 1: : Experimental setup.", "figure 1 Figure 1"],
        ["TABLE II. Fluid properties", "table II TABLE II"],
        ["Table 2. Relationships between", "table 2 Table 2"],
        ["Table A1. Symbols", "table A1 Table A1"],
        ["Figure 2.3 Sketch", "figure 2.3 Figure 2.3"],
        ["Supplementary Figure 1. Raw data", "figure S:1 Supplementary Figure 1"],
        ["Extended Data Fig. 3 | Raw data", "figure ED:3 Extended Data Fig. 3"],
        ["Abbildung 4: Aufbau", "figure 4 Abbildung 4"],
        ["Abb. 4 Aufbau", "figure 4 Abb. 4"],
        ["Tableau 3 : Propriétés", "table 3 Tableau 3"],
        ["图1 实验装置", "figure 1 图1"],
        // A scan's letters, read badly: the label is written again.
        ["FI GURE 6. S tages in the collision", "figure 6 FIGURE 6"],
        ["F1GCl~E 9. Schlieren patterns", "figure 9 FIGURE 9"],
        ["FIG U HE 5. Glass models", "figure 5 FIGURE 5"],
        ["FIG unE 8. Ridges", "figure 8 FIGURE 8"],
        ["F 1G a RE 14. O 'oss section", "figure 14 FIGURE 14"],
        ["Fig . 4. Fractional progress", "figure 4 Fig. 4"],
        ["Fig. 1 2. Cumulative percentage", "figure 12 Fig. 12"],
        // Not entries: panel labels, notes, words inside a figure, another object's caption.
        ["(a) (b)", null], ["(c) hf = 0.85 mm", null], ["a)", null], ["(ii) Ohf = 0.1", null],
        ["Rotary atomizer Hydraulic nozzle atomizer", null], ["(Continued)", null],
        ["g. 2. Size distributions averaged", null], ["doi:10.1371/journal.pone.0146647.g007", null],
        ["Film 3. The second drop", null], ["First 10. drops", null], ["Tabular data 3.", null],
        ["Figure captions", null], ["", null],
    ];
    for (const [text, want] of cases) {
        it(JSON.stringify(text.slice(0, 40)) + " -> " + want, () => {
            const l = wvDoLabel(text);
            expect(l ? l.kind + " " + l.num + " " + l.label : null).to.equal(want);
        });
    }
    it("a table's next part is told from a new table", () => {
        expect(wvDoLabel("TABLE 2 | Continued")!.more).to.equal(true);
        expect(wvDoLabel("Table 1. (Continued.)")!.more).to.equal(true);
        expect(wvDoLabel("Table 1. Continued fractions of the series")!.more).to.equal(false);
    });
    it("the first sentence, without the label and its stop", () => {
        const t = (s: string) => wvDoTitle(s.slice(wvDoLabel(s)!.len));
        expect(t("Figure 1. Regime map of Sanjay et al. 2021 for We > 1. The line is the theory.")).to.equal("Regime map of Sanjay et al. 2021 for We > 1.");
        expect(t("FIGURE 1 | Overview of the pipeline. (A) Trial Phase")).to.equal("Overview of the pipeline.");
        expect(t("Fig 7. Building 3.")).to.equal("Building 3.");
        expect(t("Figure 3: Drop on a film, see Fig. 2. Second.")).to.equal("Drop on a film, see Fig. 2.");
        expect(t("Figure 1: : Experimental setup. (a)")).to.equal("Experimental setup.");
        expect(t("Table 4 — Values")).to.equal("Values");
    });
});

describe("doc-objects: an equation's number", () => {
    const cases: Array<[string, string[]]> = [
        ["∇ · v = 0. (2.2)", ["2.2"]],
        ["√ 4ck − c2 d Oh2 d ⎞ ⎠ , (B1)", ["B1"]],
        ["=h 2 ∂(1) ∂t =0.(B 4)", ["B 4"]],
        ["V2L/σ and Re = LV/ν, (2.14a−c)", ["2.14a−c"]],
        ["ηt = u3, z = 0. (2.6f )", ["2.6f"]],
        // The running foot glued after it, and a letter that ran over the bracket.
        ["vjet (τ, La) ∝ q∞ (2) 073606-7", ["2"]],
        ["z0 zjet (τ ) , q = df dz(̄ 10)", ["10"]],
        // A typeface whose brackets are read as other letters.
        ["a1 þ P1=2 : ð1Þ", ["1"]],
        ["Re p ; d0 þ d1Re þ d2=Re; ð15Þ", ["15"]],
        // Two numbers in one block.
        ["Eg = ∫ dΩp, (D1) Es = ∫ Γp dΓp, (D2)", ["D1", "D2"]],
        ["−ρ bge z ,(2.3) 0=∇·u b .(2.4)", ["2.3", "2.4"]],
        // A scan's digits apart.
        ["2,1TPO (1 7)", ["17"]], ["1\\' = 1 / (I - a). (11 )", ["11"]],
        // None.
        ["a= (I -a) Vt", []], ["f(1)", []], ["n = 4 n = 5 n = 6", []], ["Label = IsNext", []], ["x = 1 (0)", []],
        ["1.47, and K (β = 40◦) = 1.63.", []],
    ];
    for (const [text, want] of cases) it(JSON.stringify(text.slice(-30)) + " -> " + JSON.stringify(want), () => { expect(wvDoEqLabel(text)).to.deep.equal(want); });

    it("numbered ones only; a lone (1) among (2.x) is a value, not a number", () => {
        const r = wvDocObjects(doc([
            node("math", [0, 170, 500, 430, 530], "∇ · v = 0. (2.1)"), node("math", [0, 170, 400, 430, 430], "a = b (2.2)"), node("math", [0, 170, 300, 430, 330], "a = b (2.3)"),
            node("math", [1, 170, 300, 430, 330], "a = b (2.4)"), node("math", [1, 170, 200, 430, 230], "f = g (1)"), node("math", [1, 170, 100, 430, 130], "f = g"),
        ]));
        expect(r.equations.map((e) => e.label)).to.deep.equal(["(2.1)", "(2.2)", "(2.3)", "(2.4)"]);
        expect(r.equations[0].pic).to.deep.equal({ page: 0, rect: [168, 499, 432, 531] });
    });
    it("a block of numbers alone", () => {
        for (const [t, want] of [["(5)", ["5"]], ["(9) (10)", ["9", "10"]], ["(3 4)", ["34"]], ["(4 )", ["4"]], ["(7.20)", ["7.20"]], ["(B 4)", ["B 4"]], ["ð15Þ", ["15"]],
            ["(a)", []], ["(a) (b)", []], ["see (5)", []], ["(5) and", []], ["", []], ["(2010)", []]] as Array<[string, string[]]>) expect(wvDoBareNumbers(t), t).to.deep.equal(want);
    });
    it("a number that is a block of its own joins the math beside it, all its lines", () => {
        // J. Fluid Mech. 866, 298, page 17: five lines, the number beside the second.
        const r = wvDocObjects(doc([
            node("math", [16, 120, 533, 443, 559], "f = u (7.18)"), node("math", [16, 97, 399, 443, 449], "a = b (7.19)"), par([16, 60, 337, 443, 370]),
            node("math", [16, 119, 284, 374, 295], "with p0 = 3.9"), node("math", [16, 149, 268, 380, 279], "p2 = −1.0"), node("math", [16, 149, 251, 378, 263], "p4 = −1.0"),
            node("paragraph", [16, 417, 270, 443, 278], "(7.20)"), node("paragraph", [16, 60, 202, 122, 211], "see figure 10b."),
        ]));
        expect(r.equations.map((e) => e.label)).to.deep.equal(["(7.18)", "(7.19)", "(7.20)"]);
        expect(r.equations[2].pic).to.deep.equal({ page: 16, rect: [117, 248, 445, 298] });
    });
    it("a number with no math beside it: the free strip of its column, a guess", () => {
        // J. Res. Nat. Bur. Stand. 54, 281, page 13: a scan that lost (4) and (5).
        const page = (p: number) => [par([p, 264, 586, 501, 656]), node("paragraph", [p, 489, 567, 501, 577], "(4 )"), par([p, 264, 517, 501, 557]), node("paragraph", [p, 489, 497, 501, 507], "(5)"), par([p, 263, 447, 501, 487]), par([p, 13, 308, 251, 617])];
        const r = wvDocObjects(doc([node("math", [11, 122, 90, 270, 101], "a = b, (1)"), ...page(12)], 536, 717));
        expect(r.equations.map((e) => e.label)).to.deep.equal(["(1)", "(4)", "(5)"]);
        expect(r.equations[1].pic).to.deep.equal({ page: 12, rect: [263, 558, 503, 585], guess: true });
        expect(r.equations[2].pic).to.deep.equal({ page: 12, rect: [262, 488, 503, 516], guess: true });
    });
    it("no equation: a number that starts its line, one with text after it, one alone in the paper", () => {
        const many = [node("math", [0, 170, 500, 431, 530], "a = b (1)"), node("math", [0, 170, 460, 431, 490], "a = b (2)")];
        const r = wvDocObjects(doc([...many, par([1, 48, 400, 431, 500]), node("paragraph", [1, 48, 380, 60, 390], "(3)"), node("paragraph", [1, 200, 340, 212, 350], "(4)"), node("paragraph", [1, 215, 340, 431, 350], LOREM)]));
        expect(r.equations.map((e) => e.label)).to.deep.equal(["(1)", "(2)"]);
        expect(wvDocObjects(doc([par([1, 48, 400, 431, 500]), node("paragraph", [1, 419, 380, 431, 390], "(3)")])).equations).to.deep.equal([]);
    });
    it("a paper whose numbers are mostly blocks of their own keeps its equations; a lone (1) among (2.x) is still none", () => {
        /** `own` equations with their number, then `apart` with it in a block of its own. */
        const paper = (own: number, apart: number, num: (n: number) => string) => Array.from({ length: own + apart }, (_, i) => {
            const p = Math.floor(i / 12), y = 640 - 50 * (i % 12), n = "(" + num(i + 1) + ")";
            return i < own ? [node("math", [p, 170, y, 443, y + 20], "a = b " + n)] : [node("math", [p, 170, y, 380, y + 20], "a = b"), node("paragraph", [p, 420, y + 5, 443, y + 15], n)];
        }).flat();
        for (const [own, apart] of [[1, 2], [1, 3], [2, 6], [0, 10], [5, 15]]) expect(wvDocObjects(doc(paper(own, apart, String))).equations.map((e) => e.label), own + " and " + apart + " apart").to.deep.equal(Array.from({ length: own + apart }, (_, i) => "(" + (i + 1) + ")"));
        const lone = [node("math", [1, 170, 300, 380, 320], "f = g"), node("paragraph", [1, 420, 305, 443, 315], "(1)")];
        expect(wvDocObjects(doc([...paper(0, 4, (n) => "2." + n), ...lone])).equations.map((e) => e.label)).to.deep.equal(["(2.1)", "(2.2)", "(2.3)", "(2.4)"]);
    });
    it("two numbers of one block read as a range", () => {
        const r = wvDocObjects(doc([node("math", [0, 170, 500, 430, 530], "a, (2.3) b .(2.4)")]));
        expect(r.equations.map((e) => e.label)).to.deep.equal(["(2.3)–(2.4)"]);
    });
});

describe("doc-objects: the picture of a caption", () => {
    it("the image above, not the nearer one below (two figures on a page)", () => {
        const r = wvDocObjects(doc([
            img([12, 54, 499, 423, 635]), cap([12, 47, 379, 431, 488], "FIGURE 3. (a) Comparison"), img([12, 83, 196, 394, 361]), cap([12, 47, 153, 431, 184], "FIGURE 4. Cross-sections"),
        ]));
        expect(pics(r.figures)).to.deep.equal(["3:12[54,499,423,635]", "4:12[83,196,394,361]"]);
    });
    it("panel labels are no entries, and their images join the figure", () => {
        const r = wvDocObjects(doc([
            cap([2, 70, 630, 80, 640], "(a)"), img([2, 60, 520, 230, 628]), img([2, 250, 520, 430, 628]), cap([2, 55, 505, 200, 515], "(b) at later time"), img([2, 60, 330, 430, 500]),
            cap([2, 48, 260, 430, 310], "Figure 7. Four panels. The rest."), par([2, 48, 50, 430, 240]),
        ]));
        expect(pics(r.figures)).to.deep.equal(["7:2[60,330,430,628]"]);
    });
    it("tables stand above their captions in one paper, below them in another", () => {
        const above = wvDocObjects(doc([
            tab([6, 82, 606, 279, 779]), cap([6, 72, 557, 290, 589], "Table 2: SQuAD 1.1"), tab([6, 81, 410, 280, 543]), cap([6, 72, 372, 290, 393], "Table 3: SQuAD 2.0"),
            tab([6, 346, 674, 484, 779]), cap([6, 307, 629, 525, 664], "Table 4: SWAG"),
        ], 595, 842));
        expect(pics(above.tables)).to.deep.equal(["2:6[82,606,279,779]", "3:6[81,410,280,543]", "4:6[346,674,484,779]"]);
        const below = wvDocObjects(doc([
            cap([8, 54, 708, 556, 727], "Table 1. Summary"), tab([8, 54, 488, 555, 698]), cap([8, 54, 460, 556, 480], "Table 2. More"), tab([8, 54, 200, 555, 455]),
        ], 612, 802));
        expect(pics(below.tables)).to.deep.equal(["1:8[54,488,555,698]", "2:8[54,200,555,455]"]);
    });
    it("a caption beside its picture", () => {
        const r = wvDocObjects(doc([cap([6, 234, 367, 439, 400], "Figure 3. The massive white layer."), img([6, 42, 368, 222, 635]), img([6, 48, 61, 432, 304]), cap([6, 42, 41, 385, 48], "Figure 4. A cross-section")]));
        expect(pics(r.figures)).to.deep.equal(["3:6[42,368,222,635]", "4:6[48,61,432,304]"]);
    });
    it("a caption that ties between the picture beside it and its own above takes its own", () => {
        // J. Res. Nat. Bur. Stand. 54, 281, page 3: figure 3's film strip fills the left column.
        const r = wvDocObjects(doc([img([2, 20, 109, 266, 686]), cap([2, 21, 83, 258, 99], "FIGURE 3. Stages in the flow"), img([2, 286, 480, 488, 699]), cap([2, 269, 456, 507, 472], "FIGURE 4. Elements of a schlieren system"), par([2, 269, 406, 507, 446])], 536, 717));
        expect(pics(r.figures)).to.deep.equal(["3:2[20,109,266,686]", "4:2[286,480,488,699]"]);
    });
    it("a table printed sideways stays whole, its caption beside its block or inside it", () => {
        // Front. Neurosci. 12, 189, page 4; Front. Neurol. 10, 1148, page 6 (the caption's lines are its turned letters).
        const beside = wvDocObjects(doc([cap([3, 45, 68, 51, 250], "TABLE 1 | Summary of tDCS and animal models of epilepsy."), tab([3, 45, 43, 550, 737])], 595, 780));
        expect(pics(beside.tables)).to.deep.equal(["1:3[45,43,550,737]"]);
        const words = "TABLE 1 | Early phase research quality checklist. Phase Preclinical", t = tab([5, 56, 68, 495, 714]);
        const letters = [...words.replace(/\s/g, "")];
        t.content = [{ text: words, anchor: { textMap: JSON.stringify(letters.map((_, i) => (i < 43 ? [0, 5, 56, 68 + 4 * i, 62.4, 72 + 4 * i, 1] : [0, 5, 90, 68, 96, 74, 1]))) } }];
        expect(pics(wvDocObjects(doc([t], 595, 780)).tables)).to.deep.equal(["1:5[56,68,495,714]"]);
    });
    it("the room a picture has: up to the text around it; a page number at the side is passed over", () => {
        const r = wvDocObjects(doc([
            node("paragraph", [4, 440, 660, 452, 668], "15", { flowClass: "excluded" }), img([4, 60, 480, 420, 600]), cap([4, 48, 440, 431, 460], "Figure 2. The set-up"), par([4, 48, 620, 200, 640]), par([4, 48, 100, 431, 430]),
        ]));
        const p = r.figures[0].pic!;
        expect(p.rect).to.deep.equal([60, 480, 420, 600]);
        expect(p.room).to.deep.equal([6, 462.5, 487, 619]);
        const wide = wvDocObjects(doc([node("paragraph", [4, 440, 660, 452, 668], "15", { flowClass: "excluded" }), cap([4, 48, 440, 431, 460], "Figure 2. The set-up"), par([4, 48, 100, 431, 430])]));
        expect(wide.figures[0].pic!.rect[3], "the free place goes up beside the number").to.be.above(668);
        expect(wide.figures[0].pic!.skip).to.deep.equal([[440, 660, 452, 668]]);
    });
    it("the panels' letters over a figure, and a row of words on its image block, are its own", () => {
        // Phys. Rev. Fluids 8, 073606, page 23; BERT (Devlin et al. 2019), page 5.
        const a = wvDocObjects(doc([par([22, 55, 349, 449, 370]), node("paragraph", [22, 60, 276, 310, 284], "(a) (b) (c)"), cap([22, 55, 55, 449, 85], "FIG. 15. The influence of the angle")], 504, 720));
        expect(a.figures[0].pic!.rect[3]).to.equal(349);
        const b = wvDocObjects(doc([
            node("paragraph", [4, 178, 765, 465, 771], "[CLS] he likes play ##ing [SEP] my dog is cute [SEP]", { flowClass: "auxiliary" }), node("paragraph", [4, 117, 767, 132, 773], "Input", { flowClass: "excluded" }),
            img([4, 117, 676, 466, 751]), cap([4, 72, 636, 526, 656], "Figure 2: BERT input representation."),
        ], 595, 842));
        expect(b.figures[0].pic!.room![3]).to.equal(836);
    });
    it("the page's header over a figure's lettering: where the other pages have it, whatever it was read as", () => {
        // J. Fluid Mech. 958, A24, pages 21 and 24: the header read as a caption; the figure's own numbers high on the page.
        const run = (p: number, x1: number, y1: number, x2: number, y2: number) => [0, p, x1, y1, x2, y2, 1];
        const heads = [2, 4, 6].map((p) => node("paragraph", [p, 168, 649, 311, 658], "Inertio-capillary droplet rebound", { flowClass: "excluded" }));
        const letters = node("paragraph", [20, 60, 366, 419, 640], "", { flowClass: "auxiliary" });
        letters.content = [{ text: "0.24 0.73 1.70", anchor: { textMap: JSON.stringify([run(20, 60, 632, 80, 640), run(20, 60, 366, 419, 374)]) } }];
        const r = wvDocObjects(doc([...heads, cap([20, 168, 649, 311, 658], "Inertio-capillary droplet rebound"), letters, cap([20, 51, 342, 428, 359], "Figure 7. Rebound parameters")]));
        expect(r.figures[0].pic!.rect[3]).to.equal(648);
    });
    it("the picture on the page before, when its own page has none", () => {
        const r = wvDocObjects(doc([par([2, 98, 500, 562, 700]), img([3, 98, 90, 500, 700]), cap([4, 98, 684, 562, 716], "Fig 1. Map."), par([4, 98, 90, 562, 670])], 612, 792));
        expect(pics(r.figures)).to.deep.equal(["1:3[98,90,500,700]"]);
    });
    it("never the journal's logo of the first page, nor text between", () => {
        const r = wvDocObjects(doc([img([0, 48, 587, 431, 659]), par([0, 48, 100, 431, 560]), par([1, 48, 420, 431, 640]), cap([1, 48, 380, 431, 400], "Figure 1. Sketch"), par([1, 48, 60, 431, 370])]));
        expect(pics(r.figures)).to.deep.equal(["1:-"]);
    });
    it("no image block: the free place above the caption, marked as a guess", () => {
        // Phys. Rev. Fluids 8, 073606, page 4: the header, figure 2 with its image, figure 3 without.
        const r = wvDocObjects(doc([
            node("paragraph", [4, 144, 663, 340, 672], "THEORY OF THE JETS EJECTED AFTER THE INERTIAL …", { flowClass: "excluded" }),
            img([4, 59, 534, 444, 646]), cap([4, 54, 456, 449, 519], "FIG. 2. (a) The values"), cap([4, 54, 67, 449, 119], "FIG. 3. Local shape of the cavity"),
        ], 504, 720));
        expect(pics(r.figures)[0]).to.equal("2:4[59,534,444,646]");
        const g = r.figures[1].pic!;
        expect(g.guess).to.equal(true);
        expect(g.rect[1]).to.be.within(119, 122);
        expect(g.rect[3]).to.equal(456);
        expect(g.rect[0]).to.be.at.most(54);
        expect(g.rect[2]).to.be.at.least(449);
    });
    it("no image block: the figure's own words, read as one thin paragraph, are no text in the way; its neighbour column is", () => {
        // Front. Neurosci. 12, 189, page 2: two figures side by side under one block of 50 characters.
        const r = wvDocObjects(doc([
            node("paragraph", [2, 44, 463, 550, 749], "Regner et al. Translating tDCS Studies in Epilepsy", { flowClass: "excluded" }),
            cap([2, 50, 479, 268, 514], "FIGURE 1 | Design"), img([2, 54, 262, 280, 451]), cap([2, 50, 234, 263, 250], "FIGURE 2 | Montage"), cap([2, 310, 435, 544, 451], "FIGURE 3 | Flowchart"), par([2, 305, 65, 550, 400]),
        ], 595, 780));
        expect(pics(r.figures)[1]).to.equal("2:2[54,262,280,451]");
        const [a, b] = [r.figures[0].pic!.rect, r.figures[2].pic!.rect];
        expect(a[2]).to.be.at.most(310);
        expect(b[0], "half of the room between the captions of 1 and 3").to.equal(289);
        expect(a[1]).to.be.within(514, 517);
        expect(b[1]).to.be.within(451, 454);
    });
    it("the free place stops at the publisher's line down the page's margin", () => {
        // J. Fluid Mech. 958, A25, page 8.
        const r = wvDocObjects(doc([
            node("paragraph", [7, 114, 649, 393, 658], "V. Sanjay, S. Lakshman, P. Chantelot, J.H. Snoeijer and D. Lohse", { flowClass: "excluded" }),
            cap([7, 62, 88, 445, 180], "Figure 2. Effect of the film thickness"),
            node("paragraph", [7, 3, 8, 9, 245], "https://doi.org/10.1017/jfm.2023.13 Published online by Cambridge University Press", { flowClass: "excluded" }),
        ]));
        expect(r.figures[0].pic!.rect[0]).to.be.at.least(9);
    });
    it("an image block that took the page's header in is cut under it", () => {
        // Phys. Rev. Fluids 8, 073606, page 12, among pages whose header is a block of its own.
        const heads = [3, 4, 5, 6, 7].map((p) => node("paragraph", [p, 134, 665, 371, 673], "THEORY OF THE JETS EJECTED AFTER THE INERTIAL …", { flowClass: "excluded" }));
        const r = wvDocObjects(doc([...heads, img([11, 55, 489, 449, 673]), cap([11, 55, 446, 449, 477], "FIG. 8. (a) The function f"), img([4, 55, 489, 449, 650]), cap([4, 55, 446, 449, 477], "FIG. 2. The values")], 504, 720));
        expect(pics(r.figures)).to.deep.equal(["2:4[55,489,449,650]", "8:11[55,489,449,664]?"]);
    });
    it("one table block for two tables, the first one's caption between them: each its part", () => {
        // ULMFiT (Howard & Ruder 2018), page 8. A run: [flags, page, x1, y1, x2, y2, one entry per letter].
        const run = (y: number, words: string) => [0, 7, 72, y, 290, y + 10, ...words.replace(/\s/g, "").split("").map(() => 5)];
        const words = ["LM IMDb AG", "Vanilla LM 5.98", "Table 5: Validation error rates for", "ULMFiT with a vanilla LM.", "LM fine-tuning IMDb", "Full 5.86 6.54"];
        const t = tab([7, 72, 598, 290, 780]);
        t.content = [{ text: words.join(" "), anchor: { textMap: JSON.stringify(words.map((x, i) => run([763, 744, 704, 692, 660, 640][i], x))) } }];
        const r = wvDocObjects(doc([t, cap([7, 72, 562, 290, 585], "Table 6: Validation error rates for ULMFiT with different variations.")], 612, 792));
        expect(pics(r.tables)).to.deep.equal(["5:7[72,717,290,780]", "6:7[72,598,290,692]"]);
        expect(r.tables[0].rect[3]).to.equal(714);
    });
    it("an equation's box that took a figure or the page's foot in is that of its own lines", () => {
        const math = (box: Box, text: string, lines: number[][]) => ({ type: "math", anchor: { pageRects: [box] }, content: [{ text, anchor: { textMap: JSON.stringify(lines) } }] });
        const r = wvDocObjects(doc([
            math([3, 60, 300, 550, 700], "a = b (1)", [[0, 3, 60, 340, 290, 350]]),
            math([6, 55, 31, 449, 90], "c = d (2) 073606-7", [[0, 6, 55, 70, 449, 88], [0, 6, 235, 31, 269, 39]]),
            math([7, 55, 300, 449, 330], "e = f (3)", [[0, 7, 55, 310, 449, 320]]),
        ], 612, 792));
        expect(r.equations.map((e) => e.pic!.rect.map(Math.round))).to.deep.equal([[58, 335, 292, 355], [53, 66, 451, 91], [53, 299, 451, 331]]);
    });
    it("an image that is one piece of the figure grows to the free place", () => {
        // Phys. Rev. Lett. 134, 104003, page 7: one image block of eight panels.
        const r = wvDocObjects(doc([par([7, 52, 660, 297, 700]), par([7, 315, 660, 560, 700]), img([7, 119, 555, 294, 654]), cap([7, 52, 316, 560, 370], "FIG. 4. Four typical cases")], 612, 792));
        const p = r.figures[0].pic!;
        expect(p.guess).to.equal(true);
        expect(p.rect.map(Math.round)[1]).to.equal(373);
        expect(p.rect[2]).to.be.at.least(560);
    });
    it("a caption with no room above it and no image: no picture, never an empty box", () => {
        const r = wvDocObjects(doc([par([5, 48, 330, 431, 640]), cap([5, 48, 280, 431, 320], "Figure 9. Left out"), par([5, 48, 60, 431, 270])]));
        expect(pics(r.figures)).to.deep.equal(["9:-"]);
    });
    it("an image that holds its own caption is cut above it", () => {
        const r = wvDocObjects(doc([img([2, 72, 512, 578, 779]), cap([2, 72, 528, 525, 592], "Figure 1: ULMFiT")], 595, 842));
        expect(pics(r.figures)).to.deep.equal(["1:2[72,595,578,779]"]);
    });
});

describe("doc-objects: which captions are entries", () => {
    it("restarted numbering keeps both; one caption read twice is one", () => {
        const r = wvDocObjects(doc([
            cap([1, 48, 400, 430, 420], "Figure 1. The first chapter's."), cap([12, 48, 400, 430, 420], "Figure 1. The second chapter's."),
            cap([13, 44, 447, 479, 508], "Fig. 3. CAPS and 2D-S size distributions"), cap([13, 46, 479, 548, 510], "Fig. 3. CAPS and 2D-S size distributions"),
        ]));
        expect(r.figures.map((f) => f.num + "@" + f.page)).to.deep.equal(["1@1", "1@12", "3@13"]);
    });
    it("a table's continuation is no new entry; a caption inside the table's block is one", () => {
        const r = wvDocObjects(doc([
            cap([4, 51, 68, 58, 235], "TABLE 2 | Summary of trials."), tab([4, 64, 68, 541, 713]), cap([5, 52, 68, 59, 132], "TABLE 2 | Continued"), tab([5, 65, 68, 540, 713]),
            tab([6, 55, 68, 494, 714], "TABLE 1 | Early phase research quality checklist. REFERENCE Phase"),
        ], 595, 780));
        expect(r.tables.map((t) => t.num + "@" + t.page + " " + t.title)).to.deep.equal(["2@4 Summary of trials.", "1@6 Early phase research quality checklist."]);
        expect(r.tables[1].pic).to.deep.equal({ page: 6, rect: [55, 68, 494, 714] });
    });
    it("a caption read as plain text counts when no caption has its number; a sentence about a figure never does", () => {
        // Phys. Rev. Fluids 8, 073606, page 13.
        const r = wvDocObjects(doc([
            node("paragraph", [12, 55, 629, 449, 648], "TABLE I. The table provides the numerical values of the integral in Eq. (15)."), tab([12, 55, 580, 449, 620]),
            cap([3, 55, 446, 449, 477], "FIG. 1. The function f"), node("paragraph", [4, 55, 446, 449, 477], "FIG. 1. The function f"),
            node("paragraph", [5, 55, 446, 449, 477], "Figure 7 shows the function."), node("paragraph", [6, 55, 446, 449, 477], "Table 3 lists the values. The rest follows."),
        ], 504, 720));
        expect(pics(r.tables)).to.deep.equal(["I:12[55,580,449,620]"]);
        expect(r.figures.map((o) => o.num + "@" + o.page)).to.deep.equal(["1@3"]);
    });
    it("a number a scan broke is read from its neighbours", () => {
        const r = wvDocObjects(doc([cap([9, 28, 55, 422, 71], "Fig . 10. Comparison"), cap([10, 89, 64, 459, 71], "Fig. I I • Variation"), cap([11, 60, 169, 388, 181], "Fig. 1 2. Cumulative"), cap([12, 82, 214, 452, 222], "Fig. [3. Boundaries"), cap([13, 26, 211, 422, 227], "Fig. 14. Orientation")]));
        expect(r.figures.map((f) => f.label)).to.deep.equal(["Fig. 10", "Fig. 11", "Fig. 12", "Fig. 13", "Fig. 14"]);
    });
    it("where the text names it (backRefs): one place per sentence, the page of the words themselves", () => {
        const p = node("paragraph", [2, 48, 43, 430, 211], "", {});
        p.anchor.pageRects.push([3, 62, 600, 445, 640]);
        p.content = [{ text: "as in ", anchor: { textMap: "[[0,2,48,201.7,431,211.3,8]]" } }, { text: "figure 1", anchor: { textMap: "[[0,3,62,620,120,630,8]]" } }, { text: "figure 1", anchor: { textMap: "[[0,3,62,600,120,610,8]]" } }];
        const r = wvDocObjects(doc([p, cap([3, 62, 419, 445, 477], "Figure 1. Set-up", { backRefs: [[0, 1], [0, 2], [99]] })]));
        expect(r.figures[0].refs).to.deep.equal([{ page: 3, rect: [62, 620, 120, 630], text: "as in figure 1figure 1", at: [6, 14], boxes: [[3, 62, 620, 70, 630]], more: [[[3, 62, 600, 70, 610]]], spans: [{ path: "0", run: 1, from: 0, to: 8 }], moreSpans: [[{ path: "0", run: 2, from: 0, to: 8 }]] }]);
    });
    it("nothing to read: three empty lists", () => {
        for (const bad of [null, undefined, {}, { content: [null, 3, { type: "caption" }] }]) expect(wvDocObjects(bad)).to.deep.equal({ figures: [], tables: [], equations: [] });
    });
});

describe("doc-objects: the section each sits under", () => {
    const at = (page: number, x1: number, y: number, x2: number) => ({ page, rect: [x1, y, x2, y + 10] });
    const one = () => null, two = () => 306;
    it("one column: the last heading above, or of a page before; none before the first", () => {
        const heads = [at(1, 50, 600, 200), at(3, 50, 300, 200)];
        expect(wvDoSections([at(0, 50, 300, 400), at(1, 50, 300, 400), at(3, 50, 500, 400), at(3, 50, 100, 400)], heads, one)).to.deep.equal([-1, 0, 0, 1]);
    });
    it("one column: a narrow equation above a heading is not under it, wherever the heading ends", () => {
        // JFM 922, A2, (A6) over "Appendix B"; InTech 72808, (7) over "2.3"; JFM 866, 298, (4.4) over "5. Conclusions"; and as a point.
        for (const [eq, h] of [[[208, 338, 431, 364], [48, 288, 203, 297]], [[225, 559, 425, 578], [57, 539, 145, 548]], [[162, 365, 443, 389], [60, 166, 141, 175]], [[162, 365, 443, 389], [60, 175, 60, 175]]]) {
            expect(wvDoSections([{ page: 3, rect: eq }], [at(2, 48, 600, 200), { page: 3, rect: h }], one), String(h)).to.deep.equal([0]);
        }
    });
    it("two columns: a heading low in the left column is before what stands in the right one", () => {
        const heads = [at(2, 50, 700, 290), at(2, 50, 100, 290), at(2, 310, 400, 550)];
        expect(wvDoSections([at(2, 310, 600, 550), at(2, 310, 200, 550), at(2, 50, 300, 290)], heads, two)).to.deep.equal([1, 2, 0]);
    });
    it("two columns: a figure across both stands under what is above it", () => {
        const heads = [at(2, 50, 700, 290), at(2, 50, 100, 290), at(2, 310, 100, 550)];
        expect(wvDoSections([at(2, 50, 400, 550)], heads, two)).to.deep.equal([0]);
    });
    it("text that runs beside a figure: a heading there is after it", () => {
        // Antiquity 97 (394), page 14: figure 9 fills the left, "The treatment of human bodies" stands beside it.
        expect(wvDoSections([{ page: 13, rect: [60, 155, 246, 640] }], [at(11, 57, 142, 83), at(13, 261, 493, 388)], one)).to.deep.equal([0]);
    });
    it("an entry without a place is passed over; the last heading on the pages counts, not the last of the outline", () => {
        expect(wvDoSections([at(1, 50, 300, 400)], [at(0, 50, 600, 200), null], one)).to.deep.equal([0]);
        expect(wvDoSections([at(4, 50, 300, 400)], [at(3, 50, 600, 200), at(2, 50, 600, 200)], one)).to.deep.equal([0]);
    });
    it("where an entry stands: its picture, or for a free place the caption's width at its height", () => {
        const r = wvDocObjects(doc([cap([4, 310, 435, 544, 451], "FIGURE 3 | Flowchart"), par([4, 305, 65, 550, 400]), img([5, 60, 300, 280, 500]), cap([5, 50, 270, 290, 290], "FIGURE 4 | Montage")], 595, 780));
        const [a, b] = r.figures.map(wvDoStands);
        expect([a.rect[0], a.rect[2], a.rect[1] > 451]).to.deep.equal([310, 544, true]);
        expect(b.rect).to.deep.equal([60, 300, 280, 500]);
    });
    it("columns are read from the text; a page that does not say is as the others", () => {
        const cols = (p: number) => [par([p, 50, 100, 290, 700]), par([p, 310, 100, 550, 700])];
        const l = wvDoLayout(doc([...cols(0), ...cols(1), img([2, 50, 100, 550, 700]), par([3, 50, 100, 550, 700])], 600, 792));
        expect([0, 1, 2, 3].map(l.middle)).to.deep.equal([300, 300, 300, null]);
        // One column with a wide margin; a few short lines on one side.
        expect(wvDoLayout(doc([par([0, 200, 100, 576, 700]), par([0, 48, 60, 200, 90])], 612, 792)).middle(0)).to.equal(null);
        expect(wvDoLayout(null).middle(0)).to.equal(null);
    });
    it("a scan's bookmarks, one per page with its number, are no headings", () => {
        const e = (title: string, page: number, rect = [1, 717, 1, 717]) => ({ title, at: { page, rect } });
        const lay = wvDoLayout(doc([par([0, 48, 100, 431, 600])]));
        const got = wvDoHeads([e("jresv54n5p 281", 0), e("1. Introduction", 0, [97, 537, 175, 549]), e("jresv54n5p 282", 1), e("jresv54n5p 283", 2), { title: "Lost", at: null }], lay);
        expect(got.map((x) => x && x.page)).to.deep.equal([null, 0, null, null, null]);
        // Sections that end in a number, not one per page.
        expect(wvDoHeads([e("Study 1", 2, [50, 600, 90, 610]), e("Study 2", 5, [50, 600, 90, 610]), e("Study 3", 6, [50, 600, 90, 610])], lay).every(Boolean)).to.equal(true);
    });
    it("an entry that says its page only is found by its words", () => {
        // Phys. Rev. Lett. 134, 104003: every bookmark points at (0, 76); its titles open paragraphs.
        const s = doc([par([1, 315, 419, 560, 440]), node("paragraph", [1, 315, 395, 560, 417], "Energy balance to obtain Dmax—We start by"), node("paragraph", [3, 52, 521, 297, 741], "Inertial limits Oh → 0—Before we calculate")], 612, 792);
        const at0 = (page: number) => ({ page, rect: [0, 76, 0, 76] });
        const got = wvDoHeads([{ title: "Energy balance to obtain Dmax", at: at0(1) }, { title: "Inertial limits Oh&rarr;0", at: at0(3) }, { title: "Acknowledgments", at: at0(5) }], wvDoLayout(s));
        expect(got).to.deep.equal([{ page: 1, rect: [315, 416, 315, 417] }, { page: 3, rect: [52, 740, 52, 741] }, at0(5)]);
        // Reading Mode's own outline gives the page alone (outline-objects.ts _wvOlvPlaceOf): its top corner.
        const lay = wvDoLayout(s), top = { page: 3, rect: [lay.left(3), lay.top(3), lay.left(3), lay.top(3)] };
        expect(top.rect).to.deep.equal([0, 792, 0, 792]);
        expect(wvDoHeads([{ title: "Inertial limits Oh&rarr;0", at: top }], lay)).to.deep.equal([{ page: 3, rect: [52, 740, 52, 741] }]);
    });
});

describe("doc-objects: the search", () => {
    const o = (kind: "figure" | "table" | "equation", num: string, label: string, caption = "") => ({ kind, num, label, caption });
    const hit = (q: string, x: ReturnType<typeof o>) => wvDoMatch(q, x);
    it("a number is asked as anyone writes it", () => {
        for (const q of ["fig 2", "Figure 2", "fig.2", "FIG. 2", "2"]) expect(hit(q, o("figure", "2", "Figure 2", "Sketch")), q).to.equal(true);
        expect(hit("fig 2", o("figure", "12", "Figure 12", "Sketch"))).to.equal(false);
        expect(hit("fig 2", o("figure", "2.3", "Figure 2.3", "Sketch"))).to.equal(true);
        expect(hit("table ii", o("table", "II", "TABLE II"))).to.equal(true);
        expect(hit("eq 2.3", o("equation", "2.3", "(2.3)"))).to.equal(true);
        // The word says the kind; a number alone finds any.
        for (const [q, yes] of [["fig 2", false], ["table 2", false], ["eq 2", true], ["2", true]] as const) expect(hit(q, o("equation", "2.3", "(2.3)")), q).to.equal(yes);
        expect(hit("tab 2", o("figure", "2", "Figure 2", "Sketch"))).to.equal(false);
        expect(hit("(2.3)", o("equation", "2.3", "(2.3)"))).to.equal(true);
        expect(hit("eq. b4", o("equation", "B 4", "(B 4)"))).to.equal(true);
    });
    it("a word made as a number is: the caption's too (red on dce271698)", () => {
        for (const [q, cap] of [["CO2", "CO2 concentration"], ["3D", "A 3D view"], ["H2O", "Drops of H2O"], ["pH 7", "At pH 7"]]) {
            expect(hit(q, o("figure", "4", "Figure 4", cap)), q).to.equal(true);
            expect(hit(q, o("figure", "4", "Figure 4", "Sketch")), q + ", not there").to.equal(false);
        }
        // Digits alone, or a kind's word: the number, not the caption.
        expect(hit("2", o("figure", "4", "Figure 4", "2 drops"))).to.equal(false);
        expect(hit("fig 2b", o("figure", "4", "Figure 4", "As fig 2b"))).to.equal(false);
        expect(hit("s2", o("figure", "S2", "Figure S2", "Sketch"))).to.equal(true);
    });
    it("words: all of them, anywhere in the caption, accents and case aside", () => {
        expect(hit("regime weber", o("figure", "9", "Figure 9", "Regime map in terms of the Weber number"))).to.equal(true);
        expect(hit("regime bond", o("figure", "9", "Figure 9", "Regime map in terms of the Weber number"))).to.equal(false);
        expect(hit("gobekli", o("figure", "1", "Figure 1", "Göbekli Tepe"))).to.equal(true);
        expect(hit("", o("figure", "9", "Figure 9"))).to.equal(true);
    });
});

describe("doc-objects: what is drawn in a guessed place", () => {
    it("a box as seen goes back to the page's points, on a turned page too", () => {
        for (const t of [[1, 0, 0, -1, 0, 700], [0, 1, 1, 0, -10, -20], [0, -1, -1, 0, 800, 600]]) {
            const back = wvDoToPage(wvCpToView([50, 100, 200, 300], t), t);
            back.forEach((v, i) => expect(v).to.be.closeTo([50, 100, 200, 300][i], 1e-9));
        }
    });
    const px = (w: number, h: number, ink: Array<[number, number]>, bg = 255) => {
        const d = new Uint8ClampedArray(w * h * 4).fill(bg);
        for (const [x, y] of ink) { const k = (y * w + x) * 4; d[k] = d[k + 1] = d[k + 2] = 255 - bg; }
        return d;
    };
    it("the box of the ink; a blank place has none, on a dark page too", () => {
        const line = Array.from({ length: 12 }, (_, i): [number, number] => [10 + i, 8 + i]);
        // Two pixels of the page around it.
        expect(wvDoFit(px(40, 30, line), 40, 30, 1)).to.deep.equal([8, 6, 24, 22]);
        expect(wvDoFit(px(40, 30, line, 30), 40, 30, 1)).to.deep.equal([8, 6, 24, 22]);
        expect(wvDoFit(px(40, 30, []), 40, 30, 1)).to.equal(null);
        // A rule left under the page's header is no figure.
        expect(wvDoFit(px(40, 30, Array.from({ length: 40 }, (_, i): [number, number] => [i, 2])), 40, 30, 1)).to.equal(null);
        // The page's number in it does not count.
        expect(wvDoFit(px(40, 30, [...line, [36, 3], [37, 4]]), 40, 30, 1, null, [[35, 2, 39, 6]])).to.deep.equal([8, 6, 24, 22]);
    });
    it("a figure larger than its image block: out to the first empty band, on every side", () => {
        type P = [number, number];
        const box = (x1: number, y1: number, x2: number, y2: number): P[] => { const o: P[] = []; for (let y = y1; y < y2; y++) for (let x = x1; x < x2; x++) o.push([x, y]); return o; };
        const block: [number, number, number, number] = [30, 30, 80, 70];
        const fig = box(32, 32, 78, 68);
        expect(wvDoFit(px(120, 110, fig), 120, 110, 1, block), "no more than it says, and a hair").to.deep.equal([28, 28, 82, 72]);
        // The curve that runs out on the right, a panel's letter 3 px over the block, an axis' name under it.
        expect(wvDoFit(px(120, 110, [...fig, ...box(78, 50, 95, 52), ...box(33, 24, 37, 27), ...box(50, 73, 60, 77)]), 120, 110, 1, block)).to.deep.equal([28, 22, 97, 79]);
        // What stands 6 px or more away is another's.
        expect(wvDoFit(px(120, 110, [...fig, ...box(32, 10, 78, 22), ...box(90, 32, 100, 60)]), 120, 110, 1, block)).to.deep.equal([28, 28, 82, 72]);
        // The feet of the line above, cut by the block's edge, go; that side then stays.
        expect(wvDoFit(px(120, 110, [...box(32, 38, 78, 68), ...box(33, 22, 37, 33)]), 120, 110, 1, block)).to.deep.equal([28, 33, 82, 72]);
        // A black photograph: the page's colour is that of the outside.
        expect(wvDoFit(px(120, 110, box(30, 30, 80, 70)), 120, 110, 1, block)).to.deep.equal([28, 28, 82, 72]);
    });
    it("a figure's own last line of letters at the block's edge is kept", () => {
        type P = [number, number];
        const box = (x1: number, y1: number, x2: number, y2: number): P[] => { const o: P[] = []; for (let y = y1; y < y2; y++) for (let x = x1; x < x2; x++) o.push([x, y]); return o; };
        // Atmos. Chem. Phys. 9, 5519, figure 16: the colour bar's numbers end with the block, nothing goes on under them.
        expect(wvDoFit(px(120, 110, [...box(32, 32, 78, 60), ...box(40, 67, 44, 70)]), 120, 110, 1, [30, 30, 80, 70])).to.deep.equal([28, 28, 82, 72]);
    });
    it("what a neighbour left at the edge of a figure goes, the figure stays whole", () => {
        type P = [number, number];
        const box = (x1: number, y1: number, x2: number, y2: number): P[] => { const o: P[] = []; for (let y = y1; y < y2; y++) for (let x = x1; x < x2; x++) o.push([x, y]); return o; };
        const fig = box(20, 12, 80, 60);
        // Alone, or running to the edge itself: as it was.
        expect(wvDoTrim(px(100, 70, fig), 100, 70, 1)).to.deep.equal([0, 0, 100, 70]);
        expect(wvDoTrim(px(100, 70, box(0, 0, 60, 70)), 100, 70, 1)).to.deep.equal([0, 0, 100, 70]);
        // The feet of the text above; the border of the picture beside, on either side; dark too.
        expect(wvDoTrim(px(100, 70, [...fig, ...box(5, 0, 9, 3), ...box(40, 0, 44, 2)]), 100, 70, 1)).to.deep.equal([0, 3, 100, 70]);
        expect(wvDoTrim(px(100, 70, [...fig, ...box(98, 5, 100, 65)], 30), 100, 70, 1)).to.deep.equal([0, 0, 98, 70]);
        expect(wvDoTrim(px(100, 70, [...fig, ...box(0, 5, 1, 65), ...box(5, 68, 60, 70)]), 100, 70, 1)).to.deep.equal([1, 0, 100, 68]);
        // A panel's letter, a frame, a mark close to the drawing: the figure's own.
        expect(wvDoTrim(px(100, 70, [...fig, ...box(5, 0, 12, 7)]), 100, 70, 1)).to.deep.equal([0, 0, 100, 70]);
        expect(wvDoTrim(px(100, 70, [...fig, ...box(0, 0, 100, 1), ...box(0, 0, 1, 70), ...box(99, 0, 100, 70), ...box(0, 69, 100, 70)]), 100, 70, 1)).to.deep.equal([0, 0, 100, 70]);
        expect(wvDoTrim(px(100, 70, [...box(20, 4, 80, 60), ...box(5, 0, 9, 3)]), 100, 70, 1)).to.deep.equal([0, 0, 100, 70]);
    });
});
