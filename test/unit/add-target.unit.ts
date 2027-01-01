// Node-tier unit tests for src/lib/add-target.ts: "Add to My Library" for a paper in none of
// the user's libraries -- the default target, the identifier, the tags, the recents (the
// in-Zotero guard is test/add-missing.spec.js).
import { expect } from "chai";
import {
    wvAtDefaultTarget, wvAtTargetId, wvAtParseTargetId, wvAtIdentifier, wvAtArxiv, wvAtIsbn, wvAtPmid,
    wvAtParseTags, wvAtTagEdit, wvAtRecents, wvAtParseRecents, wvAtLookupText, wvAtAddable,
} from "../../src/lib/add-target";
import { wvRefWebPick, wvRefWebTitleAgrees } from "../../src/lib/ref-web";

// refmulti140 cut 4 (MJT 2026-12-20 23:05, "Where is the button to add to my library?"): a reference that
// writes no identifier gets an Add, which asks Crossref for its DOI and takes it only when it agrees.
describe("lib/add-target — an Add for a reference without an identifier (cut 4)", () => {
    const REF = "Rivera NK, Zhang Y, Okafor A. 2011. Effect of chamber pressure on the breakup of a liquid sheet. Exp. Fluids 51:483–91";
    it("its text is looked up; an identifier wins over it; a text too short to name a paper is not", () => {
        expect(wvAtLookupText({ ref: "  " + REF + "\n" })).to.equal(REF);
        expect(wvAtAddable({ ref: REF })).to.equal(true);
        expect(wvAtLookupText({ doi: "10.5555/x.1", ref: REF })).to.equal("", "the DOI is added as it is");
        expect(wvAtAddable({ doi: "10.5555/x.1" })).to.equal(true);
        expect(wvAtLookupText({ ref: "[4] Nobody 1999" })).to.equal("");
        expect(wvAtAddable({ ref: "Ibid." })).to.equal(false);
        expect(wvAtAddable(null)).to.equal(false);
    });
    const work = (o: Record<string, unknown>) => ({ message: { items: [Object.assign({
        DOI: "10.5555/wv-cr-1", score: 80, author: [{ family: "Rivera", sequence: "first" }],
        issued: { "date-parts": [[2011]] }, title: ["Effect of chamber pressure on the breakup of a liquid sheet"],
    }, o)] } });
    it("Crossref's answer: taken when author, year and title agree", () => {
        expect(wvRefWebPick(work({}), REF, { title: true })).to.include({ doi: "10.5555/wv-cr-1" });
    });
    it("refused: another year, another first author, another title, a weak score, the citing paper's own DOI", () => {
        expect(wvRefWebPick(work({ issued: { "date-parts": [[2012]] } }), REF, { title: true })).to.equal(null);
        expect(wvRefWebPick(work({ author: [{ family: "Zhang", sequence: "first" }] }), REF, { title: true })).to.equal(null);
        expect(wvRefWebPick(work({ title: ["Turbulent mixing in a stirred tank reactor"] }), REF, { title: true })).to.equal(null);
        expect(wvRefWebPick(work({ score: 20 }), REF, { title: true })).to.equal(null);
        expect(wvRefWebPick(work({}), REF, { title: true, not: ["https://doi.org/10.5555/WV-CR-1"] })).to.equal(null);
    });
    it("the title check is Add's alone: Open in Browser's pick is unchanged", () => {
        expect(wvRefWebPick(work({ title: ["Turbulent mixing in a stirred tank reactor"] }), REF)).to.include({ doi: "10.5555/wv-cr-1" });
    });
    it("title words: case, accents and small words aside; nothing to check without a title", () => {
        expect(wvRefWebTitleAgrees("Effect of chamber pressure on the breakup of a liquid sheet", "EFFECT OF CHAMBER PRESSURE ON THE BREAKUP OF A LIQUID SHEET")).to.equal(true);
        expect(wvRefWebTitleAgrees("Écoulements à surface libre", "Ecoulements a surface libre et gouttes")).to.equal(true);
        expect(wvRefWebTitleAgrees("Effect of chamber pressure on the breakup of a liquid sheet", "")).to.equal(false);
        expect(wvRefWebTitleAgrees("", "Anything")).to.equal(true);
    });
});

const MY = 1;

