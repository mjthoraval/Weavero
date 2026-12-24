// Typed relations, phase 0: the Researchers' link facts READ as relations of the
// shared vocabulary (plan: the private work/typed-relations-plan-phase01-2026-12-08.md
// §8; MJT's Q6, 2026-12-08: "Map + organisations in phase 2" -- link.* read
// through the vocabulary from the start, nothing rewritten). Pure, read-only:
// people.json's records in, relation views out; no record is ever changed
// (test/unit/rel-people.unit.ts). No Researchers screen reads these views yet
// (people-lineage.ts keeps its own reading until a later step switches it).
//
// The table (plan §8), X the record holding the line, Y its other person:
//   link.advisor   on X, ref Y -> Y advisorOf X           (years kept)
//   link.coadvisor on X, ref Y -> Y advisorOf X, role co (years kept)
//   link.student   on Y, ref X -> Y advisorOf X           (the same edge as X's
//                                                         link.advisor: one view)
//   link.postdoc   on X, ref Y -> Y hostOf X              (years kept)
//   link.lab       on X, ref Y -> X colleague Y           (symmetric)
//   link.linked    on X, ref Y -> X related Y             (symmetric, no years)
// A rejected line gives no view. The other person is their record's id when a
// record holds one of the ref's identifiers, else the ref itself.

import { WvPpLine, WvPpRef, WV_PP_ID_KEYS, wvPpIds, wvPpLiveLines } from "./people-record";
import { wvTrType } from "./rel-vocab";

export interface WvTrPeopleMapRow {
    fact: string;
    /** Canonical type (lib/rel-vocab.ts). */
    type: string;
    /** Which end the record holding the line is. */
    holder: "from" | "to";
    role?: string;
}

export const WV_TR_PEOPLE_MAP: readonly WvTrPeopleMapRow[] = [
    { fact: "link.advisor", type: "advisorOf", holder: "to" },
    { fact: "link.coadvisor", type: "advisorOf", holder: "to", role: "co" },
    { fact: "link.student", type: "advisorOf", holder: "from" },
    { fact: "link.postdoc", type: "hostOf", holder: "to" },
    { fact: "link.lab", type: "colleague", holder: "from" },
    { fact: "link.linked", type: "related", holder: "from" },
];

/** A person in a view: a record of people.json, or the ids (and name) a line
 *  gives for someone without a record. */
export type WvTrPersonRef =
    | { kind: "person"; id: string }
    | { kind: "ref"; ref: WvPpRef; name: string };

export interface WvTrPeopleView {
    type: string;
    from: WvTrPersonRef;
    to: WvTrPersonRef;
    role?: string;
    years?: string;
    /** The lines it was read from: the record's id, the fact, the line's value. */
    lines: Array<{ person: string; fact: string; value: string }>;
}

/** What a view needs of a record: its id and its lines. */
export type WvTrPeopleRecord = { id: string; lines: readonly WvPpLine[] };

const idKey = (k: string, v: string) => k + ":" + String(v).trim().toUpperCase();

/** The view of each link line of `records`, folded: two lines that say the same
 *  relation (X's link.advisor and Y's link.student; X's and Y's link.lab) give
 *  one view, its years the first given, its role "co" when either line says so,
 *  both lines listed. In the records' order, then the lines'. */
export function wvTrPeopleViews(records: readonly WvTrPeopleRecord[]): WvTrPeopleView[] {
    // Every identifier a record holds -> the record's id (the first record wins).
    const byId = new Map<string, string>();
    const keysOf = new Map<string, Set<string>>();
    for (const rec of records) {
        const ks = new Set<string>(["person:" + rec.id]);
        for (const k of WV_PP_ID_KEYS) {
            for (const v of wvPpIds(rec as Parameters<typeof wvPpIds>[0], k)) {
                const key = idKey(k, v);
                ks.add(key);
                if (!byId.has(key)) byId.set(key, rec.id);
            }
        }
        keysOf.set(rec.id, ks);
    }
    const refKeys = (ref: WvPpRef | undefined): string[] => {
        const out: string[] = [];
        for (const k of WV_PP_ID_KEYS) if (ref && ref[k]) out.push(idKey(k, ref[k]!));
        return out;
    };
    const endKeys = (e: WvTrPersonRef): Set<string> =>
        e.kind === "person" ? (keysOf.get(e.id) || new Set(["person:" + e.id])) : new Set(refKeys(e.ref));
    const same = (a: WvTrPersonRef, b: WvTrPersonRef) => {
        const ka = endKeys(a);
        for (const k of endKeys(b)) if (ka.has(k)) return true;
        return false;
    };

    const out: WvTrPeopleView[] = [];
    for (const rec of records) {
        // Lines read through a Wikidata item that is not this person give no view
        // (people-record.ts wvPpLiveLines; a no-op while no line has `via`).
        for (const line of wvPpLiveLines(rec)) {
            const row = WV_TR_PEOPLE_MAP.find((r) => r.fact === line.fact);
            if (!row || line.status === "rejected") continue;
            const t = wvTrType(row.type);
            if (!t) continue;
            let other: WvTrPersonRef | null = null;
            for (const key of refKeys(line.ref)) {
                const id = byId.get(key);
                if (id) { other = { kind: "person", id }; break; }
            }
            if (other && other.kind === "person" && other.id === rec.id) continue; // a line about oneself
            if (!other) other = { kind: "ref", ref: { ...line.ref }, name: line.value };
            const holder: WvTrPersonRef = { kind: "person", id: rec.id };
            const v: WvTrPeopleView = {
                type: t.key,
                from: row.holder === "from" ? holder : other,
                to: row.holder === "from" ? other : holder,
                lines: [{ person: rec.id, fact: line.fact, value: line.value }],
            };
            if (row.role) v.role = row.role;
            if (t.years && line.years) v.years = line.years;
            const twin = out.find((w) => w.type === v.type && (
                (same(w.from, v.from) && same(w.to, v.to)) || (t.symmetric && same(w.from, v.to) && same(w.to, v.from))));
            if (!twin) { out.push(v); continue; }
            twin.lines.push(...v.lines);
            if (v.role && !twin.role) twin.role = v.role;
            if (v.years && !twin.years) twin.years = v.years;
        }
    }
    return out;
}
