// The reference list of a paper with no PDF to read, from Crossref (refsonline141; MJT 2026-12-23, on an item with only a web
// snapshot: "Why no references section for this paper?"). Asked on a click alone, never by itself: Settings and the guide say
// that nothing goes online for the references unless the user clicks. Pure: modules/refs-online.ts asks, keeps and draws.
//
// Two requests a paper, at most:
//   1. works/<DOI>, whose `reference` is the list as the publisher gave it. What an entry holds differs from one publisher to
//      the next (read on 2026-12-23, three papers): Elsevier's all but the title of the work's own record; Nature's as printed
//      (`unstructured`); the APS's the DOI alone, for 83 of 100;
//   2. works?filter=doi:A,doi:B,... for the titles, and all the authors (the list names the first alone), of the entries with a
//      DOI that are not given as printed, and to check the DOIs Crossref found: several values of one filter are any of them
//      (200 asked, 200 given; the same day).
// Many papers, by a press in the Connections window (2026-12-27): the same two questions, of up to 100 DOIs each, never one a paper.
// A DOI the publisher did not give is Crossref's own finding ("doi-asserted-by": "crossref"), and can be another work's: the
// second answer is compared with the entry (wvRoSame), and one that contradicts it changes nothing of it (refsonline141b). A
// printed entry's too (all 37 DOIs of the Nature list), and one that was not checked is written nowhere (refsonline141d).
// An entry becomes a line as a reference list prints it, its DOI at its end: the matcher, the links, Add, Open in Browser and
// the copies then read it as they read a PDF's (lib/ref-match.ts, lib/ref-web.ts).

import { wvRefApproxDistance, wvRefCleanDOI, wvRefCompact } from "./ref-match";
import { wvRefWebPlaceAgrees, wvRefWebTitleStands } from "./ref-web";
import { wvCkFresh } from "./cited-keep";
import { WV_ANY_TAG } from "./tag-re";

const API = "https://api.crossref.org/works";
/** DOIs in the second request, at most: an address of 5.6 kB. The entries beyond keep what the first one gave. */
export const WV_RO_NAMES_MAX = 200;
/** Entries kept of a list, at most. */
const REFS_MAX = 5000;
const TEXT_MAX = 1000;
/** Authors of an entry written out, at most: a collaboration's paper has thousands. */
export const WV_RO_AUTHORS_MAX = 20;
/** 4: a DOI Crossref found needs more than its author's name (refsonline141e; 3: refsonline141d; 2: refsonline141b). */
const V = 4;

/** One entry of Crossref's list; "" for what it does not give. `raw`: the reference as printed; `label`: its
 *  number there ("[12]", "12."). An entry's `key` often ends with a number too, which nothing says is the paper's: not used.
 *  `guess`: its DOI is Crossref's finding, not the publisher's, and no record of that DOI has been compared with the entry.
 *  `names`: the authors of `author` one by one, "J. Adams", when it was written here from the paper's own record; without it `author` is the
 *  publisher's text, in any form ("Adams, John"), which nothing splits (apinames359). A last "et al.": there are others. A list kept before has none. */
export interface WvRoRef { doi: string; author: string; year: string; title: string; journal: string; volume: string; page: string; raw: string; label: string; guess: boolean; names?: string[] }

/** What Crossref answered for the paper `doi`. `at`: when it was asked (ms); `date`: that day; `unknown`: it does not have the
 *  paper; `short`: titles are missing that the second request was to bring: it failed, or its answer lacks their works; `unsure`: DOIs
 *  are left out that it was to check, for the same reasons. */
export interface WvRoAnswer { doi: string; at: number; date: string; refs: WvRoRef[]; unknown: boolean; short: boolean; unsure: boolean }

type Rec = Record<string, unknown>;
const rec = (x: unknown): Rec | null => (x && typeof x === "object" ? x as Rec : null);

/** Where Crossref's titles lack a space: around a formula, and around italics that touch the word before and the word after. */
const apart = (s: string): string => s.replace(/(\p{L}{2})(?=<(?:mml:)?math\b)/gu, "$1 ").replace(/(<\/(?:mml:)?math>)(?=\p{L}{3})/gu, "$1 ")
    .replace(/(\p{L}{2})(<(i|em)>[^<>]{2,}<\/\3>)(?=\p{L}{3})/gu, "$1 $2 ");

