// What became of the requests to Crossref that Zotero's own lookup sends (addsure149). Zotero asks doi.org, which leads to
// Crossref, and after a refusal asks again by itself (xpcom/http.js, _retryOnServerError, read 2026-12-26): Zotero 11.0 twice, after
// 2.5 s and 5 s; Zotero 10.0.11 for up to an hour, or after any Retry-After. When it ends it says only that it failed: "asked to
// wait" and "no answer" are lost. So the answers are read as they pass, with Gecko's own notices of requests and answers, and a
// refused request about the DOI looked up is ended there: Zotero's lookup then stops at once, on both, and Weavero tries it again
// (add-crossref.ts), a bounded number of times. No other request is touched, and nothing is added to any.

import { WV_CR_ANSWER_MS, type WvCrSaid } from "./crossref-gate";
import { wvRetryAfterMs } from "./host-hold";

/** The two services on the way, as the user reads them. */
const WHO: Record<string, string> = { "api.crossref.org": "Crossref", "doi.org": "doi.org" };

/** The last request on the way: `status` 0 while it has no answer; `after` the wait a refusal asks for, null when it does not say. */
export interface WvCrNote { who: string; at: number; status: number; after: number | null }

/** The error that note `n` stands for at `now`, or null: answered, or not found. */
export function wvCrNoteError(n: WvCrNote | null, now: number): (Error & { who: string; status: number; said: WvCrSaid }) | null {
    if (!n || (n.status > 0 && n.status < 400) || wvCrNotThere(n)) return null;
    const why: WvCrSaid["why"] = n.status === 429 || n.status >= 500 ? "refused" : !n.status && now - n.at >= WV_CR_ANSWER_MS - 1000 ? "silent" : "failed";
    return Object.assign(new Error(n.who + (n.status ? ": HTTP " + n.status : ": no answer")), { who: n.who, status: n.status, said: { why, after: n.after } });
}

/** Was the paper looked for and not there? */
export const wvCrNotThere = (n: WvCrNote | null): boolean => !!n && (n.status === 404 || n.status === 410);

/** Does `url` ask about `doi`? With no DOI known beforehand (an arXiv ID), any. */
export function wvCrAsksAbout(url: string, doi: string): boolean {
    if (!doi) return true;
    const want = doi.toLowerCase();
    // Twice: an address handed on inside another one is encoded once more.
    for (let u = url, i = 0; i < 3; i++) {
        if (u.toLowerCase().includes(want)) return true;
        try { u = decodeURIComponent(u); } catch (e) { return false; }
    }
    return false;
}

interface Channel {
    URI: { asciiHost: string; spec: string }; responseStatus: number; getResponseHeader(h: string): string; cancel(why: number): void;
    loadInfo: { redirectChain: Array<{ principal: { asciiHost?: string } }> } | null;
    QueryInterface(i: unknown): Channel;
}
const g = globalThis as unknown as {
    Ci: { nsIHttpChannel: unknown };
    Cr: { NS_BINDING_ABORTED: number };
    Services: { obs: { addObserver(o: unknown, topic: string): void; removeObserver(o: unknown, topic: string): void } };
};
const ASKED = "http-on-modify-request", ANSWERED = ["http-on-examine-response", "http-on-examine-cached-response", "http-on-examine-merged-response"];

/** Watch the requests about `doi` until `stop()`. `on` is told of each, as it is asked and as it is answered. */
export function wvCrWatch(doi: string, on: (n: WvCrNote) => void): { last(): WvCrNote | null; stop(): void } {
    let last: WvCrNote | null = null;
    const obs = {
        observe(subject: Channel, topic: string) {
            try {
                const c = subject.QueryInterface(g.Ci.nsIHttpChannel);
                if (topic === ASKED) {
                    const who = WHO[c.URI.asciiHost];
                    if (!who || !wvCrAsksAbout(c.URI.spec, doi)) return;
                    last = { who, at: Date.now(), status: 0, after: null };
                }
                else {
                    // An answer from where the service led to is that service's.
                    const chain = c.loadInfo ? c.loadInfo.redirectChain : [];
                    const who = WHO[c.URI.asciiHost] || (chain.length ? WHO[String(chain[chain.length - 1].principal.asciiHost)] : "");
                    if (!last || !who || !wvCrAsksAbout(c.URI.spec, doi)) return;
                    let h: string | null = null;
                    try { h = c.getResponseHeader("Retry-After"); } catch (e) { h = null; }   // not sent: it throws
                    last = { who, at: last.at, status: c.responseStatus, after: wvRetryAfterMs(h, Date.now()) };
                    // With no DOI known beforehand it could be somebody else's request: left alone.
                    if (doi && (last.status === 429 || last.status >= 500)) c.cancel(g.Cr.NS_BINDING_ABORTED);
                }
                on(last);
            }
            catch (e) { Zotero.logError(e as Error); }
        },
    };
    const topics = [ASKED, ...ANSWERED];
    for (const t of topics) g.Services.obs.addObserver(obs, t);
    let on2 = true;
    return { last: () => last, stop: () => { if (!on2) return; on2 = false; for (const t of topics) g.Services.obs.removeObserver(obs, t); } };
}
