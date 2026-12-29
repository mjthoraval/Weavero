// Node-tier unit tests for src/lib/doc-mentions.ts (where a paper's text names its figures, tables
// and equations) -- plain Node via `npm run test:unit`, no Zotero. The sentences are those of real
// packs (Zotero 11, processor 15), cut short, or made after them.
import { expect } from "chai";
import { wvDocObjects } from "../../src/lib/doc-objects";
import type { WvDocObject } from "../../src/lib/doc-objects";

type Run = string | { t: string; refs?: number[][]; map?: number[][] };
interface Node { type: string; flowClass?: string; reference?: boolean; anchor: { pageRects: number[][] }; content: unknown[]; backRefs?: number[][]; previousPart?: number[] }
const block = (type: string, box: number[], runs: Run | Run[], more: Partial<Node> = {}): Node => ({
    type, anchor: { pageRects: [box] }, ...more,
    content: (Array.isArray(runs) ? runs : [runs]).map((r) => (typeof r === "string" ? { text: r } : { text: r.t, ...(r.refs ? { refs: r.refs } : {}), ...(r.map ? { anchor: { textMap: JSON.stringify(r.map) } } : {}) })),
});
const par = (runs: Run | Run[], page = 1, more: Partial<Node> = {}) => block("paragraph", [page, 48, 100, 431, 300], runs, more);
const doc = (content: unknown[]) => ({ content, catalog: { pages: Array.from({ length: 30 }, () => ({ viewRect: [0, 0, 493, 700] })) } });
/** Six figures, two tables, eight equations, then the blocks of the case. */
const caps = [1, 2, 3, 4, 5, 6].map((n) => block("caption", [9 + n, 48, 100, 431, 130], "Figure " + n + ". The caption of it.", { flowClass: "auxiliary" }));
const tabs = [["1", 16], ["II", 17]].map(([n, p]) => block("caption", [Number(p), 48, 600, 431, 630], "Table " + n + ". Some values.", { flowClass: "auxiliary" }));
const maths = ["2.1", "2.2", "2.3", "2.4a−c", "B 4", "2.6", "2.7"].map((n, i) => block("math", [18, 100, 600 - 40 * i, 431, 620 - 40 * i], "a = b, (" + n + ")", { flowClass: "auxiliary" }));
const BASE = [...caps, ...tabs, ...maths];
const read = (blocks: unknown[], base: unknown[] = BASE) => {
    const r = wvDocObjects(doc([...base, ...blocks]));
    return [...r.figures, ...r.tables, ...r.equations];
};
const id = (o: WvDocObject) => o.kind[0] + o.num;
/** The entries a text names, with the words it names them by. */
const named = (text: string, base?: unknown[]) => read([par(text)], base).flatMap((o) => o.refs.map((m) => id(o) + "=" + m.text.slice(m.at[0], m.at[1])));

