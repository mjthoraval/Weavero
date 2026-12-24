// Typed relations, phase 0: the STORE's document -- relations.json, read,
// checked, changed and handed back for writing (plan: the private
// work/typed-relations-plan-phase01-2026-12-08.md §4.1-4.2, §5.4). Pure: no
// I/O, no Zotero (test/unit/rel-store.unit.ts). The module (phase 1) reads and
// writes `<data dir>/weavero/relations.json` through lib/store.ts only.
//
// MJT's Q1 (2026-12-08): a Weavero store "with the idea in mind that it should
// grow later to a knowledge graph" -- entity -> type -> entity, stable ids:
//   { "v": 1, "entities": {}, "relations": [ { id, type, from, to, status,
//     source, created, modified, ... } ] }
// - `id`: "r" + base-36 (the time, then random characters), stable for good, as
//   people.json's "p…" ids: the sync plan's merge needs one per record.
// - `type`: a vocabulary key in its CANONICAL direction (lib/rel-vocab.ts); a
//   hand-written inverse ("hasPart") is turned round when read.
// - `from` / `to`: an item (library "u" / "g<groupID>" + item key, never a local
//   libraryID or itemID: they differ per computer), a person ("p…"), and,
//   reserved for the graph, an organisation ("o…", optional ROR id) or a work
//   ("w…").
// - `status`: chosen (the user set it), confirmed (the user confirmed an
//   inferred one), rejected (the user rejected an inferred one).
//   `source`: "me" or "inferred" (later "crossref", "orcid"...).
// - `entities`: empty in phase 1; the graph's works and organisations go there.
//
// What a newer build wrote is never lost by an older one: fields this build does
// not know (top-level, per record, per end) are kept on rewrite, and a record it
// cannot read at all is written back unchanged. A file whose `v` is higher than
// this build's is read for display and never written over (wvTrStoreFromRead's
// `readOnly`).

import { wvNdKeyOk, wvNdLibKeyOk } from "./nondup";
import { wvTrResolve, wvTrType, wvTrKindsFit, WvTrKind } from "./rel-vocab";
import { WvTrEdge, wvTrWouldCycle } from "./rel-graph";

export const WV_TR_VERSION = 1;

export type WvTrStatus = "chosen" | "confirmed" | "rejected";
export const WV_TR_STATUSES: readonly WvTrStatus[] = ["chosen", "confirmed", "rejected"];
/** The sources this build writes; others (a newer build's) are kept as read. */
export const WV_TR_SOURCES: readonly string[] = ["me", "inferred"];

export interface WvTrItemEnd { kind: "item"; lib: string; key: string; [k: string]: unknown }
export interface WvTrPersonEnd { kind: "person"; id: string; [k: string]: unknown }
export interface WvTrOrgEnd { kind: "org"; id: string; ror?: string; [k: string]: unknown }
export interface WvTrWorkEnd { kind: "work"; id: string; [k: string]: unknown }
export type WvTrEnd = WvTrItemEnd | WvTrPersonEnd | WvTrOrgEnd | WvTrWorkEnd;

export interface WvTrRecord {
    id: string;
    type: string;
    from: WvTrEnd;
    to: WvTrEnd;
    /** WvTrStatus, or a newer build's status (kept, the record then unused). */
    status: string;
    source: string;
    created: string;
    modified: string;
    /** "co" on a co-advisor (vocabulary `roles`). */
    role?: string;
    /** "2010–2014", people-record.ts format, on a type with `years`. */
    years?: string;
    note?: string;
    [k: string]: unknown;
}

/** The store in memory. `relations`: the records this build reads; `unread`:
 *  the ones it cannot (written back as they were); `extra`: top-level fields it
 *  does not know; `v`: the file's version. */
export interface WvTrStore {
    v: number;
    entities: Record<string, unknown>;
    relations: WvTrRecord[];
    unread: unknown[];
    extra: Record<string, unknown>;
}

export interface WvTrClock {
    /** Milliseconds since the epoch (Date.now()). */
    nowMs: number;
    /** [0, 1) like Math.random (handed in so that a test is repeatable). */
    rand?: () => number;
}

const PERSON_ID = /^p[0-9a-z]{1,40}$/;
const ORG_ID = /^o[0-9a-z]{1,40}$/;
const WORK_ID = /^w[0-9a-z]{1,40}$/;
const REC_ID = /^\S{1,64}$/;

export function wvTrEmptyStore(): WvTrStore {
    return { v: WV_TR_VERSION, entities: {}, relations: [], unread: [], extra: {} };
}

/** A new record id: "r" + the time in base 36 + 4 random base-36 characters. */
export function wvTrNewId(nowMs: number, rand: () => number = Math.random): string {
    let s = "r" + Math.max(0, Math.floor(nowMs)).toString(36);
    for (let i = 0; i < 4; i++) s += Math.min(35, Math.floor(rand() * 36)).toString(36);
    return s;
}

