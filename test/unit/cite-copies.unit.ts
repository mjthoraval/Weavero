// lib/cite-copies.ts: a cited work that stands in several reference lists of one document (a book with a list at each
// chapter's end, a thesis with its articles): which copy a citation goes to (reftie373, 2026-12-31). People and titles are made up.
import { expect } from "chai";
import { wvCfMatchPage, wvCfPrepare } from "../../src/lib/cite-find";
import type { WvCfChar, WvCfEntry } from "../../src/lib/cite-find";
import { wvCopiesOne } from "../../src/lib/cite-copies";

/** A page of one line. */
const page = (text: string): WvCfChar[] => {
    const out: WvCfChar[] = [];
    let x = 50;
    for (const c of Array.from(text)) {
        if (c === " ") { if (out.length) out[out.length - 1].spaceAfter = true; x += 3; continue; }
        out.push({ c, rect: [x, 700, x + 5, 710], sup: false, sub: false, fontName: "A+CMR10", fontSize: 10, spaceAfter: false, lineBreakAfter: false });
        x += 5;
    }
    out[out.length - 1].lineBreakAfter = true;
    return out;
};
/** Lists by the page they stand on. */
const lists = (l: Record<number, string[]>): WvCfEntry[] => Object.entries(l).flatMap(([p, ts]) => ts.map((text, k): WvCfEntry => ({ text, rects: [[Number(p), 50, 700 - 30 * k, 500, 710 - 30 * k]] })));
/** The entries (page: first word) a citation on page `at` goes to. */
const cited = (l: Record<number, string[]>, at: number, text: string): string[] => {
    const es = lists(l), doc = wvCfPrepare(es);
    return wvCfMatchPage({ pageIndex: at, chars: page(text) }, doc, []).add.flatMap((a) => a.entryIndexes.map((i: number) => es[i].rects[0][0] + ": " + es[i].text.split(/[ ,]/)[0]));
};
const other = (n: string, y: number) => `${n}, Q. (${y}). A study of other jars in a town. Journal of Jars, ${y - 1900}, 1–9.`;
const pad = (k: number) => [other("Quill", 1970 + k), other("Rusk", 1971 + k), other("Sedge", 1972 + k)];

