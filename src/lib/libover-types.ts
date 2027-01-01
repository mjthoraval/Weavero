// The Library Overview tab: the shapes its parts give each other, and nothing else. A library or a collection counted by years, researchers,
// journals, collections or tags; a click on any of them keeps its papers, and the other blocks count again.
//   libover-names.ts, libover-index.ts, libover-count.ts  the counting, pure (WvLoCounting)
//   modules/libover-read.ts                               the libraries read for it (WvLoReader)
//   modules/libover.ts                                    the tab (WvLoPageHost)
//   modules/libover-view.ts                               what the tab shows (WvLoPage)
//
// A PAPER is all the copies of one publication (lib/people-works.ts), and it is told by its place in the index. What is chosen is kept by key,
// never by place: it holds when the libraries are read again, in another window, after a restart.

import type { WvCfSpan } from "./conn-filter";
import type { WvPlKept } from "./people-net-lib";
import type { WvScopeState } from "./scope-chip";
import type { WvSteps } from "./steps";
import type { WvLoRead } from "./libover-facts";
import type { WvTriHow } from "./tri-state";
import type { WvLoWord } from "./libover-words";

// ---- what is chosen --------------------------------------------------------------------------

/** What is counted: a library (`lib` 0: all of them), or its collection of key `coll`, with those inside it when `sub`. */
export interface WvLoScope { lib: number; coll?: string; sub?: boolean }

/** The clocks: the year published; added; modified. The lists: researchers, journals, collections, tags. The rest: with a PDF, the item type,
 *  annotated, what is missing. */
export type WvLoClock = "pub" | "add" | "mod";
export type WvLoList = "au" | "jo" | "co" | "tag";
export type WvLoSmall = "pdf" | "type" | "ann" | "todo";
export type WvLoGroup = WvLoClock | WvLoList | WvLoSmall;
export const WV_LO_CLOCKS: readonly WvLoClock[] = ["pub", "add", "mod"];
export const WV_LO_LISTS: readonly WvLoList[] = ["au", "jo", "co", "tag"];
export const WV_LO_SMALL: readonly WvLoSmall[] = ["pdf", "type", "ann", "todo"];

/** The keys that are no name. Of any list, "none": no author, no journal although it is an article, in no collection, without a tag. Of the
 *  researchers, "only" and "two": the only author, or both of two, where their places are not counted (WvLoState.pos). Of the journals, "pre": a preprint server; "other": not in a journal. A
 *  person's own key begins with "r:" (a record of Researchers) or "o:", a journal's with "j:", a tag's with "t:"; a collection's is
 *  "<library>/<key>". */
export type WvLoNone = "none" | "only" | "two" | "pre" | "other";
/** The key of "type" that is no item type of Zotero's: the journal articles that are reviews (lib/libover-review.ts). They are journal articles too. */
export const WV_LO_REVIEW = "review";
/** The keys of "pdf" and of "ann"; of "todo". Those of "type" are Zotero's item types, and WV_LO_REVIEW. */
export type WvLoPdf = "yes" | "no";
export type WvLoTodo = "pdf" | "doi" | "year" | "author" | "journal";
export const WV_LO_TODO: readonly WvLoTodo[] = ["pdf", "doi", "year", "author", "journal"];
/** The key of "todo" for all the papers that lack something, whatever it is: Incomplete. It is chosen, and has a number, after those of WV_LO_TODO; it is no row of
 *  their list. */
export const WV_LO_ANY = "any";

/** An author's place in a paper. One who is alone is its first author, not its last. */
export type WvLoPlaceOf = "first" | "last" | "mid";
/** The two tiles of the researchers. The third place has none: it is what both hidden leave. */
export const WV_LO_ENDS = ["first", "last"] as const;
/** Years, as lib/conn-filter.ts has them (WvCfState.years): both ends in it. The papers without a date are the span [0, 0]. */
export interface WvLoYears { inc: WvCfSpan[]; exc: WvCfSpan[]; at: WvCfSpan | null }
/** `q`: the words looked for in the papers. `pos`: which of a paper's authors count, by their place (WV_LO_ENDS), as the tiles of a filter: those shown alone, or all but the hidden. `aside`: without the papers modified on the one day that holds most of them (WvLoBase.big). */
export interface WvLoState { q: string; pos: WvScopeState; aside: boolean; years: Record<WvLoClock, WvLoYears>; of: Record<WvLoList | WvLoSmall, WvScopeState> }

