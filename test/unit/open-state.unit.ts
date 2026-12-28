// Node-tier unit tests for src/lib/open-state.ts: where a document is open, which
// button that marks, which place a click reaches and what the tooltip says (the
// in-Zotero guards are test/open-state.spec.js and test/refs-open-state.spec.js).
// Design: work/open-state-2026-12-05.md, sections 1-3.
import { expect } from "chai";
import { wvOpenPick, wvOpenSplitPick, wvOpenMarkOf, wvOpenMarkAttr, wvOpenTipArgs, wvOpenTitle, wvOpenPlaceName, wvOpenRenameNext, wvOpenScheduleReplaces, WvOpenPlace, WV_OPEN_TITLE_MAX, WV_OPEN_RENAME_TRIES } from "../../src/lib/open-state";

/** A place with defaults: a tab of the host window, loaded, off screen. */
function pl(o: Partial<WvOpenPlace>): WvOpenPlace {
    return Object.assign({
        itemID: 7, winKey: "1", tabID: "t1", title: "Schurig et al. - 2006 - Metamaterial", winName: "Window 1",
        loaded: true, selected: false, beside: false, here: true, lastActivated: 0, order: 1,
    }, o);
}

describe("lib/open-state — wvOpenTitle()", () => {
    it("a short title stays as it is, trimmed", () => {
        expect(wvOpenTitle("  Paper  ")).to.equal("Paper");
        expect(wvOpenTitle("")).to.equal("");
        expect(wvOpenTitle(null)).to.equal("");
    });
    it("a long title is cut at the limit with an ellipsis", () => {
        const long = "A".repeat(100);
        const t = wvOpenTitle(long);
        expect(Array.from(t).length).to.equal(WV_OPEN_TITLE_MAX);
        expect(t.endsWith("…")).to.equal(true);
    });
    it("cuts by characters, not UTF-16 halves", () => {
        const t = wvOpenTitle("😀".repeat(80));
        expect(Array.from(t).length).to.equal(WV_OPEN_TITLE_MAX);
        expect(t.endsWith("…")).to.equal(true);
    });
});

describe("lib/open-state — wvOpenPlaceName(): a place's name, before Zotero has named it too", () => {
    // Zotero adds a reader tab with title '' and names it later, by a rename() it does not
    // await and that sends no event (tabs.js add / rename): a menu built in between read
    // 'Go to the open tab “”' until the next tab event (run os2).
    it("the place's own name first, trimmed, and it counts as named", () => {
        expect(wvOpenPlaceName("  Schurig - 2006 - Metamaterial ", ["Reader title", "PDF"])).to.deep.equal({ title: "Schurig - 2006 - Metamaterial", named: true });
    });
    it("no name yet: the first fallback that says something, not named", () => {
        expect(wvOpenPlaceName("", ["Schurig - 2006 - Metamaterial", "Full Text PDF"])).to.deep.equal({ title: "Schurig - 2006 - Metamaterial", named: false });
        expect(wvOpenPlaceName(null, [null, undefined, "  ", "Full Text PDF", "Attachment"])).to.deep.equal({ title: "Full Text PDF", named: false });
    });
    it("a blank name is no name: never empty quotes while a fallback exists", () => {
        const n = wvOpenPlaceName("   ", ["", "Attachment"]);
        expect(n.title).to.equal("Attachment");
        const t = wvOpenTipArgs([pl({ title: n.title })], "tab")!;
        expect(t.args.title).to.equal("Attachment");
    });
    it("nothing at all: an empty name, still not named", () => {
        expect(wvOpenPlaceName(undefined, [])).to.deep.equal({ title: "", named: false });
        expect(wvOpenPlaceName("", ["", null])).to.deep.equal({ title: "", named: false });
    });
});

