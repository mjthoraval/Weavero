// Node-tier tests for src/lib/reader-pane-at.ts -- which pane of a reader a click is in, and whether that pane shows
// Reading Mode's text (a view of its own over the PDF, which stays behind, hidden, with its pages where they were).
import { expect } from "chai";
import { wvInPane, wvReadingAt } from "../../src/lib/reader-pane-at";

const view = (left: number, top: number, right: number, bottom: number) =>
    ({ _iframe: { getBoundingClientRect: () => ({ left, top, right, bottom }) } as unknown as Element });

describe("lib/reader-pane-at -- the pane clicked, and Reading Mode in it", () => {
    const up = view(0, 0, 100, 50), down = view(0, 50.5, 100, 100);
    it("the pane under a point; none without a frame", () => {
        expect([wvInPane(down, 10, 60), wvInPane(down, 10, 20), wvInPane(null, 10, 60), wvInPane({}, 10, 60)]).to.deep.equal([true, false, false, false]);
    });
    it("one pane: on or off for the whole reader, a click without a place included", () => {
        expect([wvReadingAt({ _primarySDTView: up }, 10, 20), wvReadingAt({ _primarySDTView: up })]).to.deep.equal([true, true]);
        expect([wvReadingAt({ _primarySDTView: null }, 10, 20), wvReadingAt({}, 10, 20), wvReadingAt(null, 10, 20)]).to.deep.equal([false, false, false]);
    });
    it("two panes: the clicked one's, never the other's", () => {
        const first = { _primarySDTView: up, _secondaryView: down }, second = { _secondarySDTView: down, _secondaryView: view(0, 0, 0, 0) };
        expect([wvReadingAt(first, 10, 20), wvReadingAt(first, 10, 60)]).to.deep.equal([true, false]);
        expect([wvReadingAt(second, 10, 20), wvReadingAt(second, 10, 60)]).to.deep.equal([false, true]);
    });
});
