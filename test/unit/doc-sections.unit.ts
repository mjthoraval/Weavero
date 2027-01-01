// Node-tier unit tests for src/lib/doc-sections.ts (where a paper's text names its own sections, appendices and chapters) --
// plain Node via `npm run test:unit`, no Zotero. The sentences are made up after the kinds of real papers.
import { expect } from "chai";
import { wvDocSectionObjs, wvDocSections, wvDocSectionSteps, wvDsBest, wvDsHeads, wvDsPrinted, wvDsRows } from "../../src/lib/doc-sections";
import type { WvDoMarked } from "../../src/lib/doc-objects";
import type { WvDsHead } from "../../src/lib/doc-sections";

const block = (type: string, text: string | Array<{ t: string; refs?: number[][] }>, page = 1, more: object = {}) => ({
    type, anchor: { pageRects: [[page, 48, 100, 431, 300]] }, ...more,
    content: (typeof text === "string" ? [{ t: text }] : text).map((r) => ({ text: r.t, ...("refs" in r ? { refs: r.refs } : {}) })),
});
const heads = (...titles: string[]): WvDsHead[] => titles.map((title, i) => ({ title, at: { page: 2 + i, rect: [48, 600, 300, 615] } }));
const PAPER = heads("1. Introduction", "2. Theory", "2.1 Early times", "2.2 Late times", "2.3. Limits", "3 Experiments", "4. Results", "5. Discussion", "5.1. Two regimes", "5.2. One more", "Appendix A. Image analysis", "Appendix B", "References");
const ROMANS = heads("I. INTRODUCTION", "II. METHOD", "A. Set-up", "B. Liquids", "III. RESULTS", "A. Films", "IV. CONCLUSION", "APPENDIX A: PROOFS", "APPENDIX B: DATA");
const BOOK = heads("Chapter 1 Waves", "1.1 Linear waves", "1.2 Others", "Chapter 2. Films", "2.1 Thin films", "Chapter Three", "3.1 Drops");
/** The headings the text names, each with the words it names it by. */
const read = (blocks: unknown[], h: WvDsHead[] = PAPER) => wvDocSections(blocks, h).flatMap((s) => s.refs.map((m) => s.num + "=" + m.text.slice(...m.at)));
const named = (text: string, h?: WvDsHead[]) => read([block("paragraph", text)], h);

describe("doc-sections: an author's initial after a list is no section", () => {
    it("the list ends before it, with or without a second initial", () => {
        for (const who of ["A. Lostrel", "B. Orvan", "A.B. Lostrel", "A. B. Lostrel", "A.-B. Lostrel"]) {
            expect(named(`As in Sections 2 and 3, ${who} [4] finds that drops fall.`)).to.deep.equal(["2=Sections 2", "3=Sections 2 and 3"]);
            expect(named(`As in Secs. II and III, ${who} [4] finds that drops fall.`, ROMANS)).to.deep.equal(["II=Secs. II", "III=Secs. II and III"]);
        }
        expect(named("As in Appendices A and B, C. Lostrel [4] finds it.", heads("1. Films", "2. Drops", "Appendix A", "Appendix B", "Appendix C"))).to.deep.equal(["A=Appendices A", "B=Appendices A and B"]);
        expect(named("As in Secs. II and III, V. Lostrel [4] finds it.", heads("I. FILMS", "II. DROPS", "III. JARS", "IV. RIMS", "V. END"))).to.deep.equal(["II=Secs. II", "III=Secs. II and III"]);
    });
    it("a list of letters or Roman numbers that ends a sentence is whole", () => {
        expect(named("It is in Appendices A and B. The drops fall.")).to.deep.equal(["A=Appendices A", "B=Appendices A and B"]);
        expect(named("It is in Secs. II A and B. We show it.", ROMANS)).to.deep.equal(["II.A=Secs. II A", "II.B=Secs. II A and B"]);
        const five = heads("I. FILMS", "II. DROPS", "III. JARS", "IV. RIMS", "V. END");
        expect(named("It is in Secs. II and V. We show it.", five)).to.deep.equal(["II=Secs. II", "V=Secs. II and V"]);
        expect(named("It is in Secs. II, III, and V. We show it.", five)).to.deep.equal(["II=Secs. II", "III=Secs. II, III", "V=Secs. II, III, and V"]);
    });
    it("after numbers a letter that ends the sentence is left out: nobody can tell", () => {
        expect(named("It is in Sections 2 and A. The drops fall.")).to.deep.equal(["2=Sections 2"]);
        expect(named("It is in Sections 2 and A, where drops fall.")).to.deep.equal(["2=Sections 2", "A=Sections 2 and A"]);
    });
});

