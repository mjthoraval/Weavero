// The name of an institution written two ways (srcdis140; the Weavero master, 2026-12-22 15:03, on MJT's screen: "King
// Abdullah University of Science and Technology (KAUST)" from ORCID beside the same words from OpenAlex, said to disagree).
// Pure. Read by lib/people-record.ts wvPpSame, for the two facts that name an institution.
//
// Careful on purpose: only what is certainly the same name. Two departments, a hospital and its university, two campuses,
// a short name beside the long one ("KAUST" alone) stay two values -- unless both sources give the same ROR id, the
// Research Organization Registry's, which ORCID and OpenAlex both write (https://ror.org).

/** The facts whose value is an institution's name ("place": the user's word on one of the history's, lib/people-places.ts). */
export const WV_PP_ORG_FACTS: readonly string[] = ["institution", "phd.institution", "place"];

const words = (s: string) => s.normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/&/g, " and ").replace(/[^\p{L}\p{N}]+/gu, " ").trim();

/** `acronym`'s letters are, in order, first letters of `name`'s words, from its first word on: "KAUST" for King Abdullah
 *  University of Science and Technology; not "UCLA" for University of California, which says which campus. */
export function wvPpOrgAcronymOf(acronym: string, name: string): boolean {
    const a = words(acronym).replace(/ /g, "");
    const w = words(name).split(" ").filter((x, i) => !(i === 0 && x === "the"));
    if (a.length < 2 || !w[0] || w[0][0] !== a[0]) return false;
    let i = 0;
    for (const x of w) if (i < a.length && x[0] === a[i]) i++;
    return i === a.length;
}

/** What two writings of one institution's name have in common: a bracketed acronym of the name itself, a leading "The",
 *  accents, case, "&" for "and" and the punctuation set aside. */
export function wvPpOrgKey(name: string): string {
    const s = String(name || "");
    const bare = s.replace(/\s*\(([^()]*)\)/g, (all, inside: string, at: number) => (wvPpOrgAcronymOf(inside, s.slice(0, at)) ? " " : all));
    return words(bare).replace(/^the (?=.)/, "");
}

/** A ROR id ("https://ror.org/01q3tbs38", or its last part) as its last part, small letters; "" when it is none. ROR's own
 *  pattern: a 0, six characters of its alphabet (no i, l, o, u), two digits. */
export function wvPpRorId(v: unknown): string {
    const m = (typeof v === "string" ? v : "").trim().toLowerCase().match(/^(?:https?:\/\/)?(?:www\.)?(?:ror\.org\/)?(0[a-hj-km-np-tv-z0-9]{6}[0-9]{2})\/?$/);
    return m ? m[1] : "";
}

const SHORT: Record<string, string> = { u: "university", inst: "institute", natl: "national", lab: "laboratory", coll: "college", tech: "technology", dept: "", dep: "", phys: "physics", sci: "science", acad: "academy" };
const SMALL = /^(?:the|of|for|in|at|and|de|du|des|la|le|les|der|di)$/;
const wordsOf = (s: string): string[] => [...new Set(words(s).split(" ").map((w) => SHORT[w] ?? w).filter((w) => w && !SMALL.test(w)))];
/** INSPIRE's short name of an institution and another source's long one are the same place's: all the words of one are in the
 *  other, one at least that names it. */
export function wvPpInspireSame(short: string, long: string): boolean {
    const a = wordsOf(short), b = wordsOf(long);
    const [few, many] = a.length <= b.length ? [a, b] : [b, a];
    return few.length > 1 && few.some((w) => !["university", "institute", "national", "laboratory", "college"].includes(w)) && few.every((w) => many.includes(w));
}
