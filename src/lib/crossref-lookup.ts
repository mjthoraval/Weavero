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
const metOf = (who: string, status: number, e: unknown): WvCrMet => Object.assign(new Error(who + (status ? ": HTTP " + status : ": no answer")), { who, status, said: wvCrSaid(e, Date.now()) });
interface Lookup { _generateSandbox?: (...a: unknown[]) => unknown; _sandboxManager?: { sandbox?: { requestText?: Ask } } }

/** Is this the plain question to doi.org for the record of `doi`? */
export function wvCrIsDoiAsk(url: string, options: object, doi: string): boolean {
    const m = /^https:\/\/doi\.org\/(10\..+)$/i.exec(url);
    if (!m || !Object.keys(options).every((k) => k === "headers")) return false;
    try { return decodeURIComponent(m[1]).toLowerCase() === doi.toLowerCase(); } catch (e) { return false; }
}

/** The requestText() of `lookup`'s translator, once its box is made, is what `ask` makes of it. */
function led(lookup: object, ask: (plain: Ask) => Ask): void {
    const tr = lookup as Lookup, make = tr._generateSandbox;
    if (typeof make !== "function") return;
    tr._generateSandbox = function (this: Lookup, ...a: unknown[]) {
        const made = make.apply(this, a), box = this._sandboxManager?.sandbox, plain = box?.requestText;
        if (box && typeof plain === "function") box.requestText = ask(plain);
        return made;
    };
}

/** `lookup`, a Zotero.Translate.Search for `doi` not started yet, asks doi.org for it through Weavero. `on`: who is being asked. The return says what the
 *  last request met, null when it was answered, or never sent. */
export function wvCrLead(lookup: object, doi: string, on: (who: string) => void): () => WvCrMet | null {
    let met: WvCrMet | null = null;
    led(lookup, (plain) => async (url, options = {}) => {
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
            if (status || kind !== "offline" || (e as { status?: unknown }).status === 0) met = metOf(who, status, e);
            throw e;
        }
    });
    return () => met;
}

/** `lookup`, of an arXiv ID, not started yet: Zotero asks arXiv, as always; `then` is waited for before it goes on with the answer, and told
 *  whether the paper has a journal's DOI, which Zotero then looks up by itself (arXiv.org.js parseSingleEntry). The return: what arXiv's refusal
 *  or silence was, null when it answered. No paper of that number is an answer too: a feed without an entry, or with arXiv's error for one (its API
 *  manual, 3.4). Of both Zotero says only that the lookup failed (translate.js ERROR_NO_RESULTS). Met as "not there". */
export function wvAxLead(lookup: object, then: (doi: boolean) => Promise<void>): () => WvCrMet | null {
    let met: WvCrMet | null = null;
    led(lookup, (plain) => async (...a) => {
        let text = "";
        met = null;
        try { text = await plain(...a); }
        catch (e) {
            const status = wvCoHttpStatus(e), kind = wvCoWhy(e).kind;
            if (status || kind === "timeout" || (e as { status?: unknown } | null)?.status === 0) met = metOf("arXiv", status, e);
            throw e;
        }
        if (/<feed[\s>]/.test(text) && (!/<entry[\s>]/.test(text) || /<id[^>]*>[^<]*arxiv\.org\/api\/errors/.test(text))) throw (met = metOf("arXiv", 404, null));
        await then(/<arxiv:doi[\s>]/.test(text));
        return text;
    });
    return () => met;
}