describe("lib/open-state — wvOpenRenameNext(): the passes that wait for Zotero's rename are bounded", () => {
    // Zotero's rename() of a new tab sends no event (tabs.js rename), so a pass that found a
    // place unnamed asks for one more pass (review of b95135a1, nit C: no guard bounded them).
    it("a pass that found every place named: no retry, the count back to 0", () => {
        expect(wvOpenRenameNext(7, false)).to.deep.equal({ tries: 0, again: false });
        expect(wvOpenRenameNext(0, false)).to.deep.equal({ tries: 0, again: false });
    });
    it("a place still unnamed: one more pass, counted", () => {
        expect(wvOpenRenameNext(0, true)).to.deep.equal({ tries: 1, again: true });
    });
    it("passes that never see the name stop after WV_OPEN_RENAME_TRIES retries", () => {
        let tries = 0, again = 0;
        for (let i = 0; i < WV_OPEN_RENAME_TRIES * 4; i++) {
            const n = wvOpenRenameNext(tries, true);
            tries = n.tries;
            if (!n.again) break;
            again++;
        }
        expect(again).to.equal(WV_OPEN_RENAME_TRIES);
        expect(WV_OPEN_RENAME_TRIES).to.be.within(1, 50);
        // Later passes (a tab event's) with the place still unnamed start no new run.
        expect(wvOpenRenameNext(WV_OPEN_RENAME_TRIES + 1, true).again).to.equal(false);
    });
    it("a count that cannot be read counts as 0, never as an endless run", () => {
        for (const bad of [NaN, -3, undefined as unknown as number, Infinity]) {
            const n = wvOpenRenameNext(bad, true);
            expect(Number.isFinite(n.tries), String(bad)).to.equal(true);
            expect(n.tries, String(bad)).to.be.within(1, WV_OPEN_RENAME_TRIES + 1);
        }
        expect(wvOpenRenameNext(Infinity, true).again).to.equal(false);
    });
});

describe("lib/open-state — wvOpenScheduleReplaces(): a sooner pass is never held back by a rename retry", () => {
    // Review of b95135a1, nit A: while the 200 ms rename retry was pending, a tab event's
    // 50 ms pass returned early, so marks lagged up to 200 ms for up to 5 s.
    const PASS = 50;
    it("nothing pending: the pass is scheduled", () => {
        expect(wvOpenScheduleReplaces(null, PASS, false, PASS)).to.equal(true);
        expect(wvOpenScheduleReplaces(null, 200, true, PASS)).to.equal(true);
    });
    it("a rename retry pending: a tab event's pass takes its place", () => {
        expect(wvOpenScheduleReplaces({ soft: true }, PASS, false, PASS)).to.equal(true);
        expect(wvOpenScheduleReplaces({ soft: true }, 300, false, PASS)).to.equal(true);
    });
    it("a rename retry pending: another retry keeps the pending one", () => {
        expect(wvOpenScheduleReplaces({ soft: true }, 200, true, PASS)).to.equal(false);
    });
    it("a tab event's or a close's pass pending: a retry never replaces it (that pass reads the names again)", () => {
        expect(wvOpenScheduleReplaces({ soft: false }, 200, true, PASS)).to.equal(false);
    });
    it("a tab event's or a close's pass pending: as before, a usual wait joins it, a longer one puts it later", () => {
        expect(wvOpenScheduleReplaces({ soft: false }, PASS, false, PASS)).to.equal(false);
        expect(wvOpenScheduleReplaces({ soft: false }, 0, false, PASS)).to.equal(false);
        expect(wvOpenScheduleReplaces({ soft: false }, 300, false, PASS)).to.equal(true);
    });
});

describe("lib/open-state — wvOpenMarkOf()", () => {
    it("nowhere: no button marked", () => {
        expect(wvOpenMarkOf([])).to.deep.equal({ tab: false, split: false, window: false });
    });
    it("a tab of this window: Tab", () => {
        expect(wvOpenMarkOf([pl({})])).to.deep.equal({ tab: true, split: false, window: false });
    });
    it("beside this paper: Split only", () => {
        expect(wvOpenMarkOf([pl({ beside: true })])).to.deep.equal({ tab: false, split: true, window: false });
    });
    it("a tab of another main window: Window", () => {
        expect(wvOpenMarkOf([pl({ here: false, winKey: "2" })])).to.deep.equal({ tab: false, split: false, window: true });
    });
    it("a Zotero 10 reader window: Window", () => {
        expect(wvOpenMarkOf([pl({ here: false, winKey: "9", tabID: null })])).to.deep.equal({ tab: false, split: false, window: true });
    });
    it("several places: each button its own mark", () => {
        expect(wvOpenMarkOf([pl({}), pl({ here: false, winKey: "2", tabID: "t9" })])).to.deep.equal({ tab: true, split: false, window: true });
        expect(wvOpenMarkOf([pl({ beside: true }), pl({ tabID: "t2", order: 4 })])).to.deep.equal({ tab: true, split: true, window: false });
    });
});

