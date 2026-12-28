// The item a user chose for a reference that matches several of theirs (MJT 2026-12-18 "R";
// modules/ref-choices.ts): pure helpers, no Zotero (test/unit/ref-choices.unit.ts).
//
// THE STORE: `<data dir>/weavero/ref-choices.json`, Weavero's own data, on this computer --
// nothing is written to an item, a relation, a tag or a library, and nothing is synced.
// A choice is kept by the CITING paper (its library, its key, its PDF's key) and the entry:
// the hash of the entry's text decides, its place in the list (`i`) is kept beside it and
// never asked. A list read again with one more entry keeps its choices, and the three lists
// Weavero reads of one PDF (the reader's, the library pane's, Cited by's) count entries
// differently. Two entries with the very same text share one answer.

import { wvRefCompact } from "./ref-match";
import { wvNdKeyOk, wvNdLibKeyOk } from "./nondup";

/** An item by its library ("u" = My Library, "g<groupID>") and key: the local ids differ
 *  on another computer, and after a restored backup. */
export interface WvRcRef { lib: string; key: string }
/** The citing paper: its library, the paper's key ("" for a PDF of its own), its PDF's. */
export interface WvRcWho { lib: string; item: string; att: string }
export interface WvRcChoice extends WvRcWho { i: number; h: string; to: WvRcRef; others: WvRcRef[]; t: string }
export interface WvRcStore { format: "weavero-ref-choices"; version: 1; choices: WvRcChoice[] }
/** A choice as the library is now: the chosen item's id (0: in the trash, gone, not here
 *  yet -- the choice waits, unapplied), and the other candidates' at the time of the choice. */
export interface WvRcLive { to: number; others: number[] }
/** A match with a choice applied: the chosen item and its copies; the works the user chose
 *  between, one item each; the works found since. */
export interface WvRcApplied { ids: number[]; cands: number[]; fresh: number[] }

export const WV_RC_FORMAT = "weavero-ref-choices";

export function wvRcEmpty(): WvRcStore {
    return { format: WV_RC_FORMAT, version: 1, choices: [] };
}

function refOf(x: unknown): WvRcRef | null {
    const o = x as { lib?: unknown; key?: unknown } | null;
    return o && typeof o === "object" && wvNdLibKeyOk(o.lib) && wvNdKeyOk(o.key) ? { lib: o.lib, key: o.key } : null;
}

/** The store read from disk, what is no choice left out; null when `doc` is not a store of
 *  this format and version (the caller keeps the file and writes no new one over it). */
export function wvRcParse(doc: unknown): WvRcStore | null {
    const d = doc as { format?: unknown; version?: unknown; choices?: unknown } | null;
    if (!d || typeof d !== "object" || d.format !== WV_RC_FORMAT || d.version !== 1) return null;
    const out = wvRcEmpty();
    for (const x of Array.isArray(d.choices) ? d.choices as unknown[] : []) {
        const c = x as { [k in keyof WvRcChoice]?: unknown } | null;
        if (!c || typeof c !== "object" || !wvNdLibKeyOk(c.lib) || typeof c.h !== "string") continue;
        const to = refOf(c.to);
        const item = wvNdKeyOk(c.item) ? c.item : "", att = wvNdKeyOk(c.att) ? c.att : "";
        if (!to) continue;
        const others = (Array.isArray(c.others) ? c.others as unknown[] : []).map(refOf).filter((r): r is WvRcRef => !!r);
        wvRcPut(out, { lib: c.lib, item, att }, typeof c.i === "number" ? c.i : -1, c.h, to, others, typeof c.t === "string" ? c.t : "");
    }
    return out;
}

/** The store a read of the file gives (lib/store.ts wvStoreRead's result), and whether the
 *  file is left as it is for the session (lib/nondup.ts wvNdStoreFromRead's rule): one that
 *  is not a store of this format, did not read, or did not parse and could not be moved
 *  aside. A missing file, or a corrupt one moved aside, starts a new store. */
export function wvRcFromRead(r: { status: string; doc?: unknown; movedTo?: string }): { store: WvRcStore; readOnly: boolean } {
    if (r.status === "ok") {
        const s = wvRcParse(r.doc);
        return s ? { store: s, readOnly: false } : { store: wvRcEmpty(), readOnly: true };
    }
    return { store: wvRcEmpty(), readOnly: !(r.status === "missing" || (r.status === "parse-error" && !!r.movedTo)) };
}

/** An entry's identity: a hash of its compact text (the matcher's: case, accents, spaces
 *  and marks out) without its label -- "[12]", "12." -- which a new entry before it moves.
 *  "" for an entry that holds nothing else. `text`: the text matched, a ditto author put back. */
export function wvRcHash(text: string | null | undefined): string {
    const c = wvRefCompact(String(text || "").replace(/^\s*(?:\[\s*\d{1,4}\s*\]|\(\s*\d{1,4}\s*\)|\d{1,4}[.)])\s*/, ""));
    if (!c) return "";
    let a = 2166136261, b = 0x9747b28c;
    for (let i = 0; i < c.length; i++) {
        const k = c.charCodeAt(i);
        a = Math.imul(a ^ k, 16777619) >>> 0;
        b = Math.imul(b ^ k, 0x5bd1e995) >>> 0;
    }
    return a.toString(36) + "." + b.toString(36) + "." + c.length.toString(36);
}

/** Is `c` a choice of the paper `who`? By the paper's key OR its PDF's: a citing paper merged
 *  into another gives it its PDFs, their keys unchanged; a paper's two PDFs are one list. */
function isOf(c: WvRcChoice, who: WvRcWho): boolean {
    return c.lib === who.lib && ((!!c.item && c.item === who.item) || (!!c.att && c.att === who.att));
}

