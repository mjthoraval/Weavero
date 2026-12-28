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

/** INSPIRE's short words, and the forms of one word, as one. "Tech." is "Technology" and "Technical". */
const SHORT: Record<string, string> = {
    u: "university", univ: "university", inst: "institute", natl: "national", lab: "laboratory", labs: "laboratory", laboratories: "laboratory", coll: "college", tech: "technology", technical: "technology",
    sci: "science", sciences: "science", acad: "academy", phys: "physics", theor: "theoretical", appl: "applied", math: "mathematics", mathematical: "mathematics", astron: "astronomy", astrophys: "astrophysics",
    chem: "chemistry", eng: "engineering", res: "research", ctr: "center", centre: "center", cent: "center", observ: "observatory", polytech: "polytechnic", dept: "", dep: "", main: "",
};
const SMALL = /^(?:the|of|for|in|at|and|de|du|des|la|le|les|der|di)$/;
const wordsOf = (s: string): string[] => [...new Set(words(s).split(" ").map((w) => SHORT[w] ?? w).filter((w) => w && !SMALL.test(w)))];
/** A part of a name after a comma, or before one, that is a department of the university: "DAMTP", "Phys. Dept.", "Math. Inst.".
 *  Not its campus: "Dallas", "UFMT", "Southwestern Medical Center", "School of Medicine at Dune". */
const DEPT = /\b(?:dept?|department|inst|institute?|lab|laboratory|school|faculty|cent(?:er|re)|div|division|group|observ(?:atory)?|phys(?:ics)?|math(?:s|ematics)?|astron(?:omy)?|astrophys(?:ics)?|cosmology|mech(?:anics)?|aerosp(?:ace)?|chem(?:istry)?|eng(?:ineering)?)\b/;
const isKind = (part: string): boolean => /\b(?:u|univ|university|coll|college|inst|institute|lab|laboratory|tech|technology|acad|academy)\b/.test(words(part));
const PLACE = /\b(?:u|university|coll|college|tech|technology|technical|polytechnic|academy|medical|health|hospital|at|in)\b/;
const LETTERS = /^\s*(?!U|[IVX]+\s*$)[A-Z][A-Za-z-]*[A-Z]\s*$/;
const isDept = (part: string): boolean => !PLACE.test(words(part)) && ((LETTERS.test(part) && part.trim().length > 2) || DEPT.test(words(part)));
/** The words that say an institution is a university: what is left over beside them names another one. */
const STRICT = ["university", "college", "technology", "academy", "polytechnic"];
/** A name as it is compared: its own acronym in brackets left out, a department named without a comma cut off. */
const read = (long: string): string => { const name = long.replace(/\s+/g, " "); return name.replace(/\s*\(([^()]*)\)/g, (all, inside: string, at: number) => (wvPpOrgAcronymOf(inside, name.slice(0, at)) ? " " : all)).replace(/([^,\s])\s+(?=(?:Department|Dept|Faculty|School) of )/g, "$1, "); };
/** The words of a university's name without its departments; the whole name where nothing else says what it is. */
const coreOf = (name: string): string[] => {
    const core = wordsOf(read(name).split(",").filter((x) => !isDept(x)).join(" "));
    return STRICT.some((w) => core.includes(w)) ? core : wordsOf(read(name));
};
/** Words that name no place by themselves. */
const PLAIN = new Set(("university institute national laboratory college academy center research science technology engineering "
    + "physics mathematics chemistry mechanics theoretical applied astronomy astrophysics observatory polytechnic").split(" "));
const sameWords = (a: readonly string[], b: readonly string[]): boolean => a.length === b.length && a.every((w) => b.includes(w));
const names = (ws: readonly string[]): boolean => ws.some((w) => !PLAIN.has(w));
/** The second half of a campus's double name whose first half is said: "Fjord U., Mosstown" is "University of Fjord Mosstown-Valley". */
const halves = (name: string, few: readonly string[]): string[] => [...name.matchAll(/(\p{L}+)[-\u2010-\u2013](\p{L}+)/gu)].map((m) => [words(m[1]), words(m[2])])
    .filter(([x]) => few.includes(x) && !PLAIN.has(x) && names(few.filter((w) => w !== x))).map((m) => m[1]);