describe("cite-copies: are two entries one work?", () => {
    for (const [what, a, b] of [
        ["another order, other initials, a short last page", "Alder F E C 1960 Comments on a broken drop film J. Appl. Phys. 31 1128–9", "F. Alder : Comments on a broken drop film. J. Appl. Phys., 31:1128–1129, 1960."],
        ["a number, an issue, spaces", "[25] S. Popin. Quill: a tree-based adaptive jar for the incompressible drop equations in complex pots. J. Comput. Phys., 190(2):572–600, 2003.", "S. Popin : Quill : a tree-based adaptive jar for the incompressible drop equations in complex pots. J. Comput. Phys., 190:572–600, 2003."],
        ["a scan's lost spaces", "Brenn, G, B.(1974).Linear andNonlinear Drops,New York: John Wiley and Sons.", "Brenn,G. B.(1974).Linear andNonlinear Drops,New York: JohnWiley and Sons."],
        ["another place of the publisher", "R.J.A. Lint and D.B. Rube. Statistical analysis with missing drops. Hoboken, NJ: Wiley, 2002.", "R. Lint and D. Rube. 2002. Statistical Analysis with Missing Drops. Wiley, New York."],
        ["a hyphen", "Birk, G. and Fish, J., “Do drop sheets roll-up?” Rend. Circ. Math. Palermo 8, 77–90, 1959.", "Birk, G. and Fish, J., “Do drop sheets roll up?” Rend. Circ. Math. Palermo 8, 77–90, 1959."],
        ["the editors in one only, the year elsewhere", "K. Orvan, J. Perle, and J. Tilde. Graphical jars for inference with missing drops. In C. Burg, L. Bott (Eds.), Advances in Jar Processing Systems, 2013.", "K. Orvan, J. Perle, and J. Tilde. 2013. Graphical jars for inference with missing drops. In Advances in Jar Processing Systems 26."],
        ["part 1 and part one", "Olm, B. 2001. Prediction with the wet jars. Part 1: a study in a town. Jar Press.", "Olm, B. 2001. Prediction with the wet jars. Part one: a study in a town. Jar Press."],
        ["the journal whole and cut short", "B. Olm, “Slow drainage of the wet jars in towns,” J. Appl. Phys., vol. 31, no. 4, pp. 1128–1129, Apr. 1960.", "Olm, B. (1960). Slow drainage of the wet jars in towns. Journal of Applied Physics, 31(4), 1128–1129."],
        ["the initials together, a second edition's mark", "Alder FE, Birk GH. Slow drops in the wet jars of towns. 2nd ed. Jar Press; 1960.", "Alder, F. E., and Birk, G. H. (1960). Slow drops in the wet jars of towns (2nd ed.). Jar Press."],
        ["CO2 with its figure low, and not", "Olm, B. (2001). Combustion of CO₂ in the wet jars of towns. Jar Press.", "B. Olm. Combustion of CO2 in the wet jars of towns. Jar Press, 2001."],
        ["a misprint in a short word, the volume and both pages the same", "Olm, B. M., 2000: Wet jars in the ocean and their effect an slow jar change. Jar Dyn., 16, 501-515.", "Olm, B. M., 2000: Wet jars in the ocean and their effect on slow jar change. Jar Dyn., 16, 501-515."],
        ["the DOI in one only", "Olm, B. (2019). Slow drainage of the wet jars. Journal of Jars, 12(3), 101–110. https://doi.org/10.1016/j.jars.2019.03.011", "Olm, B. (2019). Slow drainage of the wet jars. Journal of Jars, 12, 101–110."],
    ]) it("yes: " + what, () => { expect(wvCopiesOne(a, b)).to.equal(true); expect(wvCopiesOne(b, a)).to.equal(true); });
    const lyon = (part: string, no: number, pp: string) => `Lyon, P.-L., “The concentration principle in the calculus of drops. The locally jarred case. ${part}, Ann. Inst. Jar, 1(${no}), ${pp}, 1984.`;
    for (const [what, a, b] of [
        ["part I and part II of one title", lyon("I", 2, "109–145"), lyon("II", 4, "223–283")],
        ["one part, and an entry of both", lyon("II", 4, "223–283"), "Lyon, P.-L., The concentration principle in the calculus of drops. The locally jarred case. Ann. Inst. Jar, Vol. 1, Part I, pp. 109–145, Part II, pp. 223–283, 1984b."],
        ["the parts named, no pages", "Olm, B. 2001a. Prediction with jars. Part I: a study in a town. Jar Press.", "Olm, B. 2001b. Prediction with jars. Part II: a study in a town. Jar Press."],
        ["one title, other pages", "Hart, C. 1983. Notes on wet jars. Journal of Jars, 12, 101–110.", "Hart, C. 1983. Notes on wet jars. Journal of Jars, 12, 211–219."],
        ["another title in the same journal", "Hart, C. 1983. Notes on wet jars. Journal of Jars, 12, 101–110.", "Hart, C. 1983. The colour of dry pots in the north. Journal of Jars, 12, 101."],
        ["another title, no pages", "Orvan, K. and Perle, J. 2014. Graphical jars and pots. Proceedings of the Society of Jars.", "Orvan, K. and Perle, J. 2014. External validity of a drop. Proceedings of the Society of Jars."],
        ["ten common authors, another title, no title found", "A. Hartwell, B. Olmstead, C. Pottinger, D. Quillon, E. Ruskin, F. Sedgeley, G. Tarnow, H. Umberley, I. Vantage, J. Westerby. Slow drainage of wet jars. Jar Letters, 12:104501, 2009.", "A. Hartwell, B. Olmstead, C. Pottinger, D. Quillon, E. Ruskin, F. Sedgeley, G. Tarnow, H. Umberley, I. Vantage, J. Westerby. Colour of the dry pots. Jar Letters, 13:204502, 2009."],
        ["the same without numbers", "A. Hartwell, B. Olmstead, C. Pottinger, D. Quillon, E. Ruskin, F. Sedgeley, G. Tarnow, H. Umberley, I. Vantage, J. Westerby. Slow drainage of wet jars. Jar Letters, 2009.", "A. Hartwell, B. Olmstead, C. Pottinger, D. Quillon, E. Ruskin, F. Sedgeley, G. Tarnow, H. Umberley, I. Vantage, J. Westerby. Colour of the dry pots. Jar Letters, 2009."],
        ["another title, the journal after the year of one", "Hart, C. and Olmstead, B. Slow drainage of jars. 2009. Journal of the Society of Jars and Pots in the North.", "Hart, C. and Olmstead, B. Colour of dry pots. Journal of the Society of Jars and Pots in the North, 2009."],
        ["two short chapters of one handbook", "Olm, B. 2001. Jars. In: Pott, K. (ed.) Handbook of the Applied Science of Vessels and Drops. Potton Academic Press.", "Olm, B. 2001. Pots. In: Pott, K. (ed.) Handbook of the Applied Science of Vessels and Drops. Potton Academic Press."],
        ["an erratum", "Hart, C. 1983. Notes on wet jars in the north. Journal of Jars, 12, 101–110.", "Hart, C. 1983. Erratum: Notes on wet jars in the north. Journal of Jars, 12, 101."],
        ["the letters of the year", "Hart, C. 1983a. Notes on wet jars in the north. Journal of Jars.", "Hart, C. 1983b. Notes on wet jars in the north. Journal of Jars."],
        ["two volumes", "Hart, C. 1983. Notes on wet jars in the north. Vol. 1. Jar Press.", "Hart, C. 1983. Notes on wet jars in the north. Vol. 2. Jar Press."],
        ["(I) and (II)", "Hart, C. 1983. Notes on wet jars in the north (I). Journal of Jars.", "Hart, C. 1983. Notes on wet jars in the north (II). Journal of Jars."],
        ["two papers of one conference", "B. Olm and J. Perle. Wet jars and parsing. In Proceedings of the 2009 Conference on Empirical Methods in Natural Jar Processing, 2009.", "B. Olm and J. Perle. Tall pots for tagging. In Proceedings of the 2009 Conference on Empirical Methods in Natural Jar Processing, 2009."],
        ["two papers of one conference, its days and volume printed", "B. Olm. Wet jars and parsing. In Proceedings of the 45th Meeting of the Society of Jars, SOJ 2009, June 12-17, 2009, Potton, Volume 1: Long Papers, pages 101–110. Society of Jars, 2009.", "B. Olm. Tall pots for tagging. In Proceedings of the 45th Meeting of the Society of Jars, SOJ 2009, June 12-17, 2009, Potton, Volume 1: Long Papers, pages 211–219. Society of Jars, 2009."],
        ["two theses, the university after the year", "Olm, B. Wet jars in towns. 2001. University of the Northern Provinces, Potton. PhD thesis.", "Olm, B. Tall pots at sea. 2001. University of the Northern Provinces, Potton. PhD thesis."],
        ["two papers of one issue, each its DOI", "Olm, B. (2019). Slow drainage of wet jars. Journal of Jars, 12(3), 101–110. https://doi.org/10.1016/j.jars.2019.03.011", "Olm, B. (2019). Slow drainage of wet jars in the north. Journal of Jars, 12(3), 211–219. https://doi.org/10.1016/j.jars.2019.03.012"],
        ["a word and its contrary", "Olm, B. Compressible flows in wet jars of the north. Journal of Jars, 2019.", "Olm, B. Incompressible flows in wet jars of the north. Journal of Jars, 2019."],
        ["a book and its exercises", "Olm, B. (2001). Statistical analysis of wet jars. Jar Press.", "Olm, B. (2001). Statistical analysis of wet jars: exercises and solutions. Jar Press."],
        ["a title that goes on", "Olm, B. (2001). Introduction to the wet jars. Jar Press.", "Olm, B. (2001). Introduction to the wet jars and pots. Jar Press."],
        ["Volume IX and X", "Olm, B. (2001). Collected papers on wet jars. Volume IX. Jar Press.", "Olm, B. (2001). Collected papers on wet jars. Volume X. Jar Press."],
        ["two half volumes", "Olm, B. (2001). Gesammelte Schriften der Töpfer. Erster Halbband. Topf Verlag.", "Olm, B. (2001). Gesammelte Schriften der Töpfer. Zweiter Halbband. Topf Verlag."],
        ["上巻 and 下巻", "山田太郎(1990)『北の町における壺の歴史と文化に関する研究 上巻』東京：壺出版社", "山田太郎(1990)『北の町における壺の歴史と文化に関する研究 下巻』東京：壺出版社"],
        ["a word and its contrary at the title's start", "Olm, B. (2001). Steady flows in the wet jars. Jar Press.", "Olm, B. (2001). Unsteady flows in the wet jars. Jar Press."],
        ["\"the\" is not \"thermal\"", "Olm, B. (2001). Thermal stability of the wet jars in northern towns. Jar Press.", "Olm, B. (2001). Stability of the wet jars in northern towns. Jar Press."],
        ["with and without", "Olm, B. Slow drainage of jars with pots in the north. Jar Press, 2001.", "Olm, B. Slow drainage of jars without pots in the north. Jar Press, 2001."],
        ["two volumes, both of a second edition", "Olm, B. (2001). Theory of the wet jars (2nd ed., Vol. 1). Jar Press.", "Olm, B. (2001). Theory of the wet jars (2nd ed., Vol. 2). Jar Press."],
        ["one issue, no titles, another page", "B. Olm, J. Perle, and K. Tilde, J. Jar Phys. 31(4), 1128 (2001).", "B. Olm, J. Perle, and K. Tilde, J. Jar Phys. 31(4), 1199 (2001)."],
        ["a question, and two answers", "Olm, B. (2001). Do wet jars leak more often? Evidence from the northern towns. Jar Press.", "Olm, B. (2001). Do wet jars leak more often? Theory and a survey of potters. Jar Press."],
        ["a stop within the title", "Olm, B. (2001). The supply of wet jars in the U.S. Army. Jar Press.", "Olm, B. (2001). The supply of wet jars in the U.S. Navy. Jar Press."],
        ["a title that goes on after a comma", "Olm, B. (2001). Introduction to the wet jars. Jar Press.", "Olm, B. (2001). Introduction to the wet jars, with applications to pots. Jar Press."],
        ["a title that goes on with a capital", "Olm, B. Slow Drainage of the Wet Jars. Jar Press, 2001.", "Olm, B. Slow Drainage of the Wet Jars Revisited. Jar Press, 2001."],
        ["a paper and its data", "Olm, B. (2001). Slow drainage of the wet jars. Journal of Jars, 12(3), 101–110.", "Olm, B. (2001). Slow drainage of the wet jars [Data set]. Jarbank."],
        ["two second titles after a stop", "Olm, B. (2001). Prediction with the wet jars. Theory. Proc. Jar Soc.", "Olm, B. (2001). Prediction with the wet jars. Experiment. Proc. Jar Soc."],
        ["a Chinese book and its exercises", "王小明. 北方城镇陶罐的历史力学研究[M]. 北京: 陶罐出版社, 1990.", "王小明. 北方城镇陶罐的历史力学研究习题集[M]. 北京: 陶罐出版社, 1990."],
        ["(一) and (二)", "王小明. 北方城镇陶罐的历史与文化研究(一)[J]. 陶罐研究, 1990, 12: 101.", "王小明. 北方城镇陶罐的历史与文化研究(二)[J]. 陶罐研究, 1990, 12: 101."],
        ["H2 and O2", "Olm, B. (2001). Combustion of H2 in the wet jars of towns. Jar Press.", "Olm, B. (2001). Combustion of O2 in the wet jars of towns. Jar Press."],
        ["H2 and O2, the year last", "B. Olm. Combustion of H2 in the wet jars of towns. Jar Press, 2001.", "B. Olm. Combustion of O2 in the wet jars of towns. Jar Press, 2001."],
        ["CO and CO2", "Olm, B. (2001). Combustion of CO in the wet jars of towns. Jar Press.", "Olm, B. (2001). Combustion of CO2 in the wet jars of towns. Jar Press."],
        ["Cu and Ag", "Olm, B. (2001). Slow drainage of Cu jars in the north. Jar Press.", "Olm, B. (2001). Slow drainage of Ag jars in the north. Jar Press."],
        ["n-type and p-type", "Olm, B. (2001). Slow drainage of n-type jars. Jar Press.", "Olm, B. (2001). Slow drainage of p-type jars. Jar Press."],
        ["in and on", "Olm, B. (2001). Slow drainage of drops in jars. In Proceedings of the Society of Jars.", "Olm, B. (2001). Slow drainage of drops on jars. In Proceedings of the Society of Jars."],
        ["supplement A and B", "Olm, B. (2001). Introduction to the wet jars, supplement A. Jar Press.", "Olm, B. (2001). Introduction to the wet jars, supplement B. Jar Press."],
        ["a book, and its second", "Olm, B. (2001). Introduction to the wet jars. Jar Press.", "Olm, B. (2001). Introduction to the wet jars 2. Jar Press."],
        ["in and on, in a journal whose articles all start at page 1", "Olm, B. M., 2000: Slow drainage of drops in jars. Jar Dyn., 16, 1-15.", "Olm, B. M., 2000: Slow drainage of drops on jars. Jar Dyn., 16, 1-15."],
        ["Cu and Ag, the same pages and no volume", "Olm, B. (2001). Slow drainage of Cu jars in the north. Jar Press, 21-35.", "Olm, B. (2001). Slow drainage of Ag jars in the north. Jar Press, 21-35."],
        ["nothing to tell by", "Hart, C. 1983.", "Hart, C. 1983."],
    ]) it("no: " + what, () => { expect(wvCopiesOne(a, b)).to.equal(false); expect(wvCopiesOne(b, a)).to.equal(false); });
});

