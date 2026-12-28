// Researchers: the rest of a list of publications OpenAlex gives in pages (worksall141; MJT 2026-12-23 11:42: "It sounds
// unlikely that I got all publications before that date"). A look-up reads the newest 600 (people.ts _wvPeopleRefresh); this
// file reads the others, after a look-up the user clicked for one researcher and on "Read the Rest", never for the many of a
// Build, and says on the page how far a list was read (lib/people-rest.ts):
//
//   - page after page, each kept as it comes and shown in the list on the page, which stays where it is under the pointer;
//   - Stop, Escape, OpenAlex turned off in Settings or the page left end it; so does a refusal (its free daily budget is
//     shared by everyone on one network). What was read stays, and the next time starts at the oldest year read;
//   - at most WV_PP_WORKS_MAX works of one researcher;
//   - a profile of theirs the list was never read by (added or restored since the look-up) is read first, from its newest work:
//     the list knows how far each profile was read (worksall141b).
//
// The same line and button for the two other lists a look-up reads in part (awardscut141, lib/people-part.ts): the grants
// OpenAlex says they hold, on the Grants tab, and Europe PMC's publications, beside OpenAlex's line. Their rest is read on the
// button alone.
//
// Mixed onto WeaveroPlugin.prototype after people.ts (index.ts).

import { wvCoWhy } from "../lib/cited-online";
import { wvHtmlEl } from "../lib/dom";
import { wvHoldTime } from "../lib/host-hold";
import { wvAccelAny } from "../lib/keys";
import { wvStr } from "../lib/l10n";
import { wvListen } from "../lib/listen";
import { wvLivePlugin } from "../lib/live";
import { wvNetOn } from "../lib/net-gate";
import { wvPpCacheOf } from "../lib/people-asked";
import { WvPpPaperGrant, wvPpGrantsFromAwards, wvPpGrantsOfWorks } from "../lib/people-grants";
import { wvGhAwards } from "../lib/people-holder";
import { WV_PP_AWARDS_MAX, WV_PP_AWARDS_PAGE, WV_PP_EPMC_MAX, WvPpAwards, WvPpEpmcList, wvPpAwardsCut, wvPpAwardsJoin, wvPpAwardsNext, wvPpAwardsRead, wvPpEpmcCut, wvPpEpmcMore, wvPpEpmcUpto } from "../lib/people-part";
import { WvPpRecord, wvPpIds, wvPpLiveLines, wvPpMerge, wvPpToday } from "../lib/people-record";
import { WV_PP_WORKS_MAX, WV_PP_WORKS_PAGE, WV_PP_YEAR_NONE, WvPpCut, wvPpCutOf, wvPpGrantsOver, wvPpReach, wvPpWalkLeft, wvPpWalkNext, wvPpWalkSplit, wvPpWorksRest } from "../lib/people-rest";
import { wvReadable } from "../lib/answers";
import { WV_PP_API, WvPpWork, wvPpKeepAbstracts, wvPpWorks, wvPpWorksCount, wvPpWorksHidden } from "../lib/people-sources";
import { wvMainWins } from "../lib/windows";
import { wvPpPaperGrantsSet } from "./people-grants";
import { wvPpEpmcListUrl } from "../lib/people-epmc";
import { wvPpPlacesSet } from "./people-places";
import { wvPpPopOf } from "./people-popwin";

declare const Zotero: { debug(s: string): void; locale?: string };

/** OpenAlex's profiles asked for at once, as the look-up (people.ts MAX_PROFILES). */
const MAX_PROFILES = 3;
/** The file is written every so many pages, and at the end. */
const WRITE_EVERY = 5;
/** The list grows on the page at most this often (ms). */
const SHOW_EVERY = 1500;