/** `x` as plain text: no tag (a title holds "<i>" and MathML), its entities read, its spaces collapsed, an accent in its letter. */
function plain(x: unknown): string {
    if (typeof x !== "string" && typeof x !== "number") return "";
    const ent = (s: string) => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#0?39;|&apos;/g, "'").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&");
    const bare = (s: string) => apart(s).replace(WV_ANY_TAG, "");
    // Twice: "&amp;amp;" and "&lt;i&gt;" are met.
    return bare(ent(ent(bare(String(x))))).normalize("NFC").replace(/\s+/g, " ").trim().slice(0, TEXT_MAX);
}

/** A field Crossref gives as a list: its first. */
const first = (x: unknown): string => plain(Array.isArray(x) ? (x as unknown[])[0] : x);

/** The address of the paper's own record. */
export function wvRoUrl(doi: string): string {
    return API + "/" + String(doi).split("/").map(encodeURIComponent).join("/");
}

/** Words of two letters or more in `s`, its links and DOIs left out. */
const words = (s: string): number => (s.replace(/https?:\/\/\S+|\bdoi:\s*\S+|\b10\.\d{4,9}\/\S+/gi, " ").match(/\p{L}{2,}/gu) || []).length;

/** Does the text print the DOI, and not a longer one? */
const prints = (text: string, doi: string): boolean => {
    const t = text.toLowerCase();
    for (let i = t.indexOf(doi); i >= 0; i = t.indexOf(doi, i + 1)) if (!/^[-./]*[\p{L}\p{N}]/u.test(t.slice(i + doi.length))) return true;
    return false;
};

/** The entries of the record `json`; null when it is no record. One that says nothing is left out. */
export function wvRoRefs(json: unknown): WvRoRef[] | null {
    const m = rec(rec(json)?.message);
    if (!m) return null;
    const out: WvRoRef[] = [];
    for (const x of Array.isArray(m.reference) ? (m.reference as unknown[]).slice(0, REFS_MAX) : []) {
        const r = rec(x);
        if (!r) continue;
        const printed = plain(r.unstructured), num = /^(\[\d{1,4}\]|\(\d{1,3}\)|\d{1,3}\.)\s+/.exec(printed);
        const raw = num ? printed.slice(num[0].length) : printed;
        const ref: WvRoRef = {
            doi: wvRefCleanDOI(plain(r.DOI)) || "",
            author: plain(r.author).replace(/[\s,;]+$/, ""),
            // "2015a" too.
            year: (/\b(?:1[5-9]|20)\d\d(?!\d)/.exec(plain(r.year)) || [""])[0],
            title: plain(r["article-title"]),
            journal: plain(r["journal-title"]) || plain(r["volume-title"]) || plain(r["series-title"]),
            volume: plain(r.volume), page: plain(r["first-page"]),
            // A link alone is no printed reference.
            raw: words(raw) >= 2 ? raw : "",
            label: num ? num[1] : "",
            guess: r["doi-asserted-by"] === "crossref",
        };
        if (ref.guess && ref.doi && prints(ref.raw, ref.doi)) ref.guess = false;
        if (ref.doi || ref.raw || ref.author || ref.title || ref.journal) out.push(ref);
    }
    return out;
}

/** Is the entry one to ask about, by its DOI? One given as printed has what the paper prints: only to check a DOI Crossref found. */
const asks = (r: WvRoRef): boolean => !!r.doi && (!r.raw || r.guess);
const lacks = (r: WvRoRef): boolean => !!r.doi && !r.raw && !r.title;
/** Does it say anything of the work but its DOI? */
const says = (r: WvRoRef): boolean => !!(r.raw || r.author || r.title || r.journal);

/** Are titles missing that the second request brings? */
export const wvRoShort = (refs: WvRoRef[]): boolean => refs.some(lacks);

/** The DOIs the second request asks, each once: of those without a title first, then those to check; none: no second request.
 *  Crossref's filter splits at a comma. */
