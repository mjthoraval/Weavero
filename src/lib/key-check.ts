// Is the key in Settings right? (keycheck140, MJT 2026-12-22 16:46, on the OpenAlex and Semantic Scholar keys: "There
// should be some kind of information telling me that the key I have put was correct or not".) Pure: what one request's
// answer says about the key, and the last answer as a pref keeps it. modules/key-check.ts asks, prefs/index.ts shows.
//
// What the services answer (seen live 2026-12-22 with a made-up key and with a good one; OpenAlex's documentation,
// help.openalex.org/api/authentication, updated 2026-12-21, for the rest):
//   - OpenAlex: an unknown key 401; a key not activated yet 403 with the code `key_not_activated`; a good one the answer,
//     and in X-RateLimit-Remaining what is left of its day, counted in list requests; its day spent, 429 with a `reason`
//     (lib/openalex.ts wvOaRefusal): the key is good, nothing is left;
//   - Semantic Scholar: an unknown key 403 at once; a good one the answer, a 404 for an unknown paper too; often 429,
//     with a good key as well: that says nothing about the key.
// The words of an answer's body are never shown nor logged: its status and those fields are all that is read.
import { wvOaKeyTag, wvOaRefusal } from "./openalex";

export type WvKeyService = "openalex" | "s2";
export const WV_KEY_NAMES: Record<WvKeyService, string> = { openalex: "OpenAlex", s2: "Semantic Scholar" };

/** The one request that tries a key: the cheapest list request; a paper asked for by its DOI. No key in it. */
export const WV_KEY_URLS: Record<WvKeyService, string> = {
    openalex: "https://api.openalex.org/works?per-page=1&select=id",
    s2: "https://api.semanticscholar.org/graph/v1/paper/DOI:10.1038/171737a0?fields=paperId",
};

/** The pref with the last answers, by service (JSON; "{}" = none). */
export const WV_KEY_CHECKS_PREF = "weavero.keyChecks";

/** "ok", "refused", "inactive": the service's word on the key. "busy": it refuses for now; "unreachable": no answer, or
 *  one that says nothing; "stopped": the user ended the check, or changed the key. */
export type WvKeyVerdict = "ok" | "refused" | "inactive";
export type WvKeyState = WvKeyVerdict | "busy" | "unreachable" | "stopped";
/** `left`: the requests left today, when the service says it. */
export interface WvKeyAnswer { state: WvKeyState; left: number | null }

const isVerdict = (s: unknown): s is WvKeyVerdict => s === "ok" || s === "refused" || s === "inactive";
const bodyCode = (body: unknown): string => {
    const b = body && typeof body === "object" ? body as { code?: unknown; reason?: unknown; error?: unknown } : null;
    return b ? [b.code, b.reason, b.error].filter((x) => typeof x === "string").join(" ") : "";
};

/** What an answer says about the key: its status, its JSON body, its X-RateLimit-Remaining and its Retry-After (s). */
export function wvKeyAnswer(service: WvKeyService, status: number, body: unknown, remaining: string | null, retryAfter: number | null): WvKeyAnswer {
    const say = (state: WvKeyState, left: number | null = null): WvKeyAnswer => ({ state, left });
    const good = status >= 200 && status < 300;
    if (service === "s2") {
        return good || status === 404 ? say("ok") : status === 401 || status === 403 ? say("refused")
            : status === 429 || status === 503 ? say("busy") : say("unreachable");
    }
    if (good) return say("ok", remaining !== null && /^\d+$/.test(remaining.trim()) ? Number(remaining) : null);
    if (status === 401) return say("refused");
    if (status === 403) return say(/\bkey_not_activated\b/.test(bodyCode(body)) ? "inactive" : "unreachable");
    if (status === 429) return wvOaRefusal(status, body, retryAfter) === "budget" ? say("ok", 0) : say("busy");
    return say(status === 503 ? "busy" : "unreachable");
}

/** The last answers kept, with the key's tag (lib/openalex.ts wvOaKeyTag), never the key. */
type Kept = Partial<Record<WvKeyService, { tag: string; at: number; state: WvKeyVerdict }>>;
function kept(json: unknown): Kept {
    let o: unknown = null;
    try { o = JSON.parse(typeof json === "string" ? json : ""); } catch (e) {}
    const out: Kept = {};
    if (!o || typeof o !== "object") return out;
    for (const k of ["openalex", "s2"] as const) {
        const e = (o as Record<string, { tag?: unknown; at?: unknown; state?: unknown } | null>)[k];
        if (e && typeof e.tag === "string" && e.tag && typeof e.at === "number" && Number.isFinite(e.at) && isVerdict(e.state)) out[k] = { tag: e.tag, at: e.at, state: e.state };
    }
    return out;
}

/** The last word on `key`, and when; null when this key was never answered (another one was, or none). */
export function wvKeyKept(json: unknown, service: WvKeyService, key: string): { at: number; state: WvKeyVerdict } | null {
    const e = kept(json)[service], tag = wvOaKeyTag(key);
    return e && tag && e.tag === tag ? { at: e.at, state: e.state } : null;
}

/** `json` with the answer `state` to `key` at `at`: as it was when that says nothing about the key. */
export function wvKeyKeep(json: unknown, service: WvKeyService, key: string, state: WvKeyState, at: number): string {
    const o = kept(json), tag = wvOaKeyTag(key);
    if (!tag || !isVerdict(state)) return typeof json === "string" ? json : "{}";
    o[service] = { tag, at, state };
    return JSON.stringify(o);
}
