// Node-tier unit tests for src/lib/ref-cites.ts (where a paper cites each entry of its own
// reference list, from Zotero's `backRefs`) -- plain Node via `npm run test:unit`, no Zotero.
// The documents are small trees in the shape Zotero's structure data has (document-worker
// apply-refs.js Phase 2: a reference block's `backRefs` are paths to the TEXT nodes that cite
// it; each run's `anchor.textMap` a JSON list of lines [header, page, x1, y1, x2, y2, c, ...],
// c a character's width or [gap before it, width]). The cases are the backrefs study's
// (work/backrefs-feasibility-2026-12-02.md): Chellabi 2026's "Templin [1] introduced ...",
// its "Equations (7), (15) and (16)" linked to reference 7, Barenblatt 1996's prose block
// with 241 backRefs, 240 of them the exponent "2".
import { expect } from "chai";
import { wvRefCites, wvRefCiteSentence, wvRefCiteAround, wvRefCitePlaceText, wvRefCitesLines, wvRefCitesPages, WV_REF_CITES_MAX, numbersIn } from "../../src/lib/ref-cites";
import type { WvRefCite } from "../../src/lib/ref-cites";
import { wvRefList } from "../../src/lib/ref-list";

interface Run { text: string; style?: { sup?: boolean; sub?: boolean; italic?: boolean }; anchor?: { textMap?: string; pageRects?: number[][] }; refs?: number[][] }
interface Blk {
    type: string;
    content: Array<Blk | Run>;
    anchor?: { pageRects?: number[][] };
    reference?: boolean;
    backRefs?: number[][];
    nextPart?: number[];
    previousPart?: number[];
}
interface Doc { content: Blk[]; catalog?: { pages: Array<{ label?: string }> } }

/** A run of `text` on one line of page `page` at height `y`: the line's box from x 50 to
 *  500, the run starting `x0` points in, each non-space character 5 points wide. */
const run = (text: string, page = 0, y = 100, x0 = 0): Run => {
    const n = text.replace(/\s+/g, "").length;
    const ws: Array<number | number[]> = [];
    for (let i = 0; i < n; i++) ws.push(i === 0 ? [x0, 5] : 5);
    return { text, anchor: { textMap: JSON.stringify([[0, page, 50, y, 500, y + 10, ...ws]]) } };
};
const plain = (text: string): Run => ({ text });
/** A run linked forward to the blocks `refs`, as each run of one citation is. */
const link = (text: string, refs: number[][], page = 0, y = 100, x0 = 0): Run => ({ ...run(text, page, y, x0), refs });
const para = (...content: Array<Blk | Run>): Blk => ({ type: "paragraph", content });
const ref = (text: string, backRefs: number[][], extra: Partial<Blk> = {}): Blk => ({ type: "listitem", reference: true, content: [plain(text)], backRefs, ...extra });
const doc = (content: Blk[], labels?: string[]): Doc => ({ content, catalog: { pages: (labels || ["1", "2", "3", "4"]).map((label) => ({ label })) } });
const show = (c: WvRefCite) => c.pre + "**" + c.cite + "**" + c.post;

