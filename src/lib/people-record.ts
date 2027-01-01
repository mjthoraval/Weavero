// People (plan approved by MJT 2026-11-22, branch people2: "I want that data
// only in Weavero, in a structured way, with a special interface especially
// designed to build and check the data on other researchers"): the RECORD of
// a researcher -- its facts, each with every source's value and the user's
// decision -- and the rules that merge a fetch into it and decide which value
// the People tab shows. Pure: no Zotero, no DOM. The store is
// <data dir>/weavero/people.json (modules/people.ts, lib/store.ts); nothing of
// it is ever written into a Zotero library.
//
// A record holds one LINE per (fact, value, source): the value, its years, the
// source's record (a web page), when it was fetched, its status. Identifiers
// (ORCID, OpenAlex, IdRef, Wikidata) are facts like the others: confirmed or
// not, chosen or rejected. Links between researchers are facts too ("link.*",
// several values each), whose line carries the other person's ids (`ref`).
//
// Status: chosen (the user kept it, or typed it: source "me"), confirmed
// (ORCID, theses.fr, IdRef -- confirmed automatically, MJT's answer 3 of the
// research doc), suggested (OpenAlex, Wikidata, the followed list),
// alternative (a value of a one-value fact the user did not keep), rejected
// (never shown nor suggested again). "New": a value that arrived after the
// fact had others -- a later conflict. Every choice survives every Refresh:
// a fetch never changes a status the user set, and nothing is deleted.
//
// The rules came from the first People build (lib/people-note.ts, branch
// people, 2026-11-22) without its note format.
//
// Academic genealogy (branch trees, MJT 2026-11-23 "Ok to integrate the data you
// suggest"; ported in devline's names by the trees merge plan of 2026-12-11,
// Phase A, MJT's Q1-Q6 all A): the model is declared and normalized here, with
// no producer and no interface yet. Devline's names are shipped stored data and
// keep their meaning; trees' meanings got new names.
// - Link-out identifiers (WV_PP_LINKOUT_KEYS): Academic Family Tree (Wikidata
//   P2381, the fact "academictree"; the record field `aft` is another thing),
//   Mathematics Genealogy Project (P549), AstroGen (P8880), INSPIRE-HEP (P2930):
//   pages elsewhere, never an identity key.
// - Source "academictree": ids the user confirms or Wikidata gives. The AFT
//   extract itself stays a live read (lib/people-aft.ts), never record lines.
// - The user's own thesis items: source "items" (trees' "library", Q3 = A),
//   suggested until kept.
// - Facts with no producer yet are `pending`: kept on load and save (their data
//   round-trips), left out of WV_PP_FACTS_LIVE and WV_PP_LINKS, so no list,
//   queue, picker, pane or filter offers them. Wikidata's "student of" (P1066)
//   and "student" (P802) are the weaker links "link.mentor" / "link.mentee";
//   theses.fr's committees are "link.committee" (who sat on the person's own
//   jury) and "link.juryof" (whose jury the person sat on, Q4 = A); a Wikidata
//   item the user said is the same person is "wikidata.same".
// - A line's genealogy fields: `via` (read through a "wikidata.same" item),
//   `rev` (stored only on the OTHER person's Wikidata item), `sourceRefs` (the
//   source's own references, Wikidata P854 / P248 -- never `ev`, the user's own
//   evidence in a Zotero item), `juryRole` and `thesis` (a committee link's
//   roles and thesis).
// - ONE live-lines rule (wvPpLiveLines): a line read through a Wikidata item
//   the user said is NOT this person is out of every reading -- the shown
//   values, the groups, the name forms (author matching, Citing my work), the
//   ids, the relation views -- not only out of the display. A no-op while no
//   line has `via`.
// - `hiddenWorks`: publications the user said are not this researcher's ("Not
//   by This Researcher", OpenAlex crediting a homonym). Apart from `own.drop`
//   (the You record's "do not count as my paper"); on the You record a hidden
//   work is not counted either (Q5 = A, lib/citing.ts wvCtCounted).

import { wvHanName, wvHanOf, wvHanTurned, wvNamesIn } from "./people-han";
import { wvNetName } from "./net-sources";
import { wvPpNoteValid } from "./people-note";
import { WV_PP_ORG_FACTS, wvPpInspireNearest, wvPpOrgKey, wvPpRorId } from "./people-org";
import { WV_PP_PROFILES, WV_PP_PROFILE_KEYS, WV_PP_PROFILE_OTHER, wvPpProfile, wvPpProfileId } from "./people-profiles";
import { wvGiAgain, wvGiApart, wvGiIncoming, wvGiRefused } from "./people-grantid";
import type { WvPpS2 } from "./people-sources";
import { wvPpFirstFit, wvPpGivenFirst, wvPpNameAgain, wvPpNameTidy, wvPpNameWhole, wvPpSplitName } from "./people-cut";

export type WvPpStatus = "chosen" | "confirmed" | "suggested" | "alternative" | "rejected";
/** "items": a spelling of the name on your libraries' items (people4, the
 *  Other names row), and later the user's own thesis items (trees' "library"
 *  source folded in, Q3 = A); "academictree": the Academic Family Tree (trees);
 *  "scholar": the page of their Google Scholar profile, once it is theirs (gsfacts140);
 *  "me": what the user typed. */
export type WvPpSource = "orcid" | "openalex" | "thesesfr" | "idref" | "hal" | "zbmath" | "inspire" | "anr" | "wikidata" | "academictree" | "scholar" | "radar" | "items" | "me";
export type WvPpWhy = "chosen" | "confirmed" | "suggested";

export interface WvPpFactDef {
    key: string;
    /** Several values hold at once (co-advisors, profiles, pages, links). */
    multi: boolean;
    /** An identifier (value normalized). */
    id?: boolean;
    /** One value is shown, but several may well be true at the same time (two institutions, two countries): the others are
     *  a disagreement only when the sources contradict each other (wvPpDiffer). */
    several?: boolean;
    /** A link to another researcher: its lines carry `ref`. */
    link?: boolean;
    /** The value may come with years ("2018–2026"). */
    years?: boolean;
    /** A form of the person's name: compared as a name ("Saubrel, A" is "A.
     *  Saubrel"), never "new" nor a conflict -- the forms add up. */
    forms?: boolean;
    /** Values that add up (research topics): a later one is never "new", nothing to check. */
    adds?: boolean;
    /** Declared so that its data round-trips (the normalizer keeps it), with no
     *  producer and no interface yet: out of WV_PP_FACTS_LIVE and WV_PP_LINKS. */
    pending?: boolean;
    /** Sources by preference when nobody chose: the first wins. */
    prefer: WvPpSource[];
}

// Every source goes in every list: wvPpShown ranks a source missing from one
// FIRST (Math.max(0, indexOf) = 0). "items" holds trees' "library" slot in the
// PhD, job and id lists (a thesis item before an OpenAlex guess); today its only
// lines are name.other, ranked by P_NAME, so the move changes nothing shown.
export const WV_PP_PREFER: Record<"phd" | "job" | "id" | "bio" | "name", readonly WvPpSource[]> = {
    phd: ["me", "thesesfr", "orcid", "idref", "hal", "zbmath", "inspire", "anr", "wikidata", "academictree", "items", "openalex", "scholar", "radar"],
    job: ["me", "orcid", "openalex", "scholar", "wikidata", "academictree", "thesesfr", "idref", "hal", "zbmath", "inspire", "anr", "items", "radar"],
    id: ["me", "orcid", "idref", "thesesfr", "hal", "zbmath", "inspire", "anr", "openalex", "wikidata", "academictree", "scholar", "items", "radar"],
    bio: ["me", "wikidata", "idref", "hal", "zbmath", "inspire", "anr", "orcid", "thesesfr", "openalex", "scholar", "radar", "items", "academictree"],
    name: ["me", "orcid", "wikidata", "openalex", "items", "idref", "hal", "zbmath", "inspire", "anr", "thesesfr", "scholar", "radar", "academictree"],
};
const P_PHD = WV_PP_PREFER.phd as WvPpSource[];
const P_JOB = WV_PP_PREFER.job as WvPpSource[];
const P_ID = WV_PP_PREFER.id as WvPpSource[];
const P_BIO = WV_PP_PREFER.bio as WvPpSource[];
const P_NAME = WV_PP_PREFER.name as WvPpSource[];

/** The fact of the other forms of a researcher's name (people4, MJT
 *  2026-11-24: "Other forms of the name should also be displayed"): ORCID's
 *  name, credit name and other names, OpenAlex's display_name and
 *  display_name_alternatives, Wikidata's label and aliases, the spellings of
 *  your items, and the user's own. Every form not rejected counts when an
 *  author is matched to the researcher by name. */
export const WV_PP_NAME_FACT = "name.other";

/** The facts written as a country: an ISO 3166-1 alpha-2 code ("FR"), shown
 *  by its name in the interface's language (wvPpCountryName). */
export const WV_PP_COUNTRY_FACTS = ["country", "phd.country"];

export const WV_PP_FACTS: WvPpFactDef[] = [
    { key: "orcid", multi: false, id: true, prefer: P_ID },
    { key: "openalex", multi: true, id: true, prefer: P_ID },
    { key: "idref", multi: false, id: true, prefer: P_ID },
    { key: "wikidata", multi: false, id: true, prefer: P_ID },
    // Other Wikidata items of the same person: Use (chosen) or Not the same
    // (rejected). Never an identity key of its own; wvPpRecordIs reads it with
    // "wikidata". Pending until its producer (plan B3).
    { key: "wikidata.same", multi: true, id: true, pending: true, prefer: P_ID },
    // Link-out ids (WV_PP_LINKOUT_KEYS): a page about the person elsewhere, never
    // an identity key. "academictree" is Wikidata P2381 (trees called this fact
    // "aft"; the record field `aft` keeps devline's meaning).
    { key: "academictree", multi: false, id: true, prefer: P_ID },
    { key: "mgp", multi: false, id: true, prefer: P_ID },
    { key: "astrogen", multi: false, id: true, prefer: P_ID },
    { key: "inspire", multi: false, id: true, prefer: P_ID },
    // Their profiles elsewhere (lib/people-profiles.ts: Google Scholar, ResearcherID, Scopus, HAL, ResearchGate, AMiner,
    // CNKI, Baidu Scholar, ScholarMate, then ORCID's other ones; ids140, MJT 2026-12-22 11:33 and 11:36): links, never an
    // identity key.
    ...WV_PP_PROFILES.map((x): WvPpFactDef => ({ key: x.key, multi: x.multi, id: true, prefer: P_ID })),
    { key: WV_PP_PROFILE_OTHER, multi: true, id: true, prefer: P_ID },
    { key: WV_PP_NAME_FACT, multi: true, forms: true, prefer: P_NAME },
    { key: "position", multi: false, several: true, years: true, prefer: P_JOB },
    { key: "institution", multi: false, several: true, years: true, prefer: P_JOB },
    // The country of the current institution (people3, MJT 2026-11-24): ORCID's
    // current employment's organization.address.country, OpenAlex's
    // last_known_institutions[].country_code (lib/people-sources.ts).
    { key: "country", multi: false, several: true, prefer: P_JOB },
    { key: "phd.institution", multi: false, prefer: P_PHD },
    // The country of the PhD: ORCID's PhD education's organization.address.country;
    // "FR" for a thesis theses.fr lists (it lists the theses defended in France).
    { key: "phd.country", multi: false, prefer: P_PHD },
    { key: "phd.year", multi: false, prefer: P_PHD },
    { key: "phd.thesis", multi: false, prefer: P_PHD },
    // Wikidata's date of birth (P569), its year alone; only where Wikidata has it.
    { key: "birth.year", multi: false, prefer: P_BIO },
    { key: "web", multi: true, prefer: P_JOB },
    // What they work on: the topics of their Google Scholar profile, in their own words (gsfacts140, MJT 2026-12-22
    // 15:26), and the main fields of their works in zbMATH Open (srcmore140). Never the tags, which are the user's.
    { key: "topics", multi: true, adds: true, prefer: P_JOB },
    // The grants they list on ORCID and those OpenAlex says they hold (srcmore140, lib/people-grants.ts): a card of their own.
    { key: "grant", multi: true, adds: true, years: true, prefer: P_JOB },
    // The user's word (kept, removed) on a place of their history (affdates140). Pending: no list of values of its own, the
    // history is read from the sources' answers (lib/people-places.ts) and drawn by modules/people-places.ts.
    { key: "place", multi: true, adds: true, years: true, pending: true, prefer: P_JOB },
    { key: "link.advisor", multi: true, link: true, years: true, prefer: P_PHD },
    { key: "link.coadvisor", multi: true, link: true, years: true, prefer: P_PHD },
    { key: "link.postdoc", multi: true, link: true, years: true, prefer: P_JOB },
    { key: "link.lab", multi: true, link: true, years: true, prefer: P_JOB },
    { key: "link.linked", multi: true, link: true, prefer: P_JOB },
    { key: "link.student", multi: true, link: true, years: true, prefer: P_PHD },
    // Trees' link facts, pending until their producers (plan B2, B4).
    // Wikidata's "student of" (P1066): a teacher, not said to be a PhD advisor.
    { key: "link.mentor", multi: true, link: true, years: true, pending: true, prefer: P_PHD },
    // Wikidata's "student" (P802): a student, not said to be a PhD student.
    { key: "link.mentee", multi: true, link: true, years: true, pending: true, prefer: P_PHD },
    // The members of the person's own thesis committee (theses.fr), with their roles.
    { key: "link.committee", multi: true, link: true, years: true, pending: true, prefer: P_PHD },
    // The theses whose committee the person sat on: their authors (theses.fr).
    { key: "link.juryof", multi: true, link: true, years: true, pending: true, prefer: P_PHD },
];
const FACT_BY_KEY = new Map(WV_PP_FACTS.map((d) => [d.key, d]));
export function wvPpFact(key: string): WvPpFactDef | null { return FACT_BY_KEY.get(key) || null; }
/** The facts in play: every fact not `pending`. Every loop over the facts
 *  that reaches the screen goes over these. */
export const WV_PP_FACTS_LIVE = WV_PP_FACTS.filter((d) => !d.pending);
/** The facts that link a researcher to another, in the record's order (the
 *  pending ones left out: no queue, picker or pane offers them yet). */
export const WV_PP_LINKS = WV_PP_FACTS_LIVE.filter((d) => d.link).map((d) => d.key);
/** The facts of a researcher's Facts section, in the record's order: every one
 *  that is no identifier, no other form of the name and no link -- position,
 *  institution, country, the PhD's institution, country, year and thesis, the
 *  year of birth, the web pages. The page shows them (people.ts), and the
 *  Researchers tab's right pane all of them too (MJT 2026-11-27, "like the full
 *  page's view mode"; people-pane.ts). */
