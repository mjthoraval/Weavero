// The Publications funnel's filters on what is BELOW a work: its attachments, notes and annotations (attfunnel140, MJT
// 2026-12-22 17:26: "Now that the attachments are visible in the researcher page, also add the relevant filters in the
// funnel"). Pure: the rows are read once by the caller, in one query; the unit cases call this.
//
// The rules are the items list's own (filter.ts _rowSatisfiesTreeJoin), said of a work and its rows:
//   - what is asked of an annotation is asked of ONE annotation: yellow and with a comment is a yellow one with a comment;
//   - a file type asked with it is its own file's: yellow and PDF is a yellow annotation in a PDF;
//   - file types and Item Note are at the same level: PDF and Item Note keep a work that has either;
//   - several values of a filter: any of them; several tags: all of them, as the items list's Tag;
//   - an excluded value: a row that has it does not count, and a work left with no row that counts goes.

/** One row below a work. `parent`: the attachment of an annotation, 0 for a row right under the work. */
export interface WvPkRow {
    id: number;
    kind: "attachment" | "note" | "annotation";
    parent: number;
    /** An attachment's file type (filter.ts wvAttachmentFileKind: attachmentPDF, attachmentSnapshot...), whether it is a file
     *  (not a web link), and one linked to, not stored. */
    file?: string;
    isFile?: boolean;
    linked?: boolean;
    /** An annotation's. */
    type?: string;
    color?: string;
    tags?: string[];
    author?: string;
    comment?: boolean;
}

/** The funnel's state, as the other filters': values shown and values hidden, by filter. */
export interface WvPkState { inc: Record<string, string[] | undefined>; exc: Record<string, string[] | undefined> }

/** The filters, in the items list's order (filter.ts: the popup's sections). "yes" is the one value of an on / off tile. */
export const WV_PK_FILTERS = ["kfile", "khasfile", "knote", "acolor", "atype", "acomment", "atag", "aauthor"] as const;
export type WvPkFilter = typeof WV_PK_FILTERS[number];
/** The items list's Linked File: a file type's companion, not one of them (PDF and Linked File: the linked PDFs). */
export const WV_PK_LINKED = "attachmentLinkedFile";
const ON_ANNOTATION: readonly WvPkFilter[] = ["acolor", "atype", "acomment", "atag", "aauthor"];

const incOf = (st: WvPkState, k: WvPkFilter): string[] => (st.inc && st.inc[k]) || [];
const excOf = (st: WvPkState, k: WvPkFilter): string[] => (st.exc && st.exc[k]) || [];
const on = (st: WvPkState, k: WvPkFilter): boolean => incOf(st, k).length > 0 || excOf(st, k).length > 0;

/** Whether one of these filters is on. */
export function wvPkActive(st: WvPkState): boolean { return WV_PK_FILTERS.some((k) => on(st, k)); }

/** The values row `r` has for filter `k`. */
function valuesOf(r: WvPkRow, k: WvPkFilter): string[] {
    if (k === "kfile") return r.kind !== "attachment" ? [] : [...(r.file ? [r.file] : []), ...(r.linked ? [WV_PK_LINKED] : [])];
    if (k === "khasfile") return r.kind === "attachment" && r.isFile ? ["yes"] : [];
    if (k === "knote") return r.kind === "note" ? ["yes"] : [];
    if (r.kind !== "annotation") return [];
    if (k === "acolor") return r.color ? [r.color.toLowerCase()] : [];
    if (k === "atype") return r.type ? [r.type] : [];
    if (k === "acomment") return r.comment ? ["yes"] : [];
    if (k === "atag") return r.tags || [];
    return r.author ? [r.author] : [];
}

/** Whether row `r` passes filter `k`. */
function passes(r: WvPkRow, k: WvPkFilter, st: WvPkState): boolean {
    const inc = incOf(st, k), exc = excOf(st, k);
    if (!inc.length && !exc.length) return true;
    const has = valuesOf(r, k);
    if (exc.some((x) => has.includes(x))) return false;
    if (k === "kfile" && inc.includes(WV_PK_LINKED)) {
        const types = inc.filter((x) => x !== WV_PK_LINKED);
        return !!r.linked && (!types.length || types.some((x) => has.includes(x)));
    }
    return !inc.length || (k === "atag" ? inc.every((x) => has.includes(x)) : inc.some((x) => has.includes(x)));
}

/** The rows of a work that match, or null when the work goes. An empty set: the work stays with no row to show (no
 *  filter on, or only "has none"). */
