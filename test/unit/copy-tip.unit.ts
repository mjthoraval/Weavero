// Node-tier unit tests for src/lib/copy-tip.ts (the Copy As tooltips: what of the copied text
// they show, and when they add the formatting line) -- plain Node via `npm run test:unit`.
import { expect } from "chai";
import { wvCopyTipHead, wvCopyTipSelectHead, wvCslFormatted, wvCopyTipJoin, WV_COPY_TIP_MAX } from "../../src/lib/copy-tip";

describe("copy-tip: the first lines of the copied text", () => {
    it("three lines or fewer: the whole text, nothing left out", () => {
        expect(WV_COPY_TIP_MAX).to.equal(3);
        expect(wvCopyTipHead("Shah2024")).to.deep.equal({ head: "Shah2024", rest: 0 });
        expect(wvCopyTipHead("a\nb\nc")).to.deep.equal({ head: "a\nb\nc", rest: 0 });
        expect(wvCopyTipHead("")).to.deep.equal({ head: "", rest: 0 });
    });
    it("more lines: the first three, and how many are left out", () => {
        expect(wvCopyTipHead("a\nb\nc\nd")).to.deep.equal({ head: "a\nb\nc", rest: 1 });
        const fifty = Array.from({ length: 50 }, (_, i) => "zotero://open/library/items/K" + i).join("\n");
        const r = wvCopyTipHead(fifty);
        expect(r.rest).to.equal(47);
        expect(r.head.split("\n")).to.have.length(3);
        expect(r.head.startsWith("zotero://open/library/items/K0\n")).to.equal(true);
    });
    it("Windows line ends count as one line each", () => {
        expect(wvCopyTipHead("a\r\nb\r\nc\r\nd\r\ne")).to.deep.equal({ head: "a\nb\nc", rest: 2 });
    });
    it("a smaller cap is honoured", () => {
        expect(wvCopyTipHead("a\nb\nc", 1)).to.deep.equal({ head: "a", rest: 2 });
    });
});

describe("copy-tip: the combined Select link", () => {
    const base = "zotero://select/library/items?itemKey=";
    it("three keys or fewer: the link whole", () => {
        expect(wvCopyTipSelectHead(base + "A,B,C")).to.deep.equal({ head: base + "A,B,C", rest: 0 });
        expect(wvCopyTipSelectHead("zotero://select/library/items/R67RRNPR")).to.deep.equal({ head: "zotero://select/library/items/R67RRNPR", rest: 0 });
    });
    it("more keys: cut after the third with an ellipsis, the keys left out counted", () => {
        const keys = Array.from({ length: 50 }, (_, i) => "K" + i).join(",");
        expect(wvCopyTipSelectHead(base + keys)).to.deep.equal({ head: base + "K0,K1,K2,…", rest: 47 });
    });
    it("a collection-scoped link keeps its scope", () => {
        const scoped = "zotero://select/library/collections/ABCD1234/items?itemKey=A,B,C,D";
        expect(wvCopyTipSelectHead(scoped)).to.deep.equal({ head: "zotero://select/library/collections/ABCD1234/items?itemKey=A,B,C,…", rest: 1 });
    });
    it("per-item lines (items in several libraries): the line rule", () => {
        const lines = ["zotero://select/library/items/A", "zotero://select/groups/1/items/B", "zotero://select/library/items/C", "zotero://select/groups/1/items/D"].join("\n");
        expect(wvCopyTipSelectHead(lines)).to.deep.equal({ head: lines.split("\n").slice(0, 3).join("\n"), rest: 1 });
    });
});

describe("copy-tip: does the formatted version differ from the plain one", () => {
    it("italic, bold, superscript, subscript, a link: formatted", () => {
        for (const h of [
            "<i>Soft Matter</i>", "<b>20</b>", "<em>x</em>", "<strong>x</strong>", "x<sup>2</sup>", "H<sub>2</sub>O",
            '<a href="https://doi.org/10.1039/D4SM00145A">https://doi.org/10.1039/D4SM00145A</a>',
            '<div class="csl-entry"><I>Title</I></div>',
        ]) expect(wvCslFormatted(h), h).to.equal(true);
    });
    it("a span with a style (small caps): formatted; a bare span or a class: not", () => {
        expect(wvCslFormatted('<span style="font-variant:small-caps;">Smith</span>')).to.equal(true);
        expect(wvCslFormatted("<span>Smith</span>")).to.equal(false);
        expect(wvCslFormatted('<span class="citeproc-x">Smith</span>')).to.equal(false);
        expect(wvCslFormatted('<span style="">Smith</span>')).to.equal(false);
    });
    it("plain text, entities and a div: not formatted", () => {
        expect(wvCslFormatted("Shah and Driscoll, &#8216;Drop Impact Dynamics of Complex Fluids&#8217;.")).to.equal(false);
        expect(wvCslFormatted('<div class="csl-bib-body"><div class="csl-entry">Shah 2024.</div></div>')).to.equal(false);
        expect(wvCslFormatted("")).to.equal(false);
    });
    it("tag names that only start like a formatting tag do not count", () => {
        expect(wvCslFormatted("<body>x</body>")).to.equal(false);
        expect(wvCslFormatted("<abbr>x</abbr>")).to.equal(false);
        expect(wvCslFormatted("<summary>x</summary>")).to.equal(false);
    });
});

describe("copy-tip: the tooltip assembled", () => {
    const FMT = "Pasted with formatting where the program supports it, otherwise as plain text.";
    it("the text alone", () => {
        expect(wvCopyTipJoin("Shah2024", null, null)).to.equal("Shah2024");
    });
    it("the text, then the count line", () => {
        expect(wvCopyTipJoin("a\nb\nc", "and 47 more", null)).to.equal("a\nb\nc\nand 47 more");
    });
    it("the text, then an empty line and the formatting line", () => {
        expect(wvCopyTipJoin("Shah, P. 2024.", null, FMT)).to.equal("Shah, P. 2024.\n\n" + FMT);
        expect(wvCopyTipJoin("a\nb\nc", "and 2 more", FMT)).to.equal("a\nb\nc\nand 2 more\n\n" + FMT);
    });
    it("a bibliography's trailing line break and Windows line ends are not shown", () => {
        expect(wvCopyTipJoin("Entry one.\r\nEntry two.\r\n", null, FMT)).to.equal("Entry one.\nEntry two.\n\n" + FMT);
    });
    it("nothing to show: no tooltip", () => {
        expect(wvCopyTipJoin("", "and 2 more", FMT)).to.equal("");
        expect(wvCopyTipJoin("  \n", null, null)).to.equal("");
    });
});