describe("lib/ref-cites -- wvRefCites()", () => {
    it("Chellabi 2026, entry [1]: the page label, the citation's own box, the sentence with the citation marked", () => {
        // "Templin [1] introduced the single streamtube, Strickland [2] the multiple streamtube, ..."
        const d = doc([
            para(run("Introduction")),
            para(plain("Several models exist. Templin "), run("[1]", 1, 300, 35), plain(" introduced the single streamtube, Strickland "), run("[2]", 1, 300, 200), plain(" the multiple streamtube. Paraschivoiu followed.")),
            ref("[1] Templin, R. J. Aerodynamic performance theory ...", [[1, 1]]),
            ref("[2] Strickland, J. H. The Darrieus turbine ...", [[1, 3]]),
        ]);
        const cs = wvRefCites(d, [[[1, 1]], [[1, 3]]]);
        expect(cs[0]).to.have.length(1);
        expect(cs[0][0].page).to.equal(1);
        expect(cs[0][0].label).to.equal("2");
        expect(cs[0][0].cite).to.equal("[1]");
        expect(show(cs[0][0])).to.equal("Templin **[1]** introduced the single streamtube, Strickland [2] the multiple streamtube.");
        // The box is the citation's own (x 50 + 35 = 85, 3 characters of 5 = 15 wide), not the line's 50-500.
        expect(cs[0][0].rects).to.deep.equal([[1, 85, 300, 100, 310]]);
        expect(cs[1][0].cite).to.equal("[2]");
    });

    it("never a count of 0: an entry without backRefs has no places, and a path to nothing is dropped", () => {
        const d = doc([para(plain("Text "), run("[1]")), ref("[1] A.", [])]);
        const cs = wvRefCites(d, [undefined, [], [[9, 9, 9]], [[0, 7]]]);
        expect(cs.map((c) => c.length)).to.deep.equal([0, 0, 0, 0]);
    });

    it("one place per text node: the same path twice (two parts of one entry) counts once", () => {
        const d = doc([para(plain("As shown by Smith "), run("[4]"), plain(".")), ref("[4] Smith.", [[0, 1]])]);
        expect(wvRefCites(d, [[[0, 1], [0, 1]]])[0]).to.have.length(1);
    });

    it("the citation's text goes up to the bracket that closes it, never to another's (refread145)", () => {
        const texts = ["Smith, A. 2001 Drops.", "Jones, B. 2003 Films.", "Brown, C. 2005 Jets.", "Green, D. 2007 Rims."];
        const d = doc([para(plain("as shown by "), run("Smith (2001"), plain(") and by "), run("Jones [2003", 0, 100, 120), plain("], then (see "),
            run("Brown 2005", 0, 100, 240), plain("), and "), run("Green (2007", 0, 100, 340), plain(", p. 3)."))]);
        const cs = wvRefCites(d, [[[0, 1]], [[0, 3]], [[0, 5]], [[0, 7]]], undefined, texts);
        expect(cs.map((c) => c.map((x) => x.cite))).to.deep.equal([["Smith (2001)"], ["Jones [2003]"], ["Brown 2005"], ["Green (2007"]]);
        expect(cs[0][0].post.startsWith(" and by")).to.equal(true);
    });

    it("two nodes of one citation on one line count once (Klaseboer et al. + 2014), their boxes joined", () => {
        const d = doc([para(plain("An alternative theory has been proposed recently ("), run("Klaseboer et al.", 0, 200, 100), plain(" "),
            run("2014", 0, 200, 190), plain(")."))]);
        const cs = wvRefCites(d, [[[0, 1], [0, 3]]])[0];
        expect(cs).to.have.length(1);
        expect(cs[0].cite).to.equal("Klaseboer et al. 2014");
        expect(cs[0].rects).to.deep.equal([[0, 150, 200, 260, 210]]);
    });

    it("two citations of one entry on one line, apart, count twice", () => {
        const d = doc([para(plain("First "), run("[3]", 0, 100, 20), plain(" is compared with the later results of the same group "), run("[3]", 0, 100, 300), plain("."))]);
        expect(wvRefCites(d, [[[0, 1], [0, 3]]])[0]).to.have.length(2);
    });

    it("in document order, whatever the order of the paths", () => {
        const d = doc([
            para(plain("Early "), run("[5]", 0), plain(".")),
            para(plain("Middle "), run("[5]", 1), plain(".")),
            para(plain("Late "), run("[5]", 2), plain(".")),
        ]);
        expect(wvRefCites(d, [[[2, 1], [0, 1], [1, 1]]])[0].map((c) => c.page)).to.deep.equal([0, 1, 2]);
    });

    it("Chellabi 2026: \"Equations (7), (15) and (16)\" linked to reference 7 is no place", () => {
        const d = doc([
            para(plain("Combining Equations "), run("(7)"), plain(", "), run("(15)"), plain(" and "), run("(16)"), plain(" gives the torque.")),
            para(plain("The streamtube model "), run("[7]"), plain(" is used.")),
        ]);
        const cs = wvRefCites(d, [[[0, 1], [1, 1]], [[0, 3]], [[0, 5]]]);
        expect(cs[0].map((c) => c.cite)).to.deep.equal(["[7]"]);
        expect(cs[1]).to.have.length(0);
        expect(cs[2]).to.have.length(0);
    });

    for (const [before, cite] of [["from Eq. ", "(3)"], ["as in Eqs. (2) and ", "(3)"], ["shown in Fig. ", "2"], ["see Figure ", "4"], ["in Table ", "1"], ["in Sect. ", "3"], ["in equations ", "( 3 )"]]) {
        it("an equation, figure or table number is no place: \"" + before + cite + "\"", () => {
            const d = doc([para(plain("We compute it " + before), run(cite), plain(" here."))]);
            expect(wvRefCites(d, [[[0, 1]]])[0]).to.have.length(0);
        });
    }
    it("the word in the citing text itself (\"Eq. (3)\", \"Fig. 2\") is no place either", () => {
        const d = doc([para(plain("From "), run("Eq. (3)"), plain(" and "), run("Fig. 2"), plain("."))]);
        expect(wvRefCites(d, [[[0, 1], [0, 3]]])[0]).to.have.length(0);
    });
    it("a citation inside a math block is no place", () => {
        const d = doc([{ type: "math", content: [plain("x = y"), run("2")] }]);
        expect(wvRefCites(d, [[[0, 1]]])[0]).to.have.length(0);
    });

    it("Barenblatt 1996: a block with 241 backRefs, 240 of them the text \"2\", gets no place", () => {
        const kids: Run[] = [];
        for (let i = 0; i < 240; i++) { kids.push(plain(" u = x")); kids.push(run("2", 1 + (i % 3), 100 + (i % 40) * 12)); }
        kids.push(plain(" as Barenblatt "), run("[12]"));
        const d = doc([para(...kids)]);
        const paths = kids.map((_k, i) => [0, i]).filter((_p, i) => i % 2 === 1);
        expect(paths).to.have.length(241);
        expect(wvRefCites(d, [paths])[0]).to.have.length(0);
    });
    it("more than WV_REF_CITES_MAX places is no list at all", () => {
        const kids: Run[] = [];
        for (let i = 0; i <= WV_REF_CITES_MAX; i++) { kids.push(plain(" Sentence number " + i + ". Shown in ")); kids.push(run("[" + (i + 1) + "]", 0, 10 + i)); }
        const d = doc([para(...kids)]);
        expect(wvRefCites(d, [kids.map((_k, i) => [0, i]).filter((_p, i) => i % 2 === 1)])[0]).to.have.length(0);
    });
    it("30 places, 27 of them the one tiny text \"2\", is a prose block too", () => {
        const ps: Blk[] = [];
        for (let i = 0; i < 30; i++) ps.push(para(plain("The area grows as r"), run(i < 27 ? "2" : "[8]", i % 4, 100 + i), plain(" here.")));
        expect(wvRefCites(doc(ps), [ps.map((_p, i) => [i, 1])])[0]).to.have.length(0);
    });
    it("a superscript reference cited 12 times as \"3\" keeps its places", () => {
        const ps: Blk[] = [];
        for (let i = 0; i < 12; i++) ps.push(para(plain("Bubbles collapse in study " + i), run("3", i % 3, 100 + i), plain(" and more.")));
        const d = doc(ps);
        expect(wvRefCites(d, [ps.map((_p, i) => [i, 1])])[0]).to.have.length(12);
    });

    it("a block two entries share (a merged number cut in two) gives each the citations of its own number", () => {
        const d = doc([para(plain("See "), run("[2]"), plain(" and also "), run("[3]", 0, 100, 200), plain("."))]);
        const both = [[0, 1], [0, 3]];
        const cs = wvRefCites(d, [both, both], ["[2]", "[3]"]);
        expect(cs[0].map((c) => c.cite)).to.deep.equal(["[2]"]);
        expect(cs[1].map((c) => c.cite)).to.deep.equal(["[3]"]);
    });
    it("Chellabi 2026: \"[3,4]\" linked to entries [3] and [4] is a place of both", () => {
        const d = doc([para(plain("and Paraschivoiu "), run("[3,4]"), plain(" the double multiple streamtube."))]);
        const cs = wvRefCites(d, [[[0, 1]], [[0, 1]]], ["3.", "4."]);
        expect(cs.map((c) => c.length)).to.deep.equal([1, 1]);
    });
    it("one author-year citation linked to two entries is a place of both", () => {
        const d = doc([para(plain("as shown before ("), run("Smith 2001; Jones 2003"), plain(")."))]);
        expect(wvRefCites(d, [[[0, 1]], [[0, 1]]]).map((c) => c.length)).to.deep.equal([1, 1]);
    });
    it("a range \"[4-6]\" linked to entry 5 stays entry 5's", () => {
        const d = doc([para(plain("Methods "), run("[4–6]"), plain(" exist."))]);
        const cs = wvRefCites(d, [[[0, 1]], [[0, 1]]], ["[1]", "[5]"]);
        expect(cs[1]).to.have.length(1);
        expect(cs[0]).to.have.length(0);
    });

    // Review of 2026-12-02 (correctness + data quality): an object word right before the
    // citation drops it only when the citing text is that object's number.
    for (const [name, before, cite, after] of [
        ["Berenson's equation [13] (Baumeister 1973)", "For example, Berenson's equation ", "[13]", " predicts a low minimum temperature."],
        ["a heated plate [12]", "Drop impact on a heated plate ", "[12]", " was used."],
        ["the scattering cross section [3]", "The scattering cross section ", "[3]", " was used."],
        ["a flat plate (Blasius 1908)", "the boundary layer on a flat plate ", "(Blasius 1908)", " was used."],
        ["the previous section (Smith 2014)", "as reviewed in the previous section ", "(Smith 2014)", " here."],
        ["the water table [7]", "the water table ", "[7]", " was used."],
        ["a solar panel [2]", "a solar panel ", "[2]", " was used."],
        ["a superscript after \"plate.\"", "Drops bounce on a heated plate.", "12", " The vapour layer forms."],
        ["a superscript after \"figure.\"", "This is a key figure.", "4", " Then more."],
        ["a superscript glued to \"plate\"", "Drops bounce on a heated plate", "12", " and the vapour layer forms."],
        ["control: Fig. 3 [12]", "as in Fig. 3 ", "[12]", " was used."],
    ]) {
        it("a real citation after an object word is kept: " + name, () => {
            const d = doc([para(plain(before), run(cite), plain(after))]);
            expect(wvRefCites(d, [[[0, 1]]])[0].map((c) => c.cite)).to.deep.equal([cite]);
        });
    }
    it("Baumeister 1973: \"equations (26) and (34)\" linked to reference 34 is still no place", () => {
        const d = doc([para(plain("Combining equations (26) and "), run("(34)"), plain(" gives the minimum.")), para(plain("Combining Equations "), run("(2)–(5)"), plain(" gives it."))]);
        expect(wvRefCites(d, [[[0, 1]], [[1, 1]]]).map((c) => c.length)).to.deep.equal([0, 0]);
    });

    it("Baumeister 1973: a bare \"(N)\" in a paper that cites with \"[N]\" is an equation number, no place", () => {
        // Equation tags alone in the margin, "condition (20)", "Nation (28)" (OCR): Zotero linked
        // each to reference N; the paper's citations are "[N]".
        const d = doc([
            para(plain("Boiling was measured "), run("[1]"), plain(" and again "), run("[2]", 0, 100, 200), plain(".")),
            para(plain("The film "), run("[3]"), plain(" collapses, as Berenson "), run("[1]", 0, 100, 250), plain(" found.")),
            para(run("(2)")),
            para(plain("When condition "), run("(20)"), plain(" holds, it boils.")),
            para(plain("The peak frequency is 5 "), run("(3)"), plain(" kHz.")),
        ]);
        const cs = wvRefCites(d, [[[0, 1], [1, 3]], [[0, 3], [2, 0]], [[1, 1], [4, 1]], [[3, 1]]], ["[1]", "[2]", "[3]", "[20]"]);
        expect(cs.map((c) => c.map((x) => x.cite))).to.deep.equal([["[1]", "[1]"], ["[2]"], ["[3]"], []]);
    });
    it("a paper that cites with \"(N)\" keeps its \"(N)\" citations", () => {
        const d = doc([para(plain("Boiling was measured "), run("(1)"), plain(" and again "), run("(2)", 0, 100, 200), plain(".")), para(plain("The film "), run("(1)"), plain(" collapses."))]);
        expect(wvRefCites(d, [[[0, 1], [1, 1]], [[0, 3]]], ["1.", "2."]).map((c) => c.length)).to.deep.equal([2, 1]);
    });

    it("Liu 2021: a numbered entry's place holds its number (\"nly\" inside \"only\" linked to reference 36 is none)", () => {
        const d = doc([para(plain("Li et al. described why the drop produced o"), run("nly"), plain(" impact noise "), run("[36]", 0, 100, 300), plain("."))]);
        expect(wvRefCites(d, [[[0, 1], [0, 3]]], ["[36]"])[0].map((c) => c.cite)).to.deep.equal(["[36]"]);
    });

    it("Josserand 2016: an author-year place naming another year is none (\"Thoroddsen2002\" under the 2016 entry)", () => {
        const d = doc([
            para(plain("A very thin liquid jet is formed, called the ejecta sheet ("), run("Thoroddsen2002"), plain(").")),
            para(plain("The jet was studied by "), run("Josserand & Thoroddsen 2016"), plain(".")),
            para(plain("as shown by "), run("Hicks & Purvis2011,2013"), plain(".")),
        ]);
        const cs = wvRefCites(d, [[[0, 1], [1, 1]], [[2, 1]]], undefined,
            ["JOSSERAND, C. & THORODDSEN, S. 2016 Drop impact on a solid surface. Annu. Rev. Fluid Mech. 48, 365-391.", "HICKS, P. D. & PURVIS, R. 2013 Liquid-solid impacts. J. Fluid Mech. 735, 120-149."]);
        expect(cs[0].map((c) => c.cite)).to.deep.equal(["Josserand & Thoroddsen 2016"]);
        expect(cs[1].map((c) => c.cite)).to.deep.equal(["Hicks & Purvis2011,2013"]);
    });
    it("a block two author-year entries share: each keeps the citations of its own year", () => {
        const d = doc([para(plain("as shown by "), run("Smith (2001)"), plain(" and by "), run("Jones (2003)", 0, 100, 200), plain("."))]);
        const both = [[0, 1], [0, 3]];
        const cs = wvRefCites(d, [both, both], undefined, ["Smith, A. 2001 Drops.", "Jones, B. 2003 Films."]);
        expect(cs.map((c) => c.map((x) => x.cite))).to.deep.equal([["Smith (2001)"], ["Jones (2003)"]]);
    });

    it("Liu 2021: Zotero's near-copies of a paragraph give one place, not three", () => {
        // The paper's own two: a long paragraph three times (pages 4, 4, 5), and a short one
        // drawn twice, 2 points across and 13 down.
        const franz = (p: number, y: number) => para(plain("Franz "), run("[10]", p, y), plain(" noted that the impact sound of a drop behaves as a simple dipole source near the water surface. The acoustic energy of the initial impact is given by"));
        const energy = (y: number, x0: number) => para(plain("The energy radiated by a surface dipole "), run("[17]", 3, y, x0), plain(" is given by:"));
        const d = doc([franz(3, 87), franz(3, 74), franz(4, 734), energy(183, 320), energy(170, 318), para(plain("Elsewhere "), run("[17]", 6), plain(" again."))]);
        const cs = wvRefCites(d, [[[0, 1], [1, 1], [2, 1]], [[3, 1], [4, 1], [5, 1]]], ["[10]", "[17]"]);
        expect(cs.map((c) => c.map((x) => x.page))).to.deep.equal([[3], [3, 6]]);
    });
    it("the same paragraph twice in the same box is one place, however short", () => {
        const d = doc([para(plain("From "), run("[4]", 1, 300, 20), plain(".")), para(plain("From "), run("[4]", 1, 300, 20), plain("."))]);
        expect(wvRefCites(d, [[[0, 1], [1, 1]]], ["[4]"])[0]).to.have.length(1);
    });
    it("Sharma & Dixit 2020: two sentences, one ending and one starting with \"Kolinski et al.[10]\", are two places", () => {
        const d = doc([
            para(plain("In such cases, the drop spreads on a thin layer of gas beneath it. Kolinski et al."), run("10", 0, 169, 411), plain(" noted that large shear rates generated in this gas layer can lead to excessive dissipation, reducing the coefficient of restitution.")),
            para(plain("which will help resolve the discrepancy between the values reported by de Ruiter et al.11 and Kolinski et al."), run("10", 1, 660, 306)),
        ]);
        expect(wvRefCites(d, [[[0, 1], [1, 1]]], ["10."])[0]).to.have.length(2);
    });
    it("Sadhal 1997, Eggers & Villermaux 2008: the same credit line under two figures is two places", () => {
        const d = doc([
            para(plain("FIGURE 4.9. Temporal histories of gas-phase Sherwood numbers. Reprinted from "), run("[91]", 0, 332, 6), plain(", with permission.")),
            para(plain("FIGURE 4.10. Temporal histories of component and total mass transfer rates. Reprinted from "), run("[91]", 0, 83, 26), plain(", with permission.")),
            para(plain("crossover from the Euler to the Navier–Stokes solution. Reprinted with permission from "), run("[74]", 1, 569, 150), plain(". Copyright 2002 by the American Physical Society.")),
            para(plain("the right picture is taken at an angle to show overturning. Reprinted with permission from "), run("[74]", 1, 414, 290), plain(". Copyright 2002 by the American Physical Society.")),
            para(run("[12]", 2, 100), plain(" Reprinted from Ref. "), run("[13]", 2, 100, 200), plain(".")),
            para(plain("Reprinted from Ref. "), run("[13]", 2, 400, 200), plain(".")),
        ]);
        const cs = wvRefCites(d, [[[0, 1], [1, 1]], [[2, 1], [3, 1]], [[4, 2], [5, 1]]], ["[91]", "[74]", "[13]"]);
        expect(cs.map((c) => c.length)).to.deep.equal([2, 2, 2]);
    });

    // Skeptic's review of 2026-12-02: Zotero's backRef names the FIRST run of a citation, the
    // others carry the same forward `refs`.
    it("Wadsworth 2020 (Science Advances): \"(\" + italic \"10\" + \"–\" + \"12\" + \")\" is one citation, of entries 10, 11 and 12", () => {
        const to = [[1], [2], [3]];
        const d = doc([
            para(plain("across all eruption styles ["), link("(", to, 0, 200, 100), link("10", to, 0, 200, 105), link("–", to, 0, 200, 115), link("12", to, 0, 200, 120), link(")", to, 0, 200, 130), plain("], indicating that it does not determine it.")),
            ref("10. A.", [[0, 1]]), ref("11. B.", [[0, 1]]), ref("12. C.", [[0, 1]]), ref("13. D.", []),
        ]);
        const cs = wvRefCites(d, [[[0, 1]], [[0, 1]], [[0, 1]], undefined], ["10.", "11.", "12.", "13."]);
        expect(cs.map((c) => c.map((x) => x.cite))).to.deep.equal([["(10–12)"], ["(10–12)"], ["(10–12)"], []]);
        expect(cs[1][0].post).to.equal("], indicating that it does not determine it.");
        // One box: x 50 + 100 = 150 to 50 + 130 + 5 = 185.
        expect(cs[0][0].rects).to.deep.equal([[0, 150, 200, 185, 210]]);
    });
    it("Brandenbourger 2019: \"[\" + \"16–18\" + \"]\"; Herminghaus 1998: \"(\" + \"9 –11\" + \")\"", () => {
        const a = [[2], [3], [4]], b = [[5], [6], [7]];
        const d = doc([
            para(plain("barometric pressure, tectonic stresses "), link("[", a), link("16–18", a), link("]", a), plain(" and more.")),
            para(plain("It is readily shown "), link("(", b), link("9 –11", b), link(")", b), plain(" that it dewets.")),
        ]);
        const cs = wvRefCites(d, [[[0, 1]], [[0, 1]], [[1, 1]], [[1, 1]]], ["[17]", "[18]", "(9)", "(10)"]);
        expect(cs.map((c) => c.map((x) => x.cite))).to.deep.equal([["[16–18]"], ["[16–18]"], ["(9 –11)"], ["(9 –11)"]]);
    });
    it("a run linked elsewhere, or not at all, ends the citation", () => {
        const d = doc([para(plain("See "), link("[1", [[1]]), link("]", [[1]]), link("[2]", [[2]], 0, 100, 60), plain(" 3 and "), link("[1]", [[1]], 0, 100, 200), plain("."))]);
        expect(wvRefCites(d, [[[0, 1], [0, 5]], [[0, 3]]], ["[1]", "[2]"]).map((c) => c.map((x) => x.cite))).to.deep.equal([["[1]", "[1]"], ["[2]"]]);
    });
    it("a path to a later run of a citation already read on is not a second place", () => {
        const to = [[1], [2]];
        const d = doc([para(plain("See "), link("(", to), link("4", to, 0, 100, 5), link(", ", to), link("5", to, 0, 100, 20), link(")", to, 0, 100, 25), plain("."))]);
        expect(wvRefCites(d, [[[0, 1], [0, 4]]], ["5."])[0].map((x) => x.cite)).to.deep.equal(["(4, 5)"]);
    });
    it("the number read on still falls under the other rules: equations \"(3)\" and the value \"O(1)\" in pieces", () => {
        const to = [[1]];
        const d = doc([
            para(plain("yield the time between eruptions by substitution into equations "), link("(", to), link("3", to), link(")", to), plain(".")),
            para(plain("The ratio is O"), link("(", to), link("3", to), link(")", to), plain(" here.")),
            para(plain("shown by Pinhasi et al "), link("(", to), link("3", to), link(")", to), plain(".")),
        ]);
        expect(wvRefCites(d, [[[0, 1], [1, 1], [2, 1]]], ["3."])[0].map((x) => x.page + x.cite + x.pre)).to.deep.equal(["0(3)shown by Pinhasi et al "]);
    });
    for (const [name, first, rest, entry] of [
        ["Phillips 2005", "Phillips (2001", ["b", ", 2002"], "Phillips, W. R. C. 2002 Langmuir circulations beneath growing or decaying surface waves. J. Fluid Mech. 469, 317–342."],
        ["Bremond 2007", "Taylor (1959", ["a, b", ", 1960"], "Taylor, G. I. 1960 Formation of thin flat sheets of water. Proc. R. Soc. Lond. A 259, 1–17."],
        ["Qiao & Duncan 2001", "Duncan et al. (1994", ["a, b", ", 1999"], "Duncan, J. H., Qiao, H., Philomin, V. & Wenz, A. 1999 Gentle spilling breakers: crest profile evolution. J. Fluid Mech. 379, 191–222."],
        ["Doak & Vanden-Broeck 2020", "Vanden-Broeck (1984", ["a,b", ", 1986"], "VANDEN-BROECK, J.-M. 1986 Pointed bubbles rising in a two-dimensional tube. Phys. Fluids 29, 1343–1344."],
    ] as Array<[string, string, string[], string]>) {
        it("a year's letter in italics does not end the citation: " + name, () => {
            const to = [[1], [2]];
            const d = doc([para(plain("we here follow "), link(first, to), ...rest.map((x) => link(x, to)), plain(") and set it to 1."))]);
            expect(wvRefCites(d, [[[0, 1]]], undefined, [entry])[0].map((c) => c.cite)).to.deep.equal([first + rest.join("") + ")"]);
        });
    }

    // Numbered lists cited by name: the entry's own author, and no other year.
    for (const [name, cite, label, entry, want] of [
        ["Kalantari 2006", "Kalantari and Tropea (2006d", "45.", "45. Kalantari D, Tropea C (2006d) Spray impact onto rigid walls.", 1],
        ["Frising 2006's table", "Speth et al.", "[12]", "[12] Speth, H., Pfennig, A., Chatterjee, M., and Franken, H. (2002) Coalescence of secondary dispersions.", 1],
        ["Brennen 1994", "Berlekom (1978", "[2]", "[2] Bark, G. and van Berlekom. W.B.. \"Experimental investigations of cavitation noise.\" Proc. 12th ONR Symp., 1978.", 1],
        ["Lenormand 2006", "Darcy 1856", "1", "1 Darcy, H. (1856). Les fontaines publiques de la ville de Dijon, exposition et application.", 1],
        ["Thoroddsen & Thoranel 2012", "Thoroddsen (2002", "4.", "4. Thoroddsen, S. T. The ejecta sheet generated by the impact of a drop. J. Fluid Mech. 2002.", 1],
        ["another year is none", "Thoroddsen (2012", "4.", "4. Thoroddsen, S. T. The ejecta sheet generated by the impact of a drop. J. Fluid Mech. 2002.", 0],
        ["another author is none", "Worthington (2002", "4.", "4. Thoroddsen, S. T. The ejecta sheet generated by the impact of a drop. J. Fluid Mech. 2002.", 0],
        ["a part of a word is none", "nly", "[36]", "[36] Li, Only, A. Impact noise.", 0],
    ] as Array<[string, string, string, string, number]>) {
        it("a numbered entry cited by its author's name: " + name, () => {
            const d = doc([para(plain("as shown by "), run(cite), plain(") in experiments."))]);
            expect(wvRefCites(d, [[[0, 1]]], [label], [entry])[0]).to.have.length(want);
        });
    }

    // Prose that Zotero typed as math.
    for (const [name, cite, label, entry, want] of [
        ["Knezevic 2002", "[45]", "[45]", "[45] Grove, J. W. Front tracking.", 1],
        ["Majda & Bertozzi 2002", "Beale et al. (1984", "", "Beale, J. T., Kato, T., and Majda, A., “Remarks on the breakdown of smooth solutions for the 3-D Euler equations,” Commun. Math. Phys. 94, 61–66, 1984.", 1],
        ["Lappa 2007", "Bassano, 2003", "", "Bassano E., (2003), \"Numerical simulation of thermo-solutal-capillary migration of a dissolving drop\"", 1],
        ["another number is none", "[4]", "[45]", "[45] Grove, J. W. Front tracking.", 0],
        ["a bare number is none", "45", "[45]", "[45] Grove, J. W. Front tracking.", 0],
        ["a name without the year is none", "Beale", "", "Beale, J. T. 1984 Remarks.", 0],
    ] as Array<[string, string, string, string, number]>) {
        it("in a math block: " + name, () => {
            const d = doc([{ type: "math", content: [plain("The detailed application of front tracking is described by Grove "), run(cite), plain(".")] }]);
            expect(wvRefCites(d, [[[0, 1]]], [label || undefined], [entry])[0]).to.have.length(want);
        });
    }

    // Exponents, in papers with numbered references.
    for (const [before, cite, after] of [
        ["at Oh = 10−", "3", " can be seen"], ["μ = 0.89 × 10−", "3", " Pa·s"], ["tolerances were set to 1×10-", "3", " and"], ["velocities of × 10 ", "6", "."], ["E ∼ 10−", "12", " J"],
        ["a density ρ = 998 kg/m", "3", " and surface tension"], ["a current of 5 mA/cm", "2", " was"], ["W/cm", "2", " [84]"], ["S-PDMS is 1 × 1 cm", "2", " and"], ["g = 9.81 m/s", "2", "."], ["v0 = 5 m s−", "1", " slows"], ["2530 kg m-", "3", " 5."],
        ["scaling law rk ∼ We", "1", "/4, where rk"], ["Dmax ∝Re", "1", "/5 in"], ["as R−", "3", "/2 λ."], ["4 5 6 7 x810−", "4", " s"], ["and μ = 1 10 ", "3", " Pa s."], ["(kh)", "4", "/2 [117]"],
    ]) {
        it("an exponent is no place: \"" + before + "\" + \"" + cite + "\" + \"" + after + "\"", () => {
            const d = doc([para(plain("We note that " + before), run(cite), plain(after))]);
            expect(wvRefCites(d, [[[0, 1]]], [cite + "."], [""])[0]).to.have.length(0);
        });
    }
    for (const [before, cite, after] of [
        ["as Kolinski et al.", "3", " noted"], ["in drops of water,", "2", " and"], ["found in many films", "3", "."], ["the coalescence of ten drops", "10", " shows"], ["see refs", "3", "–5"], ["in the system", "2", " we"], ["of HKUST", "3", " and"],
    ]) {
        it("a superscript citation is kept: \"" + before + "\" + \"" + cite + "\"", () => {
            const d = doc([para(plain("We note that " + before), run(cite), plain(after))]);
            expect(wvRefCites(d, [[[0, 1]]], [cite + "."], [""])[0]).to.have.length(1);
        });
    }

    // Second skeptic's review of 2026-12-02.
    for (const [name, before, ten, dash, last, after] of [
        ["Jose & Cubaud 2017, 10 to 19", "a better understanding of coalescence [3–9] and dynamic wetting [", "10", "–", "19", "]. As the balance between"],
        ["Li 2012, superscript 10 to 12", "microgels, and even cross-linked polymer networks.", "10", "−", "12", " "],
        ["Zhang 2018, after a semicolon", "on smooth and textured surfaces;", "10", "−", "17", " "],
    ]) {
        it("a range from 10, both its ends linked, is no power of ten: " + name, () => {
            const d = doc([para(plain(before), link(ten, [[1]], 0, 100, 10), plain(dash), link(last, [[2]], 0, 100, 25), plain(after))]);
            expect(wvRefCites(d, [[[0, 1]], [[0, 3]]], ["10.", last + "."]).map((c) => c.map((x) => x.cite))).to.deep.equal([["10"], [last]]);
        });
    }
    it("a power of ten whose \"10\" is a run of its own, not linked, is still no place (BMP6VBK8, \"10−6\")", () => {
        const d = doc([para(plain("the width was about "), plain("10"), plain("−"), link("6", [[2]]), plain(" m."))]);
        expect(wvRefCites(d, [[[0, 3]]], ["6."])[0]).to.have.length(0);
    });

    for (const [name, before, cite, after] of [
        ["Ismadi 2011", "The Reynolds number Re= R", "2", " / , being the kinematic viscosity"],
        ["Berberović 2009", "the Froude number Fr = U", "2", "/gD"],
        ["Li 2014", "gives the definition of the variance σ", "2", "(x) of x"],
        ["Kays & Crawford 1993", "stream function; see Eq. (8-9), m", "2", "/s"],
        ["Skylar-Scott 2019", "3D architectures with a minimum voxel size approaching D", "3", "."],
        ["Latka 2018", "an impact velocity of V = 3.4 ± 0.1 m s ", "1", ". This resulted in"],
        ["Henry 2002", "may be as weak as 10 kJ mol ", "1", " or as strong"],
        ["Li 2016", "for 100 cycles at 850 mA g ", "1", ".137"],
        ["Li 2016, cubed", "with a density of 4.82 g cm ", "3", " is comparable"],
        ["Torrisi 2012", "The highest μ is ∼50 cm2 V ", "1", " s 1, combined"],
        ["Dandekar 2020", "we show that Rm c scales as We", "1", "~5 (Equation 15)"],
        ["German 2009", "given by Wec = 7.9 x 1010 Oh", "2", ".8. Whereas"],
        ["Sharaborin 2021", "Calculate the velocity un+", "1", " f using Equation (6)"],
        ["Wildeman & Sun 2016", "an electrostatic pressure Pe = ", "1", " 2 e0E2"],
        ["no paper, a bare value", "is close to the power law ∼ ", "3", " here"],
        ["Kirby & Purvis 2013", "of normal extent O(Re−1/", "5", ") and the sublayer"],
    ]) {
        it("an exponent, an index or a value is no place: " + name + ", \"" + before.slice(-12) + "\" + \"" + cite + "\"", () => {
            const d = doc([para(plain(before), run(cite), plain(after))]);
            expect(wvRefCites(d, [[[0, 1]]], [cite + "."], [""])[0]).to.have.length(0);
        });
    }
    for (const [before, cite, after] of [
        // (Missed on purpose since the third review, a symbol or a unit being before them: "300 K" + "5",
        // "type I" + "3", "Na+" + "3", "2-D" + "4", "U.S.A." + "2"; none in its 2399 papers.)
        ["we follow Young’s", "2", " law"], ["drops ", "3", " and"], ["at high speed ", "1", " in"], ["reviewed by Re. al.", "1", " too"],
    ]) {
        it("a superscript citation is kept: \"" + before + "\" + \"" + cite + "\"", () => {
            const d = doc([para(plain("We note that "), plain(before), run(cite), plain(after))]);
            expect(wvRefCites(d, [[[0, 2]]], [cite + "."], [""])[0]).to.have.length(1);
        });
    }

    /** A paper's places of one entry `n`: `bad` times after `at`, then `good` times after `word`. */
    const many = (n: string, at: string[], bad: number, word: string, good: number, tail = " again."): Doc => {
        const ps: Blk[] = [];
        for (let i = 0; i < bad; i++) ps.push(para(plain("In measurement number " + i + " we read " + at[i % at.length]), run(n, i % 4, 100 + i), plain(tail)));
        for (let i = 0; i < good; i++) ps.push(para(plain("In study number " + i + " the " + word), run(n, i % 4, 300 + i), plain(" are so.")));
        return doc(ps);
    };
    for (const [name, n, at, bad, word, good] of [
        ["Li 2016, entry 1: 65 exponents of 70", "1", ["a capacity of 850 mA g ", "an area of 916–2385 m2 g "], 65, "sorption sites.", 5],
        ["Barrett et al., entry 1", "1", ["that Γm+", "that κm+", "a norm ‖P − p‖L2 of O(h "], 76, "spurious velocities", 0],
        ["Li 2014, entry 2", "2", ["the variance σ"], 38, "errors", 0],
        ["O'Dowd 2002, entry 23: \"cm23\" for cm−3", "23", ["500 atoms cm", "a source of 103 cm"], 30, "organic species", 1],
        ["Fardin 2022, entry 1: a stacked fraction", "1", ["the dynamics follow the "], 30, "pinching of drops", 0],
        ["Mitrovic 2002, entry 21: \"(T1T)21\"", "21", ["a rate of 17(T1T)"], 30, "work of Recchia et al.", 2],
    ] as Array<[string, string, string[], number, string, number]>) {
        it("an entry most of whose many places are exponents keeps its citations only: " + name, () => {
            const d = many(n, at, bad, word, good, name.startsWith("Fardin") ? " 2 regime." : undefined);
            expect(wvRefCites(d, [d.content.map((_p, i) => [i, 1])], [n + "."], [""])[0].map((c) => c.pre.includes("study number"))).to.deep.equal(Array(good).fill(true));
        });
    }
    it("In 2008, entry 2: among its exponents, the citation \"2,\" (its comma in the run) stays", () => {
        const d = many("2", ["where r", "the group ρgR", "an area z"], 30, "", 0);
        d.content.push(para(plain("important to numerous natural and technological processes."), run("2,", 2, 50), plain(" 3 Analysis based on photographs")));
        expect(wvRefCites(d, [d.content.map((_p, i) => [i, 1])], ["2."], [""])[0].map((c) => c.cite)).to.deep.equal(["2,"]);
    });
    it("Wang 2022, entry 2: among its exponents, \"spray cooling,\" + \"2\" + \" 3D printing\" stays (no stacked fraction)", () => {
        const d = many("2", ["where r", "the group ρgR", "an area z"], 30, "", 0);
        d.content.push(para(plain("such as rain drops impacting on soil, spray cooling,"), run("2", 2, 50), plain(" 3D printing, and more")));
        d.content.push(para(plain("as given by Burzynski and Bansmer"), run("2", 2, 90), plain(" 3.7 6 0.4")));
        expect(wvRefCites(d, [d.content.map((_p, i) => [i, 1])], ["2."], [""])[0].map((c) => c.pre.slice(-9))).to.deep.equal([" cooling,", "d Bansmer"]);
    });
    it("Rozhkov 2003, entry 1 (\"experiments,1\") and Machrafi 2011, entry 8 (\"[\" + \"8\" + \"]\") keep every place", () => {
        const a = many("1", ["the present experiments,", "that of water.", "our previous experiments"], 28, "lamella.", 0);
        expect(wvRefCites(a, [a.content.map((_p, i) => [i, 1])], ["1"], [""])[0]).to.have.length(28);
        const b = many("8", ["in the previous work [", "the time scale used in ["], 37, "lines of [", 0);
        expect(wvRefCites(b, [b.content.map((_p, i) => [i, 1])], ["8."], [""])[0]).to.have.length(37);
    });
    it("Hu 2022: \"(Figure 1c),29\" is a citation, \"Figures 1c, 29\" is not", () => {
        for (const [before, cite, want] of [["can achieve directional rolling (Figure 1c),", "29", 1], ["the trend is the same (Fig. 8e),", "57", 1], ["(see Section 2.3),", "36", 1], ["in Figures 1c, ", "29", 0], ["the conservation-of-mass equations (5-22) and ", "(5)", 0], ["in Eqs. (7), (15) and ", "16", 0]] as Array<[string, string, number]>) {
            expect(wvRefCites(doc([para(plain(before), run(cite), plain(" here."))]), [[[0, 1]]], [cite + "."], [""])[0], before).to.have.length(want);
        }
    });
    it("an interval is no place: \"a1/a0 ∈ [3, 4]\" (Bremond 2003), also in a math block", () => {
        const d = doc([para(plain("c’est-à-dire (a1 + a2)/a0 ∈ "), run("[3, 4]"), plain(".")), { type: "math", content: [plain("0 = "), run("[3, 2]")] }, para(plain("which leads to "), run("[3, 4]"), plain(".")), para(plain("Symbols: + "), run("[3]", 0, 200), plain("; circles = "), run("[3]", 0, 200, 200), plain("."))]);
        expect(wvRefCites(d, [[[0, 1], [1, 1], [2, 1], [3, 1], [3, 3]]], ["[3]"])[0].map((c) => c.pre)).to.deep.equal(["which leads to ", "Symbols: + ", "Symbols: + [3]; circles = "]);
    });
    it("a \"(N)\" after \"Ref.\" or its author's name is a citation in a paper that cites \"[N]\" too (Sadhal 1997)", () => {
        const d = doc([
            para(plain("Drops splash "), run("[1]"), plain(" and "), run("[2]", 0, 100, 60), plain(" or "), run("[3]", 0, 100, 120), plain(".")),
            para(plain("as in Ref. "), run("(2)"), plain(".")),
            para(plain("see Peric, Kessler, & Scheurer "), run("(81)"), plain(".")),
            para(plain("the equation of Nation "), run("(81)", 0, 200), plain(".")),
            para(plain("Films "), run("[1]", 1), plain(" break.")),
        ]);
        const cs = wvRefCites(d, [[[0, 1], [4, 1]], [[0, 3], [1, 1]], [[0, 5]], [[2, 1], [3, 1]]], ["[1]", "[2]", "[3]", "[81]"], ["", "", "", "[81] M. Peric, R. Kessler, and G. Scheurer, Comparison of finite-volume methods."]);
        expect(cs.map((c) => c.map((x) => x.pre + x.cite))).to.deep.equal([["Drops splash [1]", "Films [1]"], ["Drops splash [1] and [2]", "as in Ref. (2)"], ["Drops splash [1] and [2] or [3]"], ["see Peric, Kessler, & Scheurer (81)"]]);
    });
    for (const [cite, own] of [["3−7", 5], ["3‐7", 5], ["3‑7", 5], ["3‒7", 5], ["³⁷", 37], ["［３］", 3]] as Array<[string, number]>) {
        it("a number's other signs are read: \"" + cite + "\" holds " + own, () => {
            const d = doc([para(plain("as shown before "), run(cite), plain(" in films."))]);
            expect(wvRefCites(d, [[[0, 1]]], [own + "."])[0]).to.have.length(1);
        });
    }
    it("the same sentence far apart in the paper is two places", () => {
        const sentence = (p: number) => para(plain("The energy radiated by a surface dipole "), run("[17]", p), plain(" is given by: the integral."));
        expect(wvRefCites(doc([sentence(0), sentence(3)]), [[[0, 1], [1, 1]]], ["[17]"])[0]).to.have.length(2);
    });

    // Third skeptic's review of 2026-12-02: a rule on positive evidence. A number counts where a
    // citation can stand, drawn as this paper's certain citations are.
    /** A raised run, linked. */
    const sup = (text: string, page = 0, y = 100, x0 = 0): Run => ({ ...run(text, page, y, x0), style: { sup: true } });
    const low = (text: string): Run => ({ ...plain(text), style: { sub: true } });
    const only = (before: Run[], cite: Run, after: string) => doc([para(...before, cite, plain(after))]);
    for (const [name, before, cite, after] of [
        ["P9FYD2IV", "the drag force Fd ∼ ρV", "2", "D2"], ["FQHB3FHF", "τs = (2/9)ρs r ", "2", " s /μa"], ["7FVW2BC5", "a velocity rAUmax ", "2", " is"],
        ["GJI373EA", "at r = 3.10 ", "4", " m"], ["X2ZZYBFV", "scales as v 0.", "9", " here"], ["letters, Greek and Latin", "where We = ρU", "2", "D/σ"], ["4πr", "over 4πr", "2", " then"],
        ["letters ending in a capital", "with ρRV", "2", "/σ"], ["gD", "the group gD", "2", " is"], ["10, its minus lost", "from 1 to 10 ", "4", " m"], ["a fraction's top in two digits", "as r 21/", "6", " then"],
        ["a unit and no number", "in nN m ", "1", " as"], ["[mm s", "flow speed [mm s ", "1", "] here"], ["a bracket of symbols", "where (t − t0)", "3", " is"], ["a bracket of one symbol", "by (leqR)", "2", "."],
        ["a decimal", "that Pe0.", "5", " remains"], ["a word's letters", "we also need equat", "1", "ions for"], ["a footnote's own mark", "", "9", " Ertel, Hans (1904–1971)"],
        ["after a unit", "in one cm", "3", " construct"], ["after a function", "with tan", "2", " θ"],
    ]) {
        it("a low number where no citation can stand is no place: " + name, () => {
            expect(wvRefCites(only([plain(before)], sup(cite), after), [[[0, 1]]], [cite + "."], [""])[0]).to.have.length(0);
        });
    }
    it("after a lowered run (\"D\" + sub \"max\" + sup \"2\"), an italic \"Re\" too, a low number is no place", () => {
        expect(wvRefCites(only([plain("the area D"), low("max")], sup("2"), " grows"), [[[0, 2]]], ["2."])[0]).to.have.length(0);
        expect(wvRefCites(only([plain("as "), { ...plain("uu"), style: { italic: true } }], sup("2"), " grows"), [[[0, 2]]], ["2."])[0]).to.have.length(0);
        expect(wvRefCites(only([plain("Sharma "), { ...plain("et al."), style: { italic: true } }], sup("2"), " found"), [[[0, 2]]], ["2."])[0]).to.have.length(1);
    });
    for (const [name, before, cite, after] of [
        ["et al.,", "Bouwhuis et al.,", "8", " who"], ["a bracket of words", "in air (see the review)", "3", " and"], ["a bracket with a year", "by Euler (1755).", "9", " For"],
        ["a year, then a stop", "by Worthington in 1876.", "1", " Since"], ["a name", "As Kelvin", "2", " gave"], ["capitals", "coated with PDMS", "4", " and"], ["capitals, several of them, in a bracket", "is the carbides (TMCs),", "4", " which"], ["a quotation", "called “crown.”", "5", " It"], ["a value that ends its sentence", "is about 650.", "7", " Table II"], ["a decimal one", "an exponent 0.8.", "4", " Very"], ["a value and its unit, then a comma", "and ro = 2.5 mm,", "4", " once"], ["a name in two capitals", "due to McKinley", "6", " and"],
    ]) {
        it("a low number where a citation stands is one: " + name, () => {
            expect(wvRefCites(only([plain(before)], sup(cite), after), [[[0, 1]]], [cite + "."], [""])[0]).to.have.length(1);
        });
    }
    it("a paper that cites \"[N]\": a raised number is none, wherever it stands; after \"Ref.\" it is one", () => {
        const d = doc([
            para(plain("Boiling "), run("[1]"), plain(" and "), run("[2]", 0, 100, 60), plain(" or "), run("[3]", 0, 100, 120), plain(".")),
            para(plain("the analysis"), sup("2"), plain(" shows")),
            para(plain("as in Refs. 1 and "), run("2"), plain(" here")),
            para(plain("Table 1 gives the sites"), sup("12"), plain(" here")),
            ...[0, 1, 2, 3, 4, 5, 6].map((k) => para(plain("Freezing in case " + k + " "), run("[3]", 1, 100 + 20 * k), plain("."))),
        ]);
        const cs = wvRefCites(d, [[[0, 1]], [[0, 3], [1, 1], [2, 1]], [[0, 5], ...[4, 5, 6, 7, 8, 9, 10].map((k) => [k, 1])], [[3, 1]]], ["[1]", "[2]", "[3]", "[12]"]);
        expect(cs.map((c) => c.map((x) => x.cite))).to.deep.equal([["[1]"], ["[2]", "2"], Array(8).fill("[3]"), []]);
    });
    it("numbers in square brackets whose brackets Zotero left outside its link are citations: \"[26e\" + \"29\", \"[see, e.g., \" + \"3\"", () => {
        const d = doc([
            para(plain("Boiling "), run("[1]"), plain(" and "), run("[2]", 0, 100, 60), plain(" or "), run("[1]", 0, 100, 120), plain(".")),
            para(plain("the model [10,26e"), run("29"), plain("].")),
            para(plain("investigated [see, e.g., "), run("3,5"), plain("].")),
            para(plain("its volume [m"), sup("3"), plain("] and")),
        ]);
        const cs = wvRefCites(d, [[[0, 1], [0, 5]], [[0, 3]], [[1, 1]], [[2, 1], [3, 1]]], ["[1]", "[2]", "[29]", "[3]"]);
        expect(cs.map((c) => c.length)).to.deep.equal([2, 1, 1, 1]);
    });
    /** Six certain citations, raised, right after a word (or after a space). */
    const certain = (space: string): Blk[] => [11, 12, 13, 14, 15, 16].map((n, k) => para(plain("Films were drawn out in this study" + space), sup(n + "," + (n + 10), k % 3, 100 + k), plain(" here.")));
    it("a paper whose citations follow the word at once: a low number after a space is none (\"m s 1\", \"curves 2\")", () => {
        for (const [space, want] of [["", [1, 0]], [" ", [1, 1]]] as Array<[string, number[]]>) {
            const d = doc([...certain(space), para(plain("the drops"), sup("2"), plain(" fall")), para(plain("the curves "), sup("3"), plain(" fall"))]);
            const cs = wvRefCites(d, [...certain(space).map((_b, k) => [[k, 1]]), [[6, 1]], [[7, 1]]], ["11.", "12.", "13.", "14.", "15.", "16.", "2.", "3."]);
            expect(cs.slice(6).map((c) => c.length)).to.deep.equal(want);
        }
    });
    it("a paper whose citations are raised: a low plain number is none, its equations' tags neither", () => {
        const d = doc([...certain(""), para(plain("the drops "), run("2"), plain(" fall")), para(plain("see ref "), run("3"), plain(" here")), para(plain("boundary conditions (14) and "), run("(11)"), plain(" at the surface")), para(plain("from "), run("(4)"), plain(" we"))]);
        const cs = wvRefCites(d, [...certain("").map((_b, k) => [[k, 1]]), [[6, 1]], [[7, 1]], [[8, 1]], [[9, 1]]], ["11.", "12.", "13.", "14.", "15.", "16.", "2.", "3.", "11.", "4."]);
        expect(cs.map((c) => c.length)).to.deep.equal([1, 1, 1, 1, 1, 1, 0, 1, 0, 0]);
    });
    it("a paper that cites \"(N)\" (Science, PNAS) keeps every one, whatever its exponents", () => {
        const ps = [1, 2, 3, 4].map((n) => para(plain("Drops were seen to bounce "), run("(" + n + ")", 0, 100 + n), plain(".")));
        const ex = [0, 1, 2, 3, 4].map((k) => para(plain("a speed of " + k + " m/s"), sup("2", 1, 100 + k), plain(" and")));
        const cs = wvRefCites(doc([...ps, ...ex, para(plain("Javad Mostaghimi,"), sup("1,2", 0, 50), plain(" and"))]), [[[0, 1]], [[1, 1], ...ex.map((_b, k) => [4 + k, 1])], [[2, 1]], [[3, 1]]], ["1.", "2.", "3.", "4."]);
        expect(cs.map((c) => c.map((x) => x.cite))).to.deep.equal([["(1)"], ["(2)"], ["(3)"], ["(4)"]]);
    });

    it("a list of low numbers, whole, is a citation wherever it stands (IX9TNXC6 \"150 .\" + \"7,8\"), as the paper's citations are drawn", () => {
        const d = doc([...certain(""), para(plain("angles above 150 ."), sup("7,8"), plain(" Wetting")), para(plain("scales as P e"), sup("1/2Ca1"), plain("/3 here"))]);
        const cs = wvRefCites(d, [...certain("").map((_b, k) => [[k, 1]]), [[6, 1]], [[7, 1]]], ["11.", "12.", "13.", "14.", "15.", "16.", "7.", "1."]);
        expect(cs.slice(6).map((c) => c.length)).to.deep.equal([1, 0]);
    });
    it("a document that cites both ways (a thesis of papers) keeps its raised numbers: they come in lists too", () => {
        const sq = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((k) => para(plain("Freezing in case " + k + " "), run("[3]", 1, 100 + 20 * k), plain(".")));
        const up = [0, 1, 2].map((k) => para(plain("In its chapter " + k + " the rivers"), sup("1,2", 2, 100 + 20 * k), plain(" are so.")));
        const one = para(plain("the flume"), sup("1", 3), plain(" is so"));
        const of = (bs: Blk[]) => wvRefCites(doc(bs), [bs.map((_b, k) => [k, 1]).filter((_q, k) => k >= 10), bs.slice(0, 10).map((_b, k) => [k, 1])], ["1.", "3."])[0].length;
        expect(of([...sq, ...up, one])).to.equal(4);
        expect(of([...sq, one])).to.equal(0);
    });
    // Fourth skeptic's review of 2026-12-02 (probes <tmp>/zz-skeptic-backrefs): exponents still kept,
    // and real citations dropped since 1ff7efc9. A paper of raised citations, or one of "[N]".
    const raisedCtx = (): Blk[] => [11, 12, 13, 14, 15, 16].map((n, k) => para(plain("Films were drawn out in this study"), sup(n + "," + (n + 10), 1 + (k % 2), 100 + 20 * k), plain(" here.")));
    const squareCtx = (): Blk[] => [0, 1, 2, 3, 4, 5].map((k) => para(plain("Freezing in case " + k + " "), run("[13]", 1, 100 + 20 * k), plain(".")));
    /** The places of the test paragraph's run `at`, its entry labelled `label`, in a paper of the
     *  context's way. */
    const inPaper = (ctx: "raised" | "square" | "none", runs: Run[], at: number, label: string): number => {
        const c = ctx === "raised" ? raisedCtx() : ctx === "square" ? squareCtx() : [];
        const refs = c.map((_b, k) => [[k, 1]]);
        const labels = c.map((_b, k) => (ctx === "raised" ? (11 + k) + "." : "[13]"));
        const cs = wvRefCites(doc([...c, para(...runs)]), [...refs, [[c.length, at]]], [...labels, label], [...labels.map(() => ""), ""]);
        return cs[cs.length - 1].length;
    };
    it("\"9−15\" linked at its first number only: a place of each entry it holds", () => {
        const d = doc([para(plain("of practical importance."), { ...sup("9"), refs: [[1], [2], [3]] } as never, sup("−", 0, 100, 5), sup("15", 0, 100, 10), plain(" Recent"))]);
        expect(wvRefCites(d, [[[0, 1]], [[0, 1]], [[0, 1]]], ["9.", "10.", "11."]).map((c) => c.length)).to.deep.equal([1, 1, 1]);
    });
    it("a long range holds its last number", () => expect(inPaper("square", [plain("many works "), run("[10–75]", 1), plain(" exist")], 1, "[75]")).to.equal(1));
    it("\"[298–9]\" holds 299", () => expect(inPaper("square", [plain("many works "), run("[298–9]", 1), plain(" exist")], 1, "[299]")).to.equal(1));
    it("51 citations of two runs each are 51 places", () => {
        const ps = Array.from({ length: 51 }, (_x, k) => para(plain("In case " + k + " of "), run("Quill et al.", k, 100, 0), plain(" "), run("2014", k, 100, 60), plain(".")));
        expect(wvRefCites(doc(ps), [ps.flatMap((_b, k) => [[k, 1], [k, 3]])])[0]).to.have.length(51);
    });
    it("an exponent inside an interval's bracket is no citation", () => expect(inPaper("raised", [plain("for Re in the range [10"), sup("3", 1), plain(", 10"), sup("5", 1), plain("] here")], 1, "3.")).to.equal(0));
    it("a name linked to several numbered entries goes to the one of its year", () => {
        const d = doc([para(plain("as shown by "), run("Quill (2014"), plain(") in air."))]);
        expect(wvRefCites(d, [[[0, 1]], [[0, 1]]], ["5.", "6."], ["5. Quill, A. (2012) Drops.", "6. Quill, A. (2014) Films."]).map((c) => c.length)).to.deep.equal([0, 1]);
    });
    it("\"Re = 5, 2000 and 3000\" is no citation", () => expect(inPaper("square", [plain("for Re = "), run("5", 1), plain(", 2000 and 3000")], 1, "[5]")).to.equal(0));
    it("\"In 1998, 3 drops\" neither", () => expect(inPaper("square", [plain("In 1998, "), run("3", 1), plain(" drops were filmed")], 1, "[3]")).to.equal(0));
    it("\"Ref. 3, 0.5 mm\": the value after it is not of its group", () => expect(inPaper("none", [plain("As in Ref. "), run("3", 1), plain(", 0.5 mm drops were used")], 1, "3.")).to.equal(1));
    it("\"Ref. 3, 10000 drops\": nor is a number of five digits, cut to four", () => expect(inPaper("none", [plain("As in Ref. "), run("3", 1), plain(", 10000 drops were filmed")], 1, "3.")).to.equal(1));
    it("\"Quill’s (2014\" names its author", () => {
        const p = doc([para(plain("following "), run("Quill’s (2014"), plain(") law."))]);
        expect(wvRefCites(p, [[[0, 1]]], ["4."], ["4. Quill, A. (2014) Drops on walls."])[0]).to.have.length(1);
    });
    it("the first run of a citation has no box: the second's is taken, nothing is thrown", () => {
        // No text map and no box anywhere for the first run of the citation, as the second linked to the same entry has.
        const d = doc([para(plain("as seen "), { text: "(4,", refs: [[9]] } as Run, link("5)", [[9]], 0, 100, 20), plain(" here"))]);
        expect(wvRefCites(d, [[[0, 1]]], ["4."])[0].map((c) => c.rects.length)).to.deep.equal([1]);
    });
    for (const [name, ctx, runs, at, label] of [
        ["a function in a bracket: \"(1 − cos θ)\" + \"2\"", "raised", [plain("the energy scales as (1 − cos θ)"), sup("2", 1), plain(" for a drop")], 1, "2."],
        ["\"(sin α)\" + \"2\"", "raised", [plain("we find (sin α)"), sup("2", 1), plain(" here")], 1, "2."],
        ["\"sech\" + \"2\"", "raised", [plain("the soliton profile sech"), sup("2", 1), plain(" kx")], 1, "2."],
        ["\"coth\", \"arctan\", \"erfc\", \"sgn\"", "raised", [plain("then coth"), sup("2", 1), plain(" x, arctan"), sup("2", 1, 120), plain(" y, erfc"), sup("2", 1, 140), plain(" z, sgn"), sup("2", 1, 160), plain(" w")], 1, "2."],
        ["a capital and max: \"Umax\" + \"2\"", "raised", [plain("the pressure ρ Umax"), sup("2", 1), plain(" grows")], 1, "2."],
        ["a power of ten's range: \"Re ∼ 10\" + \"2–3\"", "raised", [plain("for Re ∼ 10"), sup("2–3", 1), plain(" the flow")], 1, "2."],
        ["the same in a paper of \"[N]\"", "square", [plain("for Re ∼ 10"), sup("2–3", 1), plain(" the flow")], 1, "[2]"],
        ["a unit in brackets, its minus and raise lost: \"U [m s \" + \"1\" + \"] is\"", "square", [plain("the speed U [m s "), run("1", 1), plain("] is")], 1, "[1]"],
        ["\"ρ [kg m \" + \"3\" + \"]\" in a paper of raised numbers", "raised", [plain("density ρ [kg m "), run("3", 1), plain("] is")], 1, "3."],
        ["the last author's affiliation at the block's end", "raised", [plain("Alba Sicher, Tianqi Sai and Viola Bauernfeind"), sup("1,2", 0, 50)], 1, "1."],
        ["a single author's affiliation, its own number after it", "raised", [plain("Mette-Jane Thoranel"), sup("1", 0, 50), plain(" 1 LadHyX, CNRS")], 1, "1."],
        ["a time unit's exponent, its minus lost: \"3 per year\" + \"1\"", "raised", [plain("a rate of 3 per year"), sup("1", 1), plain(" here")], 1, "1."],
        ["an ion's charge: \"Fe\" + \"3+\"", "raised", [plain("the ions of Fe"), sup("3+", 1), plain(" in water")], 1, "3."],
    ] as Array<[string, "raised" | "square", Run[], number, string]>) {
        it("an exponent is no place: " + name, () => {
            expect(inPaper(ctx, runs, at, label)).to.equal(0);
        });
    }
    for (const [name, ctx, runs, at, label] of [
        ["after a two-letter name: \"Zhang and Wu\" + \"3\"", "raised", [plain("as shown by Zhang and Wu"), sup("3", 1), plain(" the drop")], 1, "3."],
        ["\"observed by Li\" + \"4\"", "raised", [plain("This was observed by Li"), sup("4", 1), plain(" in jets")], 1, "4."],
        ["after a bracket: \"(We)\" + \"3\"", "raised", [plain("the Weber number (We)"), sup("3", 1), plain(" sets it")], 1, "3."],
        ["\"(Fig. 2)\" + \"5\"", "raised", [plain("splashing occurs (Fig. 2)"), sup("5", 1), plain(" and")], 1, "5."],
        ["a value and a comma: \"at Re = 1000,\" + \"3\"", "raised", [plain("at Re = 1000,"), sup("3", 1), plain(" which")], 1, "3."],
        ["after an exponent and a comma: \"Re ≈ 10\" + \"4\" + \",\" + \"3\"", "raised", [plain("at Re ≈ 10"), sup("4", 1), plain(","), sup("3", 1, 100, 20), plain(" which")], 3, "3."],
        ["after an exponent, in a paper of \"[N]\": \"10\" + \"4\" + \" [3]\"", "square", [plain("at Re ≈ 10"), sup("4", 1), plain(" "), run("[3]", 1, 100, 20)], 3, "[3]"],
        ["glued to the next word: \"studies\" + \"3\" + \"which\"", "raised", [plain("in recent studies"), sup("3", 1), plain("which")], 1, "3."],
        ["a number after it: \"work\" + \"2\" + \" 5 years ago\"", "raised", [plain("in earlier work"), sup("2", 1), plain(" 5 years ago")], 1, "2."],
        ["a range: \"studies\" + \"3–5\"", "raised", [plain("in recent studies"), sup("3–5", 1), plain(" which")], 1, "4."],
        ["a list: \"studies\" + \"1,3,7\"", "raised", [plain("in recent studies"), sup("1,3,7", 1), plain(" which")], 1, "3."],
        ["a range in three runs, entry 5", "raised", [plain("in recent studies"), sup("3", 1), sup("–", 1, 100, 5), sup("5", 1, 100, 10), plain(" which")], 3, "5."],
        ["a caption's citation: \"adapted from Thoroddsen\" + \"4\"", "raised", [plain("FIG. 2. Snapshots of the splash, adapted from Thoroddsen"), sup("4", 1), plain(".")], 1, "4."],
        ["after panels: \"Panels (a)–(c)\" + \"4\"", "raised", [plain("FIG. 3. Panels (a)–(c)"), sup("4", 1), plain(" show it.")], 1, "4."],
        ["after a formula: \"in pure H2O\" + \"6\"", "raised", [plain("in pure H2O"), sup("6", 1), plain(" drops")], 1, "6."],
        ["after a bracket that ends the sentence: \"(θ > 90°).\" + \"6\"", "raised", [plain("on hydrophobic surfaces (θ > 90°)."), sup("6", 1), plain(" They")], 1, "6."],
        ["a plain number after \"Ref.\" in a paper of \"[N]\"", "square", [plain("see Ref. "), run("5", 1), plain(" here")], 1, "[5]"],
        ["\"(3)\" after a word, in a paper without other citations", "none", [plain("bounce "), run("(3)", 1), plain(".")], 1, "3."],
    ] as Array<[string, "raised" | "square" | "none", Run[], number, string]>) {
        it("a real citation is kept: " + name, () => {
            expect(inPaper(ctx, runs, at, label)).to.equal(1);
        });
    }
    // The same rules over 2399 papers (corpus run of 2026-12-02): what a first try lost or added.
    for (const [name, ctx, runs, at, label, want] of [
        ["5KNEPL23: \"[e.g., \" + \"147–150\" + \"]\"", "square", [plain("in nuclear reactor thermo hydraulics [e.g., "), run("147–150", 1), plain("] and")], 1, "[148]", 1],
        ["N5UUQSXD: \"[19**, \" + \"20,21\" + \"]\"", "square", [plain("additive technologies [19**, "), run("20,21", 1), plain("], in")], 1, "[21]", 1],
        ["DERBYJW9: a page-0 \"[1]\" after two capitalised words", "square", [plain("Figure 1 Computational Science "), run("[1]", 0, 50)], 1, "[1]", 1],
        ["a caption's elements: \"Au,\" + \"6\"", "raised", [plain("to fractionate Au,"), sup("6", 1), plain(" CdSe/ZnS")], 1, "6.", 1],
        ["a garbled formula: \"Dc2E2/R2T2C\" + \"4\"", "raised", [plain("namely, < Dc2E2/R2T2C"), sup("4", 1), plain(" ( 1 Hz")], 1, "4.", 0],
        ["a symbol in a bracket: \"4π/ 3(Dm/2)\" + \"3\"", "raised", [plain("calculated with Vm = 4π/ 3(Dm/2)"), sup("3", 1), plain(".")], 1, "3.", 0],
        ["a polynomial's \"Ax\" + \"3\"", "raised", [plain("of the form xy D Ax"), sup("3", 1), plain(" C Bx2")], 1, "3.", 0],
        ["a power of ten before a comma: \"1.25 × 10,\" + \"3\"", "raised", [plain("82.50 < We < 1.25 × 10,"), sup("3", 1), plain(" 4.44")], 1, "3.", 0],
        ["an ion: \"occupied by Na\" + \"1\"", "raised", [plain("one occupied by Na"), sup("1", 1), plain(" and the other")], 1, "1.", 0],
    ] as Array<[string, "raised" | "square", Run[], number, string, number]>) {
        it("corpus case: " + name, () => {
            expect(inPaper(ctx, runs, at, label)).to.equal(want);
        });
    }
    it("a range of three runs keeps its group, and \"Re ≈ 10\" + \"4\" + \",\" + \"3\" cites only 3", () => {
        const d = doc([...raisedCtx(), para(plain("at Re ≈ 10"), sup("4", 1), plain(","), sup("3", 1, 100, 20), plain(" which"))]);
        const cs = wvRefCites(d, [...raisedCtx().map((_b, k) => [[k, 1]]), [[6, 3]]], ["11.", "12.", "13.", "14.", "15.", "16.", "3."]);
        expect(cs[6].map((c) => c.cite)).to.deep.equal(["3"]);
    });
    it("a long number in a square bracket is read in no time (a regex that tried every cut of it took seconds)", () => {
        const d = doc([para(plain("the code [" + "1234567890".repeat(3) + "= "), run("3"), plain(" is so"))]);
        const t0 = Date.now();
        wvRefCites(d, [[[0, 1]]], ["3."]);
        expect(Date.now() - t0).to.be.below(300);
    });
    it("no place holds a 0 (\"(0, 1)\", \"[0, 1]\"), but a citation's own brackets end it (SAEWS897, \"[40] −0.003\")", () => {
        const d = doc([para(plain("in the interval [0,"), run("1"), plain("] of it")), para(plain("the mode ("), run("2"), plain(",0) is")), para(plain("LB-FEM "), run("[40]"), plain(" −0.00288 ± 0.00271"))]);
        expect(wvRefCites(d, [[[0, 1]], [[1, 1]], [[2, 1]]], ["[1]", "[2]", "[40]"]).map((c) => c.length)).to.deep.equal([0, 0, 1]);
    });
    it("an author's affiliation is no place (\"Alba Sicher,1 Tianqi Sai,1 Viola Bauernfeind\")", () => {
        const d = doc([para(plain("Alba Sicher,"), sup("1"), plain(" Tianqi Sai,"), sup("2", 0, 100, 60), plain(" and Viola Bauernfeind")), para(plain("as Lord Rayleigh"), sup("1", 0, 300), plain(" examined"))]);
        expect(wvRefCites(d, [[[0, 1], [1, 1]], [[0, 3]]], ["1.", "2."]).map((c) => c.length)).to.deep.equal([1, 0]);
    });
    it("a paper whose \"(N)\" follow their authors' names cites so, whatever its \"[N]\" equations (JYW7DBBR)", () => {
        const eq = [0, 1, 2, 3, 4, 5].map((k) => para(plain("which gives "), run("[1]", 2, 100 + 20 * k), plain(" and so on in case " + k + ".")));
        const d = doc([...eq, para(plain("as Gauss "), run("(3)"), plain(" showed")), para(plain("as Garoff "), run("(8)"), plain(" showed")), para(plain("as Beaglehole "), run("(2)"), plain(" showed")), para(plain("from theory "), run("(2)", 1), plain(" too"))]);
        const cs = wvRefCites(d, [eq.map((_b, k) => [k, 1]), [[6, 1]], [[7, 1]], [[8, 1], [9, 1]]], ["1.", "3.", "8.", "2."], ["", "3. Gauss, K. F., Werke", "8. Schwartz, L. W., and Garoff, S.", "2. Beaglehole, D., J. Phys. Chem."]);
        expect(cs.slice(1).map((c) => c.length)).to.deep.equal([1, 1, 2]);
    });
    it("the entry's number may be in another run of the same group (3NAKQVHM \"9\" + \"−\" + \"15\", FM32Z3DE \"2,\" + \"3\", \"[12,1\" + \"8]\")", () => {
        const L = (text: string, x0: number): Run => ({ ...sup(text, 0, 100, x0), refs: [[9]] });
        const d = doc([
            para(plain("of practical importance."), L("9", 0), { ...plain("−"), style: { sup: true } }, { ...sup("15", 0, 100, 20), refs: [[8]] }, plain(" Recent")),
            para(plain("courses have been described,"), L("2,", 0), { ...sup("3", 0, 100, 20), refs: [[8]] }, plain(" and a list")),
            para(plain("as shown ["), link("12,1", [[7]]), link("8]", [[6]], 0, 100, 30), plain(" here")),
            para(plain("a width of 10"), { ...plain("−"), style: { sup: true } }, sup("9", 0, 300), plain(" m")),
        ]);
        const cs = wvRefCites(d, [[[0, 1]], [[1, 1]], [[2, 1]], [[3, 2]]], ["11.", "3.", "18.", "10."]);
        expect(cs.map((c) => c.map((x) => x.cite))).to.deep.equal([["9−15"], ["2,3"], ["12,18"], []]);
    });
    it("captions of two figures that end alike are two places (YRU4LD57, FIG. 10 and FIG. 11)", () => {
        const cap = (n: string, y: number) => para(plain("FIG. " + n + ". Profiles of " + (n === "10" ? "the mean velocity" : "the turbulent stress") + " across the mixing layer, each scaled with its own thickness and the difference between the two streams. The lines are the present results and the symbols are the measurements in the mixing layer by Bell and Mehta"), sup("6", 0, y), plain(" (open circles) and from the direct simulation of Rogers and Moser (dashed line) as shown in the text above."));
        expect(wvRefCites(doc([cap("10", 100), cap("11", 400)]), [[[0, 1], [1, 1]]], ["6."])[0]).to.have.length(2);
        expect(wvRefCites(doc([cap("10", 100), cap("10", 110)]), [[[0, 1], [1, 1]]], ["6."])[0]).to.have.length(1);
    });

    // Primkulov 2025 (MJT, 2026-12-03, "Wrong in-text citation identification"): 130 places "[N]",
    // and 6 wrong ones, the modes and states of its drops, written "(n, m)".
    /** The test paragraphs' places in a paper of `n` citations "[13]": each paragraph's run 1. */
    const amongSquares = (n: number, tests: Array<[string, string, string]>, labels: string[]): string[][] => {
        const sq = Array.from({ length: n }, (_x, k) => para(plain("Freezing in case " + k + " "), run("[13]", 1, 100 + 20 * k), plain(".")));
        const d = doc([...sq, ...tests.map(([a, c, b], k) => para(plain(a), run(c, 2, 100 + 20 * k), plain(b)))]);
        const citing = (l: string): number[][] => tests.map((t, k) => (t[1].split(/\D+/).includes(l) ? [n + k, 1] : [])).filter((q) => q.length);
        const cs = wvRefCites(d, [sq.map((_b, k) => [k, 1]), ...labels.map(citing)],
            ["[13]", ...labels.map((l) => "[" + l + "]")], ["", ...labels.map(() => "X. Garoff and Y. Beaglehole, Journal")]);
        return cs.slice(1).map((c) => c.map((x) => x.cite));
    };
    const MODES: Array<[string, string, string]> = [
        ["For example, resonant walkers may assume either ", "(2, 1)1 or (2, 1)", "2 modes, the latter being more energetic."],
        ["Vertical trajectory of the mixed state reveals that it is a ", "(22,11)", " mode, which is very close to the (24,12) state reported in experiments."],
        ["Vertical trajectory of the mixed state reveals that it is a (22,11) mode, which is very close to the ", "(24,12)", " state reported in experiments."],
    ];
    it("Primkulov 2025: in a paper that cites \"[N]\", \"(2, 1)1 or (2, 1)2 modes\", \"a (22,11) mode\", \"the (24,12) state\" are no places", () => {
        // The paper's many "(2,1)" do not make its round brackets look common (41 places there).
        const low = Array.from({ length: 10 }, (_x, k): [string, string, string] => ["With the model, in case " + k + " the drop has a stable ", "(2,1)", " mode."]);
        expect(amongSquares(60, MODES.concat(low), ["1", "2", "22", "11", "24", "12"])).to.deep.equal([[], [], [], [], [], []]);
    });
    it("a paper that cites \"(N)\" keeps its lists, \"(22,24)\" and \"(1) and (2)\"", () => {
        const ps = [1, 2, 3, 4, 5].map((n) => para(plain("Drops were seen to bounce "), run("(" + n + ")", 0, 100 + n), plain(".")));
        const d = doc([...ps, para(plain("Drops bounce "), run("(22,24)", 1), plain(" too.")), para(plain("as in "), run("(1) and (2)", 1, 200), plain(" here."))]);
        const cs = wvRefCites(d, [[[0, 1], [6, 1]], [[1, 1], [6, 1]], [[2, 1]], [[3, 1]], [[4, 1]], [[5, 1]], [[5, 1]]], ["1.", "2.", "3.", "4.", "5.", "22.", "24."]);
        expect(cs.map((c) => c.length)).to.deep.equal([2, 2, 1, 1, 1, 1, 1]);
    });
    it("in a paper that cites \"[N]\", a round citation after its author's name or \"Ref.\" stays", () => {
        expect(amongSquares(20, [["as Garoff ", "(22,24)", " showed."], ["as in Refs. ", "(22,24)", " here."]], ["22"])).to.deep.equal([["(22,24)", "(22,24)"]]);
    });
    it("a paper of \"[N]\" with round citations after names too (an OCR book, 8IML9L76) keeps its round lists", () => {
        expect(amongSquares(40, [["From Ref. ", "(60)", "."], ["some aspect of thermal convection ", "(298,339)", ". It is a matter"]], ["60", "298", "339"])).to.deep.equal([["(60)"], ["(298,339)"], ["(298,339)"]]);
    });
    it("a paper of both, its round lists not five times rarer (4PIVA36F, 86ESHK7I), keeps them", () => {
        expect(amongSquares(8, [["in hydrophobic capillaries ", "(9–12)", "."], ["of these effects ", "(18, 19)", "."]], ["9", "12", "18", "19"])).to.deep.equal([["(9–12)"], ["(9–12)"], ["(18, 19)"], ["(18, 19)"]]);
    });
    it("a paper of \"[N]\": values in a round bracket are none, whichever number Zotero linked; words in it, or a \"[N]\" beside it, keep it", () => {
        expect(amongSquares(40, [["is centered at (250, ", "50", ") in the domain."], ["Re = (9, ", "17", ", 33, 65) here."], ["Bond numbers ", "(22, 24)", " are."]], ["50", "17", "22"])).to.deep.equal([[], [], []]);
        // A6E66LZE, JE6VXSCV
        expect(amongSquares(40, [["Example 10.1.27 (", "36", ", Proposition 3.11) Consider"], ["described using an expression ", "(8) [8]", ", in which"], ["as proved before ", "(24, Section 2)", " here"], ["as proved before ", "(5, Section 2)", " here"]], ["36", "8", "24", "5"]))
            .to.deep.equal([["36"], ["(8) [8]"], ["(24, Section 2)"], ["(5, Section 2)"]]);
    });

    it("a superscript paper citing its reference 3 more than 25 times as \"3\" keeps every place", () => {
        const ps: Blk[] = [];
        for (let i = 0; i < 26; i++) ps.push(para(plain("Bubbles collapse in study number " + i + " as in"), run("3", i % 3, 100 + i), plain(" and more.")));
        expect(wvRefCites(doc(ps), [ps.map((_p, i) => [i, 1])], ["3."])[0]).to.have.length(26);
    });

    it("a page Zotero labels \"-\" (unnumbered) shows its page number", () => {
        const d = doc([para(plain("Then, Franz "), run("[10]", 0), plain(" noted it."))], ["-", "2"]);
        expect(wvRefCites(d, [[[0, 1]]])[0][0].label).to.equal("1");
    });

    it("a place written as JSON keeps its sentence (a cache would not draw \"undefined\")", () => {
        const d = doc([para(plain("Text by Smith "), run("[1]"), plain(" here."))]);
        const j = JSON.parse(JSON.stringify(wvRefCites(d, [[[0, 1]]])[0][0]));
        expect([j.pre, j.cite, j.post, j.page, j.label]).to.deep.equal(["Text by Smith ", "[1]", " here.", 0, "1"]);
        expect(j).to.not.have.property("full");
    });

    it("the page label is the PDF's own (catalog), else the page number", () => {
        const d = doc([para(plain("Text "), run("[1]", 0)), para(plain("Text "), run("[1]", 5))], ["775", "776"]);
        expect(wvRefCites(d, [[[0, 1], [1, 1]]])[0].map((c) => c.label)).to.deep.equal(["775", "6"]);
    });
    it("a run without a text map takes its own page boxes, else its block's", () => {
        const d = doc([{ type: "paragraph", anchor: { pageRects: [[2, 10, 20, 30, 40]] }, content: [plain("Seen in "), plain("[1]")] }]);
        const c = wvRefCites(d, [[[0, 1]]])[0][0];
        expect(c.page).to.equal(2);
        expect(c.rects).to.deep.equal([[2, 10, 20, 30, 40]]);
    });
    it("a paragraph cut by a page: the sentence is read over both parts", () => {
        const d = doc([
            { ...para(plain("Drops fall. It was first seen by Quill "), run("[4]", 0), plain(" that the film")), nextPart: [1] },
            { ...para(plain("drains, as Vane "), run("[5]", 1), plain(" found. Then it breaks.")), previousPart: [0] },
        ]);
        expect(wvRefCites(d, [[[0, 1]], [[1, 1]]], ["[4]", "[5]"]).map((c) => show(c[0]))).to.deep.equal([
            "It was first seen by Quill **[4]** that the film drains, as Vane [5] found.",
            "It was first seen by Quill [4] that the film drains, as Vane **[5]** found."]);
    });
    it("a path to a block: its first run stands for it, its inner blocks a space apart", () => {
        const d = doc([{ type: "listitem", content: [para(run("[1]"), plain(" shows drops.")), para(plain("Then it falls."))] }]);
        expect(wvRefCites(d, [[[0]]], ["[1]"])[0].map(show)).to.deep.equal(["**[1]** shows drops."]);
    });
    it("a real citation is kept: after a year, a percentage, a duration, a title, a name; in a group", () => {
        const linked = (t: string, x0 = 0): Run => ({ ...sup(t, 1, 100, x0), refs: [[0]] });
        const two = [plain("in thin films"), linked("2"), plain(" "), linked("3", 10), plain(" here")];
        for (const [line, ctx, runs, at, label] of [
            ["491", "raised", [plain("as observed in 1876"), sup("3", 1), plain(" by hand")], 1, "3."],
            ["491", "raised", [plain("it grew by 40 %"), sup("3", 1), plain(" in air")], 1, "3."],
            ["500", "raised", [plain("in the last 10 years"), sup("4", 1), plain(" and")], 1, "4."],
            ["504", "raised", [plain("as written in "), { ...plain("Nature"), style: { italic: true } }, sup("3", 1), plain(" and")], 2, "3."],
            ["896", "raised", [plain("It was first filmed by Ada Quill,"), sup("3", 1), plain(" Bo Vane"), sup("4", 1, 100, 60), plain(" and others")], 1, "3."],
            ["252", "raised", [plain("This was first seen by Lord Quill"), sup("3", 0, 50)], 1, "3."],
            ["498", "raised", [plain("in the 70’s."), linked("1"), sup(",3", 1, 100, 5), plain(" it was")], 1, "1."],
            ["444", "raised", two, 3, "3."],
            ["454", "raised", two, 1, "3."],
            ["437", "raised", [plain("of practical importance."), linked("9"), sup("−15", 1, 100, 5), plain(" Recent")], 1, "11."],
            ["458", "raised", [plain("in earlier work"), sup("2", 1), plain(", 5 years ago")], 1, "2."],
            ["457", "none", [plain("As in Ref. "), run("3", 1), plain(", 10000 drops were filmed")], 1, "3."],
            ["858", "square", [plain("at Re = 10 "), run("[12]", 1), plain(" the drop")], 1, "[12]"],
            ["883", "square", [plain("[see the long review of the motion of thin films on the walls of a channel by Quill and Vane, "), run("3", 1), plain("] for more")], 1, "[3]"],
        ] as Array<[string, "raised" | "square" | "none", Run[], number, string]>) expect(inPaper(ctx, runs, at, label), line).to.equal(1);
    });
    it("no place: a charge, a lowered index, a value's exponent, an interval, a mode", () => {
        for (const [line, ctx, runs, at, label] of [
            ["470", "raised", [plain("the ions of La"), sup("3+", 1), plain(" in water")], 1, "3."],
            ["470", "raised", [plain("the ions of La"), sup("3", 1), sup("+", 1, 100, 5), plain(" in water")], 1, "3."],
            ["477, 353", "raised", [plain("with the speed U"), low("crit"), sup("2", 1), plain(" here")], 2, "2."],
            ["493", "raised", [plain("a load of 15"), sup("2", 1), plain(" Pa")], 1, "2."],
            ["444", "none", [plain("with a value of 650 "), run("7", 1), plain(" here")], 1, "7."],
            ["444", "none", [plain("in recent works"), { ...sup("3", 1), refs: [[0]] }, plain(" "), link("5", [[0]], 1, 100, 20), plain(" drops fell")], 3, "5."],
            ["446", "square", [plain("with Re = 250000, "), run("3", 1), plain(" drops were filmed")], 1, "[3]"],
            ["879", "square", [plain("for Re in the range [10"), sup("3", 1), plain(", 10"), sup("5", 1), plain("] here")], 1, "[3]"],
            ["947", "raised", [plain("the mode "), run("(1, 2)", 1), plain(" is")], 1, "2."],
        ] as Array<[string, "raised" | "square" | "none", Run[], number, string]>) expect(inPaper(ctx, runs, at, label), line).to.equal(0);
    });
    it("a paper's way of citing: more \"(N)\" than \"[N]\"; exponents do not count; raised numbers outweigh any number of tags", () => {
        const rounds = (n: number) => Array.from({ length: n }, (_x, k) => para(plain("Drops were seen to bounce "), run("(" + (k + 1) + ")", 1, 100 + 20 * k), plain(".")));
        const sq = [0, 1, 2].map((k) => para(plain("In case " + k + " of "), run("[6]", 2, 100 + 20 * k), plain(" it is so.")));
        expect(wvRefCites(doc([...rounds(5), ...sq]), [[[0, 1]], [[1, 1]], [[2, 1]], [[3, 1]], [[4, 1]], [[5, 1], [6, 1], [7, 1]]],
            ["1.", "2.", "3.", "4.", "5.", "6."]).map((c) => c.length)).to.deep.equal([1, 1, 1, 1, 1, 3]);
        const ex = Array.from({ length: 8 }, (_x, k) => para(plain("a speed of " + k + " m/s"), run("2", 2, 100 + 20 * k), plain(" and")));
        expect(wvRefCites(doc([...rounds(4), ...ex]), [[[0, 1]], [[1, 1], ...ex.map((_b, k) => [4 + k, 1])], [[2, 1]], [[3, 1]]],
            ["1.", "2.", "3.", "4."]).map((c) => c.length)).to.deep.equal([1, 1, 1, 1]);
        const tags = Array.from({ length: 8 }, (_x, k) => para(plain("from the balance in case " + k + " "), run("(4)", 1, 300 + 20 * k), plain(" we get it.")));
        const cs = wvRefCites(doc([...raisedCtx(), ...tags]), [...raisedCtx().map((_b, k) => [[k, 1]]), tags.map((_b, k) => [6 + k, 1])], ["11.", "12.", "13.", "14.", "15.", "16.", "4."]);
        expect(cs[6]).to.have.length(0);
    });
    it("a bare \"(N)\" is dropped when \"[N]\" are three or more and more than the bare ones; names do not count", () => {
        const tagsKept = (squares: number, tags: number, lists: number, names: number): number => {
            const bs: Blk[] = [], at: number[][][] = [[], [], [], []];
            ([[squares, "[13]"], [tags, "(2)"], [lists, "(4, 5)"], [names, "Quill (2001)"]] as Array<[number, string]>).forEach(([n, t], j) => {
                for (let i = 0; i < n; i++) { at[j].push([bs.length, 1]); bs.push(para(plain("In case " + bs.length + " of "), run(t, 1, 100 + 20 * bs.length), plain(" it is so."))); }
            });
            return wvRefCites(doc(bs), at, ["[13]", "[2]", "[4]", undefined], ["", "", "", "Quill, A. 2001 Drops."])[1].length;
        };
        expect(tagsKept(4, 3, 2, 0)).to.equal(0);
        expect(tagsKept(4, 5, 0, 0)).to.equal(5);
        expect(tagsKept(2, 2, 0, 3)).to.equal(2);
    });
    it("the boxes: no widths, a linked blank after the citation, a citation over two lines", () => {
        const to = [[1]];
        const bare = doc([para(plain("as in "), { text: "[1]", anchor: { textMap: JSON.stringify([[0, 0, 50, 100, 500, 110]]) } }, plain(" here."))]);
        expect(wvRefCites(bare, [[[0, 1]]])[0][0].rects).to.deep.equal([[0, 50, 100, 500, 110]]);
        const blank = wvRefCites(doc([para(plain("as in "), link("[4]", to, 0, 100, 20), link(" ", to), plain("shows it."))]), [[[0, 1]]], ["[4]"])[0][0];
        expect([blank.rects, blank.post]).to.deep.equal([[[0, 70, 100, 85, 110]], " shows it."]);
        const lines = doc([para(plain("See "), link("(4,", to, 0, 100, 0), link("5,", to, 0, 100, 15), link("6)", to, 0, 88, 0), plain("."))]);
        const cs = wvRefCites(lines, [[[0, 1], [0, 2]]], ["5."])[0];
        expect(cs.map((c) => [c.cite, c.rects])).to.deep.equal([["(4,5,6)", [[0, 50, 100, 75, 110], [0, 50, 88, 60, 98]]]]);
    });
    it("two places, not a copy: far pages, another end, a short sentence on the next page", () => {
        const long = (p: number, post: string) => para(plain("The drops were filmed from the side with a fast camera and a lamp behind a thin screen, as described by Quill "), run("[7]", p), plain(post));
        const of = (a: Blk, b: Blk) => wvRefCites(doc([a, b]), [[[0, 1], [1, 1]]], ["[7]"])[0].length;
        const END = " and the films were read by hand, one frame at a time.";
        expect(of(long(0, END), long(3, END)), "963").to.equal(2);
        expect(of(long(0, END), long(1, " but no film was kept, so the speed is not known.")), "1078").to.equal(2);
        const short = (p: number) => para(plain("The energy radiated by a surface dipole "), run("[7]", p), plain(" is given by: the integral."));
        expect(of(short(0), short(1)), "1081").to.equal(2);
    });
    it("in document order inside a paragraph too", () => {
        const d = doc([para(plain("First "), run("[3]", 0, 100, 20), plain(" is compared with the later results of the same group "), run("[3]", 0, 100, 300), plain("."))]);
        expect(wvRefCites(d, [[[0, 3], [0, 1]]])[0].map((c) => c.pre)).to.deep.equal(["First ", "First [3] is compared with the later results of the same group "]);
    });
    it("a raised number that starts the next page's part has no space before it", () => {
        const d = doc([...certain(""), { ...para(plain("It was seen that the drops")), nextPart: [7] }, { ...para(sup("2"), plain(" fall")), previousPart: [6] }]);
        const cs = wvRefCites(d, [...certain("").map((_b, k) => [[k, 1]]), [[7, 0]]], ["11.", "12.", "13.", "14.", "15.", "16.", "2."]);
        expect(cs[6]).to.have.length(1);
    });
    it("a few raised numbers from 10 on stay in a paper of \"[N]\" that has not five times as many", () => {
        const d = doc([...squareCtx(), para(plain("as in the old works"), sup("12", 1, 300), plain(" here")), para(plain("as in the new works"), sup("14", 2, 300), plain(" here"))]);
        expect(wvRefCites(d, [squareCtx().map((_b, k) => [k, 1]), [[6, 1]], [[7, 1]]], ["[13]", "[12]", "[14]"]).map((c) => c.length)).to.deep.equal([6, 1, 1]);
    });
    it("a list where no citation could stand, and a high number after a space, are kept", () => {
        expect(inPaper("raised", [plain("for angles above 150 ."), sup("7,8", 1), plain(" as well")], 1, "7.")).to.equal(1);
        const ten = Array.from({ length: 10 }, (_x, k) => para(plain("Films were drawn out in case " + k + " of this study"), sup((31 + k) + "," + (51 + k), 1, 100 + 20 * k), plain(" here.")));
        const cs = wvRefCites(doc([...ten, para(plain("the curves "), sup("12", 1, 600), plain(" fall"))]), [...ten.map((_b, k) => [[k, 1]]), [[10, 1]]], [...ten.map((_b, k) => (31 + k) + "."), "12."]);
        expect(cs[10]).to.have.length(1);
    });
    it("\"Ref. [5]\" does not make the round brackets citations; in a paper of raised numbers a round list stays", () => {
        expect(amongSquares(60, [["as in Ref. ", "[5]", " here."], MODES[1]], ["5", "22"])).to.deep.equal([["[5]"], []]);
        expect(inPaper("raised", [plain("Drops bounce "), run("(22,24)", 1), plain(" too.")], 1, "22.")).to.equal(1);
    });
    it("names before \"[N]\" more often than before \"(N)\": a bare \"(15)\" is an equation", () => {
        const bs = [0, 1, 2, 3, 4].map((k) => para(plain("In case " + k + ", as Quill "), run("[13]", 1, 100 + 20 * k), plain(" showed.")))
            .concat([0, 1].map((k) => para(plain("In test " + k + ", as Vane "), run("(14)", 1, 300 + 20 * k), plain(" showed."))), [para(plain("from the balance "), run("(15)", 1, 400), plain(" at once."))]);
        expect(wvRefCites(doc(bs), [[0, 1, 2, 3, 4].map((k) => [k, 1]), [[5, 1], [6, 1]], [[7, 1]]], ["[13]", "[14]", "[15]"],
            ["[13] Quill, A. Drops.", "[14] Vane, B. Films.", "[15] Alder, C. Rims."]).map((c) => c.length)).to.deep.equal([5, 2, 0]);
    });
    it("many places: the most frequent short text decides; an entry most of whose places stand keeps them all", () => {
        const ps = Array.from({ length: 29 }, (_x, i) => para(plain("as in recent works"), run(i < 28 ? "2" : "4", i % 4, 100 + i), plain(" here.")));
        expect(wvRefCites(doc(ps), [ps.map((_b, i) => [i, 1])])[0]).to.have.length(0);
        const d = many("23", ["500 atoms cm"], 3, "organic species", 27);
        expect(wvRefCites(d, [d.content.map((_b, i) => [i, 1])], ["23."], [""])[0]).to.have.length(30);
    });
    it("a capitalised \"The\" linked to a numbered entry names no author", () => {
        const d = doc([para(plain("It rained. "), run("The"), plain(" drops were small."))]);
        expect(wvRefCites(d, [[[0, 1]]], ["4."], ["4. Quill, A. The sound of rain."])[0]).to.have.length(0);
    });
    it("a citation without any box, nor its block, is no place", () => {
        expect(wvRefCites(doc([para(plain("Seen in "), plain("[1]"))]), [[[0, 1]]])[0]).to.have.length(0);
    });
    it("in a math block, two runs of a name without its year are no place either", () => {
        const d = doc([{ type: "math", content: [plain("u = v as in "), run("Quill", 0, 100, 50), plain(" "), run("et al.", 0, 100, 80), plain(".")] }]);
        expect(wvRefCites(d, [[[0, 1], [0, 3]]], undefined, ["Quill, A. 2001 Drops."])[0]).to.have.length(0);
    });
    it("numbersIn: a range going down keeps its first number, a very long one is not written out", () => {
        expect(numbersIn("12–3").has(12)).to.equal(true);
        expect(numbersIn("1–1200").has(600)).to.equal(false);
    });
});

