// Module: the References section of an item with no PDF to read (refsonline141; MJT 2026-12-23, on an item with only a web
// snapshot: "Why no references section for this paper?"). Until then the section was hidden without a word. With a DOI, it now
// says why the list is not there and offers Crossref's, ON A CLICK ONLY: the guide's sentence "nothing goes online unless you
// click" (references.md {#online}, test/unit/refs-online-claim.unit.ts) stays true. What is asked, and how an entry becomes a
// line: lib/ref-online.ts.
//
// WHERE. The LIBRARY's item pane alone (refs.ts _wvRefsLibProbe): an item with no PDF file, or whose PDF has no text to read;
// an item whose PDF is there and not read yet shows a list only when one was got before. The PDF's own list takes over as soon
// as there is one. The section is given a stand-in "reader", as for a PDF never opened, with `wvOnline` (the DOI) and the
// ITEM's id in place of a PDF's: no page, so no mark, no "Cited on", no "Go to the Reference".
//
// KEPT as Citing Papers keeps OpenAlex's answers (lib/cited-keep.ts: 30 days, 7 for an empty one, "Ask Again"), one file a
// paper under <data dir>/weavero/refs-online/ -- a cache (lib/backup.ts): in no backup, gone with Remove Built Data.

import { wvStr } from "../lib/l10n";
import { wvHtmlEl } from "../lib/dom";
import { wvLivePlugin } from "../lib/live";
import { wvTimeout, wvClearTimeout } from "../lib/timers";
import { wvCrTry, wvCrSaid } from "../lib/crossref-gate";
import { wvCrClock, wvCrossref, wvNetRequest } from "../lib/net-gate";
import { wvStoreDir, wvStoreRead, wvStoreRemove, wvStoreSettled, wvStoreWrite } from "../lib/store";
import { wvCkFile, wvCkTidy } from "../lib/cited-keep";
import { wvCoHttpStatus, wvCoWhy, type WvCoWhy } from "../lib/cited-online";
import { wvPpToday } from "../lib/people-record";
import { WV_RO_MANY, wvRoAskable, wvRoDoc, wvRoFresh, wvRoGroup, wvRoLeft, wvRoLists, wvRoListsUrl, wvRoNamed, wvRoNamesUrl, wvRoRead, wvRoRecords, wvRoRefs, wvRoShort, wvRoText, wvRoUnsure, wvRoUrl, wvRoWants, type WvRoAnswer, type WvRoRef } from "../lib/ref-online";
import { WV_BR_CROSSREF } from "../lib/band-refs";
import type { WvRefEntry } from "../lib/ref-list";
import { wvPvDrop } from "./pubver";
import { wvRefsIndexPressed } from "./refs-index-wait";

/** The folder of the kept answers, under weavero/ (lib/backup.ts, sdt-build.ts SB_CLEAN_STORES). */
export const WV_RO_DIR = "refs-online";
/** Crossref's answers may take this long (ms): 200 titles took 11 s (2026-12-23). */
const PAPER_MS = 15000, NAMES_MS = 40000;
/** Works to ask about for a paper whose list is not there yet: lib/band-refs.ts has the figures. */
const WV_RO_ABOUT = WV_BR_CROSSREF;
/** Answers kept in memory. */
const KEEP = 60;
/** The folder is tidied this long after an answer is kept (ms). */
const TIDY_MS = 60000;
/** The folder holds at most this. */
const MOST_FILES = 4000, MOST_BYTES = 40 * 1024 * 1024;

/** What is known of one paper's list. `ans`: Crossref's answer, with its lines (`entries`); `why`: the last ask failed. */
interface RoState { doi: string; busy: boolean; ans: WvRoAnswer | null; entries: WvRefEntry[]; why: WvCoWhy | null }
/** The stand-in "reader" of an item whose list is Crossref's (refs.ts _wvRefsLibCtx). `wvWhy`: why there is no other. */
export interface WvRoCtx { wvLib: true; wvOnline: string; wvWhy: WvRoWhy; itemID: number; libItemID: number; _window: Window; tabID: null; type: "pdf" }
export type WvRoWhy = "nopdf" | "notext" | "unread";
/** What the lines above the list say: `say`, `word` (what a press does), `act` its kind: "get", "busy" or "again". */
interface RoLine { say: string; word: string; act: "get" | "busy" | "again"; tip: string; end?: boolean }
/** A press on many papers. `least`: a list kept elsewhere has so many references; `got`: the paper's answer, kept or not; `left`: about how many
 *  requests are still to come. */
