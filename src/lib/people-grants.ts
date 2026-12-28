// The grants of a researcher (srcmore140; MJT 2026-12-22 17:11, more sources about them). Three degrees of certainty, never
// mixed on the page:
//   - those they list on ORCID (`activities-summary.fundings` of the record already read): confirmed;
//   - those OpenAlex says they hold (its awards, matched to their profile by computer): suggested;
//   - those their papers name (the works' `awards`): somebody's, often a co-author's. Never a value of the record, never
//     worded as theirs: kept with the works in the cache. The ones they are probably the holder of (lib/people-holder.ts)
//     stand apart, for the user to keep or reject: only the user's word makes one a line of the record.
// The first two are lines of the fact "grant": its title the value, its years, and `grant` (the funder, the number).
// Shapes read from pub.orcid.org and api.openalex.org on 2026-12-22. Pure: no Zotero, no request.

import { WvPpGrantInfo, WvPpGrantSign, WvPpLine, WvPpRecord, wvPpAct, wvPpFold, wvPpGivenToo, wvPpGrantLed, wvPpGroups, wvPpIsOrcidPage, wvPpMerge, wvPpOrcidOff } from "./people-record";
import { wvGiFind, wvGiFinder, wvGiHeld, wvGiValue } from "./people-grantid";
import type { WvGhHold } from "./people-holder";
export { wvPpGrantNo } from "./people-grantid";

const text = (v: unknown): string => (typeof v === "string" || typeof v === "number" ? String(v).replace(/\s+/g, " ").trim() : "");
const obj = (v: unknown): Record<string, unknown> => (v && typeof v === "object" ? v as Record<string, unknown> : {});
// Not `list`: the build then calls a local `list` elsewhere `list2`, and tests read the built text.
const grantObjects = (v: unknown): Record<string, unknown>[] => (Array.isArray(v) ? v.map(obj) : []);
const web = (v: unknown): string => { const u = text(v); return /^https?:\/\/[^\s/]+/i.test(u) ? u : ""; };
const year = (v: unknown): number => { const n = Number(text(v)); return n > 1000 && n < 3000 ? n : 0; };
const span = (from: number, to: number): string => (from && to && from !== to ? from + "–" + to : from || to ? String(from || to) : "");

/** The years of one of OpenAlex's awards. */
export const wvPpGrantYears = (a: Record<string, unknown>): string => span(year(a.start_year), year(a.end_year));

/** The periods a line's `years` were made of, while an answer is read. */
const periods = new WeakMap<WvPpLine, string[]>();

/** `out` with one more grant. One the source already gave (the same title, and the same number or none) is one grant with both
 *  periods, past two their whole span; another number is another grant (lib/people-grantid.ts). */
function put(out: WvPpLine[], base: Pick<WvPpLine, "source" | "status" | "url" | "of">, title: string, info: WvPpGrantInfo, years: string): void {
    if (!title && !info.no) return;
    const { value, had } = wvGiValue(out, title || info.no || "", info.no, wvPpFold, info.by);
    if (had) {
        const all = [...(periods.get(had) || (had.years || "").split(", ")), years].filter((y, i, a) => y && a.indexOf(y) === i);
        periods.set(had, all);
        const ys = all.flatMap((y) => y.split("–").map(Number));
        const joined = all.length > 2 ? span(Math.min(...ys), Math.max(...ys)) : all.join(", ");
        if (joined) had.years = joined;
        if (base.of) wvPpGivenToo(had, base.of);
        if (info.no && !(had.grant && had.grant.no)) had.grant = { ...had.grant, no: info.no };
        if (info.lead) had.grant = { ...had.grant, lead: true, ...(info.leadOf ? { leadOf: info.leadOf } : {}) };
        return;
    }
    const l: WvPpLine = { fact: "grant", value, ...base };
    if (years) l.years = years;
    if (info.by || info.no || info.under || info.iD || info.lead) l.grant = { ...(info.by ? { by: info.by } : {}), ...(info.no ? { no: info.no } : {}), ...(info.under ? { under: info.under } : {}), ...(info.iD ? { iD: info.iD } : {}), ...(info.lead ? { lead: true, ...(info.leadOf ? { leadOf: info.leadOf } : {}) } : {}) };
    out.push(l);
}

