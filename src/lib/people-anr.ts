// The grants of the ANR, the French national research agency (anr141; MJT 2026-12-23 06:40, "Yes, in 1.4.0"): its open data of the
// projects it funds, on data.gouv.fr, asked through that site's API of tables (free, no key). For the one researcher the user
// looks up, and only a suggestion to keep or reject. Two degrees, never mixed:
//   - by the ORCID iD the ANR has for a partner's scientific lead;
//   - by the name, for its rows without an iD (most of 2005-2009): homonyms are the danger, so the whole first name must be the
//     same AND a second sign must say it is them; else nothing is shown. A row with another iD is another person.
// The leads alone are listed, not a project's team. Read on 2026-12-23: the ANR's notice of October 2026 (the columns; "mis à jour
// par l'ANR le 2 de chaque mois"), licence ODbL, https://www.data.gouv.fr/datasets/anr-01-projets-anr-dos-et-dgds-detail-des-projets-et-des-partenaires.
// France 2030's own file has no iD: not asked. Pure: no Zotero, no request.

import { WvPpGrantSign, WvPpLine, wvPpFold } from "./people-record";
import { wvPpGrantNo } from "./people-grantid";
import { WvOaAuthorship, wvOaAuthorName, wvOaNobodysName } from "./openalex";

/** A period's two tables, by the id they keep from one month's file to the next. */
export interface WvAnrFile { leads: string; projects: string }
export const WV_ANR_FILES: readonly WvAnrFile[] = [
    { leads: "4b576f41-8f4a-4f0f-860a-98eca420f3b9", projects: "87d29a24-392e-4a29-a009-83eddcff3e66" },   // Since 2010.
    { leads: "0d691519-9a6c-4d66-a2e0-b9a8b3938968", projects: "74a59cc0-ef79-458a-83e0-f181f9da459f" },   // 2005-2009.
];
export const WV_ANR_FUNDER = "Agence Nationale de la Recherche";

const CODE = "Projet.Code_Decision", P = "Projet.Partenaire.", R = P + "Responsable_scientifique.";
// The laboratory's number (RNSR) is not in the 2005-2009 table, and a column it lacks is an error there.
const leadCols = (f: WvAnrFile): string[] => [CODE, "Projet.Acronyme", P + "Est_coordinateur", P + "Nom_organisme", ...(f === WV_ANR_FILES[0] ? [P + "Code_RNSR"] : []), R + "Nom", R + "Prenom", R + "ORCID"];
const TITLE_COLS = [CODE, "Projet.Titre.Francais", "Projet.Titre.Anglais", "Projet.T0 scientifique", "AAP.Edition"];
/** Rows a request, its most. A family name with more is too common to search by. */
export const WV_ANR_ROWS = 200;

const ask = (table: string, filter: string, value: string, cols: readonly string[]): string => "https://tabular-api.data.gouv.fr/api/resources/" + table + "/data/?" +
    encodeURIComponent(filter) + "=" + encodeURIComponent(value) + "&columns=" + cols.map(encodeURIComponent).join(",") + "&page_size=" + WV_ANR_ROWS;
