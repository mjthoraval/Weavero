// Module: NASA ADS, asked with the user's own key (ads150; lib/ads.ts has its rules, what is asked and how it is read).
//
//   - WHEN: a key is there and its line in Settings > Data Sources is ticked. A paper whose Citing Papers are in view: one request, how
//     often ADS says it is cited; the list only when that is more than OpenAlex says, or OpenAlex has none. The Connections window's
//     map: the reference lists OpenAlex does not have (online-lists.ts), LISTS_MOST requests for a paper in the center at most.
//   - KEPT: in memory, and for WV_AD_KEEP_DAYS on the disk in a folder of their own (lib/ads-keep.ts). Never in OpenAlex's own files
//     (cited-by.ts); only what is drawn has both. What ADS said of a paper, "not more" and "nothing new" too, is not asked again before.
//   - A refusal (a wrong key, the day used up) stops every request, and is said in one place, the list's last line.

import { WV_AD_KEEP_DAYS, WV_AD_ON, WV_AD_URL, wvAdCited, wvAdDocs, wvAdExtra, wvAdGroups, wvAdHeaders, wvAdHoldOf, wvAdLeft, wvAdLists, wvAdWorks } from "../lib/ads";
import type { WvAdHold } from "../lib/ads";
import { wvAkDoc, wvAkFresh, wvAkListFresh, wvAkListsDoc, wvAkListsRead, wvAkRead, wvAkTidy } from "../lib/ads-keep";
import { wvCkFile } from "../lib/cited-keep";
import { wvCoWhy } from "../lib/cited-online";
import type { WvCoWork } from "../lib/cited-online";
import { wvNetOn, wvNetRequest } from "../lib/net-gate";
import { wvPpToday } from "../lib/people-record";
import { wvStoreDir, wvStoreGate, wvStoreRead, wvStoreRemove, wvStoreSettled, wvStoreWrite } from "../lib/store";
import { wvLivePlugin } from "../lib/live";
import { wvIsBeta, wvIsPrerelease } from "./prefs-table";
import type { WvRefsHit } from "./refs";
import { wvServiceKey, wvServiceKeyed, wvServiceKeyReady } from "./service-keys";

/** Is ADS there at all? Before it was tried with a real key: in a development build alone, as the devOnly settings are (prefs-table.ts), off in
 *  a beta and a release; the hidden setting, true or false, wins. `version`: the build's. */
export function wvAdThere(version: unknown = wvLivePlugin()?._version): boolean {
    const set = WV_AD_ON || Zotero.Prefs.get("weavero.adsTrial");
    return typeof set === "boolean" ? set : wvIsPrerelease(version) && !wvIsBeta(version);
}
/** May ADS be asked: there, ticked, and a key typed. */
export const wvAdOn = (): boolean => wvAdThere() && wvNetOn("ads") && wvServiceKeyed("ads");

let hold: (WvAdHold & { key: string }) | null = null, left: { n: number; day: string } | null = null, seq = 0, turn: Promise<unknown> = Promise.resolve();
const utcDay = (): string => new Date().toISOString().slice(0, 10);
/** What stops ADS now, null for nothing: a refused key until another one is typed. */
export function wvAdHoldNow(): WvAdHold | null {
    if (hold && (hold.kind === "key" ? hold.key !== wvServiceKey("ads") : Date.now() >= hold.until)) hold = null;
    return hold;
}
/** The requests left today, in ADS's own words; null before it said so. */
export const wvAdLeftNow = (): number | null => (left && left.day === utcDay() ? left.n : null);
/** ADS took the key (its check in Settings), or `n` is what it says is left. */
export function wvAdKeyGood(n: number | null): void { if (hold && hold.kind === "key") hold = null; if (n !== null) left = { n, day: utcDay() }; }

