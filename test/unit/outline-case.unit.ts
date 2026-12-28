// Node-tier unit test for src/lib/outline-case.ts: the rules Weavero adds around
// Zotero's own Title Case / Sentence case (Zotero.Utilities.capitalizeTitle(s,
// true) and Zotero.Utilities.sentenceCase(s), zoteroPane.js
// buildFieldTransformMenu) when they change an outline entry's case (MJT
// 2026-12-02). Zotero's functions are not reachable from Node, so the stand-ins
// below copy the two behaviours the wrapper exists for, measured on Zotero
// 11.0-beta.6 the same day:
//   capitalizeTitle("II. METHODS", true) -> "Ii. Methods"   (a Roman numeral is a word)
//   capitalizeTitle("(a) EXPERIMENTAL APPARATUS", true) -> unchanged
//       (the lower-case "(a)" makes the string not all caps, and Zotero then
//       leaves every all-caps word alone)
// The real functions' results are checked in test/outline-case.spec.js.
import { expect } from "chai";
import { wvOlChangeCase, wvOlNumberPrefix, wvOlKeepsCase } from "../../src/lib/outline-case";

const isAllCaps = (s: string) => s === s.toUpperCase();
/** Zotero-like Title Case: only an all-caps string or a lower-case word changes. */
const title = (s: string) => {
    const all = isAllCaps(s);
    return s.replace(/\p{L}+/gu, (w) => (all || w === w.toLowerCase())
        ? w.charAt(0).toUpperCase() + w.slice(1).toLowerCase() : w);
};
/** Zotero-like Sentence case: an all-caps string goes lower case, first letter kept. */
const sentence = (s: string) => {
    if (!isAllCaps(s)) return s;
    const low = s.toLowerCase();
    const i = low.search(/\p{L}/u);
    return i < 0 ? low : low.slice(0, i) + low.charAt(i).toUpperCase() + low.slice(i + 1);
};