interface Cache { works?: WvPpWork[]; worksCount?: number; worksFrom?: number; worksBy?: string[]; worksBack?: Record<string, number>; worksDate?: string; grants?: WvPpPaperGrant[]; awards?: WvPpAwards; epmc?: WvPpEpmcList }
/** The lists read in part: OpenAlex's publications, its grants, Europe PMC's publications. */
export type WvPpRestKind = "works" | "grants" | "epmc";
const KINDS: readonly WvPpRestKind[] = ["works", "grants", "epmc"];
const SOURCE: Record<WvPpRestKind, "openalex" | "epmc"> = { works: "openalex", grants: "openalex", epmc: "epmc" };
const MOST: Record<WvPpRestKind, number> = { works: WV_PP_WORKS_MAX, grants: WV_PP_AWARDS_MAX, epmc: WV_PP_EPMC_MAX };
const keyOf = (id: string, kind: WvPpRestKind) => (kind === "works" ? id : id + " " + kind);
/** How far each list of `cache` was read, as the record stands now. */
export function wvPpCutsOf(rec: WvPpRecord, cache: Cache | null): Record<WvPpRestKind, WvPpCut | null> {
    const c = wvPpCacheOf(rec, cache);
    return { works: wvPpCutOf(c), grants: wvPpAwardsCut(c && c.awards, { openalex: wvPpIds(rec, "openalex"), orcid: wvPpIds(rec, "orcid") }), epmc: wvPpEpmcCut(c && c.epmc) };
}
/** What was read of OpenAlex's list, for a tooltip or a screen reader. */
export const wvPpCutSay = (cut: WvPpCut): string => cut.total ? wvStr("weavero-people-scope-listed", { total: cut.total, read: cut.read, year: String(cut.from) }, null) : wvStr("weavero-people-read-open", { kind: cut.lack ? "lack" : "works", read: cut.read }, null);
/** An answer of OpenAlex's that is a list; else an error, as one that did not come. */
const resultsOf = (a: unknown): unknown[] => { const r = (a as { results?: unknown }).results; if (!Array.isArray(r)) throw new Error("unexpected answer"); return r; };
/** The reading of one researcher's list: `read` of `total`, and `why` it ended before its end. `halt` ends the wait for a page. */
interface Rest { busy: boolean; stop: boolean; read: number; total: number; why: "" | "stopped" | "failed"; msg?: string; halt?: () => void }
/** `start`: the oldest year read (the look-up's, else the kept list's); `fresh`: the newer years were read just now; `page`: begun
 *  from the page, which ends it when it is left. */
export interface WvPpRestAsk { start?: number; fresh?: boolean; page?: boolean }
/** The Publications' box on a page, with what makes its list grow in place (people.ts _wvPeopleRenderWorks). */
/** `_wvWorksLate`: more was read while it was still being made. */
export type WvPpWorksBox = HTMLElement & { _wvWorksMore?: () => Promise<void>; _wvWorksLate?: boolean };

interface RestHost {
    _wvPpRest?: Map<string, Rest>;
    _wvDestroyed?: boolean;
    _wvPeopleGetRec(id: string): WvPpRecord | null;
    _wvPeopleCacheRead(id: string): Promise<Cache | null>;
    _wvPeopleCacheWrite(id: string, doc: object): Promise<void>;
    _wvPeopleCacheHold(id: string, doc: object): void;
    _wvPeopleGrantsSaid(rec: WvPpRecord, named: readonly WvPpPaperGrant[]): Promise<WvPpPaperGrant[]>;
    _wvPeopleRootOf(win: Window): HTMLElement | null;
    _wvPeopleTabOf(win: Window): { id: string } | null;
    _wvPeopleViewOf(win: Window): { sel?: string | null; src?: unknown } | null;
    _wvPeopleRenderAll(): void;
    _wvPeopleWorksForget(id: string): void;
    _wvPeopleSave(recs: WvPpRecord[]): Promise<unknown>;
    _wvHostGet(url: string): Promise<unknown>;
    _wvOaGet(url: string): Promise<unknown>;
    _wvOaHoldNow(): { kind: "budget" | "key"; keyed: boolean; until: number } | null;
    _wvOaLimitText(kind: string, keyed: boolean): string;
    _wvWireTag(): string;
}
type RestLive = RestHost & _PeopleRestMixin;
const live = (): RestLive | null => wvLivePlugin() as unknown as RestLive | null;
const say = (s: string) => Zotero.debug("[Weavero] people rest: " + s);

