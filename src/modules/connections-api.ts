// Module: what the Connections section (connections.ts) and the Connections window
// (connections-window.ts) read (connwin142 / connsec142; MJT 2026-12-25 16:33, "I would like to start
// implementing in Weavero the graph showing the past references and future citing works").
//
// `_wvConnData(item)`: one paper's four kinds -- its references, the papers citing it, its item links, its
// backlinks -- as THE FOUR SECTIONS HOLD THEM: References' rows (refs.ts _wvRefsDocRows), Citing Papers' model
// (cited-by.ts _wvCbModel), the links index (backlinks.ts). No reader of its own, no request of its own, no copy of a
// list: a row points at the section's (`raw`), and its words are made when they are read.
// It answers at once, from memory. What is not there yet says "reading", its reading is started as the
// section starts it, and `_wvConnOn`'s listeners hear of its end -- with the four sections off too.
//
// Mixed onto WeaveroPlugin.prototype from src/index.ts via defineProperties.

import { wvCaAsk, wvCaBusy, type WvCaHost } from "./cited-ads";
import { wvConnTheirs } from "../lib/conn-own";
import { wvRefsLibraryFailed } from "./refs-reading";
import { WvRefWhere, WvRefWords, wvRefWhereText, wvRefWorkWhere } from "../lib/ref-line";
import { wvLivePlugin } from "../lib/live";
import { wvTimeout, wvClearTimeout } from "../lib/timers";
import { wvNetOn } from "../lib/net-gate";
import { wvLoadLibraries } from "../lib/load-items";
import { wvRefYearOf } from "../lib/ref-form";
import { wvRefOfText, wvRefWho } from "./ref-line";
import { wvRefIndexGet } from "../lib/ref-match";
import type { WvRefIndex } from "../lib/ref-match";
import { wvRefShown } from "../lib/ref-shown";
import { wvRefWebTitle } from "../lib/ref-web";
import type { WvCbWork } from "../lib/ref-citedby";
import type { WvCoWork, WvCoHead } from "../lib/cited-online";
import type { WvRefsHit, WvRefsEntry, WvRefsChipCounts } from "./refs";
import type { WvLkRow, WvBacklinkSource } from "./backlinks";

export type WvConnKind = "references" | "citing" | "links" | "backlinks";
export const WV_CONN_KINDS: readonly WvConnKind[] = ["references", "citing", "links", "backlinks"];
/** As the sections' tiles: yours with a PDF, yours without one, in none of your libraries. */
export type WvConnDot = "green" | "blue" | "ring";
/** ready: there are rows. reading: not known yet. none: known, there are none. failed: could not be read. */
export type WvConnState = "ready" | "reading" | "none" | "failed";

/** The sections' own rows, by kind. */
export type WvConnRefRaw = { i: number; entry: WvRefsEntry; hit: WvRefsHit | null; shown: boolean };
export type WvConnCbRaw = WvCbWork | { co: WvCoWork; hit: WvRefsHit | null; year: number };
export type WvConnBlRaw = { target: Zotero.Item; src: WvBacklinkSource };
export type WvConnRaw = WvConnRefRaw | WvConnCbRaw | WvLkRow | WvConnBlRaw;

export interface WvConnRow {
    kind: WvConnKind;
    /** The same row keeps its key while its list is the same. */
    key: string;
    /** Null for an item link and a backlink: they are of your library always, and drawn by their own icon. */
    dot: WvConnDot | null;
    /** Its items, the best copy first; none for a work in none of your libraries. For a link the item at its other
     *  end (the paper or standalone note, not the annotation or child note in it). */
    ids: number[];
    /** Several works fit the reference: the match, or that this paper cites the item, is not sure. */
    unsure: boolean;
    /** The link's two ends are in the same paper. */
    internal: boolean;
    /** The sections' own row. */
    raw: WvConnRaw;
    // Made when read, once.
    readonly year: number;      // 0: not known
    readonly cite: string;      // "Tamsin and Yarrow 2007"
    readonly title: string;     // "" when a printed reference shows none
    readonly tip: string;       // the whole of it
    readonly pub: string;       // where it was published, as Citing Papers writes it; "" when not known
    readonly where: WvRefWhere; // the same with its volume, issue and pages, as every list says it
    readonly rest?: string;     // of a printed reference: what of its text the row still says (modules/ref-line.ts wvRefOfText)
    readonly about?: string;    // its title for the words of a group, where `title` is not sure enough to be shown
}