/** The grants an ORCID record lists; `page`: the record's page, which says whose they are once the iD is rejected (`of`). ORCID's
 *  "award" is a prize: no grant. */
export function wvPpGrantsFromOrcid(json: unknown, page: string): WvPpLine[] {
    const out: WvPpLine[] = [];
    for (const g of grantObjects(obj(obj(obj(json)["activities-summary"]).fundings).group)) {
        const s = grantObjects(g["funding-summary"])[0];
        if (!s || text(s.type).toLowerCase() === "award") continue;
        const id = grantObjects(obj(s["external-ids"])["external-id"]).find((x) => text(x["external-id-value"]) && text(x["external-id-relationship"]).toLowerCase() !== "part-of") || {};
        const y = (k: string) => year(obj(obj(s[k]).year).value);
        put(out, { source: "orcid", status: "confirmed", url: web(obj(s.url).value) || web(obj(id["external-id-url"]).value) || page, of: [page] },
            text(obj(obj(s.title).title).value), { by: text(obj(s.organization).name), no: text(id["external-id-value"]) }, span(y("start-date"), y("end-date")));
    }
    return out;
}

/** The grants OpenAlex says they hold, its prizes aside; one whose number is already among `held` (ORCID's, the user's) is
 *  not said twice. */
export function wvPpGrantsFromAwards(json: unknown, held: readonly WvPpLine[]): WvPpLine[] {
    const out: WvPpLine[] = [];
    const has = wvGiHeld(held, wvPpFold);
    for (const a of grantObjects(obj(json).results)) {
        const no = text(a.funder_award_id);
        if (text(a.funding_type).toLowerCase() === "prize" || has(text(a.display_name), no, text(obj(a.funder).display_name))) continue;
        put(out, { source: "openalex", status: "suggested", url: web(a.landing_page_url) || web(a.id) || undefined, ...(Array.isArray(a.of) && a.of.length ? { of: a.of as string[] } : {}) },
            text(a.display_name), { by: text(obj(a.funder).display_name), no, under: text(a.under), ...(a.iD === "only" || a.iD === "too" ? { iD: a.iD } : {}), ...(a.lead === true ? { lead: true, ...(text(a.leadOf) ? { leadOf: text(a.leadOf) } : {}) } : {}) }, wvPpGrantYears(a));
    }
    return out;
}

/** The grants of a record from before a line knew which profiles gave it: one that none of the profiles left holds (`held`: all
 *  the grants of their whole answer) was the rejected one's, and goes with it. Not the user's, nor one their ORCID iD found. */
export function wvPpGrantsLost(rec: WvPpRecord, held: readonly WvPpLine[]): void {
    const no = rec.lines.filter((l) => l.fact === "openalex" && l.status === "rejected").map((l) => "https://openalex.org/" + l.value);
    if (!no.length) return;
    for (const l of rec.lines) {
        if (l.fact !== "grant" || l.source !== "openalex" || l.of || l.status === "chosen" || l.status === "rejected" || (l.grant && (l.grant.iD || l.grant.paper))) continue;
        if (!wvGiFind(held, l.value, l.grant && l.grant.no, wvPpFold, l.grant && l.grant.by)) wvPpGivenToo(l, no);
    }
}

/** The same for the grants an ORCID iD found, saved before their lines said which (facts141): of the sources that just gave all
 *  they have by the iD that stands (`said`), a line none of them gave now is a rejected iD's. */
