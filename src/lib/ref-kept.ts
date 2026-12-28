// A paper's reference list as the Cited by index keeps it beside its texts (cited-by.ts
// _wvCbEntWrite, the optional field `d` of an entries file): each entry's boxes, link, label,
// works, endnotes and how many places cite it, so that the reader draws the list of a PDF read
// before without reading its structure first (refspeed150, 2026-12-26: 142 ms of the 607 before
// the rows). The places themselves are not kept: they are read from the structure once the rows are
// on the screen (refs.ts _wvRefsWholeSoon) and join these entries.
//
// The list given back is the one that was read, or none (null): then the structure is read first,
// as for any PDF. Whether the texts beside it are this file's, read by this code, is the caller's
// question (lib/ref-citedby.ts wvCbEntriesUsable); this field is not in the reading code's
// fingerprint, so a change of it reads no PDF again.
import type { WvRefEntry, WvRefNote } from "./ref-list";

/** The field's own format. */
export const WV_REF_KEPT_V = 1;

/** One entry without its text (beside it) and its places; `c`: how many there are. */
type KeptEntry = Omit<WvRefEntry, "text" | "cites" | "notes"> & { notes?: Array<Omit<WvRefNote, "cites">>; c?: number };
/** `t`: the citing paper's title the list was read with (lib/ref-list.ts wvRefList `title`). */
export interface WvRefKept { v: number; t: string; e: KeptEntry[] }

/** How many places cite a kept entry, until they are read. Beside the entry: it is no part of it. */
const citedOf = new WeakMap<WvRefEntry, number>();

function without<T extends object, K extends keyof T>(o: T, ...keys: K[]): Omit<T, K> {
    const out = { ...o };
    for (const k of keys) delete out[k];
    return out;
}

/** What to keep of `entries`, read with `title`. */
export function wvRefKeep(entries: ReadonlyArray<WvRefEntry>, title: string): WvRefKept {
    return {
        v: WV_REF_KEPT_V, t: title,
        e: entries.map((en) => {
            const k: KeptEntry = without(en, "text", "cites", "notes");
            if (en.notes) k.notes = en.notes.map((n) => without(n, "cites"));
            if (en.cites && en.cites.length) k.c = en.cites.length;
            return k;
        }),
    };
}

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
const boxes = (v: unknown): boolean => Array.isArray(v) && v.every((r) => Array.isArray(r) && r.length === 5 && r.every((n) => Number.isFinite(n)));
const words = (o: Record<string, unknown>, ...keys: string[]): boolean => keys.every((k) => o[k] === undefined || typeof o[k] === "string");

function sound(e: unknown): e is KeptEntry {
    if (!isObj(e) || "text" in e || !boxes(e.rects) || !words(e, "label", "url", "printed", "whole")) return false;
    const n = e.notes;
    return n === undefined || (Array.isArray(n) && n.every((q) => isObj(q) && typeof q.label === "string" && typeof q.text === "string" && boxes(q.rects)));
}

/** The list kept in `d` for the texts `x`, when it was read with `title`; null on any doubt. */
export function wvRefKept(x: ReadonlyArray<string>, d: unknown, title: string): WvRefEntry[] | null {
    if (!isObj(d) || d.v !== WV_REF_KEPT_V || d.t !== title || !Array.isArray(d.e) || !x.length || d.e.length !== x.length) return null;
    const out: WvRefEntry[] = [];
    for (let i = 0; i < x.length; i++) {
        const k: unknown = d.e[i];
        if (!sound(k)) return null;
        const e: WvRefEntry = { text: x[i], ...without(k, "c") };
        if (k.c) citedOf.set(e, k.c);
        out.push(e);
    }
    return out;
}

/** How many places cite kept entry `e`; 0 when none does, or when it was not kept. */
export function wvRefKeptCited(e: WvRefEntry): number { return citedOf.get(e) || 0; }

/** An entry but its places, its fields in one order. */
function bare(e: WvRefEntry): string {
    const o = { ...without(e, "cites", "notes"), ...(e.notes ? { notes: e.notes.map((n) => without(n, "cites")) } : {}) } as Record<string, unknown>;
    return JSON.stringify(Object.keys(o).sort().map((k) => [k, o[k]]));
}

/** Is `kept` the list `fresh`, just read from the structure, but for the places? */
export function wvRefKeptSame(kept: ReadonlyArray<WvRefEntry>, fresh: ReadonlyArray<WvRefEntry>): boolean {
    return kept.length === fresh.length && kept.every((e, i) => bare(e) === bare(fresh[i]));
}

/** The places of `fresh` (the same list, wvRefKeptSame) put on `kept`'s own entries: rows and marks hold them. */
export function wvRefKeptJoin(kept: ReadonlyArray<WvRefEntry>, fresh: ReadonlyArray<WvRefEntry>): void {
    kept.forEach((e, i) => {
        const f = fresh[i];
        if (f.cites) e.cites = f.cites;
        (e.notes || []).forEach((n, j) => { const c = f.notes && f.notes[j] && f.notes[j].cites; if (c) n.cites = c; });
    });
}
