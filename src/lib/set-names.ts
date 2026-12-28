// The works in no library that the user's papers cite, found by any key they are printed under (set-lists.ts wvSlRefsSteps' `names`),
// packed: a library of 19,000 papers cites 400,000 of them under more than a million keys, and the table behind the Connections
// window is kept while Zotero runs (modules/connections-table.ts). Pure: no Zotero, no IO.
//
// The works on the map (`whole`) stay the objects the graph knows them by. The others are cited by one or two papers: a few numbers
// each and a piece of text, made an object again when asked for, the same one each time. The keys are not kept, but two numbers
// made of each: the place in the table and what is there to tell it from the others (32 bits; a wrong work is met once in billions).
// The same two numbers tell the keys apart while the works are counted (WvSnKeys): two keys that had both alike would be one, and their
// works joined; 64 bits, for 1.2 million keys one chance in 25 million.

import type { WvCbSteps } from "./ref-citedby";
import type { WvSlCited } from "./set-lists";

/** Where a work is found by one of its keys: a Map does too. */
export interface WvSlNames { get(key: string): WvSlCited | undefined }

/** Works whose text is in one string; between two of its fields. */
const CHUNK = 1024, SEP = "\t", ODD = /\n|\t.*\t.*\t/;

let ha = 0, hb = 0;
/** Two numbers of `s`, in `ha` and `hb`. The tables kept on disk (table-file.ts) hold them: made otherwise, each of those is wrong. */
function hash(s: string): void {
    let a = 0x811c9dc5, b = 0x1000193;
    for (let i = 0; i < s.length; i++) { const x = s.charCodeAt(i); a = Math.imul(a ^ x, 0x01000193); b = Math.imul(b ^ x, 0x5bd1e995); b ^= b >>> 15; }
    ha = (a ^ (a >>> 16)) >>> 0;
    hb = (b ^ (b >>> 13)) >>> 0;
}

/** Keys numbered from 1, in the order they first come. Told apart by their two numbers, not by their text: a Map of a million texts took
 *  twice as long. `size`: so many are awaited; a table that grows is laid out anew in one go. */
export class WvSnKeys {
    private slots: Int32Array;
    private as: Uint32Array;
    private bs: Uint32Array;
    private n = 0;
    constructor(size = 0) {
        let slots = 2048;
        while (slots < size * 2) slots *= 2;
        this.slots = new Int32Array(slots);
        this.as = new Uint32Array(slots / 2);
        this.bs = new Uint32Array(slots / 2);
    }
    /** How many there are. */
    get size(): number { return this.n; }
    /** The number of `key`: `size` when it is a new one. */
    num(key: string): number {
        hash(key);
        const a = ha, b = hb;
        let mask = this.slots.length - 1, i = a & mask;
        for (let n = this.slots[i]; n; n = this.slots[i = (i + 1) & mask]) if (this.bs[n] === b && this.as[n] === a) return n;
        // At most half full: as many places for the numbers as that, the first one left out.
        if (this.n + 1 === this.as.length) {
            this.grow();
            mask = this.slots.length - 1;
            for (i = a & mask; this.slots[i];) i = (i + 1) & mask;
        }
        this.as[++this.n] = a;
        this.bs[this.n] = b;
        return this.slots[i] = this.n;
    }
    private grow(): void {
        const { as, bs } = this, slots = this.slots = new Int32Array(this.slots.length * 2), mask = slots.length - 1;
        (this.as = new Uint32Array(slots.length / 2)).set(as);
        (this.bs = new Uint32Array(slots.length / 2)).set(bs);
        for (let n = 1; n <= this.n; n++) { let i = as[n] & mask; while (slots[i]) i = (i + 1) & mask; slots[i] = n; }
    }
    /** The two numbers of key `n`. */
    a(n: number): number { return this.as[n]; }
    b(n: number): number { return this.bs[n]; }
}

/** `slots`: n above zero is `whole[n - 1]`, below zero the packed work k = -n - 1: papers `by[off[k]]`.., entry `entry[k]` of the PDF
 *  `att[k]`, its words in piece k / CHUNK of `texts`. `marks`: the second number of the key in each slot. */