export const WV_PP_REST_CSS = `
.wv-pp-wread { display: flex; align-items: center; flex-wrap: wrap; gap: 2px 8px; flex: 0 1 auto; min-width: 0; line-height: 1.25; color: var(--fill-secondary, GrayText); }
.wv-pp-wread[hidden] { display: none; }
.wv-pp-wread > .wv-pp-wread-text { min-width: 0; font-variant-numeric: tabular-nums; }
.wv-pp-wread > .wv-pp-vbtn { flex: none; margin: 0; }
/* Not a wide page: two short lines, as the figures beside it, and its button beside them; the search field keeps its room. */
@container (max-width: 900px) {
  .wv-pp-wtools .wv-pp-wread { flex-wrap: nowrap; }
  .wv-pp-wtools .wv-pp-wread > .wv-pp-wread-text { max-width: 18em; }
}
.wv-pp-sectitle > .wv-pp-wread { font-weight: normal; font-size: 0.92em; margin-inline-start: 12px; }
/* On the Grants tab: over its table. */
.wv-pp-sec > .wv-pp-wread { margin-top: 4px; }
`;

class _PeopleRestMixin {
    /** The page of researcher `id` is on screen, or a tab away, in some main window. */
    _wvPeopleRestShown(id: string): boolean {
        const P = this as unknown as RestLive;
        return wvMainWins().some((w: Window) => { const v = P._wvPeopleViewOf(w); return !!v && v.sel === id && !!P._wvPeopleRootOf(w); });
    }

    /** The reading of `id`'s list now, or how the last one ended. */
    _wvPeopleRestOf(id: string, kind: WvPpRestKind = "works"): Rest | null { const m = (this as unknown as RestLive)._wvPpRest; return (m && m.get(keyOf(id, kind))) || null; }

    /** The user ends it, or a new look-up takes its place. No `kind`: every list of theirs. */
    _wvPeopleRestStop(id: string, kind?: WvPpRestKind) {
        for (const k of kind ? [kind] : KINDS) {
            const st = this._wvPeopleRestOf(id, k);
            if (!st || !st.busy) continue;
            st.stop = true;
            st.why = "stopped";
            if (st.halt) st.halt();
        }
    }

    /** "Read the Rest" of a list. */
    _wvPeopleRestGo(id: string, kind: WvPpRestKind): Promise<void> {
        return kind === "works" ? this._wvPeopleRestRead(id, { page: true }) : this._wvPeopleRestPart(id, kind);
    }

    /** The rest of the grants OpenAlex says they hold, or of Europe PMC's publications, on the user's click: page after page,
     *  until the source has no more. Ends as the publications' (_wvPeopleRestRead), what was read kept. */
    async _wvPeopleRestPart(id: string, kind: "grants" | "epmc"): Promise<void> {
        const P = (live() || this) as unknown as RestLive;
        const cutNow = async () => { const r = P._wvPeopleGetRec(id); return r ? wvPpCutsOf(r, await P._wvPeopleCacheRead(id))[kind] : null; };
        const cut = await cutNow(), was = this._wvPeopleRestOf(id, kind);
        if (!cut || cut.max || (was && was.busy) || !wvNetOn(SOURCE[kind]) || !this._wvPeopleRestShown(id)) return;
        const st: Rest = { busy: true, stop: false, read: cut.read, total: Math.max(cut.read, cut.total), why: "" };
        (P._wvPpRest || (P._wvPpRest = new Map())).set(keyOf(id, kind), st);
        const halted = new Promise<null>((r) => { st.halt = () => r(null); });
        const idsOf = () => { const r = P._wvPeopleGetRec(id); return r ? [...wvPpIds(r, "openalex"), ...wvPpIds(r, "orcid")].join() : ""; }, ids = idsOf();
        const stopped = () => st.stop || !live() || !!P._wvDestroyed || !wvNetOn(SOURCE[kind]) || idsOf() !== ids || !this._wvPeopleRestShown(id);
        /** One answer; null once it is to end. */
        const get = async (ask: () => Promise<unknown>): Promise<unknown> => {
            if (stopped()) return null;
            const asked = ask();
            // Its failure after Stop is nobody's.
            asked.catch(() => {});
            const a = await Promise.race([asked, halted]);
            return stopped() ? null : wvReadable(a);
        };
        P._wvPeopleRestDraw(id);
        try {
            if (kind === "grants") await this._wvPeopleRestGrants(id, st, get);
            else await this._wvPeopleRestEpmc(id, st, get);
        }
        catch (e) { st.why = "failed"; say(kind + " stopped by a failure: " + wvCoWhy(e).text); }
        finally {
            st.busy = false;
            if (kind === "epmc") await P._wvPeopleRestShow(id);
            P._wvPeopleRestDraw(id);
        }
    }