describe("lib/add-target — the default target (brief rule 2)", () => {
    const rows: Array<[string, Parameters<typeof wvAtDefaultTarget>[0], { libraryID: number; collectionID: number | null }]> = [
        ["no row: My Library", null, { libraryID: MY, collectionID: null }],
        ["My Library selected", { kind: "library", libraryID: MY, editable: true }, { libraryID: MY, collectionID: null }],
        ["an editable group", { kind: "library", libraryID: 7, editable: true }, { libraryID: 7, collectionID: null }],
        ["a collection of a group", { kind: "collection", libraryID: 7, collectionID: 42, editable: true }, { libraryID: 7, collectionID: 42 }],
        ["a read-only group: My Library", { kind: "library", libraryID: 9, editable: false }, { libraryID: MY, collectionID: null }],
        ["a collection of a read-only group: My Library", { kind: "collection", libraryID: 9, collectionID: 5, editable: false }, { libraryID: MY, collectionID: null }],
        ["a feed: My Library", { kind: "library", libraryID: 12, editable: true, isFeed: true }, { libraryID: MY, collectionID: null }],
        ["a saved search: My Library", { kind: "search", libraryID: 7, editable: true }, { libraryID: MY, collectionID: null }],
        ["the trash: My Library", { kind: "trash", libraryID: MY, editable: true }, { libraryID: MY, collectionID: null }],
        ["a collection row with no id: My Library", { kind: "collection", libraryID: 7, collectionID: null, editable: true }, { libraryID: MY, collectionID: null }],
        ["a trash row with a collection id: My Library", { kind: "trash", libraryID: 7, collectionID: 42, editable: true }, { libraryID: MY, collectionID: null }],
    ];
    for (const [name, row, want] of rows) {
        it(name, () => expect(wvAtDefaultTarget(row, MY)).to.deep.equal(want));
    }
    it("tree-view ids, both ways", () => {
        expect(wvAtTargetId({ libraryID: 3, collectionID: null })).to.equal("L3");
        expect(wvAtTargetId({ libraryID: 3, collectionID: 17 })).to.equal("C17");
        expect(wvAtParseTargetId("C17")).to.deep.equal({ kind: "C", id: 17 });
        expect(wvAtParseTargetId("L1")).to.deep.equal({ kind: "L", id: 1 });
        for (const bad of ["", "X1", "L", "L0", "C-2", 5, null, "S3"]) expect(wvAtParseTargetId(bad)).to.equal(null);
    });
});

describe("lib/add-target — the identifier (brief rules 1 and 4)", () => {
    it("DOI first, normalised", () => {
        expect(wvAtIdentifier({ doi: "https://doi.org/10.1017/JFM.2020.1", arxiv: "2101.01234" })).to.deep.equal({ key: "DOI", value: "10.1017/jfm.2020.1" });
        expect(wvAtIdentifier({ doi: "doi:10.1103/PhysRevFluids.5.1" })).to.deep.equal({ key: "DOI", value: "10.1103/physrevfluids.5.1" });
    });
    it("a dot or a comma after a DOI is the sentence's, as for Zotero; one inside it is its own (addpaper374, 2026-12-31)", () => {
        expect(["https://doi.org/10.1017/jfm.2020.1.", "10.1017/jfm.2020.1,", "doi:10.1017/jfm.2020.1.,", "10.1017/jfm.2020.1"].map((doi) => wvAtIdentifier({ doi })?.value)).to.deep.equal(Array(4).fill("10.1017/jfm.2020.1"));
    });
    it("then arXiv, ISBN, PMID, in that order", () => {
        expect(wvAtIdentifier({ doi: "not a doi", arxiv: "arXiv:2101.01234v3", isbn: "978-0-521-66396-0" })).to.deep.equal({ key: "arXiv", value: "2101.01234" });
        expect(wvAtIdentifier({ isbn: "978-0-521-66396-0", pmid: "12345" })).to.deep.equal({ key: "ISBN", value: "9780521663960" });
        expect(wvAtIdentifier({ pmid: "PMID: 31452104" })).to.deep.equal({ key: "PMID", value: "31452104" });
    });
    it("none: null (no Add entry)", () => {
        expect(wvAtIdentifier(null)).to.equal(null);
        expect(wvAtIdentifier({})).to.equal(null);
        expect(wvAtIdentifier({ doi: "", arxiv: "nope", isbn: "123", pmid: "abc" })).to.equal(null);
    });
    it("arXiv forms", () => {
        expect(wvAtArxiv("https://arxiv.org/abs/2101.01234v2")).to.equal("2101.01234");
        expect(wvAtArxiv("https://arxiv.org/pdf/2101.01234.pdf")).to.equal("2101.01234");
        expect(wvAtArxiv("hep-th/9901001v1")).to.equal("hep-th/9901001");
        expect(wvAtArxiv("math.GT/0309136")).to.equal("math.GT/0309136");
        expect(wvAtArxiv("10.1017/x")).to.equal("");
    });
    it("ISBN and PMID forms", () => {
        expect(wvAtIsbn("0-521-66396-x")).to.equal("052166396X");
        expect(wvAtIsbn("ISBN 978 0 521 66396 0")).to.equal("9780521663960");
        expect(wvAtIsbn("12345")).to.equal("");
        expect(wvAtPmid("31452104")).to.equal("31452104");
        expect(wvAtPmid("3145x")).to.equal("");
    });
});

