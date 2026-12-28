// Every service Weavero asks, in ONE table (netset141; MJT 2026-12-23 06:35: "One list, all on"): the names, their order
// and their hosts, for Settings' list (prefs/index.ts bindNetSources), the Source filter and the Data Sources page of a
// researcher (people-srctip.ts wvPpSrcOrder), and the one gate every request passes (lib/net-gate.ts). A request to a host
// that is not here does not leave (test/unit/net-sources.unit.ts reads the code for one). Pure.

/** The services with a tick in Settings, in its order. */
export const WV_NET_IDS = ["openalex", "orcid", "hal", "zbmath", "thesesfr", "idref", "wikidata", "s2", "epmc", "inspire", "anr", "scholar", "ads"] as const;
export type WvNetId = typeof WV_NET_IDS[number];

export interface WvNetSource {
    /** A proper name, never translated. */
    name: string;
    /** Its own pages. */
    home: string;
    /** The hosts asked: exact names. None: nothing is asked online. */
    hosts: readonly string[];
    /** What its terms ask to be said after its name, and the page of those terms. */
    credit?: string;
    terms?: string;
    /** Between two requests, in ms: what its robots.txt or its documentation asks for. */
    gap?: number;
}

/** https://theses.fr/robots.txt and https://www.idref.fr/robots.txt, "Crawl-delay: 5" (netgate140, 2026-12-23); a margin for
 *  the way there. */
export const WV_NET_GAP_MS = 5100;

/** The sources of a researcher's data outside this computer, in the one order they are listed in everywhere. What each
 *  one's terms ask to be said was read on 2026-12-20 (theses.fr and IdRef: "la mention de source « Agence bibliographique de
 *  l'Enseignement supérieur »", Licence Ouverte Etalab; ORCID: its name, a link back; Semantic Scholar's API License
 *  Agreement, section 4: its name; OpenAlex and Wikidata: CC0) and on 2026-12-22 (zbMATH Open, CC BY-SA 4.0; INSPIRE-HEP,
 *  CC0 for most of its data, and no e-mail address may be downloaded; Europe PMC, its publishers' copyright). */
export const WV_NET_SOURCES: Record<string, WvNetSource> = {
    openalex: { name: "OpenAlex", home: "https://openalex.org/", hosts: ["api.openalex.org"] },
    orcid: { name: "ORCID", home: "https://orcid.org/", hosts: ["pub.orcid.org"] },
    hal: { name: "HAL", home: "https://hal.science/", hosts: ["api.archives-ouvertes.fr"] },
    zbmath: { name: "zbMATH Open", home: "https://zbmath.org/", hosts: ["api.zbmath.org"], credit: "FIZ Karlsruhe, CC BY-SA 4.0", terms: "https://api.zbmath.org/v1/static/terms-and-conditions.html" },
    thesesfr: { name: "theses.fr", home: "https://theses.fr/", hosts: ["theses.fr"], gap: WV_NET_GAP_MS, credit: "Agence bibliographique de l’Enseignement supérieur (Abes), Licence Ouverte Etalab" },
    idref: { name: "IdRef", home: "https://www.idref.fr/", hosts: ["www.idref.fr"], gap: WV_NET_GAP_MS, credit: "Agence bibliographique de l’Enseignement supérieur (Abes), Licence Ouverte Etalab" },
    // Its mirror answers when it does not.
    wikidata: { name: "Wikidata", home: "https://www.wikidata.org/", hosts: ["query.wikidata.org", "qlever.dev"] },
    // A file on this computer: nothing asked, so no tick.
    academictree: { name: "Academic Family Tree", home: "https://academictree.org/", hosts: [] },
    s2: { name: "Semantic Scholar", home: "https://www.semanticscholar.org/", hosts: ["api.semanticscholar.org"] },
    // The pages of the talks given at the American Physical Society's meetings (aps140), read on a click.
    aps: { name: "APS Meetings", home: "https://meetings.aps.org/", hosts: ["meetings.aps.org", "meetings-archive.aps.org"] },
    epmc: { name: "Europe PMC", home: "https://europepmc.org/", hosts: ["www.ebi.ac.uk"], terms: "https://europepmc.org/copyright" },
    inspire: { name: "INSPIRE-HEP", home: "https://inspirehep.net/", hosts: ["inspirehep.net"], terms: "https://help.inspirehep.net/knowledge-base/terms-of-use/" },
    // Its open data, on the French state's site of open data; the licence asks for its name (read on 2026-12-23, lib/people-anr.ts).
    anr: { name: "ANR", home: "https://anr.fr/", hosts: ["tabular-api.data.gouv.fr"], credit: "Agence Nationale de la Recherche, ODbL", terms: "https://opendatacommons.org/licenses/odbl/1-0/" },
    scholar: { name: "Google Scholar", home: "https://scholar.google.com/", hosts: ["scholar.google.com"] },
    // Asked for the papers citing a paper and for references, never for a researcher (modules/ads.ts), with the user's own key alone.
    ads: { name: "SciX (NASA ADS)", home: "https://ui.adsabs.harvard.edu/", hosts: ["api.adsabs.harvard.edu"], terms: "https://ui.adsabs.harvard.edu/help/terms/" },
    // Asked for references, never for a researcher (modules/refs.ts, refs-online.ts), on a click. Without an e-mail address
    // of the user's own (lib/crossref-mail.ts), one list a second (its page "Access and authentication", read on 2026-12-23).
    crossref: { name: "Crossref", home: "https://www.crossref.org/", hosts: ["api.crossref.org"], gap: 1000 },
};

