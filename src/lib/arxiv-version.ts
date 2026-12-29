// The arXiv version of a paper Crossref does not have (arxivadd150; the master, 2026-12-26 17:43). Many conference papers have no DOI
// of their own: their one record is arXiv's, which OpenAlex holds. One title search there, and its answer is taken only when it has
// the reference's whole title, its first author, its year, and an arXiv DOI: a paper not found is better than a wrong one. Pure:
// modules/add-arxiv.ts asks. Guard: test/unit/arxiv-version.unit.ts.
//
// OpenAlex (help.openalex.org/api/searching/, read 2026-12-26): the words of a title search must all be there, stop words apart; a
// search costs ten times a list, 100 a day for a network without a key. So a reference whose title is not read is not asked about.

import { wvAtArxiv } from "./add-target";
import { wvOaPrinted, type WvOaAuthorship } from "./openalex";
import { wvRefCompact, wvRefYears } from "./ref-match";
import { wvRnFirst, wvRnOthers } from "./ref-names";
import { wvRefWebBare, wvRefWebTitle } from "./ref-web";
import { wvTitleAfter, wvTitleDiffers } from "./title-differs";

/** The version found: its arXiv ID, its title, its first author and whether there are others, its year. */
export interface WvAxVersion { id: string; title: string; author: string; more: boolean; year: string }

/** A value of the answer as text, "" for anything that is not one. */
const str = (v: unknown): string => typeof v === "string" ? v : "";

const words = (s: string): number => (s.match(/\p{L}{2,}/gu) || []).length;

// Two papers can agree in much (a second reader's 113 invented pairs, 2026-12-27): the same family name, the title of a first part
// or of the paper an addendum is about, C++ for C. So what stands before the title must be names, what stands after it the place it
// was printed in, and the initials, the second author, the signs and the year must agree too. In doubt, none.

/** What an entry opens with: its number or label. */
const LABEL = /^\s*(?:\[[^\]]{1,12}\]|\(\d{1,4}\)|\d{1,4}[.)]?(?=\s))\s*/u;
/** A document about another one, in the words before a title. */
const ABOUT = /(?<!\p{L})(?:comment\p{L}*|kommentar|repl(?:y|ies)|responses?|réponse|antwort|erwiderung|errat\p{L}*|corrigend\p{L}*|corrections?|berichtigung|addend\p{L}*|retract\p{L}*|withdraw\p{L}*|supplement\p{L}*|discussion|reviews?|remarks?|rebuttal|rejoinder|notes?|publisher|editorial|preface|foreword|introduction|translation|summary|abstract|appendix)(?!\p{L})/iu;
/** A word of the places papers are printed in, as they write it. */
const PLACE = /(?<!\p{L})(?:Proc|Proceedings|Conf|Conference|Workshop|Symposium|Congress|Meeting|Journal|Trans|Transactions|Annals|Advances|Lett|Letters|Rev|Review|Reviews|Bull|Bulletin|[Aa]r[Xx]iv|[Pp]reprint|CoRR|Press|University|Springer|Elsevier|IEEE|ACM|[Tt]echnical [Rr]eport|[Tt]ech\. [Rr]ep)(?!\p{L})/u;
/** The words in small letters a list of names may hold. */
const SMALL = /^(?:and|et|al|others|und|y|e|i|eds?|editors?|with|the|jr|sr|af|av|bin|ibn|ben|da|das|de|degli|dei|del|della|den|der|di|do|dos|du|el|la|las|le|los|ten|ter|van|vom|von|zu|zum|zur|t|s|d|l)$/u;

