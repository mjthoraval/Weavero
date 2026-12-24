// Researchers: what of a kept look-up is still theirs (the review of 2026-12-23, r3-lineage.md 2). OpenAlex's works and Europe
// PMC's are lists asked for by an id; the user may since have rejected or changed that id. The cache says which ids its lists
// were asked by (`worksBy`, `epmc.by`), and is read through wvPpCacheOf wherever they are shown or counted. Nothing is erased:
// the id restored, its list is back without a request. What writes the cache reads it whole.

import { WvPpRecord, wvPpGivenToo, wvPpIds, wvPpS2Join, wvPpSame } from "./people-record";
import type { WvPpPaperGrant } from "./people-grants";
import { WV_PP_YEAR_NONE, wvPpCutOf, wvPpReach } from "./people-rest";
import { WvPpS2, WvPpS2Paper, WvPpWork, wvPpFromOpenAlexAuthor, wvPpWorkBy } from "./people-sources";

const digits = (id: unknown): string => (typeof id === "string" ? id.replace(/\D/g, "") : "");

/** A work by these authors is not only a rejected profile's. */
const theirWork = (aids: string, gone: ReadonlySet<string>, mine: ReadonlySet<string>): boolean => { const a = aids.split(" ").map(digits); return !a.some((x) => gone.has(x)) || a.some((x) => mine.has(x)); };

function grantsLeft(grants: WvPpPaperGrant[], gone: ReadonlySet<string>, mine: ReadonlySet<string>): WvPpPaperGrant[] {
    const touched = (g: WvPpPaperGrant) => !!g && Array.isArray(g.asked) && g.asked.some((a) => a.split(" ").some((x) => gone.has(digits(x))));
    if (!grants.some(touched)) return grants;
    return grants.map((g) => {
        if (!touched(g)) return g;
        const asked = (g.asked as string[]).filter((a) => theirWork(a, gone, mine)), out: WvPpPaperGrant = { ...g, asked, n: asked.length };
        if (out.theirs === "signs") { out.theirs = ""; delete out.hold; }
        return out;
    }).filter((g) => !g || !g.asked || g.asked.length).sort((a, b) => b.n - a.n);
}

/** The OpenAlex profile(s) of `profiles` that wrote the most of the papers Semantic Scholar's author `id` is on: the record
 *  was chosen by these works (lib/people-sources.ts wvPpS2Pick). `papers`: its answer for `dois`, in that order. */
export function wvPpS2By(papers: ReadonlyArray<WvPpS2Paper | null>, dois: readonly string[], works: ReadonlyArray<{ doi?: string } & Pick<WvPpWork, "aids" | "own">>, id: string, profiles: readonly string[]): string[] {
    const of = new Map(works.map((w) => [String(w.doi || "").toLowerCase(), wvPpWorkBy(w)]));
    const n = profiles.map(() => 0);
    papers.forEach((p, i) => {
        if (!((p && p.authors) || []).some((a) => a && String(a.authorId || "") === id)) return;
        const aids = of.get(String(dois[i] || "").toLowerCase()) || [];
        profiles.forEach((x, k) => { if (aids.includes(digits(x))) n[k]++; });
    });
    const most = Math.max(0, ...n);
    return most ? profiles.filter((_x, k) => n[k] === most) : [];
}

/** Semantic Scholar's records the user rejected: the record's, and those only the cache has (gsqrow141 wrote them there). */
export const wvPpS2Off = (rec: Pick<WvPpRecord, "s2off">, cache: object | null | undefined): WvPpS2[] => wvPpS2Join(rec.s2off, (cache as { s2off?: unknown } | null | undefined)?.s2off);

/** What a record saved before pplrev141e lacks, taken over from its cache: the rejected Semantic Scholar records, and which
 *  OpenAlex profiles gave a line that has the address of one alone. True when that changes the record. */
export function wvPpOldTaken(rec: WvPpRecord, cache: object | null | undefined): boolean {
    let any = false;
    const s2 = wvPpS2Off(rec, cache);
    if (s2.length > (rec.s2off || []).length) { rec.s2off = s2; any = true; }
    const profiles = (cache as { raw?: { openalex?: Record<string, unknown> } } | null | undefined)?.raw?.openalex || {};
    const ids = rec.lines.filter((l) => l.fact === "openalex").map((l) => l.value);
    if (ids.length < 2) return any;
    const said = ids.flatMap((a) => (profiles[a] ? wvPpFromOpenAlexAuthor(profiles[a]).lines : []));
    for (const l of rec.lines) {
        if (l.source !== "openalex" || l.of || l.via || l.fact === "openalex" || l.fact === "grant") continue;
        if (wvPpGivenToo(l, said.filter((x) => x.fact === l.fact && wvPpSame(l.fact, l.value, x.value, l.ref, x.ref)).map((x) => x.url || "").filter(Boolean))) any = true;
    }
    return any;
}

/** `cache` as its file has it, without what is said of a list that is not there any more: 1.3.x writes `works` and `worksCount`
 *  again and leaves the fields it does not know as they were (j6-people-data.md 3). Its works do not say the grants they name
 *  (`gr`), which every reading since worksall141 writes: a list where none does is not the one these fields were written with.
 *  A day alone is the list's own: kept by a look-up whose works did not come. */
