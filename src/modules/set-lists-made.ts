// What a count of a set of papers was made from (set-lists.ts, suggested-count.ts): would it be the same, counted again? An
// index that moves on for other papers, as a Cited by pass makes it all the time, then costs no new count. And the PDFs'
// reference lists it is made of, read from the disk, kept while a list is open.

import type { WvCoWork } from "../lib/cited-online";
import type { WvCbEntryKey, WvCbIndex, WvCbRec, WvCbSteps } from "../lib/ref-citedby";
import type { WvRefIndex } from "../lib/ref-match";
import { wvOlOne } from "../lib/online-lists";
import { wvNextTask } from "../lib/timers";
import { wvOlLists } from "./online-lists";
import type { WvOlList } from "./online-lists";
import { WV_CD_OUT, wvCdGraphSteps } from "../lib/conn-depth";
import type { WvCdGraph } from "../lib/conn-depth";
import { wvSlLinks, wvSlPrint, wvSlSetSteps, wvSlWholeSteps, wvSlStateFits, wvSlStateSteps } from "../lib/set-lists";
import { wvRefShownYear } from "../lib/ref-shown-year";
import type { WvSlPacked } from "../lib/set-names";
import type { WvSlCiter, WvSlLib, WvSlOnline, WvSlRefs, WvSlSet } from "../lib/set-lists";

export interface WvSlMade {
    /** The two indexes' counters when it was last found to hold, and the state of its own part of them (wvSlStateSteps): "" is not known. */
    at: string;
    state: string;
    /** With the PDFs that cite the set. */
    citing: boolean;
    set: WvSlSet;
    lib: WvSlLib;
    rix: WvRefIndex;
    refs: WvSlRefs | null;
    citers: WvSlCiter[] | null;
}
type Me = { stop: boolean };
type Steps = { _wvSlSteps<T>(g: WvCbSteps<T>, me: Me, win: Window | null): Promise<T | null> };

/** What `c` was made from, now; null when stopped. `whole`: with what the count of its references looked up. */
export function wvSlStateNow(P: Steps, c: WvSlMade, ix: WvCbIndex, me: Me, win: Window | null, whole = true): Promise<string | null> {
    const asked = whole ? (c.refs ? c.refs.asked : { ids: [], dois: [] }) : undefined;
    return P._wvSlSteps(wvSlStateSteps(ix, c.set, c.citing, c.lib, (id) => c.rix.items.get(id)?.ord || 0, asked), me, win);
}
/** Would `c`, counted again, be the same? Null when stopped. */
export async function wvSlHoldsNow(P: Steps, c: WvSlMade, ix: WvCbIndex, me: Me, win: Window | null): Promise<boolean | null> {
    const at = ix.seq + "|" + c.rix.seq;
    if (c.at === at) return true;
    if (!c.state) return false;
    const now = await wvSlStateNow(P, c, ix, me, win);
    if (now === null) return null;
    if (now !== c.state) return false;
    c.at = at;
    return true;
}

/** `c` has been counted, from the state `from` (its part without the rows) on: what it was made from is noted when that did not move
 *  meanwhile (a pass moves the index all the time, the set's own records seldom); else it is counted once more later. False when stopped. */
export async function wvSlNote(P: Steps, c: WvSlMade, from: string, ix: WvCbIndex, me: Me, win: Window | null): Promise<boolean> {
    const then = ix.seq + "|" + c.rix.seq, now = c.at.split("|")[1] === String(c.rix.seq) ? await wvSlStateNow(P, c, ix, me, win) : "";
    if (now === null) return false;
    c.state = now.startsWith(from) && wvSlStateFits(now, c.set) ? now : "";
    if (c.state) c.at = then;
    return true;
}

/** OpenAlex's answers in a count, by paper, and their works. */
export interface WvSlAnswers { online: Map<number, { day: string; part: boolean; unknown: boolean; works: WvSlOnline["works"] }>; co: Map<string, WvCoWork> }
export interface WvSlAnswer { works: WvCoWork[]; date: string; part: boolean; unknown: boolean }
/** The answers in `c`, each `take`n once more: its works looked up in the user's libraries, where an item came or changed; then
 *  `merge`d. False when stopped. */
export async function wvSlAgain(c: WvSlAnswers & Pick<WvSlMade, "citers">, take: (i: number, a: WvSlAnswer) => Promise<boolean>, merge: () => Promise<boolean>): Promise<boolean> {
    if (!c.citers || !c.online.size) return true;
    for (const [i, o] of Array.from(c.online)) if (!(await take(i, { works: o.works.map((w) => c.co.get(w.co) as WvCoWork), date: o.day, part: o.part, unknown: o.unknown }))) return false;
    return merge();
}

