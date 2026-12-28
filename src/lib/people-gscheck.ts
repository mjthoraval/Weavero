// Is a Google Scholar profile this researcher's? (gscheck140, MJT 2026-12-22 15:19: "Make sure that the user should confirm
// if the profile found is not sure. Could you use the publications on the profile to validate if it is the right one?")
//
// The profile's first page (the one robots.txt allows) says a name, a position and the 20 most cited publications. Two
// tests, both needed: the NAME fits one of the record's names, and enough of the TITLES are works known here to be theirs
// (OpenAlex's list, the libraries' items by their name). The titles alone are not enough: a close co-author's profile lists
// many of the same. Sure: kept without a question, the reason with it. Not sure: a question (modules/people-scholar.ts).
// The same page's head gives a position, an institution, a homepage and research topics (gsfacts140, MJT 2026-12-22 15:26),
// taken only once the profile is theirs: suggested, as OpenAlex's values.
// Pure: nothing is read here.
import { WvPpLine, WvPpRecord, wvPpFold, wvPpNameForms, wvPpNameMatch, wvPpMerge, wvPpNormalize, wvPpSame, wvPpSplitName, wvPpMatchLines } from "./people-record";
import { wvPpOrgAcronymOf } from "./people-org";
import { WvPpScholar, wvPpScholarLinks } from "./people-sources";

/** What the page's head says besides the name: its one line, cut at the institution's link when it has one (`before`, `org`,
 *  `after`), the homepage and the topics. The "Verified email at ..." is not read. */
export interface WvPpScholarAbout { line: string; before: string; org: string; after: string; web: string; topics: string[] }
export interface WvPpScholarPage { name: string; position: string; titles: string[]; about?: WvPpScholarAbout }

/** What the check found, kept in the researcher's cache until the user answers: `known` works to compare with, `shared` of
 *  the `listed` ones among them, its `titles` (kept to compare again without reading the page twice); `none`: the page was not shown ("refused") or not read;
 *  `fig`, `about`: the page's figures and what its head says, for when the profile is theirs. */
export interface WvPpScholarCheck {
    user: string; date: string; name: string; position: string; fits: boolean; shared: number; listed: number; known: number; titles: string[];
    none?: "refused" | "error"; fig?: WvPpScholar; about?: WvPpScholarAbout;
}
export type WvPpScholarVerdict = "sure" | "name" | "few" | "nothing" | "refused" | "error";
/** A profile to ask the user about; `check`: null when its page was not read yet. */
export interface WvPpScholarAsk { user: string; url: string; sources: string[]; check: WvPpScholarCheck | null }

const NAMED: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: "\"", apos: "'", nbsp: " " };
/** A piece of the page as text: its tags out, its entities read. */
function plain(html: string): string {
    return html.replace(/<\/?[a-z][^>]*>/gi, "").replace(/&(?:#(\d{1,7})|#x([0-9a-f]{1,6})|([a-z]+));/gi, (m, d, x, n) => {
        if (n) return NAMED[String(n).toLowerCase()] || m;
        const c = d ? Number(d) : parseInt(x, 16);
        return c > 0 && c <= 0x10ffff ? String.fromCodePoint(c) : m;
    }).replace(/\s+/g, " ").trim();
}

/** The profile's first page read; null when it is none (a robot check, a sign-in page). */
export function wvPpScholarPage(html: string): WvPpScholarPage | null {
    const t = String(html || "");
    const nm = /<div[^>]*\bid="gsc_prf_in"[^>]*>([\s\S]*?)<\/div>/.exec(t);
    const name = nm ? plain(nm[1]) : "";
    if (!name) return null;
    // The first line under the name without an id of its own (those are the e-mail's domain and the topics).
    const il = /<div\s+class="gsc_prf_il"\s*>([\s\S]*?)<\/div>/.exec(t);
    const said = il ? plain(il[1]) : "", position = said === "Unknown affiliation" ? "" : said;
    const titles: string[] = [];
    const re = /<a[^>]*\bclass="[^"]*\bgsc_a_at\b[^"]*"[^>]*>([\s\S]*?)<\/a>/g;
    for (let m = re.exec(t); m && titles.length < 100; m = re.exec(t)) { const s = plain(m[1]); if (s) titles.push(s); }
    return { name, position, titles, about: aboutOf(t, position ? il![1] : "", position) };
}

