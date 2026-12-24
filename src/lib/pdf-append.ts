// Weavero's own small PDF appender (issue #71). MJT chose it on 2026-12-22 over two
// libraries, after a comparison on 1,022 PDFs; modules/outline-pdf.ts uses it.
//
// It adds an outline to a PDF by an INCREMENTAL UPDATE (ISO 32000-1, 7.5.6): the
// file's bytes stay as they are and a section is added after the last one. The
// section holds the document catalog again, with its /Outlines entry changed, the
// outline's own objects, and a cross-reference section that points back to the
// file's last one. Nothing else in the file is redefined.
//
// The reader half reads only what that needs: the cross-reference chain, the
// catalog and the page tree. It is STRICT on purpose. A PDF viewer repairs a
// damaged file by guessing; an update written on a guess can be read differently
// by the next viewer. So every section of the chain must read, every object must
// be where the cross-reference says, and the page tree must count what it says it
// counts -- otherwise the file is refused with a reason (WvPdfRefusal) and
// nothing is written.
//
// Pure: bytes in, bytes out. Decompression is passed in (Zotero ships pako).

import type { WvPdfOutline, WvPdfOutlineNode, WvPdfPage } from "./pdf-outline-map";

export type WvPdfRefusalCode =
    | "not-pdf"       // no PDF header, or no cross-reference at all
    | "damaged"       // a structure that does not read, or does not say the truth
    | "unsupported"   // valid, but outside what this reader knows
    | "too-large"     // over MAX_OBJECTS or MAX_UNPACKED
    | "encrypted" | "signed" | "certified" | "xfa";

export class WvPdfRefusal extends Error {
    constructor(readonly code: WvPdfRefusalCode, detail: string) {
        super(code + ": " + detail);
        this.name = "WvPdfRefusal";
    }
}
const damaged = (detail: string) => new WvPdfRefusal("damaged", detail);
const said = (e: unknown) => e instanceof Error ? e.message : typeof e === "string" ? e : "unknown error";

/** zlib data (RFC 1950) -> bytes; throws on damaged data; null, without unpacking the rest, past `max` bytes. */
export type WvInflate = (data: Uint8Array, max: number) => Uint8Array | null;

/** The part of pako (Zotero ships it) that wvPakoInflate uses. */
export interface WvPako {
    Inflate: new () => { onData: (chunk: Uint8Array) => void; push(d: Uint8Array, last: boolean): unknown; err: number; msg: string; ended: boolean };
}
/** pako's streaming inflater as a WvInflate: it stops at `max`, and data cut short is an error (pako itself reports none). */
export function wvPakoInflate(pako: WvPako): WvInflate {
    return (data, max) => {
        const chunks: Uint8Array[] = [], z = new pako.Inflate(), over = new Error("over the limit");
        let size = 0;
        z.onData = (c) => {
            size += c.length;
            if (size > max) throw over;
            chunks.push(c);
        };
        try { z.push(data, true); }
        catch (e) { if (e === over) return null; throw e; }
        if (z.err || !z.ended) throw new Error(z.msg || "incomplete compressed data");
        const out = new Uint8Array(size);
        let at = 0;
        for (const c of chunks) { out.set(c, at); at += c.length; }
        return out;
    };
}

/** The highest object number a copy may use. Ghostscript opens a copy numbered up to 3,000,000 and not one from
 *  4,000,000, poppler not one from 100,000,000; pdf.js opens them all, so a check in Zotero cannot show it
 *  (measured 2026-12-22, review finding 1). */
const MAX_OBJECTS = 1_000_000;
/** Cross-reference rows read, all sections together: each update may list every object again. */
const MAX_ROWS = 10 * MAX_OBJECTS;
/** Bytes that the structure of one file may unpack to, all its streams together. */
const MAX_UNPACKED = 256 * 1024 * 1024;

// ---- Objects ----

class Name { constructor(readonly name: string) {} }
class Ref { constructor(readonly num: number, readonly gen: number) {} }
/** A string keeps its source bytes: it is only ever copied. */
class Str { constructor(readonly raw: string) {} }
/** `spans`: each value's place in `src`, so that a dictionary is copied byte for byte. */
class Dict {
    readonly map = new Map<string, Obj>();
    readonly spans = new Map<string, [number, number, number]>();   // key start, value start, value end
    constructor(readonly src: Uint8Array) {}
    get(key: string): Obj { return this.map.get(key) ?? null; }
}
type Obj = null | boolean | number | Name | Ref | Str | Dict | Obj[];

const isName = (o: Obj, name: string) => o instanceof Name && o.name === name;
const isInt = (o: Obj): o is number => typeof o === "number" && Number.isSafeInteger(o) && o >= 0;