const isCode = (s: string): boolean => /^ANR-\d\d-[A-Z0-9]{4}-\d{4}$/.test(s);
const byCodes = (table: string, codes: readonly string[], cols: readonly string[]): string => {
    const ok = codes.filter(isCode).slice(0, WV_ANR_ROWS / 4);
    return ok.length ? ask(table, CODE + "__in", ok.join(","), cols) : "";
};
export const wvAnrByOrcid = (f: WvAnrFile, orcid: string): string => ask(f.leads, R + "ORCID__exact", orcid, leadCols(f));
/** The longest part of a name without an accent: the ANR's capitals lost some, and its case does not count there. */
const sure = (s: string, least: number): string => (s.normalize("NFC").match(/[A-Za-z]+/g) || []).filter((x) => x.length >= least).sort((a, b) => b.length - a.length)[0] || "";
/** By the name, its two parts at once, each by what is sure of it: the rows are then compared with the whole name (wvAnrMaybe). */
export const wvAnrByName = (f: WvAnrFile, last: string, first: string): string => {
    const f1 = sure(first, 2);
    return ask(f.leads, R + "Nom__contains", sure(last, 3) || last, leadCols(f)) + (f1 ? "&" + encodeURIComponent(R + "Prenom__contains") + "=" + f1 : "");
};
/** Who leads the partners of these projects; "" when none is a project's number. */
export const wvAnrTeams = (f: WvAnrFile, codes: readonly string[]): string => byCodes(f.leads, codes, leadCols(f));
/** The titles and starts of these projects. */
export const wvAnrTitles = (f: WvAnrFile, codes: readonly string[]): string => byCodes(f.projects, codes, TITLE_COLS);

const text = (v: unknown): string => (typeof v === "string" || typeof v === "number" ? String(v).replace(/\s+/g, " ").trim() : "");
const rowsOf = (json: unknown): Record<string, unknown>[] | null => {
    const d = json && typeof json === "object" ? (json as { data?: unknown }).data : null;
    return Array.isArray(d) ? d.filter((x): x is Record<string, unknown> => !!x && typeof x === "object") : null;
};

/** One partner of one project, and its scientific lead. */
export interface WvAnrRow { code: string; acronym: string; lead: boolean; org: string; lab: string; last: string; first: string; orcid: string }
/** An answer's rows; null when it is none (an error of theirs). */
export function wvAnrRows(json: unknown): WvAnrRow[] | null {
    const got = rowsOf(json);
    return got && got.map((x) => ({ code: text(x[CODE]).toUpperCase(), acronym: text(x["Projet.Acronyme"]), lead: x[P + "Est_coordinateur"] === true, org: text(x[P + "Nom_organisme"]),
        lab: text(x[P + "Code_RNSR"]), last: text(x[R + "Nom"]), first: text(x[R + "Prenom"]), orcid: text(x[R + "ORCID"]).toUpperCase() })).filter((r) => isCode(r.code));
}

/** The person looked for, with every iD of theirs. */
export interface WvAnrWho { last: string; first: string; orcids: readonly string[] }
/** A project: coordinated by them or not; `under`, the other name the ANR has beside their iD; `sign`, when found by the name, with
 *  the institution (`org`) when it is the sign. `orcids`: their iDs it was found by, or those of the laboratory's grants. */
export interface WvAnrGrant { code: string; acronym: string; lead: boolean; lab: string; under: string; sign?: WvPpGrantSign; org?: string; orcids?: string[] }