export function wvPpCacheOwn<C extends object | null>(cache: C): C {
    const works = cache && (cache as { works?: unknown }).works, said = ["worksFrom", "worksBack", "worksBy"];
    if (!cache || !said.some((k) => k in cache) || !Array.isArray(works) || !works.length || works.some((w) => w && (w as WvPpWork).gr !== undefined)) return cache;
    const out = { ...cache } as Record<string, unknown>;
    for (const k of [...said, "worksDate"]) delete out[k];
    return out as C;
}

/** `cache` as `rec` stands now, itself when nothing in it is another person's:
 *  - `epmc` only while the ORCID iD it was asked by is the record's; a list that does not say it (before this) counts as
 *    asked by the iD there now, so with none it is not shown;
 *  - of `works`, not those of a profile no longer the record's: a work goes when its authors name such a profile and none of
 *    the record's; all go when no profile they were asked by is left. A cache that does not say them: every profile the record
 *    has a line of, rejected or not. `worksCount` then counts what is left, and what was never read of a list that was cut
 *    (three pages of 200): at most what the profiles left say they have. How far back it was read (`worksFrom`,
 *    lib/people-rest.ts) is then what the record's profiles were read back to, and a profile it was never read by (added,
 *    restored, or past the three a look-up asks for) is said (`worksLack`): never whole then (worksall141b);
 *  - `grants`, the ones those works name: gone with the last of the profiles they were asked by (joinrev141). With one of
 *    several left, as the works: a grant goes with the last work naming it, and counts those left (`asked`, pplrev141). That
 *    they sign its papers was said with the rejected profile's among them: taken back until the next look-up. An older cache
 *    does not say whose work named a grant: it stays until then;
 *  - `s2`, Semantic Scholar's figures, only while a profile whose works chose that record is theirs (pplrev141d). Figures that
 *    do not say it: chosen by the works of every profile asked by. Nor a record the user rejected (wvPpS2Off): the cache can
 *    be of before, or an older version have asked for it again. */
export function wvPpCacheOf<C extends object | null | undefined>(rec: WvPpRecord, cache: C): C {
    if (!cache) return cache;
    const c = cache as { works?: unknown; worksBy?: unknown; worksCount?: number; worksFrom?: number; grants?: unknown; s2?: { by?: unknown; id?: unknown } | null; epmc?: { by?: string } | null; raw?: { openalex?: Record<string, { works_count?: unknown } | null> } };
    const out: Record<string, unknown> = {};
    let have = 0;
    if (c.epmc) {
        const by = c.epmc.by, iDs = wvPpIds(rec, "orcid");
        if (by ? !iDs.some((x) => wvPpSame("orcid", x, by)) : !iDs.length) out.epmc = undefined;
    }
    const s2 = c.s2;
    if (s2 && wvPpS2Off(rec, cache).some((o) => o.id === s2.id)) out.s2 = undefined;
    const some = (x: unknown): x is unknown[] => Array.isArray(x) && x.length > 0;
    if (some(c.works) || some(c.grants) || c.s2) {
        const mine = new Set(wvPpIds(rec, "openalex").map(digits));
        const asked = (Array.isArray(c.worksBy) ? c.worksBy as unknown[] : rec.lines.filter((l) => l.fact === "openalex").map((l) => l.value)).map(digits);
        const gone = new Set(asked.filter((a) => !mine.has(a)));
        const left = asked.some((a) => mine.has(a));
        const chose = c.s2 && some(c.s2.by) ? c.s2.by.map(digits) : asked;
        if (c.s2 && chose.length && !chose.some((a) => mine.has(a))) out.s2 = undefined;
        if (gone.size && some(c.grants)) { const g = left ? grantsLeft(c.grants as WvPpPaperGrant[], gone, mine) : []; if (g !== c.grants) out.grants = g; }
        if (gone.size && some(c.works)) {
            const works = left ? (c.works as Array<WvPpWork | null>).filter((w) => theirWork(wvPpWorkBy(w).join(" "), gone, mine)) : [];
            if (works.length < c.works.length) {
                const unread = left ? Math.max(0, (Number(c.worksCount) || 0) - c.works.length) : 0, all = Object.entries((c.raw && c.raw.openalex) || {});
                have = all.reduce((n, [id, a]) => n + (mine.has(digits(id)) ? Number(a && a.works_count) || 0 : 0), 0);
                out.works = works; out.worksCount = works.length + Math.min(unread, Math.max(0, have - works.length));
            }
        }
    }
    const ids = Array.isArray(c.works) ? wvPpIds(rec, "openalex") : [];
    if (ids.length) {
        const reach = wvPpReach(c, ids), lack = reach.filter((y) => y === WV_PP_YEAR_NONE).length, from = Math.max(0, ...reach.filter((y) => y !== WV_PP_YEAR_NONE)), cut = wvPpCutOf(c);
        if (lack) out.worksLack = lack;
        if (from !== (cut ? cut.from : 0)) { out.worksFrom = from; if (!from) out.worksCount = ((out.works || c.works) as unknown[]).length; }
        // How many there are of the profiles left is not known: not that these are all.
        if (from && out.works && !(have && Number(c.worksCount))) out.worksCount = 0;
    }
    return Object.keys(out).length ? { ...cache, ...out } : cache;
}
