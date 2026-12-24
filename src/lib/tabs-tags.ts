// The tag chips of the tabs funnel (issue #78 C, plan work/issue-78-impl-plan.md
// §3): which tags the open tabs carry, how a chip is ordered and coloured across
// libraries, and whether a row passes the chosen tags. Pure: the Zotero side
// hands in the tabs' tag names, the libraries' colours and the collation.

import { wvFoldForSearch } from "./fold";

/** From this many chips the block gets a field (Q11, decided 20:31: "field
 *  from 11 tags, box 150 px"). */
export const WV_TT_FIELD_FROM = 11;
/** A typed text shows this many matches, then "+N more" (the items filter's
 *  SUGGEST_LIMIT, filter.ts). */
export const WV_TT_SHOWN_TYPED = 10;

/** The chosen tags, by NAME (one chip spans every library that has the name). */
export interface WvTtFilter {
    include: Set<string>;
    exclude: Set<string>;
}

/** Whether any tag is chosen. */
export function wvTtActive(f: WvTtFilter | null | undefined): boolean {
    return !!(f && (f.include.size > 0 || f.exclude.size > 0));
}

/** Does a row pass the chosen tags? Every included tag AND none of the
 *  excluded (the items filter's rule, filter.ts). `names`: the row's item's tag
 *  names (its own and its parent's); `null` for a row without an item (a
 *  library's home row, the Researchers tab): hidden while a tag is INCLUDED,
 *  kept when tags are only excluded (Q17 option 2: it carries no tag);
 *  `undefined` for an item not loaded yet: kept (its library's load redraws
 *  the list, as the search does, F4). */
export function wvTtPasses(names: ReadonlySet<string> | null | undefined, f: WvTtFilter | null | undefined): boolean {
    if (!wvTtActive(f)) return true;
    if (names === undefined) return true;
    if (names === null) return f!.include.size === 0;
    for (const t of f!.include) if (!names.has(t)) return false;
    for (const t of f!.exclude) if (names.has(t)) return false;
    return true;
}

/** A library's colour for a tag name (Zotero.Tags.getColors). */
export interface WvTtColor {
    color: string;
    position: number;
}

/** One open tab, as the chips see it. */
export interface WvTtTab {
    libraryID: number;
    names: string[];
}

/** One chip: a tag name across libraries (Q18). */
export interface WvTtChip {
    name: string;
    /** The open tabs that carry it (a tab counted once). */
    count: number;
    /** One entry per distinct colour, in library order (My Library first, then by
     *  name); only the libraries where the name is coloured (Q18, §16). */
    colors: Array<{ color: string; libraryIDs: number[] }>;
    /** Its place in the coloured block: My Library's position when My Library
     *  colours it, else the position in the coloured library with the most open
     *  tabs carrying it; null when no library colours it. */
    position: number | null;
    emoji: boolean;
}

export interface WvTtCollectOpts {
    tabs: WvTtTab[];
    /** The colour a library gives a name, or null. */
    colorOf: (libraryID: number, name: string) => WvTtColor | null;
    /** Library order: My Library first, then libraries by name (plan choice). */
    libRank: (libraryID: number) => number;
    /** The user library's id. */
    userLibraryID: number;
    /** Zotero.Utilities.Internal.containsEmoji. */
    emoji: (name: string) => boolean;
    /** Picked tags get a chip even at 0 open tabs. */
    picked?: Iterable<string>;
}

