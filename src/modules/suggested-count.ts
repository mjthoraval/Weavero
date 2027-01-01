// Module: what a set of the user's papers leads to, counted -- without a view, so that the Suggested tab (suggested-view.ts) and the
// Connections section of one paper (MJT 2026-12-26 12:26, one engine for both) show the same list. lib/suggest.ts has the rules.
//
// OpenAlex is asked for nothing here: its answers are read from the disk. A base of ONE paper stands for the paper and the user's papers
// linked to it by a citation (lib/paper-set.ts), or for the paper alone (`alone`).
// Counts are kept, for every window; so is what the user is not interested in, a file of its own.

import type { WvRsState } from "../lib/row-select";
import { wvLivePlugin } from "../lib/live";
import { wvStr } from "../lib/l10n";
import { wvBoxB } from "../lib/conn-box";
import { wvStorePath, wvStoreRead, wvStoreWrite } from "../lib/store";
import { wvUnsavedAfter, wvUnsavedNotice } from "../lib/unsaved";
import { wvRefWebCardText } from "../lib/ref-web";
import { wvCoRefText } from "../lib/cited-online";
import type { WvCoWhy, WvCoWork } from "../lib/cited-online";
import { wvCkFile, wvCkUntil } from "../lib/cited-keep";
import type { WvCbEntryKey, WvCbIndex, WvCbSteps } from "../lib/ref-citedby";
import type { WvRefIndex } from "../lib/ref-match";
import { wvPsItemsSteps } from "../lib/paper-set";
import { wvSlRefsSteps, wvSlSetSteps, wvSlStateFits } from "../lib/set-lists";
import type { WvSlCited, WvSlLib, WvSlRefs, WvSlSet } from "../lib/set-lists";
import { wvSgHideDoc, wvSgHideRead, wvSgIsOut, wvSgKeptDoc, wvSgKeptRead, wvSgLeftSteps, wvSgOut, wvSgRowsSteps } from "../lib/suggest";
import type { WvSgHidden, WvSgHiddenBy, WvSgKept, WvSgLess, WvSgOnline, WvSgOut, WvSgRow } from "../lib/suggest";
import type { WvSlMade } from "./set-lists-made";
import { wvCbKeptDir } from "./cited-by";
import type { WvCbRowAs } from "./cited-by";
import type { WvRefsEntry, WvRefsHit } from "./refs";
import { wvSgBaseItems, wvSgIdsSig, wvSgIsOne } from "./suggested-base";
import type { WvSgBase } from "./suggested-base";

/** The bases shown before, offered first in "Based On"; their counts are kept, with the one shown. */
export const WV_SG_LAST = 3;
/** Counts kept, of sets and of single papers: going back to one shows it at once. */
const KEPT = WV_SG_LAST + 1;
/** In a set with more reference lists than the first, the suggestions of the second many are shown while the others are read. */
const MANY = 800, EARLY = 400;
/** The notice of a paper set aside that is not on disk: its name and its title (lib/unsaved.ts). */
const UNSAVED = "suggested", UNSAVED_TITLE = "weavero-backups-store-suggested";
const HIDDEN_FILE = "suggested.json", KEPT_DIR = "suggested", KEPT_FILE = "similar.jsonlz4";

export type WvSgWay = "cited" | "citing" | "near";
export const WV_SG_WAYS: readonly WvSgWay[] = ["cited", "citing", "near"];

const say = (id: string, args: Record<string, unknown> | null = null): string => wvStr("weavero-suggested-" + id, args, null);
const log = (e: unknown): void => Zotero.logError(e as Error);