export interface WvRoPress { off(): boolean; sent(): void; left(n: number): void; least(doi: string): number; got(ans: WvRoAnswer, kept: boolean): void }
type RoHost = { _wvDestroyed?: boolean; _wvRefsOnlineT?: unknown; _wvCbOnlineDoi(item: Zotero.Item): string; _wvCbDiskOk(): boolean;
    _wvRefsSecRefreshFor(reader: null): void; _wvRefsIndexEnsure(): Promise<unknown> };

const states = new Map<string, RoState>();
/** The kept answers looked for: the read under way, or null when there is none. */
const looks = new Map<string, Promise<void> | null>();
/** Moves when a list is kept or forgotten: the Connections window's map has them too (online-lists.ts). */
let seq = 0;
export const wvRoSeq = (): number => seq;
/** What each line was made from. */
const refOf = new WeakMap<WvRefEntry, WvRoRef>();
/** No list: one object, so that nothing is matched or drawn again for it. */
const NONE: WvRefEntry[] = [];
const fileOf = (doi: string): string => PathUtils.join(wvStoreDir(), WV_RO_DIR, wvCkFile(doi));
const live = (): _RefsOnlineMixin | null => wvLivePlugin() as unknown as _RefsOnlineMixin | null;

class _RefsOnlineMixin {
    /** The DOI to ask by, "" for an item that has none, a feed's, or no regular item. */
    _wvRefsOnlineDoi(item: Zotero.Item | null): string {
        try { return item && item.isRegularItem() && !(item as { isFeedItem?: boolean }).isFeedItem ? (this as unknown as RoHost)._wvCbOnlineDoi(item) : ""; } catch (e) { return ""; }
    }

    /** What is known of `doi`'s list; an answer past its time, in a Zotero open for weeks, is not. */
    _wvRefsOnlineOf(doi: string): RoState | undefined {
        const st = states.get(doi);
        if (st && st.ans && !st.busy && !wvRoFresh(st.ans, Date.now())) { states.delete(doi); looks.delete(doi); return undefined; }
        return st;
    }

    /** The lines of `doi`'s list, the same array while it is the same list. */
    _wvRefsOnlineEntries(doi: string): WvRefEntry[] {
        const st = this._wvRefsOnlineOf(doi);
        return st ? st.entries : NONE;
    }

    _wvRefsOnlineSet(st: RoState, ans: WvRoAnswer) {
        st.ans = ans;
        st.entries = ans.refs.length ? ans.refs.map((r) => { const e: WvRefEntry = r.label ? { text: wvRoText(r), rects: [], label: r.label } : { text: wvRoText(r), rects: [] }; refOf.set(e, r); return e; }) : NONE;
        states.delete(st.doi);
        states.set(st.doi, st);
        while (states.size > KEEP) states.delete(states.keys().next().value as string);
    }

    /** The answer kept on disk for `doi` read, once. Asks nothing of Crossref. */
    _wvRefsOnlineLook(doi: string): Promise<void> {
        if (this._wvRefsOnlineOf(doi)) return Promise.resolve();
        const was = looks.get(doi);
        if (was !== undefined) return was === null ? Promise.resolve() : was;
        const run = async () => {
            const r = await wvStoreRead(fileOf(doi), { retries: 0, decompress: true, onParseError: "keep" });
            const a = r.status === "ok" ? wvRoRead(r.doc, doi, Date.now()) : null;
            if (!a) { if (r.status === "ok" || r.status === "parse-error") await wvStoreRemove(fileOf(doi)); return; }
            // Forgotten or asked meanwhile.
            if (looks.get(doi) === me && !states.has(doi)) this._wvRefsOnlineSet({ doi, busy: false, ans: null, entries: NONE, why: null }, a);
        };
        const me: Promise<void> = run().catch((e) => { Zotero.debug("[Weavero] references online: a kept list not read (" + wvCoWhy(e).text + ")"); })
            // Found: looked for again once it has left the memory.
            .then(() => { if (looks.get(doi) === me) { if (states.has(doi)) looks.delete(doi); else looks.set(doi, null); } });
        looks.set(doi, me);
        return me;
    }

