// Node-tier unit tests for the numbers a numbered reference list misses (refhole142, 2026-12-24): src/lib/ref-holes.ts
// and what src/lib/ref-list.ts makes of it. Made-up references in the shapes the corpus showed.
import { expect } from "chai";
import { wvRefList } from "../../src/lib/ref-list";
import { wvHoleAtStart, wvHoleInside } from "../../src/lib/ref-holes";

interface Blk { type: string; content: Array<Blk | { text: string }>; anchor?: { pageRects: number[][] }; reference?: boolean; flowClass?: string; nextPart?: number[]; previousPart?: number[] }
let y = 0;
const block = (type: string, text: string, extra: Partial<Blk> = {}): Blk => { y += 12; return { type, anchor: { pageRects: [[1, 50, y, 400, y + 10]] }, content: [{ text }], ...extra }; };
const LI = (text: string, extra: Partial<Blk> = {}) => block("listitem", text, { reference: true, ...extra });
const FREE = (text: string, extra: Partial<Blk> = {}) => block("paragraph", text, extra);
const doc = (...items: Blk[]) => ({ content: [{ type: "heading", content: [{ text: "References" }] } as Blk, ...items.map((b) => (b.type === "listitem" ? { type: "list", content: [b] } as Blk : b))] });
const rows = (...items: Blk[]) => wvRefList(doc(...items)).entries.map((e) => e.text);
/** The same under no heading: what Zotero flagged, and nothing read under a title. */
const bare = (...items: Blk[]) => wvRefList({ content: doc(...items).content.slice(1) }).entries.map((e) => e.text);
/** Entries `from` to `to`, number written by `f`. */
const own = (from: number, to: number, f: (n: number) => string) => Array.from({ length: to - from + 1 }, (_x, k) => LI(f(from + k) + "A. Author, Phys. Rev. " + (from + k) + ", 101 (2001)."));
const glued = (n: number) => String(n), bracket = (n: number) => "[" + n + "] ", dot = (n: number) => n + ". ", paren = (n: number) => "(" + n + ") ";