    /** The grants, asked again from the first page: a grant found by their profile and by their iD is told so only with both lists
     *  there, and the look-up's page may be of another day. They become lines of the record, as a look-up's (people.ts). */
    async _wvPeopleRestGrants(id: string, st: Rest, get: (ask: () => Promise<unknown>) => Promise<unknown>): Promise<void> {
        const P = (live() || this) as unknown as RestLive;
        const kept = (await P._wvPeopleCacheRead(id) || {}).awards;
        if (!kept) return;
        const { oa, orcid } = kept, urls: Array<((page: number) => string) | null> = [
            oa.length ? (page) => WV_PP_API.openalexAwards(oa, page) : null, orcid ? (page) => WV_PP_API.openalexAwardsByOrcid(orcid, page) : null];
        const pages: unknown[][] = [[], []];
        let failure: unknown = null;
        try {
            for (const [k, url] of urls.entries()) for (let page = 1; url && page <= WV_PP_AWARDS_MAX / WV_PP_AWARDS_PAGE; page++) {
                const a = await get(() => P._wvOaGet(url(page)));
                if (!a) break;
                const n = resultsOf(a).length;
                pages[k].push(a);
                const j = wvPpAwardsJoin(pages[k]);
                if (!j || j.whole || !n) break;
                st.read = Math.max(st.read, j.results.length); st.total = Math.max(st.total, st.read, j.meta.count);
                P._wvPeopleRestDraw(id);
            }
        }
        catch (e) { failure = e; }
        // What came before a refusal or Stop is kept; of a profile or an iD the user rejected meanwhile, nothing: whose grants the
        // pages hold cannot be told apart.
        const rec = P._wvPeopleGetRec(id), theirs = (fact: string, x: string) => !!rec && wvPpIds(rec, fact).includes(x);
        if (oa.some((x) => !theirs("openalex", x)) || (orcid && !theirs("orcid", orcid))) return;
        const [byProfile, byOrcid] = pages.map(wvPpAwardsJoin), now = wvPpAwardsRead([byProfile, byOrcid], { date: wvPpToday(), oa, orcid });
        if (rec && now && live() && !P._wvDestroyed) {
            const held = wvPpLiveLines(rec).filter((l) => l.fact === "grant" && l.source !== "openalex" && l.source !== "anr");
            wvPpMerge(rec, wvPpGrantsFromAwards(wvGhAwards(byProfile, byOrcid, rec, [], orcid || undefined), held), wvPpToday());
            const cur = await P._wvPeopleCacheRead(id) || {}, next = { ...cur, awards: wvPpAwardsNext(cur.awards, now) };
            await P._wvPeopleCacheWrite(id, next);
            wvPpPaperGrantsSet(id, next);
            await P._wvPeopleSave([rec]);
        }
        if (failure) throw failure;
    }