describe("lib/ref-cites -- wvRefCiteAround()", () => {
    // The section shows a place's sentence clamped to a few lines: the citation must be in
    // them, so the text before it is cut short first (the fix round's narrow-pane shot hid
    // "(Yarin & Weiss 1995)" behind 3 lines of its sentence's start, 2026-12-02).
    it("cuts each side to `max` characters at a word, an ellipsis where it cut", () => {
        const pre = "Numerical simulations of the crown and of its rim reproduce these thresholds very well ";
        const post = " when the gas around the drop and under it is resolved to the scale of the film.";
        const s = wvRefCiteAround({ pre, post }, 40);
        expect(s.pre.startsWith("…")).to.equal(true);
        expect(s.pre.length).to.be.at.most(41);
        expect(pre.endsWith(s.pre.slice(1))).to.equal(true);
        expect(s.pre[1]).to.not.equal(" ");
        expect(s.post.endsWith("…")).to.equal(true);
        expect(s.post.length).to.be.at.most(41);
        expect(post.startsWith(s.post.slice(0, -1))).to.equal(true);
    });
    it("leaves a short side as it is, its own ellipsis included", () => {
        expect(wvRefCiteAround({ pre: "…as shown by ", post: " here." }, 40)).to.deep.equal({ pre: "…as shown by ", post: " here." });
    });
    it("cut at a word, but a long address is cut inside", () => {
        const url = "https://example.org/" + "a".repeat(40);
        expect(wvRefCiteAround({ pre: "see " + url + " by ", post: " see " + url }, 40)).to.deep.equal({ pre: "…" + url.slice(-36) + " by ", post: " see " + url.slice(0, 35) + "…" });
        expect(wvRefCiteAround({ pre: "", post: " drops".repeat(20) }, 40).post).to.equal(" drops".repeat(6) + "…");
    });
});

