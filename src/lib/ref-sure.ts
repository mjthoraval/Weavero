// Is a work Crossref gives the one a printed reference names, surely enough to save it unasked? Add saved the first author's other paper of the
// year, a namesake's, an erratum, the article for the thesis (two readers' invented pairs, 2026-12-27). "sure": title, people and the place it
// was printed at agree, and all three are read; "no": something printed contradicts; "doubt": the user is asked. Pure.
// Guard: test/unit/ref-sure.unit.ts.
import { wvRefApproxDistance, wvRefCompact, wvRefVolPages, wvRefYears } from "./ref-match";
import { wvJournalAbbreviates, wvJournalWords } from "./ref-other-work";
import { romanValue } from "./outline-numbers";
import { wvRnFirst, wvRnOthers } from "./ref-names";
import { wvRefWebBare, wvRefWebTitle } from "./ref-title";
import { wvTitleAfter, wvTitleBefore, wvTitleDiffers, wvTitleGreek } from "./title-differs";

export type WvSure = "sure" | "doubt" | "no";
/** One of Crossref's works: what is read of it. */
export interface WvSureWork {
    title?: unknown; subtitle?: unknown; volume?: unknown; issue?: unknown; page?: unknown; "article-number"?: unknown;
    author?: unknown; "container-title"?: unknown; "short-container-title"?: unknown; publisher?: unknown; type?: unknown;
}

const text = (x: unknown): string => (typeof x === "string" || typeof x === "number" ? String(x) : "");
const list = (x: unknown): string[] => (Array.isArray(x) ? (x as unknown[]) : [x]).map(text).filter((s) => !!s);
const bareTitle = (s: string): string => {
    // Crossref's own line breaks around a tag leave a blank before a hyphen: "<i>N</i>\n - and".
    const x = s.replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/<\/?[a-z][^<>]*>/gi, "").replace(/\s+/g, " ").trim();
    return /\n/.test(s) ? x.replace(/ -/g, "-") : x;
};

/** The work's authors as "Jorun K. Pell", in their order; a group by its name. */
function names(w: WvSureWork): string[] {
    const all = (Array.isArray(w.author) ? w.author : []) as Array<{ given?: unknown; family?: unknown; name?: unknown; sequence?: unknown } | null>;
    const lead = all.filter((a) => a && a.sequence === "first");
    return lead.concat(all.filter((a) => a && !lead.includes(a))).map((a) => (a ? (text(a.given) + " " + text(a.family)).trim() || text(a.name) : "")).filter((x) => !!x);
}

/** Letters and digits alone, a Greek letter by its name, "&" as "and": "α-orvane" as "alpha-orvane". */
const flat = (s: string): string => wvTitleGreek(wvRefCompact(s.replace(/&/g, "and")));

/** Where `title` stands whole in `t`, letters and digits alone compared: its first place and the one after it; null when it does not. */
function find(t: string, title: string): [number, number] | null {
    const want = flat(title);
    if (want.length < 10) return null;
    let c = "";
    const at: number[] = [];
    let i = 0;
    for (const ch of t) { const k = flat(ch); for (let j = 0; j < k.length; j++) at.push(i); c += k; i += ch.length; }
    const p = c.indexOf(want);
    return p < 0 ? null : [at[p], at[p + want.length - 1] + 1];
}

/** The place in `rest`, the reference without its title ("proteins 3, 4 and 6" are no volume and page): "same" when the first page or article
 *  number stands beside the volume, "page" or "volume" when that one alone agrees, "other" when neither does, "" when one side has none. */
