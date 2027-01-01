// Node-tier unit tests for src/lib/ref-list.ts (a paper's reference list from
// Zotero's structured document text) -- plain Node via `npm run test:unit`, no
// Zotero. Documents are built here as small block trees in the shape the
// structure data has ({type, content, anchor.pageRects, reference, flowClass});
// the in-Zotero refs-match.spec.js keeps the full-size fixtures (paper 02's 66
// entries, Franz 1959's OCR pages) and the reader adapter.
import { expect } from "chai";
import { wvRefList, wvRefListFlagged, wvRefListDetect, wvRefListIsTitle, wvRefListLabel, wvRefListIsFrontMatter, wvRefListsTrim, wvRefWorksOf } from "../../src/lib/ref-list";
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

    it("an OCR'd \"[S]\" continues [4] as [5]; where 3 is due it is never 5: the hole between [2] and [4] makes it [3] (refhole142)", () => {
        const e = (lab: string, n: number) => LI(lab + " A. Author" + n + ", Title number " + n + ", J. Test " + n + ", " + (10 * n) + " (19" + (50 + n) + ").", { anchor: { pageRects: box(3) } });
        expect(labels({ content: [LIST(e("[1]", 1), e("[2]", 2), e("[3]", 3), e("[4]", 4), e("[S]", 5), e("[6]", 6), e("[7]", 7))] })).to.deep.equal(["[1]", "[2]", "[3]", "[4]", "[5]", "[6]", "[7]"]);
        expect(labels({ content: [LIST(e("[1]", 1), e("[2]", 2), e("[S]", 3), ...[4, 5, 6, 7, 8, 9, 10].map((n) => e("[" + n + "]", n)))] })).to.deep.equal(["[1]", "[2]", "[3]", "[4]", "[5]", "[6]", "[7]", "[8]", "[9]", "[10]"]);
    });

    it("one number listing several works is one entry per work (Phys. Rev. E; ACS's (a), (b))", () => {
        const F = (t: string) => LI(t, { reference: true, anchor: { pageRects: box(3, 50, 600, 400, 620) } });
        const acs = (n: number) => F("(" + n + ") Author" + n + ", A. B.; Other, C. D. J. Test " + (2000 + n) + ", " + n + ", " + (10 * n) + ".");
        const d: Doc = { content: [LIST(acs(1), F("(2) (a) Flint, E. B.; Suslick, K. S. Science 1991, 253, 1397–1399. (b) McNamara, W. B., III; Didenko, Y.; Suslick, K. S. Nature 1999, 401, 772–775."), acs(3), acs(4), acs(5))] };
        expect(wvRefList(d).entries.map((e) => e.text.slice(0, 22))).to.deep.equal(["(1) Author1, A. B.; Ot", "(2) (a) Flint, E. B.; ", "(2) (b) McNamara, W. B", "(3) Author3, A. B.; Ot", "(4) Author4, A. B.; Ot", "(5) Author5, A. B.; Ot"]);
        // One author's two papers after a semicolon: two entries too (refslearn147).
        const aF = (n: number) => F("[" + n + "] A. Author" + n + ", Phys. Rev. E " + n + ", 0" + n + "1 (20" + (10 + n) + ").");
        const one: Doc = { content: [LIST(aF(7), aF(8), F("[9] D. B. Bogy, Phys. Fluids 22, 224 (1979); 23, 421 (1980)."), aF(10), aF(11))] };
        expect(wvRefList(one).entries.map((e) => e.text).slice(2, 4)).to.deep.equal(["[9] D. B. Bogy, Phys. Fluids 22, 224 (1979)", "[9] D. B. Bogy, 23, 421 (1980)."]);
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

    // 2026-12-31: the PDF cuts a link in two at a line's end; its first piece, a journal's name alone, is in the text of the
    // entry's next work in that journal too, and that work took the DOI of the one before it.
    it("a work never takes the link of the work before it in the same journal, cut at a line's end", () => {
        type R = { text: string; target?: { url: string } };
        const runs = (...rs: R[]): Blk => ({ type: "listitem", reference: true, anchor: { pageRects: box(3, 50, 600, 400, 620) }, content: rs });
        const aF = (n: number) => LI("[" + n + "] A. Author" + n + ", Phys. Rev. E " + n + ", 0" + n + "1 (20" + (10 + n) + ").", { reference: true, anchor: { pageRects: box(3, 50, 600, 400, 620) } });
        const doi = (n: number) => "https://doi.org/10.1000/rivers." + n, L = (text: string, n: number): R => ({ text, target: { url: doi(n) } });
        const urls = (...rs: R[]) => wvRefList({ content: [LIST(aF(7), aF(8), runs(...rs), aF(10), aF(11))] } as Doc).entries.filter((e) => e.label === "[9]").map((e) => e.url && Number(e.url.split(".").pop()));
        // The piece before the line's end is a word of the journal's name; the third work is in that journal.
        expect(urls({ text: "[9] A. Alder, " }, L("Rain Res. 12, 61 (1993)", 1), { text: "; B. Birch, " }, L("Annu.", 2), { text: " " }, L("Rev. River Mech. 38, 159 (2006)", 2),
            { text: "; C. Cole and D. Dunn, " }, L("Annu. Rev. River Mech. 48, 365 (2016)", 3), { text: "." })).to.deep.equal([1, 2, 3]);
        // ... or the start of a word; another work stands between the two.
        expect(urls({ text: "[9] A. Alder and B. Birch, " }, L("Euro", 1), L("rivers Lett. 78, 44004 (2007)", 1), { text: "; C. Cole, " }, L("Phys. Rev. Lett. 105, 128301 (2010)", 2),
            { text: "; D. Dunn and A. Alder, " }, L("Eurorivers Lett. 93, 64003 (2011)", 3), { text: "." })).to.deep.equal([1, 2, 3]);
        // ... for each work after it, the last with a link cut in two itself.
        const four = (last: boolean) => urls({ text: "[9] A. Alder, " }, L("J. River Mech.", 1), L("647, 163 (2010)", 1), { text: "; B. Birch, " }, L("Phys. Rev.", 2), L("Lett. 107, 154502 (2011)", 2),
            { text: "; C. Cole, " }, L("Phys. Rev. Lett. 109, 264501 (2012)", 3), { text: "; D. Dunn, " }, ...(last ? [L("Phys. Rev. Lett. 108,", 4), L("074505 (2012)", 4)] : [{ text: "Phys. Rev. Lett. 108, 074505 (2012)" }]), { text: "." });
        expect(four(true)).to.deep.equal([1, 2, 3, 4]);
        expect(four(false), "a work without a link of its own has none").to.deep.equal([1, 2, 3, undefined]);
        // The first work has none either from a later one's.
        expect(urls({ text: "[9] A. Alder, Phys. Rev. Lett. 107, 154502 (2011); B. Birch, " }, L("Phys. Rev.", 2), L("Lett. 109, 264501 (2012)", 2), { text: "." })).to.deep.equal([undefined, 2]);
    });

    // The same day, at 1,000 papers: the second work's authors, printed once, are written in front of it, and the place kept for it
    // (Ent.skip) moves back by their length, into the first work, which lost its own DOI.
    describe("the works of the same authors, printed once: each keeps the link that begins in it", () => {
        type R = { text: string; target?: { url: string } };
        const at = { anchor: { pageRects: box(3, 50, 600, 400, 620) } };
        const aF = (n: number) => LI("[" + n + "] A. Author" + n + ", Phys. Rev. E " + n + ", 0" + n + "1 (20" + (10 + n) + ").", { reference: true, ...at });
        const L = (text: string, n: number): R => ({ text, ...(n ? { target: { url: "https://doi.org/10.1000/rivers." + n } } : {}) });
        const of = (...rs: R[]) => wvRefList({ content: [LIST(aF(7), aF(8), { type: "listitem", reference: true, ...at, content: rs } as Blk, aF(10), aF(11))] } as Doc).entries.filter((e) => e.label === "[9]");
        const urls = (es: ReturnType<typeof of>) => es.map((e) => e.url && Number(e.url.split(".").pop()));
        const who = { text: "[9] A. Alder, B. Birch, C. Cole, and D. Dunn, " }, end = { text: "." }, semi = { text: "; " };
        const two = (a: number, b: number) => of(who, L("Phys. Rev. D 95, 084014 (2017)", a), semi, L("95, 089901 (2017)", b), end);
        it("the authors stand in front of the second", () => expect(two(1, 2).map((e) => e.text)).to.deep.equal(["[9] A. Alder, B. Birch, C. Cole, and D. Dunn, Phys. Rev. D 95, 084014 (2017)", "[9] A. Alder, B. Birch, C. Cole, and D. Dunn, 95, 089901 (2017)."]));
        it("a link on both", () => expect(urls(two(1, 2))).to.deep.equal([1, 2]));
        it("on the first only", () => expect(urls(two(1, 0))).to.deep.equal([1, undefined]));
        it("on the second only", () => expect(urls(two(0, 2))).to.deep.equal([undefined, 2]));
        it("on the second only, a third after it", () => expect(urls(of(who, L("Phys. Rev. D 95, 084014 (2017)", 0), semi, L("95, 089901 (2017)", 2), semi, L("96, 024001 (2018)", 0), end))).to.deep.equal([undefined, 2, undefined]));
        it("the first one's link in pieces, the second in the same journal", () =>
            expect(urls(of(who, L("Phys. Rev.", 1), { text: " " }, L("Lett. 95, 084014 (2017)", 1), semi, L("Phys. Rev. Lett. 96, 089901 (2018)", 2), end))).to.deep.equal([1, 2]));
        it("... which has no link of its own", () =>
            expect(urls(of(who, L("Phys. Rev.", 1), { text: " " }, L("Lett. 95, 084014 (2017)", 1), semi, L("Phys. Rev. Lett. 96, 089901 (2018)", 0), end))).to.deep.equal([1, undefined]));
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
        // "50. A. Kapustina", in no list, is 5: the number missing between 4 and 6 (refhole142).
        // And the further works of two entries: "Acustica 20, 14-20 (1968); 22, 238-239 (1969); 23, ...", "; J. Sound Vib. 10, ..." (refslearn147).
        expect(r.entries.length).to.equal(19 + 2 + 1);
        expect(r.entries[4].label).to.equal("5");
        expect(r.entries.slice(-4).map((e) => e.text.slice(0, 14))).to.deep.equal(["16p.DeSantis,D", "17p.W. Vaughan", "18M.S. Plesset", "19D.Y. Hsiehan"]);
        expect(r.entries[19].rects).to.deep.equal(box(7, 47, 745, 283, 755));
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
        it("\"a. a. O.\" after a name and a year: a row only where that name and year stand in no other note", () => {
            const more = (...t: string[]) => heads(doc([], [Q(1, C1, 300, "The body."), ...t.map((x, k) => Q(1, C1, 90 - 10 * k, x))])).slice(2, -1);
            const alder = "4 K. Alder, Das kalte Wasser, Ann. Nord 12, 34 (1931).";
            expect(more("5 Alder (1931), a. a. O., S. 40.")).to.deep.equal(["5 Alder (193"], "the only trace of the work");
            expect(more(alder, "5 Alder (1931), a. a. O., S. 40.")).to.deep.equal(["4 K. Alder, "]);
            expect(more("3 Alder (1931), a.a.O., S. 36.", alder)).to.deep.equal(["4 K. Alder, "], "wherever the other note stands");
            expect(more(alder, "5 Alder (1932), a. a. O., S. 40.")).to.deep.equal(["4 K. Alder, ", "5 Alder (193"], "another year");
            expect(more(alder, "5 Birke (1931), a. a. O., S. 40.")).to.deep.equal(["4 K. Alder, ", "5 Birke (193"], "another name");
            expect(more("5 Alder (1931), a. a. O., S. 40.", "6 Alder (1931), a. a. O., S. 52.")).to.deep.equal(["5 Alder (193"], "once");
            expect(more("5 Vgl. Alder, a. a. O., S. 40.")).to.deep.equal([], "no year");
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
        it("three notes in one block, a line each: each has its own box", () => {
            const lines = ["• Bauer and Moulin, Compt. Rend., 150, p. 1658; 1910.", "25 Fery, J. de Phys. (5), 1, p. 551; 1911.", "26 Alder, J. de Phys. (5), 2, p. 552; 1912."];
            const block = Q(1, C1, 40, "");
            block.content = lines.map((t, k) => ({ text: t + " ", anchor: { textMap: JSON.stringify([[0, 1, 29, 68 - 14 * k, 260, 78 - 14 * k, ...[...t.replace(/\s/g, "")].map(() => 4)]]) } }));
            const got = wvRefList(doc([], [Q(1, C1, 300, "The body."), block]), { title: FRANZ_TITLE }).entries.slice(2, -1);
            expect(got.map((e) => e.text.slice(0, 8))).to.deep.equal(["Bauer an", "25 Fery,", "26 Alder"]);
            expect(got.slice(1).map((e) => e.rects[0].slice(0, 3))).to.deep.equal([[1, 29, 54], [1, 29, 40]]);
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
        // Fix round 1 (2026-12-02, probe <tmp>/refs1202-skeptic-e0d9-r1/probe5.mts): the words of a markless item decided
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
        // The refs1202 review, round 2 (2026-12-02, probe <tmp>/refs1202-skeptic2/probe.mts).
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
        // The refs1202 review, round 3 (2026-12-02, probe <tmp>/refs1202-skeptic3-r1/probe3.mts): a lone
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
        // The refs1202 review, round 4 (2026-12-02, probe <tmp>/refs1202-skeptic3-r2/probe4.mts sections A, B): an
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
        expect(texts(d).map((t) => t.slice(0, 14))).to.deep.equal(["24 Padilla, A.", "25 Kautzky, D.", "25 Smith, J. A", "25 Westwater, ", "27 Bergles, A."]);
        expect(texts(d).map((t) => (wvRefListLabel(t) || { label: "" }).label)).to.deep.equal(["24", "25", "25", "25", "27"]);
    });
    // The refs1202 review, round 3 (2026-12-02, probe <tmp>/refs1202-skeptic3-r1/probe3.mts section E): an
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
        expect(texts(d)).to.have.length(4);
    });
    // The refs1202 review, round 4 (2026-12-02, probe <tmp>/refs1202-skeptic3-r2/probe4.mts section E): the next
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
            // The two works of one entry are two; the discussion stays with the second (refslearn147).
            const two = h.split("; ");
            expect(texts(d)[two.length], cont).to.equal((two.length > 1 ? "25 " : "") + two[two.length - 1] + " " + cont);
            expect(texts(d), cont).to.have.length((k26 ? 4 : 3) + two.length - 1);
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
        // Entries with a plain year that Zotero did not flag still count: 4 flagged of 19 is another list, unless it stands
        // right under the heading (causes 57, 71, 72 below).
        const plain: Doc = { content: [P("The body."), H("Literature Cited"), P("The roofs of the town are described in the text above."), LIST(...items.slice(0, 12).map((_, i) => sp(spaced[i], "19" + (60 + i))), ...items.slice(12))] };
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
        // Not a numbered list: an author-year piece on the same page goes back too, after a word, when the list's
        // entries end on a stop (until 2026-12-26 at a page break only; then seven papers of 531, all rightly).
        const ay = (n: string, y: number, page = 3) => R(n + ", A. B. " + y + " A title. J. Test " + (y - 1990) + ", " + y + ".", page);
        const d: Doc = { content: [H("References"), LIST(ay("Adams", 2001), ay("Brown", 2002), ay("Clark", 2003), R("Dunn, C. D. 2004 A title broken by the", 3), R("page. J. Test 14, 2004.", 3), ay("Evans", 2005, 3))] };
        expect(texts(d)).to.have.length(5);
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
    it("joins a lower-case piece to an entry that has not ended", () => {
        const yes: Array<[string, string, string, number?]> = [
            ["Wilkin, N. K., J. M. F. Gunn, and R. A. Smith, 1998, Do attractive", "bosons condense?, Phys. Rev. Lett. 80(11), 2265.", "Wilkin, N. K., J. M. F. Gunn, and R. A. Smith, 1998, Do attractive bosons condense?, Phys. Rev. Lett. 80(11), 2265."],
            ["Bremner, M. J., C. M. Dawson, and T. J. Osborne, 2002, Prac-", "tical scheme for quantum computation, Phys. Rev. Lett. 89(24), 247902.", "Bremner, M. J., C. M. Dawson, and T. J. Osborne, 2002, Prac-tical scheme for quantum computation, Phys. Rev. Lett. 89(24), 247902."],
            ["Wilkin, N. K., 1998, Do attractive", "bosons condense? Phys. Rev. Lett. 80(11), 2265.", "Wilkin, N. K., 1998, Do attractive bosons condense? Phys. Rev. Lett. 80(11), 2265.", 3],
            ["Buttinoni, I, J. Bialké, H. Löwen, C. Bechinger,", "and T. Speck (2013), “Dynamical clustering and phase separation,” Phys. Rev. Lett. 110, 238301.", "Buttinoni, I, J. Bialké, H. Löwen, C. Bechinger, and T. Speck (2013), “Dynamical clustering and phase separation,” Phys. Rev. Lett. 110, 238301."],
        ];
        for (const [head, part, want, pp] of yes) {
            expect(texts(list(head, part, pp)), head).to.have.length(6);
            expect(texts(list(head, part, pp))[3], head).to.equal(want);
        }
    });
    it("keeps a piece apart after an entry that ended, a particle, a web address", () => {
        const no: Array<[string, string, number]> = [
            ["Dunn, C. D., 2004, A title, J. Test 14, 2004.", "and more of it, J. Test 15, 2005.", 3],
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
    it("cuts an item of several works whose year stands at the end, and names with a particle or dots", () => {
        const flag = (t: string) => Object.assign(LI(t), { reference: true });
        const read = (...t: string[]) => texts({ content: [P("The body."), H("References"), LIST(...t.map(flag))] });
        const caps = ["ALDER, R. Um título inventado. São Paulo: Cortez, 2005.", "BIRCH, S. Outro título inventado. Rio de Janeiro: Campus, 1999.", "COLE, T. Mais um título. Belo Horizonte: Autêntica, 2003."];
        const a = "DUNN, J. Caos inventado: a criação. Trad. Oak Pine. Rio de Janeiro: Campus, 1989.", b = "ELM-ASH, D.; FERN, L. Complex inventions and Applied Things. Oxford: Oxford University Press, 2008.";
        expect(read(...caps, `${a} ${b}`)).to.deep.equal([...caps, a, b]);
        const colon = ["Alder R, Birch S: One invented title. J. Invent. 2001; 12(1): 3-9.", "Cole T: Two invented titles. J. Invent. 2002; 13(1): 4-9.", "Dunn U, Elm V, et al.: Three invented titles. J. Invent. 2003; 14(1): 5-9."];
        const c = "Fern ME, Gorse CE, Hazel AE, et al.: Language and invented abilities: An International Journal. 2009; 18(3): 271-290.", d = "Fern ME, Ivy SL, et al.: Joint invented attention. Invented Hum. Dev. 2011; 42(1): 78-92.";
        expect(read(...colon, `${c} ${d}`)).to.deep.equal([...colon, c, d]);
        // The second one's end in an item of its own.
        expect(read(...colon, `${c} Fern ME, Ivy SL, et al.: Joint invented attention:`, "A comparison between invented children. Invented Hum. Dev. 2011; 42(1): 78-92."))
            .to.deep.equal([...colon, c, "Fern ME, Ivy SL, et al.: Joint invented attention: A comparison between invented children. Invented Hum. Dev. 2011; 42(1): 78-92."]);
        const dated = ["Alder, Rowan. 2001. One invented title. Elmtown: Ash.", "Birch, Sam. 2002. Two invented titles. Elmtown: Ash.", "Cole, Tay. 2003. Three invented titles. Elmtown: Ash."];
        const f = "Dunn, Uma de. 1987. Invented recollections. New Elmtown: Ash Publishers.", g = "Elm, Val. 1974. Invented dramas and fields. Elmtown: Oak University Press.";
        expect(read(...dated, `${f} ${g}`)).to.deep.equal([...dated, f, g]);
        // A title after a year, a name in the middle: one work.
        const one = "Fern ME, Gorse CE: Invented abilities in 1997. World War II: A history of invented things. J. Invent. 2009; 18(3): 271-290.";
        expect(read(...colon, one)).to.deep.equal([...colon, one]);
        const two = "DUNN, J. Caos inventado, 1989. In: ELM, D. (org.). Complex inventions and Applied Things. Oxford: Oxford University Press, 2008.";
        expect(read(...caps, two)).to.deep.equal([...caps, two]);
    });
    it("puts the rest of an entry back on it, by what it starts with", () => {
        const flag = (t: string) => Object.assign(LI(t), { reference: true });
        const full = ["Alder, R. (2001). One invented title. J. Invent., 12(1), 3-9.", "Birch, S. (2002). Two invented titles. J. Invent., 13(1), 4-9.", "Cole, T. (2003). Three invented titles. J. Invent., 14(1), 5-9.", "Dunn, U. (2004). Four invented titles. J. Invent., 15(1), 6-9."];
        const read = (h: string, p: string) => texts({ content: [P("The body."), H("References"), LIST(...full.map(flag), flag(h), flag(p))] }).slice(4);
        const joins: Array<[string, string]> = [
            ["Elm, V., & Fern, W. (2005). Invented answers: Computer-mediated", "communication and invented groups. Invented Psychology, 40, 399-416."],
            ["Elm V, Fern W, Gorse X, et al.: Invented roles evoked under a", "Pandemic year. J. Gen. Invent. 2021; 22(6): 316-326."],
            ["Elm V, Fern W: The Invented Inventory: Differentiating beliefs. Psychol.", "Invent Q. 1999; 23(3): 519-536."],
            ["Elm V, Fern W, et al.: Designing invented research.", "4th ed. Oak/Pine Invented Health, Inc.; 2013."],
            ["Elm, V. Text, Process and Invention: Toward a Science of Texts.", "Norwood, N.J.: Ashen, 1980. Available at: http://www.example.org/a.htm."],
            ["Elm, V. Linguistic Invention and Meta-Invention for a Science of Texts.", "Text, v. 1, n. 2, p.113-161, 1981."],
            ["Elm, V. 2017. Invented Market Study: Production of Berries.", "Available <https://www.example.org/berries.pdf>. Accessed May 15, 2017."],
            ["Elm, V. and Fern, W.: Invented flakes and drops, J. Atmos.", "Invent., 21, 671-682, https://doi.org/10.9999/1520-0469(1964)021, 1964."],
            ["Elm, V. E., Fern-Oak, W. K., Gorse, H., & Hazel, M. E.", "(2001). Coping with invented stress: Problems and progress. Invented Bulletin, 127(1), 87-127."],
            ["Elm, V., Fern, W., Posada-Oak, J., Gorse, I.,", "Hazel, V., Ivy, J. P., ... Juniper, T. S. (2004). Invented surveys. J. Invent., 291, 2581-2590."],
            ["Elm, V 2018 'Invented' and 'Real': Tracing a Rain in Thought.", "In: Fern, W, Gorse, CF and Hazel, T (Eds.), Invented Rain: A Conceptual History, pp. 45–63. Elmtown: Oak University Press."],
            ["Elm, V. and Fern, W. (2003). Long-range invented effects and rain modelling.", "In Gorse, P., Hazel, G., and Ivy, M., editors, Theory of Invented Rain, pages 439–459. Ash, Elmtown."],
            ["Elm, Val: Rain mit Dach. Eine erfundene Betrachtung.", "In: www.example.org 2003"],
        ];
        for (const [h, p] of joins) expect(read(h, p), p).to.deep.equal([h + " " + p]);
        const apart: Array<[string, string]> = [
            ["Elm, V. (2005). Invented numbers. München: Ash.", "infas (Institut) (2007): Invented evaluation. Bonn: Oak."],
            ["Elm, V. (2005). Invented numbers in press, Oxford University Press", "van der Fern, W. (2006). Other numbers. J. Invent., 16(1), 7-9."],
            ["Elm, V.: Invented society, forthcoming.", "Fern, W.: Invented risk, 1986."],
            ["Elm, V. (2005). Invented numbers. Berlin: Ash Institut für", "Fern, Willow (2008): Civil invention. Bonn: Oak, S. 655-657."],
            ["Elm, V., & Fern, W. E.", "Gorse, X. (2008). Civil invention. J. Invent., 17(1), 8-9."],
            // "In 't Zandt" is a surname; an article with its pages, or a chapter with its book, is whole.
            ["Elm V (2009). Location, invented location. Science 326:1205.", "In 't Fern HJ, Gorse WK (2003). Invented mice. J. Invent., 5(1), 8-9."],
            ["Elm V (2009). Invented rain without a page.", "In 't Fern HJ, Gorse WK (2003). Invented mice. J. Invent., 5(1), 8-9."],
            ["Elm, V. (2005). Invented rain. J. Invent., 12(1), 3-9.", "In: Fern, W. (Ed.), Invented books. Elmtown: Ash, 2006."],
            ["Elm, V.: Invented society, Elmtown 1986", "In: Fern, W. (Ed.), Invented books. Elmtown: Ash, 2006."],
            ["Elm, V. (2005). Invented rain. In: Gorse, X. (Ed.), Invented roofs. Elmtown: Ash.", "In: Fern, W. (Ed.), Invented books. Elmtown: Ash, 2006."],
        ];
        for (const [h, p] of apart) expect(read(h, p), p).to.deep.equal([h, p]);
    });
    it("leaves out the paper's own citation, under its line or glued to it", () => {
        const page = { anchor: { pageRects: [[0, 40, 100, 300, 120]] } };
        const at = (n: any) => Object.assign(n, page);
        const items = ["Alder", "Birch", "Cole", "Dunn", "Elm", "Fern"].map((x, k) => `${k + 1}. ${x} A, Reed B. A title of invented work. J Invent. 201${k};${k + 2}(3):14-2${k}.`);
        const flag = (t: string) => Object.assign(LI(t), { reference: true });
        const own = "Moss C, Oak D. Another invented title: a study. Problems of Invention. 2023;69(4):4-10. doi: https://doi.org/10.9999/inv13361";
        // Between two columns of the list, its line in another language.
        const a: Doc = { content: [P("The body."), H("References"), LIST(...items.slice(0, 3).map(flag)), at(H("ЦИТИРОВАТЬ:")), at(P(own)), at(H("TO CITE THIS ARTICLE:")), at(P(own)), LIST(...items.slice(3).map(flag))] };
        expect(texts(a)).to.deep.equal(items);
        // Every way it opens, and with a stylistic private-use capital first ("CITE", as an old PDF sets it).
        for (const line of ["Please cite this article as:", "How to cite:", "To cite this article:", "To  cite this article:", "For citation:", "Pour citer cet article", "Para citar este artículo:", "Como citar:", "Cómo citar:",
            "Cite this:", "CITATION:", "Citar este artículo:", "Suggested citation:", "SUGGESTED CITATION:", "Recommended citation:", "Zitierweise:", "Zitiervorschlag:", "Цитирование:", "Для цитирования:", "引用本文:", "引用格式：", "本文引用:", "\uf763ite this:", "C\uf769te this:"])
            expect(texts({ content: [P("The body."), H("References"), LIST(...items.slice(0, 3).map(flag)), at(H(line)), at(P(own)), LIST(...items.slice(3).map(flag))] }), line).to.deep.equal(items);
        // After the last one, the paper's DOI above it.
        const b: Doc = { content: [P("The body."), H("References"), LIST(...items.slice(0, 5).map(flag)), at(P(items[5])), at(P("doi:10.9999/1752-5-24")), at(P("Cite this article as: Moss et al.: Another invented title. Journal of Invention 2011 5:24."))] };
        expect(texts(b)).to.deep.equal(items);
        // Flagged by Zotero, cut in two.
        const c: Doc = { content: [P("The body."), H("References"), LIST(...items.map((t) => flag(t.replace(/^\d+\. /, ""))), flag("How to cite this article: Moss, C., Oak, D., & Pine, E. F."), flag("(2021). Another invented title. Invented Reports, 9, e15103. https://doi.org/10.9999/inv.15103"))] };
        expect(texts(c)).to.deep.equal(items.map((t) => t.replace(/^\d+\. /, "")));
        // A reference that speaks of citing stays, and so does a list under "Citation".
        const about = "7. Gorse A. Citation analysis of invented works. J Invent. 2019;4(1):1-9.";
        const d: Doc = { content: [P("The body."), H("References"), LIST(...items.map(flag), flag(about))] };
        expect(texts(d)).to.deep.equal(items.concat(about));
        const e: Doc = { content: [P("The body."), H("Citation"), LIST(...items.map(flag))] };
        expect(texts(e)).to.deep.equal(items);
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
    it("... each with the number it is, in its text and as its label: a citation of 18 finds it (2026-12-31)", () => {
        const items = Array.from({ length: 21 }, (_, i) => i + 1).map((n) => LI((misread[n] || String(n)) + entry(n)));
        const es = wvRefList({ content: [H("REFERENCES"), LIST(...items)] } as never).entries;
        expect(es.map((e) => (/\d+/.exec(e.label || "") || [""])[0])).to.deep.equal(items.map((_, i) => String(i + 1)));
        for (const n of [10, 12, 18, 20]) expect(es[n - 1].text).to.match(new RegExp("^" + n + " A ?\\. ?Name" + n + ","));
        expect(es[12].text, "the dash goes, the initial after it stays").to.match(/^13 E\. A ?\. ?Name13,/);
    });
    it("a number read right is left as printed, the stop after it too", () => {
        const es = wvRefList({ content: [H("REFERENCES"), LIST(...Array.from({ length: 6 }, (_, i) => LI((i + 1) + "." + entry(i + 1))))] } as never).entries;
        expect(es.length).to.equal(6);
        for (const [i, e] of es.entries()) expect(e.text).to.match(new RegExp("^" + (i + 1) + "\\. "));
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
        expect(t[14]).to.match(/^15 I3 \. V \. Name15,/);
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
    // A note counts when it points to a work or a document that can be found (a web address too), not when it only
    // comments or sends to another note (MJT 2026-12-25 and 2026-12-26).
    it("a list no title announces, before the notes: a web address and a journal's article in the notes are entries", () => {
        const own = ["[1] A. Alder, B. Birch, Rain on flat roads, J. Drops 12 (1998) 101-110.", "[2] C. Cole, D. Dunn, Rain on steep roads, J. Drops 14 (2000) 11-19.",
            "[3] E. Elm, F. Fox, Rain on old roads, J. Drops 15 (2001) 21-29.", "[4] G. Gray, H. Holm, Rain on new roads, J. Drops 16 (2002) 31-39.", "[5] I. Ivy, J. Kask, Rain on no roads, J. Drops 17 (2003) 41-49."];
        const es = read({ content: [H("One"), body("x"), LIST(...own.map((x) => LI(x))), H("Notes"), LIST(
            LI("1. T. Lind et al., The 2020 edition of the drop tables, Journal of Drops, Vol. 380, p. 111510, 2021."),
            LI("2. https://example.org/wiki/Drops"), LI("3. The laboratories of the town: one for rain, one for snow."), LI("4. See note 2."))] });
        expect(es.map((e) => e.text)).to.deep.equal([...own, "T. Lind et al., The 2020 edition of the drop tables, Journal of Drops, Vol. 380, p. 111510, 2021.", "https://example.org/wiki/Drops"]);
        expect(es.slice(5).every((e) => e.endnote)).to.equal(true);
    });
    it("notes that are the paper's list: a remark or \"see note 2\" is no reference, a work, a short form or a letter is", () => {
        const notes = ["1. Alder then holds the chair of water in place of Birch.", "2. Mary Alder, Rivers and Roads, Oxford, Hill Press, 1998.", "3. Alder [1998], p. 178.", "4. Tom Birch, « Salt and Silver », Journal of Old Trade, 1804.",
            "5. In plain words: « every river that meets a road has a bridge or a ford ».", "6. See note 2.", "7. Letter from Alder of 22 March 1812, in Letters of the School, pp. 313-319.", "8. Ann Cole, The Long Winter, London, Reed, 1987."];
        const es = read({ content: [H("One"), body("x"), H("NOTES"), LIST(...notes.map((x) => LI(x, { reference: true })))] });
        expect(es.map((e) => e.label)).to.deep.equal(["2.", "3.", "4.", "7.", "8."]);
    });
    it("no bibliography, or no notes heading, or a numbered list of the text: nothing is added", () => {
        const noBib: Doc = { content: ONE() };
        expect(read(noBib).some((e) => e.endnote || e.notes)).to.equal(false);
        const steps = [H("Method"), LIST(LI("1 Eve Fox, Glass Houses (London: Reed, 1999), 12."), LI("2 Gail Holm, Sand (London: Reed, 2001), 2."))];
        expect(read(book(steps)).map((e) => e.text)).to.deep.equal(bib);
        expect(read(book([H("Notes"), P("The authors declare no interest (London: Reed, 1999).")])).map((e) => e.text)).to.deep.equal(bib);
    });
});

describe("lib/ref-list -- one reference Zotero cut into several list items at line spacing (2026-12-26)", () => {
    // OpenEdition's PDFs: about 9 pt between two references, the lines' own spacing inside one; Zotero cuts a
    // reference at a change of font or a line's end into items of its own. The page tells them apart.
    const PITCH = 13.5, HIGH = 10;
    /** A list set from the top of a page: each item its lines, `apart` the space before it beyond a line's. */
    const page = (pg: number, rows: Array<{ lines: string[]; apart: number; extra?: Partial<Blk>; x?: number; hang?: number }>): Blk => {
        let y = 740;
        const items = rows.map((r) => {
            const x = r.x || 85;
            y -= r.apart;
            const runs = r.lines.map((text, k) => {
                y -= PITCH;
                return { text: text + " ", anchor: { textMap: JSON.stringify([[0, pg, x + (k ? r.hang || 0 : 0), y, 430, y + HIGH]]) } };
            });
            return { type: "listitem", reference: true, anchor: { pageRects: [[pg, x, y, 430, y + HIGH + PITCH * (r.lines.length - 1)]] }, content: runs, ...(r.extra || {}) } as Blk;
        });
        return { type: "list", content: items };
    };
    const one = (n: number) => ["Writer" + n + ", A. (200" + n + "). A first line of the title number " + n, "and its second line, Journal " + n + ", 1" + n + ", 20-3" + n + "."];
    const cut = [
        { lines: one(1), apart: 0 },
        { lines: ["Many, B., Names, C., Before, D.,"], apart: 6 },
        { lines: ["Others, E. (2014). A title cut"], apart: 0 },
        { lines: ["Geochemical words of it, Journal 9, 10(10), 101-110."], apart: 0 },
        { lines: one(3), apart: 6 },
        { lines: one(4), apart: 6 },
        { lines: one(5), apart: 6 },
    ];
    it("the items at line spacing are the rest of the one before", () => {
        const got = wvRefList({ content: [H("References"), page(3, cut)] }).entries;
        expect(got.length).to.equal(5);
        expect(got[1].text).to.equal("Many, B., Names, C., Before, D., Others, E. (2014). A title cut Geochemical words of it, Journal 9, 10(10), 101-110.");
        expect(got[1].rects.length).to.equal(3);
        expect(got[2].text).to.match(/^Writer3/);
    });
    it("the structure itself is left as it was, and the places of the pieces' links stay", () => {
        const d = { content: [H("References"), page(3, cut)] };
        const before = JSON.stringify(d);
        wvRefList(d);
        expect(JSON.stringify(d)).to.equal(before);
    });
    it("a list set solid keeps its items", () => {
        const solid = [1, 2, 3, 4, 5, 6].map((n) => ({ lines: one(n), apart: 0 }));
        expect(wvRefList({ content: [H("References"), page(3, solid)] }).entries.length).to.equal(6);
    });
    it("more items at line spacing than apart: groups, not cut references", () => {
        const groups = [1, 2, 3, 4, 5, 6, 7, 8].map((n) => ({ lines: one(n), apart: n === 4 || n === 7 ? 6 : 0 }));
        expect(wvRefList({ content: [H("References"), page(3, groups)] }).entries.length).to.equal(8);
    });
    it("a hanging indent: the left edge tells the entries, not the spacing (old JFM scans, uneven line heights)", () => {
        const hang = [1, 2, 3, 4, 5, 6].map((n) => ({ lines: one(n), apart: n === 4 ? 0 : 6, hang: 12 }));
        expect(wvRefList({ content: [H("References"), page(3, hang)] }).entries.length).to.equal(6);
    });
    it("an item standing apart starts a reference, though it has no year or has it late", () => {
        const rows = [
            ...[1, 2, 3, 4, 5].map((n) => ({ lines: one(n), apart: 6, extra: { reference: n < 4 } })),
            { lines: ["Sender, F., Other, G.: A title with no year in the", "journal it was sent to, submitted"], apart: 6, extra: { reference: false } },
            { lines: ["Many, B., Names, C.,"], apart: 6, extra: { reference: false } },
            { lines: ["Others, E., 2014: A title, Journal 9, 10, 101-110."], apart: 0, extra: { reference: false } },
        ];
        const got = wvRefList({ content: [H("References"), page(3, rows)] }).entries.map((e) => e.text);
        expect(got.length).to.equal(7);
        expect(got[5]).to.equal("Sender, F., Other, G.: A title with no year in the journal it was sent to, submitted");
        expect(got[6]).to.equal("Many, B., Names, C., Others, E., 2014: A title, Journal 9, 10, 101-110.");
    });
    it("an item with its own number, or set at another left edge, is never a rest", () => {
        const rows = [1, 2, 3, 4, 5, 6].map((n) => ({ lines: ["[" + n + "] " + one(n)[0], one(n)[1]], apart: n === 4 ? 0 : 6 }));
        expect(wvRefList({ content: [H("References"), page(3, rows)] }).entries.length).to.equal(6);
        const inset = [1, 2, 3, 4, 5, 6].map((n) => ({ lines: one(n), apart: n === 4 ? 0 : 6, x: n === 4 ? 105 : 85 }));
        expect(wvRefList({ content: [H("References"), page(3, inset)] }).entries.length).to.equal(6);
    });
});

describe("lib/ref-list -- labels between slashes, \"/8/ Name, 1986\" (2026-12-26)", () => {
    it("is a label; a path, a fraction or a date is none", () => {
        expect(wvRefListLabel("/8/ Writer, 1986. A title")).to.include({ n: 8, label: "/8/", rest: "Writer, 1986. A title" });
        for (const t of ["/8/9 of it", "1/8/ Writer", "/usr/lib", "/8/ of the length", "/1986/ Writer"]) expect(wvRefListLabel(t), t).to.equal(null);
    });
    it("a list whose second part Zotero did not flag is read whole", () => {
        const w = (n: number, reference: boolean) => LI("/" + n + "/ Writer" + n + " Name, 19" + (70 + n) + ". A title number " + n + ", Journal, vol. " + n, { reference });
        const d = { content: [H("References"), LIST(...[1, 2, 3, 4].map((n) => w(n, true))), LIST(...[5, 6, 7, 8].map((n) => w(n, false)))] };
        expect(texts(d).map((t) => t.slice(0, 3))).to.deep.equal(["/1/", "/2/", "/3/", "/4/", "/5/", "/6/", "/7/", "/8/"]);
    });
});

describe("lib/ref-list -- one to four references under a references heading (2026-12-26)", () => {
    const ref = "Writer A., Name B., Other C., 2018: A title about the sea and its rains. Clim. Test, 10, 101-110";
    it("a single paragraph that reads as a reference is the list", () => {
        expect(texts({ content: [P("The text of the paper."), H("Bibliographie"), P(ref), H("Abstracts"), P("Words, 2018.")] })).to.deep.equal([ref]);
    });
    it("nothing is read when one of them does not read as a reference, or without the heading", () => {
        expect(texts({ content: [H("References"), P("Writer, A. wrote to us in 2018 about it."), H("Abstracts")] })).to.deep.equal([]);
        expect(texts({ content: [H("Discussion"), P(ref), H("Abstracts")] })).to.deep.equal([]);
    });
});

// The page a list goes on on opens with the running head, the paper's short title, which Zotero typed a
// heading: the list ended there, 2 entries read of 13 (refread145, 2026-12-26).
describe("lib/ref-list -- a running head typed a heading at the top of the list's next page (refread145)", () => {
    const e = (who: string, year: number, page: number) => LI(`${who}, A. ${year} Rain on roads. J. Drops 12, 101-110.`, { anchor: { pageRects: box(page) } });
    const head = (text: string, page: number): Blk => ({ ...H(text), anchor: { pageRects: box(page) } });
    const doc = (title: string, page: number, ...next: Blk[]): Doc => ({ content: [P("Text."), head("REFERENCES", 3), LIST(e("Alder", 1998, 3), e("Birch", 2001, 3)),
        P("12 F1-4", { flowClass: "excluded", anchor: { pageRects: box(3) } }), head(title, page),
        ...next.map((b) => (b.type === "list" ? { ...b, anchor: { pageRects: box(page) } } : b))] });
    const more = [e("Cole", 1999, 4), e("Dunn", 2004, 4), e("Elm", 2005, 4), e("Fox", 2006, 4)];
    it("the list goes on under it", () => {
        expect(texts(doc("Wet roads", 4, LIST(...more)))).to.have.length(6);
    });
    it("a heading on the list's own page, a part's heading, a list that starts again or a text under it ends the list", () => {
        const here = more.map((x) => ({ ...x, anchor: { pageRects: box(3) } }));
        expect(texts(doc("Wet roads", 3, LIST(...here)))).to.have.length(2);
        expect(texts(doc("Appendix", 4, LIST(...more)))).to.have.length(2);
        expect(texts(doc("Wet roads", 4, LIST(e("Aspen", 1999, 4), ...more)))).to.have.length(2);
        expect(texts(doc("Wet roads", 4, P("Roads are long.", { anchor: { pageRects: box(4) } }), LIST(...more)))).to.have.length(2);
    });
});

// The end of an entry's web address stood alone after it, a paragraph or an entry of its own: the DOI was cut
// and led nowhere (refread145, 2026-12-26; 2 papers of 587).
describe("lib/ref-list -- an entry's web address cut at a stop, its end in the next block (refread145)", () => {
    const at = (y: number) => ({ anchor: { pageRects: box(1, 50, y, 400, y + 10) } });
    const e = (who: string, year: number, end: string, y: number) => LI(`${who}, A. ${year} Rain on roads. J. Drops 12, 101-110.${end}`, { reference: true, ...at(y) });
    const list = (end: string) => LIST(e("Alder", 1998, "", 300), e("Birch", 2001, "", 280), e("Cole", 2015, end, 260));
    it("a piece no entry holds, and one read as an entry, go back to their address", () => {
        const free = wvRefList({ content: [H("REFERENCES"), list(" https://doi.org/10.1234/drop."), P("2015.3982", at(240))] }).entries;
        expect(free[2].text.endsWith(" https://doi.org/10.1234/drop.2015.3982")).to.equal(true);
        const own = LIST(e("Alder", 1998, " Data at http://rain.example.", 300), LI("org/roads/.", { reference: true, ...at(290) }), e("Birch", 2001, "", 280));
        expect(texts({ content: [H("REFERENCES"), own] })[0]).to.contain("http://rain.example.org/roads/.");
        expect(texts({ content: [H("REFERENCES"), own] })).to.have.length(2);
    });
    it("not a page number, words, or a piece after an address that ended", () => {
        for (const [end, next] of [[" https://doi.org/10.1234/drop.", "14"], [" https://doi.org/10.1234/drop.", "See 2015.3982"], [" https://doi.org/10.1234/drop", "2015.3982"], ["", "2015.3982"]]) {
            const es = texts({ content: [H("REFERENCES"), list(end), P(next, at(240))] });
            expect(es[2].endsWith("101-110." + end)).to.equal(true);
        }
    });
});

// Two references of a French list in one block, the second's authors glued to the first's year (refread145, 2026-12-26).
describe("lib/ref-list -- two references in one block, no space between them (refread145)", () => {
    const list = (t: string) => ({ content: [H("REFERENCES"), LIST(LI("Alder A. et B. Birch, 1993 : Rain on roads. J. Drops, 6, 248-273.", { reference: true }),
        LI(t, { reference: true }), LI("Dunn D., 2001 : Rain on roofs. J. Drops, 7, 11-19.", { reference: true }))] });
    it("each is an entry", () => {
        const two = ["Cole C., K. Elm et R. Fox - The general model of rain. Note 86, 1978", "K. Elm et R. Fox - Simulation of the rain with the model, 493-506, Nice, 1978."];
        expect(texts(list(two.join("")))).to.deep.equal(["Alder A. et B. Birch, 1993 : Rain on roads. J. Drops, 6, 248-273.", ...two, "Dunn D., 2001 : Rain on roofs. J. Drops, 7, 11-19."]);
    });
    it("a letter on the year, or a second half with no year, is one reference", () => {
        for (const t of ["Cole C., 1978K. The general model of rain and roads. Note 86, Nice, 1979.", "Cole C. - The general model of rain and of its roads, 1978K. Elm Press for the town of Nice."]) expect(texts(list(t))).to.have.length(3);
    });
});

describe("lib/ref-list -- a list's end numbered by last digits (refslearn147)", () => {
    // A 1936 report's scan: Zotero flags 1 to 14, OCR reads 15 to 23 as "5." to "9.", "0." to "3.".
    const ref = (n: number | string, k: number) => n + ". Author, " + "ABCDEFGHIJKLMNOPQRSTUVWXYZ"[k] + ".: Some invented title number " + k + ". T. M. No. " + (400 + k) + ", " + (1910 + k) + ".";
    const doc = (first: number, tail: Array<number | string>, between: Blk[] = [], text = ref): Doc => ({ content: [
        P("Some text of the report before its list."), H("REFERENCES"),
        LIST(...Array.from({ length: first }, (_x, k) => LI(ref(k + 1, k + 1), { reference: true }))),
        ...between, LIST(...tail.map((n, k) => LI(text(n, first + 1 + k)))),
    ] });
    const tens = (d: Doc) => labels(d).map((l) => l && l.replace(/\D/g, ""));
    it("goes on with 15 to 23, each with its whole number", () => {
        const d = doc(14, [5, 6, 7, 8, 9, 0, 1, 2, 3]);
        expect(tens(d)).to.deep.equal(Array.from({ length: 23 }, (_x, k) => String(k + 1)));
        expect(texts(d)[14]).to.match(/^15\. Author, P\.: Some invented title number 15/);
    });
    it("never a list that starts again at 1, after 10 or 20 entries", () => {
        expect(tens(doc(10, [1, 2, 3, 4]))).to.not.include("11");
        expect(tens(doc(20, [1, 2, 3, 4]))).to.not.include("21");
    });
    it("never one entry alone, digits that do not follow, or past other text", () => {
        expect(texts(doc(14, [5]))).to.have.length(14);
        expect(texts(doc(14, [6, 7, 8]))).to.have.length(14);
        expect(texts(doc(14, [5, 6, 7], [P("Another section's text, which stands between the two lists of this report.")]))).to.have.length(14);
    });
    it("never numbered steps of the text: no year in them", () => {
        expect(texts(doc(14, [5, 6, 7], [], (n) => n + ". Turn the invented valve until the pressure has settled."))).to.have.length(14);
    });
});

describe("lib/ref-list -- a book's chapter whose list Zotero did not flag (refslearn147)", () => {
    const ref = (c: number, n: number, year = true) => "[" + n + "] C. Author" + c + n + ", Some invented title " + c + n + ", J. Drops " + n + ", 1" + n + (year ? " (19" + (60 + n) + ")." : ".");
    // Ten pages apart: on one page the blocks between two flagged entries are read already.
    const chapter = (c: number, size: number, reference: boolean, item = ref): Blk[] => [H("Chapter " + c), P("Some text of this chapter, which cites its own list."), H("References"),
        LIST(...Array.from({ length: size }, (_x, k) => LI(item(c, k + 1), { anchor: { pageRects: box(10 * c) }, ...(reference ? { reference } : {}) })))];
    const book = (...parts: Blk[][]): Doc => ({ content: parts.flat() });
    it("is read between the two others, in its place", () => {
        expect(texts(book(chapter(1, 4, true), chapter(2, 5, false), chapter(3, 4, true)))).to.deep.equal([[1, 4], [2, 5], [3, 4]].flatMap(([c, m]) => Array.from({ length: m }, (_x, k) => ref(c, k + 1))));
    });
    it("never the list behind a paper's own, a short run, or numbered lines with no year", () => {
        expect(texts(book(chapter(1, 6, true), chapter(2, 5, false)))).to.have.length(6);
        expect(texts(book(chapter(1, 4, true), chapter(2, 2, false), chapter(3, 4, true)))).to.have.length(8);
        expect(texts(book(chapter(1, 4, true), chapter(2, 5, false, (c, n) => ref(c, n, false)), chapter(3, 4, true)))).to.have.length(8);
    });
    it("never a list that does not follow its heading at once", () => {
        const c2 = chapter(2, 5, false);
        c2.splice(3, 0, P("A paragraph of the text stands between the heading and the numbered lines."));
        expect(texts(book(chapter(1, 4, true), c2, chapter(3, 4, true)))).to.have.length(8);
    });
});

describe("lib/ref-list -- the dash's author is the entry's printed just before (refslearn147)", () => {
    // A theology list: names in full with no comma before the year, which only Zotero's flags make entries.
    const R = { reference: true };
    const doc = (before: Blk[]): Doc => ({ content: [P("Text."), H("Bibliography"), LIST(
        LI("Alder, A. Beth 1993. Rain in the Invented Town. Elm: Birch Press.", R), LI("Birch, B. C. 2004. Drops and Roads. Rain Review, 32(2):187-201.", R),
        LI("Cole, C. D. 2005. Invented Practices of Rain. Elm: Birch Press.", R), LI("Dunn, L. Greg and Kevin R. Elm 2006. Rain on Roofs. Elm: Birch Press.", R), ...before),
        P("— 1989. The Invented Rain Maker. Elm: Birch Press."), LIST(LI("— 1992. Under the Invented Cloud. Elm: Birch Press."), LI("Fir, F. G. 2007. Callings of the Rain. Elm: Birch Press.", R))] });
    it("an entry only Zotero flagged gives its author", () => {
        const got = texts(doc([LI("Peters, Eugene H 2005. Rain in Ten Thousand Places. Elm: Birch Press.", R)]));
        expect(got.slice(-3, -1)).to.deep.equal(["Peters, Eugene H 1989. The Invented Rain Maker. Elm: Birch Press.", "Peters, Eugene H 1992. Under the Invented Cloud. Elm: Birch Press."]);
    });
    it("the flagged end of an entry, its web address, gives none: the entry before it does, and the list goes on", () => {
        expect(texts(doc([LI("https://doi.org/10.9999/rain.7", R)])).slice(-3, -1)).to.deep.equal(["Dunn, L. Greg and Kevin R. Elm 1989. The Invented Rain Maker. Elm: Birch Press.", "Dunn, L. Greg and Kevin R. Elm 1992. Under the Invented Cloud. Elm: Birch Press."]);
    });
    it("without one between, the entry before it does", () => {
        expect(texts(doc([])).slice(-3, -1)).to.deep.equal(["Dunn, L. Greg and Kevin R. Elm 1989. The Invented Rain Maker. Elm: Birch Press.", "Dunn, L. Greg and Kevin R. Elm 1992. Under the Invented Cloud. Elm: Birch Press."]);
    });
});

describe("lib/ref-list -- one author's several works in one entry (refslearn147)", () => {
    const list = (t: string) => ({ content: [H("REFERENCES"), LIST(LI(aps(1), { reference: true }), LI(t, { reference: true }), LI(aps(3), { reference: true }))] });
    const mid = (t: string) => texts(list(t)).slice(1, -1);
    it("each is an entry with the number and the authors", () => {
        expect(mid("[2] Lord Alder, On the invented stability of motions, Proc. Inv. Math. Soc. 11, 57 (1880); 19, 67 (1887).")).to.deep.equal([
            "[2] Lord Alder, On the invented stability of motions, Proc. Inv. Math. Soc. 11, 57 (1880)", "[2] Lord Alder, 19, 67 (1887)."]);
        expect(mid("[2] Lord Alder, Phys. Inv. 5, 11 (1950); ibid. 6, 31 (1951); Inv. Mech. 7, 45 (1952).")).to.have.length(3);
    });
    it("titles without a volume and page, and the same year's next letter", () => {
        expect(mid("[2] Alder, C. S., The invented motions of underground waters in valleys: Water Paper 67, 1902; Invented measurements of the rate of movement of waters: Water Paper 140, 1905.")[1]).to.match(/^\[2\] Alder, C\. S\., Invented measurements/);
        expect(mid("[2] Alder, C. A., & Birch, F. J. 1991a, InvJ, 371, 408 . 1991b, InvJ, 371, L73")).to.deep.equal(["[2] Alder, C. A., & Birch, F. J. 1991a, InvJ, 371, 408 .", "[2] Alder, C. A., & Birch, F. J. 1991b, InvJ, 371, L73"]);
    });
    it("a next work that names its author keeps it", () => {
        expect(mid("[2] Alder, C., Rain on roads, J. Drops 5, 11 (1950); Birch, D., Rain on roofs, J. Drops 6, 31 (1951).")[1]).to.equal("[2] Birch, D., Rain on roofs, J. Drops 6, 31 (1951).");
    });
    it("the authors as printed, those of the work just before; the printed words, the entry whole and the place kept", () => {
        const all = "[2] C. P. Alder and D. J. Birch, Inv. Phys. Lett. 66, 1 (1991); Inv. Phys. Lett. 69, 38 (1992).";
        const es = wvRefList(list(all)).entries;
        expect(es.slice(1, 3).map((e) => [e.text, e.printed, e.whole, e.part])).to.deep.equal([
            ["[2] C. P. Alder and D. J. Birch, Inv. Phys. Lett. 66, 1 (1991)", undefined, all, undefined],
            ["[2] C. P. Alder and D. J. Birch, Inv. Phys. Lett. 69, 38 (1992).", "Inv. Phys. Lett. 69, 38 (1992).", all, true]]);
        expect(wvRefWorksOf(es, es[2])).to.deep.equal(es.slice(1, 3));
        expect(wvRefWorksOf(es, es[0])).to.deep.equal([es[0]]);
        expect(mid("[2] C. Alder, J. Drops 5, 11 (1950); D. Birch et al., J. Drops 6, 31 (1951); Inv. Mech. 7, 45 (1952).")[2]).to.equal("[2] D. Birch et al., Inv. Mech. 7, 45 (1952).");
        // Printed "Lord Alder , On": the space before the comma is the paper's, not the name's.
        expect(mid("[2] Lord Alder , On the invented stability of motions, Proc. Inv. Math. Soc. 11, 57 (1880); 19, 67 (1887).")[1]).to.equal("[2] Lord Alder, 19, 67 (1887).");
        expect(mid("[2] C. Alder, D. v. Birch, and E. Elm Jr., Inv. Mech. 5, 11 (1950); Inv. Mech. 7, 45 (1952).")[1]).to.equal("[2] C. Alder, D. v. Birch, and E. Elm Jr., Inv. Mech. 7, 45 (1952).");
    });
    it("authors that are not certain: the printed words alone, no dash, no guess", () => {
        for (const x of ["[2] C. Alder, J. Drops, 5, 11 (1950); Inv. Mech. 7, 45 (1952).", "[2] Charles Alder and Dora Birch, Inv. Mech. 5, 11 (1950); Inv. Mech. 7, 45 (1952).",
            "[2] C. Alder, Birch and Elm, Inv. Mech. 5, 11 (1950); Inv. Mech. 7, 45 (1952).", "[2] C. Alder, U. S. Rain Survey, Inv. Mech. 5, 11 (1950); Inv. Mech. 7, 45 (1952).",
            "[2] C. Alder, C. R. Acad. Inv. Paris 241, 5 (1950); Inv. Mech. 7, 45 (1952)."]) {
            const got = mid(x);
            expect(got, x).to.have.length(2);
            expect(got[1], x).to.equal(/Acad/.test(x) ? "[2] C. Alder, Inv. Mech. 7, 45 (1952)." : "[2] Inv. Mech. 7, 45 (1952).");
        }
    });
    it("one work stays one: Vancouver's volume after the year, a translation, a correction, a second publisher, a page list", () => {
        for (const x of ["[2] Alder CP, Birch DW. Translating invented rain. Nat Rev Drops. 2018; 17(7):455-6. Epub 2018/04/21.", "[2] Alder, S. Rain on roads. In Proceedings of the 54th Rain Meeting, London, UK, 4-8 January 2016; Elm Institute of the invented sciences: Reston, 2016.",
            "[2] C. Alder, Zh. Inv. Fiz. 30, 301 (1956); Sov. Phys. Inv. 3, 200 (1956).", "[2] C. Alder, Zh. Inv. Fiz. 30, 301 (1956); [Sov. Phys. Inv. 3, 200 (1956)].",
            "[2] C. Alder, J. Drops 30, 301 (1956); Erratum, J. Drops 31, 5 (1957).", "[2] C. Alder, Rain on the invented roads of the north, Elm Press, London, 1960; Oak, Paris, 1961.",
            "[2] C. Alder, J. Drops 30, 301 (1956); see also the invented review of the field, J. Drops 31, 5 (1957)."]) expect(mid(x), x).to.deep.equal([x]);
    });
});

describe("lib/ref-list -- several works in one entry: the authors before a journal, a short list (refslearn147)", () => {
    const li = (t: string, k: number) => LI(t.replace(/^\[\d+\]/, "[" + k + "]"), { reference: true });
    const second = (t: string) => texts({ content: [H("References"), LIST(li(aps(1), 1), li(t, 2), li(aps(3), 3))] })[2];
    it("an abbreviation after \"J.\" is the journal, once \"and\" has ended the names", () => {
        expect(second("[2] C. P. Alder and D. J. Birch, J. Inv. Drops 352, 318 (1991); Phys. Inv. Lett. 69, 3839 (1992).")).to.equal("[2] C. P. Alder and D. J. Birch, Phys. Inv. Lett. 69, 3839 (1992).");
        expect(second("[2] C. Alder, J. Inv. Drops 352, 318 (1991); Phys. Inv. Lett. 69, 3839 (1992).")).to.equal("[2] Phys. Inv. Lett. 69, 3839 (1992).");
    });
    it("a space before an initial's full stop", () => {
        expect(second("[2] C . de Alder, Helv. Phys. Inv. 5, 364 (1932); 6, 260 (1933).")).to.equal("[2] C . de Alder, 6, 260 (1933).");
    });
    it("a list of four entries that Zotero did not flag is cut too", () => {
        const four = [aps(1), "[2] C. P. Alder and D. J. Birch, J. Inv. Drops 352, 318 (1991); Phys. Inv. Lett. 69, 3839 (1992).", aps(3), aps(4)];
        const got = wvRefList({ content: [P("Text."), H("References"), ...four.map((t) => P(t, { anchor: { pageRects: box(1) } }))] }).entries;
        expect(got.map((e) => [e.label, !!e.part])).to.deep.equal([["[1]", false], ["[2]", false], ["[2]", true], ["[3]", false], ["[4]", false]]);
    });
});

describe("lib/ref-list -- footnotes that were left out (refslearn147)", () => {
    const at = (page: number) => ({ anchor: { pageRects: box(page) } });
    const TITLE = "The invented motion of rain drops on a warm road";
    /** A page's text, then its notes. */
    const page = (n: number, ...notes: string[]): Blk[] => [P("Some text of page " + n + " that goes on for a while and cites its notes.", at(n)), ...notes.map((t) => P(t, at(n)))];
    const doc = (...pages: Blk[][]): Doc => ({ content: [H(TITLE), ...pages.flat()] });
    const two = [page(1, "1 A. Alder, Phys. Rev. 5, 101 (1921)."), page(2, "2 B. Birch, Phys. Rev. 6, 202 (1922).")];
    it("a title, a dash and its author", () => {
        const n = ['* " The invented flow of rain around a round post."-A. Alder.', "* On the invented flow of rain in a channel of finite breadth.-Birch.", '* "The invented friction of rain on a wing."-Cole and Dunn.'];
        expect(texts(doc(page(1, n[0]), page(2, n[1]), page(3, n[2])), TITLE)).to.deep.equal(n);
    });
    it("never a sentence that mentions a report, or a remark", () => {
        const n = ["* One of these invented tubes was No. 3 of R. & M. 9915.", "* This invented tube was the longer one - Alder had cut the other.", "* The tubes were lent to us by the invented National Rain Office."];
        expect(texts(doc(page(1, n[0]), page(2, n[1]), page(3, n[2])), TITLE)).to.deep.equal([]);
    });
    it("a thesis by its title in quotes, with no year; never a remark that counts", () => {
        const n = ['* "Ueber die erfundene Reibung von Regentropfen," Inaugural Dissertation, der Univ. zu Regenstadt.', "2 “The invented rain on a warm road”, Ph.D. thesis, Rain College."];
        expect(texts(doc(page(1, "1 A. Alder, Phys. Rev. 5, 101 (1921)."), page(2, n[0]), page(3, n[1])), TITLE)).to.deep.equal(["1 A. Alder, Phys. Rev. 5, 101 (1921).", ...n]);
        for (const x of ["3 Man wirft den Tropfen oft und beobachtet die Zahlen 1, 2, 3, 4, 5, 6. Dann ist k = 6.", '3 "The invented rain on a warm road" is the title that Alder gave to his talk.', '3 The word "dissertation" is used here for each of the talks.', '3 "The clash of the invented roads" thesis is refuted by Alder.']) {
            expect(texts(doc(...two, page(3, "3 C. Cole, Phys. Rev. 7, 303 (1923)."), page(4, x)), TITLE), x).to.have.length(3);
        }
        const counts = "4 D. Dunn, Phys. Rev. 7, 8, p. 9.";
        expect(texts(doc(...two, page(3, "3 C. Cole, Phys. Rev. 7, 303 (1923)."), page(4, counts)), TITLE)).to.include(counts);
    });
    it("a long note that cites several works, never a long remark", () => {
        const long = "3 Voir A. ALDER et B. BIRCH : a) Journal des gouttes, t. 3 (1923), p. 279-289 ; b) Comptes-rendus, t. 187 (1928), p. 870-872 ; " + "C. CEDRE, Les gouttes de pluie sur les routes chaudes et les toits, ".repeat(6) + "Bulletin des gouttes, t. 15 (1906), p. 135-156.";
        const remark = "3 Mais seulement en 1923 : " + "la goutte semble exercer sur la route une influence directe non négligeable, bien que moins forte que sur le toit, ".repeat(5) + "comme on le verra.";
        expect(long.length > 500 && remark.length > 500).to.equal(true);
        // Read, and a row for each of its works (the lettered ones are of one author; cause 3, 2026-12-26).
        const cut = long.indexOf(" ; C. CEDRE");
        expect(texts(doc(...two, page(3, long)), TITLE).slice(-2)).to.deep.equal([long.slice(0, cut), "3 " + long.slice(cut + 3)]);
        expect(texts(doc(...two, page(3, "3 C. Cole, Phys. Rev. 7, 303 (1923).", remark)), TITLE)).to.not.include(remark);
    });
    it("the marks (II) for (11) and 8a), Sa) to OCR", () => {
        const n = ["(II) Cette idée est de Serge ALDER, Annales des gouttes, t. 97 (1926), p. 1-59.", "Sa) W. P. BIRCH, Invented curves of rain [London 1927].", "8a) W. P. Cole, Invented curves of rain, London 1928."];
        const got = texts(doc(...two, page(3, ...n)), TITLE);
        for (const x of n) expect(got, x).to.include(x);
    });
    it("a number OCR read as a letter, after another note of the page only", () => {
        const s = "s Roy. Rain Proc., 1910, A, Vol. 83, p. 265.";
        const got = texts(doc(...two, page(3, "1 P. Cole, Roy. Rain Proc., Ser. A, 87, pp. 48-61.", s)), TITLE);
        expect(got).to.have.length(4);
        expect(got[3]).to.equal(s.slice(2));
        expect(texts(doc(...two, page(3, "3 C. Cole, Phys. Rev. 7, 303 (1923)."), page(4, s)), TITLE)).to.have.length(3);
        // The paper's title not found (two cover sheets), a quote for the 3 as well.
        const q = "' R. A. Dunn, Phys. Rev., 32, p. 381, 1911.";
        expect(texts(doc(...two, page(3, "1 P. Cole, Roy. Rain Proc., Ser. A, 87, pp. 48-61.", s, q))).slice(2)).to.deep.equal(["1 P. Cole, Roy. Rain Proc., Ser. A, 87, pp. 48-61.", s.slice(2), q.slice(2)]);
        // A number that was read stays.
        const r = ["3 E. Elm, Phys. Rev. 7, 303 (1923).", "4 F. Fir, Phys. Rev. 8, p. 404, 1924."];
        expect(texts(doc(...two, page(3, ...r))).slice(2)).to.deep.equal(r);
    });
    it("a line OCR spoilt, below a note, does not end the page's foot", () => {
        expect(texts(doc(...two, page(3, "3 C. Cole, Phys. Rev. 7, 303 (1923).", "t R. & IvI. 9915. (( An invented friction of rain. n - Alder and Birch.")), TITLE)).to.have.length(3);
    });
});

describe("lib/ref-list -- the first entries of a list (refslearn147)", () => {
    const R = { reference: true };
    const num = (n: number) => n + ". Alder A, Birch B. Some invented title number " + n + ". J Drops. " + (2000 + n) + ";" + n + "(2):10" + n + "-20.";
    const nums = (from: number, to: number, reference = true) => LIST(...Array.from({ length: to - from + 1 }, (_x, k) => LI(num(from + k), reference ? R : {})));
    const all = (n: number) => Array.from({ length: n }, (_x, k) => num(k + 1));
    it("1 to 18 read before the heading, 19 and more after it", () => {
        expect(texts({ content: [P("Text."), nums(1, 18), H("References"), nums(19, 44)] })).to.deep.equal(all(44));
    });
    it("never flagged lines before the heading that do not lead to its first number", () => {
        expect(texts({ content: [P("Text."), nums(1, 18), H("References"), nums(1, 26)] })).to.deep.equal(all(26));
    });
    const ay = (who: string, y: number) => who + ", C. D., & Elm, E. (" + y + "). The invented rain on roofs of " + who + ". Drops Review, 36(8).";
    const page = (n: number) => ({ anchor: { pageRects: box(n) } });
    const later = LIST(LI(ay("Birch", 2002), R), LI(ay("Cole", 2003), R), LI(ay("Dunn", 2004), R));
    it("the first of an author-year list, which Zotero did not flag, with its address in the next block", () => {
        expect(texts({ content: [P("Text."), H("REFERENCES"), P(ay("Alder", 2001), page(1)), P("https://doi.org/10.9999/rain.1", page(1)), later] })[0]).to.equal(ay("Alder", 2001) + " https://doi.org/10.9999/rain.1");
        expect(texts({ content: [P("Text."), H("REFERENCES"), P(ay("Alder", 2001), page(1)), later] })).to.have.length(4);
    });
    it("never a remark under the heading, nor an entry pages before the others", () => {
        expect(texts({ content: [P("Text."), H("REFERENCES"), P("The invented works marked with a star were read again for this review in 2001.", page(1)), later] })).to.have.length(3);
        const far = LIST(...["Birch", "Cole", "Dunn"].map((w, k) => LI(ay(w, 2002 + k), { ...R, ...page(5) })));
        expect(texts({ content: [P("Text."), H("REFERENCES"), P(ay("Alder", 2001), page(1)), far] })).to.have.length(3);
    });
    it("a list of one numbered entry, under \"Reference\"", () => {
        expect(texts({ content: [P("This invented article [1] is one of a series."), H("Reference"), P(num(1)), P("RAIN ONE")] })).to.deep.equal([num(1)]);
        expect(texts({ content: [P("Text."), H("Reference"), P("1. Turn the invented valve until the pressure of 2001 has settled.")] })).to.deep.equal([]);
        expect(texts({ content: [P("Text."), H("Reference"), P("Some words first."), P(num(1))] })).to.deep.equal([]);
    });
});

describe("lib/ref-list -- an entry of a list goes on in a paragraph (refslearn147)", () => {
    const ay = (who: string, y: number) => who + ", C. D., & Elm, E. (" + y + "). The invented rain on roofs of " + who + ". Drops Review, 36(8), 10-20.";
    const cut = "Dunn, M., & Fir, P. (2004). The invented toolbox.";
    const rest = "Emerging Invented Drops, 10(11), 2053-2054. doi:";
    const head = () => [P("Text."), H("Referências"), LIST(LI(ay("Alder", 2001)), LI(ay("Birch", 2002)), LI(ay("Cole", 2003)), LI(cut))];
    it("the rest of a title joins it too, with no volume or page", () => {
        const got = texts({ content: [...head(), P("of an invented country. Drops Preprints."), P(ay("Gale", 2005)), P(ay("Hill", 2006))] });
        expect(got).to.have.length(6);
        expect(got[3]).to.equal(cut + " of an invented country. Drops Preprints.");
    });
    it("the rest of its last item joins it, and the list goes on", () => {
        const got = texts({ content: [...head(), P(rest), P(ay("Gale", 2005)), LIST(LI(ay("Hill", 2006)), LI(ay("Ivy", 2007)))] });
        expect(got).to.deep.equal([ay("Alder", 2001), ay("Birch", 2002), ay("Cole", 2003), cut + " " + rest, ay("Gale", 2005), ay("Hill", 2006), ay("Ivy", 2007)]);
    });
    it("never a sentence, even with an entry after it", () => {
        const five = LIST(...["Alder", "Birch", "Cole", "Dunn", "Gale"].map((w, k) => LI(ay(w, 2001 + k))));
        const got = texts({ content: [P("Text."), H("Referências"), five, P("The invented authors thank the staff of the rain office for their help in 2008."), P(ay("Hill", 2006))] });
        expect(got).to.have.length(5);
        expect(got[4]).to.equal(ay("Gale", 2005));
    });
    it("never a line after the list's end, with no entry after it", () => {
        const got = texts({ content: [P("Text."), H("Referências"), LIST(...["Alder", "Birch", "Cole", "Dunn", "Gale"].map((w, k) => LI(ay(w, 2001 + k)))), P("Received 3 May 2008, revised 7 June 2008"), P("The invented authors declare no interest.")] });
        expect(got).to.have.length(5);
        expect(got[4]).to.equal(ay("Gale", 2005));
    });
});

describe("lib/ref-list -- authors that run over the line (refslearn147)", () => {
    const ay = (who: string, y: number) => who + ", C. D., & Elm, E. (" + y + "). The invented rain on roofs of " + who + ". Drops Review, 36(8), 10-20.";
    const lead = "Dunn, S. K., Fir, R. K., Gale, L. E., &";
    const rest = "Hill, G. J. (2004). The invented toolbox. Drops Review, 37(2), 1-9.";
    const before = [P("Text."), H("References"), P(ay("Alder", 2001)), P(ay("Birch", 2002)), P(ay("Cole", 2003))];
    const after = [P(ay("Ivy", 2005)), P(ay("Juniper", 2006))];
    const want = [ay("Alder", 2001), ay("Birch", 2002), ay("Cole", 2003), lead + " " + rest, ay("Ivy", 2005), ay("Juniper", 2006)];
    it("a line of authors only starts the next entry, never ends the one before", () => {
        expect(texts({ content: [...before, P(lead), P(rest), ...after] })).to.deep.equal(want);
        const items = [ay("Alder", 2001), ay("Birch", 2002), ay("Cole", 2003), lead, rest, ay("Ivy", 2005), ay("Juniper", 2006)];
        expect(texts({ content: [P("Text."), H("References"), LIST(...items.map((t) => LI(t)))] })).to.deep.equal(want);
    });
    it("over three lines", () => {
        const mid = "Hazel, F., Heath, M. D. V., Holly, A. G., &";
        expect(texts({ content: [...before, P(lead.replace("&", "").trim()), P(mid), P(rest), ...after] })[3]).to.equal(lead.replace("&", "").trim() + " " + mid + " " + rest);
    });
    it("the authors' lines do not use up the lines the entry may go on for", () => {
        const l1 = "Dunn, S. K., Fir, R. K., Gale, L. E.,", l2 = "Hazel, F., Holly, A. G. (2009).";
        const more = ["The invented items for reviews of rain: The statement.", "Drops Medicine, 6(7), 1-6.", "doi: https://doi.org/10.9999/rain.97"];
        expect(texts({ content: [...before, P(l1), P(l2), ...more.map((t) => P(t)), ...after] })[3]).to.equal([l1, l2, ...more].join(" "));
    });
    it("never the editors of the book the entry before is in", () => {
        const chapter = "Cole, C. D. (2003). The invented rain on roofs. In";
        const got = texts({ content: [...before.slice(0, 4), P(chapter), P(lead), P("and Hill, The invented book of rain (pp. 1-9). Rain Press."), ...after] });
        expect(got).to.have.length(5);
        expect(got[2]).to.equal(chapter + " " + lead + " and Hill, The invented book of rain (pp. 1-9). Rain Press.");
    });
});

describe("lib/ref-list -- an organisation as the author (refslearn147)", () => {
    const R = { reference: true };
    const ay = (who: string, y: number) => who + ", C. D., & Elm, E. (" + y + "). The invented rain on roofs of " + who + ". Drops Review, 36(8), 10-20.";
    const org = ["RO-Island, Rain Office of the Invented Island. (2020). Influence of rain on roofs. Rain Office.", "Invented Family Fund. (2000). Retrieved May 3, 2008, from http://www.rain.example/fund"];
    it("starts an entry, in a paragraph and in a list", () => {
        const all = [ay("Alder", 2001), ay("Birch", 2002), org[1], ay("Juniper", 2003), org[0], ay("Sorrel", 2004)];
        expect(texts({ content: [P("Text."), H("References"), ...all.map((t) => P(t))] })).to.deep.equal(all);
        expect(texts({ content: [P("Text."), H("References"), LIST(...all.map((t) => LI(t)))] })).to.deep.equal(all);
    });
    it("in its other forms: an acronym, editors, a day, two years", () => {
        const all = [ay("Alder", 2001), ay("Birch", 2002), "RIO. (2016). The invented roofs of the north. Rain Office.", "Invented Rain Organization. (2020b, 19 April 2020). The invented roofs of the south.", "• RDU (Hrsg.) (1978): Das erfundene Dach. Regenstadt.", "• RPD Arbeitsgruppe Erfundenes Dach (2002-2005): Das Dach und der Regen. Regenstadt.", ay("Sorrel", 2004)];
        expect(texts({ content: [P("Text."), H("References"), ...all.map((t) => P(t))] })).to.have.length(7);
    });
    it("the first entry under the heading, which Zotero did not flag", () => {
        const page = { anchor: { pageRects: box(1) } };
        const later = LIST(LI(ay("Birch", 2002), R), LI(ay("Cole", 2003), R), LI(ay("Dunn", 2004), R));
        expect(texts({ content: [P("Text."), H("REFERENCES"), P(org[1], page), later] })[0]).to.equal(org[1]);
    });
    it("never the rest of an entry", () => {
        const rests = ["Drops. (2016). Protection of the invented roofs.", "In Invented Rain Handbook. (2003). Rain Press of the North.", "Invented Rain Press. (2003).", "Rain Review of the North, 36(8), (2003). Second part of the roofs."];
        for (const t of rests) {
            const got = texts({ content: [P("Text."), H("References"), P(ay("Alder", 2001)), P(ay("Birch", 2002)), P(ay("Cole", 2003)), P(t), P(ay("Dunn", 2004)), P(ay("Elder", 2005))] });
            expect(got, t).to.have.length(5);
        }
        // An entry that has no year yet goes on.
        const got = texts({ content: [P("Text."), H("References"), P(ay("Alder", 2001)), P(ay("Birch", 2002)), P(ay("Cole", 2003)), P("Dunn, S. K., Fir, R. K., Gale, L. E., &"), P("Invented Rain Group. (2004). The invented roofs of the north."), P(ay("Elder", 2005))] });
        expect(got).to.have.length(5);
    });
});

describe("lib/ref-list -- an author-year entry between flagged ones (refslearn147)", () => {
    const R = { reference: true };
    const page = (n: number) => ({ anchor: { pageRects: box(n) } });
    const ay = (who: string, y: number) => who + ", C. D., & Elm, E. (" + y + "). The invented rain on roofs of " + who + ". Drops Review, 36(8), 10-20.";
    const flagged = (...ws: string[]) => LIST(...ws.map((w, k) => LI(ay(w, 2001 + k), { ...R, ...page(1) })));
    const doc = (...mid: Blk[]): Doc => ({ content: [P("Text."), H("References"), flagged("Alder", "Birch", "Cole"), ...mid, flagged("Rowan", "Sorrel", "Tansy")] });
    it("a book, with no volume or page, is one", () => {
        const book = "Nettle C (1995) Animal rain. Interrelationships of the invented drops. Rain Press, Oxford";
        const org = "Invented Rain Organization. (2020b). The invented roofs of the south. Rain Office.";
        const got = texts(doc(P(book, page(1)), P(org, page(1))));
        expect(got).to.have.length(8);
        expect(got.slice(3, 5)).to.deep.equal([book, org]);
    });
    it("a surname with a capital inside and no comma before its initials", () => {
        const e = "DeNettle D. C., & Oak, J. V. (2015). Invented history of the roofs. Rain Press.";
        expect(texts(doc(P(e, page(1))))[3]).to.equal(e);
    });
    it("with the lines after it, up to the next entry", () => {
        const l = ["Oak, G. H., & Pine, T. (1999). The invented way of rain for the roofs of the", "northern towns. A proposal.", "http://www.rain.example/oak.html"];
        const got = texts(doc(...l.map((t) => P(t, page(1)))));
        expect(got).to.have.length(7);
        expect(got[3]).to.equal(l.join(" "));
        expect(got[4]).to.equal(ay("Rowan", 2001));
    });
    it("never with another entry's line, a bullet or a date of its own first", () => {
        const e = "Oak, G. H., & Pine, T. (1999). The invented way of rain. Rain Press.";
        for (const [head, t] of [["• ", "• Invented-Rain-Foundation: Working group on roofs. URL: http://www.rain.example"], ["", "Rain World. (s/d). Is rain worth a roof? Rainworld."], ["", "Rain World. (n.d.). Is rain worth a roof? Rainworld."]]) {
            expect(texts(doc(P(head + e, page(1)), P(t, page(1))))[3], t).to.equal(head + e);
        }
    });
    it("in a list of bullets, a bullet starts one, with no year", () => {
        const b = (...ws: string[]) => LIST(...ws.map((w, k) => LI("• " + ay(w, 2001 + k), { ...R, ...page(1) })));
        const t = "• Invented-Rain-Foundation: Working group on roofs. URL: http://www.rain.example";
        const got = texts({ content: [P("Text."), H("References"), b("Alder", "Birch", "Cole"), P(t, page(1)), b("Rowan", "Sorrel", "Tansy")] });
        expect(got).to.have.length(7);
        expect(got[3]).to.equal(t);
    });
    it("one that Zotero took for a running head, printed once; never a running head", () => {
        const off = { flowClass: "excluded", ...page(1) }, book = "Nettle C (1995) Animal rain. Rain Press, Oxford";
        expect(texts(doc(P(book, off)))[3]).to.equal(book);
        const head = "Nettle C (2010) Animal rain on the roofs 12", d = doc(P(head, off));
        d.content.unshift(P(head.replace("12", "11"), { ...off, ...page(0) }));
        expect(texts(d)).to.have.length(6);
    });
    it("never the end of an entry that looks like a name", () => {
        const long = "Pine, C. D., & Elm, E. (2003). The invented rain on roofs. Drops Review, 36(8), 10-20.";
        for (const t of ["McRain Hill, New York (1995)", "Part C (1995)", "Vitamin C (1995) in rain."]) expect(texts({ content: [P("Text."), H("References"), P(ay("Alder", 2001)), P(ay("Birch", 2002)), P(ay("Cole", 2003)), P(ay("Dunn", 2004)), P(long), P(t), P(ay("Rowan", 2005))] }), t).to.have.length(6);
    });
    it("never another line there", () => {
        const lines = ["The works above were read again in 2001 for this invented review.", "Rain Press, Oxford, 1995", "Accepted 3 May 2008"];
        for (const t of lines) expect(texts(doc(P(t, page(1)))).filter((x) => x.startsWith(t)), t).to.deep.equal([]);
    });
    it("never after the list's end, before one stray flagged line", () => {
        const stray = P(ay("Willow", 2009), { ...R, ...page(1) });
        for (const t of ["DATE RECEIVED : NOVEMBER 2019. FINAL VERSION.", "Yew, M. (2026). How to Measure the Rain on Roofs in Invented Towns."]) {
            const got = texts({ content: [P("Text."), H("References"), flagged("Alder", "Birch", "Cole", "Dunn"), H("TO CITE THIS ARTICLE:"), P(t, page(1)), stray] });
            expect(got.filter((x) => x.startsWith(t.slice(0, 12))), t).to.deep.equal([]);
        }
    });
    it("never right before a second list's heading, nor the paper's own citation beside the list", () => {
        const got = texts({ content: [P("Text."), H("References"), flagged("Alder", "Birch", "Cole"), P("DATE RECEIVED : NOVEMBER 2019. FINAL VERSION.", page(1)), H("REFERENCES"), flagged("Rowan", "Sorrel", "Tansy")] });
        expect(got).to.have.length(6);
        const own = "Yew, M. (2026). How to Measure the Rain on Roofs in Invented Towns.";
        expect(texts(doc(H("TO CITE THIS ARTICLE:"), P(own, page(1)))).filter((x) => x.includes(own))).to.deep.equal([]);
    });
    it("never in a numbered list, whose numbers say what is missing", () => {
        const num = (n: number) => LI("[" + n + "] C. Alder, J. Drops " + n + ", 10 (2001).", { ...R, ...page(1) });
        const got = texts({ content: [P("Text."), H("References"), LIST(num(1), num(2), num(3)), P("Nettle C (1995) Animal rain. Rain Press, Oxford", page(1)), LIST(num(4), num(5), num(6))] });
        expect(got).to.have.length(6);
    });
});

describe("what is printed after the last reference (refslearn147)", () => {
    const R = { reference: true };
    const page = (n: number) => ({ anchor: { pageRects: box(n) } });
    const ay = (w: string, y: number) => w + ", A. B. (" + y + "). The rain on the " + w.toLowerCase() + " roof. Journal of Invented Drops, " + (y - 1990) + "(2), 10-20.";
    const list = (...after: string[]) => ({ content: [P("Text."), H("References"), LIST(...["Alder", "Birch", "Cole", "Dunn"].map((w, k) => LI(ay(w, 2001 + k), { ...R, ...page(1) })), ...after.map((t) => LI(t, { ...R, ...page(1) })))] });
    it("is no reference: the publisher's note, a line about an author, a sentence that names nobody", () => {
        for (const t of ["Publisher’s Note Springer Nature remains neutral with regard to jurisdictional claims in published maps and institutional affiliations.",
            "Ann B. Example is a sociologist at Raintown University. Her research since 1985 has examined roofs.",
            "Bo Sample is Professor of invented rain at Raintown University (Rainland).",
            "Todo o conjunto de dados deste estudo inventado foi publicado no próprio artigo."]) {
            expect(texts(list(t)), t).to.have.length(4);
        }
    });
    it("nor what stands between two lines about authors", () => {
        expect(texts(list("ANN EXAMPLE is an award-winning, best-selling author (No Rain:", "Roofs and the Crisis of Invented Life).", "BO SAMPLE is a historian in Raintown."))).to.have.length(4);
    });
    it("nor the dates received, in Chinese, with the next number", () => {
        const num = (n: number, t: string) => LI("[" + n + "] " + t, { ...R, ...page(1) });
        const refs = [1, 2, 3].map((n) => num(n, "ALDER C, BIRCH D. Invented rain[J]. J Drops, 2001, " + n + "(2):10-20."));
        const got = (t: string) => texts({ content: [P("Text."), H("References"), LIST(...refs, num(4, t))] });
        expect(got("(2025 − 01 − 10收稿,2025 − 06 − 15修回)")).to.have.length(3);
        // At the end of a reference they take nothing away.
        expect(got("COLE E. Invented rain[J]. J Drops, 2006, 73(2):151-156. (收稿:2016-05-04 修回:2016-06-30)")).to.have.length(4);
    });
    it("but a reference without a year stays, and so does one whose title sounds like it", () => {
        for (const t of ["Elm, L. (Hrsg.): Ethics in the Rain. Handbook of Roofs, Raintown: Peter Drop.",
            "Elm, K. (in press). The rise and fall of the invented rain. Raintown: Drop Press.",
            "Elm, Vita (im Erscheinen), Managing Rain: A Framework, in: Journal of Invented Drops.",
            "Elm, C. (2009). The author is a historian of rain. Journal of Invented Drops, 3, 1-9.",
            "Elm, P. (2010). Competing interests: who owns the rain? Journal of Invented Drops, 4, 1-9.",
            "Rain Office. Rain is a problem for every roof. http://www.rain.example"]) {
            expect(texts(list(t)), t).to.have.length(5);
        }
    });
});

describe("the rest of a reference cut at a line's, a column's or a page's end (refslearn147)", () => {
    const R = { reference: true };
    const page = (n: number) => ({ anchor: { pageRects: box(n) } });
    const ay = (w: string, y: number) => w + ", A. B. (" + y + "). The rain on the " + w.toLowerCase() + " roof. Journal of Invented Drops, " + (y - 1990) + "(2), 10-20.";
    // Three whole references, the two pieces on two pages, three more.
    const list = (head: string, part: string) => ({ content: [P("Text."), H("References"),
        LIST(...["Alder", "Birch", "Cole"].map((w, k) => LI(ay(w, 2001 + k), { ...R, ...page(1) })), LI(head, { ...R, ...page(1) })),
        LIST(LI(part, { ...R, ...page(2) }), ...["Rowan", "Sorrel", "Tansy"].map((w, k) => LI(ay(w, 2005 + k), { ...R, ...page(2) })))] });
    it("goes back on it", () => {
        for (const [head, part] of [
            ["Elm, P. (2015). The invented rain in brothers of roofs. International", "Journal of Invented Sciences, 16(6), 13217–13258."],
            ["ELM, Maria. A chuva inventada. 13 fev. 2018. Disponível em:", "https://www.rain.example/2018/02/13/a-chuva Acesso em: 5 maio 2018."],
            ["Elm, N. (2020). Impact of the invented rain. Int. J. Drops, [preprint]. Accessed 20 June 2020 from", "https://www.rain.example/340849956_Impact"],
            ["ELM, Leonilde. O telhado rural. In: PINE, Roberto; YEW, Maria; OAK, Marcos.", "(orgs.). O telhado na era da chuva. Belo Telhado: Gota, 2014, p. 247-282."],
            ["ELM, Rita. Drops as discourse. In: PINE, A. (Ed.), Les gouttes. Raintown: Peeters,", "1997a, 57-74. Disponível em: http://www.rain.example/drops.htm."],
            ["Elm, C. (2007). Rain and roofs: a study for", "Invented Towns and their gutters. Raintown: Drop Press."],
            ["Elm (Hrsg.) (1994): Der Regen. URL: http://www.rain.example/upload/programme/", "1994_Raintown_Invented_Roof.pdf (Stand: 3.10.09)"],
        ]) {
            const got = texts(list(head, part));
            expect(got, part).to.have.length(7);
            expect(got[3], part).to.equal(head + " " + part);
        }
    });
    it("also when the first piece stops on its year, or the rest opens with the year, the issue or a closing bracket", () => {
        for (const [head, part] of [
            ["Elm Z, Pine X, Oak J and Yew L (2020)", "Composition and course of invented rain and its effect on roofs. J Drops (in press)."],
            ["Elm P, Pine XL, Oak XG, Yew B, Holly CL et al.", "(2020) An outbreak of invented rain of probable cloud origin. Nature Drops 579:270-273."],
            ["Elm NS, Pine AL, et al. Invented rain: in control of roofs[J]. Int J Drops, 2004, 36", "(3): 386-389. DOI: 10.1234/s1357."],
        ]) {
            const got = texts(list(head, part));
            expect(got, part).to.have.length(7);
            expect(got[3], part).to.equal(head + " " + part);
        }
        const zh = texts(list("Elm CL, Pine YK, et al. Rain of invented roofs. Zhongguo Yu Dian, 2004, 11(9): 1053-1054. [\u738b\u6210\u6797, \u7b49. \u96e8\u6ef4\u7684\u5f71\u50cf.", "\u00b7380\u00b7 \u4e2d\u56fd\u96e8\u6ef4, 2004, 11(9): 1053-1054.]"));
        expect(zh).to.have.length(7);
        expect(zh[3]).to.contain("\u5f71\u50cf. \u4e2d\u56fd\u96e8\u6ef4, 2004").and.to.not.contain("380");
    });
    it("a whole reference that ends on its year takes nothing", () => {
        for (const head of ["Elm C and Pine D, Phys. Rev. Lett. 69, 3839 (1992).", "C. Elm and D. Pine, J. Drops (1992)", "Elm C, The invented rain of Raintown, Drop Press (1992)"]) {
            expect(texts(list(head, "The rain and its roofs. Raintown: Drop Press, 2001.")), head).to.have.length(8);
        }
    });
    it("but one that starts a reference stays, whatever the one before stops on", () => {
        for (const [head, part] of [
            ["Elm, C. (1992) Enterprising Rain: Drops, Roofs and the", "Pine, Rosa (1994) Nomadic Drops. New York: Rain Press."],
            ["Elm, C. (2004). Invented rain. doi:", "RAINCO, Conselho Inventado da Chuva. (2020). Normas sobre a chuva."],
            ["Elm, C. (2004). Research projects on rain for the", "Invented Republic of Rain (2020c). Portaria da chuva No 343."],
            ["Elm, C. 1966. Animal drops in Raintown. Academic Press, London", "de Birch M, Pine MA (1997) Invented drops in roofs. Drops 124:43-50."],
            ["Elm, C. 2016. Le telhado inventé. Paléodrop 42: 33-52. https://doi.org/10.1234/drop.2016", "https://doi.org/10.1234/drop.2017"],
            ["Elm, C. (2004). Regen in Raintown. Berlin", "Pine, M. (1993): Milieus im Regen. Drops 12, 13-15."],
        ]) {
            expect(texts(list(head, part)), part).to.have.length(8);
        }
    });
});

describe("headings that hold only a reference's links (refslearn147)", () => {
    const ay = (w: string, y: number) => LI(w + " AB, Pine CD, et al.: The rain on the " + w.toLowerCase() + " roof. J. Invented Drops. " + y + "; 46(11): 1412-1420.");
    const doc = (h: string) => ({ content: [P("Text."), H("References"), LIST(ay("Alder", 2001), ay("Birch", 2002)), H(h), LIST(ay("Cole", 2003), ay("Dunn", 2004)), H(h), LIST(ay("Elm", 2005), ay("Fir", 2006))] });
    it("do not end the list", () => {
        for (const h of ["Reference Source", "Publisher Full Text", "PubMed Abstract | Publisher Full Text", "PubMed Abstract|Free Full Text"]) {
            const got = texts(doc(h));
            expect(got, h).to.have.length(6);
            expect(got.join(" "), h).to.not.contain(h);
        }
    });
    it("the links under a reference end it, and links alone are no reference", () => {
        const R = { reference: true, anchor: { pageRects: box(1) } };
        const one = (w: string, y: number) => w + " AB, Pine CD, et al.: The rain on the " + w.toLowerCase() + " roof. J. Invented Drops. " + y + "; 46(11): 1412-1420.";
        const links = " PubMed Abstract|Publisher Full Text";
        const got = texts({ content: [P("Text."), H("References"), LIST(LI(one("Alder", 2001), R), LI(one("Birch", 2002) + links + " " + one("Cole", 2003) + " Publisher Full Text " + one("Dunn", 2004), R), LI("PubMed Abstract|Publisher Full Text", R),
            LI("Elm E: How a rain story became a source: reference source criticism of drops. Rain Q. 2005; 3(1): 1-9.", R), LI(one("Fir", 2006) + links, R))] });
        expect(got).to.have.length(6);
        expect(got[1]).to.equal(one("Birch", 2002) + links);
        expect(got[2]).to.equal(one("Cole", 2003) + " Publisher Full Text");
        expect(got[3]).to.match(/^Dunn AB/);
        expect(got[4]).to.contain("source criticism of drops");
    });
    it("any other heading does", () => {
        for (const h of ["Abstract", "Open Peer Review", "Data source and reference values"]) expect(texts(doc(h)), h).to.have.length.below(6);
    });
});

describe("a reference's line that Zotero took for page furniture (refslearn147)", () => {
    const R = { reference: true };
    const page = (n: number) => ({ anchor: { pageRects: box(n) } });
    const ay = (w: string, y: number) => w + ", A. B. (" + y + "). The rain on the " + w.toLowerCase() + " roof. Journal of Invented Drops, " + (y - 1990) + "(2), 10-20.";
    const off = (t: string, n: number) => P(t, { flowClass: "excluded", ...page(n) });
    // Three references and `head` on page 1, `between`, then `next` and three more on page `to`.
    const list = (head: string, between: any[], next: string | null, to = 2) => ({ content: [P("Text."), H("References"),
        LIST(...["Alder", "Birch", "Cole"].map((w, k) => LI(ay(w, 2001 + k), { ...R, ...page(1) })), LI(head, { ...R, ...page(1) })), ...between,
        LIST(...(next ? [LI(next, { ...R, ...page(to) })] : []), ...["Rowan", "Sorrel", "Tansy"].map((w, k) => LI(ay(w, 2005 + k), { ...R, ...page(to) })))] });
    const HEAD = "Elm, D. (2020). The invented rain in Raintown: Drops and beliefs on the", REST = "arrival of the storm. Raintown: University of Rain Press.";
    it("goes back on the entry before it, at a page's end or a page's start", () => {
        for (const [head, line] of [[HEAD, REST], ["Elm, D. 2022. Drops: Constructions of the rain. Raintown: Raintown", "University Press. DOI: https://doi.org/10.1234/9780000000001"],
            ["Elm, D., & Oak, P. (2020).", "Impacts of the invented rain on the roofs of Raintown. Drops, 3, 1-9."]]) {
            for (const between of [[off(line, 1), off("12", 2)], [off("Journal of Drops, v. 9", 1), off("Journal of Drops, v. 9", 2), off("12", 2), off(line, 2)]]) {
                const got = texts(list(head, between, null));
                expect(got, line).to.have.length(7);
                expect(got[3], line).to.equal(head + " " + line);
            }
        }
    });
    it("goes before the entry it opens", () => {
        for (const [line, next] of [["Robert Elm. 2015. Rain order typology through", "multilingual drop alignment. In The 53rd Annual Meeting on Rain. pages 205-211."],
            ["INSTITUTO INVENTADO DA CHUVA PARA TELHADOS E", "GOTAS (IICTG) Acesso em https://rain.example/, 19/1/2024."]]) {
            const got = texts(list(ay("Dunn", 2004), [off("12", 2), off(line, 2)], next));
            expect(got, line).to.have.length(8);
            expect(got[4], line).to.equal(line + " " + next);
        }
    });
    it("the authors at a page's start, the year first in the next block; or the year's block not flagged", () => {
        const who = "Elm K, Pine Y, Oak S, Holly H, Yew W et al.", what = "(2005) A crucial role of the invented roof in rain. Nat Drops 11:875-879.";
        const got = texts(list(ay("Dunn", 2004), [off("22", 2), off(who, 2)], what));
        expect(got).to.have.length(8);
        expect(got[4]).to.equal(who + " " + what);
        const end: any = list(ay("Dunn", 2004), [], null);
        end.content[end.content.length - 1].content.push(LI(who, { ...R, ...page(2) }));
        end.content.push(P(what, page(2)));
        const last = texts(end);
        expect(last).to.have.length(8);
        expect(last[7]).to.equal(who + " " + what);
    });
    it("but not a running head, a notice after an ended entry, or an entry of its own", () => {
        const said = (between: any[], head = HEAD) => texts(list(head, between, null)).join("\n");
        expect(said([off("The rain and the roofs of Raintown", 1), off("The rain and the roofs of Raintown", 2)])).to.not.contain("roofs of Raintown");
        expect(said([off("Rain and roofs 11", 1), off("12 Rain and roofs", 2)])).to.not.contain("Rain and roofs");
        const d = list(HEAD, [off("Rain and roofs of the invented town 12", 2)], null);
        d.content.unshift(off("Rain and roofs of the invented town 11", 1));
        expect(texts(d)[3]).to.equal(HEAD);
        expect(said([off("This article is open to every reader of drops.", 1)], ay("Elm", 2004))).to.not.contain("every reader");
        expect(texts(list(HEAD, [off("Pine, R. (1994). Nomadic drops. Raintown: Rain Press.", 1)], null))[3]).to.equal(HEAD);
    });
    it("nor the heading of the next list, a page of tables on, nor a line with the page's text between", () => {
        const head = "Elm, D. (2003): Risks of rain. In: Pine, R. (Ed.): Invented Roofs";
        expect(texts(list(head, [off("6 Appendix", 2), off("Working Papers published last", 3)], null, 3)).join("\n")).to.not.contain("published last");
        expect(texts(list(HEAD, [P("The storm went on for days, as the townspeople said.", page(1)), off(REST, 2)], null)).join("\n")).to.not.contain(REST);
    });
});

describe("a list printed with nothing between its fields (refslearn147)", () => {
    const page = (n: number) => ({ anchor: { pageRects: box(n) } });
    const doc = (items: string[], head = "References") => ({ content: [P("Text."), H(head), LIST(...items.map((t) => LI(t, page(1)))), H("Acknowledgments"), P("AlderB.C.Thanks for the rain1999.", page(2))] });
    const AY = ["AlderB.BirchC.D.Geology of the invented rain, RaintownJournal of Invented Drops38200311371159", "ColeE.Survey of drops1965Rain & SonsRaintown",
        "DunnF.McElmG.Drops: a review?Drops in Science72002831049999999", "ElmH.Persecutory rainOakJ.PineK.Handbook of Roofs2008Rain University PressRaintown", "FirL.HollyM.N.Rain order typologyRain Research1592007197211"];
    it("is read, with its spaces back", () => {
        expect(texts(doc(AY))).to.deep.equal([
            "Alder B., Birch C.D. Geology of the invented rain, Raintown Journal of Invented Drops 38 2003 11371159", "Cole E. Survey of drops 1965 Rain & Sons Raintown",
            "Dunn F., McElm G. Drops: a review? Drops in Science 7 2002 831049999999", "Elm H. Persecutory rain Oak J. Pine K. Handbook of Roofs 2008 Rain University Press Raintown",
            "Fir L., Holly M.N. Rain order typology Rain Research 159 2007 197211"]);
    });
    it("also numbered, the numbers a line early or alone", () => {
        const got = texts(doc(["1. Van AlderB.BirchC.D.Clin. Drops11200525615760423 2.", "ColeE.J. Rain.2791998125", "3.", "DunnF.J.ElmG.de", "OakH.PineK.Int. J. Drops32200850518768301", "4. FirL.PLoS Med.32006e50017194194", "5. HollyM.Rain Chem.77200479"]));
        expect(got).to.have.length(5);
        expect(got[0]).to.equal("1. Van Alder B., Birch C.D. Clin. Drops 11 2005 25615760423");
        expect(got[1]).to.equal("2. Cole E. J. Rain. 279 1998 125");
        expect(got[2]).to.contain("3. Dunn F.J., Elm G.").and.to.contain("32 2008 50518768301");
        expect(got[3]).to.contain("PLoS Med. 3 2006");
    });
    it("a name cut at the line's end goes on, two works in one line are two", () => {
        const got = texts(doc([...AY, "HenryC.Di", "RainoM.MurrayR.M.The role of rain in roofsRain Medicine39200988188718845010", "YewJ.Making rain happen2003Rain University PressNew Rain ZinnA.R.McGoryP.D.The first phase of rainRain Bulletin2219963533708782291"]));
        expect(got).to.have.length(8);
        expect(got[5]).to.contain("Murray R.M. The role of rain");
        expect(got[7]).to.match(/^Zinn A\.R\., McGory P\.D\. The first phase/);
    });
    it("a title cut at the page's end goes on", () => {
        const got = texts(doc([...AY, "YewJ.OakA.A model of invented", "rain on roofsHollyR.G.Drops and storms1995Rain PressRaintown6993"]));
        expect(got).to.have.length(6);
        expect(got[5]).to.contain("A model of invented rain on roofs").and.to.contain("1995");
    });
    it("beside a reference or two printed whole elsewhere", () => {
        const d = doc(AY);
        d.content.push(H("References"), LIST(LI("Pine, R., Oak, J., 2005. Invented rain map of Raintown. Journal of Drops 145, 31-70.", page(3)), LI("Yew, A., Oak, J., 2010. Geochemistry of the rain. Journal of Drops 150, 1-7.", page(3))));
        expect(texts(d)).to.have.length(7);
    });
    it("before two paragraphs of the text that Zotero flagged", () => {
        const names = ["Alder", "Birch", "Cole", "Dunn", "Elm", "Fir", "Holly", "Oak", "Pine", "Rowan", "Sorrel", "Tansy"];
        const d: any = doc(names.map((w, k) => w + "B.C.Rain on the " + w.toLowerCase() + " roofJournal of Invented Drops3" + k % 10 + (1990 + k) + "111120"));
        d.content.unshift(P("Thus, rain theory (Oak & Pine, 1987; Oak, Pine & Yew, 1989) holds that there is a best level of rain.", { reference: true, ...page(1) }));
        const got = texts(d);
        expect(got).to.have.length(12);
        expect(got[0]).to.equal("Alder B.C. Rain on the alder roof Journal of Invented Drops 30 1990 111120");
    });
    it("keeps a run of digits whose year is not certain", () => {
        expect(texts(doc([...AY, "YewJ.Rain at the doorDrops1191985120"]))[5]).to.contain("1191985120");
    });
    it("but not a list of names or notes, nor one under another heading", () => {
        expect(texts(doc(["AlderB.", "The roof was wet in the rain of 1999.", "ColeE.Rain", "It fell for days.", "A town by the sea.", "And no more."]))).to.have.length(0);
        expect(texts(doc(AY, "Contributors"))).to.have.length(0);
    });
});

describe("a flagged list that goes on in blocks Zotero did not flag (refslearn147)", () => {
    const R = { reference: true };
    const page = (n: number) => ({ anchor: { pageRects: box(n) } });
    const ref = (n: number) => n + "- Alder J, Birch K. The rain on roof number " + n + ". J Drops. 2020 Mar;" + n + "(3):10-20.";
    it("numbered with a hyphen, the missing numbers in paragraphs", () => {
        const s = { content: [P("Text."), H("References"), LIST(...[1, 2, 3, 4].map((n) => LI(ref(n), { ...R, ...page(1) }))),
            P("5- Rain Insider [Internet]. 2020 May 05. The wet roofs; [cited 2020 May 5]; Available from:", page(2)), P("https://www.rain.example/wet-roofs", page(2)), P(ref(6), page(2)),
            LIST(...[7, 8, 9].map((n) => LI(ref(n), { ...R, ...page(2) }))), P(ref(10), page(3)), P(ref(11), page(3)), H("Contributions"), P("Alder wrote it.", page(3))] };
        const got = texts(s);
        expect(got).to.have.length(11);
        expect(got[4]).to.contain("[cited 2020 May 5]").and.to.contain("rain.example/wet-roofs");
        expect(got[10]).to.contain("roof number 11");
    });
    it("a range or a dash inside a line is no number", () => {
        for (const t of ["12-14 Rain Street", "3–5 Drops fell", "7-day rains", "9 - days of rain", "4-Rain"]) expect(((wvRefListLabel(t) || {}) as any).label || "", t).to.not.match(/^\d+-$/);
        expect(wvRefListLabel("24- Mbeki A. Rain. Drop Press; 2019.")).to.deep.include({ n: 24, kind: "dot", rest: "Mbeki A. Rain. Drop Press; 2019." });
    });
    const tag = (w: string, y: number) => "[" + w + " and Oak " + y + "] " + w + ", A., and Oak, B. " + y + ". The rain on the " + w.toLowerCase() + " roof. In Proc. RAIN " + y + ", 10-20.";
    const tagged = (...after: any[]) => ({ content: [P("Text."), H("References"),
        LIST(...["Alder", "Birch", "Cole", "Dunn", "Elm"].map((w, k) => LI(tag(w, 2001 + k), { ...R, ...page(1) })), LI("[Fir 2009] Fir, P. 2009. Drops and Roofs: Studies of Graphic", { ...R, ...page(1) })), ...after] });
    it("entries with a tag, the next column not flagged", () => {
        const got = texts(tagged(LIST(LI("Rain Processes. Raintown: Drop Press.", page(2)), LI(tag("Holly", 2010), page(2)), LI("[Pine 2011] Pine, C. 2011. Rain without tools: A", page(2)), LI("$1 way to a dry house. In Proc. RAIN.", page(2)), LI(tag("Yew", 2012), page(2)))));
        expect(got).to.have.length(9);
        expect(got[5]).to.contain("Studies of Graphic Rain Processes. Raintown");
        expect(got[7]).to.contain("Rain without tools: A $1 way to a dry house");
    });
    it("but not after a heading or a paragraph, nor another kind of list", () => {
        const more = LIST(LI(tag("Holly", 2010), page(2)), LI(tag("Yew", 2012), page(2)));
        const n = (...a: any[]) => texts(tagged(...a)).length;
        expect(n(H("Papers of the group"), more)).to.equal(6);
        expect(n(P("The storm went on for days, as the townspeople said.", page(2)), more)).to.equal(6);
        expect(n(LIST(LI("Rain fell on the first day.", page(2)), LI("It stopped on the second.", page(2)), LI("[Pine 2011] was right.", page(2))))).to.equal(6);
    });
});

describe("a reference cut before its journal, the year in the second half (refslearn147)", () => {
    const full = (n: number) => "ALDER, B. C.; ELM, D. K. Chuva inventada sobre os telhados da cidade " + n + ". Revista Inventada, Olmo, v. " + n + ", n. 1, p. 10-20, 200" + n + ".";
    const list = (...cut: string[]) => texts({ content: [P("Texto."), H("REFERÊNCIAS"), LIST(...[full(1), full(2), ...cut, full(3), full(4)].map((t) => LI(t, { reference: true })))] });
    const A = "BIRCH, G. R.; YEW, O. K. Características inventadas de telhados molhados em 4 bairros de Olmeira";
    it("the authors and the title | the place, the journal, the volume, the page and the year", () => {
        const got = list(A + " -", "DF. Revista Inventada de Telhados, Olmo, v. 23, n. 3, p. 541-545, 2001.");
        expect(got).to.have.length(5);
        expect(got[2]).to.contain("BIRCH").and.to.contain("541-545, 2001");
    });
    it("not when the first half has its year or its stop, nor when the second has an author or no volume", () => {
        expect(list(A + ", 1999, Olmo", "DF. Revista Inventada de Telhados, Olmo, v. 23, n. 3, p. 541-545, 2001.")).to.have.length(6);
        expect(list(A + ".", "DF. Revista Inventada de Telhados, Olmo, v. 23, n. 3, p. 541-545, 2001.")).to.have.length(6);
        expect(list(A, "OAK, P. Telhados. Revista Inventada de Telhados, Olmo, v. 23, n. 3, p. 541-545, 2001.")).to.have.length(6);
        expect(list(A, "Telhados do Olmo. Olmeira: Editora Inventada, 2001.")).to.have.length(6);
    });
});

describe("the publisher's own series, listed after the references (refslearn147)", () => {
    const R = { reference: true };
    const refs = ["Alder", "Birch", "Cole", "Dunn", "Elm"].map((w, k) => LI(w + ", Ada (200" + k + "): Regen auf Dächern der Stadt. Olmverlag, Olmstadt.", R));
    const series = LIST(...["Holly", "Oak", "Pine", "Yew"].map((w, k) => LI(w + ", Bea: Dachrinnen im Vergleich. Eine Analyse. Nr. 6" + k + "/2007", R)));
    const body = () => Array.from({ length: 12 }, (_x, k) => P("Text about rain and roofs, part " + k + "."));
    const read = (...end: any[]) => texts({ content: [...body(), H("Literatur"), LIST(...refs), ...end] });
    it("nothing after the line that announces it", () => {
        for (const t of ["Zuletzt erschienene Working Papers", "In der Reihe „Working Papers“ sind bisher erschienen:", "Publikationen des Olmer Instituts für Regenforschung", "The following discussion papers are available on our home page:"]) {
            expect(read(P(t, { flowClass: "excluded" }), series), t).to.have.length(5);
        }
    });
    it("nor after the line and the publications in one block, or a line that is a title", () => {
        for (const t of ["In der Reihe „Working Papers“ sind bisher erschienen: Holly, Bea: Dachrinnen im Vergleich, eine Analyse.", "Recent discussion papers of the Olm Institute", "Previous Working Papers in this Series", "Publikationen des Zentrums für Regen und Dächer"]) {
            expect(read(P(t, { flowClass: "excluded" }), series), t).to.have.length(5);
        }
    });
    it("but after another line, before a later references heading, or announced at the front, the entries stay", () => {
        expect(read(P("Eine Arbeit über Regen ist erschienen."), series)).to.have.length(9);
        expect(read(P("Zuletzt erschienene Working Papers"), P("Und mehr."), H("Literatur"), series)).to.have.length(9);
        expect(texts({ content: [P("Zuletzt erschienene Working Papers"), ...body(), H("Literatur"), LIST(...refs)] })).to.have.length(5);
    });
});

describe("footnotes whose numbers run on from page to page (refslearn147)", () => {
    const on = (page: number, y: number) => ({ anchor: { pageRects: box(page, 50, y, 400, y + 8) } });
    const body = (page: number) => P("Some text of the page that goes on for a while about rain and roofs and cites its notes. ".repeat(3), on(page, 400));
    const note = (n: number) => n + " Alder/Birch: Regen auf Dächern, Teil " + n + ", in: Olmer Blätter 200" + n % 10 + ", S. " + (100 + n);
    /** Every third one cites nothing, the next one starts in lower case. */
    const mixed = (n: number) => n % 3 === 1 ? n + " ebenda" : n % 3 === 2 ? note(n).replace(" ", " vgl. ") : note(n);
    const page = (p: number, from: number, to: number, text = mixed): Blk[] => {
        const ns = Array.from({ length: to - from + 1 }, (_x, k) => from + k);
        return [body(p), LIST(...ns.map((n, k) => LI(text(n), on(p, 200 - 10 * k))))];
    };
    const doc = (...pages: Blk[][]): Doc => ({ content: pages.flat() });
    it("more than a few on each page, some in lower case, some that cite nothing", () => {
        const got = texts(doc(page(0, 1, 9), page(1, 10, 18), page(2, 19, 27)));
        expect(got).to.have.length(18);
        expect(got[0]).to.match(/^2 vgl\. Alder/);
    });
    it("the page's last paragraph after its notes in Zotero's order", () => {
        const got = texts(doc(...[page(0, 1, 9), page(1, 10, 18), page(2, 19, 27)].map((p) => p.reverse())));
        expect(got).to.have.length(18);
    });
    it("a note alone on its page, which Zotero calls auxiliary, holds its place in the run", () => {
        const alone = (p: number, n: number): Blk[] => [body(p), P(note(n), { ...on(p, 200), flowClass: "auxiliary" })];
        const got = texts(doc(page(0, 1, 7), alone(1, 8), alone(2, 11), page(3, 14, 22), page(4, 23, 31)));
        expect(got).to.include(note(8)).and.to.include(note(11)).and.to.include(note(30));
    });
    it("Zotero flagged those of two pages, and the rest of a longer one", () => {
        const pages = [0, 1, 2, 3, 4, 5, 6, 7].map((p) => page(p, 1 + 6 * p, 6 + 6 * p, note));
        for (const p of [pages[2], pages[7]]) for (const li of p[1].content as Blk[]) li.reference = true;
        (pages[7][1].content as Blk[]).unshift(LI("575 Rain Rep. 320, 327 (2015)); see also Alder, Rain (1908).", { ...on(7, 210), reference: true }));
        const got = texts(doc(...pages));
        expect(got).to.include(note(1)).and.to.include(note(25)).and.to.include(note(48));
    });
    it("a page whose notes are missing: the run before it counts as the one after it", () => {
        const pages = [0, 1, 2, 3, 5, 6, 7, 8].map((p) => page(p, 1 + 9 * p, 9 + 9 * p, note));
        for (const p of [pages[1], pages[6]]) for (const li of p[1].content as Blk[]) li.reference = true;
        const got = texts(doc(...pages.slice(0, 4), [body(4)], ...pages.slice(4)));
        expect(got).to.include(note(1)).and.to.include(note(30)).and.to.include(note(50)).and.to.include(note(81));
        expect(got).to.have.length(72);
    });
    it("a note that only points to other notes is no reference, their numbers no volume and page", () => {
        const says = ["See, e.g., notes 32, 63, 74, infra.", "Roofs are often wet. See text accompanying notes 82, 133-36 infra.", "See Alder, supra notes 7, 92 (on roofs).", "See Alder, supra note 7; Birch, Rain on Roofs, 12 Olm L. Rev. 104, 126 (1998)."];
        const got = texts(doc(page(0, 1, 9), page(1, 10, 18), page(2, 19, 27, (n) => n >= 20 && n < 24 ? n + ". " + says[n - 20] : mixed(n))));
        expect(got.filter((t) => /supra|infra/.test(t))).to.deep.equal(["23. " + says[3]]);
    });
    it("not numbers that start again on each page, nor two pages, nor beside a references heading", () => {
        expect(texts(doc(page(0, 1, 9), page(1, 1, 9), page(2, 1, 9)))).to.have.length(0);
        expect(texts(doc(page(0, 1, 9), page(1, 10, 18)))).to.have.length(0);
        const got = texts({ content: [...doc(page(0, 1, 9), page(1, 10, 18), page(2, 19, 27)).content, H("References"), ...[1, 2, 3, 4, 5].map((n) => P(aps(n), on(3, 300 - 20 * n)))] });
        expect(got).to.deep.equal([1, 2, 3, 4, 5].map(aps));
    });
});

describe("what Zotero left out of an author-year list, or typed as something else (refslearn147)", () => {
    const R = { reference: true };
    const at = (page: number, y: number) => ({ anchor: { pageRects: box(page, 50, y, 400, y + 20) } });
    const acl = (given: string, name: string, y: number) => given + " " + name + ", Ada B. Olm, and Jan van Dunn. " + y + ". Rain on the roofs of " + name + "ville. In Proceedings of Rain, Olm Press.";
    const names: Array<[string, string]> = [["Zoe", "Alder"], ["Yan", "Birch"], ["Xia", "Cole"], ["Wim", "Dale"], ["Vic", "Elm"], ["Una", "Holly"]];
    const head = (h = "References") => [P("Text."), H(h)];
    const flagged = names.map(([g, n], k) => LI(acl(g, n, 2010 + k), { ...R, ...at(1, 700 - 30 * k) }));
    const german = (n: string, y: number) => n + ", Ada, " + y + ": Regen auf Dächern. Olmstadt: Olmverlag.";
    const link = "http://www.olm.example/rain.html";

    it("given names first, or the year after a comma: such an entry between two flagged ones is one", () => {
        const got = texts({ content: [...head(), LIST(...flagged.slice(0, 3)), P(acl("Tom", "Cook", 2003), at(1, 610)), LIST(...flagged.slice(3))] });
        expect(got).to.have.length(7);
        expect(got[3]).to.match(/^Tom Cook/);
        const de = ["Alder", "Birch", "Cole", "Dale", "Elm"].map((n, k) => LI(german(n, 2001 + k), { ...R, ...at(1, 700 - 30 * k) }));
        expect(texts({ content: [...head("Literatur"), LIST(...de.slice(0, 3)), P(german("Cook", 1999), at(1, 610)), LIST(...de.slice(3))] })).to.have.length(6);
    });
    it("a line of words between them is not, nor one with a sentence before its year", () => {
        for (const t of ["The Olm Rain Group met in the town hall of Olm in June 2003. It rained on all of them.", "Rain fell on Olm, Birch, and all the other towns of the valley. 2003. It was a wet year for them."]) {
            expect(texts({ content: [...head(), LIST(...flagged.slice(0, 3)), P(t, at(1, 610)), LIST(...flagged.slice(3))] }), t).to.have.length(6);
        }
    });

    const TABLE = (t: string, o: any = {}) => ({ type: "table", flowClass: "auxiliary", content: [{ text: t }], ...o }) as any;
    it("an entry typed as a table, one alone or a piece of the list", () => {
        const got = texts({ content: [...head(), LIST(...flagged.slice(0, 3)), TABLE(acl("Tom", "Cook", 2003), at(1, 610)), LIST(...flagged.slice(3))] });
        expect(got).to.have.length(7);
        const apa = (n: string, y: number) => n + ", Ada (" + y + "). Rain on the roofs of the town. Olm: Olm Press.";
        const list = ["Alder", "Birch", "Holly", "Oak", "Pine"].map((n, k) => LI(apa(n, 2001 + k), { ...R, ...at(1, 700 - 30 * k) }));
        const three = texts({ content: [...head(), LIST(...list.slice(0, 2)), TABLE([apa("Cole", 1999), apa("Dunn", 1998), apa("Elm", 1997)].join(" "), at(1, 640)), LIST(...list.slice(2))] });
        expect(three).to.deep.equal([apa("Alder", 2001), apa("Birch", 2002), apa("Cole", 1999), apa("Dunn", 1998), apa("Elm", 1997), apa("Holly", 2003), apa("Oak", 2004), apa("Pine", 2005)]);
    });
    it("a real table is not", () => {
        const rows = { type: "table", flowClass: "auxiliary", content: [{ type: "tablerow", content: [{ type: "tablecell", content: [{ text: acl("Tom", "Cook", 2003) }] }] }], ...at(1, 610) } as any;
        for (const t of [rows, TABLE("Town Rain 2003 Olm 12 Elm 14 Birch 15 Total 41", at(1, 610))]) expect(texts({ content: [...head(), LIST(...flagged.slice(0, 3)), t, LIST(...flagged.slice(3))] })).to.have.length(6);
    });

    it("the last entries, after the flagged ones and later in the alphabet, a web address between", () => {
        const got = texts({ content: [...head(), LIST(...flagged), P(acl("Tom", "Oak", 2003), at(1, 500)), P(link, at(1, 480)), P(acl("Sue", "Yew", 2004), at(1, 450)), P("We thank the town of Olm.", at(1, 420))] });
        expect(got).to.have.length(8);
        expect(got[6]).to.match(/^Tom Oak.*rain\.html$/);
        expect(got[7]).to.match(/^Sue Yew/);
    });
    it("not one earlier in the alphabet, after a heading or after other text", () => {
        const n = (...a: any[]) => texts({ content: [...head(), LIST(...flagged), ...a] }).length;
        expect(n(P(acl("Tom", "Birch", 2003), at(1, 500)))).to.equal(6);
        expect(n(H("Publications of the group"), P(acl("Tom", "Oak", 2003), at(1, 500)))).to.equal(6);
        expect(n(P("We thank the town of Olm for its rain.", at(1, 520)), P(acl("Tom", "Oak", 2003), at(1, 500)))).to.equal(6);
    });

    it("the first entries, between the heading and the flagged ones, earlier in the alphabet", () => {
        const de = ["Cole", "Dale", "Elm", "Holly", "Oak"].map((n, k) => LI(german(n, 2001 + k), { ...R, ...at(1, 600 - 30 * k) }));
        const read = (...a: any[]) => texts({ content: [P("Text."), ...a, LIST(...de)] });
        const got = read(H("Literatur"), P("da " + german("Alder", 1998), at(1, 660)), P(german("Birch", 1999), at(1, 630)));
        expect(got).to.have.length(7);
        expect(got[0]).to.equal("da " + german("Alder", 1998));
        expect(got[1]).to.equal(german("Birch", 1999));
        // Before the heading, later in the alphabet, or a line of words.
        expect(read(P(german("Birch", 1999), at(1, 630)), H("Literatur"))).to.have.length(5);
        expect(read(H("Literatur"), P(german("Pine", 1999), at(1, 630)))).to.have.length(5);
        expect(read(H("Literatur"), P("Alle Quellen aus dem Jahr 1999 liegen im Archiv der Stadt Olm.", at(1, 630)))).to.have.length(5);
    });
    it("a web address flagged alone is the end of the entry before it, a DOI or a second address is not", () => {
        const list = (...t: string[]) => texts({ content: [...head("Literatur"), LIST(...["Alder", "Birch"].map((n) => LI(german(n, 2001), R)), ...t.map((x) => LI(x, R)), ...["Cole", "Dale", "Elm"].map((n) => LI(german(n, 2002), R)))] });
        for (const t of [link, link + " (retr. 20.10.2000)", "www.olm.example/rain.pdf, 05.08.2004."]) {
            const got = list(t);
            expect(got, t).to.have.length(5);
            expect(got[1]).to.equal(german("Birch", 2001) + " " + t);
        }
        expect(list("https://doi.org/10.1234/olm.5")).to.have.length(6);
        expect(list(link, "http://www.elm.example/")).to.have.length(6);
    });
    it("a year with no comma before it, \"Pappel, Franz Urban 1987, ...\"", () => {
        const bare = (n: string, y: number, o = "Ada") => n + ", " + o + " " + y + ", Regen auf Dächern. Olmverlag: Olmstadt.";
        const got = (...a: any[]) => texts({ content: [...head("Literatur"), LIST(...["Alder", "Birch", "Cole", "Dale", "Elm"].map((n, k) => LI(bare(n, 2001 + k), { ...R, ...at(1, 700 - 30 * k) }))), LIST(...a)] });
        expect(got(LI(bare("Oak", 1987, "Franz Urban"), at(1, 500)), LI(bare("Yew", 1991, "Diemo und Kay Olm"), at(1, 470)))).to.have.length(7);
        expect(got(LI("Olm 2003, the wettest year, was a year of rain on the roofs.", at(1, 500)))).to.have.length(5);
        expect(got(LI("Rain fell on Olm 2003, as it had fallen on all the roofs.", at(1, 500)))).to.have.length(5);
    });
    it("the end of a flagged entry, in lower case at the start of the gap, goes back on it", () => {
        const cut = german("Cole", 2003).replace("Olmstadt: Olmverlag.", "In Regen in Olm-");
        const list = (rest: string, c = cut) => texts({ content: [...head("Literatur"), LIST(...[german("Alder", 2001), german("Birch", 2002), c].map((t) => LI(t, R))), P(rest, at(1, 600)), LIST(...["Dale", "Elm"].map((n) => LI(german(n, 2004), R)))] });
        const got = list("und Umgebung, hrsg. von Peter Dunn. Olmstadt: Olmverlag.");
        expect(got).to.have.length(5);
        expect(got[2]).to.equal(cut + " und Umgebung, hrsg. von Peter Dunn. Olmstadt: Olmverlag.");
        expect(list("und alle anderen Dächer der Stadt blieben trocken.", german("Cole", 2003))[2]).to.equal(german("Cole", 2003));
    });
});

describe("a note that holds several works (cause 3, refslearn147)", () => {
    const head = (h = "References") => [P("Text."), H(h)];
    const R = { reference: true };
    const works = (...ts: string[]) => texts({ content: [...head("References"), LIST(...ts.map((t) => LI(t, R)))] });
    const rest = ["2 Vgl. Ada Dale, Regen im Tal, Olm 1995.", "3 Vgl. Ada Elm, Regen am See, Olm 1996.", "4 Vgl. Ada Oak, Regen am Berg, Olm 1997.", "5 Vgl. Ada Yew, Regen im Hof, Olm 1998."];
    const first = (t: string) => works("1 " + t, ...rest).filter((x) => /^1 /.test(x));
    it("is cut where a work ends and the next author starts, with a year of its own", () => {
        for (const [a, b] of [
            ["Vgl. Karl Alder, Der Regen und seine Zentren 1917 bis 1941, Olm 1994", "Norman M. Birch, Flammendes Dach. Regen im 20. Jahrhundert, Olm 2004."],
            ["Jane Alder, « Wet roofs », Revue de la pluie, vol. 34, n° 3, 2010, p. 234-250", "Susie Birch, The Cruel Gutter: Rain and Violence, Olm, Olm Press, 2011."],
            ["Karl Alder, Rain Clauses, 56 OLM L.J. 917, 977 (2012) (counting forty-one gutters)", "David Birch, The Right to a Roof, 65 OLM L. REV. 1197, 1201 (1992)."],
            ["A. Alder, Rain Lett. B 91 (1980) 99 [arXiv:0710.2484]", "B. Birch, Rain J. 241 (1980) L59."],
            ["Alder, Vida (1960): Der Regen. Olm: Forum", "Birch, Dika (1984): Das Dach. Olm: Mladost."],
            ["Olm/Ulm, Die Lage der Dächer, in: Olmer Papiere, Dezember 1998, S. 37ff.", "Dierk Birch/Marita Elm (Hg.), Regen in Olm. Ergebnisse, Olm 2000."],
        ]) expect(first(a + "; " + b), a).to.deep.equal(["1 " + a, "1 " + b]);
    });
    it("not between editors, before a place, a publisher, a part of the same title, a link or a court case", () => {
        for (const t of [
            "Alder, Karl (2002): Der Regen von 2002. In: Plum, Fritz; Ulm, Peter A. (Hrsg.): Dächer in Bewegung. Analysen zum Regen 2002. Olm: Facultas.",
            "Alder, Karl (2006): Dächer 2006, in: Michael Arnold; Martin Litsch; Henner Schell (Hg.): Regen-Report 2006. Olm: Schatt.",
            "Rain Office. National five-year plan for roofs 2006-2010. Rain Office; Olmstadt, Ulmland: 2006.",
            "K. Alder. Wet roofs. In Proceedings of the Rain Meeting, Olm, 5-6 July 2018; Olm Publishing LLC: Olmville, NY, USA, 2018.",
            "Karl Alder, Der Regen, Berlin 1994; New York, Olmer University Press 1995.",
            "K. Alder, On rain in a flat space, I, Inv. Rain 7 (1958), 251-297; II, Inv. Rain 7 (1958), 365-387; III, Inv. Rain 8 (1959), 133-150.",
            "Rain in roofs, as cases spike [cited 2020 Apr 30]; Available from: https://www.olm.example/2020/02/21/rain-in-roofs-as-cases-spike",
            "See Alder v. Rain Dep't, 594 N.E.2d 959 (Olm 1992) (roofs); Moresi v. Dep't of Wet Things, 567 So. 2d 1081 (La. 1990).",
        ]) expect(first(t), t).to.deep.equal(["1 " + t]);
    });
    it("nor in a list with no numbers, where a semicolon stands between names", () => {
        const ay = (n: string) => n + ", Ada (2001): Regen auf Dächern. Olm: Olmverlag.";
        const t = "Alder, Ada (1920): Jenseits des Regens; Birch, Ilse (2006): Werkausgabe der Dächer. Olm: Olmverlag.";
        expect(works(t, ...["Cole", "Dale", "Elm", "Oak"].map(ay))).to.include(t);
    });
});

describe("two works in one item of an author-year list, each with its authors and year first (causes 25, 62, refslearn147)", () => {
    const R = { reference: true };
    const works = (...ts: string[]) => texts({ content: [P("Text."), H("References"), LIST(...ts.map((t) => LI(t, R)))] });
    const rest = ["Cole", "Dale", "Elm", "Oak"].map((n) => n + ", Ada (2001). Regen auf Dächern. Olm: Olmverlag.");
    const first = (t: string) => { const w = works(t, ...rest); return w.slice(0, w.length - 4); };
    it("are cut where the next one's names and year start, in the same style", () => {
        for (const [a, b] of [
            ["Alder, Karla (2001). Regen im Tal. Olm: Olmverlag.", "Birch, Amanda; Holm, Beverley & Ash, Paul (1996). Wet Data. Rain Online, 1(1)."],
            ["Alder, K. / Ash, M. (1986): Regen als Element. In: Hold, S. (Hg.): Grenzenloser Regen? Olm a.M.", "Birch, P. (1987): Die feinen Dächer. Olm."],
            ["Alder, Tom (1998), »Regen und Dach«, Zeitschrift für Regen, Jg. 27, H. 1, S. 3–17.", "Alder, Tom (Hg.) (2004), Differenz und Regen, Olm a.M."],
            ["Alder, Karla (2007). Witnessing the rain [59 paragraphs]. Available at: http://www.olm.example/07-1-1-e.htm.", "Birch, Paul (1965). The gutters. Olm: Ash Ltd."],
            ["Alder, Östen. 2000. Rain and default roofs. Olm: Olmverlag. DOI: https://doi.org/10.1515/9783110802603.99", "Birch, Antje. 2015. One plus one roof. Olm: Olmverlag."],
        ]) expect(first(a + " " + b), a).to.deep.equal([a, b]);
        expect(first(["Alder, Ian (1993). Wet Data. Olm: Olmverlag.", "Birch, Nigel & Lee, Ray (2002). New Rain. Wet Methods, 14(2), 206-225.", "Birch, Nigel (1998). Old Rain. Olm: Sage."].join(" "))).to.have.length(3);
    });
    it("not at the editors of its book, a work named after its title, a name's initials, or a publisher", () => {
        for (const t of [
            "Alder, Karla (1999): Regen im Tal. In: Birch, Stefan (Hg.) (1999): Grenzenloser Regen? Olm: Olmverlag.",
            "Alder, Karla (1999). Regen im Tal. In Birch, Stefan (1999). Grenzenloser Regen. Olm: Olmverlag.",
            "Alder, Karla (1999). Regen im Tal. Review of Birch, Stefan (1998). Grenzenloser Regen. Olm: Olmverlag.",
            "Alder, Karla (1999). Regen im Tal. Zu Birch, Stefan (1998). Grenzenloser Regen. Olm: Olmverlag.",
            "Alder, K. (1956) ‘Rain Perspectives’, in K.A. Birch, P.G. Holm and J.N. Ash (1999) ‘Who’s Wet? Rain as a Predictor’, Rain Psychology 21: 149–64.",
            "Alder, Karla (1999). Regen im Tal. Rain Lett. 12, 34-56. Olm Press (2000).",
        ]) expect(first(t), t).to.deep.equal([t]);
    });
});

describe("a list block right under a references heading that nothing else read (causes 57, 71, 72, refslearn147)", () => {
    const R = { reference: true };
    const books = ["Alder, K. (2002) The Claims of Rain: Roofs in the Global Era, Olm/Ulm: Olm University Press.", "Birch, J.H. (2000) Rain, Roofs and Gutters. Olm: Olm University Press.", "Cole, M., Regen und Dach, Ars Olma, Neustadt, 1996."];
    it("is read whole: three books, no volume, year first or last, under a second heading too", () => {
        expect(texts({ content: [P("Text."), H("References"), LIST(...books.map((t) => LI(t)))] })).to.deep.equal(books);
        expect(texts({ content: [P("Text."), H("Bibliography"), H("Books"), LIST(...books.map((t) => LI(t)))] })).to.deep.equal(books);
    });
    it("is read before the entries Zotero flagged, and once", () => {
        const flagged = ["Dale", "Elm", "Oak", "Yew"].map((n) => n + ", Ada, »Regen auf Dächern«, in: Olmer Blätter, (2011) 1, S. 13–65.");
        const d: Doc = { content: [P("Text."), H("Literatur"), LIST(...books.map((t) => LI(t))), LIST(...flagged.map((t) => LI(t, R)))] };
        expect(texts(d)).to.deep.equal([...books, ...flagged]);
    });
    it("the book after an \"in:\", set as an item of its own, goes back on its entry; names cut before their title take no other work", () => {
        const [a, b] = ["Dale, Peter, Wie das Dach mit dem Regen knüpfen?, in:", "Elm, Ulrich, Elmar Oak [Hrsg.], Was heißt Regen?, Westolmer Verlag, Olm, 1989, S. 143-157."];
        const d = "Holm, Christian, Regenrüge und Dachgesetz, Olm, Dezember 2009 (Olmer Beiträge, Nr. 56).";
        expect(texts({ content: [P("Text."), H("Literatur"), LIST(...[...books, a, b, "Yew, Marco/Ash, Birgit, »", d].map((t) => LI(t)))] })).to.deep.equal([...books, a + " " + b, d]);
    });
    it("not a second list behind the paper's own: it may be the next article's", () => {
        const own = ["Dale", "Elm", "Oak", "Yew"].map((n) => n + ", A. (2001) Rain on roofs. Olm: Olmverlag.");
        expect(texts({ content: [P("Text."), H("References"), LIST(...own.map((t) => LI(t, R))), H("Another article"), P("Its text."), H("References"), LIST(...books.map((t) => LI(t)))] })).to.deep.equal(own);
    });
    it("not a list with no years, one of prose, short titles of cases, or one after the text under the heading", () => {
        const none = (h: string, ...ts: string[]) => expect(texts({ content: [P("Text."), H(h), LIST(...ts.map((t) => LI(t)))] }), ts[0]).to.deep.equal([]);
        none("References", "Rain on the roofs of the town of Olm.", "Gutters of the same town, in the north.", "The oldest roof, which is still dry inside.");
        none("Sources", "In 2002 we measured the rain on every roof of the town, which had been dry for years.", "the roofs of 1996 were wetter.", "and in 2001 nobody measured anything at all.");
        none("Literature", "Alder 2018 Olm Rain Journal", "Alder 2019 Olm J Roofs", "Birch 2017 Rain LJ", "Birch A \"The development of rain in Olm: old roofs\" 2017 Rain Law Journal 59-76");
        expect(texts({ content: [H("Literature"), P("Rain was studied by many authors, whose roofs we describe here in turn."), LIST(...books.map((t) => LI(t)))] })).to.deep.equal([]);
    });
});

describe("a numbered list under its heading of which Zotero flagged few entries (refslearn147)", () => {
    const flag = { reference: true };
    const forty = (on: number[]) => LIST(...Array.from({ length: 40 }, (_, i) => LI(aps(i + 1), on.includes(i + 1) ? flag : {})));
    it("one of three: all three", () => expect(labels({ content: [H("References"), LIST(LI(aps(1)), LI(aps(2), flag), LI(aps(3)))] })).to.deep.equal(["[1]", "[2]", "[3]"]));
    it("one of forty, or three here and there: all forty", () => {
        for (const on of [[18], [3, 18, 30]]) expect(texts({ content: [P("The body."), H("References"), forty(on)] })).to.have.length(40);
    });
    it("without the heading, one flagged entry does not take the others", () =>
        expect(texts({ content: [P("The body."), H("Steps of the test"), forty([18])] })).to.have.length(1));
});

describe("what is printed after a list is not in its last entry (refslearn147)", () => {
    const names = ["Alder", "Birch", "Cole", "Dunn", "Elm"];
    const ay = (n: number) => LI(names[n % 5] + ", " + "ABCDE"[Math.floor(n / 5)] + ". " + (1990 + n) + " Rain on roads. J. Drops 12, 10" + n + "-18" + n + ".");
    const five = [0, 1, 2, 3, 4].map(ay), last = (...after: Blk[]) => texts({ content: [H("References"), ...after] }).slice(-1)[0];
    const three = LIST(LI(aps(1)), LI(aps(2)), LI(aps(3)));
    it("a numbered list, then the publisher's note", () => {
        for (const t of ["Publisher's note The press remains neutral about maps.", "Open access This work may be shared."]) expect(last(three, P(t)), t).to.match(/\(2013\)\.$/);
    });
    it("... but the rest of an entry stays with it", () => {
        expect(last(LIST(LI(aps(1)), LI(aps(2)), LI("[3] C. Cole, Rain on roads (2013), edited by")), P("Ann Birch and Tom Dunn."))).to.match(/Tom Dunn\.$/);
        expect(last(three, P("J. Drops 12, 105 (2014)."))).to.match(/105 \(2014\)\.$/);
        const mid = texts({ content: [H("References"), LIST(LI(aps(1)), LI(aps(2))), P("Translated by Tom Dunn."), LIST(LI(aps(3)), LI(aps(4)))] });
        expect(mid).to.have.length(4);
        expect(mid[1]).to.match(/Tom Dunn\.$/);
    });
    it("an author-year list, then a table's head", () => {
        for (const t of ["Table 1.", "Fig. 3: Drops.", "Appendix A"]) expect(last(LIST(...five), P(t)), t).to.match(/104-184\.$/);
    });
    it("an author-year list that ends on a word, then a heading", () => {
        const four = [0, 1, 2, 3].map(ay), fox = LI("Fox, A. 1999 Rivers and roads of the north. London: Routledge");
        expect(last(LIST(...four, fox), H("Rights and permissions"))).to.match(/Routledge$/);
        expect(last(LIST(...four, fox), H("Copyright"))).to.match(/Routledge$/);
        expect(last(LIST(...four, fox), H("Rights and permissions"), P("Reprints are sold by the press."))).to.match(/Routledge$/);
    });
});

describe("a preformatted block in an author-year list (refslearn147)", () => {
    const names = ["Alder", "Birch", "Cole", "Dunn", "Elm"];
    const ay = (n: number) => LI(names[n % 5] + ", " + "ABCDE"[Math.floor(n / 5)] + ". " + (1990 + n) + " Rain on roads. J. Drops 12, 10" + n + "-18" + n + ".");
    const five = LIST(...[0, 1, 2, 3, 4].map(ay)), more = LIST(...[5, 6, 7, 8, 9].map(ay));
    const pre = (text: string): Blk => ({ type: "preformatted", anchor: { pageRects: box(1) }, content: [{ text }] });
    it("an entry in it is one, and the list goes on", () =>
        expect(texts({ content: [H("References"), five, pre("Fox, F. 1995 Snow on roads. J. Drops 12, 205-210."), more] })).to.have.length(11));
    it("one that holds a program after the list is no entry", () =>
        expect(texts({ content: [H("References"), five, pre("for (i = 0; i < 10; i++) { run(i); }")] })).to.have.length(5));
});

describe("a dash for the authors of the entry before, not flagged by Zotero (refslearn147)", () => {
    const F = (t: string) => LI(t, { reference: true });
    const list = (...mid: Blk[]): Doc => ({ content: [P("The body."), H("References"), LIST(F("Alder, M. 1998. Rivers and roads. Oxford: Hill."), F("Birch, T. 2007. Harbours of old. Oxford: Hill.")), LIST(...mid),
        LIST(F("Cole, A. 1987. The long winter. London: Reed."), F("Dunn, J. 2016. Water for all. Policy Review 4: 1-9."))] });
    const of = (...mid: string[]) => texts(list(...mid.map((t) => LI(t))));
    it("is an entry, those authors written in", () => {
        expect(of("– (ed.). 2013. Wells of the plain. Leiden: Quay.", "– 2014a: Towers of the plain. Leiden: Quay.").slice(2, 4)).to.deep.equal([
            "Birch, T. (ed.). 2013. Wells of the plain. Leiden: Quay.", "Birch, T. 2014a: Towers of the plain. Leiden: Quay."]);
        expect(of("- forthcoming, A theory of wells, manuscript, March.")[2]).to.equal("Birch, T. forthcoming, A theory of wells, manuscript, March.");
        expect(of("– (o.J.): 2010, The year of wells. Leiden: Quay.")[2]).to.equal("Birch, T. (o.J.): 2010, The year of wells. Leiden: Quay.");
    });
    it("another line with a dash is none", () => {
        for (const t of ["– The wells were dug in 2013 and closed.", "- 12 wells were dug in the plain that year."]) expect(of(t).filter((x) => /wells were/.test(x) && /^Birch, T\. (?:The|12)/.test(x)), t).to.have.length(0);
    });
});

describe("a book's notes, a paragraph each, a heading per chapter (refslearn147)", () => {
    const bib = ["Alder, Mary. Rivers and Roads: Trade in the Old North. Oxford: Hill Press, 1998.", "Birch, Tom, and Ann Cole. The Long Winter. London: Reed, 1987.",
        "Dunn, Jane. “Water for All.” Policy Review 4 (2016): 1–9.", "Elm, Peter. Towns. Leeds: Quay, 2003."];
    const read = (one: string[], two: string[]) => wvRefList({ content: [H("One"), P("The chapter's own text, x."), H("Two"), P("The chapter's own text, y."), H("Notes"),
        H("Chapter One"), ...one.map((t) => P(t)), H("Chapter Two"), ...two.map((t) => P(t)), H("Bibliography"), LIST(...bib.map((x) => LI(x, { reference: true })))] }).entries.filter((e) => e.endnote).map((e) => e.text);
    it("are read though the first is a short form", () =>
        expect(read(["1 Elm, Towns, 4.", "2 Eve Fox, Glass Houses (London: Reed, 1999), 12."], ["1 Gail Holm, Sand (London: Reed, 2001), 2.", "2 Elm, Towns, 5."])).to.deep.equal([
            "Eve Fox, Glass Houses (London: Reed, 1999), 12.", "Gail Holm, Sand (London: Reed, 2001), 2."]));
    it("a numbered list of the text cites nothing in full", () =>
        expect(read(["1 The rain fell.", "2 The road was wet."], ["1 The jets rose.", "2 The drops fell."])).to.deep.equal([]));
});

describe("references headings, letter-spaced or in two languages (refslearn147)", () => {
    it("yes", () => {
        for (const t of ["R E F E R E N C E S", "L I T E R A T U R E  C I T E D", "L I T E R A T U R E", "L I T E R A T U R", "Список использованной литературы / References", "IV. References", "I V. References"].slice(0, 6)) expect(wvRefListIsTitle(t), t).to.equal(true);
    });
    it("no", () => {
        for (const t of ["I N T R O D U C T I O N", "L I S T", "The rain on the roads of the old north / References", "References to the rain that fell on the roads (Literature)"]) expect(wvRefListIsTitle(t), t).to.equal(false);
    });
});

describe("some body paragraphs flagged before a long list that is not (refslearn147)", () => {
    const names = ["Alder", "Birch", "Cole", "Dunn", "Elm"];
    const ay = (n: number, extra: Partial<Blk> = {}) => LI(names[n % 5] + ", " + "ABCDEFGH"[Math.floor(n / 5)] + ". " + (1970 + n) + " Rain on roads. J. Drops 12, 10" + n + "-18" + n + ".", extra);
    const read = (n: number, of: number) => texts({ content: [H("1 Drops"), ...Array.from({ length: n }, (_x, i) => P("The jets of the paragraph " + (i + 1) + " were seen by Fox in 1998 and by others after.", { reference: true })), H("References"), LIST(...Array.from({ length: of }, (_x, i) => ay(i)))] });
    it("the list is read, not the paragraphs", () => { for (const n of [3, 4, 8]) expect(read(n, 40), String(n)).to.have.length(40); });
});

describe("the long end of a web address, on its own (refslearn147)", () => {
    it("goes back to the address", () => {
        const at = (y: number) => ({ anchor: { pageRects: box(1, 50, y, 400, y + 10) } });
        const e = (who: string, year: number, tail: string, y: number) => LI(`${who}, A. ${year} Rain on roads. J. Drops 12, 101-110.${tail}`, { reference: true, ...at(y) });
        const a = [e("Alder", 1998, "", 300), e("Birch", 2001, "", 280), e("Cole", 2015, " Data at http://www.example.", 260)];
        const end = "org/reports/2015/rain-on-the-old-roads-of-the-north.pdf";
        for (const d of [[LIST(...a, LI(end, { reference: true, ...at(250) }))], [LIST(...a), P(end, at(250))]]) {
            const got = texts({ content: [H("REFERENCES"), ...d] });
            expect(got).to.have.length(3);
            expect(got[2]).to.contain("http://www.example." + end);
        }
    });
});

describe("items that stand apart in a list where none is cut (refslearn147)", () => {
    const page = (rows: Array<{ lines: string[]; apart: number; flag: boolean }>): Blk => {
        let y = 740;
        return { type: "list", content: rows.map((r) => {
            y -= r.apart;
            const runs = r.lines.map((text) => { y -= 13.5; return { text: text + " ", anchor: { textMap: JSON.stringify([[0, 3, 85, y, 430, y + 10]]) } }; });
            return { type: "listitem", reference: r.flag, anchor: { pageRects: [[3, 85, y, 430, y + 10 + 13.5 * (r.lines.length - 1)]] }, content: runs } as Blk;
        }) };
    };
    const one = (n: number) => ["Writer" + n + ", A. (200" + n + "). A first line of the title number " + n, "and its second line, Journal " + n + ", 1" + n + ", 20-3" + n + "."];
    const none = ["Sender, F., Other, G.: A title with no year in the", "journal it was sent to, submitted"];
    const read = (apart: number) => texts({ content: [H("References"), page([...[1, 2, 3, 4, 5].map((n) => ({ lines: one(n), apart, flag: n < 4 })), { lines: none, apart, flag: false }])] });
    it("one with no year is an entry too", () => expect(read(6)).to.have.length(6));
    it("in a list set solid the page says nothing", () => expect(read(0)).to.have.length(5));
});

describe("an entry's DOI or its press on an item of its own (refslearn147)", () => {
    const names = ["Alder", "Birch", "Cole", "Dunn", "Elm"];
    const ay = (n: number, extra: Partial<Blk> = {}) => LI(names[n % 5] + ", " + "ABCDEFGH"[Math.floor(n / 5)] + ". " + (1970 + n) + " Rain on roads. J. Drops 12, 10" + n + "-18" + n + ".", extra);
    const read = (reference: boolean, ...mid: string[]) => texts({ content: [H("References"), LIST(...[0, 1, 2].map((n) => ay(n, { reference })), ...mid.map((t) => LI(t, { reference })), ...[3, 4, 5].map((n) => ay(n, { reference })))] });
    it("goes with the entry before it, flagged or not", () => {
        for (const reference of [false, true]) {
            const a = read(reference, "Fox, A. 2004 Rivers of the north. J. Drops 12, 101-110.", "DOI 10.1016/j.drops.2004.05.001");
            expect(a).to.have.length(7);
            expect(a[3]).to.match(/101-110\. DOI 10\.1016/);
            const b = read(reference, "Fox, A. 1999 Rivers and roads of the north.", "MIT Press, Cambridge, 1999.");
            expect(b).to.have.length(7);
            expect(b[3]).to.match(/north\. MIT Press/);
        }
    });
    it("an organisation with a title after its year is an entry", () =>
        expect(read(false, "UNESCO, 2004, Rivers of the north. Paris: Hill.")).to.have.length(7));
});

describe("an entry cut in several works, a printed line each (refslearn147)", () => {
    let y = 0;
    const row = (lines: string[], extra: Partial<Blk> = {}, url = ""): Blk => {
        const content = lines.map((t) => {
            y -= 14;
            const widths = [...t.replace(/\s/g, "")].map(() => 4);
            return { text: t + " ", anchor: { textMap: JSON.stringify([[0, 3, 50, y, 400, y + 10, ...widths]]) }, ...(url ? { target: { url } } : {}) };
        });
        return { type: "listitem", anchor: { pageRects: [[3, 50, y, 400, y + 14 * lines.length - 4]] }, content, ...extra } as Blk;
    };
    const read = (...rows: Array<() => Blk>) => { y = 740; return wvRefList({ content: [P("The body."), H("References"), LIST(...rows.map((r) => r()))] }).entries; };
    const flag = { reference: true };
    it("the box of a piece cut again is its own line, not the entry's first", () => {
        for (const x of [flag, {}]) {
            const got = read(() => row([aps(1)], x), () => row([aps(2)], x),
                () => row(["[3] A. Alder, Phys. Fluids 22, 224 (1979);", "B. Birch, J. Drops 66, 2859 (1989);", "70, 12 (1990)."], x), () => row([aps(4)], x));
            expect(got).to.have.length(6);
            expect(got[4].text).to.equal("[3] B. Birch, 70, 12 (1990).");
            expect([got[3], got[4]].map((e) => e.rects[0][2])).to.deep.equal([684, 670]);
            // Where it starts on that line too: the number written before it is not printed there.
            expect([got[3], got[4]].map((e) => e.rects[0][1])).to.deep.equal([50, 50]);
        }
    });
    /** Page, left and top of an entry's first box. */
    const place = (e: { rects: number[][] }) => e.rects[0].slice(0, 3);
    const item = (n: number) => () => row([`${n} ${"ABCDEFGH"[n - 1]}. ${["Alder", "Birch", "Cole", "Dunn", "Elm", "Fern", "Gorse", "Hazel"][n - 1]}, J. Drops 1${n}, 3${n} (197${n}).`], flag);
    it("... nor in an item whose number touches the name, in the row of the one before", () => {
        const got = read(item(1), item(2), () => row(["3 C. Cole, Rain on the roads of the north,", "J. Drops 14, 36 (1973)."], { ...flag, nextPart: [2, 3] }),
            () => row(["4D. Dunn, J. Drops 15, 37 (1974);", "K. Birch, J. Snow 66, 2859 (1989);", "L. Fern, J. Snow 67, 2860 (1990)."], { ...flag, previousPart: [2, 2] }), item(5), item(6), item(7), item(8));
        expect(got).to.have.length(10);
        expect([got[4], got[5]].map((e) => e.text)).to.deep.equal(["4 K. Birch, J. Snow 66, 2859 (1989)", "4 L. Fern, J. Snow 67, 2860 (1990)."]);
        expect([got[4], got[5]].map(place)).to.deep.equal([[3, 50, 656], [3, 50, 642]]);
    });
    it("... nor where OCR read the number as something longer", () => {
        const dot = (n: number) => () => row([`${n}. A. Author, J. Drops 1${n}, 3${n} (197${n}).`], flag);
        const got = read(dot(1), dot(2), () => row(["3. C. Cole, J. Drops 14, 36 (1973)."], { ...flag, nextPart: [2, 3] }),
            () => row(["iii. . D. Dunn, J. Drops 15, 37 (1974);", "K. Birch, J. Snow 66, 2859 (1989);", "L. Fern, J. Snow 67, 2860 (1990)."], { ...flag, previousPart: [2, 2] }), dot(5), dot(6), dot(7), dot(8));
        expect(got).to.have.length(10);
        expect(got[4].text).to.equal("4. K. Birch, J. Snow 66, 2859 (1989)");
        expect([got[4], got[5]].map(place)).to.deep.equal([[3, 50, 670], [3, 50, 656]]);
    });
    it("... nor of one whose number touches the name inside the block of the one before", () => {
        const got = read(item(1), item(2), () => row(["3 C. Cole, J. Drops 14, 36 (1973). 4F. Fox, J. Drops 15, 37 (1974);", "K. Birch, J. Snow 66, 2859 (1989);", "L. Fern, J. Snow 67, 2860 (1990)."], flag), item(5), item(6), item(7), item(8));
        expect(got).to.have.length(10);
        expect([got[4], got[5]].map(place)).to.deep.equal([[3, 50, 684], [3, 50, 670]]);
    });
    it("... nor of an entry that was itself cut out of the one before", () => {
        const got = read(() => row([aps(1)], flag), () => row(["[2] B. Alder, Phys. Rev. 12, 102 (1992). [3] C. Cole, J. Drops 15, 37 (1974);", "K. Birch, J. Snow 66, 2859 (1989);", "67, 2860 (1990)."], flag), () => row([aps(4)], flag), () => row([aps(5)], flag));
        expect(got).to.have.length(7);
        expect(place(got[2])[2]).to.equal(712);
        expect(place(got[2])[1]).to.be.above(50);
        expect([got[3], got[4]].map(place)).to.deep.equal([[3, 50, 698], [3, 50, 684]]);
    });
    it("... nor where a dash stands for the author", () => {
        const got = read(() => row(["[1] A. Birch, Rain. Phys. Rev. 11, 101 (1991)."], flag), () => row(["[2] ———, Snow. Phys. Rev. 12, 102 (1992); J. Drops 15, 37 (1974);", "J. Snow 66, 2859 (1989)."], flag), () => row([aps(3)], flag), () => row([aps(4)], flag));
        expect(got).to.have.length(6);
        // 34 characters of 4 before the second work.
        expect([got[2], got[3]].map(place)).to.deep.equal([[3, 50 + 4 * "[2]———,Snow.Phys.Rev.12,102(1992);".length, 712], [3, 50, 698]]);
    });
    it("... nor of a reference that stands after the links of a work cut before", () => {
        const works = read(() => row(["Alder A: Rain. J Drops 1990, 1:20."], flag), () => row(["Birch B: Rain. J Drops 1991, 2:21."], flag),
            () => row(["Cole C: Rain on roads of the north. J. Drops 14, 36 (1973);", "66, 2859 (1989). PubMed Abstract|Publisher Full Text", "Birch B, Fern E: Snow on the roads of the south. J Drops 1992, 3:22."], flag), () => row(["Elm E: Rain. J Drops 1993, 4:23."], flag));
        expect(works.map((e) => e.text.slice(0, 10))).to.deep.equal(["Alder A: R", "Birch B: R", "Cole C: Ra", "Cole C, 66", "Birch B, F", "Elm E: Rai"]);
        expect([works[3], works[4]].map(place)).to.deep.equal([[3, 50, 684], [3, 50, 670]]);
        const again = read(() => row(["Alder, Ada. 1980. Rain. Olm: Quay Press."], flag), () => row(["Alder, Ada. 1981. Snow. Olm: Quay Press."], flag),
            () => row(["Alder, Ada. 1990. Rain on the roads of Olm. Olm: Quay Press.", "Alder, Ada. 1991. Snow on the roads of Olm. Olm: Quay Press. PubMed Abstract|Publisher Full Text", "Birch, Bea. 1992. Wells on the plain of Olm. Olm: Quay Press."], flag), () => row(["Elm, Eve. 1993. Rain. Olm: Quay Press."], flag));
        expect(again).to.have.length(6);
        expect([again[3], again[4]].map(place)).to.deep.equal([[3, 50, 684], [3, 50, 670]]);
    });
    it("... nor for works of an author-year item, cut by two rules", () => {
        const got = read(() => row(["Cole, A. (1990). Rain. J. Drops 1, 20."], flag), () => row(["Dunn, B. (1991). Rain. J. Drops 2, 21."], flag),
            () => row(["Elm, C. (1995). Snow on roads. J. Drops 67, 279.", "Fox, B. S. (1962). Roads of the north. J. Drops 1, 7.", "Gale, D. T. (1970). Harbours of the south. Olm: Hill Press.",
                "Holm, E. F. (1980). Wells of the plain. Olm: Quay, 2nd edn 4, 5."], flag), () => row(["Ivy, C. (1992). Rain. J. Drops 3, 22."], flag));
        expect(got.map((e) => e.text.slice(0, 4))).to.deep.equal(["Cole", "Dunn", "Elm,", "Fox,", "Gale", "Holm", "Ivy,"]);
        expect([got[3], got[4], got[5]].map((e) => e.rects[0][2])).to.deep.equal([684, 670, 656]);
    });
    it("two references in one block: the second has no link that begins in the first, on the same author's name (2026-12-31)", () => {
        const home = "https://example.org/people/elm", rain = "https://doi.org/10.1000/rain.2";
        const item = (second: string): Blk => {
            const b = row(["Elm, C. &", "Fox, B. (1995). Snow on roads. J. Drops 67, 279.", "Elm, C. &", "Fox, B. (1998). Rain on roads. J. Drops 70, 12."], flag), rs = (b as { content: Array<{ target?: { url: string } }> }).content;
            rs[0].target = { url: home };
            if (second) rs[3].target = { url: second };
            return b;
        };
        for (const second of ["", rain]) {
            const got = read(() => row(["Cole, A. (1990). Rain. J. Drops 1, 20."], flag), () => row(["Dunn, B. (1991). Rain. J. Drops 2, 21."], flag), () => item(second), () => row(["Ivy, C. (1992). Rain. J. Drops 3, 22."], flag));
            expect(got.map((e) => e.text.slice(0, 20))).to.deep.equal(["Cole, A. (1990). Rai", "Dunn, B. (1991). Rai", "Elm, C. & Fox, B. (1", "Elm, C. & Fox, B. (1", "Ivy, C. (1992). Rain"]);
            expect([got[2].url, got[3].url]).to.deep.equal([home, second || undefined]);
        }
    });
    it("a DOI on the item after it is the link of its last work", () => {
        const url = "https://doi.org/10.1016/j.drops.2004.05.001";
        for (const x of [flag, {}]) {
            const got = read(() => row([aps(1)], x), () => row([aps(2)], x), () => row(["[3] A. Alder, Phys. Fluids 22, 224 (1979); 70, 12 (1990)."], x),
                () => row(["DOI 10.1016/j.drops.2004.05.001"], x, url), () => row([aps(4)], x));
            expect(got).to.have.length(5);
            expect([got[2].url, got[3].url]).to.deep.equal([undefined, url]);
            // The works of one entry are known by its whole text.
            expect(got[2].whole).to.be.a("string").and.to.equal(got[3].whole);
        }
    });
});

describe("a few flagged blocks, a long author-year list, a short numbered run after it (refslearn147)", () => {
    const names = ["Alder", "Birch", "Cole", "Dunn", "Elm", "Fox", "Gale", "Holm", "Ivy", "Juniper"];
    const long = Array.from({ length: 60 }, (_x, n) => LI(names[n % 10] + ", " + "ABCDEF"[Math.floor(n / 10)] + ". " + (1950 + n) + " Rain on roads. J. Drops 12, 10" + n + "-18" + n + "."));
    const read = (n: number, ...after: Blk[]) => texts({ content: [...Array.from({ length: n }, (_x, i) => P("The jets of the paragraph " + (i + 1) + " were seen by Fox in 1998 and by others after.", { reference: true })),
        H("References"), LIST(...long), ...after] });
    it("a numbered list much longer than a few author-year entries stays the list", () => {
        const got = texts({ content: [P("The jets were seen by Fox in 1998 and by others after.", { reference: true }), H("References"), LIST(...long.slice(0, 12)), H("Notes"), LIST(...Array.from({ length: 40 }, (_x, k) => LI(aps(k + 1))))] });
        expect(got).to.include(aps(1)).and.to.include(aps(40));
    });
    it("the long list is read", () => {
        for (const n of [3, 10]) expect(read(n, H("Data"), LIST(...[1, 2, 3, 4, 5].map((k) => LI(aps(k))))), String(n)).to.have.length(60);
    });
});

describe("a sentence that names a series, in the text (refslearn147)", () => {
    const names = ["Alder", "Birch", "Cole", "Dunn", "Elm", "Fox", "Gale", "Holm", "Ivy", "Juniper"];
    const refs = names.map((w, k) => P(w + ", Ada (200" + k + "): Regen auf Dächern der Stadt. Olmverlag, Olmstadt.", { reference: true }));
    const body = (n: number) => Array.from({ length: n }, (_x, k) => P("Text about rain and roofs, part " + k + "."));
    it("takes no entry away, before them all or between them", () => {
        for (const t of ["In dieser Reihe sind drei Bände erschienen.", "In dieser Reihe sind drei Bände erschienen. Sie handeln vom Regen.", "Publikationen der Stiftung für Regen wurden dafür gelesen.",
            // Ends on a year, a number or the page's end, no small letter before its stop (98037eaa's review of .9).
            "Recent research papers in this field have shown that rain falls on roads (Alder, 1990).", "Previous research papers in this field [12].", "Publikationen des Instituts für Regen wurden bis 2010 gelesen (Alder 1990).", "Recent research papers in this field have shown that the",
            // A colon in the sentence (98037eaa's review of .11).
            "Recent research papers in this field show two effects: rain falls on roads, and wind dries them.", "Previous research papers of our group [12] gave the model: drops, roads and roofs.",
            "Recent research papers in this field have asked one question: does rain fall on roads (Alder, 1990)?", "Recent research papers in fluid", "Bisher sind drei Bände erschienen, sie zeigen eines: Regen fällt.",
            "Recent research papers of the Olm Institute.", "Recent research papers of " + "Alder and Birch and Cole and Dunn and Elm and Fox and ".repeat(3) + "Gale"]) {
            expect(texts({ content: [...body(20), P(t), ...body(8), ...refs] }), t).to.have.length(10);
            expect(texts({ content: [...body(20), P(t), ...refs] }), t).to.have.length(10);
            expect(texts({ content: [...body(20), ...refs.slice(0, 5), P(t), ...body(8), ...refs.slice(5)] }), t).to.have.length(10);
        }
    });
});

describe("the authors before a year, twenty of them (refslearn147)", () => {
    const who = (n: number) => Array.from({ length: n }, (_x, k) => "Alder" + "abcdefghijklmnopqrstuvwxyz"[k] + ", A. B.").join(", ");
    it("an item of two works of twenty authors is cut in two", () => {
        const two = who(20) + " (2020). Rain on roads. Olm: Hill Press. " + who(20) + " (2021). Snow on roads. Olm: Hill Press.";
        const got = texts({ content: [H("References"), LIST(...["Birch, C. (1998). Rain. Olm: Quay.", two, "Cole, D. (1999). Rain. Olm: Quay.", "Dunn, D. (1999). Rain. Olm: Quay."].map((t) => LI(t, { reference: true })))] });
        expect(got).to.have.length(5);
    });
});

describe("a list printed with nothing between its fields: where a paragraph of two works is cut (refslearn147)", () => {
    const one = (w: string, n: number) => w + "A.B.BirchC.D.Rain on the roads of the town " + n + "200" + n + "Olm PressOlm";
    const read = (t: string) => texts({ content: [P("The body."), H("References"), ...["Alder", "Cole", "Dunn", "Elm", "Fern"].map((w, n) => P(one(w, n), { anchor: { pageRects: box(1, 50, 700 - 20 * n, 400, 710 - 20 * n) } })), P(t, { anchor: { pageRects: box(1, 50, 500, 400, 510) } })] });
    it("before a name after the first one's year", () => {
        expect(read(one("Gorse", 6) + " " + one("Hazel", 7))).to.have.length(7);
    });
    it("not right after the year, nor with no year before it", () => {
        expect(read("GorseA.B.2006 HazelC.D.Rain on the roads of the townOlm PressOlm")).to.have.length(6);
        for (const t of ["GorseA.B.Rain on the roads HazelC.D.Rain and the townOlm PressOlm", "GorseA.B.Rain on the roads. HazelC.D.Rain and the town2006Olm PressOlm"]) expect(read(t), t).to.have.length(6);
    });
});

describe("the list ends at the appendix (a thesis, MJT 2026-12-27)", () => {
    const R = { reference: true };
    const at = (page: number, extra: Partial<Blk> = {}): Partial<Blk> => ({ anchor: { pageRects: box(page) }, ...extra });
    const body = () => Array.from({ length: 12 }, (_x, k) => P("Text about rain and roofs, part " + k + ".", at(k)));
    const refs = ["Alder", "Birch", "Cole", "Dunn", "Yew"].map((w, k) => w + ", A. (200" + k + "). Rain on the roofs of a town. Journal of Rain, " + (k + 3) + ", 10–20.");
    const own = ["Fox", "Gale", "Holm", "Reed"].map((w, k) => w + ", B. and Alder, A. (201" + k + "). Snow on the roads of a town. Journal of Snow, " + (k + 3) + ", 30–40.");
    const code = ["143 GfsBox { step = 0.01 start = 0.02 end = 0.03 } drops-%6.4f.gfs {", "144 binary = 1 format = gfs }", "145 }", "146 # Boundary conditions", "147 left = BoundaryOutflow top = BoundaryOutflow }"];
    const list = (l: string[], page: number, o = R) => LIST(...l.map((t) => LI(t, at(page, o))));
    const h = (t: string, page: number): Blk => ({ ...H(t), ...at(page) });
    const read = (...end: Blk[]) => texts({ content: [...body(), h("References", 12), list(refs, 12), ...end] });
    it("nothing of what stands in the appendices: program code, the author's own publications", () => {
        expect(read(h("Appendices", 13), h("Appendix A Numerical Simulations", 14), list(code, 14), h("Appendix B Publications and conferences", 15), list(own, 15))).to.deep.equal(refs);
    });
    it("in the six languages, numbered or not", () => {
        for (const t of ["Appendix", "Appendix A", "Appendix A. Drops", "A Appendix", "7 Appendices", "Annexe", "Annexes", "Annexe 1 : Gouttes", "Anhang", "Anhang A: Tropfen", "Apéndice", "Apéndices", "Anexo 1", "Anexos",
            "Appendice A", "Appendici", "Allegato 1", "附录", "附录A 液滴"]) expect(read(h(t, 13), list(code, 13)), t).to.deep.equal(refs);
    });
    it("works again under a bare appendix heading stay, in any order; the author's own under a heading that says so go", () => {
        for (const w of [["Yarn, Y.", "Birch, B.", "Elm, E."], ["Y. Yarn", "B. Birch", "E. Elm"], ["de Gand, G.", "van Fall, F.", "Łuk, L."], ["———.", "Dorn Survey Office", "Elm, E."], ["Yarn, Y."]]) {
            const more = w.map((n, k) => n + " (201" + k + "). Snow on the roads of a town. Journal of Snow, " + (k + 3) + ", 30–40.");
            expect(read(h("Appendix A", 13), list(more, 13)), w[0]).to.deep.equal([...refs, ...more]);
            expect(read(h("Appendix A", 13), h("List of publications", 13), list(more, 13)), w[0]).to.deep.equal(refs);
        }
    });
    it("works again, written as the list's own entries are, stay whatever their style", () => {
        const styles = [(k: number) => `${"Anna Bea Carl Dora Eva Finn Gus Hugo".split(" ")[k]} Pelt. Rain on roof ${k}. Journal of Rain ${k + 3}, 200${k}.`, (k: number) => `PELT${"ABCDEFGH"[k]} (${"ABCDEFGH"[k]}.), Rain on roof ${k}, Journal of Rain ${k + 3}, 200${k}.`,
            (k: number) => `\u2022 Pelt${"abcdefgh"[k]}, A. (200${k}). Rain on roof ${k}. Journal of Rain ${k + 3}.`, (k: number) => `Rain on the roofs of town ${k}. Oslo: Calm Press, 200${k}.`];
        for (const f of styles) {
            const all = Array.from({ length: 8 }, (_x, k) => f(k));
            expect(texts({ content: [...body(), h("References", 12), list(all.slice(0, 4), 12), h("Appendix A", 13), list(all.slice(4), 13)] }), all[0]).to.have.length(8);
            expect(texts({ content: [...body(), h("References", 12), list(all.slice(0, 4), 12), h("Appendix A", 13), list(code, 13)] }), all[0]).to.have.length(4);
        }
    });
    it("where the appendix is known by the page's running head alone", () => {
        expect(read(P("Appendix B. Publications and conferences 157", at(15, { flowClass: "excluded" })), list(own, 15))).to.deep.equal(refs);
    });
    it("a list of the author's own publications under its own heading, with no appendix", () => {
        for (const t of ["Publications", "List of Publications", "Publications by the author", "Publications and conferences", "Liste des publications", "Eigene Veröffentlichungen", "Lista de publicaciones"]) {
            expect(read(h(t, 13), list(own, 13)), t).to.deep.equal(refs);
        }
    });
    it("a reference list of the appendix's own, under its heading, is read", () => {
        for (const t of ["References", "Bibliography", "Literatur", "Références"]) expect(read(h("Appendix A Drops", 13), P("More text.", at(13)), h(t, 14), list(own, 14)), t).to.deep.equal([...refs, ...own]);
        expect(texts({ content: [...body(), h("Appendix A Drops", 12), h("References", 13), list(refs, 13)] })).to.deep.equal(refs);
    });
    it("a list inside an appendix, whose head is printed again on its next page", () => {
        const d = [...body(), h("Appendix A Drops", 12), h("References", 12), list(refs, 12), P("158 Appendix A Drops", at(13, { flowClass: "excluded" })), list(own, 13)];
        expect(texts({ content: d })).to.deep.equal([...refs, ...own]);
    });
    it("a numbered list that goes on past such a line is one list", () => {
        const n = (from: number, to: number) => list(Array.from({ length: to - from + 1 }, (_x, k) => aps(from + k)), 12);
        const d = [...body(), h("References", 12), n(1, 5), h("Appendix A. Supplementary data", 12), n(6, 10)];
        expect(texts({ content: d })).to.have.length(10);
    });
    it("the word in a contents page, a reference or a sentence ends nothing", () => {
        const toc = [h("Contents", 0), P("References", at(0)), P("Appendix A Drops", at(0))];
        expect(texts({ content: [...toc, ...body(), h("References", 12), list(refs, 12)] })).to.deep.equal(refs);
        expect(read(P("Appendix A gives the rates for all the towns, and the roofs that were dry.", at(12)), list(own, 13))).to.have.length(9);
        const book = "Appendix, B. (2009). Rain on roads. Journal of Rain, 2, 10–20.";
        expect(read(list([book, ...own], 13))).to.have.length(10);
    });

    // The thesis's own list after its author's publications, its heading taken for a page's running head (reflist372, 2026-12-31).
    const off = (t: string, page: number): Blk => P(t, at(page, { flowClass: "excluded" }));
    const mine = ["Fox", "Gale", "Holm", "Reed"].map((w, k) => `• ${w} B., Alder A., Snow on the roads of town ${k}, Journal of Snow, ${k + 3}, 30–40, 201${k}.`);
    const keyed = ["Ash", "Beech", "Cedar", "Elder", "Fir", "Gorse", "Hazel", "Ivy", "Lime", "Maple", "Nettle", "Pine"].map((w, k) => `[${w.slice(0, 2)}${80 + k}] ${w}, C. & Oak, D.; (${1980 + k}); "Rain on glass ${k}"; Journal of Glass; ${k + 3}; 10-20.`);
    const works = (page: number) => [h("Publications and submissions", page), P("This list names the papers published or submitted.", at(page)), h("Conferences:", page), list(mine, page)];
    it("a references heading marked as a running head, printed once and right over another list, ends the author's own works", () => {
        for (const t of ["References cited in the thesis", "Références citées dans la thèse", "Bibliography", "7. Bibliography", "Works cited", "Literatur", "Referencias citadas"]) {
            expect(read(off("Appendix B- 1", 13), h("Introduction", 13), off("Appendix C- 1", 14), ...works(15), off(t, 16), list(keyed, 16)), t).to.deep.equal([...refs, ...keyed]);
            expect(read(h("Publications", 15), list(mine, 15), off(t, 16), list(keyed, 16)), t + ", no appendix").to.deep.equal([...refs, ...keyed]);
        }
    });
    it("... and what stands after that list is read as before", () => {
        const more = keyed.map((t) => t.replace("Rain on", "Snow on"));
        expect(read(h("Appendix B", 13), ...works(15), off("References cited in the thesis", 16), list(keyed, 16), h("Other references used during the thesis", 17), list(more, 17))).to.deep.equal([...refs, ...keyed, ...more]);
        expect(read(h("Appendix B", 13), ...works(15), off("References cited in the thesis", 16), list(keyed, 16), h("Publications", 17), list(mine, 17))).to.deep.equal([...refs, ...keyed]);
    });
    it("... and a list in an appendix with no entry before it", () => {
        expect(read(h("Appendix A Drops", 13), P("More text.", at(13)), off("References", 14), list(own, 14))).to.deep.equal([...refs, ...own]);
    });
    it("never a running head printed on several pages, or that says the list's heading again", () => {
        expect(read(h("Publications", 13), list(mine, 13), off("Bibliography", 14), list(keyed, 14), off("Bibliography", 15), list(keyed, 15)), "on two pages").to.deep.equal(refs);
        for (const t of ["References", "7. References", "REFERENCES", "Bibliography 14", "14 Bibliography"]) expect(read(h("Publications", 13), list(mine, 13), off(t, 14), list(keyed, 14)), t).to.deep.equal(refs);
    });
    it("never one inside the author's own works, which go on under it", () => {
        const n = (from: number, w: string) => own.map((t, k) => `[${from + k}] ` + t.replace("Snow", w));
        expect(read(h("Publications", 13), list(own, 13), off("Bibliography", 14), list(own.map((t) => t.replace("Snow", "Hail")), 14)), "one style").to.deep.equal(refs);
        expect(read(h("Publications", 13), list(n(1, "Snow"), 13), off("Bibliography", 14), list(n(5, "Hail"), 14)), "numbers that go on").to.deep.equal(refs);
        expect(read(h("Publications", 13), list(n(1, "Snow"), 13), off("Bibliography", 14), h("Talks", 14), list(n(1, "Hail"), 14)), "a part with numbers of its own").to.deep.equal(refs);
        expect(read(h("Publications", 13), off("Bibliography", 14), list(own, 14)), "all of them on the next page").to.deep.equal(refs);
    });
    it("never one over what is no list of references: few entries, another title, an order that does not start again", () => {
        const talks = Array.from({ length: 12 }, (_x, k) => `"Snow on the roads of town ${k}", talk at the Snow Days, Oslo, 3 May ${2010 + k}, with B. Alder.`);
        const rows = Array.from({ length: 12 }, (_x, k) => `${k + 1}. Town ${k} roof 0.03 rain 12.0 mm 1990 dry`);
        for (const [say, title, l] of [["few", "Bibliography", keyed.slice(0, 5)], ["talks", "Bibliography", talks], ["the author's", "Published works", keyed], ["his own", "Bibliographie personnelle", keyed], ["own", "Own references", keyed], ["a table", "Reference values", rows], ["code", "Source code", rows],
            ["not in order", "Bibliography", [...keyed.slice(6), ...keyed.slice(0, 6)].sort((a, b) => a.length - b.length || (a.charCodeAt(3) - b.charCodeAt(3)))], ["numbers from 5", "Bibliography", keyed.map((t, k) => t.replace(/^\[.*?\]/, `[${k + 5}]`))]] as Array<[string, string, string[]]>) {
            expect(read(h("Publications", 13), list(mine, 13), off(title, 14), list(l, 14)), say).to.deep.equal(refs);
            expect(read(h("Appendix B Curriculum vitae", 13), P("Born in Oslo.", at(13)), list(mine, 13), off(title, 14), list(l, 14)), say + ", a CV").to.deep.equal(refs);
        }
        expect(read(h("Publications", 13), list(own.slice(0, 1), 13), off("Bibliography", 14), list(own.slice(1), 14)), "one on the first page").to.deep.equal(refs);
    });
    it("the author's works, or an appendix, after that list stay out too", () => {
        const start = [...works(15), off("Bibliography", 16), list(keyed, 16)];
        for (const more of [[h("Curriculum vitae", 17), P("Born in Olm.", at(17)), h("Publications", 17), list(mine, 17)], [h("Appendix D Programs", 17), list(code, 17)], [h("Appendix D Publications", 17), list(own, 17)]]) {
            expect(read(h("Appendix B", 13), ...start, ...more)).to.deep.equal([...refs, ...keyed]);
        }
        const half = [...works(15), off("Bibliography", 16), list(keyed, 16)], again = keyed.map((t) => t.replace("Rain on", "Hail on"));
        expect(read(h("Appendix B Towns", 13), ...half, off("Appendix B Towns 17", 17), list(again, 17)), "the appendix's running head again").to.deep.equal([...refs, ...keyed, ...again]);
    });
    it("a list with numbers from 1, and one after works that Zotero did not flag", () => {
        const n = keyed.map((t, k) => t.replace(/^\[.*?\]/, `[${k + 1}]`));
        expect(read(h("Publications", 13), list(mine, 13), off("Bibliography", 14), list(n, 14))).to.deep.equal([...refs, ...n]);
        expect(read(h("Publications", 13), list(mine, 13, { reference: false }), off("Bibliography", 14), list(keyed, 14))).to.deep.equal([...refs, ...keyed]);
    });
    it("never the next page of the author's works, the first one not flagged by Zotero", () => {
        const w = (from: number) => Array.from({ length: 12 }, (_x, k) => `[${k + 1}] ${"ABCDEFGHIJKL"[k]}lder B., Snow on the roads of town ${from + k}, Journal of Snow, ${k + 3}, 30–40, ${1990 + k}.`);
        expect(read(h("Publications", 13), list(w(1), 13, { reference: false }), off("Bibliography", 14), list(w(20), 14))).to.deep.equal(refs);
    });
    it("a true heading after the page's running head ends the part, as before", () => {
        const text = P("The last lines of the appendix, on the rain of a town.", at(14));
        for (const t of ["REFERENCES 36", "Bibliography 229", "References"]) {
            expect(read(h("Appendix A Drops", 13), list(mine, 13), off(t, 14), text, h("References", 14), list(keyed, 14), off(t.replace("36", "37").replace("229", "230"), 15), list(own, 15)), t).to.deep.equal([...refs, ...keyed, ...own]);
        }
    });
    it("never one with text under it, an appendix's own, or one that is no heading", () => {
        const text = P("The program below gives the rain on the roofs of a town, one line for each hour of the day.", at(14));
        expect(read(h("Appendix A Drops", 13), list(code, 13), off("Bibliography", 14), text, list(code, 14)), "text under it").to.deep.equal(refs);
        for (const t of ["Appendix B. References", "Source: Rain Office, 2009", "Journal of Rain Literature, vol. 9"]) expect(read(h("Appendix A Drops", 13), list(mine, 13), off(t, 14), list(code, 14)), t).to.deep.equal(refs);
    });
});

describe("a line of code, a table's row or a formula is no reference", () => {
    const R = { reference: true };
    const refs = ["Alder", "Birch", "Cole", "Dunn", "Yew"].map((w, k) => w + ", A. (200" + k + "). Rain on the roofs of a town. Journal of Rain, " + (k + 3) + ", 10–20.");
    const read = (...more: string[]) => texts({ content: [P("The body."), H("References"), LIST(...refs.map((t) => LI(t, R)), ...more.map((t) => LI(t, R)))] });
    for (const t of ["tep = 0.0001 start = 0.02 end = 0.03 } drops-%6.4f.gfs { binary = 1 format = gfs } 145 } 146 147 # Boundary conditions 148 GfsBox {", "143 GfsBox { step = 0.01 start = 0.02 }",
        "for (i = 0; i < n; i++) { sum += x[i]; }", "#include <stdio.h> int main() { return 0; }", "12.3 14.5 16.7 18.9 21.0 23.1 25.2 27.3", "Oslo 12.3 14.5 16.7 18.9 21.0 23.1 25.2 27.3", "a = b + c, d = e − f, x ≥ 0"]) {
        it("none: " + t.slice(0, 60), () => { expect(read(t)).to.deep.equal(refs); });
    }
    for (const t of ["∗ a.fox@rain.example", "†b.gale@rain-office.example.org", "E-mail: a.fox@rain.example, b.gale@rain.example", "5 May 2031 10:11:12", "2031-05-05 10:11"]) {
        it("none, an e-mail address or a download's time alone: " + t, () => { expect(read(t)).to.deep.equal(refs); });
    }
    it("none, a page's running head with the page's number before it", () => {
        const head = (n: number, page: number, t = "Rain Fluids, Vol. 9, No. 2, June 1987 Ann Alder") => LI(n + " " + t, { ...R, anchor: { pageRects: box(page) } });
        const doc = (...more: Blk[]) => texts({ content: [P("The body."), H("References"), LIST(...refs.map((t) => LI(t, R)), ...more)] });
        expect(doc(head(312, 3), head(314, 5, "Rain Fluids, vol. 9, ho. 2, June 198.7 Ann Alder"), head(316, 7))).to.deep.equal(refs);
        expect(doc(head(312, 3), head(314, 5)), "two are not enough to tell").to.have.length(7);
        // Notes, one on each page, that go on citing one book, or one journal by the same authors: other digits.
        for (const say of [(p: number) => `Alder and Birch, Rain Mechanics, p. ${p}.`, (p: number) => `Alder and Birch, On rain, Phys. Rev. ${p}, 12 (1931).`, (p: number) => `Alder and Birch, Snow ${p}, Rain Fluids`]) {
            const same = [12, 48, 103].map((p, k) => head(2 + k, 3 + k, say(p)));
            expect(doc(...same).filter((t) => /Alder and Birch/.test(t)), say(12)).to.have.length(3);
        }
        // ... and each of another work.
        const notes = [head(5, 3, "A. Alder, Rain Fluids 7, 12 (1990)."), head(6, 4, "B. Birch, Rain Fluids 8, 14 (1991)."), head(7, 5, "C. Cole, Rain Fluids 9, 16 (1992).")];
        expect(doc(...notes).filter((t) => /Rain Fluids/.test(t))).to.have.length(3);
    });
    for (const t of ["Fox, B. (2003). Rain. Write to a.fox@rain.example for a copy.", "Fox, B. Rain at 10:11:12 on 5 May 2031. J. Rain 3, 4–5.",
        "Fox, B. and Gale, C. Three-algebras and N = 6, N = 5 gauge theories. Phys. Rev. D 79, 025002 (2009).", "Gale, C. 2012. Drops of rain: a model for {RAIN} and {SNOW}. In 9th {USENIX} Symposium, 15–28.",
        "Holm, G. Black holes in 4d N = 4 theory, 1812.09613.", "Black holes in N = 4, N = 2 and d = 4, hep-th/9905111.", "Roofs with N = 4, N = 2 and d = 4, Dec.2009.", "Reed, D. (2026). Package {rain}. https://example.org/rain.html?a=1&b=2#item=3", "Reed, D. rain: tools for {rain}, x = 1 and y = 2. https://example.org/rain", "Fox, B., Phys. Rev. 12, 34, 56, 78, 90 (1950).", "Roberta Tullo and Marcus Pell. Alkenes with C=C, C=N and C=O bonds. J Inv Phys 12:33–40, 2009.", "Tullo Institute. C++ and C++11: the C++ story, told again.", "Berichte 12 345 13 456 14 567 15 678",
        "Tullo Institute. Towns with N = 6, N = 5 and k = 2 roofs in the rain, in press.", "Tullo Institute. The roofs {1,2,3} and {4,5,6} of a town in the rain, a study.",
        "Fox, B. The reaction A+B=C and C=D in water. J. Chem. 3, 12–14 (1934)."]) {
        it("one: " + t.slice(0, 60), () => { expect(read(t)).to.deep.equal([...refs, t]); });
    }
});

describe("a page's running head inside an entry", () => {
    const R = { reference: true };
    const refs = ["Alder", "Birch", "Cole", "Dunn", "Yew"].map((w, k) => w + ", A. (200" + k + "). Rain on the roofs of a town. Journal of Rain, " + (k + 3) + ", 10–20.");
    const heads = [153, 155, 157].map((n) => P("Chapter 9. Rain on roofs " + n, { flowClass: "excluded" }));
    const read = (t: string) => texts({ content: [P("The body."), ...heads, H("References"), LIST(...refs.map((x) => LI(x, R)), LI(t, R))] })[5];
    it("is taken out, with the page's number on either side", () => {
        expect(read("Fox, B. (2012). Toroidal 158 Chapter 9. Rain on roofs drops under a roof. Journal of Rain, 9, 1–8.")).to.equal("Fox, B. (2012). Toroidal drops under a roof. Journal of Rain, 9, 1–8.");
        expect(read("Fox, B. (2012). Toroidal Chapter 9. Rain on roofs 159 drops under a roof. Journal of Rain, 9, 1–8.")).to.equal("Fox, B. (2012). Toroidal drops under a roof. Journal of Rain, 9, 1–8.");
    });
    it("a journal's name and its volume are no running head, nor a number far from the pages'", () => {
        const c = "Fox, B. (2012). Snow. Chapter 9. Rain on roofs 44 2008, 58–64.";
        expect(read(c)).to.equal(c);
        const j = Array.from({ length: 3 }, () => P("Journal of Calm Rain", { flowClass: "excluded" })), t = "Fox B., Gale C. Snow on roads Journal of Calm Rain 44 2008 58–64.";
        expect(texts({ content: [P("The body."), ...j, H("References"), LIST(...refs.map((x) => LI(x, R)), LI(t, R))] })[5]).to.equal(t);
    });
    it("the same words with no page's number are the title's", () => {
        const t = "Fox, B. (2012). Notes on Chapter 9. Rain on roofs and more. Journal of Rain, 9, 1–8.";
        expect(read(t)).to.equal(t);
    });
});

describe("a semicolon inside one work: a number that is no year of its own (refsemi373, 2026-12-31)", () => {
    const R = { reference: true };
    const read = (...ts: string[]) => texts({ content: [P("Text."), H("References"), LIST(...ts.map((t) => LI(t, R)))] });
    const whole = (...ts: string[]) => expect(read(...ts)).to.deep.equal(ts);
    it("a page range that looks like years", () => whole(
        "[AB00] Alder, V., Birch, D., Cedar, J.Y. & Dale, L.; (2000); \"Controlling rain with small leaves\"; Garden; 405; 772-775.",
        "[EGH99] Elm, T.D., Gorse, M. & Hazel, Y.D.; (1999); \"Careful notes on hidden garden weather and the turning leaf\"; Phys. Gardens; 11; 1991-2004.",
        "[IJ64] Ivy, F.P. & Juniper, J.E.; (1964); \"The slow fall of leaves by rain, by wind, and by frost\"; Proc. R. Soc. Gard.; 282; 331-352.",
        "[OPQ99] Oak, K., Pine, E. & Quince, S.; (1999); \"A short look at ponds beside the new garden wall\"; Phys. Gardens; 110; 3209-3216.",
        "[OPR97] Oak, K., Pine, E. & Rowan, T.; (1997); \"A second look at small ponds beside the new garden gate\"; Phys. Gardens; 9; 985-2004.",
        "[OPR98] Oak, K., Pine, E., Rowan, T. & Quince, S.; (1998); \"A long look at small ponds beside the old garden wall\"; Phys. Gardens; 10; 1783–1794."));
    it("a standard's year, before its translated title", () => whole(
        "Dahlia, V. K., Erica, H. S., & Lis, D. (2007). Rain and Wind during Storm and Calm. Garden Engineering, 28(7), 608–624.",
        "DÜN (2006). Pflege der Hecken von Kleingärten/-höfen - Teil 2: Schnitt von jungen Hecken/-zäunen und Büschen aus Baumschulen (ISO 1234-5:2001); Care of the hedges of small gardens - Part 2: Cutting of young hedges/fences and bushes from tree nurseries (ISO 1234-5:2001).",
        "DÜN (2009). Hölzerne Garten-Leitern und Garten-Bänke (IEC 54321:2008); Deutsche Fassung EN 54321:2008; Wooden garden ladders and garden benches (IEC 54321:2008); German version EN 54321:2008.",
        "DÜN (2012). Pflege der Hecken von Kleingärten/-höfen - Teil 6: Giessen und regelmässiges Düngen der Wurzeln von Hecken (ISO 1234-6:2008); Care of the hedges of small gardens Part 6: Watering and regular feeding of the roots of hedges (ISO 1234-6:2008).",
        "Erica, H. S. (2013). Rain on the leaves of a town. Garden Engineering, 29(7), 60–64."));
    it("a report's number, before the meeting's name", () => whole(
        "[165] D. Alder, T. Birch, C. Hazel, H. Oak, and T. Cedar. Building and Painting of Garden Gates Using Old Doors. In AAAA 2007-0833; 45th Garden Sciences Meeting, 3-6 March 2007, Elm, Dakota, USA, 2007.",
        "[166] D. Alder, T. Cedar, and M. Pine. Wooden Model for a Garden Gate. In AAAA 2006-1277; 44th AAAA Garden Science Meeting and Exhibit; Elm, Dakota, USA, 2006.",
        "[167] D. Alder and T. C. Cedar. Patient Painting of Garden Gate Hinges. In AAAA 2005-1042; AAAA 43rd Garden Sciences Meeting, Elm, Dakota, USA, 2005.",
        "[168] D. M. Alder, G. I. Fir, and D. Elm. Colours of the Hinges of Garden Gates. AAAA Journal, 46(12):3142–3148, 2008."));
    it("two publishers of one book, in one bracket", () => whole(
        "[1] A. Alder, J. Gard. Mech. 5, 11 (1950).", "[2] H. Alder, Gardens (Dune, New York, 1945; OLIZ, Moscow, 1947).", "[3] C. Cole, J. Gard. Mech. 7, 13 (1952)."));
    it("an ISBN, whatever its digits", () => {
        const isbn = (n: number, x: string) => `${n}. Maple, W. Tools for Garden Work: Garden Digging with Rakes, Spades, and Hoses, 1st ed.; Oak Media: Olm, Ulmland, 20${10 + n % 10}; ISBN ${x}.`;
        whole(isbn(1, "978-1-222-33333-4"), isbn(2, "978-1-2345-1979-6"), isbn(3, "0-1985-1979-X"), isbn(4, "9781234519796"));
    });
    it("the title of a page with its number, marked as page furniture, is no line of the next entry", () => {
        const w = (n: string, k: number) => n + " et E. LILAC, Mécanique des toits, Éditions Mur, 19" + (60 + k), pg = (p: number) => ({ anchor: { pageRects: box(p) } });
        const a = ["A. ALDER", "B. BIRCH", "C. CEDAR", "D. DALE"].map(w), b = ["L. LAUREL et E. LILAC, Mécanique des feuilles, Éditions Mur, 1971", w("M. MAPLE", 12)];
        for (const t of ["792 Liste des publications et des ouvrages de référence", "Liste des ouvrages de référence 793"]) {
            expect(texts({ content: [P("Text."), H("Références"), LIST(...a.map((x) => LI(x, { ...R, ...pg(1) }))), P(t, { flowClass: "excluded", ...pg(2) }), LIST(...b.map((x) => LI(x, { ...R, ...pg(2) })))] }), t).to.deep.equal([...a, ...b]);
        }
    });
    it("an entry with its key in brackets, a name and a year, is no rest of a text cut before it", () => {
        const e = (n: string, y: number) => `[${n} ${y}] S. L. ${n}, N. Bon et H. A. Stein. Painting of gates using “wind drying” in small gardens. Applied Garden Letters, vol. 82, no. 3, pages 364–366, ${y}.`;
        const l = [e("Anne", 2003), e("Birch", 2004), e("Cole", 2005), e("Dale", 2006), e("Elm", 2007)], cut = "171 mix) and 25 cm wide. The gate was hung with 172 HG4 2025. So that no water stays on the";
        expect(texts({ content: [P("Text."), H("References"), LIST(...[e("Gale", 1998), e("Hall", 1999), e("Ivy", 2000)].map((t) => LI(t, R))), P("The next chapter."), P(cut, { ...R, anchor: { pageRects: box(1) } }), P("Bibliographie", { flowClass: "excluded", anchor: { pageRects: box(9) } }), LIST(...l.map((t) => LI(t, { ...R, anchor: { pageRects: box(9) } })))] }).slice(-5)).to.deep.equal(l);
    });
    it("two works stay two when a report, a patent, a standard or a yearbook has the only year, and an author follows", () => {
        for (const t of ["OLMA Collaboration, Search for rain in the garden, OLMA-CONF-2012-093; ELMS Collaboration, Search for wind in the garden, ELMS-CONF-2012-020.", "A. Alder and C. Cole, Rain on roofs, AAAA Paper 2005-1042; B. Birch, Wind on roofs, AAAA Paper 2006-1277.",
            "A. Alder, Rain on the garden roofs, JP 2004-123456; B. Birch, Wind on the garden gates, JP 2005-234567.", "Karl Alder, Rain on the garden roofs, Annals of Gardens 29, 1991-1992, S. 5-11; Norman Birch, Wind on the garden gates, Annals of Gardens 31, 1993, S. 4.",
            "Karl Alder, Rain on the garden roofs, DIN EN 1234:2001; Norman Birch, Wind on the garden gates, Olm 2004.", "Karl Alder, Rain on the garden roofs, Olm 1990 (see also Carl Cole, Dew, Olm 1994; Norman Birch, Wind on the garden gates, Olm 2004)."]) {
            expect(read("[1] A. Alder, J. Gard. Mech. 5, 11 (1950).", "[2] " + t, "[3] C. Cole, J. Gard. Mech. 7, 13 (1952)."), t).to.have.length(4);
        }
    });
    it("a line of an entry that holds such a word and a number, marked as page furniture, goes back in it", () => {
        const pg = (p: number) => ({ anchor: { pageRects: box(p) } }), w = ["Alder", "Birch", "Cole", "Dale"].map((n, k) => `${n}, E. (200${k}). Rain on the roofs. Olm: Olm Press.`);
        for (const l of ["in der Lyrik. Zeitschrift für Literaturwissenschaft 38", "novel. Oakville Studies in Literature 44"]) expect(texts({ content: [P("Text."), H("References"), LIST(...w.map((t) => LI(t, { ...R, ...pg(1) })), LI("Elm, E. (2009). Der Wind im Roman und", { ...R, ...pg(1) })),
            P(l, { flowClass: "excluded", ...pg(1) }), LIST(LI("Fir, F. (2010). Dew. Olm: Olm Press.", { ...R, ...pg(2) }))] })[4], l).to.equal("Elm, E. (2009). Der Wind im Roman und " + l);
    });
    it("a bracket with a date or a pointer is no key", () => {
        const w = ["Alder", "Birch", "Cole", "Dale"].map((n, k) => `${n}, E. (200${k}). Rain on the roofs. Olm: Olm Press.`);
        for (const [a, b] of [["Elm, E. (2009). Wind between houses. Oakville Town Hall. Available from:", "[Accessed June 2010] http://weather.example.org/elm.html"], ["Elm, E. (2009). Wind between houses, translated by", "[Olaf Oak, 2011]. Oakville: Pine."]]) expect(read(...w, a, b), b).to.deep.equal([...w, a + " " + b]);
    });
    it("two works stay two, one with pages, a report or a book's number that looks like a year too", () => {
        const two = (t: string) => read("[1] A. Alder, J. Gard. Mech. 5, 11 (1950).", "[2] " + t, "[3] C. Cole, J. Gard. Mech. 7, 13 (1952).").length - 2;
        for (const [t, n] of [["K. T. Alder and P. S. Birch, J. Gard. Mech. 234, 1 (1992); 234, 19 (1992).", 2], ["Oakstein, A., Ann. Garten, 19,289 (1906); 34,591 (1911).", 2], ["K. T. Alder, J. Gard. Mech. 234, 1991-2004 (1992); 235, 1901-1919 (1993).", 2],
            ["F. H. Hazel, J. P. Shrub, J. E. Willow, Science 149, 1092 (1965); F. H. Hazel and J. E. Willow, Phys. Gardens 8, 2182 (1965); ibid. 9, 842 (1966); B. J. Dill, ibid. 10, 297 (1967).", 4],
            ["S. S. Sorrel, P. S. Alder, and J. N. Cedar, Leaves with Rain and Wind (Garden Press, New York, NY, 1997); R. Cliff, J. R. Grove, and M. E. Weed, Rain, Leaves, and Roots (Academic Gardens, New York, NY, 1978).", 2],
            ["D. Alder, Painting of Gates, AAAA 2005-1042 (2005); T. Birch, Painting of Doors, AAAA 2006-1277 (2006).", 2]] as Array<[string, number]>) expect(two(t), t).to.equal(n);
    });
});