/** An end as stored, or null when it names nothing this build knows. Fields it
 *  does not know are kept. */
export function wvTrParseEnd(raw: unknown): WvTrEnd | null {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
    const o = raw as Record<string, unknown>;
    switch (o.kind) {
        case "item": {
            const key = typeof o.key === "string" ? o.key.trim() : "";
            if (!wvNdLibKeyOk(o.lib) || !wvNdKeyOk(key)) return null;
            return { ...o, kind: "item", lib: o.lib, key };
        }
        case "person":
            return typeof o.id === "string" && PERSON_ID.test(o.id) ? { ...o, kind: "person", id: o.id } : null;
        case "org": {
            if (typeof o.id !== "string" || !ORG_ID.test(o.id)) return null;
            const end: WvTrOrgEnd = { ...o, kind: "org", id: o.id };
            if (typeof o.ror === "string" && o.ror.trim()) end.ror = o.ror.trim();
            else delete end.ror;
            return end;
        }
        case "work":
            return typeof o.id === "string" && WORK_ID.test(o.id) ? { ...o, kind: "work", id: o.id } : null;
        default:
            return null;
    }
}

/** An end's identity as one string: "item:u:ABCD2345", "item:g123:ABCD2345",
 *  "person:p…", "org:o…", "work:w…" (the graph's node ids, lib/rel-graph.ts). */
export function wvTrEndId(end: WvTrEnd): string {
    return end.kind === "item" ? "item:" + end.lib + ":" + end.key : end.kind + ":" + end.id;
}

/** A record's identity: its type and its ends (ends sorted for a symmetric
 *  type). Two records with one identity are one relation. */
export function wvTrRecordKey(r: { type: string; from: WvTrEnd; to: WvTrEnd }): string {
    let a = wvTrEndId(r.from), b = wvTrEndId(r.to);
    const t = wvTrType(r.type);
    if (t && t.symmetric && b < a) { const x = a; a = b; b = x; }
    return r.type + "|" + a + "|" + b;
}

/** Whether this build can use the record: a known type, ends of the kinds the
 *  type takes, two different ends, a known status. A record it cannot use is
 *  kept and written back, never shown. */
export function wvTrUsable(r: WvTrRecord): boolean {
    const t = wvTrType(r.type);
    if (!t || !(WV_TR_STATUSES as readonly string[]).includes(r.status)) return false;
    if (!wvTrKindsFit(t, r.from.kind as WvTrKind, r.to.kind as WvTrKind)) return false;
    return wvTrEndId(r.from) !== wvTrEndId(r.to);
}

const isoOf = (ms: number) => new Date(ms).toISOString();
const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");

/** One record as read, or null when it cannot be read (no end this build knows,
 *  no type): the caller keeps such an entry as it was. A record without an id
 *  gets one, without dates gets the read time, without a status "chosen",
 *  without a source "me"; an inverse key is turned round. */
function parseRecord(raw: unknown, clock: WvTrClock, taken: Set<string>): WvTrRecord | null {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
    const o = raw as Record<string, unknown>;
    let from = wvTrParseEnd(o.from), to = wvTrParseEnd(o.to);
    let type = str(o.type);
    if (!from || !to || !type) return null;
    const res = wvTrResolve(type);
    if (res && res.inverse) {
        const x = from; from = to; to = x;
        type = res.type.key;
    }
    const now = isoOf(clock.nowMs);
    const created = str(o.created) || str(o.modified) || now;
    const rec: WvTrRecord = {
        ...o,
        id: str(o.id),
        type, from, to,
        status: str(o.status) || "chosen",
        source: str(o.source) || "me",
        created,
        modified: str(o.modified) || created,
    };
    for (const k of ["role", "years", "note"] as const) {
        const v = str(o[k]);
        if (v) rec[k] = v;
        else delete rec[k];
    }
    if (!REC_ID.test(rec.id)) rec.id = uniqueId(clock, taken);
    return rec;
}

function uniqueId(clock: WvTrClock, taken: Set<string>): string {
    const rand = clock.rand || Math.random;
    let id = wvTrNewId(clock.nowMs, rand);
    for (let n = 2; taken.has(id); n++) id = n > 20 ? wvTrNewId(clock.nowMs, rand) + n.toString(36) : wvTrNewId(clock.nowMs, rand);
    taken.add(id);
    return id;
}

export interface WvTrParsed { store: WvTrStore; newer: boolean }

/** The store a document gives, or null when the document is not one (not an
 *  object, `relations` not a list, `entities` not an object): the caller keeps
 *  that file and starts no store over it. Normalised: unreadable records kept
 *  aside (`unread`); a duplicate id given to another relation gets a new id; two
 *  records of one relation (wvTrRecordKey) become one, the later `modified`
 *  kept (the first on a tie). */
