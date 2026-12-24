// A researcher's profiles elsewhere (ids140, MJT 2026-12-22 11:33 "Is there an automatic way to fill this information, and
// add it to the profile?", 11:36 "I had more profiles on my CV. Any of the missing ones could be added? I think that the
// French and Chinese communities have their own profiles"): ONE table, from which the record's facts, the Identifiers rows,
// the parsers of ORCID, Wikidata and HAL, "Add Profile" and the store's format rule all read. No Zotero, no DOM, no import
// of the record (which imports this file).
//
// A profile is a link: never an identity key (lib/people-record.ts WV_PP_ID_KEYS alone say who someone is), and Weavero
// asks none of these sites for it. Where an id comes from:
//   - ORCID's record (already read at an update): person["external-identifiers"] -- ResearcherID, Scopus Author ID, and
//     any other named one with its own page ("profile.other") -- and person["researcher-urls"], the person's own links;
//   - Wikidata (the one query already sent): each property below;
//   - HAL's author reference (one keyless request, by the ORCID iD): the IdHAL and the IdRef;
//   - zbMATH Open's author record (the same way, srcmore140): its own id, and the ids it holds;
//   - the user: the address of the profile, pasted.
//
// The properties, their page addresses and their id shapes were read on Wikidata on 2026-12-22 (P1630 formatter URL,
// P1793 format). ScholarMate has no property there.

export interface WvPpProfileDef {
    /** The fact's key (lib/people-record.ts WV_PP_FACTS). */
    key: string;
    /** The site's own name, never translated. */
    name: string;
    /** People really have several at once (an author split in two by the site): shown together, no disagreement. */
    multi: boolean;
    /** Wikidata's property for it. */
    wd?: string;
    /** Its names in ORCID's external identifiers ("external-id-type"). */
    orcid?: RegExp;
    /** An address of the site (read without its "https://" and "www."). */
    site: RegExp;
    /** A profile's address there; the group is the id. */
    pages: RegExp[];
    /** The id alone. */
    shape: RegExp;
    /** The id as the site writes it, when case does not count there. */
    lower?: boolean;
    upper?: boolean;
    /** Two ids that differ by their case alone are two people's. */
    exact?: boolean;
    /** The profile's page, opened in the browser on a click, never requested. A site the Zotero Plugins Atlas does not know
     *  is the maintainer's decision first (AGENTS.md, check:atlas; Web of Science, Scopus, Baidu Scholar, ScholarMate: MJT
     *  2026-12-22 12:03). */
    web(id: string): string;
}

const END = "(?=[/?&#]|$)";
const re = (s: string) => new RegExp("^" + s + END, "i");

