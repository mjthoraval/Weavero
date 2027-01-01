// What a paper's text says of the works it CITES, read for the reader's links (lib/cite-find.ts;
// falselinks361, 2026-12-30: one paper's "Hild, 1972, eq. 7" led to the paper's own Eq. (7)).
//
// 1. A work with its state in the year's place, "Ruve, in press" (wvWorkStates): cite-find.ts gives it the one
// entry of those authors that says the same, "2009. ... (in press)" too.
//
// 2. An equation, a figure, a table or a section of a cited work (wvCitedObjects) never leads to this
// paper's own of that number. IN DOUBT NOTHING IS SAID: a right link taken away is a loss too. The
// outline's list of mentions (lib/doc-mentions.ts isOther) reads the same sentences more widely, as
// there a wrong mention is worse than a missing one; do not join the two without that in mind.
//   Said plainly:
//   - in the citation's own bracket, right after its year or number and a comma: "(Hild, 1972, eq. 7;
//     ...", "Ruve and Rouvelt (2008, eqs. 40-42)", "[12, Fig. 3]", and what a comma or "and" adds to it
//     there: "[12, Fig. 3 and Table 2]";
//   - "of" or "in" and the work: "Fig. 3 of Smith (2004)", "Eq. (7) in Smith et al.", "Eq. (7) of [12]",
//     "Table 2 of Ref. 12", "Fig. 3 of their paper"; two authors need no year;
//   - a possessive: "their Fig. 3", "Smith's (2004) Eq. (7)", "Smith's Fig. 3" (never "Laplace's equation (2)");
//   - "eq. 4a obtained by Barlen and Ondo", when this paper prints its own in brackets: "Eq. (75)".
//   Doubtful, left as it is: "(Hild, 1972), Eq. (7)", "Hild (1972), Eq. (7) gives", "Eq. (7) (see Hild, 1972)",
//   "(Hild, 1972, §2.3: jars)", "(Hild, 1972; Fig. 3)", "(Hild, 1972, see Fig. 3)", "Fig. 3 from / by / after
//   Hild (1972)", "Eq. (7) derived by Hild (1972)", "substituting / using Eq. (7) in Hild (1972)" (this paper's,
//   put into the other's), "Fig. 3 in [12, 13]", "[12, 13, Fig. 3]", "(Smith 1990, Jones 1995, Fig. 3)", "Fig. 3
//   of Hild", "Fig. 3 and Table 2 of Hild (1972)" for the Fig. 3, and a name that is no author of the list.

/** The paper's list, as far as these sentences need it. */
export interface WvCwList {
    /** Does this text end in the name of an author of the list? */
    author(name: string): boolean;
    /** Are the two the authors of one entry? */
    pair(a: string, b: string): boolean;
    /** Is there an entry of this number? */
    number(n: number): boolean;
}

export type WvCwKind = "figure" | "table" | "equation" | "section";

/** An object the text names: its word starts at `a`, its last number ends at `b`. */
export interface WvCwObject { kind: WvCwKind; a: number; b: number }

const YEAR = "(?:1[5-9]|20)\\d\\d(?:[a-z](?![\\p{L}\\p{N}])(?:\\s?,\\s?[a-z](?![\\p{L}\\p{N}]))*)?(?!\\d)";
const NAME = "(?:(?:van|von|der|den|de|da|di|du|la|le|del|dos|das|ten|ter)\\s){0,3}\\p{Lu}[\\p{L}\\p{M}'’.\\u00ad-]*";
/** "2008, " at a text's end, after `1`. */
const DATED = new RegExp("^(.*?)(?<!\\d)" + YEAR + "(?:\\s?,\\s?" + YEAR + ")*\\s?,\\s?$", "u");
const ET_AL_END = /(?<!\p{L})et\s?al(?:\s?\.)?\s?,?\s*$/u;
/** The number of "[12, " or of "; 13, ": one work. */
const NUMBERED = /(?:^|;)\s*(\d{1,4})\s?,\s?$/u;
const THEIR = /(?<!\p{L})(?:their|his|her)\s$/iu;
const OWNER = new RegExp("(" + NAME + ")['’]s\\s(?:([(\\[])" + YEAR + "[)\\]]\\s)?$", "u");
const THEIR_WORK = /^\s?(?:of|in)\s(?:their|his|her)\s(?:\p{Ll}+\s)?(?:paper|article|study|work|thesis|book)(?!\p{L})/u;
const IN_WORK = /^\s?(?:of|in)\s/u;
/** "Substituting Eq. (7) in Hild (1972)": this paper's own, put into the cited work's. */
const PUT_INTO = /(?<!\p{L})(?:(?:substitut|insert|plug|introduc|replac)[^.;]{0,60}|us(?:e|ed|es|ing)\s(?:the\s|our\s)?)$/iu;
const BY_WORK = /^\s?(?:obtained|derived|given|found|proposed|reported|presented)\s(?:by|in)\s/u;
/** One number only: "[0, 1]" and "[1, R]" may be intervals, "[12, 13]" two works. In a bracket it stands alone or with a
 *  place in the work or other words: "[12, p. 7]", "[12, Sec. 2]", "[12, Remark 4]"; not "[1, Rmax]", "[1, infinity)". */