/** The sources of a researcher's data, in that order. */
export const WV_NET_PEOPLE: readonly string[] = Object.keys(WV_NET_SOURCES).filter((k) => k !== "crossref" && k !== "ads");

export const wvNetName = (id: string): string => (WV_NET_SOURCES[id] ? WV_NET_SOURCES[id].name : id);

const BY_HOST = new Map(Object.entries(WV_NET_SOURCES).flatMap(([id, s]) => s.hosts.map((h) => [h, id] as const)));

/** The service `url` asks, "" for none of the table: over https only, its exact host. */
export function wvNetOf(url: string): string {
    const m = /^https:\/\/([^/?#]+)/i.exec(String(url || ""));
    return (m && BY_HOST.get(m[1].toLowerCase())) || "";
}

/** Where a redirect of `url` to `location` leads when it stays with the service `url` asks: https, the same host. Else "". */
export function wvNetMoved(url: string, location: string | null): string {
    try {
        const from = new URL(url), to = new URL(String(location || ""), url);
        return wvNetOf(url) && location && to.protocol === "https:" && to.host === from.host && !to.username && !to.password && to.href !== from.href ? to.href : "";
    }
    catch (e) { return ""; }
}

const dayOf = (d: Date): string => d.toLocaleDateString("en-CA");

/** The counts kept in `v` (JSON), of `now`'s day: none of another day's. */
export function wvNetToday(v: unknown, now: Date): Record<string, number> {
    let d: { day?: unknown; n?: unknown } | null = null;
    try { d = typeof v === "string" ? JSON.parse(v) : null; } catch (e) {}
    const out: Record<string, number> = {};
    if (d && d.day === dayOf(now) && d.n && typeof d.n === "object") for (const [k, x] of Object.entries(d.n)) if (WV_NET_SOURCES[k] && Number.isInteger(x) && Number(x) > 0) out[k] = Number(x);
    return out;
}

/** The same with one request more to `id`, to keep. */
export function wvNetTally(v: unknown, id: string, now: Date): string {
    const n = wvNetToday(v, now);
    n[id] = (n[id] || 0) + 1;
    return JSON.stringify({ day: dayOf(now), n });
}
