// Node-tier unit tests of what makes a reference another work than the item found for it (src/lib/ref-other-work.ts, asked by
// ref-match.ts wvRefMatch). Invented papers only.
import { expect } from "chai";
import { wvRefIndexNew, wvRefIndexPut, wvRefMatch } from "../../src/lib/ref-match";
import type { WvRefItem } from "../../src/lib/ref-match";

type Part = Partial<WvRefItem>;
const T = "The splashing of rain on dry roofs";
const PAPER: Part = { title: T, first: "Pine", date: "2008", publicationTitle: "Journal of Invented Rain", volume: "12", pages: "101-120", DOI: "10.5555/jir.2008.101", itemType: "journalArticle" };

/** How the reference `text` names the first of `items`, "" for not at all; the items' numbers from 1. */
function named(text: string, ...items: Part[]): string {
    const ix = wvRefIndexNew();
    items.forEach((it, i) => wvRefIndexPut(ix, { id: i + 1, lib: 1, title: "", ...it }));
    const m = wvRefMatch(ix, text);
    return m ? m.how + " " + m.ids[0] : "";
}
const ref = (title: string, end = "J. Inv. Rain 12, 121–140. https://doi.org/10.5555/jir.2008.121") => `Pine, A. & Elm, B. 2008 ${title}. ${end}`;

describe("lib/ref-other-work -- the reference prints another DOI than the item's", () => {
    it("a title that is not the item's, letter for letter: another work", () => {
        expect(named(ref("The splashing of rain on old roofs"), PAPER), "one word changed").to.equal("");
        expect(named(ref(T + " at low pressure"), PAPER), "longer").to.equal("");
        expect(named(ref("A new model of the splashing of rain on dry roofs"), PAPER), "a title in another").to.equal("");
        expect(named(ref("The un" + T.slice(4)), { ...PAPER, title: T.slice(4) }), "a prefix").to.equal("");
        expect(named(ref(T + " (Erratum)"), PAPER), "a bracket after it").to.equal("");
    });
    it("without the DOI, the same reference names the item as before", () => {
        expect(named(ref(T + " at low pressure", "J. Inv. Rain 12, 121–140."), PAPER)).to.equal("title 1");
    });
    it("the volume and the first page of another paper of that name", () => {
        expect(named("L. Pine, “Turbulence in the upper air of planets,” Inv. Air 12, 101 (2008). doi:10.6666/ia.55", PAPER)).to.equal("");
    });
    it("the item's title as it stands: one paper printed in two journals, or a DOI printed wrong", () => {
        expect(named(ref(T), PAPER)).to.equal("title 1");
        expect(named("Pine A, Elm B. " + T + ". J Inv Rain. 2008;12:101-20. doi: 10.5555/jir.2008.999", PAPER)).to.equal("title 1");
        expect(named("Pine A, Elm B " + T + ". J Inv Rain 2008;13:5. doi: 10.5555/jir.2008.999", PAPER), "no mark after the names").to.equal("title 1");
    });
    it("the volume and the first page with the title in the reference, whatever stands around it", () => {
        expect(named("Pine, A. & Elm, B. 2008 " + T + " at low pressure. J. Inv. Rain 12, 101–120. https://doi.org/10.5555/jir.2008.999", PAPER)).to.equal("title 1");
    });
    it("no evidence: a DOI cut short, a preprint's, a store's of old papers, a chapter's beside its book's", () => {
        const near = "The splashing of rain on a dry roof", at = (doi: string) => ref(near, "J. Inv. Rain 12, 121. " + doi);
        expect(named(at("https://doi.org/10.5555/jir."), PAPER), "cut").to.equal("approx 1");
        expect(named(at("arXiv, doi:10.48550/arXiv.0812.01234"), PAPER), "a preprint's").to.equal("approx 1");
        expect(named(at("https://doi.org/10.5555/jir.2008.101"), { ...PAPER, DOI: "10.1101/123456" }), "the item a preprint").to.equal("approx 1");
        expect(named(at("https://doi.org/10.2307/1234567"), PAPER), "JSTOR's own").to.equal("approx 1");
        const book: Part = { title: "Rain on roofs and towns", first: "Pine", date: "2008", itemType: "book", DOI: "10.5555/978-1-2345" };
        expect(named("Oak, C. 2008 Gutters. In Pine, A. (ed.), Rain on roofs and towns, pp. 5–9. Birch Press. https://doi.org/10.5555/978-1-2345_7", book), "a chapter's").to.equal("title 1");
    });
    it("the item it does name, held beside the other", () => {
        const wet: Part = { ...PAPER, title: "The splashing of rain on wet roofs", pages: "", volume: "", DOI: "" };
        expect(named(ref("The splashing of rain on wet roofs"), PAPER, wet)).to.equal("title 2");
    });
});

