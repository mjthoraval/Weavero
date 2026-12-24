// Node-tier unit tests for the tie of src/lib/ref-match.ts (1.4.0-tworefs, MJT
// 2026-12-17 13:58: "the tie is broken by journal, volume and pages"): of several
// DIFFERENT works a step finds with the same evidence, the one the entry's journal,
// volume, pages, issue, year and DOI fit best; a field one side lacks is no evidence
// against an item, only a present and different one; copies of one work stay one answer.
import { expect } from "chai";
import { wvRefIndexNew, wvRefIndexPut, wvRefMatch } from "../../src/lib/ref-match";
import type { WvRefItem, WvRefIndex } from "../../src/lib/ref-match";

type ItemIn = Omit<WvRefItem, "lib"> & { lib?: number };

function indexOf(items: ItemIn[]): WvRefIndex {
    const ix = wvRefIndexNew();
    for (const it of items) wvRefIndexPut(ix, { lib: 1, ...it });
    return ix;
}

/** The first id and the ambiguous list (null when none). */
function ans(ix: WvRefIndex, text: string): [number, number[] | null] | null {
    const m = wvRefMatch(ix, text);
    return m ? [m.ids[0], m.ambiguous ? Array.from(m.ambiguous) : null] : null;
}

const T = "Drop impact on a thin liquid film";