describe("lib/ref-cites -- wvRefCiteSentence()", () => {
    const sent = (text: string, cite: string) => {
        const a = text.indexOf(cite);
        const s = wvRefCiteSentence(text, a, a + cite.length);
        return s.pre + "**" + text.slice(a, a + cite.length) + "**" + s.post;
    };
    it("\"films.[12] The crown\": only the number is linked, the sentence ends at its bracket", () => expect(sent("Drops splash on films.[12] The crown forms later.", "12")).to.equal("Drops splash on films.[**12**]"));
    it("a closing quote stays with the sentence it ends, before a citation", () => expect(sent("They call it a “crown.” Quill [3] measured it. Next one.", "[3]")).to.equal("Quill **[3]** measured it."));
    it("and after one", () => expect(sent("Quill [3] called it a “crown.” Then it fell.", "[3]")).to.equal("Quill **[3]** called it a “crown.”"));
    it("\"M.-J.\" ends no sentence", () => expect(sent("It was seen by M.-J. Quill [3] in air. Next one.", "[3]")).to.equal("It was seen by M.-J. Quill **[3]** in air."));
    it("a pair of capitals ends one: \"the plane X-Y.\"", () => {
        expect(sent("The drop moves in the plane X-Y. The second drop was slow [7] in the tank.", "[7]")).to.equal("The second drop was slow **[7]** in the tank.");
        expect(sent("Look at the diagram T-S. Its use is old [7] by now.", "[7]")).to.equal("Its use is old **[7]** by now.");
        expect(sent("It was seen by Ch.-H. Quill [7] in air. Next one.", "[7]")).to.equal("It was seen by Ch.-H. Quill **[7]** in air.");
    });
    it("not cut at \"et al.\", \"Fig.\", \"e.g.\" or an initial", () => {
        expect(sent("It is old. As Ferreira et al. (2010) showed with Fig. 3 and e.g. J. Smith [4], it holds. Next one.", "[4]"))
            .to.equal("As Ferreira et al. (2010) showed with Fig. 3 and e.g. J. Smith **[4]**, it holds.");
    });
    it("a superscript after the full stop belongs to the sentence before it", () => {
        expect(sent("Drops splash on thin films.12 The crown forms later.", "12")).to.equal("Drops splash on thin films.**12**");
    });
    it("a long sentence is cut around the citation, marked with an ellipsis", () => {
        const long = "word ".repeat(120) + "[9] " + "more ".repeat(120) + ".";
        const s = sent(long, "[9]");
        expect(s.length).to.be.below(340);
        expect(s.startsWith("…")).to.equal(true);
        expect(s.endsWith("…")).to.equal(true);
        expect(s).to.contain("**[9]**");
    });
    it("a sentence that goes on past the window looked at, spaces and all, still shows it is cut", () => {
        const pad = "a" + " ".repeat(400) + "b ";
        const s = sent("Start of it " + pad + "[2] " + pad + "end.", "[2]");
        expect(s.startsWith("…")).to.equal(true);
        expect(s.endsWith("…")).to.equal(true);
    });
    it("spaces collapsed, the sentence trimmed", () => {
        expect(sent("One.   Two  \n cites  [1]  here .  Three.", "[1]")).to.equal("Two cites **[1]** here .");
    });
    it("ends at no stop inside a word, before a small letter or after \"Dr.\"; at a question's end, whatever is before it", () => {
        expect(sent("The Ph.D. thesis of Quill [3] shows it. Next one.", "[3]")).to.equal("The Ph.D. thesis of Quill **[3]** shows it.");
        expect(sent("The drop dia. was given by Quill [3] in full. Next one.", "[3]")).to.equal("The drop dia. was given by Quill **[3]** in full.");
        expect(sent("Which is larger, A or B? Quill [3] gave the answer. Next one.", "[3]")).to.equal("Quill **[3]** gave the answer.");
        expect(sent("Drops fall. Following Dr. Quill [3], they spread. Next one.", "[3]")).to.equal("Following Dr. Quill **[3]**, they spread.");
        expect(sent("Below the value of [3] Weber saw no splash. Next one.", "[3]")).to.equal("Below the value of **[3]** Weber saw no splash.");
    });
    it("an ellipsis only where it is cut; cut at a word, but not for a word too long", () => {
        const fill = "Drops fall. ".repeat(30);
        expect(sent(fill + "As Quill [3] showed, they spread. " + fill, "[3]")).to.equal("As Quill **[3]** showed, they spread.");
        const D = "drops ", E = " drops", url = "https://example.org/" + "a".repeat(40);
        expect(sent(D.repeat(60) + "[9]" + E.repeat(60), "[9]")).to.equal("…" + D.repeat(23) + "**[9]**" + E.repeat(23) + "…");
        expect(sent(D.repeat(60) + url + " " + D.repeat(15) + "[9]" + E.repeat(15) + " " + url + E.repeat(60), "[9]"))
            .to.equal("…" + url.slice(-49) + " " + D.repeat(15) + "**[9]**" + E.repeat(15) + " " + url.slice(0, 49) + "…");
    });
});

