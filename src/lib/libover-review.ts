// Is a journal article a review? Zotero has no field for it. Two signs that need no network: its title calls it one ("...: a review"), or its journal
// is one of reviews. They are signs, not facts: each paper says which of them it has (WV_LO_FLAG.revTitle, .revJournal), and a review whose
// title and journal say nothing is not found.
//
// "Physical Review" and the others of its family are journals of articles: a singular "Review" in a journal's name says nothing ("Review of
// Scientific Instruments", "SIAM Review"), a plural one does ("Chemical Reviews").

import { wvPpFold } from "./people-record";

/** Not the article itself: a word on another one, or from the editors. */
const ABOUT = /^(editorial|erratum|errata|corrigend\w*|corrections?|retraction|repl(?:y|ies)|comments? on|response to|acknowledge?ments?|book reviews?|foreword|preface)\b/;
/** Before "review", with nothing but a space between ("design: review" is one): another kind of review, or the verb. After it: what is said of reviewing. */
const NOT_BEFORE = /(?:^|[^\p{L}])(?:physical|peer|book|law|weather|performance|code|design|under|to|we|for|editorial)\s+$/u, NOT_AFTER = /^(?:process|processing|panel|board|changes|is|letters?|fluids|system)\b|^of ["“«']/;
/** \b knows no letter with an accent: such a word begins after no letter. */
const OTHERS = /\b(?:une|courte|br[eè]ve) revue\b|\brevue (?:bibliographique|critique|de la litt[eé]rature)\b|(?:^|[^\p{L}])übersichts(?:artikel|arbeit)(?:$|[^\p{L}])|\buna revisi[oó]n\b|\brevisi[oó]n (?:bibliogr[aá]fica|sistem[aá]tica|de la literatura)\b|\buna rassegna\b|(?:^|[^\p{L}])обзор(?:$|[^\p{L}])|综述|評述|评述/u;

/** An editorial, an erratum, a reply: no review, whatever its journal. */
export const wvLoAbout = (title: string): boolean => ABOUT.test(title.trim().toLowerCase());
/** Does the title call the article a review? */
export function wvLoReviewTitle(title: string): boolean {
    if (!/review|revue|revisi|rassegna|bersicht|обзор|综述|[評评]述/i.test(title)) return false;
    const t = title.normalize("NFC").toLowerCase().replace(/\s+/g, " ").trim();
    if (ABOUT.test(t)) return false;
    if (OTHERS.test(t)) return true;
    for (const m of t.matchAll(/(^|[^\p{L}])(reviews?)(?![\p{L}'’])/gu)) {
        const from = m.index + m[1].length, after = t.slice(from + m[2].length).replace(/^\s+/, "");
        if (NOT_BEFORE.test(t.slice(0, from)) || NOT_AFTER.test(after)) continue;
        // "Reviews" are many: of a title it says what it is at its beginning alone.
        if (m[2] === "reviews" && from) continue;
        return true;
    }
    return false;
}

const PLURAL = /\breviews\b/, NOT_PLURAL = /\b(?:physical|mathematical|book|law|biophysical) reviews\b/;
/** Journals of reviews whose name does not say so. */
const NAMED = new RegExp("^(?:the )?(?:" + [
    "annual reviews? (?:of|in)", "expert reviews? (?:of|in)", "current opinions? in", "(?:trac )?trends in (?!.*research)", "reports on progress in", "physics reports$", "surface science reports$", "materials science and engineering:? r",
    "progress in (?:aerospace sciences|biophysics|energy and combustion science|materials science|neurobiology|optics|particle and nuclear physics|polymer science|quantum electronics|retinal|solid state chemistry|surface science)",
    "advances in (?:applied mechanics|chemical physics|colloid and interface science|heat transfer|physics$)", "wiley interdisciplinary reviews",
].join("|") + ")");

/** Is it a journal of reviews? */
export function wvLoReviewJournal(name: string): boolean {
    if (!name) return false;
    const f = wvPpFold(name.replace(/&(?:amp;)?/g, " and ")).replace(/[^\p{L}\p{N}:]+/gu, " ").trim();
    return NAMED.test(f) || (PLURAL.test(f) && !NOT_PLURAL.test(f));
}
