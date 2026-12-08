// Node-tier unit test for src/lib/outline-build.ts: wvOlIsSectionWord with a
// Roman numeral before the section word (2026-11-29: "IV. Conclusions" was not
// a section word while wvOlNumbering read "IV"). Plain Node via
// `npm run test:unit`, no Zotero. The same case is an it.skip in the unit1
// branch's outline-doc-layer.unit.ts: un-skip it there when both are merged.
import { expect } from "chai";
import { wvOlIsSectionWord, wvOlNumbering } from "../../src/lib/outline-build";

describe("lib/outline-build -- a Roman numeral before a section word", () => {
    it("the reported case: IV. Conclusions (wvOlNumbering reads IV)", () => {
        expect(wvOlNumbering("IV. Conclusions")).to.deep.equal(["IV"]);
        expect(wvOlIsSectionWord("IV. Conclusions")).to.equal(true);
    });
    // [title, expected, why]
    const rows: Array<[string, boolean, string]> = [
        ["I. Introduction", true, "one letter: stripped as a letter label (unchanged)"],
        ["II. Methods", true, "two letters"],
        ["III. Results", true, "three letters"],
        ["IV. Conclusions", true, "two letters: the reported case"],
        ["V. Discussion", true, "one letter"],
        ["VI. Discussion", true, "two letters"],
        ["VII. Conclusions", true, "three letters"],
        ["VIII. Conclusions", true, "four letters, wvOlNumbering's longest Roman"],
        ["IX. Acknowledgments", true, "subtractive form"],
        ["X. References", true, "one letter"],
        ["XI. Appendix", true, "two letters"],
        ["XII. References", true, "three letters"],
        ["IV Conclusions", true, "no dot: a space ends the label, as in wvOlNumbering"],
        ["IV.", false, "a label alone: nothing after it is a section word"],
        ["iv. conclusions", true, "lower-case numerals in an all-lower-case title, as wvOlNumbering reads them (case-insensitive)"],
        ["ii. Results", false, "lower-case Roman of two letters or more in a title that is not all lower case: a sub-label, kept"],
        ["Iv. Methods", false, "mixed-case Roman: a sub-label or a word, kept"],
        ["Xi Summary", false, "mixed-case Roman before a space: kept"],
        ["iii. discussion", true, "all lower case: the numeral is read as a label"],
        ["I", false, "a Roman numeral that is a word, alone: not a section word"],
        ["MIX", false, "a Roman numeral that is a word (1009), alone"],
        ["DIV", false, "a Roman numeral that is a word (504), alone"],
        ["MIX. Results", false, "1009 is no section number: a numeral above XXXIX is read as a word"],
        ["DIV. Conclusions", false, "504: read as a word, not a label"],
        ["IIII. Conclusions", false, "not a numeral written the standard way"],
        ["XVIII. Conclusions", false, "five letters: beyond wvOlNumbering's four, the two agree"],
        ["II. Results and discussion", true, "a multi-word section word after the numeral"],
        ["II. Methods and results", false, "'methods and results' is not in the section-word list: the list decides, not the numeral"],
        ["4. Conclusions", true, "Arabic number (unchanged)"],
        ["A. Appendix", true, "one capital letter (unchanged)"],
        ["IV.2 Results", true, "a Roman part then an Arabic one, as wvOlNumbering reads IV.2"],
        ["IV. The reader may skip this", false, "the numeral goes, the rest is a sentence"],
        ["Conclusions", true, "no numbering (unchanged)"],
        ["Mixing of drops", false, "a word that starts with Roman letters is not a label"],
    ];
    for (const [t, want, why] of rows) {
        it(JSON.stringify(t) + " -> " + want + " (" + why + ")", () => expect(wvOlIsSectionWord(t)).to.equal(want));
    }
});