    /** Europe PMC's older publications, by year: no page number of its own to keep between two days. */
    async _wvPeopleRestEpmc(id: string, st: Rest, get: (ask: () => Promise<unknown>) => Promise<unknown>): Promise<void> {
        const P = (live() || this) as unknown as RestLive;
        for (;;) {
            const e = (await P._wvPeopleCacheRead(id) || {}).epmc, cut = wvPpEpmcCut(e);
            if (!e || !e.by || !cut || cut.max) return;
            const a = await get(() => P._wvHostGet(wvPpEpmcListUrl(e.by!, wvPpEpmcUpto(cut.from))));
            if (!a) return;
            const cur = await P._wvPeopleCacheRead(id) || {}, epmc = wvPpEpmcMore(cur.epmc || e, a);
            if (!epmc) throw new Error("unexpected answer");
            await P._wvPeopleCacheWrite(id, { ...cur, epmc });
            st.read = (epmc.works || []).length;
            P._wvPeopleRestDraw(id);
            // More works in two years than one answer holds: no older year to go on from.
            if (epmc.from === cut.from) return;
            await P._wvPeopleRestShow(id);
        }
    }

    /** Read the works of researcher `id` that the kept list lacks, page after page, until OpenAlex has no more: of each profile the
     *  years before those read, all of them of one never read. Ends with what was read kept, whatever ended it. */
    async _wvPeopleRestRead(id: string, ask: WvPpRestAsk = {}): Promise<void> {
        const P = (live() || this) as unknown as RestLive;
        const idsOf = () => { const r = P._wvPeopleGetRec(id); return r ? wvPpIds(r, "openalex") : []; };
        const oa = idsOf();
        /** What is to be read now; null: nothing, or as many as Weavero reads are there. */
        const next = async () => {
            const r = P._wvPeopleGetRec(id), c = await P._wvPeopleCacheRead(id), cut = r && wvPpCutOf(wvPpCacheOf(r, c));
            return c && cut && !cut.max ? wvPpWalkNext(c, oa, MAX_PROFILES) : null;
        };
        // After a look-up: from where it stopped, by the profiles it asked; then the others read before, again from their newest.
        const plan: Array<{ who: string[]; start: number }> = ask.start && ask.start !== WV_PP_YEAR_NONE ? [{ who: oa.slice(0, MAX_PROFILES), start: ask.start }] : [];
        if (ask.fresh && oa.length > MAX_PROFILES) {
            const more = oa.slice(MAX_PROFILES), reach = wvPpReach(await P._wvPeopleCacheRead(id) || {}, more), again = more.filter((_x, i) => reach[i] !== WV_PP_YEAR_NONE);
            for (let i = 0; i < again.length; i += MAX_PROFILES) plan.push({ who: again.slice(i, i + MAX_PROFILES), start: WV_PP_YEAR_NONE });
        }
        let walk = plan.shift() || await next();
        const was = this._wvPeopleRestOf(id);
        if (!oa.length || !walk || (was && was.busy) || !wvNetOn("openalex") || (ask.page && !this._wvPeopleRestShown(id))) return;
        const st: Rest = { busy: true, stop: false, read: 0, total: 0, why: "" };
        (P._wvPpRest || (P._wvPpRest = new Map())).set(id, st);
        const halted = new Promise<null>((r) => { st.halt = () => r(null); });
        const stopped = () => st.stop || !live() || !!P._wvDestroyed || !wvNetOn("openalex") || idsOf().join() !== oa.join() || (!!ask.page && !this._wvPeopleRestShown(id));
        const at = { unwritten: 0, shown: Date.now(), last: Promise.resolve() };
        // Ended with more to ask for (the source off, the page left, a profile changed): stopped, as by Stop.
        const over = () => { if (!stopped()) return false; st.why = "stopped"; return true; };
        /** One page, null once the reading is to end. */
        const get = async (url: string): Promise<unknown> => {
            if (over()) return null;
            const asked = P._wvOaGet(url);
            // Its failure after Stop is nobody's.
            asked.catch(() => {});
            const w = await Promise.race([asked, halted]);
            return over() ? null : wvReadable(w);
        };
        try {
            // Each walk read to its end leaves less to read; the profiles are few.
            for (let n = 0, fresh = !!ask.fresh; walk && n <= 2 * oa.length + 1; n++) {
                // The last of what the look-up began: every year of it was read just now.
                const last = fresh && !plan.length;
                walk = await this._wvPeopleRestWalk(id, st, walk, get, at, last) ? plan.shift() || await next() : null;
                if (last) fresh = false;
            }
        }
        catch (e) { st.why = "failed"; say("stopped by a failure: " + wvCoWhy(e).text); }
        finally {
            st.busy = false;
            try { await this._wvPeopleRestEnd(id, at.unwritten > 0); } catch (e) { say("err: " + wvCoWhy(e).text); }
            await at.last;
            await P._wvPeopleRestShow(id);
            P._wvPeopleRestDraw(id);
        }
    }