export interface WvSgCtx { wvLib: boolean; itemID: number; _window: Window; tabID: null; type: string }
type Docs = Map<number, { x: string[]; k: WvCbEntryKey[] }>;
export type WvSgDraw = { doc: Document; ctx: WvSgCtx; split: boolean; words: string[] };
type Me = { stop: boolean };
/** The methods of other modules used here. */
export interface WvSgHost {
    _wvDestroyed?: boolean;
    _wvCbIx?: WvCbIndex | null;
    _wvRefsIx?: WvRefIndex | null;
    _wvWireTag(): string;
    _wvCbOn(): boolean; _wvCbOaAuto(): boolean;
    _wvCbLoad(): Promise<unknown>;
    _wvRefsIndexEnsure(): Promise<WvRefIndex | null>;
    _wvRefsItemLoad(id: number): Promise<Zotero.Item | null>;
    _wvRefsShowInLibrary(it: Zotero.Item, win: Window): Promise<boolean>;
    _wvRefsMatchText(ix: WvRefIndex, text: string, self: { ids?: number[] }, lib: number | null): WvRefsHit | null;
    _wvRefsOrder(ix: WvRefIndex, ids: number[], lib: number | null): number[];
    _wvRefsCanSplit(ctx: WvSgCtx): boolean;
    _wvRefsRowSelect(row: Element | null): void;
    _wvRowMenu(ctx: WvSgCtx, ids: number[], el: Element, o: { at: number[] }): void;
    _wvRowWebMenu(ctx: WvSgCtx, entry: WvRefsEntry, el: Element, o: { at: number[] }): void;
    _wvCbEntKeys(att: number, s: string): Promise<{ x: string[]; k: WvCbEntryKey[] } | null>;
    _wvCbKeptOf(item: Zotero.Item): Promise<{ works: WvCoWork[]; date: string; part: boolean; unknown: boolean; at: number; count: number } | null>;
    _wvCbOnlineLoad(item: Zotero.Item): Promise<boolean>;
    _wvCbOnlineState(id: number): { limited?: boolean; failed?: boolean; why?: WvCoWhy; unknown?: boolean } | undefined;
    _wvCbOnlineRow(list: Element, w: WvCoWork, draw: WvSgDraw, hit: WvRefsHit | null, opt: WvCbRowAs): HTMLElement;
    _wvCbOaGet(url: string): Promise<unknown>;
    _wvSlLib(rix: WvRefIndex, set: { items: number[]; coll: null }): WvSlLib;
    _wvSlSteps<T>(g: WvCbSteps<T>, me: { stop: boolean }, win: Window | null): Promise<T | null>;
    _wvSlIdle(win: Window | null): Promise<void>;
    _wvSlState(c: WvSlMade, ix: WvCbIndex, me: { stop: boolean }, win: Window | null, whole?: boolean): Promise<string | null>;
    _wvSlHolds(c: WvSlMade, ix: WvCbIndex, me: { stop: boolean }, win: Window | null): Promise<boolean | null>;
    _wvSlEntries(c: { set: WvSlSet }, ix: WvCbIndex, me: { stop: boolean }, texts: boolean, tick: (done: number, all: number, now: Docs) => void): Promise<Map<number, { x: string[]; k: WvCbEntryKey[] }> | null>;
    _wvLfListKeys(body: Element, list: Element): void;
    _wvRmListInit(list: Element, scope: string): void;
    _wvRmRows(list: Element): Element[];
    _wvRmApply(list: Element, rows: Element[], st: WvRsState, focus: boolean): void;
    _launchURL(url: string): void;
    _wvRefsViewItem(row: Element, ids: number[], e: MouseEvent): Promise<boolean>;
    _wvRefsWebOpen(ctx: WvSgCtx, entry: WvRefsEntry, btn: Element | null): Promise<unknown>;
}
export const wvSgLive = (): WvSgHost | null => wvLivePlugin() as WvSgHost | null;

/** What was counted for a set. `key`: which set, with what in it; `sig`: this count of it; what it was made from is in WvSlMade. `dois`: each paper's, "" for none; `cites`: OpenAlex's kept answers, by paper, `until` when (ms); `mine`: is a work of
 *  OpenAlex's in one of the libraries; `day`: of the oldest answer used; `away`: the library whose set-aside papers are
 *  left out (wvSgLibName), `outs`: the rows that are; `own`: of one paper with those linked to it, what it cites or is
 *  cited by, left out. `came`, `merged`: what OpenAlex gave, numbered as it comes in, and the last of it that `rows` have. */
export interface WvSgCalc extends WvSlMade {
    key: string; sig: string; away: string; refs: WvSlRefs; names: Map<string, WvSlCited>; dois: string[];
    cites: Map<number, { works: WvCoWork[]; day: string; part: boolean; until: number }>; mine: Map<string, boolean>; near: number; left: { papers: number[]; requests: number }; day: string; own: WvSgLess | null;
    texts: Map<string, string>; who: Map<number, { cite: string; whole: string }>; rows: WvSgRow[] | null;
    outs: { rows: WvSgRow[]; no: WvSgOut; out: Set<WvSgRow> } | null; came: number; merged: number;
}
const kept: WvSgCalc[] = [], keptOne: WvSgCalc[] = [];
let counts = 0;