export function wvRoWants(refs: WvRoRef[]): string[] {
    const rest = refs.filter((r) => asks(r) && !lacks(r));
    const by = [...refs.filter(lacks), ...rest.filter((r) => r.guess), ...rest.filter((r) => !r.guess)];
    return Array.from(new Set(by.filter((r) => r.doi.indexOf(",") < 0).map((r) => r.doi))).slice(0, WV_RO_NAMES_MAX);
}

/** An author of Crossref's record, as a reference list prints them, "Adams, J. K.", and with the initials first; a name in Chinese characters
 *  whole, a group by its name. */
function person(x: unknown): { text: string; name: string } {
    const one = (s: string) => ({ text: s, name: s });
    const a = rec(x), family = plain(a?.family), given = plain(a?.given);
    if (!family) return one(plain(a?.name) || given);
    if (!given) return one(family);
    if (/^\p{Script=Han}/u.test(family)) return one(family + given);
    // "J.K.", and "JK" beside a name in small letters: two initials.
    const apart = (/^\p{Lu}{2}$/u.test(given) && /\p{Ll}/u.test(family) ? given[0] + " " + given[1] : given).replace(/\.(?=\p{L})/gu, ". ");
    const initials = apart.split(" ").map((w) => w.split("-").filter((p) => p).map((p) => Array.from(p)[0].toUpperCase() + ".").join("-")).filter((w) => w).join(" ");
    return { text: family + ", " + initials, name: (initials + " " + family).trim() };
}

/** The authors as a reference list prints them, "Adams, J., Brown, K. & Clark, L.", and the names one by one, with "et al." last when there
 *  are more than are written or one that the record does not name. */
function people(xs: unknown): { text: string; names: string[] } {
    const given = Array.isArray(xs) ? xs as unknown[] : [], who = given.map(person).filter((a) => a.text), all = who.map((a) => a.text);
    const names = who.slice(0, WV_RO_AUTHORS_MAX).map((a) => a.name);
    if (names.length < given.length) names.push("et al.");
    if (all.length > WV_RO_AUTHORS_MAX) return { text: all.slice(0, WV_RO_AUTHORS_MAX).join(", ") + " et al.", names };
    const text = all.length > 1 ? all.slice(0, -1).join(", ") + " & " + all[all.length - 1] : all.join("");
    return { text, names };
}

/** The second request's address. The volume, page and journal are what an entry is compared with (wvRoSame). */
export function wvRoNamesUrl(dois: string[]): string {
    return API + "?filter=" + dois.map((d) => "doi:" + d.split("/").map(encodeURIComponent).join("/")).join(",")
        // The most it gives: twenty without this.
        + "&select=DOI,title,author,issued,container-title,short-container-title,volume,page,article-number&rows=1000";
}