function place(rest: string, w: WvSureWork): "" | "same" | "page" | "volume" | "other" {
    const num = (s: string) => wvRefCompact(/^\s*[\p{L}]{0,3}\.?\s*\d+/u.exec(s)?.[0] || ""), vol = num(text(w.volume)), pages = [num(text(w["article-number"])), num(text(w.page))].filter((x) => !!x);
    const bare = (x: string) => x.replace(/^\p{L}+0*(?=\d)|^0+(?=\d)/u, ""), nums = new Set((rest.toLowerCase().match(/\p{L}{0,3}\d+/gu) || []).map(bare));
    // "pages 455–467, 2021": the year is no page.
    const years = wvRefYears(rest), keys = wvRefVolPages(rest).map((k) => k.split("|")).filter((k) => !years.includes(k[1]));
    // The record has no page: another volume of the journal is another paper still.
    if (!pages.length) return vol && keys.length && !keys.some((k) => k[0] === vol) && !nums.has(bare(vol)) ? "other" : "";
    if (keys.some((k) => (!vol || k[0] === vol) && pages.some((p) => bare(p) === bare(k[1])))) return "same";
    // No mark between them ("JAMA 2003 290 2443 2454"): the volume, and a long page number or both ends of the pages.
    const last = /[-\u2010-\u2015]\s*\p{L}*(\d+)\s*$/u.exec(text(w.page))?.[1] || "", stands = (p: string) => nums.has(bare(p)) && !years.includes(p) && (bare(p).length > 2 || (!!last && nums.has(last)));
    if (vol && nums.has(bare(vol)) && pages.some(stands)) return "same";
    if (!vol && last && pages.some((p) => stands(p) && nums.has(last))) return "same";
    if (!keys.length) return "";
    if (keys.some((k) => pages.some((p) => bare(p) === bare(k[1])))) return "page";
    return vol && keys.some((k) => k[0] === vol) ? "volume" : "other";
}

/** An article known by its number on one side and by its pages on the other, "10(1):1–14" for article 255: no page of the two contradicts. */
function paged(rest: string, w: WvSureWork): boolean {
    const page = text(w.page).trim(), number = text(w["article-number"]) || (/^\p{L}*\d+$/u.test(page) ? page : "");
    return number ? /(?<!\d)1\s*[-\u2010-\u2015]\s*\d{1,2}(?!\d)/.test(rest) : /^1\s*[-\u2010-\u2015]\s*\d{1,2}$/.test(page) && /[:,]\s*(?:p\.\s*)?\d{5,8}(?!\d)/.test(rest);
}

/** Does the reference print another issue than the work's: "4(1)", "vol. 4, no. 1", "Issue 1" for 4(2)? */
function otherIssue(rest: string, w: WvSureWork): boolean {
    const vol = text(w.volume).trim(), issue = /^\d{1,3}$/.exec(text(w.issue).trim())?.[0] || "";
    if (!issue) return false;
    const m = /(?<!\d)(\d{1,4})\s*\(\s*(\d{1,3})\s*\)/.exec(rest), said = m && (!vol || m[1] === vol) ? m[2] : /(?<!\p{L})(?:no|nr|n|num|núm|issue|iss|heft|h|fasc|№)\s*[.º°]?\s*(\d{1,3})(?![\d\p{L}])/iu.exec(rest)?.[1];
    return !!said && Number(said) !== Number(issue);
}

/** Does the reference print another last page than the work's: "3-4" for 3-5? "843-8" is 843-848. */
function otherEnd(rest: string, w: WvSureWork): boolean {
    const p = /^\s*(\p{L}*\d+)\s*[-\u2010-\u2015]+\s*\p{L}*(\d+)\s*$/u.exec(text(w.page));
    if (!p) return false;
    for (const m of rest.matchAll(/(?<![\d\p{L}])(\p{L}*\d+)\s*[-\u2010-\u2015]+\s*\p{L}*(\d+)(?!\d)/gu)) if (m[1].toLowerCase() === p[1].toLowerCase()) return !p[2].endsWith(m[2]);
    return false;
}

