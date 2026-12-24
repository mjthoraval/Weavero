// Node-tier unit tests for src/lib/ref-match.ts (which library item a reference
// names) -- plain Node via `npm run test:unit`, no Zotero. The in-Zotero
// refs-match.spec.js keeps the 66-item accuracy fixture and the reader
// adapter; this file pins the primitives and a table of the regressions that
// spec and the work/refs-*.md incidents document, so a change to the matcher
// fails here in seconds before the hour-long suite runs.
import { expect } from "chai";
import {
    wvRefCompact, wvRefCleanDOI, wvRefDOIs, wvRefArxivIds, wvRefYears, ocrYearsRead, wvRefVolPages,
    wvRefFirstAuthorIs, wvRefApproxDistance, wvRefIndexNew, wvRefIndexPut, wvRefIndexDrop, wvRefIndexGet,
    wvRefSelfOf, wvRefMatch, wvRefIndexUpdate, wvRefIndexDropLib, wvRefDittoText, wvRefDittoTexts,
} from "../../src/lib/ref-match";
import type { WvRefItem, WvRefIndex, WvRefHow } from "../../src/lib/ref-match";

type ItemIn = Omit<WvRefItem, "lib"> & { lib?: number };

function indexOf(items: ItemIn[]): WvRefIndex {
    const ix = wvRefIndexNew();
    for (const it of items) wvRefIndexPut(ix, { lib: 1, ...it });
    return ix;
}

/** The first id and how, or null: the shape every regression row compares. */
function hit(ix: WvRefIndex, text: string): [number, WvRefHow] | null {
    const m = wvRefMatch(ix, text);
    return m ? [m.ids[0], m.how] : null;
}

describe("lib/ref-match -- wvRefCompact()", () => {
    const rows: Array<[string | null, string]> = [
        ["Rodríguez", "rodriguez"],
        // AIP's dotless i with a loose accent (1.2.1-refs.8).
        ["Rodrıǵuez", "rodriguez"],
        ["Straße", "strasse"],
        ["Sørensen", "sorensen"],
        ["Łukasz", "lukasz"],
        ["œuvre", "oeuvre"],
        ["Æsop", "aesop"],
        // The fi ligature split by NFKD.
        ["ﬁlm", "film"],
        ["  A-B c.d ", "abcd"],
        // A combining accent (o + U+0301) keeps the surname whole.
        ["Castrejón-Pita", "castrejonpita"],
        ["王伟 2015", "王伟2015"],
        [null, ""],
        ["", ""],
    ];
    for (const [s, want] of rows) it(JSON.stringify(s) + " -> " + JSON.stringify(want), () => expect(wvRefCompact(s)).to.equal(want));

    it("is idempotent", () => {
        for (const [s] of rows) expect(wvRefCompact(wvRefCompact(s))).to.equal(wvRefCompact(s));
    });
});

describe("lib/ref-match -- DOIs", () => {
    const rows: Array<[string, string]> = [
        ["doi:10.1017/JFM.2023.13.", "10.1017/jfm.2023.13"],
        ["https://doi.org/10.1103/PhysRevFluids.8.073606)", "10.1103/physrevfluids.8.073606"],
        ["(10.1000/abc),", "10.1000/abc"],
        // A SICI DOI read whole, its <...> part kept (1.2.1-refsacc.1).
        ["10.1175/1520-0493(1999)127<1374:CODAUA>2.0.CO;2", "10.1175/1520-0493(1999)127<1374:codaua>2.0.co;2"],
        // A DOI's own closing ")" is kept, an unbalanced one is not (refs-read-4).
        ["https://doi.org/10.1061/(ASCE)0733-9429(2001)127:2(105)", "10.1061/(asce)0733-9429(2001)127:2(105)"],
        ["(doi:10.1061/(ASCE)0733-9429(2001)127:2(105)).", "10.1061/(asce)0733-9429(2001)127:2(105)"],
        // A registrant code needs four digits at least.
        ["10.123/short", ""],
        ["no doi", ""],
    ];
    for (const [s, want] of rows) it("wvRefCleanDOI(" + JSON.stringify(s) + ")", () => expect(wvRefCleanDOI(s)).to.equal(want));

    it("wvRefDOIs: every DOI, cleaned, without repeats", () => {
        expect(wvRefDOIs("a 10.1/x 10.1000/A1 and 10.1000/a1. and https://doi.org/10.2000/b2)")).to.deep.equal(["10.1000/a1", "10.2000/b2"]);
        expect(wvRefDOIs("")).to.deep.equal([]);
    });

    it("cleaning a clean DOI changes nothing", () => {
        for (const [, d] of rows) if (d) expect(wvRefCleanDOI(d)).to.equal(d);
    });
});

describe("lib/ref-match -- wvRefArxivIds()", () => {
    const rows: Array<[string, string[]]> = [
        ["arXiv:2101.12345v2", ["2101.12345"]],
        ["arXiv preprint arXiv:1808.04444", ["1808.04444"]],
        ["https://arxiv.org/abs/2101.12345", ["2101.12345"]],
        ["http://arxiv.org/pdf/hep-th/9901001v1", ["hep-th/9901001"]],
        // An old identifier's subject class is not part of it.
        ["math.CA/0611800v2", ["math/0611800"]],
        // A PDF line break after the period.
        ["arXiv:2101. 12345", ["2101.12345"]],
        ["doi:10.48550/arXiv.2611.07942", ["2611.07942"]],
        ["cond-mat/0703001", ["cond-mat/0703001"]],
        // A bare decimal number is no identifier.
        ["2101.12345", []],
        // Digits by period: 4 up to 1412, 5 from 1501; months 1-12; new scheme from 0704.
        ["arXiv:1412.1234", ["1412.1234"]],
        ["arXiv:1412.12345", []],
        ["arXiv:1501.1234", []],
        ["arXiv:2113.12345", []],
        ["arXiv:0703.1234", []],
        // The old scheme ended in 0703; a piece of a path is none.
        ["cond-mat/0704001", []],
        ["see /path/hep-th/9901001", []],
    ];
    for (const [s, want] of rows) it(JSON.stringify(s), () => expect(wvRefArxivIds(s)).to.deep.equal(want));

    it("a canonical identifier written after arXiv: reads back as itself", () => {
        for (const [, ids] of rows) for (const id of ids) expect(wvRefArxivIds("arXiv:" + id)).to.deep.equal([id]);
    });
});

describe("lib/ref-match -- years", () => {
    const rows: Array<[string, string[]]> = [
        // A letter after the year (author-year lists' "2018a"), repeats once.
        ["Smith 2018a, 2018b", ["2018"]],
        ["In 1599 and 2100 and 1600 and 2099", ["1600", "2099"]],
        ["12018 and 20180", []],
        // OCR's I and l for 1 (MJT's 1966 Chem. Eng. Sci. scan).
        ["Proc. R. Sot. I879 29 71.", ["1879"]],
        ["Ann. Phys. l905, 17, 549.", ["1905"]],
        ["Fig. IlOl, Table lOI, Report 1O4", []],
        // The day a web page was read is no year of the work (1.2.1-citd.1).
        ["Statement 2014 (accessed 2018-02-15)", ["2014"]],
        ["Web page (2019), retrieved 3 March 2021", ["2019"]],
        // An arXiv identifier's digits are its month, never a year (R37: the r5 set's Buneci entry).
        ["[4] M. R. Buneci, A second countable locally compact transitive groupoid without open range map https://arxiv.org/abs/1811.02692 .", []],
        ["Weakly bounded cohomology classes, arXiv:2001.01234v2, 2022.", ["2022"]],
        ["doi:10.48550/arXiv.1811.02692 (2018)", ["2018"]],
        ["Rossi, Principal bundles, https://arxiv.org/abs/math/0404449", []],
        // A plain decimal number of that shape is no identifier: its digits stay a year.
        ["Proc. 1811.02 (1811)", ["1811"]],
        ["", []],
    ];
    for (const [s, want] of rows) it("wvRefYears(" + JSON.stringify(s) + ")", () => expect(wvRefYears(s)).to.deep.equal(want));

    it("the memo returns a copy: a caller's change does not leak into the next answer", () => {
        const a = wvRefYears("Smith 2001");
        a.push("1999");
        expect(wvRefYears("Smith 2001")).to.deep.equal(["2001"]);
    });

    const ocr: Array<[string, string]> = [["I879", "1879"], ["19l4", "1914"], ["2O2O", "2020"], ["IlOl", "IlOl"], ["1O4", "1O4"], ["plain 1999", "plain 1999"]];
    for (const [s, want] of ocr) it("ocrYearsRead(" + JSON.stringify(s) + ")", () => expect(ocrYearsRead(s)).to.equal(want));
    it("ocrYearsRead is idempotent", () => {
        for (const [s] of ocr) expect(ocrYearsRead(ocrYearsRead(s))).to.equal(ocrYearsRead(s));
    });
});

