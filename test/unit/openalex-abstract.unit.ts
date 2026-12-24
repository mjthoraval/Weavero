// Node-tier unit tests for src/lib/openalex.ts wvOaAbstract (pabs140, MJT 2026-12-21 20:09: "Can I see the abstract
// in the researcher pane?"): OpenAlex gives a work's abstract only as an inverted index (word -> its positions,
// `abstract_inverted_index`, null without one); the Researchers tab's item pane shows it rebuilt as text. Plain Node
// via `npm run test:unit`. The pane itself (both sources, none): test/people-ipane-abstract.spec.js.
import { expect } from "chai";
import { wvOaAbstract } from "../../src/lib/openalex";
import { WV_PP_API, wvPpWorks } from "../../src/lib/people-sources";

describe("lib/openalex -- an abstract rebuilt from OpenAlex's inverted index", () => {
    const cases: Array<[string, unknown, string]> = [
        ["words in their positions, whatever the keys' order", { "world.": [1], "Hello": [0] }, "Hello world."],
        ["a word at several positions", { "the": [0, 2], "cat": [1], "dog": [3] }, "the cat the dog"],
        ["a gap in the positions: the words around it, one space", { "Bubbles": [0], "rise.": [5] }, "Bubbles rise."],
        ["two words claiming one position: the first given wins", { "drop": [1], "A": [0], "splash": [1] }, "A drop"],
        ["the same position twice for one word: once", { "jet": [0, 0], "forms": [1] }, "jet forms"],
        ["a leading 'Abstract' heading dropped (the pane has its own)", { "Abstract": [0], "We": [1], "measure.": [2] }, "We measure."],
        ["'ABSTRACT:' too", { "ABSTRACT:": [0], "Drops": [1], "bounce.": [2] }, "Drops bounce."],
        ["'Abstract' alone is kept (nothing else to show)", { "Abstract": [0] }, "Abstract"],
        ["'Abstracts' as a first word is kept", { "Abstracts": [0], "matter.": [1] }, "Abstracts matter."],
        ["markup tags taken out (JATS from Crossref)", { "<jats:p>Thin": [0], "films</jats:p>": [1] }, "Thin films"],
        ["a '<' in mathematics kept", { "a": [0], "<": [1], "b": [2] }, "a < b"],
        ["white space inside a word folded", { "two\nlines": [0], "here": [1] }, "two lines here"],
        ["an empty word skipped", { "": [1], "One": [0], "two": [2] }, "One two"],
        ["a position that is not a whole number >= 0 ignored", { "ok": [0], "bad": [-1], "worse": [1.5], "nan": ["x"], "big": [1e9] }, "ok"],
        ["a value that is not a list of positions ignored", { "ok": [0], "odd": 3, "nul": null }, "ok"],
        ["null (OpenAlex's no abstract)", null, ""],
        ["missing", undefined, ""],
        ["an empty index", {}, ""],
        ["only empty words", { "": [0], " ": [1] }, ""],
        ["not an object", "Hello", ""],
        ["an array", [["Hello", [0]]], ""],
    ];
    for (const [name, index, want] of cases) {
        it(name, () => { expect(wvOaAbstract(index)).to.equal(want); });
    }

    it("a long abstract keeps every word, in order", () => {
        const words = Array.from({ length: 400 }, (_, i) => "w" + i);
        const idx: Record<string, number[]> = {};
        // Keys in reverse order: the order of the object never matters.
        for (let i = words.length - 1; i >= 0; i--) idx[words[i]] = [i];
        expect(wvOaAbstract(idx)).to.equal(words.join(" "));
    });
});

describe("lib/people-sources -- a work keeps its abstract", () => {
    it("asked of the SAME works request (no request per click, no new host)", () => {
        const u = WV_PP_API.openalexWorks(["A1"]);
        expect(u).to.match(/^https:\/\/api\.openalex\.org\/works\?filter=author\.id:A1&/);
        expect(u).to.match(/[?&]select=[^&]*\babstract_inverted_index\b/);
    });
    const page = (extra: Record<string, unknown>) => ({ results: [Object.assign({ id: "https://openalex.org/W1", display_name: "A paper", doi: "https://doi.org/10.1/x" }, extra)] });
    it("the text rebuilt from the works request's index", () => {
        const [w] = wvPpWorks(page({ abstract_inverted_index: { "Drops": [0], "splash.": [1] } }));
        expect(w.abstract).to.equal("Drops splash.");
    });
    it("no abstract: no field (nothing stored, nothing shown)", () => {
        expect(wvPpWorks(page({ abstract_inverted_index: null }))[0]).to.not.have.property("abstract");
        expect(wvPpWorks(page({}))[0]).to.not.have.property("abstract");
        expect(wvPpWorks(page({ abstract_inverted_index: {} }))[0]).to.not.have.property("abstract");
    });
});