/** One request, after the one before it. Its error says a status, never an address nor a word of the answer. */
async function ask(url: string): Promise<unknown> {
    const go = async (): Promise<unknown> => {
        await wvServiceKeyReady("ads");
        const key = wvServiceKey("ads");
        if (!key || !wvAdOn() || wvAdHoldNow()) throw new Error("not asked");
        const xhr = await wvNetRequest("GET", url, {
            headers: wvAdHeaders(url, key, { Accept: "application/json" }), followRedirects: false, responseType: "json", anon: true, timeout: 30000, errorDelayMax: 0, successCodes: false,
        });
        const head = (n: string): string | null => (xhr.getResponseHeader ? xhr.getResponseHeader(n) : null), n = wvAdLeft(head("X-RateLimit-Remaining"));
        if (n !== null) left = { n, day: utcDay() };
        const h = wvAdHoldOf(xhr.status, head("X-RateLimit-Remaining"), head("X-RateLimit-Reset"), Date.now());
        if (h) hold = { ...h, key };
        if (xhr.status !== 200) throw Object.assign(new Error("HTTP " + xhr.status), { status: xhr.status });
        return xhr.response as unknown;
    };
    const mine = turn.then(go, go);
    turn = mine.catch(() => null);   // ignored: the caller has the error
    return mine;
}

// ---- the folder of its answers -------------------------------------------------------------------------------------------------

export const wvAdDir = (): string => PathUtils.join(wvStoreDir(), "cited-by", "ads");
const fileOf = (doi: string): string => PathUtils.join(wvAdDir(), wvCkFile(doi)), listsFile = (): string => PathUtils.join(wvAdDir(), "lists.jsonlz4");
const read = (path: string) => wvStoreRead(path, { retries: 0, decompress: true, onParseError: "keep" });
const write = (path: string, doc: object): void => { void wvStoreWrite(path, doc, { pretty: null, compress: true }).catch((e) => Zotero.logError(e as Error)); };
/** Moves when everything is forgotten: an answer on its way then is not written. */
let era = 0;

/** At the start of Zotero: with no time to keep them, or ADS taken out, the kept answers are removed. */
export async function wvAdBoot(days = WV_AD_KEEP_DAYS, there = wvAdThere()): Promise<void> {
    if (days > 0 && there) return;
    await wvStoreGate();
    await wvStoreSettled(wvAdDir());
    await IOUtils.remove(wvAdDir(), { recursive: true, ignoreAbsent: true });
}
/** The answers past their time, removed. */
export async function wvAdTidy(): Promise<void> {
    if (!(await IOUtils.exists(wvAdDir()))) return;
    const files: Array<{ name: string; size: number; at: number }> = [];
    for (const p of await IOUtils.getChildren(wvAdDir())) { const f = await IOUtils.stat(p); files.push({ name: p, size: Number(f.size) || 0, at: Number(f.lastModified) || 0 }); }
    for (const p of wvAkTidy(files, Date.now())) await wvStoreRemove(p);
}

// ---- the papers citing a paper -------------------------------------------------------------------------------------------------

/** What ADS gave for a paper. `cited`: its count, -1 when it does not have it; `works`: its list, [] when that adds nothing. */
export interface WvAdCiting { state: "busy" | "done" | "failed"; cited: number; works: WvCoWork[]; at: number; day: string; rev: number; hits: Map<string, WvRefsHit>; mkey: string; matching: boolean }
/** What asking needs of the section: the works looked up in the libraries, the section drawn again, may the disk be written. */
export interface WvAdSide { match: (works: WvCoWork[], hits: Map<string, WvRefsHit>) => Promise<string>; moved: () => void; disk: () => boolean }
const citing: Map<string, WvAdCiting> = new Map();
/** Papers whose file was looked for; true while it is read. */
const looked: Map<string, boolean> = new Map();
/** Lists in memory, at most: read from the disk again. */
const LISTS_KEEP = 50;
const blank = (): WvAdCiting => ({ state: "busy", cited: -1, works: [], at: 0, day: "", rev: 1, hits: new Map(), mkey: "", matching: false });

/** An answer too old is dropped, in a Zotero open for weeks. */
export function wvAdCitingOf(doi: string): WvAdCiting | undefined {
    const a = doi && wvAdThere() ? citing.get(doi) : undefined;
    if (!a || WV_AD_KEEP_DAYS <= 0 || a.state !== "done" || wvAkFresh(a.at, a.cited <= 0, Date.now())) return a;
    citing.delete(doi);
    return undefined;
}
function put(doi: string, a: WvAdCiting): void {
    citing.delete(doi);
    citing.set(doi, a);
    const full = Array.from(citing).filter(([, c]) => c.works.length > 0);
    for (const [d] of full.slice(0, Math.max(0, full.length - LISTS_KEEP))) { citing.delete(d); looked.delete(d); }
}