const ONE_NUMBER = /^(?:(?:[Rr]ef\.|[Rr]eference)\s?(\d{1,4})(?!\d|\s?[,;–—−‐-]\s?\d)|(?:(?:[Rr]ef\.|[Rr]eference)\s?)?\[\s?(\d{1,4})\s?(?:\]|[,;]\s?(?:pp?\.?\s?\d|[Pp]ages?\s|§|(?:[Ss]ec|[Cc]h|[Aa]pp|[Ff]ig|[Tt]ab|[Ee]q|[Tt]h|[Ll]em|[Pp]rop|[Cc]or|[Dd]ef|[Pp]art|[Vv]ol)[\p{Ll}.]|(?:and\s)?(?!infin|\p{L}{1,2}(?:max|min|crit)(?!\p{L}))\p{L}{4})))/u;
const NAMES = new RegExp("^(" + NAME + ")((?:(?:\\s?,\\s?(?:and\\s|&\\s?)?|\\s(?:and|&)\\s|\\s)" + NAME + "){0,6})(?:['’]s)?", "u");
const THEN_YEAR = new RegExp("^\\s?,?\\s?[(\\[]?\\s?" + YEAR, "u");
const TWO = new RegExp("^\\s(?:and|&)\\s(" + NAME + ")$", "u");
/** Between two objects of one bracket. */
const AND_MORE = /^\s?(?:,\s?(?:and\s)?|and\s|&\s)$/u;
const BACK = 300;

/** What stands in the bracket still open at the end of `before`, and what stands before it. */
function openBracket(before: string): { open: string; inner: string; lead: string } | null {
    let depth = 0;
    for (let i = before.length - 1; i >= 0; i--) {
        const c = before[i];
        if (c === ")" || c === "]") depth++;
        else if ((c === "(" || c === "[") && --depth < 0) return { open: c, inner: before.slice(i + 1), lead: before.slice(0, i) };
    }
    return null;
}

/** Does the text start with a cited work's names: with a year, "et al.", or two authors of one entry? */
function namesAhead(t: string, list: WvCwList): boolean {
    const m = NAMES.exec(t);
    if (!m) return false;
    const rest = t.slice(m[0].length);
    if (/^\s?et\s?al(?!\p{L})/u.test(rest)) return list.author(m[1]);
    const known = list.author(m[1]) || list.author(m[1] + m[2]);
    if (THEN_YEAR.test(rest)) return known;
    const two = TWO.exec(m[2]);
    return !!two && list.pair(m[1], two[1]);
}