/** The homepage's address, http(s) alone; "" for any other. */
function webOf(href: string): string {
    const s = plain(href);
    if (s.length > 500 || !/^https?:\/\/[^\s/?#]+\.[^\s]+$/i.test(s)) return "";
    // A link back to Google Scholar itself is not their homepage.
    return /^https?:\/\/scholar\.google\./i.test(s) ? "" : s;
}

function aboutOf(page: string, il: string, line: string): WvPpScholarAbout {
    const a = /<a[^>]*\bclass="[^"]*\bgsc_prf_ila\b[^"]*"[^>]*>([\s\S]*?)<\/a>/.exec(il);
    const cut = (s: string) => plain(s).replace(/^[\s,;]+|[\s,;]+$/g, "");
    const mail = /<div[^>]*\bid="gsc_prf_ivh"[^>]*>([\s\S]*?)<\/div>/.exec(page);
    const href = mail ? /<a[^>]*\bhref="([^"]*)"/.exec(mail[1]) : null;
    const topics: string[] = [];
    const re = /<a[^>]*\bclass="[^"]*\bgsc_prf_inta\b[^"]*"[^>]*>([\s\S]*?)<\/a>/g;
    for (let m = re.exec(page); m && topics.length < 10; m = re.exec(page)) {
        const s = plain(m[1]);
        if (s && s.length <= 120 && !topics.some((x) => wvPpFold(x) === wvPpFold(s))) topics.push(s);
    }
    return { line, before: a ? cut(il.slice(0, a.index)) : "", org: a ? cut(a[1]) : "", after: a ? cut(il.slice(a.index + a[0].length)) : "", web: href ? webOf(href[1]) : "", topics };
}

const CJK = /[\p{sc=Han}\p{sc=Hiragana}\p{sc=Katakana}\p{sc=Hangul}]/u;
const TITLE_WORDS = new Set(["dr", "prof", "professor", "mr", "mrs", "ms", "sir", "phd", "dphil", "md", "msc", "ing"]);
/** "RT" beside another name: initials written together. */
const spaced = (s: string): string => s.replace(/(?<![\p{L}\p{N}])\p{Lu}{2,3}(?![\p{L}\p{N}])/gu, (w) => w.split("").join(" "));

/** The name on the profile is one of the record's names (its other forms too, never a rejected one): last names equal, first
 *  names equal or agreeing as far as initials go, in either order, accents, dashes and academic titles aside. */
export function wvPpScholarNameFits(name: string, rec: Pick<WvPpRecord, "last" | "first" | "variants" | "lines">): boolean {
    const forms = [{ last: rec.last, first: rec.first }, ...wvPpNameForms(rec).map(wvPpSplitName)];
    // "Rae Fewcombe (甲乙丙)", "Rae Fewcombe, PhD": the parts one by one too.
    const parts = [name, name.replace(/\([^()]*\)/g, " "), ...(name.match(/\([^()]*\)/g) || [])];
    for (const p of parts.slice()) if (p.includes(",")) parts.push(p.slice(0, p.indexOf(",")));
    const compact = (s: string) => wvPpFold(s).replace(/ /g, "");
    for (const part of parts) for (const written of [part, spaced(part)]) {
        const all = wvPpFold(written).split(" ").filter(Boolean);
        for (const f of forms) {
            // "Md" is a first name too: a title that is a word of their own name stays.
            const own = wvPpFold(f.first + " " + f.last).split(" "), title = (w: string) => TITLE_WORDS.has(w) && !own.includes(w), words = all.slice();
            while (words.length && title(words[0])) words.shift();
            while (words.length && title(words[words.length - 1])) words.pop();
            if (!words.length) continue;
            const whole = words.join("");
            if (CJK.test(whole) && whole.length > 1 && (whole === compact(f.last + f.first) || whole === compact(f.first + f.last))) return true;
            const last = wvPpFold(f.last).split(" ").filter(Boolean), n = last.length;
            if (!n || !wvPpFold(f.first) || words.length <= n) continue;
            const rests: string[][] = [];
            if (words.slice(-n).join(" ") === last.join(" ")) rests.push(words.slice(0, -n));
            if (words.slice(0, n).join(" ") === last.join(" ")) rests.push(words.slice(n));
            for (const r of rests) if (r.join("") === compact(f.first) || [f.first, spaced(f.first)].some((x) => wvPpNameMatch("x", r.join(" "), "x", x))) return true;
        }
    }
    return false;
}

/** A title as two sources are compared: letters and digits alone, no accents, no markup. "" for one that is no evidence:
 *  "Preface", "Introduction" stand in many lists (12 letters at least; 4 characters in Chinese, Japanese and Korean). */
