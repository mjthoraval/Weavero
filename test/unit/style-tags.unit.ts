// Node-tier unit tests for src/lib/style.ts's tag chips (issue #78 plan §3,
// commit 6): Zotero's tag colours (scss/abstracts/_variables.scss
// $tagColorsLookup) and the selected coloured fill of its tag selector
// (scss/components/_tagSelector.scss `.colored.selected:not(.emoji)`).
import { expect } from "chai";
import { wvTagPaint, wvFilterTagRules, wvFilterTileRules, wvViewIdSel, wvViewIdsCss } from "../../src/lib/style";

describe("lib/style -- wvTagPaint() (Zotero's tag colour tokens)", () => {
    const rows: Array<[unknown, string | null]> = [
        ["#ff6666", "var(--tag-red-opaque, #ff6666)"],
        ["#FF8C19", "var(--tag-orange-opaque, #ff8c19)"],
        ["#999999", "var(--tag-gray-opaque, #999999)"],
        ["#5fb236", "var(--tag-green-opaque, #5fb236)"],
        ["#009980", "var(--tag-teal-opaque, #009980)"],
        ["#2ea8e5", "var(--tag-blue-opaque, #2ea8e5)"],
        ["#576dd9", "var(--tag-indigo-opaque, #576dd9)"],
        ["#a28ae5", "var(--tag-purple-opaque, #a28ae5)"],
        ["#a6507b", "var(--tag-plum-opaque, #a6507b)"],
        // A colour outside the palette (an older client, an API write): as it is.
        ["#123456", "#123456"],
        ["#abc", "#abc"],
        // Anything that is not a hex colour never reaches a style.
        ["red", null],
        ["#ff6666;background:url(x)", null],
        ["", null],
        [null, null],
        [undefined, null],
        [42, null],
    ];
    for (const [input, want] of rows) {
        it(JSON.stringify(input) + " -> " + JSON.stringify(want), () => {
            expect(wvTagPaint(input)).to.equal(want);
        });
    }
});

describe("lib/style -- wvFilterTagRules() (the coloured tag chips)", () => {
    it("draws the dot for non-emoji coloured tags only, from --wv-tag-color by background-color", () => {
        const css = wvFilterTagRules("").join("\n");
        expect(css).to.include(".wv-filter-opt.wv-filter-tag-colored{font-weight:600;}");
        expect(css).to.match(/\.wv-filter-tag-colored:not\(\.wv-filter-tag-emoji\)::before\{[^}]*background-color:var\(--wv-tag-color,currentColor\)/);
        expect(css).not.to.match(/[{;]background:var\(--wv-tag-color/, "a synced colour is never in a background shorthand");
    });

    it("fills a SELECTED coloured chip with its colour, text and ring in --color-background (Zotero's tag selector)", () => {
        const css = wvFilterTagRules("#p").join("\n");
        const sel = '#p .wv-filter-opt.wv-filter-tag-colored[data-selected="true"]:not(.wv-filter-tag-emoji)';
        expect(css).to.include(sel + "{background-color:var(--wv-tag-color,currentColor);");
        expect(css).to.include("color:var(--color-background,Canvas)");
        expect(css).to.include(sel + "::before{border-color:var(--color-background,Canvas);}");
        expect(css).to.include(sel + ":hover{");
    });

    it("an emoji tag keeps the tile's own selection (Zotero: .selected:not(.emoji))", () => {
        const css = wvFilterTagRules("").join("\n");
        expect(css).not.to.match(/wv-filter-tag-emoji\[data-selected/);
        for (const rule of css.split("\n").filter((r) => r.includes("[data-selected"))) {
            expect(rule).to.include(":not(.wv-filter-tag-emoji)");
        }
    });

    it("the selected fill out-ranks the tile set's dark selection, written the same way", () => {
        const tagCls = wvFilterTagRules("", "class");
        expect(tagCls.some((r) => r.startsWith(':root.wv-ui-dark .wv-filter-opt.wv-filter-tag-colored[data-selected="true"]'))).to.equal(true);
        const tileCls = wvFilterTileRules("", "class");
        expect(tileCls.some((r) => r.startsWith(":root.wv-ui-dark "))).to.equal(true);
        const tagMedia = wvFilterTagRules("#q", "media").join("\n");
        expect(tagMedia).to.match(/@media \(prefers-color-scheme: dark\)\{#q \.wv-filter-opt\.wv-filter-tag-colored\[data-selected="true"\]/);
        expect(wvFilterTagRules("", "none").join("\n")).not.to.include("wv-ui-dark");
        expect(wvFilterTagRules("", "none").join("\n")).not.to.include("@media");
    });
    it("the tiles' dark selection: by the media query, or not at all", () => {
        const media = wvFilterTileRules("", "media").join("\n"), none = wvFilterTileRules("", "none").join("\n");
        expect(media).to.include("@media (prefers-color-scheme: dark){.wv-filter-opt[data-selected=\"true\"]{");
        expect(media).not.to.include("wv-ui-dark");
        expect(none).not.to.include("wv-ui-dark");
        expect(none).not.to.include("@media");
    });
});

describe("lib/style -- the library view's ids in every library tab", () => {
    it("an id becomes a list of its three forms; a longer id is left alone; a table's rows are kept out", () => {
        expect(wvViewIdSel("zotero-items-tree")).to.equal('#zotero-items-tree, [id^="zotero-items-tree-tab-"], #zotero-items-tree-zotero-pane');
        expect(wvViewIdsCss("#zotero-items-tree .x{}")).to.equal(':is(#zotero-items-tree,[id^="zotero-items-tree-tab-"],#zotero-items-tree-zotero-pane) .x{}');
        expect(wvViewIdsCss("#collection-tree{}")).to.equal(':is(#collection-tree,[id^="collection-tree-tab-"]:not(.row),#collection-tree-zotero-pane){}');
        expect(wvViewIdsCss("#zotero-items-tree-other{}")).to.equal("#zotero-items-tree-other{}");
    });
});