    /** What is kept of `doi`'s list, in memory or on disk; null for none. Reads alone: asks nothing, keeps nothing, removes nothing. */
    async _wvRefsOnlineKept(doi: string): Promise<WvRoAnswer | null> {
        const st = this._wvRefsOnlineOf(doi);
        if (st && st.ans) return st.ans;
        const r = await wvStoreRead(fileOf(doi), { retries: 0, decompress: true, onParseError: "keep" });
        return r.status === "ok" ? wvRoRead(r.doc, doi, Date.now()) : null;
    }

    /** The one way to Crossref here: no address, no name of the user's, no cookie. `off`: not sent when it says so at its turn.
     *  A refusal is waited out and asked again, `tries` times in all; a time limit is not (addsure149). */
    async _wvRefsOnlineFetch(url: string, timeout: number, off?: () => boolean, tries = 3): Promise<unknown> {
        const r = await wvCrTry(wvCrossref, wvCrClock, { tries, off,
            said: (e, now) => { const s = wvCrSaid(e, now); return s.why === "silent" ? { why: "failed", after: null } : s; },
            run: (t) => wvNetRequest("GET", url, { responseType: "json", timeout, errorDelayMax: 0, anon: true, headers: { Accept: "application/json" } }, undefined, { off: t.off, front: t.front, on: t.sent }) });
        if (r.ok === false) throw r.e || new Error("given up");
        return r.value ? r.value.response : null;
    }

    /** The press: the list of the paper `doi` asked of Crossref (lib/ref-online.ts: two requests at most), the first time or
     *  again. The first time it is shown before its titles and authors come, and without the DOIs still to be checked; asked again, what is shown stays until the new one is whole,
     *  and stays if it does not come. */
    async _wvRefsOnlineGo(doi: string): Promise<boolean> {
        const P = this as unknown as RoHost;
        if (!doi) return false;
        let st = this._wvRefsOnlineOf(doi);
        if (st && st.busy) return false;
        if (!st) states.set(doi, st = { doi, busy: false, ans: null, entries: NONE, why: null });
        const me = st, first = !me.ans;
        me.busy = true;
        me.why = null;
        looks.delete(doi);
        P._wvRefsSecRefreshFor(null);
        const gone = () => !!P._wvDestroyed || states.get(doi) !== me;
        try {
            const ans: WvRoAnswer = { doi, at: Date.now(), date: wvPpToday(), refs: [], unknown: false, short: false, unsure: false };
            try {
                const refs = wvRoRefs(await this._wvRefsOnlineFetch(wvRoUrl(doi), PAPER_MS, gone));
                if (!refs) throw new Error("not a record");
                ans.refs = refs;
            }
            catch (e) { if (wvCoHttpStatus(e) !== 404) throw e; ans.unknown = true; }
            // Matched as it is drawn: the index first.
            if (ans.refs.length) await P._wvRefsIndexEnsure();
            if (gone()) return false;
            const dois = wvRoWants(ans.refs);
            if (dois.length) {
                if (first) { this._wvRefsOnlineSet(me, ans); P._wvRefsSecRefreshFor(null); }
                try {
                    const answer = await this._wvRefsOnlineFetch(wvRoNamesUrl(dois), NAMES_MS, gone), named = wvRoNamed(ans.refs, answer);
                    if (!named) throw new Error("not a list");
                    ans.refs = named;
                    ans.short = wvRoLeft(named, dois, answer);
                }
                catch (e) {
                    // The list there is has its titles: it stays.
                    if (!first) throw e;
                    ans.short = wvRoShort(ans.refs);
                    Zotero.debug("[Weavero] references online: Crossref did not give the titles and authors (" + wvCoWhy(e).text + ")");
                }
                if (gone()) return false;
                ans.unsure = wvRoUnsure(ans.refs, dois);
            }
            this._wvRefsOnlineSet(me, ans);
            Zotero.debug("[Weavero] references online: " + (ans.unknown ? "Crossref does not have the paper" : ans.refs.length + " references from Crossref, " + dois.length + " DOIs asked about"));
            void this._wvRefsOnlineKeep(ans);   // ignored: the store tells of a write that failed
            return true;
        }
        catch (e) {
            me.why = wvCoWhy(e);
            Zotero.debug("[Weavero] references online: Crossref did not answer (" + me.why.text + ")");
            return false;
        }
        finally {
            me.busy = false;
            if (!P._wvDestroyed) P._wvRefsSecRefreshFor(null);
        }
    }