    /** The works by the profiles `who` of the years up to `start`, page after page into the kept list. True: read to their end. */
    async _wvPeopleRestWalk(id: string, st: Rest, o: { who: string[]; start: number }, get: (url: string) => Promise<unknown>, at: { unwritten: number; shown: number; last: Promise<void> }, fresh: boolean): Promise<boolean> {
        const P = (live() || this) as unknown as RestLive, { who, start } = o, walk: WvPpWork[] = [];
        let hidden = 0, seen = 0, ended = false, left = 0;
        // How many works are kept without this reading: the limit counts them all.
        const first = await P._wvPeopleCacheRead(id) || {}, newer = wvPpWalkSplit(first, who, start).out.length;
        st.read = newer; st.total = Math.max(newer, Number(first.worksCount) || 0);
        P._wvPeopleRestDraw(id);
        for (let page = 1; !ended && newer + walk.length < WV_PP_WORKS_MAX; page++) {
            const w = await get(WV_PP_API.openalexWorks(who, page, start === WV_PP_YEAR_NONE ? undefined : start));
            if (!w) break;
            const results = resultsOf(w).length, all = wvPpWorksCount(w);
            seen += results;
            hidden += wvPpWorksHidden(w);
            // An answer without its count: the last one when it is not a full page.
            ended = all ? seen >= all : results < WV_PP_WORKS_PAGE;
            const cur = await P._wvPeopleCacheRead(id) || {}, count = Math.max(0, all - hidden);
            if (page === 1) left = wvPpWalkLeft(cur, who, start, count);
            walk.push(...wvPpKeepAbstracts(wvPpWorks(w, who), cur.works));
            const now = wvPpWorksRest(cur, walk, { who, start, count, ended, left });
            const next: Cache = { ...cur, ...now, grants: wvPpGrantsOver([...(cur.grants || []), ...wvPpGrantsOfWorks([w], now.worksBy)], now.works, now.worksBy) };
            // Every year of it was read just now: it bears the look-up's day.
            if (ended && fresh && !now.worksFrom) delete next.worksDate;
            st.read = now.worksFrom || ended ? Math.min(now.works.length, newer + walk.length) : newer + walk.length;
            st.total = Math.max(st.read, newer + count);
            if (++at.unwritten >= WRITE_EVERY || ended) { at.unwritten = 0; await P._wvPeopleCacheWrite(id, next); }
            else P._wvPeopleCacheHold(id, next);
            P._wvPeopleRestDraw(id);
            if (Date.now() - at.shown > SHOW_EVERY) { at.shown = Date.now(); at.last = at.last.then(() => P._wvPeopleRestShow(id)); }
            // An answer that gives nothing more, though its count says otherwise.
            if (!results) break;
        }
        return ended;
    }

    /** The end of a reading: the file written when some pages were not (`write`), and what the page shows of the whole list
     *  besides the publications -- the grants, the places -- read again. */
    async _wvPeopleRestEnd(id: string, write: boolean): Promise<void> {
        const P = (live() || this) as unknown as RestLive, rec = P._wvPeopleGetRec(id), cache = await P._wvPeopleCacheRead(id);
        if (!rec || !cache) return;
        const grants = await P._wvPeopleGrantsSaid(rec, cache.grants || []);
        const cur = { ...(await P._wvPeopleCacheRead(id) || cache), grants };
        if (write || JSON.stringify(grants) !== JSON.stringify(cache.grants || [])) await P._wvPeopleCacheWrite(id, cur);
        wvPpPaperGrantsSet(id, cur);
        wvPpPlacesSet(rec, cur);
    }

