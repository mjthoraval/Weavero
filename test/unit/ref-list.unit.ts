// Node-tier unit tests for src/lib/ref-list.ts (a paper's reference list from
// Zotero's structured document text) -- plain Node via `npm run test:unit`, no
// Zotero. Documents are built here as small block trees in the shape the
// structure data has ({type, content, anchor.pageRects, reference, flowClass});
// the in-Zotero refs-match.spec.js keeps the full-size fixtures (paper 02's 66
// entries, Franz 1959's OCR pages) and the reader adapter.
import { expect } from "chai";
import { wvRefList, wvRefListFlagged, wvRefListDetect, wvRefListIsTitle, wvRefListLabel, wvRefListIsFrontMatter, wvRefListsTrim } from "../../src/lib/ref-list";
import type { WvRefLabel } from "../../src/lib/ref-list";

describe("lib/ref-list -- wvRefListsTrim(): the lists kept (refs-ui-9)", () => {
    // Review 2026-12-02: 30 lists kept, the oldest out first, open readers
    // included -- back in a PDF left open in a reader window after 30+ papers
    // browsed in the library, a grey-ring click did nothing.
    const fill = (n: number) => { const m = new Map<number, string>(); for (let i = 1; i <= n; i++) m.set(i, "list " + i); return m; };
    it("the oldest go first, down to the limit", () => {
        const m = fill(5);
        wvRefListsTrim(m, 3, new Set());
        expect([...m.keys()]).to.deep.equal([3, 4, 5]);
    });
    it("never the list of a PDF open in a reader, however old", () => {
        const m = fill(35);
        wvRefListsTrim(m, 30, new Set([1, 3]));
        expect(m.has(1) && m.has(3)).to.equal(true);
        expect(m.size).to.equal(30);
        expect(m.has(2) || m.has(4) || m.has(5) || m.has(6) || m.has(7)).to.equal(false);
    });
    it("more open PDFs than the limit: all of them kept, nothing else", () => {
        const m = fill(4);
        wvRefListsTrim(m, 2, new Set([1, 2, 3]));
        expect([...m.keys()]).to.deep.equal([1, 2, 3]);
    });
});

/** A block of the structure data, as far as these tests build one. */
interface Blk {
    type: string;
    content: Array<Blk | { text: string }>;
    anchor?: { pageRects: number[][] };
    reference?: boolean;
    flowClass?: string;
    /** Zotero's continuation links: the path of the next / previous part of the same entry. */
    nextPart?: number[];
    previousPart?: number[];
}
interface Doc { content: Blk[] }

const box = (page: number, x1 = 50, y1 = 100, x2 = 400, y2 = 110): number[][] => [[page, x1, y1, x2, y2]];
const P = (text: string, extra: Partial<Blk> = {}): Blk => ({ type: "paragraph", anchor: { pageRects: box(0) }, content: [{ text }], ...extra });
const H = (text: string): Blk => ({ type: "heading", content: [{ text }] });
const LI = (text: string, extra: Partial<Blk> = {}): Blk => ({ type: "listitem", anchor: { pageRects: box(1) }, content: [{ text }], ...extra });
const LIST = (...items: Blk[]): Blk => ({ type: "list", content: items });
/** An APS-style entry with a year. */
const aps = (n: number) => "[" + n + "] A. Author" + n + ", Some title number " + n + ", Phys. Rev. Fluids " + n + ", 0" + n + "1 (20" + (10 + n) + ").";
const texts = (d: Doc | null, title?: string) => wvRefList(d, title ? { title } : undefined).entries.map((e) => e.text);
const labels = (d: Doc) => wvRefList(d).entries.map((e) => e.label);

describe("lib/ref-list -- wvRefListIsTitle()", () => {
    const yes = ["References", "7 References", "VII. REFERENCES", "References:", "Références", "Literaturverzeichnis", "Bibliography",
        "■ REFERENCES", "▪ References", "R E F E R E N C E S", "参 考 文 献", "参考文献(References)", "Литература / References", "참고 문헌", "Works Cited"];
    const no = ["Reference frames in rotating flows", "Methods", "", "References to the literature on drop impact are many and old"];
    for (const t of yes) it(JSON.stringify(t) + " is a references heading", () => expect(wvRefListIsTitle(t)).to.equal(true));
    for (const t of no) it(JSON.stringify(t) + " is not", () => expect(wvRefListIsTitle(t)).to.equal(false));
});

describe("lib/ref-list -- wvRefListLabel()", () => {
    const lab = (t: string) => { const l: WvRefLabel | null = wvRefListLabel(t); return l ? [l.n, l.kind, l.label, l.rest] : null; };
    const rows: Array<[string, Array<string | number> | null]> = [
        ["[12] A. B.", [12, "bracket", "[12]", "A. B."]],
        ["[ 12 ] A. B.", [12, "bracket", "[12]", "A. B."]],
        ["12. Smith", [12, "dot", "12.", "Smith"]],
        ["(3) Smith", [3, "paren", "(3)", "Smith"]],
        ["12) Smith", [12, "paren", "12)", "Smith"]],
        ["12 Smith", [12, "bare", "12", "Smith"]],
        // The space lost (MDPI, Nature Physics).
        ["3.Rayleigh, L. On the capillary", [3, "dot", "3.", "Rayleigh, L. On the capillary"]],
        // AIP's superscript number glued to the first initial or word.
        ["6V. Bertola and M. Marengo", [6, "glued", "6", "V. Bertola and M. Marengo"]],
        ["14Fundamentals of Inkjet Printing", [14, "glued", "14", "Fundamentals of Inkjet Printing"]],
        // A measure, not a label.
        ["1.5 mm thick films", null],
        ["Smith, J. 2001", null],
        ["", null],
    ];
    for (const [t, want] of rows) it(JSON.stringify(t), () => expect(lab(t)).to.deep.equal(want));
});

describe("lib/ref-list -- wvRefListIsFrontMatter()", () => {
    const yes = ["Cite as: Phys. Fluids 32, 041705 (2020)", "Submitted: 24 February 2020 • Accepted: 3 April 2020", "Received 3 March 2020; accepted 5 June 2020",
        "Published Online: 29 April 2020", "© 2020 Author(s).", "(Received 2 February 2018; published 17 October 2018)",
        "This paper is associated with a video winner of a 2017 APS DFD Gallery of Fluid Motion award."];
    const no = ["S. T. Thoroddsen, T. G. Etoh, and K. Takehara, High-speed imaging", "Smith, J. 2001 Received and accepted drops. J. Test 1, 2.", ""];
    for (const t of yes) it(JSON.stringify(t) + " is front matter", () => expect(wvRefListIsFrontMatter(t)).to.equal(true));
    for (const t of no) it(JSON.stringify(t) + " is not", () => expect(wvRefListIsFrontMatter(t)).to.equal(false));
    it("known limit: text that STARTS with one of those words is front matter, whatever follows", () => {
        expect(wvRefListIsFrontMatter("Received wisdom on drop impact, J. Test 1, 2 (2001).")).to.equal(true);
    });
});

describe("lib/ref-list -- wvRefList(): empty and malformed input", () => {
    const rows: Array<[string, unknown]> = [["null", null], ["undefined", undefined], ["{}", {}], ["no blocks", { content: [] }], ["content not a list", { content: "x" }],
        ["blocks without text", { content: [{ type: "paragraph" }, null, 3] }]];
    for (const [name, d] of rows) it(name + " -> none", () => expect(wvRefList(d)).to.deep.equal({ entries: [], how: "none" }));
    it("the flagged and detected readers answer [] too", () => {
        expect(wvRefListFlagged(null)).to.deep.equal([]);
        expect(wvRefListDetect({ content: [] })).to.deep.equal([]);
    });
});

describe("lib/ref-list -- wvRefList(): which list", () => {
    it("Zotero's flagged entries come first; a numbered list elsewhere is not looked at", () => {
        const d: Doc = { content: [LIST(LI(aps(1)), LI(aps(2)), LI(aps(3)), LI(aps(4)), LI(aps(5))), P("Smith, J. 2001 A flagged entry. J. Test 1, 2.", { reference: true })] };
        expect(wvRefList(d)).to.deep.equal({ how: "flagged", entries: [{ text: "Smith, J. 2001 A flagged entry. J. Test 1, 2.", rects: box(0) }] });
        expect(wvRefListFlagged(d).map((e) => e.text)).to.deep.equal(["Smith, J. 2001 A flagged entry. J. Test 1, 2."]);
    });

    it("no heading: [n] entries with years, numbered from 1, across page furniture", () => {
        const d: Doc = { content: [P("The body's last words."), LIST(LI(aps(1)), LI(aps(2)), LI(aps(3))), P("12", { flowClass: "excluded" }), LIST(LI(aps(4)), LI(aps(5)))] };
        const r = wvRefList(d);
        expect(r.how).to.equal("detected");
        expect(r.entries.map((e) => e.label)).to.deep.equal(["[1]", "[2]", "[3]", "[4]", "[5]"]);
        expect(wvRefListDetect(d).length).to.equal(5);
    });

    const none: Array<[string, Doc]> = [
        ["steps without years", { content: [LIST(...["[1] Stir the mixture.", "[2] Heat it slowly.", "[3] Let it cool.", "[4] Filter it.", "[5] Weigh the rest."].map((t) => LI(t)))] }],
        ["\"1.\" steps under a Methods heading", { content: [H("Methods"), ...[1, 2, 3, 4, 5].map((n) => P(n + ". Stir the mixture, step " + n + "."))] }],
        ["four entries without a heading", { content: [LIST(LI(aps(1)), LI(aps(2)), LI(aps(3)), LI(aps(4)))] }],
        ["a list that does not start at 1", { content: [LIST(LI(aps(2)), LI(aps(3)), LI(aps(4)), LI(aps(5)), LI(aps(6)))] }],
    ];
    for (const [name, d] of none) it("not a reference list: " + name, () => expect(wvRefList(d).how).to.equal("none"));

    it("\"1.\" entries with years are a list without a heading too (Nature letters, ACS)", () => {
        const d: Doc = { content: [H("Received 14 June; accepted 21 December 1999."), ...[1, 2, 3, 4, 5].map((n) => P(n + ". Smith, J. Some title. Nature " + n + ", 2 (200" + n + ")."))] };
        expect(wvRefList(d).entries.length).to.equal(5);
    });

    it("after a references heading: a line without a number joins the entry before it, boxes included", () => {
        const d: Doc = { content: [H("7 References"), P("1. Smith, J. 2001 A first title."), P("J. Test Mech. 12, 34."), P("2. Jones, K. 2003 A second title. J. Test 5, 6.")] };
        const r = wvRefList(d);
        expect(r.how).to.equal("detected");
        expect(r.entries.map((e) => e.text)).to.deep.equal(["1. Smith, J. 2001 A first title. J. Test Mech. 12, 34.", "2. Jones, K. 2003 A second title. J. Test 5, 6."]);
        expect(r.entries[0].rects.length).to.equal(2);
    });

    it("the list ends at the next heading", () => {
        const d: Doc = { content: [P("REFERENCES"), LIST(LI("[1] Smith, J. A first title (2001)."), LI("[2] Jones, K. A second title (2003).")), H("Appendix A"), P("[3] Not a reference: after the appendix's heading.")] };
        expect(wvRefList(d).entries.length).to.equal(2);
    });

    it("an entry's text is cleaned: runs of white space, Adobe's private-use small capitals", () => {
        const d: Doc = { content: [P("Smith,\n  J.   2001  title.", { reference: true })] };
        expect(texts(d)).to.deep.equal(["Smith, J. 2001 title."]);
        const sc: Doc = { content: [P("\uF773\uF76D\uF769\uF774\uF768, J. 2001 A title. J. Test 1, 2.", { reference: true })] };
        expect(texts(sc)).to.deep.equal(["smith, J. 2001 A title. J. Test 1, 2."]);
    });

    it("reading is repeatable: the same document gives the same answer twice", () => {
        const make = (): Doc => ({ content: [H("References"), LIST(LI(aps(1)), LI(aps(2)), LI(aps(3)), LI(aps(4)), LI(aps(5)))] });
        const d = make();
        const a = wvRefList(d);
        expect(wvRefList(d)).to.deep.equal(a);
        expect(wvRefList(make())).to.deep.equal(a);
    });
});