export type WvLoOrder = "n" | "cited" | "name";
/** The two kinds of tags, the tiles of their list: those the user put on one paper at least ("own", Manual); those that are automatic on every paper.
 *  Each tag is one or the other, whatever is chosen. */
export const WV_LO_TAGS = ["own", "auto"] as const;
export type WvLoColumn = "mark" | "title" | "creator" | "year" | "pub" | "added" | "cited" | "lacks";
/** Where the papers are: under the overview, at its right; or the overview's lists at the left, the years over the papers. */
export type WvLoLayout = "above" | "right" | "left";
/** In the order of the page's menu. */
export const WV_LO_LAYOUTS: readonly WvLoLayout[] = ["right", "above", "left"];
/** The groups of the facts, in their order. */
export const WV_LO_CARDS = ["papers", "contents", "marks", "topics"] as const;
export type WvLoCard = typeof WV_LO_CARDS[number];
/** The facts, by the user's hand: open or one line where the papers are at that place; a group open or folded; how wide, px, 0 for their usual width. What the user has
 *  not chosen is not there. */
export interface WvLoFactsLook { open: Partial<Record<WvLoLayout, boolean>>; cards: Partial<Record<WvLoCard, boolean>>; wide: number }
/** The item pane, by the user's hand: folded or not where the papers are at that place; how wide beside them, how high under them, px, 0 for the usual. */
export interface WvLoPaneLook { shut: Partial<Record<WvLoLayout, boolean>>; wide: number; high: number }
/** How it is shown. `low`: what the lower half of the years counts; `third`: which of the two the third list is; `kind`: the item types, or what is to be completed; `tags`: which tags are listed, as the tiles say (WV_LO_TAGS); `small`: a small chart of years on
 *  each row; `dense`: Compact, the lists in narrow columns, without ranks, small charts and Cited Here; `size`: the part of the page the overview has,
 *  by layout, where the user moved the line. */
export interface WvLoLook { layout: WvLoLayout; low: "add" | "mod"; third: "co" | "tag"; kind: "type" | "todo"; tags: WvScopeState; order: Record<WvLoList, WvLoOrder>; small: boolean; dense: boolean; papers: { by: WvLoColumn; down: boolean }; size: Partial<Record<WvLoLayout, number>>; facts: WvLoFactsLook; pane: WvLoPaneLook }

/** What a tab is brought back with; and what else it takes along to another window. `sel`: the papers selected; `away`: the one in the item pane
 *  that is not among those shown; by their first item. */
export interface WvLoSaved { scope: WvLoScope; st: WvLoState; look: WvLoLook }
export interface WvLoCarried extends WvLoSaved { now: { open: WvLoList | ""; find: Partial<Record<WvLoList, string>>; sel: number[]; away?: number } }

// ---- the index of a library ------------------------------------------------------------------

/** Several values for each paper: those of paper p are v[at[p]] to v[at[p + 1] - 1]. */
export interface WvLoMany { at: Int32Array; v: Int32Array }
/** `rec`: their record in Researchers, "" for none; `forms`: how the name is written, with how many papers, the most frequent first. */
export interface WvLoPerson { key: string; name: string; family: string; rec: string; forms: Array<[string, number]> }
export interface WvLoJournal { key: string; name: string; forms: Array<[string, number]> }
/** `own`: on so many papers the user put it there, the others have it from Zotero alone; `color`: Zotero's colored tag. */
export interface WvLoTag { key: string; name: string; own: number; color: string; forms: Array<[string, number]> }
/** `up`: the place of the one it is in, -1 for none; `own`: the papers directly in it. */
/** `own`: the papers that have a copy in it; `items`: those copies. */
export interface WvLoColl { key: string; id: number; lib: number; name: string; up: number; own: Int32Array; items: readonly number[] }

