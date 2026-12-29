// Node-tier unit tests of how sure it is that a Crossref work is the paper a reference names (src/lib/ref-sure.ts), and of what Add takes
// (ref-web.ts wvRefWebPick). Invented papers and people only.
import { expect } from "chai";
import { wvRefSure } from "../../src/lib/ref-sure";
import { wvRefWebPick } from "../../src/lib/ref-web";

const T = "Drops on hot inclined plates";
const work = (o: object = {}) => ({
    DOI: "10.5555/dl.3", score: 80, title: [T], "container-title": ["Drop Letters"], volume: "3", page: "12-19", issued: { "date-parts": [[2018]] },
    author: [{ given: "Jorun", family: "Pellwick", sequence: "first" }, { given: "Rolf", family: "Tosk" }], ...o,
});
const sure = (ref: string, o: object = {}) => wvRefSure(ref, work(o)).sure;
const REF = `Pellwick, J., & Tosk, R. (2018). ${T}. Drop Letters.`, PLACED = `Pellwick, J., & Tosk, R. (2018). ${T}. Drop Letters, 3, 12–19.`;

describe("lib/ref-sure -- is it the paper the reference names?", () => {
    it("the whole title, the first author and the second: sure, in every style", () => {
        for (const r of [REF, PLACED, `J. Pellwick and R. Tosk, “${T},” Drop Lett., 2018.`, `Pellwick J, Tosk R. ${T}. Drop Lett. 2018;3:12-19.`, `Pellwick J, et al. ${T}. Drop Lett. 2018.`]) expect(sure(r), r).to.equal("sure");
    });
    it("the place agrees: sure, with a title written otherwise, or none", () => {
        expect(sure("Pellwick, J., & Tosk, R. (2018). Drops on hot inclined plate. Drop Letters, 3, 12–19.")).to.equal("sure");
        expect(sure("Pellwick, J., & Tosk, R. (2018). Drops on hot and inclined plates. Drop Letters, 3, 12–19."), "a word more").to.equal("doubt");
        expect(sure("J. Pellwick and R. Tosk, Drop Lett. 3, 12 (2018).")).to.equal("sure");
        expect(sure("Pellwick J Tosk R Drops on hot inclind plates Drop Lett 2018 3 12 19"), "no mark at all, and a word misspelt").to.equal("doubt");
    });
    it("no mark anywhere: read by the journal that follows; another word there: asked", () => {
        expect(sure(`Pellwick J Tosk R ${T} Drop Lett 2018 3 12 19`)).to.equal("sure");
        expect(sure(`Pellwick J Tosk R ${T} of glass Drop Lett 2018 3 12 19`)).to.equal("doubt");
        expect(sure(`Pellwick J Tosk R ${T} Plate Rev 2018 3 12 19`)).to.equal("doubt");
        expect(sure(`Pellwick J Tosk R Cooling of ${T} Drop Lett 2018 3 12 19`)).to.equal("doubt");
        expect(sure(`Pellwick J Tosk R ${T} Orvanes Arch Drop Res 2018 3 12 19`, { "container-title": ["Orvane's Archive for Drop Research"] })).to.equal("sure");
    });
    it("given names written out where the record has initials: sure; a word there: asked", () => {
        const o = { author: [{ given: "J.", family: "Pellwick" }, { given: "R.", family: "Tosk" }] };
        expect(sure(`PELLWICK, Jorun; TOSK, Rolf. ${T}. Drop Letters, v. 3, n. 1, p. 12-19, 2018.`, o)).to.equal("sure");
        expect(sure(`PELLWICK, Jorun; TOSK, Rolf. Understanding ${T}. Drop Letters, v. 3, n. 1, p. 12-19, 2018.`, o)).to.equal("doubt");
    });
    it("a book by its publisher: sure; its workbook, another volume: asked", () => {
        const o = { type: "book", title: ["Spoken Dalvish"], subtitle: ["A complete course"], "container-title": undefined, volume: undefined, page: undefined, publisher: "Norhof" };
        for (const x of ["Ghent: Norhof", "2nd ed. Ghent: Norhof", "Norhof"]) expect(sure(`Pellwick, Jorun, and Rolf Tosk. Spoken Dalvish: A Complete Course. ${x}, 2018.`, o), x).to.equal("sure");
        for (const x of ["Workbook. Ghent: Norhof", "Workbook, Ghent: Norhof", "Teacher’s Book. Ghent: Norhof", "Grammar and drills. Ghent: Norhof", "Vol. 2. Ghent: Norhof", "Band 2: Verben. Ghent: Norhof"]) expect(sure(`Pellwick, Jorun, and Rolf Tosk. Spoken Dalvish: A Complete Course. ${x}, 2018.`, o), x).to.not.equal("sure");
    });
    it("without a volume and page to confirm it, what only the record says is asked about: its subtitle, its volume, its university, another volume", () => {
        const book = { type: "book", "container-title": undefined, volume: undefined, page: undefined, publisher: "Norhof" }, B = `Pellwick, J., & Tosk, R. (2018). ${T}. Ghent: Norhof.`;
        expect(sure(B, book)).to.equal("sure");
        for (const o of [{ subtitle: ["Teacher’s guide"] }, { subtitle: ["Volume of plates"] }, { volume: "2" }]) expect(sure(B, { ...book, ...o }), JSON.stringify(o)).to.equal("doubt");
        expect(sure(`Pellwick, J., & Tosk, R. (2018). ${T}. Ghent: Norhof, vol. 2.`, book)).to.equal("doubt");
        expect(sure(REF, { subtitle: ["A reply"] })).to.equal("doubt");
        expect(sure(PLACED, { subtitle: ["The case of glass"] }), "the place confirms it").to.equal("sure");
        const thesis = { type: "dissertation", "container-title": undefined, volume: undefined, page: undefined, publisher: "University of Norvane" };
        expect(sure(`Pellwick, J., & Tosk, R. (2018). ${T} [Doctoral dissertation, University of Norvane].`, thesis)).to.equal("sure");
        expect(sure(`Pellwick, J., & Tosk, R. (2018). ${T} [Doctoral dissertation, University of Dalven].`, thesis)).to.equal("doubt");
        expect(sure(`Pellwick, J., & Tosk, R. (2018). ${T}. Drop Letters, 41, 505–519.`, { page: undefined })).to.equal("doubt");
        expect(sure("Pellwick, J., & Tosk, R. (2018). Introduction to the special issue. Drop Letters.", { title: ["Introduction to the special issue"] }), "a title many share").to.equal("doubt");
    });
    it("the place agrees, but another issue, journal, last page, form or person is printed: asked", () => {
        const P = (tail: string, t = T) => `Pellwick, J., & Tosk, R. (2018). ${t}${tail}`;
        for (const x of [". Drop Letters, vol. 3, no. 2, pp. 12-19.", ". Drop Letters, 3(2), 12–19.", ". Drop Letters 3, Issue 2, 12–19."]) expect(sure(P(x), { issue: "4" }), x).to.equal("doubt");
        expect(sure(P(". Drop Letters, vol. 3, no. 4, pp. 12-19."), { issue: "4" })).to.equal("sure");
        expect(sure(P(". Plate Quarterly, 3, 12–19.")), "another journal").to.equal("doubt");
        expect(sure(P(". Drop Letters, 3, 12–14.")), "another end").to.equal("doubt");
        expect(sure(P(" (Protocol). Drop Letters, 3, 12–19.")), "a form").to.equal("doubt");
        expect(sure(P(" [Summary]. Drop Letters."))).to.equal("doubt");
        expect(sure(PLACED, { author: [{ given: "Xenia", family: "Pellwick" }, { given: "Rolf", family: "Tosk" }] }), "a namesake").to.equal("doubt");
        const intro = { type: "book-chapter", title: ["Introduction"], "container-title": ["Women before the courts of Norvane"], volume: undefined, page: "1-16" };
        expect(sure("Pellwick, J., Tosk, R., “Introduction”, in Law and custom in Dalven, Norhof, 2018, pp. 1-19.", intro)).to.equal("doubt");
    });
    it("a chapter's book, a lower thesis, a numbered report, a referee's report: asked", () => {
        const none = { "container-title": undefined, volume: undefined, page: undefined };
        expect(sure(`Pellwick, J., & Tosk, R. (2018). Folding at sea. In J. Pellwick & R. Tosk (Eds.), ${T} (pp. 1–9). Norhof.`, { ...none, type: "book", publisher: "Norhof" })).to.equal("doubt");
        const thesis = (what: string) => sure(`Pellwick, J. ${T}. ${what}, University of Norvane, 2018.`, { ...none, type: "dissertation", publisher: "University of Norvane", author: [{ given: "Jorun", family: "Pellwick" }] });
        expect([thesis("Master’s thesis"), thesis("PhD thesis")]).to.deep.equal(["doubt", "sure"]);
        const report = (tail: string) => sure(`Pellwick, J., & Tosk, R. (2018). ${T}. ${tail}`, { ...none, type: "report", publisher: "Norvane Water Survey" });
        expect([report("Norvane Water Survey Report 12."), report("Norvane Water Survey.")]).to.deep.equal(["doubt", "sure"]);
        expect(sure(PLACED, { type: "peer-review" })).to.equal("doubt");
    });
    it("names with a hyphen between the initials, in brackets, a group", () => {
        const by = (given: string, printed: string) => sure(`${printed} ${T}. Drop Lett. 2018;3:12-19.`, { author: [{ given, family: "Pellwick" }] });
        expect([by("Jo-Run", "Pellwick J-R."), by("Jo-Run", "PELLWICK (Jo-Run),"), by("Jorun", "Pellwick (Jorun),"), by("J.-R.", "Pellwick J-R."), by("Jo-Lan", "Pellwick J-R."), by("Xe-Run", "Pellwick J-R.")]).to.deep.equal(["sure", "sure", "sure", "sure", "doubt", "doubt"]);
        const group = { author: [{ name: "Norvane Drop Consortium" }] };
        expect([sure(`Norvane Drop Consortium. ${T}. Drop Lett. 2018;3:12-19.`, group), sure(`Dalven Drop Consortium. ${T}. Drop Lett. 2018;3:12-19.`, group)]).to.deep.equal(["sure", "doubt"]);
    });
    it("a journal whose name holds the one printed is another journal", () => {
        const at = (printed: string, name: string) => sure(`Pellwick, J., & Tosk, R. (2018). ${T}. ${printed}, 3, 12–19.`, { "container-title": [name] });
        for (const [x, y] of [["J. Drops", "Journal of Applied Drops"], ["Journal of Drops", "Journal of Applied Drops"], ["Drop Review", "Drop Review Letters"], ["Journal of Applied Drops", "Journal of Drops"], ["Drops", "Drops and Plates"], ["Annals of Wet Drops", "Annals of Wet Hot Drops"]]) expect(at(x, y), x + " / " + y).to.equal("doubt");
        for (const [x, y] of [["J. Appl. Drops", "Journal of Applied Drops"], ["Angew. Drop.", "Angewandte Drope International Edition"], ["Z. Anorg. Drop.", "Zeitschrift für anorganische und allgemeine Drope"], ["Proc. Natl. Acad. Drops USA", "Proceedings of the National Academy of Drops"]]) expect(at(x, y), x + " / " + y).to.equal("sure");
    });
    it("the book of a chapter, then its publisher; a conference for its proceedings; another book, another conference: asked", () => {
        const at = (where: string, name: string) => sure(`Pellwick, J., & Tosk, R. (2018). ${T}. In ${where}`, { type: "book-chapter", "container-title": [name], volume: undefined, page: "233-251" });
        expect([at("Care of the wet plate. Norhof; p. 233-51.", "Care of the Wet Plate"), at("Conference on Drops and Plates, 2018.", "Proceedings of the Conference on Drops and Plates")]).to.deep.equal(["sure", "sure"]);
        expect([at("Care of the dry plate. Norhof; p. 233-51.", "Care of the Wet Plate"), at("Conference on Plates, 2018.", "Proceedings of the Conference on Drops and Plates")]).to.deep.equal(["doubt", "doubt"]);
    });
    it("a thesis for a thesis, in French; a journal after two strokes", () => {
        expect(sure("Pellwick J. Gouttes sur plaques chaudes inclinées. Thèse de doctorat, Université de Norvane, 2018.", { type: "dissertation", title: ["Gouttes sur plaques chaudes inclinées"], author: [{ given: "Jorun", family: "Pellwick" }], "container-title": undefined, volume: undefined, page: undefined })).to.equal("sure");
        expect(sure(`Pellwick J., Tosk R. ${T} // Drop Letters. 2018. Vol. 3, № 1. P. 12–19.`)).to.equal("sure");
    });
    it("PubMed's own note of an erratum elsewhere is no notice; an erratum is", () => {
        expect(sure(`Pellwick J, Tosk R. ${T}. Drop Lett. 2018;3:12-19. Epub 2018 Jan 4. Erratum in: Drop Lett. 2019;4:7.`)).to.equal("sure");
        expect(sure(`Pellwick J, Tosk R. ${T}. Erratum. Drop Lett. 2018;3:12-19.`)).to.equal("no");
    });
    it("its number on one side, its own pages on the other: sure; other pages: asked", () => {
        expect(sure(`Pellwick J, Tosk R. ${T}. Drop Lett. 2018;3(1):1–14.`, { page: undefined, "article-number": "255", issue: "1" })).to.equal("sure");
        expect(sure(`Pellwick J, Tosk R. ${T}. Drop Lett. 2018;3:4924320.`, { page: "1-4" })).to.equal("sure");
        expect(sure(`Pellwick J, Tosk R. ${T}. Drop Lett. 2018;3(1):1–14.`, { page: undefined, "article-number": "255", issue: "2" }), "another issue").to.equal("doubt");
        expect(sure(`Pellwick J, Tosk R. ${T}. Drop Lett. 2018;3:41–54.`, { page: undefined, "article-number": "255" })).to.equal("doubt");
    });
    it("another section of the journal, no title and no volume: asked", () => {
        const o = { "container-title": ["Journal of the Drop Society, Dalven Transactions"], "short-container-title": ["J. Drop Soc., Dalven Trans."], page: "233" };
        expect(sure("J. Pellwick and R. Tosk, J. Drop Soc., Perkal Trans. 3, 2018, 233.", { ...o, volume: undefined })).to.equal("doubt");
        expect(sure("J. Pellwick and R. Tosk, J. Drop Soc., Perkal Trans. 3, 233 (2018).", o)).to.equal("doubt");
    });
    it("another person, other co-authors: asked", () => {
        expect(sure(REF, { author: [{ given: "Xenia", family: "Pellwick" }, { given: "Rolf", family: "Tosk" }] })).to.equal("doubt");
        expect(sure(REF, { author: [{ given: "Jorun", family: "Pellwick" }, { given: "Dag", family: "Umbral" }] })).to.equal("doubt");
        expect(sure(REF, { author: [{ given: "Jorun", family: "Pellwick" }] })).to.equal("doubt");
        expect(sure(REF, { author: [{ family: "Pellwick" }] }), "a record without a given name").to.equal("doubt");
    });
    it("a title near it, longer or shorter: asked", () => {
        expect(sure(REF, { title: [T + " at low pressure"] })).to.equal("doubt");
        expect(sure(`Pellwick, J., & Tosk, R. (2018). ${T} at low pressure. Drop Letters.`)).to.equal("doubt");
    });
    it("a title that goes on after a stop, or began before: asked", () => {
        for (const x of [T + ". The role of touch. In Drop Conference", T + "? The case of cold plates. In Drop Conference", "Findings of the 2018 " + T + ". In Drop Conference", T + " 2.5. Norvane Labs"]) expect(sure(`Pellwick, J., & Tosk, R. (2018). ${x}.`, { title: [x.endsWith("Labs") ? T + " 2" : T] }), x).to.equal("doubt");
        expect(sure(`Pellwick, J., & Tosk, R. (2018). ${T}. The journal of drops.`, { "container-title": ["The Journal of Drops"] }), "its journal").to.equal("sure");
    });
    it("an erratum, a reply, another part, number, sign or kind, on either side: no", () => {
        for (const t of ["Erratum: " + T, "Reply to “" + T + "”", T + ". Part 2", T.replace("hot", "cold")]) expect(sure(REF, { title: [t] }), t).to.equal("no");
        for (const r of [`Pellwick, J., & Tosk, R. (2018). Erratum: ${T}. Drop Letters.`, `Pellwick, J., & Tosk, R. (2018). ${T}. Part 2. Drop Letters.`, `Pellwick, J. (2018). ${T}. PhD thesis, University of Norvane.`]) expect(sure(r), r).to.equal("no");
        expect(sure("Pellwick, J., & Tosk, R. (2018). Drops at 7 metres per second. Drop Letters.", { title: ["Drops at 8 metres per second"] })).to.equal("no");
    });
    it("another volume and another page: asked with the whole title, else no", () => {
        expect(sure(`Pellwick, J., & Tosk, R. (2018). ${T}. Plate Letters, 41, 505–519.`)).to.equal("doubt");
        expect(sure("Pellwick, J., & Tosk, R. (2018). Drops on hot plates that incline. Plate Letters, 41, 505–519.")).to.equal("no");
    });
    it("the numbers of a title are no volume and page", () => {
        const N = "Plates 3, 4 and 6 induce drops of two sizes";
        for (const r of [`Pellwick, J., & Tosk, R. (2018). ${N}. Drop Letters.`, `Pellwick, J. (2018). ${N}. Drop Letters 3.`]) expect(sure(r, { title: ["Plates 3, 4, and 6 induce drops of two sizes"], page: "e00524-13" }), r).to.equal("sure");
    });
    it("a title set by Crossref over several lines, or with its tags written out", () => {
        expect(sure(`Pellwick, J., & Tosk, R. (2018). The N- and O-orvanes of drops. Drop Letters.`, { title: ["The\n  <i>N</i>\n - and\n <i>O</i>\n -orvanes of drops"] })).to.equal("sure");
        expect(sure(`Pellwick, J., & Tosk, R. (2018). The O-orvanes of drops. Drop Letters.`, { title: ["The &lt;i&gt;O&lt;/i&gt;-orvanes of drops"] })).to.equal("sure");
    });
    it("a Greek letter in the record, its name in print", () => {
        expect(sure("Pellwick, J., & Tosk, R. (2018). The fold of alpha-orvane drops. Drop Letters.", { title: ["The fold of α-orvane drops"] })).to.equal("sure");
        expect(sure("Pellwick, J., & Tosk, R. (2018). The fold of beta-orvane drops. Drop Letters.", { title: ["The fold of α-orvane drops"] })).to.equal("no");
    });
    it("a record with nothing in it, a long text: no error, no time", () => {
        expect(wvRefSure(REF, {}).sure).to.not.equal("sure");
        expect(wvRefSure(null, { title: 5, author: "x", page: {} }).sure).to.not.equal("sure");
        const t0 = Date.now();
        for (const s of ["a ".repeat(20000), "1".repeat(40000), "Pellwick, J. ".repeat(3000), "3, 12 ".repeat(5000)]) wvRefSure(s, work());
        expect(Date.now() - t0).to.be.below(2000);
    });
});