describe("lib/ref-cites -- through wvRefList(s, { cites: true })", () => {
    it("the flagged entries carry their places; without the option (Cited by's reads) none", () => {
        const d = doc([
            { type: "heading", content: [plain("Introduction")] },
            para(plain("Drop impact was studied early "), run("[1]"), plain(". Later work "), run("[2]", 1), plain(" refined it.")),
            { type: "heading", content: [plain("References")] },
            ref("[1] Worthington, A. M. 1908 A Study of Splashes. Longmans.", [[1, 1]]),
            ref("[2] Josserand, C. & Zaleski, S. 2003 Droplet splashing on a thin liquid film. Phys. Fluids 15, 1650.", [[1, 3]], { nextPart: [5] }),
            { type: "paragraph", reference: true, previousPart: [4], content: [plain("doi:10.1063/1.1572815")], backRefs: [[1, 3]] },
        ]);
        const withCites = wvRefList(d, { cites: true }).entries;
        expect(withCites).to.have.length(2);
        expect(withCites[0].cites!.map((c) => c.cite)).to.deep.equal(["[1]"]);
        expect(withCites[1].cites!.map((c) => [c.cite, c.label])).to.deep.equal([["[2]", "2"]]);
        const without = wvRefList(d).entries;
        expect(without.every((e) => e.cites === undefined)).to.equal(true);
    });
    it("an entry with no place has no `cites` field at all", () => {
        const d = doc([
            para(plain("Nothing is linked here.")),
            { type: "heading", content: [plain("References")] },
            ref("[1] Worthington, A. M. 1908 A Study of Splashes. Longmans.", []),
            ref("[2] Rein, M. 1993 Phenomena of liquid drop impact on solid and liquid surfaces. Fluid Dyn. Res. 12, 61.", []),
        ]);
        expect(wvRefList(d, { cites: true }).entries.map((e) => "cites" in e)).to.deep.equal([false, false]);
    });
});

