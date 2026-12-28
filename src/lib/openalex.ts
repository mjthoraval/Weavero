// OpenAlex: the user's own key and OpenAlex's refusals (oakey140, MJT 2026-12-20 22:51: "Both" -- a Settings field
// where each user can paste their own free OpenAlex key, used when present, and a short "daily limit reached" line
// instead of empty sections). Pure: modules/people.ts _wvPeopleGet applies the key, _wvOaGet classifies the refusals.
//
// What OpenAlex says (help.openalex.org/api/authentication and /api/errors, both updated 2026-12-16; checked live
// 2026-12-20 22:53 with a made-up key):
//   - without a key, one free daily budget ($0.10, 1000 list calls at $0.0001) shared by every caller of the same
//     network (an IPv4 address or an IPv6 /64); a free key has its own $1 a day;
//   - the key goes in an `api_key` query parameter or an `Authorization: Bearer <key>` header, "Both work identically".
//     Weavero sends the HEADER: a URL is written to Zotero's debug output by Zotero.HTTP (xpcom/http.js dispURL, which
//     strips only the first `key=` it meets) and into a failure's message; a header is in neither;
//   - a spent budget, and a per-second limit, answer 429 with a JSON body whose `reason` names which
//     ("daily_budget", "first_dollar", "requests_per_second", ...), `Retry-After` the seconds to wait;
//   - a key OpenAlex does not know answers 401 {"error": "Invalid or missing API key"} (seen live, header and
//     parameter alike); so does what it gives only to a key, asked without one ("API key required for cursor paging",
//     seen live 2026-12-22 22:56): no key was refused then.

/** Where a user gets a key (the docs' Settings > API key page; the 401's own message names it too). */
export const WV_OA_KEY_PAGE = "https://openalex.org/settings/api-key";

/** The pref the key lived in as text until keystore141 (now encrypted, in this name + ".sealed": lib/key-services.ts; "" = none). Beside Weavero's own branch, not in it: 1.3.x
 *  copies every pref of `weavero.` into its backups, exports and Reset Settings copies and does not know the key, so after
 *  a return to it the key would be written there (upgrev141c). */
export const WV_OA_KEY_PREF = "weaveroKeys.openalex";
/** Its name in the first test builds of 1.4.0 (service-keys.ts _wvKeyPlaces moves the value). */
export const WV_OA_KEY_PREF_FIRST = "weavero.openalexApiKey";

/** `url` is a call to OpenAlex's API (the only host the key is ever sent to). */
export function wvOaIsApi(url: string): boolean {
    return /^https:\/\/api\.openalex\.org\//i.test(String(url || ""));
}

/** A key as the user pasted it: trimmed; "" when it cannot be one (spaces inside, non-ASCII, too long) -- such a
 *  string is never sent anywhere. */
export function wvOaKeyClean(raw: unknown): string {
    const s = typeof raw === "string" ? raw.trim() : "";
    return /^[\x21-\x7e]{1,200}$/.test(s) ? s : "";
}

/** The request headers for `url`: `base`, plus OpenAlex's Authorization header when `key` is set and the URL is
 *  OpenAlex's API. A new object; `base` is left as it is. */
export function wvOaHeaders(url: string, key: string, base?: Record<string, string>): Record<string, string> {
    const out: Record<string, string> = Object.assign({}, base || {});
    const k = wvOaKeyClean(key);
    if (k && wvOaIsApi(url)) out.Authorization = "Bearer " + k;
    return out;
}

/** A short, non-reversible tag of a key (FNV-1a), to tell "the key changed" from "the same key" without keeping the
 *  key itself beside a refusal. "" for none. */