describe("lib/ref-match -- wvRefVolPages()", () => {
    // [text, keys that must be among the answer]
    const rows: Array<[string, string[]]> = [
        ["Phys. Rev. Lett. 96, 124501 (2006).", ["96|124501"]],
        ["Physics of Fluids6(7), 993.", ["6|993"]],
        ["J. Fluid Mech. 958, A24.", ["958|a24"]],
        ["Computational linguistics, 18(4):467–479.", ["18|467"]],
        // RSC / ACS / MDPI: YEAR, VOL, PAGE (pairs overlap).
        ["C. Wares, Int. J. Heat Mass Transfer, 1966, 9, 1153.", ["9|1153"]],
        // EPL / Elsevier: VOL (YEAR) PAGE.
        ["Phys. Lett. A 554 (2006) 85.", ["554|85"]],
        // IOP: VOL PAGE after the journal's abbreviation.
        ["Bernal L P and Roshko A 1986 J. Fluid Mech. 170 499–525", ["170|499"]],
        // A thin space every three digits of an article number.
        ["Europhys. Lett. 93, 28 008 (2011)", ["93|28008"]],
        // A roman volume, read as its number too.
        ["Proceedings of the Royal Society, Vol. XV, p 14", ["xv|14", "15|14"]],
        ["vol. 115, no. 2, 2004, pp. 488-496", ["115|488"]],
        // A law report between the volume and the page.
        ["403 U.S. 388", ["403|388"]],
        // YEAR VOL PAGE set apart by spaces (1960s journals).
        ["Proc. R. Soc. 1879 29 71.", ["29|71"]],
        // PNAS article numbers, up to ten digits.
        ["PNAS 118, e2103215118", ["118|e2103215118"]],
        // A volume with its section's capital (xloop 2026-12-13, the new set's outline-12).
        ["Dieks, D., 1982, Phys. Lett. 92A, 271.", ["92|271"]],
    ];
    for (const [s, want] of rows) it(JSON.stringify(s), () => expect(wvRefVolPages(s)).to.include.members(want));

    it("nothing from text without a volume and a page", () => {
        expect(wvRefVolPages("")).to.deep.equal([]);
        expect(wvRefVolPages("no numbers here")).to.deep.equal([]);
    });
});

describe("lib/ref-match -- wvRefFirstAuthorIs()", () => {
    const rows: Array<[string, string, boolean]> = [
        ["[59] J. M. Gordillo, A. Sevilla", "Gordillo", true],
        ["D. van der Meer, M. Smith", "van der Meer", true],
        ["van der Meer D, Smith M", "van der Meer", true],
        ["PETERS, I. R. 2013", "Peters", true],
        // A co-author is not the first author.
        ["I. R. Peters and D. van der Meer", "van der Meer", false],
        // "L. C." is an author's initials, not a back-pointer (franz.2, 2026-11-27).
        ["2 L. C. Burrill, Trans. Inst. Nav. Arch. 93, 1 (1951).", "Burrill", true],
        ["2 L. C. Burrill, Trans. Inst. Nav. Arch. 93, 1 (1951).", "Woods", false],
        // Given name written out first.
        ["Rowan Zellers, Ari Holtzman", "Zellers", true],
        // OCR glued the initial to the surname; OCR split a surname in two.
        ["ROSHKOA, . 1976", "Roshko", true],
        ["Ogũ z, H. N., and A. Prosperetti", "Oğuz", true],
        ["王伟, 李明. 2015", "王伟", true],
        // A font split the surname after its capital (xloop round 11).
        ["Y an, J., Y. Zhang, 2007", "Yan", true],
        ["Y. Anders, J. Zhang, 2007", "Yanders", false],
        ["", "Smith", false],
        ["Smith J", "", false],
    ];
    for (const [raw, sur, want] of rows) it(JSON.stringify(raw) + " / " + sur + " -> " + want, () => expect(wvRefFirstAuthorIs(raw, sur)).to.equal(want));
});

describe("lib/ref-match -- wvRefApproxDistance()", () => {
    const rows: Array<[string, string, number, number]> = [
        ["abcdef", "xxabdefxx", 2, 1],
        ["abc", "abc", 0, 0],
        ["abc", "xyz", 1, 2],
        ["", "abc", 0, 0],
        // Over the cap: max + 1.
        ["abcdefgh", "ab", 2, 3],
        ["kitten", "sitting", 3, 2],
        // Exactly at the cap: the distance itself, not max + 1.
        ["kitten", "sitting", 2, 2],
        ["abc", "xyz", 3, 3],
    ];
    for (const [p, t, max, want] of rows) it(p + " in " + t + " (max " + max + ") -> " + want, () => expect(wvRefApproxDistance(p, t, max)).to.equal(want));

    it("a pattern inside the text is at distance 0, and the answer never exceeds max + 1", () => {
        const words = ["drop", "impact", "bubble", "cavity", "jet"];
        for (const a of words) for (const b of words) {
            expect(wvRefApproxDistance(a, b + a + b, 1)).to.equal(0);
            expect(wvRefApproxDistance(a, b, 2)).to.be.at.most(2 + 1);
        }
    });
});

describe("lib/ref-match -- the index", () => {
    it("put, get, drop: the seq moves on every change, a dropped item is gone", () => {
        const ix = wvRefIndexNew();
        expect(ix.seq).to.equal(0);
        wvRefIndexPut(ix, { id: 40, lib: 1, title: "Inverse Leidenfrost effect: levitating drops on liquid nitrogen", first: "Adda-Bedia", date: "2016", DOI: "https://doi.org/10.1021/ACS.LANGMUIR.6B00574" });
        const g = wvRefIndexGet(ix, 40);
        expect(g && g.year).to.equal("2016");
        expect(g && g.dois).to.deep.equal(["10.1021/acs.langmuir.6b00574"]);
        const t = "ADDA-BEDIA, M. et al. 2016 Inverse Leidenfrost effect: levitating drops on liquid nitrogen. Langmuir 32, 4179.";
        expect(hit(ix, t)).to.deep.equal([40, "title"]);
        const seq = ix.seq;
        expect(wvRefIndexDrop(ix, 40)).to.equal(true);
        expect(ix.seq).to.be.above(seq);
        expect(wvRefIndexDrop(ix, 40)).to.equal(false);
        expect(wvRefIndexGet(ix, 40)).to.equal(null);
        expect(wvRefMatch(ix, t)).to.equal(null);
    });

    // refs-ui-1 (review 2026-12-02): every item event re-read its item -- a highlight,
    // a note, Zotero's "last read" save -- and moved seq even when nothing changed, so
    // every open reader's rows (cached on seq) were matched again in one task.
    it("wvRefIndexUpdate: seq moves only when what the index holds of the item changes", () => {
        const ix = wvRefIndexNew();
        const it0: WvRefItem = { id: 41, lib: 1, title: "Drop impact on a deep liquid pool", first: "Thoranel", date: "2012", DOI: "10.1103/PhysRevLett.108.264506", pdf: true };
        expect(wvRefIndexUpdate(ix, 41, it0)).to.equal(true);
        const s0 = ix.seq;
        expect(wvRefIndexUpdate(ix, 41, { ...it0 })).to.equal(false, "the same fields: no change");
        expect(ix.seq).to.equal(s0, "seq kept");
        expect(wvRefIndexUpdate(ix, 41, { ...it0, DOI: "https://doi.org/10.1103/physrevlett.108.264506" })).to.equal(false, "the same DOI written otherwise");
        expect(ix.seq).to.equal(s0);
        expect(wvRefIndexUpdate(ix, 41, { ...it0, pdf: false })).to.equal(true, "its PDF went away");
        expect(ix.seq).to.be.above(s0);
        const s1 = ix.seq;
        expect(wvRefIndexUpdate(ix, 41, { ...it0, pdf: false, title: "Drop impact on a deep liquid pool: the bubble ring" })).to.equal(true, "a new title");
        expect(ix.seq).to.be.above(s1);
        expect(wvRefIndexGet(ix, 41)!.title).to.equal("Drop impact on a deep liquid pool: the bubble ring");
        const s2 = ix.seq;
        expect(wvRefIndexUpdate(ix, 99, null)).to.equal(false, "an item the index never had (an annotation): nothing");
        expect(ix.seq).to.equal(s2);
        expect(wvRefIndexUpdate(ix, 41, null)).to.equal(true, "gone from the database: dropped");
        expect(wvRefIndexGet(ix, 41)).to.equal(null);
    });

    // refs-read-7 (review 2026-12-02): a group left or deleted kept its items in the
    // index until a restart (Zotero sends no item event for them).
    it("wvRefIndexDropLib: a library's items leave the index, and nothing else", () => {
        const ix = wvRefIndexNew();
        wvRefIndexPut(ix, { id: 1, lib: 1, title: "Drop impact on a deep liquid pool", first: "Thoranel", date: "2012", DOI: "10.1103/PhysRevLett.108.264506" });
        wvRefIndexPut(ix, { id: 2, lib: 7, title: "Bubble entrapment beneath falling droplets", first: "Thoranel", date: "2019", DOI: "10.1017/jfm.2019.1" });
        wvRefIndexPut(ix, { id: 3, lib: 7, title: "Splashing of a drop on a thin film", first: "Josserand", date: "2016" });
        const s0 = ix.seq;
        expect(wvRefIndexDropLib(ix, 7).sort()).to.deep.equal([2, 3]);
        expect(wvRefIndexGet(ix, 2)).to.equal(null);
        expect(wvRefIndexGet(ix, 3)).to.equal(null);
        expect(wvRefIndexGet(ix, 1)!.lib).to.equal(1, "My Library's item kept");
        expect(ix.byDOI.has("10.1017/jfm.2019.1")).to.equal(false, "its keys gone too");
        expect(ix.seq).to.be.above(s0, "seq moved: the rows are matched again");
        expect(wvRefIndexDropLib(ix, 7)).to.deep.equal([], "again: nothing");
    });

    it("an item without a numeric id is ignored", () => {
        const ix = wvRefIndexNew();
        wvRefIndexPut(ix, { id: "7" as unknown as number, lib: 1, title: "Some long enough title here" });
        expect(ix.items.size).to.equal(0);
    });

    it("the order items enter changes which copy comes first, never which copies match", () => {
        const items: ItemIn[] = [
            { id: 10, lib: 1, title: "Dimple drainage before the coalescence of a droplet", DOI: "10.1073/pnas.1", first: "Chubynsky", date: "2020" },
            { id: 11, lib: 5, title: "Dimple drainage before the coalescence of a droplet", first: "Chubynsky", date: "2020" },
            { id: 12, lib: 6, title: "Dimple drainage before the coalescence of a droplet", first: "Other", date: "1999" },
        ];
        const t = "Chubynsky, M. V. et al. 2020 Dimple drainage before the coalescence of a droplet. PNAS 117, 18041.";
        const sorted = (ix: WvRefIndex) => { const m = wvRefMatch(ix, t); return m ? m.ids.slice().sort((a, b) => a - b) : null; };
        expect(sorted(indexOf(items))).to.deep.equal([10, 11]);
        expect(sorted(indexOf(items.slice().reverse()))).to.deep.equal([10, 11]);
    });
});