describe("lib/ref-cites -- wvRefCitesLines() (every place, a line each: the card's column, the plain menu's line, the right-click list)", () => {
    const at = (...pages: Array<[number, string]>) => pages.map(([page, label]) => ({ page, label }));
    const named = (ls: ReturnType<typeof wvRefCitesLines>) => ls.map((l) => l.label + (l.nth > 1 ? " (" + l.nth + ")" : ""));

    it("one line per place, in the paper's order; a second place on a page is its \"(2)\", a third its \"(3)\"", () => {
        const r = wvRefCitesLines(at([5, "777"], [18, "790"], [18, "790"], [20, "792"], [18, "790"]));
        expect(named(r)).to.deep.equal(["777", "790", "790 (2)", "792", "790 (3)"]);
        expect(r.map((l) => l.index)).to.deep.equal([0, 1, 2, 3, 4], "each line's place in the entry's list");
        expect(wvRefCitesLines([])).to.deep.equal([]);
    });
    it("none left out, up to the most a reference has", () => {
        expect(wvRefCitesLines(at(...Array.from({ length: WV_REF_CITES_MAX }, (_, i): [number, string] => [i, String(i)])))).to.have.length(WV_REF_CITES_MAX);
    });
    it("counts by page index, not by label: two pages printing the same label are two first places", () => {
        // A book's front matter and its body can both print "1" (catalog labels).
        expect(named(wvRefCitesLines(at([2, "1"], [14, "1"], [14, "1"])))).to.deep.equal(["1", "1", "1 (2)"]);
    });
});