describe("doc-sections: what a sentence names", () => {
    const cases: Array<[string, string[]]> = [
        ["The set-up is given in Section 3, with a camera.", ["3=Section 3"]],
        ["Section 2.1 gives the early times.", ["2.1=Section 2.1"]],
        ["We follow §5.2 here (see also § 3).", ["5.2=§5.2", "3=§ 3"].sort()],
        ["As shown in Sect. 2 and in Sec. 4, it holds.", ["2=Sect. 2", "4=Sec. 4"]],
        ["It is discussed in section 2.2.", ["2.2=section 2.2"]],
        ["This is the subject of subsection 2.3.", ["2.3=subsection 2.3"]],
        // Lists and ranges.
        ["See Sections 2 and 3.", ["2=Sections 2", "3=Sections 2 and 3"]],
        ["In §§2.1–2.3 we do it.", ["2.1=§§2.1", "2.2=§§2.1–2.3", "2.3=§§2.1–2.3"]],
        ["Details are in Appendix A.", ["A=Appendix A"]],
        ["The proofs are in Appendices A and B.", ["A=Appendices A", "B=Appendices A and B"]],
        ["In Section 3 of this paper we do it.", ["3=Section 3"]],
        ["In Section 3 of the present article we do it.", ["3=Section 3"]],
        ["We extend Smith (2010) in Section 3.", ["3=Section 3"]],
        // Other languages.
        ["Comme on le verra dans la section 3, c'est vrai.", ["3=section 3"]],
        ["Dies wird in Abschnitt 2.1 und Anhang B gezeigt.", ["2.1=Abschnitt 2.1", "B=Anhang B"]],
        ["结果见第3节和附录A。", ["3=第3节", "A=附录A"]],
        // The text layer lost a space.
        ["The model of Section3 is used, and appendixA too.", ["3=Section3", "A=appendixA"]],
        ["The operator in §2and the others in Section 3gives it.", ["2=§2", "3=Section 3"]],
        ["In §4still, not in section 3cm below nor in section 3rd.", ["4=§4"]],
        ["The sectional view and the Second one.", []],
        // One section's word, then a value.
        ["In Section 3, 4 drops are used.", ["3=Section 3"]],
        // Another work's.
        ["This is Section 2 of Smith (2010).", []],
        ["See Section 2 of the book by Smith.", []],
        ["See Section 2 of the report [4].", []],
        ["It is known [3, section 2].", []],
        ["It is known (Smith 2010, Section 3).", []],
        ["It is known; see Smith (2010), Section 3.", []],
        ["See Appendix B of [5].", []],
        ["See Appendix B [5].", []],
        ["It is given in their Appendix B.", []],
        ["It is given in Smith's Section 3.", []],
        ["See SI Appendix, section 2.", []],
        ["See SI Appendix A.", []],
        // Review of 30 Dec.
        ["Sections 4–5 μm thick were cut.", []],
        ["Sections 4 to 5 mm wide, sections 3 and 4 mm wide.", []],
        ["See Section 2 and Section 3 of Smith (2010).", []],
        ["See Section 2, Section 3 and Section 4 of Smith (2010).", []],
        ["See Appendix A and Appendix B of [5].", []],
        ["See Section 3 and 4 of [7].", []],
        ["As in earlier work [5] (Section 3), it holds.", ["3=Section 3"]],
        ["It is known (Smith 2010; Section 3), as in this work (Section 2).", ["2=Section 2", "3=Section 3"]],
        ["Then u = Sec2 θ, or sec2 θ, in Sec 2.", ["2=Sec 2"]],
        ["The part Section A is hot (see Appendix A).", ["A=Appendix A"]],
        ["The proof is in Section A.", ["A=Section A"]],
        ["See Ref. 5, Section 3, and Ref. 5 (Section 3).", []],
        ["See Section 3, Ref. [5], or Section 3 (Ref. [5]).", []],
        ["See Batchelor [5, p. 12, Section 3] and (1967, pp. 3-4, Section 3).", []],
        ["See Section 3 therein, or Section 3 in the book.", []],
        // Review of 30 Dec, second: laws, works named otherwise, parts of an apparatus.
        ["Under Section 3(b) of the Act.", []],
        ["Under Section 3(a)(1) of the Clean Air Act.", []],
        ["It falls under § 3(b) of the Act.", []],
        ["Under § 3 BGB it holds.", []],
        ["Nach § 3 Abs. 2 BGB gilt es.", []],
        ["According to Section 3 EPBC Act.", []],
        ["See DIN 1234, Section 5.", []],
        ["A Section 5 permit is needed.", []],
        ["See Smith et al., Section 3.", []],
        ["See Lamb, Hydrodynamics, §3.", []],
        ["See Batchelor's book, Section 3.", []],
        ["See the PhD thesis of Smith, Section 3.", []],
        ["In Smith's paper, see Section 3.", []],
        ["In that paper, Section 3 deals with it.", []],
        ["See the accompanying paper, Section 3.", []],
        ["See Ref. 5's Section 3.", []],
        ["See ibid., Section 3.", []],
        ["See Sections 3 and 4, respectively, of Smith (2010).", []],
        ["See Section 3, Smith (2010).", []],
        ["See Section 3 and Fig. 2 of Smith (2010).", []],
        ["See Section 3 and Eq. (4) of [7].", []],
        ["See [5; Section 3].", []],
        ["See Chapter 2, Section 3.", []],
        ["See Section 3 of Chapter 2.", []],
        ["See Chapter 4, Section 2.1.", []],
        ["As in Chapter 2 (Section 2.1), and in Section 2.2 of Chapter II.", ["2.1=Section 2.1", "2.2=Section 2.2"]],
        ["We begin with a brief review of GLM (Section 2).", ["2=Section 2"]],
        ["The flow in section 2 (diameter 3 mm) is laminar.", []],
        ["Bernoulli between section 1 and section 2 gives p.", []],
        ["The inlet of section 2 is heated.", []],
        ["In Section 3, Smith (2010) is compared with Table 2.", ["3=Section 3"]],
        ["See Table 1, Figure 2, Section 3.", ["3=Section 3"]],
        ["At the end of section 3 (see Fig. 2), it is shown.", ["3=section 3"]],
        ["See Section 3 and Fig. 2 of this paper.", ["3=Section 3"]],
        ["In Sections 3 and 4, respectively, we show both.", ["3=Sections 3", "4=Sections 3 and 4"]],
        ["Section 3(b) shows it.", ["3=Section 3"]],
        ["See the companion paper [Section 3] in this volume, Section 4 in this volume, and §2*8.", []],
        ["Section 3 Experiments are described with Section 2.", ["2=Section 2"]],
        ["Section 4 We show the results in detail.", ["4=Section 4"]],
        ["See Section 3 in Landau and Lifshitz.", []],
        ["See the companion paper, Section 3.", []],
        ["See Section 3 in the online appendix.", []],
        ["In Sections 2 and 3, A drop falls.", ["2=Sections 2", "3=Sections 2 and 3"]],
        ["See Section 2 and Section 3 of this paper.", ["2=Section 2", "3=Section 3"]],
        ["Appendices B and A describe it.", ["A=Appendices B and A", "B=Appendices B"]],
        ["In Section 3 (see Fig. 5) it is.", ["3=Section 3"]],
        ["See the Online Appendix B.", []],
        ["See Supplementary Section 3.", []],
        ["See Section 3 in the Supplementary Material.", []],
        // A law, a standard.
        ["As in Section 3 of the Act, it is so.", []],
        ["As in Section 3 of this Act, it is so.", []],
        ["Under the Clean Air Act, Section 3, it is so.", []],
        ["It follows ISO 1234, Section 4.", []],
        // No section of a text.
        ["We look at the cross-section 3 of the tube.", []],
        ["The cross section 3 is round.", []],
        ["The test section 2 m long is made of glass.", []],
        ["The test section 2 is made of glass.", []],
        ["We cut the frozen section 3 again.", []],
        ["It lasts 3 sec. 5 drops follow.", []],
        ["In section 3 mm below the top.", []],
        ["The dissection 3 was done.", []],
        ["It forms a flat disk of section A and thickness e.", []],
        ["It breaks into sections 4:51 in length.", []],
        // A number no heading has.
        ["See Section 7 and Appendix C.", []],
        ["See Section 2.4.", []],
        ["See Section 3b.", []],
    ];
    for (const [text, want] of cases) it(text, () => { expect(named(text).sort()).to.deep.equal(want.slice().sort()); });

    it("reads Roman numbers, with the letter under them", () => {
        expect(named("See Sec. II and Sec. II B.", ROMANS)).to.deep.equal(["II=Sec. II", "II.B=Sec. II B"]);
        expect(named("See Section II-A, Section III.A.", ROMANS)).to.deep.equal(["II.A=Section II-A", "III.A=Section III.A"]);
        expect(named("See Secs. II–IV.", ROMANS)).to.deep.equal(["II=Secs. II", "III=Secs. II–IV", "IV=Secs. II–IV"]);
        expect(named("In Sec.IV, not in Sec. IIB.", ROMANS)).to.deep.equal(["IV=Sec.IV"]);
        expect(named("See Appendix A.", ROMANS)).to.deep.equal(["A=Appendix A"]);
        // No part D of II: none, not II.
        expect(named("See Sec. II D.", ROMANS)).to.deep.equal([]);
    });
    it("reads the third level of such a paper, or nothing", () => {
        const h = heads("I. INTRODUCTION", "II. METHOD", "A. Set-up", "1. Cells", "2. Light", "a. Lamps", "B. Liquids", "III. END");
        expect(named("See Sec. II A 2 and Sec. II A 2 a.", h)).to.deep.equal(["II.A.2=Sec. II A 2", "II.A.2.a=Sec. II A 2 a"]);
        expect(named("See Sec. II B 1.", h)).to.deep.equal([]);
        expect(named("See Secs. II A–B, and Secs. II A and B.", h)).to.deep.equal(["II.A=Secs. II A", "II.B=Secs. II A–B"]);
    });
    it("reads a book's chapters; its \"Section 3\" is nobody's", () => {
        expect(named("See Chapter 2 and chapter 3.", BOOK)).to.deep.equal(["2=Chapter 2", "3=chapter 3"]);
        expect(named("See Section 2.1, not Section 3.", BOOK)).to.deep.equal(["2.1=Section 2.1"]);
        expect(named("See Chapter 3 of this thesis.", BOOK)).to.deep.equal(["3=Chapter 3"]);
        // A paper has no chapters.
        expect(named("See Chapter 3.")).to.deep.equal([]);
    });
});