describe("lib/ref-match -- wvRefMatch(): documented regressions", () => {
    interface Row { name: string; items: ItemIn[]; text: string; want: [number, WvRefHow] | null }
    const LANDAU: ItemIn = { id: 1, title: "Fluid mechanics", first: "Landau", date: "1987" };
    const TAGAWA: ItemIn[] = [
        { id: 1, title: "Highly Focused Supersonic Microjets", first: "Tagawa", date: "2012", volume: "2", pages: "031002" },
        { id: 2, title: "Experimental investigation", first: "Bhakhar", date: "2006" },
        { id: 3, title: "Droplet Impact on a Solid Surface", first: "Moreira", date: "2011" },
    ];
    const FRIESEM: ItemIn = { id: 1, title: "Lime plaster cover of the dead 12,000 years ago – new evidence for the origins of lime plaster technology", DOI: "10.1017/ehs.2019.9", first: "Friesem", date: "2019" };
    const BARTOLO: ItemIn[] = [
        { id: 20, title: "Singular jets and bubbles in drop impact", first: "Bartolo", date: "2006", volume: "96", pages: "124501" },
        { id: 21, title: "A paper by someone else", first: "Zhang", date: "2006", volume: "96", pages: "124502" },
    ];
    const ALRFOU: ItemIn = { id: 30, title: "Character-level language modeling with deeper self-attention", first: "Al-Rfou", date: "2018" };
    const ALRFOU_T = "Rami Al-Rfou, Dokook Choe, Noah Constant, Mandy Guo, and Llion Jones. 2018. Character-level lan- guage modling with deeper self-attention. arXiv preprint arXiv:1808.04444.";
    const TAYLOR: ItemIn[] = [
        { id: 1, title: "Statistical theory of turbulence", first: "Taylor", date: "1935" },
        { id: 2, title: "Statistical theory of turbulence-II", first: "Taylor", date: "1935" },
        { id: 3, title: "Transient cavities near boundaries. Part 1. Rigid boundary", first: "Blake", date: "1986" },
    ];
    const LI2: ItemIn = { id: 1, title: "Handbook of Mathematical Functions with Formulas, Graphs, and Mathematical Tables", first: "Li", date: "2001" };
    const rows: Row[] = [
        // fix 1: a Physical Review page with "(R)".
        { name: "PR page 051901(R)", items: [{ id: 1, title: "Size of the top jet drop produced by bubble bursting", first: "Ghabache", date: "2016", volume: "1", pages: "051901(R)" }],
            text: "[30] E. Ghabache and T. Seón, Phys. Rev. Fluids 1, 051901(R) (2016).", want: [1, "volpage"] },
        // fix 2: "landau" inside "Queensland".
        { name: "short title, surname inside another word", items: [LANDAU], text: "[9] J.-L. Liow, Fluid Mechanics. The University of Queensland, Australia, 2007, p. 1.", want: null },
        { name: "short title by its own first author", items: [LANDAU], text: "[3] L. D. Landau and E. M. Lifshitz, Fluid Mechanics (Pergamon, 1987).", want: [1, "title"] },
        // fix 3: a library title inside a longer one.
        { name: "title inside a longer title, another first author", items: TAGAWA, want: null,
            text: "[7] I. R. Peters, Y. Tagawa, N. Oudalov, C. Sun, A. Prosperetti, D. Lohse, and D. van der Meer, Highly focused supersonic microjets: Numerical simulations, J. Fluid Mech. 719, 587 (2013)." },
        { name: "the title itself, its own first author", items: TAGAWA, want: [1, "title"],
            text: "[6] Y. Tagawa, N. Oudalov, C. W. Visser, I. R. Peters, D. van der Meer, C. Sun, A. Prosperetti, and D. Lohse, Highly Focused Supersonic Microjets, Phys. Rev. X 2, 031002 (2012)." },
        { name: "a short generic title at the head of a longer one", items: TAGAWA, want: null,
            text: "20 Y. Pan, K. Shi, X. Duan, and G. F. Naterer, “Experimental investigation of water droplet impact and freezing on micropatterned stainless steel surfaces,” Int. J. Heat Mass Transfer 129, 1 (2019)." },
        { name: "a subtitle the item lacks, its own first author", items: TAGAWA, want: [3, "title"],
            text: "N. Moreira, A. Moita and M. Panão, Droplet impact on a solid surface: a review, Prog. Energy Combust. Sci. 36 (2011) 554." },
        // fix 4: a DOI under another work's authors.
        { name: "a DOI under another work's authors and year", items: [FRIESEM], want: null,
            text: "FINLAYSON, B. & S.J. MITHEN. 2007. The early prehistory of Wadi Faynan, southern Jordan. London: CBRL. https://doi.org/10.1017/ehs.2019.9" },
        { name: "a DOI with its first author", items: [FRIESEM], text: "[4] Friesem D, et al. Evol. Hum. Sci. doi:10.1017/ehs.2019.9", want: [1, "doi"] },
        { name: "a DOI with its year one off", items: [FRIESEM], text: "[4] Evol. Hum. Sci. 1, e9 (2020). doi:10.1017/ehs.2019.9", want: [1, "doi"] },
        { name: "an item with neither author nor year: its DOI alone", items: [{ id: 2, title: "Anonymous report on drops", DOI: "10.5555/anon.1" }], text: "See 10.5555/anon.1", want: [2, "doi"] },
        // Volume + page: the entry's FIRST author.
        { name: "volume and page, first author", items: BARTOLO, text: "[7] D. Bartolo, C. Josserand, and D. Bonn, Phys. Rev. Lett. 96, 124501 (2006).", want: [20, "volpage"] },
        { name: "volume and page, another first author", items: BARTOLO, text: "[8] K. Miller, Phys. Rev. Lett. 96, 124501 (2006).", want: null },
        { name: "volume and page, a co-author's surname", items: [{ id: 1, title: "Polymeric flaky nanostructures", first: "Wang", date: "2016", volume: "3", pages: "1-12" }], want: null,
            text: "25. Weiss K, Khoshgoftaar T M, Wang D D. A survey of transfer learning[J]. Journal of Big data, 2016, 3(1): 1-40." },
        { name: "an OCR'd surname in two pieces", items: [{ id: 3, title: "Bubble entrainment by the impact of drops on liquid surfaces", first: "Oğuz", date: "1990", volume: "219", pages: "143-179" }],
            text: "Ogũ z, H. N., and A. Prosperetti, 1990, J. Fluid Mech. 219, 143.", want: [3, "volpage"] },
        { name: "RSC style YEAR, VOL, PAGE", items: [{ id: 1, title: "A paper on heat transfer to drops", first: "Wares", date: "1966", volume: "9", pages: "1153-1162" }],
            text: "15 C. Wares, Int. J. Heat Mass Transfer, 1966, 9, 1153.", want: [1, "volpage"] },
        // Approximate title: hyphenated line break plus a dropped letter.
        { name: "approximate: a hyphenated, OCR-damaged title", items: [ALRFOU], text: ALRFOU_T, want: [30, "approx"] },
        { name: "approximate: another year", items: [ALRFOU], text: ALRFOU_T.replace("2018.", "2019."), want: null },
        { name: "approximate: another first author", items: [ALRFOU], text: ALRFOU_T.replace("Rami Al-Rfou", "Rami Other"), want: null },
        { name: "approximate: too many differences", items: [ALRFOU], text: ALRFOU_T.replace("modling with deeper", "modelling and shallower"), want: null },
        // A numbered part of a series is never another part (1.2.1-refs.8).
        { name: "series: part 2 is not part 1", items: TAYLOR, want: null,
            text: "Blake, J. R., Taib, B. B. & Doherty, G. 1987 Transient cavities near boundaries. Part 2. Free surface. J. Fluid Mech. 181, 197-212." },
        { name: "series: OCR'd part lII is not part II", items: TAYLOR, want: null,
            text: "17. Taylor, G. I.: Statistical Theory of Turbulence lII- 1)islribulion of I)issil)alion of F, ner_y in a Pipe Over Its ('ross-Seclion. I)roc. Roy. Soc. (London), ser. A, vol. 151, no. 874, Sept. 1935, pp. 455-464." },
        { name: "series: part II itself", items: TAYLOR, text: "16. Taylor, G. I.: Statistical Theory of Turbulence II. Proc. Roy. Soc. (London), ser. A, vol. 151, 1935, pp. 444-454.", want: [2, "title"] },
        { name: "series: part I written without a numeral", items: TAYLOR, text: "15. Taylor, G. I.: Statistical Theory of Turbulence. Proc. Roy. Soc. (London), ser. A, vol. 151, 1935, pp. 421-444.", want: [1, "title"] },
        // arXiv identifiers (refkeys).
        { name: "an arXiv identifier names its preprint", items: [{ id: 3, title: "Bouncing or Merging in Drop-Bath Impacts", DOI: "10.48550/arXiv.2611.07942", first: "Lewin-Jones", date: "2026" }],
            text: "[12] P. Lewin-Jones et al., arXiv:2611.07942v1 (2026).", want: [3, "arxiv"] },
        // R37: an arXiv link's digits are no year -- "1811" refused the title of the 2018 item.
        { name: "an arXiv link's digits are no year: the title found", items: [{ id: 4, title: "A second countable locally compact transitive groupoid without open range map", first: "Buneci", date: "2018" }],
            text: "[4] M. R. Buneci, A second countable locally compact transitive groupoid without open range map https://arxiv.org/abs/1811.02692 .", want: [4, "title"] },
        // R37: an item with no creator, its title then ":" and the series that issued it (r4/41, r5/155).
        { name: "no creator: a colon into a USGS series is no subtitle", items: [{ id: 5, title: "The motions of underground waters", date: "1902" }], want: [5, "title"],
            text: "49 The following are of especial interest in this connection : Slichter, C. S., The motions of underground waters: U. S. Geol. Survey Water-Supply Paper 67, 1902" },
        { name: "no creator: a colon into a bulletin, OCR's TT. S.", items: [{ id: 6, title: "Nickel-copper deposits on the west coast of Chichagof Island, Alaska", date: "1942" }], want: [6, "title"],
            text: "Pecora, W. T., 1942, Nickel-copper deposits on the west coast of Chichagof Island, Alaska: TT. S. Geol. Survey Bull. 936-1, p. 221-243." },
        { name: "no creator: a colon into a real subtitle is still refused", items: [{ id: 5, title: "The motions of underground waters", date: "1902" }], want: null,
            text: "Slichter, C. S., The motions of underground waters: a theory of their flow through sands, 1902." },
        { name: "a creator: a colon into a series under another first author is still refused", items: [{ id: 5, title: "The motions of underground waters", first: "King", date: "1902" }], want: null,
            text: "Slichter, C. S., The motions of underground waters: U. S. Geol. Survey Water-Supply Paper 67, 1902" },
        // An old scan's year as OCR spelt it (1.2.1-citd.1).
        { name: "YEAR VOL PAGE with OCR's I879", items: [{ id: 1, title: "On the capillary phenomena of jets", first: "Rayleigh", date: "1879", volume: "29", pages: "71-97" }],
            text: "[6] Lord RAYLEIGH,Proc.R. Sot. I879 29 71.", want: [1, "volpage"] },
        // refs-read-12 (code review 2026-12-02): a first author of two letters was never asked, so
        // another author's work of the same long title named Li's with the sure mark. Asked now, as a
        // whole word only.
        { name: "a two-letter first author not in the entry: refused", items: [LI2], want: null,
            text: "ABRAMOWITZ, M. & STEGUN, I. A. 1972 Handbook of Mathematical Functions with Formulas, Graphs, and Mathematical Tables. Dover." },
        { name: "a two-letter first author in the entry: taken", items: [LI2], want: [1, "title"],
            text: "[4] X. Li and Y. Wang, Handbook of mathematical functions with formulas, graphs, and mathematical tables (Springer, 2001)." },
        { name: "a two-letter first author in capitals: taken", items: [LI2], want: [1, "title"],
            text: "LI, X. & WANG, Y. 2001 Handbook of mathematical functions with formulas, graphs, and mathematical tables. Springer." },
        { name: "a two-letter first author only inside a word: refused", items: [LI2], want: null,
            text: "[4] X. Lin and Y. Wang, Handbook of mathematical functions with formulas, graphs, and mathematical tables (Springer, 2001)." },
        { name: "a two-letter first author as two initials: refused", items: [LI2], want: null,
            text: "[4] L. I. Smith and Y. Wang, Handbook of mathematical functions with formulas, graphs, and mathematical tables (Springer, 2001)." },
        // The 2,400-paper corpus's one entry the first version lost (an old JFM scan's small capitals).
        { name: "a two-letter first author as spaced small capitals: taken", want: [7373, "title"],
            items: [{ id: 7373, title: "Scaling law in liquid drop coalescence driven by surface tension", first: "Wu", date: "2004" }],
            text: "W u , M. M., CUBAUD, T. & H o , C. M. 2004 Scaling law in liquid drop coalescence driven by surface tension. Phys. Fluids 16 (7), L51-L54." },
        // Empty / too short input.
        { name: "empty text", items: TAGAWA, text: "", want: null },
        { name: "text shorter than any title", items: TAGAWA, text: "[1] Ibid.", want: null },
    ];
    for (const r of rows) it(r.name, () => expect(hit(indexOf(r.items), r.text)).to.deep.equal(r.want));

    it("never the citing paper itself: its DOI, its title, a copy in another library", () => {
        const ix = indexOf([
            { id: 1, title: "Bouncing drops on a vibrating bath of silicone oil", DOI: "10.1234/self.1", first: "Smith", date: "2020" },
            { id: 2, lib: 7, title: "Bouncing drops on a vibrating bath of silicone oil", DOI: "10.1234/self.1", first: "Smith", date: "2020" },
            { id: 3, title: "Splashing on dry surfaces at low pressure", DOI: "10.1234/other.3", first: "Jones", date: "2011" },
        ]);
        const self = wvRefSelfOf(ix, [1]);
        expect(self.dois).to.deep.equal(["10.1234/self.1"]);
        expect(wvRefMatch(ix, "See Supplemental Material at http://link.example.org/supplemental/10.1234/self.1 for movies.", self)).to.equal(null);
        expect(wvRefMatch(ix, "[3] A. Smith, Bouncing drops on a vibrating bath of silicone oil, J. Test 1, 2 (2020).", self)).to.equal(null);
        const other = wvRefMatch(ix, "[4] Jones, B. 2011 Splashing on dry surfaces at low pressure. J. Test 3, 4.", self);
        expect(other && other.ids).to.deep.equal([3]);
        const noGuard = wvRefMatch(ix, "See A. Smith (2020), 10.1234/self.1");
        expect(noGuard && noGuard.ids.slice().sort((a, b) => a - b)).to.deep.equal([1, 2]);
    });

    // refs-read-1 (code review 2026-12-02): step 2 took the item when the entry's text
    // only STARTED with its DOI -- a cited 10.1093/mnras/stw1234 named the library's
    // stw123 of the same year, with the sure mark. The reviewer's seven made-up pairs.
    describe("a DOI that only starts like the item's names another work (refs-read-1)", () => {
        const LIB: ItemIn[] = [
            { id: 1, title: "Stellar winds in binaries", DOI: "10.1093/mnras/stw123", first: "Miller", date: "2016", itemType: "journalArticle" },
            { id: 2, title: "Fully convolutional networks for parts", DOI: "10.1007/978-3-319-24574-4_2", first: "Adams", date: "2015", itemType: "conferencePaper" },
            { id: 3, title: "A letter on galaxies far away", DOI: "10.1088/0004-637X/700/1/10", first: "Brown", date: "2009", itemType: "journalArticle" },
            { id: 4, title: "Electron bands", DOI: "10.1103/PhysRevB.54.1116", first: "Doe", date: "1996", itemType: "journalArticle" },
            { id: 5, title: "My software", DOI: "10.5281/zenodo.123456", first: "Roe", date: "2017", itemType: "software" },
            { id: 6, title: "The big handbook of fluids", DOI: "10.1007/978-3-642-12345-6", first: "Editorson", date: "2012", itemType: "book" },
        ];
        const longer: Array<[string, string]> = [
            ["MNRAS", "Smith J., Jones K., 2016, MNRAS, 460, 1234, doi:10.1093/mnras/stw1234"],
            ["LNCS chapter _28 against _2", "Ronneberger, O., Fischer, P., Brox, T.: U-Net: convolutional networks for biomedical image segmentation. In: MICCAI 2015, LNCS, vol. 9351, pp. 234-241. Springer (2015). https://doi.org/10.1007/978-3-319-24574-4_28"],
            ["ApJ .../1/1097 against .../1/10", "Abdo, A. A., et al. 2009, ApJ, 700, 1097, https://doi.org/10.1088/0004-637X/700/1/1097"],
            ["ApJ .../1/1059 against .../1/10", "Abdo, A. A., et al. 2009, ApJ, 700, 1059, https://doi.org/10.1088/0004-637X/700/1/1059"],
            ["Phys. Rev. B 54.11169 against 54.1116", "G. Kresse and J. Furthmuller, Phys. Rev. B 54, 11169 (1996), https://doi.org/10.1103/PhysRevB.54.11169"],
            ["Zenodo 1234567 against 123456", "Poe, A. Another program, 2017. https://doi.org/10.5281/zenodo.1234567"],
            ["a chapter against its book", "Zed, Q.: On drops. In: Editorson (ed.), Handbook, pp. 1-20. Springer (2012). https://doi.org/10.1007/978-3-642-12345-6_12"],
            // The same, the cited DOI cut by a line break: the item's DOI ends inside it.
            ["MNRAS, the DOI cut by a line break", "Smith J., Jones K., 2016, MNRAS, 460, 1234, doi:10.1093/mnras/ stw1234"],
        ];
        for (const [name, text] of longer) it("refused: " + name, () => expect(hit(indexOf(LIB), text)).to.equal(null));

        // The item's own DOI, then punctuation or the end: still the item. A DOI cut by
        // a line break ("10.1093/mnras/ stw123") is not read whole (step 1) and is
        // found in the compact text (step 2); the whole one is step 1's.
        const own: Array<[string, string]> = [
            ["whole, at the line end", "Miller, A. 2016, MNRAS, 455, 1, doi:10.1093/mnras/stw123"],
            ["whole, then \")\"", "Miller, A. 2016, MNRAS, 455, 1 (doi:10.1093/mnras/stw123)."],
            ["cut, at the line end", "Miller, A. 2016, MNRAS, 455, 1, doi:10.1093/mnras/ stw123"],
            ["cut, then a newline", "Miller, A. 2016, MNRAS, 455, 1, doi:10.1093/mnras/ stw123\n"],
            ["cut, then \".\"", "Miller, A. 2016, MNRAS, 455, 1, doi:10.1093/mnras/ stw123."],
            ["cut, then \")\"", "Miller, A. 2016, MNRAS, 455, 1 (doi:10.1093/mnras/ stw123)."],
            ["cut, then \",\" and more", "Miller, A. 2016, doi:10.1093/mnras/ stw123, MNRAS, 455, 1."],
            ["cut, then \". \" and another sentence", "Miller, A. 2016, doi:10.1093/mnras/ stw123. Erratum: MNRAS, 460, 2."],
            ["cut, then a space and more", "Miller, A. 2016, doi:10.1093/mnras/ stw123 MNRAS, 455, 1."],
            ["a chapter's DOI cut, then \".\"", "Adams, B.: Fully convolutional networks. Springer (2015). https://doi.org/10.1007/978-3-319- 24574-4_2."],
        ];
        for (const [name, text] of own) it("taken: " + name, () => expect(hit(indexOf(LIB), text)).to.deep.equal([1 + (text.indexOf("24574") >= 0 ? 1 : 0), "doi"]));

        it("controls: an AIP component (\"<DOI>.8\") is refused, as before", () => {
            expect(hit(indexOf(LIB), "Smith 2016 doi:10.1093/mnras/stw123.8")).to.equal(null);
            expect(hit(indexOf(LIB), "Smith 2016 doi:10.1093/mnras/ stw123.8")).to.equal(null);
        });
    });

    it("\"et al.\" and initials before the surname do not hide the first author", () => {
        const ix = indexOf([{ id: 9, title: "Splash wave and crown breakup after disc impact on a liquid surface", first: "Peters", date: "2013", volume: "724", pages: "553" }]);
        for (const t of ["Peters, I. R. et al. 2013 Splash wave and crown breakup after disc impact on a liquid surface. J. Fluid Mech. 724, 553.",
            "[66] I. R. Peters, D. van der Meer, and J. M. Gordillo, J. Fluid Mech. 724, 553 (2013).",
            "Peters IR, et al. (2013) J Fluid Mech 724:553."]) {
            const m = wvRefMatch(ix, t);
            expect(m && m.ids[0], t).to.equal(9);
        }
    });
});

