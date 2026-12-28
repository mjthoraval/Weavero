// The services that take a key of the user's own: THE table. Where the key is kept (lib/key-vault.ts), its field in
// Settings, the request that tries it (lib/key-check.ts) all come from its row; another service is another row, and its
// field in prefs.html.
import { WV_OA_KEY_PREF, WV_OA_KEY_PREF_FIRST } from "./openalex";
import { WV_AD_KEY_PREF, WV_AD_URL } from "./ads";
import { WV_S2_KEY_PREF, WV_S2_KEY_PREF_FIRST } from "./s2-key";

export type WvKeyService = "openalex" | "s2" | "ads";
export interface WvKeyServiceRow {
    /** Its own name, never translated. */
    name: string;
    /** The pref of the key as text (every build before keystore141), and of the encrypted one. */
    clear: string;
    sealed: string;
    /** The first one's name in the first test builds of 1.4.0, in Weavero's branch. */
    first: string;
    /** The field's id in prefs.html; "-check", "-state", "-kept" and "-desc" after it are its button and its lines. */
    field: string;
    /** The one request that tries a key: the cheapest list request; a paper asked for by its DOI. No key in it. */
    url: string;
}
export const WV_KEY_SERVICES: Record<WvKeyService, WvKeyServiceRow> = {
    openalex: {
        name: "OpenAlex", clear: WV_OA_KEY_PREF, sealed: WV_OA_KEY_PREF + ".sealed", first: WV_OA_KEY_PREF_FIRST, field: "wv-oa-key",
        url: "https://api.openalex.org/works?per-page=1&select=id",
    },
    s2: {
        name: "Semantic Scholar", clear: WV_S2_KEY_PREF, sealed: WV_S2_KEY_PREF + ".sealed", first: WV_S2_KEY_PREF_FIRST, field: "wv-s2-key",
        url: "https://api.semanticscholar.org/graph/v1/paper/DOI:10.1038/171737a0?fields=paperId",
    },
    ads: {
        name: "SciX (NASA ADS)", clear: WV_AD_KEY_PREF, sealed: WV_AD_KEY_PREF + ".sealed", first: "weavero.adsApiKey", field: "wv-ads-key",
        url: WV_AD_URL.paper("10.1086/345794"),
    },
};
export const WV_KEY_SERVICE_IDS = Object.keys(WV_KEY_SERVICES) as WvKeyService[];