describe("lib/ref-web wvRefWebPick -- what Add takes", () => {
    const pick = (ref: string, items: object[]) => wvRefWebPick({ message: { items } }, ref, { title: true });
    it("the surer of the two answers, whichever is first", () => {
        const other = work({ DOI: "10.5555/other", author: [{ given: "Xenia", family: "Pellwick", sequence: "first" }], score: 90 });
        const p = pick(REF, [other, work()]);
        expect(p && [p.doi, !!p.doubt]).to.deep.equal(["10.5555/dl.3", false]);
    });
    it("two that both fit, by two people: asked; one paper under two DOIs: taken", () => {
        const two = (given: string) => pick(REF, [work(), work({ DOI: "10.5555/two", author: [{ given, family: "Pellwick", sequence: "first" }, { given: "Rolf", family: "Tosk" }] })]);
        expect(two("Jan")).to.include({ doubt: true });
        const p = two("Jorun");
        expect(p && [p.doi, !!p.doubt]).to.deep.equal(["10.5555/dl.3", false]);
    });
    it("only a doubtful one: given as such; one that is not the paper: none", () => {
        const p = pick(REF, [work({ author: [{ given: "Xenia", family: "Pellwick", sequence: "first" }] })]);
        expect(p && [p.doi, p.doubt]).to.deep.equal(["10.5555/dl.3", true]);
        expect(pick(REF, [work({ title: ["Erratum: " + T] })])).to.equal(null);
    });
    it("Open in Browser asks for no title: as before", () => {
        const p = wvRefWebPick({ message: { items: [work({ author: [{ given: "Xenia", family: "Pellwick", sequence: "first" }] })] } }, REF);
        expect(p && [p.doi, !!p.doubt]).to.deep.equal(["10.5555/dl.3", false]);
    });
});