export interface WvConnList {
    kind: WvConnKind;
    state: WvConnState;
    /** What the section's title counts. For the citing papers OpenAlex's own count while its list is not whole (`part`). */
    count: number;
    /** More rows are to come, or may be: `rows` is not the whole list. */
    part: boolean;
    /** Of several papers' lists as one: `count` is known to be too few, or may be. */
    least?: boolean;
    /** Being read, or asked for, now. */
    busy: boolean;
    tiles: { green: number; blue: number; ring: number };
    /** References: no list of its own can be read, and Crossref's can be asked for in the section.
     *  Citing papers: OpenAlex was not asked, and can be. */
    offer: boolean;
    /** Citing papers: OpenAlex is off in Weavero's settings, so only your PDFs answer. */
    sourceOff: boolean;
    /** Item links that lead nowhere (listed greyed in their section, never counted, not in `rows`). */
    broken: number;
    readonly rows: WvConnRow[];
}
/** Null: that kind is switched off in Weavero's settings. */
export type WvConnData = Record<WvConnKind, WvConnList | null>;
/** Where it is shown: the section's body when there is one (a PDF's own pane reads its reader's list), else a main window. */
export interface WvConnAt { win?: Window | null; body?: Element | null }

/** The sections' methods read here. */
type ConnPlugin = {
    _wvDestroyed?: boolean; _wvPref(k: string): unknown; _wvRefsIx?: WvRefIndex | null;
    _wvRefsSectionOn(): boolean; _wvRefsSecReader(body: Element, item: Zotero.Item, doc: Document): ConnReader | null;
    _wvRefsLibCtx(item: Zotero.Item, win: Window): ConnReader | null;
    _wvRefsLibProbes?: Map<number, { busy?: boolean; at: number; att: number; online?: string }> | null;
    _wvRefsDocRows(r: ConnReader): ConnRefs | null; _wvRefsPrepare(r: ConnReader): Promise<boolean>; _wvRefsReadFailed(r: ConnReader): boolean;
    _wvRefsOnlineText(e: WvRefsEntry, hit: WvRefsHit | null): string;
    _wvCbOn(): boolean; _wvCbIx?: unknown; _wvCbRunning?: boolean; _wvCbStatsObj(): { total: number; done: number }; _wvCbLoad(): Promise<unknown>; _wvCbWorksOf(item: Zotero.Item): WvCbWork[] | null;
    _wvCbModel(item: Zotero.Item, works: WvCbWork[]): { rows: WvConnCbRaw[]; head: WvCoHead; counts: WvRefsChipCounts | null };
    _wvCbOnlineOf(item: Zotero.Item): { state: string; started: boolean; failed: boolean; limited: boolean; unknown: boolean } | undefined;
    _wvCbKeptLook(item: Zotero.Item): Promise<void> | null; _wvCbOnlineDoi(item: Zotero.Item): string;
    _wvCbOnlineAsk(item: Zotero.Item): boolean; _wvCbSecRefreshAll(): void;
    _wvCbRowHit(r: WvConnCbRaw, item: Zotero.Item): { pdf: boolean } | null; _wvCbUnsureRow(w: WvCbWork, cited: number): boolean;
    _wvCbCiteParts(it: Zotero.Item): { head: string; pub: string; ref: WvRefWords }; _wvCbCiteText(c: { head: string; ref: WvRefWords }): string;
    _getEnableLinks(): boolean; _getEnableBacklinks(): boolean;
    _wvBlReady(): boolean; _wvBlEnsure(): Promise<void>; _wvBlLoadFor(item: Zotero.Item, kind: "links" | "backlinks"): Promise<void> | null;
    _wvLkEntries(item: Zotero.Item): WvLkRow[]; _wvBlEntries(item: Zotero.Item): WvConnBlRaw[]; _wvBlCount(item: Zotero.Item): number;
    _wvBlOwnerOf(it: Zotero.Item): Zotero.Item;
};
type ConnReader = { wvLib?: boolean; wvOnline?: string; itemID?: number; libItemID?: number };
type ConnRefs = { rows: WvConnRefRaw[]; total: number; noText?: boolean };