describe("lib/open-state — wvOpenMarkAttr()", () => {
    it("the data-wv-open value of each marked button, null when unmarked", () => {
        const m = { tab: true, split: true, window: true };
        expect(wvOpenMarkAttr(m, "tab")).to.equal("here");
        expect(wvOpenMarkAttr(m, "split")).to.equal("beside");
        expect(wvOpenMarkAttr(m, "window")).to.equal("window");
        expect(wvOpenMarkAttr({ tab: false, split: false, window: false }, "tab")).to.equal(null);
    });
});

describe("lib/open-state — wvOpenPick()", () => {
    it("nothing open: nothing to reach", () => {
        for (const act of ["tab", "split", "window"] as const) expect(wvOpenPick([], act)).to.equal(null);
    });
    it("Tab: the place on screen first", () => {
        const off = pl({ tabID: "a", order: 1 });
        const on = pl({ tabID: "b", order: 5, beside: true });
        expect(wvOpenPick([off, on], "tab")).to.equal(on);
        const sel = pl({ tabID: "c", order: 7, selected: true });
        expect(wvOpenPick([off, sel], "tab")).to.equal(sel);
    });
    it("Tab: then this window's tab order (Zotero's getTabIDByItemID: the first)", () => {
        const a = pl({ tabID: "a", order: 6 });
        const b = pl({ tabID: "b", order: 2 });
        expect(wvOpenPick([a, b], "tab")).to.equal(b);
    });
    it("Tab: open only in other windows, the most recently active one (question 1: go there)", () => {
        const old = pl({ here: false, winKey: "2", tabID: "x", lastActivated: 100 });
        const recent = pl({ here: false, winKey: "3", tabID: "y", lastActivated: 900 });
        expect(wvOpenPick([old, recent], "tab")).to.equal(recent);
    });
    it("Tab: this window comes before another, however recent", () => {
        const here = pl({ tabID: "a", order: 9 });
        const other = pl({ here: false, winKey: "2", tabID: "x", lastActivated: 1e12, selected: true });
        expect(wvOpenPick([other, here], "tab")).to.equal(here);
    });
    it("in another window: its selected tab first, then its tab order", () => {
        const a = pl({ here: false, winKey: "2", tabID: "a", order: 1 });
        const b = pl({ here: false, winKey: "2", tabID: "b", order: 3, selected: true });
        expect(wvOpenPick([a, b], "tab")).to.equal(b);
        const c = pl({ here: false, winKey: "2", tabID: "c", order: 4 });
        expect(wvOpenPick([c, a], "tab")).to.equal(a);
    });
    it("Window: another window first, when there is one", () => {
        const here = pl({ tabID: "a", selected: true });
        const other = pl({ here: false, winKey: "2", tabID: "x" });
        expect(wvOpenPick([here, other], "window")).to.equal(other);
    });
    it("Window: open in this window only, nothing to reach: the click gives a window (MJT 2026-12-26, \"This should open in a new window\")", () => {
        for (const here of [pl({ tabID: "a" }), pl({ tabID: "a", selected: true }), pl({ tabID: "a", beside: true }), pl({ tabID: "a", loaded: false })]) {
            expect(wvOpenPick([here], "window"), JSON.stringify(here)).to.equal(null);
        }
        expect(wvOpenPick([pl({ tabID: "a" }), pl({ tabID: "b", order: 4 })], "window")).to.equal(null);
    });
    it("the mark, the tooltip and the click of Window agree: all three, or none", () => {
        const here = pl({ tabID: "a", selected: true }), other = pl({ here: false, winKey: "2", tabID: "x" });
        const rw = pl({ here: false, winKey: "9", tabID: null });
        for (const ps of [[], [here], [other], [here, other], [rw], [here, rw]]) {
            const marked = wvOpenMarkAttr(wvOpenMarkOf(ps), "window") !== null;
            const reached = wvOpenPick(ps, "window");
            const said = wvOpenTipArgs(ps, "window");
            expect(!!reached, JSON.stringify(ps)).to.equal(marked);
            expect(said ? said.place : null, JSON.stringify(ps)).to.equal(reached);
        }
    });
    it("Window: a Zotero 10 reader window is a window like another", () => {
        const rw = pl({ here: false, winKey: "9", tabID: null, lastActivated: 5 });
        const mw = pl({ here: false, winKey: "2", tabID: "x", lastActivated: 3 });
        expect(wvOpenPick([mw, rw], "window")).to.equal(rw);
    });
    it("Split: only the side already beside this paper; anything else is the split's own open", () => {
        const beside = pl({ tabID: "b", beside: true });
        expect(wvOpenPick([pl({ tabID: "a" }), beside], "split")).to.equal(beside);
        expect(wvOpenPick([pl({ tabID: "a" })], "split")).to.equal(null);
        expect(wvOpenPick([pl({ here: false, winKey: "2" })], "split")).to.equal(null);
    });
});