/** What brackets right after a title say of its form alone: "[J]", "[Data set]", "(in Polish)". Any other, "(Protocol)", is asked about. */
const FORM = /^(?:[a-z]{1,2}(?:\/ol)?|internet|online|electronic\p{L}*|print|data ?set|preprint|in \p{L}+|\p{Lu}\p{L}+ (?:edition|ed\.?)|\p{L}+ thesis|(?:doctoral|phd|ph\.d\.|master['’]?s?) .*|thesis|dissertation|eds?\.?)$/iu;

interface Word { c: string; at: number; caps: boolean; before: string; after: string }
/** Words that open what is no more the journal's name. */
const ENDS = /^(?:usa|vol|volume|no|nr|pp?|pages?|issue|art|article|bd|band|heft|jg|iss|num|part|suppl|ser|series|in|ed|eds|london|new|berlin|doi|https?|url|available|epub|published|jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec|january|february|march|april|june|july|august|september|october|november|december)$/;

/** What a journal's name may end with and its short form leave out. "Physical Review" is not "Physical Review Letters". */
const TAIL = /^(?:international|edition|english|engl|online|united|states|america|american|usa|section|series|part|print|online)$/;
/** Is the journal, book or meeting `name` said in `rest` (the reference, a "|" for its title), whole or abbreviated, or by its initials? */
function said(rest: string, name: string): boolean {
    // "Graefe's Archive" is "Graefes Arch" in print.
    const own = (s: string) => s.replace(/(?<=\p{L})['’](?=s(?!\p{L}))/gu, ""), all = wvJournalWords(own(name).replace(/&amp;/g, "&").replace(/\([^()]*\)\s*$/, ""));
    // "In Conference on Drops" is its Proceedings.
    const js = all.length > 2 && all[0] === "proceedings" && !/(?<!\p{L})proc/iu.test(rest) ? all.slice(1) : all;
    rest = own(rest.slice(0, 3000));
    if (!js.length) return wvRefCompact(name).length > 1 && wvRefCompact(rest).includes(wvRefCompact(name));
    /** Another section of it is named where the abbreviation stops: "J. Chem. Soc., Perkin Trans." is not its "Dalton Transactions". */
    const section = (last: string, next: string) => { const m = /^[\s.]*,\s*(\p{Lu}\p{L}{2,})/u.exec(next), c = m ? wvJournalWords(m[1])[0] || "" : ""; return !!c && !ENDS.test(c) && !js[js.length - 1].startsWith(last) && !js.some((j) => j.startsWith(c)); };
    for (const m of rest.matchAll(/[^\d,;:|()"“”]+/g)) { const ws = wvJournalWords(m[0]); if (wvJournalAbbreviates(ws, js) && (ws.length === js.length || ws.some((x) => !js.includes(x))) && !section(ws[ws.length - 1], rest.slice(m.index + m[0].length, m.index + m[0].length + 40))) return true; }
    const ws: Word[] = [];
    let end = 0;
    for (const m of rest.matchAll(/\p{L}[\p{L}\p{M}'’]*/gu)) {
        const c = wvJournalWords(m[0])[0] || "", gap = (/(?<!\p{L})[Ii]n:?\s*$/u.test(rest.slice(Math.max(0, m.index - 6), m.index)) ? "(" : "") + rest.slice(end, m.index);
        end = m.index + m[0].length;
        if (ws.length) ws[ws.length - 1].after += gap;
        // "of", "the": in no journal's words.
        if (c) ws.push({ c, at: m.index, caps: /^\p{Lu}{3,}$/u.test(m[0]), before: gap, after: "" });
    }
    if (ws.length) ws[ws.length - 1].after += rest.slice(end);
    const initials = js.map((j) => j[0]).join(""), edge = (s: string) => /[\d,;:|()"“”\]]/.test(s);
    if (ws.some((x) => x.caps && x.c.length >= 3 && (initials === x.c || (x.c.length >= 4 && initials.startsWith(x.c))))) return true;
    /** Does `a` abbreviate `b`: its start ("Phys"), or its letters in their order from the first ("Natl")? */
    const short = (a: string, b: string): boolean => { if (b.startsWith(a)) return true; if (a.length < 3 || a[0] !== b[0]) return false; let i = 0; for (const ch of b) if (ch === a[i]) i++; return i === a.length; };
    for (let i = 0; i < ws.length; i++) {
        // It opens a run: after a mark, "In", or a sentence's end.
        if (i && !edge(ws[i].before) && !/^(?:in|proc|proceedings)$/.test(ws[i - 1].c) && !(/\./.test(ws[i].before) && ws[i - 1].c.length > 5)) continue;
        let k = 0, n = 0, j = i, over = 0, cut = false;
        for (; j < ws.length; j++) {
            let at = k;
            while (at < js.length && !(short(ws[j].c, js[at]) || short(js[at], ws[j].c))) at++;
            // A section's letter is not passed over: "J. Phys. B" is not "Journal of Physics A".
            if (at >= js.length || (at > k && js.slice(k, at).some((x) => x.length === 1))) break;
            over += at - k; cut = cut || ws[j].c.length < js[at].length;
            k = at + 1; n++;
            if (edge(ws[j].after)) { j++; break; }
        }
        if (!n) continue;
        // The whole name, a stop, the publisher: "Care of the patient. Norhof".
        const closed = j >= ws.length || (n === js.length && n > 1 && /^\s*\./.test(ws[j - 1].after)) || edge(ws[j - 1].after) || ENDS.test(ws[j].c);
        if (closed && !(ws[j] && section(ws[j - 1].c, ws[j - 1].after + rest.slice(ws[j].at, ws[j].at + 40))) && !js.slice(k).some((x) => !TAIL.test(x)) && (!over || (over === 1 && cut && n > 2)) && (js.length === 1 ? n === 1 && (ws[i].c === js[0] || ws[i].c.length > 4) : n >= 2)) return true;
    }
    return false;
}

/** The kinds of document that share a title with an article. */
const THESIS = /(?<!\p{L})(?:thes[ei]s|thèse|tesis|tesi|dissertation|diss\.|ph\.?\s?d|licentiate|habilitation|doctoral)(?!\p{L})|\[D\]/iu;
const DRAFT = /(?<!\p{L})(?:arxiv|biorxiv|medrxiv|chemrxiv|psyarxiv|preprints?|ssrn|research square)(?!\p{L})/iu;
/** What goes with a book, under its title. */
const COMPANION = /^(?:the\s+)?(?:(?:student|teacher|instructor|pupil|learner|resource|class|activity|answer|study|lab(?:oratory)?|solutions?|exercise)(?:['’]?s['’]?)?(?!\p{L})|(?:work|course|text|note|source|hand)book|manual|companion|guide|atlas|exercises|answers|exercices|corrigés|cahiers?|livret|übung\p{L}*|arbeits\p{L}+|lösung\p{L}*|lehrer\p{L}*|schüler\p{L}*|begleit\p{L}+|beiheft|cuaderno|soluciones|quaderno|eserciz\p{L}*|soluzioni|supplement\p{L}*|audio|cd|dvd|index|abridged|selections?|excerpts?)(?!\p{L})/iu;
/** Titles that many works of a journal or a book share. */
const GENERIC = /^\W*(?:(?:an?|the|guest|general|book|brief|short|some|concluding|introductory|opening|closing|final|editor\p{L}*(?:['’]s?)?|president\p{L}*(?:['’]s?)?)\s+)*(?:introductions?|editorials?|prefaces?|forewords?|afterwords?|prologues?|epilogues?|discussions?|conclusions?|reviews?|obituar\p{L}*|in memoriam|correspondence|letters?|comments?|commentar\p{L}*|repl(?:y|ies)|responses?|abstracts?|news|notes?|remarks|summar\p{L}*|overview|perspectives?|announcements?|messages?|address|report|annual report|einleitung|einführung|vorwort|nachruf|avant-propos|préface|introducción|introduzione|prólogo|premessa)(?:\s+to (?:the|this) (?:special |theme )?(?:issue|section|volume)|\s+(?:article|notes?|from the (?:editors?|president|chair)))?\W*$/iu;
const NOTICE = /(?<!\p{L})(?:errat|corrigend|addend|retract)\p{L}*|勘误|更正/iu, SMALL_NOTICE = /[([]\s*(?:letter|abstract|editorial|comment(?:ary)?|reply|response|review|poster|summary|discussion)\s*[)\]]/iu;

/** Do names end where the title begins: "Pell, J., & Tosk, R. (2018).", "Pell J, Tosk R:"? Not "Rethinking", "Letter:", "Erratum.", which are
 *  part of the title or say what it is. `by`: the words of the record's people. */
function leads(head: string, by: Set<string>): boolean {
    const h = head.replace(/[\s"“”'‘’«„*_]+$/u, "");
    // "Tosk, R. (2018). Folding. In R. Tosk (Ed.), ": the title is the book's, not the paper's.
    if (/(?<!\p{L})(?:[Ii]n|[Dd]ans|[Ee]n)(?!\p{L})\s*:?\s*(?:\p{Lu}[^“"«]{0,200})?$/u.test(h)) return false;
    if (!h || /[)\]\d;]$/.test(h) || /(?<!\d)(?:1[6-9]|20)\d\d[a-z]$/.test(h)) return true;
    const seg = h.replace(/[.,:]+$/, "").split(/[,;:)\]]|(?<=\p{L}{3})\.\s/u).pop() || "";
    const ws = seg.match(/\p{L}[\p{L}\p{M}'’-]*/gu) || [], known = (x: string | undefined) => !!x && [x, ...x.split("-")].some((y) => by.has(wvRefCompact(y)));
    // "Rolf Tosk" where the record has "R. Tosk": not odd.
    const odd = ws.filter((x, i) => !(by.has(wvRefCompact(x[0])) && known(ws[i + 1])) && !/^\p{Lu}{1,3}$/u.test(x) && !/^(?:and|et|al|und|y|e|i|van|von|der|den|de|del|della|di|da|du|la|le|eds?|dir|hrsg|jr|sr|others|colleagues)$/i.test(x) && !known(x));
    // "Tosk, Rolf." where the record has "R. Tosk".
    const given = /(\p{L}[\p{L}\p{M}'’-]*),\s+(\p{Lu})\p{Ll}+\.?$/u.exec(h);
    if (given && odd.length === 1 && by.has(wvRefCompact(given[1])) && by.has(wvRefCompact(given[2]))) return true;
    // A person the record does not have, or whose name it writes otherwise, is told from a word by the initials beside it.
    return !odd.length || (/[.,]$/.test(h) && /(?<!\p{L})\p{Lu}(?:\.|(?!\p{L}))/u.test(seg)) || (h.endsWith(",") && odd.length === 1);
}

/** Does the title go on where `after` begins: "Learning to fold cranes. The role of touch. In ..."? Not where the work's own journal follows. */
function goesOn(after: string, js: string[][]): boolean {
    // No mark at all, the journal and a number at once: "... of cold plates Drop Lett 2018 3 12 19".
    if (/^\s+\p{L}/u.test(after)) { const run = wvJournalWords(after.split(/[\d,;:.(]/)[0].replace(/['’](?=s(?!\p{L}))/gu, "")); if (/^[^\d,;:.(]*\d/.test(after) && js.some((j) => run.join(" ") === j.join(" ") || wvJournalAbbreviates(run, j))) return false; }
    if (!/^\s*(?:$|["”’'»)]*\s*(?:[.,;?!([]|\/\/|$))/u.test(after) || /^\s*[.,]\d/.test(after)) return true;
    const next = after.replace(/^[\s"”’'».,;?!/]+/u, ""), one = next.split(/[.?!](?:\s|$)/)[0], name = one.split(/[\d,(]/)[0], ws = wvJournalWords(name);
    if (!next || DRAFT.test(one) || THESIS.test(one) || /^(?:[Ii]n(?!\p{L})|[([]|\d)/u.test(next) || js.some((j) => (j.length && ws.join(" ").startsWith(j.join(" "))) || wvJournalAbbreviates(ws, j))) return false;
    return /^(?:The|An?|On|How|Why|What|When|From|Towards?)\s/.test(name) || /(?<!\p{L})\p{Ll}{4,}/u.test(name);
}

/** The number of a volume, "2", "Vol. II", "ii"; 0 when it is not read: "A", "First", "XII/2", "1-2", "2A". */
function volumeOf(v: unknown): number {
    const s = text(v).trim().replace(/^(?:bd|band|tome|tomo|vol|volume|teil|part)(?!\p{L})\.?\s*/iu, "");
    return /^\d+$/.test(s) ? Number(s) : romanValue(s.toUpperCase());
}
/** The volumes printed with their word, "vol. 2", "Bd. II"; those of "part" and "Teil" only when there is no other. 0: several, "Vol. I-II", or not read. */
function volumesIn(rest: string): number[] {
    const all = [...rest.matchAll(/(?<!\p{L})(?:(bd|band|tome|tomo|vols?|volumes?)|teil|part)[.:]?\s*(\d{1,4}\p{L}?|[ivx]+)(?!\p{L})(\s*(?:[-\u2010-\u2015/&+]|and|und|et|to|through|bis|y|e)\s*(?:\d{1,2}(?!\d)|[ivx]+(?!\p{L}))|\s*bis(?!\p{L}))?/giu)], own = all.filter((m) => m[1]);
    return (own.length ? own : all).map((m) => (m[3] ? 0 : volumeOf(m[2])));
}
/** `rest` with the work's volume `raw`, in Roman numerals, as the number `n` where it stands as a volume: after its word, or after a word of
 *  the journal's name and before a number ("Drop Lett. II, 45"), or between the year and the pages ("2018;II:45"). Never an author's initial: "Tosk I, 2018". */
function inArabic(rest: string, raw: string, n: number, journals: string[]): string {
    const js = journals.flatMap((j) => wvJournalWords(j));
    return rest.replace(new RegExp("(?<=(?<!\\d)(?:1[6-9]|20)\\d\\d;\\s?)" + raw + "(?=\\s?(?:\\(\\d+\\))?:\\s?\\d)", "giu"), String(n)).replace(new RegExp("(?<!\\p{L})(\\p{L}+)([.,:]?\\s*)(?<!\\p{L})" + raw + "(?!\\p{L})(?=(\\s*(?:\\(\\d+\\)\\s*)?[,.:;]\\s*\\d)?)", "giu"), (all: string, word: string, gap: string, page: string | undefined) => {
        const c = wvJournalWords(word)[0] || "";
        return /^(?:bd|band|tome|tomo|vol|volume)$/i.test(word) || (page && c.length > 1 && js.some((j) => j.startsWith(c))) ? word + gap + n : all;
    });
}

/** Is the work, one of no journal, what the reference says it is: a thesis for a thesis, a preprint for a preprint, a book by its publisher? */
function ownKind(rest: string, after: string, w: WvSureWork, at: string): boolean {
    const type = text(w.type);
    const big = (s: string) => wvJournalWords(s).filter((x) => x.length > 3 && !/^(?:press|publish\p{L}*|publications?|verlag|books?|universi\p{L}*|company|editions?|international)$/u.test(x));
    const ours = big(text(w.publisher)), here = new Set(wvJournalWords(rest));
    // A thesis of a lower degree has the title of the later one at times.
    if (type === "dissertation") return !/(?<!\p{L})(?:master|m\.? ?sc|m\.? ?a\.|m\.? ?phil|bachelor|b\.? ?sc|diplom|licen|habilit|mémoire|mestrado|maestr|magist|laurea)/iu.test(rest) && (THESIS.test(rest) || /(?<!\p{L})Univ/iu.test(rest)) && (!ours.length || ours.some((x) => here.has(x)));
    if (THESIS.test(rest)) return false;
    if (type === "posted-content") return DRAFT.test(rest);
    if (at || wvRefVolPages(rest).some((k) => !wvRefYears(rest).includes(k.split("|")[1]))) return false;
    if (/^(?:book|monograph|edited-book|reference-book|report)$/.test(type)) {
        // "Report 12": the record does not say its own number.
        if (type === "report" && (after.match(/(?<!\d)\d+(?!\d)/g) || []).some((n) => !wvRefYears(rest).includes(n) && !/^\s*pp?\b/.test(after.slice(after.indexOf(n) + n.length)))) return false;
        // "Bd. 2: Werkstoffe", "Tome II", "Workbook.": another volume, or a companion of the book.
        const next = after.replace(/^[\s"”’'».,;?!]+/u, ""), one = next.split(/\.(?:\s|$)/)[0];
        // A volume on one side alone: "Norhof, 2018, vol. 2".
        const vol = text(w.volume).trim(), n = volumeOf(vol), printed = volumesIn(rest);
        // One that is not read ("A") agrees with nothing.
        if (vol ? !n || !(printed.length ? printed.includes(n) : new RegExp("(?<!\\d)" + n + "(?![\\d\\p{L}])", "u").test(rest)) : printed.length) return false;
        if (/^(?:bd|band|tome|tomo|vols?|volume|teil|part|livre|book)\.?\s*(?:\d|[ivx]+(?!\p{L}))/iu.test(next)) return false;
        // "Workbook. Ghent: Leiehof": a sentence that is neither the place, the publisher nor the edition.
        if (COMPANION.test(next) || (one && next.length > one.length + 2 && !/[:,(\d]/.test(one) && !/(?<!\p{L})(?:ed|edn|edition|aufl\p{L}*|éd|édition|edición|edizione|rev)(?!\p{L})/iu.test(one) && !ours.some((x) => wvJournalWords(one).includes(x)))) return false;
        if (ours.length) return ours.some((x) => here.has(x));
        return !next || /[:,(]/.test(one) || (text(w.publisher) ? wvRefCompact(rest).includes(wvRefCompact(text(w.publisher))) : /(?<!\p{L})(?:press|verlag|publish\p{L}*|books|éditions|editorial)(?!\p{L})/iu.test(one));
    }
    return false;
}

/** Are two titles one but for a letter in a word of five or more ("tumor", "tumour"), two words at most? */
function nearly(a: string, b: string): boolean {
    const [x, y] = [a, b].map((s) => (s.match(/[\p{L}\p{M}\p{N}]+/gu) || []).map(flat).filter((k) => !!k));
    if (x.length !== y.length || x.length < 3) return false;
    const other = x.map((v, i) => [v, y[i]]).filter(([v, u]) => v !== u);
    return other.length <= 2 && other.every(([v, u]) => v.length > 4 && u.length > 4 && v[0] === u[0] && !/\d/.test(v + u) && wvRefApproxDistance(v, u, 1) <= 1);
}

/** The names as printed, two ways of writing them made plain: "Jung H-Y" is "Jung HY", "Tosk (Rolf)," is "Tosk, Rolf,". */
const plainNames = (s: string): string => s.replace(/(?<!\p{L})(\p{Lu})\.?-(\p{Lu}{1,2})(?!\p{L})/gu, "$1$2").replace(/(\p{L}{2,}) \((\p{Lu}[\p{L}'’-]+(?: \p{Lu}[\p{L}'’-]+)?|\p{Lu}\.(?:[ -]?\p{Lu}\.)*)\)(?=\s*(?:[,;:.]|et|and|&))/gu, "$1, $2");

/** How sure it is that the reference `entry` names the work `w`, whose first author's family name, year and score agree already; `why` in
 *  one word. */
export function wvRefSure(entry: unknown, w: WvSureWork): { sure: WvSure; why: string } {
    // A volume in Roman numerals is compared by its number, in the reference too.
    const raw = text(w.volume).trim(), roman = romanValue(raw.toUpperCase());
    if (roman) w = { ...w, volume: String(roman) };
    // PubMed's note behind a paper's own reference: "Erratum in: Drop Lett. 2019;4:7."
    const t = wvRefWebBare(entry).replace(/(?<=\d[^\n]{0,80}[.;\]]\s*)(?:Erratum|Corrigendum|Comment) in:.*$/u, ""), read = wvRefWebTitle(t), say = (sure: WvSure, why: string) => ({ sure, why });
    const title = bareTitle(list(w.title)[0] || ""), sub = bareTitle(list(w.subtitle)[0] || "");
    let where = null as [number, number] | null;
    for (const x of [sub && title + ": " + sub, title]) if (x && !where) where = find(t, x);
    const head = where ? t.slice(0, where[0]) : read ? t.slice(0, t.indexOf(read)) : t.slice(0, 160), behind = where ? where[1] : read ? t.indexOf(read) + read.length : t.length;
    const journals = list(w["container-title"]).concat(list(w["short-container-title"])), arabic = (s: string) => (roman ? inArabic(s, raw, roman, journals) : s);
    // With the words before it, for "Vol" read as the title's end; as printed when those change, with the volume when the numeral is that end.
    const near = t.slice(Math.max(0, behind - 12), behind), tail = arabic(near + t.slice(behind)), after = tail.startsWith(near) ? tail.slice(near.length) : (!where && near.toLowerCase().endsWith(raw.toLowerCase()) ? " " + roman : "") + t.slice(behind);
    const rest = where || read ? arabic(head) + " | " + after : arabic(t), at = place(rest, w), by = names(w);
    // The journal: said, not said, or null for a work that has none.
    const journal = journals.length ? journals.some((j) => said(rest, j)) : null;
    // What is printed against the title: a notice about it, its second part, another number or sign.
    let whole = false, why = "";
    if (where) {
        const printed = t.slice(where[0], where[1]);
        why = wvTitleBefore(head, printed) || wvTitleAfter(after, title) || wvTitleDiffers(printed, title);
        whole = !goesOn(after, journals.map((j) => wvJournalWords(j.replace(/&amp;/g, "&").replace(/['’](?=s(?!\p{L}))/gu, "")))) && leads(head, new Set(by.flatMap((n) => n.split(/[\s.‐‑–-]+/)).map((x) => wvRefCompact(x)).filter((x) => !!x)));
    }
    else if (read) why = wvTitleDiffers(read, title);
    if (why === "longer") why = "";
    // "PhD thesis" after the title of a work that is one.
    if (why === "kind" && journal === null && !/^(?:journal-article|book|monograph)$/.test(text(w.type))) why = "";
    if (!why && NOTICE.test(rest) && !NOTICE.test(title)) why = "notice";
    if (why) return say(at === "same" && !/^(?:notice|kind)$/.test(why) ? "doubt" : "no", why);
    if (SMALL_NOTICE.test(rest) && !/^\s*(?:letter|abstract|editorial|comment|reply|response|review|discussion)/i.test(title)) return say("doubt", "notice");
    // Who: what stands before the title, else the entry's head.
    // "Chun-Qing" beside "C-Q": both of its initials are compared.
    const lead = plainNames(head), hyphened = lead !== head, one = (n: string) => (hyphened ? n.replace(/(?<=\p{L}\.?)-(?=\p{Lu})(?=.*\s)/gu, " ") : n);
    // A group: its whole name.
    const first = (Array.isArray(w.author) ? w.author[0] : null) as { family?: unknown; name?: unknown } | null, group = !!first && !text(first.family) && flat(text(first.name)).length > 12 && by[0] === text(first.name) && flat(head).includes(flat(by[0]));
    const who = group || (by.length > 0 && /\s/.test(by[0]) && !!(wvRnFirst(head, by[0]) || (hyphened && wvRnFirst(lead, one(by[0]))))), others = by.length > 0 && ((group && by.length === 1) || wvRnOthers(head, by[0], by[1] || "") || (hyphened && wvRnOthers(lead, one(by[0]), one(by[1] || ""))));
    if (at === "other") return say(whole && who && others ? "doubt" : "no", "place");
    // "(Protocol)", "[Summary]" behind the title.
    const form = where ? /^\s*["”’'».,]*\s*[([]([^\d()[\]]{2,60})[)\]]/u.exec(after)?.[1].trim() : "";
    if (form && !FORM.test(form) && !journals.some((j) => said(form, j))) return say("doubt", "form");
    if (otherIssue(rest, w)) return say("doubt", "issue");
    // A referee's report, a figure, a data set under the paper's title.
    if (text(w.type) && !/^(?:journal-article|proceedings-article|book-chapter|book-section|book-part|reference-entry|dissertation|posted-content|book|monograph|edited-book|reference-book|report)$/.test(text(w.type))) return say("doubt", "kind");
    if (at === "same") {
        // Each issue of a journal and each book begins with such a title, or such a page.
        if (otherEnd(rest, w) && (GENERIC.test(title) || /^\D*\d{1,2}\D/.test(text(w.page)))) return say("doubt", "pages");
        if (journal === false) return say("doubt", "journal");
        if (THESIS.test(rest) && text(w.type) !== "dissertation") return say("doubt", "kind");
        // No title printed, or one a letter apart, needs the volume.
        if (!whole && (where || (read && !nearly(read, title)))) return say("doubt", "title");
        if (!who) return say("doubt", "first author");
        if (!others) return say("doubt", "second author");
        return journal === null || (!whole && !volumeOf(w.volume)) ? say("doubt", "place") : say("sure", "place");
    }
    if (!whole) return say("doubt", read || where ? "title" : "no title");
    if (GENERIC.test(title)) return say("doubt", "generic");
    // What the record's subtitle says and the reference does not: "Teacher's Guide".
    if (sub && !flat(title).includes(flat(sub)) && where && !find(t, title + ": " + sub)) return say("doubt", "subtitle");
    if (at === "volume" && !(journal && paged(rest, w))) return say("doubt", "place");
    if (!who) return say("doubt", "first author");
    if (!others) return say("doubt", "second author");
    if (journal === null ? !ownKind(rest, after, w, at) : !journal || THESIS.test(rest) || DRAFT.test(rest)) return say("doubt", journal === null ? "kind" : "journal");
    return say("sure", "title");
}