    /** The lists of many papers, by the press of the Connections window (online-lists.ts): requests of up to 100 DOIs, one after the other, first the
     *  lists of so many papers, then what is missing in them, then the next papers. Each is asked once: at the first refusal or silence nothing more is asked, `whole` is
     *  false, and `bare` has the lists whose titles did not come, which are not kept. A list shorter than `least` is not kept either. */
    async _wvRefsOnlineMany(dois: string[], o: WvRoPress): Promise<{ whole: boolean; bare: WvRoAnswer[] }> {
        const P = this as unknown as RoHost, works = new Map<string, object>(), known = new Set<string>(), writes: Array<Promise<void>> = [];
        let wait: Array<{ ans: WvRoAnswer; dois: string[] }> = [], names: string[] = [], todo: string[] = [];
        const ask = async (url: string): Promise<unknown> => { o.sent(); return this._wvRefsOnlineFetch(url, NAMES_MS, () => o.off(), 1); };
        const left = (): void => o.left(Math.ceil(todo.length / WV_RO_MANY) + Math.ceil((names.length + todo.length * WV_RO_ABOUT) / WV_RO_MANY));
        const done = (ans: WvRoAnswer): void => {
            const kept = !ans.refs.length || ans.refs.length >= o.least(ans.doi);
            if (kept) writes.push(this._wvRefsOnlinePut(ans));
            o.got(ans, kept);
        };
        try {
            for (const d of dois) {
                await this._wvRefsOnlineLook(d);
                const st = this._wvRefsOnlineOf(d);
                if (st && st.ans) o.got(st.ans, true); else if (wvRoAskable(d)) todo.push(d);
            }
            while (todo.length && !o.off()) {
                const group = todo.slice(0, wvRoGroup(todo)), lists = wvRoLists(await ask(wvRoListsUrl(group)), group);
                if (!lists) throw new Error("not a list");
                todo = todo.slice(group.length);
                for (const [doi, refs] of lists) {
                    const ans: WvRoAnswer = { doi, at: Date.now(), date: wvPpToday(), refs: refs || [], unknown: !refs, short: false, unsure: false }, want = wvRoWants(ans.refs);
                    if (!want.length || ans.refs.length < o.least(doi)) { done(ans); continue; }
                    wait.push({ ans, dois: want });
                    for (const d of want) if (!known.has(d)) { known.add(d); names.push(d); }
                }
                left();
                while (names.length && !o.off()) {
                    const some = names.slice(0, wvRoGroup(names)), got = wvRoRecords(await ask(wvRoNamesUrl(some)));
                    if (!got) throw new Error("not a list");
                    names = names.slice(some.length);
                    for (const [d, w] of got) works.set(d, w);
                    const still = new Set(names);
                    wait = wait.filter((w) => {
                        if (w.dois.some((d) => still.has(d))) return true;
                        const json = { message: { items: w.dois.map((d) => works.get(d)).filter((x) => !!x) } }, refs = wvRoNamed(w.ans.refs, json) || w.ans.refs;
                        done({ ...w.ans, refs, short: wvRoLeft(refs, w.dois, json), unsure: wvRoUnsure(refs, w.dois) });
                        return false;
                    });
                    left();
                }
            }
            return { whole: !o.off(), bare: [] };
        }
        catch (e) {
            if (!o.off()) Zotero.debug("[Weavero] references online: Crossref did not answer for " + (todo.length + wait.length) + " papers (" + wvCoWhy(e).text + ")");
            return { whole: false, bare: wait.map((w) => ({ ...w.ans, short: wvRoShort(w.ans.refs), unsure: wvRoUnsure(w.ans.refs, w.dois) })) };
        }
        finally {
            await Promise.all(writes);
            if (writes.length && !P._wvDestroyed) P._wvRefsSecRefreshFor(null);
        }
    }