describe("lib/ref-list -- regressions from the in-Zotero specs", () => {
    // Zhu, Kherbeche, Feng & Thoraval 2020 (Phys. Fluids 32, 041705): front matter flagged, entries 1-5
    // not flagged, 6-10 flagged; AIP's superscript numbers glued to the first initial.
    const AIPP = (t: string, ref: boolean, page = 0): Blk => ({ type: "paragraph", reference: ref || undefined, anchor: { pageRects: box(page, 50, 700, 400, 710) }, content: [{ text: t }] });
    const AIPL = (page: number, ref: boolean, ...ts: string[]): Blk => ({ type: "list", content: ts.map((t, i) => ({ type: "listitem", reference: ref || undefined, anchor: { pageRects: box(page, 50, 600 - 12 * i, 400, 610 - 12 * i) }, content: [{ text: t }] })) });
    const ZHU = (frontFlagged: boolean, restFlagged: boolean, heading = true): Doc => ({ content: [
        H("Impact of an air-in-liquid compound drop onto a liquid surface"),
        AIPP("Cite as: Phys. Fluids 32, 041705 (2020);doi: 10.1063/5.0005702", frontFlagged),
        AIPP("Submitted: 24 February 2020 • Accepted: 3 April 2020 •", frontFlagged),
        AIPP("The impact of a drop on a solid or liquid surface is important for a large range of applications.", false),
        ...(heading ? [H("REFERENCES")] : []),
        AIPL(5, false,
            "1S. T. Thoroddsen, T. G. Etoh, and K. Takehara, “High-speed imaging of drops and bubbles,”Annu. Rev. Fluid Mech. 40, 257 (2008).",
            "2C. Josserand and S. T. Thoroddsen, “Drop impact on a solid surface,”Annu. Rev. Fluid Mech. 48, 365 (2016).",
            "3A. L. Yarin, “Drop impact dynamics: Splashing, spreading, receding, bouncing. . .,”Annu. Rev. Fluid Mech. 38, 159 (2006).",
            "4G. Liang and I. Mudawar, “Review of mass and momentum interactions during drop impact on a liquid film,”Int. J. Heat Mass Transfer 101, 577 (2016).",
            "5A. L. Yarin, I. V. Roisman, and C. Tropea, Collision Phenomena in Liquids and Solids (Cambridge University Press, Cambridge, 2017)."),
        { type: "paragraph", flowClass: "excluded", content: [{ text: "Phys. Fluids 32, 041705 (2020); doi: 10.1063/5.0005702 32, 041705-6" }] },
        AIPL(6, restFlagged,
            "6V. Bertola and M. Marengo, “Single drop impacts of complex fluids: A review,” in Drops and Bubbles in Contact with Solid Surfaces (CRC Press, 2013), p. 267.",
            "7B. Prunet-Foch, F. Legay, M. Vignes-Adler, and C. Delmotte, “Impacting emulsion drop on a steel plate: Influence of the solid substrate,” J. Colloid Interface Sci. 199, 151 (1998).",
            "8V. Bergeron, D. Bonn, J. Y. Martin, and L. Vovelle, “Controlling droplet deposition with polymer additives,”Nature 405, 772 (2000).",
            "9E. J. Vega and A. A. Castrejón-Pita, “Suppressing prompt splash with polymer additives,”Exp. Fluids 58, 57 (2017).",
            "10J. M. López-Herrera, S. Popinet, and A. A. Castrejón-Pita, “An adaptive solver for viscoelastic incompressible two-phase problems applied to the study of the splashing of weakly viscoelastic droplets,”J. Non-Newtonian Fluid Mech. 264, 144 (2019)."),
    ] });
    const TEN = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "10"];

    it("Zhu 2020: front matter never an entry, a list flagged in part read whole, glued numbers written with a space", () => {
        const r = wvRefList(ZHU(true, true));
        expect(r.how).to.equal("flagged");
        expect(r.entries.map((e) => e.label)).to.deep.equal(TEN);
        expect(r.entries[0].text).to.match(/^1 S\. T\. Thoroddsen, /);
        expect(r.entries[5].text).to.match(/^6 V\. Bertola and M\. Marengo/);
        expect(r.entries[5].rects).to.deep.equal(box(6, 50, 600, 400, 610));
    });
    it("Wei & Thoraval 2021: only front matter flagged -- the list is read here", () => {
        const r = wvRefList(ZHU(true, false));
        expect(r.how).to.equal("detected");
        expect(r.entries.map((e) => e.label)).to.deep.equal(TEN);
    });
    it("AIP before 2019: no heading at all, a glued run of five or more with years", () => {
        expect(wvRefList(ZHU(false, false, false)).entries.length).to.equal(10);
    });

    it("F5: a list printed before the paper's own title is another article's (Aussillous & Quéré 2001); an ACS letter's notes under its title stay", () => {
        const PG = (page: number, t: string, ref = false, type = "paragraph"): Blk => ({ type, reference: ref || undefined, anchor: { pageRects: box(page, 50, 600, 400, 610) }, content: [{ text: t }] });
        const nat = (page: number, n: number, ref = false) => PG(page, n + ". Author" + n + ", A. A title of work " + n + ". Nature " + (300 + n) + ", " + (10 * n) + "±" + (10 * n + 5) + " (19" + (90 + n) + ").", ref);
        const d: Doc = { content: [
            PG(0, "ences in the end of the previous letter's text."),
            PG(0, "Received 8 January; accepted 3 April 2001.", false, "heading"),
            ...[1, 2, 3, 4, 5, 6].map((n) => nat(0, n, true)),
            PG(0, "Acknowledgements", false, "heading"),
            PG(0, "................................................................. Liquid marbles"),
            PG(0, "Pascale Aussillous & David Quéré"),
            PG(1, "The body of the letter."),
            PG(3, "Received 19 February; accepted 5 April 2000.", false, "heading"),
            ...[1, 2, 3, 4, 5].map((n) => nat(3, n)),
        ] };
        const withTitle = wvRefList(d, { title: "Liquid marbles" });
        expect(withTitle.how).to.equal("detected");
        expect(withTitle.entries.map((e) => e.rects[0][0])).to.deep.equal([3, 3, 3, 3, 3]);
        expect(wvRefList(d).entries.length, "without the title: Zotero's flags").to.equal(6);
        const acs: Doc = { content: [PG(0, "Penetration of Living Cell Membranes with Fortified Carbon Nanotube Tips", false, "heading"), PG(0, "The body of the letter."),
            ...[1, 2, 3, 4, 5].map((n) => PG(0, "(" + n + ") Author" + n + ", A. J. Test " + n + ", " + n + "1 (200" + n + ").", true))] };
        expect(wvRefList(acs, { title: "Penetration of living cell membranes with fortified carbon nanotube tips" }).entries.length).to.equal(5);
    });

    it("an OCR'd \"[S]\" continues [4] as [5]; where 3 is due it is no label and joins [2]", () => {
        const e = (lab: string, n: number) => LI(lab + " A. Author" + n + ", Title number " + n + ", J. Test " + n + ", " + (10 * n) + " (19" + (50 + n) + ").", { anchor: { pageRects: box(3) } });
        expect(labels({ content: [LIST(e("[1]", 1), e("[2]", 2), e("[3]", 3), e("[4]", 4), e("[S]", 5), e("[6]", 6), e("[7]", 7))] })).to.deep.equal(["[1]", "[2]", "[3]", "[4]", "[5]", "[6]", "[7]"]);
        expect(labels({ content: [LIST(e("[1]", 1), e("[2]", 2), e("[S]", 3), ...[4, 5, 6, 7, 8, 9, 10].map((n) => e("[" + n + "]", n)))] })).to.deep.equal(["[1]", "[2]", "[4]", "[5]", "[6]", "[7]", "[8]", "[9]", "[10]"]);
    });

    it("one number listing several works is one entry per work (Phys. Rev. E; ACS's (a), (b))", () => {
        const F = (t: string) => LI(t, { reference: true, anchor: { pageRects: box(3, 50, 600, 400, 620) } });
        const acs = (n: number) => F("(" + n + ") Author" + n + ", A. B.; Other, C. D. J. Test " + (2000 + n) + ", " + n + ", " + (10 * n) + ".");
        const d: Doc = { content: [LIST(acs(1), F("(2) (a) Flint, E. B.; Suslick, K. S. Science 1991, 253, 1397–1399. (b) McNamara, W. B., III; Didenko, Y.; Suslick, K. S. Nature 1999, 401, 772–775."), acs(3), acs(4), acs(5))] };
        expect(wvRefList(d).entries.map((e) => e.text.slice(0, 22))).to.deep.equal(["(1) Author1, A. B.; Ot", "(2) (a) Flint, E. B.; ", "(2) (b) McNamara, W. B", "(3) Author3, A. B.; Ot", "(4) Author4, A. B.; Ot", "(5) Author5, A. B.; Ot"]);
        // One author's two papers after a semicolon stay one entry.
        const aF = (n: number) => F("[" + n + "] A. Author" + n + ", Phys. Rev. E " + n + ", 0" + n + "1 (20" + (10 + n) + ").");
        const one: Doc = { content: [LIST(aF(7), aF(8), F("[9] D. B. Bogy, Phys. Fluids 22, 224 (1979); 23, 421 (1980)."), aF(10), aF(11))] };
        expect(wvRefList(one).entries.length).to.equal(5);
    });

    // refs-read-8 (code review 2026-12-02): the parts after the first were built without the
    // entry's blocks, so the second work lost its own link and its ring asked Crossref / Scholar.
    it("each work of one number keeps its own link (APS \"[1] A; B\", a link on each)", () => {
        const runs = (...rs: Array<{ text: string; target?: { url: string } }>): Blk => ({ type: "listitem", reference: true, anchor: { pageRects: box(3, 50, 600, 400, 620) }, content: rs });
        const aF = (n: number) => LI("[" + n + "] A. Author" + n + ", Phys. Rev. E " + n + ", 0" + n + "1 (20" + (10 + n) + ").", { reference: true, anchor: { pageRects: box(3, 50, 600, 400, 620) } });
        const d: Doc = { content: [LIST(aF(7), aF(8), runs(
            { text: "[9] J. W. Swegle and A. C. Robinson, " },
            { text: "J. Appl. Phys. 66, 2838 (1989)", target: { url: "https://doi.org/10.1063/1.344462" } },
            { text: "; A. C. Robinson and J. W. Swegle, " },
            { text: "J. Appl. Phys. 66, 2859 (1989)", target: { url: "https://doi.org/10.1063/1.344463" } },
            { text: "." }), aF(10), aF(11))] };
        const es = wvRefList(d).entries.filter((e) => e.label === "[9]");
        expect(es.map((e) => e.text)).to.deep.equal(["[9] J. W. Swegle and A. C. Robinson, J. Appl. Phys. 66, 2838 (1989)",
            "[9] A. C. Robinson and J. W. Swegle, J. Appl. Phys. 66, 2859 (1989)."]);
        expect(es.map((e) => e.url)).to.deep.equal(["https://doi.org/10.1063/1.344462", "https://doi.org/10.1063/1.344463"]);
        // A link on the first work only: the second has none (never the first's).
        const d1: Doc = { content: [LIST(aF(7), aF(8), runs(
            { text: "[9] J. W. Swegle and A. C. Robinson, " },
            { text: "J. Appl. Phys. 66, 2838 (1989)", target: { url: "https://doi.org/10.1063/1.344462" } },
            { text: "; A. C. Robinson and J. W. Swegle, J. Appl. Phys. 66, 2859 (1989)." }), aF(10), aF(11))] };
        expect(wvRefList(d1).entries.filter((e) => e.label === "[9]").map((e) => e.url)).to.deep.equal(["https://doi.org/10.1063/1.344462", undefined]);
    });

    // refs-read-9 (code review 2026-12-02): labelled() dropped every label not above the last one, and
    // the last never restarted: in an edited book whose chapters number their lists from [1] again,
    // chapter 2 on had no numbers, and its grouped works were not split.
    it("a list per chapter: numbering restarts at [1] after a heading or a long gap, never inside one list", () => {
        const F = (t: string) => LI(t, { reference: true, anchor: { pageRects: box(3, 50, 600, 400, 620) } });
        const aF = (n: number, k = 0) => F("[" + n + "] A. Author" + (n + k) + ", Phys. Rev. E " + (n + k) + ", 0" + n + "1 (20" + (10 + n) + ").");
        const body = (n: number) => Array.from({ length: n }, (_, i) => P("Chapter text, paragraph " + i + "."));
        const twoWorks = F("[2] J. W. Swegle and A. C. Robinson, J. Appl. Phys. 66, 2838 (1989); A. C. Robinson and J. W. Swegle, J. Appl. Phys. 66, 2859 (1989).");
        // After a chapter heading.
        const book: Doc = { content: [H("1 Drops"), ...body(3), H("References"), LIST(aF(1), aF(2), aF(3), aF(4), aF(5)),
            H("2 Bubbles"), ...body(3), H("References"), LIST(aF(1, 20), twoWorks, aF(3, 20), aF(4, 20))] };
        expect(labels(book)).to.deep.equal(["[1]", "[2]", "[3]", "[4]", "[5]", "[1]", "[2]", "[2]", "[3]", "[4]"]);
        // After a long gap, no heading the structure typed as one.
        const gap: Doc = { content: [P("References"), LIST(aF(1), aF(2), aF(3), aF(4), aF(5)), ...body(120), LIST(aF(1, 20), aF(2, 20), aF(3, 20), aF(4, 20))] };
        expect(labels(gap)).to.deep.equal(["[1]", "[2]", "[3]", "[4]", "[5]", "[1]", "[2]", "[3]", "[4]"]);
        // Inside one list, or a stray [1] not followed by [2]: no restart.
        const one: Doc = { content: [H("References"), LIST(aF(1), aF(2), aF(3), aF(4), aF(5), aF(1, 20), aF(2, 20), aF(6), aF(7))] };
        expect(labels(one)).to.deep.equal(["[1]", "[2]", "[3]", "[4]", "[5]", undefined, undefined, "[6]", "[7]"]);
        const stray: Doc = { content: [H("References"), LIST(aF(1), aF(2), aF(3), aF(4), aF(5)), H("Appendix"), LIST(aF(1, 20), aF(7, 20), aF(8, 20))] };
        expect(labels(stray).slice(5)).to.not.include("[1]");
    });

    it("CJK author-year entries under a heading are read; without the heading they are not", () => {
        const B = (type: string, t: string): Blk => ({ type, anchor: { pageRects: box(9, 60, 600, 400, 610) }, content: [{ text: t }] });
        const zh = ["龙花楼, 屠爽爽. 2017. 论乡村重构[J]. 地理学报, 72(4): 563-576.", "冯健. 2012. 乡村重构: 模式与创新[M]. 北京: 商务印书馆.", "刘彦随. 2018. 中国新时代城乡融合与乡村振兴[J]. 地理学报, 73(4): 637-650.",
            "张富刚, 刘彦随. 2008. 中国区域农村发展动力机制及其发展模式[J]. 地理学报, 63(2): 115-122.", "中谷 友樹（2011）．健康と場所―近隣環境と健康格差研究― 人文地理， 63, 360–377."];
        const d: Doc = { content: [B("paragraph", "正文。"), B("heading", "参考文献(References)"), LIST(...zh.map((t) => B("listitem", t)))] };
        expect(wvRefList(d).entries.length).to.equal(5);
        d.content.splice(1, 1);
        expect(wvRefList(d).how).to.equal("none");
    });

    it("\"u. a.\" (German et al.) with a year between two flagged entries is an entry", () => {
        const B = (t: string, ref: boolean): Blk => ({ type: "listitem", reference: ref || undefined, anchor: { pageRects: box(9, 60, 600, 400, 610) }, content: [{ text: t }] });
        const d: Doc = { content: [H("Literatur"), LIST(B("1. Abel T (2008) Measuring health literacy. Eur J Public Health 18:12–20", true),
            B("Müller H, Schmidt K, Weber L u. a. (2010) Gesundheitskompetenz in Deutschland. Bundesgesundheitsblatt", false),
            B("3. Berens EM (2016) Health literacy in Germany. Bundesgesundheitsblatt 59:1–9", true))] };
        expect(wvRefList(d).entries.map((e) => e.text.slice(0, 10))).to.include("Müller H, ");
    });

    it("entries merged into one list item are cut at their \"n)\" numbers (J-STAGE 1962)", () => {
        const B = (type: string, page: number, t: string): Blk => ({ type, anchor: { pageRects: box(page, 60, 600, 400, 610) }, content: [{ text: t }] });
        const merged = "1) 島薗: 生化学, 34, 42 (1962) 参照 2) 片井: 農化, 19, 837 (1943) 3) 伊藤, 大野: 農学, 2, 382 (1948) 4) 田所, 藤原: 栄養と食糧, 9, 12 (1956) 5) Camiener, Brown: J. Amer. Chem. Soc., 81, 3800 (1959)";
        const d: Doc = { content: [B("paragraph", 5, "本文の最後の段落。"), B("heading", 6, "文献"), LIST(B("listitem", 6, merged), B("listitem", 6, "6) 近藤, 満田, 岩井: 農化, 24, 128 (1950)"), B("listitem", 6, "7) 川崎: ビタミン, 24, 330 (1962)"))] };
        const r = wvRefList(d);
        expect(r.entries.map((e) => e.label)).to.deep.equal(["1)", "2)", "3)", "4)", "5)", "6)", "7)"]);
        expect(r.entries[1].text).to.equal("2) 片井: 農化, 19, 837 (1943)");
        // An issue "(2)" inside an entry is no next entry.
        const one: Doc = { content: [B("heading", 6, "References"), LIST(B("listitem", 6, "(1) Smith, J. A. Some title. J. Test. 2001, 12 (2) Supplement, 34-56."))] };
        expect(wvRefList(one).entries.length).to.equal(1);
    });

    it("a number glued to a lower-case word, found where Zotero flagged nothing, throws nothing: the list is read on (Prosperetti 1974, JASA 56, 878)", () => {
        // The blocks of its structure data as Zotero gives them: page 6 flagged, page 7 not; "17p.W." is an OCR'd "17P. W.".
        const E = (page: number, y: number, t: string): Blk => ({ type: "listitem", reference: page === 6 || undefined, anchor: { pageRects: box(page, 47, y, 283, y + 10) }, content: [{ text: t }] });
        const d: Doc = { content: [
            LIST(E(6, 304, "1M.Minnaert,Phil. Mag.16, 235-248(1933)."), E(6, 294, "2C.Devin,J. Acoust.Soc.Am. 31, 1654-1667(1959)."),
                E(6, 276, "3M.S. PlessetandD. Y. Hsieh,Phys.Fluids3, 882-892 (1960)."), E(6, 256, "4R.B. ChapmaanndM. S. Plesset,J. BasicEng.93, 373376 (1971).")),
            P("50. A. KapustinaS, oy.Phys.Acoust.15, 427-438(1970).", { anchor: { pageRects: box(6, 322, 244, 557, 255) } }),
            LIST(E(6, 225, "6B.E. NoltingkandE. A. Neppiras,Proc. Phys.Soc.Lond. 63B, 674-685 (1950); 64B, 1032-1038 (1951)."),
                E(6, 206, "7R.B. RobinsoanndR. H. BuchananP,roc.Phys.Soc.Lond. 69B, 893-900 (1956)."), E(6, 186, "8M.I. BorotuikovaandR. I. SoloukhinS,oy.Phys.Acoust. 10, 28-32 (1964)."),
                E(6, 166, "•H. G. Flynn,PhysicaAl coustics,W. P. Mason,Ed. (Academic, NewYork, 1964), Vol. I, Part B, pp. 83-103'."),
                E(6, 147, "IøL.P. SolomoanndL. L. Evans,J. Acoust.Soc.Am. 45, 339 (A)(1969); 47, 92(A)(1970)."),
                E(6, 127, "11W.LauterbornA,custic2a0, 14-20(1968);22, 238-239 (1969); 23, 73-81 (1970)."), E(6, 117, "I•'W.Lauterbornt,obepublished."),
                E(6, 106, "laW. Gilth,Acustica6, 532-538 (1956)."), E(6, 88, "liA. EllerandH. G. Flynn,J. AcoustS. oc.Am.46,'722727 (1969)."),
                E(6, 67, "15E.A. Neppiras,J. Acoust.Soc.Am. 46, 587-601(1969); J. SoundVib. 10, 176-186 (1969)."),
                E(6, 47, "16p.DeSantis,D. Sette,andF. Wanderlingh,J. Acoust.Soc. Am. 42, 514-516 (1967).")),
            P("Downloaded 18 Jan 2013 to 109.171.137.211. Redistribution subject to ASA license or copyright; see http://asadl.org/terms", { flowClass: "excluded", anchor: { pageRects: box(6, 143, 2, 470, 8) } }),
            P("885 A. Prosperetti:Nonlinear oscillationsof bubblesin liquids 885", { flowClass: "excluded", anchor: { pageRects: box(7, 46, 773, 565, 781) } }),
            LIST(E(7, 745, "17p.W. Vaughan,J. Sound.Vib. 7, 236-246 (1968)."), E(7, 725, "18M.S. Plesset, J. Appl. Mech. 16, 277-282 (1949). D. Y. Hsieh, J. Basic Eng. 87, 991-1005 (1965)."),
                E(7, 707, "19D.Y. HsiehandM. S. Plesset, J. AcouStoSoc.Am. 33, 206-215 (1961).")),
        ] };
        const r = wvRefList(d);
        expect(r.how).to.equal("flagged");
        expect(r.entries.length).to.equal(18);
        expect(r.entries.slice(-4).map((e) => e.text.slice(0, 14))).to.deep.equal(["16p.DeSantis,D", "17p.W. Vaughan", "18M.S. Plesset", "19D.Y. Hsiehan"]);
        expect(r.entries[15].rects).to.deep.equal(box(7, 47, 745, 283, 755));
    });

    describe("footnote references on two-column pages (Franz 1959 and its review, 2026-11-27)", () => {
        const C1 = [29, 260], C2 = [268, 503];
        const Q = (page: number, col: number[], y: number, t: string, type = "paragraph"): Blk => ({ type, anchor: { pageRects: [[page, col[0], y, col[1], y + 10]] }, content: [{ text: t }] });
        const FRANZ_TITLE = "Splashes as sources of sound in liquids";
        const doc = (before: Blk[], page1: Blk[]): Doc => ({ content: [...before, Q(0, [150, 375], 666, "Splashesas Sourcesof Soundin Liquids*", "heading"),
            Q(0, C1, 300, "The body of the paper's first column."), Q(0, C1, 60, "t A.M. Worthington,A S•udyof Splashe(sLongman'sGreen, andCompanyI,nc., New York, 1908)."),
            Q(0, C2, 300, "The body of its second column."), Q(0, C2, 60, "sA. Mallock,Proc.Roy.Soc.(London)A95,138(1919)."),
            ...page1,
            Q(2, C1, 300, "The body of the third page."), Q(2, C1, 40, "•9M. Strasberg,J. Acoust.Soc.Am. 28, 20 (1956).")] });
        const heads = (d: Doc) => texts(d, FRANZ_TITLE).map((t) => t.slice(0, 12));
        const base = ["A.M. Worthin", "A. Mallock,P", "M. Strasberg"];

        it("each column's foot note is read, OCR's mark left off", () => expect(heads(doc([], []))).to.deep.equal(base));
        it("without the paper's title found, none of this is read", () => expect(wvRefList(doc([], [])).how).to.equal("none"));
        it("another article's list before the title on page one is not read", () => {
            const other = [1, 2, 3, 4, 5].map((n) => Q(0, C1, 700 - 10 * n, "• B. Other" + n + ", Nature " + (100 + n) + ", " + n + "1 (192" + n + ").", "listitem"));
            expect(heads(doc([LIST(...other)], []))).to.deep.equal(base);
        });
        it("body text at a column's foot that starts with a word, not a mark, is no note", () => {
            const prose = [Q(1, C1, 300, "More of the body."), Q(1, C1, 40, "of G. I. Taylor (1950), Proc. Roy. Soc. A 201, 192, who showed that the drop flattens."),
                Q(1, C2, 300, "The second column goes on."), Q(1, C2, 60, "In 1933, M. Minnaert explained the sound of bubbles, Phil. Mag. 16, 235.")];
            expect(heads(doc([], prose))).to.deep.equal(base);
        });
        it("a bare back-pointer (\"l. c.\", \"L c.\") is no reference", () => {
            expect(heads(doc([], [Q(1, C1, 300, "The body."), Q(1, C1, 40, "(9) Voir L c. 7) b) p. 56-66."), Q(1, C2, 40, "* Stokes, l.c. ante p. 123.")]))).to.deep.equal(base);
        });
        it("a note with its column's text going on below it is no footnote; without that text it is one", () => {
            const below = [Q(1, C1, 60, "•7R. J. Urick, \"Somedirectionalpropertiesof deepwater ambientnoise,\"U.S. Naval ResearchLaboratoryRept. No. 3796, January 16, 1951."),
                Q(1, C1, 40, "and the text of the first column goes on below it, as a paragraph does."), Q(1, C2, 300, "The second column.")];
            expect(heads(doc([], below))).to.deep.equal(base);
            expect(heads(doc([], [below[0], below[2]]))).to.deep.equal(["A.M. Worthin", "A. Mallock,P", "R. J. Urick,", "M. Strasberg"]);
        });
        // 2026-11-29 (MJT's "names-list rule"): a note whose OCR'd mark is followed by an author list --
        // surnames joined by commas and a final "and" / "&", no initials -- is read when its body reads
        // as a reference; OCR's "0955)" is "(1955)".
        it("an OCR'd mark, then surnames joined by \"and\", then a reference: read, the mark left off", () => {
            const n = [Q(1, C1, 300, "The body."), Q(1, C1, 40, "• Folsom, Howe, and O'Brien, Rept. No. 949, June 11, 1942.")];
            expect(heads(doc([], n))).to.deep.equal(["A.M. Worthin", "A. Mallock,P", "Folsom, Howe", "M. Strasberg"]);
            const amp = [Q(1, C1, 300, "The body."), Q(1, C1, 40, "x•McMillen & Harvey, J. Appl. Phys. 17, 541 (1946).")];
            expect(heads(doc([], amp))).to.deep.equal(["A.M. Worthin", "A. Mallock,P", "McMillen & H", "M. Strasberg"]);
        });
        it("OCR's \"0955)\" is read as \"(1955)\": the note reads as a reference, its text with the year", () => {
            const n = [Q(1, C1, 300, "The body."), Q(1, C1, 40, "x•Helndsmann, Smith, and Ameson, J. Acoust. Soc. Am. 378 0955).")];
            expect(texts(doc([], n), FRANZ_TITLE)[2]).to.equal("Helndsmann, Smith, and Ameson, J. Acoust. Soc. Am. 378 (1955).");
        });
        it("prose after a mark, or an author list with no reference after it, is no note", () => {
            const prose = [Q(1, C1, 300, "The body."), Q(1, C1, 40, "x Then, Smith and the others went home in 1955.")];
            expect(heads(doc([], prose))).to.deep.equal(base);
            const bare = [Q(1, C1, 300, "The body."), Q(1, C1, 40, "• Folsom, Howe, and O'Brien, who listened to the water running.")];
            expect(heads(doc([], bare))).to.deep.equal(base);
            const one = [Q(1, C1, 300, "The body."), Q(1, C1, 40, "• Folsom, Rept. No. 949, June 11, 1942.")];
            expect(heads(doc([], one))).to.deep.equal(base);
        });
        // Review of 1.4.0 (2026-12-18): a surname could be read in several ways (two letters or more, then
        // any letters), multiplied over the names: a bulleted row of capitalized words with no "and" took
        // 2.4 s at 11 words and 4 times more for each further one, on Zotero's main thread.
        it("a bulleted row of capitalized words with no \"and\" is refused at once", () => {
            const row = "France, Germany, Italy, Spain, Portugal, Belgium, Austria, Switzerland, Denmark, Norway, Sweden";
            for (const mark of ["• ", "a ", ""]) {
                const t0 = performance.now();
                expect(heads(doc([], [Q(1, C1, 300, "The body."), Q(1, C1, 40, mark + row)]))).to.deep.equal(base);
                expect(performance.now() - t0, JSON.stringify(mark) + " before the row").to.be.below(100);
            }
        });
        // 2026-11-30 (MJT, after refsnames): two notes merged into one block, the second starting with a
        // mark and a surname alone (r5 document 153, "...; 1910. 25 Fery, J. de Phys. ..."), are two entries
        // -- the mark a number or OCR's characters after the first note's full stop, the surname followed by
        // a comma, each part reading as a reference on its own.
        const two = (t: string) => texts(doc([], [Q(1, C1, 300, "The body."), Q(1, C1, 40, t)]), FRANZ_TITLE).slice(2, -1);
        it("a second note that starts with a mark and a surname alone is its own entry", () => {
            expect(two("• Bauer and Moulin, Compt. Rend., 150, p. 1658; 1910. 25 Fery, J. de Phys. (5), 1, p. 551; 1911."))
                .to.deep.equal(["Bauer and Moulin, Compt. Rend., 150, p. 1658; 1910.", "25 Fery, J. de Phys. (5), 1, p. 551; 1911."]);
            expect(two("• Bauer and Moulin, Compt. Rend., 150, p. 1658; 1910. x•Fery, J. de Phys. (5), 1, p. 551; 1911."))
                .to.deep.equal(["Bauer and Moulin, Compt. Rend., 150, p. 1658; 1910.", "Fery, J. de Phys. (5), 1, p. 551; 1911."]);
        });
        it("prose, a count after a year, a surname with no comma or no reference after it: one entry", () => {
            for (const t of ["sA. May, J. Appl. Phys. 19, 1109 (1948). 2 Smith said the drops were larger, Phys. Rev. 3, 92.",
                "• Bauer and Moulin, Compt. Rend., 150, p. 1658; 1910. 25 cases were measured, p. 12 of the report.",
                "• Bauer and Moulin, Compt. Rend., 150, p. 1658; 1910. 25 Fery, who repeated these measurements later.",
                "• Bauer and Moulin, Compt. Rend., 150, p. 1658; 1910. (Fery, private communication 1911)."]) expect(two(t)).to.have.length(1, t);
        });
        it("\"L. C.\" is an author's initials, not a back-pointer -- with no title given", () => {
            const lc: Doc = { content: ["1 A. B. Smith, Phil. Mag. 39, 145 (1920).", "2 L. C. Burrill, Trans. Inst. Nav. Arch. 93, 1 (1951).", "3 L. C. Woods, Proc. Roy. Soc. A 229, 152 (1955).", "4 C. D. Jones, Phys. Rev. 68, 198 (1945)."]
                .flatMap((t, p) => [Q(p, C1, 300, "The body of page " + p + "."), Q(p, C1, 60, t)]) };
            expect(texts(lc).map((t) => t.slice(0, 12))).to.deep.equal(["1 A. B. Smit", "2 L. C. Burr", "3 L. C. Wood", "4 C. D. Jone"]);
        });
        // 2026-12-02 (MJT, "Still 2 references missing for Franz 1959"): p.1083's foot list holds notes 25-27;
        // OCR lost note 25's mark altogether and read note 26's "26 H. Föttinger" as "•6I-I. Y6ttinger".
        // Only 27, whose OCR'd mark is followed by initials, was read. An item of a list that holds such a
        // note, starting with initials or a surname and its comma and reading as a reference, is a note too.
        const LI1 = (y: number, t: string) => Q(1, C1, y, t, "listitem");
        const N25 = "M. Schiffmanand D. Spencer, The forceof impact on a spherestrikinga watersurface,\"Officeof ScientificResearchand DevelopmentRept. 42.1R, February1945.";
        const N26 = "•6I-I. Y6ttinger,Jahrb.schiffbautechG.es.25,295(1924)(David Taylor Model Basintra•nslation48, p. 16).";
        const N27 = "•?L. M. Milne-Thomson,TheoreticalHydrodynamics(The MacmillanCompany,New York, 1950),pp. 207,417.";
        const foot = (...items: Blk[]) => heads(doc([], [Q(1, C1, 300, "The body."), LIST(...items)]));
        // Since fix round 1 (2026-12-02) a note with no mark at all is read only where the notes' numbers have a
        // gap it fills: note 4 on page one ("•4"), the markless item, then "•6" -- N26, whose mark ends in 6.
        const N4 = Q(0, C2, 50, "•4E.G. Richardson,Proc. Phys.Soc. (London)68, 541 (1955).");
        const gapped = (...items: Blk[]) => doc([], [N4, Q(1, C1, 300, "The body."), LIST(...items)]);
        const footGap = (...items: Blk[]) => heads(gapped(...items));
        const GAP = ["A.M. Worthin", "A. Mallock,P", "E.G. Richard"];
        it("an item of a note's list whose mark OCR lost or garbled is a note too (Franz 1959 p.1083, notes 25 and 26)", () => {
            expect(footGap(LI1(70, N25), LI1(55, N26), LI1(40, N27))).to.deep.equal([...GAP, "M. Schiffman", "I-I. Y6tting", "L. M. Milne-", "M. Strasberg"]);
            expect(texts(gapped(LI1(70, N25), LI1(55, N26), LI1(40, N27)), FRANZ_TITLE)[4]).to.equal(N26.slice(2));
        });
        // Fix round 1 (2026-12-02, probe D:/tmp/refs1202-skeptic-e0d9-r1/probe5.mts): the words of a markless item decided
        // until then, and each review round found remarks that passed (3 of these 8, "Am. Soc. Mech. Engrs.").
        it("with no gap in the numbers a markless item is no note, whatever its words (probe5)", () => {
            const lines = ["L. M. Brown, Member, Am. Soc. Mech. Engrs., New York, 1957.",
                "K. Brown, Formerly with the Shell Development (now Shell Oil Company, Houston, Texas, 1957).",
                "M. Strasberg, Values for water at drop heights of 20, 40 and 80 cm, measured in 1957.",
                "J. Smith, Professor of Physics, Cornell University, on leave 1957-1958.",
                "R. Smith, Records of rain noise taken off Key West at depths of 20, 40 (1957).",
                "H. E. Edgerton, Reproduced by courtesy of the Massachusetts Institute of Technology, Cambridge, Mass., 1939.",
                "E. Meyer, Deceased, Editor of the journal, Phys. Zeits., until 1935.",
                "W. Jones and B. Smith, Work done under contract with the Bureau of Ships, 1956.", N25];
            const N5 = "•5H. Lamb,Hydrodynamics(Dover Publications,New York, 1945),p. 473.";
            for (const l of lines) {
                // No number read beside it.
                expect(foot(LI1(70, l), LI1(40, N27)), l).to.deep.equal(["A.M. Worthin", "A. Mallock,P", "L. M. Milne-", "M. Strasberg"]);
                // 4, the item, 5: no gap. After the last number read: none shown either.
                expect(footGap(LI1(70, l), LI1(40, N5)), l).to.deep.equal([...GAP, "H. Lamb,Hydr", "M. Strasberg"]);
                expect(heads({ content: gapped(LI1(70, N5), LI1(40, l)).content.slice(0, -2) }), l).to.deep.equal([...GAP, "H. Lamb,Hydr"]);
                // A hole of several numbers (4, the item, 9) says nothing about the item.
                expect(footGap(LI1(70, l), LI1(40, "•9H. Lamb,Hydrodynamics(Dover Publications,New York, 1945),p. 473.")), l)
                    .to.deep.equal([...GAP, "H. Lamb,Hydr", "M. Strasberg"]);
            }
        });
        it("a markless item in a gap of the numbers is a note; an item that names no author or no year is none", () => {
            for (const l of ["H. Lamb, Hydrodynamics (Dover Publications, New York, 1945), 6th ed., p. 473.",
                "P. A. SAMUELSON : Evaluation of Real Income (Oxford Economie Papers, 1950).",
                "E. G. Richardson, Sound of drops, Proc. Phys. Soc. (London) B61, 352 (1948).",
                "S. Chandrasekhar, Hydrodynamic and Hydromagnetic Stability (Clarendon Press, Oxford, 1961), Chap. 10.",
                "A. M. Worthington, Splashes of drops (Longman'sGreen, andCompanyI,nc., New York, 1908).",
                // No title: refused while the words decided, as most real ones were.
                "A. May and J. C. Woodhull, J. Appl. Phys. 19, 1109 (1948).",
                "L. E. Scriven, J. Colloid Interface Sci. 35, 85 (1971)."])
                expect(footGap(LI1(70, l), LI1(55, N26), LI1(40, N27)), l).to.deep.equal([...GAP, l.slice(0, 12), "I-I. Y6tting", "L. M. Milne-", "M. Strasberg"]);
            for (const l of ["Fig. 3. Splash of a drop, after Worthington (1908).", "Note, added in proof: the measurements of Strasberg in 1958 agree.",
                "M. Strasberg points out that the bubble of 1956 was larger than the drop.", "J. Acoust. Soc. Am., Vol. 31, No. 8, August 1959",
                "W. = 1.2 x 10^7 ergs for the Mallock drop, p. 1082.", "M. Smith, private communication.",
                "G. J. FRANZ: Splashes as Sources of Sound in Liquids, J. Acoust. Soc. Am. 31, 1080 (1959)"])
                expect(footGap(LI1(70, l), LI1(55, N26), LI1(40, N27)), l).to.deep.equal([...GAP, "I-I. Y6tting", "L. M. Milne-", "M. Strasberg"]);
            // Two items for one missing number: neither.
            expect(footGap(LI1(80, N25), LI1(70, "H. Lamb, Hydrodynamics (Dover Publications, New York, 1945), 6th ed., p. 473."), LI1(55, N26), LI1(40, N27)))
                .to.deep.equal([...GAP, "I-I. Y6tting", "L. M. Milne-", "M. Strasberg"]);
            // Whole numbers: 17, the item, 19.
            const whole = (n: string) => "" + n + " H. Lamb, Hydrodynamics (Dover Publications, New York, 1945), p. 473.";
            expect(foot(LI1(70, whole("17")), LI1(55, N25), LI1(40, whole("19")))).to.include("M. Schiffman");
            expect(foot(LI1(70, whole("17")), LI1(55, N25), LI1(40, whole("18")))).to.not.include("M. Schiffman");
        });
        it("a markless item is no note in a list with no note read by its mark, nor when it is prose or cites no work", () => {
            // No sibling note: the list is not known to be notes.
            expect(foot(LI1(70, N25), LI1(55, "A list item of the body, nothing more."))).to.deep.equal(base);
            // Prose starting with a word, a name with no work after it: not notes; the note beside them is.
            expect(foot(LI1(70, "The drop, then, rises again, as Phys. Rev. 3, 92 (1950) showed."), LI1(55, "M. Smith, private communication."), LI1(40, N27)))
                .to.deep.equal(["A.M. Worthin", "A. Mallock,P", "L. M. Milne-", "M. Strasberg"]);
        });
        // The refs1202 review (2026-12-02): initials alone, then any year or page, let remarks, running
        // heads, equations, acknowledgements and captions in (6 of these 9 lines were entries); and a
        // markless item counted in the page's cap of 4 dropped every OCR-marked note of that page.
        it("a remark, a running head, an equation, an acknowledgement or a caption beside a note is no note", () => {
            for (const t of ["Note, added in proof: the measurements of Strasberg in 1958 agree with this estimate.",
                "M. Strasberg points out that the bubble of 1956 was larger than the drop.",
                "W. = 1.2 x 10^7 ergs for the Mallock drop, p. 1082.",
                "J. Acoust. Soc. Am., Vol. 31, No. 8, August 1959",
                "D. T. Blokhintsev kindly lent the photographs taken in 1956 for this study.",
                "Photograph, courtesy of H. E. Edgerton, Massachusetts Institute of Technology, 1957.",
                "Fig. 3. Splash of a drop, after Worthington (1908).",
                "FIG. 3. Splash of a drop, after Worthington, 1908.",
                "Present address, Bell Telephone Laboratories, Murray Hill, New Jersey, 1959.",
                "M. Smith, private communication (1957)."]) {
                expect(foot(LI1(70, t), LI1(40, N27)), t).to.deep.equal(["A.M. Worthin", "A. Mallock,P", "L. M. Milne-", "M. Strasberg"]);
            }
        });
        it("a markless item is read only in an unbroken run beside a note of its list", () => {
            expect(foot(LI1(80, N25), LI1(70, "A list item of the body, nothing more."), LI1(40, N27)))
                .to.deep.equal(["A.M. Worthin", "A. Mallock,P", "L. M. Milne-", "M. Strasberg"]);
        });
        it("a markless note never counts in a page's cap: the page's 4 OCR-marked notes stay", () => {
            const ocr = (k: number) => LI1(110 - 10 * k, "•" + k + "L. M. Author" + k + ",TheoreticalWork(The Company,New York, 195" + k + "),pp. 20" + k + ".");
            // Two notes before (their numbers lost), N25 the third, then 4 to 7.
            const four = [4, 5, 6, 7].map(ocr);
            const notes = ["L. M. Author", "L. M. Author", "L. M. Author", "L. M. Author"];
            expect(foot(LI1(90, N25), ...four)).to.deep.equal(["A.M. Worthin", "A. Mallock,P", "M. Schiffman", ...notes, "M. Strasberg"]);
            expect(foot(LI1(90, "Note, added in proof: the measurements of Strasberg in 1958 agree with this estimate."), ...four))
                .to.deep.equal(["A.M. Worthin", "A. Mallock,P", ...notes, "M. Strasberg"]);
        });
        // 2026-12-02 (refs1202, Franz 1959 p.1094, note 33): Zotero's layout made the left column's last
        // body line and the note below it one paragraph; the note's mark "33" OCR'd "aa", glued to "j. O.".
        const N33 = "Two wide-band pressure levels in db relative to aaj. O. Laws and D. A. Parsons,Hydrology reportsand papers, Aim Geophys.Llnion,Txxenty-Fourth Annual Meeting, April 23 and 24, 1943.";
        const merged = (t: string, below: Blk[] = []) => heads(doc([], [Q(1, C1, 300, "The body."), Q(1, C1, 40, t), ...below,
            Q(1, C2, 300, "0.0002d/cm• are givenin termsof the rate of rainfall R in in./hr by the approximateformulas")]));
        it("a note merged into its column's last body line is read, from its OCR'd mark on (Franz 1959 note 33)", () => {
            expect(merged(N33)).to.deep.equal(["A.M. Worthin", "A. Mallock,P", "j. O. Laws a", "M. Strasberg"]);
            expect(texts(doc([], [Q(1, C1, 300, "The body."), Q(1, C1, 40, N33)]), FRANZ_TITLE)[2]).to.equal(N33.slice(N33.indexOf("j. O.")));
        });
        it("a body line naming a journal, a word before the initials, or text below it in its column: no note", () => {
            expect(merged("The drop was described in aJ. Fluid Mech. paper of 1950, J. Fluid Mech. 7, 12 (1950).")).to.deep.equal(base);
            expect(merged("Two wide-band pressure levels relative to a J. O. Laws and D. A. Parsons, Hydrology reports, April 23 and 24, 1943.")).to.deep.equal(base);
            expect(merged(N33, [Q(1, C1, 20, "and the body of the first column goes on below it, as a paragraph does.")])).to.deep.equal(base);
        });
        // The refs1202 review, round 2 (2026-12-02, probe D:/tmp/refs1202-skeptic2/probe.mts).
        it("a merged note never counts in a page's cap: the page's 4 OCR-marked notes stay (probe CAP)", () => {
            const ocr2 = (k: number) => Q(1, C2, 80 - 10 * k, "•" + k + "L. M. Author" + k + ",TheoreticalWork(The Company,New York, 195" + k + "),pp. 20" + k + ".", "listitem");
            const d = doc([], [Q(1, C1, 300, "The body."), Q(1, C1, 40, N33), Q(1, C2, 300, "Col 2 body."), LIST(...[1, 2, 3, 4].map(ocr2))]);
            expect(heads(d)).to.deep.equal(["A.M. Worthin", "A. Mallock,P", "j. O. Laws a", "L. M. Author", "L. M. Author", "L. M. Author", "L. M. Author", "M. Strasberg"]);
        });
        it("a markless item beside a note, the numbers showing no gap: no caption, running head, table row, acknowledgement, equation, remark (probe A)", () => {
            for (const t of ["R. W. Wood, photographer: plate taken at the Bureau of Standards, Wash., 1957.",
                "G. J. FRANZ: Splashes as Sources of Sound in Liquids, J. Acoust. Soc. Am. 31, 1080 (1959)",
                "Smith, 1950, 1951, 1952: 12.3, 14.5, 16.1 db",
                "J. W. Strutt, Lord Rayleigh, kindly lent the Proc. Roy. Soc. apparatus in 1957.",
                "R. Strasberg, eq. (4): p = 2.1 x 10^3 dyn/cm2 at Re = 1950, Phys. limit.",
                "Worthington, as Plate 3 shows, saw the crater close in 1908, at 12, 34 msec.",
                "M. Minnaert, private communication, Phil. Mag., 1933.",
                "Worthington, Plate 3, p. 12, the crater at 34 msec in 1908."]) {
                expect(foot(LI1(70, t), LI1(40, N27)), t).to.deep.equal(["A.M. Worthin", "A. Mallock,P", "L. M. Milne-", "M. Strasberg"]);
            }
        });
        it("a body line with a letter glued to an author's initials, its year in the first part after the name: no note (probe B)", () => {
            expect(merged("The crater closes as in the photographs of aR. W. Wood, Wash. 1957, plate 4.")).to.deep.equal(base);
            expect(merged("The column rises to its full height, as observed by eG. Rossi, in Nuovo Cimento 4, 1912.")).to.deep.equal(base);
        });
        // The refs1202 review, round 3 (2026-12-02, probe D:/tmp/refs1202-skeptic3-r1/probe3.mts): a lone
        // capitalised word taken for an author ("Director"), a caption's or a remark's word in the plural
        // ("Photographs", "Equations"), a year in brackets alone, a date ("Jan. 3") or a state and a number
        // ("Mass. 2") taken for where the work is published -- 6 of 8 markless items, 4 of 4 merged lines.
        it("an affiliation, an acknowledgement, a caption, a letter, an equation or a remark with a year is no note (probe3 A, B)", () => {
            for (const t of ["G. J. Franz, Present address: Bell Telephone Laboratories, Murray Hill, N. J. (1959).",
                "R. Smith, Director, Underwater Sound Laboratory, kindly lent the hydrophones (1957).",
                "R. W. Wood, Photographs taken at the Bureau of Standards, Washington, D. C. (1957).",
                "J. Smith, Navy Department, letter to the author dated Jan. 3, 1957.",
                "M. Strasberg, Equations (4) and (5) hold for drops above 2 mm; see p. 3 (1958).",
                "A. Mallock, Experiments repeated in the author's laboratory, Cambridge, Mass. 2, 1957.",
                "M. Strasberg, Remarks on the drops of 1956; see p. 3 of the report (1958).",
                "J. Smith, Navy Department, letter to the author dated Jan. 3 1957."]) {
                expect(foot(LI1(70, t), LI1(40, N27)), t).to.deep.equal(["A.M. Worthin", "A. Mallock,P", "L. M. Milne-", "M. Strasberg"]);
            }
            for (const t of ["We are grateful for the help of aJ. Smith, Director, Underwater Sound Laboratory, who lent the hydrophones (1957).",
                "The records are those of aU. S. Weather, Bureau station at Key West, taken on Jan. 3, 1950.",
                "The photographs were made by aR. W. Wood, Photographs of the crater, plate 4 (1957).",
                "The splash was described by eA. Mallock, Experiments with drops, Cambridge, Mass. 2, 1919."]) {
                expect(merged(t), t).to.deep.equal(base);
            }
            expect(merged(N33)).to.deep.equal(["A.M. Worthin", "A. Mallock,P", "j. O. Laws a", "M. Strasberg"]);
        });
        // The refs1202 review, round 4 (2026-12-02, probe D:/tmp/refs1202-skeptic3-r2/probe4.mts sections A, B): an
        // address in brackets read as a publisher ("(Murray Hill, New Jersey, 1959)"), any abbreviation and a number
        // as a journal's ("Nonr. 220", "Col. 3", "Sta. 12"), an affiliation's "Phys. Div." as a journal's name --
        // 9 of 10 markless items and 4 of 4 merged lines were entries (9 + 4 = 13).
        it("an address in brackets, a contract, a column, a station or a division is no place of publication (probe4 A, B)", () => {
            for (const t of ["G. J. Franz, Now at Bell Telephone Laboratories (Murray Hill, New Jersey, 1959).",
                "R. Smith, Underwater Sound Laboratory, kindly lent the hydrophones (New London, Conn., 1957).",
                "R. W. Wood, Taken at the Bureau of Standards (Washington, D. C., 1957).",
                "G. J. Franz, Supported by the Office of Naval Research, Contract Nonr. 220(12), 1958.",
                "A. B. Wood, Private communication (Admiralty Res. Lab., Teddington, 1957).",
                "J. Smith, Head of the Physics Section, Naval Research Lab., Phys. Div., Washington, 1957.",
                "J. Smith, Measured values, Table 2, Col. 3 and Col. 4 of 1957.",
                "M. Strasberg, Formula, with (Ma = 0.1, Re = 1950).",
                "H. Lamb, Room for the apparatus lent by Am. Soc. Mech. Engrs., Rm. 204, 1957.",
                "R. Jones, Recorded at Key West, Fla., Sta. 12, Jan. 1950.",
                // An organisation's unit where the title would be, before a publisher's or journal's word.
                "J. Smith, Now at the Naval Research Laboratory (Press Office, Washington, 1957).",
                "J. Smith, Head of the Physics Section, Phys. Soc., Washington, 1957."]) {
                expect(foot(LI1(70, t), LI1(40, N27)), t).to.deep.equal(["A.M. Worthin", "A. Mallock,P", "L. M. Milne-", "M. Strasberg"]);
            }
            for (const t of ["This work was done while aG. J. Franz, Now at Bell Telephone Laboratories (Murray Hill, New Jersey, 1959).",
                "We thank eR. Smith, Underwater Sound Laboratory, who kindly lent the hydrophones (New London, Conn., 1957).",
                "The rates were supplied by aJ. Smith, Head of Section, Phys. Div., Naval Research Lab., 1957.",
                "Support came from aG. J. Franz, Supported by the Office of Naval Research, Contract Nonr. 220(12), 1958."]) {
                expect(merged(t), t).to.deep.equal(base);
            }
        });
    });
});