describe("lib/ref-other-work -- the volume, the first page and the name of another paper", () => {
    const wine: Part = { title: "Bubbles in invented glasses of cider", first: "Pine", date: "2008", publicationTitle: "Journal of Invented Rain", volume: "12", pages: "101-9", itemType: "journalArticle" };
    it("another title in another journal: the item all the same with its year and its first author, not without", () => {
        // Kept on purpose (2026-12-30): with the volume, the first page and the year right, a title and a journal read as others were
        // misread every time, 13 right against 0 wrong in 194,567 references (measured without asking the surname).
        expect(named("L. Pine, “Turbulence in the upper air of planets,” Astral Air 12, 101 (2008).", wine)).to.equal("volpage 1");
        expect(named("Pine, L. 2009 Turbulence in the upper air of planets. Astral Air 12, 101.", wine), "another year").to.equal("");
        expect(named("L. Pyne, “Turbulence in the upper air of planets,” Astral Air 12, 101 (2008).", wine), "another surname").to.equal("");
        expect(named("L. Pine, “Turbulence in the upper air of planets,” Astral Air 12, 101 (2008). doi:10.6666/ia.55", { ...wine, DOI: "10.5555/jir.2008.101" }), "another DOI").to.equal("");
    });
    // ACS, RSC and MDPI print the year, the volume, the page: "2016, 138" was taken for the year and the first page (1 Jan 2027).
    const rain: Part = { ...wine, date: "2016", volume: "4", pages: "138-145" };
    it("the year, the volume and the page of another paper: \"2016, 138, 234\" is not page 138 of 2016", () => {
        expect(named("Pine, L.; Oak, B. Turbulence in the upper air of planets. Astral Chem. Soc. 2016, 138, 234–240.", rain)).to.equal("");
    });
    it("the same, no title printed", () => {
        expect(named("Pine, L.; Oak, B. Astral Chem. Soc. 2016, 138, 234–240.", rain)).to.equal("");
    });
    it("the year in the volume's place, and a journal numbered by the year: the item all the same", () => {
        expect(named("Pine, L. Proc. Inv. Soc. A, 2016, 138–145.", rain), "the volume left out").to.equal("volpage 1");
        expect(named("Pine, L. J. Inv. Rain 2016, 138, 12.", { ...rain, volume: "2016" }), "numbered by the year").to.equal("volpage 1");
        expect(named("Pine, L.; Oak, B. Astral Chem. Soc. 2016, 138, 234–240.", { ...rain, volume: "138", pages: "234-240" }), "its own volume and page").to.equal("volpage 1");
    });
    it("a title printed in English, the item's in French, its journal by initials", () => {
        const cidre: Part = { ...wine, title: "Sur les bulles dans les verres de cidre", publicationTitle: "Comptes rendus hebdomadaires des séances de l'Académie des pluies" };
        expect(named("Pine, L. 2008 On the bursting of cider foam. C.R. Acad. Pluies 12, 101–109.", cidre)).to.equal("volpage 1");
    });
    it("no title printed, the journal read as one", () => {
        expect(named("Pine, L. (2008). Bulletin of the Astral Society for the Upper Air, 12, 101-109.", wine)).to.equal("volpage 1");
    });
    it("a text layer misread", () => {
        expect(named("Pine, L. 2008 Bubb1es ln lnvemted g1asses 0f c1der. J. lmv. Raln 12, 101–109.", wine)).to.equal("volpage 1");
    });
    it("another title in the item's journal: a title translated or miscopied", () => {
        expect(named("L. Pine, “Turbulence in the upper air of planets,” J. Inv. Rain 12, 101 (2008).", wine)).to.equal("volpage 1");
    });
    it("the item's journal after the title and a stop: a title translated", () => {
        expect(named("Pine L, Elm B. Turbulence in the upper air of planets. J. Inv. Rain. 2008;12(4):101-9.", wine)).to.equal("volpage 1");
    });
    it("no title printed, whatever the journal is called", () => {
        expect(named("L. Pine, Astral Air 12, 101 (2008).", wine)).to.equal("volpage 1");
    });
    it("a record that names no journal, or a title in other letters", () => {
        expect(named("L. Pine, “Turbulence in the upper air of planets,” Astral Air 12, 101 (2008).", { ...wine, publicationTitle: "" })).to.equal("volpage 1");
        expect(named("Pine L. (2008). Puzyri v stakanakh sidra [Bubbles]. Zhurnal dozhdya, 12, 101-109.", { ...wine, title: "Пузыри в стаканах сидра", publicationTitle: "Журнал дождя" })).to.equal("volpage 1");
    });
    it("a title close enough to be the item's", () => {
        expect(named("L. Pine, “On bubbles in the glasses of cider makers,” Astral Air 12, 101 (2008).", wine)).to.equal("volpage 1");
    });
});

