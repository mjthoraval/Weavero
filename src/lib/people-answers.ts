// Can what a source answered about a researcher be read? What the look-up makes of each answer (modules/people.ts
// _wvPeopleRefresh), tried on it first (lib/answers.ts wvReadable): a malformed one is then that source's own failure, and the
// other sources stay (online357, the review of beta.4's requests, 2026-12-27). The ids and names given here are nobody's: no
// parser breaks on them, only on the answer. Pure.
import { wvIsResults } from "./answers";
import { wvAnrCoauthors } from "./people-anr";
import { wvPpGrantsOfWorks } from "./people-grants";
import { wvPpAuthorOfWork, wvPpCandidates, wvPpFromIdref, wvPpFromOpenAlexAuthor, wvPpFromOrcid, wvPpFromThesesPerson, wvPpFromWikidata, wvPpIdrefOf, wvPpThesesCandidates, wvPpWorks, wvPpWorksHidden } from "./people-sources";

type Rec = Record<string, unknown> | null | undefined;
const list = (a: unknown, key: string): boolean => Array.isArray((a as Rec)?.[key]);
const NOBODY = ["Nn", "Nn"] as const;

/** For each kind of answer: false, or a throw, when it cannot be read. */
export const WV_PP_READS = {
    /** A profile has its number: without it, it is none, and would take the place of the one kept. */
    author: (a: unknown) => wvPpFromOpenAlexAuthor(a).lines.length > 0,
    work: (a: unknown) => wvPpAuthorOfWork(a, ...NOBODY),
    found: (a: unknown) => wvIsResults(a) && wvPpCandidates(a),
    works: (a: unknown) => wvIsResults(a) && [wvPpWorks(a), wvPpWorksHidden(a), wvPpGrantsOfWorks([a], []), wvAnrCoauthors([a], [])],
    /** A record has the person or their activities. One with neither would say that every post is over. */
    orcid: (a: unknown) => !!((a as Rec)?.person || (a as Rec)?.["activities-summary"]) && wvPpFromOrcid(a, ""),
    idref: (a: unknown) => { wvPpIdrefOf(a); },
    notice: (a: unknown) => wvPpFromIdref(a, ""),
    thesesPerson: (a: unknown) => wvPpFromThesesPerson(a, ""),
    thesesFound: (a: unknown) => wvPpThesesCandidates(a, ...NOBODY),
    wikidata: (a: unknown) => { wvPpFromWikidata(a); return list((a as { results?: unknown }).results, "bindings"); },
    anr: (a: unknown) => list(a, "data"),
};
