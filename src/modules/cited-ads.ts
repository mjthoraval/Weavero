// Module: NASA ADS in Citing Papers (ads150): when it is asked about a paper (ads.ts asks), and its words in the section's last line.
// cited-by.ts draws, and joins ADS's works to its list; it hands over what this needs of a paper (WvCaCtx).

import type { WvCoWork } from "../lib/cited-online";
import { wvNetOn } from "../lib/net-gate";
import { wvAdAskCiting, wvAdCitingOf, wvAdHoldNow, wvAdKeptLook, wvAdOn } from "./ads";
import type { WvAdSide } from "./ads";
import type { WvRefsHit } from "./refs";
import { wvStr } from "../lib/l10n";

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
/** `again`: with "Ask Again" of the last line. */
export function wvCaGo(c: WvCaCtx, again = false): void {
    void wvAdAskCiting(c.doi, { count: c.st && c.st.started ? c.st.count : -1, works: c.st ? c.st.works : [] }, c, again).catch((e) => Zotero.logError(e as Error));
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
/** Is the section shown for ADS's sake: until it said that it has no more either. */
export function wvCaShows(doi: string): boolean {
    const ad = wvAdCitingOf(doi);
    return ad ? ad.state !== "done" || ad.works.length > 0 : wvAdOn() && !wvAdHoldNow();
}
