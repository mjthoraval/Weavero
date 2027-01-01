// Node-tier tests for src/lib/reader-pane-at.ts, wvReaderViews: the views of a reader whose annotations are hidden and
// shown again. Reading Mode's text over one pane was missed while the other pane was the one used last.
import { expect } from "chai";
import { wvReaderViews } from "../../src/lib/reader-pane-at";

describe("lib/reader-pane-at -- every view of a reader, once", () => {
    const [a, b, up, down] = [{}, {}, {}, {}];
    it("both panes and Reading Mode's text over either, whichever was used last", () => {
        for (const last of [a, b, up, down]) {
            expect(wvReaderViews({ _primaryView: a, _secondaryView: b, _primarySDTView: up, _secondarySDTView: down, _lastView: last }).map((v) => [a, b, up, down].indexOf(v)))
                .to.deep.equal([0, 1, 2, 3]);
        }
    });
    it("views that are not there are left out; one known only as the last one used is kept", () => {
        expect(wvReaderViews({ _primaryView: a, _secondaryView: null, _lastView: a })).to.have.lengthOf(1);
        expect(wvReaderViews({ _lastView: up })).to.have.lengthOf(1);
        expect([wvReaderViews({}), wvReaderViews(null), wvReaderViews(undefined)]).to.deep.equal([[], [], []]);
    });
});
