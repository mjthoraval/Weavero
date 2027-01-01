// Module: NASA ADS in Citing Papers (ads150): when it is asked about a paper (ads.ts asks), and its words in the section's last line.
// cited-by.ts draws, and joins ADS's works to its list; it hands over what this needs of a paper (WvCaCtx).

import type { WvCoWork } from "../lib/cited-online";
import type { WvCbWork } from "../lib/ref-citedby";
import { wvNetOn } from "../lib/net-gate";
import { wvAdAskCiting, wvAdCitingOf, wvAdHoldNow, wvAdKeptLook, wvAdOn } from "./ads";
import type { WvAdSide } from "./ads";
import type { WvRefsHit } from "./refs";
import { wvStr } from "../lib/l10n";
import { wvAdBibcode } from "../lib/ads";
import { wvNetName } from "../lib/net-sources";
import { wvTimeout } from "../lib/timers";
import { wvLivePlugin } from "../lib/live";

/** OpenAlex's side of the paper, as far as it is read here. */
interface CaOnline { state: string; started: boolean; unknown: boolean; count: number; works: WvCoWork[] }
export interface WvCaCtx extends WvAdSide {
    doi: string; st: CaOnline | undefined;
    /** "Ask OpenAlex for citing papers automatically": the same for ADS. */
    auto: boolean;
    /** Citing Papers is on. */
    on: boolean;
    /** The libraries' state; "" while they are not read. */
    libKey: string;
}

/** May ADS be asked about the paper by itself: once OpenAlex has answered, or is off. Its works are looked up again when the libraries changed. */
export function wvCaMay(c: WvCaCtx): boolean {
    const ad = wvAdCitingOf(c.doi);
    if (ad && ad.works.length && c.libKey && !ad.matching && ad.mkey !== c.libKey) {
        const hits = new Map<string, WvRefsHit>();
        ad.matching = true;
        c.match(ad.works, hits).then((key) => { ad.mkey = key; ad.hits = hits; ad.rev++; }, (e) => { ad.mkey = c.libKey; Zotero.logError(e as Error); })
            .finally(() => { ad.matching = false; c.moved(); });
    }
    if (!ad && wvAdKeptLook(c.doi, c)) return false;
    if (!c.doi || ad || !c.on || !c.auto || !wvAdOn() || wvAdHoldNow()) return false;
    return !wvNetOn("openalex") || !!(c.st && c.st.state !== "busy" && (c.st.started || c.st.unknown));
}
/** Is ADS being asked about the paper? */
export const wvCaBusy = (doi: string): boolean => { const ad = wvAdCitingOf(doi); return !!ad && ad.state === "busy"; };
/** `again`: with "Ask Again" of the last line. */
export function wvCaGo(c: WvCaCtx, again = false): void {
    void wvAdAskCiting(c.doi, { count: c.st && c.st.started ? c.st.count : -1, works: c.st ? c.st.works : [] }, c, again).catch((e) => Zotero.logError(e as Error));
}
/** What the Connections section and window need of cited-by.ts. */
export interface WvCaHost { _wvCbAds(item: Zotero.Item): WvCaCtx; _wvCbModel(item: Zotero.Item, works: WvCbWork[]): unknown; _wvCbWorksOf(item: Zotero.Item): WvCbWork[] | null }
/** Asked a moment later: that draws again who calls this while it draws. */
export function wvCaSoon(item: Zotero.Item, again = false): void {
    wvTimeout(() => { const lp = wvLivePlugin() as unknown as WvCaHost | null; if (lp) wvCaGo(lp._wvCbAds(item), again); }, 0);
}
/** Citing Papers' own asking, for the Connections section and window: true when ADS is asked now, or was and has not answered. For the one
 *  paper they show, never for several. */
export function wvCaAsk(P: WvCaHost, item: Zotero.Item): boolean {
    const c = P._wvCbAds(item);
    if (!wvCaMay(c)) return wvCaBusy(c.doi);
    wvCaSoon(item);
    return true;
}
/** With nothing to ask of OpenAlex: ADS asked by a press, where it is not by itself, or again once it did not answer. */
export function wvCaAct<L extends { act: string; text: string }>(c: WvCaCtx, line: L): L | (L & { act: "ads" }) {
    const ad = wvAdCitingOf(c.doi), due = ad ? ad.state === "failed" : !c.auto;
    return !line.act && c.doi && due && wvAdOn() && !wvAdHoldNow() ? { ...line, act: "ads" as const, text: wvStr("weavero-citedby-ads-find", null, null) } : line;
}
/** What ADS gave (`count` rows of its own), or why it did not: the end of the last line. */
export function wvCaLine(c: WvCaCtx, count: number): string {
    const ad = wvAdCitingOf(c.doi), h = wvAdOn() ? wvAdHoldNow() : null;
    // Its "busy" is a refusal for some minutes; ours, that it is being asked.
    const state = count ? "more" : h ? (h.kind === "busy" ? "rate" : h.kind) : ad && ad.state !== "done" ? ad.state : "";
    return state ? wvStr("weavero-citedby-ads", { state, count, date: ad ? ad.day : "" }, null) : "";
}
/** What the last line says of ADS, for the Connections window: `line`, with its press where OpenAlex's has none; `more`: it gave papers. */
export function wvCaSay<L extends { act: string; text: string }>(P: WvCaHost, item: Zotero.Item, line: L): { line: L | (L & { act: "ads" }); text: string; more: boolean } {
    const c = P._wvCbAds(item), n = (P._wvCbModel(item, P._wvCbWorksOf(item) || []) as { src: { ads: number } }).src.ads;
    return { line: wvCaAct(c, line), text: wvCaLine(c, n), more: n > 0 };
}
/** The line that names ADS for a paper it alone listed, as the last line of a row's tooltip; none for another. Its web page is ADS's (wvCoUrl). */
export function wvCaFrom(raw: unknown): string[] {
    const co = raw && typeof raw === "object" && "co" in raw ? (raw as { co: WvCoWork }).co : null;
    return co && wvAdBibcode(co.id) ? [wvStr("weavero-citedby-sources", { count: 1, sources: wvNetName("ads") }, null)] : [];
}
/** Is the section shown for ADS's sake: until it said that it has no more either. */
export function wvCaShows(doi: string): boolean {
    const ad = wvAdCitingOf(doi);
    return ad ? ad.state !== "done" || ad.works.length > 0 : wvAdOn() && !wvAdHoldNow();
}