/** Does what stands before the object say it: "one" for it alone, "more" when its bracket goes on. */
function saidBefore(before: string, kind: WvCwKind, list: WvCwList): "" | "one" | "more" {
    if (THEIR.test(before)) return "one";
    const own = OWNER.exec(before);
    if (own && (own[2] || kind !== "equation") && list.author(own[1])) return "one";
    const br = openBracket(before);
    if (!br) return "";
    const n = br.open === "[" ? NUMBERED.exec(br.inner) : null;
    // Not a year: "Larvie [1990, Fig. 3]" is read below.
    if (n && list.number(Number(n[1]))) return "more";
    const y = DATED.exec(br.inner);
    // Several works before it, "(Smith 1990, Jones 1995, Fig. 3)": in doubt.
    if (!y || new RegExp("(?<!\\d)" + YEAR, "u").test(y[1].slice(y[1].lastIndexOf(";") + 1))) return "";
    // The year's names, in the bracket or before it: "(Hild, 1972, eq. 7", "Hild (1972, eq. 7".
    const names = (y[1].trim() ? y[1] : br.lead.replace(/['’]s\s*$/u, "")).replace(/[\s,]+$/u, "");
    return ET_AL_END.test(names) || list.author(names) ? "more" : "";
}

/** Which of the `objects` of `text` (in its order) are a cited work's, said plainly. `bracketed`: this
 *  paper prints its own equations' numbers in brackets. */
export function wvCitedObjects(text: string, objects: ReadonlyArray<WvCwObject>, list: WvCwList, bracketed: boolean): boolean[] {
    const out: boolean[] = [];
    let more = false;
    objects.forEach((o, i) => {
        const before = text.slice(Math.max(0, o.a - BACK), o.a), after = text.slice(o.b, o.b + 160);
        const goesOn = more && AND_MORE.test(text.slice(objects[i - 1].b, o.a));
        // "[Smith 2004, §2.3: robotics]": its own section, with its title.
        const titled = o.kind === "section" && /^\s?:\s?\p{L}/u.test(after);
        const said = titled ? "" : goesOn ? "more" : saidBefore(before, o.kind, list);
        more = said === "more";
        if (said) { out.push(true); return; }
        if (THEIR_WORK.test(after)) { out.push(true); return; }
        const bare = o.kind === "equation" && bracketed && !/[)）]$/u.test(text.slice(o.a, o.b));
        const put = o.kind === "equation" && /^\s?in\s/u.test(after) && PUT_INTO.test(before);
        const m = put ? null : IN_WORK.exec(after) || (bare ? BY_WORK.exec(after) : null);
        const t = m ? after.slice(m[0].length) : "";
        const n = ONE_NUMBER.exec(t);
        out.push(n ? list.number(Number(n[1] || n[2])) : namesAhead(t, list));
    });
    return out;
}

/** What a citation or an entry says in the place of its year. */
export type WvWorkState = "press" | "prep" | "undated";
const STATES: Array<[WvWorkState, string]> = [
    // With their capitals ("In press", "In Press"); not "N.D.": initials.
    ["press", "[Ii]n\\s?[Pp]ress|[Ff]orthcoming|[Tt]o\\s[Aa]ppear"],
    ["prep", "[Ii]n\\s[Pp]rep(?:aration)?\\.?|[Ss]ubmitted(?:\\s[Ff]or\\s[Pp]ublication)?"],
    ["undated", "[nN]\\.\\s?d\\."],
];
const ANY = STATES.map(([, s]) => "(" + s + ")").join("|");
/** After a comma or in a bracket, and closed as a year is: "Ruve, in press;", "Ruve (in press)". */
const STATED = new RegExp("(?:\\s?,\\s?|\\s?([(\\[])\\s?)(?:" + ANY + ")(?:-?[a-e](?!\\p{L}))?(?:\\s?[)\\]]|(?=\\s?[,;]))", "gu");
const IN_ENTRY = STATES.map(([k, s]) => [k, new RegExp("(?<![\\p{L}.])(?:" + s + ")(?!\\p{L})", k === "undated" ? "u" : "iu")] as [WvWorkState, RegExp]);

/** The states the text gives in a year's place: `a` where the names before it end, `b` its own end (its bracket's,
 *  when it opened one). */
export function wvWorkStates(text: string): Array<{ a: number; b: number; state: WvWorkState }> {
    return Array.from(text.matchAll(STATED), (m) => {
        const b = m.index! + m[0].length;
        return { a: m.index!, b: !m[1] && /[)\]]$/.test(m[0]) ? b - 1 : b, state: STATES[m[2] ? 0 : m[3] ? 1 : 2][0] };
    });
}

/** "Why drops seem to appear": a verb of the title, a small word before it (not "J. Jars, to appear", "Journal of Jars to appear"). In an
 *  entry with a year only: with none, "Journal of jars to appear" says when. */
const APPEAR_VERB = /(?<![\p{L}.])\p{Ll}+\sto\sappear(?!\p{L})/gu;
const HAS_YEAR = new RegExp("(?<!\\d)" + YEAR, "u");
/** Does an entry's text say this state? */
export function wvEntryState(text: string, state: WvWorkState): boolean {
    const t = state === "press" && HAS_YEAR.test(text) ? text.replace(APPEAR_VERB, "") : text;
    return IN_ENTRY.some(([k, re]) => k === state && re.test(t));
}
