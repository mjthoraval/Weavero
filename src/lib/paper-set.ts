// The set ONE paper stands for in Suggested (simpane148, 2026-12-26): the paper, with the user's papers linked to it by a citation,
// those it cites and those that cite it, in every library. The section's tab and the big tab both take it from here, so that their
// lists are the same. Pure: no Zotero, no IO, in steps.
//
// ONLY WHAT IS SURE COUNTS, as in lib/set-lists.ts: an entry that several works fit (WvCbRec.u) links to none. Copies are not
// folded here: wvSlSetSteps makes one paper of them.

import { wvStepClock } from "./ref-citedby";
import type { WvCbIndex, WvCbSteps } from "./ref-citedby";

/** `cites`: the items the paper's lists name; `citedBy`: the items whose lists name it. An item can be in both. */
export interface WvPsLinked { cites: number[]; citedBy: number[] }

/** What is linked to the paper of `ids`, an item with its copies in every library (WvSlLib.copiesOf). */
export function* wvPsLinkedSteps(ix: WvCbIndex, ids: readonly number[]): WvCbSteps<WvPsLinked> {
    const clk = wvStepClock(), own = new Set(ids), cites: Set<number> = new Set(), citedBy: Set<number> = new Set();
    for (const rec of ix.recs.values()) {
        if (clk.due()) { yield; clk.resumed(); }
        if (!rec.p || !own.has(rec.p)) continue;
        for (const m of rec.c || []) if (!(rec.u && rec.u.includes(m[0]))) for (let i = 1; i < m.length; i++) if (!own.has(m[i])) cites.add(m[i]);
    }
    for (const id of own) for (const att of ix.rev.get(id) || []) {
        if (clk.due()) { yield; clk.resumed(); }
        const rec = ix.recs.get(att), u = rec && rec.u;
        if (!rec || !rec.p || own.has(rec.p) || citedBy.has(rec.p)) continue;
        if (rec.c.some((m) => m.indexOf(id, 1) > 0 && !(u && u.includes(m[0])))) citedBy.add(rec.p);
    }
    const up = (s: Set<number>): number[] => Array.from(s).sort((a, b) => a - b);
    return { cites: up(cites), citedBy: up(citedBy) };
}

/** The items of the set of one paper: `item` first, then what is linked to it, each once. For wvSlSetSteps. */
export function* wvPsItemsSteps(ix: WvCbIndex, item: number, copiesOf: (id: number) => number[]): WvCbSteps<number[]> {
    const l = yield* wvPsLinkedSteps(ix, [item, ...copiesOf(item)]);
    return Array.from(new Set([item, ...l.cites, ...l.citedBy]));
}