/** Whether `over`, the words the longer name has more, name no other place. */
const harmless = (few: readonly string[], over: readonly string[]): boolean => {
    if (few.includes("university") || few.includes("academy") || few.includes("college")) return !over.length;
    // "Fjord Tech" is an institute or a university of technology; "Fjord Polytechnic" and "Fjord A-M" are universities.
    if (few.includes("technology") || few.includes("polytechnic") || (few.includes("a") && few.includes("m"))) return !over.length || (!few.includes("institute") && over.length === 1 && (over[0] === "university" || over[0] === "institute"));
    if (over.length && few.some((w) => PLAIN.has(w) && w !== "institute" && w !== "national" && w !== "laboratory")) return false;
    return over.every((w) => w === "science" || w === "research" || w === "national" || (w === "laboratory" && !few.includes("institute")));
};
/** INSPIRE's short name of an institution and another source's long one are the same place's: all the words of one are in the
 *  other, one at least that names it, and no word left over names another place ("Michigan State U.", "University of Texas at
 *  Dallas", "École Polytechnique Fédérale de ..."), a department's aside. INSPIRE writes the town too, before an institute or
 *  after ("Princeton, Inst. Advanced Study", "Dune Inst., Fjord"): it may be left over when all the rest is the same, word
 *  for word; not of a university or a school, where it is as often another one. Review 12271328-1, I1; measured on INSPIRE's list of institutions with a ROR id, 27 December 2026. */
export function wvPpInspireSame(short: string, long: string): boolean {
    if (joined(short, long)) return true;
    const parts = read(short).split(",").filter((x) => x.trim()), last = parts[parts.length - 1], to = coreOf(long);
    if (parts.length < 2 || to.some((w) => STRICT.includes(w) || w === "ecole")) return false;
    const same = (rest: string[]): boolean => { const w = wordsOf(rest.join(" ")); return w.length > 1 && names(w) && sameWords(w, to); };
    return (!isKind(parts[0]) && same(parts.slice(1))) || (!isKind(last) && !isDept(last) && same(parts.slice(0, -1)));
}
/** The same by their words alone, whichever is the longer. */
function joined(short: string, long: string): boolean {
    const a = coreOf(short), b = coreOf(long);
    const [few, many, whole] = a.length <= b.length ? [a, b, long] : [b, a, short];
    if (few.length < 2 || !names(few) || !few.every((w) => many.includes(w))) return false;
    const half = halves(whole, few);
    return harmless(few, many.filter((w) => !few.includes(w) && !half.includes(w)));
}
/** Which of `places` INSPIRE's `name` stands for: the one of its very words, else the nearest of those that pass, by the words
 *  left over, with every other of the same words (one place may be there twice). None when another place has all the words of
 *  the name too and neither is it word for word ("Fjord Inst." beside a Fjord Institute of Science and one of Art): no guess. */
export function wvPpInspireNearest<T extends { name: string }>(name: string, places: readonly T[]): T[] {
    const n = coreOf(name), near = places.filter((p) => wvPpInspireSame(name, p.name)).map((p) => { const w = coreOf(p.name); return { p, w, over: Math.abs(w.length - n.length) }; });
    if (!near.length) return [];
    const least = Math.min(...near.map((x) => x.over)), best = near.filter((x) => x.over === least), w = best[0].w;
    if (!best.every((x) => sameWords(x.w, w))) return [];
    if (least && places.some((p) => { const o = coreOf(p.name); return !sameWords(o, w) && n.every((x) => o.includes(x)); })) return [];
    // "University of Fjord" before its "School of Medicine".
    const exact = best.filter((x) => sameWords(wordsOf(read(x.p.name)), wordsOf(read(name))));
    return (exact.length ? exact : best).map((x) => x.p);
}
