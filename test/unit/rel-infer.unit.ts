// Node-tier unit tests for src/lib/rel-infer.ts: the inferred "Part of" between a
// chapter and its book, and each false-positive guard G1-G8 with a pair it
// must refuse (plan work/typed-relations-plan-phase01-2026-12-08.md §5.2, §11).
import { expect } from "chai";
import {
    WvTrInferItem, WV_TR_PART_TYPES, wvTrNormTitle, wvTrTitleMatch, wvTrIsbns, wvTrEditionKey, wvTrInferMatch,
    wvTrInferPart,
} from "../../src/lib/rel-infer";

const BOOK: WvTrInferItem = { type: "book", title: "Fluid Mechanics of Drops: Theory and Practice", shortTitle: "Fluid Mechanics of Drops" };
const sec = (over: Partial<WvTrInferItem> = {}): WvTrInferItem => ({ type: "bookSection", title: "Chapter 1", container: BOOK.title, ...over });
const rel = (item: WvTrInferItem, extra = {}) => ({ item, related: true, ...extra });

// "Fluids" (2nd ed.), a made-up book with valid check digits:
// ISBN-13 978-0-306-40615-7 is ISBN-10 0-306-40615-2.
const I13 = "978-0-306-40615-7", I10 = "0-306-40615-2", OTHER13 = "978-1-4028-9462-6";

describe("lib/rel-infer — the rule", () => {
    it("each of the four part types is Part of its Related book by title", () => {
        expect(WV_TR_PART_TYPES).to.deep.equal(["bookSection", "conferencePaper", "encyclopediaArticle", "dictionaryEntry"]);
        for (const type of WV_TR_PART_TYPES) {
            const r = wvTrInferPart(sec({ type }), [rel(BOOK)]);
            expect(r, type).to.deep.include({ result: "partOf", whole: 0, by: "title" });
        }
    });
    it("ISBNs in common join a part and a book whatever the titles", () => {
        const r = wvTrInferPart(sec({ container: "Another name", isbn: I13 }), [rel({ ...BOOK, isbn: "ISBN " + I13 })]);
        expect(r).to.deep.include({ result: "partOf", by: "isbn" });
    });
    it("an ISBN-10 and the ISBN-13 of the same book match", () => {
        expect(wvTrIsbns(I10)).to.deep.equal(["9780306406157"]);
        expect(wvTrIsbns(I13)).to.deep.equal(["9780306406157"]);
        expect(wvTrInferMatch(sec({ container: "x", isbn: I10 }), { ...BOOK, isbn: I13 })).to.equal("isbn");
    });
    it("reads several ISBNs in one field; a wrong check digit is no ISBN", () => {
        expect(wvTrIsbns(I13 + " " + OTHER13)).to.deep.equal(["9780306406157", "9781402894626"]);
        expect(wvTrIsbns(I13 + ", " + I10)).to.deep.equal(["9780306406157"]); // one book, each once
        expect(wvTrIsbns("978 0 306 40615 7")).to.deep.equal(["9780306406157"]); // spaces inside one ISBN
        expect(wvTrIsbns("0-306-40615-2 (pbk.)")).to.deep.equal(["9780306406157"]);
        expect(wvTrIsbns("978-0-306-40615-8")).to.deep.equal([]);
        expect(wvTrIsbns("")).to.deep.equal([]);
    });
});