// ---- what is kept on disk, for every window ---------------------------------------------------

let hidden: WvSgHiddenBy = {}, hiddenAt = 0, hiddenLoad: Promise<void> | null = null, hiddenLost = false;
let similar: WvSgKept | null = null, similarLoad: Promise<WvSgKept> | null = null;
const hiddenPath = (): string => wvStorePath(HIDDEN_FILE);
const similarPath = (): string => PathUtils.join(wvStorePath(KEPT_DIR), KEPT_FILE);

/** Told when what is set aside changed; `year`: only papers of that year can have. */
export const wvSgAwayWatch: Set<(year?: number) => void> = new Set();
export function wvSgAwayRead(): Promise<void> {
    if (hiddenLoad === null) hiddenLoad = wvStoreRead(hiddenPath(), { guard: true }).then((r) => {
        // There but not readable now: never written over.
        hiddenLost = r.status === "io-error";
        if (r.status === "ok") hidden = wvSgHideRead(r.doc);
        hiddenAt++;
    });
    return hiddenLoad;
}
/** What is set aside in a library (wvSgLibName), the last one first; and a number that moves with every change. */
export const wvSgAway = (lib: string): readonly WvSgHidden[] => hidden[lib] || [];
export const wvSgAwayAt = (): number => hiddenAt;
/** The user's own change: one that does not reach the file is said. */
export function wvSgAwayWrite(change: (all: WvSgHiddenBy) => WvSgHiddenBy, year?: number): void {
    hidden = change(hidden);
    hiddenAt++;
    if (hiddenLost) wvUnsavedNotice(wvSgLive(), UNSAVED, "weavero-unsaved-read", UNSAVED_TITLE);
    else void wvUnsavedAfter(wvSgLive(), UNSAVED, UNSAVED_TITLE, false, wvStoreWrite(hiddenPath(), wvSgHideDoc(hidden), { report: true })).catch(log);
    for (const f of Array.from(wvSgAwayWatch)) f(year);
}
/** A library's name in that file: its number differs from one computer to another. */
export function wvSgLibName(lib: number): string {
    const g = Zotero.Libraries.get(lib) as { libraryType?: string } | false;
    return g && g.libraryType === "group" ? "g" + Zotero.Groups.getGroupIDFromLibraryID(lib) : "u";
}
const noKeys: Map<string, { of: WvSgHidden[] | null; out: WvSgOut }> = new Map();
/** What is set aside in library `lib`, to look rows up in; the same object until it changes. */
export function wvSgNo(lib: string): WvSgOut {
    const of = hidden[lib] || null;
    let k = noKeys.get(lib);
    if (!k || k.of !== of) noKeys.set(lib, k = { of, out: wvSgOut(of || []) });
    return k.out;
}

/** The similar papers OpenAlex gave; null: not read yet. */
export const wvSgSimilarNow = (): WvSgKept | null => similar;
export function wvSgSimilar(): Promise<WvSgKept> {
    if (similarLoad === null) similarLoad = wvStoreRead(similarPath(), { retries: 0, decompress: true }).then((r) => (similar = wvSgKeptRead(r.status === "ok" ? r.doc : null, Date.now())));
    return similarLoad;
}
export function wvSgSimilarKeep(s: WvSgKept): void { void wvStoreWrite(similarPath(), wvSgKeptDoc(s, Date.now()), { pretty: null, compress: true }).catch(log); }

/** Nothing in memory any more (the plugin stops, the suite). */
export function wvSgForget(): void {
    kept.length = keptOne.length = 0;
    hidden = {};
    noKeys.clear();
    similar = null;
    hiddenLoad = similarLoad = null;
}

// ---- the counting -----------------------------------------------------------------------

/** The item of paper `i` that has its DOI. */
export function wvSgDoiItem(c: WvSgCalc, i: number): number { return c.set.papers[i].ids.find((id) => !!c.lib.itemOf(id)?.dois.length) || c.set.papers[i].ids[0]; }