    /** What was read since shown on the pages of `id`: the list grows where it stands; a page that shows something else of
     *  the researcher (the Data Sources) is drawn again. */
    async _wvPeopleRestShow(id: string): Promise<void> {
        const P = (live() || this) as unknown as RestLive;
        let other = false;
        for (const m of wvMainWins() as Window[]) {
            const v = P._wvPeopleViewOf(m);
            if (!v || v.sel !== id) continue;
            if (v.src) other = true;
            for (const w of [m, wvPpPopOf(m)]) {
                // Two while a page takes the place of another (people.ts _wvPeopleWorksHold).
                for (const box of w ? Array.from(w.document.querySelectorAll<WvPpWorksBox>("[data-wv-pp-record='" + id + "'] .wv-pp-works")) : []) {
                    if (!box._wvWorksMore) { box._wvWorksLate = true; continue; }
                    try { await box._wvWorksMore(); } catch (e) { say("draw err: " + wvCoWhy(e).text); }
                }
            }
        }
        if (other) P._wvPeopleRenderAll();
    }

    /** The line's place on the page, last in `host`: how far the list was read, one button. Empty while there is nothing to
     *  say; `cut`: what the kept list says. */
    _wvPeopleRestLine(win: Window, host: HTMLElement, id: string, cut: WvPpCut | null, kind: WvPpRestKind = "works"): HTMLElement {
        const el = wvHtmlEl(win.document, "div", "wv-pp-wread", undefined, host) as HTMLElement;
        el.setAttribute(kind === "works" ? "data-wv-pp-read" : "data-wv-pp-readof", keyOf(id, kind));
        el.setAttribute("role", "status");
        this._wvPeopleRestFill(win, el, id, cut, kind);
        const P = this as unknown as RestLive;
        // Escape on the page ends the reading, when nothing else on it took the key.
        wvListen(win, "lazy:peopleRestEscape", "keydown", (e: KeyboardEvent) => {
            if (e.key !== "Escape" || e.defaultPrevented || e.altKey || e.shiftKey || wvAccelAny(e)) return;
            const lp = live(), t = e.target as Element | null;
            for (const at of lp ? win.document.querySelectorAll<HTMLElement>("[data-wv-pp-readstate='busy']") : []) {
                const [who, kind] = String(at.getAttribute("data-wv-pp-read") || at.getAttribute("data-wv-pp-readof")).split(" "), root = at.closest(".wv-pp-root");
                if (!lp || !at.getClientRects().length || (t && t !== win.document.body && t !== win.document.documentElement && root && !root.contains(t))) continue;
                lp._wvPeopleRestStop(who, (kind || "works") as WvPpRestKind);
            }
        }, false, P._wvWireTag());
        return el;
    }

