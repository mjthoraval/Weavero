// Every author a printed reference names, with what it prints of the first name and where the name stands in the text
// (authorcard361): "Lostrel, L., Berk, D. van der, 2008. ..." gives Lostrel | L. and van der Berk | D. Read from the start,
// one after the other, to the first thing that is no name. The styles: initials after the last name ("Lostrel, L.",
// "Lostrel L.", "Lostrel L", "Lostrel, LM") or before it ("L. Lostrel"); first names in full, either way round, only where
// all that stands before the year, the title's quote or the title's stop reads as names, or "and" is before the last of
// them; the last names alone before the year; Chinese names. Pure. For the relevance (ref-people.ts) and the references by
// one name (author-refs.ts); the citations' own reading is cite-find.ts's authorsOf, which needs the last names only.

export interface WvRefAuthor {
    last: string;
    /** As printed ("L. M.", "LM", "Laurent"); "" when the last name stands alone, and for a Chinese name, whole in `last`. */
    first: string;
    /** Its place in the text given. */
    at: number;
    end: number;
}
export interface WvRefAuthors {
    names: WvRefAuthor[];
    /** Names are left out: "et al.", or three dots before the last one. */
    etAl: boolean;
}

/** Names read of one reference, and characters. */
const MAX = 120, LONG = 4000;
/** The entry's number, as ref-title.ts wvRefWebBare takes it off; a bullet, "[BG88]". */
const LABEL = /^\s*(?:[*•»·–-]\s*|\[(?=\p{Script=Han}))?(?:(?:\[\p{Lu}[\p{L}\d+]{1,9}\]|\[\s*\d{1,4}\s*\]|\(\s*\d{1,4}\s*\)|\d{1,4}[.)](?=\s|\p{L})|\d{1,3}(?=\s+\p{Lu}|\p{Lu}))\s*)?/u;

const SMALL_PART = "(?:van|von|der|den|del|della|de|di|du|dos|das|da|do|le|la|ter|ten|el|al|bin|ibn|zur|zu|af|av|['’]t)";
const PART = "(?:" + SMALL_PART + "|Van|Von|Der|Den|Del|Della|De|Di|Du|Dos|Das|Da|Le|La|Ter|Ten|El|Al)";
/** "Lostrel", "O’Hale", "d'Orvan", "deMelin", "Garla‐Lopren" (hyphens of print too). */
const WORD = "(?:\\p{Ll}{1,4}['’]?)?\\p{Lu}[\\p{L}\\p{M}'’\\u2010\\u2011-]+";
const SUR = "(?:" + PART + "\\s+){0,3}" + WORD;
/** Two last names, of three words at most. */
const SURS = SUR + "(?:\\s(?!(?:Jr|Sr)(?!\\p{L}))" + WORD + "){0,2}";
/** One initial: "L.", "P ." (a text layer's), "Yu." (from the Russian), "Chr."; "St." only behind the last name and alone: "St. Orvan, D." is one, "St. Olm" a town. */
const ONE = "(?:\\p{Lu}\\p{M}*\\s?|Yu|Ya|Yo|Ye|Zh|Kh|Sh|Ch|Th|Ph|Ts|Chr|Fr|(?<=,\\s{0,2})St(?=\\.\\s?(?:[,;&(]|and\\s|\\d{4})))\\.";
const DOT = ONE + "(?:[\\s\\u2010\\u2011-]{0,2}" + ONE + "|-\\p{Ll}\\.){0,4}";
const BARE = "\\p{Lu}\\p{M}*(?:[\\s\\u2010\\u2011-]?\\p{Lu}\\p{M}*){0,3}";
const YEAR = "(?:1[5-9]|20)\\d\\d(?!\\d)";
const AND = "(?:and|und|et(?!\\s+al)|y|e)\\s";
const AFTER = "(?=\\s*(?:$|[,，;:.(&…]|" + YEAR + ")|\\s+(?:" + AND + "|et\\s+al))";
const re = (s: string) => new RegExp("^" + s, "u");

