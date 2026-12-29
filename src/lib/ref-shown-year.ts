// The year of a printed reference, as it is SHOWN (the box beside a dot of the maps, the short rows, the place of a dot by year). The first
// number that looks like a year (lib/ref-match.ts wvRefYears, made for the matching, which tries them all) is often a page ("1904–1907"), a
// part of a DOI ("j.atmosres.2016.10.014, 2017") or a year of the title ("The drought of 1921"). Here only a year that stands where a
// reference writes its own: after the authors, in brackets, before the volume or the pages, or at the end. None there, or two that do not
// agree: 0, and no year is shown (MJT 2026-12-27, "Only show the data that you are sure of"). No look-up goes by it. Pure.

import { wvRefYears } from "./ref-match";
import { wvRefWebBare } from "./ref-web";

const Y = "(1[6-9]\\d\\d|20\\d\\d)";
/** What stands for a thing taken out: pages, a report's number, an address. */
const OUT = "\uE001";
/** The rest of a DOI or an address cut at the end of a line ("j.celrep.2016. 07.025"); never the year after it. */
const JOINED = "(?:\\.\\s+(?!(?:1[6-9]|20)\\d\\d[a-z]?[^\\w]*(?:\\s|$))[\\w.()-]*\\d[\\w.()-]*){0,2}";
const ADDRESS = new RegExp("(?:https?:\\/\\/\\s?|www\\.|\\bdoi:\\s*|\\b10\\.\\d{4,9}\\/|\\barXiv[:/]\\s*)[^\\s\\uE001]+" + JOINED, "giu");
/** When a page was read. */
const READ = /[([]?\s*(?<!\p{L})(?:last\s+)?(?:access(?:ed|(?=:|\s+date))|(?<=last\s)access|retrieved|viewed|cited|citado|consulted|consulté|abgerufen|zugegriffen|acesso|acessado|accedido)(?!\p{L})(?:\s+(?:on|am|le|em))?\s*:?\s*[^()[\]]{0,24}?(?:1[6-9]|20)\d\d[^()[\],;]{0,8}[)\]]?/giu;
/** An older edition of the same work: "2005 [1980]", "1985 (ed. orig. 1982)". */
const EDITION = /(?<=\d{4}[a-z]?\s*)\[(?:1[6-9]|20)\d\d\]|\((?:ed\.\s*orig|orig|repr|first\s+publ)[^()]{0,60}\)/giu;
/** "1904–1907", "96-1664", "1892–1991": pages, a report's number, the years of a title. */
const RANGE = /(?<!\p{L})arXiv[-\u2010-\u2015]\d{4}(?!\d)|(?<![\p{L}\d])[A-Z]?\d+[a-z]?\s?[-\u2010-\u2015\u2212]+\s?[A-Z]?\d+(?:\s?[-\u2010-\u2015]+\s?\d+)*(?!\d)/gu;
const NUMBER = /(?<![\p{L}\d])(?:(?:pp?|pages?|n|nr|nos?|No|Nr|vols?|Vols?|v|art|[Aa]rticle|[Pp]aper|[Rr]eport|[Mm]emo|abs|ms|PP|§)(?!\p{L})|(?<=\d\s?[,.:]\s*)[PSС]\b)\s*\.?\s*:?\s*(?:\d+|\uE001)/gu;
const PAGES_OF = /(?<![\p{L}\d.])(?!(?:1[6-9]|20)\d\d\s)\d{1,4}\s*(?:pp?|pages|Seiten|voll?|с)\.?(?!\p{L})/gu;
const AFTER_COLON = /(?<=[\d)]):\s*[A-Z]?\d+/gu;
/** One year alone, not "1960s", "1930er", "(1739/1975)", "10.2019". */
const YEAR = new RegExp("(?<![\\p{L}\\d/$§-])(?<!\\d\\.)" + Y + "(?![\\d/]|\\p{L}{2}|s\\b|['’]s|\\.\\d)", "gu");
/** Two works in one entry, "318 (1991); Phys. Rev. Lett. 69 (1992)": the first is the one that is named. Not "2020;41(3)". */
const FIRST = new RegExp("(?<![\\p{L}\\d/-])" + Y + "[a-z]?[)\\]]?\\s*[.,]?;(?!\\s*(?:\\d|\\uE001))", "u");
/** JFM's list without its spaces: "Sprittles, James E.2024 Gas films". */
const GLUED = new RegExp("^([^\\d]{4,900}?[\\p{Ll}.])" + Y + "[a-z]?\\s?(?=\\p{Lu})", "u");
/** After the last year of an entry: nothing, or where it is found. */
const END = /^[\s().,;\]\uE001]*(?:(?:PMID|PMCID|[Ii]n press|in (?:French|German|Chinese|Russian)|[Aa]vailable|Dispon|URL|\/url|Google Scholar|CrossRef|PubMed|\[|↑)[^\n]*)?$/u;
const VOLUME = /^\s*[;,.]\s*(?:(?:[Vv]ol\.?\s*)?\d{1,4}\s*(?:[,(:;.]|\uE001|$)|\uE001)/u;
/** "2020 Apr [cited 2020 Aug 11];22(4)": the month after it. */
const THEN_MONTH = /^\s(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\p{L}*\.?\s*(?:\d{1,2}\s*)?[;,\uE001]/u;
/** "149, p. 988; 1909. Bull. ...; 1910": closed by a semicolon before it. */
const CLOSED = /[\d\uE001]\s?;\s*$/u;
const MONTH = /^(?:\d{1,2}\s+)?\p{L}{3,9}\.?\s+(?:\d{1,2},?\s+)?$/u;
/** Only names before it: words with a capital, initials, "and", "et al.", "van der". */
const SMALL = /^(?:and|et|al|und|y|e|van|von|vom|zu|de|der|den|del|della|di|du|da|la|le|ter|ten|dos|das|el|jr|sr|eds?|editors?|the|of|for|on|d['’]\p{Lu}.*)$/u;
const names = (s: string): boolean => /\p{L}{2}/u.test(s) && s.split(/[\s,.;:()&*†‡\uE001]+/u).every((w) => !w || /^-?[\p{Lu}\p{Lo}][\p{L}\p{M}'’-]*$/u.test(w) || SMALL.test(w));

/** Not the names of authors: "In: Proc. Symp. Drops (1999)". */
const VENUE = /(?<!\p{L})(?:In|Proc|Symp|Conf)(?!\p{L})/u;

/** Printed without a date, "Lee, J. (n.d.). Drops of 1921. Norhof, 2019": a year of the title after it is no date. Not where a year is right behind it. */
const UNDATED = /[([]\s*(?:n\.\s?d\.?|no date|undated|s\.\s?d\.?|o\.\s?J\.?|in press|forthcoming|to appear|submitted|accepted|under review|in preparation)(?:-[a-z])?\s*[)\]](?![\s.,:([]*(?:1[6-9]|20)\d\d)/iu;
/** The title behind it: in quotes, or its sentence. */
const UNDATED_TITLE = /^[\s.,:;]*(?:[“"«][^”"»]*[”"»]|[^.?!]*)/u;

/** An issue or a page that looks like a year, "432 (1884), 13", "485, 1864": what stands before it, and after it. */
const ISSUE = [/\d\s?\($/u, /^\)\s?[,:]\s?[\d\uE001]/u], PAGE = /[\d)]\s?,\s$/u;

/** The year to show; 0: none is written, or it is not sure which. */
export function wvRefShownYear(text: string): number {
    const known = wvRefYears(text);
    let bare = wvRefWebBare(text).slice(0, 3000).replace(/\b(arxiv|doi)\.\s+org/giu, "$1.org");
    if (!known.length) return 0;
    // As an old scan spells it ("I879"): not in the text, as it is known.
    if (known.length === 1 && !bare.includes(known[0])) return Number(known[0]);
    const undated = UNDATED.exec(bare);
    if (undated && names(bare.slice(0, undated.index))) {
        const at = undated.index + undated[0].length;
        // Not the entry's last word behind a comma or in brackets, where no stop ends the title: "(n.d.) Quiet drops, Drop Letters, 2018."
        const last = /[,(]\s*(?:\p{L}+\.?\s+)?(?:1[6-9]|20)\d\d\)?[\s.]*$/u.exec(bare.slice(at)), end = last ? at + last.index : bare.length;
        bare = bare.slice(0, at) + bare.slice(at, end).replace(UNDATED_TITLE, (m) => m.replace(/(?<!\d)(?:1[6-9]|20)\d\d(?!\d)/g, OUT)) + bare.slice(end);
    }
    const glued = GLUED.exec(bare);
    if (glued && names(glued[1])) return Number(glued[2]);
    let t = bare.replace(ADDRESS, (m) => OUT + (/[,;.]$/.exec(m)?.[0] || "")).replace(READ, OUT).replace(EDITION, "").replace(RANGE, OUT).replace(NUMBER, OUT).replace(PAGES_OF, OUT).replace(AFTER_COLON, OUT);
    const first = FIRST.exec(t), last = new Date().getFullYear() + 1, sure = new Set<number>();
    let own = 0, titled = false;
    if (first) t = t.slice(0, first.index + first[0].length);
    for (const m of t.matchAll(YEAR)) {
        const y = Number(m[1]), before = t.slice(0, m.index), after = t.slice(m.index + 4).replace(/^[a-z](?!\p{L})/u, "");
        if (y > last) continue;
        if (before.length < 900 && /[\s,.;:(]$/u.test(before) && names(before) && /^[\s).,:;]+["“‘'\p{L}\d\uE001]/u.test(after)) {
            // In brackets it is the reference's own. Without them it may begin the title ("Bee, Z. 2001: An odyssey ... (1990)"): one that
            // differs, where a reference writes its own too, and neither is shown.
            if (/[([]$/u.test(before) && /^[)\]]/u.test(after) && !VENUE.test(before)) return y;
            sure.add(own = own || y);
            titled = /^[).,\s]+["“‘'\p{L}]/u.test(after);
            continue;
        }
        if (titled && (PAGE.test(before) || (ISSUE[0].test(before) && ISSUE[1].test(after)))) continue;
        const open = /[([]([^()[\]]{0,80})$/u.exec(before);
        if ((open && /^(?:,\s*\p{L}+\.?(?:\s+\d{1,2})?)?\s*[)\]]/u.test(after) && (!open[1].trim() || /[,;]\s*(?:\p{L}+\.?\s*)?$/u.test(open[1]) || MONTH.test(open[1])))
            || END.test(after) || VOLUME.test(after) || THEN_MONTH.test(after) || (CLOSED.test(before) && /^[.,)]/.test(after)) || (!own && /\p{L}\.?,\s$/u.test(before) && /^[.,]\s+\p{Lu}/u.test(after))) sure.add(y);
    }
    return sure.size === 1 ? [...sure][0] : 0;
}