/** The kept answer about `doi` looked for, once: true while it is read. Asks nothing. */
export function wvAdKeptLook(doi: string, side: WvAdSide): boolean {
    if (!doi || WV_AD_KEEP_DAYS <= 0 || !wvAdThere() || citing.has(doi)) return false;
    const was = looked.get(doi), mine = era;
    if (was !== undefined) return was;
    looked.set(doi, true);
    const go = async (): Promise<void> => {
        const r = await read(fileOf(doi)), a = r.status === "ok" ? wvAkRead(r.doc, doi, Date.now()) : null;
        if (!a) { if (r.status === "ok" || r.status === "parse-error") await wvStoreRemove(fileOf(doi)); return; }
        const me: WvAdCiting = { ...blank(), ...a, state: "done" };
        if (me.works.length) me.mkey = await side.match(me.works, me.hits);
        if (mine === era && !citing.has(doi)) put(doi, me);
    };
    go().catch((e) => Zotero.logError(e as Error)).finally(() => { if (mine === era) looked.set(doi, false); side.moved(); });
    return true;
}

/** Ask ADS about the papers citing `doi`; `known`: OpenAlex's count (-1: none) and works. `again`: also when it answered; what it gave stays until then. */
export async function wvAdAskCiting(doi: string, known: { count: number; works: WvCoWork[] }, side: WvAdSide, again = false): Promise<void> {
    const was = citing.get(doi), mine = era;
    if ((was && (was.state === "busy" || (was.state === "done" && !again))) || !wvAdOn() || wvAdHoldNow()) return;
    // A backslash in the DOI: it cannot be asked for (WV_AD_URL). ADS does not have it, or Citing Papers would stay there, empty.
    if (!wvAdGroups([doi]).length) { put(doi, { ...blank(), state: "done", at: Date.now(), day: wvPpToday() }); side.moved(); return; }
    const me: WvAdCiting = was ? { ...was, state: "busy", rev: was.rev + 1 } : blank();
    citing.set(doi, me);
    side.moved();
    try {
        const n = wvAdCited(await ask(WV_AD_URL.paper(doi)));
        if (n === null) throw new Error("not a list");
        const hits = new Map<string, WvRefsHit>();
        let works: WvCoWork[] = [], mkey = "";
        if (n > Math.max(0, known.count)) {
            const got = wvAdWorks(await ask(WV_AD_URL.citing(doi)));
            if (!got) throw new Error("not a list");
            // Nothing new: that is what is kept.
            if (wvAdExtra(got.works, known.works).length) { works = got.works; mkey = await side.match(works, hits); }
        }
        Object.assign(me, { cited: n, works, hits, mkey, at: Date.now(), day: wvPpToday(), state: "done" });
        if (mine === era && WV_AD_KEEP_DAYS > 0 && side.disk()) write(fileOf(doi), wvAkDoc(doi, me));
    }
    catch (e) {
        me.state = "failed";
        Zotero.debug("[Weavero] NASA ADS did not answer (" + wvCoWhy(e).text + ")");
    }
    me.rev++;
    if (mine === era) put(doi, me);
    side.moved();
}

// ---- the reference lists of papers ---------------------------------------------------------------------------------------------

/** By DOI: the paper's code there, and its list as ids; `works`: what these are, null for one ADS no longer names. */
interface Lists { papers: Map<string, { refs: string[]; whole: boolean; day: string }>; works: Map<string, WvCoWork | null> }
const lists: Lists = { papers: new Map(), works: new Map() };
/** The questions whose works are not all named yet, and the row to go on from. */
let open: Array<{ dois: string[]; start: number }> = [];
/** Requests for the lists of a paper in the center, at most. */
export const WV_AD_LISTS_MOST = 4;

