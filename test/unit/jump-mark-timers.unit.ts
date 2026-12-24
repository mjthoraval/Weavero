// The jump mark's two clear timers on a PDF view, run for real in Node on a fake
// clock (code review of trial1202, 2026-12-04):
//  - the outline / bookmark flash (reader-panels.ts _wvOutlineHighlightInPlace)
//    cancels its timer on the clock that set it (wvTimeout -> wvClearTimeout),
//    never on Zotero.getMainWindow()'s clearTimeout;
//  - each timer clears only the mark it drew: a citation click within the outline
//    mark's 5 s kept its mark 2 s, and the reverse;
//  - the reader teardown (reader.ts _wvReaderUnwireInternals) takes a mark still
//    showing with its timer: a disable within 5 s left Zotero's mark for good.
import { expect } from "chai";

/* eslint-disable @typescript-eslint/no-explicit-any */
const G: any = globalThis;
const saved: Record<string, any> = {};
const STUBS = ["PathUtils", "IOUtils", "Zotero", "Components", "Services", "setTimeout", "clearTimeout"];
let readerMethods: any, readerPanelsMethods: any, wvJumpMarkSig: any;

/** A clock that runs only when told: both the sandbox's (global) and the view's. */
let now = 0;
let nextId = 1;
const timers = new Map<number, { fn: () => void; at: number }>();
const fakeSet = (fn: () => void, ms: number) => { const id = nextId++; timers.set(id, { fn, at: now + (ms || 0) }); return id; };
const fakeClear = (id: any) => { timers.delete(id); };
function advance(to: number) {
    for (;;) {
        let due: [number, { fn: () => void; at: number }] | null = null;
        for (const e of timers) if (e[1].at <= to && (!due || e[1].at < due[1].at)) due = e;
        if (!due) break;
        timers.delete(due[0]);
        now = due[1].at;
        due[1].fn();
    }
    now = to;
}
let mainClears = 0;

function mkPlugin(): any {
    class P {}
    Object.defineProperties(P.prototype, readerPanelsMethods);
    Object.defineProperties(P.prototype, readerMethods);
    const p: any = new (P as any)();
    p._wvOutlineLiveLayer = () => null;
    return p;
}

/** A PDF view as the reader has it: page 0 rendered, a stock _highlightPosition. */
function mkView(): any {
    const iwin: any = {
        setTimeout: fakeSet, clearTimeout: fakeClear,
        PDFViewerApplication: { pdfViewer: { _pages: [{ viewport: {}, div: {}, renderingState: 3 }] } },
    };
    const v: any = { _iframeWindow: iwin, _highlightedPosition: null, renders: 0, drawn: [] };
    // `drawn`: the pages of each render, "all" for a render of every page.
    v._render = function (pages?: number[]) { this.renders++; this.drawn.push(pages ? Array.from(pages) : "all"); };
    v._highlightPosition = function (pos: any) { this._highlightedPosition = pos; };
    return v;
}

const OUTLINE = [[50, 700, 300, 712]];
const CITATION = { pageIndex: 0, rects: [[60, 100, 280, 140]] };