describe("doc-mentions: what a sentence names", () => {
    const cases: Array<[string, string[]]> = [
        ["The set-up is sketched in figure 1, with a camera.", ["f1=figure 1"]],
        ["As Fig 2 shows, it rises.", ["f2=Fig 2"]],
        // Lists and ranges: each number, the ones between too.
        ["See Figs. 2 and 3.", ["f2=Figs. 2", "f3=Figs. 2 and 3"]],
        ["See Figures 1, 2, and 4.", ["f1=Figures 1", "f2=Figures 1, 2", "f4=Figures 1, 2, and 4"]],
        ["See Figures 2–4 for this.", ["f2=Figures 2", "f3=Figures 2–4", "f4=Figures 2–4"]],
        ["In Tables 1,II we see it.", ["t1=Tables 1", "tII=Tables 1,II"]],
        // Panels.
        ["It grows (Fig. 2a).", ["f2=Fig. 2a"]],
        ["It grows, figures 3(a) and 4(b,c).", ["f3=figures 3(a)", "f4=figures 3(a) and 4(b,c)"]],
        ["Described in Figures 1B,C and here.", ["f1=Figures 1B,C"]],
        ["Shown in Fig. 4h and nowhere else.", ["f4=Fig. 4h"]],
        // The text layer lost a space.
        ["Figure2shows the lower part.", ["f2=Figure2"]],
        ["They are organized inTable 1 [22].", ["t1=Table 1"]],
        ["As shown in figures3( a) and4.", ["f3=figures3( a)", "f4=figures3( a) and4"]],
        ["See the SubFigure 3 and the SupplementaryFig. 2.", []],
        ["In the constable 1 case.", []],
        // The range's end lost its brackets.
        ["Done in the same way as (2.1) to 2.3, with one difference.", ["e2.1=(2.1)"]],
        // Equations.
        ["From Eqs. (2.1)–(2.3) we get it.", ["e2.1=Eqs. (2.1)", "e2.2=Eqs. (2.1)–(2.3)", "e2.3=Eqs. (2.1)–(2.3)"]],
        ["Using equation 2.2 we get it.", ["e2.2=equation 2.2"]],
        ["Substituting equation (2.4b) here.", ["e2.4a−c=equation (2.4b)"]],
        ["In equation (B4) the sum is one.", ["eB 4=equation (B4)"]],
        ["The boundary condition (2.2) holds.", ["e2.2=(2.2)"]],
        ["Combining (2.1), (2.2) and (2.6) gives it.", ["e2.1=(2.1)", "e2.2=(2.1), (2.2)", "e2.6=(2.1), (2.2) and (2.6)"]],
        ["We go from (2.1) to (2.4a–c).", ["e2.1=(2.1)", "e2.4a−c=(2.1) to (2.4a–c)"]],
        ["We use this to find (2.1) to (2.4a–c).", ["e2.1=(2.1)", "e2.2=(2.1) to (2.4a–c)", "e2.3=(2.1) to (2.4a–c)", "e2.4a−c=(2.1) to (2.4a–c)"]],
        ["The tensor (see (B 4)) is zero.", ["eB 4=(B 4)"]],
        // Not in this paper, or not a number of an entry.
        ["See figure 12 and Eq. (7.7).", []],
        ["It is of order O(2.1) here.", []],
        ["The value f(2.1) is small.", []],
        ["We measured table 1 m wide.", []],
        // A value after the number, not a list.
        ["In figure 3, 4 drops are shown.", ["f3=figure 3"]],
        ["In figure 3 and 4 other drops we see it.", ["f3=figure 3"]],
        // Another paper's.
        ["As reported in figure 4 of Lee & Kim (2008): it grows.", []],
        ["See figure 2 in Smith et al. (2010).", []],
        ["See Fig. 3 of Ref. [12].", []],
        ["See Fig. 3 of [12].", []],
        ["Smith (2010), in their figure 3, show it.", []],
        ["It was known (Rosenberg 2011a: figs 3 & 4).", []],
        ["It was known [12, Fig. 3].", []],
        ["As at an earlier site ([59]: Fig 3).", []],
        ["Beside others (Table 5; [24, 48], Fig 3).", ["f3=Fig 3"]],
        ["See Fig. 1 in the Supplemental Material.", []],
        ["See Supplementary Fig. 1 for it.", []],
        // Phys. Rev. Fluids 8, 073606: whose the first is, the words do not say.
        ["See Fig. 1 and Fig. 2 in SM.", []],
        ["See Fig. 1, Fig. 2, and Fig. 3 of Smith et al. (2010).", []],
        ["In Fig. 1 we see it, and Fig. 2 in SM says why.", ["f1=Fig. 1"]],
        ["See Fig. 1 and Table 1 in SM.", ["f1=Fig. 1"]],
        // A part of another paper (J. Fluid Mech. 822, 791).
        ["The term is correct in (2.2) in the appendix of Molácek & Bush (2013a), we believe.", []],
        ["See (2.3) in section 2 of Smith (2010).", []],
        ["See figure 2 in Appendix B of Smith et al.", []],
        ["See figure 2 in chapter 3.1 of their book.", []],
        ["See (2.2) in section 3 of this review, written in 2010.", ["e2.2=(2.2)"]],
        ["See figure 4 in the appendix of this paper.", ["f4=figure 4"]],
        ["See figure 4 in section 2 of Part I.", ["f4=figure 4"]],
        ["An error in (2.2) of Molácek & Bush (2013).", []],
        ["See Smith’s figure 4.", []],
        ["A solution of Laplace’s equation (2.2) exists.", ["e2.2=equation (2.2)"]],
        ["This is figure 4 of Appendix A.", ["f4=figure 4"]],
        ["See figure 4 in this paper.", ["f4=figure 4"]],
    ];
    for (const [text, want] of cases) it(JSON.stringify(text), () => { expect(named(text)).to.deep.equal(want); });

    it("a range whose end has lost its brackets, its letter the same", () => {
        const base = ["D1", "D2", "D3", "D4", "D5"].map((n, i) => block("math", [2, 100, 600 - 40 * i, 431, 620 - 40 * i], "a = b, (" + n + ")"));
        expect(named("Evaluated in the same way as (D1) to D5, with one difference.", base)).to.deep.equal(["eD1=(D1)", "eD2=(D1) to D5", "eD3=(D1) to D5", "eD4=(D1) to D5", "eD5=(D1) to D5"]);
        expect(named("From (D1) to E5 it holds.", base)).to.deep.equal(["eD1=(D1)"]);
    });
    it("a citation cut by the page: the figure at the top of the next one is the other paper's", () => {
        // Atmos. Chem. Phys. 20, 11767, p. 7-8: no previousPart, a footer, a header, a figure between.
        const between = [par("Page 7", 1, { flowClass: "excluded" }), block("image", [2, 48, 300, 431, 500], "", { flowClass: "auxiliary" })];
        const two = (a: string, b: string) => read([par(a), ...between, par(b, 2)]).flatMap((o) => o.refs.map(() => id(o)));
        expect(two("They argued so. Johnson and Hallett (1968,", "Fig. 2) also demonstrated that.")).to.deep.equal([]);
        expect(two("It was known [12,", "Fig. 2].")).to.deep.equal([]);
        expect(two("As seen in Smith’s", "figure 2 before.")).to.deep.equal([]);
        // Nothing before it opens the bracket: not known whose.
        expect(two("It was so.", "Fig. 2) also demonstrated that.")).to.deep.equal([]);
        // The paper's own, in a bracket that the page cuts, or in a new paragraph.
        expect(two("The drop is large (see", "Fig. 2) and falls.")).to.deep.equal(["f2"]);
        expect(two("It was known (Smith 2010).", "Fig. 2 shows it.")).to.deep.equal(["f2"]);
        expect(two("It was known.", "Fig. 2(a) shows it.")).to.deep.equal(["f2"]);
    });
    it("whole numbers in brackets: an equation's where the words say so, never a list's items", () => {
        const base = [1, 2, 3, 4].map((n) => block("math", [2, 100, 600 - 40 * n, 431, 620 - 40 * n], "a = b, (" + n + ")"));
        const e = (t: string) => named(t, base);
        expect(e("The boundary conditions (2) and (3) hold.")).to.deep.equal(["e2=(2)", "e3=(2) and (3)"]);
        expect(e("Substituting (1) into (3), we find it.")).to.deep.equal(["e1=(1)", "e3=(3)"]);
        expect(e("In (1), a is constant.")).to.deep.equal(["e1=(1)"]);
        for (const t of ["We aimed to (1) offer a view; (2) read the papers; and (3) stop.", "A process of (1) cutting, (2) drilling.", "The regimes: (1) Regime I.", "It is known (2).", "Two criteria (1) and (2) were set.", "(2) The second phase."]) expect(e(t), t).to.deep.equal([]);
        // Zotero's own link on a list's item is no mention either (Atmos. Chem. Phys. 20, 11767, figure 5).
        const linked = (t: string, before: string, n = "(1)") => {
            const ms = base.map((b) => ({ ...b }));
            ms[0].backRefs = [[4, 1]];
            return read([par([before, { t: n, refs: [[0]] }, t])], ms).flatMap((o) => o.refs.map(() => id(o)));
        };
        expect(linked(" Droplets in air. (2) Droplets on ice.", "The temperature of droplets. ")).to.deep.equal([]);
        expect(linked(" assumes a drop at rest.", "The balance of ")).to.deep.equal(["e1"]);
        // ... nor on a list's first item, a factor, a value with its unit (Phys. Rev. Lett. 97, 144503).
        expect(linked(" air temperature, (b) mass and shape.", "It depends on ")).to.deep.equal([]);
        expect(linked(" is the mass.", "Here m = m' + ")).to.deep.equal([]);
        expect(linked(", and so it is slow.", "Bubbles made quasi-statically ", "(0.03 s−1)")).to.deep.equal([]);
    });
    it("a paper that cites by (n): no equation", () => {
        const base = [1, 2, 3].map((n) => block("math", [2, 100, 600 - 40 * n, 431, 620 - 40 * n], "a = b, (" + n + ")"));
        const list = { type: "list", anchor: { pageRects: [[20, 48, 100, 431, 300]] }, content: [1, 2, 3].map((n) => block("listitem", [20, 48, 300 - 20 * n, 431, 315 - 20 * n], n + ". Smith A. A paper, see figure 1.", { reference: true })) };
        const cite = (n: number) => ({ t: "(" + n + ")", refs: [[3, n - 1]] });
        const all = read([list, par(["As shown ", cite(1), " and ", cite(2), " and by ", cite(3), ". The model of (2). "])], base);
        expect(all.flatMap((o) => o.refs)).to.deep.equal([]);
    });
    it("never in the reference list, a table, the page's header, nor a caption's own label", () => {
        const own = block("caption", [21, 48, 100, 431, 130], "Figure 7. The upper part of figure 2, as in figure 7(a). See Fig. 8.", { flowClass: "auxiliary" });
        const all = read([
            own, ...[true, false, true].map((reference) => block("paragraph", [22, 48, 100, 431, 130], "Smith, A. 2010 Figure 1 of a paper.", reference ? { reference } : {})), block("table", [23, 48, 100, 431, 130], "Figure 1"),
            par("See figure 1", 23, { flowClass: "excluded" }),
        ]);
        expect(all.flatMap((o) => o.refs.map((m) => id(o) + "=" + m.text))).to.deep.equal(["f2=The upper part of figure 2, as in figure 7(a)."]);
    });
    it("a reference list Zotero did not flag: known by its [n], or by its title", () => {
        // Phys. Rev. Fluids 8, 073606: three lists, no flag, no title; [52] is a note on an equation.
        const item = (n: number, t: string) => block("listitem", [20, 48, 300 - 20 * n, 431, 315 - 20 * n], t);
        const list = (label: (n: number) => string) => ({ type: "list", anchor: { pageRects: [[20, 48, 100, 431, 300]] }, content: [1, 2, 3, 4, 5].map((n) => item(n, label(n) + (n === 3 ? "A similar form of Eq. (2.2), see figure 1." : "Smith A. A paper."))) });
        const names = (blocks: unknown[]) => read(blocks).flatMap((o) => o.refs.map(() => id(o)));
        expect(names([list((n) => "[" + n + "] ")])).to.deep.equal([]);
        expect(names([list(() => "")])).to.deep.equal(["f1", "e2.2"]);
        expect(names([block("heading", [20, 48, 320, 431, 330], "References"), list(() => "")])).to.deep.equal([]);
        expect(names([block("heading", [20, 48, 320, 431, 330], "References"), list(() => ""), block("heading", [21, 48, 320, 431, 330], "Appendix A"), par("See figure 1.", 21)])).to.deep.equal(["f1"]);
    });
    it("parts with captions of their own: the one the letter says, all without a letter (red on dce271698)", () => {
        const parts = ["3a", "3b", "3c", "4"].map((n, i) => block("caption", [9 + i, 48, 100, 431, 130], "Fig. " + n + ". The caption of it.", { flowClass: "auxiliary" }));
        const of = (text: string) => read([par(text)], parts).filter((x) => x.refs.length).map(id);
        expect(of("The crown is seen in Fig. 3b.")).to.deep.equal(["f3b"]);
        expect(of("The crown is seen in Fig. 3(b).")).to.deep.equal(["f3b"]);
        expect(of("The crown is seen in Figs. 3a,c.")).to.deep.equal(["f3a", "f3c"]);
        expect(of("The crown is seen in Fig. 3(a–c).")).to.deep.equal(["f3a", "f3b", "f3c"]);
        expect(of("The crown is seen in Fig. 3.")).to.deep.equal(["f3a", "f3b", "f3c"]);
        expect(of("The crown is seen in Fig. 4b.")).to.deep.equal(["f4"]);
        // The letters written apart, and the parts between two of a range.
        for (const [text, want] of [["Figs. 3a and b", "f3a f3b"], ["Figs. 3(a) and (b)", "f3a f3b"], ["Fig. 3a, b", "f3a f3b"], ["Figs. 3a, b and c", "f3a f3b f3c"], ["Figs. 3a & c", "f3a f3c"], ["Figs. 3a to c", "f3a f3b f3c"],
            ["Figs. 3(a)–(c)", "f3a f3b f3c"], ["Figs. 3a–3c", "f3a f3b f3c"], ["Figs. 3a to 3c", "f3a f3b f3c"], ["Figs. 3b–4", "f3b f3c f4"], ["Figs. 3a and 4", "f3a f4"], ["Fig. 3B", "f3b"], ["Fig. 3a and a drop", "f3a"]]) {
            expect(of("The crown is seen in " + text + ".").join(" "), text).to.equal(want);
        }
        // One caption for two panels has the first one's letter: one that no caption has is some part's.
        const pairs = ["3a,b", "3c,d"].map((n, i) => block("caption", [9 + i, 48, 100, 431, 130], "Fig. " + n + ". The caption of it.", { flowClass: "auxiliary" }));
        expect(read([par("The crown is seen in Fig. 3b,c.")], pairs).filter((x) => x.refs.length).map(id)).to.deep.equal(["f3a", "f3c"]);
        // Zotero's own link, on words that the reading does not know as a mention: of the other part, it is no mention of this one.
        const linked = (words: string) => read([par(["The crown is seen in panel ", { t: words, refs: [[0]] }, " of it."])], [{ ...parts[0], backRefs: [[4, 1]] }, ...parts.slice(1)]).filter((x) => x.refs.length).map(id);
        expect(linked("3a")).to.deep.equal(["f3a"]);
        expect(linked("3A")).to.deep.equal(["f3a"]);
        expect(linked("3b")).to.deep.equal([]);
    });
    it("a number two entries have: only where Zotero linked it", () => {
        const twice = [block("caption", [2, 48, 100, 431, 130], "Figure 1. The first chapter's."), block("caption", [9, 48, 100, 431, 130], "Figure 1. The second chapter's.", { backRefs: [[2, 1]] })];
        const r = read([par(["It is in ", { t: "figure 1", refs: [[1]] }, " here. And in figure 1 again."], 10)], twice);
        expect(r.map((o) => o.refs.map((m) => m.text))).to.deep.equal([[], ["It is in figure 1 here."]]);
    });
    it("Extended Data and supplementary ones are their own", () => {
        const base = [...caps.slice(0, 2), block("caption", [20, 48, 100, 431, 130], "Extended Data Fig. 1 | Raw data."), block("caption", [21, 48, 100, 431, 130], "Figure S2. More data.")];
        expect(named("See Extended Data Fig. 1 and Fig. S2, not Fig. 2.", base)).to.deep.equal(["f2=Fig. 2", "fED:1=Extended Data Fig. 1", "fS2=Fig. S2"]);
    });
    it("Chinese", () => {
        const base = [1, 2].map((n) => block("caption", [n, 48, 100, 431, 130], "图" + n + " 实验装置"));
        expect(named("实验装置如图1所示。结果见图2(a)。", base)).to.deep.equal(["f1=图1", "f2=图2(a)"]);
    });
});