const enum C { LF = 10, CR = 13, Hash = 35, Percent = 37, LParen = 40, RParen = 41, Slash = 47, Lt = 60, Gt = 62, LBracket = 91, Backslash = 92, RBracket = 93 }
const isSpace = (c: number) => c === 32 || c === 10 || c === 13 || c === 9 || c === 12 || c === 0;
const isDelim = (c: number) => c === C.LParen || c === C.RParen || c === C.Lt || c === C.Gt || c === C.LBracket || c === C.RBracket
    || c === 123 || c === 125 || c === C.Slash || c === C.Percent;

function ascii(b: Uint8Array, from: number, to: number): string {
    let s = "";
    for (let i = from, end = Math.min(to, b.length); i < end; i++) s += String.fromCharCode(b[i]);
    return s;
}
const bytesOf = (s: string) => Uint8Array.from(s, (c) => c.charCodeAt(0));

function isAt(b: Uint8Array, word: string, at: number): boolean {
    if (at < 0 || at + word.length > b.length) return false;
    for (let i = 0; i < word.length; i++) if (b[at + i] !== word.charCodeAt(i)) return false;
    return true;
}
function find(b: Uint8Array, word: string, from: number): number {
    const first = word.charCodeAt(0);
    for (let i = b.indexOf(first, from); i >= 0; i = b.indexOf(first, i + 1)) if (isAt(b, word, i)) return i;
    return -1;
}
function findLast(b: Uint8Array, word: string): number {
    const first = word.charCodeAt(0);
    for (let i = b.lastIndexOf(first); i >= 0; i = i ? b.lastIndexOf(first, i - 1) : -1) if (isAt(b, word, i)) return i;
    return -1;
}

const MAX_NESTING = 100;

class Lexer {
    constructor(readonly b: Uint8Array, public pos: number) {}