describe("lib/rel-infer — the guards", () => {
    it("G1: no Related link, no inference", () => {
        expect(wvTrInferPart(sec(), [{ item: BOOK, related: false }]).result).to.equal("none");
    });
    it("G2: types fixed; never a book in a book, a section in a section, nor backwards", () => {
        expect(wvTrInferPart({ ...BOOK, container: BOOK.title }, [rel(BOOK)]).result).to.equal("none");
        expect(wvTrInferPart(sec(), [rel(sec({ title: BOOK.title }))]).result).to.equal("none");
        expect(wvTrInferMatch(BOOK, sec())).to.equal(null); // the book is never part of its chapter
        expect(wvTrInferPart(sec({ type: "journalArticle" }), [rel(BOOK)]).result).to.equal("none");
    });
    it("G3: titles compared after normalising only", () => {
        expect(wvTrNormTitle("  Fluid Mechanics   of Drops. ")).to.equal("fluid mechanics of drops");
        expect(wvTrNormTitle("ＦＬＵＩＤ")).to.equal("fluid"); // NFKC: full-width letters
        expect(wvTrTitleMatch("FLUID MECHANICS OF DROPS: THEORY AND PRACTICE.", BOOK)).to.equal(true); // case, punctuation
        expect(wvTrTitleMatch("Fluid Mechanics of Drops", BOOK)).to.equal(true); // the book's short title / main title
        expect(wvTrTitleMatch("Fluid Mechanics of Drops: Theory", { type: "book", title: "Fluid Mechanics of Drops" })).to.equal(true);
        expect(wvTrTitleMatch("Fluid Mechanic of Drops", BOOK)).to.equal(false); // no fuzzy match
        expect(wvTrTitleMatch("Proceedings of X: 2019", { type: "book", title: "Proceedings of X: 2020" })).to.equal(false);
        expect(wvTrTitleMatch("", BOOK)).to.equal(false);
        expect(wvTrInferPart(sec({ container: "Fluid Mechanic of Drops" }), [rel(BOOK)]).result).to.equal("none");
    });
    it("G4: both have ISBNs and none in common -> none, even with the same title", () => {
        expect(wvTrInferPart(sec({ isbn: I13 }), [rel({ ...BOOK, isbn: OTHER13 })]).result).to.equal("none");
        // only one side has an ISBN: the title decides
        expect(wvTrInferPart(sec({ isbn: I13 }), [rel(BOOK)]).result).to.equal("partOf");
    });
    it("G5: both have a volume and they differ -> none (2 and II are one volume)", () => {
        expect(wvTrInferPart(sec({ volume: "1" }), [rel({ ...BOOK, volume: "2" })]).result).to.equal("none");
        expect(wvTrInferPart(sec({ volume: "2" }), [rel({ ...BOOK, volume: "II" })]).result).to.equal("partOf");
        expect(wvTrInferPart(sec({ volume: "2", isbn: I13 }), [rel({ ...BOOK, volume: "3", isbn: I13 })]).result).to.equal("none");
    });
    it("G6: both have an edition and they differ -> none (2nd ed. and 2 are one edition)", () => {
        expect(wvTrEditionKey("2nd ed.")).to.equal("n2");
        expect(wvTrEditionKey("Second edition")).to.equal("n2");
        expect(wvTrEditionKey("2e éd.")).to.equal("n2");
        expect(wvTrEditionKey("Revised")).to.equal("srevised");
        expect(wvTrInferPart(sec({ edition: "1" }), [rel({ ...BOOK, edition: "2nd ed." })]).result).to.equal("none");
        expect(wvTrInferPart(sec({ edition: "Second" }), [rel({ ...BOOK, edition: "2" })]).result).to.equal("partOf");
    });
    it("G7: a part matching two Related books -> ambiguous, no whole picked", () => {
        const r = wvTrInferPart(sec(), [rel(BOOK), rel({ ...BOOK, shortTitle: "" }), rel({ type: "book", title: "Other" })]);
        expect(r).to.deep.equal({ result: "ambiguous", matches: [0, 1] });
    });
    it("G8: a rejected pair -> none; a trashed book or part -> none", () => {
        expect(wvTrInferPart(sec(), [rel(BOOK, { rejected: true })]).result).to.equal("none");
        expect(wvTrInferPart(sec(), [rel({ ...BOOK, deleted: true })]).result).to.equal("none");
        expect(wvTrInferPart(sec({ deleted: true }), [rel(BOOK)]).result).to.equal("none");
        // the rejected one set aside, the other book is the one whole
        const r = wvTrInferPart(sec(), [rel(BOOK, { rejected: true }), rel({ ...BOOK })]);
        expect(r).to.deep.include({ result: "partOf", whole: 1 });
    });
    it("G6: a number and a year, or a text, are not two editions; two numbers, or two years, are (12271924-1 M1)", () => {
        const both = (x: string, y: string) => wvTrInferMatch(sec({ edition: x }), { ...BOOK, edition: y });
        for (const [x, y] of [["11th ed.", "Eleventh edition"], ["2012 edition", "1st ed. 2012"], ["Revised edition", "2nd rev. ed."]]) expect(both(x, y), x + " / " + y).to.equal("title");
        for (const [x, y] of [["11th ed.", "Twelfth edition"], ["2012 edition", "2015 edition"], ["2nd", "3rd"]]) expect(both(x, y), x + " / " + y).to.equal(null);
    });

    it("G5, G6: a volume or an edition on one side only refuses nothing", () => {
        expect(wvTrInferMatch(sec(), { ...BOOK, volume: "2" })).to.equal("title");
        expect(wvTrInferMatch(sec({ volume: "2" }), BOOK)).to.equal("title");
        expect(wvTrInferMatch(sec(), { ...BOOK, edition: "2nd ed." })).to.equal("title");
        expect(wvTrInferMatch(sec({ edition: "2" }), BOOK)).to.equal("title");
    });
    it("a wrong ISBN-10, a bar code that is no ISBN, a Roman edition, a short title of its own", () => {
        expect(wvTrIsbns("0-306-40615-3")).to.deep.equal([]);
        expect(wvTrIsbns("1234567890128")).to.deep.equal([]); // its check digit is right, but no 978 or 979
        expect(wvTrEditionKey("II")).to.equal("n2");
        expect(wvTrTitleMatch("Drops", { type: "book", title: "Drop" })).to.equal(false);
        expect(wvTrTitleMatch("Drops and Sprays", { type: "book", title: "The Physics of Drops and Sprays", shortTitle: "Drops and Sprays" })).to.equal(true);
    });
});