// 2026-12-02 (refs1202, MJT "Still some missing" / "Still many references missed here"): entries whose start
// OCR or the layout hid -- a label garbled, a year spaced apart -- were joined to the entry before.
describe("lib/ref-list -- an entry's start hidden by OCR is still a start (refs1202)", () => {
    // Baumeister & Simon 1973, J. Heat Transfer 95(2) 166-173, p.172-173: Zotero linked entry 26 (its
    // label OCR'd "og", top of the next page) to 25, and entry 30 (its "30" inside 29's line) to 29.
    const R = (text: string, extra: Partial<Blk> = {}): Blk => LI(text, { reference: true, ...extra });
    const E24 = "24 P a d i l l a , A., Jr., \" F i l m Boiling of P o t a s s i u m on a Hori*'-1' P l a t e , \" P h D thesis, U n i v e r s i t y of Michigan, A n n Arbor, Mich., 1965.";
    const E25 = "25 Kautzky, D . E., and Westwater, J. W., \"Film Boiling'1 M i x t u r e on a H o r i z o n t a l P l a t e , \" International Journal of Hea ' Mass Transfer, Vol. 10, 1967, p p . 253-256.";
    const E26 = "og Stock, B. J., \"Observations on Transition Boiling Heat T nnsfer Phenomena,\" ANL-6175, Argonne National Laboratory, IJgonne, HI., June 1960.";
    const E27 = "27 Bergles, A. E., and Thompson, W. G., Jr., \"The Relationship f Ouench Data to Steady-State Pool Boiling Data,\" International °r urnd of Heat and Mass Transfer, Vol. 13, No. 1, Jan. 1970, pp. 55-68.";
    const E28 = "28 Flynn, T. M., Draper, J. W., and Roos, J., \"The Nucleate ,] J?ilm Boiling Curve of Nitrogen at One Atmosphere,\" in: Adta«ccs in Cryogenic Engineering, Vol. 7, Plenum, New York, N. Y., 1962, PP- 539-551.";
    const E29 = "29 Manson, L., \"Cooldown of Shrouded Spherical Vessels in jid Nitrogen,\" in: Advances in Cryogenic Engineering, Vol. 12, Lid\"1' plenum: 30 New York, N. Y., 1967, pp. 373-380.";
    const E30a = "Goodling, J. S., and Irey, R. K., \"Non-Boiling and Film Boil-";
    const E30b = "ing Heat Transfer to a Saturated Bath of Liquid Helium,\" in: Advances in Cryogenic Engineering, Vol. 14, Plenum, New York, N. Y., 1969, pp. 159-169.";
    const E31 = "31 Kovalev, S. A., \"An Investigation of Minimum Heat Fluxes in Pool Boiling of Water,\" International Journal of Heat and Mass Transfer, Vol. 9, 1966, pp. 1219-1226.";
    const heat = (p6: Blk[], p7: Blk[]): Doc => ({ content: [H("References"), LIST(...p6), LIST(...p7)] });
    const heads = (d: Doc) => texts(d).map((t) => t.slice(0, 14));
    it("a part Zotero linked to the entry before that starts with an author is an entry of its own (Baumeister & Simon 1973, 26 and 30)", () => {
        const d = heat([R(E24), R(E25, { nextPart: [2, 0] })],
            [LI(E26, { previousPart: [1, 1] }), R(E27), R(E28), R(E29, { nextPart: [2, 4] }), R(E30a, { previousPart: [2, 3], nextPart: [2, 5] }), R(E30b, { previousPart: [2, 4] }), R(E31)]);
        // Each with its own number (round 2, 2026-12-02): 26 after OCR's "og" label, 30 printed inside 29's line.
        expect(heads(d)).to.deep.equal(["24 P a d i l l", "25 Kautzky, D ", "26 Stock, B. J", "27 Bergles, A.", "28 Flynn, T. M", "29 Manson, L.,", "30 Goodling, J", "31 Kovalev, S."]);
        const t = texts(d);
        expect(t[2]).to.equal("26 " + E26.slice(3));
        expect(t[6]).to.equal("30 " + E30a + " " + E30b);
    });
    it("a real continuation -- after an entry that has not ended, or not starting with an author -- stays joined", () => {
        // An author list broken across the page: the entry before has no year, no full stop yet.
        const d = heat([R(E24), R("25 Kautzky, D . E., and", { nextPart: [2, 0] })],
            [LI("Westwater, J. W., \"Film Boiling of a Mixture on a Horizontal Plate,\" Vol. 10, 1967, pp. 253-256.", { previousPart: [1, 1] }), R(E27), R(E28)]);
        expect(heads(d)).to.deep.equal(["24 P a d i l l", "25 Kautzky, D ", "27 Bergles, A.", "28 Flynn, T. M"]);
        // A title going on after a complete-looking line; and an author-year list (no label).
        const d2 = heat([R(E24), R("25 Kautzky, D. E., Film boiling, 1967.", { nextPart: [2, 0] })],
            [LI("of a mixture, Smith, J. W., ed., Vol. 10, pp. 253-256.", { previousPart: [1, 1] }), R(E27), R(E28)]);
        expect(heads(d2)).to.deep.equal(["24 P a d i l l", "25 Kautzky, D.", "27 Bergles, A.", "28 Flynn, T. M"]);
        expect(texts(d2)[1]).to.match(/1967\. of a mixture, Smith/);
    });
    // The refs1202 review, round 2 (2026-12-02, probe section C).
    it("a continuation starting with a lower-case word ('in Smith, J. A., and ...') or with editors stays joined", () => {
        const chapter = "Smith, J. A., and Brown, B., eds., Advances in Heat Transfer, Vol. 4, Academic Press, New York, pp. 1-50.";
        for (const cont of ["in " + chapter, chapter]) {
            const d = heat([R(E24), R("25 Jones, K. L. 1967. Transition boiling.", { nextPart: [2, 0] })], [LI(cont, { previousPart: [1, 1] }), R(E27)]);
            expect(heads(d), cont).to.deep.equal(["24 P a d i l l", "25 Jones, K. L", "27 Bergles, A."]);
            expect(texts(d)[1], cont).to.equal("25 Jones, K. L. 1967. Transition boiling. " + cont);
        }
    });
    it("a second work under one number, split off, carries the number (as the multi-work rule writes it)", () => {
        // An entry that lists several works already (Rowlinson & Widom 1982, p.198, entry 39).
        const d = heat([R(E24), R("25 Kautzky, D. E., Int. J. Heat Mass Transfer, Vol. 10, 1967; Smith, J. A., ibid., Vol. 11, 1968.", { nextPart: [2, 0] })],
            [LI("Westwater, J. W., ibid., Vol. 11, 1968, pp. 1-5.", { previousPart: [1, 1] }), R(E27)]);
        // The flagged route sets no `label` field (24 has none either): the label is the one in the text.
        expect(texts(d).map((t) => t.slice(0, 14))).to.deep.equal(["24 P a d i l l", "25 Kautzky, D.", "25 Westwater, ", "27 Bergles, A."]);
        expect(texts(d).map((t) => (wvRefListLabel(t) || { label: "" }).label)).to.deep.equal(["24", "25", "25", "27"]);
    });
    // The refs1202 review, round 3 (2026-12-02, probe D:/tmp/refs1202-skeptic3-r1/probe3.mts section E): an
    // entry's editors or translator named after the page break split it in two, the part under the head's label.
    it("a part with no label of its own after a single work -- its editors, its translator -- stays joined (probe3 E)", () => {
        for (const [h, cont] of [["25 Jones, K. L., \"Transition Boiling,\" Advances in Heat Transfer, Vol. 4, 1967.", "Irvine, T. F., and Hartnett, J. P., editors, Academic Press, New York, pp. 1-50."],
            ["25 Jones, K. L., \"Transition Boiling,\" in Advances in Heat Transfer, Vol. 4, 1967, ed.", "Irvine, T. F., Academic Press, New York, pp. 1-50."],
            ["25 Nukiyama, S., J. Soc. Mech. Eng. Japan, Vol. 37, 1934, pp. 367-374; English transl.", "Drew, T. B., translator, Int. J. Heat Mass Transfer, Vol. 9, 1966, pp. 1419-1433."],
            ["25 Smith, J. A., \"Boiling Data of 1965.\" and Jones, B.", "Brown, C. D., and White, E. F., J. Heat Transfer, Vol. 90, 1968, pp. 1-5."],
            ["25 Kautzky, D. E., Int. J. Heat Mass Transfer, Vol. 10, 1967.", "Westwater, J. W., ibid., Vol. 11, 1968, pp. 1-5."]]) {
            const d = heat([R(E24), R(h, { nextPart: [2, 0] })], [LI(cont, { previousPart: [1, 1] }), R(E27)]);
            expect(texts(d), cont).to.have.length(3);
            expect(texts(d)[1], cont).to.equal(h + " " + cont);
        }
        // Editors spelled out stay joined after an entry of several works too.
        const d = heat([R(E24), R("25 Jones, K. L., Vol. 4, 1967; Smith, J. A., ibid., 1968.", { nextPart: [2, 0] })],
            [LI("Irvine, T. F., and Hartnett, J. P., editors, Academic Press, New York, pp. 1-50.", { previousPart: [1, 1] }), R(E27)]);
        expect(texts(d)).to.have.length(3);
    });
    // The refs1202 review, round 4 (2026-12-02, probe D:/tmp/refs1202-skeptic3-r2/probe4.mts section E): the next
    // number printed inside a title by chance ("Boiling of Water at 26 Atmospheres") split off the entry's
    // discussion as a second "26", beside the real 26; a part with no year is no entry of its own.
    it("the next number inside a title, or a part with no year of its own, splits nothing (probe4 E5-E7)", () => {
        const E26K = "26 Kutateladze, S. S., \"On the Transition to Film Boiling,\" Zh. Tekh. Fiz., Vol. 20, 1950, pp. 1389-1392.";
        const E27B = "27 Bergles, A. E., and Thompson, W. G., Jr., \"The Relationship of Quench Data,\" Int. J. Heat Mass Transfer, Vol. 13, 1970, pp. 55-68.";
        for (const [h, cont, k26] of [["25 Jones, K. L., \"Boiling of Water at 26 Atmospheres,\" Trans. ASME, Vol. 80, 1958.", "Rohsenow, W. M., and Westwater, J. W., discussion, pp. 1-5.", true],
            ["25 Kautzky, D. E., Int. J. Heat Mass Transfer, Vol. 10, 1967; Westwater, J. W., ibid., Vol. 11, 1968.", "Santangelo, P. J., and Rohsenow, W. M., discussion of the above, pp. 6-7.", true],
            ["25 Jones, K. L., \"Transition Boiling,\" Advances in Heat Transfer, Vol. 4, 1967.", "so Irvine, T. F., and Hartnett, J. P., Academic Press, New York, pp. 1-50.", false],
            ["25 Jones, K. L., \"Boiling of Water at 26 Atmospheres,\" Trans. ASME, Vol. 80, 1958.", "Rohsenow, W. M., and Westwater, J. W., discussion, Trans. ASME, Vol. 80, 1958, pp. 1-5.", true]] as Array<[string, string, boolean]>) {
            const d = heat([R(E24), R(h, { nextPart: [2, 0] })], [LI(cont, { previousPart: [1, 1] }), ...(k26 ? [R(E26K)] : []), R(E27B)]);
            expect(texts(d)[1], cont).to.equal(h + " " + cont);
            expect(texts(d), cont).to.have.length(k26 ? 4 : 3);
        }
    });
    // Prosperetti & Oguz 1993, Annu. Rev. Fluid Mech. 25:577-602, p.600-601, "Literature Cited": the years
    // OCR spaced apart ("1 967") started no entry; the three before Brodie were lost, the others joined.
    const AY = ["Batchelor, G. K. 1 967. An Introduction to Fluid Dynamics. Cambridge: Cambridge Univ. Press",
        "Blanchard, D. C., Woodcock, A. H. 1 957. Bubble formation and modification in the sea and its meteorological significance. Tel/us 9: 1 45-58",
        "Bom, N. 1 969. Effect of rain on underwater noise level. J. Acoust. Soc. Am. 45: 1 50-56",
        "Brodie, H. J. 1951. The splash-cup dispersal mechanism in plants. Can. J. Bot. 29: 22434",
        "Chahine, G. L., Wenk, K., Gupta, S., Elmore, P. A. 1991. Bubble formation fol lowing drop impact at a free surface. In Cavitation and Multiphase Forum, ed. O. Furuya, H. Kato, FED Vol. 1 09, pp. 6368. New York: Am. Soc. Mech. Eng.",
        "Chapman, D. S., Critchlow, P. R. 1 967. For mation of vortex rings from falling drops. J. Fluid Mech. 29: 1 77-85",
        "Guo, Y. P., Ffowcs Williams, J. E. 1 99 1 . A theoretical study on drop impact sound and rain noise. J. Fluid Mech. 227: 34555",
        "Harlow, F . H . , Shannon, J . P . 1 967a. Dis tortion of a splashing liquid drop. Science 1 57: 547-50",
        "Heindsmann, 1. E., Smith, R. H., Arneson, A. D. 1 955. Effect of rain upon underwater noise levels. J. Acoust. Soc. Am. 27: 37879",
        "Mallock, A. 1 9 1 9. Sounds produced by drops falling on water. Proc. R. Soc. Lon don Ser. A 95: 1 38--43"];
    const lit = (items: string[]): Doc => ({ content: [P("The body of the review ends here."), H("Literature Cited"), LIST(...items.map((t) => LI(t)))] });
    it("an author-year entry whose year OCR spaced apart starts an entry, its year written as printed (Prosperetti & Oguz 1993)", () => {
        const t = texts(lit(AY));
        expect(t.map((x) => x.slice(0, 9))).to.deep.equal(AY.map((x) => x.slice(0, 9)));
        expect(t[0]).to.equal("Batchelor, G. K. 1967. An Introduction to Fluid Dynamics. Cambridge: Cambridge Univ. Press");
        // Only the year after the initials: the volume "1 57" stays as OCR read it.
        expect(t[7]).to.equal("Harlow, F . H . , Shannon, J . P . 1967a. Dis tortion of a splashing liquid drop. Science 1 57: 547-50");
        expect(t[6]).to.match(/J\. E\. 1991 \. A theoretical/);
    });
    it("spaced digits that are no year after the initials start nothing", () => {
        // A volume and page after a journal, a count: the line stays a continuation of the entry before.
        const t = texts(lit([...AY.slice(3, 6), "Science 1 57: 547-50. See also 1 967.", "Mallock, A. 1919. Sounds produced by drops. Proc. R. Soc. A 95: 138-43", "Jones, A. T. 1920. The sound of splashes. Science 52: 295-96"]));
        expect(t.map((x) => x.slice(0, 9))).to.deep.equal(["Brodie, H", "Chahine, ", "Chapman, ", "Mallock, ", "Jones, A."]);
    });
    // The refs1202 review, fix round 1 (2026-12-02): completed() takes a run when 30 % of it is flagged. Once the spaced
    // years start entries, the run holds many more, which Zotero -- it reads no such year -- never flagged:
    // 4 flagged of 7 became 4 of 19 (0.21 < 0.3), and the run with all it added was dropped (Stone 1994, Reed &
    // Saric 1989, Schwartz & Fenton 1982, Annu. Rev. Fluid Mech. scans: 26 -> 15, 148 -> 60, 6 -> 3 entries).
    it("the entries whose year OCR spaced apart, not flagged, say nothing against a run Zotero flagged in part (Stone 1994's shape)", () => {
        const sp = (n: string, y: string, extra: Partial<Blk> = {}) => LI(n + ", A. B. " + y + ". A study of drops in shear flows. J. Fluid Mech. 12: 1-20", extra);
        const spaced = ["Adams", "Baker", "Carter", "Davis", "Evans", "Foster", "Grant", "Harris", "Irwin", "Jones", "Keller", "Lewis"];
        const items = [...spaced.map((n, i) => sp(n, "1 9" + (60 + i))), ...["Mason", "Norton", "Owens"].map((n, i) => sp(n, "198" + i)),
            ...["Parker", "Quinn", "Reeves", "Stone"].map((n, i) => sp(n, "199" + i, { reference: true }))];
        const d: Doc = { content: [P("The body."), H("Literature Cited"), LIST(...items)] };
        expect(texts(d).map((x) => x.split(",")[0])).to.deep.equal([...spaced, "Mason", "Norton", "Owens", "Parker", "Quinn", "Reeves", "Stone"]);
        // Entries with a plain year that Zotero did not flag still count: 4 flagged of 19 is another list.
        const plain: Doc = { content: [P("The body."), H("Literature Cited"), LIST(...items.slice(0, 12).map((_, i) => sp(spaced[i], "19" + (60 + i))), ...items.slice(12))] };
        expect(texts(plain)).to.have.length(4);
    });
    // Leibovich 1983, Annu. Rev. Fluid Mech. 15 ("The form and dynamics of Langmuir circulations"), p.35: "McLeish" started no
    // entry, and was glued to the one before it.
    it("a surname with a capital inside starts an author-year entry (Leibovich 1983, 'McLeish, W. 1968.')", () => {
        const mc = ["Maratos, A. 1 97 1 . Study of the near shore surface characteristics of windrows and Langmuir circulation. MS thesis",
            "McLeish, W. 1968. On the mechanisms of wind-slick generation. Deep-Sea Res. 1 5 :46 1 -69",
            "Mobley, C. D. 1 976. A numerical model of wind and wave generated Langmuir circulations. PhD thesis",
            "O'Brien, J. J. 1971. A two dimensional model of the wind-driven North Pacific. Invest. Pesq. 35: 331-49",
            "MacKay, R. S., Saffman, P. G. 1986. Stability of water waves. Proc. R. Soc. London Ser. A 406: 115-25",
            "Myer, G. E. 1 971 . Structure and mechanism of Langmuir circulations on a small inland lake. PhD thesis"];
        expect(texts(lit(mc)).map((x) => x.split(",")[0])).to.deep.equal(["Maratos", "McLeish", "Mobley", "O'Brien", "MacKay", "Myer"]);
        // A publisher ending a wrapped line, its place in initials and its year, starts none.
        const pub = [...AY.slice(3, 6), "McGraw-Hill, N. Y. 1965.", "Mallock, A. 1919. Sounds produced by drops. Proc. R. Soc. A 95: 138-43", "Jones, A. T. 1920. The sound of splashes. Science 52: 295-96"];
        expect(texts(lit(pub)).map((x) => x.slice(0, 9))).to.deep.equal(["Brodie, H", "Chahine, ", "Chapman, ", "Mallock, ", "Jones, A."]);
    });
    // Fix round 1, nit: a page number before the part's authors is no label ("pp." | "12 Smith, A. B., ...").
    it("digits before a continuation's authors are a label only when they are the next number", () => {
        const h = "25 Jones, K. L., \"Boiling,\" Trans. ASME, Vol. 80, 1958, pp.", cont = "12 Smith, A. B., and Brown, C., discussion 1959, p. 14.";
        const d = heat([R(E24), R(h, { nextPart: [2, 0] })], [LI(cont, { previousPart: [1, 1] }), R("26 Kutateladze, S. S., \"On the Transition,\" Zh. Tekh. Fiz., Vol. 20, 1950."), R(E27)]);
        expect(texts(d)[1]).to.equal(h + " " + cont);
        expect(texts(d)).to.have.length(4);
    });
});