// R37 (1.4.0-xloop): a ditto author -- the previous entry's authors repeated by a mark or a
// blank. The shapes are the 2026-11-25 benchmark's real entries (r5/61, 103, 111, 139).
describe("lib/ref-match -- wvRefDittoText(): a ditto author", () => {
    const rows: Array<[string, string, string, string]> = [
        ["Chicago's em dash", "Kermode, Frank. 1979. The Genesis of Secrecy. Cambridge, MA: Harvard UP.",
            "—. 1983. The Art of Telling: Essays on Fiction. Cambridge, MA: Harvard UP.", "Kermode. 1983. The Art of Telling: Essays on Fiction. Cambridge, MA: Harvard UP."],
        ["three em dashes and a comma", "Attridge, Derek. 2004. The Singularity of Literature.", "———, 2011, Context.", "Attridge, 2011, Context."],
        ["hyphens", "Attridge, Derek. 2004. The Singularity of Literature.", "-----. 2011. Context.", "Attridge. 2011. Context."],
        ["underscores, an author in capitals", "CITTALIA. Rapporto annuale ... Anno 2009/2010. Roma: Cittalia, 2010.",
            "________. Rapporto annuale ... Anno 2010/2011. Roma: Cittalia, 2011.", "CITTALIA. Rapporto annuale ... Anno 2010/2011. Roma: Cittalia, 2011."],
        ["amsalpha's blank after the label, a given name first", "[BNW12a] Jacek Brodzki, Graham A. Niblo, and Nick Wright, A cohomological characterisation, Geom. Topol. 16 (2012).",
            "[BNW12b] , Pairings, duality, amenability and bounded cohomology, J. Eur. Math. Soc. 14 (2012), 1513–1518.", "[BNW12b] Jacek Brodzki, Pairings, duality, amenability and bounded cohomology, J. Eur. Math. Soc. 14 (2012), 1513–1518."],
        ["a middle initial, then \"and\"", "[NR96] Walter D. Neumann and Lawrence Reeves, Regular cocycles, Int. J. Algebra Comput. 6 (1996).",
            "[NR97] , Central extensions of word hyperbolic groups, Ann. Math. 145 (1997).", "[NR97] Walter D. Neumann, Central extensions of word hyperbolic groups, Ann. Math. 145 (1997)."],
        ["a blank first author, co-authors after it", "Gilchrist, Simon and Charles Himmelberg, “Investment,” NBER Macroeconomics Annual, 1998.",
            ", Raphael Schoenle, Jae Sim, and Egon Zakrajek, “Inflation Dynamics during the Financial Crisis,” 2017.", "Gilchrist, Raphael Schoenle, Jae Sim, and Egon Zakrajek, “Inflation Dynamics during the Financial Crisis,” 2017."],
        // SIAM's "(year)," with no author (xloop 2026-12-13, outline-19: Deutsch, Barenco, Shor).
        ["SIAM: the year in brackets opens the entry", "D. Deutsch (1985), Quantum theory, the Church-Turing principle and the universal quantum computer, Proc. R. Soc. Lond. A 400, 97-117.",
            "(1989), Quantum computational networks, Proc. R. Soc. Lond. A 425, 73-90.", "D. Deutsch (1989), Quantum computational networks, Proc. R. Soc. Lond. A 425, 73-90."],
        ["SIAM after a numbered label", "[12] P. W. Shor (1994), Algorithms for quantum computation.", "[13] (1997), Polynomial-time algorithms for prime factorization.",
            "[13] P. W. Shor (1997), Polynomial-time algorithms for prime factorization."],
        // Not a ditto: the text stays as it is.
        ["a number in brackets then an author", "D. Deutsch (1985), Quantum theory.", "(2) A. Barenco (1995), A universal two-bit gate.", "(2) A. Barenco (1995), A universal two-bit gate."],
        ["a year in brackets not followed by a comma", "D. Deutsch (1985), Quantum theory.", "(1989) and later work.", "(1989) and later work."],
        ["an entry with its own author", "Kermode, Frank. 1979.", "Lanser, Susan. 1992. Fictions of Authority.", "Lanser, Susan. 1992. Fictions of Authority."],
        ["one hyphen is a bullet, not a mark", "Kermode, Frank. 1979.", "- Lanser, Susan. 1992.", "- Lanser, Susan. 1992."],
        ["a numbered entry with its author", "[3] Kermode, Frank. 1979.", "[4] Lanser, Susan. 1992.", "[4] Lanser, Susan. 1992."],
        ["no previous entry", "", "—. 1983. The Art of Telling.", "—. 1983. The Art of Telling."],
        ["a previous entry with no name to take", "1983, Anonymous report.","—. 1984. Another report.", "—. 1984. Another report."],
    ];
    for (const [name, prev, text, want] of rows) it(name, () => expect(wvRefDittoText(prev, text)).to.equal(want));

    it("wvRefDittoTexts: a run of dittos goes back to the last name written", () => {
        const list = ["Ng, Celeste. 2014a. Everything I Never Told You.", "—. 2014b. A Conversation.", "—. 2017a. Little Fires Everywhere.", "Lanser, Susan. 1992. Fictions."];
        expect(wvRefDittoTexts(list)).to.deep.equal(["Ng, Celeste. 2014a. Everything I Never Told You.", "Ng. 2014b. A Conversation.", "Ng. 2017a. Little Fires Everywhere.", "Lanser, Susan. 1992. Fictions."]);
    });

    it("the matcher finds the work through the text to match, and not through the mark", () => {
        const ix = indexOf([{ id: 11, title: "The Art of Telling: Essays on Fiction", first: "Kermode", date: "1983" }]);
        const prev = "Kermode, Frank. 1979. The Genesis of Secrecy: On the Interpretation of Narrative. Cambridge, MA: Harvard UP.";
        const text = "—. 1983. The Art of Telling: Essays on Fiction. Cambridge, MA: Harvard UP.";
        expect(hit(ix, wvRefDittoText(prev, text))).to.deep.equal([11, "title"]);
        // Another author before the mark: not Kermode's.
        expect(hit(ix, wvRefDittoText("Lanser, Susan. 1992. Fictions of Authority.", text))).to.equal(null);
    });

    // With the author back, the approximate step met an annual series (r5/139): a year the
    // title writes must be one the entry writes; other numbers may be written another way.
    it("an approximate title never differs by a year it writes; other numbers may", () => {
        const ix = indexOf([
            { id: 12, title: "Rapporto annuale del sistema di protezione per richiedenti asilo e rifugiati. Atlante Sprar Anno 2011/2012", first: "Cittalia", date: "2012" },
            { id: 13, title: "Dynamics of Polymeric Liquids, Volume 1: Fluid Mechanics", first: "Bird", date: "1987" },
        ]);
        const prev = "CITTALIA. Rapporto annuale del sistema di protezione per richiedenti asilo e rifugiati. Anno 2009/2010. Roma: Cittalia, 2010.";
        const next = "________. Rapporto annuale del sistema di protezione per richiedenti asilo e rifugiati. Atlante Sprar Anno 2012/2013. Roma: Cittalia, 2013.";
        expect(hit(ix, wvRefDittoText(prev, next))).to.equal(null);
        expect(hit(ix, wvRefDittoText(prev, next.replace("2012/2013", "2011/2012").replace("2013.", "2012.")))![0]).to.equal(12);
        expect(hit(ix, "Bird, R. B., R. C. Armstrong, and O. Hassager, 1987, Dynamics of Polymeric Liquids, Volume I: Fluid Mechanics; Volume II: Kinetic Theory (Wiley, New York).")).to.deep.equal([13, "approx"]);
    });
});