/** What `WvLoIndex.flag` says of a paper: noPdf and noYear of any; noAuthor where Zotero's Creator column is empty (an edited book has its
 *  editors); noDoi and noJournal of an article alone, not of a preprint. revTitle, revJournal: why an article is taken for a review. annotated: one of
 *  its files has an annotation. */
export const WV_LO_FLAG = { noPdf: 1, noDoi: 2, noYear: 4, noAuthor: 8, noJournal: 16, revTitle: 32, revJournal: 64, annotated: 128 } as const;
/** The places in `WvLoIndex.journal` that are no journal. */
export const WV_LO_JO = { pre: -1, none: -2, other: -3 } as const;

/** Every paper of the libraries `libs`, once. Days are numbers, 20261229, in the user's own time. */
export interface WvLoIndex {
    /** The same for the same libraries read in the same state. */
    readonly sig: string;
    readonly libs: readonly number[];
    readonly n: number;
    /** The items of each paper, the one to show first. */
    readonly ids: readonly number[][];
    readonly title: readonly string[];
    /** Who and where, as Zotero's Creator and Publication columns say it. */
    readonly creator: readonly string[];
    readonly pub: readonly string[];
    /** 0: no date. */
    readonly year: Int32Array;
    /** The first of its copies' days added; the last of its copies' days modified. */
    readonly added: Int32Array;
    readonly modified: Int32Array;
    readonly flag: Uint8Array;
    readonly type: Int32Array;
    /** The first is WV_LO_REVIEW, which no paper has as its `type`. */
    readonly types: readonly string[];
    /** The same number for a book and its chapters. */
    readonly book: Int32Array;
    /** In the order of the authors: those of Researchers or of a name of their own; an institution is none. */
    readonly who: WvLoMany;
    /** At each place of `who.v`: 1, the first author of the paper; 2, its last of several; 0, between. An institution or a missing name has its
     *  place too, so that the paper may have no first or no last one here. */
    readonly end: Uint8Array;
    /** How many authors each paper has, those included. */
    readonly authors: Int32Array;
    readonly people: readonly WvLoPerson[];
    readonly journal: Int32Array;
    readonly journals: readonly WvLoJournal[];
    readonly tag: WvLoMany;
    /** At each place of `tag.v`: 1, the user put it on this paper; 0, it is automatic there. */
    readonly tagOwn: Uint8Array;
    /** The automatic tags were read. Not so where Zotero's Tag Selector hides them: nobody knows of a tag where it is automatic. */
    readonly autos: boolean;
    readonly tags: readonly WvLoTag[];
    readonly colls: readonly WvLoColl[];
    /** How many of the papers of `libs` cite each, a paper never itself, as their PDFs' reference lists say; null: Citing Papers is off or its
     *  index is not there. */
    readonly cited: Int32Array | null;
    /** The items of a paper that are the same twice: of one item type, in one library, at least two in each group. Of the papers that have some. */
    readonly twins: ReadonlyMap<number, readonly (readonly number[])[]>;
}

// ---- what is read ----------------------------------------------------------------------------

/** An item as the database has it. `date`: Zotero's, "2012-03-00 March 2012"; `added`, `modified`: UTC, "2026-12-29 00:59:00"; `doi`: its
 *  field's, else the one its Extra field gives ("DOI: ..."); `who`: the creator ids of its authors, in order: the item type's primary creators and
 *  those of type author, as Researchers counts them (people.ts _wvPeopleLibIndexBuild); `by`: of those Zotero's Creator column names: the
 *  primary ones, else the editors, else the directors, else the contributors; `doc`: a PDF or an EPUB is there; `ann`: an annotation is. */