describe("lib/outline-case -- Zotero's Title Case / Sentence case on an outline entry", () => {
    describe("an all-caps outline (the reported case)", () => {
        const rows: Array<[string, string, string]> = [
            // [title, Title Case, Sentence case]
            ["INTRODUCTION", "Introduction", "Introduction"],
            ["THE RAIN NOISE PARADOX", "The Rain Noise Paradox", "The rain noise paradox"],
            ["ACKNOWLEDGMENTS", "Acknowledgments", "Acknowledgments"],
        ];
        for (const [t, tc, sc] of rows) {
            it(t, () => {
                expect(wvOlChangeCase(t, title)).to.equal(tc);
                expect(wvOlChangeCase(t, sentence)).to.equal(sc);
            });
        }
    });

    describe("a numbering prefix is kept as written and the rest is cased on its own", () => {
        const rows: Array<[string, string, string]> = [
            ["II. METHODS", "II. Methods", "II. Methods"],
            ["(a) EXPERIMENTAL APPARATUS", "(a) Experimental Apparatus", "(a) Experimental apparatus"],
            ["(iv) RESULTS AND DISCUSSION", "(iv) Results And Discussion", "(iv) Results and discussion"],
            ["2.1 NUMERICAL METHOD", "2.1 Numerical Method", "2.1 Numerical method"],
            ["3. RESULTS", "3. Results", "3. Results"],
            ["A. EXPERIMENTS", "A. Experiments", "A. Experiments"],
            ["A.1 SETUP", "A.1 Setup", "A.1 Setup"],
            ["1) SETUP", "1) Setup", "1) Setup"],
            ["IV RESULTS", "IV Results", "IV Results"],
            ["12 CONCLUSIONS", "12 Conclusions", "12 Conclusions"],
        ];
        for (const [t, tc, sc] of rows) {
            it(t, () => {
                expect(wvOlChangeCase(t, title)).to.equal(tc);
                expect(wvOlChangeCase(t, sentence)).to.equal(sc);
            });
        }
    });

    describe("wvOlNumberPrefix", () => {
        const rows: Array<[string, string, string]> = [
            ["II. METHODS", "II. ", "Roman with a dot"],
            ["(a) EXPERIMENTAL", "(a) ", "a letter in parentheses"],
            ["(iv) RESULTS", "(iv) ", "lower-case Roman in parentheses"],
            ["2.1.3 MODEL", "2.1.3 ", "multi-level number"],
            ["2.1. MODEL", "2.1. ", "multi-level number with a final dot"],
            ["IV RESULTS", "IV ", "bare Roman of two letters or more"],
            ["XXXIX. LAST", "XXXIX. ", "39 is still a section number"],
            ["I AM HERE", "", "a bare one-letter word is not a label"],
            ["A MODEL", "", "a bare letter is a word"],
            ["MIX. RESULTS", "", "1009 is no section number (as wvOlIsSectionWord)"],
            ["DID. IT", "", "not a Roman numeral"],
            ["IIII. NOPE", "", "not written the standard way"],
            ["Iv. Methods", "", "mixed-case Roman: a word"],
            ["II.", "", "a label alone: nothing to case after it"],
            ["THE RAIN", "", "no label"],
            ["XL. FORTY", "", "40 and above: a word, as wvOlIsSectionWord reads it"],
        ];
        for (const [t, want, why] of rows) {
            it(JSON.stringify(t) + " -- " + why, () => expect(wvOlNumberPrefix(t)).to.equal(want));
        }
    });

    describe("Roman numerals inside the title keep their capitals", () => {
        it("PART II: RESULTS AND DISCUSSION", () => {
            expect(wvOlChangeCase("PART II: RESULTS AND DISCUSSION", title)).to.equal("Part II: Results And Discussion");
            expect(wvOlChangeCase("PART II: RESULTS AND DISCUSSION", sentence)).to.equal("Part II: results and discussion");
        });
        it("TYPE-IV FLOW", () => {
            expect(wvOlChangeCase("TYPE-IV FLOW", title)).to.equal("Type-IV Flow");
        });
        it("the pronoun I stays upper case in Sentence case", () => {
            expect(wvOlChangeCase("THE RAIN AND I", sentence)).to.equal("The rain and I");
        });
        it("Roman-numeral words are cased as words (MIX, LI)", () => {
            expect(wvOlChangeCase("MIX OF LI AND WANG", title)).to.equal("Mix Of Li And Wang");
        });
        // A French or Italian elided article (L', D', C', M') is a one-letter
        // valid numeral: Zotero's Sentence case lowers it and the wrapper must
        // not put the capital back (review 2026-12-02: "L'impact D'une goutte
        // sur L'eau" where Zotero gives "L'impact d'une goutte sur l'eau").
        describe("an elided letter before an apostrophe is a word, not a numeral", () => {
            const rows: Array<[string, string]> = [
                ["L'IMPACT D'UNE GOUTTE SUR L'EAU", "L'impact d'une goutte sur l'eau"],
                ["ÉTUDE DE L'ÉCOULEMENT", "Étude de l'écoulement"],
                ["IMPACT D'UNE GOUTTE", "Impact d'une goutte"],
                ["L’IMPACT D’UNE GOUTTE", "L’impact d’une goutte"],
                ["C'EST LA VIE", "C'est la vie"],
                ["II. L'ÉCOULEMENT DE M'BAPPÉ", "II. L'écoulement de m'bappé"],
            ];
            for (const [t, sc] of rows) {
                it(t, () => {
                    expect(wvOlChangeCase(t, sentence)).to.equal(sc);
                    // Title Case: the wrapper adds nothing to the function's result.
                    const pre = wvOlNumberPrefix(t);
                    expect(wvOlChangeCase(t, title)).to.equal(pre + title(t.slice(pre.length)));
                });
            }
            it("a Roman numeral that is not elided is still kept (PART V, CHAPTER X)", () => {
                expect(wvOlChangeCase("PART V: THE END", sentence)).to.equal("Part V: the end");
                expect(wvOlChangeCase("CHAPTER X", sentence)).to.equal("Chapter X");
            });
        });
        it("a lower-case or mixed-case token is not protected", () => {
            expect(wvOlKeepsCase("ii")).to.equal(false);
            expect(wvOlKeepsCase("Iv")).to.equal(false);
            expect(wvOlKeepsCase("IV")).to.equal(true);
            expect(wvOlKeepsCase("MIX")).to.equal(false);
            expect(wvOlKeepsCase("CIVIL")).to.equal(false);
        });
    });

    describe("what the wrapper leaves alone", () => {
        it("a title the function does not change comes back identical", () => {
            const t = "The Rain Noise Paradox";
            expect(wvOlChangeCase(t, title)).to.equal(t);
        });
        it("an empty title", () => {
            expect(wvOlChangeCase("", title)).to.equal("");
        });
        it("a title that is only a label", () => {
            expect(wvOlChangeCase("II.", title)).to.equal("II.");
        });
        it("the function's own changes elsewhere are kept (Zotero's ' : ' -> ': ')", () => {
            const zlike = (s: string) => title(s).replace(/ : /g, ": ");
            expect(wvOlChangeCase("PART II : RESULTS", zlike)).to.equal("Part II: Results");
        });
        it("when the function changes the words themselves, its result is taken as is", () => {
            const odd = (s: string) => s.toLowerCase() + " x";
            expect(wvOlChangeCase("PART II", odd)).to.equal("part ii x");
        });
        it("a function that throws leaves the title as it was", () => {
            expect(wvOlChangeCase("PART II", () => { throw new Error("no"); })).to.equal("PART II");
        });
        it("the same number of words, but other words: its result is taken as is", () => {
            expect(wvOlChangeCase("PART II", () => "Word other")).to.equal("Word other");
        });
    });
});

describe("lib/outline-case -- one letter beside an apostrophe", () => {
    it("I and V keep their capital, 'M and 'D get none; a French elision is lowered, a numeral in quotes kept", () => {
        for (const [t, want] of [["WHAT I'M DOING", "What I'm doing"], ["WHAT I\u2019VE LEARNED", "What I\u2019ve learned"], ["HOW WE'D DO IT", "How we'd do it"], ["THE REIGN OF HENRY V'S SON", "The reign of henry V's son"],
            ["L'IMPACT D'UNE GOUTTE SUR L'EAU", "L'impact d'une goutte sur l'eau"], ["THE CASE 'V' AGAIN", "The case 'V' again"]]) expect(wvOlChangeCase(t, sentence), t).to.equal(want);
    });
});
