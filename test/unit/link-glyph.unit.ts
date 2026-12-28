// Node-tier unit tests for src/lib/link-glyph.ts: the glyphs as markup (the element builders need a document).
import { expect } from "chai";
import {
    WV_BACKLINK_ARROW_PATH, WV_BROKENLINK_MARK_PATH, WV_EXTLINK_PATHS, WV_EXTLINK_PATHS_16, WV_HEAD_ARROW, WV_LINK_CHAIN_PATHS,
    WV_LOOPLINK_ARROW_PATH, WV_OUTLINK_ARROW_PATH, WV_PAPER_PATHS, WV_SIDE_ARROW, wvConnHeadBody, wvConnSideBody, wvExternalLinkGlyphUri,
    wvLinkGlyphBody, wvLinkGlyphMarkup, wvLinkGlyphUri, wvLinkHeadBody, wvLinkSideBody, wvLogoUri, wvPaperGlyphUri,
} from "../../src/lib/link-glyph";

const INK = "#123456";
const svgOf = (uri: string) => { expect(uri.startsWith("data:image/svg+xml,")).to.equal(true); return decodeURIComponent(uri.slice(uri.indexOf(",") + 1)); };
const has = (s: string, ...parts: string[]) => { for (const x of parts) expect(s).to.contain(x); expect(s).to.not.contain("undefined"); };

describe("lib/link-glyph — the chain", () => {
    it("at 16 px on the 16 grid, with its arrow", () => {
        has(wvLinkGlyphMarkup(INK, 16), 'width="16" height="16" viewBox="0 0 16 16"', "translate(-1,-1) scale(0.75)", 'stroke-width="1.667"', INK, ...WV_LINK_CHAIN_PATHS);
        has(wvLinkGlyphMarkup(INK, 16, "out"), "scale(0.5)", 'stroke-width="2.5"', WV_HEAD_ARROW.out.head, WV_HEAD_ARROW.out.shaft);
        has(wvLinkGlyphMarkup(INK, 16, true), "scale(0.5)", WV_HEAD_ARROW.in.head, WV_HEAD_ARROW.in.shaft);
        has(wvLinkHeadBody(INK, "out"), WV_HEAD_ARROW.out.head, ...WV_LINK_CHAIN_PATHS);
        has(wvLinkHeadBody(INK, "in"), WV_HEAD_ARROW.in.head);
    });
    it("at another size, and for a loop or a broken link, on the 24 grid", () => {
        const plain = wvLinkGlyphMarkup(INK, 20);
        has(plain, 'width="20" height="20" viewBox="0 0 24 24"', 'stroke-width="2"');
        expect(plain).to.not.contain("scale(");
        for (const [arrow, d] of [["out", WV_OUTLINK_ARROW_PATH], [true, WV_BACKLINK_ARROW_PATH]] as Array<["out" | true, string]>) has(wvLinkGlyphMarkup(INK, 20, arrow), "scale(0.78)", d);
        has(wvLinkGlyphMarkup(INK, 16, "loop"), 'viewBox="0 0 24 24"', WV_LOOPLINK_ARROW_PATH);
        has(wvLinkGlyphMarkup(INK, 16, "broken"), 'viewBox="0 0 24 24"', WV_BROKENLINK_MARK_PATH);
    });
    it("the nodes alone, and the same picture as an address", () => {
        has(wvLinkGlyphBody(INK, "out"), WV_OUTLINK_ARROW_PATH, ...WV_LINK_CHAIN_PATHS);
        expect(svgOf(wvLinkGlyphUri(INK, 16, "out"))).to.equal(wvLinkGlyphMarkup(INK, 16, "out"));
    });
});

describe("lib/link-glyph — the other glyphs", () => {
    it("the external link: its own drawing at 16 px", () => {
        has(svgOf(wvExternalLinkGlyphUri(INK, 16)), 'viewBox="0 0 16 16"', 'stroke-width="1.4"', INK, ...WV_EXTLINK_PATHS_16);
        has(svgOf(wvExternalLinkGlyphUri(INK, 20)), 'viewBox="0 0 24 24"', INK, ...WV_EXTLINK_PATHS);
    });
    it("the paper, and the side navigation's chain, each with its arrow", () => {
        has(svgOf(wvPaperGlyphUri(INK, 20, "out")), 'width="20"', INK, WV_OUTLINK_ARROW_PATH, ...WV_PAPER_PATHS);
        has(svgOf(wvPaperGlyphUri(INK, 20, "in")), WV_BACKLINK_ARROW_PATH);
        for (const a of ["out", "in"] as const) has(wvLinkSideBody(INK, a), "scale(0.573)", WV_SIDE_ARROW[a].shaft, WV_SIDE_ARROW[a].head, ...WV_LINK_CHAIN_PATHS);
    });
    it("Connections: each line stops at its circle", () => {
        const ends = (s: string) => Array.from(s.matchAll(/L([\d.]+),([\d.]+)/g), (m) => [Number(m[1]).toFixed(2), Number(m[2]).toFixed(2)].join(" "));
        expect(ends(wvConnHeadBody(INK))).to.deep.equal(["3.41 3.41", "12.59 3.41", "3.41 12.59", "12.59 12.59"]);
        expect(ends(wvConnSideBody(INK))).to.deep.equal(["4.77 4.77", "15.23 4.77", "4.77 15.23", "15.23 15.23"]);
    });
    it("the logo: its lines in the shown size's pixels", () => {
        has(svgOf(wvLogoUri(16, INK, "#abcdef")), 'width="16"', 'stroke-width="1.95"', INK, "#abcdef", ...WV_LINK_CHAIN_PATHS);
        has(svgOf(wvLogoUri(20, INK, "#abcdef")), 'width="20"', 'stroke-width="1.56"');
    });
});
