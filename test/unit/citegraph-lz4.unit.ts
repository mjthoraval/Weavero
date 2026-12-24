// scripts/citegraph-lz4.mjs: the mozlz4 files of Weavero's Cited by entries store, read
// and written by the Citation Graph's measure scripts (no LZ4 package in Node). A block
// written by hand per the LZ4 block format decodes; what the encoder writes decodes back
// to the same bytes, overlapping matches and long lengths included; a corrupt file throws.
import { expect } from "chai";

interface Lz4 {
    lz4BlockDecode(src: Uint8Array, size: number): Uint8Array;
    lz4BlockEncode(src: Uint8Array): Uint8Array;
    mozlz4Decode(buf: Uint8Array): Uint8Array;
    mozlz4Encode(data: Uint8Array): Uint8Array;
}

// No Node types in this project's typecheck: bytes through the web's own codecs.
const bytes = (s: string) => new TextEncoder().encode(s);
const text = (b: Uint8Array) => new TextDecoder().decode(b);
const same = (a: Uint8Array, b: Uint8Array) => a.length === b.length && a.every((v, i) => v === b[i]);

const LZ4_PATH = "../../scripts/citegraph-lz4.mjs";

describe("scripts/citegraph-lz4 -- mozlz4", () => {
    let lz: Lz4;
    before(async () => { lz = (await import(LZ4_PATH)) as Lz4; });

    it("decodes a block written by hand: literals, then an overlapping match", () => {
        // "abc" as literals, then a match of 9 bytes at offset 3 ("abcabcabc"), then 5 literals.
        const block = Uint8Array.from([0x35, 0x61, 0x62, 0x63, 0x03, 0x00, 0x50, 0x76, 0x77, 0x78, 0x79, 0x7a]);
        expect(text(lz.lz4BlockDecode(block, 17))).to.equal("abcabcabcabcvwxyz");
    });

    it("round-trips text, repeats, long runs and random bytes", () => {
        let seed = 7;
        const rnd = () => { seed = (seed * 1103515245 + 12345) >>> 0; return seed >>> 24; };
        const cases: Uint8Array[] = [
            new Uint8Array(0),
            bytes("x"),
            bytes("short text"),
            bytes(JSON.stringify({ v: 1, k: Array.from({ length: 300 }, (_, i) => ["zed", "1999", "theoryofcapillarywaves", "", i + "|345"]) })),
            new Uint8Array(70000).fill(65),
            Uint8Array.from({ length: 5000 }, rnd),
            bytes("abcd".repeat(20) + "tail."),
        ];
        for (const c of cases) {
            const enc = lz.mozlz4Encode(c);
            expect(same(lz.mozlz4Decode(enc), c)).to.equal(true);
        }
        // Repetitive input compresses.
        expect(lz.mozlz4Encode(cases[4]).length).to.be.lessThan(1000);
    });

    it("refuses what is not a mozlz4 file, and a block that lies about its size", () => {
        expect(() => lz.mozlz4Decode(bytes("{\"v\":1}"))).to.throw(/not a mozlz4/);
        const enc = lz.mozlz4Encode(bytes("hello hello hello hello"));
        // The size field (bytes 8-11, little-endian) says 99.
        enc.set([99, 0, 0, 0], 8);
        expect(() => lz.mozlz4Decode(enc)).to.throw();
    });
});