function titleKey(s: string): string {
    const k = wvPpFold(plain(String(s || ""))).replace(/ /g, "");
    return k.length >= (CJK.test(k) ? 4 : 13) ? k : "";
}

/** How many of `listed` publications must be known for the check to be sure: 5, or half of a list under 10; never under 3. */
export const wvPpScholarNeed = (listed: number): number => Math.max(3, Math.min(5, Math.ceil(listed / 2)));

/** The check of profile `user` for `rec`, against the titles of the works known to be theirs. `page` null: not shown. */
export function wvPpScholarCheck(page: WvPpScholarPage | null, rec: WvPpRecord, works: readonly string[], user: string, date: string, none: "refused" | "error" = "refused"): WvPpScholarCheck {
    if (!page) return { user, date, name: "", position: "", fits: false, shared: 0, listed: 0, known: 0, titles: [], none };
    const known = new Set(works.map(titleKey).filter(Boolean)), listed = new Set(page.titles.map(titleKey).filter(Boolean));
    return { user, date, name: page.name, position: page.position, fits: wvPpScholarNameFits(page.name, rec),
        shared: [...listed].filter((k) => known.has(k)).length, listed: listed.size, known: known.size, titles: page.titles.slice(0, 20), ...(page.about ? { about: page.about } : {}) };
}

export function wvPpScholarVerdict(c: WvPpScholarCheck): WvPpScholarVerdict {
    if (c.none) return c.none;
    if (!c.fits) return "name";
    if (!c.known || !c.listed) return "nothing";
    return c.shared >= wvPpScholarNeed(c.listed) ? "sure" : "few";
}

/** "Probably not theirs": another name, or none of its publications known here while enough are known to tell. A few in
 *  common under their name is no such sign: OpenAlex may lack the others. */
export function wvPpScholarAgainst(c: WvPpScholarCheck): boolean {
    const v = wvPpScholarVerdict(c);
    return v === "name" || (v === "few" && !c.shared && c.known >= wvPpScholarNeed(c.listed));
}

/** The profiles to ask the user about, with what their check found (`checks`, by user id): the ones no one confirmed; the
 *  one ORCID confirms only when its page speaks against it -- another name, or few of its publications known here while
 *  enough are known to tell. None once the user has said which. */
export function wvPpScholarAsks(rec: WvPpRecord, checks: Record<string, WvPpScholarCheck> | null | undefined): WvPpScholarAsk[] {
    const of = (u: string): WvPpScholarCheck | null => (checks && checks[u]) || null;
    const links = wvPpScholarLinks(rec);
    if (links.length) return links.map((l) => ({ ...l, check: of(l.user) }));
    const mine = rec.lines.filter((l) => l.fact === "scholar" && l.status !== "rejected");
    if (mine.some((l) => l.status === "chosen")) return [];
    const out: WvPpScholarAsk[] = [];
    for (const l of mine) {
        const c = l.status === "confirmed" ? of(l.value) : null;
        if (!c || out.some((q) => q.user === l.value)) continue;
        const v = wvPpScholarVerdict(c);
        if (v === "name" || (v === "few" && c.known >= wvPpScholarNeed(c.listed)))
            out.push({ user: l.value, url: "https://scholar.google.com/citations?user=" + l.value, sources: [...new Set(mine.filter((x) => x.value === l.value).map((x) => x.source as string))], check: c });
    }
    return out;
}

/** A sure check written on the profile's lines: confirmed, with why (`check`). False when it is not sure, or no such line. */
export function wvPpScholarSettle(rec: WvPpRecord, c: WvPpScholarCheck): boolean {
    const hit = rec.lines.filter((l) => l.fact === "scholar" && l.status !== "rejected" && wvPpSame("scholar", l.value, c.user));
    if (!hit.length || wvPpScholarVerdict(c) !== "sure") return false;
    for (const l of hit) {
        if (l.status === "suggested") l.status = "confirmed";
        l.check = { n: c.shared, of: c.listed };
        delete l.isNew;
    }
    wvPpNormalize(rec);
    return true;
}

