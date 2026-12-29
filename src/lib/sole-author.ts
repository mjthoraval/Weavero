// The first name of a bibliography entry whose title follows it without a comma ("Brenner MP. Drops in
// jars"): where the name ends, and what can be a word of a name at all. Used by cite-find.ts (authorsOf),
// which it came from when that file grew past its size (refsall357, 2026-12-27). Pure: no Zotero, no DOM
// (test/unit/cite-find.unit.ts, "a sole author").
import { PARTICLES } from "./cite-zones";

// An initial's capital may carry combining marks: the text layer keeps "É" decomposed (E +
// U+0301), and an OCR'd one puts the mark after the stop ("O.̈"). Without them "REYSSAT, É. &
// QUÉRÉ, D." read as three authors and every "Reyssat & Quéré (2006)" was refused (cite1 F1,
// 2026-12-19: 10 entries in 9 of 587 papers).
export const INITIAL = /^(?:(?:\p{Lu}\p{M}*\.\p{M}*\s?[-‐]?)+|\p{Lu}\p{M}*\.?\p{M}*|\p{Lu}\p{M}*\.?[-‐]\p{Lu}\p{M}*\.?\p{M}*)$/u;
export const NAME_SUFFIX = /^(?:Jr|Sr|Jnr|II|III|IV)\.?$/;

/** Can `w` be a word of a surname: capitalised, a particle, "deMello", "d'Alembert". */
export function nameish(w: string): boolean {
    if (w.endsWith(".")) return false;
    if (/^\p{Lu}/u.test(w)) return true;
    if (PARTICLES.has(w.toLowerCase())) return true;
    return /^\p{Ll}{1,4}\p{Lu}/u.test(w) || /^\p{Ll}+['’-]\p{Lu}/u.test(w);
}

/** The surname's words when an entry opens with a sole author without a comma, its title in
 *  the same segment: "Brenner MP. Drops in jars", "Brenner M. Numerical models". One initial
 *  may be a middle one ("Robert D. Moser", "Ronald A. DeVore. Chapter"), so there the title
 *  must show itself by a small word -- but "Brenner M. et Keller J." and "BrennerMP Keller J."
 *  are two. Or by its stop, behind two words or more (titleStop) -- not where an "et al." was
 *  taken out ("Robert D. Moser et al. Icing of roofs."). Read into the title, such an entry had no
 *  author, or "brennerdropsimpact" (220 entries of 587 papers, 2026-12-25). */
export function soleAuthor(seg: string, titles: boolean): string[] | null {
    const s = seg.trim();
    return soleBefore(s, GLUED_INITIALS.exec(s), titles, false) || soleBefore(s, DOTTED_INITIALS.exec(s), titles, true);
}

/** "Brenner MP. Drops in"; "Reyssat É." with its accent apart. */
const GLUED_INITIALS = /^((?:\S+\s+){1,3})(\p{Lu}\p{M}*(?:[-‐]?\p{Lu}\p{M}*){0,2})[.:]\p{M}*\s+(\S+)(?:\s+(\S+))?/u;
/** "Orvan M.P. Drops in", "Orvan M. P. Drops in": middle ones at times ("Robert D. M. Moser"), so only before a
 *  title that shows itself by a small word, and not where another author follows ("Orvan M. P. og Keller J.", "Moser et Jon Keller"). */
const DOTTED_INITIALS = /^((?:\S+\s+){1,3}?)(\p{Lu}\p{M}*(?:\.\s?[-‐]?\p{Lu}\p{M}*){1,2})\.\p{M}*\s+(\S+)(?:\s+(\S+))?/u;

/** What joins two authors. */
const ANOTHER = /^(?:&|and|et|e|y|i|a|og|och|und|en|és|ja|ve|avec|con|with|и)$/;

/** soleAuthor for one way of writing the initials, found as `m` in `seg`. */
function soleBefore(seg: string, m: RegExpExecArray | null, titles: boolean, dotted: boolean): string[] | null {
    if (!m) return null;
    const ws = m[1].trim().split(/\s+/);
    if (!ws.every((w) => nameish(w) && !INITIAL.test(w) && !/\p{Ll}\p{Lu}+$/u.test(w)) || !/\p{Ll}/u.test(ws[ws.length - 1]) || NAME_SUFFIX.test(m[2]) || /^(?:et|e|y)$/.test(m[3])) return null;
    const small = (w: string | undefined) => !!w && /^\p{Ll}/u.test(w) && !nameish(w);
    if (dotted && (ANOTHER.test(m[3]) || ANOTHER.test(m[4] || "") || /^(?:eds?|editors?|hrsg|dir|transl\p{L}*)\.?$/iu.test(m[4] || ""))) return null;
    if ((dotted || m[2].replace(/\p{M}/gu, "").length === 1) && !small(m[3]) && !(/[\p{L}\d]$/u.test(m[3]) && small(m[4])) && !(titles && !dotted && titleStop(seg.slice(m[1].length + m[2].length + 1).replace(/^\p{M}+/u, "").trim()))) return null;
    return ws;
}

/** Does `s` open with a title of two words or more up to its stop, and go on after it with a word: "Quiet Icing.
 *  Oslo: Pelt Verlag"? A name's words end so too ("Moser. Icing"), but alone, or after a particle ("Van Dyke. Icing"). */
function titleStop(s: string): boolean {
    const ws = s.split(/\s+/, 14), end = ws.findIndex((w) => /[.?!]$/.test(w));
    return end > 0 && ws.slice(end + 1).some((w) => /\p{Ll}{2}/u.test(w) && !NAME_SUFFIX.test(w)) && !PARTICLES.has(ws[0].toLowerCase()) && /\p{Ll}{2}[.?!]$/u.test(ws[end]) && !NAME_SUFFIX.test(ws[end]);
}
