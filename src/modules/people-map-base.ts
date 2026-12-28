// What the map of one researcher (people-map.ts) is computed from, step by step: who is on it, who of them has a record, who signed with whom
// and where each stands; and the box beside the one pointed at, on the three maps. No window here.

import { wvBoxLow } from "../lib/conn-box";
import type { WvBox, WvBoxRow } from "../lib/conn-box";
import { wvStr } from "../lib/l10n";
import { wvPmGroupsSteps, wvPmModelSteps, wvPmPairsSteps, wvPmPlacesSteps, wvPmShort, wvPmShown } from "../lib/people-map";
import type { WvPmFamily, WvPmGroupName, WvPmModel, WvPmPerson, WvPmPlaces, WvPmWho } from "../lib/people-map";
import { wvPpNameWhole } from "../lib/people-cut";
import { wvPpDisplayName, wvPpIds, wvPpLastKey, wvPpNameForms, wvPpSplitName } from "../lib/people-record";
import type { WvPpRecord, WvPpRef } from "../lib/people-record";
import { wvScCoKey } from "../lib/people-scope";
import type { WvScModel } from "../lib/people-scope";
import { wvStepClock } from "../lib/ref-citedby";
import type { WvCbSteps } from "../lib/ref-citedby";
import type { WvLtCtx } from "./people-lineage";
import type { WvPmSeveral } from "./people-map-several";

type Find = (name: string, ref?: WvPpRef) => WvPpRecord | null;

/** What the map is drawn from: `keys`: those shown, by place; `kept`: each person's record, "" for none. */
export interface WvPmBase { M: WvPmModel; kept: string[]; keys: string[] }
export interface WvPmBuilt extends WvPmBase { shown: number[]; place: Map<string, number>; pairs: Array<Map<number, number>>; of: number[]; names: Map<number, WvPmGroupName>; P: WvPmPlaces;
    /** A map with nobody in the middle: what it has more. */
    sev: WvPmSeveral | null;
    /** The places are those of the first drawing, or follow them. */
    held?: boolean }

const keyOf = (p: WvPmPerson): string => p.key || "c:" + (p.id || wvScCoKey(p));
export const wvPmSpan = (p: { from: number | null; to: number | null }): string => (p.from === null ? "" : p.from === p.to ? String(p.from) : p.from + "\u2013" + p.to);

/** Which of the people have a record: by their key in the family, their OpenAlex profile, else a whole name that nothing contradicts. */
export function* wvPmKeptSteps(people: WvPmPerson[], recs: WvPpRecord[], find: Find): WvCbSteps<string[]> {
    // As `find` compares names (wvPpFindNamed).
    const last = (n: { last: string; first: string }) => { const w = wvPpNameWhole(n.last, n.first); return wvPpLastKey(w.last, w.first); };
    const clk = wvStepClock(), byId = new Map<string, string>(), known = new Set<string>(), out: string[] = [];
    for (const r of recs) {
        for (const id of wvPpIds(r, "openalex")) byId.set(id, r.id);
        for (const n of [r, ...wvPpNameForms(r).map(wvPpSplitName)]) known.add(last(n));
    }
    for (const p of people) {
        if (clk.due()) { yield; clk.resumed(); }
        const at = p.key.startsWith("r:") ? p.key.slice(2) : (p.id && byId.get(p.id)) || "";
        const by = at || !known.has(last(p)) ? null : find(wvPpDisplayName(p), p.id ? { openalex: p.id } : undefined);
        out.push(at || (by ? by.id : ""));
    }
    return out;
}

export function* wvPmBaseSteps(model: WvScModel, family: WvPmFamily, who: (key: string) => WvPmWho, years: [number, number] | undefined, recs: WvPpRecord[], find: Find): WvCbSteps<WvPmBase> {
    const M = yield* wvPmModelSteps(model, family, who, years ? { years } : {});
    return { M, kept: yield* wvPmKeptSteps(M.people, recs, find), keys: M.people.map(keyOf) };
}

/** The first drawing of a map: at another size it is drawn from this one, never from the one before; back at its size everyone is where they were. */
export interface WvPmFirst { what: string; w: number; h: number; got: WvPmBuilt }
/** The same people in the same order, each with as many papers: the list of papers may have been read again since (another model, the same map). */
const sameOnes = (a: WvPmBuilt, b: WvPmBase, shown: number[]): boolean => a.shown.length === shown.length && shown.every((p, i) => { const q = a.shown[i], u = a.M.people[q], v = b.M.people[p]; return a.keys[q] === b.keys[p] && u.n === v.n && u.s === v.s && u.rel === v.rel; });
export function* wvPmBuiltSteps(b: WvPmBase, st: { kind: "" | "kept" | "ring"; most: number; extra: readonly string[] }, titles: readonly string[], room: { w: number; h: number; name: number; text: number }, first: WvPmFirst | null = null): WvCbSteps<WvPmBuilt> {
    const at = new Map(b.M.people.map((p, i) => [p, i])), extra = new Set(st.extra);
    const shown = wvPmShown(b.M, { most: st.most, ...(st.kind ? { kept: (p: WvPmPerson) => !!b.kept[at.get(p)!] === (st.kind === "kept") } : {}) }), on = new Set(shown);
    b.keys.forEach((k, i) => { if (extra.has(k) && !on.has(i)) shown.push(i); });
    const pairs = yield* wvPmPairsSteps(b.M, shown), { of, names } = yield* wvPmGroupsSteps(b.M, shown, pairs, titles);
    const wide = wvPmShort(shown.map((i) => b.M.people[i])).map((t) => Array.from(t).length * 7 * room.text);
    const was = first && sameOnes(first.got, b, shown) ? first : null;
    const P = was && was.w === room.w && was.h === room.h ? was.got.P : yield* wvPmPlacesSteps(b.M, shown, pairs, of, { ...room, wide, held: was && { w: was.w, h: was.h, P: was.got.P } });
    return { ...b, held: !!was, shown, place: new Map(shown.map((p, i) => [b.keys[p], i])), pairs, of, names, P, sev: null };
}

/** Who somebody of the family tree is. */
export const wvPmWhoOf = (ctx: WvLtCtx) => (key: string): WvPmWho => {
    const i = ctx.info(key), ref = ctx.refs(key);
    return i.rec ? { last: i.rec.last, first: i.rec.first, ids: wvPpIds(i.rec, "openalex") } : { ...wvPpSplitName(i.name), ids: ref.openalex ? [ref.openalex] : [] };
};

/** What a source says of the family of the one pointed at: in the side's words and in the box's, and the sources. */
export interface WvPmKin { text: string; from: string; row: WvBoxRow }
/** The box beside `p`: who, in Researchers or not, the family with its sources, each said once, then `rows`. */
export function wvPmBox(p: WvPmPerson, kept: boolean, kin: readonly WvPmKin[], rows: readonly WvBoxRow[]): WvBox {
    const dot = kept ? "green" as const : "ring" as const, said = kin.flatMap((k, at): WvBoxRow[] => [k.row, ...(k.from && (kin[at + 1] || { from: "" }).from !== k.from ? [{ sign: "" as const, text: wvBoxLow(k.from) }] : [])]);
    return { dot, who: wvPpDisplayName(p), lib: wvStr("weavero-conn-box-person", { dot }, null), title: "", where: null, rows: [...said, ...rows] };
}