/** While a Cited by pass runs, a set is counted again at most after COUNT_SHARE times what its last count took, and at least
 *  every PASS_MS; and at the pass's end. `st`: when that count ended, and what it took (ms). */
const COUNT_SHARE = 20, PASS_MS = 30000;
export const wvSlTooSoon = (st: { counted: number; took: number }): boolean => !!st.counted && Date.now() - st.counted < Math.min(PASS_MS, COUNT_SHARE * st.took);

/** Tells `on` when `host` comes into view, or goes out of it. */
export function wvSlEye(host: Element, on: (seen: boolean) => void): IntersectionObserver | null {
    const W = host.ownerDocument.defaultView as (Window & { IntersectionObserver: typeof IntersectionObserver }) | null;
    if (!W) return null;
    const eye = new W.IntersectionObserver((es) => on(es[es.length - 1].isIntersecting));
    eye.observe(host);
    return eye;
}

/** A PDF's reference list: its entries as printed, and the keys they are told apart by; `y`: the year each is shown with. */
export type WvSlDoc = { x: string[]; k: WvCbEntryKey[]; y?: Uint16Array };
/** PDFs whose lists are kept in memory while a list is open; read at a time. */
const DOCS = 2000, READS = 8, TURN_MS = 8;
/** The lists read last, with the stamp they were read under; none once no list is open. */
const docsKept: Map<number, { s: string; d: WvSlDoc }> = new Map();
export function wvSlDocsForget(): void { docsKept.clear(); }

/** Is given the lists there are when so many of the set's PDFs are read, and takes away those it is done with; false: stopped. */
export type WvSlTake = (now: Map<number, WvSlDoc>, done: number) => Promise<boolean>;
/** The reference lists kept for the set's PDFs, READS files at a time. `texts`: with the entries as printed, or with the years they are shown with alone; `tick`: told how far it is. */
export async function wvSlDocs(read: (att: number, stamp: WvCbRec["s"]) => Promise<WvSlDoc | null>, set: WvSlSet, ix: WvCbIndex, me: Me, texts: boolean | "years", tick?: (done: number, all: number, now: Map<number, WvSlDoc>) => void, take?: WvSlTake): Promise<Map<number, WvSlDoc> | null> {
    const out = new Map<number, WvSlDoc>(), atts = set.papers.flatMap((p) => p.atts);
    let turn = Date.now();
    for (let i = 0; i < atts.length; i += READS) {
        // A file read leaves Zotero its turn; lists kept, or got online, are taken one after the other without any.
        if (take && Date.now() - turn > TURN_MS) { await wvNextTask(); turn = Date.now(); }
        const got = await Promise.all(atts.slice(i, i + READS).map(async (att) => {
            const rec = ix.recs.get(att), had = docsKept.get(att);
            if (rec && had && had.s === rec.s) return { att, d: had.d };
            const d = rec ? await read(att, rec.s) : null;
            if (rec) turn = Date.now();
            if (rec && d && texts === true && atts.length <= DOCS) {
                docsKept.delete(att);
                docsKept.set(att, { s: rec.s, d });
                if (docsKept.size > DOCS) docsKept.delete(docsKept.keys().next().value as number);
            }
            return { att, d };
        }));
        for (const g of got) if (g.d) out.set(g.att, texts === true ? g.d : { x: [], k: g.d.k, ...(texts ? { y: Uint16Array.from(g.d.x, (t) => wvRefShownYear(t)) } : {}) });
        const done = Math.min(atts.length, i + READS);
        if (me.stop || (take && !(await take(out, done)))) return null;
        if (tick) tick(done, atts.length, out);
    }
    return out;
}

export interface WvSlWhole { papers: WvSlSet["papers"]; of: WvSlSet["of"]; names: WvSlPacked; graph: WvCdGraph; more: Map<number, WvOlList>; none: Set<number> }
/** All the papers whose reference list was read, as one set, by which of them each work in no library is cited, and the papers'
 *  links to each other: for the Connections window (connections-window.ts). From the kept lists alone: the PDFs', and for a paper
 *  without one, or whose PDF gave no reference (`none`), the list got online (`more`, online-lists.ts). `linked`: told of how many papers the works are made. Null when stopped. */
