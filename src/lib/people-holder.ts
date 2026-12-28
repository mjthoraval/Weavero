// Whose grant is it, told by the papers that name it (nsfc140; MJT 2026-12-22 22:47: "They are also in my papers
// acknowledgements ... so it should be possible to extract the data automatically"). The holder of a grant signs most of its
// papers. Measured the same day on public grants whose holder is known (all funders): a sample of 580 grants drawn after the rule
// was fixed gave 135 claims, 7 of them another person's (11 by a strict comparison of the names). So never a value of the
// record by itself: the user keeps or rejects each. Where OpenAlex records the holder's name, that decides instead.
//
// By PERSON, not by OpenAlex profile: one person often has two. Two authors of a grant's papers are one when they share a
// profile, an ORCID iD or a full name. Few requests: how many papers each grant has (one request), then the papers of those
// this person can lead, several grants a page. Pure: no Zotero, no request.

import { WV_PP_NAME_FACT, WvPpLine, WvPpRecord, wvPpFold, wvPpFormKey, wvPpHanWhole, wvPpNameForms, wvPpNameKey, wvPpNameMatch, wvPpRejectedForms, wvPpSplitName, wvPpLiveLines } from "./people-record";
import { wvPpAwardsWhole } from "./people-part";
import { wvGiFind } from "./people-grantid";
import { WvPpPaperGrant, wvPpGrantNo, wvPpGrantYears, wvPpGrantsOfWorks } from "./people-grants";
import { WV_PP_API } from "./people-sources";
import { wvOaNobodys, wvOaNobodysName } from "./openalex";

const ghText = (v: unknown): string => (typeof v === "string" || typeof v === "number" ? String(v).trim() : "");
const ghObj = (v: unknown): Record<string, unknown> => (v && typeof v === "object" ? v as Record<string, unknown> : {});
const ghList = (v: unknown): Record<string, unknown>[] => (Array.isArray(v) ? v.map(ghObj) : []);
const ghTail = (v: unknown): string => ghText(v).split("/").pop() || "";

/** The person: their name, its other forms, their OpenAlex profiles, their ORCID iD. */
export interface WvGhWho { last: string; first: string; forms?: readonly string[]; ids: readonly string[]; orcid?: string }
/** Of the `of` papers naming a grant, they sign `n`, last or corresponding on `lead`; the next author signs `next`. */
export interface WvGhHold { n: number; of: number; next: number; lead: number }

/** Grants asked about for one person, at most: a page of OpenAlex's awards. */
export const WV_GH_MAX = 100;
/** Works a page. */
const GH_PAGE = 200;
/** Pages of works read for one person, at most. */
const GH_PAGES = 5;

/** A first name written in full: an initial says nothing sure. */
const ghFullFirst = (first: string): boolean => /\p{L}{2}/u.test(first);
/** Their names as compared: theirs, and the other forms with a first name in full (or in Chinese characters). */
const ghNamesOf = (who: WvGhWho): { last: string; first: string }[] => [{ last: who.last, first: who.first },
    ...(who.forms || []).map(wvPpSplitName).filter((n) => ghFullFirst(n.first) || !!wvPpHanWhole(n.last, n.first))];

/** Who signs the papers of `grant` in these answers; null when none has an author. */
export function wvGhOf(pages: readonly unknown[], grant: string, who: WvGhWho): WvGhHold | null {
    const names = ghNamesOf(who);
    const mine = new Set(who.ids);
    const up = new Map<string, string>();
    const root = (k: string): string => { let x = k; while (up.has(x)) x = up.get(x) as string; return x; };
    const join = (a: string, b: string) => { const x = root(a), y = root(b); if (x !== y) up.set(x, y); };
    const ME = "me";
    const papers = new Map<string, { key: string; lead: boolean }[]>();
    for (const w of pages.flatMap((p) => ghList(ghObj(p).results))) {
        const id = ghTail(w.id);
        if (!id || papers.has(id) || !ghList(w.awards).some((a) => ghTail(a.id) === grant)) continue;
        const au = ghList(w.authorships).map((s, i) => {
            const a = ghObj(s.author), prof = ghTail(a.id), iD = ghTail(a.orcid);
            const said = [ghText(a.display_name), ghText(s.raw_author_name)].filter((n) => !wvOaNobodysName(n)).map(wvPpSplitName);
            // A profile named "Anonymous" is not one person, nor is its ORCID iD.
            const nobodys = wvOaNobodys(s), key = prof && !nobodys ? "p:" + prof : "w:" + id + ":" + i;
            if (iD && !nobodys) join(key, "o:" + iD);
            // A full name joins two profiles; an initial says nothing sure.
            for (const n of said) if (n.first.replace(/[^\p{L}]/gu, "").length > 1 || !n.first) join(key, "n:" + wvPpNameKey(n.last, n.first));
            if (mine.has(prof) || (iD && !nobodys && !!who.orcid && iD.toUpperCase() === who.orcid.toUpperCase()) || said.some((n) => names.some((m) => wvPpNameMatch(m.last, m.first, n.last, n.first) === "exact"))) join(key, ME);
            return { key, lead: s.author_position === "last" || s.is_corresponding === true };
        });
        if (au.length) papers.set(id, au);
    }
    if (!papers.size) return null;
    const me = root(ME), by = new Map<string, number>();
    let lead = 0;
    for (const au of papers.values()) {
        for (const k of new Set(au.map((a) => root(a.key)))) by.set(k, (by.get(k) || 0) + 1);
        if (au.some((a) => a.lead && root(a.key) === me)) lead++;
    }
    const n = by.get(me) || 0;
    by.delete(me);
    return { n, of: papers.size, next: Math.max(0, ...by.values()), lead };
}