describe("lib/ref-match -- a tie between two works (1.4.0-tworefs)", () => {
    // Two works of one title by one first author, a conference paper and its journal
    // version a year apart (the same title, author and year would be copies: copiesOf);
    // the entry writes no year, so the step's evidence (yearEv, firstEv) ties them.
    it("title step: the journal the entry names takes it", () => {
        const ix = indexOf([
            { id: 1, title: T, first: "Smith", date: "2009", publicationTitle: "Proceedings of the Conference on Multiphase Flow" },
            { id: 2, title: T, first: "Smith", date: "2010", publicationTitle: "Physics of Fluids", volume: "22", pages: "042101" },
        ]);
        expect(ans(ix, "Smith, J. " + T + ". Physics of Fluids.")).to.deep.equal([2, null]);
        expect(ans(ix, "Smith, J. " + T + ". In: Proceedings of the Conference on Multiphase Flow.")).to.deep.equal([1, null]);
    });

    it("title step: the Journal Abbr field as the entry writes it", () => {
        const ix = indexOf([
            { id: 1, title: T, first: "Smith", date: "2010", publicationTitle: "Journal of Fluid Mechanics", journalAbbreviation: "J. Fluid Mech." },
            { id: 2, title: T, first: "Smith", date: "2012", publicationTitle: "Physics of Fluids", journalAbbreviation: "Phys. Fluids" },
        ]);
        expect(ans(ix, "J. Smith, " + T + ", Phys. Fluids.")).to.deep.equal([2, null]);
    });

    it("a field one side lacks is no evidence: both stay, the first first", () => {
        const ix = indexOf([
            { id: 1, title: T, first: "Smith", date: "2009" },
            { id: 2, title: T, first: "Smith", date: "2010", publicationTitle: "Physics of Fluids" },
        ]);
        // The entry names a journal neither item has: nothing tells them apart.
        expect(ans(ix, "Smith, J. " + T + ". Journal of Fluid Mechanics.")).to.deep.equal([1, [1, 2]]);
        // Nothing but the title and the author: as today.
        expect(ans(ix, "Smith, J. " + T + ".")).to.deep.equal([1, [1, 2]]);
    });

    it("a present and different year counts against an item; a missing one does not", () => {
        const ix = indexOf([
            { id: 1, title: T, first: "Smith", date: "2008", DOI: "10.1000/one" },
            { id: 2, title: T, first: "Smith", DOI: "10.1000/two" },
        ]);
        expect(ans(ix, "Smith, J. (2012). " + T + ".")).to.deep.equal([2, null]);
    });

    it("volume and page step: the issue tells two works with one volume and page apart", () => {
        const ix = indexOf([
            { id: 1, title: "Oscillations of a sessile droplet on a plate", first: "Smith", date: "2010", volume: "12", pages: "345-350", issue: "5" },
            { id: 2, title: "Spreading of viscous drops over porous media", first: "Smith", date: "2010", volume: "12", pages: "345-360", issue: "3" },
        ]);
        expect(ans(ix, "Smith J 2010 Some Journal 12(3), 345.")).to.deep.equal([2, null]);
        expect(ans(ix, "Smith J 2010 Some Journal 12, 345.")).to.deep.equal([1, [1, 2]]);
    });

    it("the title is not where the journal is looked for", () => {
        const t = "Physics of Fluids in confined droplet flows";
        const ix = indexOf([
            { id: 1, title: t, first: "Smith", date: "2009", publicationTitle: "Physics of Fluids" },
            { id: 2, title: t, first: "Smith", date: "2010", publicationTitle: "Annual Review of Fluid Mechanics" },
        ]);
        expect(ans(ix, "Smith, J. " + t + ".")).to.deep.equal([1, [1, 2]]);
    });

    // Review of tworefs (2026-12-17), finding 2: weak or mangled evidence never decides.
    it("a journal of one word counts only where a journal stands, never in a link or a publisher's name", () => {
        const ix = indexOf([
            { id: 1, title: T, first: "Smith", date: "2009" },
            { id: 2, title: T, first: "Smith", date: "2010", publicationTitle: "Science" },
        ]);
        expect(ans(ix, "Smith, J. " + T + ". https://www.sciencedirect.com/science/article/pii/S002199")).to.deep.equal([1, [1, 2]]);
        expect(ans(ix, "Smith, J. " + T + ". Elsevier Science, Amsterdam.")).to.deep.equal([1, [1, 2]]);
        // Where the journal stands, followed by its volume: it counts.
        expect(ans(ix, "Smith, J. " + T + ". Science 287, 1234.")).to.deep.equal([2, null]);
    });

    it("a journal of several words counts as whole words only", () => {
        const ix = indexOf([
            { id: 1, title: T, first: "Smith", date: "2009" },
            { id: 2, title: T, first: "Smith", date: "2010", publicationTitle: "Physics of Fluids" },
        ]);
        // "...physics of fluidsystems" holds the compact name, not the words.
        expect(ans(ix, "Smith, J. " + T + ". Lecture notes on physics of fluidsystems.")).to.deep.equal([1, [1, 2]]);
    });

    it("an issue range or a leading zero agrees with the issue the entry prints", () => {
        const items = (iss: string): ItemIn[] => [
            { id: 1, title: "Oscillations of a sessile droplet on a plate", first: "Smith", date: "2010", volume: "12", pages: "345-350" },
            { id: 2, title: "Spreading of viscous drops over porous media", first: "Smith", date: "2010", volume: "12", pages: "345-360", issue: iss },
        ];
        expect(ans(indexOf(items("14-17")), "Smith J 2010 Some Journal 12(14-17), 345.")).to.deep.equal([2, null]);
        expect(ans(indexOf(items("05")), "Smith J 2010 Some Journal 12(5), 345.")).to.deep.equal([2, null]);
        expect(ans(indexOf(items("5/6")), "Smith J 2010 Some Journal 12(5/6), 345.")).to.deep.equal([2, null]);
        // A number outside the span still counts against it.
        expect(ans(indexOf(items("14-17")), "Smith J 2010 Some Journal 12(3), 345.")).to.deep.equal([1, null]);
    });

    it("a DOI cut at a line end is no evidence against the item that carries it whole", () => {
        const ix = indexOf([
            { id: 1, title: T, first: "Smith", date: "2009" },
            { id: 2, title: T, first: "Smith", date: "2010", DOI: "10.1017/jfm.2016.123" },
        ]);
        expect(ans(ix, "Smith, J. " + T + ". J. Fluid Mech. doi:10.1017/jfm.2016.")).to.deep.equal([1, [1, 2]]);
        // Another DOI, whole, still counts against it.
        expect(ans(ix, "Smith, J. " + T + ". J. Fluid Mech. doi:10.1017/jfm.2019.555.")).to.deep.equal([1, null]);
    });

    it("copies of one work stay one answer, not a tie", () => {
        const ix = indexOf([
            { id: 1, title: T, first: "Smith", date: "2010", publicationTitle: "Physics of Fluids" },
            { id: 2, lib: 7, title: T, first: "Smith", date: "2010" },
        ]);
        const m = wvRefMatch(ix, "Smith, J. (2010). " + T + ". Physics of Fluids.")!;
        expect([m.ids, m.ambiguous]).to.deep.equal([[1, 2], undefined]);
    });
});
