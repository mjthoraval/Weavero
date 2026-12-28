// lib/store.ts: the chain of a file's writes, the copy kept before an overwrite, a removal. Components is stubbed:
// without isDeadWrapper every write starts a table of its own, and no chain is tested.
import { expect } from "chai";
import { wvStoreRemove, wvStoreSettled, wvStoreWrite, wvStoreRetry } from "../../src/lib/store";

/* eslint-disable @typescript-eslint/no-explicit-any */
const G: any = globalThis;

describe("lib/store: writes, the kept copy, a removal", () => {
    const saved: Record<string, any> = {};
    const files = new Map<string, string>();
    const hold = new Map<string, Promise<void>>();
    let errors: unknown[] = [], copyFails = false;
    const ticks = async () => { for (let i = 0; i < 5; i++) await new Promise((r) => setTimeout(r, 0)); };
    before(() => { for (const k of ["IOUtils", "PathUtils", "Zotero", "Components"]) saved[k] = G[k]; });
    after(() => { for (const k of Object.keys(saved)) { if (saved[k] === undefined) delete G[k]; else G[k] = saved[k]; } });
    beforeEach(() => {
        files.clear(); hold.clear(); errors = []; copyFails = false;
        G.Components = { utils: { isDeadWrapper: () => false } };
        G.PathUtils = { parent: (p: string) => p.replace(/\/[^/]*$/, ""), filename: (p: string) => p.replace(/^.*\//, "") };
        G.Zotero = { debug() {}, logError: (e: unknown) => { errors.push(e); } };
        G.IOUtils = {
            makeDirectory: async () => {},
            readUTF8: async (p: string) => { if (!files.has(p)) throw new Error("not found"); return files.get(p); },
            writeUTF8: async (p: string, s: string) => { await hold.get(p); files.set(p, s); },
            copy: async (a: string, b: string) => { if (copyFails) throw new Error("refused"); files.set(b, files.get(a) as string); },
            remove: async (p: string) => { files.delete(p); },
        };
    });

    it("wvStoreSettled waits for the folder's own writes, not for a folder whose name begins the same; the table goes with the last", async () => {
        let goA = () => {}, goB = () => {};
        hold.set("/d/in/a.json", new Promise<void>((r) => { goA = r; }));
        hold.set("/d/inside/b.json", new Promise<void>((r) => { goB = r; }));
        void wvStoreWrite("/d/in/a.json", { v: 1 });
        void wvStoreWrite("/d/inside/b.json", { v: 1 });
        let done = false;
        void wvStoreSettled("/d/in").then(() => { done = true; });
        await ticks();
        expect(done, "its write is not done").to.equal(false);
        goA();
        await ticks();
        expect(done, "the other folder's write still runs").to.equal(true);
        goB();
        await wvStoreSettled("/d/inside");
        expect(G.Zotero._wvStoreChains).to.equal(undefined);
    });
    it("rotateBak: the previous file is copied when the caller says so; a refused copy is logged and the write goes on", async () => {
        const old = JSON.stringify({ groups: [1, 2] });
        const less = (prev: any) => !!prev && prev.groups.length > 1;
        files.set("/d/g.json", old);
        await wvStoreWrite("/d/g.json", { groups: [1] }, { rotateBak: less });
        expect(files.get("/d/g.json.bak")).to.equal(old);
        expect(JSON.parse(files.get("/d/g.json")!)).to.deep.equal({ groups: [1] });
        await wvStoreWrite("/d/g.json", { groups: [1, 3] }, { rotateBak: less });
        expect(files.get("/d/g.json.bak"), "nothing lost: the kept copy stays").to.equal(old);
        copyFails = true;
        await wvStoreWrite("/d/g.json", { groups: [] }, { rotateBak: less });
        expect(errors.length).to.equal(1);
        expect(JSON.parse(files.get("/d/g.json")!)).to.deep.equal({ groups: [] });
    });
    it("a removal goes after the write already issued", async () => {
        void wvStoreWrite("/d/a.json", { v: 1 });
        await wvStoreRemove("/d/a.json");
        await ticks();
        expect(files.has("/d/a.json")).to.equal(false);
    });
    it("wvStoreRetry: `settle` says done, no second attempt", async () => {
        let calls = 0;
        await wvStoreRetry("rename", "/d/x", async () => { if (++calls === 1) throw new Error("refused"); }, async () => "done" as const);
        expect(calls).to.equal(1);
    });
});