export interface WvLoRawItem { id: number; lib: number; type: string; title: string; date: string; pub: string; publisher: string; issn: string; doi: string; added: string; modified: string; who: number[]; by: number[]; doc: boolean; ann: boolean }
/** `autos`: Zotero's automatic tags are among the tags, each with `auto`. `kept`: the records of Researchers, with the forms refused. `cites`: citing item and cited item, one after the
 *  other. `now`: this year. `and`, `etAl`: Zotero's words for two authors and for more, "%S and %S", "et al.". */
export interface WvLoRaw {
    sig: string; libs: number[]; user: number; now: number; and: string; etAl: string;
    items: WvLoRawItem[];
    creators: Map<number, { last: string; first: string }>;
    tags: Array<{ item: number; name: string; auto: boolean }>; autos: boolean; colors: Map<string, string>;
    colls: Array<{ id: number; key: string; lib: number; up: number; name: string }>; inColl: Array<{ coll: number; item: number }>;
    kept: readonly WvPlKept[];
    cites: Int32Array | null;
}

// ---- the counting ----------------------------------------------------------------------------

/** A slot of the axis both clocks stand on: one year; the few oldest in one ("old"); the papers without a date ("none", lo and hi 0). */
export interface WvLoSlot { lo: number; hi: number; kind: "year" | "old" | "none" }
/** The papers of a scope, before anything is chosen. `shelves`: the collections its list shows, as places in `WvLoIndex.colls` (the first
 *  level; of a collection, its parts), and which of them each paper is in, with what is inside them, as places in `shelves`. `slots`: the same whatever is chosen.
 *  `big`: the one day on which more than half of them were modified. `oneYear`: all were added in the same year. */
export interface WvLoBase { scope: WvLoScope; papers: Int32Array; shelves: number[]; shelf: WvLoMany; slots: WvLoSlot[]; big: { day: number; n: number } | null; oneYear: boolean }

/** The numbers of one group: of its value at place i, x[i + off], a collection's place being that in `shelves`; a clock's, by slot. `n`: the number shown: a book counts once
 *  with its chapters among a person's; `items`: with each chapter: as many papers as a click lists. The same for the other groups. `ann`: the annotated of `n`; `own`: of a tag, those of `n` the
 *  user put it on; empty for the other groups. */
export interface WvLoTally { off: number; n: Int32Array; noPdf: Int32Array; ann: Int32Array; own: Int32Array; items: Int32Array; cited: Int32Array }
/** What a state leaves. `papers`: those that fit all that is chosen. The numbers of a group are of the papers that fit all the OTHER groups: what a
 *  click on it alone would list, so the block clicked keeps its rows. `on`: the groups something is chosen in. */
export interface WvLoGot { papers: Int32Array; of: Record<WvLoGroup, WvLoTally>; on: WvLoGroup[] }

/** `n` of `all`: here, and in the whole library the page is on, both as WvLoTally.n. `at`: its place in the index's own list (people, journals,
 *  tags, colls), where its other spellings are; -1: a key nobody answers to, or a row of WvLoSmall. `state`: 1 chosen, -1 hidden. `own` of `n`, `allOwn` of `all`: a tag's,
 *  the papers the user put it on. */
export interface WvLoRow { key: string; at: number; name: string; n: number; all: number; noPdf: number; ann: number; cited: number; state: 1 | 0 | -1; rec: string; color: string; own: number; allOwn: number }
/** `rows`: as many as asked for, what is chosen among them; `total`: how many there are; `found`: how many the words looked for leave; `part`: "of N" says
 *  something; `left`: what the list leaves out, by the keys that are no name; `most`: the longest bar; `more`: how many of the total have no row (one chosen
 *  without a paper left has one and is not of the total). */
export interface WvLoRows { rows: WvLoRow[]; total: number; more: number; found: number; part: boolean; left: Array<{ key: WvLoNone; n: number }>; most: number }
/** A bar: `n` papers, `noPdf` of them without one, `ann` annotated, of `all` in the scope. */
export interface WvLoBar { slot: WvLoSlot; n: number; noPdf: number; ann: number; all: number }
/** One thing chosen, for a chip. */
export interface WvLoPick { group: WvLoGroup | "q" | "aside"; key: string; out: boolean; span?: WvCfSpan }