export function wvPpIdGrantsLost(rec: WvPpRecord, said: readonly WvPpLine["source"][]): boolean {
    const no = wvPpOrcidOff(rec.lines);
    let any = false;
    if (no.length) for (const l of rec.lines) if (said.includes(l.source) && wvPpIdGrantUnsaid(l) && wvPpGivenToo(l, no)) any = true;
    return any;
}
/** A grant found by an ORCID iD whose line does not say by which; not one the user has judged. */
export const wvPpIdGrantUnsaid = (l: WvPpLine): boolean => l.fact === "grant" && l.status !== "chosen" && l.status !== "rejected" && !(l.of || []).some(wvPpIsOrcidPage)
    && (l.source === "orcid" || (l.source === "anr" && (!l.grant || !l.grant.sign || l.grant.sign === "lab")) || (l.source === "openalex" && !!l.grant && !!l.grant.iD));

/** A grant papers name: OpenAlex's id, its title and number ("" when it has none), its funder, in how many of them. Told by
 *  lib/people-holder.ts, once it was asked about: `theirs`, why it is probably theirs (OpenAlex names them as its holder, or they
 *  sign its papers, or a paper says so; "" when it is not), `said`, whose the library's papers say it is (lib/people-ack.ts), who signs its papers, its years, its own page. */
export interface WvPpPaperGrant { id: string; name: string; no: string; by: string; n: number; theirs?: "holder" | "signs" | "said" | ""; said?: "me" | "other"; hold?: WvGhHold; years?: string; url?: string; asked?: string[] }

/** The grants the works of these answers name, the most named first. Asked by several profiles (`ids`), each says in `asked`, for
 *  every work naming it, which of them wrote it: one rejected later, its grants go (people-asked.ts). */
export function wvPpGrantsOfWorks(pages: readonly unknown[], ids?: readonly string[]): WvPpPaperGrant[] {
    const many = ids && ids.length > 1 ? new Set(ids) : null;
    const by = new Map<string, WvPpPaperGrant>();
    for (const w of pages.flatMap((p) => grantObjects(obj(p).results))) {
        const seen = new Set<string>();
        const who = many ? grantObjects(w.authorships).map((s) => text(obj(s.author).id).split("/").pop() || "").filter((x) => many.has(x)).join(" ") : "";
        for (const a of grantObjects(w.awards)) {
            const id = text(a.id).split("/").pop() || "";
            if (!id || seen.has(id)) continue;
            seen.add(id);
            const g = by.get(id) || { id, name: text(a.display_name), no: text(a.funder_award_id), by: text(a.funder_display_name), n: 0 };
            g.n++;
            if (many) (g.asked = g.asked || []).push(who);
            by.set(id, g);
        }
    }
    return [...by.values()].filter((g) => g.name || g.no).sort((a, b) => b.n - a.n);
}

/** The line of `lines` that is a grant papers name. */
const lineOf = (lines: readonly WvPpLine[], p: WvPpPaperGrant): WvPpLine | undefined => wvGiFind(lines, p.name || p.no, p.no, wvPpFold, p.by);

/** The user's word on a grant their papers name: a line of the record from now on, so an update never asks again. False when
 *  there is nothing to call it by. */
export function wvPpGrantSay(rec: WvPpRecord, p: WvPpPaperGrant, act: "keep" | "reject", date: string): boolean {
    const value = p.name || p.no;
    if (!value) return false;
    // The record tells it from another grant of the same title (renewals: "Discovery Grant").
    if (!lineOf(rec.lines, p)) {
        wvPpMerge(rec, [{ fact: "grant", value, source: "openalex", status: "suggested", url: p.url || "https://openalex.org/" + p.id, ...(p.years ? { years: p.years } : {}),
            grant: { ...(p.by ? { by: p.by } : {}), ...(p.no ? { no: p.no } : {}), paper: true } }], date);
    }
    const line = lineOf(rec.lines, p);
    return !!line && wvPpAct(rec, "grant", line.value, act);
}

/** A grant's row on the card: its lines, for their sources. `under`: the other name OpenAlex or the ANR gives its holder, while no
 *  one else says it is theirs. `sign`: found at the ANR by the name alone, and why it may be theirs. `papers`: how many of their
 *  papers name it. `lead`: a source says they lead it, by an identifier that is still theirs. */