/** While it is counted: the lists read; the first suggestions of a large set; all of them, before OpenAlex's kept answers are read. */
export interface WvSgSeen { read?: (done: number, all: number) => void; first?: (c: WvSgCalc) => Promise<void> | void; own?: (c: WvSgCalc) => Promise<void> | void }

/** The count of `base`, a kept one when nothing changed since (`was`: the one shown). `calc` null: stopped, or `wrong` says why not. */
export async function wvSgCalc(base: WvSgBase, win: Window, me: Me, was: WvSgCalc | null, seen: WvSgSeen): Promise<{ wrong: "" | "off" | "noindex"; calc: WvSgCalc | null }> {
    const P = wvSgLive(), none = { wrong: "" as const, calc: null };
    if (!P) return none;
    if (!P._wvCbOn()) return { wrong: "off", calc: null };
    const over = (): boolean => me.stop || P._wvDestroyed === true;
    await wvSgAwayRead();
    await P._wvCbLoad();
    const rix = await P._wvRefsIndexEnsure(), ix = P._wvCbIx;
    if (over()) return none;
    if (!rix || !ix) return { wrong: "noindex", calc: null };
    const one = wvSgIsOne(base), there = one ? keptOne : kept;
    let items = await wvSgBaseItems(base, rix.items as unknown as ReadonlyMap<number, { lib: number }>);
    // Named by its title, in a library not loaded yet too.
    if (one && items.length) await P._wvRefsItemLoad(items[0]);
    if (over()) return none;
    const lib = P._wvSlLib(rix, { items: items.length ? items : [0], coll: null }), t0 = Date.now();
    lib.prefLib = base.lib;
    if (one && !base.alone && items.length) {
        const l = await P._wvSlSteps(wvPsItemsSteps(ix, items[0], lib.copiesOf), me, win);
        if (!l) return none;
        items = l;
    }
    const key = JSON.stringify(base) + "|" + wvSgIdsSig(items), items_ = String(rix.seq);
    let c = (was && was.key === key && was.rix === rix ? was : there.find((x) => x.key === key && x.rix === rix)) || null;
    if (c) {
        // The indexes move for other papers all day (a sync, a Cited by pass): no list is read again for that.
        const at = c.at, holds = await P._wvSlHolds(c, ix, me, win);
        if (holds === null || over()) return none;
        // An item came or changed: is a work of OpenAlex's one of yours now?
        if (holds) { if (at.split("|")[1] !== items_ && c.mine.size) { c.mine = new Map(); c.came++; } }
        else { if (there.includes(c)) there.splice(there.indexOf(c), 1); c = null; }
    }
    if (!c) {
        const set = await P._wvSlSteps(wvSlSetSteps(ix, items, lib), me, win);
        if (!set) return none;
        const made = { at: ix.seq + "|" + rix.seq, state: "", citing: false, set, lib, rix, citers: null }, from = await P._wvSlState({ ...made, refs: null }, ix, me, win, false);
        if (from === null) return none;
        const dois = set.papers.map((p) => { for (const id of p.ids) { const d = lib.itemOf(id)?.dois[0]; if (d) return d; } return ""; });
        const of = async (docs: Docs, part: boolean): Promise<WvSgCalc | null> => {
            const names: Map<string, WvSlCited> = new Map(), refs = await P._wvSlSteps(wvSlRefsSteps(ix, set, (att) => docs.get(att)?.k || null, lib, 1, names), me, win);
            return refs && !over() ? { ...made, at: part ? "" : made.at, key, sig: key + "|" + ++counts + (part ? "|part" : ""), away: wvSgLibName(base.lib), refs, names, dois, cites: new Map(), mine: new Map(), near: 0, left: { papers: [], requests: 0 }, day: "", own: one && !base.alone && set.papers.length > 1 ? { of: Math.max(0, set.papers.findIndex((p) => p.ids.includes(items[0]))), n: 0 } : null, texts: new Map(), who: new Map(), rows: null, outs: null, came: 0, merged: 0 } : null;
        };
        let early: Promise<void> | null = null;
        const docs = await P._wvSlEntries({ set }, ix, me, false, (n, all, now) => {
            if (seen.read) seen.read(n, all);
            if (!seen.first || all <= MANY || n < EARLY || early !== null) return;
            // The first ones: a list to look at while the others are read.
            const first = seen.first;
            early = of(new Map(now), true).then(async (x) => { if (x && await wvSgMerge(x, me, win) && !over()) await first(x); }).catch(log);
        });
        // Read faster than counted: the first ones are shown all the same, before the long count of all.
        await early;
        if (!docs || !(c = await of(docs, false))) return none;
        // Noted when none of it moved during the count; else it is counted again when next looked at.
        const then = ix.seq + "|" + rix.seq, now = items_ === String(rix.seq) ? await P._wvSlState(c, ix, me, win) : "";
        if (now === null || over()) return none;
        if (now && now.startsWith(from) && wvSlStateFits(now, set)) { c.state = now; c.at = then; }
        there.push(c);
        if (there.length > KEPT) there.shift();
        // What the papers cite, first: it asks for nothing else.
        if (!(await wvSgMerge(c, me, win))) return none;
        Zotero.debug("[Weavero] suggested: " + set.papers.length + " papers, " + c.rows!.length + " suggestions in " + (Date.now() - t0) + " ms");
        if (seen.own) await seen.own(c);
    }
    // OpenAlex may have answered for one of the papers since; or a count that was stopped had its answers and did not merge them.
    await wvSgAnswers(c, me, win);
    if (over() || ((c.came !== c.merged || !c.rows) && !(await wvSgMerge(c, me, win)))) return none;
    return over() ? none : { wrong: "", calc: c };
}

