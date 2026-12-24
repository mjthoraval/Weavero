// The rows of the Grants tab of a researcher's page (grantstab141; MJT 2026-12-23 21:52: "Grants look interesting, but do not fit
// in the top left pane. Move them to a new tab in the bottom pane"). In three groups, the surest first, never mixed ("Only show
// the data that you are sure of", the same evening):
//   - sure: listed by them on ORCID, kept or added by the user, or led by them according to OpenAlex or the ANR;
//   - probable: something points to them, to be kept or rejected. A grant OpenAlex gives them without naming them as its lead is one:
//     its list holds every investigator's grants;
//   - papers: named in their papers, nothing more: often a co-author's. Closed at first, and counted nowhere else.
// Pure: no Zotero, no DOM (modules/people-gtable.ts draws them).

import { WvPpGrantSign, WvPpLine, wvPpFold } from "./people-record";
import { wvAnrInside } from "./people-anr";
import { WV_PP_GRANT_ROWS, WvPpGrantCard, WvPpGrantRow, WvPpPaperGrant } from "./people-grants";
import { WvSfSel, wvSfOn } from "./people-srcfilter";

export const WV_PP_GT_COLS = ["title", "by", "no", "years", "conn"] as const;
export type WvPpGtCol = typeof WV_PP_GT_COLS[number];
export const WV_PP_GT_GROUPS = ["sure", "probable", "papers"] as const;
export type WvPpGtGroup = typeof WV_PP_GT_GROUPS[number];

/** How they stand to a grant, the surest first; the column sorts in this order. */
export const WV_PP_GT_WHYS = ["lead", "part", "listed", "kept", "holder", "co", "said", "signs", "sign", "under", "in"] as const;
/** `sign`: the record's, or "placepaper", an institution that only their papers name: the page shows it nowhere, so no row says it is
 *  theirs (MJT 2026-12-23 21:50: "Only show the data that you are sure of"). */
export interface WvPpGtWhy { k: typeof WV_PP_GT_WHYS[number]; name?: string; sign?: WvPpGrantSign | "placepaper"; n?: number; of?: number }

/** One grant. `title`: "" when its source gives none, its number then stands in its own column alone. `lines`: the record's lines it is; `paper`: one their papers name, not a line of the record. `named`: how many of their
 *  papers name it. `acts`: what the user can still say of it. */
export interface WvPpGtRow { key: string; group: WvPpGtGroup; title: string; by: string; no: string; years: string; why: WvPpGtWhy; named: number; url: string; lines?: WvPpLine[]; paper?: WvPpPaperGrant; acts: readonly ("keep" | "reject")[] }

const BOTH = ["keep", "reject"] as const;

/** The names of their places (lib/people-places.ts wvPpPlaceNamesBy). */
export interface WvPpGtPlaces { shown: readonly string[]; all: readonly string[] }
/** The institution that is the sign is one the page shows. A line of an older look-up does not say which it was: only when every
 *  place that could be it is shown. */
const placeShown = (r: WvPpGrantRow, p: WvPpGtPlaces): boolean => {
    const orgs = r.lines.map((l) => (l.grant && l.grant.org) || "").filter(Boolean);
    return orgs.length ? orgs.some((o) => p.shown.some((x) => wvAnrInside(o, x))) : !!p.all.length && p.all.every((x) => p.shown.includes(x));
};

/** Why a grant of the record is theirs, or may be. */
function whyOf(kind: typeof WV_PP_GRANT_ROWS[number], r: WvPpGrantRow, places: () => WvPpGtPlaces): WvPpGtWhy {
    if (r.under) return { k: "under", name: r.under };
    if (r.sign) return { k: "sign", sign: r.sign === "place" && !placeShown(r, places()) ? "placepaper" : r.sign };
    const info = r.lines.filter((l) => l.grant && !l.grant.under && !l.grant.sign);
    // The iD OpenAlex searched by is the lead investigator's.
    if (info.some((l) => l.grant!.lead || (l.source === "openalex" && l.grant!.iD))) return { k: "lead" };
    // The ANR's rows with their iD: the scientific lead of a partner.
    if (info.some((l) => l.source === "anr")) return { k: "part" };
    return { k: kind === "orcid" ? "listed" : kind === "own" ? "kept" : "co" };
}

/** The card's grants as rows, in the groups' order, the newest first in each; the papers' ones as they came, the most named first.
 *  `places`: asked only when an institution is a row's sign. */