describe("lib/ref-cites -- wvRefCitePlaceText() (a place's sentence in \"N more…\"'s submenu, for reading)", () => {
    const T = "\u2009";
    const text = (pre: string, cite: string, post = " here.") => wvRefCitePlaceText({ pre, cite, post }, 40, 60);

    it("a superscript number glued to the word before it is set apart by a thin space", () => {
        // MJT's menu, 2026-12-25: "Williamson24", "experimental22,24,31,32".
        expect(text("as shown by Williamson", "24")).to.equal("as shown by Williamson" + T + "24 here.");
        expect(text("on thin films.", "12", "")).to.equal("on thin films." + T + "12");
        expect(text("the impact speed (Fig. 2)", "7")).to.equal("the impact speed (Fig. 2)" + T + "7 here.");
        expect(text("by Lee et al.,", "3")).to.equal("by Lee et al.," + T + "3 here.");
    });
    it("the same from the paper's structure: raised runs, one number and a group", () => {
        const sup = (t: string, page: number): Run => ({ ...run(t, page), style: { sup: true } });
        const d = doc([para(plain("The wake was drawn by Thoranel"), sup("24", 0), plain(" in air.")),
            para(plain("It agrees with some experimental"), sup("22,24,31,32", 1), plain(" studies.")),
            ref("24. Thoranel, M.-J. 1989 Contact of two imaginary liquid films.", [[0, 1], [1, 1]])]);
        const cs = wvRefCites(d, [[[0, 1], [1, 1]]], ["24."]);
        expect(cs[0].map((c) => /\S+$/.exec(c.pre)![0])).to.deep.equal(["Thoranel", "experimental"], "as read: glued");
        expect(cs[0].map((c) => wvRefCitePlaceText(c, 40, 60))).to.deep.equal(["The wake was drawn by Thoranel" + T + "24 in air.",
            "It agrees with some experimental" + T + "22,24,31,32 studies."]);
    });
    it("in a group the space goes before the group, not into it", () => {
        expect(text("numerical and experimental", "22,24,31,32", " studies.")).to.equal("numerical and experimental" + T + "22,24,31,32 studies.");
        expect(text("numerical and experimental22,", "24", ",31,32 studies.")).to.equal("numerical and experimental" + T + "22,24,31,32 studies.");
        expect(text("by Lee et al.15–", "18")).to.equal("by Lee et al." + T + "15–18 here.");
        expect(text("a volume of 3 cm3,", "24")).to.equal("a volume of 3 cm3,24 here.", "a unit's exponent, or a group? left as it is");
        expect(text("at Re = 1000,", "3")).to.equal("at Re = 1000,3 here.", "a value, or a group? left as it is");
    });
    it("nothing is added where a space, a bracket or a dash stands, nor before a name", () => {
        expect(text("as shown by Lee ", "[24]")).to.equal("as shown by Lee [24] here.");
        expect(text("as shown by Lee", "[24]")).to.equal("as shown by Lee[24] here.");
        expect(text("as shown in Ref. ", "24")).to.equal("as shown in Ref. 24 here.");
        expect(text("as shown before [22,", "24", "].")).to.equal("as shown before [22,24].");
        expect(text("the case of 15–", "18")).to.equal("the case of 15–18 here.");
        expect(text("", "Lee (2001)", " showed it.")).to.equal("Lee (2001) showed it.");
        expect(text("…", "24")).to.equal("…24 here.");
    });
    it("a character the PDF does not name (U+FFFD) is left out, in every part", () => {
        expect(text("for ReC 1/4 C=\uFFFD and \uFFFD We ", "[4]", " \uFFFD holds.")).to.equal("for ReC 1/4 C= and We [4] holds.");
        expect(text("by ", "Lagr\uFFFDe [4]", ".")).to.equal("by Lagre [4].");
    });
    it("cut around the citation as before, the place itself untouched", () => {
        const c = { pre: "word ".repeat(20) + "Lee", cite: "24", post: " more".repeat(30) };
        const before = JSON.stringify(c), s = wvRefCitePlaceText(c, 40, 60);
        expect(s.startsWith("…word")).to.equal(true);
        expect(s.endsWith("…")).to.equal(true);
        expect(s).to.contain("word Lee" + T + "24 more");
        expect(s.length).to.be.below(40 + 60 + 8);
        expect(JSON.stringify(c)).to.equal(before);
    });
});

