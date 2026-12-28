// Do two titles name two works? What a share of common words does not see (a second reader's look-alike pairs, 2026-12-27): C++ is not C,
// 1.5 is not 15, Part 2 is not Part 1, an erratum is not its paper, "without" is not "with". "" says only that nothing contradicts:
// how much of two titles must be the same is each caller's own. Pure. Guard: test/unit/title-differs.unit.ts.

/** Why two titles name two works: a notice (erratum, comment, reply...) on one side, another part, one title inside a longer one, another
 *  number, another sign, opposite words (or the same words in another order). */
export type WvTitleWhy = "" | "notice" | "part" | "longer" | "number" | "sign" | "opposite";

const GREEK = "alpha beta gamma delta epsilon zeta eta theta iota kappa lambda mu nu xi omicron pi rho sigma sigma tau upsilon phi chi psi omega".split(" ");

const greekName = (c: string): string => GREEK[c.charCodeAt(0) - 0x3b1];
/** `s`, in small letters, with its Greek letters by their names: "α-orvane" as "alpha-orvane". */
export const wvTitleGreek = (s: string): string => s.replace(/[α-ω]/g, greekName);

/** TeX's words for signs, and what is written for "about", which says nothing. */
const TEX: Record<string, string> = { to: "→", rightarrow: "→", longrightarrow: "→", leftarrow: "←", sqrt: "√", sim: "~", simeq: "~", approx: "~", pm: "±", infty: "∞", otimes: "⊗", oplus: "⊕", partial: "∂", ne: "≠", neq: "≠", ll: "≪", gg: "≫" };
const TENS = "twenty thirty forty fifty sixty seventy eighty ninety".split(" ");
const TENS_AND = new RegExp("(?<!\\p{L})(" + TENS.join("|") + ")[- ](one|two|three|four|five|six|seven|eight|nine|first|second|third|fourth|fifth|sixth|seventh|eighth|ninth)(?!\\p{L})", "giu");
const code = (n: number): string => (n > 0 && n < 0x110000 ? String.fromCodePoint(n) : " ");