// xloop 2026-12-13: a collaboration as the entry's author, the record naming its first member
// (the new set's outline-21 / refs-numbered-09, refs-numbered-03, outline-22).
describe("lib/ref-match -- a collaboration as the author", () => {
    const ix = indexOf([
        { id: 21, title: "Search for the Standard Model Higgs boson in the two photon decay channel with the ATLAS detector at the LHC", first: "Aad", date: "2011" },
        { id: 22, title: "Evidence for a Particle Produced in Association with Weak Bosons and Decaying to a Bottom-Antibottom Quark Pair in Higgs Boson Searches at the Tevatron", first: "Aaltonen", date: "2012" },
        { id: 23, title: "Measurement of the Baryon Acoustic Oscillation scale in the distribution of galaxies to redshift 1", first: "Abbott", date: "2019" },
    ]);
    it("\"ATLAS Collaboration,\" before the title, the year the item's", () => {
        expect(hit(ix, "[98] ATLAS Collaboration, Search for the Standard Model Higgs boson in the two photon decay channel with the ATLAS detector at the LHC, Phys. Lett. B 705 (2011) 452.")).to.deep.equal([21, "title"]);
    });
    it("\"CDF and D0 Collaborations,\" and a quoted title", () => {
        expect(hit(ix, "[18] CDF and D0 Collaborations, “Evidence for a Particle Produced in Association with Weak Bosons and Decaying to a Bottom-Antibottom Quark Pair in Higgs Boson Searches at the Tevatron”, Phys. Rev. Lett. 109 (2012) 071804.")![0]).to.equal(22);
    });
    it("\"DES Collaboration,\" in an author-year list", () => {
        expect(hit(ix, "DES Collaboration, Dark Energy Survey Year 1 Results: Measurement of the Baryon Acoustic Oscillation scale in the distribution of galaxies to redshift 1. 2019, MNRAS, 483, 4866")![0]).to.equal(23);
    });
    it("not when the years are apart, nor without the word, nor for a short title", () => {
        expect(hit(ix, "[98] ATLAS Collaboration, Search for the Standard Model Higgs boson in the two photon decay channel with the ATLAS detector at the LHC, CERN report (2008).")).to.equal(null);
        expect(hit(ix, "[98] Smith J., Search for the Standard Model Higgs boson in the two photon decay channel with the ATLAS detector at the LHC, Phys. Lett. B 705 (2011) 452.")).to.equal(null);
        const sh = indexOf([{ id: 24, title: "Jet energy scale", first: "Aad", date: "2011" }]);
        expect(hit(sh, "ATLAS Collaboration, Jet energy scale, 2011.")).to.equal(null);
    });
});