export const WV_PP_FACTS_SHOWN = WV_PP_FACTS_LIVE.filter((d) => !d.id && !d.forms && !d.link && d.key !== "grant").map((d) => d.key);
/** The identifiers a person or a link target is found by. Only these decide
 *  "same person" (wvPpSameRef, wvPpRecordIs, the duplicates). */
export const WV_PP_ID_KEYS = ["orcid", "openalex", "idref", "wikidata"] as const;
/** Link-out ids (trees): a page about the person elsewhere -- Academic Family
 *  Tree (P2381), Mathematics Genealogy Project (P549), AstroGen (P8880),
 *  INSPIRE-HEP (P2930). Never fetched by, never an identity key; not in the Ids
 *  section until their producer (plan B1). */
export const WV_PP_LINKOUT_KEYS = ["academictree", "mgp", "astrogen", "inspire"] as const;
export type WvPpIdKey = typeof WV_PP_ID_KEYS[number];
/** The identifiers shown: the identity keys, INSPIRE's (its producer: lib/people-inspire.ts), then the profiles elsewhere (which say who no one is). */
export const WV_PP_ID_ROWS: readonly string[] = [...WV_PP_ID_KEYS, "inspire", ...WV_PP_PROFILE_KEYS];

/** Each source: its proper name (never translated), and the status a value
 *  it gives gets on its own (MJT's answer 3: ORCID and theses.fr facts are
 *  confirmed automatically; IdRef is theses.fr's own authority file). */
export const WV_PP_SOURCES: Record<WvPpSource, { name: string; auto: WvPpStatus; guess?: readonly string[] }> = {
    orcid: { name: wvNetName("orcid"), auto: "confirmed" },
    thesesfr: { name: wvNetName("thesesfr"), auto: "confirmed" },
    // `guess`: what its cataloguers note without a check, suggested all the same.
    idref: { name: wvNetName("idref"), auto: "confirmed", guess: ["birth.year", "position"] },
    // HAL's author reference, by the ORCID iD (ids140).
    hal: { name: wvNetName("hal"), auto: "suggested" },
    // zbMATH Open's author record, by the ORCID iD or the id the user kept (srcmore140).
    zbmath: { name: wvNetName("zbmath"), auto: "suggested" },
    // INSPIRE-HEP's author record, the same way (srcmore140, lib/people-inspire.ts).
    inspire: { name: wvNetName("inspire"), auto: "suggested" },
    // The French National Research Agency's open data: grants alone (anr141, lib/people-anr.ts).
    anr: { name: wvNetName("anr"), auto: "suggested" },
    openalex: { name: wvNetName("openalex"), auto: "suggested" },
    wikidata: { name: wvNetName("wikidata"), auto: "suggested" },
    // The first page of a profile that is theirs (lib/people-gscheck.ts).
    scholar: { name: wvNetName("scholar"), auto: "suggested" },
    // The Academic Family Tree's data is CC BY 4.0: its name on every line from it, its site as the name's link
    // (people-pane.ts WV_PP_SRC_LINE), the attribution its FAQ asks for.
    academictree: { name: wvNetName("academictree"), auto: "suggested" },
    // Named by the interface ("alerts file", "your items", "you"): not a proper
    // name. "radar" is the key stored in people.json: renaming it needs a
    // migration of the records.
    radar: { name: "alerts file", auto: "suggested" },
    items: { name: "items", auto: "suggested" },
    me: { name: "me", auto: "chosen" },
};
/** The status a value of `fact` gets on its own when `source` gives it. */
const autoStatus = (source: WvPpSource, fact: string): WvPpStatus => ((WV_PP_SOURCES[source].guess || []).includes(fact) ? "suggested" : WV_PP_SOURCES[source].auto);
const statusOf = (l: Pick<WvPpLine, "source" | "fact" | "unsure">): WvPpStatus => { const s = autoStatus(l.source, l.fact); return l.unsure && s === "confirmed" ? "suggested" : s; };
const STATUS_ORDER: WvPpStatus[] = ["chosen", "confirmed", "suggested", "alternative", "rejected"];

/** A link's other researcher, as a source identifies them; an institution's ROR id (WV_PP_ORG_FACTS, srcdis140). */
export type WvPpRef = Partial<Record<WvPpIdKey | "ror", string>>;

/** The thesis-committee roles (theses.fr): rapporteur, examinateur, président
 *  du jury. Not `role`: rel-people and rel-vocab use that word for "co". */
export const WV_PP_JURY_ROLES = ["reviewer", "examiner", "chair"] as const;
export type WvPpJuryRole = typeof WV_PP_JURY_ROLES[number];

/** A source's own reference behind a value: a web page, or a Wikidata item
 *  (`qid`, trees' `item`: inside a record "item" would read as a Zotero item)
 *  and its name. */
export interface WvPpSourceRef { url?: string; qid?: string; label?: string }

export interface WvPpLine {
    fact: string;
    value: string;
    years?: string;
    source: WvPpSource;
    /** The record the value was read from (a web page). */
    url?: string;
    /** The pages of all the source's records that gave it (two OpenAlex profiles), when `url` alone does not tell: it goes when
     *  none of them is theirs (theirLines). An older Weavero drops it: `url` alone then, as before. */
    of?: string[];
    /** The profile's own page, of a "profile.other" (its site is none Weavero can write the address of). */
    page?: string;
    /** YYYY-MM-DD, when it was fetched (or typed). */
    date?: string;
    status: WvPpStatus;
    /** A source sure on its own (IdRef, theses.fr) read by a number nobody confirmed: only suggested, and suggested again when
     *  the user takes a word back. An older Weavero drops it, the status stays. */
    unsure?: true;
    /** On the user's own value: they took its years off, so another source's are not shown with it. An older Weavero drops it. */
    noYears?: true;
    isNew?: boolean;
    /** A link's other researcher: their ids. */
    ref?: WvPpRef;
    /** On the user's own value: where it is written (the Nodus study's idea 4,
     *  MJT 2026-11-26), an item of a library, its page and a quote. */
    ev?: WvPpEvidence;
    /** Read from another Wikidata item the user said is the same person
     *  ("wikidata.same"): its Q id. */
    via?: string;
    /** A link stored only on the OTHER person's Wikidata item. */
    rev?: true;
    /** The source's own references behind the value (Wikidata's "reference
     *  URL" P854, "stated in" P248). Not `ev`: that is the user's own evidence. */
    sourceRefs?: WvPpSourceRef[];
    /** A committee link's roles, comma-joined (WvPpJuryRole; trees' `role`). */
    juryRole?: string;
    /** The thesis a committee or thesis-item link is about: a theses.fr NNT, or
     *  `item:<libraryID>/<key>`. */
    thesis?: string;
    /** On a Google Scholar profile whose page was checked and is theirs: `n` of the `of` publications it lists are known to
     *  be (lib/people-gscheck.ts). An older Weavero drops it, the status stays. */
    check?: { n: number; of: number };
    /** On a grant: who funds it and its number (lib/people-grants.ts). */
    grant?: WvPpGrantInfo;
    /** On the user's word on a place (lib/people-places.ts): of the PhD taken there, or of a post, where the history has both. An
     *  older Weavero drops it: the word is then on the two. */
    as?: "phd" | "post";
    /** On a country or a title: the institutions of the posts it is read from. It goes when none of them is theirs (gonePlaces). */
    at?: string[];
}

/** Why a grant found by the name alone may be theirs: the laboratory of a grant their iD gave, a paper of theirs that names it, an
 *  institution of theirs, a co-author who leads another part of it. */
export const WV_PP_GRANT_SIGNS = ["lab", "paper", "place", "coauthor"] as const;
export type WvPpGrantSign = typeof WV_PP_GRANT_SIGNS[number];
/** `paper`: their papers name it, and the user's word alone made it a line (lib/people-grants.ts wvPpGrantSay). `under`: OpenAlex
 *  gives it their ORCID iD and this other name (lib/people-holder.ts wvGhAwards).
 *  `sign`: the ANR has it under their name without their iD, and why it is probably theirs all the same (lib/people-anr.ts).
 *  `org`: the ANR's institution of the grant, when that is the sign: whether the page shows that place is judged as the row is drawn.
 *  `lead`: its source names them as its lead (OpenAlex's lead investigator, the ANR's coordinator), not one of its investigators.
 *  `leadOf`: the OpenAlex profile that says so: no more once it is another person's. */
export interface WvPpGrantInfo { by?: string; no?: string; paper?: true; under?: string; /** OpenAlex found it by their ORCID iD, "only" so or by a profile "too"; an older Weavero drops it. */ iD?: "only" | "too"; sign?: WvPpGrantSign; org?: string; lead?: true; leadOf?: string }

/** Evidence for a value: `group` null for My Library, else the group's id; the
 *  item's key; the page as the PDF labels it; the words quoted; the item's
 *  title when it was given (shown while the item cannot be read). */
export interface WvPpEvidence { group: number | null; key: string; page?: string; quote?: string; title?: string }

/** A zotero:// link to an item (open, open-pdf or select; My Library or a
 *  group; a ?page=), as evidence; null when it is not one. */
