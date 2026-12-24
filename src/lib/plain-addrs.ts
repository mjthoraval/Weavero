// Addresses kept as plain text in notes (issue #90): the pure part -- what a
// read of plain-addresses.json gives, and which address an unlinked text
// leaves. No Zotero, no DOM; the plugin side is modules/plain-addrs.ts.

import { wvTrimTrailing } from "./text";

/** The store's format. A file of a higher one was written by a newer
 *  Weavero: read, never written over (as people.json, lib/people-store.ts). */
export const WV_PA_STORE_V = 1;

export interface WvPaEntry { a: string; t: string; by: string }
export interface WvPaDoc { notes: Record<string, WvPaEntry[]>; producer?: string; version?: number }

/** The document a read gives (`r`: lib/store.ts wvStoreRead's answer), and
 *  whether the file must be left as it is: unreadable, or a newer format
 *  (`newer`, which another start does not change). A
 *  damaged part costs only itself: an entry that is no address, a note whose
 *  value is no list (one null entry made every read of its note throw);
 *  `notes` as an array took keys that JSON.stringify drops. */
export function wvPaStoreFromRead(r: { status: string; doc?: unknown }): { doc: WvPaDoc; readOnly: boolean; newer: boolean } {
    const raw = r.status === "ok" && r.doc && typeof r.doc === "object" && !Array.isArray(r.doc) ? r.doc as { [k: string]: unknown } : {};
    const v = raw.version;
    const newer = v != null && !(typeof v === "number" && v <= WV_PA_STORE_V);
    const notes: Record<string, WvPaEntry[]> = {};
    const src = raw.notes && typeof raw.notes === "object" && !Array.isArray(raw.notes) ? raw.notes as { [k: string]: unknown } : {};
    for (const k of Object.keys(src)) {
        const l = src[k];
        if (!Array.isArray(l)) continue;
        const good = (l as unknown[]).filter((e): e is WvPaEntry => !!e && typeof e === "object" && typeof (e as { a?: unknown }).a === "string" && !!(e as { a: string }).a);
        if (good.length) notes[k] = good;
    }
    const doc = Object.assign({}, raw, { notes, producer: "weavero" }) as WvPaDoc;
    if (!newer) doc.version = WV_PA_STORE_V;
    return { doc, readOnly: r.status === "io-error" || newer, newer };
}

/** The address the note's page finds in `text`, a removed link's text, when
 *  that text is an address from end to end (no space in it); else "". `src`:
 *  the URL regex source. What the page FINDS, not the whole text: the
 *  punctuation at its end is no part of it. */
export function wvPaAddressOf(text: string | null, src: string): string {
    const s = (text || "").trim();
    if (!s || /\s/.test(s)) return "";
    const m = new RegExp(src, "i").exec(s);
    return m && m.index === 0 ? wvTrimTrailing(m[0], ".,;:)]}>'\"") : "";
}

/** How `a` was found, and kept plain, until 2026-12-23, when it stopped at its
 *  first closing bracket: `https://doi.org/10.1016/S0022-1120(99)1` as
 *  `https://doi.org/10.1016/S0022-1120(99`. "" when that is `a` itself. */
export function wvPaCutForm(a: string): string {
    const i = a.indexOf(")");
    return i < 0 ? "" : wvTrimTrailing(a.slice(0, i), ".,;:)]}>'\"");
}

/** Whether `a` is one of the addresses kept plain, in the form kept today or
 *  in the cut one (a choice made before goes on). */
export function wvPaKept(a: string, kept: { has(s: string): boolean }): boolean {
    if (kept.has(a)) return true;
    const cut = wvPaCutForm(a);
    return !!cut && kept.has(cut);
}