describe("lib/ref-list -- a reference inside the row above, its number not read (refhole142)", () => {
    const two = (f: (n: number) => string, merged: string) => rows(...own(1, 3, f), LI(merged), ...own(6, 8, f));
    it("the number stuck to the author", () => {
        const r = two(glued, "4S. Marsh, Made-up Data (Reed Press, 1980). 5M. V. Gale, R. de Roy, and H. Gold, J. Fluid Mech. 883, A32 (2020).");
        expect(r.slice(3, 5)).to.deep.equal(["4 S. Marsh, Made-up Data (Reed Press, 1980).", "5 M. V. Gale, R. de Roy, and H. Gold, J. Fluid Mech. 883, A32 (2020)."]);
        expect(r.length).to.equal(8);
    });
    it("a number and a space", () => {
        const r = two((n) => n + " ", "4 S. Marsh, Waves (Reed Press, 1994). 5 H.-C. Chong, “Films,” Annu. Rev. 26, 103 (1994).");
        expect(r.slice(3, 5)).to.deep.equal(["4 S. Marsh, Waves (Reed Press, 1994).", "5 H.-C. Chong, “Films,” Annu. Rev. 26, 103 (1994)."]);
    });
    it("a star before the bracket, two of them in one row", () => {
        const r = rows(...own(1, 3, bracket), LI("[4] Stern MD. Sleep. Rev 2005;26:1e13. *[5] Ebram IO, Sharp CM. Drink. Exp Res 2013;37:539. *[6] Dhan R. Naps. Med 2006;12:379."), ...own(7, 9, bracket));
        expect(r.slice(3, 6)).to.deep.equal(["[4] Stern MD. Sleep. Rev 2005;26:1e13.", "[5] Ebram IO, Sharp CM. Drink. Exp Res 2013;37:539.", "[6] Dhan R. Naps. Med 2006;12:379."]);
    });
    it("two whole references after the first, a chain", () => {
        const r = rows(...own(1, 1, dot), LI("2. S. Ben et al., Monogr. 59, 13 (2019). 3. P. Bower, A. Thorn, Nature 525, 47 (2015). 4. I. Lopes, J. Hick, Syst. 2, 35 (2022)."), ...own(5, 9, dot));
        expect(r.map((t) => t.slice(0, 2))).to.deep.equal(["1.", "2.", "3.", "4.", "5.", "6.", "7.", "8.", "9."]);
    });
    /** A row Zotero read from two blocks, the second linked to the first. */
    const linked = (f: (n: number) => string, a: string, b: string) => {
        const list: Blk = { type: "list", content: [...own(1, 3, f), LI(a, { nextPart: [1, 4] }), LI(b, { previousPart: [1, 3] }), ...own(6, 8, f)] };
        return wvRefList({ content: [{ type: "heading", content: [{ text: "References" }] }, list] }).entries;
    };
    it("a scan's misread number, at the start of a block of its own", () => {
        for (const [f, a, b, n] of [
            [bracket, "[4] S. Gold, Modern Fluids (Reed Press, 1938).", "f5] W. C. Mack, Jr., Tech. Rep. 58 (1937).", "[5] W. C. Mack, Jr., Tech. Rep. 58 (1937)."],
            [paren, "(4) Wagner, C. Phys. Z. 5, 44 (1914).", "(j) OSTLERL,. and SANDER,. S. J. Chem. Phys. 3, 58 (1937).", "(5) OSTLERL,. and SANDER,. S. J. Chem. Phys. 3, 58 (1937)."],
            [(n: number) => n + " ", "4 Barda, J., Rept. No. 9, Reed, 1983.", "s Lumber, J. L, \"Comments,\" Phys. Fluids 4, 1992.", "5 Lumber, J. L, \"Comments,\" Phys. Fluids 4, 1992."],
        ] as Array<[(n: number) => string, string, string, string]>) {
            const es = linked(f, a, b);
            expect(es.map((e) => e.text).slice(3, 5)).to.deep.equal([a, n]);
            // Each row has its own block's box.
            expect(es[3].rects.length).to.equal(1);
            expect(es[4].rects.length).to.equal(1);
            expect(es[4].rects[0][2]).to.be.above(es[3].rects[0][2]);
        }
    });
    it("a misread number in a block no row held", () => {
        const r = rows(...own(1, 3, dot), FREE("iii. . Carter, Leo T., and Carver, Howard S.: Cooling Tests. Res. Memo. 55, 1955."), ...own(5, 8, dot));
        expect(r[3]).to.equal("4. Carter, Leo T., and Carver, Howard S.: Cooling Tests. Res. Memo. 55, 1955.");
        expect(r.length).to.equal(8);
    });
    it("a web address under its number: the row has its number, as its neighbours", () => {
        const es = linked((n) => n + " ", "4 Kahn J.W., On Mixing, Acta Met. 9, (1961).", "5 http://www.example.org/made-up.html, 14. March 2015.");
        expect(es.map((e) => e.label)).to.deep.equal(["1", "2", "3", "4", "5", "6", "7", "8"]);
        expect(es[4].text).to.equal("5 http://www.example.org/made-up.html, 14. March 2015.");
    });
    it("one misread start, two numbers missing: not known which, left as it is", () => {
        const a = "[4] S. Gold, Modern Fluids (Reed Press, 1938).", b = "f5] W. C. Mack, Jr., Tech. Rep. 58 (1937).";
        const list: Blk = { type: "list", content: [...own(1, 3, bracket), LI(a, { nextPart: [1, 4] }), LI(b, { previousPart: [1, 3] }), ...own(7, 9, bracket)] };
        const r = wvRefList({ content: [{ type: "heading", content: [{ text: "References" }] }, list] }).entries.map((e) => e.text);
        expect(r[3]).to.equal(a + " " + b);
    });
});

