// mozlz4 (Firefox's / Zotero's IOUtils `compress: true` files): the 8-byte magic
// "mozLz40\0", the decompressed size as a 32-bit little-endian number, then one LZ4
// BLOCK (https://github.com/lz4/lz4/blob/dev/doc/lz4_Block_format.md). Weavero's
// Cited by entries store writes its files so (cited-by.ts _wvCbEntWrite). The
// Citation Graph scripts read them in Node, which has no LZ4: this is the format,
// written out (no package, by the rule on third-party code). The encoder is a plain
// greedy one, for the made-up libraries of citegraph-fixture.mjs; it keeps the
// format's end rules (the last 5 bytes literals, no match starting in the last 12).

const MAGIC = Buffer.from("mozLz40\0", "latin1");

/** Decode one LZ4 block into `size` bytes. Throws on a corrupt block. */
export function lz4BlockDecode(src, size) {
    const out = new Uint8Array(size);
    let i = 0, o = 0;
    while (i < src.length) {
        const token = src[i++];
        let lit = token >>> 4;
        if (lit === 15) {
            let b;
            do { b = src[i++]; lit += b; } while (b === 255 && i < src.length);
        }
        if (i + lit > src.length || o + lit > size) throw new Error("lz4: literals past the end");
        out.set(src.subarray(i, i + lit), o);
        i += lit; o += lit;
        if (i >= src.length) break;
        const off = src[i] | (src[i + 1] << 8);
        i += 2;
        let ml = token & 15;
        if (ml === 15) {
            let b;
            do { b = src[i++]; ml += b; } while (b === 255 && i < src.length);
        }
        ml += 4;
        let p = o - off;
        if (!off || p < 0 || o + ml > size) throw new Error("lz4: bad match");
        // Byte by byte: a match may overlap what it writes (an offset shorter than its length).
        for (let k = 0; k < ml; k++) out[o++] = out[p++];
    }
    if (o !== size) throw new Error("lz4: " + o + " bytes, " + size + " expected");
    return out;
}

/** Encode bytes as one LZ4 block (greedy, a 64 K-entry hash of 4 bytes). */
export function lz4BlockEncode(src) {
    const n = src.length;
    const out = [];
    const ht = new Int32Array(1 << 16).fill(-1);
    const len = (v) => { while (v >= 255) { out.push(255); v -= 255; } out.push(v); };
    const seq = (anchor, end, off, ml) => {
        const lit = end - anchor;
        out.push(((lit >= 15 ? 15 : lit) << 4) | (off ? (ml - 4 >= 15 ? 15 : ml - 4) : 0));
        if (lit >= 15) len(lit - 15);
        for (let k = anchor; k < end; k++) out.push(src[k]);
        if (!off) return;
        out.push(off & 255, off >>> 8);
        if (ml - 4 >= 15) len(ml - 4 - 15);
    };
    const hash = (p) => (Math.imul(src[p] | (src[p + 1] << 8) | (src[p + 2] << 16) | (src[p + 3] << 24), 2654435761) >>> 16);
    let anchor = 0, i = 0;
    const mfLimit = n - 12, matchEnd = n - 5;
    while (i < mfLimit) {
        const h = hash(i), ref = ht[h];
        ht[h] = i;
        if (ref >= 0 && i - ref <= 65535 && src[ref] === src[i] && src[ref + 1] === src[i + 1] && src[ref + 2] === src[i + 2] && src[ref + 3] === src[i + 3]) {
            let ml = 4;
            while (i + ml < matchEnd && src[ref + ml] === src[i + ml]) ml++;
            seq(anchor, i, i - ref, ml);
            i += ml;
            anchor = i;
        }
        else i++;
    }
    seq(anchor, n, 0, 0);
    return Uint8Array.from(out);
}

/** A mozlz4 file's bytes -> its content's bytes. */
export function mozlz4Decode(buf) {
    const b = Buffer.from(buf.buffer, buf.byteOffset, buf.byteLength);
    if (b.length < 12 || !b.subarray(0, 8).equals(MAGIC)) throw new Error("mozlz4: not a mozlz4 file");
    return lz4BlockDecode(b.subarray(12), b.readUInt32LE(8));
}

/** Content bytes -> a mozlz4 file's bytes. */
export function mozlz4Encode(data) {
    const head = Buffer.alloc(12);
    MAGIC.copy(head, 0);
    head.writeUInt32LE(data.length, 8);
    return Buffer.concat([head, Buffer.from(lz4BlockEncode(data))]);
}