    /** The line written: its words, then Stop while it reads, else Read the Rest. */
    _wvPeopleRestFill(win: Window, el: HTMLElement, id: string, cut: WvPpCut | null, kind: WvPpRestKind = "works") {
        const P = this as unknown as RestLive, doc = win.document, st = this._wvPeopleRestOf(id, kind), on = wvNetOn(SOURCE[kind]);
        const busy = !!(st && st.busy), act = busy ? "stop" : cut && !cut.max && on ? "rest" : "";
        const hadFocus = el.contains(doc.activeElement);
        const words: string[] = [], tips: string[] = [];
        if (busy && st) words.push(wvStr("weavero-people-read-busy", { kind, read: st.read, total: st.total }, null));
        else if (cut) {
            const year = cut.from ? String(cut.from) : "none", open = cut.lack ? "lack" : kind;
            words.push(cut.total ? wvStr("weavero-people-read-cut", { kind, read: cut.read, total: cut.total, year }, null) : wvStr("weavero-people-read-open", { kind: open, read: cut.read }, null));
            tips.push(cut.total ? wvStr("weavero-people-read-tip", { kind, year }, null) : wvStr("weavero-people-read-open-tip", { kind: open }, null));
            // OpenAlex refusing, whoever asked: until when; the rest of it (where a key goes) in the tooltip.
            const h = SOURCE[kind] === "openalex" ? P._wvOaHoldNow() : null;
            if (cut.max) words.push(wvStr("weavero-people-read-why", { why: "max", max: MOST[kind], time: "" }, null));
            else if (!on) words.push(wvStr("weavero-people-read-why", { why: kind === "epmc" ? "offepmc" : "off", max: 0, time: "" }, null));
            else if (h) {
                words.push(h.kind === "key" ? P._wvOaLimitText("key", h.keyed) : wvStr("weavero-people-read-why", { why: "limit", max: 0, time: wvHoldTime(h.until, Date.now(), String(Zotero.locale || "en-US")) }, null));
                if (h.kind !== "key") tips.push(P._wvOaLimitText(h.kind, h.keyed));
            }
            else if (st && st.why === "failed") words.push(wvStr("weavero-people-read-why", { why: "failed", max: 0, time: "" }, null));
        }
        el.hidden = !words.length;
        el.setAttribute("data-wv-pp-readstate", busy ? "busy" : cut ? "cut" : "");
        // The count of a reading under way would be read out at every page.
        el.setAttribute("aria-live", busy ? "off" : "polite");
        if (tips.length) el.setAttribute("title", tips.join("\n")); else el.removeAttribute("title");
        let text = el.querySelector<HTMLElement>(":scope > .wv-pp-wread-text");
        if (!text) text = wvHtmlEl(doc, "span", "wv-pp-wread-text", undefined, el) as HTMLElement;
        const line = words.join(" · ");
        if (text.textContent !== line) text.textContent = line;
        let b = el.querySelector<HTMLButtonElement>(":scope > button");
        if (b && b.getAttribute("data-wv-pp-readact") !== act) { b.remove(); b = null; }
        if (act && !b) {
            b = wvHtmlEl(doc, "button", "wv-pp-vbtn", wvStr(act === "stop" ? "weavero-people-build-stop" : "weavero-people-read-rest", null, null), el) as HTMLButtonElement;
            b.type = "button";
            b.setAttribute("data-wv-pp-readact", act);
            b.setAttribute("data-wv-pp-focus", kind + "-read");
            b.addEventListener("click", (e) => {
                e.stopPropagation();
                const lp = live();
                if (!lp) return;
                if (act === "stop") lp._wvPeopleRestStop(id, kind);
                else lp._wvPeopleRestGo(id, kind).catch((er: unknown) => say("err: " + wvCoWhy(er).text));
            });
            // The button used became the other one: the keyboard stays on it.
            if (hadFocus) b.focus({ preventScroll: true });
        }
    }

    /** Every line of `id` written again, in place. */
    _wvPeopleRestDraw(id: string) {
        const P = (live() || this) as unknown as RestLive;
        P._wvPeopleCacheRead(id).then((cache) => {
            const lp = live(), rec = lp && lp._wvPeopleGetRec(id);
            if (!lp || !rec) return;
            const cuts = wvPpCutsOf(rec, cache);
            for (const m of wvMainWins() as Window[]) for (const w of [m, wvPpPopOf(m)]) {
                if (!w) continue;
                for (const kind of KINDS) for (const el of Array.from(w.document.querySelectorAll<HTMLElement>("[data-wv-pp-read" + (kind === "works" ? "" : "of") + "='" + keyOf(id, kind) + "']"))) lp._wvPeopleRestFill(w, el, id, cuts[kind], kind);
            }
        }).catch(() => {});
    }
}

const _restDescriptors: PropertyDescriptorMap = Object.getOwnPropertyDescriptors(_PeopleRestMixin.prototype);
delete (_restDescriptors as { constructor?: unknown }).constructor;
export const peopleRestMethods = _restDescriptors;
