// The issue of a paper, as its line in a list says it: never a date (MJT 2026-12-26 14:50, "No need for the full date":
// "143 (October 2021), 103740", the Issue field as Elsevier's import fills it). The item's field stays as it is. Pure.

const alt = (s: string): string => "(?:" + s.trim().split(/\s+/).sort((a, b) => b.length - a.length).join("|") + ")";
// Weavero's six languages, whole and shortened, small letters without their accents. "May" alone is a month too: in the
// test library's 12,253 issues, "May" stands twice, beside "April", "June" and "July", and is never a word of its own.
const MONTH = alt(`january february march april may june july august september october november december
    jan feb mar apr jun jul aug sep sept oct nov dec
    januar jänner janner februar marz mai juni juli oktober dezember okt dez mrz
    enero febrero marzo abril mayo junio julio agosto septiembre setiembre octubre noviembre diciembre ene abr ago dic
    janvier fevrier mars avril juin juillet aout septembre octobre novembre decembre janv fevr fev avr juil
    gennaio febbraio aprile maggio giugno luglio settembre ottobre dicembre gen mag giu lug sett ott`);
const SEASON = alt(`spring summer autumn fall winter fruhling fruhjahr sommer herbst primavera verano otono invierno
    printemps ete automne hiver autunno inverno`);
/** Words of other things as well ("Set 3", "Estate"): a date only with a year. */
const WITH_YEAR = alt("set estate");
const YEAR = "(?:1[5-9]|20)\\d\\d", DAY = "(?:0?[1-9]|[12]\\d|3[01])(?:st|nd|rd|th|er|o)?", JOIN = "\\s*(?:[-/&+,\\u2010-\\u2015]|to|and|bis|und|a|y|e|et|au|al)\\s*";
const OF = "(?:\\s+(?:de|del|di|of))?", GAP = "[\\s.,]*", DAYS = "(?:" + DAY + "(?:" + JOIN + DAY + ")?\\.?" + OF + "\\s*)?";
const unit = (word: string): string => DAYS + word + "\\.?(?:" + OF + "\\s*" + DAY + "(?:" + JOIN + DAY + ")?(?!\\d))?";
const dated = (word: string, year: string): string => unit(word) + "(?:" + OF + GAP + YEAR + "(?:" + JOIN + "(?:" + YEAR + "|\\d\\d))?)" + year;
const one = "(?:" + dated("(?:" + MONTH + "|" + SEASON + ")", "?") + "|" + dated(WITH_YEAR, "") + "|" + YEAR + GAP + unit("(?:" + MONTH + "|" + SEASON + ")") + ")";
const WORDS = new RegExp("^" + one + "(?:" + JOIN + one + ")*$");
/** "2021-10", "2021/10/15", "15.03.2019". Not "2021/3", an issue by its year. */
const FIGURES = new RegExp("^(?:" + YEAR + "([-/.])(?:0[1-9]|1[0-2])(?:\\1(?:0[1-9]|[12]\\d|3[01]))?|\\d{1,2}([-/.])\\d{1,2}\\2" + YEAR + ")$");
const CJK_MONTH = "(?:\\d{1,2}|[一二三四五六七八九十]{1,2})月(?:\\d{1,2}[日号])?", CJK_SEASON = "[春夏秋冬][季天]?";
const CJK_ONE = "(?:" + YEAR + "年?)?(?:" + CJK_MONTH + "|" + CJK_SEASON + ")", CJK_JOIN = "(?:[-/~、至到\\u2010-\\u2015])";
const CJK = new RegExp("^(?:" + YEAR + "年|(?:" + CJK_ONE + "|(?:" + YEAR + "年)?\\d{1,2}(?=" + CJK_JOIN + "))(?:" + CJK_JOIN + CJK_ONE + ")*)$");
const YEARS = new RegExp("^(" + YEAR + ")(?:\\s*[-/\\u2010-\\u2015]\\s*(" + YEAR + "|\\d\\d))?$");
const TAIL = new RegExp("\\s(?=" + alt(MONTH.slice(3, -1).replace(/\|/g, " ") + " " + SEASON.slice(3, -1).replace(/\|/g, " ")) + "\\b.*" + YEAR + ")", "gi");

const plain = (s: string): string => s.normalize("NFKC").toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replace(/\s+/g, " ").trim();

/** Whether `s` says when, and nothing else. A bare year only when it is the paper's own, `year`. */
function isDate(s: string, year: string): boolean {
    const p = plain(s);
    if (WORDS.test(p) || FIGURES.test(p) || CJK.test(p.replace(/ /g, ""))) return true;
    const y = YEARS.exec(p);
    if (!y || !year) return false;
    const last = !y[2] ? y[1] : y[2].length === 4 ? y[2] : y[1].slice(0, 2) + y[2];
    return (y[1] === year || last === year) && Number(last) - Number(y[1]) >= 0 && Number(last) - Number(y[1]) <= 1;
}

/** `issue` without a date in it: "" for "October 2021", "4" for "4 (April 2020)" and for "(4)"; any other as written.
 *  `year`: the paper's. */
export function wvRefIssue(issue: string, year = ""): string {
    // Nearly every one is a number: nothing to read in it. One of many words is no date.
    if (/^\d{1,3}$/.test(issue) || issue.length > 80) return issue;
    const s = /^\([^()]*\)$/.test(issue) ? issue.slice(1, -1).trim() : issue;
    if (isDate(s, year)) return "";
    const cn = new RegExp("^" + YEAR + "年\\s*(第.+)$").exec(s);
    if (cn) return cn[1];
    // "4 (April 2020)", "4, April 2020", "October 2021 (4)".
    const m = /^(.+?)\s*\(([^()]+)\)$/.exec(s) || /^(.+?)\s*[,;:]\s*([^,;:]+)$/.exec(s);
    if (m) {
        if (isDate(m[2], year)) return m[1];
        if (isDate(m[1], year)) return m[2];
    }
    // "Special Issue October 2021".
    for (const t of s.matchAll(TAIL)) if (isDate(s.slice(t.index), year)) return s.slice(0, t.index).replace(/[\s,;:]+$/, "");
    return s;
}