export function wvOaKeyTag(key: string): string {
    const k = wvOaKeyClean(key);
    if (!k) return "";
    let h = 0x811c9dc5;
    for (let i = 0; i < k.length; i++) { h ^= k.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
    return h.toString(36);
}

/** `text` with every occurrence of `key` replaced by "***" (a failure's words, before they are shown or logged). */
export function wvOaRedact(text: string, key: string): string {
    const s = String(text == null ? "" : text);
    const k = wvOaKeyClean(key);
    return k ? s.split(k).join("***") : s;
}

/** Why OpenAlex refused: "budget" (the daily budget is spent: asking again before the reset is useless), "rate"
 *  (too many requests a second, or another 429 that passes: asked again by the polite rule), "key" (the key is
 *  refused), or null (not a refusal of these kinds). `body`: the 429's JSON when there is one; `retryAfter`: its
 *  Retry-After in seconds, when there is one; `keyed`: a key was sent. */
export type WvOaRefusal = "budget" | "rate" | "key";
export function wvOaRefusal(status: number, body: unknown, retryAfter?: number | null, keyed = true): WvOaRefusal | null {
    const b = body && typeof body === "object" ? body as { reason?: unknown; error?: unknown } : null;
    if (status === 401) return keyed ? "key" : null;
    if (status !== 429) return null;
    const reason = b && typeof b.reason === "string" ? b.reason : "";
    if (reason === "daily_budget" || reason === "first_dollar") return "budget";
    if (b && b.error === "not_enough_credits") return "budget";
    if (reason) return "rate";
    // No body to go by: a wait longer than the polite rule's minute can only be the daily reset.
    return typeof retryAfter === "number" && retryAfter > 60 ? "budget" : "rate";
}

/** How long a "budget" refusal stands, in ms: OpenAlex's Retry-After (seconds to the reset), else an hour; at most a
 *  day. Until then no request goes out (no retry storm: one refusal, then the line). */
export function wvOaHoldMs(retryAfter: number | null | undefined): number {
    const s = typeof retryAfter === "number" && Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter : 3600;
    return Math.min(s, 86400) * 1000;
}

/** The pages of a work's `biblio`: one number when the two ends are the same (an article number, "105944"), else
 *  "first–last"; "" for none. */
export function wvOaPages(biblio: unknown): string {
    const b = (biblio || {}) as { first_page?: unknown; last_page?: unknown };
    const at = (u: unknown): string => (typeof u === "string" || typeof u === "number" ? String(u).trim() : "");
    const f = at(b.first_page), l = at(b.last_page);
    return f && l && l !== f ? f + "–" + l : f;
}

/** An authorship of a work, as OpenAlex gives it: the profile it was filed under, and the name printed on the paper. */
export interface WvOaAuthorship { author?: { id?: unknown; display_name?: unknown } | null; raw_author_name?: unknown }

/** The words of the names OpenAlex gives nobody's profiles (seen in its authors on 2026-12-24: "Anonymous", "Anonymous
 *  Anonymous", "anon (author)", "No Author", "NO AUTHOR DEFINED", "Author Not applicable", "Unknown", "null null", ...). */
const OA_NOBODY = new Set(("anonymous anonymus anonym anonyme anonimo anon unknown unidentified unnamed undefined null "
    + "unavailable placeholder").split(" "));
/** Words that go with them, or with "no" and "not", and are no name by themselves. */
const OA_BESIDE = new Set("author authors name no not available applicable provided specified defined found given data".split(" "));

/** A name that names nobody: no letter in it, "et al.", "N/A", or placeholder words alone. "Jack B. Anon" is somebody. */
export function wvOaNobodysName(name: unknown): boolean {
    const w = String(typeof name === "string" ? name : "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
        .replace(/[^\p{L}]+/gu, " ").trim();
    if (!w || w === "佚名" || /^(?:et al|al et|(?:n a ?)+)$/.test(w)) return true;
    const ws = w.split(" ");
    return ws.every((x) => OA_NOBODY.has(x) || OA_BESIDE.has(x)) && ws.some((x) => OA_NOBODY.has(x) || (ws.length > 1 && (x === "no" || x === "not")));
}

/** A word in capitals as a name is written: "WEXCOMBE" -> "Wexcombe", "O'BRIEN-LI" -> "O'Brien-Li". Initials stay ("JB", "R."). */
const oaCased = (w: string): string => w.replace(/\p{L}+/gu, (x) => (x.length < 2 || !/[^\P{L}BCDFGHJKLMNPQRSTVWXZ]/iu.test(x) ? x : x[0] + x.slice(1).toLowerCase()));
const oaUncap = (s: string): string => (/\p{Lu}{3}/u.test(s) && !/\p{Ll}/u.test(s) ? s.split(" ").map(oaCased).join(" ") : s);

/** A name as printed on a paper, written "First Last": "WEXCOMBE, Perrin K." -> "Perrin K. Wexcombe". */
export function wvOaPrinted(raw: unknown): string {
    const s = String(typeof raw === "string" ? raw : "").replace(/\s+/g, " ").replace(/^[\s,;]+|[\s,;]+$/g, "");
    const p = s.split(/\s*,\s*/);
    // "Ann Smith, Jr.", "Ann Smith, PhD": what follows the comma is no first name.
    if (p.length !== 2 || /^(?:jr|sr|i{2,3}|iv|ph\.? ?d|m\.? ?d|m\.? ?sc|dr|prof)\.?$/i.test(p[1])) return oaUncap(s);
    return oaUncap(p[1]) + " " + oaUncap(p[0]);
}

/** The name to show for an author of a work: the profile's, or the one printed on the paper when the profile's names nobody
 *  (anonname141; MJT 2026-12-24, of https://doi.org/10.1103/jh4z-12fx: "Why anonymous?"). ONLY then: where the two names
 *  merely differ (66 of 6430 authors of 1400 works drawn at random share no word of the family name) it is another spelling
 *  or order of the same one, and the profile's is the better written. "" for none. Guard: test/unit/openalex-name.unit.ts. */
export function wvOaAuthorName(a: WvOaAuthorship | null | undefined): string {
    const said = String((a && a.author && typeof a.author.display_name === "string" && a.author.display_name) || "").trim();
    if (!wvOaNobodysName(said)) return said;
    const raw = wvOaPrinted(a && a.raw_author_name);
    return raw && (!said || !wvOaNobodysName(raw)) ? raw : said;
}

/** The profile of this authorship is nobody's in particular: papers of any number of people are filed under it, so its id
 *  tells nothing of who signs -- nor does its ORCID iD (one "Anonymous" with an iD held papers printed with 16 names,
 *  2026-12-24). */
export function wvOaNobodys(a: WvOaAuthorship | null | undefined): boolean {
    return !!(a && a.author && a.author.id && wvOaNobodysName(a.author.display_name));
}

/** The highest word position read from an abstract's index: past it, a position is taken for a fault (OpenAlex's
 *  longest abstracts run to a few thousand words). */
const OA_ABS_MAX_POS = 20000;

/** A work's abstract as text, from OpenAlex's `abstract_inverted_index` (pabs140, MJT 2026-12-21 20:09: "Can I see the
 *  abstract in the researcher pane?"). OpenAlex gives an abstract only in that form -- each word mapped to the list of
 *  its positions, null when the work has none (developers.openalex.org, the work object) -- so it is put back word by
 *  word: each position's word, in position order, one space between them; a gap in the positions closes up; two words
 *  claiming one position, the first given stays; a position that is not a whole number from 0 to OA_ABS_MAX_POS, an
 *  empty word, a value that is not a list, are left out. Markup tags in the words (Crossref's JATS, `<jats:p>`) are
 *  taken out, white space folded, and a leading "Abstract" heading dropped when words follow it (the pane has its own
 *  heading). "" when there is nothing to show: no index, an empty one, not an object. */
export function wvOaAbstract(index: unknown): string {
    if (!index || typeof index !== "object" || Array.isArray(index)) return "";
    const at = new Map<number, string>();
    for (const [word, pos] of Object.entries(index as Record<string, unknown>)) {
        if (!Array.isArray(pos)) continue;
        const w = String(word).replace(/<\/?[A-Za-z][\w:.-]*(?:\s[^<>]*)?>/g, "").replace(/\s+/g, " ").trim();
        if (!w) continue;
        for (const p of pos) {
            if (typeof p !== "number" || !Number.isInteger(p) || p < 0 || p > OA_ABS_MAX_POS || at.has(p)) continue;
            at.set(p, w);
        }
    }
    const words = Array.from(at.keys()).sort((a, b) => a - b).map((p) => at.get(p) as string);
    if (words.length > 1 && /^abstract[:.]?$/i.test(words[0])) words.shift();
    return words.join(" ");
}