/** The main window what is opened from `win` opens in: for the Connections window (connections-window.ts) the one it was
 *  opened from, else `win` itself. */
export function wvConnMainOf<T>(win: T): T { return (win && (win as { _wvConnFor?: T })._wvConnFor) || win; }

// ---- the event ----------------------------------------------------------------------

/** `itemID` null: any item may be concerned. */
export type WvConnHeard = (itemID: number | null, kind: WvConnKind) => void;
/** The listeners, each with the item it shows (a citing list of thousands is worked out only while it is shown). */
const heard: Map<WvConnHeard, (() => number | number[] | null) | null> = new Map();
const moved: Map<WvConnKind, number | null> = new Map();
let movedT: unknown = null;

/** `kind`'s data moved (item `itemID`'s, null for any): said by refs.ts, cited-by.ts and backlinks.ts where they draw
 *  their sections again. The listeners are called once for a burst, in a task of their own. */
export function wvConnMoved(kind: WvConnKind, itemID: number | null): void {
    if (!heard.size) return;
    moved.set(kind, moved.has(kind) && moved.get(kind) !== itemID ? null : itemID);
    if (movedT !== null) return;
    movedT = wvTimeout(() => {
        movedT = null;
        const now = Array.from(moved.entries());
        moved.clear();
        for (const [k, id] of now) {
            for (const fn of Array.from(heard.keys())) {
                try { if (heard.has(fn)) fn(id, k); } catch (e) { Zotero.logError(e as Error); }
            }
        }
    }, 0);
}
/** Does a listener show item `id`? (cited-by.ts _wvCbSecShows) */
export function wvConnShows(id: number): boolean {
    for (const of of heard.values()) {
        try { const now = of && of(); if (Array.isArray(now) ? now.includes(id) : now === id) return true; } catch (e) { Zotero.logError(e as Error); }
    }
    return false;
}

/** The one section's bodies (connections.ts): refs.ts marks their reference rows as its own section's. */
export const wvConnBodies: Map<HTMLElement, unknown> = new Map();

// ---- the rows -----------------------------------------------------------------------

const ISOLATES = /[\u2066-\u2069]/g;
/** The libraries asked for because one of their items was not loaded; how many times one has come (or was given up). */
const asked: Set<number> = new Set();
let come = 0, held = 0;
export const wvConnCome = (): number => come;
/** The one reader of items for the section's rows, the window and its papers, whose ids come from the index in the database:
 *  Zotero.Items.get THROWS for an item of a group library not loaded since Zotero started. Null then, and that library is loaded
 *  (lib/load-items.ts: a read, once); its end is heard as any change of a list, and what was read without it (wvConnHeld) is read anew.
 *  Guard: test/connections-unloaded.spec.js. */
export function wvConnItem(id: number | undefined): Zotero.Item | null {
    if (!id) return null;
    try { return (Zotero.Items.get(id) as Zotero.Item | false) || null; }
    catch (e) {
        held++;
        const at = Zotero.Items.getLibraryAndKeyFromID(id) as { libraryID: number } | false, lib = at ? at.libraryID : 0;
        if (lib && !asked.has(lib)) {
            asked.add(lib);
            // One that does not load is not asked for again at each draw (_wvConnOn).
            wvLoadLibraries([lib]).then(() => { come++; wvConnMoved("references", null); }).catch((er) => Zotero.logError(er as Error));
        }
        return null;
    }
}
/** What `make` reads; `at`: -1 when all its items could be read, else the wvConnCome() from which on it is to be read anew. */
export function wvConnHeld<T>(make: () => T): { got: T; at: number } {
    const was = held, got = make();
    return { got, at: held === was ? -1 : come };
}
/** Is what was read `at` that time still good? */
export const wvConnGood = (at: number): boolean => at < 0 || at === come;
const yearOf = (s: string): number => { const m = /(?<!\d)\d{4}(?!\d)/.exec(s); return m ? Number(m[0]) : 0; };

