// lib/trace-file.ts: the first record of a run is given to the disk in the call itself once the file was made ready at the start (rolling
// review of 2026-12-27, M1: the gesture that froze Zotero could be that first record, and was lost). A stand-in for IOUtils; the real one,
// on a blocked thread: test/filter-trace-file.spec.js.
import { expect } from "chai";
import { wvTraceFilePrepare, wvTraceFilePush } from "../../src/lib/trace-file";

describe("lib/trace-file -- made ready before the first record", () => {
    const G = globalThis as unknown as Record<string, unknown>, NAMES = ["Zotero", "IOUtils", "PathUtils"], had = NAMES.map((n) => Object.getOwnPropertyDescriptor(G, n));
    let calls: string[] = [], old = false;
    const rest = () => new Promise<void>((r) => { setTimeout(r, 5); });
    const io = (name: string, answer: unknown = undefined) => (path: string) => { calls.push(name + " " + path); return Promise.resolve(answer); };
    beforeEach(() => {
        calls = [];
        G.Zotero = { DataDirectory: { dir: "/data" } };
        G.PathUtils = { join: (...l: string[]) => l.join("/"), parent: (p: string) => p.slice(0, p.lastIndexOf("/")) };
        G.IOUtils = { makeDirectory: io("folder"), move: io("move"), writeUTF8: io("write"), exists: (p: string) => { calls.push("exists " + p); return Promise.resolve(old); } };
    });
    afterEach(() => { old = false; });
    after(() => NAMES.forEach((n, i) => { const d = had[i]; if (d) Object.defineProperty(G, n, d); else delete G[n]; }));

    it("the first urgent record is written before the call returns", async () => {
        wvTraceFilePrepare("t", "1");
        await rest();
        expect(calls).to.deep.equal(["folder /data/weavero", "exists /data/weavero/t.json"], "nothing to write yet");
        calls = [];
        wvTraceFilePush("t", { ev: "apply" }, { urgent: true });
        expect(calls).to.deep.equal(["write /data/weavero/t.json"]);
    });
    it("the last run's file is put aside once, at the start", async () => {
        old = true;
        wvTraceFilePrepare("t", "1");
        wvTraceFilePrepare("t", "1");
        await rest();
        wvTraceFilePrepare("t", "1");
        wvTraceFilePush("t", { ev: "apply" }, { urgent: true });
        await rest();
        expect(calls.filter((c) => /^(move|folder)/.test(c))).to.deep.equal(["folder /data/weavero", "move /data/weavero/t.json"]);
    });
    it("a record that comes while it is made ready is written as soon as it is", async () => {
        wvTraceFilePrepare("t", "1");
        wvTraceFilePush("t", { ev: "apply" }, { urgent: true });
        expect(calls).to.deep.equal(["folder /data/weavero"]);
        await rest();
        expect(calls.filter((c) => c.startsWith("write"))).to.have.length(1);
    });
});