/** They are probably its holder: three papers or more, they sign 80 % of them, 40 points ahead of the next author, last or
 *  corresponding author on half of theirs. */
export function wvGhSays(h: WvGhHold | null | undefined): boolean {
    // In whole numbers: 0.8 - 0.4 is not 0.4 in a computer's fractions.
    return !!h && h.of >= 3 && h.n * 10 >= h.of * 8 && (h.n - h.next) * 10 >= h.of * 4 && h.lead * 2 >= h.n;
}

/** The grants worth asking about: their number not `held` already, the most named first. */
export function wvGhAsk(papers: readonly WvPpPaperGrant[], held: readonly string[]): string[] {
    const nos = new Set(held.map((n) => wvPpGrantNo(n)).filter(Boolean));
    return papers.filter((g) => !(g.no && nos.has(wvPpGrantNo(g.no, g.by)))).sort((a, b) => b.n - a.n).slice(0, WV_GH_MAX).map((g) => g.id);
}

/** What OpenAlex records of a grant: how many papers it has, its years, its own page, and whether the holder it names is this person, somebody
 *  else, or not known ("": none named, an initial, a name in another script than theirs). */
export interface WvGhFact { size: number; years: string; url: string; holder: "them" | "other" | "" }

const ghScript = (s: string): string => (/\p{Script=Han}/u.test(s) ? "han" : /\p{Script=Latin}/u.test(s) ? "latin" : "");

function ghHolderOf(li: Record<string, unknown>, who: WvGhWho): WvGhFact["holder"] {
    const iD = ghTail(li.orcid).toUpperCase();
    if (iD && who.orcid) return iD === who.orcid.toUpperCase() ? "them" : "other";
    const said = { last: ghText(li.family_name), first: ghText(li.given_name) };
    // Some records have the whole name in one field, others the two parts the other way round.
    const h = said.last && said.first ? said : wvPpSplitName(said.last || said.first);
    if (!h.last) return "";
    const names = ghNamesOf(who), ways = names.flatMap((m) => [wvPpNameMatch(m.last, m.first, h.last, h.first), wvPpNameMatch(m.last, m.first, h.first, h.last)]);
    if (ways.includes("exact")) return "them";
    if (ways.includes("initials")) return "";
    const s = ghScript(h.last + h.first);
    return s && names.some((m) => ghScript(m.last + m.first) === s) ? "other" : "";
}

/** The grants of an answer of OpenAlex's awards. */
export function wvGhFacts(json: unknown, who: WvGhWho): Map<string, WvGhFact> {
    const out = new Map<string, WvGhFact>();
    for (const a of ghList(ghObj(json).results)) {
        if (ghTail(a.id)) out.set(ghTail(a.id), { size: Number(a.funded_outputs_count) || 0, years: wvPpGrantYears(a), url: /^https?:\/\/[^\s/]+/i.test(ghText(a.landing_page_url)) ? ghText(a.landing_page_url) : "", holder: ghHolderOf(ghObj(a.lead_investigator), who) });
    }
    return out;
}

/** The grants whose papers to read, several a page: the holder not known, half of their papers or more in `own` (how many of
 *  this person's name each). One with more papers than a page is left out: a part of them would say nothing sure. */