describe("lib/ref-sure -- a volume in Roman numerals, or one that is not read (rolling review 2026-12-28)", () => {
    const BOOK = { type: "book", "container-title": undefined, page: undefined, publisher: "Norhof" }, B = (tail: string) => `Pellwick, J., & Tosk, R. (2018). ${T}. Ghent: Norhof${tail}.`;
    const vol = (volume: unknown, tail: string) => sure(B(tail), { ...BOOK, volume });
    it("a book: another volume than the printed one, however each is written, is asked about", () => {
        for (const [v, tail] of [["II", ", vol. 1"], ["II", ", Vol. I"], ["II", ""], ["I", ", vol. 2"], ["2", ", vol. I"], ["Vol. II", ", vol. 1"], ["IV", ", Bd. 6"], ["2", ", 2nd ed., vol. 1"], ["2", ", 2nd ed."], ["1", ", Vol. I-II"], ["2", ", Vol. II–IV"], ["1", ", Vol. I and II"], ["1", ", vol. 1-2"], ["1", ", vol. I through III"], ["2", ", vol. II bis"], ["1-2", ", vol. 12"], ["1.2", ", vol. 12"], ["2 A", ", Vol. II"]] as const) expect(vol(v, tail), v + " / " + tail).to.equal("doubt");
    });
    it("... the same one, however each is written, is sure", () => {
        for (const [v, tail] of [["II", ", vol. 2"], ["II", ", Vol. II"], ["ii", ", vol. 2"], ["2", ", vol. II"], ["2", ", vol. 2"], ["2", ", vol. 2, part 1"], ["2", ", vol. 2 – 345 pp"], ["Vol. II", ", vol. 2"], ["XIV", ", Bd. 14"], ["1234", ", vol. 1234"], [undefined, ", part C"], [undefined, ", vol. C"]] as const) expect(vol(v, tail), v + " / " + tail).to.equal("sure");
    });
    it("... one that is no number is not read: asked", () => {
        for (const v of ["A", "First", "IIII", "-", "XII/2", "II 1"]) for (const tail of ["", ", vol. 2", ", vol. 12"]) expect(vol(v, tail), v + " / " + tail).to.equal("doubt");
    });
    it("Add takes volume I when the reference prints it and Crossref lists volume II first", () => {
        const book = (DOI: string, volume: string) => ({ ...work({ ...BOOK, volume }), DOI });
        const pick = (tail: string, a: string, b: string) => wvRefWebPick({ message: { items: [book("10.5555/two", a), book("10.5555/one", b)] } }, B(tail), { title: true });
        for (const [a, b] of [["II", "I"], ["2", "1"]]) for (const tail of [", vol. 1", ", Vol. I"]) {
            const got = pick(tail, a, b);
            expect([got?.doi, !!got?.doubt], a + tail).to.deep.equal(["10.5555/one", false]);
        }
    });
    it("an article: a Roman volume is compared too, where no title is printed", () => {
        expect(sure("J. Pellwick and R. Tosk, Drop Lett. 3, 12 (2018).", { volume: "III" })).to.equal("sure");
        expect(sure("J. Pellwick and R. Tosk, Drop Lett. III, 12 (2018).", { volume: "III" })).to.equal("sure");
        for (const v of ["II", "A"]) expect(sure("J. Pellwick and R. Tosk, Drop Lett. 3, 12 (2018).", { volume: v }), v).to.equal("doubt");
        expect(sure(`Pellwick, J., & Tosk, R. (2018). ${T}. Drop Letters, 3(2), 12–19.`, { volume: "III", issue: "4" }), "another issue").to.equal("doubt");
        expect(sure(PLACED, { volume: "III" })).to.equal("sure");
        expect(sure("J. Pellwick and R. Tosk, Drop Letters. I. 12-19. 2018.", { volume: "I" })).to.equal("sure");
        expect(sure("Pellwick, J., & Tosk, R. (2018). Drop Letters, Vol. I, No. 3, pp. 12-19.", { volume: "I", page: undefined }), "not another place").to.equal("doubt");
        const ini = { author: [{ given: "Vera", family: "Pellwick" }, { given: "Ivo", family: "Tosk" }], volume: "I" };
        expect(sure("Pellwick V, Tosk I, 2018. Drop Lett. II: 12-19.", ini), "an author's initial").to.equal("doubt");
        expect(sure("J. Pellwick and R. Tosk, Drop Letters. 2018;I:12-19.", { volume: "I" }), "behind the year").to.equal("sure");
        expect(sure("Pellwick J, 2018. Drop Letters III. 12-19.", { volume: "III" }), "read as a title").to.equal("doubt");
        const t0 = Date.now();
        sure(`Pellwick, J., & Tosk, R. (2018). ${T}. ${"I".repeat(40000)}`, { volume: "II" });
        expect(Date.now() - t0, "one long word").to.be.below(1500);
        expect(sure("Pellwick V, Tosk I, 2018. Drop Lett. I: 12-19.", ini)).to.equal("sure");
    });
});
