// The startup gate (lib/store.ts): a read with `gate: "file"` waits only as long as the gate holds ITS file; any other read
// waits for the whole gate. The Researchers tab's record and data are read so (people.ts), so that the tab is back at an
// install before the update backup has copied every store (ptab140; live: test/zz-people-tab-reload.spec.js).
import { expect } from "chai";
import { wvStoreGate, wvStoreRead, wvStoreSetGate, wvStoreSetReadGate } from "../../src/lib/store";

describe("lib/store -- the startup gate, per file", () => {
    const G = globalThis as unknown as { IOUtils?: unknown; Zotero?: unknown };
    const old = { io: G.IOUtils, z: G.Zotero };
    /** Every promise already settled has told its followers. */
    const settled = () => new Promise<void>((r) => setTimeout(r, 0));
    let open: () => void = () => {};
    before(() => {
        G.IOUtils = { exists: async () => true };
        G.Zotero = { File: { getContentsAsync: async (p: string) => JSON.stringify({ p }) }, debug: () => {} };
    });
    after(() => { G.IOUtils = old.io; G.Zotero = old.z; });
    beforeEach(() => { wvStoreSetGate(new Promise<void>((r) => { open = r; })); });
    afterEach(async () => { open(); wvStoreSetReadGate(null); await wvStoreGate(); });

    const read = (path: string, gate?: "file") => {
        const st = { done: false };
        void wvStoreRead(path, gate ? { gate } : undefined).then((r) => { st.done = r.status === "ok"; });
        return st;
    };

    it("a file the gate does not hold any more is read at once; the others wait", async () => {
        wvStoreSetReadGate((p) => (p === "/taken.json" ? Promise.resolve() : new Promise<void>(() => {})));
        const taken = read("/taken.json", "file"), held = read("/held.json", "file"), whole = read("/taken.json");
        await settled();
        expect([taken.done, held.done, whole.done]).to.deep.equal([true, false, false]);
        open();
        await settled();
        expect([held.done, whole.done]).to.deep.equal([true, true], "never longer than the gate itself");
    });
    it("a staged restore (no hold per file): every read waits for the whole gate", async () => {
        const r = read("/taken.json", "file");
        await settled();
        expect(r.done).to.equal(false);
        open();
        await settled();
        expect(r.done).to.equal(true);
    });
    it("the gate taken away (null): a read goes at once", async () => {
        wvStoreSetGate(null);
        const r = read("/held.json");
        await settled();
        expect(r.done).to.equal(true);
    });
});
