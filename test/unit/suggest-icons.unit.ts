// Node-tier unit tests for src/lib/suggest-icons.ts: what the Suggested tab is based on has its own icon, on the button and in the
// middle of the map; one paper has none, it is a dot (the in-Zotero guard is test/suggested.spec.js).
import { expect } from "chai";
import { WV_SG_ICONS, wvSgIconOf, wvSgIconsCSS } from "../../src/lib/suggest-icons";
import { WV_SG_KINDS } from "../../src/modules/suggested-base";
import type { WvSgBase } from "../../src/modules/suggested-base";

const libOf = (lib: number) => (lib === 1 ? "library" : lib === 7 ? "library-group" : "") as "library" | "library-group" | "";
const icon = (b: Partial<WvSgBase>) => wvSgIconOf({ kind: "library", lib: 1, ...b } as WvSgBase, libOf);

describe("lib/suggest-icons — what the suggestions are based on has its own icon", () => {
    it("each kind of base its own; a group's library another than My Library", () => {
        expect([icon({}), icon({ lib: 7 }), icon({ kind: "collection", key: "A" }), icon({ kind: "collections", keys: ["A", "B"] }), icon({ kind: "search", key: "A" }), icon({ kind: "tag", tag: "foam" }), icon({ kind: "recent", days: 30 }), icon({ kind: "note", key: "A" }), icon({ kind: "person", id: "p" })])
            .to.deep.equal(["library", "library-group", "collection", "collection", "search", "tag", "recent", "note", "person"]);
    });
    it("papers: several have one; ONE has none, with those linked to it or alone", () => {
        expect([icon({ kind: "items", keys: ["A", "B"] }), icon({ kind: "items", keys: ["A"] }), icon({ kind: "items", keys: ["A"], alone: true })]).to.deep.equal(["papers", "", ""]);
    });
    it("a library that is gone still has a library's", () => { expect(icon({ lib: 99 })).to.equal("library"); });
    it("no kind of base is without, and each icon has its picture: light and dark, or in a color of the page", () => {
        for (const kind of WV_SG_KINDS) expect(WV_SG_ICONS, kind).to.include(icon({ kind, keys: ["A", "B"] }));
        const css = wvSgIconsCSS(".x > i");
        for (const k of WV_SG_ICONS) {
            const own = css.split("\n").filter((l) => l.includes(`.x > i[data-kind="${k}"]`));
            expect(own.length === 2 ? /prefers-color-scheme: dark/.test(own[1]) && own[1].includes("/dark/") && own[0].includes("/light/") : own.length === 1 && own[0].includes("-moz-context-properties: fill") && !own[0].includes("/light/"), k).to.equal(true);
        }
    });
});