describe("doc-sections: the headings that are targets", () => {
    it("a number two headings have is none", () => {
        expect(named("See Section 2 and Section 3.", heads("1 A", "2 Theory", "3 Data", "2 Theory again", "4 End"))).to.deep.equal(["3=Section 3"]);
    });
    it("a number that stands alone among others is none", () => {
        expect(named("See Section 10.", heads("Introduction", "10 years later", "The end"))).to.deep.equal([]);
        expect(named("See Appendix A.", heads("1. Introduction", "2. Theory", "A simple model", "3. End"))).to.deep.equal([]);
    });
    it("letters after the numbers are appendices", () => {
        const h = heads("1 Introduction", "2 Theory", "References", "A Proofs", "B More data", "B.1 Runs");
        expect(named("See Appendix A, Section B.1 and Appendix B.", h)).to.deep.equal(["A=Appendix A", "B=Appendix B", "B.1=Section B.1"]);
    });
    it("a chapter's heading is the one before its sections, never its questions or its solutions at the end", () => {
        const h = heads("Chapter 1 Waves", "1.1 Linear waves", "CHAPTER 1 REVIEW QUESTIONS AND PROBLEMS", "2.1 Thin films", "Chapter 2");
        expect(named("See Chapter 1, and Chapter 2, and Section 2.1.", h)).to.deep.equal(["1=Chapter 1", "2.1=Section 2.1"]);
        // Each chapter's sections from 1.
        expect(named("See Chapter 2.", heads("Chapter 1", "1.1 Air", "2.1 Water", "Chapter 2", "1.1 Oil", "2.1 Salt", "2.2 Ice"))).to.deep.equal(["2=Chapter 2"]);
    });
    it("a heading without a place is no target", () => {
        expect(named("See Section 2.", [{ title: "1. A", at: null }, { title: "2. B", at: null }])).to.deep.equal([]);
    });
});