export function wvPpEvidenceFromLink(link: string): WvPpEvidence | null {
    const m = /^zotero:\/\/(?:open|open-pdf|select)\/(library|groups\/(\d+))\/items\/([A-Z0-9]{8})(?:\?([^#\s]*))?/i.exec(String(link || "").trim());
    if (!m) return null;
    const ev: WvPpEvidence = { group: m[2] ? Number(m[2]) : null, key: m[3].toUpperCase() };
    const pm = m[4] ? /(?:^|&)page=([^&]+)/.exec(m[4]) : null;
    if (pm) { try { ev.page = decodeURIComponent(pm[1]); } catch (e) { ev.page = pm[1]; } }
    return ev;
}

/** The zotero:// link that opens the evidence (at its page). */
export function wvPpEvidenceLink(ev: WvPpEvidence): string {
    return "zotero://open/" + (ev.group != null ? "groups/" + ev.group : "library") + "/items/" + ev.key + (ev.page ? "?page=" + encodeURIComponent(ev.page) : "");
}

/** Evidence as stored, or undefined when it is not some. */
export function wvPpEvidenceNorm(e: any): WvPpEvidence | undefined {
    if (!e || typeof e !== "object" || typeof e.key !== "string" || !/^[A-Z0-9]{8}$/.test(e.key)) return undefined;
    const out: WvPpEvidence = { group: Number.isInteger(e.group) ? e.group : null, key: e.key };
    for (const k of ["page", "quote", "title"] as const) if (typeof e[k] === "string" && e[k].trim()) out[k] = e[k].trim();
    return out;
}

/** A publication the user said is not this researcher's: its OpenAlex W id
 *  (or `item:<libraryID>/<key>`), its DOI when known, its title as shown when
 *  hidden, and when (ISO date). */
export interface WvPpHiddenWork { id: string; doi?: string; title: string; at: string }

export interface WvPpRecord {
    /** Weavero's own id for the person ("p" + base-36), stable for good. */
    id: string;
    last: string;
    first: string;
    /** "me": the user typed the name (people4); no source ever changes it. */
    nameBy?: "me";
    /** LEGACY (people2/3): the names OpenAlex gave at a Refresh -- its
     *  display_name and display_name_alternatives, the only writer of this list
     *  until people4. Read as OpenAlex's forms of the name ("name.other"
     *  lines), into which wvPpNormalizeRecord moves them. */
    variants: string[];
    lines: WvPpLine[];
    followed: boolean;
    /** Waiting for the user's look ("To check"). */
    check: boolean;
    /** The user's note in plain words: what every search and list reads. */
    notes: string;
    /** The same note as Zotero's editor keeps it, while its words are `notes` (lib/people-note.ts, notetab140). */
    notesHtml?: string;
    /** The item the person was added from. */
    from?: { lib: number | null; key: string; title: string; doi?: string };
    /** The Academic Family Tree person the record was followed from (its
     *  lineage tree's card, peoplenet): that person's id there. */
    aft?: string;
    /** Dated events the user recorded (MJT 2026-11-25: "add information for
     *  researchers on some dated events, such as giving a seminar in MarFlo,
     *  with the link to the seminar announcement"): the user's own data, in
     *  people.json only. */
    events?: WvPpEvent[];
    /** How to reach them (MJT 2026-11-25: "record the address of the
     *  researcher, phone number, ... And multiple of them, with proper labels,
     *  like on Google Contacts"): the user's own data, in people.json only. */
    contact?: WvPpContact[];
    /** Fields the user names (MJT 2026-11-25: "manual custom fields, same as
     *  in Google Contacts"): a label and a value; people.json only. */
    custom?: WvPpCustom[];
    /** Researchers the user said are NOT this one (Possible duplicates: Not the same). */
    notSame?: string[];
    /** The user's tags (MJT 2026-11-26: "tag authors, same as for the Zotero
     *  items"; lib/people-tags.ts): names, each once; people.json only. */
    tags?: string[];
    /** "This Is Me" (Citing my work, MJT 2026-12-06): the user's own record, one
     *  record at most (people.ts _wvPeopleSetFlag clears it on every other).
     *  Not `me`: that word already marks a value the user typed. */
    self?: true;
    /** On the You record: the works the user switched on (`add`) or off (`drop`)
     *  against the type defaults of "Count as My Paper" (lib/citing.ts wvCtCounted):
     *  OpenAlex W ids, or `item:<libraryID>/<key>`. Not `mine`: that means "in My Library". */
    own?: { add: string[]; drop: string[] };
    /** Publications the user said are not this person's ("Not by This
     *  Researcher", trees): kept out of their list and counts. Not `own.drop`. */
    hiddenWorks?: WvPpHiddenWork[];
    /** Semantic Scholar's records the user said are not this person's, with their figures: Restore needs no request. Until
     *  pplrev141e only the cache had them (people-asked.ts wvPpS2Off). An older Weavero drops the field. */
    s2off?: WvPpS2[];
    /** ISO dates. */
    created: string;
    modified: string;
}

/** The kinds of contact details, in the card's order. */
export const WV_PP_CONTACT_KINDS = ["email", "phone", "address", "web"] as const;
export type WvPpContactKind = typeof WV_PP_CONTACT_KINDS[number];
/** The labels offered (Google Contacts' own); any other text is a label too. */
export const WV_PP_CONTACT_LABELS = ["work", "home", "mobile", "other"] as const;

/** One contact detail: an email, a phone, a postal address (several lines)
 *  or a website, with its label ("work", "home", "mobile", "other" or the
 *  user's own words). */
export interface WvPpContact { id: string; kind: WvPpContactKind; label: string; value: string }

/** One custom field: the user's label and value. */
export interface WvPpCustom { id: string; label: string; value: string }

const newID = (p: string) => p + Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36);

/** Why a contact value is refused, or "" when it is one. Email: one @ and a
 *  dot after it; phone: digits (at least three) with + ( ) - . / and spaces;
 *  website: an http(s) address; address: anything not empty. */
export function wvPpContactCheck(kind: string, value: string): "" | "empty" | "email" | "phone" | "web" | "kind" {
    const v = String(value || "").trim();
    if (!(WV_PP_CONTACT_KINDS as readonly string[]).includes(kind)) return "kind";
    if (!v) return "empty";
    if (kind === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) return "email";
    if (kind === "phone" && (!/^[+\d\s().\-/]+$/.test(v) || (v.match(/\d/g) || []).length < 3)) return "phone";
    if (kind === "web" && !wvPpEventLink(v)) return "web";
    return "";
}

/** A contact detail as stored, or null when it is not one. */
export function wvPpContactNorm(c: any): WvPpContact | null {
    if (!c || typeof c !== "object") return null;
    const str = (v: any) => (typeof v === "string" ? v : "");
    const kind = str(c.kind);
    let value = kind === "address" ? str(c.value).replace(/\r\n?/g, "\n").split("\n").map((l) => l.trim()).filter(Boolean).join("\n") : str(c.value).trim();
    if (wvPpContactCheck(kind, value)) return null;
    if (kind === "web") value = wvPpEventLink(value);
    return { id: str(c.id).trim() || newID("c"), kind: kind as WvPpContactKind, label: str(c.label).trim() || "other", value };
}

/** A custom field as stored, or null (no label, or no value). */
export function wvPpCustomNorm(c: any): WvPpCustom | null {
    if (!c || typeof c !== "object") return null;
    const label = typeof c.label === "string" ? c.label.trim() : "";
    const value = typeof c.value === "string" ? c.value.trim() : "";
    if (!label || !value) return null;
    return { id: typeof c.id === "string" && c.id.trim() ? c.id.trim() : newID("f"), label, value };
}

/** The labels used for custom fields on any researcher, most used first. */
export function wvPpCustomLabels(all: WvPpRecord[]): string[] {
    const n = new Map<string, { v: string; n: number }>();
    for (const r of all || []) {
        for (const c of r.custom || []) {
            const k = c.label.toLowerCase();
            const e = n.get(k);
            if (e) e.n++;
            else n.set(k, { v: c.label, n: 1 });
        }
    }
    return [...n.values()].sort((a, b) => b.n - a.n || a.v.localeCompare(b.v)).map((x) => x.v);
}

/** The contact details in the card's order: by kind, then as entered. */
export function wvPpContactSorted(list: WvPpContact[]): WvPpContact[] {
    const ord = (k: string) => (WV_PP_CONTACT_KINDS as readonly string[]).indexOf(k);
    return (list || []).map((c, i) => ({ c, i })).sort((a, b) => ord(a.c.kind) - ord(b.c.kind) || a.i - b.i).map((x) => x.c);
}

/** One dated event: a day, a month or a year; what it was (a free label);
 *  where; the link to its announcement; a note. */
export interface WvPpEvent {
    id: string;
    /** "YYYY-MM-DD", "YYYY-MM" or "YYYY". */
    date: string;
    what: string;
    where?: string;
    link?: string;
    note?: string;
}

/** A date an event may have: a day, a month or a year. */
export const WV_PP_EVENT_DATE = /^\d{4}(?:-(?:0[1-9]|1[0-2])(?:-(?:0[1-9]|[12]\d|3[01]))?)?$/;

/** An http(s) link as typed ("www.x.fr/a" gets its https://); "" when it is not one. */
export function wvPpEventLink(v: string): string {
    let s = String(v || "").trim();
    if (!s) return "";
    if (!/^[a-z][a-z0-9+.-]*:/i.test(s)) s = "https://" + s;
    try {
        const u = new URL(s);
        return u.protocol === "http:" || u.protocol === "https:" ? u.href : "";
    }
    catch (e) { return ""; }
}

/** An event as stored, or null when it is not one (no date of the three
 *  forms, nothing said of what it was). */
export function wvPpEventNorm(e: any): WvPpEvent | null {
    if (!e || typeof e !== "object") return null;
    const str = (v: any) => (typeof v === "string" ? v.trim() : "");
    const date = str(e.date), what = str(e.what);
    if (!WV_PP_EVENT_DATE.test(date) || !what) return null;
    const out: WvPpEvent = { id: str(e.id) || ("e" + Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36)), date, what };
    const where = str(e.where), note = str(e.note), link = wvPpEventLink(str(e.link));
    if (where) out.where = where;
    if (link) out.link = link;
    if (note) out.note = note;
    return out;
}

/** Newest first; a month after the days in it, a year after its months (the
 *  vaguer date sorts as its start); the same date by what. */
export function wvPpEventsSorted(events: WvPpEvent[]): WvPpEvent[] {
    const key = (d: string) => (d + "-00-00").slice(0, 10);
    return (events || []).slice().sort((a, b) => key(b.date).localeCompare(key(a.date)) || a.what.localeCompare(b.what));
}

/** The labels to offer for `field`: the ones used on any researcher, most used
 *  first, then the `defaults` not used yet. Compared without case. */
export function wvPpEventSuggest(all: WvPpRecord[], field: "what" | "where", defaults: string[]): string[] {
    const n = new Map<string, { v: string; n: number }>();
    for (const r of all || []) {
        for (const e of r.events || []) {
            const v = String((e as any)[field] || "").trim();
            if (!v) continue;
            const k = v.toLowerCase();
            const c = n.get(k);
            if (c) c.n++;
            else n.set(k, { v, n: 1 });
        }
    }
    const used = [...n.values()].sort((a, b) => b.n - a.n || a.v.localeCompare(b.v)).map((x) => x.v);
    const seen = new Set(used.map((v) => v.toLowerCase()));
    return used.concat((defaults || []).filter((d) => d && !seen.has(d.toLowerCase())));
}

/** "25 Nov 2026", "Nov 2026" or "2026" in `locale`'s words. */
export function wvPpEventDate(date: string, locale?: string): string {
    const m = /^(\d{4})(?:-(\d{2})(?:-(\d{2}))?)?$/.exec(String(date || ""));
    if (!m) return String(date || "");
    if (!m[2]) return m[1];
    const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, m[3] ? Number(m[3]) : 1));
    const opts: any = m[3] ? { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" } : { month: "short", year: "numeric", timeZone: "UTC" };
    try { return new Intl.DateTimeFormat(locale || undefined, opts).format(d); }
    catch (e) { return date; }
}

export { wvPpNameTidy, wvPpSplitName };
// ---- text helpers -----------------------------------------------------------

/** The signs written over and under a word that may as well be left out: every accent of the Latin, Greek and Cyrillic letters, the
 *  vowel points and the hamza of the Arabic ones, the points of the Hebrew and Syriac ones; with them the Arabic letter-stretcher and
 *  what has no width (the join and direction signs). A Hindi vowel sign or a Thai one is none of these: another sign, another name. */
const ORNAMENT = new RegExp("[" + "\u0300-\u036f \u0483-\u0489 \u0591-\u05bd \u05bf \u05c1 \u05c2 \u05c4 \u05c5 \u05c7 \u0610-\u061a \u061c \u0640 \u064b-\u065f \u0670 \u06d6-\u06dc \u06df-\u06e4 \u06e7 \u06e8 \u06ea-\u06ed \u0711 \u0730-\u074a \u08d3-\u08e1 \u08e3-\u08ff \u1ab0-\u1aff \u1dc0-\u1dff \u20d0-\u20ff \ufe20-\ufe2f \u00ad \u200b-\u200f \u202a-\u202e \u2060-\u2069 \ufeff".split(" ").join("") + "]", "g");
/** Lower case, no accents, punctuation as spaces (an apostrophe written as a letter too: "\u02bfAli"), one space between words. A
 *  word of any script stays one word (peoplefix357, P1: Arabic, Hindi and Japanese ones were cut at their signs). */
