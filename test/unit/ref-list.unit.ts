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
        "■ REFERENCES", "▪ References", "R E F E R E N C E S", "参 考 文 献", "参考文献(References)", "Литература / References", "참고 문헌", "Works Cited",
        // A font whose "c" maps to no text (xloop 2026-12-13: Castro Neto et al. 2009 RMP, arXiv 0709.1163)
        "Referen es", "VIII. REFEREN ES", "Bibliogra hy"];
    const no = ["Reference frames in rotating flows", "Methods", "", "References to the literature on drop impact are many and old",
        // a lost letter only where the title has one, 80 % of its letters left, a space where it was
        "R f r nc s", "Refer", "Referen ce", "Preferen es"];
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
    // Zhu, Kherbeche, Feng & Thoranel 2020 (Phys. Fluids 32, 041705): front matter flagged, entries 1-5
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
    it("Wei & Thoranel 2021: only front matter flagged -- the list is read here", () => {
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
        // Entry 24 letter-spaced in the scan, closed up since lspace (2026-12-11, lib/ref-spacing.ts).
        expect(heads(d)).to.deep.equal(["24 Padilla, A.", "25 Kautzky, D ", "26 Stock, B. J", "27 Bergles, A.", "28 Flynn, T. M", "29 Manson, L.,", "30 Goodling, J", "31 Kovalev, S."]);
        const t = texts(d);
        expect(t[2]).to.equal("26 " + E26.slice(3));
        expect(t[6]).to.equal("30 " + E30a + " " + E30b);
    });
    it("a real continuation -- after an entry that has not ended, or not starting with an author -- stays joined", () => {
        // An author list broken across the page: the entry before has no year, no full stop yet.
        const d = heat([R(E24), R("25 Kautzky, D . E., and", { nextPart: [2, 0] })],
            [LI("Westwater, J. W., \"Film Boiling of a Mixture on a Horizontal Plate,\" Vol. 10, 1967, pp. 253-256.", { previousPart: [1, 1] }), R(E27), R(E28)]);
        expect(heads(d)).to.deep.equal(["24 Padilla, A.", "25 Kautzky, D ", "27 Bergles, A.", "28 Flynn, T. M"]);
        // A title going on after a complete-looking line; and an author-year list (no label).
        const d2 = heat([R(E24), R("25 Kautzky, D. E., Film boiling, 1967.", { nextPart: [2, 0] })],
            [LI("of a mixture, Smith, J. W., ed., Vol. 10, pp. 253-256.", { previousPart: [1, 1] }), R(E27), R(E28)]);
        expect(heads(d2)).to.deep.equal(["24 Padilla, A.", "25 Kautzky, D.", "27 Bergles, A.", "28 Flynn, T. M"]);
        expect(texts(d2)[1]).to.match(/1967\. of a mixture, Smith/);
    });
    // The refs1202 review, round 2 (2026-12-02, probe section C).
    it("a continuation starting with a lower-case word ('in Smith, J. A., and ...') or with editors stays joined", () => {
        const chapter = "Smith, J. A., and Brown, B., eds., Advances in Heat Transfer, Vol. 4, Academic Press, New York, pp. 1-50.";
        for (const cont of ["in " + chapter, chapter]) {
            const d = heat([R(E24), R("25 Jones, K. L. 1967. Transition boiling.", { nextPart: [2, 0] })], [LI(cont, { previousPart: [1, 1] }), R(E27)]);
            expect(heads(d), cont).to.deep.equal(["24 Padilla, A.", "25 Jones, K. L", "27 Bergles, A."]);
            expect(texts(d)[1], cont).to.equal("25 Jones, K. L. 1967. Transition boiling. " + cont);
        }
    });
    it("a second work under one number, split off, carries the number (as the multi-work rule writes it)", () => {
        // An entry that lists several works already (Rowlinson & Widom 1982, p.198, entry 39).
        const d = heat([R(E24), R("25 Kautzky, D. E., Int. J. Heat Mass Transfer, Vol. 10, 1967; Smith, J. A., ibid., Vol. 11, 1968.", { nextPart: [2, 0] })],
            [LI("Westwater, J. W., ibid., Vol. 11, 1968, pp. 1-5.", { previousPart: [1, 1] }), R(E27)]);
        // The flagged route sets no `label` field (24 has none either): the label is the one in the text.
        expect(texts(d).map((t) => t.slice(0, 14))).to.deep.equal(["24 Padilla, A.", "25 Kautzky, D.", "25 Westwater, ", "27 Bergles, A."]);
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
        // Letter spacing closed up since lspace (2026-12-11, lib/ref-spacing.ts).
        expect(t[7]).to.equal("Harlow, F.H., Shannon, J.P. 1967a. Dis tortion of a splashing liquid drop. Science 1 57: 547-50");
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

// reflist327, 2026-12-24: a letter and its supplement in one PDF. Zotero flagged one page of the letter's list (15 of
// 56) and the whole of the supplement's: 39 entries of 80, nothing said. The papers here are invented.
describe("lib/ref-list -- a list Zotero flagged in small part is read whole (reflist327)", () => {
    const at = (page: number, text: string, flagged = false): Blk => LI(text, { reference: flagged || undefined, anchor: { pageRects: box(page) } });
    const ref = (n: number, who: string) => "[" + n + "] " + who + n + ", A title " + n + ", J. Test " + n + ", " + (100 + n) + " (20" + (10 + n) + ").";
    const range = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
    /** Entries `a` to `b` of a list, on one page. */
    const page = (p: number, a: number, b: number, flagged: boolean | ((n: number) => boolean), who = "A. Letter", text = ref) =>
        LIST(...range(a, b).map((n) => at(p, text(n, who), typeof flagged === "function" ? flagged(n) : flagged)));
    const body = (p: number, text = "The body of the paper.") => P(text, { anchor: { pageRects: box(p) } });
    const supplement = [H("Supplementary material"), body(8), page(9, 1, 6, true, "B. Supplement")];
    /** How many entries of the letter's list (or the other article's) and of the supplement's are read. */
    const read = (d: Doc, title?: string) => { const t = texts(d, title); return [t.filter((x) => /A\. Letter/.test(x)).length, t.filter((x) => /B\. Supplement/.test(x)).length]; };

    it("a letter's list over three pages, one page flagged, then its supplement's list: both whole, in order", () => {
        const d: Doc = { content: [body(1), page(4, 1, 8, false), page(5, 9, 12, true), page(6, 13, 20, false), ...supplement] };
        expect(read(d)).to.deep.equal([20, 6]);
        expect(labels(d)).to.deep.equal([...range(1, 20), ...range(1, 6)].map((n) => "[" + n + "]"));
    });
    it("one number the layout lost does not cost the list", () => {
        const d: Doc = { content: [body(1), page(4, 1, 6, false), page(4, 8, 8, false), page(5, 9, 12, true), page(6, 13, 20, false), ...supplement] };
        expect(read(d)).to.deep.equal([19, 6]);
    });
    it("a figure's words between two pages of the list: the page before Zotero's block is read", () => {
        const words = ["Smith & Jones 1990", "Census, ten times fewer", "Passing the impactor", "Film drops, second mode"].map((x) => body(5, x));
        const d: Doc = { content: [body(1), page(4, 1, 20, false), ...words, page(5, 21, 40, true)] };
        expect(labels(d)).to.deep.equal(range(1, 40).map((n) => "[" + n + "]"));
    });
    it("footnotes \"1.\" to \"5.\" at a page's foot, the next page's flagged from \"6.\" on: not taken for a list", () => {
        const note = (n: number, who: string) => n + ". " + who + n + ", A title " + n + ", J. Test " + n + ", " + (100 + n) + " (20" + (10 + n) + ").";
        const d: Doc = { content: [body(3), page(4, 1, 5, false, "A. Letter", note), ...range(1, 14).map((n) => body(5, "The text goes on, line " + n + ".")), page(5, 6, 12, true, "A. Letter", note)] };
        expect(read(d)[0]).to.equal(7);
    });

    describe("another article's list is still left out", () => {
        const TITLE = "Drops that bounce on a moving belt";
        const own = [body(2), page(3, 1, 6, true, "B. Supplement"), body(4)];
        const other = (p: number) => page(p, 1, 20, (n) => n >= 9 && n <= 11);
        it("on page one, when the paper's title is not found", () => {
            expect(read({ content: [other(0), body(0), ...own] })).to.deep.equal([3, 6]);
        });
        it("on page one before the title, its flagged entries too", () => {
            const t: Blk = { type: "heading", anchor: { pageRects: box(0) }, content: [{ text: TITLE }] };
            expect(read({ content: [other(0), t, body(0), ...own] }, TITLE)).to.deep.equal([0, 6]);
        });
        it("on the last page, after the paper's own", () => {
            expect(read({ content: [body(0), body(2), page(3, 1, 20, true, "B. Supplement"), body(4), other(5)] })).to.deep.equal([3, 20]);
        });
        it("a run whose flagged entries lie apart is no list Zotero knew a block of", () => {
            const apart = page(3, 1, 20, (n) => n === 2 || n === 18);
            expect(read({ content: [body(1), apart, body(4), page(5, 1, 6, true, "B. Supplement"), body(6)] })[1]).to.equal(6);
            expect(read({ content: [body(1), apart, body(4), page(5, 1, 6, true, "B. Supplement"), body(6)] })[0]).to.be.below(20);
        });
    });
});

// xloop 2026-12-13 (round 7): a numbered entry broken by a page or a column, its second piece
// flagged by Zotero as an entry of its own with no nextPart link -- neither half named its work.
describe("lib/ref-list -- a numbered entry broken by a page, its pieces not linked (xloop)", () => {
    const R = (text: string, page: number): Blk => LI(text, { reference: true, anchor: { pageRects: box(page) } });
    const aF = (n: number, page = 3) => R("[" + n + "] A. Author" + n + ", A title " + n + ", Phys. Rev. E " + n + ", 0" + n + "1 (20" + (10 + n) + ").", page);
    const texts = (d: Doc) => wvRefList(d).entries.map((e) => e.text);
    it("joins the piece that reads as the rest of an entry that has not ended", () => {
        const yes: Array<[string, string, string]> = [
            ["[4] Q. Chu et al., SPIIR online coherent pipeline to search for gravitational waves from compact bi-", "nary coalescences,Phys. Rev. D 105, 024023 (2022).", "[4] Q. Chu et al., SPIIR online coherent pipeline to search for gravitational waves from compact bi-nary coalescences,Phys. Rev. D 105, 024023 (2022)."],
            ["[4] R. Abbott et al., Search for subsolar-mass black hole binaries in the second part", "ing run, arXiv e-prints (2022),arXiv:2212.01477.", "[4] R. Abbott et al., Search for subsolar-mass black hole binaries in the second part ing run, arXiv e-prints (2022),arXiv:2212.01477."],
            ["[4] E. Baird et al., Degeneracy between mass and spin,Phys. Rev. D 87, 024035 (2013),", "arXiv:1211.0546 [gr-qc].", "[4] E. Baird et al., Degeneracy between mass and spin,Phys. Rev. D 87, 024035 (2013), arXiv:1211.0546 [gr-qc]."],
            ["[4] A. I. Nikishov, Barrier scattering in field theory: removal of", "Klein paradox, Nucl. Phys. B21, 346 (1970).", "[4] A. I. Nikishov, Barrier scattering in field theory: removal of Klein paradox, Nucl. Phys. B21, 346 (1970)."],
        ];
        for (const [head, part, want] of yes) {
            const d: Doc = { content: [H("References"), LIST(aF(1), aF(2), aF(3), R(head, 3), R(part, 4), aF(5, 4), aF(6, 4))] };
            expect(texts(d), head).to.have.length(6);
            expect(texts(d)[3], head).to.equal(want);
        }
    });
    it("keeps a piece apart after an entry that ended, or when it starts as an entry does", () => {
        const no: Array<[string, string]> = [
            // The entry before ended (a year, a full stop).
            ["[4] A. Author4, Hydrodynamics of soft active matter, Rev. Mod. Phys. 85, 1143 (2013).", "4, 380 (2022)."],
            // A capital after an entry with its year: an entry whose number was lost.
            ["[4] A. Author4, A title, J. Test 3, 21 (2004)", "Jones, K. L., Another title, J. Test 5, 9 (2006)."],
            // A surname's particle.
            ["[4] A. Author4, A title, J. Test 3, 21 (2004)", "van der Waals, J. D., On the continuity, Leiden (1873)."],
            // A number and a space: a note's own number (a book's notes, xloop round 7's review).
            ["[4] S. Mamajanov, O‘zbekistonda badiiy tarjima tarixi, pp. 33–34.", "48 ‘Spisok lits podlezhashchikh sudu’, Repressiia 1937–38, ed. by Naim Karimov."],
            ["[4] J.-I. Yano and G. R. Flierl : The modon as a model of Jupiter's Great Red Spot, in preparation.", "32a) e. g. R. Banzi, B. Saltzman (eds) : Anomalous atmospheric flows, Adv. Geophys. 29 (1986)."],
        ];
        for (const [head, part] of no) {
            const d: Doc = { content: [H("References"), LIST(aF(1), aF(2), aF(3), R(head, 3), R(part, 4), aF(5, 4), aF(6, 4))] };
            expect(texts(d), part).to.have.length(7);
        }
        // Not a numbered list: author-year pieces on the same page stay apart (round 16 joins them only
        // at a page break, below).
        const ay = (n: string, y: number, page = 3) => R(n + ", A. B. " + y + " A title. J. Test " + (y - 1990) + ", " + y + ".", page);
        const d: Doc = { content: [H("References"), LIST(ay("Adams", 2001), ay("Brown", 2002), ay("Clark", 2003), R("Dunn, C. D. 2004 A title broken by the", 3), R("page. J. Test 14, 2004.", 3), ay("Evans", 2005, 3))] };
        expect(texts(d)).to.have.length(6);
    });
});

// xloop 2026-12-13 (round 16): the same in an author-year list, held to a page break -- Nayak et al.
// 2008 (RMP, arXiv): "Wilkin, N. K., ..., 1998, Do attractive" | "bosons condense?, Phys. Rev. Lett.
// 80(11), 2265." on the next page, each half flagged by Zotero, neither naming its work.
describe("lib/ref-list -- an author-year entry broken by a page, its pieces not linked (xloop)", () => {
    const R = (text: string, page: number): Blk => LI(text, { reference: true, anchor: { pageRects: box(page) } });
    const ay = (n: string, y: number, page = 3) => R(n + ", A. B., " + y + ", A title of " + n + ", J. Test " + (y - 1990) + ", " + y + ".", page);
    const texts = (d: Doc) => wvRefList(d).entries.map((e) => e.text);
    const list = (head: string, part: string, pp = 4) => ({ content: [H("References"), LIST(ay("Adams", 2001), ay("Brown", 2002), ay("Clark", 2003), R(head, 3), R(part, pp), ay("Evans", 2005, pp), ay("Fox", 2006, pp))] }) as Doc;
    it("joins a lower-case piece on the next page to an entry that has not ended", () => {
        const yes: Array<[string, string, string]> = [
            ["Wilkin, N. K., J. M. F. Gunn, and R. A. Smith, 1998, Do attractive", "bosons condense?, Phys. Rev. Lett. 80(11), 2265.", "Wilkin, N. K., J. M. F. Gunn, and R. A. Smith, 1998, Do attractive bosons condense?, Phys. Rev. Lett. 80(11), 2265."],
            ["Bremner, M. J., C. M. Dawson, and T. J. Osborne, 2002, Prac-", "tical scheme for quantum computation, Phys. Rev. Lett. 89(24), 247902.", "Bremner, M. J., C. M. Dawson, and T. J. Osborne, 2002, Prac-tical scheme for quantum computation, Phys. Rev. Lett. 89(24), 247902."],
            ["Buttinoni, I, J. Bialké, H. Löwen, C. Bechinger,", "and T. Speck (2013), “Dynamical clustering and phase separation,” Phys. Rev. Lett. 110, 238301.", "Buttinoni, I, J. Bialké, H. Löwen, C. Bechinger, and T. Speck (2013), “Dynamical clustering and phase separation,” Phys. Rev. Lett. 110, 238301."],
        ];
        for (const [head, part, want] of yes) {
            expect(texts(list(head, part)), head).to.have.length(6);
            expect(texts(list(head, part))[3], head).to.equal(want);
        }
    });
    it("keeps a piece apart on the same page, after an entry that ended, a particle, a web address", () => {
        const no: Array<[string, string, number]> = [
            ["Wilkin, N. K., 1998, Do attractive", "bosons condense?, Phys. Rev. Lett. 80(11), 2265.", 3],
            ["Dunn, C. D., 2004, A title, J. Test 14, 2004.", "and more of it, J. Test 15, 2005.", 4],
            ["Dunn, C. D., 2004, A title, J. Test 14, in press", "van der Waals, J. D., 1873, On the continuity, Leiden.", 4],
            ["Dunn, C. D., 2004, A title, J. Test 14, https://example.org/dunn", "doi:10.5555/dunn.2004", 4],
        ];
        for (const [head, part, pp] of no) expect(texts(list(head, part, pp)), part).to.have.length(7);
    });
});

// xloop 2026-12-13 (round 8): Castro Neto et al. 2009 (RMP, arXiv), a font that splits a surname after
// its capital ("F asolino, A.") and loses the "c" of "Mc" ("M Cann, E."): read as no start, the first
// such line set as a paragraph closed the author-year list at page 49 of 55.
describe("lib/ref-list -- an author-year surname split after its capital (xloop)", () => {
    const texts = (d: Doc) => wvRefList(d).entries.map((e) => e.text);
    it("starts an entry, and the list goes on after it", () => {
        const d: Doc = { content: [P("The body."), H("References"), LIST(
            LI("Abanin, D. A., P. A. Lee, and L. S. Levitov, 2006, Phys. Rev. Lett. 96, 176803."),
            LI("Ando, T., 2005, J. Phys. Soc. Jpn. 74, 777."),
            LI("Berger, C., 2004, J. Phys. Chem. B 108, 19912."),
            LI("Brey, L., and H. A. Fertig, 2006, Phys. Rev. B 73, 235411."),
            LI("Esquinazi, P., 2003, Phys. Rev. Lett.")),
            P("91 , 227201."),
            P("F asolino, A., J. H. Los, and M. I. Katsnelson, 2007, Nat. Mat."),
            P("6 , 858."),
            LIST(LI("Geim, A. K., and K. S. Novoselov, 2007, Nat. Mat. 6, 183."),
                LI("M Cann, E., 2006, Phys. Rev. B 74, 161403."),
                LI("Novoselov, K. S., 2005, Nature 438, 197."))] };
        const t = texts(d);
        expect(t.map((x) => x.split(",")[0])).to.deep.equal(["Abanin", "Ando", "Berger", "Brey", "Esquinazi", "F asolino", "Geim", "M Cann", "Novoselov"]);
        expect(t[5]).to.equal("F asolino, A., J. H. Los, and M. I. Katsnelson, 2007, Nat. Mat. 6 , 858.");
    });
    it("takes the spaced initial, a year past eleven authors, and a volume set alone", () => {
        const d: Doc = { content: [P("The body."), H("References"), LIST(
            LI("Abanin, D. A., P. A. Lee, and L. S. Levitov, 2006, Phys. Rev. Lett. 96, 176803."),
            LI("Ando, T., 2005, J. Phys. Soc. Jpn. 74, 777."),
            LI("Berger, C., 2004, J. Phys. Chem. B 108, 19912.")),
            P("F errari, A. C., J. C. Meyer, V. Scardaci, C. Casiraghi, M. Lazzeri, F. Mauri, S. Piscanec, D. Jiang, K. S. Novoselov, S. Roth, and A. K. Geim, 2006, Phys. Rev. Lett. 97, 187401."),
            P("Harp er, P . G., 1955, Proc. Phys. Soc. London Sect. A 68, 874."),
            P("Mallet, P., F. Varchon, C. Naud, and J.-Y. Veuillen, 2007, Phys. Rev. B"),
            P("76"),
            P(", 041403(R)."),
            LIST(LI("Novoselov, K. S., 2005, Nature 438, 197."),
                LI("Peres, N. M. R., 2006, Phys. Rev. B 73, 125411."))] };
        const t = texts(d);
        expect(t.map((x) => x.split(",")[0])).to.deep.equal(["Abanin", "Ando", "Berger", "F errari", "Harp er", "Mallet", "Novoselov", "Peres"]);
        expect(t[5]).to.match(/^Mallet, .* Phys\. Rev\. B 76 ?, 041403\(R\)\.$/);
    });
    it("takes a surname kerned from its comma, a double-barrelled one cut, one split twice (round 9)", () => {
        const d: Doc = { content: [P("The body."), H("References"), LIST(
            LI("Abanin, D. A., P. A. Lee, and L. S. Levitov, 2006, Phys. Rev. Lett. 96, 176803."),
            LI("Ando, T., 2005, J. Phys. Soc. Jpn. 74, 777."),
            LI("Berger, C., 2004, J. Phys. Chem. B 108, 19912.")),
            P("Brey , L., and H. F ertig, 2006a, Phys. Rev. B 73, 195408."),
            P("Mrozowski, S., 1952, Phys. Rev. 85 , 609."),
            P("Muñoz-Ro jas, F., D. Ja ob, J. F ernández-Rossier, and J. J. Pala ios, 2006, Phys. Rev. B 74 , 195417."),
            P("S homerus, H., 2007, Phys. Rev. B 76 , 045433."),
            P("S hro eder, P . R., M. S. Dresselhaus, and A. Javan, 1968, Phys. Rev. Lett. 20 , 1292."),
            LIST(LI("Novoselov, K. S., 2005, Nature 438, 197."))] };
        const t = texts(d);
        expect(t.map((x) => x.split(",")[0])).to.deep.equal(["Abanin", "Ando", "Berger", "Brey ", "Mrozowski", "Muñoz-Ro jas", "S homerus", "S hro eder", "Novoselov"]);
    });
    it("reads on past an issue's tail, a web address, a stop, a journal's name typed a heading (round 10)", () => {
        const d: Doc = { content: [P("The body."), H("References"), LIST(
            LI("Abanin, D. A., P. A. Lee, and L. S. Levitov, 2006, Phys. Rev. Lett. 96, 176803."),
            LI("Ando, T., 2005, J. Phys. Soc. Jpn. 74, 777."),
            LI("Berger, C., 2004, J. Phys. Chem. B 108, 19912.")),
            P("Barankov, R. A., L. S. Levitov, and B. Z. Spivak, 2004, Phys. Rev. Lett."),
            P("93 (16), 160401 (pages 4), URL"),
            P("Burkov, A. A., M. D. Lukin, and E. Demler, 2007, Phys. Rev. Lett. 98"),
            H("(20), 200404 (pages 4), URL"),
            P("http://link.aps.org/abstra t/PRL/v98/e200404"),
            P("DeMar o, B., and D. D. Jin, 1999, S ien e 285 , 1703."),
            P("Gea-Bana lo he, J., A. M. Rey, and C. W. Clark, 2006, Phys. Rev. A 73 , 013605."),
            P("San hez-Palen ia, L., D. Clement, and A. Aspe t, 2007, Phys. Rev. Lett. 98 , 210401."),
            P("Shin, Y., and W. Ketterle, 2007, Phys. Rev. Lett. 99 (9), 090403 (pages 4), URL http://link.aps.org/abstra t/PR L/v99/e090403"),
            P(". Simula, T. P., and P. B. Blakie, 2006, Phys. Rev. Lett."),
            P("96 , 020404."),
            P("Tanatar, B., A. M. P. Vignolo, and M. P. Tosi, 2002, Physi s"),
            H("Letters"),
            P("302 , 131."),
            LIST(LI("Zwierlein, M. W., 2005, Nature 435, 1047."))] };
        const t = texts(d);
        expect(t.map((x) => x.split(",")[0])).to.deep.equal(["Abanin", "Ando", "Berger", "Barankov", "Burkov", "DeMar o", "Gea-Bana lo he", "San hez-Palen ia", "Shin", "Simula", "Tanatar", "Zwierlein"]);
        expect(t[4]).to.contain("e200404");
        expect(t[10]).to.match(/Physi s Letters 302 , 131\.$/);
    });
    it("closes the list at a heading after an entry that ended", () => {
        const d: Doc = { content: [P("The body."), H("References"), LIST(
            LI("Abanin, D. A., 2006, Phys. Rev. Lett. 96, 176803."),
            LI("Ando, T., 2005, J. Phys. Soc. Jpn. 74, 777."),
            LI("Berger, C., 2004, J. Phys. Chem. B 108, 19912."),
            LI("Brey, L., and H. A. Fertig, 2006, Phys. Rev. B 73, 235411."),
            LI("Geim, A. K., and K. S. Novoselov, 2007, Nat. Mat. 6, 183.")),
            H("Figures"),
            P("Zeta, Z., 2001, a line that is not a reference anymore.")] };
        expect(texts(d).map((x) => x.split(",")[0])).to.deep.equal(["Abanin", "Ando", "Berger", "Brey", "Geim"]);
        // An entry ending on its web address, then the page's own "cite this" block (Brysbaert 2026, J. Cognition).
        const e: Doc = { content: [P("The body."), H("References"), LIST(
            LI("Abanin, D. A. (2006). A title. Phys. Rev. Lett., 96, 176803."),
            LI("Ando, T. (2005). A title. J. Phys. Soc. Jpn., 74, 777."),
            LI("Berger, C. (2004). A title. J. Phys. Chem. B, 108, 19912."),
            LI("Brey, L. (2006). A title. Phys. Rev. B, 73, 235411."),
            LI("Gamer, M. (2019). Package irr. https://cran.r-project.org/web/packages/irr/index.html")),
            H("TO CITE THIS ARTICLE:"),
            P("Brysbaert, M. (2026). How to Measure the Reliability of Tasks in Experimental Psychology."),
            P("Journal of Cognition, 9(1): 42, pp. 1–13.")] };
        expect(texts(e).map((x) => x.split(",")[0])).to.deep.equal(["Abanin", "Ando", "Berger", "Brey", "Gamer"]);
        // ... nor a heading in capitals after an entry that stops on a word.
        const f: Doc = { content: [P("The body."), H("References"), LIST(
            LI("Abanin, D. A., 2006, Phys. Rev. Lett. 96, 176803."),
            LI("Ando, T., 2005, J. Phys. Soc. Jpn. 74, 777."),
            LI("Berger, C., 2004, J. Phys. Chem. B 108, 19912."),
            LI("Brey, L., and H. A. Fertig, 2006, Phys. Rev. B 73, 235411."),
            LI("Geim, A. K., and K. S. Novoselov, 2007, Nature Materials")),
            H("APPENDIX"),
            P("Zeta, Z., 2001, a line that is not a reference anymore.")] };
        expect(texts(f).map((x) => x.split(",")[0])).to.deep.equal(["Abanin", "Ando", "Berger", "Brey", "Geim"]);
    });
    it("still closes the list at prose or a heading after a short number", () => {
        const d: Doc = { content: [P("The body."), H("References"), LIST(
            LI("Abanin, D. A., 2006, Phys. Rev. Lett. 96, 176803."),
            LI("Ando, T., 2005, J. Phys. Soc. Jpn. 74, 777."),
            LI("Berger, C., 2004, J. Phys. Chem. B 108, 19912."),
            LI("Brey, L., and H. A. Fertig, 2006, Phys. Rev. B 73, 235411."),
            LI("Geim, A. K., and K. S. Novoselov, 2007, Nat. Mat. 6, 183.")),
            P("76"),
            P("This paper was written while the authors were visiting the institute, and we thank its staff for their help and hospitality."),
            P("Zeta, Z., 2001, a line that is not a reference anymore.")] };
        expect(texts(d).map((x) => x.split(",")[0])).to.deep.equal(["Abanin", "Ando", "Berger", "Brey", "Geim"]);
    });
});

describe("lib/ref-list -- an author-year entry that holds several works (xloop)", () => {
    it("cuts the block at the next work's authors after a page (round 12)", () => {
        const d: Doc = { content: [P("The body."), H("References"), LIST(
            LI("Abanin, D. A., 2006, Phys. Rev. Lett. 96, 176803."),
            LI("Altland, A., 2006, Phys. Rev. Lett. 97 , 236802. Ando, T., 1974a, J. Phys. Soc. Jpn. 36 , 1521. Ando, T., 1974b, J. Phys. Soc. Jpn. 36 , 959."),
            LI("Ceperley, D. M., 1995, Rev. Mod. Phys. 67 , 279. Chandrasekhar, B. S., 1962, Appl. Phys. Lett. 1 , 7."),
            LI("Dukelsky, J., S. Pittel, and G. Sierra, 2004, Rev. Mod. Phys. 76 , 643. Dum, R., and M. Olshanii, 1996, Phys. Rev. Lett. 76 (11), 1788."),
            LI("Regal, C. A., M. Greiner, and D. S. Jin, 2004, Phys. Rev. Lett. 92, 040403. Sá de Melo, C. A. R., M. Randeria, and J. R. Engelbrecht, 1993, Phys. Rev. Lett. 71, 3202."),
            LI("Zwerger, W., 2003, J. Opt. B 5, S9."))] };
        expect(texts(d).map((x) => x.split(",")[0])).to.deep.equal(["Abanin", "Altland", "Ando", "Ando", "Ceperley", "Chandrasekhar", "Dukelsky", "Dum", "Regal", "Sá de Melo", "Zwerger"]);
        expect(texts(d)[2]).to.match(/^Ando, T\., 1974a, .* 1521\.$/);
    });

    it("never cuts one work's authors, a place of publication, or a part without a volume and page", () => {
        const d: Doc = { content: [P("The body."), H("References"), LIST(
            LI("Abanin, D. A., 2006, Phys. Rev. Lett. 96, 176803."),
            LI("Berger, C., Z. Song, T. Li, X. Li, A. Y. Ogbazghi, R. Feng, Z. Dai, 2004, J. Phys. Chem. B 108, 19912."),
            LI("Meier, H., 2001, Leo Strauss, Gesammelte Schriften 3, ed. Meier, 263-373, Stuttgart-Weimar, J. B. Metzler, 2001."),
            LI("Novikov, D. S., 2007, Phys. Rev. Lett. 99, 056802. Novoselov, K. S., A. K. Geim, S. V. Morozov, D. Jiang, M. I. Katsnelson, a talk given in 2005."),
            LI("Zwerger, W., 2003, J. Opt. B 5, S9."))] };
        expect(texts(d).map((x) => x.split(",")[0])).to.deep.equal(["Abanin", "Berger", "Meier", "Novikov", "Zwerger"]);
    });

    it("cuts an Annual Reviews block at the next work's \"Surname AB,\" after a page with no stop (refs1 P4)", () => {
        const d: Doc = { content: [P("The body."), H("References"), LIST(
            LI("Bussmann M, Chandra S, Mostaghimi J. 2000. Modeling the splash of a droplet impacting a solid surface. Phys. Fluids 12:3121–32"),
            LI("Josserand C, Thoroddsen ST. 2016. Drop impact on a solid surface. Annu. Rev. Fluid Mech. 48:365–91"),
            LI("Rein M. 1993. Phenomena of liquid drop impact on solid and liquid surfaces. Fluid Dyn. Res. 12:61–93"),
            LI("Smith FT, Li L, Wu GX. 2003. Air cushioning with a lubrication/inviscid balance. J. Fluid Mech. 482:291–318 Soto D, De Larivière AB, Boutillon X, Clanet C, Quéré D. 2014. The force of impacting rain. Soft Matter 10:4929–34"),
            LI("Xu L, Zhang WW, Nagel SR. 2005. Drop splashing on a dry smooth surface. Phys. Rev. Lett. 94:184505"))] };
        expect(texts(d).map((x) => x.split(" ")[0])).to.deep.equal(["Bussmann", "Josserand", "Rein", "Smith", "Soto", "Xu"]);
        expect(texts(d)[3]).to.match(/^Smith FT, .* 482:291–318$/);
    });

    it("never cuts at a \"Surname AB,\" that follows no page, nor a part without a year and a volume and page", () => {
        const d: Doc = { content: [P("The body."), H("References"), LIST(
            LI("Bussmann M, Chandra S, Mostaghimi J. 2000. Modeling the splash of a droplet impacting a solid surface. Phys. Fluids 12:3121–32"),
            LI("Josserand C, Thoroddsen ST. 2016. Drop impact on a solid surface. Annu. Rev. Fluid Mech. 48:365–91"),
            LI("Rein M. 1993. Phenomena of liquid drop impact on solid and liquid surfaces. Fluid Dyn. Res. 12:61–93"),
            LI("Smith FT, Li L, Wu GX. 2003. Air cushioning with a lubrication/inviscid balance. J. Fluid Mech. 482:291–318 Soto D, De Larivière AB. The force of impacting rain, a talk"),
            LI("Xu L, Zhang WW, Nagel SR. 2005. Drop splashing on a dry smooth surface. Phys. Rev. Lett. 94:184505"))] };
        expect(texts(d).map((x) => x.split(" ")[0])).to.deep.equal(["Bussmann", "Josserand", "Rein", "Smith", "Xu"]);
    });
});

describe("lib/ref-list -- a heading after an author-year list Zotero did not flag (review of 1.4.0, 2026-12-18)", () => {
    const blk = (type: string, t: string) => ({ type, content: [{ text: t }] });
    const E = ["Austin, J. L., 1962, How to do things with words. Oxford: Clarendon Press",
        "Grice, H. P., 1975, Logic and conversation. New York: Academic Press", "Searle, J. R., 1969, Speech acts. Cambridge: University Press",
        "Levinson, S. C., 1983, Pragmatics. Cambridge: University Press", "Sperber, D., 1986, Relevance. Oxford: Blackwell",
        "Wilson, D., 2012, Meaning and relevance. London: Routledge"];
    const read = (...after: Array<{ type: string; content: Array<{ text: string }> }>) =>
        wvRefList({ content: [blk("heading", "References"), ...E.map((t) => blk("paragraph", t)), ...after] }).entries.map((e) => e.text);

    it("the part's heading ends the list, never joins the last entry", () => {
        expect(read()).to.deep.equal(E);
        for (const h of ["Further reading", "Acknowledgements", "Notes", "Author contributions", "6. Notes", "7. Figures", "3. Theory", "Appendix 1.", "Table 1."]) {
            expect(read(blk("heading", h), blk("paragraph", "A short line.")), h).to.deep.equal(E);
        }
    });
    it("an entry's end typed a heading still joins it", () => {
        for (const h of ["143 , 77.", "(20), 200404 (pages 4), URL", "93 (16), 160401 (pages 4), URL", "12 Suppl. 1, 23."]) {
            expect(read(blk("heading", h)), h).to.deep.equal([...E.slice(0, 5), E[5] + " " + h]);
        }
        expect(read(blk("heading", "Letters")), "a journal's name cut in two").to.deep.equal([...E.slice(0, 5), E[5] + " Letters"]);
    });
});

describe("lib/ref-list -- an entry's end set with the next entry (xloop)", () => {
    it("joins a list that starts no entry to the entry before, then cuts the works (round 13)", () => {
        const d: Doc = { content: [P("The body."), H("References"),
            P("Abo-Shaeer, J. R., C. Raman, J. M. Vogels, and W. Ketterle, 2001, Science 292, 476."),
            P("Altman, E., and A. Vishwanath, 2005, Phys. Rev. Lett. 95, 110404."),
            P("Anderson, M. H., J. R. Ensher, M. R. Matthews, C. E. Wieman, and E. A. Cornell, 1995, Science"),
            LIST(LI("269 , 198. Anderson, P. W., 1958a, Phys. Rev."), LI("109 (5), 1492.")),
            P("Anderson, P. W., 1958b, Phys. Rev. 112 , 1900."),
            P("Andrews, M. R., C. G. Townsend, and W. Ketterle, 1997, Science 275 , 637."),
            P("Anglin, J. R., 2002, Phys. Rev. A"),
            P("65 (6), 063611. Arnold, P., and G. Moore, 2001, Phys. Rev. Lett. 87 , 120401.")] };
        const t = texts(d);
        expect(t.map((x) => x.split(",")[0])).to.deep.equal(["Abo-Shaeer", "Altman", "Anderson", "Anderson", "Anderson", "Andrews", "Anglin", "Arnold"]);
        expect(t[2]).to.match(/1995, Science 269 , 198\.$/);
        expect(t[3]).to.match(/^Anderson, P\. W\., 1958a, Phys\. Rev\. 109 \(5\), 1492\.$/);
        expect(t[6]).to.match(/65 \(6\), 063611\.$/);
    });

    it("still drops a list that starts no entry and holds no entry's end", () => {
        const d: Doc = { content: [P("The body."), H("References"),
            P("Abo-Shaeer, J. R., 2001, Science 292, 476."),
            P("Altman, E., 2005, Phys. Rev. Lett. 95, 110404."),
            P("Anderson, M. H., 1995, Science 269, 198."),
            P("Andrews, M. R., 1997, Science 275, 637."),
            P("Anglin, J. R., 2002, Phys. Rev. A 65, 063611."),
            LIST(LI("a bullet point of the appendix that follows"), LI("12 more words of no entry"))] };
        expect(texts(d).map((x) => x.split(",")[0])).to.deep.equal(["Abo-Shaeer", "Altman", "Anderson", "Andrews", "Anglin"]);
    });
});

// 2026-12-13 merge review of xloop: the lost-letter starts ("Ash roft, N. W.", "F asolino, A.") also took a title
// cut at a page or column and followed by a journal ("Arctic sea ice, J. Geophys. Res.", the year in its DOI) for
// an entry's start, and the piece Zotero linked to its head became an entry of its own.
describe("lib/ref-list -- a linked continuation that reads 'Title words, J. Journal' stays joined (xloop review)", () => {
    const A1 = "Acrivos, A., and T. S. Lo, 1978, Viscous flow, J. Fluid Mech. 86, 641-672.";
    const HEAD = "Smith, J., and K. Jones, 2001, Observations of";
    const A2 = "Batchelor, G. K., 1967, An Introduction to Fluid Dynamics, Cambridge University Press.";
    const A3 = "Thoranel, M.-J., and S. T. Thoroddsen, 2013, Contraction of an air disk, Phys. Rev. E 88, 061001.";
    const A4 = "Villermaux, E., 2007, Fragmentation, Annu. Rev. Fluid Mech. 39, 419-446.";
    const A5 = "Zhang, Q., 2005, Waves, Phys. Fluids 17, 1-10.";
    const conts = ["Arctic sea ice, J. Geophys. Res., 106, 1234, doi:10.1029/2001JC000123.",
        "A simple model, J. Atmos. Sci., 58, 12-34 (2001).", "Wave breaking , J. Phys. Oceanogr. 31, 2001."];
    it("in a list: the continuation joins its head", () => {
        for (const c of conts) {
            const d: Doc = { content: [H("References"), LIST(LI(A1), LI(A2), LI(HEAD, { nextPart: [1, 3] }), LI(c, { previousPart: [1, 2] }), LI(A3), LI(A4), LI(A5))] };
            expect(texts(d).map((x) => x.split(",")[0]), c).to.deep.equal(["Acrivos", "Batchelor", "Smith", "Thoranel", "Villermaux", "Zhang"]);
            expect(texts(d)[2], c).to.equal(HEAD + " " + c);
        }
    });
    it("as paragraphs: the continuation joins its head", () => {
        for (const c of conts) {
            const d: Doc = { content: [H("References"), P(A1), P(A2), P(HEAD, { nextPart: [1, 3] }), P(c, { previousPart: [1, 2] }), P(A3), P(A4), P(A5)] };
            expect(texts(d).map((x) => x.split(",")[0]), c).to.deep.equal(["Acrivos", "Batchelor", "Smith", "Thoranel", "Villermaux", "Zhang"]);
        }
    });
    it("the lost-letter starts are still starts", () => {
        const starts = ["Ash roft, N. W., and N. D. Mermin, 1976, Solid State Physics.", "F asolino, A., J. H. Los, and M. I. Katsnelson, 2007, Nat. Mater. 6, 858.",
            "Brey , L., and H. A. Fertig, 2006a, Phys. Rev. B 73, 235411.", "M Cann, E., 2006, Phys. Rev. Lett. 97, 146805.",
            "Fu hs, J.-N., and P . Lederer, 2007, Phys. Rev. Lett. 98 , 016803.", "W ang, X.-F., and T. Chakrab orty , 2007a, Phys. Rev. B 75 , 033408."];
        const d: Doc = { content: [H("References"), ...[A1, A2, ...starts, A3, A4, A5].map((t) => P(t))] };
        expect(texts(d).length).to.equal(11);
    });
});

describe("lib/ref-list -- a numbered list of an old scan under its heading (refkeys K3)", () => {
    // An old technical note's scan, as Zotero 11 reads it (made-up entries, the same OCR damage): most
    // years broken, two entries in a preformatted block between two lists.
    const scan = [
        "1. Abel, G. B., and Berg, P. S.: Theory of Hot-Wire Probes. Tech. Note 527, l94.",
        "2. Carr, Hugh L.: Some Recent Work on Transition. Tech. Note 1168, 19)47.",
        "3. Carr, Hugh L.: Advances in Boundary Layer Flow. Academic Press (New York), i9I8.",
        "4. Carr, Hugh L., and Dahl, H. K.: Intensity and Scale of Tunnel Turbulence. Rep. 581, 1937.",
        "5. Eade, G. K.: A Theory of Locally Isotropic Turbulence. Proc. Phil. Soc., vol. 43, Oct. 1 9 47', pp. 533-559.",
        "6. Eade, G. K., and Ford, A. A.: Decay of Isotropic Turbulence. Proc. Soc., ser. A, vol. 193, July 21, 19 )48 , pp. 539-558.",
    ];
    it("years the OCR broke count as a list's years under a references heading", () => {
        const d: Doc = { content: [H("REFERENCES"), LIST(...scan.map((t) => LI(t)))] };
        expect(labels(d)).to.deep.equal(["1.", "2.", "3.", "4.", "5.", "6."]);
    });
    it("without the heading they do not: the steps of a method stay no list", () => {
        const d: Doc = { content: [H("Methods"), LIST(...scan.map((t) => LI(t.replace(/1937/, "19)37"))))] };
        expect(wvRefList(d).how).to.equal("none");
    });
    it("a preformatted block between two lists goes on the run", () => {
        const pre: Blk = { type: "preformatted", anchor: { pageRects: box(1) }, content: [{ text: "7. Gale, L. S. G.: Spectrum of Isotropic Turbulence. Jour. Aero. Sci., vol. 15, December 1948, pp. 745-753." }] };
        const d: Doc = { content: [H("REFERENCES"), LIST(...scan.map((t) => LI(t))), pre, LIST(LI("8. Hale, V.: A Phenomenological Theory of Turbulence. Jour. Phys., vol. 9, 1945, pp. 235-243."))] };
        expect(labels(d)).to.deep.equal(["1.", "2.", "3.", "4.", "5.", "6.", "7.", "8."]);
    });
});

describe("lib/ref-list -- an old scan's bare-numbered list whose numbers the OCR misread (refkeys K3)", () => {
    // Made-up entries with the damage of a 1967 review's scan: "1" read "I", "18" read "1S", "20" read
    // "2U", a stray mark or a dash beside the number.
    const entry = (n: number) => " A . Name" + n + ", J. Phys. Chem., " + n + " (1960) " + (100 + n) + " .";
    const misread: Record<number, string> = { 10: "IO", 12: "'12", 13: "13-E.", 18: "1S", 20: "2U" };
    it("the first number lost: the one item with a year between the heading and 2 is entry 1", () => {
        const d: Doc = { content: [H("REFERENCES"), P("I I . Abel, Optics, Book I, London, 1704 ."), LIST(...[2, 3, 4, 5, 6].map((n) => LI(n + entry(n))))] };
        const t = texts(d);
        expect(t.length).to.equal(6);
        expect(t[0]).to.match(/Abel, Optics/);
    });
    it("numbers misread on the run go on it", () => {
        const items = Array.from({ length: 21 }, (_, i) => i + 1).map((n) => LI((misread[n] || String(n)) + entry(n)));
        const t = texts({ content: [H("REFERENCES"), LIST(...items)] });
        expect(t.length).to.equal(21);
        for (const n of [10, 12, 18, 20]) expect(t[n - 1]).to.contain("Name" + n + ",");
    });
    it("a continuation line starting with a word of letters that reads as the next number is no entry (review of the K3 rounds)", () => {
        // "Il" reads 11 (I and l read 1), the run's next number; no author follows it.
        // "IS" for 15 stays an entry: an initial follows it, misread too ("I3 ." for "B.").
        const items = [...Array.from({ length: 10 }, (_, i) => LI((i + 1) + entry(i + 1))), LI("Il Nuovo Cimento 12, 345 (1958)."),
            ...[11, 12, 13, 14].map((n) => LI(n + entry(n))), LI("IS I3 . V . Name15, J. Phys. Chem., 15 (1960) 115 ."), LI("16" + entry(16))];
        const t = texts({ content: [H("REFERENCES"), LIST(...items)] });
        expect(t.length).to.equal(16);
        expect(t[9]).to.contain("Name10,").and.to.contain("Nuovo Cimento");
        expect(t[10]).to.contain("Name11,");
        expect(t[14]).to.match(/^IS I3 \. V \. Name15,/);
    });
    it("a continuation line starting with \"US\" is no entry (review of 1.4.0, 2026-12-18)", () => {
        // "US" would read 05 or 08, the run's next number after 4: no number is printed with a zero first.
        const items = [...[1, 2, 3, 4].map((n) => LI(n + entry(n))), LI("US Patent, 1950."), ...[5, 6, 7].map((n) => LI(n + entry(n)))];
        const t = texts({ content: [H("REFERENCES"), LIST(...items)] });
        expect(t.length).to.equal(7);
        expect(t[3]).to.contain("Name4,").and.to.contain("US Patent");
    });
});

describe("lib/ref-list -- footnotes whose marks an old scan's OCR read as a symbol (refkeys K3)", () => {
    // Made-up notes with the damage of a 1901 dissertation's scan: superscript "1)" read "!)" or "')",
    // "2)" read ">)", "4)" read "#)".
    const F = (page: number, y: number, t: string): Blk => ({ type: "paragraph", anchor: { pageRects: box(page, 60, y, 400, y + 10) }, content: [{ text: t }] });
    const d: Doc = { content: [
        F(3, 600, "The body of the page, where the work of Abel is cited."), F(3, 80, "!) Annalen 276, 202 |1893|.."), F(3, 68, ">) Annalen 291, 65 |1896]."), F(3, 56, "3) Zeitschrift für physik. Chemie 7, 284 [1890]."), F(3, 44, "#) Ber. 33, 1245 |1900|."),
        F(4, 600, "The body of the next page goes on."), F(4, 80, "'!) Ber. 33, 3778 |1900]."),
        F(5, 600, "More of the body."), F(5, 80, "') Annalen 247, 190 [1888]."),
    ] };
    it("each note is read", () => {
        expect(texts(d).map((t) => t.replace(/^\S+\s/, "").slice(0, 12))).to.deep.equal(["Annalen 276,", "Annalen 291,", "Zeitschrift ", "Ber. 33, 124", "Ber. 33, 377", "Annalen 247,"]);
    });
    it("a symbol before a bracket in the body is no mark", () => {
        const body: Doc = { content: [F(3, 600, "The body."), F(3, 80, "!) A remark in the body, with no work cited."), F(4, 600, "More."), F(4, 80, "#) Another remark, nothing cited here either.")] };
        expect(wvRefList(body).how).to.equal("none");
    });
});

describe("lib/ref-list -- footnotes beside the ones Zotero flagged (refkeys K3)", () => {
    // Made-up notes of an old report: Zotero flagged the notes of its later pages only; the earlier ones
    // carry marks the OCR read as "'", "*", "^", '"'.
    const F = (page: number, y: number, t: string, ref = false): Blk => ({ type: "paragraph", reference: ref || undefined, anchor: { pageRects: box(page, 60, y, 400, y + 10) }, content: [{ text: t }] });
    const body = (page: number) => F(page, 600, "The body of page " + page + ", where a work is cited.");
    const early = [[1, "'Abel, Wied. Ann., 65, p. 746; 1898"], [2, "* Bart, J. Franklin Inst., p. 549; 1912."], [3, "^ Carr, Ann. der Phys., (4), 31, p. 304; 1910."], [4, "\" Dorn, Ann. der Phys., (4), 38, p. 30; 1912."]];
    const later = [5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16].map((p) => F(p, 80, (p + 10) + " Name" + p + ", Phys. Rev., " + p + ", p. 1" + p + "; 19" + (p + 10) + ".", true));
    const doc = (): Doc => ({ content: [...early.flatMap(([p, t]) => [body(p as number), F(p as number, 80, t as string)]), ...later.flatMap((b, i) => [body(i + 5), b])] });
    it("the unflagged notes of the earlier pages are read too", () => {
        const t = texts(doc());
        expect(t.length).to.equal(16);
        expect(t.slice(0, 4).map((x) => x.replace(/^\W+/, "").slice(0, 4))).to.deep.equal(["Abel", "Bart", "Carr", "Dorn"]);
    });
    it("a flagged list, many entries on a page, gets no notes added", () => {
        const list = [5, 5, 5, 5, 5, 6, 6, 6, 6, 6, 6, 6].map((p, i) => F(p, 700 - 20 * i, (i + 1) + ". Name" + i + ", Phys. Rev., " + i + ", p. 1" + i + "; 19" + (i + 10) + ".", true));
        const d: Doc = { content: [...early.flatMap(([p, t]) => [body(p as number), F(p as number, 80, t as string)]), ...list] };
        expect(texts(d).length).to.equal(12);
    });
});

describe("lib/ref-list -- a note by a weak mark only adds (refkeys K3)", () => {
    // Made-up notes: a page of four numbered notes and one whose mark the OCR read as a quote.
    const F = (page: number, y: number, t: string): Blk => ({ type: "paragraph", anchor: { pageRects: box(page, 60, y, 400, y + 10) }, content: [{ text: t }] });
    const d: Doc = { content: [
        F(3, 600, "The body of the page, where the works are cited."),
        F(3, 92, "1 Abel, Phys. Rev., 7, p. 243; 1911."), F(3, 80, "2 Bart, Phys. Rev., 9, p. 283; 1913."), F(3, 68, "\" Carr, Phys. Rev., 9, p. 97; 1912."),
        F(3, 56, "4 Dorn, Phys. Rev., 12, p. 503; 1916."), F(3, 44, "5 Ebel, Phys. Rev., 12, p. 553; 1916."),
        F(4, 600, "The body goes on."), F(4, 80, "6 Fink, Phys. Rev., 13, p. 12; 1917."),
    ] };
    it("it never pushes the page's numbered notes over the cap", () => {
        expect(texts(d).map((t) => t.slice(0, 6))).to.deep.equal(["1 Abel", "2 Bart", "4 Dorn", "5 Ebel", "6 Fink"]);
    });
    it("it is read where its page has room", () => {
        const two: Doc = { content: [d.content[0], d.content[1], d.content[3], d.content[5], ...d.content.slice(6)] };
        expect(texts(two).map((t) => t.replace(/^\W+/, "").slice(0, 4))).to.deep.equal(["1 Ab", "Carr", "5 Eb", "6 Fi"]);
    });
    it("weak marks alone make no list (review of 1.4.0, 2026-12-18)", () => {
        const quotes: Doc = { content: [3, 4, 5].flatMap((p) => [F(p, 600, "The body of page " + p + "."), F(p, 80, "\" Title of a quoted line " + p + ", 12, p. 34; 1912.")]) };
        expect(wvRefList(quotes).how).to.equal("none");
    });
});

describe("lib/ref-list -- a book's bibliography under its running head (refkeys K3)", () => {
    // Made-up book: the bibliography starts under a heading of its own; its title is printed only in the page's
    // running foot ("Bibliography", page furniture) and running heads ("194 Bibliography", typed as headings).
    const B = (page: number, name: string, year: number): Blk => LI(name + ", Anna. A Made-up Novel " + year + ". New York: Some Press, " + year + ".", { reference: true, anchor: { pageRects: box(page) } });
    const body = (page: number, t: string): Blk => P(t, { anchor: { pageRects: box(page) } });
    const runHead = (page: number, t: string): Blk => ({ type: "heading", anchor: { pageRects: box(page, 50, 700, 400, 710) }, content: [{ text: t }] });
    const book = (): Doc => ({ content: [
        body(3, "The last chapter ends here, with its last words on the page."),
        H("Primary Sources"), LIST(B(5, "Abel", 2001), B(5, "Bart", 2002), B(5, "Carr", 2003)),
        P("Bibliography", { flowClass: "excluded", anchor: { pageRects: box(5, 50, 20, 400, 30) } }),
        runHead(6, "194 Bibliography"), LIST(B(6, "Dorn", 2004), B(6, "Ebel", 2005), B(6, "Fink", 2006)),
        runHead(7, "Bibliography 195"), LIST(B(7, "Gall", 2007), B(7, "Hahn", 2008)),
        runHead(8, "196 Bibliography"), LIST(B(8, "Igel", 2009)),
    ] });
    it("the entries above the running foot of its first page are read", () => {
        expect(texts(book()).map((t) => t.slice(0, 4))).to.deep.equal(["Abel", "Bart", "Carr", "Dorn", "Ebel", "Fink", "Gall", "Hahn", "Igel"]);
    });
    it("a numbered section's references heading, printed once, still starts the list", () => {
        const d: Doc = { content: [
            H("6 Acknowledgments"), P("We thank A. Abel for the made-up data of 2001.", { reference: true }),
            H("7 References"), LIST(LI(aps(1), { reference: true }), LI(aps(2), { reference: true }), LI(aps(3), { reference: true }), LI(aps(4), { reference: true })),
        ] };
        expect(texts(d).map((t) => t.slice(0, 4))).to.deep.equal(["[1] ", "[2] ", "[3] ", "[4] "]);
    });
});

describe("lib/ref-list -- a stamp's date at the foot of every page (refkeys K3)", () => {
    // Made-up scan: the date and time a copy was made, printed at the foot of every page, reads as a note "12" with a
    // year; the same text on three pages or more is page furniture.
    const F = (page: number, y: number, t: string): Blk => ({ type: "paragraph", anchor: { pageRects: box(page, 60, y, 400, y + 10) }, content: [{ text: t }] });
    const page = (p: number, note?: string): Blk[] => [F(p, 600, "The body of page " + p + ", where a work is cited."), ...(note ? [F(p, 60, note)] : []), F(p, 20, "12 March 2031 10:11:12")];
    it("is no note", () => {
        expect(wvRefList({ content: [0, 1, 2, 3].flatMap((p) => page(p)) }).how).to.equal("none");
    });
    it("the notes above it are read", () => {
        const d: Doc = { content: [...page(0, "1 Abel, Phys. Rev. 7, 243 (1911)."), ...page(1, "2 Bart, Phys. Rev. 9, 283 (1913)."), ...page(2, "3 Carr, Phys. Rev. 9, 97 (1912)."), ...page(3)] };
        expect(texts(d).map((t) => t.slice(0, 6))).to.deep.equal(["1 Abel", "2 Bart", "3 Carr"]);
    });
    it("a work cited by the same note on three pages is read once (review of 1.4.0, 2026-12-18)", () => {
        const same = (p: number) => F(p, 72, "* See Dorn, A Theory of Made-up Things (1971).");
        const d: Doc = { content: [...page(0, "1 Abel, Phys. Rev. 7, 243 (1911)."), same(0), ...page(1, "2 Bart, Phys. Rev. 9, 283 (1913)."), same(1), ...page(2, "3 Carr, Phys. Rev. 9, 97 (1912)."), same(2), ...page(3)] };
        expect(texts(d).filter((t) => /Dorn/.test(t)).length).to.equal(1);
        expect(texts(d).length).to.equal(4);
    });
    it("a dated line with a weekday, on every page, is still no note", () => {
        const dated = (p: number) => F(p, 72, "* Monday, March 12, 2031");
        const d: Doc = { content: [0, 1, 2, 3].flatMap((p) => [...page(p, (p + 1) + " Abel, Phys. Rev. 7, 24" + p + " (1911)."), dated(p)]) };
        expect(texts(d).filter((t) => /Monday/.test(t)).length).to.equal(0);
    });
});

describe("lib/ref-list -- endnotes of a document with a bibliography (endnotes140, 2026-12-19)", () => {
    // MJT 2026-12-14: "Yes, read endnotes too". A book's chapters end with notes that cite works, each counting
    // from 1; its bibliography lists most of them again. Made-up works.
    const bib = [
        "Alder, Mary. Rivers and Roads: Trade in the Old North. Oxford: Hill Press, 1998.",
        "Birch, Tom, and Ann Cole. The Long Winter. London: Reed, 1987.",
        "Dunn, Jane. “Water for All.” Policy Review 4 (2016): 1–9.",
        "Elm, Peter. Towns. Leeds: Quay, 2003.",
    ];
    const BIB = () => [H("Bibliography"), LIST(...bib.map((x) => LI(x, { reference: true })))];
    const body = (t: string) => P("The chapter's own text, with no reference in it, " + t);
    const book = (...chapters: Blk[][]): Doc => ({ content: [...chapters.flat(), ...BIB()] });
    const ONE = () => [H("One"), body("first chapter."), H("Notes"), LIST(
        LI("1 Mary Alder, Rivers and Roads: Trade in the Old North (Oxford: Hill Press, 1998), 3–5. See also Eve Fox, Glass Houses (London: Reed, 1999), 12."),
        LI("2 Names changed to protect the people who took part."),
        LI("3 Fox, Glass Houses, 14; Alder, Rivers and Roads, 9."))];
    const TWO = () => [H("Two"), body("second chapter."), H("Notes"), LIST(
        LI("1 Tom Birch and Ann Cole, The Long Winter (London: Reed, 1987), 7."),
        LI("2 As Dunn (2016) says of wells."))];
    const read = (d: Doc) => wvRefList(d).entries;

    it("the bibliography comes first and unchanged; a work only a note has is an entry after it", () => {
        const es = read(book(ONE(), TWO()));
        expect(es.map((e) => e.text)).to.deep.equal([...bib, "Eve Fox, Glass Houses (London: Reed, 1999), 12."]);
        expect(es.map((e) => !!e.endnote)).to.deep.equal([false, false, false, false, true]);
    });
    it("a note that cites a work listed or cited before goes to that entry, its number with it", () => {
        const es = read(book(ONE(), TWO()));
        const notes = es.map((e) => (e.notes || []).map((n) => n.label + " " + n.text));
        expect(notes).to.deep.equal([
            ["1 Mary Alder, Rivers and Roads: Trade in the Old North (Oxford: Hill Press, 1998), 3–5.", "3 Alder, Rivers and Roads, 9."],
            ["1 Tom Birch and Ann Cole, The Long Winter (London: Reed, 1987), 7."],
            ["2 As Dunn (2016) says of wells."],
            [],
            ["1 Eve Fox, Glass Houses (London: Reed, 1999), 12.", "3 Fox, Glass Houses, 14"]]);
    });
    it("a note over a page break is one note; the text after the last one is not", () => {
        const es = read(book([H("One"), body("x"), H("Notes"),
            LIST(LI("1 Elm, Towns, 4."), LI("2 See Eve Fox, Glass Houses: A")), P("46 One", { flowClass: "excluded" }),
            LIST(LI("History of Light (London: Reed, 1999), 12."), LI("3 Elm, Towns, 5.")),
            P("Gail Holm, Not a Note (London: Reed, 2001), is named in the text that follows.")]));
        expect(es.filter((e) => e.endnote).map((e) => e.text)).to.deep.equal(["Eve Fox, Glass Houses: A History of Light (London: Reed, 1999), 12."]);
        expect((es[3].notes || []).map((n) => n.label)).to.deep.equal(["1", "3"]);
    });
    it("a book's notes at its end, a heading per chapter", () => {
        const es = read(book([H("One"), body("x"), H("Two"), body("y"), H("Notes"),
            H("Chapter One"), LIST(LI("1 Elm, Towns, 4."), LI("2 Eve Fox, Glass Houses (London: Reed, 1999), 12.")),
            H("Chapter Two"), LIST(LI("1 Gail Holm, Sand (London: Reed, 2001), 2."), LI("2 Elm, Towns, 5."))]));
        expect(es.filter((e) => e.endnote).map((e) => e.text)).to.deep.equal(["Eve Fox, Glass Houses (London: Reed, 1999), 12.", "Gail Holm, Sand (London: Reed, 2001), 2."]);
    });
    it("a work the note names by its title only, and its short form after it, go to the bibliography's entry", () => {
        const kask = "Kask, Abel. Light. Translated by Bert Nash. Leeds: Quay, 1993.";
        const es = read({ content: [H("One"), body("x"), H("Notes"), LIST(LI("1 Light, trans. Bert Nash (Leeds: Quay, 1993), 4."), LI("2 Light, trans. Nash, 9.")),
            H("Bibliography"), LIST(...[...bib, kask].map((x) => LI(x, { reference: true })))] });
        expect(es.map((e) => e.text)).to.deep.equal([...bib, kask]);
        expect((es[4].notes || []).map((n) => n.label)).to.deep.equal(["1", "2"]);
    });
    it("a document changed between two readings is read anew", () => {
        const d = book(ONE());
        const first = read(d).length;
        (d.content as Blk[]).splice(-1, 1, LIST(...bib.slice(0, 3).map((x) => LI(x, { reference: true }))));
        expect(read(d).length).to.equal(first - 1);
        const li = ((d.content as Blk[])[(d.content as Blk[]).length - 1].content as Blk[])[0];
        (li.content as Array<{ text: string }>)[0].text = "Alder, Mary. Other Roads. Oxford: Hill Press, 1998.";
        expect(read(d)[0].text).to.equal("Alder, Mary. Other Roads. Oxford: Hill Press, 1998.");
    });
    it("no bibliography, or no notes heading, or a numbered list of the text: nothing is added", () => {
        const noBib: Doc = { content: ONE() };
        expect(read(noBib).some((e) => e.endnote || e.notes)).to.equal(false);
        const steps = [H("Method"), LIST(LI("1 Eve Fox, Glass Houses (London: Reed, 1999), 12."), LI("2 Gail Holm, Sand (London: Reed, 2001), 2."))];
        expect(read(book(steps)).map((e) => e.text)).to.deep.equal(bib);
        expect(read(book([H("Notes"), P("The authors declare no interest (London: Reed, 1999).")])).map((e) => e.text)).to.deep.equal(bib);
    });
});
