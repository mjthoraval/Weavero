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

    // Every error of the parse was a damaged file: a good one was moved aside and its list started empty.
    for (const [what, error] of [["out of memory, a string", "out of memory"], ["an InternalError", Object.assign(new Error("allocation size overflow"), { name: "InternalError" })]] as const) {
        it("a parse that fails for want of memory (" + what + "): the file stays and the answer is io-error", async () => {
            const good = "{ \"sessions\": [] }", parse = JSON.parse;
            files.set(PATH, good);
            JSON.parse = function (text: string, ...a: any[]) { if (text === good) throw error; return parse.call(JSON, text, ...a as []); } as typeof JSON.parse;
            let r;
            try { r = await wvStoreRead(PATH); }
            finally { JSON.parse = parse; }
            expect([r.status, r.error, r.movedTo]).to.deep.equal(["io-error", error, undefined]);
            expect([...files]).to.deep.equal([[PATH, good]]);
        });
    }

    it("a SyntaxError of another global is one: moved aside", async () => {
        const parse = JSON.parse;
        JSON.parse = function () { throw { name: "SyntaxError", message: "from another global" }; } as typeof JSON.parse;
        let r;
        try { r = await wvStoreRead(PATH); }
        finally { JSON.parse = parse; }
        expect(r.status).to.equal("parse-error");
        expect(files.has(PATH)).to.equal(false);
    });

    it("asked to keep it: parse-error, as before", async () => {
        refuse = true;
        expect((await wvStoreRead(PATH, { onParseError: "keep" })).status).to.equal("parse-error");
        expect(files.has(PATH)).to.equal(true);
    });
    it("the move refused because the file has gone: nothing to protect, parse-error", async () => {
        const was = G.IOUtils.move;
        G.IOUtils.move = async (a: string) => { files.delete(a); throw new Error("NotFoundError"); };
        try {
            const r = await wvStoreRead(PATH);
            expect([r.status, r.movedTo]).to.deep.equal(["parse-error", undefined]);
        }
        finally { G.IOUtils.move = was; }
    });
});

// Review j7-upgrade 5 (2026-12-24): a lock let go between the refused read and the look at its first
// bytes had a good compressed file called corrupt, and moved aside; and an exists() that is refused
// was "no file".
describe("lib/store: a file that is held for a moment", () => {
    const saved: Record<string, any> = {};
    let held = 0, broken = false, moved = 0, existsFails = false;
    before(() => {
        for (const k of ["IOUtils", "Zotero"]) saved[k] = G[k];
        const read = async () => {
            if (held-- > 0) throw new Error("NotReadableError: held");
            if (broken) throw new Error("NotReadableError: does not decompress");
            return "{\"n\":1}";
        };
        G.IOUtils = {
            exists: async () => { if (existsFails) throw new Error("NotAllowedError"); return true; },
            read: async () => new Uint8Array(16),
            readUTF8: read,
            move: async () => { moved++; },
        };
        G.Zotero = { debug() {}, File: { getContentsAsync: read } };
    });
    after(() => { for (const k of Object.keys(saved)) { if (saved[k] === undefined) delete G[k]; else G[k] = saved[k]; } });
    beforeEach(() => { held = 0; broken = false; moved = 0; existsFails = false; });

    it("compressed, let go just after the refused read: read, not moved aside", async () => {
        held = 1;
        const r = await wvStoreRead(PATH, { decompress: true });
        expect(r).to.deep.equal({ status: "ok", doc: { n: 1 } });
        expect(moved).to.equal(0);
    });

    it("compressed and broken: still a parse-error, moved aside", async () => {
        broken = true;
        expect((await wvStoreRead(PATH, { decompress: true })).status).to.equal("parse-error");
        expect(moved).to.equal(1);
    });

    it("exists() refused: the read answers, never \"missing\"", async () => {
        existsFails = true;
        expect((await wvStoreRead(PATH)).status).to.equal("ok");
        held = 9;
        expect((await wvStoreRead(PATH, { retryDelay: 1 })).status).to.equal("io-error");
    });
    it("held, let go during the wait: the second read answers", async () => {
        held = 99;
        setTimeout(() => { held = 0; }, 5);
        expect((await wvStoreRead(PATH, { retryDelay: 60 })).status).to.equal("ok");
    });
});
