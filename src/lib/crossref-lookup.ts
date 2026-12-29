// The one request of Zotero's own lookup of a DOI, sent by Weavero (nowatch358, 2026-12-28; until then it was watched, addsure149). Zotero
// asks doi.org, which leads to Crossref, and after a refusal asks again by itself (xpcom/http.js, _retryOnServerError, read 2026-12-26):
// Zotero 11.0 twice, after 2.5 s and 5 s; Zotero 10.0.11 for up to an hour, or after any Retry-After. When it ends it says only that it
// failed: "asked to wait" and "no answer" are lost. So this lookup's translator, the user's own and unchanged, is given a requestText()
// that asks doi.org once and keeps what became of it; Weavero tries again (add-crossref.ts), a bounded number of times. Every other
// request of the lookup is Zotero's. No prototype and nothing shared is touched: it is set on this one lookup (translate.js _generateSandbox,
// the same on 10.0.11 and 11.0, read 2026-12-28); where that is not there, Zotero asks as it always did. Guard: test/add-crossref-same.spec.js.

import { wvCrSaid, type WvCrSaid } from "./crossref-gate";
import { wvCoHttpStatus, wvCoWhy } from "./cited-online";
import { wvNetLookup } from "./net-gate";

/** The two services on the way, as the user reads them; where they lead on to, the answer is the last one's. */
const WHO: Record<string, string> = { "api.crossref.org": "Crossref", "doi.org": "doi.org" };

/** Why the request got no record: `status` 0 for no answer. */
export type WvCrMet = Error & { who: string; status: number; said: WvCrSaid };

/** Was the paper looked for and not there? */
export const wvCrNotThere = (m: WvCrMet | null): boolean => !!m && (m.status === 404 || m.status === 410);

type Ask = (url: string, options?: { headers?: object }) => Promise<string>;
interface Lookup { _generateSandbox?: (...a: unknown[]) => unknown; _sandboxManager?: { sandbox?: { requestText?: Ask } } }

/** Is this the plain question to doi.org for the record of `doi`? */
export function wvCrIsDoiAsk(url: string, options: object, doi: string): boolean {
    const m = /^https:\/\/doi\.org\/(10\..+)$/i.exec(url);
    if (!m || !Object.keys(options).every((k) => k === "headers")) return false;
    try { return decodeURIComponent(m[1]).toLowerCase() === doi.toLowerCase(); } catch (e) { return false; }
}

/** `lookup`, a Zotero.Translate.Search for `doi` not started yet, asks doi.org for it through Weavero. `on`: who is being asked. The return says what the
 *  last request met, null when it was answered, or never sent. */
export function wvCrLead(lookup: object, doi: string, on: (who: string) => void): () => WvCrMet | null {
    let met: WvCrMet | null = null;
    const tr = lookup as Lookup, make = tr._generateSandbox;
    if (typeof make !== "function") return () => null;
    tr._generateSandbox = function (this: Lookup, ...a: unknown[]) {
        const made = make.apply(this, a), box = this._sandboxManager?.sandbox, plain = box?.requestText;
        if (!box || typeof plain !== "function") return made;
        box.requestText = async (url, options = {}) => {
            if (!wvCrIsDoiAsk(url, options, doi)) return plain(url, options);
            let who = "";
            const to = (host: string) => { if (WHO[host] && WHO[host] !== who) on(who = WHO[host]); };
            met = null;
            to("doi.org");
            try { return await wvNetLookup(url, options.headers || {}, to); }
            catch (e) {
                const status = wvCoHttpStatus(e), kind = wvCoWhy(e).kind;
                // Not an answer nor the lack of one, a fault on our side: as Zotero asks.
                if (!status && (e as { status?: unknown } | null)?.status !== 0 && kind === "other") return plain(url, options);
                // This computer is offline, nothing was asked: Zotero says so.
                if (status || kind !== "offline" || (e as { status?: unknown }).status === 0) met = Object.assign(new Error(who + (status ? ": HTTP " + status : ": no answer")), { who, status, said: wvCrSaid(e, Date.now()) });
                throw e;
            }
        };
        return made;
    };
    return () => met;
}