let kept: Promise<void> | null = null;
/** The kept lists read, once. */
export function wvAdListsReady(): Promise<void> {
    if (WV_AD_KEEP_DAYS <= 0 || !wvAdThere()) return Promise.resolve();
    const mine = era;
    if (kept === null) kept = read(listsFile()).then((r) => {
        if (r.status !== "ok" || mine !== era) return;
        const all = wvAkListsRead(r.doc, Date.now());
        for (const [d, p] of all.papers) if (!lists.papers.has(d)) { lists.papers.set(d, { ...p, whole: true }); for (const id of p.refs) if (!lists.works.has(id)) lists.works.set(id, all.works.get(id) || null); }
    });
    return kept;
}
/** Moves each time another list is there. */
export const wvAdSeq = (): number => seq;
/** The lists whose works are all named, none past its time. */
export function wvAdListsNow(): Array<{ doi: string; day: string; works: WvCoWork[] }> {
    return wvAdThere() ? Array.from(lists.papers).filter(([, p]) => p.whole && p.refs.length > 0 && (WV_AD_KEEP_DAYS <= 0 || wvAkListFresh(p, Date.now()))).map(([doi, p]) => ({ doi, day: p.day, works: p.refs.map((id) => lists.works.get(id)).filter((w): w is WvCoWork => !!w) })) : [];
}
/** Did ADS say that it has no list of `doi`? */
export const wvAdNoList = (doi: string): boolean => { const p = lists.papers.get(doi); return !!p && !p.refs.length; };

/** Ask ADS for the lists of `dois`, `most` requests at most, while `may()`; kept when `disk()`. Returns how many were sent, a failed one too. */
export async function wvAdAskLists(dois: string[], most: number, may: () => boolean, disk: () => boolean): Promise<number> {
    const mine = era;
    let sent = 0;
    await wvAdListsReady();
    if (WV_AD_KEEP_DAYS > 0) for (const [d, p] of lists.papers) if (p.whole && !wvAkListFresh(p, Date.now())) lists.papers.delete(d);
    const on = (): boolean => sent < most && wvAdOn() && !wvAdHoldNow() && may(), get = (url: string): Promise<unknown> => { sent++; return ask(url); };
    const name = async (q: { dois: string[]; start: number }): Promise<void> => {
        while (on()) {
            const json = await get(WV_AD_URL.names(q.dois, q.start)), r = wvAdDocs(json), got = wvAdWorks(json);
            if (!r || !got) throw new Error("not a list");
            for (const w of got.works) lists.works.set(w.id, w);
            q.start += r.docs.length;
            if (r.docs.length && q.start < r.count) continue;
            for (const d of q.dois) { const p = lists.papers.get(d); if (p) { for (const id of p.refs) if (!lists.works.has(id)) lists.works.set(id, null); p.whole = true; } }
            open = open.filter((x) => x !== q);
            seq++;
            return;
        }
    };
    try {
        for (const q of open.slice()) await name(q);
        for (const g of wvAdGroups(dois.filter((d) => !lists.papers.has(d)))) {
            // The list without its works' names is of no use yet: both, or neither.
            if (sent + 2 > most || !on()) break;
            const l = wvAdLists(await get(WV_AD_URL.lists(g)), g), day = wvPpToday();
            if (!l) throw new Error("not a list");
            for (const [d, refs] of l) lists.papers.set(d, { refs, whole: !refs.length, day });
            const some = g.filter((d) => l.get(d)!.length > 0);
            if (!some.length) continue;
            const q = { dois: some, start: 0 };
            open.push(q);
            await name(q);
        }
    }
    catch (e) { Zotero.debug("[Weavero] NASA ADS gave no reference lists (" + wvCoWhy(e).text + ")"); }
    if (sent && mine === era && WV_AD_KEEP_DAYS > 0 && disk()) write(listsFile(), wvAkListsDoc(lists));
    return sent;
}

/** Every answer in memory forgotten: the built data is removed. */
export function wvAdForget(): void { era++; citing.clear(); looked.clear(); lists.papers.clear(); lists.works.clear(); open = []; kept = null; seq++; }
/** As when Zotero starts (the suite). */
export function wvAdDrop(): void { hold = null; left = null; wvAdForget(); }
