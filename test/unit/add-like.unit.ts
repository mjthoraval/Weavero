// src/modules/add-like.ts: when the Add panel may say that a paper is in the library "already". Invented works only.
import { expect } from "chai";

const G = globalThis as unknown as { Zotero?: unknown }, had = Object.getOwnPropertyDescriptor(G, "Zotero");
type Rec = Record<string, string>;

describe("modules/add-like -- the older item without a DOI", () => {
    let surely: typeof import("../../src/modules/add-like").wvAmSurely;
    const TYPES = ["", "journalArticle", "book", "thesis", "webpage"];
    before(async () => {
        Object.defineProperty(G, "Zotero", { value: { locale: "en-US", ItemTypes: { getName: (n: number) => TYPES[n] }, Prefs: { get: () => undefined }, debug() {} }, configurable: true, writable: true });
        surely = (await import("../../src/modules/add-like")).wvAmSurely;
    });
    after(() => { if (had) Object.defineProperty(G, "Zotero", had); else delete G.Zotero; });

    const T = "Darker glaze on slowly fired tiles", BY = [["Dunning", "Paul"], ["Monaghan", "F."]];
    const it0 = (o: Rec = {}, by = BY, type = 1) => {
        const f: Rec = { title: T, date: "2011-03-00 March 2011", publicationTitle: "Journal of Invented Tiles", volume: "142", issue: "1", pages: "17-22", ...o };
        return { itemTypeID: type, getField: (k: string) => f[k] || "", getCreators: () => by.map(([lastName, firstName]) => ({ lastName, firstName, creatorTypeID: 8 })) };
    };
    const REF = "Dunning P, Monaghan F. " + T + ". J Invented Tiles. 2011;142(1):17-22.";

    it("title, people, year and place agree: already there", () => {
        expect(surely(REF, it0())).to.equal(true);
        expect(surely(REF, it0({ publicationTitle: "", journalAbbreviation: "J. Invented Tiles" })), "by the abbreviation alone").to.equal(true);
    });
    it("one of them another, or not in the item: only that it may be", () => {
        const no: Array<[string, Rec, string[][]?, number?]> = [
            ["another year", { date: "2014" }], ["no year", { date: "" }], ["another journal", { publicationTitle: "Annals of Other Tiles" }], ["no journal", { publicationTitle: "", volume: "", issue: "", pages: "" }],
            ["other pages and volume", { volume: "9", pages: "301-309" }], ["another issue", { issue: "4" }], ["a second part", { title: T + " II" }], ["a longer title", { title: T + " and bricks" }],
            ["a namesake", {}, [["Dunning", "Rosa"], ["Monaghan", "F."]]], ["another second author", {}, [["Dunning", "Paul"], ["Quill", "B."]]], ["one author alone", {}, [["Dunning", "Paul"]]], ["nobody", {}, []],
            ["a thesis", { publicationTitle: "", volume: "", issue: "", pages: "", publisher: "University of Nowhere" }, [["Dunning", "Paul"]], 3], ["a web page", {}, BY, 4],
        ];
        for (const [what, o, by, type] of no) expect(surely(REF, it0(o, by, type)), what).to.equal(false);
    });
    it("a book by its publisher; a thesis by its university", () => {
        expect(surely("Dunning, P. (2011). " + T + ". Norhof Press.", it0({ publicationTitle: "", volume: "", issue: "", pages: "", publisher: "Norhof Press" }, [["Dunning", "Paul"]], 2))).to.equal(true);
        expect(surely("Dunning, P. (2011). " + T + ". PhD thesis, University of Leiehof.", it0({ publicationTitle: "", volume: "", issue: "", pages: "", publisher: "University of Leiehof" }, [["Dunning", "Paul"]], 3))).to.equal(true);
    });
    it("a book in volumes: the older item's own volume, in Roman numerals too (rolling review 2026-12-28)", () => {
        const own = (volume: string, tail: string) => surely("Dunning, P. (2011). " + T + ". Norhof Press" + tail, it0({ publicationTitle: "", volume, issue: "", pages: "", publisher: "Norhof Press" }, [["Dunning", "Paul"]], 2));
        for (const [v, tail] of [["II", ", vol. 1."], ["II", ", Vol. I."], ["II", "."], ["2", ", vol. I."], ["First", ", vol. 2."]]) expect(own(v, tail), v + tail).to.equal(false);
        for (const [v, tail] of [["II", ", vol. 2."], ["II", ", vol. II."], ["2", ", vol. 2."]]) expect(own(v, tail), v + tail).to.equal(true);
    });
});

describe("modules/add-like -- the older item of the target library, another library having the paper with its DOI", () => {
    let find: typeof import("../../src/modules/add-like").wvAmFindLike, rm: typeof import("../../src/lib/ref-match");
    before(async () => {
        Object.defineProperty(G, "Zotero", { value: { locale: "en-US", ItemTypes: { getName: () => "journalArticle" }, Prefs: { get: () => undefined }, debug() {}, logError(e: unknown) { throw e; } }, configurable: true, writable: true });
        find = (await import("../../src/modules/add-like")).wvAmFindLike;
        rm = await import("../../src/lib/ref-match");
    });
    after(() => { if (had) Object.defineProperty(G, "Zotero", had); else delete G.Zotero; });

    it("the DOI printed once, twice, or more, in any case: the older item is found each time (rolling review M3)", async () => {
        const base = { title: "Rain on invented roads and flat roofs", first: "Alder", date: "2012", volume: "12", pages: "101-110", publicationTitle: "Journal of Drops", itemType: "journalArticle" };
        const ix = rm.wvRefIndexNew(), D = "10.5555/drops.2012.5";
        rm.wvRefIndexPut(ix, { id: 1, lib: 1, ...base } as never);
        rm.wvRefIndexPut(ix, { id: 2, lib: 2, ...base, title: "Rain on invented roads", DOI: D } as never);
        const load = async (id: number) => ({ id, deleted: false, isRegularItem: () => true, getField: () => "", getDisplayTitle: () => base.title, getCreators: () => [] });
        const T = "Alder, A. (2012). Rain on invented roads and flat roofs. Journal of Drops 12, 101-110. ";
        for (const end of ["", "doi:" + D, "doi:" + D + " https://doi.org/" + D, "doi:" + D.toUpperCase().replace("DROPS", "Drops") + ". https://doi.org/" + D + " (" + D + ")"]) {
            const got = await find(Promise.resolve(ix), load as never, 1, T + end, [D]);
            expect(got && got.id, end || "none").to.equal(1);
        }
        expect(await find(Promise.resolve(ix), load as never, 1, T, [""]), "an empty DOI").to.include({ id: 1 });
        // A letter that is two in small letters, before the DOI: the search ends, and the DOI goes.
        expect(await find(Promise.resolve(ix), load as never, 1, T + "\u0130".repeat(20) + " " + D, [D]), "dotted capital I").to.include({ id: 1 });
    });
});