describe("lib/ref-list -- a row that holds one reference stays whole (refhole142)", () => {
    // 5 is missing in each: what looks like it is not a reference's number.
    const whole = (f: (n: number) => string, body: string, next = 6) => {
        const r = rows(...own(1, 3, f), LI(f(4) + body), ...own(next, next + 2, f));
        expect(r.length, body).to.equal(7);
        expect(r[3]).to.include(body);
    };
    it("a dimension, an ordinal", () => {
        whole(glued, "S. Marsh, Flows (Reed, 1980). 5D Visual Analysis, B. Hill, J. Imag. 3, 101 (1981).");
        whole(dot, "S. Marsh, Flows (Reed, 1980). 5th ed. A. Hill, Reed Press (1985).");
        expect(wvHoleAtStart("3D Smith, J. Imaging of flows. J. Imag. 3, 101 (1981).", 3)).to.equal(null);
        expect(wvHoleAtStart("2nd ed. A. Hill, Reed Press (1985).", 2)).to.equal(null);
    });
    it("a volume, a page, a year", () => {
        whole((n) => n + " ", "S. Marsh, J. Fluid Mech. (1980). 5, 101. A. Hill, ibid. 7, 22 (1981).");
        whole(dot, "S. Marsh, Proc. Roy. Soc. (1980) p. 5 A. Hill, 1981.");
        whole(dot, "S. Marsh, Flows, Reed, 1980, see also Ref. 5. A. Hill, 1981.");
        expect(wvHoleAtStart("12 (1990) 33.", 12)).to.equal(null);
        expect(wvHoleAtStart("12, 33. J. Smith, 1990.", 12)).to.equal(null);
        expect(wvHoleAtStart("1990. J. Smith, Waves, 1991.", 1)).to.equal(null);
    });
    it("the number is not missing, or its neighbour after it is not there", () => {
        const body = "[4] S. Marsh, Flows (Reed, 1980). *[5] A. Hill, J. Imag. 3, 101 (1981).";
        expect(rows(...own(1, 3, bracket), LI(body), ...own(5, 8, bracket))[3]).to.equal(body);
        expect(rows(...own(1, 4, dot), LI("5. S. Marsh, Flows (Reed, 1980). 6. A. Hill, J. Imag. 3, 101 (1981).")).length).to.equal(5);
    });
    it("a list whose numbers start again: a missing one is not known to be one", () => {
        const body = "4. S. Marsh, Flows (Reed, 1980). 5. A. Hill, J. Imag. 3, 101 (1981).";
        expect(rows(...own(1, 3, dot), LI(body), ...own(6, 8, dot), ...own(1, 3, dot))).to.include(body);
    });
});

describe("lib/ref-list -- a reference cut in two blocks, its number with the first (refhole142)", () => {
    it("at a line's end: the row without a number gets its first half and its number back", () => {
        const es = wvRefList(doc(...own(1, 3, glued), block("listitem", "4A. L. Klein, “Made-up agents: A study of the field and"), LI("what came next,” Made-up Chem. 22, 7 (2002)."), ...own(5, 8, glued))).entries;
        expect(es[3].text).to.equal("4 A. L. Klein, “Made-up agents: A study of the field and what came next,” Made-up Chem. 22, 7 (2002).");
        expect(es[3].label).to.equal("4");
        expect(es[3].rects.length).to.equal(2);
        expect(es.length).to.equal(8);
    });
    it("at a page's end, the first half taken for the page's foot", () => {
        const es = rows(...own(1, 3, bracket), FREE("[4]Made-up Collaboration and Other Collaboration,", { flowClass: "excluded" }), FREE("84", { flowClass: "excluded" }), LI("Circ. 256 (2019)."), ...own(5, 8, bracket));
        expect(es[3]).to.equal("[4] Made-up Collaboration and Other Collaboration, Circ. 256 (2019).");
        expect(es.length).to.equal(8);
    });
    it("both halves in no row: a row of its own, up to its year", () => {
        const es = bare(...own(1, 3, dot), FREE("4. Hill, A. W. & Wren, K. P. Role of sleep in"), FREE("metabolic disease. Obes. Rev. 18, 15–24 (2017)."), FREE("This review looks at the causes of things."), ...own(5, 8, dot));
        expect(es[3]).to.equal("4. Hill, A. W. & Wren, K. P. Role of sleep in metabolic disease. Obes. Rev. 18, 15–24 (2017).");
        expect(es.length).to.equal(8);
    });
    it("the list's first, cut at a hyphen before the page's foot", () => {
        const es = bare(FREE("[1] S. Y. Bean, J. Heron, Environmen-", { flowClass: "auxiliary" }), FREE("tal shedding, Clin. Dis. 62, 755 (2015)."), FREE("043391-9", { flowClass: "excluded" }), FREE("BEAN, HERON", { flowClass: "excluded" }), ...own(2, 8, bracket));
        expect(es[0]).to.equal("[1] S. Y. Bean, J. Heron, Environmen-tal shedding, Clin. Dis. 62, 755 (2015).");
    });
    it("no half without its year, and no row that is a reference of its own, is joined", () => {
        const a = rows(...own(1, 3, dot), FREE("4. Numbered line of the text with no year", { flowClass: "excluded" }), ...own(5, 8, dot));
        expect(a.length).to.equal(7);
        const c = bare(...own(1, 3, dot), FREE("4. The programme is one of the best examples of what was done, and its"), FREE("instruments flew in 1971."), ...own(5, 8, dot));
        expect(c.some((t) => /programme/.test(t))).to.equal(false);
        const b = rows(...own(1, 3, dot), FREE("4. Hill, A. W. A whole reference. Obes. Rev. 18, 15 (2017)."), LI("Kahn, B. Another reference, its number lost. J. Imag. 3, 101 (1981)."), ...own(6, 8, dot));
        expect(b.some((t) => /Hill.*Kahn/.test(t))).to.equal(false);
    });
});

