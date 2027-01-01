import { expect } from "chai";
import { wvPinClamped, wvPinFit, wvPinKeep, wvPinLate, PinMark } from "../../src/lib/pin-mark";

// MJT 2026-12-27, "I cannot scroll up anymore while pinned": the pane read then (scrollTop 1752, 908 px high, the spacer 2660,
// Zotero's floor 2387.7).
describe("lib/pin-mark -- a clamp of the layout, or the user's scroll", () => {
    const was: PinMark = { st: 1752, h: 908, min: 2660 };
    /** Zotero's scroll handler: the spacer at the view's bottom. */
    const up = (px: number, from = was): PinMark => ({ st: from.st - px, h: from.h, min: from.st - px + from.h });
    const end = (m: PinMark) => m.min - m.h;
    it("a scroll up of any step, with the spacer cut to it, is the user's", () => {
        for (const px of [1.2, 2, 3, 17, 60, 100, 272]) expect(wvPinClamped(up(px), end(up(px)), was), px + " px").to.equal(false);
    });
    it("a taller scroller at the range's end is a clamp; a scroll further than it grew is the user's", () => {
        const taller = { st: 1735, h: 925, min: 2660 };
        expect(wvPinClamped(taller, 1735, was)).to.equal(true);
        const both = { st: 1695, h: 925, min: 2620 };
        expect(wvPinClamped(both, 1695, was)).to.equal(false);
        // The spacer fitted to the view meanwhile, by a pixel of rounding.
        expect(wvPinClamped({ ...taller, min: 2659.2 }, 1734.2, { ...was, min: 2700 })).to.equal(true);
    });
    it("a range that got shorter with the spacer untouched is a clamp; one that did not end there is a scroll", () => {
        expect(wvPinClamped({ st: 1700, h: 908, min: 0 }, 1700, { ...was, min: 0 })).to.equal(true);
        expect(wvPinClamped({ st: 1700, h: 908, min: 2660 }, 1752, was)).to.equal(false);
        expect(wvPinClamped({ st: 1751.5, h: 908, min: 2659.5 }, 1751.5, was), "less than a pixel").to.equal(false);
    });
    it("heights with a fraction: the end is read from the spacer, not from two rounded numbers", () => {
        // 1500.4 - 500.5: the range ends at 999.9, scrollHeight - clientHeight says 1500 - 501.
        const at: PinMark = { st: 999.9, h: 500.5, min: 1500.4 };
        expect(wvPinClamped({ ...at, st: 998 }, 999, at), "a step of the user's").to.equal(false);
        expect(wvPinClamped({ st: 982.9, h: 517.5, min: 1500.4 }, 982, at), "17 px taller").to.equal(true);
    });
    it("up to one pixel is nobody's yet, just over it is", () => {
        const down = (px: number): PinMark => ({ st: was.st - px, h: was.h + px, min: was.min });
        expect(wvPinClamped(down(0.9), was.st - 0.9, was)).to.equal(false);
        expect(wvPinClamped(down(1.1), was.st - 1.1, was)).to.equal(true);
    });
    it("Zotero's floor follows what the pinned section needs; its spacer is taken down to it, never put up or on", () => {
        const det = { _minScrollHeight: 2700, _pinnedPaneMinScrollHeight: 2387.7 };
        wvPinFit(det, 2660.4);
        expect(det).to.deep.equal({ _minScrollHeight: 2660.4, _pinnedPaneMinScrollHeight: 2660.4 });
        for (const min of [0, 2600]) {
            det._minScrollHeight = min;
            wvPinFit(det, 2660.4);
            expect(det._minScrollHeight).to.equal(min);
        }
    });
    it("a section asked for: the spacer cut under what it needs goes back; let go, another item, or no spacer: Zotero's cut stands", () => {
        const item = {}, S = { armed: true, asked: item as unknown, need: 2660.4 };
        const after = (min: number, state = S, shown: unknown = item) => { const det = { _minScrollHeight: min }; wvPinKeep(det, state, shown); return det._minScrollHeight; };
        expect(after(2660)).to.equal(2660.4);
        expect(after(2700), "never put down").to.equal(2700);
        expect(after(0), "never put on").to.equal(0);
        expect(after(2660, { ...S, armed: false }), "let go").to.equal(2660);
        expect(after(2660, { ...S, asked: null }), "pinned: Zotero's floor").to.equal(2660);
        expect(after(2660, S, {}), "another item").to.equal(2660);
    });
    it("a section asked for, Zotero's call still open: not moved while the smooth scroll goes, moved once it is there; never after the user's hand", () => {
        const frames: Array<() => void> = [], win = { requestAnimationFrame: (f: () => void) => frames.push(f) };
        let again = 0;
        const S = { late: 0, inputAt: -Infinity, busySince: 100, settle: () => { again++; } };
        const det = { _disableScrollHandler: true };
        expect(wvPinLate(det, S, win, 659, -400)).to.equal(0);
        expect(wvPinLate(det, S, win, 659, -400)).to.equal(0);
        expect(frames.length, "one question at a time").to.equal(1);
        frames[0]();
        expect([again, S.late]).to.deep.equal([1, 0]);
        expect(wvPinLate(det, S, win, 21.3, 0.2), "there, Zotero still counts still frames").to.equal(21);
        expect(wvPinLate(det, { ...S, inputAt: 120 }, win, 21.3, 0.2)).to.equal(0);
        det._disableScrollHandler = false;
        expect(wvPinLate(det, S, win, 258.7, -400), "a goal never reached: Zotero's word").to.equal(259);
        expect(wvPinLate(det, { ...S, inputAt: 120 }, win, 258.7, 0)).to.equal(0);
    });
});
