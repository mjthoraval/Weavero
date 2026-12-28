// Asking Wikidata and HAL without being blocked (wdpolite140; MJT 2026-12-22 18:05: "Keep. Just test to make sure it is not
// going to be blocked."). Wikidata's query service answers HTTP 429 with a Retry-After to a client that asked too much, and
// bans for a while the one that goes on asking (https://www.mediawiki.org/wiki/Wikidata_Query_Service/User_Manual, "Query
// limits"); its policy asks a client to give its name and a contact in the User-Agent
// (https://foundation.wikimedia.org/wiki/Policy:Wikimedia_Foundation_User-Agent_Policy). Pure: modules/people.ts
// (_wvHostGet, _wvPeopleGet) applies it.

import { WV_NET_SOURCES } from "./net-sources";

/** A host's refusal still standing: which one (429 or 503), and until when (ms) nothing is asked of it. */
export interface WvHostHold { status: number; until: number }

const WIKIDATA = "query.wikidata.org", MIRROR = "qlever.dev", INSPIRE = "inspirehep.net";
/** The services of a look-up whose refusal is remembered, each host its own: all of them (netset141; until then ORCID, zbMATH
 *  Open, theses.fr and Europe PMC were asked again at once). OpenAlex and Semantic Scholar have their own rules
 *  (lib/openalex.ts, lib/s2-key.ts). */
const HELD: readonly string[] = ["orcid", "hal", "zbmath", "thesesfr", "idref", "wikidata", "epmc", "inspire", "anr"].flatMap((id) => WV_NET_SOURCES[id].hosts);
/** A refusal that gives no time: a minute. */
const NO_TIME_MS = 60000;

const hostOf = (url: string): string => { const m = /^https:\/\/([^/?#]+)/i.exec(url); return m ? m[1].toLowerCase() : ""; };

/** `url`'s host when its refusals are remembered, else "". */
export function wvHoldHost(url: string): string {
    const h = hostOf(url);
    return HELD.includes(h) ? h : "";
}

/** A Wikidata query, to the query service or to its mirror: one at a time over both. */
export function wvIsWikidata(url: string): boolean { return [WIKIDATA, MIRROR].includes(hostOf(url)); }

/** The longest a host is left alone, whatever its answer asks for (safe140, 2026-12-22). */
export const WV_HOLD_MOST_MS = 86400000;

/** A Retry-After (RFC 9110, 10.2.3: seconds, or a date) in ms from `now`, a day at the most; null when it says nothing. */
export function wvRetryAfterMs(v: string | null | undefined, now: number): number | null {
    const t = String(v === null || v === undefined ? "" : v).trim();
    if (/^\d+$/.test(t)) return Math.min(WV_HOLD_MOST_MS, Number(t) * 1000);
    if (!/^[A-Za-z]{3,9}, /.test(t)) return null;
    const at = Date.parse(t);
    return Number.isFinite(at) ? Math.min(WV_HOLD_MOST_MS, Math.max(0, at - now)) : null;
}

/** The shortest time a host that refused is left alone: INSPIRE-HEP asks for 5 s (github.com/inspirehep/rest-api-doc, Rate
 *  limiting), whatever its answer says. */
export function wvHoldLeast(url: string): number { return hostOf(url) === INSPIRE ? 5000 : 1000; }

/** Until when a host that answered `status` is left alone; 0 when the answer is no refusal. `least`: wvHoldLeast's;
 *  a day at the most. */
export function wvHoldUntil(status: number, retryAfter: string | null | undefined, now: number, least = 1000): number {
    if (status !== 429 && status !== 503) return 0;
    const ms = wvRetryAfterMs(retryAfter, now);
    return now + (ms === null ? NO_TIME_MS : Math.max(least, ms));
}

/** The refusal that stands when one more comes: the one that lasts longer. Two requests to a host can be under way at once; the second, refused
 *  without a time, made an hour a minute, and the host was asked again too early (rolling review of 2026-12-27). */
export function wvHoldKept(had: WvHostHold | undefined, now: WvHostHold): WvHostHold { return had && had.until > now.until ? had : now; }

/** That time as the user reads it: the whole minute after it (never too early), with the date when it is another day. */
export function wvHoldTime(until: number, now: number, locale?: string, timeZone?: string): string {
    const at = new Date(Math.ceil(until / 60000) * 60000), day = (d: Date) => d.toLocaleDateString("en-CA", { timeZone });
    const time: Intl.DateTimeFormatOptions = { hour: "2-digit", minute: "2-digit", timeZone };
    return day(at) === day(new Date(now)) ? at.toLocaleTimeString(locale, time) : at.toLocaleString(locale, { ...time, day: "numeric", month: "short" });
}

/** Whether Weavero names itself to `url`'s host: Wikidata's alone, whose policy asks for it. */
export function wvNamesItself(url: string): boolean { return hostOf(url) === WIKIDATA; }

/** Zotero's own User-Agent, then Weavero, its version and its public page: nothing about the user. */
export function wvNamedAgent(zoteros: string, version: string): string {
    return zoteros + " Weavero" + (version ? "/" + version : "") + " (https://github.com/mjthoraval/Weavero)";
}