describe("doc-sections: where nothing is read", () => {
    it("a heading, a running head, a contents list, the reference list", () => {
        expect(read([
            block("heading", "Appendix A. Image analysis"),
            block("paragraph", "Appendix A. Image analysis"),
            block("paragraph", "Appendix A. Image analysis of the drops is done here."),
            block("listitem", "Appendix A Image analysis 45"),
            block("listitem", "Section 3 Experiments . . . . . . . 12"),
            block("paragraph", "Appendix B Power-law spectra 696"),
            block("paragraph", "Appendix B. More of the data."),
            block("paragraph", "as it was said in the"), block("paragraph", "Appendix B. More of the data: all of them", 2),
            block("paragraph", "See Section 3.", 1, { flowClass: "excluded" }),
            block("heading", "References"),
            { ...block("paragraph", "Smith J. 2010 Drops, see Section 3 there."), reference: true },
        ])).to.deep.equal([]);
    });
    it("an article is no letter: Roman papers", () => {
        const r = (t: string) => named(t, ROMANS);
        expect(r("In Secs. II and III, I show it.")).to.deep.equal(["II=Secs. II", "III=Secs. II and III"]);
        expect(r("See Secs. II and III. A drop falls.")).to.deep.equal(["II=Secs. II", "III=Secs. II and III"]);
        expect(r("In Sec. II A drop falls.")).to.deep.equal([]);
        expect(r("The tensors of Sec. II.A correspond to it.")).to.deep.equal(["II.A=Sec. II.A"]);
        expect(r("Sec. II A describes it, and in Sec. II A we do.")).to.deep.equal(["II.A=Sec. II A"]);
        expect(r("As described in Sec. B, it is.")).to.deep.equal([]);
        expect(r("As described in Appendix B, it is.")).to.deep.equal(["B=Appendix B"]);
    });
    it("a letter between two numbered headings is no appendix", () => {
        expect(named("See Appendix A.", heads("1 Introduction", "2 Methods", "A. Cells", "B. Light", "3 Results"))).to.deep.equal([]);
        expect(named("See Section B.", heads("1 Introduction", "2 Methods", "A. Cells", "B. Light", "3 Results"))).to.deep.equal(["B=Section B"]);
        expect(named("See Appendix A.", heads("1 Introduction", "2 Methods", "3 Results", "A. Proofs", "B. Data"))).to.deep.equal(["A=Appendix A"]);
    });
    it("where the PDF's own link goes elsewhere", () => {
        const at = (page: number) => ({ type: "heading", anchor: { pageRects: [[page, 48, 600, 300, 615]] }, content: [{ text: "3 Experiments" }] });
        const says = (refs: number[][]) => block("paragraph", [{ t: "See " }, { t: "Section 3", refs }, { t: "." }]);
        expect(read([at(7), at(12), says([[0]])])).to.deep.equal(["3=Section 3"]);
        expect(read([at(7), at(12), says([[1]])])).to.deep.equal([]);
    });
    it("a link into the section, or a little over its heading, is that section's", () => {
        const at = (y: number) => ({ type: "paragraph", anchor: { pageRects: [[7, 48, y - 15, 300, y]] }, content: [{ text: "Words." }] });
        const says = (refs: number[][]) => block("paragraph", [{ t: "See " }, { t: "Section 3", refs }, { t: "." }]);
        for (const y of [400, 640, 690]) expect(read([at(y), says([[0]])]), String(y)).to.deep.equal(["3=Section 3"]);
    });
    it("one mention for a sentence, one for each sentence", () => {
        expect(named("Section 3 is long. As Section 3 says, and Section 3 again, it is.")).to.deep.equal(["3=Section 3", "3=Section 3"]);
    });
});

