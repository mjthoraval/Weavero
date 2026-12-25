// The affiliations shown are those a record about the person states, or the user's word (pplook141, MJT 2026-12-23 21:50: "Only
// show the data that you are sure of"): never one OpenAlex read in papers, whatever the record holds. Thousands of made-up
// records, always the same ones (seeded; WV_SHOWN_RECORDS for more). Invented people and places.
import { expect } from "chai";
import { WvPpPlaceRow, wvPpPlaceRows, wvPpPlacesOf } from "../../src/lib/people-places";
import { WvPpLine, WvPpRecord, wvPpGroups, wvPpNewRecord, wvPpNormalizeRecord, wvPpShown } from "../../src/lib/people-record";

const OA = "https://openalex.org/", ORCID = "0000-0002-1825-0097", YEAR = 2026, RECORDS = Number((globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env.WV_SHOWN_RECORDS) || 3000;
/** mulberry32 */
const seeded = (seed: number) => () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

// Two spellings of one place, a place and its wide parent, two that share a ROR id, INSPIRE's short names.
const PLACES = [
    { id: "I1", name: "Fjord University", c: "NO", up: [] }, { id: "I2", name: "Dune College", c: "PE", up: [] }, { id: "I3", name: "Reed School", c: "SE", up: [] },
    { id: "I4", name: "Silt Society", c: "SE", up: [] }, { id: "I5", name: "Silt Institute of Mud", c: "SE", up: ["I4"] }, { id: "I6", name: "The Fjord University", c: "NO", up: [] },
    { id: "I7", name: "Moss Academy", c: "", up: [], ror: "https://ror.org/01abcde23" }, { id: "I8", name: "Academy of Moss", c: "NO", up: [], ror: "https://ror.org/01abcde23" }];
const NAMES = [...PLACES.map((p) => p.name), "Fjord U.", "Dune Coll.", "Loam Laboratory"], LANDS = ["NO", "SE", "PE", "FR"];
type Cache = { date: string; raw: { openalex: Record<string, unknown>; orcid?: unknown; inspire?: unknown }; works?: unknown[]; worksBy?: string[] };

function made(seed: number): { rec: WvPpRecord; cache: Cache } {
    const r = seeded(seed), chance = (p: number) => r() < p, pick = <T>(xs: readonly T[]): T => xs[Math.floor(r() * xs.length)], some = <T>(xs: readonly T[], p: number) => xs.filter(() => chance(p));
    const ids = ["A5000000001", "A5000000002", "A5000000003", "A5000000004"].slice(0, 1 + Math.floor(r() * 4));
    const inst = (p: typeof PLACES[number]) => ({ id: OA + p.id, display_name: p.name, ror: p.ror || null, country_code: p.c || null, lineage: [p.id, ...p.up].map((x) => OA + x) });
    const years = () => some([1998, 2003, 2004, 2006, 2012, 2019, 2020, 2024, 2025, 2026], pick([0.12, 0.3, 0.6]));
    const profile = (id: string) => ({ id: OA + id, display_name: "Rae Fewcombe", last_known_institutions: some(PLACES, 0.2).map(inst), affiliations: some(PLACES, 0.4).map((p) => ({ institution: inst(p), years: years() })) });
    const cache: Cache = { date: "2026-12-01T09:00:00.000Z", raw: { openalex: Object.fromEntries(ids.filter(() => chance(0.93)).map((id) => [id, profile(id)])) } };
    const day = (y: number | null) => (y ? { year: { value: String(y) } } : null);
    if (chance(0.4)) cache.raw.orcid = { "orcid-identifier": { path: ORCID }, "activities-summary": {
        employments: { "affiliation-group": some(NAMES, 0.15).map((name) => ({ summaries: [{ "employment-summary": { "role-title": "Reader", "start-date": day(pick([2004, 2015])), "end-date": day(pick([null, 2018, 2022])), organization: { name, address: { country: pick(LANDS) } } } }] })) },
        educations: { "affiliation-group": some(NAMES, 0.1).map((name) => ({ summaries: [{ "education-summary": { "role-title": pick(["PhD", "MSc"]), "start-date": day(1999), "end-date": day(2003), organization: { name, address: { country: pick(LANDS) } } } }] })) } } };
    if (chance(0.4)) cache.raw.inspire = { hits: { hits: [{ metadata: { control_number: 1000001, ids: [{ schema: "ORCID", value: ORCID }, { schema: "INSPIRE BAI", value: "R.Fewcombe.1" }],
        positions: some(NAMES, 0.2).map((institution) => ({ institution, current: chance(0.6), start_date: "2016", ...(chance(0.2) ? { rank: "PHD" } : {}) })) } }] } };
    if (chance(0.5)) {
        cache.works = Array.from({ length: Math.floor(r() * 8) }, (_x, n) => { const at = some(PLACES, 0.3).map((p) => p.id); return { id: "W" + n, doi: "", title: "Mud " + n, year: pick([2004, 2020, 2025, 2026]), at, aids: some(ids, 0.6).join(" "), ...(chance(0.3) ? { atAll: some(at, 0.6) } : {}) }; });
        cache.worksBy = ids.slice(0, 3);
    }
    const lines: Array<Partial<WvPpLine>> = ids.map((value) => ({ fact: "openalex", value, source: chance(0.1) ? "me" : "openalex", url: OA + value, status: chance(0.45) ? "rejected" : pick(["suggested", "chosen"]) }));
    if (chance(0.7)) lines.push({ fact: "orcid", value: ORCID, source: pick(["me", "openalex"]), url: OA + pick(ids), status: pick(["chosen", "suggested", "suggested", "rejected"]) });
    if (chance(0.4)) lines.push({ fact: "inspire", value: "R.Fewcombe.1", source: "inspire", url: "https://inspirehep.net/authors/1000001", status: pick(["suggested", "chosen", "rejected"]) });
    if (chance(0.3)) lines.push({ fact: "wikidata", value: "Q99", source: "wikidata", url: "https://www.wikidata.org/wiki/Q99", status: pick(["confirmed", "rejected"]) });
    // The lines of any look-up before, by any version, and the user's.
    for (let n = Math.floor(r() * 9); n > 0; n--) {
        const country = chance(0.35), source = pick(["openalex", "openalex", "openalex", "openalex", "inspire", "wikidata", "orcid", "me"] as const), p = pick(PLACES), id = pick(ids);
        const url = source === "openalex" ? OA + id : source === "inspire" ? "https://inspirehep.net/authors/1000001" : source === "wikidata" ? "https://www.wikidata.org/wiki/Q99" : source === "orcid" ? "https://orcid.org/" + ORCID : undefined;
        const line: Partial<WvPpLine> = { fact: country ? "country" : chance(0.1) ? "phd.institution" : "institution", value: country ? pick(LANDS) : source === "openalex" ? p.name : pick(NAMES), source,
            status: source === "me" ? "chosen" : pick(["suggested", "suggested", "suggested", "alternative", "chosen", "rejected"]), date: "2026-11-0" + (1 + Math.floor(r() * 9)) };
        if (url && chance(0.9)) line.url = url;
        if (source === "openalex" && chance(0.35)) line.of = some(ids, 0.6).sort(() => r() - 0.5).map((x) => OA + x);
        if (!country && p.ror && source === "openalex" && chance(0.7)) line.ref = { ror: p.ror };
        if (!country && chance(0.4)) line.years = pick(["2004\u20132024", "2025", "2018\u2013"]);
        if (chance(0.15)) line.isNew = true;
        if (source === "wikidata" && chance(0.3)) line.via = "Q98";
        lines.push(line);
    }
    if (chance(0.25)) { const p = pick(PLACES); lines.push({ fact: "place", value: p.name, source: "openalex", status: pick(["chosen", "rejected"]), date: "2026-11-02" }); }
    if (chance(0.3)) lines.sort(() => r() - 0.5);
    const rec = wvPpNormalizeRecord({ ...wvPpNewRecord("p1", "Fewcombe", "Rae"), lines })!;
    return { rec, cache };
}

const word = (l: WvPpLine) => l.status === "chosen" || l.source === "me";
/** Why `r` is not to be there, "" when it may be. */
function unsure(rec: WvPpRecord, r: WvPpPlaceRow): string {
    const kept = r.kind === "place" ? r.status === "chosen" : r.lines.some(word);
    if (kept) return "";
    if (r.kind === "own") return "nobody's word";
    if (r.kind === "fact") return r.lines.some((l) => l.source !== "openalex") ? r.years && !r.lines.some((l) => l.source !== "openalex" && l.years === r.years) && !(r.place && rec.lines.some((l) => l.fact === "place" && l.status === "chosen")) ? "years nobody said" : "" : "only papers";
    if (!r.place || r.place.source === "openalex") return "only papers";
    return r.place.inPapers && r.years ? "a post with the papers' years" : "";
}

describe("lib/people-places -- nothing only papers say is shown", function () {
    this.timeout(20000 + RECORDS * 20);
    it("thousands of made-up records: every line of the list, and every value of Institution and Country, has a record or the user behind it; reading changes nothing", () => {
        const bad = new Map<string, number>();
        let rows = 0, hidden = 0, keptOnes = 0;
        for (let seed = 1; seed <= RECORDS; seed++) {
            const { rec, cache } = made(seed), was = JSON.stringify([rec, cache]), say = (w: string) => { if (!bad.has(w)) bad.set(w, seed); };
            const places = wvPpPlacesOf(rec, cache, YEAR);
            for (const r of wvPpPlaceRows(rec, places)) {
                const w = unsure(rec, r);
                if (w) say(r.kind + ": " + w);
                rows++;
                if (r.kind === "place" && r.status === "chosen" && r.place!.source === "openalex") keptOnes++;
            }
            for (const f of ["institution", "country"]) {
                for (const v of wvPpShown(rec, f)) if (v.why !== "chosen" && v.sources.every((x) => x === "openalex")) say(f + ": only papers");
                for (const ls of wvPpGroups(rec, f)) if (ls.every((l) => l.source === "openalex" && !word(l) && l.status !== "rejected")) say(f + ": a group of papers");
            }
            if (rec.lines.some((l) => l.fact === "institution" && l.source === "openalex" && l.status === "suggested")) hidden++;
            if (JSON.stringify([rec, cache]) !== was) say("changed by reading");
        }
        expect([...bad].map(([w, seed]) => w + " (first " + seed + ")")).to.deep.equal([]);
        // The generator does reach what it is for.
        expect([rows > RECORDS, hidden > RECORDS / 4, keptOnes > RECORDS / 50], [rows, hidden, keptOnes].join(" ")).to.deep.equal([true, true, true]);
    });
});