// xloop 2026-12-13: a title with Zotero's rich text (Crossref translator's removeUnsupportedMarkup
// keeps <i>, <b>, <sub>, <sup>, <span>, <sc>) or a record's MathML is matched by its text.
describe("lib/ref-match -- a title with markup", () => {
    const ix = indexOf([
        { id: 31, title: "Determining<i>H</i><sub>0</sub>with Bayesian hyper-parameters", first: "Cardona", date: "2017" },
        { id: 32, title: "Bulk-Edge Coupling in the Non-Abelian<mml:math xmlns:mml=\"http://www.w3.org/1998/Math/MathML\"><mml:mi>ν</mml:mi><mml:mo>=</mml:mo><mml:mn>5</mml:mn><mml:mo>/</mml:mo><mml:mn>2</mml:mn></mml:math>Quantum Hall Interferometer", first: "Rosenow", date: "2008" },
        { id: 33, title: "Flows with Re < 1 and Re > 10 in <span class=\"nocase\">pipes</span> of square section", first: "Smith", date: "2001" },
    ]);
    // Review of 1.4.0, 2026-12-18: any <word> was taken for a tag, and the title lost it.
    it("a word in angle brackets is the title's own, not a tag", () => {
        const own = indexOf([{ id: 41, title: "Dependence of <pT> on charged multiplicity", first: "Abelev", date: "2013" },
            { id: 42, title: "Growth of <i>E. coli</i> in <em>micro</em>gravity<br/> flasks", first: "Kacena", date: "1999" }]);
        expect(hit(own, "Abelev, B. et al. Dependence of <pT> on charged multiplicity. 2013")).to.deep.equal([41, "title"]);
        // Tags closed by their twin or in themselves go: the same match as the title without them.
        const plain = indexOf([{ id: 42, title: "Growth of E. coli in microgravity flasks", first: "Kacena", date: "1999" }]);
        const cite = "Kacena, M. Growth of E. coli in microgravity flasks. 1999";
        expect(hit(own, cite)).to.deep.equal(hit(plain, cite));
        expect(hit(own, cite)[0]).to.equal(42);
    });
    it("<i> and <sub> in the title", () => {
        expect(hit(ix, "Cardona, W., Kunz, M., & Pettorino, V., Determining H0 with Bayesian hyperparameters. 2017, JCAP, 3, 056")).to.deep.equal([31, "title"]);
    });
    it("MathML in the title", () => {
        expect(hit(ix, "Rosenow, B., B. Halperin, S. Simon, and A. Stern, 2008, Bulk-edge coupling in the non-Abelian ν = 5/2 quantum Hall interferometer, Phys. Rev. Lett. 100, 226803.")![0]).to.equal(32);
    });
    it("a \"<\" that opens no tag stays text", () => {
        expect(hit(ix, "Smith, J. 2001 Flows with Re < 1 and Re > 10 in pipes of square section. J. Fluid Mech.")).to.deep.equal([33, "title"]);
    });
});

// xloop 2026-12-13: volume and page printed another way than the record's (the new set's outline-12).
describe("lib/ref-match -- volume and page forms", () => {
    const ix = indexOf([
        { id: 41, title: "Scheme for reducing decoherence in quantum computer memory", first: "Shor", date: "1995", volume: "52", pages: "R2493-R2496" },
        { id: 42, title: "Communication by EPR devices", first: "Dieks", date: "1982", volume: "92", pages: "271-272" },
    ]);
    it("a Rapid Communication's \"R2493\" printed as 2493", () => {
        expect(hit(ix, "Shor, P., 1995, Phys. Rev. A 52, 2493.")).to.deep.equal([41, "volpage"]);
    });
    it("a volume printed with its section's capital, \"92A\"", () => {
        expect(hit(ix, "Dieks, D., 1982, Phys. Lett. 92A, 271.")).to.deep.equal([42, "volpage"]);
    });
    it("not another author's page of that volume", () => {
        expect(hit(ix, "Smith, J., 1995, Phys. Rev. A 52, 2493.")).to.equal(null);
    });
});

// xloop round 11: a font that splits a surname after its capital (Castro Neto et al. 2009 RMP arXiv).
describe("lib/ref-match -- a first author split after its capital (xloop)", () => {
    const ix = indexOf([
        { id: 51, title: "Weak-localization magnetoresistance and valley symmetry in graphene", first: "McCann", date: "2006", volume: "97", pages: "146805" },
        { id: 52, title: "Hall conductivity of graphene", first: "Yan", date: "2007", volume: "98", pages: "166802" },
        { id: 53, title: "Localized magnetic moments in graphene", first: "Uchoa", date: "2008", volume: "77", pages: "035420" },
        { id: 54, title: "Dynamical polarization of graphene at finite doping", first: "Wunsch", date: "2006", volume: "8", pages: "318" },
    ]);
    it("reads the name from its capital: \"Y an\", \"M Cann\" (its \"c\" lost too), \"U hoa\", \"W uns h\"", () => {
        expect(hit(ix, "Y an, J., Y. Zhang, P . Kim, and A. Pin zuk, 2007, Phys. Rev. Lett. 98 , 166802.")).to.deep.equal([52, "volpage"]);
        expect(hit(ix, "M Cann, E., K. Ke hedzhi, V. I. F al'ko, and B. L. Altshuler, 2006, Phys. Rev. Lett. 97 , 146805.")).to.deep.equal([51, "volpage"]);
        expect(hit(ix, "U hoa, B., C.-Y. Lin, and A. H. Castro Neto, 2008, Phys. Rev. B 77 , 035420.")).to.deep.equal([53, "volpage"]);
        expect(hit(ix, "W uns h, B., T. Staub er, F. Sols, and F. Guinea, 2006, New J. Phys. 8 , 318.")).to.deep.equal([54, "volpage"]);
    });
    it("never another author's page, nor initials or a comma after the capital", () => {
        expect(hit(ix, "Y ang, J., 2007, Phys. Rev. Lett. 98 , 166802.")).to.equal(null);
        expect(hit(ix, "Y. an Smith, 2007, Phys. Rev. Lett. 98 , 166802.")).to.equal(null);
        expect(hit(ix, "M, C. annon, 2006, Phys. Rev. Lett. 97 , 146805.")).to.equal(null);
    });
});

describe("lib/ref-match -- a first author with letters lost at its spaces (xloop)", () => {
    const ix = indexOf([
        { id: 61, title: "Superfluid transition temperature of a trapped Fermi gas", first: "Gifford", date: "2004", volume: "70", pages: "033602" },
        { id: 62, title: "Strongly correlated fermions in optical lattices", first: "Iucci", date: "2006", volume: "73", pages: "041608" },
        { id: 63, title: "Quasipure Bose-Einstein condensate immersed in a Fermi sea", first: "Schreck", date: "2001", volume: "87", pages: "080403" },
        { id: 64, title: "Anderson localization of expanding Bose-Einstein condensates", first: "Sanchez-Palencia", date: "2007", volume: "98", pages: "210401" },
    ]);
    it("reads the pieces as the name with one or two letters lost between them (round 14)", () => {
        expect(hit(ix, "Gi ord, S. A., and G. Baym, 2004, Phys. Rev. A 70 , 033602.")).to.deep.equal([61, "volpage"]);
        expect(hit(ix, "Iu i, A., M. A. Cazalilla, A. F. Ho, and T. Giamar hi, 2006, Phys. Rev. A 73 , 041608.")).to.deep.equal([62, "volpage"]);
        expect(hit(ix, "S hre k, F., L. Khaykovi h, K. L. Corwin, and C. Salomon, 2001, Phys. Rev. Lett. 87 , 080403.")).to.deep.equal([63, "volpage"]);
        expect(hit(ix, "San hez-Palen ia, L., D. Clement, P. Lugan, and A. Aspe t, 2007, Phys. Rev. Lett. 98 (21), 210401.")).to.deep.equal([64, "volpage"]);
    });
    it("never a name with more lost, another name, or another year", () => {
        expect(hit(ix, "Gi rd, S. A., 2004, Phys. Rev. A 70 , 033602.")).to.equal(null);
        expect(hit(ix, "Iu o, A., 2006, Phys. Rev. A 73 , 041608.")).to.equal(null);
        expect(hit(ix, "Gi ord, S. A., and G. Baym, 2003, Phys. Rev. A 70 , 033602.")).to.equal(null);
    });
});