describe("lib/open-state — wvOpenSplitPick(): the tab Split's click lays beside the paper", () => {
    it("nothing open here: none (the split opens a tab)", () => {
        expect(wvOpenSplitPick([], "src")).to.equal(null);
        expect(wvOpenSplitPick([pl({ here: false, winKey: "2" })], "src")).to.equal(null);
    });
    it("the side already beside the paper, before an earlier tab of the document", () => {
        const early = pl({ tabID: "a", order: 1 });
        const beside = pl({ tabID: "b", order: 5, beside: true });
        expect(wvOpenSplitPick([early, beside], "src")).to.equal(beside);
    });
    it("none beside: this window's first in tab order, the selected one no better (the tab that moves)", () => {
        const sel = pl({ tabID: "s", order: 7, selected: true });
        const first = pl({ tabID: "f", order: 2 });
        expect(wvOpenSplitPick([sel, first], "src")).to.equal(first);
    });
    it("never the paper's own tab: its own document gets a second view instead", () => {
        const own = pl({ tabID: "src", order: 0, selected: true });
        expect(wvOpenSplitPick([own], "src")).to.equal(null);
        const later = pl({ tabID: "z", order: 4 });
        expect(wvOpenSplitPick([own, later], "src")).to.equal(later);
        expect(wvOpenTipArgs([own], "split", "src")).to.equal(null);
    });
});