export async function wvSlWholeSet(P: Steps & Parameters<typeof wvOlLists>[0], ix: WvCbIndex, rix: WvRefIndex, libOf: (items: number[]) => WvSlLib, docsOf: (set: WvSlSet, take: WvSlTake) => Promise<unknown>, me: Me, win: Window | null, linked?: (done: number, all: number) => void): Promise<WvSlWhole | null> {
    const items: Set<number> = new Set();
    for (const rec of ix.recs.values()) if (rec.p && rec.src !== "none") items.add(rec.p);
    const all1 = await wvOlLists(P, rix, { has: () => false }, me, win), more = new Map(Array.from(all1).filter(([, l]) => !items.has(l.item))), both: WvCbIndex = { ...ix, recs: new Map(ix.recs) };
    for (const [at, l] of more) { const it = rix.items.get(l.item); if (it) { items.add(l.item); both.recs.set(at, { s: "", src: "ft", p: l.item, l: it.lib, g: 0, c: l.c }); } }
    // By item, not as the PDFs happened to be read: the map's equal papers then stand the same way after a restart.
    const all = Array.from(items).sort((a, b) => a - b), lib = libOf(all), set = await P._wvSlSteps(wvSlSetSteps(both, all, lib), me, win);
    // One list for a paper, whatever its copies have.
    for (const p of set ? set.papers : []) p.atts = wvOlOne(p.atts, (a) => more.get(a)?.from === "crossref");
    if (!set) return null;
    // The lists are taken as they are read and let go: together, those of 19,000 papers take 230 MB. The years alone stay, two bytes each.
    const years: Map<number, Uint16Array> = new Map(), none: Set<number> = new Set(), links = wvSlLinks(both, set, lib, false), { papers } = set;
    let to = 0, atts = 0;
    if (!(await docsOf(set, async (docs, read) => {
        const from = to;
        for (; to < papers.length && atts + papers[to].atts.length <= read; to++) {
            const p = papers[to];
            atts += p.atts.length;
            if (!p.atts.length || !p.atts.every((a) => a > 0 && docs.get(a)?.k.length === 0)) continue;
            // Its PDF was read and gave nothing: the list got online stands for it, where there is one.
            const l = p.items.map((id) => all1.get(-id)).find((x) => !!x), it = l && rix.items.get(l.item);
            if (!l || !it) { for (const id of p.items) none.add(id); continue; }
            both.recs.set(-l.item, { s: "", src: "ft", p: l.item, l: it.lib, g: 0, c: l.c });
            more.set(-l.item, l);
            p.atts = [-l.item];
        }
        if (await P._wvSlSteps(links.papers(from, to, (att) => (more.get(att) || docs.get(att))?.k || null), me, win) === null) return false;
        for (const p of papers.slice(from, to)) for (const a of p.atts) { const y = docs.get(a)?.y; if (y) years.set(a, y); docs.delete(a); }
        return true;
    }))) return null;
    const done = await P._wvSlSteps(wvSlWholeSteps(links, lib, WV_CD_OUT, linked && ((n) => linked(n, papers.length)),
        (att, entry) => { const l = more.get(att); return l ? wvRefShownYear(l.x[entry] || "") : years.get(att)?.[entry]; }), me, win);
    const graph = done && await P._wvSlSteps(wvCdGraphSteps(set, done.rows), me, win);
    return graph && { papers: set.papers, of: set.of, names: done.names, graph, more, none };
}

/** A copy as it is now (lib/set-lists.ts wvSlPrint), with its files, its notes and its files' annotations, for the collection
 *  it is filed in, `coll`: the same later only if nobody changed anything. Null when it cannot be told. */
export async function wvSlPrintNow(item: Zotero.Item, coll: string): Promise<string | null> {
    try {
        const files = Zotero.Items.get(item.getAttachments()) as Zotero.Item[], notes = Zotero.Items.get(item.getNotes()) as Zotero.Item[];
        const all = [item, ...files, ...notes, ...files.filter((f) => f.isFileAttachment()).flatMap((f) => f.getAnnotations())], onDisk: string[] = [];
        for (const f of files) {
            const path = f.isFileAttachment() && f.getFilePath();
            if (!path || !(await IOUtils.exists(path))) { onDisk.push(""); continue; }
            const s = await IOUtils.stat(path);
            onDisk.push(s.size + " " + s.lastModified);
        }
        return wvSlPrint(all.map((x) => x.toJSON() as unknown as Record<string, unknown>), onDisk, coll);
    }
    catch (e) { Zotero.logError(e as Error); return null; }
}