export interface WvPpGrantRow { title: string; years: string; by: string; no: string; under: string; sign: WvPpGrantSign | ""; lead: boolean; papers: number; url: string; lines: WvPpLine[] }
export interface WvPpGrantCard { own: WvPpGrantRow[]; orcid: WvPpGrantRow[]; openalex: WvPpGrantRow[]; anr: WvPpGrantRow[]; anrname: WvPpGrantRow[]; probable: WvPpPaperGrant[]; papers: WvPpPaperGrant[]; onlyPapers: boolean }

/** The groups of rows that are lines of the record, in the card's order. */
export const WV_PP_GRANT_ROWS = ["own", "orcid", "openalex", "anr", "anrname"] as const;

/** The card's groups: the ones the user typed or kept, those ORCID lists, those OpenAlex suggests, those the ANR has with
 *  their iD, those it has under their name alone -- each the newest first --,
 *  then those the papers name and none of the others is: the ones probably theirs, unless the user rejected them, and the rest.
 *  `whole`: the record itself, where `rec` is what some sources of data tell of it: what the user rejected is read there. */
export function wvPpGrantCard(rec: WvPpRecord, papers: readonly WvPpPaperGrant[], whole: WvPpRecord = rec): WvPpGrantCard {
    const out: WvPpGrantCard = { own: [], orcid: [], openalex: [], anr: [], anrname: [], probable: [], papers: [], onlyPapers: false };
    const held: WvPpLine[] = [], rowOf = new Map<WvPpLine, WvPpGrantRow>();
    const not = whole.lines.filter((l) => l.fact === "grant" && l.status === "rejected");
    for (const g of wvPpGroups(rec, "grant")) {
        // One the papers name, its rejection taken back: undecided again, so among the papers' ones.
        const live = g.filter((l) => l.status !== "rejected" && !(l.status === "suggested" && l.grant && l.grant.paper));
        if (!live.length) continue;
        // Each from the first source that says it: ORCID often lists a grant without its number.
        const said = (k: "by" | "no") => live.map((l) => (l.grant && l.grant[k]) || "").find(Boolean) || "", alone = live.every((l) => l.source === "anr" && l.status !== "chosen");
        held.push(...live);
        const row: WvPpGrantRow = { title: live[0].value, years: (live.find((l) => l.years) || live[0]).years || "", by: said("by"), no: said("no"),
            under: live.every((l) => (l.source === "openalex" || l.source === "anr") && l.status !== "chosen") && live.some((l) => l.grant && l.grant.under) && live.every((l) => l.grant && (l.grant.under || l.grant.sign)) ? (live.map((l) => l.grant && l.grant.under).find(Boolean) || "") : "",
            sign: alone && live.every((l) => l.grant && l.grant.sign) ? live[0].grant!.sign! : "", lead: live.some((l) => wvPpGrantLed(whole.lines, l)), papers: 0,
            url: (live.find((l) => l.url) || live[0]).url || "", lines: live };
        out[live.some((l) => l.source === "orcid") ? "orcid" : live.some((l) => l.source === "me" || l.status === "chosen") ? "own" : !alone ? "openalex" : row.sign ? "anrname" : "anr"].push(row);
        for (const l of live) rowOf.set(l, row);
    }
    const start = (r: WvPpGrantRow) => Number((/\d{4}/.exec(r.years) || [0])[0]);
    for (const k of WV_PP_GRANT_ROWS) out[k].sort((a, b) => start(b) - start(a));
    const mine = wvGiFinder(held, wvPpFold), refused = wvGiFinder(not, wvPpFold);
    for (const p of papers) {
        const at = mine(p.name || p.no, p.no, p.by), row = at && rowOf.get(at);
        if (row) row.papers = Math.max(row.papers, p.n);
        if (at) continue;
        (p.theirs && !refused(p.name || p.no, p.no, p.by) ? out.probable : out.papers).push(p);
    }
    out.onlyPapers = !!out.papers.length && !out.probable.length && !WV_PP_GRANT_ROWS.some((k) => out[k].length);
    return out;
}
