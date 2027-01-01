import { assert } from "chai";
import { wvWhenReaderReady } from "../../src/lib/reader-ready";

const later = () => { let go: (x?: unknown) => void = () => {}, stop: (e: Error) => void = () => {}; const p = new Promise<unknown>((y, n) => { go = y; stop = n; }); return { p, go, stop }; };
const turn = () => new Promise((r) => { setTimeout(r, 0); });

describe("lib/reader-ready", () => {
    it("told once, when the reader and then its first view are ready, however often it is asked", async () => {
        const init = later(), view = later(), reader: { _initPromise: Promise<unknown>; _internalReader?: unknown } = { _initPromise: init.p };
        let n = 0;
        for (let i = 0; i < 3; i++) wvWhenReaderReady(reader, () => { n++; });
        await turn();
        assert.equal(n, 0, "nothing yet");
        reader._internalReader = { _primaryView: { initializedPromise: view.p } };
        init.go();
        await turn();
        assert.equal(n, 0, "the view has no pages yet");
        view.go();
        await turn();
        assert.equal(n, 1);
        wvWhenReaderReady(reader, () => { n++; });
        await turn();
        assert.equal(n, 1, "asked again later");
    });

    it("closed before its end: never told, no error", async () => {
        const init = later();
        let n = 0;
        wvWhenReaderReady({ _initPromise: init.p }, () => { n++; });
        init.stop(new Error("closed"));
        await turn();
        assert.equal(n, 0);
    });
});