    skip(): void {
        const b = this.b;
        for (; this.pos < b.length; this.pos++) {
            if (b[this.pos] === C.Percent) {
                while (this.pos < b.length && b[this.pos] !== C.LF && b[this.pos] !== C.CR) this.pos++;
            }
            else if (!isSpace(b[this.pos])) return;
        }
    }
    word(): string {
        this.skip();
        const from = this.pos, b = this.b;
        while (this.pos < b.length && !isSpace(b[this.pos]) && !isDelim(b[this.pos])) this.pos++;
        return ascii(b, from, this.pos);
    }
    /** The next word when it is `w`; the position does not move otherwise. */
    take(w: string): boolean {
        const save = this.pos;
        if (this.word() === w) return true;
        this.pos = save;
        return false;
    }
    int(): number {
        const w = this.word();
        if (!/^\d{1,15}$/.test(w)) throw damaged("a number was expected at byte " + this.pos);
        return Number(w);
    }
    name(): Name {
        this.pos++;
        const from = this.pos, b = this.b;
        while (this.pos < b.length && !isSpace(b[this.pos]) && !isDelim(b[this.pos])) this.pos++;
        return new Name(ascii(b, from, this.pos)
            .replace(/#([0-9a-fA-F]{2})/g, (_, h: string) => String.fromCharCode(parseInt(h, 16))));
    }
    private str(): Str {
        const b = this.b, from = this.pos;
        if (b[from] === C.Lt) {
            this.pos = b.indexOf(C.Gt, from) + 1;
            if (!this.pos) throw damaged("a string does not end");
            return new Str(ascii(b, from, this.pos));
        }
        for (let depth = 0; this.pos < b.length; this.pos++) {
            const c = b[this.pos];
            if (c === C.Backslash) this.pos++;
            else if (c === C.LParen) depth++;
            else if (c === C.RParen && --depth === 0) { this.pos++; return new Str(ascii(b, from, this.pos)); }
        }
        throw damaged("a string does not end");
    }
    object(nesting = 0): Obj {
        if (nesting > MAX_NESTING) throw damaged("objects nested too deep");
        this.skip();
        const b = this.b;
        if (this.pos >= b.length) throw damaged("the file ends inside an object");
        const c = b[this.pos];
        if (c === C.Slash) return this.name();
        if (c === C.LParen) return this.str();
        if (c === C.Lt) return b[this.pos + 1] === C.Lt ? this.dict(nesting) : this.str();
        if (c === C.LBracket) {
            const out: Obj[] = [];
            for (this.pos++; ;) {
                this.skip();
                if (b[this.pos] === C.RBracket) { this.pos++; return out; }
                out.push(this.object(nesting + 1));
            }
        }
        const w = this.word();
        if (/^\d{1,10}$/.test(w)) {
            const save = this.pos;
            const gen = this.word();
            if (/^\d{1,5}$/.test(gen) && this.word() === "R") return new Ref(Number(w), Number(gen));
            this.pos = save;
        }
        if (w === "true") return true;
        if (w === "false") return false;
        if (w === "null") return null;
        if (/^[-+.\d]+$/.test(w)) return parseFloat(w) || 0;
        throw damaged("an object does not read at byte " + this.pos);
    }
    private dict(nesting: number): Dict {
        const d = new Dict(this.b);
        for (this.pos += 2; ;) {
            this.skip();
            if (isAt(this.b, ">>", this.pos)) { this.pos += 2; return d; }
            if (this.b[this.pos] !== C.Slash) throw damaged("a dictionary does not read at byte " + this.pos);
            const start = this.pos, key = this.name().name;
            const from = this.pos, value = this.object(nesting + 1);
            // Viewers do not agree on which of two equal keys counts.
            if (d.map.has(key)) throw damaged("a dictionary has /" + key + " twice");
            d.map.set(key, value);
            d.spans.set(key, [start, from, this.pos]);
        }
    }
}

// ---- The file ----

/** Where an object is: at `at` in the file, or number `at` of the object stream `inStream`. */
interface Entry { at: number; gen: number; inStream: number }

export interface WvPdfFile {
    /** The pages in reading order, for wvPdfOutline. */
    readonly pages: readonly WvPdfPage[];
    /** The PDF has an outline of its own (the update replaces it). */
    readonly hadOutline: boolean;
    /** Only for wvPdfOutlineUpdate. */
    readonly inner: Reader;
}

class Reader {
    /** null = no such object: an older section must not bring it back. Freed ones, and those listed in use
     *  at offset 0: macOS writes its unused numbers so, and pdf.js reads them as absent. */
    private readonly entries = new Map<number, Entry | null>();
    /** Numbers that a table lists as free: the /XRefStm of the same section may still place them. */
    private freed = new Set<number>();
    private rows = 0;
    private room = MAX_UNPACKED;
    private readonly unpacked = new Map<number, { data: Uint8Array; at: Map<number, number> }>();
    readonly pages: WvPdfPage[] = [];
    readonly pageRefs: Ref[] = [];
    readonly trailer: Dict;
    readonly rootRef: Ref;
    readonly catalog: Dict;
    /** The file's last cross-reference section: where it is, and its kind. */
    readonly lastXref: number;
    readonly streamXref: boolean;
    readonly firstFree: number;

    constructor(readonly b: Uint8Array, private readonly inflate: WvInflate, private readonly marks?: readonly number[]) {
        // Offsets count from the header; what comes before it shifts them all.
        if (!isAt(b, "%PDF-", 0)) {
            throw find(b.subarray(0, 1024), "%PDF-", 0) > 0
                ? new WvPdfRefusal("unsupported", "the PDF does not start at the file's first byte")
                : new WvPdfRefusal("not-pdf", "no PDF header");
        }
        const mark = findLast(b, "startxref");
        if (mark < 0) throw new WvPdfRefusal("not-pdf", "no cross-reference (the end of the file may be missing)");
        const end = new Lexer(b, mark + 9);
        this.lastXref = end.int();
        // Objects after the last cross-reference: a later update that was cut off.
        if (/\d\s+\d+\s+obj\b/.test(ascii(b, end.pos, end.pos + 1_000_000))) throw damaged("objects after the last cross-reference");

        const seen = new Set<number>();
        let trailer: Dict | null = null, stream = false;
        for (let next: number | null = this.lastXref; next !== null;) {
            if (seen.has(next)) throw damaged("the cross-reference sections run in a circle");
            seen.add(next);
            this.freed = new Set();
            const s = this.section(next);
            if (!trailer) { trailer = s.trailer; stream = s.stream; }
            const locked = (d: Dict) => { if (d.get("Encrypt") !== null) throw new WvPdfRefusal("encrypted", "the PDF is encrypted"); };
            locked(s.trailer);
            const hybrid = s.trailer.get("XRefStm");
            if (hybrid !== null) {
                if (!isInt(hybrid) || s.stream) throw damaged("/XRefStm does not read");
                locked(this.section(hybrid, this.freed).trailer);
            }
            const prev = s.trailer.get("Prev");
            if (prev !== null && !isInt(prev)) throw damaged("/Prev does not read");
            next = prev as number | null;
        }
        this.trailer = trailer as Dict;
        this.streamXref = stream;
        this.checkEntries();

        const size = this.trailer.get("Size");
        if (!isInt(size)) throw damaged("the trailer has no /Size");
        let max = 0;
        for (const n of this.entries.keys()) if (n > max) max = n;
        // Not simply max + 1: a reference to a number that has no object yet must not find one of ours.
        this.firstFree = Math.max(size, max + 1);
        checkNumber(this.firstFree);

        const root = this.trailer.get("Root");
        if (!(root instanceof Ref)) throw damaged("the trailer has no /Root");
        this.rootRef = root;
        const catalog = this.fetch(root);
        if (!(catalog instanceof Dict) || !(catalog.get("Pages") instanceof Ref)) throw damaged("the document catalog does not read");
        this.catalog = catalog;
        this.checkRights();
        this.readPages(catalog.get("Pages") as Ref);
    }

    /** One cross-reference section. The newest is read first: an entry already known stays, but for `hidden` ones: a
     *  hybrid file's table calls the objects free that its /XRefStm places (ISO 32000-1, 7.5.8.4). */
    private section(at: number, hidden?: Set<number>): { trailer: Dict; stream: boolean } {
        if (at <= 0 || at >= this.b.length) throw damaged("a cross-reference is outside the file");
        const lex = new Lexer(this.b, at);
        lex.skip();
        if (!lex.take("xref")) return { trailer: this.xrefStream(lex, hidden), stream: true };
        while (!lex.take("trailer")) {
            const first = lex.int(), count = lex.int();
            for (let i = 0; i < count; i++) {
                const offset = lex.int(), gen = lex.int(), kind = lex.word();
                if (kind !== "n" && kind !== "f") throw damaged("a cross-reference entry does not read");
                if (kind === "f" && !this.entries.has(first + i)) this.freed.add(first + i);
                this.enter(first + i, kind === "n" && offset ? { at: offset, gen, inStream: 0 } : null);
            }
        }
        const trailer = lex.object();
        if (!(trailer instanceof Dict)) throw damaged("a trailer does not read");
        return { trailer, stream: false };
    }
    private enter(num: number, e: Entry | null, hidden?: Set<number>): void {
        if (++this.rows > MAX_ROWS) throw new WvPdfRefusal("too-large", "more than " + MAX_ROWS + " cross-reference entries");
        if (this.entries.has(num) && !(hidden && hidden.has(num))) return;
        this.entries.set(num, e);
        if (this.entries.size > MAX_OBJECTS) throw new WvPdfRefusal("too-large", "more than " + MAX_OBJECTS + " objects");
    }
    private xrefStream(lex: Lexer, hidden?: Set<number>): Dict {
        lex.int(); lex.int();
        if (!lex.take("obj")) throw damaged("no cross-reference where the file says it is");
        const dict = lex.object();
        if (!(dict instanceof Dict) || !isName(dict.get("Type"), "XRef")) throw damaged("no cross-reference where the file says it is");
        const data = this.streamData(dict, lex);
        const w = dict.get("W"), size = dict.get("Size");
        if (!Array.isArray(w) || w.length < 3 || !w.every((n) => isInt(n) && n <= 8) || !isInt(size)) throw damaged("a cross-reference stream does not read");
        const [w0, w1, w2] = w as number[];
        if (!(w0 + w1 + w2)) throw damaged("a cross-reference stream does not read");
        const index = dict.get("Index") ?? [0, size];
        if (!Array.isArray(index) || index.length % 2 || !index.every(isInt)) throw damaged("a cross-reference stream does not read");
        let p = 0;
        const field = (n: number, none: number) => {
            if (!n) return none;
            let v = 0;
            for (let i = 0; i < n; i++) v = v * 256 + data[p++];
            return v;
        };
        for (let s = 0; s < index.length; s += 2) {
            const first = index[s] as number, count = index[s + 1] as number;
            if (p + count * (w0 + w1 + w2) > data.length) throw damaged("a cross-reference stream is too short");
            for (let i = 0; i < count; i++) {
                const type = field(w0, 1), a = field(w1, 0), c = field(w2, 0);
                if (type === 1 && a) this.enter(first + i, { at: a, gen: c, inStream: 0 }, hidden);
                else if (type === 2) this.enter(first + i, { at: c, gen: 0, inStream: a }, hidden);
                else this.enter(first + i, null, hidden);
            }
        }
        return dict;
    }

    /** Every object is where the cross-reference says: what a viewer that has to repair the file finds out. */
    private checkEntries(): void {
        for (const [num, e] of this.entries) {
            if (!e || num === 0) continue;
            if (e.inStream) {
                const s = this.entries.get(e.inStream);
                if (!s || s.inStream) throw damaged("object " + num + " is in a stream that is not there");
                continue;
            }
            this.objectAt(num, e);
        }
    }
    private objectAt(num: number, e: Entry): Lexer {
        const lex = new Lexer(this.b, e.at);
        if (e.at <= 0 || e.at >= this.b.length || lex.word() !== String(num) || lex.word() !== String(e.gen) || !lex.take("obj")) {
            throw damaged("object " + num + " is not where the cross-reference says");
        }
        return lex;
    }

    private streamData(dict: Dict, lex: Lexer): Uint8Array {
        if (!lex.take("stream")) throw damaged("a stream does not read");
        if (this.b[lex.pos] === C.CR) lex.pos++;
        if (this.b[lex.pos] === C.LF) lex.pos++;
        const length = this.resolve(dict.get("Length"));
        const from = lex.pos;
        if (!isInt(length) || from + length > this.b.length) throw damaged("a stream has no usable /Length");
        lex.pos = from + length;
        // Not take(): `%` in stray bytes would read as a comment.
        while (isSpace(this.b[lex.pos])) lex.pos++;
        if (!isAt(this.b, "endstream", lex.pos)) throw damaged("a stream does not end where it says");
        const data = this.b.subarray(from, from + length);

        let filter = this.resolve(dict.get("Filter")), parms = this.resolve(dict.get("DecodeParms"));
        if (Array.isArray(filter)) {
            if (filter.length > 1) throw new WvPdfRefusal("unsupported", "a structure stream with several filters");
            filter = this.resolve(filter[0] ?? null);
            parms = Array.isArray(parms) ? this.resolve(parms[0] ?? null) : parms;
        }
        if (filter === null) return data;
        if (!isName(filter, "FlateDecode")) throw new WvPdfRefusal("unsupported", "a structure stream that is not Flate");
        let out: Uint8Array | null;
        try { out = this.inflate(data, this.room); }
        catch (e) { throw damaged("a compressed structure does not unpack (" + said(e) + ")"); }
        if (!out || out.length > this.room) throw new WvPdfRefusal("too-large", "the structure unpacks to more than " + MAX_UNPACKED + " bytes");
        this.room -= out.length;
        return parms instanceof Dict ? this.unpredict(out, parms) : out;
    }
    /** Undoes the PNG row filters that cross-reference streams nearly always have. */
    private unpredict(data: Uint8Array, parms: Dict): Uint8Array {
        const num = (key: string, none: number) => { const v = this.resolve(parms.get(key)); return isInt(v) ? v : none; };
        const predictor = num("Predictor", 1);
        if (predictor === 1) return data;
        if (predictor < 10 || num("BitsPerComponent", 8) !== 8) throw new WvPdfRefusal("unsupported", "predictor " + predictor);
        const bpp = num("Colors", 1), row = bpp * num("Columns", 1);
        if (!row || data.length % (row + 1)) throw damaged("a compressed structure has a broken row");
        const rows = data.length / (row + 1), out = new Uint8Array(rows * row);
        for (let r = 0; r < rows; r++) {
            const type = data[r * (row + 1)], src = r * (row + 1) + 1, to = r * row;
            if (type > 4) throw damaged("a compressed structure has a broken row");
            for (let i = 0; i < row; i++) {
                const left = i >= bpp ? out[to + i - bpp] : 0;
                const up = r ? out[to + i - row] : 0;
                const corner = r && i >= bpp ? out[to + i - row - bpp] : 0;
                let guess = 0;
                if (type === 1) guess = left;
                else if (type === 2) guess = up;
                else if (type === 3) guess = (left + up) >> 1;
                else if (type === 4) {
                    const p = left + up - corner, a = Math.abs(p - left), b = Math.abs(p - up), c = Math.abs(p - corner);
                    guess = a <= b && a <= c ? left : b <= c ? up : corner;
                }
                out[to + i] = data[src + i] + guess;
            }
        }
        return out;
    }

    /** The object, or null when the file has none by that number (as ISO 32000-1, 7.3.10 says). */
    fetch(ref: Ref): Obj {
        const e = this.entries.get(ref.num);
        if (!e || e.gen !== ref.gen) return null;
        if (!e.inStream) {
            const lex = this.objectAt(ref.num, e), o = lex.object();
            // Where the end is missing, one viewer reads on and another repairs the file.
            if (!lex.take("endobj") && !lex.take("stream")) throw damaged("object " + ref.num + " does not end");
            return o;
        }
        let s = this.unpacked.get(e.inStream);
        if (!s) {
            const lex = this.objectAt(e.inStream, this.entries.get(e.inStream) as Entry);
            const dict = lex.object();
            if (!(dict instanceof Dict) || !isName(dict.get("Type"), "ObjStm")) throw damaged("an object stream does not read");
            const data = this.streamData(dict, lex);
            const n = this.resolve(dict.get("N")), first = this.resolve(dict.get("First"));
            if (!isInt(n) || !isInt(first)) throw damaged("an object stream does not read");
            const head = new Lexer(data, 0), at = new Map<number, number>();
            for (let i = 0; i < n; i++) at.set(head.int(), first + head.int());
            this.unpacked.set(e.inStream, s = { data, at });
        }
        const at = s.at.get(ref.num);
        if (at === undefined) throw damaged("object " + ref.num + " is not in its stream");
        return new Lexer(s.data, at).object();
    }
    resolve(o: Obj): Obj {
        for (let i = 0; o instanceof Ref; i++) {
            if (i > 20) throw damaged("references run in a circle");
            o = this.fetch(o);
        }
        return o;
    }

    /** Files whose meaning an update would change: signed ones, and XFA forms (their pages are not the PDF's). */
    private checkRights(): void {
        const perms = this.resolve(this.catalog.get("Perms"));
        if (perms instanceof Dict && perms.get("DocMDP") !== null) throw new WvPdfRefusal("certified", "the PDF is certified");
        if (this.hasSignature()) throw new WvPdfRefusal("signed", "the PDF is signed");
        const form = this.resolve(this.catalog.get("AcroForm"));
        if (form instanceof Dict && form.get("XFA") !== null) throw new WvPdfRefusal("xfa", "the PDF is an XFA form");
    }

    /** A signature's /ByteRange is never compressed (ISO 32000-1, 12.8.1), so the file's bytes show it. The words
     *  count unless they are in the data of a stream; where that is not sure, they count. */
    private hasSignature(): boolean {
        const hits = this.marks || [...wvPdfSignatureMarks(this.b)].flat();
        if (!hits.length) return false;
        const placed = [...this.entries].flatMap(([num, e]) => e && !e.inStream ? [{ num, e }] : []).sort((x, y) => x.e.at - y.e.at);
        const data = (o: typeof placed[number]): [number, number] | null => {
            try {
                const lex = this.objectAt(o.num, o.e), dict = lex.object();
                if (!(dict instanceof Dict) || !lex.take("stream")) return null;
                const length = this.resolve(dict.get("Length")), from = lex.pos;
                return isInt(length) ? [from, from + length] : null;
            }
            catch (e) { return null; }
        };
        const known = new Map<number, [number, number] | null>();
        return hits.some((hit) => {
            let lo = 0, hi = placed.length;
            while (lo < hi) { const mid = (lo + hi) >> 1; if (placed[mid].e.at <= hit) lo = mid + 1; else hi = mid; }
            if (!lo) return true;
            if (!known.has(lo)) known.set(lo, data(placed[lo - 1]));
            const span = known.get(lo);
            return !span || hit < span[0] || hit >= span[1];
        });
    }

    private readPages(top: Ref): void {
        const seen = new Set<number>();
        const box = (o: Obj): number[] | null => {
            const a = this.resolve(o);
            if (!Array.isArray(a) || a.length < 4) return null;
            const n = a.slice(0, 4).map((v) => this.resolve(v));
            if (!n.every((v): v is number => typeof v === "number")) return null;
            const r = [Math.min(n[0], n[2]), Math.min(n[1], n[3]), Math.max(n[0], n[2]), Math.max(n[1], n[3])];
            return r[2] > r[0] && r[3] > r[1] ? r : null;
        };
        interface Inherited { media: number[] | null; crop: number[] | null; rotate: number }
        const walk = (ref: Obj, up: Inherited, nesting: number): number => {
            if (!(ref instanceof Ref) || seen.has(ref.num) || nesting > MAX_NESTING) throw damaged("the page tree does not read");
            seen.add(ref.num);
            const node = this.fetch(ref);
            if (!(node instanceof Dict)) throw damaged("page object " + ref.num + " does not read");
            const turn = this.resolve(node.get("Rotate"));
            const own: Inherited = {
                media: box(node.get("MediaBox")) || up.media, crop: box(node.get("CropBox")) || up.crop,
                rotate: typeof turn === "number" ? turn : up.rotate };
            const kids = this.resolve(node.get("Kids"));
            if (kids === null) {
                // Not only "no /Kids": a damaged reference can lead to any other object.
                if (!nesting || !isName(this.resolve(node.get("Type")), "Page")) throw damaged("page object " + ref.num + " is not a page");
                const media = own.media || [0, 0, 612, 792], c = own.crop || media;
                const cut = [Math.max(media[0], c[0]), Math.max(media[1], c[1]), Math.min(media[2], c[2]), Math.min(media[3], c[3])];
                this.pageRefs.push(ref);
                this.pages.push({ view: cut[2] > cut[0] && cut[3] > cut[1] ? cut : media, rotate: own.rotate });
                return 1;
            }
            if (!Array.isArray(kids)) throw damaged("the page tree does not read");
            let count = 0;
            for (const kid of kids) count += walk(kid, own, nesting + 1);
            // A viewer finds page N by these counts: a wrong one sends it to another page.
            if (this.resolve(node.get("Count")) !== count) throw damaged("the page tree does not count its pages right");
            return count;
        };
        if (!walk(top, { media: null, crop: null, rotate: 0 }, 0)) throw damaged("the PDF has no page");
    }
}

/** Bytes per step of the two passes over a whole file: 1 to 5 ms each. */
const STEP = 1 << 18;

/** Where the file says /ByteRange, in steps: the passes over the whole file, which a caller on the main thread
 *  spreads over time and hands to wvReadPdf. */
export function* wvPdfSignatureMarks(b: Uint8Array, step = STEP): Generator<number[], void, void> {
    for (let at = 0; at < b.length; at += step) yield marksIn(b, at, step);
}
// Its own function, as sameBytes: a loop in a generator runs slower (lib/ref-citedby.ts).
function marksIn(b: Uint8Array, at: number, step: number): number[] {
    const word = "/ByteRange", hits: number[] = [];
    const part = b.subarray(at, at + step), wide = b.subarray(at, at + step + word.length - 1);
    for (let i = find(wide, word, 0); i >= 0; i = find(wide, word, i + 1)) hits.push(at + i);
    // Any letter may be written #xx: 9 letters of 3 bytes at most.
    for (let i = part.indexOf(C.Hash); i >= 0; i = part.indexOf(C.Hash, i + 1)) {
        let from = at + i;
        while (from > 0 && at + i - from < 27 && b[from] !== C.Slash) from--;
        if (b[from] === C.Slash && new Lexer(b, from).name().name === "ByteRange") hits.push(from);
    }
    return hits;
}

/** Whether `whole` is `parts` one after the other, in steps: each gives whether its bytes are the same. */
export function* wvSameBytes(whole: Uint8Array, parts: readonly Uint8Array[], step = STEP): Generator<boolean, void, void> {
    if (whole.length !== parts.reduce((n, p) => n + p.length, 0)) { yield false; return; }
    let at = 0;
    for (const p of parts) {
        for (let i = 0; i < p.length; i += step) yield sameBytes(whole.subarray(at + i), p.subarray(i, i + step));
        at += p.length;
    }
}
function sameBytes(a: Uint8Array, b: Uint8Array): boolean {
    for (let i = 0; i < b.length; i++) if (a[i] !== b[i]) return false;
    return true;
}

function checkNumber(num: number): void {
    if (num > MAX_OBJECTS) throw new WvPdfRefusal("too-large", "object numbers over " + MAX_OBJECTS);
}

/** Reads what an update needs, or throws a WvPdfRefusal. `marks`: all of wvPdfSignatureMarks (none = found here). */
export function wvReadPdf(bytes: Uint8Array, inflate: WvInflate, marks?: readonly number[]): WvPdfFile {
    let inner: Reader;
    try { inner = new Reader(bytes, inflate, marks); }
    catch (e) {
        if (e instanceof WvPdfRefusal) throw e;
        throw damaged("unexpected: " + said(e));
    }
    const own = inner.resolve(inner.catalog.get("Outlines"));
    return { pages: inner.pages, hadOutline: own instanceof Dict && own.get("First") !== null, inner };
}

// ---- The update ----

/** A text string: plain ASCII as it is, everything else as UTF-16BE with its mark. */
function textString(s: string): string {
    if (/^[\x20-\x7e]*$/.test(s)) return "(" + s.replace(/[\\()]/g, "\\$&") + ")";
    let hex = "FEFF";
    for (let i = 0; i < s.length; i++) hex += s.charCodeAt(i).toString(16).toUpperCase().padStart(4, "0");
    return "<" + hex + ">";
}
const uriString = (url: string) => textString(url.replace(/[^\x21-\x7e]+/g, encodeURI));

/** The bytes to put after the file's own so that it shows `outline`. */
export function wvPdfOutlineUpdate(file: WvPdfFile, outline: WvPdfOutline): Uint8Array {
    const r = file.inner, b = r.b;
    const parts: string[] = [];
    let at = b.length;
    const add = (s: string) => { parts.push(s); at += s.length; };
    const placed: Array<{ num: number; gen: number; at: number }> = [];
    const object = (num: number, gen: number, body: string) => {
        placed.push({ num, gen, at });
        add(num + " " + gen + " obj\n" + body + "\nendobj\n");
    };
    const last = b[b.length - 1];
    if (last !== C.LF && last !== C.CR) add("\n");

    // The catalog again, byte for byte but for /Outlines.
    const top = r.firstFree;
    let catalog = "<<";
    for (const [key, [start, , end]] of r.catalog.spans) if (key !== "Outlines") catalog += ascii(r.catalog.src, start, end) + "\n";
    object(r.rootRef.num, r.rootRef.gen, catalog + "/Outlines " + top + " 0 R>>");

    // Numbers first, in reading order, then each entry with its neighbours'. No recursion: a list may be deep.
    const num = new Map<WvPdfOutlineNode, number>();
    const order: Array<{ node: WvPdfOutlineNode; parent: number; siblings: WvPdfOutlineNode[]; i: number }> = [];
    const todo = outline.items.map((node, i) => ({ node, parent: top, siblings: outline.items, i })).reverse();
    for (let next = todo.pop(); next; next = todo.pop()) {
        const own = top + 1 + order.length;
        num.set(next.node, own);
        order.push(next);
        const kids = next.node.items;
        for (let i = kids.length - 1; i >= 0; i--) todo.push({ node: kids[i], parent: own, siblings: kids, i });
    }
    checkNumber(top + 2 + order.length);
    const ref = (n: WvPdfOutlineNode) => num.get(n) + " 0 R";
    const ends = (items: WvPdfOutlineNode[]) => "/First " + ref(items[0]) + "/Last " + ref(items[items.length - 1]);
    object(top, 0, "<</Type/Outlines" + (outline.items.length ? ends(outline.items) + "/Count " + outline.items.length : "") + ">>");
    for (const { node, parent, siblings, i } of order) {
        let s = "<</Title " + textString(node.title) + "/Parent " + parent + " 0 R";
        if (i) s += "/Prev " + ref(siblings[i - 1]);
        if (i + 1 < siblings.length) s += "/Next " + ref(siblings[i + 1]);
        if (node.items.length) s += ends(node.items) + "/Count -" + node.items.length;   // negative: closed
        if (node.dest) {
            const page = r.pageRefs[node.dest.pageIndex];
            s += "/Dest[" + page.num + " " + page.gen + " R/XYZ " + node.dest.left + " " + node.dest.top + " null]";
        }
        else if (node.url) s += "/A<</S/URI/URI " + uriString(node.url) + ">>";
        object(num.get(node) as number, 0, s + ">>");
    }

    // The cross-reference, of the kind the file's last one has, and what the trailer must repeat.
    const xref = at, free = top + 1 + order.length;
    if (r.streamXref) placed.push({ num: free, gen: 0, at });
    placed.sort((x, y) => x.num - y.num);
    let trailer = "/Size " + (r.streamXref ? free + 1 : free) + "/Root " + r.rootRef.num + " " + r.rootRef.gen + " R/Prev " + r.lastXref;
    const copy = (key: string) => { const s = r.trailer.spans.get(key); return s ? ascii(r.trailer.src, s[1], s[2]) : ""; };
    // The standard wants a reference there; viewers read a dictionary too, and show its title.
    const info = r.trailer.get("Info");
    if (info instanceof Ref || info instanceof Dict) trailer += "/Info " + copy("Info");
    const id = r.resolve(r.trailer.get("ID")), name = Array.isArray(id) && id.length === 2 ? r.resolve(id[0]) : null;
    // The first half names the document and stays, the second its version (ISO 32000-1, 14.4).
    if (name instanceof Str) trailer += "/ID[" + name.raw + "<" + stamp(parts, b.length) + ">]";

    const runs: Array<typeof placed> = [];
    for (const p of placed) {
        const run = runs[runs.length - 1];
        if (run && run[run.length - 1].num + 1 === p.num) run.push(p);
        else runs.push([p]);
    }
    if (r.streamXref) {
        const wide = Math.max(1, Math.ceil(Math.log2(at + 1) / 8));
        let rows = "";
        for (const p of placed) {
            rows += "\x01";
            for (let i = wide - 1; i >= 0; i--) rows += String.fromCharCode(Math.floor(p.at / 256 ** i) % 256);
            rows += String.fromCharCode(p.gen >> 8, p.gen & 255);
        }
        add(free + " 0 obj\n<</Type/XRef" + trailer + "/Index[" + runs.map((x) => x[0].num + " " + x.length).join(" ") + "]/W[1 " + wide + " 2]/Length "
            + rows.length + ">>\nstream\n" + rows + "\nendstream\nendobj\n");
    }
    else {
        add("xref\n" + runs.map((x) => x[0].num + " " + x.length + "\n"
            + x.map((p) => String(p.at).padStart(10, "0") + " " + String(p.gen).padStart(5, "0") + " n \n").join("")).join("")
            + "trailer\n<<" + trailer + ">>\n");
    }
    add("startxref\n" + xref + "\n%%EOF\n");
    return bytesOf(parts.join(""));
}

/** 16 bytes that change with what is written (FNV-1a, four lanes): an identifier, not a protection. */
function stamp(parts: string[], seed: number): string {
    const h = [seed, 0x811c9dc5, 0x9e3779b9, 0x85ebca6b].map((n) => n >>> 0);
    for (const s of parts) for (let i = 0; i < s.length; i++) h[i & 3] = Math.imul(h[i & 3] ^ s.charCodeAt(i), 0x01000193) >>> 0;
    return h.map((n) => n.toString(16).toUpperCase().padStart(8, "0")).join("");
}
