// The people of a whole library for the map of all the researchers (lib/people-net.ts places them): the authors of its papers, each
// paper once whatever its copies, from the library index the Researchers list is counted with (lib/people-list.ts). Pure, in steps.
// Who is who, never by guess:
//   - two names are one person when they are written the same, case, accents and punctuation aside: "Thoranel, M." and "Thoranel,
//     Mette-Jane", neither among the researchers kept, are two;
//   - a name is a researcher's kept when the Researchers list counts its papers as theirs (their name, its other forms, not the
//     forms refused), so that the map and the list say the same number. One that fits several of them is nobody's: a ring of its own,
//     unless a single one is written exactly so.
// A name in one field (an institution, "Anonymous") is not a person.

import { wvOaNobodysName } from "./openalex";
import { WvPpLibIndex, wvPpLibCreatorsOf } from "./people-list";
import { wvPpHanWhole, wvPpNameForms, wvPpNameKey, wvPpSplitName } from "./people-record";
import type { WvPpLine } from "./people-record";
import { WvPwKey, wvPwWorksSteps } from "./people-works";
import { wvStepClock } from "./ref-citedby";
import type { WvCbSteps } from "./ref-citedby";

export interface WvPlKept { id: string; last: string; first: string; variants?: string[]; lines?: WvPpLine[] }
/** `key`: the same from one opening to the next; `rec`: the researcher kept, "" for none; `works`: places in `WvPlModel.years`. */
export interface WvPlPerson { key: string; last: string; first: string; rec: string; works: number[] }
/** `people`: those kept, then the others, each part with the most papers first. `years`: each paper's. */
export interface WvPlModel { people: WvPlPerson[]; kept: number; years: Array<number | null> }

/** The year in the key of an item (wvPwKeyOf: "title|year"). */
const yearOf = (k: WvPwKey): number | null => { const y = parseInt(k.title.slice(k.title.lastIndexOf("|") + 1), 10); return y > 0 ? y : null; };

/** `idents`: what tells each item's paper; an item without it is left out (not read yet, or not of the library chosen).
 *  `years`: only the papers of these, both included. A researcher kept without a paper there is on the map all the same. */
export function* wvPlModelSteps(ix: WvPpLibIndex, idents: ReadonlyMap<number, WvPwKey>, kept: readonly WvPlKept[], o: { years?: [number, number] } = {}): WvCbSteps<WvPlModel> {
    const clk = wvStepClock();
    // Whose each name is.
    const claims: Map<number, number[]> = new Map();
    for (let r = 0; r < kept.length; r++) {
        if (clk.over()) { yield; clk.resumed(); }
        for (const cid of wvPpLibCreatorsOf(kept[r], ix)) { const l = claims.get(cid); if (l) l.push(r); else claims.set(cid, [r]); }
    }
    const forms: Map<number, Set<string>> = new Map(), formsOf = (r: number): Set<string> => {
        let s = forms.get(r);
        if (!s) forms.set(r, s = new Set([wvPpNameKey(kept[r].last, kept[r].first), ...wvPpNameForms(kept[r]).map((v) => { const n = wvPpSplitName(v); return wvPpNameKey(n.last, n.first); })]));
        return s;
    };
    const people: WvPlPerson[] = kept.map((r) => ({ key: "r:" + r.id, last: r.last, first: r.first, rec: r.id, works: [] }));
    const byName: Map<string, number> = new Map(), signs: Map<number, number[]> = new Map();
    for (const names of ix.byLast.values()) for (const c of names) {
        if (clk.due()) { yield; clk.resumed(); }
        const items = ix.items.get(c.cid);
        if (!items) continue;
        const whose = claims.get(c.cid) || [];
        let at = -1;
        for (const [item, authored] of items) {
            if (!authored || !idents.has(item)) continue;
            if (at < 0) {
                const key = wvPpNameKey(c.last, c.first), exact = whose.length > 1 ? whose.filter((r) => formsOf(r).has(key)) : whose;
                if (exact.length === 1) at = exact[0];
                else {
                    if ((!c.first.trim() && !wvPpHanWhole(c.last, c.first)) || wvOaNobodysName(c.first + " " + c.last)) break;
                    const had = byName.get(key);
                    if (had === undefined) { at = people.length; byName.set(key, at); people.push({ key: "n:" + key, last: c.last, first: c.first, rec: "", works: [] }); }
                    else at = had;
                }
            }
            const l = signs.get(item);
            if (!l) signs.set(item, [at]); else if (!l.includes(at)) l.push(at);
        }
    }
    // The copies of a paper are one.
    const works = yield* wvPwWorksSteps(signs.keys(), (item) => idents.get(item)!), years: Array<number | null> = [];
    clk.resumed();
    for (const copies of works) {
        if (clk.due()) { yield; clk.resumed(); }
        let year: number | null = null;
        for (const item of copies) if (year === null) year = yearOf(idents.get(item)!);
        if (o.years && (year === null || year < o.years[0] || year > o.years[1])) continue;
        const wi = years.length, who = copies.length === 1 ? signs.get(copies[0])! : new Set(copies.flatMap((item) => signs.get(item)!));
        years.push(year);
        for (const p of who) people[p].works.push(wi);
    }
    const by = (p: WvPlPerson, q: WvPlPerson): number => q.works.length - p.works.length || (p.key < q.key ? -1 : 1);
    const mine = people.slice(0, kept.length).sort(by), others: WvPlPerson[] = [];
    // Tens of thousands sorted at once hold the window: a part for each number of papers and first letters.
    const parts: Map<number, Map<string, WvPlPerson[]>> = new Map();
    for (let i = kept.length; i < people.length; i++) {
        if (clk.due()) { yield; clk.resumed(); }
        const p = people[i], n = p.works.length, at = p.key.slice(0, 4);
        if (!n) continue;
        let m = parts.get(n);
        if (!m) parts.set(n, m = new Map());
        const l = m.get(at);
        if (l) l.push(p); else m.set(at, [p]);
    }
    for (const n of Array.from(parts.keys()).sort((a, b) => b - a)) for (const at of Array.from(parts.get(n)!.keys()).sort()) {
        if (clk.over()) { yield; clk.resumed(); }
        others.push(...parts.get(n)!.get(at)!.sort(by));
    }
    return { people: [...mine, ...others], kept: kept.length, years };
}