export function wvPpFold(s: string): string {
    let t = String(s || "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
    // What NFKD took apart and is no ornament goes together again: the Japanese voicing mark, the Korean syllables.
    if (/[^ -~]/.test(t)) t = t.replace(ORNAMENT, "").normalize("NFC").replace(/[\u02b9-\u02bf]/g, " ");
    return t.replace(/[^\p{L}\p{M}\p{N}]+/gu, " ").trim();
}

/** An identifier as Weavero writes it, from what a hand or a source wrote
 *  (a bare id or its URL); "" when it is not one. */
export function wvPpNormId(fact: string, v: string): string {
    const s = String(v || "").trim();
    let m: RegExpMatchArray | null = null;
    if (wvPpProfile(fact)) return wvPpProfileId(fact, s);
    if (fact === WV_PP_PROFILE_OTHER) return s;
    if (fact === "orcid") m = s.match(/\d{4}-\d{4}-\d{4}-\d{3}[\dX]/i);
    else if (fact === "openalex") m = s.match(/\bA\d{4,}\b/i);
    else if (fact === "idref") m = s.match(/(?<![\d])\d{8}[\dX](?![\d])/i);
    else if (fact === "wikidata" || fact === "wikidata.same") m = s.match(/\bQ\d+\b/i);
    // A link-out number from its page's URL (the parameter Wikidata's formatter
    // URL puts it in: P2381 pid=, P549 id=, P8880 agnumber=) or alone; leading
    // zeros dropped. P2381's own format is [1-9]\d{0,5}: 7 digits leave headroom
    // (a choice, not a fact).
    else if (fact === "academictree") return wvPpLinkoutNum(s, /[?&]pid=(\d+)/i);
    else if (fact === "mgp") return wvPpLinkoutNum(s, /[?&]id=(\d+)/i);
    else if (fact === "astrogen") return wvPpLinkoutNum(s, /[?&]agnumber=(\d+)/i);
    // P2930's format: dotted name parts and a number ("D.Lostrel.1"), case kept.
    else if (fact === "inspire") { const q = s.match(/(?:[A-Za-z][A-Za-z'-]*\.)+\d+/); return q ? q[0] : ""; }
    return m ? m[0].toUpperCase() : "";
}

function wvPpLinkoutNum(s: string, param: RegExp): string {
    const q = s.match(param);
    const n = q ? q[1] : (/^\d+$/.test(s) ? s : "");
    const t = n.replace(/^0+/, "");
    return t && t.length <= 7 ? t : "";
}

/** Two link targets are the same researcher: an id both name decides (equal:
 *  the same; different: not); with none in common, the names (folded). */
export function wvPpSameRef(aName: string, a: WvPpRef | undefined, bName: string, b: WvPpRef | undefined): boolean {
    for (const k of WV_PP_ID_KEYS) {
        const x = a && a[k], y = b && b[k];
        if (x && y) return String(x).toUpperCase() === String(y).toUpperCase();
    }
    return !!wvPpFold(aName) && wvPpFold(aName) === wvPpFold(bName);
}

/** Two values of a fact are the same value (case, accents, punctuation and
 *  spacing aside; an identifier as written, case aside; a link by its ids;
 *  an institution by its ROR id or by its name written two ways, lib/people-org.ts). */
export function wvPpSame(fact: string, a: string, b: string, ra?: WvPpRef, rb?: WvPpRef): boolean {
    const d = wvPpFact(fact);
    // Two ids of some sites (Google Scholar) may differ by their case alone.
    const pf = wvPpProfile(fact);
    if (pf && pf.exact) return String(a || "").trim() === String(b || "").trim();
    if (d && d.id) return String(a || "").trim().toUpperCase() === String(b || "").trim().toUpperCase();
    if (d && d.link) return wvPpSameRef(a, ra, b, rb);
    if (d && d.forms) return !!wvPpFormKey(a) && wvPpFormKey(a) === wvPpFormKey(b);
    if (fact === "web") return String(a || "").trim().replace(/\/+$/, "").replace(/^https?:\/\//i, "").toLowerCase()
        === String(b || "").trim().replace(/\/+$/, "").replace(/^https?:\/\//i, "").toLowerCase();
    if (WV_PP_ORG_FACTS.includes(fact)) return (!!ra && !!rb && !!ra.ror && ra.ror === rb.ror) || wvPpOrgKey(a) === wvPpOrgKey(b);
    return wvPpFold(a) === wvPpFold(b);
}

const sameLine = (fact: string, l: WvPpLine, v: string, ref?: WvPpRef) => wvPpSame(fact, l.value, v, l.ref, ref);

/** A name wholly in Chinese characters, its two parts together ("奎" + "艾达", or "奎艾达" in one field); "" for any other. */
export function wvPpHanWhole(last: string, first: string): string { return wvHanName(String(last || "") + String(first || "")); }

/** What a click on a phone number opens: its digits; the "(0)" of "+33 (0)1 99 00 12 34", dialled at home alone, left out.
 *  Italy, San Marino and the Vatican dial it from abroad too (https://en.wikipedia.org/wiki/Trunk_prefix, read 2026-12-27). */
export const wvPpTel = (value: string): string => "tel:" + String(value || "").replace(/^(\s*\(?\s*(?:\+|00)(?!\s*(?:39|378|379)(?!\d))[\d\s]+\)?[\s.-]*)\(0\)/, "$1").replace(/[^\d+]/g, "");

/** A name as a search by words reads it: its parts in both orders, and in Chinese characters whole, as it is shown (typed
 *  "奎艾达", no space tells the parts). The one rule of the Researchers list and of the maps (guard test/unit/people-find.unit.ts). */
export function wvPpOwnWords(p: { last: string; first: string }): string[] { const h = wvPpHanWhole(p.last, p.first); return [p.first, p.last, p.last, p.first, ...(h ? [h] : [])]; }
/** The same folded, a space at each end and between the words. */
export const wvPpOwnText = (p: { last: string; first: string }): string => " " + wvPpFold(wvPpOwnWords(p).join(" ")) + " ";

const lastWord = (folded: string): string => { const i = folded.lastIndexOf(" "); return i < 0 ? folded : folded.slice(i + 1); };
/** What names are looked up by before they are compared: the last word of the last name, folded, where every cut of a name agrees
 *  ("Nguyen" | "Hung Van", "Van Nguyen" | "Hung"); a name in Chinese characters whole. Never enough alone to say two names are one. */
export function wvPpLastKey(last: string, first: string): string { return wvPpHanWhole(last, first) || wvPpLastKeyOf(wvPpFold(last), last, first); }
/** The same, for a last name folded already (`fl`, a name in Chinese characters whole). A particle goes before the last word, which stays; only
 *  a last name that is a mere suffix ("Jr.") is cut again. */
export function wvPpLastKeyOf(fl: string, last: string, first: string): string { return lastWord(fl.length < 4 && /^(?:[js]n?r|i{2,3}|iv)$/.test(fl) ? wvPpFold(wvPpNameWhole(String(last || ""), String(first || "")).last) : fl); }

/** A name as it is compared exactly: its last and first names folded, whichever way it was cut (wvPpNameWhole), a name in Chinese characters whole. */
export function wvPpNameKey(last: string, first: string): string {
    const h = wvPpHanWhole(last, first);
    if (h) return h + "|";
    const n = wvPpNameWhole(String(last || ""), String(first || ""));
    return wvPpFold(n.last) + "|" + wvPpFold(n.first);
}

/** A given name written out, with a word of it or, in Chinese characters or in Hangul, with one character ("伟"): initials alone fit
 *  too many people to be one's for sure. */
export function wvPpGivenWhole(last: string, first: string): boolean {
    return Array.from(wvPpHanWhole(last, first)).length > 1 || wvPpFold(first).split(" ").some((w) => w.length > 1 || /\p{Script=Hangul}/u.test(w));
}

/** How a creator's name fits a person's: "exact" (same last and first
 *  names), "initials" (same last name, first names that agree as far as the
 *  shorter goes -- "A." and "Aldwin"), or null. Accents, case and punctuation
 *  aside, and whichever way each was cut (wvPpNameWhole). A NAME match only (homonyms, research doc 3.7): it finds a record
 *  to show, never one to fetch for. */
export function wvPpNameMatch(aLast: string, aFirst: string, bLast: string, bFirst: string): "exact" | "initials" | null {
    // In Chinese characters: the whole name, wherever each side cuts it; a part of one is nobody.
    const ha = wvPpHanWhole(aLast, aFirst), hb = wvPpHanWhole(bLast, bFirst);
    if (ha || hb) return ha === hb ? "exact" : null;
    const la = wvPpFold(aLast), lb = wvPpFold(bLast);
    // "Jr" alone as a last name: only the whole names tell.
    if (!la || !lb || (la !== lb && la.length > 3 && lb.length > 3 && lastWord(la) !== lastWord(lb))) return null;
    const fa = wvPpFold(aFirst), fb = wvPpFold(bFirst);
    // No cut changes the first letter, but for "Jr" alone as a last name.
    if (fa && fb && fa[0] !== fb[0] && la.length > 3 && lb.length > 3) return null;
    const m = la === lb ? wvPpFirstFit(fa, fb) : null;
    if (m === "exact" || !(/\s/.test(aFirst || "") || /\s/.test(bFirst || ""))) return m;
    const a = wvPpNameWhole(aLast, String(aFirst || "")), b = wvPpNameWhole(bLast, String(bFirst || ""));
    const wa = wvPpFold(a.last), wb = wvPpFold(b.last);
    if (lastWord(wa) !== lastWord(wb)) return null;
    if (wa !== wb || (wa === la && wb === lb)) return m;
    const w = wvPpFirstFit(wvPpFold(a.first), wvPpFold(b.first));
    return w === "exact" ? w : m || w;
}

/** A name whose two parts are known, in one string: "First Last", as sources write names; in Chinese characters as
 *  wvPpSplitName reads it back in the same two parts. */
export function wvPpNameJoin(last: string, first: string): string {
    return wvHanOf(last, first) || wvPpGivenFirst(String(last || "").trim(), String(first || "").trim());
}

/** A form of a name as it is compared: its last and first names folded, in
 *  either written order ("Saubrel, A", "A. SAUBREL" and "A Saubrel" are one
 *  form). "" for no name. */
export function wvPpFormKey(name: string): string {
    const n = wvPpSplitName(name);
    return wvPpFold(n.last) ? wvPpNameKey(n.last, n.first) : "";
}

/** The other forms of a researcher's name that count (people4): every
 *  "name.other" value not rejected, and the legacy variants not rejected --
 *  never the name itself, each form once (as first written). Those that only OpenAlex read in papers are among them, to
 *  recognise an author, a paper or a profile; `shown`: without them, as what the user sees or searches (wvPpOnlyPapers). */
export function wvPpNameForms(rec: { last: string; first: string; variants?: string[]; lines?: WvPpLine[] }, shown?: boolean): string[] {
    const own = wvPpNameKey(rec.last, rec.first);
    const rejected = new Set(wvPpRejectedForms(rec).map(wvPpFormKey));
    const seen = new Set<string>([own]);
    const out: string[] = [];
    const take = (v: string) => {
        const k = wvPpFormKey(v);
        if (!k || seen.has(k) || rejected.has(k)) return;
        seen.add(k);
        out.push(String(v).replace(/\s+/g, " ").trim());
    };
    for (const l of shown ? wvPpLiveLines(rec) : wvPpMatchLines(rec)) if (l.fact === WV_PP_NAME_FACT && l.status !== "rejected") take(l.value);
    for (const v of shown ? [] : rec.variants || []) take(v);
    return out;
}

/** The forms of the name the user rejected: never theirs when matching. */
export function wvPpRejectedForms(rec: { lines?: WvPpLine[] }): string[] {
    const out: string[] = [];
    const lines = wvPpMatchLines(rec);
    for (const l of lines) {
        if (l.fact !== WV_PP_NAME_FACT || l.status !== "rejected") continue;
        // A value with a line still standing (another source) is not rejected.
        if (lines.some((x) => x.fact === WV_PP_NAME_FACT && x.status !== "rejected" && wvPpSame(WV_PP_NAME_FACT, x.value, l.value))) continue;
        if (!out.some((v) => wvPpSame(WV_PP_NAME_FACT, v, l.value))) out.push(l.value);
    }
    return out;
}

/** The forms in `names` as "name.other" lines of `source` (a source's record
 *  `url`), each form once, empty ones left out. */
export function wvPpFormLines(names: any[], source: WvPpSource, url?: string): WvPpLine[] {
    const out: WvPpLine[] = [];
    for (const n of names || []) {
        const v = String(n == null ? "" : n).replace(/\s+/g, " ").trim();
        if (!v || !wvPpFormKey(v) || out.some((l) => wvPpSame(WV_PP_NAME_FACT, l.value, v))) continue;
        const l: WvPpLine = { fact: WV_PP_NAME_FACT, value: v, source, status: WV_PP_SOURCES[source].auto };
        if (url) l.url = url;
        out.push(l);
    }
    return out;
}

/** A line of a form that holds two names, "Latin (characters)" (lib/people-han.ts), as one line each, the researcher's own
 *  name (`own`: its key) left out; any other line as it is. */
function formsApart<L extends WvPpLine>(l: L, own: string): L[] {
    if (l.fact !== WV_PP_NAME_FACT) return [l];
    const names = wvNamesIn(l.value);
    return names.length < 2 ? [l] : names.filter((n) => wvPpFormKey(n) !== own).map((value) => Object.assign({}, l, { value }));
}

/** The names in characters that Weavero saved given name first (from ORCID's and theses.fr's two fields, and at a merge,
 *  until 1.4.0), put right where another name tells: out of `lines` go the forms that are the researcher's own name
 *  (`own`: its key), or another line's, turned round. One the user removed stays. */
function formsTurned(lines: WvPpLine[], own: string): void {
    const turned = lines.filter((l) => l.fact === WV_PP_NAME_FACT && l.status !== "rejected" && (l.source === "orcid" || l.source === "me") && !!wvHanName(l.value));
    if (!turned.length) return;
    const wholes = [own.replace("|", ""), ...lines.filter((l) => l.fact === WV_PP_NAME_FACT && l.status !== "rejected").map((l) => wvHanName(l.value))];
    for (const l of turned) if (wholes.some((w) => !!w && wvHanTurned(l.value, w))) lines.splice(lines.indexOf(l), 1);
}

/** The same at an update: the line `inc`'s source had given turned round is written as it gives it now, in its place. */
function lineTurned(rec: WvPpRecord, inc: WvPpLine): void {
    const whole = inc.source === "orcid" || inc.source === "thesesfr" ? wvHanName(inc.value) : "";
    if (!whole) return;
    const ls = rec.lines.filter((l) => l.fact === inc.fact && l.source === inc.source);
    if (ls.some((l) => sameLine(inc.fact, l, inc.value, inc.ref) && !wvHanTurned(l.value, whole))) return;
    const old = ls.find((l) => wvHanTurned(l.value, whole) && (inc.fact === WV_PP_NAME_FACT || wvPpSameRef(inc.value, l.ref, inc.value, inc.ref)));
    if (old) old.value = inc.value;
}

/** The record's name replaced by `last` and `first` (people4, MJT
 *  2026-11-24: "I should be able to edit the name"; the old name is replaced,
 *  not kept as a form). `by` "me": the user typed it -- marked theirs, and no
 *  other `by` ever changes it again. "empty": a name without a last name,
 *  refused; "same": nothing to change; "kept": the user's name, left as it is. */
export function wvPpRename(rec: WvPpRecord, last: string, first: string, by: WvPpSource): "ok" | "empty" | "same" | "kept" {
    const l = String(last || "").replace(/\s+/g, " ").trim();
    const f = String(first || "").replace(/\s+/g, " ").trim();
    if (!l) return "empty";
    if (by !== "me" && rec.nameBy === "me") return "kept";
    // The name confirmed as it was (Enter without a change): nothing changes.
    if (l === rec.last && f === rec.first) return "same";
    rec.last = l;
    rec.first = f;
    if (by === "me") rec.nameBy = "me";
    return "ok";
}

/** The person's name as people read it: "Aldwin Saubrel". */
export function wvPpDisplayName(rec: { last: string; first: string }): string {
    return wvPpHanWhole(rec.last, rec.first) || wvPpGivenFirst(String(rec.last || "").trim(), String(rec.first || "").trim());
}

/** How a place of the Researchers tab writes a name (people3, MJT 2026-11-24:
 *  "LastName, FirstName", so that the order of the list shows). */
export type WvPpNameOrder = "last" | "first";

/** A name in `order`: "Saubrel, Aldwin" or "Aldwin Saubrel"; a name without a
 *  first name is its last name alone (no comma left hanging), one in Chinese
 *  characters is written whole in both. */
export function wvPpNameAs(n: { last: string; first: string }, order: WvPpNameOrder): string {
    const last = String((n && n.last) || "").replace(/\s+/g, " ").trim();
    const first = String((n && n.first) || "").replace(/\s+/g, " ").trim();
    if (!first) return last;
    if (!last) return first;
    const han = wvPpHanWhole(last, first);
    if (han) return han;
    return order === "first" ? wvPpGivenFirst(last, first) : last + ", " + first;
}

/** A name a source wrote in one string ("Mikhel Le Barvel", a link's value)
 *  in `order` -- split as wvPpSplitName splits it. */
export function wvPpNameTextAs(name: string, order: WvPpNameOrder): string {
    const s = String(name || "").replace(/\s+/g, " ").trim();
    if (!s) return "";
    return wvPpNameAs(wvPpSplitName(s), order);
}

// ---- countries ---------------------------------------------------------------

const displayNames = new Map<string, any>();
function regionNames(locale: string): any {
    const k = locale || "en-US";
    if (!displayNames.has(k)) {
        let dn: any = null;
        try { dn = new (Intl as any).DisplayNames([k, "en-US"], { type: "region", fallback: "code" }); } catch (e) { dn = null; }
        displayNames.set(k, dn);
    }
    return displayNames.get(k);
}

/** A country code ("FR") by its name in `locale` ("France"); the code itself
 *  when the platform knows no name for it. */
export function wvPpCountryName(code: string, locale?: string): string {
    const c = String(code || "").trim().toUpperCase();
    if (!/^[A-Z]{2}$/.test(c)) return String(code || "").trim();
    try { const dn = regionNames(locale || "en-US"); const n = dn ? dn.of(c) : ""; return n && n !== c ? String(n) : c; } catch (e) { return c; }
}

/** What a hand or a source wrote as a country ("fr", "France", "Frankreich"
 *  in `locale`) as its code; "" when it is none the platform names. */
export function wvPpCountryCode(text: string, locale?: string): string {
    const s = String(text || "").trim();
    if (/^[A-Za-z]{2}$/.test(s)) return s.toUpperCase() === "UK" ? "GB" : s.toUpperCase();
    const want = wvPpFold(s);
    if (!want) return "";
    const tries = [locale || "en-US", "en-US"];
    // A deprecated code names its successor's country (ICU: "DD" is Germany,
    // measured 2026-11-24, "Allemagne" came back as DD): only a code that is its
    // own canonical form counts.
    const canonical = (c: string) => { try { return String((Intl as any).getCanonicalLocales("und-" + c)[0] || "").split("-").pop() === c; } catch (e) { return true; } };
    for (const loc of tries) {
        const dn = regionNames(loc);
        if (!dn) continue;
        for (let a = 65; a <= 90; a++) {
            for (let b = 65; b <= 90; b++) {
                const c = String.fromCharCode(a, b);
                let n = "";
                try { n = String(dn.of(c) || ""); } catch (e) { n = ""; }
                if (n && n !== c && wvPpFold(n) === want && canonical(c)) return c;
            }
        }
    }
    return "";
}

type WvPpDates = { date?: unknown; worksDate?: unknown; profilesDate?: unknown } | null | undefined;
const text = (v: unknown): string => (typeof v === "string" ? v : "");
/** The day the works of a researcher's cache were read of OpenAlex: `worksDate` where a Refresh could not read them and
 *  kept the list of before (people.ts _wvPeopleRefresh), else the Refresh's own. */
export const wvPpWorksDate = (c: WvPpDates): string => text(c && (c.worksDate || c.date));
/** The day of the figures `mx` (lib/people-works.ts wvPpMetrics): OpenAlex's own bear the day its profile was read
 *  (`profilesDate` where a Refresh could not read it and kept the one of before, else the Refresh's), the others the works'. */
export const wvPpFiguresDate = (c: WvPpDates, mx: { from: string } | null): string =>
    mx && mx.from === "openalex" ? text(c && (c.profilesDate || c.date)) : wvPpWorksDate(c);

/** Local date, YYYY-MM-DD. */
export function wvPpToday(d?: Date): string {
    const t = d || new Date();
    const p = (n: number) => String(n).padStart(2, "0");
    return t.getFullYear() + "-" + p(t.getMonth() + 1) + "-" + p(t.getDate());
}

/** A fresh record. `id` comes from the caller (a clock and a counter). */
export function wvPpNewRecord(id: string, last: string, first: string, now?: Date): WvPpRecord {
    const iso = (now || new Date()).toISOString();
    return { id, last: String(last || "").trim(), first: String(first || "").trim(), variants: [], lines: [],
        followed: false, check: true, notes: "", created: iso, modified: iso };
}

/** Semantic Scholar's rejected records of two lists, each once. One without its figures is a rejection all the same: no `date`. */
export function wvPpS2Join(a: unknown, b: unknown): WvPpS2[] {
    const out: WvPpS2[] = [], n = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : 0);
    for (const x of [a, b].flatMap((l) => (Array.isArray(l) ? l as Array<Partial<WvPpS2> | null> : []))) {
        const id = x && typeof x.id === "string" && /^\d+$/.test(x.id) ? x.id : "";
        if (!id || out.some((y) => y.id === id)) continue;
        const whole = Number.isFinite(x!.h) && Number.isFinite(x!.cites), url = String(x!.url || "");
        out.push({ ...x, id, name: String(x!.name || ""), url: url.startsWith("https://www.semanticscholar.org/") ? url : "https://www.semanticscholar.org/author/" + id, h: n(x!.h), cites: n(x!.cites), papers: n(x!.papers), date: whole ? String(x!.date || "") : "" });
    }
    return out;
}

/** A record read from people.json, its fields made whole (an older or hand-
 *  edited file: missing lists, a wrong type). Null when it is not one. */
export function wvPpNormalizeRecord(r: any): WvPpRecord | null {
    if (!r || typeof r !== "object" || typeof r.id !== "string" || !r.id) return null;
    const str = (v: any) => (typeof v === "string" ? v : "");
    const lines: WvPpLine[] = [];
    const name = r.nameBy === "me" ? { last: str(r.last), first: str(r.first) } : wvPpNameAgain(str(r.last), str(r.first)), own = wvPpNameKey(name.last, name.first);
    for (const l of Array.isArray(r.lines) ? r.lines : []) {
        if (!l || typeof l !== "object" || !wvPpFact(str(l.fact)) || !str(l.value)) continue;
        const src = str(l.source) as WvPpSource;
        if (!WV_PP_SOURCES[src]) continue;
        const st = STATUS_ORDER.includes(l.status) ? l.status as WvPpStatus : autoStatus(src, l.fact);
        const line: WvPpLine = { fact: l.fact, value: l.value, source: src, status: st };
        if (str(l.years)) line.years = l.years;
        if (str(l.url)) line.url = l.url;
        const of = (Array.isArray(l.of) ? l.of as unknown[] : []).filter((x, i, a): x is string => typeof x === "string" && /^https?:\/\//i.test(x) && a.indexOf(x) === i);
        if (of.length) line.of = of;
        if (l.fact === WV_PP_PROFILE_OTHER && /^https?:\/\/[^\s/]+/i.test(str(l.page))) line.page = l.page;
        if (str(l.date)) line.date = l.date;
        if (l.isNew === true) line.isNew = true;
        if (l.unsure === true) line.unsure = true;
        if (l.noYears === true && src === "me" && !line.years) line.noYears = true;
        const ev = wvPpEvidenceNorm(l.ev);
        if (ev) line.ev = ev;
        if (l.ref && typeof l.ref === "object") {
            const ref: WvPpRef = {};
            for (const k of WV_PP_ID_KEYS) { const v = wvPpNormId(k, str(l.ref[k])); if (v) ref[k] = v; }
            const ror = WV_PP_ORG_FACTS.includes(l.fact) ? wvPpRorId(l.ref.ror) : "";
            if (ror) ref.ror = ror;
            if (Object.keys(ref).length) line.ref = ref;
        }
        // The genealogy fields (trees plan Phase A): no producer yet; kept so
        // that a later producer's data round-trips.
        const via = wvPpNormId("wikidata", str(l.via));
        if (via) line.via = via;
        if (l.rev === true) line.rev = true;
        const refs = wvPpSourceRefsNorm(l.sourceRefs);
        if (refs.length) line.sourceRefs = refs;
        const jury = wvPpJuryRolesJoin(str(l.juryRole), "");
        if (jury) line.juryRole = jury;
        const thesis = wvPpThesisNorm(str(l.thesis));
        if (thesis) line.thesis = thesis;
        const ck = l.fact === "scholar" && l.check && typeof l.check === "object" ? l.check : null;
        if (ck && Number.isInteger(ck.n) && Number.isInteger(ck.of) && ck.n > 0 && ck.n <= ck.of) line.check = { n: ck.n, of: ck.of };
        const gr = l.fact === "grant" && l.grant && typeof l.grant === "object" ? l.grant : null;
        if (gr && (str(gr.by) || str(gr.no) || gr.paper === true || str(gr.under) || str(gr.iD))) line.grant = { ...(str(gr.by) ? { by: gr.by } : {}), ...(str(gr.no) ? { no: gr.no } : {}), ...(gr.paper === true ? { paper: true } : {}), ...(str(gr.under) ? { under: gr.under } : {}), ...(gr.iD === "only" || gr.iD === "too" ? { iD: gr.iD } : {}), ...((WV_PP_GRANT_SIGNS as readonly unknown[]).includes(gr.sign) ? { sign: gr.sign, ...(str(gr.org) ? { org: gr.org } : {}) } : {}), ...(gr.lead === true ? { lead: true, ...(/^A\d+$/.test(str(gr.leadOf)) ? { leadOf: gr.leadOf } : {}) } : {}) };
        if (l.fact === "place" && (l.as === "phd" || l.as === "post")) line.as = l.as;
        const at = (l.fact === "country" || l.fact === "position") && Array.isArray(l.at) ? (l.at as unknown[]).filter((x, i, a): x is string => typeof x === "string" && !!x.trim() && a.indexOf(x) === i) : [];
        if (at.length) line.at = at;
        // A form with the same name in two scripts, saved as one (before nsfc140): one line each.
        const apart = formsApart(line, own);
        if (apart.length === 1 && apart[0] === line) lines.push(line);
        else for (const x of apart) if (!lines.some((y) => y.fact === x.fact && y.source === x.source && wvPpSame(x.fact, y.value, x.value))) lines.push(x);
    }
    // The legacy variants (people2/3: OpenAlex's names, written at a Refresh)
    // become OpenAlex's forms of the name, rejectable as any other; a form a
    // line already holds, or the name itself, is not added twice.
    for (const v of Array.isArray(r.variants) ? r.variants : []) {
        if (typeof v !== "string" || !v.trim()) continue;
        const k = wvPpFormKey(v);
        if (!k || k === own || lines.some((l) => l.fact === WV_PP_NAME_FACT && wvPpFormKey(l.value) === k)) continue;
        lines.push({ fact: WV_PP_NAME_FACT, value: v.replace(/\s+/g, " ").trim(), source: "openalex", status: "suggested" });
    }
    formsTurned(lines, own);
    const out: WvPpRecord = {
        id: r.id, last: name.last, first: name.first,
        variants: [],
        lines, followed: r.followed === true, check: r.check === true, notes: str(r.notes),
        created: str(r.created), modified: str(r.modified),
    };
    if (r.nameBy === "me") out.nameBy = "me";
    const html = wvPpNoteValid(r);
    if (html) out.notesHtml = html;
    const events = (Array.isArray(r.events) ? r.events : []).map(wvPpEventNorm).filter(Boolean) as WvPpEvent[];
    if (events.length) out.events = events;
    const contact = (Array.isArray(r.contact) ? r.contact : []).map(wvPpContactNorm).filter(Boolean) as WvPpContact[];
    if (contact.length) out.contact = contact;
    const custom = (Array.isArray(r.custom) ? r.custom : []).map(wvPpCustomNorm).filter(Boolean) as WvPpCustom[];
    if (custom.length) out.custom = custom;
    // The Google Scholar profile was a field of its own, which the prompt alone wrote (before ids140): the
    // user's own id, a line as any other. Not when the line it was written from is there: a source's, kept by the user
    // (lib/people-store.ts written).
    const gs = wvPpNormId("scholar", str(r.scholar));
    if (gs && !lines.some((l) => l.fact === "scholar" && (l.source === "me" || (l.status === "chosen" && wvPpNormId("scholar", l.value) === gs)))) {
        lines.push({ fact: "scholar", value: gs, source: "me", status: "chosen" });
        wvPpNormalize(out);
    }
    const notSame = (Array.isArray(r.notSame) ? r.notSame : []).filter((x: any) => typeof x === "string" && x);
    if (notSame.length) out.notSame = notSame;
    // Tags as lib/people-tags.ts wvPpTagClean makes them: trimmed, NFC, each once.
    const tags: string[] = [];
    for (const t of Array.isArray(r.tags) ? r.tags : []) {
        const c = typeof t === "string" ? t.replace(/\s+/g, " ").trim().normalize() : "";
        if (c && !tags.includes(c)) tags.push(c);
    }
    if (tags.length) out.tags = tags;
    if (/^\d+$/.test(str(r.aft))) out.aft = r.aft;
    // Citing my work: the You flag and the counted works' departures (each list's
    // strings once). A field missed here is erased at the next load.
    if (r.self === true) out.self = true;
    if (r.own && typeof r.own === "object") {
        const list = (a: unknown): string[] => { const o: string[] = []; for (const x of Array.isArray(a) ? (a as unknown[]) : []) if (typeof x === "string" && x && !o.includes(x)) o.push(x); return o; };
        const own = { add: list(r.own.add), drop: list(r.own.drop) };
        if (own.add.length || own.drop.length) out.own = own;
    }
    const hidden: WvPpHiddenWork[] = [];
    for (const h of Array.isArray(r.hiddenWorks) ? r.hiddenWorks : []) {
        if (!h || typeof h !== "object" || !str(h.id).trim() || hidden.some((x) => x.id === h.id.trim())) continue;
        const one: WvPpHiddenWork = { id: h.id.trim(), title: str(h.title), at: str(h.at) };
        if (str(h.doi).trim()) one.doi = h.doi.trim();
        hidden.push(one);
    }
    if (hidden.length) out.hiddenWorks = hidden;
    const s2off = wvPpS2Join(r.s2off, []);
    if (s2off.length) out.s2off = s2off;
    if (r.from && typeof r.from === "object" && str(r.from.key)) {
        out.from = { lib: typeof r.from.lib === "number" ? r.from.lib : null, key: r.from.key, title: str(r.from.title) };
        if (str(r.from.doi)) out.from.doi = r.from.doi;
    }
    return out;
}

/** A source's references as stored: each with an http(s) URL or a Wikidata Q
 *  id (its label kept), each once, at most 6; anything else dropped. */
export function wvPpSourceRefsNorm(list: unknown): WvPpSourceRef[] {
    const out: WvPpSourceRef[] = [];
    for (const x of Array.isArray(list) ? (list as unknown[]) : []) {
        if (!x || typeof x !== "object") continue;
        const e = x as { url?: unknown; qid?: unknown; label?: unknown };
        const one: WvPpSourceRef = {};
        if (typeof e.url === "string" && /^https?:\/\/\S+$/i.test(e.url.trim())) one.url = e.url.trim();
        const q = wvPpNormId("wikidata", typeof e.qid === "string" ? e.qid : "");
        if (q) one.qid = q;
        if (!one.url && !one.qid) continue;
        if (typeof e.label === "string" && e.label.trim()) one.label = e.label.trim();
        if (out.some((y) => y.url === one.url && y.qid === one.qid)) continue;
        out.push(one);
        if (out.length >= 6) break;
    }
    return out;
}

/** A thesis a line is about, as stored: a theses.fr NNT (its year, then
 *  letters and digits: "2016PA066123"; a loose check, not theses.fr's full
 *  rule) or `item:<libraryID>/<key>`; "" when it is neither. */
export function wvPpThesisNorm(v: string): string {
    const s = String(v || "").trim();
    if (/^\d{4}[A-Z0-9]{4,}$/i.test(s)) return s.toUpperCase();
    const m = /^item:(\d+)\/([A-Z0-9]{8})$/i.exec(s);
    return m ? "item:" + m[1] + "/" + m[2].toUpperCase() : "";
}

/** Two committee role lists as one ("examiner" + "reviewer" ->
 *  "examiner,reviewer"), each role once, in the order met; a word that is no
 *  WvPpJuryRole is dropped. */
export function wvPpJuryRolesJoin(a: string | undefined, b: string | undefined): string {
    const out: string[] = [];
    for (const r of String(a || "").split(",").concat(String(b || "").split(","))) {
        const t = r.trim().toLowerCase();
        if (t && (WV_PP_JURY_ROLES as readonly string[]).includes(t) && !out.includes(t)) out.push(t);
    }
    return out.join(",");
}

// ---- the store's format -----------------------------------------------------

/** The facts of format 2 (trees plan Phase A): a build of format 1 (B0, 1.4.0)
 *  drops a line of any of them at its load (wvPpNormalizeRecord's unknown-fact
 *  rule), so a record holding one is written as format 2 (lib/people-store.ts). */
export const WV_PP_FACTS_V2: readonly string[] = ["academictree", "mgp", "astrogen", "inspire", "wikidata.same",
    "link.mentor", "link.mentee", "link.committee", "link.juryof"];
/** The sources of format 2. */
export const WV_PP_SOURCES_V2: readonly string[] = ["academictree"];
/** A line's fields of format 2. */
export const WV_PP_LINE_FIELDS_V2: readonly string[] = ["via", "rev", "sourceRefs", "juryRole", "thesis"];
/** A record's fields of format 2. */
export const WV_PP_RECORD_FIELDS_V2: readonly string[] = ["hiddenWorks"];

/** `r` (a record as held or as read) holds something a format-1 build would
 *  drop: a fact, a source or a field of format 2 (a record field that is an
 *  empty list aside). Read on whatever is there, normalized or not: a line
 *  field set to any value counts, so the verdict errs toward format 2, which a
 *  format-1 build opens read-only instead of dropping it. */
export function wvPpRecordIsV2(r: unknown): boolean {
    if (!r || typeof r !== "object") return false;
    const rec = r as { lines?: unknown; [k: string]: unknown };
    for (const k of WV_PP_RECORD_FIELDS_V2) {
        const v = rec[k];
        if (v != null && !(Array.isArray(v) && !v.length)) return true;
    }
    for (const l of Array.isArray(rec.lines) ? (rec.lines as unknown[]) : []) {
        if (!l || typeof l !== "object") continue;
        const line = l as { fact?: unknown; source?: unknown; [k: string]: unknown };
        if (typeof line.fact === "string" && WV_PP_FACTS_V2.includes(line.fact)) return true;
        if (typeof line.source === "string" && WV_PP_SOURCES_V2.includes(line.source)) return true;
        for (const k of WV_PP_LINE_FIELDS_V2) if (line[k] != null) return true;
    }
    return false;
}

/** The facts and the source of format 3 (ids140): the profiles elsewhere, and what HAL's author reference gives. */
export const WV_PP_FACTS_V3: readonly string[] = WV_PP_PROFILE_KEYS.filter((k) => k !== "zbmath");
export const WV_PP_SOURCES_V3: readonly string[] = ["hal"];

/** `r` holds the USER's word on something of format 3: a profile they gave, kept or removed. A build of format 2 drops such
 *  a line at its load and would bring a removed profile back, so the file is written as format 3 (lib/people-store.ts).
 *  What a source gave alone is not counted: the next update finds it again. */
export function wvPpRecordIsV3(r: unknown): boolean { return hasWordOn(r, WV_PP_FACTS_V3, WV_PP_SOURCES_V3); }

/** The fact and the source of format 4 (gsfacts140): research topics, and what a Google Scholar profile gives. */
export const WV_PP_FACTS_V4: readonly string[] = ["topics"];
export const WV_PP_SOURCES_V4: readonly string[] = ["scholar"];

/** `r` holds the USER's word on something of format 4, by format 3's rule: a build of format 3 drops the line at its load,
 *  so a topic the user typed would be lost and a value they removed would come back. */
export function wvPpRecordIsV4(r: unknown): boolean { return hasWordOn(r, WV_PP_FACTS_V4, WV_PP_SOURCES_V4); }

/** The fact and the source of format 5 (srcmore140): what the sources of a community or a country give. */
export const WV_PP_FACTS_V5: readonly string[] = ["zbmath"];
export const WV_PP_SOURCES_V5: readonly string[] = ["zbmath"];

/** `r` holds the USER's word on something of format 5, by format 3's rule. */
export function wvPpRecordIsV5(r: unknown): boolean { return hasWordOn(r, WV_PP_FACTS_V5, WV_PP_SOURCES_V5); }

/** The facts of format 6: the grants (srcmore140) and the places (affdates140). No source of its own. Format 5 was already
 *  written by builds that know neither (1.4.0-dev.131 to dev.136): they would drop them. */
export const WV_PP_FACTS_V6: readonly string[] = ["grant", "place"];

/** `r` holds the USER's word on something of format 6, by format 3's rule. */
export function wvPpRecordIsV6(r: unknown): boolean { return hasWordOn(r, WV_PP_FACTS_V6, []); }

/** The sources of format 7: INSPIRE-HEP (srcmore140), whose id is a fact of format 2 already, and the ANR (anr141). One format for
 *  both: no release had it yet. */
export const WV_PP_SOURCES_V7: readonly string[] = ["inspire", "anr"];

/** `r` holds the USER's word on a value INSPIRE-HEP or the ANR gave, by format 3's rule. */
export function wvPpRecordIsV7(r: unknown): boolean { return hasWordOn(r, [], WV_PP_SOURCES_V7); }

function hasWordOn(r: unknown, facts: readonly string[], sources: readonly string[]): boolean {
    const lines = r && typeof r === "object" ? (r as { lines?: unknown }).lines : null;
    return (Array.isArray(lines) ? (lines as unknown[]) : []).some((l) => {
        if (!l || typeof l !== "object") return false;
        const x = l as { fact?: unknown; source?: unknown; status?: unknown };
        const has = (list: readonly string[], v: unknown) => typeof v === "string" && list.includes(v);
        return (has(facts, x.fact) || has(sources, x.source))
            && (x.source === "me" || x.status === "chosen" || x.status === "rejected");
    });
}

// ---- the rules --------------------------------------------------------------

/** After any change: a one-value fact with a chosen value has its other
 *  values (not rejected) as alternatives; one without a choice has none --
 *  an alternative goes back to its source's own status. */
export function wvPpNormalize(rec: WvPpRecord): void {
    for (const d of WV_PP_FACTS) {
        if (d.multi) continue;
        const ls = rec.lines.filter((l) => l.fact === d.key);
        const chosen = ls.find((l) => l.status === "chosen");
        for (const l of ls) {
            if (l.status === "rejected" || l.status === "chosen") continue;
            if (chosen && !wvPpSame(d.key, l.value, chosen.value, l.ref, chosen.ref)) l.status = "alternative";
            else if (l.status === "alternative") l.status = statusOf(l);
        }
    }
}

export interface WvPpShown {
    value: string;
    years?: string;
    /** Why the tab shows it: the user's choice, a source confirmed on its
     *  own, or a suggestion. */
    why: WvPpWhy;
    /** The source that decided it. */
    source: WvPpSource;
    url?: string;
    ref?: WvPpRef;
    /** The sources (other than "me") that give this value: 2 or more agree. */
    sources: WvPpSource[];
    /** Distinct values of the fact still standing (not rejected). */
    values: number;
    /** The user chose one of them. */
    chosen: boolean;
    /** A value of the fact arrived after the others (a later conflict). */
    isNew: boolean;
    /** There is something to check: the sources disagree on it (wvPpDiffer), or a value came after the others (a fact
     *  that takes several). */
    conflict: boolean;
    /** The other values are most likely true too (a second institution): nothing to check. */
    more: boolean;
}

/** One of the values still standing for a fact: the sources that give it ("me" left out), whether it is the one shown,
 *  the user's choice, and whether it came since. */
export interface WvPpStanding { sources: readonly string[]; shown: boolean; chosen: boolean; isNew: boolean }

/** Do the sources of a fact that shows one value disagree (srcdis140; MJT 2026-12-22, on a card "Sources disagree" that
 *  listed someone's three institutions)? "conflict": something to check; "more": other values, true at the same time;
 *  "": neither.
 *    - The values against the one shown: every other; once the user chose, only those that came since.
 *    - A fact with one right value (a birth year, where the PhD was done, an identifier): any of them is a disagreement.
 *    - One that may have several at once (`several`: position, institution, country): a disagreement only when the value
 *      shown has one source at most and another source, which does not give it, says something else. Two sources for the
 *      value shown settle it, and a source that gives both values says both are true. */
export function wvPpDiffer(several: boolean, values: readonly WvPpStanding[]): "conflict" | "more" | "" {
    const chosen = values.some((v) => v.chosen);
    const others = values.filter((v) => (chosen ? !v.chosen && v.isNew : !v.shown));
    if (!others.length) return "";
    if (!several) return "conflict";
    const by = new Set(values.filter((v) => (chosen ? v.chosen : v.shown)).flatMap((v) => v.sources));
    return by.size <= 1 && others.some((v) => !v.sources.some((s) => by.has(s))) ? "conflict" : "more";
}

/** The year an open post started ("2015–"); 0 for one that ended, or without years. */
export const wvPpOpenSince = (years: string | undefined): number => Number((/^(\d{4})\s*[-–]$/.exec(String(years || "").trim()) || [])[1] || 0);

/** The same for a source that dates posts: a fixed term, "2024–2028", is open until its last year (peoplefix357, P8). OpenAlex's
 *  years are those of papers. */
const postSince = (l: WvPpLine): number => {
    const term = l.source === "openalex" ? null : /^(\d{4})(?:\s*[-–]\s*(\d{4}))?$/.exec(String(l.years || "").trim());
    return term && Number(term[2] || term[1]) >= new Date().getFullYear() ? Number(term[1]) : wvPpOpenSince(l.years);
};

/** A post that is no longer the news: `l` ended (or was noted in a year gone by), or it started before the open one shown
 *  (`since`). Nothing to disagree with (the Weavero master, 2026-12-23 22:16). */
const pastPost = (l: WvPpLine, since: number): boolean => { const own = postSince(l); return !!l.years && (own ? own < since : /^\d{4}(\s*[-–]\s*\d{4})?$/.test(l.years.trim())); };

/** What the tab shows for `fact`: one value for a one-value fact, every
 *  standing value for a multi-value one -- the user's choice first, then a
 *  value confirmed by its source, then a suggestion, sources by the fact's
 *  preference; of the posts one source gives, the open one that started last. */
export function wvPpShown(rec: WvPpRecord, fact: string): WvPpShown[] {
    const d = wvPpFact(fact);
    if (!d) return [];
    const ls = wvPpLiveLines(rec).filter((l) => l.fact === fact && l.status !== "rejected");
    if (!ls.length) return [];
    const groups = wvPpGroups(rec, fact).filter((g) => g.some((l) => l.status !== "rejected"));
    const rank = (l: WvPpLine) => {
        const s = l.status === "chosen" ? 0 : l.status === "confirmed" ? 1 : l.status === "suggested" ? 2 : 3;
        // A linked person's name as the user wrote it, before a source's kept with it.
        return s * 100 + (d.link && !s && l.source === "me" ? -1 : Math.max(0, d.prefer.indexOf(l.source)));
    };
    const anyNew = ls.some((l) => l.isNew);
    const chosen = ls.some((l) => l.status === "chosen");
    const entries = groups.map((g0) => {
        const g = g0.filter((l) => l.status !== "rejected");
        const b = g.slice().sort((a, x) => rank(a) - rank(x))[0];
        const why: WvPpWhy = b.status === "chosen" ? "chosen" : b.status === "confirmed" ? "confirmed" : "suggested";
        const sources: WvPpSource[] = [];
        for (const l of g) if (l.source !== "me" && !sources.includes(l.source)) sources.push(l.source);
        const out: WvPpShown = { value: b.value, why, source: b.source, sources, values: groups.length, chosen, isNew: anyNew, conflict: d.multi && anyNew, more: false };
        // A link's ids: every source's, merged (theses.fr gives the IdRef,
        // Wikidata the ORCID of the same advisor).
        const ref: WvPpRef = {};
        for (const l of g) for (const k of WV_PP_ID_KEYS) if (l.ref && l.ref[k] && !ref[k]) ref[k] = l.ref[k];
        const ror = g.find((l) => l.ref && l.ref.ror);
        if (ror && ror.ref) ref.ror = ror.ref.ror;
        if (Object.keys(ref).length) out.ref = ref;
        // The years OpenAlex has for an institution are those of papers: never beside somebody who names it (facts141).
        const named = fact === "institution" ? g.filter((l) => l.source !== "openalex") : g, dated = (named.length ? named : g).slice().sort((a, x) => rank(a) - rank(x));
        const yl = dated.includes(b) && b.years ? b : dated.find((l) => l.years);
        if (yl && !b.noYears) out.years = yl.years;
        if (b.url) out.url = b.url;
        return { out, r: rank(b), since: d.several ? postSince(b) : 0, alt: g.every((l) => l.status === "alternative"), g };
    }).sort((a, b) => a.r - b.r || b.since - a.since);
    const live = entries.filter((e) => !e.alt);
    if (!live.length) return [];
    if (d.multi) return live.map((e) => e.out);
    // One value left is no disagreement, however new its last source is (the same institution written two ways).
    // Nor is a post that was theirs before the one shown: listed with the others, never to check.
    const past = fact === "position" ? entries.filter((e) => e !== live[0] && e.g.every((l) => pastPost(l, live[0].since))) : [];
    const differ = wvPpDiffer(!!d.several, entries.filter((e) => !past.includes(e)).map((e) => ({ sources: e.out.sources, shown: e === live[0], chosen: e.g.some((l) => l.status === "chosen"), isNew: e.g.some((l) => !!l.isNew) })));
    live[0].out.conflict = differ === "conflict";
    live[0].out.more = differ === "more" || (!differ && past.length > 0 && !chosen);
    return [live[0].out];
}

/** Every line of `fact`, grouped by value (the same value from several
 *  sources is one group), rejected values included; lines read through an
 *  item that is not this person left out (wvPpLiveLines). */
export function wvPpGroups(rec: WvPpRecord, fact: string): WvPpLine[][] {
    return groupLines(wvPpLiveLines(rec), fact);
}

/** Two links with an id of one kind, not the same: two people. */
const idsDiffer = (a: WvPpRef | undefined, b: WvPpRef | undefined): boolean => WV_PP_ID_KEYS.some((k) => a && b && a[k] && b[k]) && !wvPpSameRef("", a, "", b);

function groupLines(lines: readonly WvPpLine[], fact: string): WvPpLine[][] {
    const groups: WvPpLine[][] = [];
    const org = WV_PP_ORG_FACTS.includes(fact), link = !!wvPpFact(fact)?.link;
    // Grants are compared by their folded title (wvPpSame) and there may be hundreds: each is folded once.
    if (fact === "grant") {
        const by = new Map<string, WvPpLine[]>();
        for (const l of lines) {
            if (l.fact !== fact) continue;
            const k = wvPpFold(l.value), g = by.get(k);
            if (g) g.push(l); else { const one = [l]; by.set(k, one); groups.push(one); }
        }
        return groups;
    }
    for (const l of lines) {
        if (l.fact !== fact) continue;
        // An institution's lines: the same as any of the group's (one by its words, another by its ROR id); a line that is
        // both puts the two groups together.
        // A linked person's too, unless another of its lines has a different id of one kind: then they are two of one name.
        const gs = groups.filter((x) => (org || link ? x : x.slice(0, 1)).some((y) => sameLine(fact, y, l.value, l.ref))
            && !(link && x.some((y) => idsDiffer(y.ref, l.ref))));
        if (!gs.length) { groups.push([l]); continue; }
        if (org || link) for (const g of gs.slice(1)) {
            if (link && gs[0].some((x) => g.some((y) => idsDiffer(x.ref, y.ref)))) continue;
            gs[0].push(...g); groups.splice(groups.indexOf(g), 1);
        }
        gs[0].push(l);
    }
    return groups;
}

/** The Wikidata items the user said are NOT this person (Not the same: every
 *  line of the value rejected): never offered again, and what came through one
 *  is out of every reading. Read on the raw lines (the live ones depend on it). */
export function wvPpWdNot(rec: { lines?: readonly WvPpLine[] }): string[] {
    const out: string[] = [];
    for (const g of groupLines(rec.lines || [], "wikidata.same")) {
        if (g.every((l) => l.status === "rejected") && !out.includes(g[0].value.toUpperCase())) out.push(g[0].value.toUpperCase());
    }
    return out;
}

/** The identifiers each source's record of a person is found by: one of them rejected, that record is another person's.
 *  theses.fr knows people by their IdRef number; HAL is asked by the ORCID iD alone, and the ANR has no number of its own for them. */
const RECORD_IDS: Partial<Record<WvPpSource, readonly string[]>> = { orcid: ["orcid"], openalex: ["openalex"], idref: ["idref"], thesesfr: ["idref"], hal: ["hal", "orcid"],
    zbmath: ["zbmath"], inspire: ["inspire"], wikidata: ["wikidata"], scholar: ["scholar"], anr: ["orcid"] };
const RECORD_FACTS: ReadonlySet<string> = new Set(Object.values(RECORD_IDS).flat());
/** `url` is the page of the record `id` ("https://openalex.org/A5", "...?user=X"). */
const pageOf = (url: string | undefined, id: string): boolean => { const u = String(url || "").toLowerCase().replace(/\/+$/, ""), v = id.toLowerCase(); return u.endsWith("/" + v) || u.endsWith("=" + v); };

/** `l` was read from the record of identifier `x`. A grant's address is its own page: only `of` tells. */
const givenBy = (l: WvPpLine, x: WvPpLine): boolean => (l.of || [l.url]).some((u) => pageOf(u, x.value) || (x.source === l.source && !!x.url && x.url === u));
/** The records that gave `l`, by their pages. */
export const wvPpGiversOf = (l: WvPpLine): string[] => l.of || (l.url && l.fact !== "grant" ? [l.url] : []);
/** `l` is said by the records `pages` too. True when that adds to what it said. */
export function wvPpGivenToo(l: WvPpLine, pages: readonly string[]): boolean {
    const had = wvPpGiversOf(l), of = [...new Set([...had, ...pages])];
    if (of.length === had.length || (of.length === 1 && l.fact !== "grant" && of[0] === l.url)) return false;
    l.of = of;
    return true;
}

/** `lines` without what another person's record gave (pplrej141, 2026-12-23: a rejected identifier says "this is somebody else"):
 *  the values of a source whose only identifier is rejected, and, beside one that stands, those whose address is the
 *  rejected record's; one that several records of the source gave (`of`), when none of these stands (pplrev141e). The user's own
 *  and kept values stay, and every rejection. A value two sources give stays by the other. */
function theirLines<L extends WvPpLine>(lines: L[]): L[] {
    const said = new Map<string, L[]>();
    for (const l of lines) if (l.status === "rejected" && RECORD_FACTS.has(l.fact)) said.set(l.fact, (said.get(l.fact) || []).concat(l));
    let left = lines;
    // An identifier only such a record gave falls with it, and may have been the one another source stood by.
    for (let n = -1; n !== left.length;) {
        n = left.length;
        const by = new Map<string, { not: L[]; stand: L[] }>();
        for (const [fact, rejected] of said) {
            const stand = left.filter((l) => l.fact === fact && l.status !== "rejected"), not = rejected.filter((r) => !stand.some((s) => sameLine(fact, s, r.value, r.ref)));
            if (not.length) by.set(fact, { not, stand });
        }
        left = left.filter((l) => {
            if (l.via || l.status === "chosen" || l.status === "rejected") return true;
            const gone = (fact: string) => { const b = by.get(fact); return !!b && (!b.stand.length || (b.not.some((x) => givenBy(l, x)) && !b.stand.some((x) => givenBy(l, x)))); };
            // A grant OpenAlex found by their ORCID iD is no profile's, or not a profile's alone.
            const iD = l.grant && l.grant.iD, sign = l.grant && l.grant.sign;
            // One the ANR has under their name alone is not the iD's, unless the laboratory of the iD's grants is all that points to them.
            if (sign && sign !== "lab") return true;
            return !(iD ? gone("orcid") && (iD === "only" || gone("openalex")) : (RECORD_IDS[l.source] || []).some(gone));
        });
    }
    return left;
}

/** What `read` (theirLines, placesLeft) gave for a record's lines, while they are as they were: it is asked for every field drawn
 *  (the list of 3000 researchers took 6.7 s without). */
type WvPpKept = WeakMap<readonly WvPpLine[], { of: { l: WvPpLine; status: string; value: string; url: string | undefined; by: string[] | undefined; ref: WvPpRef | undefined; at: string[] | undefined; as: WvPpLine["as"] }[]; left: WvPpLine[] }>;
const theirs: WvPpKept = new WeakMap(), placed: WvPpKept = new WeakMap();
function keptOf<L extends WvPpLine>(kept: WvPpKept, lines: L[], read: (lines: L[]) => L[]): L[] {
    const k = kept.get(lines);
    if (k && k.of.length === lines.length && k.of.every((o, i) => { const l = lines[i]; return o.l === l && o.status === l.status && o.value === l.value && o.url === l.url && o.by === l.of && o.ref === l.ref && o.at === l.at && o.as === l.as; })) return k.left as L[];
    const left = read(lines);
    kept.set(lines, { of: lines.map((l) => ({ l, status: l.status, value: l.value, url: l.url, by: l.of, ref: l.ref, at: l.at, as: l.as })), left });
    return left;
}

/** The user's word `l` on a place is about the PhD taken there, not about a post. A line of before `as` does not say: its source
 *  gave them a PhD there, and no post. */
const onPhd = (l: WvPpLine, lines: readonly WvPpLine[]): boolean => (l.as ? l.as === "phd" : gaveThere(l, lines, "phd.institution") && !gaveThere(l, lines, "institution"));
const gaveThere = (l: WvPpLine, lines: readonly WvPpLine[], fact: string): boolean => lines.some((x) => x.fact === fact && x.source === l.source && wvPpSame("place", x.value, l.value, x.ref, l.ref));

/** Two records made one (people-list.ts wvPpMergeInto): what the user's word `l` on a place is about, the PhD or a post. A word of
 *  before `as`, in the record `lines`: where one of `words`, those on places of the two records, says which at that university, it is
 *  told too, as onPhd and people-places.ts isOn read it. Where none does it stays the word on the two that it was: undefined. */
export function wvPpPlaceAs(l: WvPpLine, lines: readonly WvPpLine[], words: readonly WvPpLine[]): WvPpLine["as"] {
    if (l.fact !== "place" || l.as) return l.as;
    const there = words.filter((w) => w.as && wvPpSame("place", w.value, l.value, w.ref, l.ref));
    if (!there.length) return undefined;
    return onPhd(l, lines) || (!gaveThere(l, lines, "institution") && there.some((w) => w.as === "phd" && w.source === l.source)) ? "phd" : "post";
}

/** `lines` without the institutions the user took out of the history of places, whoever names them, nor the country and the title of a post in one
 *  of these or in an institution they rejected (facts141; the page's list alone obeyed). Their own and kept values stay. Nothing is
 *  written: the place restored, all of it is back. */
function placesLeft<L extends WvPpLine>(lines: L[]): L[] {
    const no = lines.filter((l) => l.fact === "place" && l.status === "rejected" && !onPhd(l, lines)), all = lines.filter((l) => l.fact === "institution");
    // INSPIRE's short name goes with the nearest of the names there alone, not with every one like it.
    const named = [...no, ...all].filter((l) => l.source !== "inspire").map((l) => ({ name: l.value }));
    const near = (a: WvPpLine, b: WvPpLine) => a.source === "inspire" && wvPpInspireNearest(a.value, b.source === "inspire" ? [{ name: b.value }] : named).some((x) => x.name === b.value);
    const same = (a: WvPpLine, b: WvPpLine) => wvPpSame("institution", a.value, b.value, a.ref, b.ref) || near(a, b) || near(b, a);
    const word = (l: WvPpLine) => l.source === "me" || l.status === "chosen";
    const out = new Set(all.filter((l) => !word(l) && (l.status === "rejected" ? !all.some((x) => x.status !== "rejected" && same(x, l)) : no.some((n) => same(n, l)))));
    if (!out.size) return lines;
    return lines.filter((l) => {
        if (l.fact === "institution") return l.status === "rejected" || !out.has(l);
        if ((l.fact !== "country" && l.fact !== "position") || word(l) || l.status === "rejected") return true;
        const its = all.filter((x) => x.source === l.source), at = l.at ? l.at.map((n) => its.filter((x) => wvPpSame("institution", x.value, n))) : its.map((x) => [x]);
        return !at.length || !at.every((xs) => xs.length > 0 && xs.every((x) => out.has(x)));
    });
}

const ORCID_PAGE = "https://orcid.org/";
export const wvPpIsOrcidPage = (u: string): boolean => u.toLowerCase().startsWith(ORCID_PAGE);
/** The pages of the ORCID iDs the user said are another person's. */
export function wvPpOrcidOff(lines: readonly WvPpLine[]): string[] {
    const ids = lines.filter((l) => l.fact === "orcid");
    return [...new Set(ids.filter((l) => l.status === "rejected" && !ids.some((x) => x.status !== "rejected" && sameLine("orcid", x, l.value))).map((l) => ORCID_PAGE + l.value))];
}
/** The grant line `l` is led by them: its source says so, by an identifier the user did not reject. The iD OpenAlex searched by is
 *  the lead investigator's. `lines`: the whole record's. */
export function wvPpGrantLed(lines: readonly WvPpLine[], l: WvPpLine): boolean {
    const g = l.grant;
    if (!g || g.under || g.sign) return false;
    if (g.lead && !(g.leadOf && lines.some((x) => x.fact === "openalex" && x.status === "rejected" && sameLine("openalex", x, g.leadOf || "")))) return true;
    if (l.source !== "openalex" || !g.iD) return false;
    const off = wvPpOrcidOff(lines), by = (l.of || []).filter(wvPpIsOrcidPage);
    return by.length ? by.some((u) => !off.some((x) => x.toUpperCase() === u.toUpperCase())) : !off.length || lines.some((x) => x.fact === "orcid" && x.status !== "rejected");
}

/** The record's lines in play: all but those read through (`via`) a Wikidata item the user said is not this person, and those
 *  of a source's record they said is another person's (theirLines). Nothing is erased: the identifier restored, they are back.
 *  Nor an institution, a country or a form of the name known only from papers (wvPpOnlyPapers). Everything that shows, counts or searches a record
 *  reads it through this. The same array when there is nothing to leave out. */
export function wvPpLiveLines<L extends WvPpLine>(rec: { lines?: readonly L[] }): L[] {
    const lines = wvPpMatchLines(rec);
    return lines.some(wvPpOnlyPapers) ? lines.filter((l) => !wvPpOnlyPapers(l)) : lines;
}

/** An institution, a country or a form of the name OpenAlex read in papers: it can be a co-author's or a namesake's, so it is
 *  kept in the record and shown nowhere (MJT 2026-12-23 21:50: "Only show the data that you are sure of"). One the user kept is
 *  their own word. */
export const wvPpOnlyPapers = (l: WvPpLine): boolean => l.source === "openalex" && (l.fact === "institution" || l.fact === "country" || l.fact === WV_PP_NAME_FACT) && l.status !== "chosen" && l.status !== "rejected";

/** wvPpLiveLines with what only papers say: to recognise something else as theirs (a grant, the words of a profile), never to
 *  show, count or search. */
export function wvPpMatchLines<L extends WvPpLine>(rec: { lines?: readonly L[] }): L[] {
    const lines = wvPpTheirLines(rec);
    return lines.some((l) => l.status === "rejected" && (l.fact === "place" || l.fact === "institution")) ? keptOf(placed, lines, placesLeft) : lines;
}

/** wvPpMatchLines with what the sources say of a place the user removed: for the history of places itself, which has the user's word
 *  on each of its own. */
export function wvPpTheirLines<L extends WvPpLine>(rec: { lines?: readonly L[] }): L[] {
    const lines = (rec.lines || []) as L[];
    let via = false, no = false;
    for (const l of lines) { if (l.via) via = true; else if (l.status === "rejected" && RECORD_FACTS.has(l.fact)) no = true; }
    if (!via && !no) return lines;
    const dead = via ? wvPpWdNot(rec) : [];
    const left = dead.length ? lines.filter((l) => !l.via || !dead.includes(l.via.toUpperCase())) : lines;
    return no ? keptOf(theirs, left, theirLines) : left;
}

/** The person's Wikidata items: `own`, the one shown, and `also`, the items
 *  said to be the same person (not rejected, not the own one). */
export function wvPpWdItems(rec: WvPpRecord): { own: string; also: string[] } {
    const own = (wvPpShown(rec, "wikidata")[0] || { value: "" }).value;
    const also = wvPpIds(rec, "wikidata.same").filter((q) => q.toUpperCase() !== own.toUpperCase());
    return { own, also };
}

/** The fetched lines `incoming` (fact, value, source, url, years, ref; their
 *  status is decided here) merged into `rec` on date `date`: a value already
 *  there from the same source keeps its status (a Refresh never undoes what
 *  the user kept or rejected) and takes the new date, link, years and ids; a
 *  value rejected before stays rejected; a new value of a one-value fact the
 *  user has kept another for comes in as an alternative, marked new; a new
 *  value of a fact that had others is marked new. Returns the count of new
 *  lines, those never shown (wvPpOnlyPapers) left out. */
export function wvPpMerge(rec: WvPpRecord, incoming: WvPpLine[], date: string): number {
    let added = 0;
    // "New" is against what the record held BEFORE this fetch: values that
    // come in together are never new to each other.
    const before = rec.lines.slice(), live = new Set<WvPpLine>(wvPpLiveLines(rec));
    const own = wvPpNameKey(rec.last, rec.first);
    if (incoming.some((l) => l.fact === "grant")) wvGiApart(rec.lines, wvPpFold);
    const grants = wvGiAgain(incoming, wvPpFold);
    for (const given of incoming.flatMap((l) => formsApart(l, own))) {
        const d = wvPpFact(given.fact);
        if (!d || !given.value) continue;
        // A grant is known by its number before its title (lib/people-grantid.ts).
        const inc = given.fact === "grant" ? wvGiIncoming(rec.lines, given, wvPpFold, grants.again) : given;
        lineTurned(rec, inc);
        // A source's line is one per item it was read through (`via`): the same
        // advisor from the person's own Wikidata item and from a same-person
        // item are two lines.
        const same = rec.lines.find((l) => l.fact === inc.fact && l.source === inc.source && (l.via || "") === (inc.via || "") && sameLine(inc.fact, l, inc.value, inc.ref));
        if (same) {
            grants.seen(same);
            same.date = date;
            wvPpGivenToo(same, wvPpGiversOf(inc));
            if (inc.url) same.url = inc.url;
            if (inc.page) same.page = inc.page;
            if (inc.years) same.years = inc.years;
            if (inc.ref) same.ref = Object.assign({}, same.ref || {}, inc.ref);
            // A Refresh says again where the link is stored and the source's
            // references: they replace the old ones. Committee roles add up.
            if (inc.rev) same.rev = true;
            else delete same.rev;
            if (inc.sourceRefs && inc.sourceRefs.length) same.sourceRefs = inc.sourceRefs.map((r) => Object.assign({}, r));
            else delete same.sourceRefs;
            if (inc.juryRole) { const j = wvPpJuryRolesJoin(same.juryRole, inc.juryRole); if (j) same.juryRole = j; }
            if (inc.thesis) same.thesis = inc.thesis;
            if (inc.at) same.at = inc.at.slice(); else delete same.at;
            if (inc.grant) same.grant = Object.assign({}, same.grant && same.grant.no ? { no: same.grant.no } : {}, inc.grant);
            // Suggested until now, and sure this time.
            if (same.unsure && !inc.unsure) { delete same.unsure; if (same.status === "suggested") same.status = statusOf(same); }
            continue;
        }
        const ofFact = before.filter((l) => l.fact === inc.fact);
        const line: WvPpLine = { fact: inc.fact, value: inc.value, source: inc.source, status: statusOf(inc), date };
        if (inc.unsure) line.unsure = true;
        if (inc.url) line.url = inc.url;
        if (inc.of) line.of = inc.of.slice();
        if (inc.page) line.page = inc.page;
        if (inc.years) line.years = inc.years;
        if (inc.ref && Object.keys(inc.ref).length) line.ref = Object.assign({}, inc.ref);
        if (inc.via) line.via = inc.via;
        if (inc.rev) line.rev = true;
        if (inc.sourceRefs && inc.sourceRefs.length) line.sourceRefs = inc.sourceRefs.map((r) => Object.assign({}, r));
        if (inc.juryRole) { const j = wvPpJuryRolesJoin(inc.juryRole, ""); if (j) line.juryRole = j; }
        if (inc.thesis) line.thesis = inc.thesis;
        if (inc.grant) line.grant = Object.assign({}, inc.grant);
        if (inc.at) line.at = inc.at.slice();
        if (wvGiRefused(ofFact, inc, wvPpFold) || ofFact.some((l) => l.status === "rejected" && sameLine(inc.fact, l, inc.value, inc.ref))) line.status = "rejected";
        else {
            // Another person's values are nothing to disagree with (wvPpLiveLines).
            const held = ofFact.filter((l) => live.has(l)), chosen = held.find((l) => l.status === "chosen");
            const known = held.some((l) => l.status !== "rejected" && sameLine(inc.fact, l, inc.value, inc.ref));
            if (!d.multi && chosen && !sameLine(inc.fact, chosen, inc.value, inc.ref)) { line.status = "alternative"; if (!known) line.isNew = true; }
            else if (held.length && !known && !d.forms && !d.adds) line.isNew = true;
        }
        rec.lines.push(line);
        grants.seen(line);
        if (!wvPpOnlyPapers(line)) added++;
    }
    wvPpNormalize(rec);
    return added;
}

/** After wvPpMerge of `incoming`: what a source says no more of a fact that changes in a life (`several`: position, institution,
 *  country) goes. `whole`: the sources whose answer holds all they have of the person, nothing missing. Until 2026-12-23 the
 *  institution somebody had left stayed the one shown, "2018–", and the new one was behind "1 more". A source other than
 *  ORCID that gives nothing at all for the fact ends nothing: only the researcher says that a post is over. What the user
 *  kept stays, as their own word: the source's new value is then a disagreement with it (wvPpDiffer). */
export function wvPpAge(rec: WvPpRecord, incoming: readonly WvPpLine[], whole: readonly WvPpSource[]): void {
    const out: WvPpLine[] = [];
    for (const l of rec.lines) {
        const d = wvPpFact(l.fact);
        // Said by fewer of the source's records than before: the ones that stand and say it no more did not give it.
        if (l.of && whole.includes(l.source)) {
            const now = incoming.filter((x) => x.fact === l.fact && x.source === l.source && sameLine(l.fact, l, x.value, x.ref)).flatMap(wvPpGiversOf);
            const ids = rec.lines.filter((x) => (RECORD_IDS[l.source] || []).includes(x.fact) && x.status !== "rejected");
            if (now.length) l.of = l.of.filter((u) => now.includes(u) || !ids.some((x) => givenBy({ ...l, of: [u] }, x)));
        }
        const said = d && d.several && !l.via && l.status !== "rejected" && whole.includes(l.source) ? incoming.filter((x) => x.fact === l.fact && x.source === l.source) : null;
        if (!said || (!said.length && l.source !== "orcid") || said.some((x) => sameLine(l.fact, l, x.value, x.ref))) { out.push(l); continue; }
        if (l.status !== "chosen" || rec.lines.some((x) => x !== l && x.fact === l.fact && x.source === "me" && x.status === "chosen" && sameLine(l.fact, x, l.value, l.ref))) continue;
        const mine: WvPpLine = Object.assign({}, l, { source: "me" as const });
        delete mine.url;
        delete mine.of;
        out.push(mine);
    }
    // In the source's order, its newest post first: position, institution and country are then those of one post.
    for (const d of WV_PP_FACTS) if (d.several) for (const source of whole) {
        const said = incoming.filter((x) => x.fact === d.key && x.source === source), at = out.flatMap((l, i) => (l.fact === d.key && l.source === source && l.status !== "rejected" ? [i] : []));
        const place = (l: WvPpLine) => { const i = said.findIndex((x) => sameLine(d.key, l, x.value, x.ref)); return i < 0 ? said.length : i; };
        const sorted = at.map((i) => out[i]).sort((x, y) => place(x) - place(y));
        at.forEach((i, k) => { out[i] = sorted[k]; });
    }
    rec.lines = out;
    wvPpNormalize(rec);
}

/** `work` is one of `hidden` (by its id, else by its DOI, case aside). */
export function wvPpHiddenWorkIn(hidden: readonly WvPpHiddenWork[] | null | undefined, work: { id: string; doi?: string }): boolean {
    if (!hidden || !hidden.length || !work) return false;
    const doi = String(work.doi || "").trim().toLowerCase();
    return hidden.some((h) => h.id === work.id || (!!doi && String(h.doi || "").trim().toLowerCase() === doi));
}

/** The user said `work` is not by this researcher. Trees' wvPpWorkHidden,
 *  renamed: people-sources.ts already has wvPpWorksHidden. */
export function wvPpHiddenWorkMatch(rec: { hiddenWorks?: WvPpHiddenWork[] }, work: { id: string; doi?: string }): boolean {
    return wvPpHiddenWorkIn(rec.hiddenWorks, work);
}

/** The user's word on `value` of `fact`: "keep" (it becomes the value shown;
 *  for a one-value fact the others become alternatives, never deleted),
 *  "reject" (never shown nor suggested again), "restore" (a rejected value
 *  back to its source's status). Any of them settles the fact: its "new"
 *  marks go. */
export function wvPpAct(rec: WvPpRecord, fact: string, value: string, action: "keep" | "reject" | "restore", ref?: WvPpRef): boolean {
    const d = wvPpFact(fact);
    if (!d) return false;
    const hit = rec.lines.filter((l) => l.fact === fact && sameLine(fact, l, value, ref));
    if (!hit.length) return false;
    for (const l of rec.lines) if (l.fact === fact) delete l.isNew;
    if (action === "keep") {
        if (!d.multi) {
            for (const l of rec.lines) {
                if (l.fact === fact && l.status === "chosen" && !sameLine(fact, l, value, ref)) l.status = "alternative";
            }
        }
        for (const l of hit) l.status = "chosen";
    }
    else if (action === "reject") {
        for (const l of hit) l.status = "rejected";
        // What a record that stands gives too bears that one's address.
        const ids = RECORD_FACTS.has(fact) ? rec.lines.filter((l) => l.fact === fact) : [], no = ids.filter((x) => x.status === "rejected");
        if (no.length) for (const l of rec.lines) {
            const page = (u: string | undefined, of: WvPpLine[]) => of.some((x) => givenBy({ ...l, url: u, of: undefined }, x));
            const u = l.of && l.fact !== "grant" && page(l.url, no) ? l.of.find((o) => !page(o, no) && page(o, ids)) : "";
            if (u) l.url = u;
        }
    }
    else {
        for (const l of hit) if (l.status === "rejected") l.status = statusOf(l);
    }
    wvPpNormalize(rec);
    return true;
}

/** The lines of `fact` as they are, to go back to (wvPpFactBack). */
export const wvPpFactLines = (rec: WvPpRecord, fact: string): WvPpLine[] => rec.lines.filter((l) => l.fact === fact).map((l) => Object.assign({}, l));

/** A choice undone: the lines of `fact` as `was` (wvPpFactLines, before it). A line a source gave since stays. */
export function wvPpFactBack(rec: WvPpRecord, fact: string, was: readonly WvPpLine[]) {
    const since = rec.lines.filter((l) => l.fact === fact && !was.some((w) => w.source === l.source && w.value === l.value));
    const at = rec.lines.findIndex((l) => l.fact === fact);
    const rest = rec.lines.filter((l) => l.fact !== fact);
    rest.splice(at < 0 ? rest.length : at, 0, ...was.map((l) => Object.assign({}, l)), ...since);
    rec.lines = rest;
    wvPpNormalize(rec);
}

/** A value typed with its years between brackets at the end, "Fen Institute (2010-2014)", in two. Only years are taken: a
 *  laboratory's number ("UMR 7646"), a grant's or a unit's named by its capitals ("UMR 2014") stays in the name (review349 G7). */
export function wvPpYearsTyped(text: string): { value: string; years: string } {
    const m = text.match(/\s*\(([^()]*)\)\s*$/), said = m ? m[1].trim() : "", ns: string[] = said.match(/\d+/g) || [];
    const years = ns.filter((n) => /^(?:1[5-9]|20)\d\d$/.test(n)), range = years.length > 1 || /\d{4}\s*[-\u2013\u2014]/.test(said);
    if (!m || !years.length || ns.some((n) => n.length > 2 && !years.includes(n)) || (!range && /\p{Lu}{2,}[^\p{L}\d]*\d{4}/u.test(said))) return { value: text, years: "" };
    return { value: text.slice(0, m.index).trim(), years: said };
}

/** The user's own value for `fact` (source "me", kept): Edit, or a link
 *  added by hand. A one-value fact's other values become alternatives; the
 *  same value typed again changes nothing. `replace`: the value being edited
 *  (a multi-value fact's value replaced: the old one is rejected, never
 *  deleted). */
export function wvPpEdit(rec: WvPpRecord, fact: string, value: string, date: string, opts?: { years?: string; ref?: WvPpRef; replace?: string; replaceRef?: WvPpRef }): boolean {
    const d = wvPpFact(fact);
    let v = String(value || "").replace(/\s+/g, " ").trim();
    if (!d) return false;
    if (d.id) v = wvPpNormId(fact, v);
    if (!v) return false;
    const o = opts || {};
    // The same name typed in two scripts: two names, both the user's.
    const typed = d.forms ? wvNamesIn(v) : [];
    if (typed.length > 1) {
        const own = wvPpNameKey(rec.last, rec.first), parts = typed.filter((n) => wvPpFormKey(n) !== own);
        const old = parts.some((n) => o.replace != null && wvPpSame(fact, n, o.replace)) ? undefined : o.replace;
        return parts.map((n) => wvPpEdit(rec, fact, n, date, { ...o, replace: old })).some(Boolean);
    }
    for (const l of rec.lines) if (l.fact === fact) delete l.isNew;
    if (o.replace != null && d.multi && !wvPpSame(fact, o.replace, v, o.replaceRef, o.ref)) {
        for (const l of rec.lines) if (l.fact === fact && sameLine(fact, l, o.replace, o.replaceRef)) l.status = "rejected";
    }
    const mine = rec.lines.find((l) => l.fact === fact && l.source === "me" && sameLine(fact, l, v, o.ref));
    // "" (not undefined): the years taken off the value being edited, a source's too (pplrev141c).
    const off = o.years === "" && o.replace != null && wvPpSame(fact, o.replace, v, o.replaceRef, o.ref)
        && rec.lines.some((l) => l.fact === fact && l.source !== "me" && !!l.years && l.status !== "rejected" && sameLine(fact, l, v, o.ref));
    if (mine) {
        mine.status = "chosen";
        // The same person by the ids, written better: the name typed was dropped (2026-12-31).
        if (d.link && o.replace != null) mine.value = v;
        if (o.years) { mine.years = o.years; delete mine.noYears; }
        else if (o.years === "" && o.replace != null) { delete mine.years; if (off) mine.noYears = true; }
    }
    else {
        const line: WvPpLine = { fact, value: v, source: "me", status: "chosen", date };
        if (o.years) line.years = o.years; else if (off) line.noYears = true;
        if (o.ref && Object.keys(o.ref).length) line.ref = Object.assign({}, o.ref);
        rec.lines.push(line);
    }
    if (!d.multi) {
        for (const l of rec.lines) if (l.fact === fact && l.status === "chosen" && !sameLine(fact, l, v, o.ref)) l.status = "alternative";
    }
    // The same value from a source is kept with it.
    for (const l of rec.lines) if (l.fact === fact && l.status !== "rejected" && sameLine(fact, l, v, o.ref)) l.status = "chosen";
    wvPpNormalize(rec);
    return true;
}

/** The Google Scholar profile shown for `rec` (its user id), or "". */
export function wvPpScholarOf(rec: WvPpRecord): string { return (wvPpShown(rec, "scholar")[0] || { value: "" }).value; }

/** The ids the fetches go by: every value not rejected nor an alternative (a
 *  suggested id counts: it came from an id or the user's pick, never from a
 *  name alone). */
export function wvPpIds(rec: WvPpRecord, fact: string): string[] {
    const out: string[] = [];
    for (const l of wvPpLiveLines(rec)) {
        if (l.fact !== fact || l.status === "rejected" || l.status === "alternative") continue;
        if (!out.some((x) => wvPpSame(fact, x, l.value))) out.push(l.value);
    }
    return out;
}

/** A record's ids, one of each kind (the shown one; OpenAlex: every one). */
export function wvPpRefOf(rec: WvPpRecord): WvPpRef & { openalexAll: string[] } {
    const out: any = { openalexAll: wvPpIds(rec, "openalex") };
    for (const k of WV_PP_ID_KEYS) { const s = wvPpShown(rec, k)[0]; if (s) out[k] = s.value; }
    return out;
}

/** The ids `ref` of a link's other person as lines of their own record: each from the source whose line of the link gave it,
 *  with the status that source's word has; the user's own only when no source gives it. */
export function wvPpRefLines(ref: WvPpRef | undefined, link: readonly WvPpLine[]): WvPpLine[] {
    const out: WvPpLine[] = [];
    for (const k of WV_PP_ID_KEYS) {
        const v = ref && ref[k];
        if (!v) continue;
        const gave = link.filter((l) => l.ref && l.ref[k] === v), source = (gave.find((l) => l.source !== "me") || { source: "me" as const }).source;
        out.push({ fact: k, value: v, source, status: autoStatus(source, k) });
    }
    return out;
}

/** `rec` is the researcher `ref` names: an id in common (any OpenAlex
 *  profile of the record counts). */
export function wvPpRecordIs(rec: WvPpRecord, ref: WvPpRef | undefined): boolean {
    if (!ref) return false;
    for (const k of WV_PP_ID_KEYS) {
        const v = ref[k];
        if (!v) continue;
        // A Wikidata item said to be this same person names them too (not a
        // rejected one: wvPpIds leaves those out).
        const ids = k === "wikidata" ? wvPpIds(rec, k).concat(wvPpIds(rec, "wikidata.same")) : wvPpIds(rec, k);
        if (ids.some((x) => x.toUpperCase() === String(v).toUpperCase())) return true;
    }
    return false;
}