export function wvPpGtRows(card: WvPpGrantCard, places: () => WvPpGtPlaces): WvPpGtRow[] {
    const out: WvPpGtRow[] = [];
    let read: WvPpGtPlaces | null = null;
    const once = () => (read = read || places());
    for (const kind of WV_PP_GRANT_ROWS) {
        for (const r of card[kind]) {
            const why = whyOf(kind, r, once);
            const sure = kind === "own" || kind === "orcid" || why.k === "lead" || why.k === "part";
            out.push({ key: "r|" + wvPpFold(r.title) + "|" + wvPpFold(r.no), group: sure ? "sure" : "probable", title: r.no !== r.title ? r.title : "", by: r.by, no: r.no, years: r.years, why, named: r.papers, url: r.url, lines: r.lines,
                acts: r.lines.every((l) => l.status === "suggested") ? BOTH : [] });
        }
    }
    const paper = (p: WvPpPaperGrant, group: WvPpGtGroup): WvPpGtRow => ({ key: "p|" + p.id, group, title: p.name, by: p.by, no: p.no, years: p.years || "",
        why: p.theirs === "holder" ? { k: "holder" } : p.theirs === "said" ? { k: "said" } : p.hold ? { k: "signs", n: p.hold.n, of: p.hold.of } : { k: "in", n: p.n },
        named: p.n, url: p.url || "", paper: p, acts: group === "papers" ? ["keep"] : BOTH });
    for (const p of card.probable) out.push(paper(p, p.theirs === "holder" ? "sure" : "probable"));
    for (const p of card.papers) out.push(paper(p, "papers"));
    return WV_PP_GT_GROUPS.flatMap((g) => (g === "papers" ? out.filter((r) => r.group === g) : wvPpGtSort(out.filter((r) => r.group === g), { col: "years", dir: -1 }, () => 0)));
}

const firstYear = (r: WvPpGtRow): number => Number((/\d{4}/.exec(r.years) || [0])[0]);

/** `rows` of one group sorted by a column (1 up, -1 down), a row without a value last either way, the rest as they were. */
export function wvPpGtSort(rows: readonly WvPpGtRow[], sort: { col: WvPpGtCol; dir: number }, cmp: (a: string, b: string) => number): WvPpGtRow[] {
    const d = sort.dir === -1 ? -1 : 1, col = sort.col;
    const none = (r: WvPpGtRow) => (col === "years" ? !firstYear(r) : col === "conn" ? false : !r[col]);
    const rank = (r: WvPpGtRow) => WV_PP_GT_WHYS.indexOf(r.why.k);
    const by = (a: WvPpGtRow, b: WvPpGtRow): number => (col === "years" ? firstYear(a) - firstYear(b) : col === "conn" ? rank(a) - rank(b) || (b.why.n || 0) - (a.why.n || 0) : cmp(a[col], b[col]));
    return rows.slice().sort((a, b) => Number(none(a)) - Number(none(b)) || (none(a) ? 0 : d * by(a, b)));
}

/** What the tab remembers of one researcher: the words searched, the funders chosen, the groups the user opened or closed. */
export interface WvPpGtView { rec: string; q: string; by: WvSfSel; open: Partial<Record<WvPpGtGroup, boolean>>; sel?: string }
export const wvPpGtViewNew = (rec: string): WvPpGtView => ({ rec, q: "", by: { inc: [], exc: [] }, open: {} });
export const wvPpGtFiltered = (v: WvPpGtView): boolean => !!v.q.trim() || wvSfOn(v.by);

/** The rows with every word searched for, somewhere in what they say (`words`: the connection as drawn), of the funders chosen. */
export function wvPpGtFilter(rows: readonly WvPpGtRow[], v: WvPpGtView, words: (r: WvPpGtRow) => string): WvPpGtRow[] {
    const q = wvPpFold(v.q).split(/\s+/).filter(Boolean);
    return rows.filter((r) => {
        if (v.by.inc.length ? !v.by.inc.includes(r.by) : v.by.exc.includes(r.by)) return false;
        if (!q.length) return true;
        const text = wvPpFold([r.title, r.by, r.no, r.years, words(r)].join(" "));
        return q.every((w) => text.includes(w));
    });
}

/** The funders of `rows`, the most frequent first; "" (none known) last. */
export function wvPpGtFunders(rows: readonly WvPpGtRow[]): { by: string; n: number }[] {
    const m = new Map<string, number>();
    for (const r of rows) m.set(r.by, (m.get(r.by) || 0) + 1);
    return [...m].map(([by, n]) => ({ by, n })).sort((a, b) => Number(!a.by) - Number(!b.by) || b.n - a.n || a.by.localeCompare(b.by));
}

/** A line of the table: a group's title (`g`) with how many rows it has and whether they show, or a grant (`r`). */
export interface WvPpGtLine { g?: WvPpGtGroup; n?: number; open?: boolean; r?: WvPpGtRow }
export const wvPpGtKey = (l: WvPpGtLine): string => (l.r ? l.r.key : "g|" + l.g);

/** The lines drawn: each group that has rows, its rows under it while it is open. All are open while something is looked for. */
export function wvPpGtLines(rows: readonly WvPpGtRow[], v: WvPpGtView, sort: { col: WvPpGtCol; dir: number } | null, cmp: (a: string, b: string) => number): WvPpGtLine[] {
    const all = wvPpGtFiltered(v);
    return WV_PP_GT_GROUPS.flatMap((g): WvPpGtLine[] => {
        const own = rows.filter((r) => r.group === g);
        if (!own.length) return [];
        const set = v.open[g], open = all || (set === undefined ? g !== "papers" : set);
        return [{ g, n: own.length, open }, ...(open ? (sort ? wvPpGtSort(own, sort, cmp) : own).map((r) => ({ r })) : [])];
    });
}

/** The line of the group that holds line `i`; -1 for a group's own. */
export function wvPpGtParent(lines: readonly WvPpGtLine[], i: number): number {
    if (!lines[i] || lines[i].g) return -1;
    for (let k = i - 1; k >= 0; k--) if (lines[k].g) return k;
    return -1;
}