describe("lib/ref-match -- a record's volume and name forms (xloop)", () => {
    const ix = indexOf([
        { id: 71, title: "Limits on the production of the standard model Higgs boson in pp collisions", first: "The ATLAS Collaboration", date: "2011", volume: "71", pages: "1728" },
        { id: 72, title: "Braid statistics in local quantum theory", first: "Fröhlich", date: "1990", volume: "02", pages: "251-353" },
        { id: 73, title: "Quantum symmetries in discrete gauge theories", first: "Alexander Bais", date: "1992", volume: "280", pages: "63-70" },
    ]);
    it("reads a collaboration without its article, a volume without its zero, an issue named, a whole name's last word (round 15)", () => {
        expect(hit(ix, "[112] ATLAS Collaboration, Limits on the Higgs boson at 7 TeV, Eur. Phys. J. C 71 (2011) 1728.")).to.deep.equal([71, "volpage"]);
        expect(hit(ix, "[7] J. Fröhlich, F. Gabbiani, “Braid statistics in local field theory”, Rev. Math. Phys. 2 no. 3, 251–353 (1990).")).to.deep.equal([72, "volpage"]);
        expect(hit(ix, "[86] F. A. Bais, P. van Driel, “Quantum symmetries with gauge symmetries”, Phys. Lett. B 280, 63–70 (1992).")).to.deep.equal([73, "volpage"]);
    });
    it("never another author, another volume, or another year", () => {
        expect(hit(ix, "[112] CMS Collaboration, Limits on the Higgs boson at 7 TeV, Eur. Phys. J. C 71 (2011) 1728.")).to.equal(null);
        expect(hit(ix, "[7] J. Fröhlich, “Braid statistics in local field theory”, Rev. Math. Phys. 20 no. 3, 251–353 (1990).")).to.equal(null);
        expect(hit(ix, "[86] F. Alexander, “Quantum symmetries with gauge symmetries”, Phys. Lett. B 280, 63–70 (1992).")).to.equal(null);
        expect(hit(ix, "[86] F. A. Bais, “Quantum symmetries with gauge symmetries”, Phys. Lett. B 280, 63–70 (1985).")).to.equal(null);
    });
    it("an initial before the surname gives no last-word form (round 15, a one-word title of another year)", () => {
        const ix2 = indexOf([{ id: 74, title: "Speleothems", first: "J Fairchild", date: "2007" }]);
        expect(hit(ix2, "Fairchild, I.J., Baker, A., Fuller, L. et al. (2006c) Speleophysiology: a key to understanding high-resolution information in speleothems. In: Archives of Climate Change, pp. 1-20.")).to.equal(null);
    });
});

// xloop 2026-12-13 (round 17): JHEP and JCAP keep the year as the volume and start their pages again
// every month; the paper prints the month ("JHEP 09, 157") or "YYMM" ("JCAP, 1107, 034"), the DOI holds it.
describe("lib/ref-match -- a journal whose volume is its year, cited by its month (xloop)", () => {
    const ix = indexOf([
        { id: 81, title: "Machine learning in the string landscape", first: "Carifio", date: "2017", volume: "2017", pages: "157", DOI: "10.1007/JHEP09(2017)157" },
        { id: 82, title: "Neural network parametrization of deep-inelastic structure functions", first: "Forte", date: "2002", volume: "2002", pages: "062-062", DOI: "10.1088/1126-6708/2002/05/062" },
        { id: 83, title: "The Cosmic Linear Anisotropy Solving System (CLASS). Part II: Approximation schemes", first: "Blas", date: "2011", volume: "2011", pages: "034-034", DOI: "10.1088/1475-7516/2011/07/034" },
    ]);
    it("reads the month the DOI holds, with or without its zero, and the year's digits before it", () => {
        expect(hit(ix, "Carifio, J., J. Halverson, D. Krioukov, and B. D. Nelson (2017), JHEP 09, 157, arXiv:1707.00655 [hep-th].")).to.deep.equal([81, "volpage"]);
        expect(hit(ix, "[12] J. Carifio et al., JHEP 9 (2017) 157.")).to.deep.equal([81, "volpage"]);
        expect(hit(ix, "Forte, S., L. Garrido, J. I. Latorre, and A. Piccione (2002), JHEP 05, 062, arXiv:hep-ph/0204232 [hep-ph].")).to.deep.equal([82, "volpage"]);
        expect(hit(ix, "Blas, D., Lesgourgues, J., & Tram, T., CLASS II. 2011, JCAP, 1107, 034, arXiv:1104.2933")).to.deep.equal([83, "volpage"]);
    });
    it("never another month, another first author, another page", () => {
        expect(hit(ix, "Carifio, J., J. Halverson, D. Krioukov, and B. D. Nelson (2017), JHEP 10, 157.")).to.equal(null);
        expect(hit(ix, "Halverson, J. (2017), JHEP 09, 157.")).to.equal(null);
        expect(hit(ix, "Forte, S. (2002), JHEP 05, 063.")).to.equal(null);
    });
});

describe("lib/ref-match -- a volume set against the journal's abbreviation (xloop)", () => {
    const ix = indexOf([
        { id: 91, title: "Phase separation in confined systems", first: "Gelb", date: "2000", volume: "63", pages: "1573-1659", DOI: "10.1088/0034-4885/63/12/201" },
        { id: 92, title: "Wetting of a fluid in a capped capillary", first: "Malijevský", date: "2021", volume: "127", pages: "115703", DOI: "10.1103/PhysRevLett.127.115703" },
        { id: 93, title: "A decimal that is no volume", first: "Okafor", date: "2017", volume: "0", pages: "104", DOI: "10.5555/xloop.93" },
    ]);
    it("reads the volume after the abbreviation's period, with no space", () => {
        expect(hit(ix, "[1] L. D. Gelb, K. E. Gubbins, R. Radhakrishnan, and M. Sliwinska-Bartkowiak, Rep. Prog. Phys.63, 1573 (2000).")).to.deep.equal([91, "volpage"]);
        expect(hit(ix, "[13] A. Malijevskyá nd A. O. Parry, Phys. Rev. Lett.127, 115703 (2021).")).to.deep.equal([92, "volpage"]);
    });
    it("never the digits after a decimal point", () => {
        expect(hit(ix, "Okafor, B. (2017), a false-alarm rate of 8.0, 104 per year.")).to.equal(null);
    });
});

describe("lib/ref-match -- a title cited without its first author (xloop)", () => {
    const ix = indexOf([
        { id: 95, title: "Controlling colloidal phase transitions with critical Casimir forces", first: "Nguyen", date: "2013", volume: "4", pages: "1584", DOI: "10.1038/ncomms2597" },
        { id: 96, title: "Active Brownian motion in a narrow channel", first: "Ao", date: "2014", volume: "223", pages: "3227-3242", DOI: "10.1140/epjst/e2014-02329-1" },
    ]);
    it("taken when the entry prints the item's volume, first page and year", () => {
        expect(hit(ix, "Faber, S, Z. Hu, G. H. Wegdam, and P. Schall (2013), “Controlling colloidal phase transitions with critical Casimir forces,” Nat. Commun. 4, 1584.")).to.deep.equal([95, "title"]);
        expect(hit(ix, "F. Marchesoni (2014), “Active Brownian motion in a narrow channel,” Eur. Phys. J. Spec. Top. 223, 3227–3242.")).to.deep.equal([96, "title"]);
    });
    it("refused with another volume, another year, or no page", () => {
        expect(hit(ix, "Faber, S (2013), “Controlling colloidal phase transitions with critical Casimir forces,” Nat. Commun. 5, 1584.")).to.equal(null);
        expect(hit(ix, "Faber, S (2011), “Controlling colloidal phase transitions with critical Casimir forces,” Nat. Commun. 4, 1584.")).to.equal(null);
        expect(hit(ix, "Faber, S (2013), “Controlling colloidal phase transitions with critical Casimir forces,” Nat. Commun. 4.")).to.equal(null);
    });
});

describe("lib/ref-match -- an article number with a capital inside it (xloop)", () => {
    const ix = indexOf([
        { id: 98, title: "Thermodynamic quantities of a lattice model at finite density", first: "Kashiwa", date: "2019", volume: "2019", pages: "083A04", DOI: "10.1093/ptep/ptz082" },
        { id: 99, title: "Review of Particle Physics", first: "Workman", date: "2022", volume: "2022", pages: "083C01", DOI: "10.1093/ptep/ptac097" },
    ]);
    it("reads PTEP's numbers after the volume and after the year", () => {
        expect(hit(ix, "Kashiwa, K., Y. Kikuchi, and A. Tomiya (2019), Progress of Theoretical and Experimental Physics 2019 (8), 083A04.")).to.deep.equal([98, "volpage"]);
        expect(wvRefVolPages("Prog. Theor. Exp. Phys. 2022 (2022) 083C01.")).to.include("2022|083c01");
    });
    it("never another number", () => {
        expect(hit(ix, "Kashiwa, K., Y. Kikuchi, and A. Tomiya (2019), Progress of Theoretical and Experimental Physics 2019 (8), 083A05.")).to.equal(null);
    });
});

