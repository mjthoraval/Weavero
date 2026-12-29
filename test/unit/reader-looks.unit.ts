// Which previews the switch "Previews on Hover" lets through while it is off (modules/reader-looks.ts): the one asked by the keyboard.
import { expect } from "chai";
import { ReaderLooksMixin } from "../../src/modules/reader-looks";

describe("Previews on Hover, off", () => {
    const g = globalThis as { Components?: unknown }, was = g.Components;
    before(() => { g.Components = { utils: { waiveXrays: (v: unknown) => v } }; });
    after(() => { g.Components = was; });
    const may = (focused: unknown, overlay: unknown, on = false) => ReaderLooksMixin.prototype._wvLooksPreview.call({ _wvPref: () => on } as unknown as ReaderLooksMixin, { _focusedObject: focused } as never, overlay);
    const link = () => ({ type: "internal-link", position: { pageIndex: 2, rects: [[72, 698, 100, 710]] } });

    it("Enter on a link opens its preview: the link itself on Zotero 11, a copy of it on Zotero 10", () => {
        const o = link(), focused = { type: "overlay", object: o };
        expect(may(focused, o), "Zotero 11").to.equal(true);
        expect(may(focused, { ...o, rect: [1, 2, 3, 4], image: "data:" }), "Zotero 10").to.equal(true);
    });
    it("a hover opens none, whatever has the focus", () => {
        expect(may(null, link())).to.equal(false);
        expect(may({ type: "overlay", object: link() }, link()), "another link").to.equal(false);
        expect(may({ type: "annotation", object: link() }, link())).to.equal(false);
        expect(may({ type: "overlay", object: { type: "citation" } }, { type: "citation" }), "neither has a place").to.equal(false);
        expect(may(null, link(), true), "the switch on").to.equal(true);
    });
});