describe("lib/ref-list -- a row whose number is not read gets it from the hole it stands in (refhole142)", () => {
    const read = (f: (n: number) => string, ...mid: string[]) => bareRows(...own(1, 3, f), ...mid.map((t) => LI(t)), ...own(4 + mid.length, 7 + mid.length, f));
    const bareRows = (...items: Blk[]) => wvRefList({ content: doc(...items).content.slice(1) }).entries;
    it("printed in a way of its own", () => {
        for (const [f, a, b] of [
            [(n: number) => n + " ", "4 online database at http://www.example.org/made-up.", "4 online database at http://www.example.org/made-up."],
            [bracket, "[4) Darrow, J. W., Made-up Gradients, SIAM 4, 10 (1967).", "[4] Darrow, J. W., Made-up Gradients, SIAM 4, 10 (1967)."],
            [dot, "4 * . Blank N, Sand MS: Drops. Made-up Adv 2020, 6, 99.", "4. Blank N, Sand MS: Drops. Made-up Adv 2020, 6, 99."],
        ] as Array<[(n: number) => string, string, string]>) {
            const es = read(f, a);
            expect(es[3].text).to.equal(b);
            expect(es[3].label).to.equal(f(4).trim());
            expect(es.length).to.equal(8);
        }
    });
    it("several works under it: each has the number", () => {
        const es = read((n) => n + " ", "4 (a) J. W. Chen, Made-up Chem. 12, 33 (1984); (b) R. B. Kahn, Made-up Am. 4, 15 (1988).");
        expect(es.map((e) => e.label)).to.deep.equal(["1", "2", "3", "4", "4", "5", "6", "7", "8"]);
    });
    it("lost or misread, as many rows as numbers missing", () => {
        const es = read(paren, "Golden, J. S.; Hale, M. J. Water Res. 1989, 5, 13.", "(S) Komar, S.; Nagel, R. Made-up J. 1990, 6, 57.");
        expect(es.map((e) => e.label)).to.deep.equal(["(1)", "(2)", "(3)", "(4)", "(5)", "(6)", "(7)", "(8)", "(9)"]);
        expect(es[4].text).to.equal("(5) Komar, S.; Nagel, R. Made-up J. 1990, 6, 57.");
        const first = bareRows(LI("I. S. H. Lane. Made-up Waves, Reed, 1945, p. 47."), ...own(2, 8, dot));
        expect(first[0].text).to.equal("1. S. H. Lane. Made-up Waves, Reed, 1945, p. 47.");
    });
    it("fewer rows than numbers missing, or a row that is no reference: no number is made up", () => {
        const es = bareRows(...own(1, 3, dot), LI("Kahn, B. A reference, its number lost. J. Imag. 3, 101 (1981)."), ...own(6, 9, dot));
        expect(es[3].label).to.equal(undefined);
        expect(read(dot, "of the drops, as said before in 1981.").some((e) => /^4/.test(e.text))).to.equal(false);
        expect(read(dot, "4D imaging of drops, J. Imag. 3, 101 (1981).").some((e) => e.label === "4.")).to.equal(false);
    });
});

describe("lib/ref-holes -- a number's place", () => {
    it("inside a text: after a sentence with a year, before an author", () => {
        const t = "J. Hall, Waves (1990). 7B. Hill, J. Imag. 3, 101 (1991).";
        expect(wvHoleInside(t, 7)).to.deep.equal({ at: 23, rest: 24, exact: true });
        expect(wvHoleInside(t, 8)).to.equal(null);
        expect(wvHoleInside("J. Hall, Waves. 7B. Hill, J. Imag. 3, 101 (1991).", 7)).to.equal(null);
    });
    it("a web address after the number, in a block of its own", () => {
        expect(wvHoleAtStart("10 http://www.example.org/made-up.html, 14. March 2015.", 10)).to.deep.equal({ at: 0, rest: 3, exact: true });
    });
    it("a line that goes on with a reference is no start", () => {
        for (const t of ["Phys. Rev. Lett. 12, 33 (1990).", "of drops, J. Hall, 1990.", "A. Hill, Waves, 1990."]) expect(wvHoleAtStart(t, 5), t).to.equal(null);
    });
});