export function wvTrParseStore(doc: unknown, clock: WvTrClock): WvTrParsed | null {
    if (!doc || typeof doc !== "object" || Array.isArray(doc)) return null;
    const d = doc as Record<string, unknown>;
    if (d.relations !== undefined && !Array.isArray(d.relations)) return null;
    if (d.entities !== undefined && (!d.entities || typeof d.entities !== "object" || Array.isArray(d.entities))) return null;
    const v = typeof d.v === "number" && Number.isInteger(d.v) && d.v >= 1 ? d.v : WV_TR_VERSION;
    const store = wvTrEmptyStore();
    store.v = v;
    store.entities = d.entities ? { ...(d.entities as Record<string, unknown>) } : {};
    for (const k of Object.keys(d)) if (k !== "v" && k !== "entities" && k !== "relations") store.extra[k] = d[k];
    const raws = Array.isArray(d.relations) ? d.relations : [];
    const taken = new Set<string>();
    for (const r of raws) {
        const o = r && typeof r === "object" ? r as Record<string, unknown> : null;
        const id = o ? str(o.id) : "";
        if (REC_ID.test(id)) taken.add(id);
    }
    const byKey = new Map<string, number>();
    const seenIds = new Set<string>();
    for (const raw of raws) {
        const rec = parseRecord(raw, clock, taken);
        if (!rec) { store.unread.push(raw); continue; }
        const key = wvTrRecordKey(rec);
        const at = byKey.get(key);
        if (at !== undefined) {
            if (rec.modified > store.relations[at].modified) store.relations[at] = { ...rec, id: store.relations[at].id };
            continue;
        }
        if (seenIds.has(rec.id)) rec.id = uniqueId(clock, taken);
        seenIds.add(rec.id);
        byKey.set(key, store.relations.length);
        store.relations.push(rec);
    }
    return { store, newer: v > WV_TR_VERSION };
}

/** The store a read of relations.json gives (`r`: lib/store.ts wvStoreRead's
 *  result) and whether the file must be kept as it is for the session
 *  (`readOnly`), as lib/nondup.ts: a file that is not a store, did not read
 *  (io-error), did not parse and could not be moved aside, or was written by a
 *  newer build (`newer`: read for display) is never written over. A missing
 *  file, or a corrupt one moved aside, starts a new store. */
export function wvTrStoreFromRead(r: { status: string; doc?: unknown; movedTo?: string }, clock: WvTrClock): { store: WvTrStore; readOnly: boolean; newer: boolean } {
    if (r.status === "ok") {
        const p = wvTrParseStore(r.doc, clock);
        if (!p) return { store: wvTrEmptyStore(), readOnly: true, newer: false };
        return { store: p.store, readOnly: p.newer, newer: p.newer };
    }
    const fresh = r.status === "missing" || (r.status === "parse-error" && !!r.movedTo);
    return { store: wvTrEmptyStore(), readOnly: !fresh, newer: false };
}

/** The document to hand to wvStoreWrite: `v`, `entities`, `relations` (the
 *  records read, then the unread ones as they were), then the fields this build
 *  does not know. A store read from a newer file is never written (readOnly). */
export function wvTrToDoc(store: WvTrStore): Record<string, unknown> {
    const out: Record<string, unknown> = { v: store.v, entities: store.entities, relations: [...store.relations, ...store.unread] };
    for (const k of Object.keys(store.extra)) if (!(k in out)) out[k] = store.extra[k];
    return out;
}

/** The records with `end` at either end, in store order (usable or not). */
export function wvTrFind(store: WvTrStore, end: WvTrEnd): WvTrRecord[] {
    const id = wvTrEndId(end);
    return store.relations.filter((r) => wvTrEndId(r.from) === id || wvTrEndId(r.to) === id);
}

/** The records joining `a` and `b`, either way round, in store order. */
export function wvTrBetween(store: WvTrStore, a: WvTrEnd, b: WvTrEnd): WvTrRecord[] {
    const x = wvTrEndId(a), y = wvTrEndId(b);
    return store.relations.filter((r) => {
        const f = wvTrEndId(r.from), t = wvTrEndId(r.to);
        return (f === x && t === y) || (f === y && t === x);
    });
}

/** The graph's edges (lib/rel-graph.ts): the usable records that hold
 *  (rejected ones do not), of one type when `type` is given. */
export function wvTrEdges(store: WvTrStore, type?: string): WvTrEdge[] {
    const out: WvTrEdge[] = [];
    for (const r of store.relations) {
        if ((type && r.type !== type) || r.status === "rejected" || !wvTrUsable(r)) continue;
        out.push({ type: r.type, from: wvTrEndId(r.from), to: wvTrEndId(r.to) });
    }
    return out;
}