/** Letters and digits, without accents, case nor punctuation: "Jean-François" and "JEAN FRANCOIS" are one. */
const plain = (s: string): string => wvPpFold(s).replace(/[^\p{L}\p{N}]+/gu, " ").trim();
/** "MARLOW" as a name is written. */
const cased = (s: string): string => (s === s.toUpperCase() ? s.toLowerCase().replace(/(^|[\s'’-])(\p{L})/gu, (_m, a: string, b: string) => a + b.toUpperCase()) : s);
const named = (r: WvAnrRow, who: { last: string; first: string }): boolean => plain(r.last) === plain(who.last) && plain(r.first) === plain(who.first);

/** The projects of the rows that carry an iD of theirs, each once. */
export function wvAnrMine(rows: readonly WvAnrRow[], who: WvAnrWho): WvAnrGrant[] {
    const out = new Map<string, WvAnrGrant>();
    for (const r of rows) {
        if (!r.orcid || !who.orcids.includes(r.orcid)) continue;
        const had = out.get(r.code);
        if (had) { had.lead = had.lead || r.lead; had.lab = had.lab || r.lab; if (!had.orcids!.includes(r.orcid)) had.orcids!.push(r.orcid); continue; }
        // The family name alone tells: first names are shortened, and the iD already says it is them.
        const other = !!r.last && plain(r.last) !== plain(who.last);
        out.set(r.code, { code: r.code, acronym: r.acronym, lead: r.lead, lab: r.lab, under: other ? [cased(r.first), cased(r.last)].filter(Boolean).join(" ") : "", orcids: [r.orcid] });
    }
    return [...out.values()];
}

/** What is known of them for a second sign: the grants their iD gave (`mine`), the names of their institutions, the grants' numbers
 *  their papers name, their co-authors' names, and who leads the partners of the projects in question. */
export interface WvAnrKnown { mine: readonly WvAnrGrant[]; places: readonly string[]; numbers: readonly string[]; coauthors: readonly string[]; teams: readonly WvAnrRow[] }

/** The national bodies thousands work for: no sign of anybody. */
const NATIONAL = /^(centre national de|french national|institut national de (la sante|recherche)|commissariat)/;
/** Whole words in a row, two at least: "CNRS" or "France" is where thousands work. */
export const wvAnrInside = (org: string, place: string): boolean => { const p = plain(place); return p.includes(" ") && p.length >= 8 && !NATIONAL.test(p) && (" " + plain(org) + " ").includes(" " + p + " "); };

/** A name to search by: an initial is anybody's. */
const wvAnrSearchable = (who: { last: string; first: string }): boolean => plain(who.first).replace(/ /g, "").length > 1 && !!plain(who.last);

/** The rows that may be asked about by the name: their whole name, no iD, not a grant their iD gave. */
export function wvAnrMaybe(rows: readonly WvAnrRow[], who: WvAnrWho, mine: readonly WvAnrGrant[]): WvAnrRow[] {
    if (!wvAnrSearchable(who)) return [];
    return rows.filter((r) => !r.orcid && named(r, who) && !mine.some((g) => g.code === r.code));
}

/** The projects found by the name that a second sign says are probably theirs, each once with its first sign. */
export function wvAnrNamed(rows: readonly WvAnrRow[], who: WvAnrWho, known: WvAnrKnown): WvAnrGrant[] {
    const labs = new Set(known.mine.filter((g) => g.lab && !g.under).map((g) => g.lab)), nos = new Set(known.numbers.map((n) => wvPpGrantNo(n, WV_ANR_FUNDER)));
    const people = new Set(known.coauthors.map(plain)), out = new Map<string, WvAnrGrant>();
    for (const r of wvAnrMaybe(rows, who, known.mine)) {
        const sign: WvPpGrantSign | "" = r.lab && labs.has(r.lab) ? "lab" : nos.has(wvPpGrantNo(r.code)) ? "paper" : known.places.some((p) => wvAnrInside(r.org, p)) ? "place"
            : known.teams.some((t) => t.code === r.code && !named(t, who) && plain(t.first).replace(/ /g, "").length > 1 && people.has(plain(t.first + " " + t.last))) ? "coauthor" : "";
        if (sign && !out.has(r.code)) out.set(r.code, { code: r.code, acronym: r.acronym, lead: r.lead, lab: r.lab, under: "", sign, ...(sign === "place" ? { org: r.org } : {}),
            ...(sign === "lab" ? { orcids: [...new Set(known.mine.filter((g) => g.lab === r.lab && !g.under).flatMap((g) => g.orcids || []))] } : {}) });
    }
    return [...out.values()];
}

/** The record's lines of these projects, with what the tables of titles answered: suggested all, whatever they were found by. */
export function wvAnrLines(grants: readonly WvAnrGrant[], titles: readonly unknown[]): WvPpLine[] {
    const by = new Map(titles.flatMap((t) => rowsOf(t) || []).map((x) => [text(x[CODE]).toUpperCase(), x] as const));
    return grants.map((g) => {
        const t = by.get(g.code) || {}, start = /^(?:19|20)\d\d/.exec(text(t["Projet.T0 scientifique"])) || /^(?:19|20)\d\d$/.exec(text(t["AAP.Edition"]));
        return { fact: "grant", value: text(t["Projet.Titre.Anglais"]) || text(t["Projet.Titre.Francais"]) || g.acronym || g.code, source: "anr", status: "suggested",
            url: "https://anr.fr/Project-" + g.code, ...(g.orcids && g.orcids.length ? { of: g.orcids.map((iD) => "https://orcid.org/" + iD) } : {}), ...(start ? { years: start[0] } : {}),
            grant: { by: WV_ANR_FUNDER, no: g.code, ...(g.under ? { under: g.under } : {}), ...(g.sign ? { sign: g.sign } : {}), ...(g.org ? { org: g.org } : {}), ...(g.lead && !g.under && !g.sign ? { lead: true } : {}) } };
    });
}

/** The other authors of the works in these answers of OpenAlex (`ids`: the person's profiles there), each name once. */
export function wvAnrCoauthors(pages: readonly unknown[], ids: readonly string[]): string[] {
    const out = new Set<string>();
    for (const w of pages.flatMap((p) => ((p && (p as { results?: unknown }).results) || []) as { authorships?: WvOaAuthorship[] }[])) {
        for (const a of (w && w.authorships) || []) {
            const au = (a && a.author) || {}, name = wvOaAuthorName(a);
            if (name && !wvOaNobodysName(name) && !ids.includes(text(au.id).split("/").pop() || "")) out.add(name);
        }
    }
    return [...out];
}

/** The ANR's grants of a person: two requests by the iD, two by the name, then who leads the projects a sign is missing for, and the
 *  titles: eight at most. Null when one of them got no answer (`get` says why): half of it would come back as other lines, a
 *  grant's title being what the record finds it by. `held`: the record's lines, where a grant already there keeps its title. */
export async function wvAnrRead(who: WvAnrWho, known: Omit<WvAnrKnown, "mine" | "teams">, held: readonly WvPpLine[], get: (url: string) => Promise<unknown>): Promise<WvPpLine[] | null> {
    const found: WvAnrGrant[][] = WV_ANR_FILES.map(() => []), titles: unknown[] = [];
    if (who.orcids.length) {
        for (const [i, f] of WV_ANR_FILES.entries()) {
            const rows = wvAnrRows(await get(wvAnrByOrcid(f, who.orcids[0])));
            if (!rows) return null;
            found[i] = wvAnrMine(rows, who);
        }
    }
    const mine = found.flat();
    if (wvAnrSearchable(who)) {
        for (const [i, f] of WV_ANR_FILES.entries()) {
            const rows = wvAnrRows(await get(wvAnrByName(f, who.last, who.first)));
            if (!rows) return null;
            let named = wvAnrNamed(rows, who, { ...known, mine, teams: [] });
            const left = [...new Set(wvAnrMaybe(rows, who, mine).map((r) => r.code))].filter((c) => !named.some((g) => g.code === c));
            if (left.length && known.coauthors.length) {
                const teams = wvAnrRows(await get(wvAnrTeams(f, left)));
                if (!teams) return null;
                named = wvAnrNamed(rows, who, { ...known, mine, teams });
            }
            // Under another iD of theirs than the one asked for.
            found[i].push(...wvAnrMine(rows, who).filter((g) => !mine.some((h) => h.code === g.code)), ...named);
        }
    }
    for (const [i, f] of WV_ANR_FILES.entries()) {
        if (!found[i].length) continue;
        const t = await get(wvAnrTitles(f, found[i].map((g) => g.code)));
        if (!rowsOf(t)) return null;
        titles.push(t);
    }
    const had = new Map(held.filter((l) => l.fact === "grant" && l.source === "anr" && l.grant && l.grant.no).map((l) => [l.grant!.no, l.value] as const));
    return wvAnrLines(found.flat(), titles).map((l) => ({ ...l, value: had.get(l.grant!.no) || l.value }));
}