const HAN = /^(\p{Script=Han}{2,4})(?=\s*(?:$|[,，、;；.。．]|等))/u;
const INI_FIRST = re("(" + DOT + ")\\s*(" + SURS + ")(?=\\s*(?:$|[,;.:&(“\"…\\d])|\\s+(?:" + AND + "|et\\s+al|(?:Jr|Sr)(?!\\p{L})))");
const SUR_FIRST = re("(" + SURS + ")(?:\\s(?:Jr|Sr|I{2,3}|IV)\\.?)?,\\s*(" + DOT + "|" + BARE + AFTER + ")(?:\\s+(" + SMALL_PART + "(?:\\s+" + SMALL_PART + "){0,2})" + AFTER + ")?");
const SUR_DOT = re("(" + SURS + ")\\s(" + DOT + ")");
const SUR_BARE = re("(" + SURS + ")\\s(" + BARE + ")" + AFTER);
const SEP = /^[\s,，、;；&]*(?:(?:…|\.(?:\s?\.){2,3})[\s,&]*)?(?:(?:and|und|et(?!\s+al)|y|e)\s+)?/u;
const DOTS = /…|\.\s?\.\s?\./u;
const GOES_ON = new RegExp("^(?:\\s*(?:$|[,，;(&…]|" + YEAR + ")|\\s+(?:" + AND + "|et\\s+al))", "u");
const ET_AL = /^[\s,;&]*(?:and\s+)?(?:et\s*al(?![\p{L}])|and\s+others|等)/iu;
/** "Jr.", "III" after a name (ref-people.ts SUFFIX). */
const SUFFIX = /^(?:[\s,]+(?:(?:Jr|Sr)\b\.?|(?:II|III|IV)(?=\s*[,:;(]|\s+(?:(?:and|et)\s|(?:1[6-9]|20)\d\d)))|\s+(?:II|III|IV)(?=\s+\p{Lu}))/u;
/** After a name with initials first, a journal's sign: "J. Fluid Mech. 12", "J. Drops 12, 3". */
const JOURNAL = /^(?:\.|[\s,]*(?:vol\.?\s*)?(?!(?:1[6-9]|20)\d\d(?!\d)|0\.\s?\p{Lu})\d)/iu;
/** "A. M. Lostrel, 25, 498 (1877)", "P. H. Orvan, 10 years of films": the first author, where "J. Drops, 12, 3" is a journal. */
const NOT_J = /^(?!J\.$).*\./u;
/** The letter a journal's name starts with, "J. Phys", "Z. Phys": as well one's initial. */
const PAPERS = /^[JZ]\.\s*$/u;
/** A stop put for the comma: "K. Bron. J. A. Smitt, ...". */
const STOP_THEN_NAME = new RegExp("^\\.\\s+" + DOT + "\\s*" + SUR + "\\s*,", "u");
const TURNED = new RegExp("^\\s*(?:[,;:(&]|" + YEAR + "|(?:and|und|et|y|e)\\s)", "u");
const AMONG = new RegExp("^,?\\s*(?:and\\s|&|,\\s*(?:\\p{Lu}\\.|" + WORD + "\\s" + DOT + "\\s*,))", "u");
/** After an author's stop: the year, a quote, a title ("Compact schemes", "Learning Upside Down"); not "J. Fluid. Mech. 12". */
const TITLE = new RegExp("^\\.\\s*(?:\\(?" + YEAR + "|[«“\"‘]|(?:\\p{Lu}[\\p{L}-]*|An?),?\\s+(?:\\p{Ll}|[\\p{L}-]{2,}[,:]?\\s+[\\p{L}-]{2}))", "u");
const NUMBERED = /^(?:Phase|Part|Type|Stage|Class|Group|Vitamin|Hepatitis|Factor|Protein|Interleukin|Chapter|Volume)\s(?:\p{Lu}|[IVX]+)(?![\p{L}.])/u;

/** First name first, in full: "Dana M. van der Berk". */
const GIVEN = "(?:" + WORD + "|" + DOT + "|\\p{Lu}(?=\\s))";
const FULL = new RegExp("^(" + GIVEN + "(?:\\s+" + GIVEN + "){0,2}?)\\s+((?:" + PART + "\\s+){0,3}" + WORD + ")(?:\\s+(?:I{2,3}|IV|Jr\\.?|Sr\\.?))?$", "u");
const ONLY_SUR = new RegExp("^" + SUR + "(?:\\s" + WORD + ")?$", "u"), ONE_SUR = new RegExp("^" + SUR + "$", "u");
const ONLY_GIVEN = new RegExp("^" + WORD + "(?:\\s+" + GIVEN + "|\\s+\\p{Lu}){0,2}(?:\\s+(?:Jr|Sr)\\.?)?$", "u");
/** Words of an organization's name, or of a title, never of a person's. */
const NOBODY = /(?<![\p{L}\p{M}])(?:the|an?(?!\s?\.)|on|in|of|for|with|from|acts?|agency|alliance|american|assembly|associat\p{L}+|authority|bank|board|bureau|cent(?:er|re)|collaboration|commission|committee|company|consortium|corporation|council|court|department|european|federal|foundation|group|initiative|institut\p{L}*|international|journal|laborator\p{L}+|manual|ministry|national|nations|network|office|orchestra|organi[sz]ation|parliament|party|portal|press|proceedings|program(?:me)?|project|reports?|research|reviews?|school|services?|society|standards?|states|survey|systems?|team|union|united|zeitschrift|universit\p{L}+|ibid|idem|see|accessed|anonymous|anon)(?![\p{L}\p{M}])/iu;

const ALONE = new RegExp("^(" + WORD + "\\s" + DOT + ")\\s+(" + WORD + ")(?=,\\s+\\p{Lu}[\\p{L}-]+\\s)", "u");

const MIDDLE = new RegExp("^(" + WORD + "\\s(?:" + DOT + "\\s?" + SUR + "(?=\\s*,)|" + SUR + "(?=\\s*,?\\s*(?:and\\s|&\\s?)" + DOT + ")))", "u");

interface Piece { s: string; at: number; and: boolean; semi: boolean }
/** What the commas, the semicolons, a slash ("Frenn/Stutt") and "and" part, each with its place. */
function pieces(s: string): Piece[] {
    const out: Piece[] = [], cut = /\s*[,;/](?:\s*(?:and|und|et|y)\s|\s*&)?\s*|\s+(?:and|und|et|y)\s+|\s*&\s*/gu;
    let from = 0, and = false, semi = false;
    const put = (to: number) => { if (s.slice(from, to).trim()) out.push({ s: s.slice(from, to), at: from, and, semi }); };
    for (const m of s.matchAll(cut)) {
        put(m.index!);
        from = m.index! + m[0].length; and = /[\p{L}&]/u.test(m[0]); semi = /[;/]/.test(m[0]);
        if (out.length > MAX) break;
    }
    put(s.length);
    return out;
}
const written = (w: string) => /^\p{Lu}[\p{L}\p{M}'’\u2010\u2011-]*\p{Ll}/u.test(w);

/** "New J. Phys", "Indian J. Chem": a journal's name, not a person's. */
const A_JOURNAL = /\sJ\.?\s(?:Phys|Chem|Math|Mech|Fluids?|Sci|Appl|Med|Biol|Res|Eng|Bot|Geol|Zool|Pharm|Psych)\p{Ll}*$/u;
/** One name with its first name first; null when `p` is none. */
function fullOf(p: Piece): WvRefAuthor | null {
    const m = FULL.exec(p.s);
    // "Lostrel MJ": initials last.
    return m && !A_JOURNAL.test(p.s) && /\p{Ll}|\p{Lu}{4}/u.test(m[2]) && !(/\p{Ll}/u.test(p.s) && !/\p{Ll}/u.test(m[2])) ? { last: m[2], first: m[1], at: p.at, end: p.at + p.s.length } : null;
}
const inverted = (a: Piece, b: Piece): WvRefAuthor => ({ last: a.s, first: b.s, at: a.at, end: b.at + b.s.length });

/** "Loper DE": a last name and its initials, no two names. */
const LETTERED = /\p{Ll}\S*\s+\p{Lu}{2,3}$/u;
const isLast = (p: Piece) => ONLY_SUR.test(p.s) && !LETTERED.test(p.s), isGiven = (p: Piece) => ONLY_GIVEN.test(p.s) && !LETTERED.test(p.s);
const lastOnly = (p: Piece): WvRefAuthor => ({ last: p.s, first: "", at: p.at, end: p.at + p.s.length });

/** `h`, all of it, as names in full or, before a year (`dated`), as last names alone; null when a part is no name. */
function whole(h: string, dated: boolean): WvRefAuthor[] | null {
    if (!h || NOBODY.test(h) || /[\d:?!()[\]“”"]/u.test(h)) return null;
    const ps = pieces(h);
    if (!ps.length || ps.length > MAX) return null;
    // "Lostrel, Laurent; Quenoe, François".
    if (ps.some((p) => p.semi)) {
        const out: WvRefAuthor[] = [];
        for (let i = 0; i < ps.length; i++) {
            const next = ps[i + 1], one = fullOf(ps[i]);
            if (next && !next.semi && !next.and && isLast(ps[i]) && isGiven(next)) { out.push(inverted(ps[i], next)); i++; }
            else if (one) out.push(one);
            else if (dated && ONE_SUR.test(ps[i].s)) out.push(lastOnly(ps[i]));
            else return null;
        }
        return out;
    }
    // "Lostrel, Laurent & Quenoe, François": every one turned round, as "and" is two parts before the end.
    const n = ps.length;
    if (n > 3 && n % 2 === 0 && ps[n - 2].and && !ps[n - 1].and && ps.every((p, i) => (i % 2 ? isGiven(p) : isLast(p)))) return ps.flatMap((p, i) => (i % 2 ? [] : [inverted(p, ps[i + 1])]));
    // One last name alone, "Della Bee": not a first name and a last name.
    const alone = ps.every((p) => ONE_SUR.test(p.s));
    if (!alone) {
        const all = ps.map(fullOf);
        if (all.every(Boolean) && ps.some((p) => written(p.s))) return all as WvRefAuthor[];
    }
    // "Lostrel, Laurent, and François Quenoe": the first one turned round.
    if (ps.length > 1 && !ps[1].and && isLast(ps[0]) && isGiven(ps[1])) {
        const rest = ps.slice(2).map(fullOf);
        if (rest.every(Boolean)) return [inverted(ps[0], ps[1]), ...(rest as WvRefAuthor[])];
    }
    return dated && alone ? ps.map(lastOnly) : null;
}

const SUR_THEN_TITLE = new RegExp("^\\S+\\s+" + DOT + "\\s+(?!" + PART + "\\s)\\S", "u");
const FIRST_YEAR = /(?<![\d\p{L}])(?:1[5-9]|20)\d\d[a-z]?(?=\s*(?:$|[),.:;\]]|\p{Lu}|[“"‘]))/u;
/** Without the signs before the year, but for an initial's stop, and without "(eds.)". */
const signs = (s: string) => s.replace(/(?:[\s,:([]|(?<!(?<![\p{L}\p{M}])\p{Lu}\p{M}*)\.){1,8}$/u, "");
const trimEnd = (s: string) => s.slice(0, -200) + signs(signs(s.slice(-200)).replace(/[\s,(]{1,4}(?:eds?|editors?|Hrsg|Hg|dir|orgs?|coords?)\.?\)?$/u, ""));
/** The authors whose first names are written out, or whose last names stand alone. */
function inFull(s: string): WvRefAuthors | null {
    const cuts: Array<{ to: number; dated: boolean }> = [], y = FIRST_YEAR.exec(s), q = /[“"„«‘]/u.exec(s), c = /(?<=\p{Ll}{2}|\p{Ll}['’]?\p{Ll})\.\s/u.exec(s);
    if (y) cuts.push({ to: y.index, dated: true });
    if (q) cuts.push({ to: q.index, dated: false });
    // "Orvan, Joh. & Bron, K.": a first name cut short, no end of the list.
    if (c && !/^\.\s+(?:[,;&]|(?:and|und|et(?!\s+al)|y|e)\s)/u.test(s.slice(c.index))) cuts.push({ to: c.index, dated: false });
    for (const cut of cuts) {
        let h = trimEnd(s.slice(0, cut.to));
        // "BALDINO, Deonilde. et al. Films": the stop before "et al." is no end of the list.
        const others = /[\s,.]+(?:et\s+al\.?|and\s+others)$/u.exec(h), more = !!others || /^\.\s*et\s+al(?!\p{L})/iu.test(s.slice(cut.to));
        if (others) h = h.slice(0, others.index);
        const names = whole(h, cut.dated);
        // "Orvan M. Drops. Test Press", "Orvan S. Quiet Films. Oslo": a last name, its initial and a title.
        if (names && !(!cut.dated && names.length === 1 && SUR_THEN_TITLE.test(h))) return { names, etAl: more };
    }
    // "Laurent Lostrel, Dana Quenoe and Kim Orvan, Films in small vessels, J. Test": "and" says where the list ends.
    const ps = pieces(s), out: WvRefAuthor[] = [];
    for (const p of ps) {
        const stop = /[.:(“"]/u.exec(p.s.replace(/(?<=(?<![\p{L}\p{M}])\p{Lu}\p{M}*)\./gu, "_")), one = NOBODY.test(p.s) ? null : fullOf(p.and && stop && stop[0] !== ":" ? { ...p, s: p.s.slice(0, stop.index).trimEnd() } : p);
        if (!one || !written(one.first)) return null;
        out.push(one);
        if (p.and) return out.length > 1 ? { names: out, etAl: false } : null;
    }
    return null;
}

/** "Lostrel E.L.", "Lostrel L., ", else "Lostrel L": a stop after one initial may be the list's own ("Bron K. Granular flows"). */
function initialsLast(s: string): RegExpExecArray | null {
    const d = SUR_DOT.exec(s), sure = d && (/\..*\./u.test(d[2]) || GOES_ON.test(s.slice(d[0].length)));
    return sure ? d : SUR_BARE.exec(s) || d;
}

/** The authors of a reference whose first names are written out, all of them, as cite-find.ts's authorsOf gives them, each last
 *  name through its `key`; null for any other. authorsOf takes "Porter, Roy" for two authors, "Laurent Lostrel" for one long name. */
export function wvRefFullAuthors(text: string, key: (words: string[]) => string): { authors: string[]; given?: string; printed?: string; etAl: boolean; cut: boolean; whole?: true } | null {
    const src = String(text || ""), s = src.slice(LABEL.exec(src)![0].length, LONG), r = inFull(s), of = (last: string) => key(last.split(/\s+/));
    if (r && r.names.some((n) => written(n.first))) {
        const n = r.names[0], alone = r.names.length === 1 && !r.etAl;
        // "Fennish Bundesamt (2010)": as well an office's name of two words, cited whole; left to authorsOf.
        if (alone && s.startsWith(n.first, n.at) && /^\s*\((?:1[5-9]|20)\d\d/.test(s.slice(n.end))) return null;
        // "Wolmar, Hellmut (2008)" is cited in the text with the first name too.
        return { authors: r.names.slice(0, 40).map((x) => of(x.last)), ...(alone ? { given: of(n.first), ...(s.startsWith(n.first, n.at) ? { printed: of(n.first + " " + n.last) } : {}) } : {}), etAl: r.etAl, cut: false, whole: true };
    }
    // The title is told from more names by its small word alone: not called whole.
    const one = r ? null : ALONE.exec(s);
    return one ? { authors: [of(one[2])], etAl: false, cut: true } : null;
}

/** The authors' keys with the last one, where cite-find.ts's authorsOf (`had`) stopped at the title behind it: "D. Lostrel, K. Orvan, and
 *  M. Tamfin. Slow drops in jars. ..., 2007", or read the title's capitalised word with it: "M. Tamfin. Jar-sparsity and drops". Only where
 *  every name has its initials first, the ones before are read alike here, and the list's own end comes after the last (a stop, a
 *  colon, a title's quote); else null. A name's accent may stand apart as a text layer sets it: "Quen`es". */
export function wvRefLastAuthor(text: string, had: string[], key: (words: string[]) => string): string[] | null {
    const src = String(text || "").replace(/(?<=\p{L})[`´¨](?=\p{L})/gu, ""), r = wvRefAuthors(src, true), n = r.names.length, z = r.names[n - 1];
    if (r.etAl || !n || (n !== had.length + 1 && n !== had.length) || !/^(?!\s\.\S)\s*(?:[.:]|,?\s*[«“"‘„])/u.test(src.slice(z.end, z.end + 6))) return null;
    if (!r.names.every((x) => x.first.endsWith(".") && src.startsWith(x.first, x.at))) return null;
    // "D. Lostrel, M.S. Thesis. University of Olm", "U.S. Patent. ..."; "M. St. Quenoe": the name goes on behind the stop.
    const behind = src.slice(z.end, z.end + 9);
    if (/(?:^|\s)(?:Thes[ei]s|Dissertation|Patent|Report)$/u.test(z.last) || /^\.\s?Thes[ei]s/u.test(behind) || (/(?:^|\s)Ste?$/u.test(z.last) && /^\.\s?\p{Lu}/u.test(behind))) return null;
    // "D. Lostrel, B. Quenoe, J. Phys: condensed jars 12": a journal, no third author.
    if (n > 1 && PAPERS.test(z.first) && !/[\p{L}&]/u.test(src.slice(r.names[n - 2].end, z.at))) return null;
    const keys = r.names.map((x) => key(x.last.split(/\s+/))), alike = keys.slice(0, -1).every((k, i) => k === had[i]);
    return alike && (n > had.length || (had[n - 1] !== keys[n - 1] && had[n - 1].startsWith(keys[n - 1]))) ? keys : null;
}

/** The authors `text`, one entry of a reference list, names; none when it starts with anything else. `titled`: a name with its
 *  initials first that a title follows is an author without "and" before it too ("D. Lostrel, K. Orvan. Rims of jars"). */
export function wvRefAuthors(text: string, titled = false): WvRefAuthors {
    const src = String(text || ""), from = LABEL.exec(src)![0].length;
    const s0 = src.slice(from, from + LONG), move = (r: WvRefAuthors): WvRefAuthors => ({ etAl: r.etAl, names: r.names.map((n) => ({ ...n, at: n.at + from, end: n.end + from })) });
    const full = inFull(s0), one = ALONE.exec(s0);
    // "Dana C. Lostrel, Drops on Films, 89 ...": the first name, not a last name and its initial.
    if (one && !full) return move({ names: [{ last: one[2], first: one[1], at: 0, end: one[0].length }], etAl: false });
    if (full && full.names.some((n) => n.first)) return move(full);
    const names: WvRefAuthor[] = [];
    let at = 0, bare: boolean | null = null, iniFirst = false, dots = false;
    while (names.length < MAX) {
        const sep = SEP.exec(s0.slice(at, at + 40))![0], here = at + sep.length, s = s0.slice(here, here + 200);
        let m = HAN.exec(s), last = "", first = "";
        if (m) last = m[1];
        else if (NUMBERED.test(s)) break;
        else if (bare !== true && (m = INI_FIRST.exec(s))) {
            const after = s.slice(m[0].length);
            // The one author, before the title or the year; one after "and" is always an author.
            const alone = !names.length && (TITLE.test(after) || (/^\s?,/u.test(after) && NOT_J.test(m[1].trim())));
            if (JOURNAL.test(after) && !/[\p{L}&]/u.test(sep) && !alone && !STOP_THEN_NAME.test(after) && !(titled && !PAPERS.test(m[1]) && TITLE.test(after))) break;
            if (!names.length) iniFirst = true;
            last = m[2]; first = m[1]; bare = false;
        } else if (bare !== true && !iniFirst && (m = SUR_FIRST.exec(s)) && !LETTERED.test(m[1])) { last = (m[3] ? m[3] + " " : "") + m[1]; first = m[2]; bare = false; }
        else if (bare !== false && (m = initialsLast(s))) { last = m[1]; first = m[2]; bare = true; }
        // One turned round among the others: "Kahn, M. and Glaser R.:", "Roberts, W. W., Hall T. L., Ives, K.".
        else if (bare === false && (m = SUR_DOT.exec(s)) && ((iniFirst ? AMONG : TURNED).test(s.slice(m[0].length)) || (iniFirst && /[\p{L}&]/u.test(sep)))) { last = m[1]; first = m[2]; }
        else {
            // "Lostrel, L., and François Quenoe.": the last one in full.
            // One before the last too, where a middle initial or the "and" after it says that it is no title: "J. Smitt, Dana A. Bron, ...".
            const mid = names.length && !/[\p{L}&]/u.test(sep) ? MIDDLE.exec(s) : null, amid = mid && !NOBODY.test(mid[1]) ? fullOf({ s: mid[1], at: here, and: false, semi: false }) : null;
            if (amid) { names.push(amid); at = amid.end; continue; }
            const w = names.length && /[\p{L}&]/u.test(sep) ? /^[^,.;:(“"\d]{3,60}(?:(?<=\s\p{Lu})\.[^,.;:(“"\d]{2,40})?(?=[.,(“"])/u.exec(s) : null, one = w && !NOBODY.test(w[0]) ? fullOf({ s: w[0].trimEnd(), at: here, and: true, semi: false }) : null;
            if (one) { names.push(one); at = one.end; }
            break;
        }
        if (names.length && DOTS.test(sep)) dots = true;
        // "Orvan, K. L. J. Test 12": the journal's own J.
        const own = /^(.*\.)\s+J\s?\.$/u.exec(first), journal = !!own && /^\s+(?!(?:and|und|et|y|e)\s)\p{L}/u.test(s.slice(m[0].length));
        if (journal) { names.push({ last, first: own![1], at: here, end: here + m[0].lastIndexOf("J") }); at = here + m[0].length; break; }
        names.push({ last, first: first.trim(), at: here, end: here + m[0].trimEnd().length });
        at = here + m[0].length;
        // Initials without stops: a stop ends the list.
        if (bare === true && /^\s*\.(?!\s?\.)/u.test(s0.slice(at, at + 3))) break;
        const x = SUFFIX.exec(s0.slice(at, at + 20));
        if (x) at += x[0].length;
        else if (iniFirst && STOP_THEN_NAME.test(s0.slice(at, at + 80))) at++;
        // Initials last and with stops: only a separator goes on ("Bron K. Granular Flows J. ...").
        if (bare === true && first.trimEnd().endsWith(".") && !/^\s*(?:[,，、;；&…]|\.\s?\.|(?:and|und|et|y|e)\s)/u.test(s0.slice(at, at + 12))) break;
    }
    if (!names.length) return full ? move(full) : { names, etAl: false };
    // More names than are read: some are left out here too.
    return move({ names, etAl: dots || names.length >= MAX || ET_AL.test(s0.slice(at, at + 20)) });
}