describe("doc-mentions: the sentence and its place", () => {
    const at = (blocks: unknown[], what: string) => read(blocks).find((o) => id(o) === what)!.refs;
    it("one entry per sentence, the mention's span in it, spaces collapsed", () => {
        const ms = at([par("First, a word. The drop of Smith et al. rises\n (see  Fig. 2), and Fig. 2 says why. In Fig. 2 it falls. No more.")], "f2");
        expect(ms.map((m) => m.text)).to.deep.equal(["The drop of Smith et al. rises (see Fig. 2), and Fig. 2 says why.", "In Fig. 2 it falls."]);
        expect(ms.map((m) => m.text.slice(...m.at))).to.deep.equal(["Fig. 2", "Fig. 2"]);
    });
    it("a raised citation after the stop belongs to the sentence it ends", () => {
        expect(at([par("They spread on films.12 The crown (Fig. 2) grows.")], "f2")[0].text).to.equal("The crown (Fig. 2) grows.");
    });
    it("a stop after a number or a letter that names an object ends the sentence before a capital or a bracket", () => {
        const s = (t: string) => at([par(t)], "f2")[0].text;
        expect(s("The values are given in Table I. Once it is known, figure 2 follows.")).to.equal("Once it is known, figure 2 follows.");
        expect(s("It is derived in Appendix A. Moreover, figure 2 shows it.")).to.equal("Moreover, figure 2 shows it.");
        expect(s("See figure 2 in Fig. 15. (Fig. 16) shows the rest.")).to.equal("See figure 2 in Fig. 15.");
        expect(s("See the video in SM. [(c) and (d)] The values of figure 2.")).to.equal("[(c) and (d)] The values of figure 2.");
        // Not a name's initial, nor an abbreviation.
        expect(s("The figure 2 of A. Smith is not meant.")).to.equal("The figure 2 of A. Smith is not meant.");
        expect(s("As figure 2 shows, Smith et al. (Fig. 3) are right.")).to.equal("As figure 2 shows, Smith et al. (Fig. 3) are right.");
    });
    it("a paragraph cut by a page: one sentence, a word cut by a hyphen whole, the mention's own page", () => {
        const map = (page: number, y: number, n: number) => [[0, page, 48, y, 431, y + 10, ...Array.from({ length: n }, () => 5)]];
        const first = par([{ t: "One thing. The infor-", map: map(3, 50, 18) }], 3);
        const second = par([{ t: "mation of figure 2 is here.", map: map(4, 640, 22) }], 4, { previousPart: [BASE.length] });
        expect(at([first, par("Between them, a note.", 3), second], "f2")).to.deep.equal([{ page: 4, rect: [48, 640, 431, 650], text: "The information of figure 2 is here.", at: [19, 27], boxes: [[4, 88, 640, 123, 650]], spans: [{ path: String(BASE.length + 2), run: 0, from: 10, to: 18 }] }]);
    });
    it("the line it stands on, not the paragraph's first", () => {
        const line = (y: number, n: number) => [0, 1, 48, y, 431, y + 10, ...Array.from({ length: n }, () => 5)];
        const ms = at([par([{ t: "The drop rises. Then ", map: [line(280, 13), line(268, 4)] }, { t: "it falls in figure 2 again.", map: [line(268, 7), line(256, 15)] }])], "f2");
        expect(ms.map((m) => [m.page, ...m.rect])).to.deep.equal([[1, 48, 256, 431, 266]]);
    });
    it("a mention that opens a line, after lines whose end hyphen the text has lost", () => {
        // The first number of a line of letters: 1 when its last one is such a hyphen.
        const line = (y: number, n: number, hyphen = 0) => [hyphen, 1, 48, y, 431, y + 10, ...Array.from({ length: n }, () => 5)];
        const ms = at([par([{ t: "A drop is on the movement. Figure 2 shows it.", map: [line(280, 17, 1), line(268, 5), line(256, 15)] }])], "f2");
        expect(ms.map((m) => m.rect[1])).to.deep.equal([256]);
    });
    it("Zotero's links join ours: the same sentence once, one the text does not spell kept, a wrong one left out", () => {
        const base = BASE.map((b) => ({ ...b })), n = BASE.length;
        base[1].backRefs = [[n, 1], [n + 1, 1], [n + 2, 1], [n + 3, 1]];
        const ms = read([
            par(["It is in ", { t: "figure 2", refs: [[1]] }, " here."]), par(["The lower ", { t: "2(b)", refs: [[1]] }, " is new."], 2),
            par(["But ", { t: "figure 3", refs: [[1]] }, " is another."], 3), par(["The words {", { t: "m", refs: [[1]] }, "agnified} say no number."], 4),
        ], base).find((o) => id(o) === "f2")!.refs;
        expect(ms.map((m) => m.page + ":" + m.text.slice(...m.at))).to.deep.equal(["1:figure 2", "2:2(b)"]);
    });
    it("a long sentence is cut far from the mention, with its mark", () => {
        const m = at([par("The word " + "word ".repeat(200) + "in figure 2 is " + "word ".repeat(200) + "over.")], "f2")[0];
        expect(m.text.length).to.be.below(700);
        expect(m.text[0] + m.text.slice(-1)).to.equal("……");
        expect(m.text.slice(...m.at)).to.equal("figure 2");
    });
    it("in the document's order", () => {
        expect(at([par("Late, figure 2.", 8), par("Early, figure 2.", 5), par("Then figure 2.", 5)], "f2").map((m) => m.text)).to.deep.equal(["Early, figure 2.", "Then figure 2.", "Late, figure 2."]);
    });
});

