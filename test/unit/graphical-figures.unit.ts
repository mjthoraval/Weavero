// Figures and formulas of a feed abstract, the rules on strings (gaformula141; src/lib/graphical-abstract.ts). The
// structures themselves are read by a real DOMParser: test/feeds-graphical.spec.js.
import { assert } from "chai";
import { wvGaFormulaURL, wvGaMidSentence } from "../../src/lib/graphical-abstract";

describe("gaformula141 -- a formula's address (wvGaFormulaURL)", () => {
    const yes = [
        "http://static.example.org/binary/version/id/urn:example.org:id:binary:20260101:S0000000000000001:S0000000000000001_inline1.png",
        "https://static.example.org/a%3Ab%3AS0000000000000001_inline12.png?pub-status=live",
        "https://media.example.com/MediaObjects/10000_2026_1_IEq3_HTML.gif",
        "https://media.example.com/MediaObjects/10000_2026_1_Equ2_HTML.gif",
        "https://a.example/cms/asset/abc-math-0004.png",
        "https://a.example/tex_7.svg",
        "https://static.example.org/x%3Ainline1.png",
    ];
    const no = [
        "http://static.example.org/content/S0000000000000001_figAb.png?pub-status=live",
        "https://a.example/cms/asset/abc-toc-0001-m.jpg",
        "https://a.example/cms/asset/abc-gra-0001.png",
        "https://a.example/inline1/figure.png",
        "https://a.example/online1.png",
        "https://a.example/math2026.png",
        "https://a.example/aftermath-1.png",
        "https://a.example/fig.png?name=x_inline1.png",
        "not an address",
    ];
    for (const u of yes) it("a formula: " + u, () => assert.isTrue(wvGaFormulaURL(u)));
    for (const u of no) it("no formula: " + u, () => assert.isFalse(wvGaFormulaURL(u)));
});

describe("gaformula141 -- a picture in the middle of a sentence (wvGaMidSentence)", () => {
    it("words before it and the sentence going on after it", () => {
        assert.isTrue(wvGaMidSentence("with sizes ranging from ", " to "));
        assert.isTrue(wvGaMidSentence("a drop of radius", ", much smaller"));
        assert.isTrue(wvGaMidSentence("at a speed of", "."));
        assert.isTrue(wvGaMidSentence("(where ", ")"));
    });
    it("not at a line's start or end, after a full stop or a colon, or before a capital", () => {
        assert.isFalse(wvGaMidSentence("", "we describe a drop"));
        assert.isFalse(wvGaMidSentence("we describe a drop", ""));
        assert.isFalse(wvGaMidSentence("We describe a drop.", "it falls"));
        assert.isFalse(wvGaMidSentence("Abstract:", "we describe a drop"));
        assert.isFalse(wvGaMidSentence("Graphical abstract", "We describe a drop"));
    });
});