describe("modules/reader + reader-panels -- the jump mark's clear timers (review 2026-12-04)", function () {
    before(async () => {
        for (const k of STUBS) saved[k] = G[k];
        G.PathUtils = { join: (...a: string[]) => a.join("/") };
        G.IOUtils = {};
        G.Zotero = { debug: () => {}, getMainWindow: () => ({ setTimeout: fakeSet, clearTimeout: () => { mainClears++; } }), Prefs: { get: () => undefined } };
        G.Components = {}; G.Services = {};
        ({ readerMethods } = await import("../../src/modules/reader"));
        ({ readerPanelsMethods } = await import("../../src/modules/reader-panels"));
        ({ wvJumpMarkSig } = await import("../../src/modules/constants"));
    });

    after(() => {
        for (const k of STUBS) { if (saved[k] === undefined) delete G[k]; else G[k] = saved[k]; }
    });

    beforeEach(() => {
        now = 0; timers.clear(); mainClears = 0;
        G.setTimeout = fakeSet; G.clearTimeout = fakeClear;
    });

    afterEach(() => { G.setTimeout = saved.setTimeout; G.clearTimeout = saved.clearTimeout; });

    it("the mark's signature: by value, page and rects", () => {
        expect(wvJumpMarkSig(null)).to.equal("");
        expect(wvJumpMarkSig({ pageIndex: 0, rects: [[1, 2, 3, 4]] })).to.equal(wvJumpMarkSig({ pageIndex: 0, rects: [[1, 2, 3, 4]] }));
        expect(wvJumpMarkSig({ pageIndex: 0, rects: [[1, 2, 3, 4]] })).to.not.equal(wvJumpMarkSig({ pageIndex: 1, rects: [[1, 2, 3, 4]] }));
    });

    it("two outline jumps: the first timer is cancelled on its own clock, never the main window's", () => {
        const p = mkPlugin(), v = mkView();
        v._wvHlSeq = 1;
        p._wvOutlineHighlightInPlace(v, 0, OUTLINE, 1);
        expect(timers.size).to.equal(1);
        advance(1000);
        v._wvHlSeq = 2;
        p._wvOutlineHighlightInPlace(v, 0, [[50, 600, 300, 612]], 2);
        expect(mainClears, "Zotero.getMainWindow().clearTimeout called").to.equal(0);
        expect(timers.size, "the first clear timer cancelled").to.equal(1);
    });

    // a33f5edda (MJT 2026-12-04): until then 2 s.
    it("an outline or bookmark jump's mark stays 5 s", () => {
        const p = mkPlugin(), v = mkView();
        v._wvHlSeq = 1;
        p._wvOutlineHighlightInPlace(v, 0, OUTLINE, 1);
        advance(5000 - 1);
        expect(v._highlightedPosition, "still there just before 5 s").to.not.equal(null);
        advance(5000 + 1);
        expect(v._highlightedPosition, "then gone").to.equal(null);
    });

    it("outline jump, then a citation click 3 s later: the outline's timer leaves the citation's mark", () => {
        const p = mkPlugin(), v = mkView();
        p._wvEnsureResettableHighlight(v);
        v._wvHlSeq = 1;
        p._wvOutlineHighlightInPlace(v, 0, OUTLINE, 1);
        advance(3000);
        v._highlightPosition(CITATION);
        advance(5000 + 1);
        expect(v._highlightedPosition, "the citation's mark still there at 5 s").to.equal(CITATION);
        advance(8000 + 1);
        expect(v._highlightedPosition, "gone at its own 5 s").to.equal(null);
    });

    it("citation click, then an outline jump 3 s later: the citation's timer leaves the outline's mark", () => {
        const p = mkPlugin(), v = mkView();
        p._wvEnsureResettableHighlight(v);
        v._highlightPosition(CITATION);
        advance(3000);
        v._wvHlSeq = 1;
        p._wvOutlineHighlightInPlace(v, 0, OUTLINE, 1);
        advance(5000 + 1);
        expect(wvJumpMarkSig(v._highlightedPosition), "the outline's mark still there at 5 s").to.equal(wvJumpMarkSig({ pageIndex: 0, rects: OUTLINE }));
        advance(8000 + 1);
        expect(v._highlightedPosition, "gone at its own 5 s").to.equal(null);
    });

    // Zotero's right-click (pdf-view.js _handlePointerDown, button 2) sets the
    // position to null and returns without _render(): the mark stays drawn, and
    // only the timer's redraw takes it off (review of e9cc22d8, 2026-12-04).
    it("citation click, then a right-click: the timer still draws the page again at 5 s", () => {
        const p = mkPlugin(), v = mkView();
        p._wvEnsureResettableHighlight(v);
        v._highlightPosition(CITATION);
        advance(1000);
        v._highlightedPosition = null;   // the right-click, no render
        const renders = v.renders;
        advance(5000 + 1);
        expect(v.renders, "drawn again without the mark").to.be.above(renders);
        expect(timers.size, "no timer left").to.equal(0);
    });

    it("outline jump, then a right-click: the outline's timer still paints the mark away at 5 s", () => {
        const p = mkPlugin(), v = mkView();
        const painted: any[] = [];
        const paint = p._wvOutlinePaint;
        p._wvOutlinePaint = function (pv: any, page: number, pos: any) { painted.push(pos); return paint.call(this, pv, page, pos); };
        v._wvHlSeq = 1;
        p._wvOutlineHighlightInPlace(v, 0, OUTLINE, 1);
        advance(1000);
        v._highlightedPosition = null;   // the right-click, no render
        painted.length = 0;
        advance(5000 + 1);
        expect(painted, "the layer drawn again without the mark").to.deep.equal([null]);
        expect(v._wvHlPage).to.equal(null);
    });

    // Pre-merge review 2026-12-04: the outline paint refreshes only its own page, so a
    // citation's mark on another page stayed drawn after its 5 s, until an unrelated
    // render (the citation's timer saw "not mine" and drew nothing).
    it("citation click on page 1, then an outline jump on page 2: the citation's timer erases page 1 only", () => {
        const p = mkPlugin(), v = mkView();
        v._iframeWindow.PDFViewerApplication.pdfViewer._pages.push({ viewport: {}, div: {}, renderingState: 3 });
        p._wvEnsureResettableHighlight(v);
        v._highlightPosition(CITATION);
        advance(1000);
        v._wvHlSeq = 1;
        p._wvOutlineHighlightInPlace(v, 1, OUTLINE, 1);
        const outline = v._highlightedPosition;
        v.drawn.length = 0;
        advance(5000 + 1);
        expect(v.drawn, "the citation's page drawn again, the outline's left alone").to.deep.equal([[0]]);
        expect(v._highlightedPosition, "the outline's mark kept").to.equal(outline);
    });

    it("both marks on one page: the citation's timer draws nothing (the outline's paint covered it)", () => {
        const p = mkPlugin(), v = mkView();
        p._wvEnsureResettableHighlight(v);
        v._highlightPosition(CITATION);
        advance(1000);
        v._wvHlSeq = 1;
        p._wvOutlineHighlightInPlace(v, 0, OUTLINE, 1);
        v.drawn.length = 0;
        advance(5000 + 1);
        expect(v.drawn).to.deep.equal([]);
    });

    it("a citation mark across two pages, an outline jump on the second: only the first page drawn again", () => {
        const p = mkPlugin(), v = mkView();
        v._iframeWindow.PDFViewerApplication.pdfViewer._pages.push({ viewport: {}, div: {}, renderingState: 3 });
        p._wvEnsureResettableHighlight(v);
        v._highlightPosition({ pageIndex: 0, rects: [[60, 40, 280, 60]], nextPageRects: [[60, 700, 280, 740]] });
        advance(1000);
        v._wvHlSeq = 1;
        p._wvOutlineHighlightInPlace(v, 1, OUTLINE, 1);
        v.drawn.length = 0;
        advance(5000 + 1);
        expect(v.drawn).to.deep.equal([[0]]);
    });

    it("a disable while a mark shows: the teardown takes the mark with its timer", () => {
        const p = mkPlugin(), v = mkView();
        const stock = v._highlightPosition;
        p._wvEnsureResettableHighlight(v);
        v._highlightPosition(CITATION);
        const renders = v.renders;
        advance(1000);
        p._wvReaderUnwireInternals({ _internalReader: { _primaryView: v } });
        expect(v._highlightPosition, "the stock method back").to.equal(stock);
        expect(v._highlightedPosition, "the mark gone").to.equal(null);
        expect(v.renders, "drawn again without it").to.be.above(renders);
        expect(timers.size, "no timer left").to.equal(0);
    });
});
