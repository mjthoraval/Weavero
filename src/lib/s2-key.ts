// Semantic Scholar: the user's own key (srcauto140, MJT 2026-12-22 13:08: "Can I add a key for Semantic Scholar or other
// similar sources?"), the OpenAlex key's twin (lib/openalex.ts, whose rules for a pasted key, its tag and its redaction are
// used as they are). Pure: modules/people.ts _wvPeopleGet and _wvPeoplePost apply it.
//
// What Semantic Scholar says (api.semanticscholar.org/graph/v1/swagger.json and semanticscholar.org/product/api, read
// 2026-12-22):
//   - "If you are using an API key, it must be set in the header x-api-key (case-sensitive)": a header, so not in a URL.
//     Zotero.HTTP writes a request's headers to its debug output only when asked to (`debug: true`, xpcom/http.js, where it
//     hides Authorization but would not hide this one): never ask it to for these requests;
//   - a new key is given 1 request per second, over all endpoints together: with a key, Weavero's requests start at least
//     WV_S2_GAP_MS apart (wvS2Queue), whoever asks; without one, all keyless users share one limit, and a busy answer is
//     asked again (lib/people-sources.ts wvPpRetryWait);
//   - a key it does not know is answered 403 {"message": "Forbidden"} (seen live, a made-up key).
import { wvOaKeyClean } from "./openalex";

/** Where a user asks for a key: a form; the key comes by email. */
export const WV_S2_KEY_PAGE = "https://www.semanticscholar.org/product/api#api-key-form";

/** The pref the key lived in as text until keystore141 (lib/key-services.ts; "" = none), beside Weavero's own branch as
 *  lib/openalex.ts WV_OA_KEY_PREF; and its name in the first test builds of 1.4.0. */
export const WV_S2_KEY_PREF = "weaveroKeys.semanticScholar";
export const WV_S2_KEY_PREF_FIRST = "weavero.semanticScholarApiKey";

/** Between the starts of two requests with a key: a second, and a margin for the way there. */
export const WV_S2_GAP_MS = 1100;

/** `url` is a call to Semantic Scholar's API, over https (the only host the key is ever sent to). */
export function wvS2IsApi(url: string): boolean {
    return /^https:\/\/api\.semanticscholar\.org\//i.test(String(url || ""));
}

/** The request headers for `url`: `base`, plus the key when one is set and the URL is Semantic Scholar's API. A new
 *  object; `base` is left as it is. */
export function wvS2Headers(url: string, key: string, base?: Record<string, string>): Record<string, string> {
    const out: Record<string, string> = Object.assign({}, base || {});
    const k = wvOaKeyClean(key);
    if (k && wvS2IsApi(url)) out["x-api-key"] = k;
    return out;
}

/** The end of the pause after a refusal, `until`, as it counts at `now`: 0 for one more than an hour away, which no pause
 *  is -- the clock was set back (safe140, 2026-12-22). */
export function wvS2PauseEnd(until: number, now: number): number { return until > now + 3600000 ? 0 : until; }

/** The one queue of the requests sent with a key: `await take(pause)` before each. First come, first sent, and never two
 *  sends less than `gap` apart (WV_S2_GAP_MS; another host's own, theses.fr's: netgate140). The gap counts from the moment the last one was REALLY let go, not from the time
 *  it was planned for: turns planned 1100 ms apart left 973 ms between two sends when the first one's timer was late
 *  (people-s2-key.spec.js on Zotero 10; safe140, 2026-12-22).
 *  `pause()`: the end of the pause after a refusal (0 for none), or null when no turn is needed any more (the key was
 *  removed); asked again after each wait. Resolves to false for null, else to true: send now.
 *  `now` and `sleep`: the clock, the tests' own there. A timer that ends early is waited for again; a clock set back
 *  costs one gap at most. */
export function wvS2Queue(now: () => number, sleep: (ms: number) => Promise<unknown>, gap = WV_S2_GAP_MS): (pause: () => number | null) => Promise<boolean> {
    let last = -Infinity;
    let tail: Promise<unknown> = Promise.resolve();
    const turn = async (pause: () => number | null): Promise<boolean> => {
        for (;;) {
            const until = pause(), t = now();
            if (until === null) return false;
            if (last > t) last = t;
            const at = Math.max(last + gap, wvS2PauseEnd(until, t));
            if (t >= at) { last = t; return true; }
            await sleep(at - t);
        }
    };
    return (pause) => {
        const mine = tail.then(() => turn(pause));
        tail = mine.catch(() => {});
        return mine;
    };
}

/** Why Semantic Scholar did not answer: "busy" (it refuses for now), "key" (it refuses the key sent), else "error". */
export function wvS2Why(status: number, keyed: boolean): "busy" | "key" | "error" {
    if (status === 429 || status === 503) return "busy";
    return keyed && (status === 401 || status === 403) ? "key" : "error";
}