/** A paper's words (WvConnRow's). */
export type WvConnWords = { year: number; cite: string; title: string; tip: string; pub: string; where: WvRefWhere; rest?: string; about?: string };
/** Nothing known of where. */
export const WV_CONN_NOWHERE: WvRefWhere = { pub: "", journal: false, nums: "" };
const said = (who: string, year: number): string => [who, year ? String(year) : ""].filter((s) => !!s).join(" ");

function itemWords(P: ConnPlugin, it: Zotero.Item): WvConnWords {
    const title = String(it.getDisplayTitle() || "").trim();
    if (!it.isRegularItem()) return { year: 0, cite: "", title, tip: title, pub: "", where: WV_CONN_NOWHERE };
    const year = yearOf(String(it.getField("date", true, true) || ""));
    const parts = P._wvCbCiteParts(it);
    return { year, cite: said(String(it.getField("firstCreator") || "").replace(ISOLATES, ""), year), title, tip: P._wvCbCiteText(parts), pub: parts.pub, where: parts.ref };
}
/** The words of item `id`, for the papers of the map that are in none of the four lists (connections-papers.ts). */
export function wvConnIdWords(id: number, year = 0): WvConnWords {
    const P = wvLivePlugin() as unknown as ConnPlugin, it = wvConnItem(id);
    if (it) return itemWords(P, it);
    // Its library is not loaded: what the References index holds of it, which writes no name as it is.
    const rec = P._wvRefsIx ? wvRefIndexGet(P._wvRefsIx, id) : null, title = rec ? rec.title : "", y = (rec && Number(rec.year)) || year;
    return { year: y, cite: "", title, tip: [y ? String(y) : "", title].filter((s) => !!s).join(". "), pub: "", where: WV_CONN_NOWHERE };
}
/** Words made when they are read, once; made anew when a library that held some of them back has come. */
export class WvConnWordsOf {
    private w: WvConnWords | null = null;
    private at = -1;
    constructor(private make: () => WvConnWords) {}
    get now(): WvConnWords {
        if (!this.w || !wvConnGood(this.at)) {
            const { got, at } = wvConnHeld(() => {
                try { return this.make(); }
                catch (e) { Zotero.logError(e as Error); return { year: 0, cite: "", title: "", tip: "", pub: "", where: WV_CONN_NOWHERE }; }
            });
            this.w = got;
            this.at = at;
        }
        return this.w;
    }
    again(): void { this.w = null; }
}
/** A work of OpenAlex: its authors shortened by Zotero, as an item's. */
export function wvConnWorkWords(w: WvCoWork): WvConnWords {
    const who = wvRefWho(w.authors), year = Number(w.year) || 0, where = wvRefWorkWhere(w);
    return { year, cite: said(who, year), title: w.title, tip: [w.authors.join(", "), w.year, w.title, wvRefWhereText(where)].filter((s) => !!s).join(". "), pub: w.pub, where };
}
/** A reference as the paper prints it, in the words of every row. */
export function wvConnEntryWords(text: string): WvConnWords {
    const { cite, year, title, where, rest } = wvRefOfText(text);
    return { year, cite, title, tip: text, pub: "", where, rest, about: title || (wvRefShown(text).sure ? wvRefWebTitle(text) : "") };
}

class Row implements WvConnRow {
    private w: WvConnWordsOf;
    constructor(public kind: WvConnKind, public key: string, public dot: WvConnDot | null, public ids: number[], public raw: WvConnRaw,
        make: () => WvConnWords, public unsure = false, public internal = false, private when: (() => number) | null = null) { this.w = new WvConnWordsOf(make); }
    private y = -1;
    /** Of a printed reference `when` gives it, the same as its words': a list is put in order by it, and few of its rows are drawn. */
    get year(): number {
        if (!this.when) return this.w.now.year;
        if (this.y < 0) {
            try { this.y = this.when(); }
            catch (e) { Zotero.logError(e as Error); this.y = 0; }
        }
        return this.y;
    }
    get cite(): string { return this.w.now.cite; }
    get title(): string { return this.w.now.title; }
    get tip(): string { return this.w.now.tip; }
    get pub(): string { return this.w.now.pub; }
    get where(): WvRefWhere { return this.w.now.where; }
    get rest(): string | undefined { return this.w.now.rest; }
    get about(): string | undefined { return this.w.now.about; }
}