export interface WvTrAddInput {
    /** A key in either direction ("hasPart" stores partOf with the ends swapped). */
    type: string;
    from: WvTrEnd;
    to: WvTrEnd;
    status?: WvTrStatus;
    source?: string;
    role?: string;
    years?: string;
}

export type WvTrAddResult =
    | { ok: true; record: WvTrRecord; added: boolean }
    | { ok: false; reason: "unknown-type" | "bad-end" | "kinds" | "self" | "role" | "cycle" };

/** Add a relation, or update the one with the same identity (its status,
 *  source, role, years; `modified` moves). Refused: an unknown type, an end this
 *  build cannot read, ends of kinds the type does not take, an end related to
 *  itself, a role the type does not have, and, for a hierarchical type, a
 *  relation that would close a cycle (a rejected one never does). */
export function wvTrAdd(store: WvTrStore, input: WvTrAddInput, clock: WvTrClock): WvTrAddResult {
    const res = wvTrResolve(input.type);
    if (!res) return { ok: false, reason: "unknown-type" };
    let from = wvTrParseEnd(input.from), to = wvTrParseEnd(input.to);
    if (!from || !to) return { ok: false, reason: "bad-end" };
    if (res.inverse) { const x = from; from = to; to = x; }
    const t = res.type;
    if (!wvTrKindsFit(t, from.kind, to.kind)) return { ok: false, reason: "kinds" };
    const fromId = wvTrEndId(from), toId = wvTrEndId(to);
    if (fromId === toId) return { ok: false, reason: "self" };
    if (input.role && !(t.roles || []).includes(input.role)) return { ok: false, reason: "role" };
    const status: WvTrStatus = input.status || "chosen";
    const key = wvTrRecordKey({ type: t.key, from, to });
    const existing = store.relations.find((r) => wvTrRecordKey(r) === key);
    if (status !== "rejected" && t.hierarchical) {
        const edges = wvTrEdges(store, t.key).filter((e) => !(e.from === fromId && e.to === toId));
        if (wvTrWouldCycle(edges, t.key, fromId, toId)) return { ok: false, reason: "cycle" };
    }
    const now = isoOf(clock.nowMs);
    if (existing) {
        existing.status = status;
        existing.source = input.source || existing.source;
        if (input.role !== undefined) { if (input.role) existing.role = input.role; else delete existing.role; }
        if (input.years !== undefined && t.years) { if (input.years) existing.years = input.years; else delete existing.years; }
        existing.modified = now;
        return { ok: true, record: existing, added: false };
    }
    const taken = new Set(store.relations.map((r) => r.id));
    const rec: WvTrRecord = {
        id: uniqueId(clock, taken), type: t.key, from, to, status, source: input.source || "me", created: now, modified: now,
    };
    if (input.role) rec.role = input.role;
    if (input.years && t.years) rec.years = input.years;
    store.relations.push(rec);
    return { ok: true, record: rec, added: true };
}

/** Set a record's status (Confirm, Reject); null when no record has that id.
 *  Making a rejected relation hold again goes through the cycle check: null too
 *  when it would close a cycle. */
export function wvTrSetStatus(store: WvTrStore, id: string, status: WvTrStatus, clock: WvTrClock): WvTrRecord | null {
    const r = store.relations.find((x) => x.id === id);
    if (!r) return null;
    const t = wvTrType(r.type);
    if (status !== "rejected" && r.status === "rejected" && t && t.hierarchical) {
        const f = wvTrEndId(r.from), to = wvTrEndId(r.to);
        if (wvTrWouldCycle(wvTrEdges(store, r.type), r.type, f, to)) return null;
    }
    r.status = status;
    r.modified = isoOf(clock.nowMs);
    return r;
}

/** Remove one record by id; false when there was none. */
export function wvTrRemove(store: WvTrStore, id: string): boolean {
    const i = store.relations.findIndex((r) => r.id === id);
    if (i < 0) return false;
    store.relations.splice(i, 1);
    return true;
}

/** Remove Type (plan §6.3): the records joining `a` and `b` that hold, either
 *  way round, of one type when `type` is given; a rejection stays (it is the
 *  user's word on an inference), a record this build cannot use stays (a newer
 *  build's, never shown here: rev-relations 4, 2026-12-23) and Zotero's Related
 *  link is not this store's. The records removed. */
export function wvTrRemoveType(store: WvTrStore, a: WvTrEnd, b: WvTrEnd, type?: string): WvTrRecord[] {
    const gone = wvTrBetween(store, a, b).filter((r) => r.status !== "rejected" && wvTrUsable(r) && (!type || r.type === type));
    store.relations = store.relations.filter((r) => !gone.includes(r));
    return gone;
}