    /** An answer of such a press kept, and shown where its paper is in view; one that is being asked for there is left to that. */
    _wvRefsOnlinePut(ans: WvRoAnswer): Promise<void> {
        const st = states.get(ans.doi);
        if (st && st.busy) return Promise.resolve();
        if (st) { st.why = null; this._wvRefsOnlineSet(st, ans); }
        // Looked for on the disk when it is wanted: hundreds would push the others out of the memory.
        return this._wvRefsOnlineKeep(ans).then(() => { looks.delete(ans.doi); });
    }

    /** Keep the answer on disk (not on a disk nearly full: the Cited by index's rule), the folder tidied a little later. */
    _wvRefsOnlineKeep(ans: WvRoAnswer): Promise<void> {
        const P = this as unknown as RoHost;
        if (!P._wvCbDiskOk()) return Promise.resolve();
        const write = wvStoreWrite(fileOf(ans.doi), wvRoDoc(ans), { pretty: null, compress: true }).finally(() => { seq++; });
        if (!P._wvRefsOnlineT) P._wvRefsOnlineT = wvTimeout(() => { P._wvRefsOnlineT = null; const lp = live(); if (lp) void lp._wvRefsOnlineTidy().catch(() => {}); }, TIDY_MS);
        return write;
    }

    /** The answers past their time, and the oldest beyond the folder's limits, removed (lib/cited-keep.ts wvCkTidy). */
    async _wvRefsOnlineTidy(): Promise<number> {
        const dir = PathUtils.join(wvStoreDir(), WV_RO_DIR);
        const files: Array<{ name: string; size: number; at: number }> = [];
        for (const p of (await IOUtils.exists(dir)) ? await IOUtils.getChildren(dir) : []) {
            try { const s = await IOUtils.stat(p); files.push({ name: p, size: Number(s.size) || 0, at: Number(s.lastModified) || 0 }); } catch (e) {}
        }
        const old = wvCkTidy(files, Date.now(), MOST_FILES, MOST_BYTES);
        for (const p of old) await wvStoreRemove(p);
        return old.length;
    }

    /** Forget every list in memory (References off, Remove Built Data, the plugin going); an answer on its way is dropped. */
    _wvRefsOnlineDrop() {
        const P = this as unknown as RoHost;
        wvClearTimeout(P._wvRefsOnlineT);
        P._wvRefsOnlineT = null;
        wvPvDrop();
        seq++;
        states.clear();
        looks.clear();
    }

    /** The same, on disk too (the suite). */
    async _wvRefsOnlineForget(): Promise<void> {
        this._wvRefsOnlineDrop();
        const dir = PathUtils.join(wvStoreDir(), WV_RO_DIR);
        await wvStoreSettled(dir);
        try { await IOUtils.remove(dir, { recursive: true, ignoreAbsent: true }); } catch (e) {}
        looks.clear();
    }

    /** A row's words: its line, with the title of your own copy when Crossref gives none. */
    _wvRefsOnlineText(entry: WvRefEntry, hit: { ids: number[]; amb?: unknown; book?: boolean } | null): string {
        const ref = refOf.get(entry);
        if (!ref || ref.title || ref.raw || !hit || hit.amb || hit.book) return entry.text;
        let title = "";
        try { const it = Zotero.Items.get(hit.ids[0]); title = it ? String(it.getField("title") || "") : ""; } catch (e) {}
        return title ? wvRoText({ ...ref, title }) : entry.text;
    }

    /** What Crossref gives of one entry of its list: the relevance reads it (refs.ts _wvRefsLfRel); null for any other entry. */
    _wvRefsOnlineRef(entry: WvRefEntry): WvRoRef | null { return refOf.get(entry) || null; }