/** What cites paper `i`, into `c`: in its rows once they are merged (wvSgMerge). */
export function wvSgAnswerIn(c: WvSgCalc, i: number, a: { works: WvCoWork[]; date: string; part: boolean; unknown: boolean; at: number; count: number }): void {
    c.cites.set(i, { works: a.works, day: a.date, part: a.part, until: wvCkUntil(a) });
    c.came++;
}
/** OpenAlex's answers kept on disk, those `c` has not: what cites the papers, what is similar to them. */
export async function wvSgAnswers(c: WvSgCalc, me: Me, win: Window): Promise<void> {
    const P = wvSgLive();
    if (!P) return;
    let there: Set<string> = new Set();
    try { if (await IOUtils.exists(wvCbKeptDir())) there = new Set((await IOUtils.getChildren(wvCbKeptDir())).map((p) => PathUtils.filename(p))); } catch (e) { log(e); }
    for (let i = 0; i < c.dois.length; i++) {
        if (!c.dois[i] || c.cites.has(i) || !there.has(wvCkFile(c.dois[i]))) continue;
        const item = await P._wvRefsItemLoad(wvSgDoiItem(c, i)), a = item && await P._wvCbKeptOf(item);
        if (me.stop) return;
        if (a) wvSgAnswerIn(c, i, a);
    }
    const s = await wvSgSimilar(), near = c.dois.filter((d) => d && s.papers.has(d)).length, left = await P._wvSlSteps(wvSgLeftSteps(c.dois, s), me, win);
    if (!left) return;
    if (near !== c.near || left.requests !== c.left.requests || left.papers.length !== c.left.papers.length) c.came++;
    c.near = near;
    c.left = left;
}

