// Node-tier unit test: the drawing of Look Up Online (rhead142, lib/lookup-glyph.ts) is a whole SVG in the text's colour, with
// Zotero's two paths as they are and the gap round the magnifier.
import { expect } from "chai";
import { WV_GLOBE_PATH, WV_LOOKUP_ICON, WV_LOOKUP_MAG_PATH } from "../../src/lib/lookup-glyph";

describe("lib/lookup-glyph", () => {
    it("a 16-px SVG: the globe behind its mask, the magnifier over it, both context-fill", () => {
        const head = "data:image/svg+xml,";
        expect(WV_LOOKUP_ICON.startsWith(head)).to.equal(true);
        const svg = decodeURIComponent(WV_LOOKUP_ICON.slice(head.length));
        expect(svg).to.include('viewBox="0 0 16 16"');
        expect(svg.indexOf(WV_GLOBE_PATH)).to.be.above(0);
        expect(svg.indexOf(WV_LOOKUP_MAG_PATH)).to.be.above(svg.indexOf(WV_GLOBE_PATH));
        expect(svg.match(/fill="context-fill"/g)).to.have.length(2);
        expect(svg.match(/mask="url\(#gap\)"/g)).to.have.length(1);
        expect(WV_LOOKUP_ICON).to.not.match(/["<>#]/);
    });
});