    /** The lines above the list: why there is none and the press that gets it; what went wrong; whose list it is, its day,
     *  and "Ask Again". */
    _wvRefsOnlineLine(ctx: { wvOnline: string; wvWhy: WvRoWhy }): RoLine {
        const say = (id: string, args: Record<string, unknown> | null = null) => wvStr(id, args, null);
        const st = this._wvRefsOnlineOf(ctx.wvOnline), a = st ? st.ans : null;
        const said: string[] = [];
        if (st && st.why) said.push(say("weavero-refs-online-failed", { why: st.why.kind, status: String(st.why.status) }));
        if (!a) {
            if (!said.length) said.push(ctx.wvWhy === "notext" ? say("weavero-refs-sec-notext") : say("weavero-refs-online-nopdf"));
            const busy = !!st && st.busy;
            return { say: said.join(" "), word: say(busy ? "weavero-refs-online-busy" : "weavero-refs-online-get"), act: busy ? "busy" : "get", tip: say("weavero-refs-online-get-tip") };
        }
        if ((a.short || a.unsure) && !(st && st.busy)) said.push(say(a.short ? "weavero-refs-online-notitles" : "weavero-refs-online-unsure"));
        said.push(say(a.unknown ? "weavero-refs-online-unknown" : a.refs.length ? "weavero-refs-online-kept" : "weavero-refs-online-none", { date: a.date }));
        return { say: said.join(" "), word: say(st && st.busy ? "weavero-citedby-asking" : "weavero-citedby-again"), act: "again", tip: say("weavero-refs-online-again-tip"), end: said.length === 1 && a.refs.length > 0 };
    }

    /** Those lines in `host`, the section's box, over its list -- under it when they only say whose list it is and its day
     *  (`end`), as Citing Papers' last line (citerow141); none for another list than Crossref's. One element to press
     *  whatever it says, so the keyboard stays on it. */
    _wvRefsOnlineDraw(host: Element, ctx: { wvOnline?: string; wvWhy?: WvRoWhy } | null) {
        const doc = host.ownerDocument;
        let box = host.querySelector(":scope > .wv-refs-online") as HTMLElement | null;
        if (!ctx || !ctx.wvOnline) { if (box) box.remove(); return; }
        const line = this._wvRefsOnlineLine({ wvOnline: ctx.wvOnline, wvWhy: ctx.wvWhy || "nopdf" });
        if (!box) {
            box = wvHtmlEl(doc, "div", "wv-refs-online") as HTMLElement;
            wvHtmlEl(doc, "span", "wv-refs-online-say", undefined, box).setAttribute("role", "status");
            box.appendChild(doc.createTextNode(" "));
            const go = wvHtmlEl(doc, "span", "wv-refs-online-go", undefined, box);
            go.setAttribute("role", "button");
            go.setAttribute("tabindex", "0");
            const fire = (e: Event) => {
                e.preventDefault();
                e.stopPropagation();
                const lp = live(), b = go.closest(".wv-refs-online");
                // The press itself, not each call of _wvRefsOnlineGo.
                wvRefsIndexPressed();
                if (lp && b) void lp._wvRefsOnlineGo(b.getAttribute("data-wv-refs-doi") || "").catch(() => {});
            };
            go.addEventListener("click", (e: Event) => { if ((e as MouseEvent).button === 0) fire(e); });
            go.addEventListener("keydown", (e: Event) => { const k = (e as KeyboardEvent).key; if (k === "Enter" || k === " ") fire(e); });
        }
        const list = host.querySelector(":scope > .wv-refs-sec-list"), at = line.end ? null : list;
        if (box.parentNode !== host || !!line.end !== box.hasAttribute("data-wv-end")) {
            const had = box.contains(doc.activeElement) ? doc.activeElement as HTMLElement : null;
            if (line.end) box.setAttribute("data-wv-end", "true"); else box.removeAttribute("data-wv-end");
            host.insertBefore(box, at);
            if (had) had.focus({ preventScroll: true });
        }
        const sig = [ctx.wvOnline, line.say, line.word, line.act].join("\n");
        if (box.getAttribute("data-wv-refs-sig") === sig) return;
        box.setAttribute("data-wv-refs-sig", sig);
        box.setAttribute("data-wv-refs-doi", ctx.wvOnline);
        const say = box.querySelector(".wv-refs-online-say") as HTMLElement, go = box.querySelector(".wv-refs-online-go") as HTMLElement;
        say.textContent = line.say;
        go.textContent = line.word;
        go.setAttribute("data-wv-refs-online", line.act);
        go.setAttribute("title", line.tip);
    }
}

const _refsOnlineDescriptors = Object.getOwnPropertyDescriptors(_RefsOnlineMixin.prototype);
delete (_refsOnlineDescriptors as { constructor?: unknown }).constructor;
export const refsOnlineMethods = _refsOnlineDescriptors;
