// people.json's format and its forward guard (trees plan step B0, MJT's Q6 of
// 2026-12-11 06:35: "B0 on devline before any producer ships: v:2 only when
// needed, newer file = visible read-only"). Pure: no Zotero, no DOM; the
// store's reads and writes are modules/people.ts through lib/store.ts.
//
// A file a NEWER Weavero wrote (its `v` above this build's) is read and shown
// but never written: an older build would drop every field it does not know.
// Before B0 the read-only path covered only a file that could not be read, and
// it only logged: edits looked saved and were lost at the next start.
//
// ONE serializer for both writers: the full save kept the coloured tags while
// the quiet save (the notes being typed) wrote the records alone and dropped
// them (trees plan, risk "tagColors", people.ts until 1.4.0-dev.20).
//
// Format 2 (trees plan Phase A): the genealogy model (lib/people-record.ts
// wvPpRecordIsV2). A file is written as 2 ONLY while a record holds one of its
// fields; every other file stays 1, so a B0 build (1.4.0) keeps writing it. A
// B0 build opens a format-2 file read-only, with its notice; a build before B0
// (1.3.x) ignores `v` and drops what it does not know (the plan's risk 1: only
// Weavero's data backup covers it).

import { wvPpRecordIsV2, wvPpRecordIsV3, wvPpRecordIsV4, wvPpRecordIsV5, wvPpRecordIsV6, wvPpRecordIsV7, type WvPpLine } from "./people-record";

/** The format of a file no genealogy field is in: what every build from 1.3.0
 *  wrote, and what B0 builds read and write. */
export const WV_PP_STORE_V = 1;
/** The format of a file a record with a genealogy field is in. */
export const WV_PP_STORE_V_GENEALOGY = 2;
/** The format of a file with the user's word on a profile elsewhere (ids140): given, kept or removed. */
export const WV_PP_STORE_V_PROFILES = 3;
/** The format of a file with the user's word on a research topic or on a value of a Google Scholar profile (gsfacts140). */
export const WV_PP_STORE_V_SCHOLAR = 4;
/** The format of a file with the user's word on a value of a community's or a country's source, or on their id there (srcmore140). */
export const WV_PP_STORE_V_COMMUNITY = 5;
/** The format of a file with the user's word on a grant (srcmore140) or on a place they worked at (affdates140). */
export const WV_PP_STORE_V_CAREER = 6;
/** The format of a file with the user's word on a value INSPIRE-HEP gave (srcmore140). */
export const WV_PP_STORE_V_INSPIRE = 7;

/** The newest format this build reads and writes. A field added to the model
 *  after format 7 is a new format: this number and wvPpRecordIsV7's rule move
 *  with it, or an older build would read the file as its own and drop it. */
export const WV_PP_STORE_V_MAX = WV_PP_STORE_V_INSPIRE;

/** Why the store is read-only: "" (it is not), "io-error" (the file could not
 *  be read; it is kept as it is), "newer" (a newer Weavero wrote it). */
export type WvPpReadOnly = "" | "io-error" | "newer";

export interface WvPpStoreDoc<P, C> { v: number; people: P[]; tagColors?: C[] }

/** The read's verdict. A file with no `v` is format 1 (every file before the
 *  field); a `v` this build cannot read as a number at or below its newest is a
 *  newer one: kept, never written over. `newest`: another build's newest, for the specs. */
export function wvPpStoreReadOnly(r: { status: string; doc?: unknown }, newest = WV_PP_STORE_V_MAX): WvPpReadOnly {
    if (r.status === "io-error") return "io-error";
    if (r.status !== "ok" || !r.doc || typeof r.doc !== "object") return "";
    const v = (r.doc as { v?: unknown }).v;
    if (v == null) return "";
    return typeof v === "number" && v <= newest ? "" : "newer";
}

/** The format `people` are written in: 7 while any record holds the user's word on a value of INSPIRE-HEP, else 6 while any record holds the user's word on a grant or a place, else 5 while one holds the user's word on a value of zbMATH Open or their id
 *  there, else 4 while one holds it on a research topic or a value of a Google
 *  Scholar profile, else 3 while one holds their word on a profile elsewhere, else 2
 *  while one holds a genealogy field, else 1. */
export function wvPpStoreFormat(people: readonly unknown[]): number {
    if ((people || []).some((p) => wvPpRecordIsV7(p))) return WV_PP_STORE_V_INSPIRE;
    if ((people || []).some((p) => wvPpRecordIsV6(p))) return WV_PP_STORE_V_CAREER;
    if ((people || []).some((p) => wvPpRecordIsV5(p))) return WV_PP_STORE_V_COMMUNITY;
    if ((people || []).some((p) => wvPpRecordIsV4(p))) return WV_PP_STORE_V_SCHOLAR;
    if ((people || []).some((p) => wvPpRecordIsV3(p))) return WV_PP_STORE_V_PROFILES;
    return (people || []).some((p) => wvPpRecordIsV2(p)) ? WV_PP_STORE_V_GENEALOGY : WV_PP_STORE_V;
}

/** A record as written: the Google Scholar profile the user gave, or kept when a source suggested it (only the user's
 *  word makes a line "chosen"), also in the field `scholar`, the only place 1.3.x keeps it. A return to 1.3.x drops the line and keeps the field, and wvPpNormalizeRecord makes the line of it again; while
 *  the line is there, it reads the line alone (upgrev141). */
function written<P>(p: P): P {
    const lines = (p as { lines?: WvPpLine[] } | null)?.lines;
    const gs = Array.isArray(lines) ? lines.find((l) => l.fact === "scholar" && l.status === "chosen") : undefined;
    return gs ? { ...p, scholar: gs.value } : p;
}

/** The document both writers save. */
export function wvPpStoreDoc<P, C>(people: P[], tagColors: C[] | null | undefined): WvPpStoreDoc<P, C> {
    const doc: WvPpStoreDoc<P, C> = { v: wvPpStoreFormat(people), people: people.map(written) };
    if (Array.isArray(tagColors) && tagColors.length) doc.tagColors = tagColors;
    return doc;
}