export function wvPkHits(rows: readonly WvPkRow[], st: WvPkState): Set<number> | null {
    const hits = new Set<number>();
    if (!wvPkActive(st)) return hits;
    // The on / off tiles hidden: a work that has one goes.
    for (const k of ["khasfile", "knote"] as const) if (excOf(st, k).length && rows.some((r) => valuesOf(r, k).length)) return null;
    if (incOf(st, "khasfile").length && !rows.some((r) => r.isFile)) return null;
    const file = on(st, "kfile"), note = incOf(st, "knote").length > 0;
    const files = rows.filter((r) => r.kind === "attachment" && passes(r, "kfile", st));
    const notes = note ? rows.filter((r) => r.kind === "note") : [];
    const ann = ON_ANNOTATION.filter((k) => on(st, k));
    if (ann.length) {
        const fileIds = new Set(files.map((r) => r.id));
        for (const r of rows) if (r.kind === "annotation" && (!file || fileIds.has(r.parent)) && ann.every((k) => passes(r, k, st))) hits.add(r.id);
        if (!hits.size) return null;
        // An annotation in a file of the type asked has met the file's level already; a note asked alone has not.
        if (note && !file && !notes.length) return null;
        for (const r of notes) hits.add(r.id);
        return hits;
    }
    if (file || note) {
        if (file) for (const r of files) hits.add(r.id);
        for (const r of notes) hits.add(r.id);
        return hits.size ? hits : null;
    }
    if (incOf(st, "khasfile").length) for (const r of rows) if (r.isFile) hits.add(r.id);
    return hits;
}

/** What a work shows when its rows are filtered (`hits`) and searched (`m`: the rows a search found, null for none) at once:
 *  the rows both keep; else, the search being about another of its rows, the filter's. Null when the work goes: what is asked
 *  of an annotation (`onAnn`) and the words found in annotations alone are one annotation's, as in the items list. */
export function wvPkJoin(hits: ReadonlySet<number>, m: { kids: ReadonlySet<number>; anns: ReadonlySet<number> } | null, onAnn: boolean): ReadonlySet<number> | null {
    if (!m || !hits.size) return hits;
    const both = [...hits].filter((id) => m.kids.has(id) || m.anns.has(id));
    if (both.length) return new Set(both);
    return onAnn && !m.kids.size ? null : hits;
}
/** Whether something is asked of an annotation. */
export function wvPkOnAnnotation(st: WvPkState): boolean { return ON_ANNOTATION.some((k) => on(st, k)); }
/** The filters on, in one string: another one, another choice. */
export function wvPkSig(st: WvPkState): string { return JSON.stringify(WV_PK_FILTERS.map((k) => [incOf(st, k), excOf(st, k)])); }

/** The rows below the items `ids`, nothing in the trash, in one query ("" with no id): `k` 0 an attachment, 1 a note, 2 an
 *  annotation; `up` the item, or an annotation's attachment. The tags in one text, one a line. */
export function wvPkSql(ids: readonly number[]): string {
    const l = [...new Set(ids.map(Number))].filter((x) => Number.isInteger(x) && x > 0).join(",");
    if (!l) return "";
    const gone = " NOT IN (SELECT itemID FROM deletedItems)";
    return "SELECT 0 AS k, a.itemID AS id, a.parentItemID AS up, NULL AS type, NULL AS color, 0 AS said, NULL AS author, NULL AS user, NULL AS tags "
        + "FROM itemAttachments a WHERE a.parentItemID IN (" + l + ") AND a.itemID" + gone
        + " UNION ALL SELECT 1, t.itemID, t.parentItemID, NULL, NULL, 0, NULL, NULL, NULL FROM itemNotes t WHERE t.parentItemID IN (" + l + ") AND t.itemID" + gone
        + " UNION ALL SELECT 2, n.itemID, n.parentItemID, n.type, n.color, TRIM(IFNULL(n.comment, '')) <> '', n.authorName, g.createdByUserID, "
        + "(SELECT GROUP_CONCAT(x.name, CHAR(10)) FROM itemTags i JOIN tags x ON x.tagID = i.tagID WHERE i.itemID = n.itemID) "
        + "FROM itemAnnotations n JOIN itemAttachments a ON a.itemID = n.parentItemID LEFT JOIN groupItems g ON g.itemID = n.itemID "
        + "WHERE a.parentItemID IN (" + l + ") AND a.itemID" + gone + " AND n.itemID" + gone;
}

/** A filter's values over the researcher's works, each with how many WORKS have it, most first, then by value. */
export function wvPkValues(works: ReadonlyArray<readonly WvPkRow[]>, k: WvPkFilter): Array<{ value: string; count: number }> {
    const n = new Map<string, number>();
    for (const rows of works) {
        const seen = new Set<string>();
        for (const r of rows) for (const v of valuesOf(r, k)) seen.add(v);
        for (const v of seen) n.set(v, (n.get(v) || 0) + 1);
    }
    return Array.from(n, ([value, count]) => ({ value, count })).sort((a, b) => b.count - a.count || (a.value < b.value ? -1 : a.value > b.value ? 1 : 0));
}

/** Whether filter `k` has a place in the funnel. What is asked of an annotation: as soon as one work has a value (MJT
 *  2026-12-22 19:20), the author with at least two; file types: two to choose from; Has Attachment File and Item Note:
 *  some works with one and some without. One that is on always shows, or it could not be switched off. */
export function wvPkShown(values: ReadonlyArray<{ count: number }>, k: WvPkFilter, works: number, st: WvPkState): boolean {
    if (on(st, k)) return true;
    if (k === "khasfile" || k === "knote") return values.length > 0 && values[0].count < works;
    return values.length > (k === "kfile" || k === "aauthor" ? 1 : 0);
}
