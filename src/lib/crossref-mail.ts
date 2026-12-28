// The user's e-mail address for Crossref (crossmail150; MJT 2026-12-26 18:42, "Ok" to an optional field in Settings, empty by
// default, each user their own, sent only to Crossref). Crossref takes more requests from a program that says whom to write to
// (www.crossref.org/documentation/retrieve-metadata/rest-api/access-and-authentication/, read 2026-12-26): 10 records of one DOI
// and 3 searches a second, 3 at a time, against 5 and 1, one at a time.
//
// It goes in the User-Agent header, never in the request's address (`mailto=`): Zotero writes addresses in its debug output, which
// users send in, and in a failure's message; a header is in neither unless asked for (`debug: true`, xpcom/http.js): never ask it
// to. Pure: lib/net-gate.ts, which every request passes, adds it. Guard: test/crossref-mail.spec.js, test/unit/crossref-mail.unit.ts.

/** Where it is kept: beside Weavero's own branch, not in it, as the services' keys (lib/openalex.ts WV_OA_KEY_PREF): no backup, no
 *  export and no copy of the settings has it. "" = none. */
export const WV_CR_MAIL_PREF = "weaveroKeys.crossrefEmail";

/** `raw` as one plausible address, trimmed; "" for anything else, which is never sent. No space, quote, bracket or line end can be
 *  in it: it is written into a header. */
export function wvCrMailClean(raw: unknown): string {
    const s = typeof raw === "string" ? raw.trim() : "";
    const m = /^([a-z0-9!#$%&'*+/=?^_`{|}~-]+(?:\.[a-z0-9!#$%&'*+/=?^_`{|}~-]+)*)@((?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z][a-z0-9-]{0,61}[a-z0-9])$/i.exec(s);
    return m && m[1].length <= 64 && s.length <= 254 ? s : "";
}

/** The User-Agent of a request to `url`: Zotero's own, then the address; "" when none goes there. Crossref's API alone, over https. */
export function wvCrAgent(url: string, zoteros: () => string, mail: unknown): string {
    const m = /^https:\/\/api\.crossref\.org\//i.test(String(url || "")) ? wvCrMailClean(mail) : "";
    return m ? zoteros() + " (mailto:" + m + ")" : "";
}