/** The user's No to profile `user`: no source brings it back, and the one they had is not touched. */
export function wvPpScholarNot(rec: WvPpRecord, user: string, date: string): void {
    const hit = rec.lines.filter((l) => l.fact === "scholar" && wvPpSame("scholar", l.value, user));
    for (const l of hit) { l.status = "rejected"; delete l.isNew; delete l.check; }
    if (!hit.length) rec.lines.push({ fact: "scholar", value: user, source: "me", status: "rejected", date });
    // Someone else's position, homepage and topics go with it.
    forget(rec, (l) => l.url === "https://scholar.google.com/citations?user=" + user);
    wvPpNormalize(rec);
}

/** The institution of `rec` that `name` names, as it is written there: the same name (lib/people-record.ts wvPpSame, the
 *  one rule for an institution written two ways), or the short name of one of them ("KAUST"), or its long one. "" when none:
 *  only a short name of a KNOWN institution is taken for it. */
function knownOrg(rec: WvPpRecord, name: string): string {
    const short = (s: string) => /^[\p{L}\p{N}&.-]{2,12}$/u.test(s) && (s.match(/\p{Lu}/gu) || []).length >= 2;
    const orgs = wvPpMatchLines(rec).filter((l) => l.fact === "institution" && l.source !== "scholar" && l.status !== "rejected").map((l) => l.value);
    return orgs.find((o) => wvPpSame("institution", o, name))
        || orgs.find((o) => (short(name) && wvPpOrgAcronymOf(name, o)) || (short(o) && wvPpOrgAcronymOf(o, name))) || "";
}

/** What the head of profile `user`'s page gives, as lines of the record (gsfacts140, MJT 2026-12-22 15:26). Its one line is
 *  "Professor of X, INSTITUTION" by habit alone: it is cut only where the institution is certain -- the page's own link on
 *  it, or an institution the record already holds --, else the whole line is the position. */
export function wvPpScholarLines(rec: WvPpRecord, about: WvPpScholarAbout | null | undefined, user: string, date: string): WvPpLine[] {
    if (!about) return [];
    let position = about.line, org = "";
    if (about.org) { org = about.org; if (!about.after) position = about.before; }
    else {
        // From the whole line to its last part: "KAUST", "Professor of X, KAUST", "Reader, Department of Y, KAUST".
        const at = [0, ...[...about.line.matchAll(/[,;]\s*/g)].map((m) => m.index + m[0].length)];
        const i = at.find((x) => !!about.line.slice(x) && !!knownOrg(rec, about.line.slice(x)));
        if (i !== undefined) { org = about.line.slice(i); position = about.line.slice(0, i).replace(/[\s,;]+$/, ""); }
    }
    const line = (fact: string, value: string): WvPpLine => ({ fact, value, source: "scholar", url: "https://scholar.google.com/citations?user=" + user, status: "suggested", date });
    return [...(position ? [line("position", position)] : []), ...(org ? [line("institution", knownOrg(rec, org) || org)] : []),
        ...(about.web ? [line("web", about.web)] : []), ...about.topics.map((t) => line("topics", t))];
}

/** Those lines put into the record, as any source's (wvPpMerge); returns how many are new. What another profile gave goes:
 *  this one is theirs. */
export function wvPpScholarTell(rec: WvPpRecord, about: WvPpScholarAbout | null | undefined, user: string, date: string): number {
    const url = "https://scholar.google.com/citations?user=" + user;
    forget(rec, (l) => l.url !== url);
    return about ? wvPpMerge(rec, wvPpScholarLines(rec, about, user, date), date) : 0;
}

/** What the profiles' pages gave to the other facts, as it is: to go back to (wvPpScholarBack). */
export const wvPpScholarGave = (rec: WvPpRecord): WvPpLine[] => rec.lines.filter((l) => l.source === "scholar" && l.fact !== "scholar").map((l) => ({ ...l }));

/** The choice of a profile undone (pplrev141, 2026-12-23): what its page gave goes, what was there before it, `was`, is
 *  back; never against what the user kept or removed since. */
export function wvPpScholarBack(rec: WvPpRecord, was: readonly WvPpLine[]): void {
    forget(rec, (l) => l.fact !== "scholar");
    for (const w of was) if (!rec.lines.some((l) => l.source === "scholar" && l.fact === w.fact && l.value === w.value)) rec.lines.push({ ...w });
    wvPpNormalize(rec);
}

/** The values a profile's page gave, taken out of the record when `gone` says so; never one the user kept or removed. */
function forget(rec: WvPpRecord, gone: (l: WvPpLine) => boolean): void {
    rec.lines = rec.lines.filter((l) => !(l.source === "scholar" && l.status !== "chosen" && l.status !== "rejected" && gone(l)));
}
