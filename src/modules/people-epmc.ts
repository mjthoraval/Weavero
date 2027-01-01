// Researchers: Europe PMC's publications beside OpenAlex's (srcmore140; the Weavero master 2026-12-22 18:33 to 18:35). A
// look-up the user clicked reads its list by the ORCID iD (people.ts _wvPeopleRefresh, `cache.epmc`); what is one work, what
// is a preprint of a listed one and what has a row of its own: lib/people-epmc.ts. Its abstracts are asked for by Look Up What
// Is Missing alone, for the works that have none anywhere; they stay in the cache, never written to an item nor exported.
//
// Mixed onto WeaveroPlugin.prototype after people.ts (index.ts).

import { wvCoWhy } from "../lib/cited-online";
import { wvLivePlugin } from "../lib/live";
import { wvPpCacheOf } from "../lib/people-asked";
import { WV_PP_EPMC_ABS, WvPpEpmcOn, WvPpEpmcWork, wvPpEpmcAbsOld, wvPpEpmcAbstracts, wvPpEpmcAbsUrl, wvPpEpmcJoin, wvPpEpmcPage, wvPpEpmcWork, wvPpEpmcWorks } from "../lib/people-epmc";
import { WvPpRecord, wvPpHiddenWorkMatch, wvPpToday } from "../lib/people-record";
import { WvPpCut, wvPpYearRead } from "../lib/people-rest";
import type { WvPpWork } from "../lib/people-sources";
import { WvPsNone, wvPsNoneKeep } from "../lib/people-srcstat";
import type { WvPpWorkRowLike } from "./people-ipane";

declare const Zotero: { debug(s: string): void };
const errText = (e: unknown): string => wvCoWhy(e).text;

/** What the page's cache keeps of it: its list, and the works it had no abstract of. */
export interface WvPpEpmcCache { works?: WvPpWork[]; epmc?: { date?: string; by?: string; works?: WvPpEpmcWork[] }; epmcabs?: WvPsNone }
/** What a publication's row has from it. `own`: the whole row (`url`: its page there, when it has no DOI). */
export interface WvPpEpmcRow { date: string; own?: boolean; pmid?: string; pre?: WvPpEpmcWork[]; at: string }
/** The view's memo of the matches (people.ts _wvPeopleWorksMatched); these works' own are under "<researcher> epmc". */
type Memo = Map<string, { key: string; inLib: Map<string, number[]> | null }> | null;
interface PeopleLike<R> {
    _wvPeopleCacheRead(id: string): Promise<WvPpEpmcCache | null>;
    _wvPeopleCacheWrite(id: string, cache: object): Promise<void>;
    _wvPeopleGetRec(id: string): WvPpRecord | null;
    _wvPeopleWorksMatched(memo: Memo, recId: string, works: WvPpWork[], date: string): Promise<Map<string, number[]>>;
    _wvPeopleWorkInfo(w: WvPpWork, ids: number[] | null): R;
    _wvPeopleWorksForget(id: string): void;
    _wvHostGet(url: string): Promise<unknown>;
}
const live = <R>() => wvLivePlugin() as unknown as PeopleLike<R> | null;

/** The requests of one click at most: 200 works; the next click asks for the rest. */
const ASKS = 8;
export interface WvPpEpmcAbsResult { asked: number; got: number; left: number; why: "" | "stopped" | "busy" | "failed" }

class _PeopleEpmcMixin {
    /** Europe PMC beside `works`, OpenAlex's shown: what it adds to each (`on`, by work id), and the rows of its own. `part`:
     *  OpenAlex has more works than were read: a row of the years not read whole, or without a year, may be
     *  among the others (`unread`, as people.ts _wvPeopleWorksByName). */
    async _wvPeopleEpmcRows<R extends WvPpWorkRowLike>(rec: WvPpRecord, cache: WvPpEpmcCache | null, works: WvPpWork[], memo: Memo, part?: WvPpCut | null): Promise<{ on: Map<string, WvPpEpmcRow>; rows: R[] }> {
        const on = new Map<string, WvPpEpmcRow>(), rows: R[] = [], from = (wvPpCacheOf(rec, cache) || {}).epmc, list = from && from.works;
        const P = live<R>() || (this as unknown as PeopleLike<R>);
        if (!from || !Array.isArray(list) || !list.length) return { on, rows };
        const date = String(from.date || "").slice(0, 10);
        const j = wvPpEpmcJoin(works, list, (doi) => wvPpHiddenWorkMatch(rec, { id: "epmc", doi }));
        const of = (x: WvPpEpmcOn, at: string): WvPpEpmcRow => ({ date, at, ...(x.pmid ? { pmid: x.pmid } : {}), ...(x.pre ? { pre: x.pre } : {}) });
        for (const [id, x] of j.on) on.set(id, of(x, x.at || ""));
        const own = j.extra.map((e) => ({ e, w: wvPpEpmcWork(e) }));
        // The Publications' one matcher: a paper saved since is matched again.
        const inLib = own.length ? await P._wvPeopleWorksMatched(memo, rec.id + " epmc", own.map(({ e, w }) => (e.pmid ? { ...w, pmid: e.pmid } : w)), own.map((x) => x.w.id).join(" ")) : new Map<string, number[]>();
        for (const { e, w } of own) {
            const at = e.src + "/" + e.id, ids = inLib.get(w.id) || null, r = P._wvPeopleWorkInfo(w, ids);
            r.noOa = true;
            if (part && !wvPpYearRead(w.year, part)) r.unread = part;
            r.epmc = { ...of({ pmid: e.pmid, pre: j.preOf.get(at) }, at), own: true };
            if (!r.url && !ids) r.url = wvPpEpmcPage(e);
            rows.push(r);
        }
        return { on, rows };
    }