/** The words of a name or a title, for comparing: as the matcher compacts them, "ü" and "ue" alike. */
const nameWords = (s: string): string[] => s.split(/[^\p{L}\p{M}'’]+/u).map((w) => wvRefCompact(w).replace(/([aou])e/g, "$1").replace(/aa/g, "a")).filter((w) => w);
const GROUP = /\b(?:collaborations?|consorti(?:um|a)|groups?|teams?|committee|network|society|association|organi[sz]ation|institute|council|project|investigators)\b/i;
const latin = (w: string): boolean => /^\p{Script=Latin}+$/u.test(w);

/** Particles, one or more, glued to a name ("VanderMeld"). */
const GLUED = /^(?:van|von|der|den|del|della|de|di|du|da|la|le|mac|mc|al|el|o|d|l)+$/;
/** Is `p` a part of the name of these `words`? One of three or four letters is a word of it, or words side by side, or one with
 *  particles before it or an initial after it: "Lin" is no part of "Collins". */
function isPart(p: string, words: string[]): boolean {
    if (p.length < 3) return false;
    if (p.length > 4) return words.join("").includes(p);
    return words.some((m, i) => (m.endsWith(p) && (m === p || GLUED.test(m.slice(0, -p.length)))) || (m.startsWith(p) && m.length === p.length + 1)
        || words.slice(i).some((_x, k) => words.slice(i, i + k + 1).join("") === p));
}

/** Is one of the record's authors `xs` the entry's `author`? "?" when they cannot be compared: one is missing or a group, or
 *  the two are not in the same letters. */
function sameAuthor(author: string, xs: unknown): "same" | "other" | "?" {
    const mine = nameWords(author), whole = mine.join("");
    const all = (Array.isArray(xs) ? xs as unknown[] : []).map(rec).filter((a): a is Rec => !!a);
    if (!whole || !all.length) return "?";
    let read = false;
    for (const a of all) {
        const group = plain(a.name);
        const names = [plain(a.family) || group, plain(a.given)].map(nameWords);
        for (const ws of names) {
            const w = ws.join("");
            if (!w) continue;
            // Two letters are a name of their own ("Li"), never a part of one.
            if (mine.includes(w) || w === whole || isPart(w, mine)) return "same";
            if (mine.some((m) => isPart(m, ws) || (m.length >= 6 && w.length >= 6 && wvRefApproxDistance(m, w, 1) <= 1))) return "same";
            if (!/[^\p{Script=Latin}]/u.test(w) && !group) read = true;
        }
        // A Chinese name: whole in the entry, in two parts in the record.
        if (names[0].concat(names[1]).join("") === whole || names[1].concat(names[0]).join("") === whole) return "same";
    }
    return read && mine.every(latin) && !GROUP.test(author) && !/^[A-Z]{2,6}$/.test(author) ? "other" : "?";
}

/** The number in a volume or a page: "A 432" and "432", "L105" and "105", "012345" and "12345" are alike. */
const numOf = (s: string): string => (/\d+/.exec(s) || [""])[0].replace(/^0+(?=\d)/, "");
/** Is the number one of those the record gives? */
const sameNum = (a: string, bs: string[]): "same" | "other" | "?" => {
    const x = numOf(a), ys = bs.map(numOf).filter((y) => y);
    return !x || !ys.length ? "?" : ys.includes(x) ? "same" : "other";
};
/** Do two titles share more than half the words of the shorter? "?" with fewer than three words to go by. */
function sameTitle(a: string, b: string): "same" | "other" | "?" {
    const ws = (s: string) => new Set(nameWords(s).filter((w) => w.length >= 4));
    const x = ws(a), y = ws(b), n = Math.min(x.size, y.size);
    return n < 3 ? "?" : Array.from(x).filter((w) => y.has(w)).length > n / 2 ? "same" : "other";
}

/** Journals that are read in two languages, each with its own volumes and pages: "Zh. Eksp. Teor. Fiz." and "Sov. Phys. JETP". */
const TWO_TONGUES = /\b(?:zh|zhurnal|eksp|teor|fiz|fiziki|pis.?ma|dokl|doklady|akad|akademii|nauk|usp|uspekhi|izv|izvestiya|prikl|mekh|matem|tekh|sssr|sov|soviet|jetp|angew|angewandte)\b/i;

/** Is journal `a`, abbreviated or not, one of the record's names `bs`? Its words are looked for in their order, each by its first
 *  letter and its others in theirs ("Natl." in "National"); "?" for initials ("PNAS"). */
function sameJournal(a: string, bs: string[]): "same" | "other" | "?" {
    const ws = (s: string) => nameWords(s).filter((w) => w.length > 1 && !/^(?:of|the|and|in|for|on|et|de|des|und|der)$/.test(w));
    const short = (x: string, y: string) => { let i = 0; for (const c of y) if (c === x[i]) i++; else if (!i) return false; return i === x.length; };
    const x = ws(a), all = bs.map(ws).filter((y) => y.length);
    if (!x.length || !all.length) return "?";
    let best = 0;
    for (const y of all) {
        // The longest run of words met in both orders.
        let row: number[] = [0, ...y.map(() => 0)];
        for (const w of x) row = y.reduce((r, v, k) => { r.push(short(w, v) || short(v, w) ? row[k] + 1 : Math.max(row[k + 1], r[k])); return r; }, [0]);
        best = Math.max(best, row[y.length] / x.length);
    }
    if (best >= 2 / 3) return "same";
    // Initials, or other letters: not to be compared.
    return [a, ...bs].some((n) => n && (!/\p{Ll}/u.test(n) || !nameWords(n).every(latin))) ? "?" : "other";
}

/** Is the record `w`, found by the entry's DOI, of the work the entry `r` names? "other": it has no such author, or another
 *  volume and with it another page or journal (Crossref goes by a name, a year and a page: the first real list had one); never
 *  when the titles agree, nor for an author's name when the volume and the page do, nor between a journal and its translation. "?": the entry gives nothing to compare. */
export function wvRoSame(r: WvRoRef, w: unknown): "same" | "other" | "?" {
    const x = rec(w) || {};
    const t = sameTitle(r.title, first(x.title));
    const a = sameAuthor(r.author, x.author);
    const v = sameNum(r.volume, [plain(x.volume)]), p = sameNum(r.page, [plain(x["article-number"]), plain(x.page)]);
    if (t === "same") return "same";
    const journals = [x["container-title"], x["short-container-title"]].map(first);
    if ([r.journal, ...journals].some((n) => TWO_TONGUES.test(n))) return v === "same" && (a === "same" || p === "same") ? "same" : "?";
    if (v === "other" && (p === "other" || sameJournal(r.journal, journals) === "other")) return "other";
    if (p === "same" && v === "same") return "same";
    return a;
}

/** The numbers of a title that tell a part from another ("Part 2", "II"). */
const partOf = (s: string): string => (s.match(/\b(?:\d+|[IVX]+)\b/g) || []).join(" ");
/** A note about a paper, which bears the paper's title, its authors and often its volume. */
const NOTE = /^\P{L}*(?:errat(?:um|a)|corrigend(?:um|a)|corrections?|addend(?:um|a)|retract(?:ion|ed)|repl(?:y|ies)|responses?|comments?|publisher.?s.? note)\b/iu;

/** Is the record `w` of the DOI that Crossref found surely of the work the entry `r` names (one not printed)? Crossref can find the
 *  same author's other paper (refsonline141e): with no author against it, the record needs the entry's volume and page, or its title.
 *  Two titles alike, not the same, need a volume that does not differ: an author's next paper often has most words of the last. */
function found(r: WvRoRef, w: Rec): boolean {
    const title = first(w.title), a = sameAuthor(r.author, w.author);
    const v = sameNum(r.volume, [plain(w.volume)]), p = sameNum(r.page, [plain(w["article-number"]), plain(w.page)]), at = v === "same" && p === "same";
    if (at && a !== "other") return true;
    const ws = (s: string) => new Set(nameWords(s).filter((x) => x.length >= 4));
    const x = ws(r.title), y = ws(title), n = Math.min(x.size, y.size), both = Array.from(x).filter((k) => y.has(k)).length;
    const same = !!r.title && wvRefCompact(r.title) === wvRefCompact(title), alike = same || (n >= 3 && both >= 0.7 * n && NOTE.test(r.title) === NOTE.test(title) && (p === "same" || partOf(r.title) === partOf(title)));
    if (!alike) return false;
    if (at) return true;
    if (a === "other") return false;
    return (n >= 3 && (same || both === Math.max(x.size, y.size))) || (v !== "other" && (p !== "other" || v === "same"));
}

/** Is the record `w` of the work that the printed entry `r` names? Crossref reads little out of a printed text, sometimes nothing,
 *  so the text itself must hold one of the authors, and with them the title, or the volume and the page. */
function printed(r: WvRoRef, w: Rec): boolean {
    const title = first(w.title), text = new Set(nameWords(r.raw));
    const authors = (Array.isArray(w.author) ? w.author as unknown[] : []).map((x) => plain(rec(x)?.family) || plain(rec(x)?.name)).filter((a) => a);
    const by = authors.some((a) => { const ws = nameWords(a), long = ws.filter((x) => x.length >= 3); return (long.length ? long : ws).some((x) => text.has(x)); }) || sameAuthor(r.author, w.author) === "same";
    // A journal's own record has the journal's name for a title.
    const whole = wvRefWebTitleStands(r.raw, title) && wvRefCompact(title) !== wvRefCompact(first(w["container-title"]));
    if (whole && (by || !authors.length)) return true;
    if (!by || wvRoSame(r, w) === "other") return false;
    // A book, which has no volume and no page: its title before "(Publisher, 2009)", or before a second line the record does not have.
    const flat = (x: string) => x.normalize("NFKD").replace(/\p{M}+/gu, "").toLowerCase(), chars = flat(title).match(/[\p{L}\p{N}]/gu) || [];
    if (!w.volume && !w.page && chars.length >= 8 && new RegExp("(?:^|[^\\p{L}\\p{N}\\s]\\s*)" + chars.join("[^\\p{L}\\p{N}]*") + "\\s*[.,:;?!(\\[–—]", "u").test(flat(r.raw))) return true;
    return wvRefWebPlaceAgrees(r.raw, w);
}

/** `refs` with what the second answer `json` gives of them: all the authors, and what an entry lacks; its other words stay. An entry whose DOI is
 *  another work's keeps the publisher's words alone, and loses that DOI when Crossref found it; a printed one keeps its words
 *  whatever comes. Null when it is no list. */
export function wvRoNamed(refs: WvRoRef[], json: unknown): WvRoRef[] | null {
    const by = wvRoRecords(json);
    if (!by) return null;
    return refs.map((r) => {
        const w = asks(r) ? by.get(r.doi) as Rec | undefined : undefined;
        if (!w) return r;
        if (r.raw) return { ...r, doi: printed(r, w) ? r.doi : "", guess: false };
        if (r.guess && says(r)) { if (!found(r, w)) return { ...r, doi: "", guess: false }; }
        else if (wvRoSame(r, w) === "other") return r;
        const year = (/^\d{4}/.exec(plain((rec(w.issued)?.["date-parts"] as unknown[][] | undefined)?.[0]?.[0])) || [""])[0];
        const who = people(w.author), names = who.text ? who.names : r.names;
        return {
            doi: r.doi, title: r.title || first(w.title), raw: "", label: r.label, guess: false,
            author: who.text || r.author, ...(names ? { names } : {}),
            year: r.year || year,
            journal: r.journal || first(w["short-container-title"]) || first(w["container-title"]),
            volume: r.volume || plain(w.volume),
            page: r.page || (plain(w["article-number"]) || plain(w.page).split(/[-–]/)[0]).trim(),
        };
    });
}

/** Is a row of `refs` (wvRoNamed's) left without a title because the answer `json` lacks its work, one of the `dois` asked? Met on
 *  2026-12-23: 42 works announced, 41 sent. Not for a work that is there and has no title. */
export function wvRoLeft(refs: WvRoRef[], dois: string[], json: unknown): boolean {
    const items = rec(rec(json)?.message)?.items, there = new Set((Array.isArray(items) ? items as unknown[] : []).map((x) => wvRefCleanDOI(plain(rec(x)?.DOI))));
    return refs.some((r) => lacks(r) && dois.includes(r.doi) && !there.has(r.doi));
}

/** Has a row of `refs` lost its DOI because the check did not come: one of the `dois` asked, and no record of it? */
export const wvRoUnsure = (refs: WvRoRef[], dois: string[]): boolean => refs.some((r) => r.guess && says(r) && dois.includes(r.doi));

/** Many papers by a press (modules/refs-online.ts _wvRefsOnlineMany): DOIs in one request, at most, and the length of its address. */
export const WV_RO_MANY = 100;
const MANY_LONG = 6000;
/** Can `doi` stand in a filter? One that is no DOI has the whole request refused (400, seen 2026-12-27), and a comma splits it. */
export const wvRoAskable = (doi: string): boolean => /^10\.\d{4,9}\/[^\s,]+$/.test(doi);
/** How many of `dois`, from the first, go in one request. */
export function wvRoGroup(dois: string[]): number {
    let n = 0;
    for (let long = 0; n < dois.length && n < WV_RO_MANY; n++) { long += encodeURIComponent(dois[n]).length + 5; if (n && long > MANY_LONG) break; }
    return n;
}
/** The address of the lists of several papers. */
export const wvRoListsUrl = (dois: string[]): string => API + "?filter=" + dois.map((d) => "doi:" + d.split("/").map(encodeURIComponent).join("/")).join(",") + "&select=DOI,reference&rows=" + WV_RO_MANY;
/** The records of the answer `json`, by DOI; null when it is no list. */
export function wvRoRecords(json: unknown): Map<string, object> | null {
    const items = rec(rec(json)?.message)?.items, out = new Map<string, object>();
    if (!Array.isArray(items)) return null;
    for (const x of items as unknown[]) { const w = rec(x), d = w && wvRefCleanDOI(plain(w.DOI)); if (w && d) out.set(d, w); }
    return out;
}
/** The entries of each of the papers `dois` in the answer `json`; null for one that Crossref does not have. One that is announced and was not sent
 *  is left out: nothing is known of it. Null when it is no list. */
export function wvRoLists(json: unknown, dois: string[]): Map<string, WvRoRef[] | null> | null {
    const by = wvRoRecords(json), all = Number(rec(rec(json)?.message)?.["total-results"]), out = new Map<string, WvRoRef[] | null>();
    if (!by) return null;
    for (const d of dois) { const w = by.get(d); if (w) out.set(d, wvRoRefs({ message: w })); else if (all <= by.size) out.set(d, null); }
    return out;
}

/** The entry as a reference list prints it: as the paper does, else "Author (year). Title. Journal 12, 345. doi:10...", its number before it where it has one, or
 *  without a title "Author, Journal 12, 345 (year). doi:10..." -- after "(year). " the matcher reads a title. A DOI that Crossref found and that is
 *  not checked is not written, so neither opened, added nor matched, but for an entry that is nothing else. */
export function wvRoText(r: WvRoRef): string {
    return (r.label ? r.label + " " : "") + line(r);
}

function line(r: WvRoRef): string {
    const doi = r.doi && (!r.guess || !says(r)) ? "doi:" + r.doi : "";
    if (r.raw) return doi && !prints(r.raw, r.doi) ? r.raw + " " + doi : r.raw;
    const where = [[r.journal, r.volume].filter((x) => x).join(" "), r.page].filter((x) => x).join(", ");
    const dot = (s: string) => (s && !/[.?!…]$/.test(s) ? s + "." : s);
    if (!r.title) return [dot([r.author, where].filter((x) => x).join(", ") + (r.year ? (r.author || where ? " " : "") + "(" + r.year + ")" : "")), doi].filter((x) => x).join(" ");
    const head = r.author ? r.author + (r.year ? " (" + r.year + ")." : r.author.endsWith(".") ? "" : ".") : r.year ? "(" + r.year + ")." : "";
    return [head, dot(r.title), dot(where), doi].filter((x) => x).join(" ");
}

/** The document kept on disk. */
export function wvRoDoc(a: WvRoAnswer): object {
    return { v: V, doi: a.doi, at: a.at, date: a.date, unknown: a.unknown, short: a.short, unsure: a.unsure, refs: a.refs };
}

/** The answer in `doc` for `doi` at `now`; null for another paper's, one past its time (30 days, 7 for one with no reference:
 *  lib/cited-keep.ts wvCkFresh, Citing Papers' own rule), or a file that is not one. */
export function wvRoRead(doc: unknown, doi: string, now: number): WvRoAnswer | null {
    const d = rec(doc);
    if (!d || d.v !== V || d.doi !== doi || !Array.isArray(d.refs) || typeof d.at !== "number" || typeof d.date !== "string" || !/^\d{4}-\d\d-\d\d$/.test(d.date)) return null;
    const refs: WvRoRef[] = [];
    for (const x of d.refs as unknown[]) {
        const r = rec(x);
        if (!r) return null;
        const s = (k: string) => (typeof r[k] === "string" ? r[k] as string : "");
        const ns = Array.isArray(r.names) ? r.names as unknown[] : [], names = ns.filter((n): n is string => typeof n === "string" && !!n.trim());
        refs.push({ doi: s("doi"), author: s("author"), year: s("year"), title: s("title"), journal: s("journal"), volume: s("volume"), page: s("page"), raw: s("raw"), label: s("label"), guess: r.guess === true, ...(names.length && names.length === ns.length ? { names } : {}) });
    }
    const a: WvRoAnswer = { doi, at: d.at, date: d.date, unknown: d.unknown === true, short: d.short === true, unsure: d.unsure === true, refs };
    return wvRoFresh(a, now) ? a : null;
}

/** Is the answer still to be used at `now`? */
export const wvRoFresh = (a: WvRoAnswer, now: number): boolean => wvCkFresh({ at: a.at, unknown: a.unknown, count: a.refs.length }, now);
