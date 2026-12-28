// Node-tier unit tests for src/lib/row-menu.ts: the order of the Open entries and the separators of the right-click menu
// of a row of papers (the in-Zotero guard is test/row-menu.spec.js).
import { expect } from "chai";
import { wvRowMenuTidy, wvRowOpenOrder } from "../../src/lib/row-menu";

describe("lib/row-menu — wvRowOpenOrder()", () => {
    it("Zotero's default place first, Split View after New Tab", () => {
        expect(wvRowOpenOrder({ external: false, windowFirst: false, split: true })).to.deep.equal(["tab", "split", "window"]);
        expect(wvRowOpenOrder({ external: false, windowFirst: true, split: true })).to.deep.equal(["window", "tab", "split"]);
        expect(wvRowOpenOrder({ external: false, windowFirst: false, split: false })).to.deep.equal(["tab", "window"]);
    });
    it("a file another application opens: one entry, whatever the rest", () => {
        expect(wvRowOpenOrder({ external: true, windowFirst: true, split: true })).to.deep.equal(["external"]);
    });
});

describe("lib/row-menu — wvRowMenuTidy()", () => {
    /** What is left of a menu written as "a||b|": "|" a separator. */
    const left = (s: string): string => {
        const kids: Array<{ localName: string; ch: string; remove(): void }> = [];
        for (const ch of s) {
            const el = { localName: ch === "|" ? "menuseparator" : "menuitem", ch, remove: () => { kids.splice(kids.indexOf(el), 1); } };
            kids.push(el);
        }
        wvRowMenuTidy({ children: kids });
        return kids.map((k) => k.ch).join("");
    };
    it("no separator first, last or doubled; the others stay", () => {
        expect(["|a", "a|", "a||b", "||a|||b|c||", "a|b", "ab", "||", ""].map(left)).to.deep.equal(["a", "a", "a|b", "a|b|c", "a|b", "ab", "", ""]);
    });
});
