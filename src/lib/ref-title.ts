// The title a reference prints, read from its text alone. Pure; the matcher (ref-match.ts) and the web side (ref-web.ts)
// both ask it.
import { WHITE_CHARS, wvTrimTrailing } from "./text";

/** The entry without its number ("[12]", "(12)", "12.", AIP's "12"
 *  glued to the first initial) and with its spaces collapsed. */
export function wvRefWebBare(text: unknown): string {
    return (typeof text === "string" || typeof text === "number" ? String(text) : "").replace(/\s+/g, " ").trim()
        .replace(/^(?:\[\s*\d{1,4}\s*\]|\(\s*\d{1,4}\s*\)|\d{1,4}[.)](?=\s|\p{L})|\d{1,3}(?=\s+\p{Lu}|\p{Lu}))\s*/u, "");
}

/** Words of two letters or more ("Nature 400:12-15" has one: not a title). */
export function wvRefWords(s: string): number {
    return (s.match(/\p{L}{2,}/gu) || []).length;
}

/** The entry's title, when its style shows where it is; "" otherwise:
 *  - in quotes ("..." or “...”: AIP, APS with titles, IEEE);
 *  - after the year, "(2001). Title." / "2001. Title." / "2001 Title." (APA,
 *    Elsevier, JFM);
 *  - after the authors, "Smith J, Jones AB. Title." (Vancouver).
 *  Three words at least. */
export function wvRefWebTitle(text: unknown): string {
    const t = wvRefWebBare(text);
    const ok = (s: string) => { const x = wvTrimTrailing(s, WHITE_CHARS + ".,;:").trim(); return wvRefWords(x) >= 3 ? x : ""; };
    let m = t.match(/[“"]\s*([^”"]{12,300}?)\s*[”"]/u);
    if (m && ok(m[1])) return ok(m[1]);
    m = t.match(/(?<!\d)(?:1[6-9]|20)\d\d[a-z]?\)?[.,:]?\s+(\p{Lu}[^.?!]{11,300}[.?!])/u);
    if (m && ok(m[1])) return ok(m[1]);
    m = t.match(/^(?:\p{Lu}[\p{L}'’-]+(?:\s\p{Lu}[\p{L}'’-]+)?\s\p{Lu}{1,3},\s*){0,12}\p{Lu}[\p{L}'’-]+(?:\s\p{Lu}[\p{L}'’-]+)?\s\p{Lu}{1,3}(?:,\s*et\s+al)?\.\s+([^.?!]{12,300}[.?!])/u);
    if (m && ok(m[1])) return ok(m[1]);
    return "";
}