export const WV_PP_PROFILES: readonly WvPpProfileDef[] = [
    {
        key: "scholar", name: "Google Scholar", multi: false, wd: "P1960", exact: true,
        site: /^scholar\.google\.[a-z.]{2,8}(?=[/?#]|$)/i,
        pages: [re("scholar\\.google\\.[a-z.]{2,8}/citations\\?(?:[^#\\s]*&)?user=([\\w-]{12})")],
        shape: /^[\w-]{12}$/,
        web: (id) => "https://scholar.google.com/citations?user=" + encodeURIComponent(id) + "&hl=en",
    },
    {
        key: "researcherid", name: "ResearcherID", multi: true, wd: "P1053", orcid: /^(?:web of science )?researcher ?id$/i, upper: true,
        site: /^(?:[\w-]+\.)*(?:webofscience|webofknowledge|researcherid|publons)\.com(?=[/?#]|$)/i,
        pages: [re("(?:[\\w-]+\\.)*webofscience\\.com/wos/author/(?:record|rid)/([a-z]{1,3}-\\d{4}-(?:19|20)\\d\\d)"), re("(?:[\\w-]+\\.)*researcherid\\.com/rid/([a-z]{1,3}-\\d{4}-(?:19|20)\\d\\d)")],
        shape: /^[a-z]{1,3}-\d{4}-(?:19|20)\d\d$/i,
        web: (id) => "https://www.webofscience.com/wos/author/record/" + id,
    },
    {
        key: "scopus", name: "Scopus", multi: true, wd: "P1153", orcid: /^scopus(?: author)?(?: id)?$/i,
        site: /^scopus\.com(?=[/?#]|$)/i,
        pages: [re("scopus\\.com/(?:authid/detail|inward/authorDetails)\\.ur[il]\\?(?:[^#\\s]*&)?authorId=([1-9]\\d{9,11})")],
        shape: /^[1-9]\d{9,11}$/,
        web: (id) => "https://www.scopus.com/authid/detail.uri?authorId=" + id,
    },
    {
        key: "hal", name: "HAL", multi: false, wd: "P4450", orcid: /^(?:id)?hal(?: ?id)?$/i, lower: true,
        site: /^(?:[\w-]+\.)*(?:hal\.science|archives-ouvertes\.fr)(?=[/?#]|$)/i,
        pages: [re("cv\\.(?:hal\\.science|archives-ouvertes\\.fr)/([a-z0-9]+(?:[._-][a-z0-9]+)*)")],
        shape: /^(?=.*[a-z])[a-z0-9]+(?:[._-][a-z0-9]+)*$/i,
        web: (id) => "https://cv.hal.science/" + id,
    },
    {
        // zbMATH Open's author id (srcmore140): "ito.kazuo.2", the last part a number between namesakes. Asked for what it
        // holds, unlike the other sites here, HAL aside: lib/people-sources.ts wvPpFromZbmath.
        key: "zbmath", name: "zbMATH Open", multi: false, wd: "P1556", lower: true,
        site: /^zbmath\.org(?=[/?#]|$)/i,
        pages: [re("zbmath\\.org/authors/\\?(?:[^#\\s]*&)?q=ai(?::|%3A)([a-z][a-z'-]*(?:\\.[a-z0-9'-]+)*)"), re("zbmath\\.org/authors/([a-z][a-z'-]*(?:\\.[a-z0-9'-]+)*)")],
        shape: /^[a-z][a-z'-]*(?:\.[a-z0-9'-]+)*$/i,
        web: (id) => "https://zbmath.org/authors/" + id,
    },
    {
        key: "researchgate", name: "ResearchGate", multi: false, wd: "P2038",
        site: /^researchgate\.net(?=[/?#]|$)/i,
        pages: [re("researchgate\\.net/profile/([\\w-]+)")],
        shape: /^[\w-]+$/,
        web: (id) => "https://www.researchgate.net/profile/" + id,
    },
    {
        key: "aminer", name: "AMiner", multi: true, wd: "P5776", lower: true,
        site: /^aminer\.(?:cn|org)(?=[/?#]|$)/i,
        pages: [re("aminer\\.(?:cn|org)/profile/(?:[^/?#\\s]+/)?([0-9a-f]{24})")],
        shape: /^[0-9a-f]{24}$/i,
        web: (id) => "https://www.aminer.cn/profile/" + id,
    },
    {
        key: "cnki", name: "CNKI", multi: true, wd: "P10466",
        site: /^(?:[\w-]+\.)*cnki\.(?:net|com\.cn)(?=[/?#]|$)/i,
        pages: [re("(?:[\\w-]+\\.)*cnki\\.(?:net|com\\.cn)/[^?#\\s]*\\?(?:[^#\\s]*&)?code=(\\d{12})")],
        shape: /^\d{12}$/,
        web: (id) => "https://oversea.cnki.net/kcms/detail/knetsearch.aspx?sfield=au&code=" + id,
    },
    {
        key: "baidu", name: "Baidu Scholar", multi: false, wd: "P5647", upper: true,
        site: /^xueshu\.baidu\.com(?=[/?#]|$)/i,
        pages: [re("xueshu\\.baidu\\.com/scholarID/(CN-B[a-z0-9]+)")],
        shape: /^CN-B[a-z0-9]+$/i,
        web: (id) => "https://xueshu.baidu.com/scholarID/" + id,
    },
    {
        key: "scholarmate", name: "ScholarMate", multi: false, exact: true,
        site: /^scholarmate\.com(?=[/?#]|$)/i,
        pages: [re("scholarmate\\.com/P/([a-z0-9]{4,16})")],
        shape: /^[a-z0-9]{4,16}$/i,
        web: (id) => "https://www.scholarmate.com/P/" + id,
    },
];

/** Every other profile an ORCID record names with its own page ("Loop profile 12345"): one fact, several values. */
export const WV_PP_PROFILE_OTHER = "profile.other";

const BY_KEY = new Map(WV_PP_PROFILES.map((d) => [d.key, d]));
export function wvPpProfile(key: string): WvPpProfileDef | null { return BY_KEY.get(key) || null; }
/** The profiles' facts, in the Identifiers' order. */
export const WV_PP_PROFILE_KEYS: readonly string[] = [...WV_PP_PROFILES.map((d) => d.key), WV_PP_PROFILE_OTHER];

const asWritten = (d: WvPpProfileDef, id: string): string => (d.lower ? id.toLowerCase() : d.upper ? id.toUpperCase() : id);

/** What an address is: a profile of one of the sites (`id`), another page of one of them (`id` ""), or null, no address of
 *  any. The whole text must be the address: no sentence, no bare id. */
export function wvPpProfileRead(text: string): { key: string; id: string } | null {
    const s = String(text || "").trim();
    if (!s || /\s/.test(s)) return null;
    const t = s.replace(/^https?:\/\//i, "").replace(/^www\./i, "");
    for (const d of WV_PP_PROFILES) {
        if (!d.site.test(t)) continue;
        for (const p of d.pages) { const m = p.exec(t); if (m) return { key: d.key, id: asWritten(d, m[1]) }; }
        return { key: d.key, id: "" };
    }
    return null;
}

/** The id of profile `key` from what a hand or a source wrote, bare or as its address; "" when it is neither. */
export function wvPpProfileId(key: string, text: string): string {
    const d = wvPpProfile(key);
    const s = String(text || "").trim();
    if (!d || !s) return "";
    if (d.shape.test(s)) return asWritten(d, s);
    const r = wvPpProfileRead(s);
    return r && r.key === key ? r.id : "";
}

/** One external identifier of an ORCID record: the fact it is, its value, and its own page when it is one of the "other"
 *  ones; null when it has neither a known kind nor a page of its own. */
export function wvPpProfileOfOrcid(type: string, value: string, url: string): { fact: string; value: string; page?: string } | null {
    const t = String(type || "").replace(/\s+/g, " ").trim(), v = String(value || "").replace(/\s+/g, " ").trim(), u = String(url || "").trim();
    const d = WV_PP_PROFILES.find((x) => !!x.orcid && x.orcid.test(t));
    if (d) { const id = wvPpProfileId(d.key, v) || wvPpProfileId(d.key, u); return id ? { fact: d.key, value: id } : null; }
    const r = wvPpProfileRead(u);
    if (r && r.id) return { fact: r.key, value: r.id };
    if (!t || !v || !/^https?:\/\/[^\s/]+/i.test(u)) return null;
    // "Loop profile" and "123456"; a value that already starts with the name is not named twice.
    return { fact: WV_PP_PROFILE_OTHER, value: v.toLowerCase().startsWith(t.toLowerCase()) ? v : t + " " + v, page: u };
}