const dotOf = (hit: { pdf: boolean } | null): WvConnDot => (hit ? (hit.pdf ? "green" : "blue") : "ring");
/** The rows made of a section's data, while that data is the same object. */
const rowsOf: WeakMap<object, WvConnRow[]> = new WeakMap();
const NO_TILES = { green: 0, blue: 0, ring: 0 };

function list(kind: WvConnKind, state: WvConnState, more: Partial<WvConnList> = {}, from?: object, make?: () => WvConnRow[]): WvConnList {
    let rows: WvConnRow[] | null = make ? null : [];
    return {
        kind, state, count: 0, part: false, busy: false, tiles: NO_TILES, offer: false, sourceOff: false, broken: 0, ...more,
        get rows(): WvConnRow[] {
            if (!rows) {
                rows = (from && rowsOf.get(from)) || make!();
                if (from) rowsOf.set(from, rows);
            }
            return rows;
        },
    };
}

class _ConnectionsApiMixin {
    /** The four kinds of `item` as they are known now; a kind switched off is null. */
    _wvConnData(item: Zotero.Item, at: WvConnAt = {}): WvConnData {
        const one = (kind: WvConnKind, get: () => WvConnList | null): WvConnList | null => {
            try { return get(); } catch (e) { Zotero.logError(e as Error); return list(kind, "failed"); }
        };
        return {
            references: one("references", () => this._wvConnReferences(item, at)),
            citing: one("citing", () => this._wvConnCiting(item)),
            links: one("links", () => this._wvConnLinks(item)),
            backlinks: one("backlinks", () => this._wvConnBacklinks(item)),
        };
    }

    _wvConnReferences(item: Zotero.Item, at: WvConnAt): WvConnList | null {
        const P = this as unknown as ConnPlugin, kind = "references";
        if (!P._wvRefsSectionOn()) return null;
        const win = at.win || (Zotero.getMainWindow() as unknown as Window | null);
        const inPane = !!at.body && !!at.body.closest("item-details");
        const r = inPane ? P._wvRefsSecReader(at.body!, item, at.body!.ownerDocument) : win ? P._wvRefsLibCtx(item, win) : null;
        if (!r) {
            // The look for the item's PDF (_wvRefsLibProbe) is over and found none; or, beside a PDF, none is that item's.
            const look = P._wvRefsLibProbes ? P._wvRefsLibProbes.get(item.id) : undefined;
            // Looked for again (after a few seconds, at any drawing), the last answer stands: the end of a look that finds the same
            // is told to nobody, and "Reading…" stayed.
            return look && !look.at ? list(kind, "reading", { busy: true }) : list(kind, "none");
        }
        const data = P._wvRefsDocRows(r);
        if (!data) {
            // A PDF still opening reads its own list, after its first page.
            if (r.wvLib) P._wvRefsPrepare(r).catch((e) => Zotero.logError(e as Error));
            return wvRefsLibraryFailed(r.itemID) ? list(kind, "failed") : list(kind, "reading", { busy: true });
        }
        // Asked now: the rows are kept with `data`, their words are made when they are drawn, and a reader closed by then throws.
        const online = !!r.wvOnline, offer = online && !data.total;
        if (!data.total) return list(kind, !offer && (data.noText || P._wvRefsReadFailed(r)) ? "failed" : "none", { offer });
        const shown = data.rows.filter((x) => x.shown);
        const tiles = { green: 0, blue: 0, ring: 0 };
        for (const x of shown) tiles[dotOf(x.hit)]++;
        return list(kind, "ready", { count: data.total, tiles }, data, () => shown.map((x) => {
            // A chapter of a book you have is a paper of its own here, not the book.
            const hit = x.hit && !x.hit.book ? x.hit : null;
            const one = hit && !hit.amb ? hit.ids[0] : 0, text = () => (online ? P._wvRefsOnlineText(x.entry, x.hit) : x.entry.text);
            return new Row(kind, "r" + x.i, dotOf(hit), hit ? hit.ids : [], x, () => {
                const it = one ? wvConnItem(one) : null;
                return it ? { ...itemWords(P, it), tip: text() } : wvConnEntryWords(text());
            }, !!(hit && hit.amb), false, one ? null : () => wvRefYearOf(text()));
        }));
    }