export interface WvLoCounting {
    /** The index of what was read, in steps (lib/steps.ts). */
    index(raw: WvLoRaw): WvSteps<WvLoIndex>;

    state(): WvLoState;
    look(): WvLoLook;
    /** What a file or another version of Weavero gives, made whole; null for no scope. */
    saved(x: unknown): WvLoSaved | null;

    /** A click on a value (lib/tri-state.ts): only these, another adds, Alt+click hides, a click brings hidden ones back. Reviews are a part of the
     *  journal articles: chosen, each takes the other's place. */
    click(st: WvLoState, group: WvLoList | WvLoSmall, key: string, alt: boolean): WvLoState;
    /** A click on one of the item types, or of what is missing: this one alone; with `add` beside the others. */
    turn(st: WvLoState, group: WvLoSmall, key: string, how: { alt: boolean; add: boolean }): WvLoState;
    /** The journal articles that are not reviews: Journal Article chosen and Reviews hidden, beside the other types; `othersOn`: they are, and
     *  `others` lets go of both. */
    others(st: WvLoState): WvLoState;
    othersOn(st: WvLoState): boolean;
    /** A click on a bar (lib/conn-filter.ts wvCfYear); `drag`: these years alone, whatever was chosen in this clock. */
    years(st: WvLoState, clock: WvLoClock, span: WvCfSpan, how: { alt: boolean; shift: boolean; drag: boolean }): WvLoState;
    picks(st: WvLoState): WvLoPick[];
    drop(st: WvLoState, p: WvLoPick): WvLoState;
    /** Nothing chosen; which authors count stays. */
    clear(st: WvLoState): WvLoState;
    /** A click on the tile First or Last (lib/scope-chip.ts wvTileNext): other authors count. Who is chosen stays; "the only author" and "two
     *  authors" are let go of where their places count. */
    position(st: WvLoState, end: typeof WV_LO_ENDS[number], how: WvTriHow): WvLoState;
    /** Do the authors at this place of a paper count? */
    counts(st: WvLoState, place: WvLoPlaceOf): boolean;
    /** Which count, in one word; "" for all. */
    posWord(st: WvLoState): "" | "first" | "last" | "both" | "not-first" | "not-last" | "neither";

    /** `st` for this index: of two names chosen that have become one person, one journal or one tag, the first is held, the one shown before the one
     *  hidden, so that a click on the row lets go of it. `st` itself where there is none such. */
    once(ix: WvLoIndex, st: WvLoState): WvLoState;
    /** `now`, the choice after a click on what once(ix, `was`) shows, with the names that it leaves out of `was`: in another library they may be two
     *  again. One goes for good with the one that is held for it. */
    regain(ix: WvLoIndex, was: WvLoState, now: WvLoState): WvLoState;
    base(ix: WvLoIndex, scope: WvLoScope): WvLoBase;
    count(ix: WvLoIndex, b: WvLoBase, st: WvLoState): WvLoGot;
    /** `show`: at most so many rows; `open`: the rest of the list was asked for: the tags on a single paper are in it. `tags`: which of the tags, all
     *  unless said; one chosen that is not among them is not in the rows, and holds. */
    rows(ix: WvLoIndex, b: WvLoBase, got: WvLoGot, st: WvLoState, list: WvLoList, o: { order: WvLoOrder; show: number; open: boolean; find: string; tags?: WvScopeState }): WvLoRows;
    /** Does "of N" say something in the numbers of `group`: is less than the library shown, by what is chosen elsewhere or by the scope? */
    part(b: WvLoBase, got: WvLoGot, group: WvLoGroup): boolean;
    /** Those of the item types, of with and without a PDF, of annotated or not, of what is missing. */
    small(ix: WvLoIndex, b: WvLoBase, got: WvLoGot, st: WvLoState, group: WvLoSmall): WvLoRow[];
    bars(ix: WvLoIndex, b: WvLoBase, got: WvLoGot, clock: WvLoClock): WvLoBar[];
    /** The years published of one row, by slot: its small chart. */
    rowYears(ix: WvLoIndex, b: WvLoBase, got: WvLoGot, st: WvLoState, list: WvLoList, key: string): Int32Array;
    /** What a person's number is made of, where chapters are among it: 3 books, 31 chapters. null: no chapters. */
    books(ix: WvLoIndex, b: WvLoBase, got: WvLoGot, st: WvLoState, key: string): { books: number; chapters: number } | null;
    sort(ix: WvLoIndex, papers: Int32Array, by: WvLoColumn, down: boolean, compare: (a: string, b: string) => number): Int32Array;
    /** The name of a key; "" for one that is not there (any more) and for those that are no name. */
    nameOf(ix: WvLoIndex, group: WvLoGroup, key: string): string;
}