export function wvGhBatches(own: ReadonlyMap<string, number>, facts: ReadonlyMap<string, WvGhFact>): string[][] {
    const out: { ids: string[]; n: number }[] = [];
    for (const [id, n] of own) {
        const f = facts.get(id), of = f ? f.size : 0;
        if (!f || f.holder || of < 3 || of > GH_PAGE || n * 2 < of) continue;
        const b = out.find((x) => x.n + of <= GH_PAGE);
        if (b) { b.ids.push(id); b.n += of; }
        else if (out.length < GH_PAGES) out.push({ ids: [id], n: of });
    }
    return out.map((b) => b.ids);
}

/** The person a grant's holder is compared with: their name, its forms but the rejected ones, and their ids. */
function ghWhoOf(rec: WvPpRecord, incoming: readonly WvPpLine[], ids: readonly string[], orcid: string): WvGhWho {
    const no = new Set(wvPpRejectedForms(rec).map(wvPpFormKey));
    return { last: rec.last, first: rec.first, ids, orcid, forms: [...wvPpNameForms(rec), ...incoming.filter((l) => l.fact === WV_PP_NAME_FACT).map((l) => l.value)].filter((f) => !no.has(wvPpFormKey(f))) };
}

const ghGrantKey = (a: Record<string, unknown>): string => { const n = wvPpGrantNo(a.funder_award_id, ghText(ghObj(a.funder).display_name)); return n && n + "|" + ghText(ghObj(a.funder).display_name).toLowerCase(); };

/** OpenAlex's grants of the person's profiles and, by their ORCID iD, those it links to no profile, in one answer: one found both
 *  ways (its id, or its funder and number) is there once. A holder who carries the iD under somebody else's name has that name
 *  in `under`, for the card to say: one of three iDs tried on 2026-12-23 had two family names. An answer that did not come, or was
 *  cut, takes nothing back: a grant `rec` has by the iD, or by a profile, still is. `orcid`: the iD asked by. */
export function wvGhAwards(byProfile: unknown, byOrcid: unknown, rec: WvPpRecord, incoming: readonly WvPpLine[], orcid = ""): { results: Record<string, unknown>[] } {
    const who = ghWhoOf(rec, incoming, [], ""), had = ghList(ghObj(byProfile).results), found = ghList(ghObj(byOrcid).results);
    const marks = (as: Record<string, unknown>[]) => new Set(as.flatMap((a) => [ghTail(a.id), ghGrantKey(a)]).filter(Boolean)), own = marks(had), its = marks(found);
    const inOne = (a: Record<string, unknown>, of: Set<string>) => of.has(ghTail(a.id)) || of.has(ghGrantKey(a));
    // Which of the person's profiles hold it; an answer that does not say, asked by one profile: that one.
    const ids = new Set([...rec.lines, ...incoming].filter((l) => l.fact === "openalex").map((l) => l.value)), stand = [...ids].filter((x) => !rec.lines.some((l) => l.fact === "openalex" && l.value === x && l.status === "rejected"));
    const holders = (a: Record<string, unknown>) => {
        const by = [ghObj(a.lead_investigator), ...ghList(a.investigators)].map((p) => ghTail(ghObj(p.author).id)).filter((x) => ids.has(x));
        const of = by.length || stand.length !== 1 ? by : stand;
        return [...new Set(of)].map((x) => "https://openalex.org/" + x);
    };
    // The iD that found it, by its page: gone with it once the user says the iD is somebody else's (facts141).
    const byPage = (a: Record<string, unknown>) => { const iD = ghTail(ghObj(a.lead_investigator).orcid).toUpperCase() || orcid; return iD ? ["https://orcid.org/" + iD] : []; };
    const givers = (...pages: string[][]) => { const of = [...new Set(pages.flat())]; return of.length ? { of } : {}; };
    // Named as its lead, not one of its investigators: by the profile, else by the name. Found by the iD, it says so already (`iD`).
    const leads = (a: Record<string, unknown>) => {
        const li = ghObj(a.lead_investigator), id = ghTail(ghObj(li.author).id);
        return id ? (stand.includes(id) ? { lead: true, leadOf: id } : {}) : ghHolderOf(li, who) === "them" ? { lead: true } : {};
    };
    const whole = (a: unknown) => !!a && (typeof ghObj(a).whole === "boolean" ? ghObj(a).whole === true : wvPpAwardsWhole([a]));
    const said = rec.lines.filter((l) => l.fact === "grant" && l.source === "openalex" && !!l.grant && !l.grant.paper), allHad = whole(byProfile), allFound = whole(byOrcid);
    const before = (a: Record<string, unknown>) => { const l = wvGiFind(said, ghText(a.display_name), ghText(a.funder_award_id), wvPpFold, ghText(ghObj(a.funder).display_name)); return l && l.grant ? l.grant.iD || "profile" : ""; };
    const byID = (a: Record<string, unknown>) => { const b = allFound ? "" : before(a); return b === "too" || b === "only"; };
    const byAProfile = (a: Record<string, unknown>) => { const b = allHad ? "" : before(a); return b === "too" || b === "profile"; };
    // `iD`: whose word it is once the profile, or the iD, is said to be somebody else's (people-record.ts wvPpLiveLines).
    return { results: [...had.map((a) => { const now = inOne(a, its); return { ...a, ...givers(holders(a), now ? byPage(a) : []), ...leads(a), ...(now || byID(a) ? { iD: "too" } : {}) }; }), ...found.filter((a) => !inOne(a, own)).map((a) => {
        const li = ghObj(a.lead_investigator);
        if (byAProfile(a)) return { ...a, ...givers(byPage(a)), ...leads(a), iD: "too" };
        return { ...a, ...givers(byPage(a)), iD: "only", ...(ghHolderOf(li, who) === "other" ? { under: [ghText(li.given_name), ghText(li.family_name)].filter(Boolean).join(" ") } : {}) };
    })] };
}

