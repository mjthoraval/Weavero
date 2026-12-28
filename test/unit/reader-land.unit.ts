import { assert } from "chai";

// modules/reader-land.ts on an invented view: which of two openings wins, and what a landing takes for a move.
type Any = any;
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

describe("landing in a PDF (modules/reader-land.ts)", function () {
    this.timeout(15000);
    const G = globalThis as Any, kept: Any = {}, NAMES = ["Zotero", "Components"];
    let methods: Any, tabs: Any[];
    const plugin = (more?: Any) => Object.defineProperties({ _wvLandMs: 3000, _wvReaderMarkNav() {}, ...more }, methods);
    before(async () => {
        for (const k of NAMES) kept[k] = G[k];
        tabs = [{ data: { itemID: 5 } }];
        G.Zotero = { debug() {}, Reader: { _readers: [] }, getMainWindows: () => [{ closed: false, Zotero_Tabs: { _tabs: tabs } }] };
        G.Components = { utils: { unwaiveXrays: (x: Any) => x } };
        methods = (await import("../../src/modules/reader-land")).readerLandMethods;
    });
    after(() => { for (const k of NAMES) if (kept[k] === undefined) delete G[k]; else G[k] = kept[k]; });

    // The older one looks at 0, 100, ... ms, the newer at 60, 160, ...: the reader comes just before the newer's look, or the older's.
    for (const comes of [545, 585]) {
        it("a tab opened twice before its reader is there, which comes at " + comes + " ms: the last one asked for gets it, alone", async () => {
            G.Zotero.Reader._readers = [];
            const p = plugin(), got: string[] = [], ask = async (n: string) => { got.push(n + ((await p._wvReaderOpened(undefined, 5)) ? " lands" : " let go")); };
            const a = ask("first");
            setTimeout(() => G.Zotero.Reader._readers.push({ itemID: 5 }), comes);
            await wait(60);
            await Promise.all([a, ask("second")]);
            assert.sameMembers(got, ["first let go", "second lands"]);
        });
    }
    it("two items opened: each gets its own reader", async () => {
        G.Zotero.Reader._readers = [{ itemID: 5 }, { itemID: 6 }];
        const p = plugin(), got = await Promise.all([p._wvReaderOpened(undefined, 5), p._wvReaderOpened(undefined, 6)]);
        assert.deepEqual(got.map((r: Any) => r.itemID), [5, 6]);
    });

    /** Ten pages of 600 x 800 in a window of 700 x 900, side by side (`across`) or one under the other. */
    function view(across: boolean) {
        const box: Any = { clientWidth: 700, clientHeight: 900, t: 0, l: 0, sw: across ? 6200 : 700, sh: across ? 836 : 8200,
            get scrollTop() { return this.t; }, set scrollTop(v) { this.t = Math.max(0, Math.min(v, Math.max(0, this.sh - 900))); },
            get scrollLeft() { return this.l; }, set scrollLeft(v) { this.l = Math.max(0, Math.min(v, this.sw - 700)); } };
        const pages = Array.from({ length: 10 }, (_, i) => ({ div: { offsetTop: across ? 18 : 18 + i * 810, offsetLeft: across ? 18 + i * 610 : 50, clientLeft: 0, clientWidth: 600, offsetHeight: 800 },
            viewport: { scale: 1, rotation: 0, viewBox: [0, 0, 600, 800] } }));
        const w: Any = { document: { getElementById: () => box }, addEventListener() {}, removeEventListener() {}, PDFViewerApplication: { pdfViewer: { _pages: pages, pagesPromise: Promise.resolve() } } };
        return { box, pages, pv: { _iframeWindow: w, initializedPromise: undefined as unknown, _lastNavigationTime: 1 } };
    }
    const to = { pageIndex: 6, rect: [72, 500, 300, 512] };

    it("pages side by side: the page comes, shown whole; one under the other: the sideways place stays", () => {
        const h = view(true), v = view(false);
        assert.isTrue(plugin()._wvOutlineScrollToRect(h.pv, 6, to.rect));
        assert.strictEqual(h.box.scrollLeft, h.pages[6]!.div.offsetLeft - 50);
        assert.isTrue(plugin()._wvOutlineScrollToRect(v.pv, 6, to.rect));
        assert.deepEqual([v.box.scrollTop, v.box.scrollLeft], [18 + 6 * 810 + 288 - 225, 0]);
    });
    it("Zotero puts its own page back sideways alone while it starts: landed again, with its mark and a Back point", async () => {
        const h = view(true), marks: number[] = [], backs: number[] = [];
        h.pv.initializedPromise = wait(30).then(() => { h.box.scrollLeft = 0; });
        const p = plugin({ _wvReaderMarkNav() { backs.push(h.box.scrollLeft); } });
        assert.isTrue(await p._wvReaderLand({ _isTabClosed: false }, to, () => marks.push(h.box.scrollLeft), { view: h.pv }));
        const at = h.pages[6]!.div.offsetLeft - 50;
        assert.strictEqual(h.box.scrollLeft, at);
        assert.deepEqual(marks, [at, at], "marked at the first landing, and again when it had to move the view");
        assert.deepEqual(backs, [0, 0], "a Back point from each place left");
    });
    it("nothing moved it meanwhile: one mark, one Back point", async () => {
        const h = view(true);
        let marks = 0, backs = 0;
        await plugin({ _wvReaderMarkNav() { backs++; } })._wvReaderLand({ _isTabClosed: false }, to, () => { marks++; }, { view: h.pv });
        assert.deepEqual([marks, backs], [1, 1]);
    });
    it("a point at 0 names a height alone: zoomed in on the right, the view stays there", () => {
        const v = view(false);
        for (const g of v.pages) { g.div.clientWidth = 1800; g.div.offsetLeft = 18; g.viewport.scale = 3; }
        v.box.sw = 1836; v.box.scrollLeft = 900;
        plugin()._wvOutlineScrollToRect(v.pv, 2, [0, 500, 0, 500]);
        assert.strictEqual(v.box.scrollLeft, 900);
    });
});
