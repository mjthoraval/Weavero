// What the items filter has to judge again after a change (speed plan 2026-11-29, B1).
//
// The filter keeps its answer for every row. Until 1.4 any change of any item threw all of them away, and one edited
// title made it judge the whole list again (20,834 rows of an invented library of 18,000 papers, 2026-12-29).
// Most filters read a row's own paper and nothing else: the top item, its attachments and notes, their annotations.
// For those (filter-facets.ts, `own`) a change moves the answers of the papers it names, and only they go.
//
// A paper goes WHOLE: a row's answer reads the rows above and below it (every criterion within the same item).
// Whatever cannot be told is "all of them", as before: null here.

/** The answers of one filter state (filter.ts `_wvVerdictCache`). */
export interface WvVerdicts {
    sig: string;
    /** Do these answers read each row's own paper only? */
    own?: boolean;
    map: Map<number, unknown>;
    match: Map<number, unknown>;
    desc: Map<number, unknown>;
}

export interface WvPaperRow {
    id: number;
    parentItemID?: number | false | null;
    isRegularItem(): boolean;
    isFileAttachment(): boolean;
    getAttachments(includeTrashed?: boolean): number[];
    getNotes(includeTrashed?: boolean): number[];
    getAnnotations(includeTrashed?: boolean): { id: number }[];
}

/** A sync or an import of this size: judging all again costs no more than finding every paper. */
export const WV_OWN_MAX = 2000;

const ITEM_EVENTS = new Set(["add", "modify", "redraw", "refresh", "index"]), TAG_EVENTS = new Set(["add", "modify", "remove"]);

/** The items a notice of Zotero names, or null when it can move the answer of another one.
 *  A child that moves names its old and its new paper (item.js), a renamed tag every item that has it (tags.js). */
export function wvNoticeItems(ev: string, type: string, ids: readonly (number | string)[] | null | undefined): number[] | null {
    if (!Array.isArray(ids) || !ids.length || ids.length > WV_OWN_MAX) return null;
    if (!(type === "item" ? ITEM_EVENTS : type === "item-tag" ? TAG_EVENTS : null)?.has(ev)) return null;
    const out = ids.map((x) => parseInt(String(x), 10));   // an item-tag's is "<itemID>-<tagID>"
    return out.some((n) => !(n > 0)) ? null : out;
}

/** Every row of the papers `ids` belong to, trashed ones too; null when one is not known. Throws on data not loaded. */
export function wvPaperRows(ids: Iterable<number>, get: (id: number) => WvPaperRow | false | null | undefined): Set<number> | null {
    const out = new Set<number>(), tops = new Set<number>();
    for (const id of ids) {
        let it = get(id);
        if (!it) return null;
        out.add(id);
        for (let up = 0; it.parentItemID; up++) {
            it = get(it.parentItemID);
            if (!it || up > 8) return null;
        }
        if (tops.has(it.id)) continue;
        tops.add(it.id);
        const files = [it];
        out.add(it.id);
        if (it.isRegularItem()) {
            for (const n of it.getNotes(true)) out.add(n);
            for (const a of it.getAttachments(true)) {
                const att = get(a);
                if (!att) return null;
                out.add(a);
                files.push(att);
            }
        }
        for (const f of files) if (f.isFileAttachment()) for (const an of f.getAnnotations(true)) out.add(an.id);
    }
    return out;
}

/** The items changed so far, with those of one notice more, kept in `had` itself; null (of anything) once one could not be
 *  told, or once finding their papers costs as much as judging all again. */
export function wvMoreChanged(had: Set<number> | null | undefined, named: readonly number[] | null): Set<number> | null {
    if (!named || had === null) return null;
    const all = had || new Set<number>();
    for (const id of named) all.add(id);
    return all.size > WV_OWN_MAX ? null : all;
}

/** The answers that still hold after a change of `ids` (null: of anything), or null when none does. */
export function wvVerdictsAfter(v: WvVerdicts | null | undefined, ids: Iterable<number> | null | undefined,
    get: (id: number) => WvPaperRow | false | null | undefined): WvVerdicts | null {
    if (!v || !v.own || !ids) return null;
    let rows: Set<number> | null = null;
    try { rows = wvPaperRows(ids, get); }
    catch (e) { return null; }   // ignored: data not loaded, so all are judged again
    if (!rows) return null;
    for (const m of [v.map, v.match, v.desc]) for (const id of rows) m.delete(id);
    return v;
}