describe("lib/open-state — wvOpenTipArgs()", () => {
    it("nothing open: null, the button keeps its own words", () => {
        for (const act of ["tab", "split", "window"] as const) expect(wvOpenTipArgs([], act)).to.equal(null);
    });
    it("Tab, open here: go to the open tab, named", () => {
        const t = wvOpenTipArgs([pl({ title: "Paper A" })], "tab")!;
        expect(t.id).to.equal("weavero-open-go-tab");
        expect(t.args).to.deep.equal({ title: "Paper A" });
        expect(t.also).to.deep.equal([]);
    });
    it("Tab, open in another window only: go there, the window named", () => {
        const t = wvOpenTipArgs([pl({ here: false, winKey: "2", title: "Paper A", winName: "Window 2" })], "tab")!;
        expect(t.id).to.equal("weavero-open-go-tab-in");
        expect(t.args).to.deep.equal({ title: "Paper A", window: "Window 2" });
    });
    it("Window, open in this window only: null, its own words (\"Open in a new window\"), which is what the click does", () => {
        expect(wvOpenTipArgs([pl({ title: "Paper A" })], "window")).to.equal(null);
    });
    it("Window, a Zotero 10 reader window", () => {
        const t = wvOpenTipArgs([pl({ here: false, winKey: "9", tabID: null, winName: "Reader window" })], "window")!;
        expect(t.id).to.equal("weavero-open-go-reader-window");
        expect(t.args).to.deep.equal({ window: "Reader window" });
    });
    it("Split, beside: shown beside this paper", () => {
        const t = wvOpenTipArgs([pl({ beside: true, title: "Paper A" })], "split")!;
        expect(t.id).to.equal("weavero-open-beside-go");
        expect(t.args).to.deep.equal({ title: "Paper A" });
    });
    it("Split, open in this window elsewhere: says the tab moves", () => {
        const t = wvOpenTipArgs([pl({ title: "Paper A" })], "split")!;
        expect(t.id).to.equal("weavero-open-split-move");
        expect(t.args).to.deep.equal({ title: "Paper A" });
    });
    it("Split, open only in another window: null (the split opens it here, as today)", () => {
        expect(wvOpenTipArgs([pl({ here: false, winKey: "2" })], "split")).to.equal(null);
    });
    it("Split: the tooltip names the tab the click lays beside the paper (wvOpenSplitPick), never another", () => {
        // Review 2026-12-05: the words named the selected or beside tab, the click took the
        // first in tab order (open-where.ts _wvOpenTabFor), so they could name two tabs.
        const early = pl({ tabID: "a", order: 1, title: "Early" });
        const beside = pl({ tabID: "b", order: 5, beside: true, title: "Beside" });
        const t = wvOpenTipArgs([early, beside], "split", "src")!;
        expect(t.id).to.equal("weavero-open-beside-go");
        expect(t.place).to.equal(wvOpenSplitPick([early, beside], "src"));
        const sel = pl({ tabID: "s", order: 7, selected: true, title: "Selected" });
        const first = pl({ tabID: "f", order: 2, title: "First" });
        const m = wvOpenTipArgs([sel, first], "split", "src")!;
        expect(m.id).to.equal("weavero-open-split-move");
        expect(m.place).to.equal(wvOpenSplitPick([sel, first], "src"));
        expect(m.args).to.deep.equal({ title: "First" });
    });
    it("the title is cut to the limit", () => {
        const t = wvOpenTipArgs([pl({ title: "B".repeat(200) })], "tab")!;
        expect(Array.from(t.args.title).length).to.equal(WV_OPEN_TITLE_MAX);
    });
    it("several places: the other windows listed once each, the reached one's left out", () => {
        const here = pl({ tabID: "a" });
        const here2 = pl({ tabID: "b", order: 9 });
        const w2a = pl({ here: false, winKey: "2", tabID: "x", winName: "Window 2" });
        const w2b = pl({ here: false, winKey: "2", tabID: "y", winName: "Window 2", order: 5 });
        const w3 = pl({ here: false, winKey: "3", tabID: "z", winName: "Window 3" });
        const t = wvOpenTipArgs([here, here2, w2a, w2b, w3], "tab")!;
        expect(t.id).to.equal("weavero-open-go-tab");
        expect(t.also.map((p) => p.winKey)).to.deep.equal(["2", "3"]);
        // Window: two other windows equally recent, the first listed; this window is "also".
        const w = wvOpenTipArgs([here, w2a, w3], "window")!;
        expect(w.place).to.equal(w2a);
        expect(w.also.map((p) => p.winKey)).to.deep.equal(["1", "3"]);
    });
});

describe("lib/open-state — the first in tab order, listed first", () => {
    it("in this window, in another one, and for Split", () => {
        const a = pl({ tabID: "a", order: 1 }), b = pl({ tabID: "b", order: 4 });
        expect(wvOpenPick([a, b], "tab")).to.equal(a);
        expect(wvOpenSplitPick([a, b], "src")).to.equal(a);
        const x = pl({ here: false, winKey: "2", tabID: "x", order: 1 }), y = pl({ here: false, winKey: "2", tabID: "y", order: 4 });
        expect(wvOpenPick([x, y], "tab")).to.equal(x);
    });
});
