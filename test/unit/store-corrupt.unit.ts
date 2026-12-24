// lib/store.ts wvStoreRead: a corrupt file is moved aside, and one the system refuses
// to move is KEPT and answers "io-error", so its store is read-only for the session.
// Until 2026-12-23 it answered as if it had been moved, and the next write (the
// sessions' tracking, a bookmark) replaced the user's file with an empty store.
import { expect } from "chai";
import { wvStoreRead } from "../../src/lib/store";

/* eslint-disable @typescript-eslint/no-explicit-any */
const G: any = globalThis;
const PATH = "/d/weavero/tab-sessions.json";

describe("lib/store: a corrupt file that cannot be moved aside", () => {
    const saved: Record<string, any> = {};
    const files = new Map<string, string>();
    let refuse = false;
    before(() => {
        for (const k of ["IOUtils", "Zotero"]) saved[k] = G[k];
        G.IOUtils = {
            exists: async (p: string) => files.has(p),
            move: async (a: string, b: string) => {
                if (refuse) throw new Error("NotAllowedError");
                files.set(b, files.get(a) as string);
                files.delete(a);
            },
        };
        G.Zotero = { debug() {}, File: { getContentsAsync: async (p: string) => files.get(p) } };
    });
    after(() => { for (const k of Object.keys(saved)) { if (saved[k] === undefined) delete G[k]; else G[k] = saved[k]; } });
    beforeEach(() => { files.clear(); files.set(PATH, "{ \"sessions\": [ cut"); refuse = false; });

    it("moved aside: parse-error, with where it went", async () => {
        const r = await wvStoreRead(PATH);
        expect(r.status).to.equal("parse-error");
        expect(files.has(r.movedTo as string)).to.equal(true);
        expect(files.has(PATH)).to.equal(false);
    });

    it("the move refused: the file stays and the answer is io-error", async () => {
        refuse = true;
        const r = await wvStoreRead(PATH);
        expect(r.status).to.equal("io-error");
        expect(r.movedTo).to.equal(undefined);
        expect(files.get(PATH)).to.contain("sessions");
    });

    it("asked to keep it: parse-error, as before", async () => {
        refuse = true;
        expect((await wvStoreRead(PATH, { onParseError: "keep" })).status).to.equal("parse-error");
        expect(files.has(PATH)).to.equal(true);
    });
});