/** `s` as it is compared: no markup, no TeX, no accents, one kind of quote, dash and space. */
function plain(s: string): string {
    return s.replace(/<\/?(?:a|b|br|em|i|p|sc|scp|small|span|strong|sub|sup|tt|u|math|m[a-z]{1,12}|(?:mml|jats):[a-z-]+|inline-formula|tex-math)(?:\s[^<>]*|\/)?>/gi, "")
        .replace(/&amp;(?=#|\w{2,6};)/g, "&").replace(/&#(\d{1,7});/g, (_, n: string) => code(Number(n))).replace(/&#x([\da-f]{1,6});/gi, (_, n: string) => code(parseInt(n, 16))).replace(/&(?:nbsp|thinsp);/g, " ")
        .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&")
        .replace(/\\([a-z]{2,14})(?![a-z])/g, (m, w: string) => (Object.prototype.hasOwnProperty.call(TEX, w) ? TEX[w] : m))
        .replace(/\\(?:leq?|geq?)(?![a-z])/gi, (m) => (/l/i.test(m[1]) ? "≤" : "≥")).replace(/\\(?:math|text|oper)[a-z]*|\\(?=[a-z])|[${}^_]/gi, "")
        .normalize("NFKD").replace(/[\u0300-\u0337\u0339-\u036f\u00ad]/g, "").replace(/ß/g, "ss")
        .replace(/≥|⩾/g, ">=").replace(/≤|⩽/g, "<=").replace(/[∼≈≃≅]/g, "~").replace(/[∗⋆]/g, "*").replace(/[\u2010-\u2015\u2212]/g, "-").replace(/(?<!-)-{1,3}>/g, "→").replace(/(?<=\p{L}{2} )\+(?= \p{L}{2})/gu, "and").replace(/[“”„«»‘’‚`´]/g, "'")
        // There is one COVID, whatever number a slip gives it.
        .replace(/(?<!\p{L})covid[- ]?\d\d(?!\d)/giu, "COVID-19").replace(/×/g, "x").replace(/⁄/g, "/").replace(/(?<!\p{L})per ?cent(?!\p{L})/giu, "%")
        .replace(/(?<=(?<![\p{L}\p{N}])\p{L}) -(?=\d)/gu, "-")
        // After one letter alone, a hyphen is a minus and an apostrophe a prime: "B-", "t-3", "Z'"; not "X-ray", "IL-6" nor "α-1,3".
        .replace(/(?<=(?<![\p{L}\p{N}'])(?![α-ω])\p{L})-(?![\p{L}'])/gu, "−").replace(/(?<=(?<![\p{L}\p{N}'])\p{L})'{1,3}(?!\p{L})/gu, (m) => "′".repeat(m.length)).replace(/[α-ω]/g, greekName)
        .replace(/(\d)·(?=\d)/g, "$1.").replace(/(\d)\s*([-:/,])\s*(?=\d)/g, "$1$2").replace(/(\d),(?=\d{3}(?!\d))/g, "$1")
        // "1,5" is 1.5; "(二)" the second part.
        .replace(/(?<![\d.,])(\d{1,2}),(?=\d{1,2}(?![\d,]))/g, "$1.").replace(/\(([一二三四五六七八九十])\)/g, (_, c: string) => " part " + ("一二三四五六七八九十".indexOf(c) + 1))
        .replace(TENS_AND, (_, t: string, u: string) => String(20 + 10 * TENS.indexOf(t.toLowerCase()) + Math.max(COUNT.indexOf(u.toLowerCase()), ORDER.indexOf(u.toLowerCase()))))
        .replace(/\s+/g, " ").trim();
}

const NOTICES: Array<[kind: string, words: string, then: string]> = [
    ["erratum", "errat\\p{L}*|corrigend\\p{L}*|corrections?|berichtigung", "to|of|on|for|zu|zum|zur"], ["addendum", "addend\\p{L}*", "to|of|on|for"],
    ["retraction", "retraction|retracted|withdrawal|withdrawn|expression of concern", "to|of|on|for|article|notice"], ["comment", "comments?|commentaires?|kommentar|discussion", "on|sur|zu|zum|zur|of the paper"],
    ["reply", "repl(?:y|ies)|responses?|rejoinder|rebuttal|reponse|antwort|erwiderung", "to|a|au|aux|auf"], ["supplement", "supplement\\p{L}*", "to|for|material|materials|information|data|note"], ["note", "publisher'?s'? note", "on|to"],
];
/** Words that begin a title of its own as often ("Correction to the drag law", "Response to infection"): a notice where a mark follows. */
const WEAK = "corrections?|responses?|withdrawal|supplement\\p{L}*|antwort|berichtigung";
const WHOSE = "(?:(?:the|an?|author|authors|publisher|editor|editorial)(?:'?s?'?)?\\s+){0,2}";
const NOTICE = NOTICES.map(([kind, w, then]) => [kind, new RegExp("^[\\s'\"(\\[]*" + WHOSE + "(?:" + w + ")(?:\\s*[:.)\\]]|\\s*['\"]|\\s+(?:" + then + ")(?!\\p{L}))|[.:;,(\\[-]\\s*" + WHOSE + "(?:" + w + ")\\s*[)\\].]*$", "iu")] as const);

const OWN = new RegExp("^(?:" + WEAK + ")\\s+(?:to|of|on|for|zu|zum|zur|auf)\\s+(?!the (?:paper|article)|article|paper)[^:'\"(]*$", "iu");

/** The kind of notice about another work the title `s` is, "" for a work of its own. */
export function wvTitleNotice(s: string): string {
    const t = plain(String(s || "")), hit = OWN.test(t) ? undefined : NOTICE.find(([, re]) => re.test(t));
    return hit ? hit[0] : "";
}

const ROMAN = ["", "i", "ii", "iii", "iv", "v", "vi", "vii", "viii", "ix", "x", "xi", "xii", "xiii", "xiv", "xv"];
const COUNT = ["", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen", "twenty"];
const ORDER = ["", "first", "second", "third", "fourth", "fifth", "sixth", "seventh", "eighth", "ninth", "tenth", "eleventh", "twelfth", "thirteenth", "fourteenth", "fifteenth", "sixteenth", "seventeenth", "eighteenth", "nineteenth", "twentieth"];

/** The number the word `w` says, "" for none: "II", "2", "two" and "second" say one, and an l stands for an I. */
function numberOf(w: string): string {
    const x = w.toLowerCase(), m = /^0*(\d+(?:\.\d+)*)(?:st|nd|rd|th|er|e|eme|os?|as?)?$/.exec(x);
    if (m) return m[1];
    const n = Math.max(ROMAN.indexOf(/^[il1]{1,3}$/.test(x) ? x.replace(/[l1]/g, "i") : x), COUNT.indexOf(x), ORDER.indexOf(x), 20 + 10 * TENS.indexOf(x) - (TENS.includes(x) ? 0 : 99));
    return n > 0 ? String(n) : "";
}

const NTH = "\\d+|[ivxl]+|[a-h]|one|two|three|four|five|six";
const PART = new RegExp("(?<!\\p{L})(?:parts?|pt|chapter|teil|partie|parte)\\.?\\s*(" + NTH + ")(?![\\p{L}\\d])", "iu");
/** "Drops on plates. II. The boiling regime", "Drops on plates II"; not "Volume II" nor "Type II". */
const PART_ALONE = /(?:[.:;,(-]\s*|(?<!(?<!\p{L})(?:[Vv]ol|[Vv]olume|[Tt]ype|[Pp]hase|[Cc]lass|[Ss]tage|[Gg]rade|[Gg]roup|[Ff]actor|[Ww]ar))\s+)([IVX]{1,4})(?=\s*(?:[.:;)]|$))/u;

/** The number of the part a title says it is, and the title without it. */
function part(t: string): { n: string; rest: string } {
    const named = PART.exec(t), m = named || PART_ALONE.exec(t);
    if (!m) return { n: "", rest: t };
    const end = m.index + m[0].length;
    return { n: numberOf(m[1]) || m[1].toLowerCase(), rest: t.slice(0, named ? m.index : end - m[1].length) + " " + t.slice(end) };
}

/** The title `t` without the number `n`, when that stands in it as a part's does, alone at its end or before a mark ("drops 2", ": 2. Tests"). */
function without(t: string, n: string): string | null {
    for (const m of t.matchAll(/(?<=[\s(])\d{1,2}(?=\s*(?:[.:;)](?!\d)|$))/g)) if (m[0] === n) return t.slice(0, m.index) + " " + t.slice(m.index + n.length);
    return null;
}

/** What may end a title and is none of it: a footnote's number, "[abstract]", "(in French)", "(2nd ed.)", "(Erratum in: 1998, 3)". */
const cut = (t: string): string => t.replace(/\s*[[(](?:abstract|review|reprint|in \p{L}{4,12}|(?:\d{1,2}(?:st|nd|rd|th)|\p{L}{3,8}) ed(?:ition|n?\.)?|erratum in[^()[\]]{0,60})[\])]\.?$/iu, "").replace(/(\p{Ll}{4})\d$/u, "$1");

/** The words of a title, in small letters: a word cut at a line end put together, "non-linear" one word, letters and numbers apart. */
function toks(t: string): string[] {
    const s = t.replace(/(\p{L}{2})- (?=\p{L})(?!(?:and|or|to|und|et)\b)/giu, "$1").replace(/(?<!\p{L})(non|un|in|anti|a|dis|sub|super|hypo|hyper|micro|macro|nano|semi|quasi|multi|pre)[- ](?=\p{L}{3})/giu, (m, p: string) => (m.endsWith("-") || /^non$/i.test(p) ? p : m));
    const out = (s.toLowerCase().match(/\d+(?:[^\p{L}\p{N}\s]\d+)*|\p{L}+/gu) || []);
    while (out.length > 1 && /^(?:the|an?)$/.test(out[0] || "")) out.shift();
    return out;
}

/** Does the longer list of words hold the shorter one whole, from the start of a word to the end of one? */
function holds(long: string[], short: string[]): boolean {
    const s = short.join("");
    for (let i = 0; i < long.length; i++) for (let j = i, x = ""; j < long.length && x.length < s.length; j++) { x += long[j]; if (x === s) return true; }
    return false;
}

/** Its signs in a row: every mark that is no punctuation, whichever it is. A hyphen before a number is a minus; a star at the end is a
 *  footnote's, but after one letter alone. */
const signs = (t: string): string => (t.replace(/(\p{L}{3})\s*[*#+]+$|(?<=[\p{L}\d])([\p{L}\d])\s?\*+$/u, "$1$2")
    .match(/[^\P{S}~^`´°®©|¦¨¸$\u2500-\u25ff\u2700-\u27bf\ufffc\ufffd]|[*#%‰′]|\u0338|[\u3099\u309a]|(?<=(?<![\p{L}\p{N}'])\p{L})!+(?!\p{L})|(?<=(?:^|[\s=(<>]))-(?=\d)/gu) || []).join("");

const OPPOSITES = ("with/without avec/sans mit/ohne high/low higher/lower highest/lowest upper/lower long/short longer/shorter large/small larger/smaller big/small fast/slow hot/cold heating/cooling dry/wet "
    + "hydrophilic/hydrophobic left/right positive/negative increase/decrease increases/decreases increased/decreased increasing/decreasing before/after inner/outer internal/external "
    + "forward/backward active/passive strong/weak strongly/weakly highly/weakly male/female males/females men/women boys/girls maternal/paternal acute/chronic early/late online/offline static/dynamic "
    + "laminar/turbulent explicit/implicit odd/even open/closed thin/thick primal/dual maximum/minimum maximal/minimal max/min maximizing/minimizing upstream/downstream north/south northern/southern "
    + "east/west eastern/western spring/summer/autumn/winter light/dark light/heavy gain/loss old/new old/young advancing/receding evaporation/condensation melting/freezing convex/concave presence/absence best/worst "
    + "more/less homogeneous/heterogeneous liquid/gas/solid electron/hole theory/experiment theory/experiments theoretical/experimental theoretical/numerical/experimental infinite/finite single/double/triple "
    + "viscous/inviscid horizontal/vertical subsonic/transonic/supersonic/hypersonic concentric/eccentric rough/smooth direct/inverse exothermic/endothermic prokaryotic/eukaryotic children/adults "
    + "monday/tuesday/wednesday/thursday/friday/saturday/sunday").split(" ").map((p) => p.split("/"));
const PREFIX = /^(?:un|in|im|il|ir|non|dis|a|an|anti|sub|super|hypo|hyper|micro|macro|nano|semi|quasi|multi|pre)$/;
const CJK = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u;
const NEGATION = /^(?:not?|never|without|sans|ohne|nicht|non|cannot)$/;

/** Two words of which one stands where the other does: "number" for "7" and "8", "ii" and "iii", "co2" and "ch4"; "opposite" for "dry" and
 *  "wet", "stable" and "unstable"; "" for any others, two spellings of one word too. */
export function wvTitleWordDiffers(a: string, b: string): "" | "number" | "opposite" {
    const x = plain(String(a || "")).toLowerCase(), y = plain(String(b || "")).toLowerCase();
    if (!x || !y || x === y) return "";
    const n = numberOf(x), m = numberOf(y);
    if (n && m) return n === m ? "" : "number";
    const digits = (s: string) => (s.match(/\d+(?:\.\d+)*/g) || []).join(" ");
    if (digits(x) && digits(y)) return digits(x) === digits(y) ? "" : "number";
    // One letter for another: hepatitis B and C, the α and the γ phase.
    const letter = (q: string): string => { const g = q.length === 1 ? q.charCodeAt(0) - 0x3b1 : -1; return GREEK[g] || (q.length === 1 && /\p{L}/u.test(q) && !CJK.test(q) ? q : GREEK.includes(q) ? q : ""); };
    const l = letter(x), k = letter(y);
    // A PDF prints γ as "c": a Greek letter beside a Latin one says nothing.
    if (l && k) return l === k || GREEK.includes(l) !== GREEK.includes(k) ? "" : "number";
    const anti = (p: string, q: string) => q.length >= 4 && p.endsWith(q) && PREFIX.test(p.slice(0, -q.length));
    return anti(x, y) || anti(y, x) || OPPOSITES.some((g) => g.includes(x) && g.includes(y)) ? "opposite" : "";
}

/** The words of `a` and `b` that stand in each other's place, in the alignment with the fewest changes; "" where one side has none. */
function changed(a: string[], b: string[]): Array<[string, string]> {
    const n = a.length, m = b.length, d: number[][] = [];
    // A number stands for a number, a word for a word.
    const cost = (x: string, y: string) => (x === y ? 0 : !numberOf(x) === !numberOf(y) ? 1 : 2);
    for (let i = 0; i <= n; i++) {
        d.push([i]);
        for (let j = 1; j <= m; j++) d[i][j] = i ? Math.min(d[i - 1][j - 1] + cost(a[i - 1], b[j - 1]), d[i - 1][j] + 1, d[i][j - 1] + 1) : j;
    }
    const out: Array<[string, string]> = [];
    for (let i = n, j = m; i > 0 || j > 0;) {
        if (i && j && d[i][j] === d[i - 1][j - 1] + cost(a[i - 1], b[j - 1])) { i--; j--; if (a[i] !== b[j]) out.push([a[i], b[j]]); }
        else if (i && d[i][j] === d[i - 1][j] + 1) out.push([a[--i], ""]);
        else out.push(["", b[--j]]);
    }
    return out;
}

/** Longer than any title; the alignment's time grows with the square. */
const WORDS_MAX = 120;

/** What says that the titles `a` and `b` name two works; "" when nothing does, or when one of them is empty. The order of the two does not
 *  matter. A number one side only lacks says nothing: "Volume 3" is often left out. */
export function wvTitleDiffers(a: string, b: string): WvTitleWhy {
    const ta = plain(String(a || "")), tb = plain(String(b || ""));
    if (!/[\p{L}\d]/u.test(ta) || !/[\p{L}\d]/u.test(tb)) return "";
    if (wvTitleNotice(ta) !== wvTitleNotice(tb)) return "notice";
    const pa = part(ta), pb = part(tb);
    // "Drops II" is "Drops 2", though a 2 alone is no part ("Orvane 2").
    const other = pa.n && !pb.n ? without(tb, pa.n) : pb.n && !pa.n ? without(ta, pb.n) : null;
    if (other !== null) Object.assign(pa.n ? pb : pa, { n: pa.n || pb.n, rest: other });
    if (pa.n !== pb.n) return "part";
    const wa = toks(pa.rest).slice(0, WORDS_MAX), wb = toks(pb.rest).slice(0, WORDS_MAX), ka = wa.join(""), kb = wb.join("");
    if (ka !== kb) {
        const [long, short] = ka.length > kb.length ? [wa, wb] : [wb, wa];
        if (short.length && holds(long, short)) return toks(cut(pa.rest.trim())).join("") === toks(cut(pb.rest.trim())).join("") ? "" : "longer";
    }
    const subs = ka === kb ? [] : changed(wa, wb), whys = subs.map(([x, y]) => wvTitleWordDiffers(x, y));
    // A PDF prints 10⁵ "10 5" or "105": the digits in a row are the same.
    const digits = (ws: string[]) => ws.filter((w) => /\d/.test(w)).join("");
    if (whys.includes("number") && (digits(wa) !== digits(wb) || !digits(wa))) return "number";
    if (signs(pa.rest) !== signs(pb.rest)) return "sign";
    if (whys.includes("opposite") || subs.some(([x, y]) => NEGATION.test(x) !== NEGATION.test(y))) return "opposite";
    // The same words in another order: "of glue on paper" and "of paper on glue".
    return ka !== kb && wa.slice().sort().join(" ") === wb.slice().sort().join(" ") ? "opposite" : "";
}

// For a caller that has no second title, only a printed reference with the title `title` found whole in it (lib/ref-match.ts).

const BEFORE = new RegExp("(?<!\\p{Ll}\\s)(?<!\\p{L})(?:" + NOTICES.map(([, w]) => w).join("|") + "|commentary|closure|rectificatif|review(?= of(?: |$)))(?:\\s+(?:to|on|of|for|sur|au|aux|a|zu|zum|zur|auf))?(?:\\s+(?:the\\s+)?(?:material|information|data|comments?|commentaire|paper|article|letter)(?:\\s+(?:on|by|to|for|sur))?)?\\s*[:.]?\\s*['\"(]*\\s*$"
    + "|(?<!\\p{L})(?:errat\\p{L}*|corrigend\\p{L}*|addend\\p{L}*|retraction)\\s*[:(][^\"']{0,80}['\"]\\s*$|(?<!\\p{L})(?:repl(?:y|ies)|comments?|response|reponse|commentaire)\\s+(?:to|on|a|au|sur)\\s(?:[^.\"']|(?<=\\bal)\\.){0,80}['\":]\\s*$", "iu");
/** A heading of the list before the entry: "Discussion. J. Pell, ...". */
const HEADING = /(?:comments?|discussion|review)\.\s*$/i;

/** What the text `before` the place where `title` stands whole says against it: "notice" ("Erratum: ", "Reply to comment on “"), "opposite"
 *  for a prefix of its first word ("un|stable", "non-|linear"), "" for nothing. */
export function wvTitleBefore(before: string, title: string): "" | "notice" | "opposite" {
    const t = String(before || "").slice(-200), b = plain(t);
    if (!wvTitleNotice(title) && BEFORE.test(b) && !HEADING.test(b)) return "notice";
    const m = /(?<![\p{L}\d])(\p{L}{1,5})(-?)$/u.exec(b);
    // A space before the title is no part of a word; a capital starts a word glued to the one before.
    if (!m || (/\s$/.test(t) && !m[2] && !/^non$/i.test(m[1])) || !PREFIX.test(m[1].toLowerCase())) return "";
    return (m[2] ? /^(?:non|un|anti|sub|super|hypo|hyper|micro|macro|nano|semi|quasi|multi|pre)$/i.test(m[1]) : /^non$/i.test(m[1]) || (m[1].length > 1 && /^\s*\p{Ll}/u.test(title))) ? "opposite" : "";
}

/** What closes a title and opens what comes next. */
const NEXT = "^(?:['\"]|[-,.:;(\\[]|\\s){0,8}";
const AFTER = new RegExp("^['\"]?\\s*[:.,(\\[-]+['\"]?\\s*" + WHOSE + "(?:(?:" + NOTICES.filter(([k]) => k !== "supplement").map(([, w]) => w).join("|") + ")(?!\\p{L})\\s*(?:[:.,;)\\]'\"]|to\\b|$)|supplement(?:ary|al)? (?:material|information|data)|supplement\\p{L}*\\s*[:)\\]])", "iu");
/** "Part B Eng." and "Pt. 1 of J. Phys." are the journal's. "2. Aufl." is an edition. A higher number alone is a series': "9. Walter de Gruyter". */
const AFTER_PART = new RegExp(NEXT + "(?:(?:part|pt|teil|parte|partie)\\.?\\s*(?:(?:\\d{1,2}|[ivxl]{1,5}|two|three|four|five|six)(?![\\p{L}\\d]|\\s+of\\s)|[b-h](?=\\s*(?:[.,:;)'\"]|$)))"
    + "|(?:second|third|fourth|zweiter|deuxieme|seconde?|segunda|\\d(?:e|nd|rd|th|\\.)) (?:part|teil|partie|parte)(?!\\p{L}))|^['\"]?\\s*[.:]\\s+[2-4]\\.\\s+(?!Aufl|Ausg|[Ee]d)\\p{Lu}\\p{Ll}{3}", "iu");
const AFTER_ROMAN = /^['"]?\s*[-,.:;(]*\s*(?:II|III|IV|VI|VII|VIII|IX|XI|XII|XIII)(?=\s*(?:[.,:;)'"-]|$))/u;
/** Another kind of document under the same title, by the same author often: another work (the master, 2026-12-27). "Software: Practice and
 *  Experience" is a journal. */
const KIND = new RegExp(NEXT + "(?:(?:unpublished|doctoral|master(?:'?s)?|bachelor(?:'?s)?|phd|these de|tese de|tesis)\\s+)*(?:(?:ph\\.? ?d\\.?|d\\.?phil|m\\.? ?sc|b\\.? ?sc|thes[ei]s|these|tesis|tesi|tese|dissertation|dissertacao|diss\\.|diplom\\p{L}*|doktorarbeit|masterarbeit|bachelorarbeit|habilitation|memoire)(?!\\p{L}|\\s+eleven)"
    + "|(?:poster|talk|slides?|seminar|keynote|video|presentation|software|data ?set|patent|blog|press release)\\s*(?:[.,;)\\]'\"]|$|(?:at|in|for|given|held|presented|presentation|session|post)(?!\\p{L})))", "iu");

/** What the text `after` the place where `title` stands whole says against it: "notice" ("(Erratum)", ": Reply"), "part" ("Part 2", " II."), "kind"
 *  ("PhD thesis", "Poster"), "" for nothing. A bare number is often a volume: nothing. */
export function wvTitleAfter(after: string, title: string): "" | "notice" | "part" | "kind" {
    const t = plain(String(after || "").slice(0, 200));
    if (!wvTitleNotice(title) && AFTER.test(t)) return "notice";
    if (KIND.test(t)) return "kind";
    if (part(plain(String(title || ""))).n) return "";
    return AFTER_PART.test(t) || AFTER_ROMAN.test(t) ? "part" : "";
}
