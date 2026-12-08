// "Build structure data for all PDFs": one PDF's build has a time limit
// (sdt-build.ts SB_TUNE.limit). Zotero's PDF worker has none (pdfWorker/manager.js),
// and the run raced the worker's answer against a cancel only: a PDF that hung the
// worker held the run for good, and the next run started on it again (code review
// 2026-12-02, citedby-9). Run for real in Node: the module's own _wvSbOwnBuild,
// _wvSbEnsure and _wvSbRun, the worker and the rest of Zotero stubbed.
import { expect } from "chai";

/* eslint-disable @typescript-eslint/no-explicit-any */
const G: any = globalThis;
const files = new Map<string, string>();
const saved: Record<string, any> = {};
const STUBS = ["PathUtils", "IOUtils", "Zotero", "Components", "Services"];
let sdtBuildMethods: any;

function mk(): any {
    class P {}
    Object.defineProperties(P.prototype, sdtBuildMethods);
    const p: any = new (P as any)();
    G.Zotero.Weavero = { plugin: p };
    return p;
}

/** A worker whose job never answers (a PDF that hangs it). */
function hungWorker() {
    const w: any = { terminated: false, _queue: [], _waitingPromises: {}, getStructuredDocumentText: () => new Promise(() => {}) };
    w._worker = { terminate() { w.terminated = true; }, postMessage() {} };
    return w;
}

describe("modules/sdt-build -- a PDF past the time limit is skipped (citedby-9)", function () {
    this.timeout(5000);

    before(async () => {
        for (const k of STUBS) saved[k] = G[k];
        G.PathUtils = { join: (...a: string[]) => a.join("/"), parent: (p: string) => p.replace(/\/[^/]*$/, "") };
        G.IOUtils = {
            exists: async (p: string) => files.has(p), makeDirectory: async () => {}, remove: async (p: string) => { files.delete(p); },
            writeUTF8: async (p: string, s: string) => { files.set(p, s); }, readUTF8: async (p: string) => files.get(p),
            write: async () => 0,
        };
        G.Zotero = {
            DataDirectory: { dir: "D" }, debug: () => {}, File: { getContentsAsync: async (p: string) => files.get(p) },
            Items: { getAsync: async () => ({ isAttachment: () => true }) },
            Attachments: { getStorageDirectory: () => ({ path: "S/x" }), getStorageDirectoryByLibraryAndKey: () => ({ path: "S/x" }) },
            Prefs: { get: () => false },
        };
        G.Components = {}; G.Services = {};
        ({ sdtBuildMethods } = await import("../../src/modules/sdt-build"));
    });

    after(() => {
        for (const k of STUBS) { if (saved[k] === undefined) delete G[k]; else G[k] = saved[k]; }
    });

    beforeEach(() => files.clear());

    it("Weavero's own worker: a build that never answers ends at the limit, and that worker is ended", async () => {
        const p = mk();
        p._wvSbTuneO = { limit: 50 };
        const w = hungWorker();
        p._wvSbPathRule = () => true;
        p._wvSbOwnWorker = () => (p._wvSbW = w);
        const t0 = Date.now();
        const r = await p._wvSbOwnBuild(7);
        expect(r).to.equal("timeout");
        expect(Date.now() - t0, "at the limit, not later").to.be.below(1000);
        expect(w.terminated, "its Web Worker terminated").to.equal(true);
        expect(p._wvSbW, "a new worker for the next PDF").to.equal(null);
    });

    it("Zotero's shared worker (no own worker here): the run goes on without it at the limit", async () => {
        const p = mk();
        p._wvSbTuneO = { limit: 50 };
        p._wvSbOwnBuild = async () => null;
        p._wvSbApi = () => ({ ensure: () => new Promise(() => {}) });
        expect(await p._wvSbEnsure(7)).to.equal("timeout");
    });

    it("the run skips it, keeps it with its file's stamp, says so, and the next run does not start on it", async () => {
        const p = mk();
        const cands = [1, 2].map((i) => ({ id: i, lib: 1, key: "K" + i, added: "2026-01-0" + i + " 00:00:00", bytes: 1000, pages: 1, has: false, stamp: "s" + i }));
        const asked: number[] = [];
        const logs: string[] = [];
        G.Zotero.debug = (s: string) => logs.push(String(s));
        Object.assign(p, {
            _wvSbCanGo: () => true, _wvSbOn: () => true, _wvSbList: async () => cands, _wvSbTurn: async () => true, _wvSbWaitWhy: () => "",
            _wvSbSkipLibs: () => new Set(), _wvCbDir: () => "S/none", _wvSbBuilt() {}, _wvDlAfterBuild: async () => {}, _wvSbSleep: async () => {},
            _wvSbSchedule() {}, _wvSbCbFlush() {},
            _wvSbEnsure: async (id: number) => { asked.push(id); return id === 1 ? "timeout" : true; },
        });
        try {
            await p._wvSbRun("test");
            const st = p._wvSbSt();
            expect(asked).to.have.members([1, 2]);
            expect(p._wvSbMemo.slow, "kept with its file's stamp").to.deep.equal({ "1/K1": "s1" });
            expect(st.slow).to.equal(1);
            expect(st.built).to.equal(1);
            expect(st.state, "the run went on to its end").to.equal("done");
            expect(logs.some((l) => /1\/K1 not built within \d+ s: skipped/.test(l)), "in the log").to.equal(true);
            expect(logs.some((l) => /1 skipped past the time limit/.test(l)), "in the run's summary").to.equal(true);
            // The run's end writes the memo without waiting for it.
            for (let i = 0; i < 10; i++) await new Promise((r) => setTimeout(r, 0));
            const disk = JSON.parse(files.get("D/weavero/sdt-build.json") || "{}");
            expect(disk.slow, "written to the memo file").to.deep.equal({ "1/K1": "s1" });
            asked.length = 0;
            await p._wvSbRun("again");
            expect(asked, "the next run leaves it out").to.deep.equal([2]);
            // Its file changed: tried again.
            cands[0].stamp = "s1b";
            asked.length = 0;
            await p._wvSbRun("file changed");
            expect(asked).to.have.members([1, 2]);
        }
        finally { G.Zotero.debug = () => {}; }
    });
});