/** The chips of the open tabs: one per tag name, its count, colours and place. */
export function wvTtCollect(o: WvTtCollectOpts): WvTtChip[] {
    const byName = new Map<string, Map<number, number>>();
    const count = new Map<string, number>();
    for (const tab of o.tabs) {
        const seen = new Set<string>();
        for (const name of tab.names) {
            if (!name || seen.has(name)) continue;
            seen.add(name);
            count.set(name, (count.get(name) || 0) + 1);
            let libs = byName.get(name);
            if (!libs) byName.set(name, libs = new Map());
            libs.set(tab.libraryID, (libs.get(tab.libraryID) || 0) + 1);
        }
    }
    for (const name of o.picked || []) {
        if (!byName.has(name)) byName.set(name, new Map());
    }
    const out: WvTtChip[] = [];
    for (const [name, libs] of byName) {
        const ids = [...libs.keys()].sort((a, b) => o.libRank(a) - o.libRank(b) || a - b);
        const colors: WvTtChip["colors"] = [];
        let position: number | null = null;
        let bestTabs = -1;
        for (const id of ids) {
            const c = o.colorOf(id, name);
            if (!c) continue;
            const same = colors.find((x) => x.color.toLowerCase() === c.color.toLowerCase());
            if (same) same.libraryIDs.push(id);
            else colors.push({ color: c.color, libraryIDs: [id] });
            if (id === o.userLibraryID) {
                position = c.position;
                bestTabs = Infinity;
            }
            else if ((libs.get(id) || 0) > bestTabs) {
                position = c.position;
                bestTabs = libs.get(id) || 0;
            }
        }
        out.push({ name, count: count.get(name) || 0, colors, position, emoji: o.emoji(name) });
    }
    return out;
}

/** Zotero's tag order (Zotero.Tags.compareTagsOrder, which takes ONE library):
 *  coloured first by position, then emoji, then the locale's collation. */
export function wvTtCompare(a: WvTtChip, b: WvTtChip, compareString: (x: string, y: string) => number): number {
    const ca = a.position !== null, cb = b.position !== null;
    if (ca && !cb) return -1;
    if (!ca && cb) return 1;
    if (ca && cb && a.position !== b.position) return (a.position as number) - (b.position as number);
    if (a.emoji && !b.emoji) return -1;
    if (!a.emoji && b.emoji) return 1;
    return compareString(a.name, b.name);
}

/** What the block shows for a typed text. */
export interface WvTtShownResult {
    chips: WvTtChip[];
    /** Matches past the first WV_TT_SHOWN_TYPED, for "+N more". */
    more: number;
    /** Whether the block has a field (from WV_TT_FIELD_FROM chips). */
    field: boolean;
}

/** The chips shown for `query` (plan §3, many tags). Nothing typed: every chip,
 *  in the order given. Typed: the picked tags first, always (never counted),
 *  then the others ranked in the items filter's tiers -- exact, prefix,
 *  contains, then the acronym (`initials`, filter.ts `_wvSignificantInitials`,
 *  from two letters; shorter initials first) -- the first WV_TT_SHOWN_TYPED of
 *  them. Accents and case fold as Zotero 11's quick search (lib/fold.ts), where
 *  filter.ts lower-cases only: a listed difference, filter.ts to take the fold
 *  later. */
export function wvTtShown(chips: WvTtChip[], query: string, picked: ReadonlySet<string>, initials: (name: string) => string): WvTtShownResult {
    const field = chips.length >= WV_TT_FIELD_FROM;
    const q = wvFoldForSearch(String(query || "").trim());
    if (!q) return { chips: chips.slice(), more: 0, field };
    const first: WvTtChip[] = [], exact: WvTtChip[] = [], pre: WvTtChip[] = [], sub: WvTtChip[] = [];
    const acr: Array<{ c: WvTtChip; n: number }> = [];
    for (const c of chips) {
        if (picked.has(c.name)) { first.push(c); continue; }
        const f = wvFoldForSearch(c.name);
        if (f === q) exact.push(c);
        else if (f.startsWith(q)) pre.push(c);
        else if (f.includes(q)) sub.push(c);
        else if (q.length >= 2) {
            const ini = initials(c.name);
            if (ini.startsWith(q)) acr.push({ c, n: ini.length });
        }
    }
    // A stable sort: equal initials keep the chips' order.
    acr.sort((a, b) => a.n - b.n);
    const ranked = [...exact, ...pre, ...sub, ...acr.map((x) => x.c)];
    return { chips: [...first, ...ranked.slice(0, WV_TT_SHOWN_TYPED)], more: Math.max(0, ranked.length - WV_TT_SHOWN_TYPED), field };
}