/** Is `lead`, what stands before a title, names and a year alone? Before a title in quotes, it ends with a mark: “Beyond “Seeing”” is one title. */
function namesOnly(lead: string, quoted: boolean): boolean {
    const l = lead.replace(LABEL, "").replace(/[“"]\s*$/u, "").replace(/(?<!\d)(?:1[6-9]|20)\d\d[a-z]?(?![\p{L}\d])/gu, "");
    if (/\d/.test(l) || ABOUT.test(l) || PLACE.test(l) || !/\p{L}/u.test(l)) return false;
    if ((l.match(/(?<![\p{L}\p{M}])\p{Ll}[\p{L}\p{M}]*/gu) || []).some((w) => !SMALL.test(w))) return false;
    if (!quoted) return true;
    if (!/(?:[,.;:)]|\bal)\s*$/u.test(l) || /\p{L}{3,}\s*:\s*$/u.test(l)) return false;
    // "J. Pellwick, Postscript, “...": a word alone after a whole name is no name. "Pellwick, Jorun, “..." is one.
    const parts = l.split(/[,;]|\.(?=\s*$)/).map((x) => x.replace(/[()]/g, "").trim()).filter(Boolean), one = (x: string | undefined) => !!x && /^\p{L}{3,}$/u.test(x);
    return !(parts.length > 1 && one(parts[parts.length - 1]) && !one(parts[parts.length - 2]));
}

/** The title `text` prints, "" when it is not read. lib/ref-web.ts reads most styles; here also "A. Author, B. Author, and C. Author.
 *  The title. In Proceedings...": what follows the first full stop after a whole word. None when anything but names stands before it. */
export function wvAxTitle(text: string): string {
    const t = wvRefWebBare(text);
    let title = wvRefWebTitle(t);
    if (!title) {
        const m = /^.{3,}?\p{Ll}{2}\.\s+(\p{Lu}[^.?!]{11,300}[?!]?)(?:[.\s]|$)/u.exec(t);
        if (m && words(m[1]) >= 3) title = m[1].trim();
    }
    const at = title ? t.indexOf(title) : -1;
    // "In: Proceedings..." is where it was printed.
    if (at < 0 || /^In(?::|\s+(?:the\s+)?(?:\d|\p{Lu}))/u.test(title)) return "";
    return namesOnly(t.slice(0, at), /[“"]\s*$/u.test(t.slice(0, at))) ? title : "";
}

/** The one request: the title's words, nothing else. Its marks are taken out: some mean something to the search. The apostrophe inside a
 *  word stays, as every word must be found and the "s" of "Hilbert's" alone is none there (rolling review 2026-12-28). */
export function wvAxUrl(title: string): string {
    const q = (title.replace(/[’ʼ]/g, "'").match(/[\p{L}\p{M}\p{N}]+(?:(?<!\p{N})'(?=\p{L})[\p{L}\p{M}\p{N}]+)*/gu) || []).join(" ").toLowerCase(), end = q.lastIndexOf(" ", 300);
    // Cut between two words: a part of one is not found. A title without a space (Chinese) is cut anywhere but inside a character.
    return "https://api.openalex.org/works?filter=title.search:" + encodeURIComponent(q.length <= 300 ? q : end > 0 ? q.slice(0, end) : q.slice(0, 300).replace(/[\uD800-\uDBFF']$/, "")) + "&per_page=10&select=doi,display_name,publication_year,authorships,is_retracted";
}

/** `s` without its markup: tags by their name, as "p < 2 and q > 5" holds none. */
const plain = (s: string): string => s.replace(/<\/?(?:a|b|br|em|i|p|sc|scp|small|span|strong|sub|sup|tt|u|math|m[a-z]{1,12}|(?:mml|jats):[a-z-]+|inline-formula|tex-math)(?:\s[^<>]*|\/)?>/gi, "")
    .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();

/** A paper of another kind under the same title, said right after it. */
const OTHER_KIND = /^[\s([]*(?:ph\.?\s?d|m\.?\s?sc|b\.?\s?sc|doctoral|master|bachelor|diplom\p{L}*|doktorarbeit|masterarbeit|habilitation|poster|talk|slides?|video|presentation|software|data\s?set|patent|postscript|sequel|letter|update|blog)(?!\p{L})/iu;
/** What says that the title goes on, or that this is a document about it: "2.", "Volume 2", "2e partie", "(second part)", "reply". */
const GOES_ON = /^[\s([]*(?:\d{1,2}(?:\s*[.):]\s|\s*$|\p{L})|(?:no|nr|vol|volume|book|section|lecture|case|phase|season|year|version|update|teil|parte|partie|band|tome|chapter|paper|part|pt|heft|study|stage|step|day)s?\.?\s*(?:\d|[ivx]+(?!\p{L})|one|two|three|four|five|six)|\p{L}+\.?\s\d{1,4}\.(?:\s|$)|(?:second|third|fourth|zweiter|deuxi[eè]me|seconde?|segunda)\s+(?:part|teil|partie|parte)|[IVX]{1,4}(?=\s*(?:[.:,;)]|$))|(?:comments?|repl(?:y|ies)|responses?|rejoinder|errat\p{L}*|corrigend\p{L}*|addend\p{L}*|supplement\p{L}*|discussion|appendix|summary|abstract)(?!\p{L}))/iu;

/** Does the title end where `rest` begins: the place it was printed in follows, not a part number or the rest of a longer title? */
function endsAt(rest: string, quoted: boolean, title: string): boolean {
    if (/(?<!\p{L})(?:thes[ei]s|thèse|tesis|dissertation|diss\.)/iu.test(rest) || /(?<!\p{L})(?:errat|corrigend|addend|retract|withdrawn)/iu.test(rest)) return false;
    let after = rest;
    if (quoted) {
        const m = /^\s*([.,;:!?]*)\s*[”"]\s*([.,;:]?)\s*/u.exec(rest);
        if (!m || m[2] === ":") return false;
        after = rest.slice(m[0].length);
        if (!/[.,;]/.test(m[1] + m[2]) && !/^(?:$|[([\d]|[Ii]n\b|\p{Lu})/u.test(after)) return false;
    }
    else {
        const m = /^\s*(?:$|\[\p{Lu}{1,2}(?:\/OL)?\]|[.,;?!(])/u.exec(rest);
        if (!m || /^\.\d/.test(rest)) return false;
        after = rest.slice(m[0].length).replace(/^[\s.,;?!]+/, "");
    }
    // "Berlin: Norhof, 2010.": a book.
    if (/^(?:\p{Lu}[\p{L}.'’&-]*[\s,/]+){0,3}\p{Lu}[\p{L}.'’-]*\s?:\s\p{Lu}[^:\d]*,?\s*(?:1[6-9]|20)\d\d\.?\s*(?:\d+\s*p\p{L}*\.?\s*)?$/u.test(after)) return false;
    if (GOES_ON.test(after) || OTHER_KIND.test(after) || wvTitleAfter(" " + after, title)) return false;
    // One more sentence: a place has a word of its own, or a number after a name without small words.
    const cut = /[.?!](?:\s|$)/.exec(after), one = cut ? after.slice(0, cut.index) : after, next = after.slice(one.length + 1).trim();
    const name = one.split(/[\d,]/)[0], small = (name.match(/(?<!\p{L})\p{Ll}\p{L}{3,}/gu) || []).length;
    if (/^Reviews?\s+of\s/.test(one) && small) return false;
    if (quoted || !after || /^(?:[Ii]n(?!\p{L})|pp?\.|\d|https?:|doi\b|(?:ar|bio|med)[Xx]iv\b|preprint\b|[([])/u.test(after)) return true;
    if (/^An?\s/.test(one) || /^\p{Ll}/u.test(one)) return false;
    if (PLACE.test(one)) return true;
    // "British journal of medicine. 2014; 48(2):91", "Open medicine, v. 7, p. 1": a year or a volume so written follows a journal alone.
    if (/^(?:1[6-9]|20)\d\d\s*(?:[;:]|(?:doi?|Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\p{L}*\b)/u.test(next) || /^[^.?!]{3,80},\s*v(?:ol)?\.\s*\d+,/.test(after)) return true;
    return !small && !/^(?:The|On|How|Why|What|When|From|Toward)\s/.test(name) && (name !== one || (/^(?:$|\d|\()/.test(next) && words(name) <= 2));
}

/** `title`, the title of a record, stands in `t` from `at` on, sign for sign, and ends there. */
function standsAt(t: string, at: number, title: string): boolean {
    const have = wvRefCompact(title);
    for (let i = at + 1; i <= Math.min(t.length, at + 700); i++) {
        const got = wvRefCompact(t.slice(at, i));
        if (got.length < have.length) continue;
        if (got !== have) return false;
        // The signs at its end are the title's: "C++".
        const end = i + (/^[^\p{L}\p{N}\s.,;:!?”"’')\]([]*/u.exec(t.slice(i)) || [""])[0].length;
        return !wvTitleDiffers(t.slice(at, end), title) && endsAt(t.slice(end), /[“"]\s*$/u.test(t.slice(0, at)), title);
    }
    return false;
}

/** The years a paper may stand on arXiv before it is printed, and after: more when its first author's name is written out. Chosen, not
 *  measured: the real answers at hand (2026-12-27) hold two preprints beside their reference, both of its year. */
const YEARS = { initial: [4, 2], full: [8, 4] };

/** The reference's own year: the one beside its names, else those after its title, but for a range, a reprint's or the day it was read. */
function ownYears(lead: string, rest: string): number[] {
    const beside = wvRefYears(lead);
    // "Lect. Notes Drops 2018, 12 (1974)": the one in brackets.
    const inside = wvRefYears((rest.match(/\([^()]*\)/g) || []).join(" "));
    return (beside.length ? beside : inside.length ? inside : wvRefYears(rest.replace(/(?<!\d)\d{4}\s*[-–—]\s*\d{2,4}(?!\d)/g, " ").replace(/(?:reprint\p{L}*|accessed|retrieved|visited|consult\p{L}*)[^.;]{0,40}/giu, " "))).map(Number);
}

/** The arXiv version of the reference `text` in OpenAlex's answer `json`, or null: none, or two that both fit. */
export function wvAxPick(json: unknown, text: string): WvAxVersion | null {
    const results = json && typeof json === "object" ? (json as { results?: unknown }).results : null, want = wvAxTitle(text);
    if (!Array.isArray(results) || !want) return null;
    const t = wvRefWebBare(text), at = t.indexOf(want), lead = t.slice(0, at), years = ownYears(lead, t.slice(at + want.length));
    const found = new Map<string, WvAxVersion>();
    for (const r of results as Array<Record<string, unknown> | null>) {
        const doi = /^(?:https?:\/\/doi\.org\/)?10\.48550\/arxiv\.(.+)$/i.exec(str(r && r.doi)), id = doi ? wvAtArxiv(doi[1]) : "";
        const title = plain(str(r && r.display_name));
        if (!r || !id || !title || (r.is_retracted !== undefined && r.is_retracted !== null && r.is_retracted !== false)) continue;
        // The whole title. One read up to its first "?" goes on in the reference.
        if (!wvRefCompact(title).startsWith(wvRefCompact(want)) || !standsAt(t, at, title)) continue;
        const by = (Array.isArray(r.authorships) ? r.authorships : []) as Array<WvOaAuthorship | null>;
        // The name printed on the paper; the profile's only without one, as a profile can be of two people.
        const nameOf = (x: WvOaAuthorship | null | undefined) => (x ? wvOaPrinted(x.raw_author_name) || wvOaPrinted(x.author && x.author.display_name) : "");
        const author = nameOf(by[0]), who = author ? wvRnFirst(lead, author) : "", fit = who && (by.length < 2 || nameOf(by[1])) ? wvRnOthers(lead, author, nameOf(by[1])) : false;
        if (!who || !fit) continue;
        const year = typeof r.publication_year === "number" ? r.publication_year : 0;
        if (!years.some((y) => y - year <= YEARS[who][0] && year - y <= YEARS[who][1])) continue;
        found.set(id, { id, title, author, more: by.length > 1, year: String(year) });
    }
    return found.size === 1 ? Array.from(found.values())[0] : null;
}