export function wvRcFind(store: WvRcStore, who: WvRcWho, h: string): WvRcChoice | null {
    return (h && store.choices.find((c) => c.h === h && isOf(c, who))) || null;
}

/** Keep a choice; what it replaced, or null. An entry without identity keeps none. */
export function wvRcPut(store: WvRcStore, who: WvRcWho, i: number, h: string, to: WvRcRef, others: readonly WvRcRef[], t: string): WvRcChoice | null {
    if (!h || (!who.item && !who.att)) return null;
    const had = wvRcForget(store, who, h);
    store.choices.push({ lib: who.lib, item: who.item, att: who.att, i, h, to: { ...to }, others: others.map((o) => ({ ...o })), t });
    return had;
}

/** Forget an entry's choice; the choice, or null. */
export function wvRcForget(store: WvRcStore, who: WvRcWho, h: string): WvRcChoice | null {
    const had = wvRcFind(store, who, h);
    if (had) store.choices = store.choices.filter((c) => !(c.h === h && isOf(c, who)));
    return had;
}

/** The id of the live item `key` is now: itself; the item it was merged into (Zotero's
 *  `dc:replaces` relation, followed through several merges); 0 when it is in the trash or
 *  not there. `get`: the item with a key, `master`: the item that replaced a key. */
export async function wvRcFollow(key: string, get: (key: string) => Promise<{ id: number; deleted?: boolean } | null>,
    master: (key: string) => Promise<{ id: number; key: string; deleted?: boolean } | null>): Promise<number> {
    let k = key;
    for (let n = 0; n < 8; n++) {
        const it = await get(k);
        if (it && !it.deleted) return it.id;
        const m = await master(k);
        if (!m) return 0;
        if (!m.deleted) return m.id;
        k = m.key;
    }
    return 0;
}

/** `cands` cut in two: the works among `known` (an item or a copy of it), in `cands`' order,
 *  and the others. One item of each work. */
export function wvRcSplit(cands: readonly number[], known: readonly number[], copies: (id: number) => number[]): { known: number[]; fresh: number[] } {
    const isKnown = new Set<number>();
    for (const k of known) for (const c of [k, ...copies(k)]) isKnown.add(c);
    const out = { known: [] as number[], fresh: [] as number[] };
    const seen = new Set<number>();
    for (const id of cands) {
        if (!id || seen.has(id)) continue;
        for (const c of [id, ...copies(id)]) seen.add(c);
        (isKnown.has(id) ? out.known : out.fresh).push(id);
    }
    return out;
}

/** A match `m` (the matcher's answer, null for none) with the choice `live` applied: the
 *  chosen item and its copies, whatever the matcher answers now -- the user's word outlives
 *  a better matcher, a retitled item, a new one. Null when the choice does not apply: the
 *  chosen item is not there, or is the citing paper itself (`self`). */
export function wvRcApply(m: { ids: number[]; ambiguous?: number[] } | null, live: WvRcLive, copies: (id: number) => number[], self: ReadonlySet<number>): WvRcApplied | null {
    if (!live.to || self.has(live.to)) return null;
    const ids = copies(live.to).filter((id) => !self.has(id));
    if (!ids.length) return null;
    const now = m ? (m.ambiguous && m.ambiguous.length > 1 ? m.ambiguous : m.ids.slice(0, 1)) : [];
    // The matcher's order first (the rows keep their places), then those it no longer names.
    const s = wvRcSplit([...now, ...live.others, live.to].filter((id) => !self.has(id)), [live.to, ...live.others], copies);
    // The chosen work's row is the item chosen, not a copy of it the matcher named.
    return { ids, cands: s.known.map((id) => (ids.includes(id) ? live.to : id)), fresh: s.fresh };
}

/** An entry read as one work before is several now (lib/ref-list.ts moreWorks): which of them a choice made on the
 *  whole is about -- `answers`, each one's match: the one that names the item chosen. -1 when none does, when two do,
 *  or when that item is not there now (`live.to` 0): the user chose, and which work they meant is not guessed. */
export function wvRcWorkOf(live: WvRcLive | undefined, answers: ReadonlyArray<{ ids: number[]; ambiguous?: number[] } | null>): number {
    const to = live ? live.to : 0;
    if (!to) return -1;
    for (const says of [(m: { ids: number[] }) => m.ids, (m: { ambiguous?: number[] }) => m.ambiguous || []]) {
        const at = answers.flatMap((m, i) => (m && says(m).includes(to) ? [i] : []));
        if (at.length) return at.length === 1 ? at[0] : -1;
    }
    return -1;
}

/** The choice `c`, made on an entry whole, kept on its work `h` (place `i`) instead; true when the store changed. Not
 *  when `c` is no longer the one kept there: moved already by another reading of the same list, replaced, or taken
 *  back. A choice the user made on the work itself since stands. */
export function wvRcMove(store: WvRcStore, who: WvRcWho, c: WvRcChoice, i: number, h: string): boolean {
    if (!h || h === c.h || wvRcFind(store, who, c.h) !== c) return false;
    wvRcForget(store, who, c.h);
    if (!wvRcFind(store, who, h)) wvRcPut(store, c, i, h, c.to, c.others, c.t);
    return true;
}

/** What a paper's applied choices answer, as one string ("" for none): the Cited by record
 *  made with other answers is matched again (cited-by.ts). `answers`: [entry hash, item id]. */
export function wvRcSig(answers: ReadonlyArray<readonly [string, number]>): string {
    return answers.filter((a) => a[1]).map((a) => a[0] + ">" + a[1]).sort().join(";");
}