// refs1 (2026-12-19), the references bench refreshed on the dev line: three entries the 20 Nov code
// named and 1.4.0-dev.23 no longer did (P1-P3). Each row: the entry as the paper prints it, and one
// change that must still be refused.
describe("lib/ref-match -- refs1 regressions: AIP's OCR'd brackets, a year one off, a DOI glued to its volume", () => {
    const ix = indexOf([
        { id: 101, title: "Nonlinear dynamics and breakup of free-surface flows", first: "Eggers", date: "1997-07", volume: "69", pages: "865-929", DOI: "10.1103/RevModPhys.69.865" },
        { id: 102, title: "Particle‐Laden Drop Impacting on Solid Surfaces", first: "Ok", date: "2005-01", volume: "25", pages: "449-456", DOI: "10.1081/DIS-200025704" },
        { id: 103, title: "Classification of impact morphology and splashing/deposition limit for N-Hexadecane", first: "Geppert", date: "2016", volume: "26", pages: "983-1007", DOI: "10.1615/AtomizSpr.2015013352" },
        { id: 104, title: "A test record whose DOI is the head of a SICI", first: "Doe", date: "1999", volume: "127", pages: "1374", DOI: "10.1175/1520-0493" },
    ]);
    it("P1: AIP's \"69„3..., 865 ~1971!\" (\"69(3), 865 (1997)\") is the volume and page, so the title holds across the OCR'd year", () => {
        expect(wvRefVolPages("Rev. Mod. Phys. 69„3..., 865 ~1971!.")).to.include("69|865");
        expect(hit(ix, "6 J. Eggers, ‘‘Nonlinear dynamics and breakup of free-surface flows,’’ Rev. Mod. Phys. 69„3..., 865 ~1971!.")).to.deep.equal([101, "title"]);
        // Another page of that volume and a year far off: another work of that title.
        expect(hit(ix, "6 J. Eggers, ‘‘Nonlinear dynamics and breakup of free-surface flows,’’ Rev. Mod. Phys. 69„3..., 512 ~1971!.")).to.equal(null);
    });
    it("P2: the first author written given name first, the year one before the record's: taken on volume, first page and a long title", () => {
        expect(hit(ix, "14. Hyunyoung, O.; Heungsup, P.; Wallace, W.C.; Jeffrey, F.M.; Junyong, Z. Particle-Laden drop impacting on solid surfaces. J. Dispersion Sci. Technol. 2004, 25, 449–456.")).to.deep.equal([102, "title"]);
        // Two years off, or another first page: refused as before.
        expect(hit(ix, "14. Hyunyoung, O.; Heungsup, P.; Wallace, W.C.; Jeffrey, F.M.; Junyong, Z. Particle-Laden drop impacting on solid surfaces. J. Dispersion Sci. Technol. 2003, 25, 449–456.")).to.equal(null);
        expect(hit(ix, "14. Hyunyoung, O.; Heungsup, P.; Wallace, W.C.; Jeffrey, F.M.; Junyong, Z. Particle-Laden drop impacting on solid surfaces. J. Dispersion Sci. Technol. 2004, 25, 450–456.")).to.equal(null);
    });
    it("P3: \"(26):983-1007\" glued after the DOI is its volume and pages, not the DOI going on", () => {
        expect(hit(ix, "Geppert A, Chatzianagnostou D, Meister C, Gomaa H, Lamanna G, Weigand B (2016) Classification of impact morphology and splashing/deposition position limit for n-hexadecane. Atom Sprays. https://doi.org/10.1615/ AtomizSpr.2015013352(26):983-1007")).to.deep.equal([103, "doi"]);
    });
    it("P3: a SICI DOI that goes on past an item's (\"(1999)127<1374:...\") still names no item", () => {
        expect(hit(ix, "Smith, J. 1999 Another work. Mon. Weather Rev. doi:10.1175/ 1520-0493(1999)127<1374:CODAUA>2.0.CO;2")).to.equal(null);
    });
});

// R39 (1.4.0-xloop): a paper cites nothing dated more than a year after it -- narrowed to a
// periodical piece (a volume and a page) that the entry's own years do not date: a book's later
// edition is cited by the year of the edition read (29 right marks of the survey otherwise lost).
describe("lib/ref-match -- the future-year guard", () => {
    const ITEMS: ItemIn[] = [
        { id: 1, title: "Drop impact on a heated surface in the Leidenfrost regime", first: "Smith", date: "2020", volume: "3", pages: "4-10", DOI: "10.5555/later.1" },
        { id: 2, title: "An introduction to the dynamics of drops and bubbles", first: "Batchelor", date: "2000" },
    ];
    // No year in the entry: its volume and page, its title, its first author.
    const T = "Smith, J. Drop impact on a heated surface in the Leidenfrost regime. J. Test 3, 4.";
    const selfOf = (year: string) => {
        const ix = indexOf(ITEMS.concat([{ id: 9, title: "The citing paper of this test row", first: "Doe", date: year }]));
        return { ix, self: wvRefSelfOf(ix, [9]) };
    };
    it("wvRefSelfOf gives the citing paper's year", () => {
        expect(selfOf("2015").self.year).to.equal(2015);
    });
    it("an article dated two years after the citing paper, no year in the entry: refused", () => {
        const { ix, self } = selfOf("2018");
        expect(wvRefMatch(ix, T, self)).to.equal(null);
    });
    it("one year after: taken (an online-first or issue year)", () => {
        const { ix, self } = selfOf("2019");
        expect(wvRefMatch(ix, T, self)!.ids).to.deep.equal([1]);
    });
    it("taken when the entry writes the item's year, its DOI, or calls it an earlier version", () => {
        const { ix, self } = selfOf("2016");
        expect(wvRefMatch(ix, T.replace("3, 4.", "3, 4 (2020)."), self)!.ids).to.deep.equal([1]);
        expect(wvRefMatch(ix, T + " doi:10.5555/later.1", self)!.how).to.equal("doi");
        expect(wvRefMatch(ix, T.replace("J. Test 3, 4.", "J. Test (in press)."), self)!.ids).to.deep.equal([1]);
    });
    it("a book's later edition cited by the year of the one read: taken", () => {
        const { ix, self } = selfOf("1981");
        expect(wvRefMatch(ix, "Batchelor, G. K. 1967 An introduction to the dynamics of drops and bubbles. Cambridge University Press.", self)!.ids).to.deep.equal([2]);
    });
    it("two works fit and the first is the later one: the earlier is taken, and stays named among several (refrev141)", () => {
        const t = "Drop impact on a cooled surface in the freezing regime";
        const two = (y1: string, y2: string, y3?: string): ItemIn[] => ([
            { id: 1, title: t, first: "Smith", date: y1, volume: "3", pages: "4-10", DOI: "10.5555/cool.1" },
            { id: 2, title: t, first: "Smith", date: y2, volume: "8", pages: "20-31", DOI: "10.5555/cool.2" },
        ] as ItemIn[]).concat(y3 ? [{ id: 3, title: t, first: "Smith", date: y3, volume: "9", pages: "40-51", DOI: "10.5555/cool.3" }] : []);
        const at = (items: ItemIn[]) => {
            const ix = indexOf(items.concat([{ id: 9, title: "The citing paper of this test row", first: "Doe", date: "2010" }]));
            return wvRefMatch(ix, "Smith, J. " + t + ". J. Test.", wvRefSelfOf(ix, [9]));
        };
        const free = wvRefMatch(indexOf(two("2022", "2005")), "Smith, J. " + t + ". J. Test.")!;
        expect(free.ambiguous, "both fit without the guard").to.have.members([1, 2]);
        const m = at(two("2022", "2005"));
        expect(m, "2022, 2005").to.not.equal(null);
        expect(m!.ids).to.deep.equal([2]);
        expect(m!.ambiguous).to.equal(undefined);
        const m3 = at(two("2022", "2005", "2007"))!;
        expect(m3.ambiguous, JSON.stringify(m3)).to.have.members([2, 3]);
        expect(m3.ambiguous![0], "the first is the work shown").to.equal(m3.ids[0]);
        expect(at(two("2022", "2023")), "both later").to.equal(null);
    });
    it("without the citing paper's year: no guard", () => {
        const { ix } = selfOf("2016");
        expect(wvRefMatch(ix, T, { ids: [9] })!.ids).to.deep.equal([1]);
    });
});

describe("lib/ref-match -- a long title, a long Extra", () => {
    const ms = (f: () => unknown) => { const t = performance.now(); f(); return performance.now() - t; };
    const put = (o: Partial<ItemIn>) => indexOf([{ id: 1, title: "A title", date: "2020", first: "Doe", ...o }]);
    it("runs of spaces and of line breaks are read once", () => {
        expect(ms(() => put({ title: "Drops" + " ".repeat(60000) + "x" }))).to.be.below(500);
        expect(ms(() => put({ extra: "\n".repeat(60000) + "x" }))).to.be.below(500);
    });
    it("the DOI of an Extra line and a title without its subtitle are found as before", () => {
        expect(wvRefIndexGet(put({ extra: "Note\n\n  DOI: 10.1000/abc.1\nx" }), 1)!.dois).to.deep.equal(["10.1000/abc.1"]);
        expect(wvRefIndexGet(put({ extra: "Note DOI: 10.1000/abc.1" }), 1)!.dois).to.deep.equal([]);
        for (const t of ["Bouncing droplets on surfaces  :  a review", "Bouncing droplets on surfaces: a review", "Bouncing droplets on surfaces \t-  a review"]) {
            const h = hit(put({ title: t }), "Doe J. Bouncing droplets on surfaces. J. Fluid Mech. 2020.");
            expect(h && h[0], t).to.equal(1);
        }
    });
});
