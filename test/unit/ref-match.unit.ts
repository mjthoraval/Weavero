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
    wvRefSelfOf, wvRefMatch, wvRefIndexUpdate, wvRefIndexDropLib,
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
        const it0: WvRefItem = { id: 41, lib: 1, title: "Drop impact on a deep liquid pool", first: "Thoraval", date: "2012", DOI: "10.1103/PhysRevLett.108.264506", pdf: true };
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
        wvRefIndexPut(ix, { id: 1, lib: 1, title: "Drop impact on a deep liquid pool", first: "Thoraval", date: "2012", DOI: "10.1103/PhysRevLett.108.264506" });
        wvRefIndexPut(ix, { id: 2, lib: 7, title: "Bubble entrapment beneath falling droplets", first: "Thoraval", date: "2019", DOI: "10.1017/jfm.2019.1" });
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