describe("lib/ref-other-work -- a title that differs by what makes it another work", () => {
    const LONG = "The splashing of rain on dry roofs in seven invented towns by the sea", END = "J. Inv. Rain 14, 121–140.";
    const of = (title: string, item = LONG) => named(`Pine, A. & Elm, B. 2008 ${title}. ${END}`, { ...PAPER, DOI: "", title: item });
    it("one word changed for its opposite, one number for another", () => {
        expect(of(LONG.replace("dry", "wet")), "wet for dry").to.equal("");
        expect(of("Rain on invented roofs of the sea towns at 8 metres per second", "Rain on invented roofs of the sea towns at 7 metres per second"), "8 for 7").to.equal("");
        expect(of("Unstable rain on the invented roofs of the towns by the sea", "Stable rain on the invented roofs of the towns by the sea"), "unstable for stable").to.equal("");
    });
    it("any other word: a slip, a spelling", () => {
        expect(of(LONG.replace("splashing", "splashng"))).to.equal("approx 1");
        expect(of(LONG.replace("dry", "dri")), "misread").to.equal("approx 1");
        expect(of("Non-linear rain on the invented rooves of the towns by the sea", "Nonlinear rain on the invented roofs of the towns by the sea"), "a hyphen").to.equal("approx 1");
        expect(of("Un- stable rain on the invented rooves of the towns by the sea", "Unstable rain on the invented roofs of the towns by the sea"), "cut at a line's end").to.equal("approx 1");
    });
    it("a letter or a point lost in print or in the record; the thesis itself", () => {
        expect(of(LONG.replace("seven", "γ").replace("roofs", "rooves"), LONG.replace("seven", "c")), "a Greek letter").to.equal("approx 1");
        expect(of("Rain on 7.5 million invented roofs", "Rain on 75 million invented roofs"), "a decimal point").to.equal("title 1");
        expect(named("Pine A. " + T + ". PhD thesis, University of Norvane, 2008.", { title: T, first: "Pine", date: "2008", itemType: "thesis" })).to.equal("title 1");
    });
    it("a notice about it, its second part", () => {
        for (const t of ["Erratum: " + T, "Reply to comment on “" + T + "”", T + " (Erratum)", T + ". Part 2", T + ". II. Towns"]) expect(of(t, T), t).to.equal("");
        expect(of("Erratum: " + T, "Erratum: " + T), "the notice itself").to.equal("title 1");
        expect(of(T + ". Part 2", T + ". Part 2"), "the part itself").to.equal("title 1");
    });
    it("the item's volume and first page are there: it is the item", () => {
        expect(named(`Pine, A. & Elm, B. 2008 ${T}. Part 2. J. Inv. Rain 12, 101–120.`, PAPER)).to.equal("title 1");
    });
    it("a DOI printed wrong beside a title without the item's last bracket", () => {
        const bare = "Pine, A., Elm, B. (2008). " + T + ". J. Inv. Rain 12, 121-140. https://doi.org/10.5555/jir.2008.121";
        expect(named(bare, { ...PAPER, title: T + " (Brochure)" })).to.equal("approx 1");
        expect(named(bare, { ...PAPER, title: T + " (Erratum)" }), "its erratum").to.equal("");
    });
});
