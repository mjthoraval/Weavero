// A split closed: what the reader keeps for the current place in the Outline (lib/spy-half.ts). The page of the closed half can be gone
// already, and then every question put to it throws ("can't access dead object").
import { expect } from "chai";
import { wvSpyLetGo, type WvHalfReader } from "../../src/lib/spy-half";

describe("a split closed: the second half let go of", () => {
    const dead = () => { throw new TypeError("can't access dead object"); };
    const gone = () => Object.defineProperty({}, "ownerDocument", { get: dead }), first = { ownerDocument: { defaultView: {} } };
    const reader = (body: unknown, disconnect: () => void) => ({
        _internalReader: { _primaryView: { _iframeWindow: { document: { body: first } } }, _secondaryView: null },
        _wvSpyRangeCache: new Map(), _wvSpyRangeCache2: { view: {}, map: new Map() }, _wvOlSpyHandler_win: 1, _wvOlSpyHandler_win2: 1, _wvOlSpyPlugin_win2: 1, _wvOlSpyTarget_win2: 7, _wvOlSpyTarget_rm2: 8,
        _wvOlSpyBodyEl: body, _wvOlSpySecsEl: body, _wvOlSpyKick: () => {}, _wvOlSpyBodyMO: { disconnect }, _wvOlSpySecsMO: { disconnect }, _wvOlSpyPagedPoll: 3,
    });
    const left = (r: object) => Object.keys(r).filter((k) => k.startsWith("_wv")).sort();
    const FIRST = ["_wvOlSpyHandler_win", "_wvOlSpyPagedPoll", "_wvSpyRangeCache"];

    for (const [what, body, disconnect] of [["its page gone, each question to it throws", gone(), dead], ["its window not gone yet", { ownerDocument: { defaultView: {} } }, () => {}]] as const) it(what, () => {
        const r = reader(body, disconnect);
        wvSpyLetGo(r as unknown as WvHalfReader);
        expect(left(r)).to.deep.equal(FIRST);
    });
    it("the page watched is the first half's: still watched", () => {
        let stopped = 0;
        const r = reader(first, () => { stopped++; });
        wvSpyLetGo(r as unknown as WvHalfReader);
        expect([left(r), stopped]).to.deep.equal([[...FIRST, "_wvOlSpyBodyEl", "_wvOlSpyBodyMO", "_wvOlSpyKick", "_wvOlSpySecsEl", "_wvOlSpySecsMO"].sort(), 0]);
    });
});