    /** Ask Europe PMC for the abstracts of `ats` ("MED/100"), 25 a request: each to the works of OpenAlex it is joined to
     *  (`on`, _wvPeopleEpmcRows) or to its own work in the cache, while they have none, or one kept before it was kept
     *  whole (wvPpEpmcAbsOld; it stays until the new one is here). Those it has none of are not asked for again before WV_PS_OLD_DAYS. */
    async _wvPeopleEpmcAbsRead(id: string, ats: readonly string[], on: ReadonlyMap<string, WvPpEpmcRow>, stopped: () => boolean): Promise<WvPpEpmcAbsResult> {
        const res: WvPpEpmcAbsResult = { asked: 0, got: 0, left: ats.length, why: "" }, today = wvPpToday(), joined = new Set([...on.values()].map((x) => x.at));
        for (let k = 0; k < ats.length && k < ASKS * WV_PP_EPMC_ABS; k += WV_PP_EPMC_ABS) {
            if (stopped()) { res.why = "stopped"; break; }
            const part = ats.slice(k, k + WV_PP_EPMC_ABS), P = live() || (this as unknown as PeopleLike<unknown>);
            let texts: Map<string, string>;
            try {
                const json = await P._wvHostGet(wvPpEpmcAbsUrl(part.map((a) => ({ src: a.split("/")[0], id: a.slice(a.indexOf("/") + 1) }))));
                if (!wvPpEpmcWorks(json)) throw new Error("unexpected answer");
                texts = wvPpEpmcAbstracts(json);
            }
            catch (e) {
                res.why = /\bHTTP (429|503)\b/.test(errText(e)) ? "busy" : "failed";
                Zotero.debug("[Weavero] people Europe PMC abstracts: " + errText(e));
                break;
            }
            const cur = await P._wvPeopleCacheRead(id);
            // The researcher deleted meanwhile: nothing to keep.
            if (!cur || !P._wvPeopleGetRec(id)) { res.why = "stopped"; break; }
            const text = (at: string | undefined) => (at && part.includes(at) ? texts.get(at) : undefined);
            const works = (cur.works || []).map((w) => { const t = w && (!w.abstract || wvPpEpmcAbsOld(w)) ? text(on.get(w.id)?.at) : undefined; return t ? { ...w, abstract: t, absSrc: "epmc" as const, absDate: today, absWhole: true } : w; });
            // A joined work's abstract is kept once, with OpenAlex's work.
            const list = ((cur.epmc && cur.epmc.works) || []).map((e) => { const at = e.src + "/" + e.id, t = !(e.abs && e.absWhole) && !joined.has(at) ? text(at) : undefined; return t ? { ...e, abs: t, absDate: today, absWhole: true } : e; });
            await P._wvPeopleCacheWrite(id, { ...cur, works, epmc: { ...cur.epmc, works: list }, epmcabs: wvPsNoneKeep(cur.epmcabs, part.filter((a) => !texts.has(a)), texts, today) });
            res.asked += part.length; res.left -= part.length; res.got += part.filter((a) => texts.has(a)).length;
        }
        if (res.asked) (live() || (this as unknown as PeopleLike<unknown>))._wvPeopleWorksForget(id);
        return res;
    }
}

const _epmcDescriptors: PropertyDescriptorMap = Object.getOwnPropertyDescriptors(_PeopleEpmcMixin.prototype);
delete (_epmcDescriptors as { constructor?: unknown }).constructor;
export const peopleEpmcMethods = _epmcDescriptors;