describe("doc-sections: as the page and the Outline tab show them", () => {
    const node = (title: string, page: number, items: object[] = []) => ({ title, position: { pageIndex: page, rects: [[48, 600, 300, 615]] }, items });
    it("the headings: the source the Outline tab shows first, its entries in their order", () => {
        const extracted = [node("1 A", 1, [node("1.1 B", 2)]), { title: "No place", position: null }], embedded = [node("One", 1)], zotero = [node("Z", 1)];
        const titles = (o: Parameters<typeof wvDsHeads>[0]) => wvDsHeads(o).map((h) => h.title + (h.at ? "@" + h.at.page : ""));
        expect(titles({ extracted, embedded, zotero })).to.deep.equal(["1 A@1", "1.1 B@2", "No place"]);
        expect(titles({ extracted, embedded, zotero, embeddedFirst: true })).to.deep.equal(["One@1"]);
        expect(titles({ extracted: [], embedded, zotero })).to.deep.equal(["One@1"]);
        expect(titles({ extracted: [], embedded: [], zotero })).to.deep.equal(["Z@1"]);
        expect(titles({ extracted: [], embedded: [], zotero: [] })).to.deep.equal([]);
    });
    it("the headings the document prints: in its order, where they are, none of the running heads", () => {
        const at = (type: string, text: string, more: object = {}) => ({ type, anchor: { pageRects: [[3, 48, 600, 120, 615]] }, content: [{ text }], ...more });
        expect(wvDsPrinted({ content: [at("heading", "2  Theory"), at("paragraph", "2 Words"), at("heading", "Running", { flowClass: "excluded" }), { type: "heading", content: [{ text: "Nowhere" }] }] }))
            .to.deep.equal([{ title: "2 Theory", at: { page: 3, rect: [48, 600, 120, 615] } }]);
        expect(wvDsPrinted(null)).to.deep.equal([]);
    });
    it("the outline's headings, or the printed ones: when there is none, and when none of its titles has a number", () => {
        const s = { content: [{ type: "heading", anchor: { pageRects: [[3, 48, 600, 120, 615]] }, content: [{ text: "2.1 Methods" }] }] }, o = (title: string) => ({ embedded: [], extracted: [node(title, 3)], zotero: [] });
        const best = (x: Parameters<typeof wvDsBest>[0]) => wvDsBest(x, s).map((h) => h.title);
        expect(best(o("2.1. Methods"))).to.deep.equal(["2.1. Methods"]);
        expect(best(o("Methods"))).to.deep.equal(["2.1 Methods"]);
        expect(best(null)).to.deep.equal(["2.1 Methods"]);
    });
    it("a section named: its heading's words, box and block, and its start in its own column", () => {
        const at = (type: string, text: string, r: number[], page = 3) => ({ type, anchor: { pageRects: [[page, ...r]] }, content: [{ text }] });
        const s = { content: [
            at("paragraph", "See Section 2.", [48, 100, 300, 300], 1),
            at("paragraph", "The end of the one before.", [48, 620, 290, 700]),
            at("heading", "2  Theory", [48, 600, 120, 615]),
            at("paragraph", "Its first words.", [48, 500, 290, 595]),
            at("paragraph", "Too far down.", [48, 300, 290, 495]),
            at("paragraph", "The other column.", [310, 100, 560, 700]),
        ] };
        const heads: WvDsHead[] = [{ title: "1 Introduction", at: { page: 0, rect: [48, 600, 200, 615] } }, { title: "2  Theory", at: { page: 3, rect: [48, 600, 120, 615] } }];
        const [o, ...more] = wvDocSectionObjs(s, heads);
        expect(more).to.deep.equal([]);
        expect({ ...o, refs: o.refs.length }).to.deep.equal({ kind: "section", num: "2", label: "2 Theory", title: "2 Theory", caption: "2 Theory", page: 3, rect: [48, 600, 120, 615],
            pic: { page: 3, rect: [48, 500, 290, 615] }, path: "2", body: [], refs: 1 });
        expect(wvDocSectionObjs(null, heads)).to.deep.equal([]);
        // A bookmark that says a point, or its page alone: the heading by its words, else no section.
        const point = (title: string): WvDsHead[] => [heads[0], { title, at: { page: 3, rect: [0, 792, 0, 792] } }];
        expect(wvDocSectionObjs(s, point("2 Theory")).map((x) => [x.path, x.rect])).to.deep.equal([["2", [48, 600, 120, 615]]]);
        expect(wvDocSectionObjs(s, point("2 Another"))).to.deep.equal([]);
    });
    it("in steps, one a block at least, the same; left in the middle, nothing", () => {
        const text = (t: string) => ({ type: "paragraph", anchor: { pageRects: [[1, 48, 100, 300, 300]] }, content: [{ text: t }] });
        const s = { content: [...Array.from({ length: 200 }, (_x, i) => text("As Section " + (1 + (i % 3)) + " says.")), { type: "heading", anchor: { pageRects: [[3, 48, 600, 120, 615]] }, content: [{ text: "2 Theory" }] }] };
        const heads: WvDsHead[] = ["1 Introduction", "2 Theory", "3 Results"].map((title, i) => ({ title, at: { page: 2 + i, rect: [48, 600, 120, 615] } }));
        const g = wvDocSectionSteps(s, heads);
        let n = 0, r = g.next();
        for (; !r.done; r = g.next()) n++;
        expect(n).to.be.at.least(200);
        expect(r.value).to.deep.equal(wvDocSectionObjs(s, heads));
        expect(r.value.map((x) => x.refs.length)).to.deep.equal([67, 67, 66]);
    });
    it("the outline's line of each: where its heading stands, whatever the user calls it; none for one that is gone", () => {
        const sec = (title: string, page: number, top: number) => ({ title, page, rect: [48, top - 15, 300, top] }) as unknown as WvDoMarked;
        const at = (title: string, page: number, top: number, x = 48) => ({ title, at: { page, rect: [x, top - 15, x + 252, top] as [number, number, number, number] } });
        const two = sec("2 Theory", 3, 615), three = sec("2.1 Early", 3, 580), rows = (...e: Parameters<typeof wvDsRows>[1]) => [...wvDsRows([two, three], e)].map(([i, o]) => i + ":" + o.title);
        expect(rows(at("1 Intro", 0, 600), at("2 Theory", 3, 615), at("2.1 Early", 3, 580))).to.deep.equal(["1:2 Theory", "2:2.1 Early"]);
        expect(rows(at("The early times", 3, 580), at("My theory", 3, 617)), "renamed and moved").to.deep.equal(["1:2 Theory", "0:2.1 Early"]);
        expect(rows(at("2. THEORY", 3, 735)), "a bookmark at the top of its page").to.deep.equal(["0:2 Theory"]);
        expect(rows(at("A note of mine", 3, 450), { title: "2 Theory", at: null }, at("2 Theory", 4, 615))).to.deep.equal([]);
        expect(rows(at("Theory", 3, 627), at("Early", 3, 609)), "a file's bookmarks: no number, a line above").to.deep.equal(["0:2 Theory", "1:2.1 Early"]);
        expect(rows(at("A bookmark of mine", 3, 609))).to.deep.equal([]);
        expect(rows(at("The other column", 3, 615, 310))).to.deep.equal([]);
        expect(rows({ title: "My theory", at: { page: 3, rect: [0, 618, 0, 618] } }), "a point at the page's edge").to.deep.equal(["0:2 Theory"]);
    });
});