/** The three ways into one list. */
export async function wvSgMerge(c: WvSgCalc, me: Me, win: Window): Promise<boolean> {
    const P = wvSgLive(), came = c.came;
    if (!P) return false;
    const by: Record<"citing" | "near", Map<string, WvSgOnline>> = { citing: new Map(), near: new Map() }, days: string[] = [];
    let t0 = Date.now();
    const take = async (way: "citing" | "near", i: number, works: WvCoWork[]): Promise<boolean> => {
        for (const w of works) {
            if (Date.now() - t0 > 8) { await P._wvSlIdle(win); if (me.stop) return false; t0 = Date.now(); }
            const o = by[way].get(w.id);
            if (o) { if (o.by[o.by.length - 1] !== i) o.by.push(i); continue; }
            let mine = c.mine.get(w.id);
            if (mine === undefined) {
                const hit = w.doi && c.lib.byDoi(w.doi).length ? null : P._wvRefsMatchText(c.rix, wvCoRefText(w), {}, c.lib.prefLib);
                // The book a chapter is in does not make the chapter one of yours.
                mine = hit ? !hit.book : !!(w.doi && c.lib.byDoi(w.doi).length);
                c.mine.set(w.id, mine);
            }
            if (!mine) by[way].set(w.id, { work: w, by: [i] });
        }
        return true;
    };
    for (const i of Array.from(c.cites.keys()).sort((a, b) => a - b)) { const a = c.cites.get(i)!; days.push(a.day); if (!(await take("citing", i, a.works))) return false; }
    if (similar) for (let i = 0; i < c.dois.length; i++) {
        const p = c.dois[i] && similar.papers.get(c.dois[i]);
        if (!p) continue;
        days.push(new Date(p.at).toISOString().slice(0, 10));
        if (!(await take("near", i, p.ids.map((id) => similar!.works.get(id)).filter((w): w is WvCoWork => !!w)))) return false;
    }
    const own = c.own && { ...c.own, n: 0 }, rows = await P._wvSlSteps(wvSgRowsSteps(c.refs.rows, c.names, Array.from(by.citing.values()), Array.from(by.near.values()), c.set.papers.length, own), me, win);
    if (!rows) return false;
    c.own = own;
    c.day = days.sort()[0] || "";
    const no = wvSgNo(c.away), out: Set<WvSgRow> = new Set();
    if (no.keys.size) for (let i = 0; i < rows.length; i += 2000) {
        for (const r of rows.slice(i, i + 2000)) if (wvSgIsOut(no, r)) out.add(r);
        await P._wvSlIdle(win);
        if (me.stop) return false;
    }
    c.outs = { rows, no, out };
    c.rows = rows;
    c.merged = came;
    return true;
}
/** The rows of `c` that are set aside; found again when either changes. */
export function wvSgOuts(c: WvSgCalc | null): Set<WvSgRow> {
    if (!c || !c.rows) return new Set();
    const rows = c.rows, no = wvSgNo(c.away);
    if (!c.outs || c.outs.rows !== rows || c.outs.no !== no) c.outs = { rows, no, out: new Set(no.keys.size ? rows.filter((r) => wvSgIsOut(no, r)) : []) };
    return c.outs.out;
}
/** `rows`, all of `c`, without the ones in `out`. */
export function wvSgWithout(rows: WvSgRow[], out: WvSgRow[]): WvSgRow[] {
    // `rank` is a row's place in `rows`: cut there, the many others not looked at.
    const cut = out.map((r) => r.rank).sort((a, b) => a - b);
    if (!cut.length) return rows;
    const l: WvSgRow[][] = [];
    cut.forEach((at, i) => l.push(rows.slice(i ? cut[i - 1] + 1 : 0, at)));
    return ([] as WvSgRow[]).concat(...l, rows.slice(cut[cut.length - 1] + 1));
}

// ---- the words ------------------------------------------------------------------------------

