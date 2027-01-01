// lib/people-tags.ts: one spelling, the search and the order of the researchers' tags (review 12271328-2, M2 to M4).
import { expect } from "chai";
import { wvPpTagLines, wvPpTagList, wvPpTagSpelling, wvPpTagSuggest, wvPpTagSwap } from "../../src/lib/people-tags";

const rec = (...tags: string[]) => ({ id: "r", tags }) as unknown as Parameters<typeof wvPpTagList>[0][number];
const listed = (tags: string[], search?: string) => wvPpTagList([rec(...tags)], [], [], search).map((t) => t.name);

describe("lib/people-tags -- one spelling, accents too", () => {
    const rows: Array<[string, string[], string[], string, string]> = [
        ["Elasticité", ["Élasticité"], [], "Élasticité", "an accent left out"],
        ["elasticite", ["Élasticité"], [], "Élasticité", "all of them, and the capital"],
        ["Elasticité".normalize("NFD"), ["Élasticité"], [], "Élasticité", "typed decomposed"],
        ["elasticite", [], ["Élasticité"], "Élasticité", "an item's tag"],
        ["elasticite", ["Élasticité"], ["elasticite"], "elasticite", "the very same word, an item's, before an accented one"],
        ["pêche", ["péché"], [], "pêche", "another word: an accent typed is meant"],
        ["Élasticité", ["Elasticité"], [], "Élasticité", "an accent the known one lacks is meant"],
        ["peche", ["péché", "pêche"], [], "peche", "two fit: neither is taken"],
        ["peche", ["péché"], ["pêche"], "peche", "one of theirs, another an item's: neither"],
        ["elasticite", ["Élasticité", "élasticité"], [], "Élasticité", "one word in two cases is one"],
        ["C", ["C++"], [], "C", "a sign is not an accent"],
        ["и", ["й"], [], "и", "a letter of another script is another letter"],
        ["か", ["が"], [], "か", "so is a Japanese one"],
    ];
    for (const [typed, known, items, want, why] of rows) it(JSON.stringify(typed) + " beside " + [...known, ...items].join(", ") + ": " + why, () => { expect(wvPpTagSpelling(typed, known, items)).to.equal(want); });
});

describe("lib/people-tags -- a tag renamed to itself without its accents", () => {
    it("is meant, whatever else is known", () => {
        expect(wvPpTagSpelling("peche", ["pêche"], ["péché"], "péché")).to.equal("peche");
        expect(wvPpTagSpelling("elasticite", ["Élasticité"], [], "drops"), "another tag renamed: the known spelling").to.equal("Élasticité");
    });
});

describe("lib/people-tags -- a search made of signs only", () => {
    it("filters the selector by the signs as typed", () => {
        expect(listed(["C++", "drops", "#todo"], "+")).to.deep.equal(["C++"]);
        expect(listed(["C++", "drops", "#todo"], "#")).to.deep.equal(["#todo"]);
        expect(listed(["drops"], "★")).to.deep.equal([]);
        expect(listed(["drops", "waves"], "  ")).to.deep.equal(["drops", "waves"]);
    });
    it("offers the tags that begin with them, or have a word that does", () => {
        const names = (typed: string) => wvPpTagSuggest(typed, ["drops", "#todo", "to #read"], []).map((s) => s.name).sort();
        expect(names("#")).to.deep.equal(["#todo", "to #read"]);
        expect(names("★")).to.deep.equal([]);
        expect(names("")).to.have.length(3);
    });
});

describe("lib/people-tags -- the order by name", () => {
    it("an accented first letter stands with its letter, a number by its value, as in Zotero's own selector", () => {
        expect(listed(["zeta", "Élasticité", "drops", "foam"])).to.deep.equal(["drops", "Élasticité", "foam", "zeta"]);
        expect(listed(["day 10", "day 2"])).to.deep.equal(["day 2", "day 10"]);
        expect(wvPpTagSuggest("", ["zeta", "Élasticité", "foam"], []).map((s) => s.name)).to.deep.equal(["Élasticité", "foam", "zeta"]);
    });
    it("two that differ by their case or accents alone: always the same order", () => {
        expect(listed(["peche", "pêche", "Peche"])).to.deep.equal(listed(["Peche", "pêche", "peche"]));
    });
});

describe("lib/people-tags -- several lines, one tag each", () => {
    it("whatever ends a line; the empty ones left out, a comma kept", () => {
        expect(wvPpTagLines(" one\r\ntwo  words\r\n\n three, four\rfive \n")).to.deep.equal(["one", "two words", "three, four", "five"]);
        expect(wvPpTagLines(" \n ")).to.deep.equal([]);
    });
});

describe("lib/people-tags -- a tag changed in its row", () => {
    it("takes its place, each name once; none given, it goes", () => {
        expect(wvPpTagSwap(["a", "b", "c"], "b", ["x"])).to.deep.equal(["a", "x", "c"]);
        expect(wvPpTagSwap(["a", "b", "c"], "b", ["c"]), "one it has").to.deep.equal(["a", "c"]);
        expect(wvPpTagSwap(["a", "b"], "a", []), "emptied").to.deep.equal(["b"]);
        expect(wvPpTagSwap(["a", "b"], "a", ["x", "y", "x"]), "several").to.deep.equal(["x", "y", "b"]);
        expect(wvPpTagSwap(["a"], "z", ["x"]), "not there").to.deep.equal(["a"]);
    });
});
