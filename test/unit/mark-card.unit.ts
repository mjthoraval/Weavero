// The card on the mark beside an author's name, as the popup's HTML (modules/mark-card.ts, markcard361, 2026-12-30). Invented names.
import { afterEach, beforeEach, describe, it } from "mocha";
import { assert } from "chai";
import { markCardMethods, wvMarkCardHtml } from "../../src/modules/mark-card";

const LOOK = { dark: false, font: "sans-serif", size: 13, ink: "#111111", faint: "#777777", max: 372, measure: (s: string) => s.length * 6.5 };
const many = (n: number) => Array.from({ length: n }, (_, i) => "Alice Lostrel" + (i + 10));

describe("the card of an author's mark, as HTML", () => {
    const g = globalThis as { Localization?: unknown; Zotero?: unknown };
    let wasL: unknown, wasZ: unknown;
    // The two sentences, in a form of the test's own: `with|<names>|<how many more>`.
    beforeEach(() => {
        wasL = g.Localization; wasZ = g.Zotero;
        g.Zotero = { debug() {} };
        g.Localization = class {
            formatMessagesSync(ids: Array<{ id: string; args: { names?: string; n?: number } | null }>) {
                return ids.map(({ args }) => ({ value: "with|" + (args?.names ?? "") + "|" + (args?.n ?? 0), attributes: null }));
            }
        };
    });
    afterEach(() => { g.Localization = wasL; g.Zotero = wasZ; });

    it("writes the paper's text as text", () => {
        const { content } = wvMarkCardHtml({ mark: "<1>", parts: [{ t: 'A & B <img src=x onerror="y">' }], shared: ["<b>Mirov</b>"] }, LOOK);
        assert.notMatch(content, /<img|<b>|<1>/);
        assert.include(content, "&#60;img src=x onerror=&#34;y&#34;&#62;");
    });

    it("makes a link of a web or mail address only", () => {
        const of = (url: string) => wvMarkCardHtml({ mark: "*", parts: [{ t: "E-mail: " }, { t: "a@b.example", url }], shared: null }, LOOK).content;
        assert.include(of("mailto:a@b.example"), '<a href="mailto:a@b.example">a@b.example</a>');
        assert.notInclude(of("javascript:alert(1)"), "<a");
        assert.notInclude(of("file:///etc/x"), "<a");
    });

    it("names those who share the mark, and says nothing when nobody does or it is not known", () => {
        assert.include(wvMarkCardHtml({ mark: "1", parts: [{ t: "X" }], shared: ["Boris Mirov"] }, LOOK).content, "with|Boris Mirov|0");
        for (const shared of [null, []]) assert.notInclude(wvMarkCardHtml({ mark: "1", parts: [{ t: "X" }], shared }, LOOK).content, "also");
    });

    it("stops a long list of names at three lines and counts the rest, never one", () => {
        for (let n = 1; n < 40; n++) {
            const m = /with\|([^|]*)\|(\d+)/.exec(wvMarkCardHtml({ mark: "1", parts: [{ t: "X" }], shared: many(n) }, LOOK).content);
            assert.isOk(m);
            const shown = m![1].split(", ").length, more = Number(m![2]);
            assert.equal(shown + more, n);
            assert.notEqual(more, 1, n + " names");
            assert.isAtMost(LOOK.measure("with|" + m![1] + "|" + more), 3 * 352, n + " names");
        }
    });

    it("is as wide as its text and never wider than drawn", () => {
        assert.isBelow(wvMarkCardHtml({ mark: "1", parts: [{ t: "Short" }], shared: null }, LOOK).width, 100);
        assert.equal(wvMarkCardHtml({ mark: "1", parts: [{ t: "Long ".repeat(60) }], shared: null }, LOOK).width, 372);
    });

    it("a popup that cannot be made leaves Zotero's own whole, and no sheet behind", () => {
        const gc = globalThis as { Components?: unknown }, was = gc.Components, sheets: unknown[] = [];
        const el = () => ({ getContext: () => null, setAttribute() {}, append() {}, appendChild() {} });
        const doc = { documentElement: { appendChild: (x: unknown) => sheets.push(x) }, head: { appendChild: (x: unknown) => sheets.push(x) }, body: null, getElementById: () => null, createElement: el, createElementNS: el };
        const reader = { itemID: 1, _iframeWindow: { document: doc, getComputedStyle: () => null, matchMedia: () => null } };
        const swap = (cloneInto: () => object) => {
            gc.Components = { utils: { waiveXrays: (x: unknown) => x, unwaiveXrays: (x: unknown) => x, cloneInto } };
            const popup: Record<string, unknown> = { type: "internal-link", rect: [1, 2, 3, 4], position: { pageIndex: 0, rects: [] }, destinationPosition: { pageIndex: 0, rects: [] }, image: "blob:x" };
            const me = { _wvRefsOn: () => true, _wvPref: () => true, _wvMarkCardOf: () => ({ mark: "1", parts: [{ t: "University of Aldmere" }], shared: null }) };
            return { did: (markCardMethods._wvMarkCardSwap.value as (r: unknown, v: unknown, p: unknown) => boolean).call(me, reader, {}, popup), popup };
        };
        try {
            const bad = swap(() => { throw new Error("no clone"); });
            assert.isFalse(bad.did);
            assert.deepEqual(bad.popup, { type: "internal-link", rect: [1, 2, 3, 4], position: { pageIndex: 0, rects: [] }, destinationPosition: { pageIndex: 0, rects: [] }, image: "blob:x" });
            assert.lengthOf(sheets, 0);
            const good = swap(() => ({}));
            assert.isTrue(good.did);
            assert.equal(good.popup.type, "footnote");
            assert.sameMembers(Object.keys(good.popup), ["type", "rect", "position", "content", "css", "ref"]);
        }
        finally { gc.Components = was; }
    });
});
