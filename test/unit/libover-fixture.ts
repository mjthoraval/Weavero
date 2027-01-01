// A small invented library for the tests of the Library Overview (libover-*.unit.ts): invented people, papers and journals only.
import type { WvLoIndex, WvLoRaw } from "../../src/lib/libover-types";
import { wvLo } from "../../src/lib/libover-count";
import { wvStepsNow } from "../../src/lib/steps";

export interface Paper {
    id?: number; lib?: number; type?: string; title: string; year?: number | string; jo?: string; publisher?: string; issn?: string; doi?: string;
    /** "Last, First"; "Last" alone: one field. */
    by?: string[];
    /** Whom the Creator column names where it has no author. */
    eds?: string[];
    tags?: string[]; auto?: string[]; colls?: number[]; pdf?: boolean; ann?: boolean; added?: string; modified?: string; cites?: number[];
}
export interface More { colls?: Array<{ id: number; name: string; up?: number; lib?: number }>; kept?: WvLoRaw["kept"]; now?: number; colors?: Record<string, string>; cited?: boolean; autos?: boolean; and?: string; libs?: number[] }

/** Items 1, 2, ... in library 1, the user's own, unless said; added and changed at noon on 5 January 2020. */
export function raw(papers: Paper[], o: More = {}): WvLoRaw {
    const ids: Map<string, number> = new Map(), creators: WvLoRaw["creators"] = new Map(), tags: WvLoRaw["tags"] = [], inColl: WvLoRaw["inColl"] = [], cites: number[] = [];
    const cid = (n: string): number => { let c = ids.get(n); if (!c) { ids.set(n, c = ids.size + 1); const [last, first] = n.split(", "); creators.set(c, { last, first: first || "" }); } return c; };
    const items = papers.map((p, i) => {
        const id = p.id || i + 1, who = (p.by || []).map(cid);
        for (const name of p.tags || []) tags.push({ item: id, name, auto: false });
        for (const name of p.auto || []) tags.push({ item: id, name, auto: true });
        for (const coll of p.colls || []) inColl.push({ coll, item: id });
        for (const c of p.cites || []) cites.push(id, c);
        return { id, lib: p.lib || 1, type: p.type || "journalArticle", title: p.title, date: p.year ? String(p.year) + "-00-00 " + p.year : "", pub: p.jo || "", publisher: p.publisher || "", issn: p.issn || "", doi: p.doi || "",
            added: p.added || "2020-01-05 12:00:00", modified: p.modified || "2020-01-05 12:00:00", who, by: who.length ? who : (p.eds || []).map(cid), doc: !!p.pdf, ann: !!p.ann };
    });
    return { sig: "s", libs: o.libs || [1], user: 1, now: o.now || 2026, and: o.and || "%S and %S", etAl: "et al.", items, creators, tags, autos: o.autos !== false, colors: new Map(Object.entries(o.colors || {})),
        colls: (o.colls || []).map((c) => ({ id: c.id, key: "KEY" + c.id, lib: c.lib || 1, up: c.up || 0, name: c.name })), inColl, kept: o.kept || [], cites: o.cited === false ? null : Int32Array.from(cites) };
}
export const index = (papers: Paper[], o: More = {}): WvLoIndex => wvStepsNow(wvLo.index(raw(papers, o)));
export const abc = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);
