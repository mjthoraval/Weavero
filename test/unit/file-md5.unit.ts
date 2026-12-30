// lib/file-md5.ts: a PDF's MD5 without Zotero's own attachmentHash, which freezes Zotero 10 when the file gets shorter while it is read.
import { expect } from "chai";
// @ts-ignore
import { createHash } from "node:crypto";
// @ts-ignore
import { readdirSync, readFileSync } from "node:fs";
// @ts-ignore
import { join } from "node:path";
// @ts-ignore
import { fileURLToPath } from "node:url";
import { wvFileMd5 } from "../../src/lib/file-md5";

const G = globalThis as unknown as Record<string, unknown>, SRC = fileURLToPath(new URL("../../src", import.meta.url));
const md5 = (b: Uint8Array): string => createHash("md5").update(b).digest("hex");
const missing = () => Object.assign(new Error("no such file"), { name: "NotFoundError" });
type File = { bytes: Uint8Array; lastModified: number };
type To = { onStartRequest(r: null): void; onDataAvailable(r: null, s: object, at: number, n: number): void; onStopRequest(r: null, status: number): void };

describe("lib/file-md5", () => {
    const saved: Record<string, unknown> = {}, whole = new Uint8Array(100000).map((_, i) => (i * 31) & 255);
    let file: File | null = null, reads = 0, asked: number[] = [], during: () => void = () => {}, status = 0;
    const att = (path: string | false) => ({ getFilePathAsync: async () => path });
    before(() => {
        for (const k of ["IOUtils", "Components", "Zotero"]) saved[k] = G[k];
        G.IOUtils = { exists: async () => !!file, stat: async () => { if (!file) throw missing(); return { size: file.bytes.length, lastModified: file.lastModified }; } };
        G.Zotero = { File: { pathToFile: (p: string) => ({ path: p }) } };
        // A pump gives what there is, a piece at a time, then says that it is over; the hash takes what it is told to from the stream it is given.
        const make: Record<string, () => object> = {
            "security/hash;1": () => {
                const h = createHash("md5");
                return { MD5: 2, init() {}, updateFromStream(s: { piece: Uint8Array }, n: number) { asked.push(n); h.update(s.piece.subarray(0, n)); }, finish: () => h.digest("latin1") };
            },
            "network/file-input-stream;1": () => ({ init() {} }),
            "network/input-stream-pump;1": () => ({
                init() {},
                asyncRead(to: To) {
                    reads++;
                    void (async () => {
                        to.onStartRequest(null);
                        for (let at = 0; file && !status && at < file.bytes.length; at += 32768) {
                            const piece = file.bytes.subarray(at, at + 32768);
                            to.onDataAvailable(null, { piece }, at, piece.length);
                            await null;
                            if (!at) during();
                        }
                        to.onStopRequest(null, status);
                    })();
                },
            }),
        };
        G.Components = { interfaces: { nsICryptoHash: {}, nsIInputStreamPump: {}, nsIFileInputStream: { CLOSE_ON_EOF: 2, DEFER_OPEN: 16 } }, isSuccessCode: (s: number) => !s, classes: new Proxy({}, { get: (_t, id: string) => ({ createInstance: () => make[id.replace("@mozilla.org/", "")]() }) }) };
    });
    after(() => { for (const k of Object.keys(saved)) { if (saved[k] === undefined) delete G[k]; else G[k] = saved[k]; } });
    beforeEach(() => { file = { bytes: whole, lastModified: 1 }; reads = 0; asked = []; during = () => {}; status = 0; });

    it("the MD5 of the attachment's own file, of what has come alone, never of a whole stream", async () => {
        expect(await wvFileMd5(att("/a.pdf"))).to.equal(md5(whole));
        expect(asked).to.deep.equal([32768, 32768, 32768, 1696]);
    });
    it("an empty file has the MD5 of nothing", async () => {
        file = { bytes: new Uint8Array(0), lastModified: 1 };
        expect(await wvFileMd5(att("/a.pdf"))).to.equal(md5(file.bytes));
    });
    it("no file: none, and nothing is read", async () => {
        expect(await wvFileMd5(att(false))).to.equal("");
        file = null;
        expect(await wvFileMd5(att("/a.pdf"))).to.equal("");
        expect(reads).to.equal(0);
    });
    const then: Array<[string, File | null]> = [["cut", { bytes: whole.subarray(0, 1000), lastModified: 2 }], ["written again as long", { bytes: whole, lastModified: 2 }], ["gone", null]];
    for (const [what, f] of then) {
        it(what + " while it is read: none", async () => {
            during = () => { file = f; };
            expect(await wvFileMd5(att("/a.pdf"))).to.equal("");
        });
    }
    it("one that cannot be read is an error, as with Zotero", async () => {
        status = 0x80520015;
        let said = "";
        try { await wvFileMd5(att("/a.pdf")); } catch (e) { said = (e as Error).message; }
        expect(said).to.include("0x80520015");
    });
    it("nothing else of Weavero asks for a file's MD5, nor gives a stream to nsICryptoHash", () => {
        const bad: string[] = [];
        for (const f of readdirSync(SRC, { recursive: true }) as string[]) {
            if (!/\.(ts|js)$/.test(f)) continue;
            const code = (readFileSync(join(SRC, f), "utf8") as string).replace(/^\s*(\/\/|\*|\/\*).*$/gm, "");
            if (/\.attachmentHash\b|\bmd5(Async)?\(|\.updateFromStream\(/.test(code) && !/file-md5\.ts$/.test(f)) bad.push(f);
        }
        expect(bad).to.deep.equal([]);
    });
});