describe("doc-mentions: the boxes of a mention's own letters", () => {
    /** A line of a text map: 5 points a letter, 3 before each word after the first. */
    const line = (text: string, y: number, flags = 0) => {
        const w: Array<number | number[]> = [];
        text.split(" ").forEach((word, k) => [...word].forEach((_c, i) => { w.push(k && !i ? [3, 5] : 5); }));
        const wide = w.reduce((s: number, c) => s + (Array.isArray(c) ? c[0] + c[1] : c), 0);
        return [flags, 1, 48, y, 48 + wide, y + 10, ...w] as number[];
    };
    const boxes = (runs: Run[]) => read([par(runs)]).filter((o) => id(o) === "f1").flatMap((o) => o.refs.map((m) => m.boxes))[0];
    it("on its line, not another number's before it", () => {
        // "In figure 10, figure 1": 48 + 10 + 3 + 30 + 3 + 15 + 3 = 112; then 30 + 3 + 5.
        const t = "In figure 10, figure 1 it";
        expect(boxes([{ t, map: [line(t, 200)] }])).to.deep.equal([[1, 112, 200, 150, 210]]);
    });
    it("over two lines, and over two runs", () => {
        expect(boxes([{ t: "As in figure 1 here.", map: [line("As in figure", 200), line("1 here.", 188)] }])).to.deep.equal([[1, 74, 200, 104, 210], [1, 48, 188, 53, 198]]);
        const a = "See figure ", first = line(a.trim(), 200);
        expect(boxes([{ t: a, map: [first] }, { t: "1", map: [[0, 1, 99, 200, 104, 210]] }, " here."])).to.deep.equal([[1, 66, 200, 96, 210], [1, 99, 200, 104, 210]]);
    });
    it("named twice in one sentence: one entry, the boxes of both; the numbers of one list once", () => {
        const t = "In figure 1 or in figure 1 it", ms = read([par([{ t, map: [line(t, 200)] }])]).find((o) => id(o) === "f1")!.refs;
        // The second: 48 + 10 + 3 + 30 + 3 + 5 + 3 + 10 + 3 + 10 + 3 = 128; then 30 + 3 + 5.
        expect(ms.map((m) => [m.boxes, m.more])).to.deep.equal([[[[1, 61, 200, 99, 210]], [[[1, 128, 200, 166, 210]]]]]);
        const u = "In figure 1 alone", one = read([par([{ t: u, map: [line(u, 200)] }])]).find((o) => id(o) === "f1")!.refs;
        expect(one[0]).to.not.have.property("more");
    });
    it("no text map: the block's box", () => {
        expect(boxes(["As in figure 1 here."])).to.deep.equal([[1, 48, 100, 431, 300]]);
    });
});

