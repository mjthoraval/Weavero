// Node-tier tests for src/lib/csl-html.ts: the inline styles and classes a formatted entry keeps.
// The walk itself needs a DOM: test/refs-card-links.spec.js.
import { expect } from "chai";
import { wvCslStyle, wvCslClass, wvStyleHref } from "../../src/lib/csl-html";

describe("lib/csl-html", () => {
    it("the declarations citeproc and Zotero write are kept", () => {
        for (const s of ["font-variant: small-caps", "font-style: normal", "text-decoration: underline", "clear: left", "float: left; padding-right: 0.5em; text-align: right; width: 1em",
            "margin: 0 .4em 0 1.5em", "padding-left: 1em; text-indent: -1em", "white-space: nowrap"]) expect(wvCslStyle(s), s).to.equal(s);
        expect(wvCslStyle("font-variant:small-caps;")).to.equal("font-variant: small-caps");
    });
    it("any other name, and a value that is not plain, is left out", () => {
        for (const s of ["background: url(https://example.org/x)", "position: fixed", "margin: calc(1px)", "width: 1px/**/", "font-style: \\69talic", "baseline", "", "width:" + "1".repeat(80)]) expect(wvCslStyle(s), s).to.equal("");
        expect(wvCslStyle("position: fixed; font-weight: bold; -moz-binding: x")).to.equal("font-weight: bold");
        expect(wvCslStyle(null)).to.equal("");
    });
    it("the style's classes and the title marks only", () => {
        expect(wvCslClass("csl-entry wv-refs-url nocase x csl-left-margin")).to.equal("csl-entry nocase csl-left-margin");
        expect(wvCslClass(undefined)).to.equal("");
    });
    it("the nodecor mark is kept", () => expect(wvCslClass("csl-entry nodecor")).to.equal("csl-entry nodecor"));
});

describe("lib/csl-html — wvStyleHref()", () => {
    it("a DOI's address a citation style escaped twice is escaped once; one escaped once, and any other address, stay", () => {
        for (const [href, want] of [["https://doi.org/10.1002/a%253C1::b%253E3.0.co;2-%2523", "https://doi.org/10.1002/a%3C1::b%3E3.0.co;2-%23"],
            ["http://dx.doi.org/10.1/a%253fb", "http://dx.doi.org/10.1/a%3fb"],
            ["https://doi.org/10.1002/a%3C1::b%3E3.0.co;2-%23", "https://doi.org/10.1002/a%3C1::b%3E3.0.co;2-%23"],
            ["https://doi.org/10.1/50%25off", "https://doi.org/10.1/50%25off"],
            ["https://doi.org/10.1017/jfm.2020.1", "https://doi.org/10.1017/jfm.2020.1"],
            ["https://example.org/a%2520b", "https://example.org/a%2520b"], ["https://example.org/?u=https://doi.org/10.1/a%2523", "https://example.org/?u=https://doi.org/10.1/a%2523"],
            ["", ""]]) expect(wvStyleHref(href), href).to.equal(want);
    });
});
