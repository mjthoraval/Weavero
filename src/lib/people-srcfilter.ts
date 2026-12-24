// A researcher's page seen through its sources of data (srcfilter140, MJT 2026-12-22 16:01: "Yes, but the filters should
// be designed in a Weavero way"): what is left of a profile when some sources are chosen, or hidden. Pure: no Zotero, no
// DOM. The funnel, its popup and its chip are in modules/people-srcfilter.ts.
//
//   - A value stays when at least one source that gives it is wanted: chosen (or none is) and not hidden. So a value
//     two sources give stays when one of them is chosen, and only goes when both are hidden.
//   - A value stays whole: every line of it, so that its tooltip still names all its sources.
//   - A value set aside for another one shows when its source is what is looked at and the one kept is not.
//   - A disagreement is never cut: listed with every value and source when one of the wanted ones gives something for its
//     fact, whatever the others say of it.
//   - What the user typed that no source gives (contact details, custom fields, events) has one source: them ("me").

import { WvPpLine, WvPpRecord, wvPpGroups, wvPpLiveLines, wvPpShown } from "./people-record";
import { WvPpConflict, wvPpConflicts } from "./people-list";
import type { WvPsStats } from "./people-srcstat";

/** The sources chosen, and the sources hidden. */
export interface WvSfSel { inc: string[]; exc: string[] }

export const wvSfOn = (sel: WvSfSel | null | undefined): boolean => !!sel && sel.inc.length + sel.exc.length > 0;

/** What these sources give shows. */
export function wvSfPass(sel: WvSfSel | null | undefined, sources: readonly string[]): boolean {
    if (!sel) return true;
    return sources.some((k) => (!sel.inc.length || sel.inc.includes(k)) && !sel.exc.includes(k));
}

/** The choice after a click on source `key`: a click chooses it or lets it go, Alt+click (`alt`) hides it or lets it go. */
export function wvSfClick(sel: WvSfSel | null | undefined, key: string, alt: boolean): WvSfSel {
    const inc = sel ? sel.inc : [], exc = sel ? sel.exc : [];
    const was = inc.includes(key) ? "in" : exc.includes(key) ? "out" : "";
    const out: WvSfSel = { inc: inc.filter((k) => k !== key), exc: exc.filter((k) => k !== key) };
    if (alt) { if (was !== "out") out.exc.push(key); }
    else if (was !== "in") out.inc.push(key);
    return out;
}

/** `rec` as these sources tell it: a copy to draw, never to save. */
export function wvSfRec(rec: WvPpRecord, sel: WvSfSel | null | undefined): WvPpRecord {
    if (!wvSfOn(sel)) return rec;
    const lines: WvPpLine[] = [];
    for (const fact of new Set(wvPpLiveLines(rec).map((l) => l.fact))) {
        const kept = wvPpGroups(rec, fact).filter((g) => wvSfPass(sel, g.filter((l) => l.status !== "rejected").map((l) => l.source)));
        const aside = kept.length > 0 && kept.every((g) => g.every((l) => l.status === "alternative" || l.status === "rejected"));
        for (const g of kept) for (const l of g) lines.push(aside && l.status === "alternative" ? { ...l, status: "suggested" } : l);
    }
    const mine = wvSfPass(sel, ["me"]);
    return { ...rec, lines, ...(mine ? {} : { contact: [], custom: [], events: [] }) };
}

/** The facts to decide on `rec` that these sources have a say in: the whole disagreement, the other sources' values too. */
export function wvSfConflicts(rec: WvPpRecord, sel: WvSfSel | null | undefined): WvPpConflict[] {
    const all = wvPpConflicts(rec);
    if (!all.length || !wvSfOn(sel)) return all;
    const shown = wvSfRec(rec, sel);
    return all.filter((c) => wvPpShown(shown, c.fact).length > 0);
}

/** Where a row of the Publications comes from: OpenAlex's list, the user's items, Europe PMC's list
 *  (`epmc`: what it has of it, a preprint of it included), the source of its abstract. */
export function wvSfRowSources(row: { w: { id: string; abstract?: string; absSrc?: string }; ids?: readonly number[] | null; epmc?: object | null }): string[] {
    const out: string[] = [];
    if (/^W\d/.test(row.w.id)) out.push("openalex");
    if (row.ids && row.ids.length) out.push("items");
    if (row.epmc) out.push("epmc");
    if (row.w.abstract && (row.w.absSrc === "s2" || row.w.absSrc === "aps")) out.push(row.w.absSrc);
    return out;
}

/** One source in the funnel's popup: its values, its papers (`abs`: the ones it gave the abstract of), its citation
 *  figures. */
export interface WvSfLine { key: string; values: number; papers: number; abs: number; figures: number }

/** The sources that gave something, in the Data Sources page's order and with its numbers; then the ones still chosen or
 *  hidden that give nothing any more. */
export function wvSfLines(stats: WvPsStats, sel: WvSfSel | null | undefined): WvSfLine[] {
    const out = stats.sources.map((s) => {
        const l: WvSfLine = { key: s.key, values: 0, papers: 0, abs: 0, figures: 0 };
        for (const k of s.kinds) {
            if (k.kind === "works") l.papers += k.n;
            // Said inside the paper it is a preprint of, already counted.
            else if (k.kind === "preprints") continue;
            else if (k.kind === "abstracts") l.abs += k.n;
            else if (k.kind === "figures") l.figures += k.n;
            else l.values += k.n;
        }
        return l;
    });
    for (const k of sel ? [...sel.inc, ...sel.exc] : []) if (!out.some((l) => l.key === k)) out.push({ key: k, values: 0, papers: 0, abs: 0, figures: 0 });
    return out;
}