describe("doc-mentions: the same letters in the structure (Reading Mode)", () => {
    interface Any { text?: string; content?: Any[] }
    /** The words the spans of a mention point at, read from the blocks as Reading Mode's page has them. */
    const words = (all: unknown[], spans: ReadonlyArray<{ path: string; run: number; from: number; to: number }>) => spans.map((s) => {
        const at = s.path.split(".").reduce<Any>((n, k) => (n.content as Any[])[Number(k)], { content: all as Any[] });
        return ((at.content as Any[])[s.run].text as string).slice(s.from, s.to);
    }).join("");
    const said = (blocks: unknown[]) => read(blocks).flatMap((o) => o.refs.map((m) => [id(o), m.text.slice(...m.at), words([...BASE, ...blocks], m.spans), ...(m.moreSpans || []).map((x) => words([...BASE, ...blocks], x))]));
    it("over several runs, a link among them", () => {
        expect(said([par(["As ", { t: "Figs. 2", refs: [[1]] }, " and ", "3 show."])])).to.deep.equal([["f2", "Figs. 2", "Figs. 2"], ["f3", "Figs. 2 and 3", "Figs. 2 and 3"]]);
    });
    it("in a list's item", () => {
        const item = (t: string) => ({ ...par(t), type: "listitem" });
        expect(said([{ type: "list", content: [item("Nothing here."), item("We look at table 1 first.")] }])).to.deep.equal([["t1", "table 1", "table 1"]]);
    });
    it("in a paragraph's second part, and over both", () => {
        const n = BASE.length;
        expect(said([par("It rises, as seen in"), par("figure 4 again.", 2, { previousPart: [n] })])).to.deep.equal([["f4", "figure 4", "figure 4"]]);
        expect(said([par("It rises, as seen in figure"), par("4 again.", 2, { previousPart: [n] })])).to.deep.equal([["f4", "figure 4", "figure4"]]);
    });
    it("each place of a sentence that says it twice", () => {
        expect(said([par([{ t: "One -see figure 1- whereas the other -see figure 1- is not.", map: [[0, 1, 48, 200, 431, 210, ...Array.from({ length: 49 }, () => 5)]] }])])).to.deep.equal([["f1", "figure 1", "figure 1", "figure 1"]]);
    });
    it("an entry's own blocks", () => {
        const all = read([]);
        expect(all.map((o) => o.path)).to.deep.equal([...BASE.keys()].map(String));
        expect(all.find((o) => o.num === "2.1")?.body).to.deep.equal([all.find((o) => o.num === "2.1")?.path]);
    });
});