describe("cite-copies: one work in several lists of a document", () => {
    const brenn = "Brenn, G. B. (1974). Linear and Nonlinear Drops. New York: John Wiley and Sons.";
    const book = { 20: pad(0), 60: [...pad(1), brenn], 100: [...pad(2), brenn.replace("John Wiley", "JohnWiley")], 140: [...pad(3), brenn] };
    it("goes to the first list after the place", () => {
        expect(cited(book, 30, "as shown there (see Brenn, 1974) for a jar")).to.deep.equal(["60: Brenn"]);
        expect(cited(book, 70, "as shown there (see Brenn, 1974) for a jar")).to.deep.equal(["100: Brenn"]);
    });
    it("none after it: to the last one before", () => { expect(cited(book, 150, "as shown there (see Brenn, 1974) for a jar")).to.deep.equal(["140: Brenn"]); });
    it("a citation of two works, each in two lists", () => {
        const alder = ["Alder F E C 1960 Comments on a broken drop film J. Appl. Phys. 31 1128–9", "F. Alder : Comments on a broken drop film. J. Appl. Phys., 31:1128–1129, 1960."];
        const l = { 50: [...pad(0), alder[0], brenn], 90: [...pad(1), alder[1], brenn] };
        expect(cited(l, 10, "a film breaks [Alder, 1960, Brenn, 1974] in air")).to.deep.equal(["50: Alder", "50: Brenn"]);
    });
    it("the copies' last author read in one of them only", () => {
        const a = "D. Lostrel and K. Orvan. Slow drops in jars of the north. Journal of Jars, 12:101–110, 2009.", b = "D. Lostrel and K. Orvan, Slow drops in jars of the north, Journal of Jars 12 (2009) 101–110.";
        expect(cited({ 50: [...pad(0), a], 90: [...pad(1), b] }, 10, "as Lostrel and Orvan [2009] show")).to.have.length(1);
    });
    it("two works of one author and year in two lists: nothing, whichever list is nearer", () => {
        const hafe = ["Hafe, A., Well, B. and Murm, C. (1978). Wet jars in a town. Journal of Jars, 5, 1–9.", "Hafe, A., Sout, D. and Murm, C. (1978). The colour of pots. Journal of Pots, 6, 11–19."];
        const l = { 20: [...pad(0), hafe[0]], 60: [...pad(1), hafe[1]], 100: [...pad(2), hafe[0]] };
        for (const at of [10, 40, 80, 120]) expect(cited(l, at, "as shown (Hafe et al., 1978) there"), String(at)).to.deep.equal([]);
    });
    it("the list it would go to has the work twice: nothing", () => {
        expect(cited({ 50: [...pad(0), brenn, brenn], 90: [...pad(1), brenn] }, 10, "as shown (Brenn, 1974) there")).to.deep.equal([]);
        expect(cited({ 50: [...pad(0), brenn, brenn], 90: [...pad(1), brenn] }, 70, "as shown (Brenn, 1974) there")).to.deep.equal(["90: Brenn"]);
    });
    it("a twin whose last author is half read, beside the copy: nothing, as in one list", () => {
        const a = "D. Lostrel and K. Orvan. Slow drops in jars of the north. Journal of Jars, 12:101–110, 2009.", twin = "D. Lostrel and K. Orvan On tall pots of the southern islands, Journal of Pots 7 (2009) 31–40.";
        expect(cited({ 50: [...pad(0), a, twin] }, 10, "as Lostrel and Orvan [2009] show"), "one list").to.deep.equal([]);
        expect(cited({ 50: [...pad(0), a, twin], 90: [...pad(1), a] }, 10, "as Lostrel and Orvan [2009] show"), "two lists").to.deep.equal([]);
    });
    it("the year's own link to another entry is not overruled", () => {
        const es = lists({ 50: [...pad(0), brenn], 90: [...pad(1), brenn] }), chars = page("as shown (Brenn, 1974) there");
        const r = chars.filter((_c, k) => k >= 14 && k < 18).map((c) => c.rect), box = [r[0][0], r[0][1], r[r.length - 1][2], r[0][3]];
        const go = (k: number) => wvCfMatchPage({ pageIndex: 10, chars }, wvCfPrepare(es), [{ type: "internal-link", rects: [box], dest: { pageIndex: es[k].rects[0][0], rects: [es[k].rects[0].slice(1)] } }] as never).add.flatMap((a) => a.entryIndexes);
        expect(chars.slice(14, 18).map((c) => c.c).join("")).to.equal("1974");
        expect(go(7), "a copy").to.deep.equal([7]);
        expect(go(0), "another entry").to.deep.equal([]);
    });
    it("nothing where one list has several works of that author and year, or the copies are parts of one title", () => {
        const foss = ["Foss, A., Gale, B. and Holm, C. (2010). Wet jars in a town. Journal of Jars, 5, 1–9.", "Foss, A., Gale, B. and Holm, C. (2010). The colour of pots. Journal of Pots, 6, 11–19."];
        expect(cited({ 50: [...pad(0), ...foss] }, 10, "as shown (Foss et al., 2010) there")).to.deep.equal([]);
        expect(cited({ 50: [...pad(0), ...foss], 90: [...pad(1), ...foss] }, 10, "as shown (Foss et al., 2010) there")).to.deep.equal([]);
        const olm = (p: string) => `Olm, B. (2001). Prediction with jars. Part ${p}: a study in a town. Jar Press.`;
        expect(cited({ 50: [...pad(0), olm("I"), olm("II")] , 90: [...pad(1), olm("I")] }, 10, "as shown (Olm, 2001) there")).to.deep.equal([]);
        expect(cited({ 50: [...pad(0), brenn, brenn] }, 10, "as shown (Brenn, 1974) there"), "one list, twice").to.deep.equal([]);
    });
});