/** The grants the works of `pages` name, each with what tells whose it is. `rec` and what its sources just said; `get`: one
 *  request, null when it failed (nothing is then said of its grants: wvGhCarry). At most 1 + GH_PAGES requests. */
export async function wvGhRead(rec: WvPpRecord, incoming: readonly WvPpLine[], ids: readonly string[], orcid: string, pages: readonly unknown[], get: (url: string) => Promise<unknown>): Promise<WvPpPaperGrant[]> {
    const named = wvPpGrantsOfWorks(pages, ids), lines = [...wvPpLiveLines(rec), ...incoming], who = ghWhoOf(rec, incoming, ids, orcid);
    const ask = wvGhAsk(named, lines.map((l) => (l.fact === "grant" && l.grant ? wvPpGrantNo(l.grant.no, l.grant.by) : "")));
    const got = ask.length ? await get(WV_PP_API.openalexGrants(ask)) : null;
    if (!got) return named;
    const facts = wvGhFacts(got, who), asked = new Set(ask), own = new Map(named.filter((g) => asked.has(g.id)).map((g) => [g.id, g.n]));
    const holds = new Map<string, WvGhHold | null>(), lost = new Set<string>();
    for (const b of wvGhBatches(own, facts)) {
        const w = await get(WV_PP_API.openalexGrantWorks(b));
        // More papers than the page: a part of them would say nothing sure.
        const cut = !w || Number(ghObj(ghObj(w).meta).count) > ghList(ghObj(w).results).length;
        for (const id of b) { if (cut) lost.add(id); else holds.set(id, wvGhOf([w], id, who)); }
    }
    return named.map((g) => {
        const f = facts.get(g.id), h = holds.get(g.id);
        if (!f || lost.has(g.id)) return g;
        return { ...g, theirs: f.holder === "them" ? "holder" : wvGhSays(h) ? "signs" : "", ...(h ? { hold: h } : {}), ...(f.years ? { years: f.years } : {}), ...(f.url ? { url: f.url } : {}) };
    });
}

/** `now` with what an earlier look-up told of the grants this one did not ask about, or got no answer for. */
export function wvGhCarry(now: readonly WvPpPaperGrant[], was: unknown): WvPpPaperGrant[] {
    const old = new Map((Array.isArray(was) ? was as WvPpPaperGrant[] : []).map((g) => [g.id, g]));
    return now.map((g) => {
        const o = g.theirs === undefined ? old.get(g.id) : undefined;
        return o && o.theirs !== undefined ? { ...g, theirs: o.theirs, ...(o.hold ? { hold: o.hold } : {}), ...(o.years ? { years: o.years } : {}), ...(o.url ? { url: o.url } : {}), ...(o.said ? { said: o.said } : {}) } : g;
    });
}

/** `named` with what the acknowledgements of the library's papers say of each grant, by its number: said to be theirs, it is
 *  probably; a co-author's, it is not, unless OpenAlex names them as its holder. A number two of them have says nothing. */
export function wvGhSaid(named: readonly WvPpPaperGrant[], says: ReadonlyMap<string, "me" | "other">): WvPpPaperGrant[] {
    const nos = named.map((g) => wvPpGrantNo(g.no, g.by));
    return named.map((g, i) => {
        const s = g.no && nos.indexOf(nos[i]) === nos.lastIndexOf(nos[i]) ? says.get(g.no) : undefined;
        return s ? { ...g, said: s, theirs: g.theirs === "holder" ? "holder" : s === "me" ? "said" : "" } : g;
    });
}