/** The words of the entries that name `rows`, as their PDFs print them. */
export async function wvSgTexts(c: WvSgCalc, rows: WvSgRow[], over: () => boolean, win: Window): Promise<void> {
    const P = wvSgLive(), ix = P && P._wvCbIx, by: Map<number, WvSgRow[]> = new Map();
    if (!P || !ix) return;
    for (const r of rows) if (!r.work && r.ref && !c.texts.has(r.key)) { const l = by.get(r.ref.att); if (l) l.push(r); else by.set(r.ref.att, [r]); }
    const atts = Array.from(by.keys());
    for (let i = 0; i < atts.length; i += 8) {
        await Promise.all(atts.slice(i, i + 8).map(async (att) => {
            const rec = ix.recs.get(att), d = rec ? await P._wvCbEntKeys(att, rec.s) : null;
            for (const r of by.get(att)!) c.texts.set(r.key, wvRefWebCardText((d && d.x[r.ref!.entry]) || r.ref!.head).body.replace(/^(?:\[\d{1,4}\]|\(\d{1,4}\)|\d{1,4}\.)\s+/, ""));
        }));
        if (over()) return;
        if (i % 64 === 56) await P._wvSlIdle(win);
    }
}
/** "Aldermoor 2016" for paper `i` of the set; `whole`: with its title. */
export function wvSgPaper(c: WvSgCalc, i: number, whole = false): string {
    const w = c.who.get(i), it = w ? null : c.lib.itemOf(c.set.papers[i].ids[0]);
    return w ? (whole ? w.whole : w.cite) : it ? it.title : "";
}
/** "Tamsen and Quill 2019", with its title after it, or the title alone. */
export function wvSgCite(it: Zotero.Item): { cite: string; whole: string } {
    const by = String(it.getField("firstCreator") || "").replace(/[\u2066-\u2069]/g, ""), y = /\d{4}/.exec(String(it.getField("date", true, true) || "")), title = String(it.getDisplayTitle() || "");
    const cite = [by, y && y[0] !== "0000" ? y[0] : ""].filter((x) => !!x).join(" ");
    return { cite: cite || title, whole: [cite, title].filter((x) => !!x).join(". ") };
}
/** The names of the papers `l` of the set, from the items themselves. */
export async function wvSgWho(c: WvSgCalc, l: Iterable<number>): Promise<void> {
    const P = wvSgLive();
    if (P) await Promise.all(Array.from(new Set(l)).filter((i) => !c.who.has(i)).map(async (i) => {
        const it = await P._wvRefsItemLoad(c.set.papers[i].ids[0]);
        if (it) c.who.set(i, wvSgCite(it));
    }));
}
/** Why `r` is there, by one way: "Cited by 6 of these papers"; one paper is named. */
/** `strong`: the number, or the one paper's name, in bold (lib/conn-box.ts). */
export function wvSgWhy(c: WvSgCalc, r: WvSgRow, way: WvSgWay, strong = false): string {
    const l = r[way], one = l.length === 1, name = one ? wvSgPaper(c, l[0]) : "";
    return say("why", { way, one: one ? "yes" : "no", count: strong ? wvBoxB(l.length.toLocaleString()) : l.length, name: strong ? wvBoxB(name) : name });
}

// ---- for a list that is no tab --------------------------------------------------------------------

/** `reading`: the first lists only; `off`: Citing Papers is off; `noindex`: the PDFs' lists are not indexed. `rows`: best first, without
 *  those set aside; one the user added since is among them, as in the tab. `linked`: of a base of one paper, the user's papers linked to
 *  it, and `own`: the works it cites or is cited by, left out then; `noDoi`: papers OpenAlex cannot be asked for; `left`: requests "Find Similar Papers" would take. `ready` reads the words of some
 *  rows, for `text` (as a PDF prints it; "" for a work of OpenAlex's) and `whys`. */
export interface WvSgCounted {
    state: "reading" | "whole" | "off" | "noindex"; rows: WvSgRow[]; papers: number; linked: number; own: number; noDoi: number; left: number;
    ready(rows: WvSgRow[]): Promise<void>; text(r: WvSgRow): string; whys(r: WvSgRow): string[];
}
/** The suggestions of `base`; `on` gets those of a large set's first lists meanwhile. `done` is null when it was stopped. */
export function wvSgCount(base: WvSgBase, win: Window, on?: (c: WvSgCounted) => void): { done: Promise<WvSgCounted | null>; stop(): void } {
    const me: Me = { stop: false };
    const of = (state: WvSgCounted["state"], c: WvSgCalc | null): WvSgCounted => ({
        state, rows: c && c.rows ? wvSgWithout(c.rows, Array.from(wvSgOuts(c))) : [], papers: c ? c.set.papers.length : 0, linked: c && wvSgIsOne(base) ? Math.max(0, c.set.papers.length - 1) : 0,
        own: (c && c.own && c.own.n) || 0, noDoi: c ? c.dois.filter((d) => !d).length : 0, left: c ? c.left.requests : 0,
        ready: async (rows) => { if (c) { await wvSgTexts(c, rows, () => me.stop, win); await wvSgWho(c, rows.flatMap((r) => WV_SG_WAYS.flatMap((w) => (r[w].length === 1 ? r[w] : [])))); } },
        text: (r) => (c && c.texts.get(r.key)) || "", whys: (r) => (c ? WV_SG_WAYS.filter((w) => r[w].length > 0).map((w) => wvSgWhy(c, r, w)) : []),
    });
    const done = wvSgCalc(base, win, me, null, on ? { first: (c) => on(of("reading", c)), own: (c) => on(of("reading", c)) } : {}).then((r) => (r.wrong ? of(r.wrong, null) : r.calc ? of("whole", r.calc) : null));
    return { done, stop: () => { me.stop = true; } };
}