// ---- the parts of the tab --------------------------------------------------------------------

/** The libraries read, one index for all the windows. */
export interface WvLoReader {
    /** The index of `libs`: the one there is when nothing changed since, else read again, in slices. null: stopped. */
    index(libs: readonly number[], win: Window, me: { stop: boolean }, tick?: (done: number, all: number) => void): Promise<WvLoIndex | null>;
    /** The one there is, a little old or not; null for none. */
    now(libs: readonly number[]): WvLoIndex | null;
    /** Was `ix` read under the researchers, the reference lists and the setting of the tags there are now? `watch` tells of the libraries alone. */
    fresh(ix: WvLoIndex): Promise<boolean>;
    /** `fn` is told, once it is quiet again, that the libraries moved; returns the end of it. */
    watch(fn: () => void): () => void;
    /** What the facts ask beside the index, of the papers of `b`; null: stopped. `watchFacts`: `fn` is told that it may be another, where the index
     *  is the same. */
    facts(ix: WvLoIndex, b: WvLoBase, me: { stop: boolean }, win: Window): Promise<WvLoRead | null>;
    watchFacts(fn: () => void): () => void;
    /** Nothing in memory, nothing observed any more. */
    drop(): void;
}

/** What the tab does for its page. `changed`: what it shows is to be recorded; `menu`: the menu of the libraries and collections, or the page's own. */
export interface WvLoPageHost { changed(): void; menu(anchor: Element, which: "scope" | "page"): void }
/** What the tab shows. */
export interface WvLoPage {
    readonly win: Window;
    readonly box: HTMLElement;
    readonly scope: WvLoScope;
    readonly look: WvLoLook;
    /** The tab is in front: counted, if it was not or if the libraries moved since. */
    show(): void;
    /** Another tab is in front. */
    leave(): void;
    stop(): void;
    draw(): void;
    rebase(scope: WvLoScope): void;
    relook(look: Partial<WvLoLook>): void;
    /** What was shown before, or after it again; `can`: there is one. */
    go(by: -1 | 1): void;
    can(by: -1 | 1): boolean;
    saved(): WvLoSaved;
    carried(): WvLoCarried;
    take(c: WvLoCarried): void;
}
export type WvLoPageMaker = (win: Window, box: HTMLElement, st: WvLoSaved, host: WvLoPageHost) => WvLoPage;

// ---- the parts of the page ----------------------------------------------------------------------

/** What a part of the page draws from, made anew for each drawing: never kept. `set`: a new state, counted and drawn; `relook`: another look, drawn;
 *  `words`: what was being collected in the months of many papers, once they are `read`. */
export interface WvLoCtx {
    win: Window; doc: Document;
    ix: WvLoIndex; base: WvLoBase; got: WvLoGot; st: WvLoState; look: WvLoLook;
    set: (st: WvLoState) => void;
    relook: (l: Partial<WvLoLook>) => void;
    words: readonly WvLoWord[];
    read: boolean;
}