    _wvConnCiting(item: Zotero.Item): WvConnList | null {
        const P = this as unknown as ConnPlugin, kind = "citing";
        if (!P._wvCbOn()) return null;
        const sourceOff = !wvNetOn("openalex");
        if (!item.isRegularItem()) return list(kind, "none", { sourceOff });
        const works = P._wvCbWorksOf(item);
        if (!works) {
            // As the section does (_wvCbSecItemChange): the index read, then all drawn again.
            if (!P._wvCbIx) P._wvCbLoad().then(() => { if (!P._wvDestroyed) P._wvCbSecRefreshAll(); }, (e) => Zotero.logError(e as Error));
            return list(kind, "reading", { busy: true, sourceOff });
        }
        const st = P._wvCbOnlineOf(item);
        // The answer kept on disk is looked for, as the section does; nothing is asked of OpenAlex here (_wvConnAsk).
        const looking = !st && P._wvCbKeptLook(item) !== null;
        const m = P._wvCbModel(item, works);
        const asking = looking || (!!st && st.state === "busy"), pass = P._wvCbStatsObj();
        // A pass that reads your PDFs may add papers too, as the section's last line says: busy, the list not called short.
        const busy = asking || (!!P._wvCbRunning && pass.total > 0 && pass.done < pass.total);
        const offer = !sourceOff && !!P._wvCbOnlineDoi(item) && (st ? !st.started && !st.unknown && st.state !== "busy" : !looking);
        const count = m.head.count, part = m.head.part || asking;
        const c = m.counts;
        const tiles = c ? { green: c.pdf, blue: c.nopdf, ring: c.web } : NO_TILES;
        if (!m.rows.length) {
            const ads = wvCaBusy(P._wvCbOnlineDoi(item)), state = asking || ads ? "reading" : st && (st.failed || st.limited) && !st.unknown ? "failed" : "none";
            return list(kind, state, { count, part, busy: busy || ads, offer, sourceOff });
        }
        return list(kind, "ready", { count, part, busy, offer, sourceOff, tiles }, m, () => m.rows.map((x) => {
            const hit = P._wvCbRowHit(x, item);
            if ("co" in x) {
                return new Row(kind, "o" + x.co.id, dotOf(hit), x.hit ? x.hit.ids : [], x, () => {
                    const it = x.hit ? wvConnItem(x.hit.ids[0]) : null;
                    return it ? itemWords(P, it) : wvConnWorkWords(x.co);
                });
            }
            return new Row(kind, "i" + x.ids[0], dotOf(hit), x.ids, x, () => wvConnIdWords(x.ids[0], x.year), P._wvCbUnsureRow(x, item.id));
        }));
    }

    /** A link's row: named by the paper (or standalone note) at its other end. */
    _wvConnLinkRow(kind: "links" | "backlinks", key: string, end: Zotero.Item | null, raw: WvLkRow | WvConnBlRaw, internal: boolean): WvConnRow {
        const P = this as unknown as ConnPlugin;
        const own = end ? P._wvBlOwnerOf(end) || end : null;
        return new Row(kind, key, null, own ? [own.id] : [], raw, () => (own ? itemWords(P, own) : { year: 0, cite: "", title: "", tip: "", pub: "", where: WV_CONN_NOWHERE }), false, internal);
    }

    /** The links index, or null while it is built: its end draws the sections again. */
    _wvConnLinksReady(kind: "links" | "backlinks", item: Zotero.Item): WvConnList | null {
        const P = this as unknown as ConnPlugin;
        if (!P._wvBlReady()) { P._wvBlEnsure().catch((e) => Zotero.logError(e as Error)); return list(kind, "reading", { busy: true }); }
        // A linked item in a group not loaded yet: its library loaded, as before the section lists it.
        return P._wvBlLoadFor(item, kind) !== null ? list(kind, "reading", { busy: true }) : null;
    }

    _wvConnLinks(item: Zotero.Item): WvConnList | null {
        const P = this as unknown as ConnPlugin, kind = "links";
        if (!P._getEnableLinks()) return null;
        const wait = this._wvConnLinksReady(kind, item);
        if (wait) return wait;
        const all = P._wvLkEntries(item), there = all.filter((r) => r.target || r.away), broken = all.length - there.length;
        if (!there.length) return list(kind, "none", { broken });
        return list(kind, "ready", { count: there.length, broken }, undefined, () => there.map((r, i) =>
            this._wvConnLinkRow(kind, "l" + r.entry.srcID + ":" + r.entry.at + ":" + i, r.target as Zotero.Item | null, r, !!r.entry.internal)));
    }