describe("lib/add-target — tags (the connector's Tags field)", () => {
    it("comma-separated, trimmed, empties and repeats dropped", () => {
        expect(wvAtParseTags(" bubbles, jets ,, bubbles,Jets ")).to.deep.equal(["bubbles", "jets", "Jets"]);
        expect(wvAtParseTags("")).to.deep.equal([]);
        expect(wvAtParseTags(null)).to.deep.equal([]);
    });
    // CHANGED ON PURPOSE (safe140, 2026-12-22): until then every manual tag was replaced by the typed ones, a tag given to
    // the item in the library meanwhile with them.
    it("only what is typed or taken out in the field changes; the item's other tags stay, automatic and manual", () => {
        const cur = [{ tag: "Fluid dynamics", type: 1 }, { tag: "mine", type: 0 }, { tag: "both" }];
        const a = wvAtTagEdit(cur, [], ["both", "new"]);
        expect(a.tags).to.deep.equal([{ tag: "Fluid dynamics", type: 1 }, { tag: "mine" }, { tag: "both" }, { tag: "new" }]);
        const b = wvAtTagEdit(a.tags.concat([{ tag: "given since" }]), a.put, ["other"]);
        expect(b.tags.map((t) => t.tag)).to.deep.equal(["Fluid dynamics", "mine", "both", "given since", "other"], "\"new\" goes, not \"both\"");
        expect(wvAtTagEdit(b.tags, b.put, []).tags.map((t) => t.tag)).to.deep.equal(["Fluid dynamics", "mine", "both", "given since"]);
        expect(cur).to.have.length(3, "the item's own list is not written in");
    });
    it("a typed tag taken off in the library does not come back with the next one typed", () => {
        const a = wvAtTagEdit([], [], ["one"]);
        expect(wvAtTagEdit([], a.put, ["one", "two"]).tags).to.deep.equal([{ tag: "two" }]);
    });
    it("an automatic tag typed becomes the user's, and automatic again once taken out", () => {
        const a = wvAtTagEdit([{ tag: "jets", type: 1 }], [], ["jets"]);
        expect(a.tags).to.deep.equal([{ tag: "jets" }]);
        expect(wvAtTagEdit(a.tags, a.put, []).tags).to.deep.equal([{ tag: "jets", type: 1 }]);
    });
});

describe("lib/add-target — recent targets", () => {
    it("most recent last, moved not repeated, capped", () => {
        expect(wvAtRecents(["L1", "C2"], "L1")).to.deep.equal(["C2", "L1"]);
        expect(wvAtRecents(["L1", "C2", "C3"], "C4", 3)).to.deep.equal(["C2", "C3", "C4"]);
        expect(wvAtRecents(null, "C9")).to.deep.equal(["C9"]);
        expect(wvAtRecents(["bad", 3, "L1"], "nope")).to.deep.equal(["L1"]);
    });
    it("stored value read back", () => {
        expect(wvAtParseRecents('["L1","C2","x"]')).to.deep.equal(["L1", "C2"]);
        expect(wvAtParseRecents("{")).to.deep.equal([]);
        expect(wvAtParseRecents(undefined)).to.deep.equal([]);
    });
});

describe("lib/add-target — a second Done touches only what was taken out", () => {
    it("a tag still typed stays on the item", () => {
        const a = wvAtTagEdit([], [], ["one"]);
        expect(wvAtTagEdit(a.tags, a.put, ["one", "two"]).tags).to.deep.equal([{ tag: "one" }, { tag: "two" }]);
    });
    it("a tag the item had by hand stays the user's once taken out of the field", () => {
        const a = wvAtTagEdit([{ tag: "both" }], [], ["both"]);
        expect(wvAtTagEdit(a.tags, a.put, []).tags).to.deep.equal([{ tag: "both" }]);
    });
    it("an automatic tag taken out leaves the others as they are", () => {
        const a = wvAtTagEdit([{ tag: "jets", type: 1 }, { tag: "mine" }], [], ["jets"]);
        expect(wvAtTagEdit(a.tags, a.put, []).tags).to.deep.equal([{ tag: "jets", type: 1 }, { tag: "mine" }]);
    });
});