describe("lib/ref-cites -- an author named with a TeX accent the PDF reads U+FFFD (refaccent merge review, 2026-12-11)", () => {
    // The entry's text is repaired (sdt-run-text.ts: "Lagrée"), the body's is not ("Lagr�ee"):
    // a numbered entry's place that names its author without its number is kept only if the
    // two names still meet.
    it("the body's raw \"Lagr\uFFFDee\" names the entry's repaired \"Lagrée\"", () => {
        const entry = "3. Lagrée, P.-Y., Staron, L. & Popinet, S. 2011 The granular column collapse as a continuum.";
        const d = doc([
            para(plain("The spreading follows "), link("Lagr�ee et al. (2011)", [[1]], 0, 100, 100), plain(" closely.")),
            ref(entry, [[0, 1]]),
        ]);
        const cs = wvRefCites(d, [[[0, 1]]], ["3"], [entry]);
        expect(cs[0].map(show)).to.deep.equal(["The spreading follows **Lagr�ee et al. (2011)** closely."]);
    });
});

describe("lib/ref-cites -- a full-width bracket", () => {
    it("closes the citation it opened", () => {
        const at = (a: string, b: string) => wvRefCites({ content: [{ type: "paragraph", content: [{ text: "如" }, { text: a, refs: [[1]], anchor: { textMap: JSON.stringify([[0, 0, 50, 100, 90, 110, 5]]) } }, { text: b }] }] }, [[[0, 1]]], [""], ["奎艾达. 雨声. 2001."])[0].map((c) => c.cite + "|" + c.post);
        expect(at("奎艾达（2001", "）所述。")).to.deep.equal(["奎艾达（2001）|所述。"]);
        expect(at("Quill (2001", ") says so.")).to.deep.equal(["Quill (2001)| says so."]);
    });
});

describe("lib/ref-cites -- names in a sentence of the first page", () => {
    it("their numbers are citations; those of a line of authors are not", () => {
        const S = (n: string, k: number) => ({ text: n, style: { sup: true }, refs: [[k]], anchor: { textMap: JSON.stringify([[0, 0, 50 + 40 * k, 100, 55 + 40 * k, 110, 5]]) } });
        const n = (...bs: Array<Array<{ text: string }>>) => wvRefCites({ content: bs.map((content) => ({ type: "paragraph", content })) }, bs.map((_b, k) => [k, 1]).map((p) => [p]), bs.map((_b, k) => (k + 3) + "."))
            .map((c) => c.length);
        expect(n([{ text: "Rain on roads was first filmed by Ada Quill," }, S("3", 7), { text: " Bo Vane,4 and others." }])).to.deep.equal([1]);
        expect(n([{ text: "Ada Quill," }, S("3", 7), { text: " Bo Vane,4 and Cy Dell" }])).to.deep.equal([0]);
        expect(n([{ text: "Orvil tamsen4, Ada Rose Quill" }, S("3", 7), { text: " and Bo Vane4" }])).to.deep.equal([0]);
    });
});

describe("ref-cites: the pages of a tooltip", () => {
    it("each once, in their order; cut past the most", () => {
        const at = (...pages: number[]) => pages.map((page) => ({ page, label: String(page + 1) }));
        expect(wvRefCitesPages(at(1, 1, 2, 12))).to.deep.equal({ count: 3, pages: "2, 3, 13" });
        expect(wvRefCitesPages(at(0, 1, 2), 2)).to.deep.equal({ count: 3, pages: "1, 2…" });
        // Two pages with one printed number are two.
        expect(wvRefCitesPages([{ page: 0, label: "1" }, { page: 4, label: "1" }])).to.deep.equal({ count: 2, pages: "1, 1" });
    });
});