    _wvConnBacklinks(item: Zotero.Item): WvConnList | null {
        const P = this as unknown as ConnPlugin, kind = "backlinks";
        if (!P._getEnableBacklinks()) return null;
        const wait = this._wvConnLinksReady(kind, item);
        if (wait) return wait;
        const count = P._wvBlCount(item);
        if (!count) return list(kind, "none");
        return list(kind, "ready", { count }, undefined, () => P._wvBlEntries(item).map((r, i) =>
            this._wvConnLinkRow(kind, "b" + r.src.srcID + ":" + r.src.at + ":" + i, wvConnItem(r.src.srcID), r, !!r.src.internal)));
    }

    /** The citing papers of `item` came into view: OpenAlex is asked as the Citing Papers section asks it when IT comes into
     *  view -- the same request, once, under the same setting, never while an answer is kept. Then NASA ADS, as there too: `alone`, the one
     *  paper that is shown. True: one of them is asked now. */
    _wvConnAsk(item: Zotero.Item, alone = true): boolean {
        const P = this as unknown as ConnPlugin;
        try { return P._wvCbOn() && item.isRegularItem() && (P._wvCbOnlineAsk(item) || (alone && wvCaAsk(this as unknown as WvCaHost, item))); } catch (e) { Zotero.logError(e as Error); return false; }
    }

    /** Hear of a kind whose data moved. `shows`: the item the caller shows now -- a citing list of thousands is worked out
     *  only for an item something shows. The answer takes the listener off. */
    _wvConnOn(fn: WvConnHeard, shows: (() => number | number[] | null) | null = null): () => void {
        heard.set(fn, shows);
        // A window opened again asks again for a library that did not load.
        return () => { heard.delete(fn); asked.clear(); };
    }

    _wvConnApiDestroy(): void {
        heard.clear();
        moved.clear();
        asked.clear();
        if (movedT !== null) { wvClearTimeout(movedT); movedT = null; }
    }
}

/** The user's own annotation: any in their library, theirs by its author in a group. */
export function wvConnMine(ann: Zotero.Item): boolean {
    const lib = Zotero.Libraries.get(ann.libraryID) as { libraryType?: string } | false;
    if (!lib || lib.libraryType !== "group") return true;
    const by = (ann as unknown as { createdByUserID?: number }).createdByUserID;
    return !!by && by === (Zotero.Users as unknown as { getCurrentUserID(): number }).getCurrentUserID();
}

/** The notes and annotations `ids` that are not known to be someone else's or to have come inside the PDF file. */
export function wvConnOwnOf(ids: number[]): number {
    const me = (Zotero.Users as unknown as { getCurrentUserID(): number | null }).getCurrentUserID() || 0;
    return ids.filter((id) => {
        const it = wvConnItem(id) as (Zotero.Item & { createdByUserID?: number; annotationIsExternal?: boolean; annotationAuthorName?: string }) | null;
        if (!it) return false;
        const lib = Zotero.Libraries.get(it.libraryID) as { libraryType?: string } | false, ann = it.isAnnotation();
        return !wvConnTheirs({ group: !!lib && lib.libraryType === "group", by: it.createdByUserID || 0, me, embedded: ann && !!it.annotationIsExternal, author: (ann && it.annotationAuthorName) || "" });
    }).length;
}

/** A paper as a sentence names it: "Lindqvist 2019", else its title. */
export function wvConnShortName(it: Zotero.Item): string {
    if (!it.isRegularItem()) return it.getDisplayTitle();
    const who = String(it.getField("firstCreator") || ""), y = String(it.getField("date", true, true) || "").match(/\d{4}/);
    return who ? (y ? who + " " + y[0] : who) : it.getDisplayTitle();
}

const _connApiDescriptors = Object.getOwnPropertyDescriptors(_ConnectionsApiMixin.prototype);
delete (_connApiDescriptors as { constructor?: unknown }).constructor;
export const connectionsApiMethods = _connApiDescriptors;