export interface WvSlPackedParts { whole: WvSlCited[]; slots: Int32Array; marks: Uint32Array; att: Float64Array; entry: Uint32Array; year: Uint16Array; off: Uint32Array; by: Uint32Array; texts: number; text: (piece: number) => string }

export class WvSlPacked implements WvSlNames {
    private made: Map<number, WvSlCited> = new Map();
    constructor(private p: WvSlPackedParts) {}

    /** For the disk (table-file.ts). */
    parts(): WvSlPackedParts { return this.p; }

    get(key: string): WvSlCited | undefined {
        hash(key);
        const { slots, marks, whole } = this.p, mask = slots.length - 1;
        for (let i = ha & mask; slots[i]; i = (i + 1) & mask) if (marks[i] === hb) return slots[i] > 0 ? whole[slots[i] - 1] : this.part(-slots[i] - 1);
        return undefined;
    }

    private part(k: number): WvSlCited {
        let w = this.made.get(k);
        if (!w) {
            const p = this.p, [first = "", doi = "", head = ""] = p.text(Math.floor(k / CHUNK)).split("\n")[k % CHUNK].split(SEP);
            this.made.set(k, w = { key: "p" + k, ids: [], by: Array.from(p.by.subarray(p.off[k], p.off[k + 1])), inSet: false, att: p.att[k], entry: p.entry[k], doi, first, year: p.year[k], head });
        }
        return w;
    }
}

/** What a packed work says. */
export type WvSlPart = Pick<WvSlCited, "by" | "att" | "entry" | "doi" | "first" | "year" | "head">;

/** The works put in one by one: `full` or `part` gives a work's number, `name` puts it under a key; at most `keys` of these. */
export class WvSlPacker {
    private whole: WvSlCited[] = [];
    private slots: Int32Array;
    private marks: Uint32Array;
    private att: number[] = [];
    private entry: number[] = [];
    private year: number[] = [];
    private off: number[] = [0];
    private by: number[] = [];
    private text: string[] = [];
    private lines: string[] = [];
    constructor(keys: number) {
        // At most two thirds full.
        let size = 16;
        while (size * 2 < keys * 3) size *= 2;
        this.slots = new Int32Array(size);
        this.marks = new Uint32Array(size);
    }
    full(w: WvSlCited): number { return this.whole.push(w); }
    part(w: WvSlPart): number {
        this.entry.push(w.entry); this.year.push(w.year);
        for (const p of w.by) this.by.push(p);
        this.off.push(this.by.length);
        const says = w.first + SEP + w.doi + SEP + w.head;
        this.lines.push(ODD.test(says) ? [w.first, w.doi, w.head].map((s) => s.replace(/[\n\t]/g, " ")).join(SEP) : says);
        if (this.lines.length === CHUNK) { this.text.push(this.lines.join("\n")); this.lines = []; }
        return -this.att.push(w.att);
    }
    name(key: string, n: number): void { hash(key); this.nameAt(ha, hb, n); }
    /** The same, by the two numbers of the key. */
    nameAt(a: number, b: number, n: number): void {
        const mask = this.slots.length - 1;
        let i = a & mask;
        while (this.slots[i]) i = (i + 1) & mask;
        this.slots[i] = n;
        this.marks[i] = b;
    }
    /** In steps: a turn for each of its lists. */
    *done(): WvCbSteps<WvSlPacked> {
        if (this.lines.length) this.text.push(this.lines.join("\n"));
        const att = Float64Array.from(this.att);
        yield;
        const entry = Uint32Array.from(this.entry);
        yield;
        const year = Uint16Array.from(this.year);
        yield;
        const off = Uint32Array.from(this.off);
        yield;
        const by = Uint32Array.from(this.by);
        yield;
        const text = this.text;
        return new WvSlPacked({ whole: this.whole, slots: this.slots, marks: this.marks, att, entry, year, off, by, texts: text.length, text: (k) => text[k] });
    }
}
