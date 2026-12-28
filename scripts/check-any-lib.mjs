// The lexer of the `any` ratchet (scripts/check-any.mjs): pure, no Node module, so the unit test
// (test/unit/check-any.unit.ts) can import it. The rules are documented in check-any.mjs.

// An `any` counts when the token before it puts it in a type position:
//   `:` (`x: any`, `x?: any`, `(): any`), `as`, `<` (`Array<any>`, `Map<any, ...>`, `<any>x`),
//   `=>` (`() => any`), a single `|` or `&` (`T | any`; `||`/`&&` are values), `keyof`, `extends`,
//   and `,` or `[` (`Record<string, any>`, `[any, string]`) unless `=` or `:` follows (`let a, any = 0`,
//   `{ b, any: 1 }`: a variable or a key named `any`).
// Never followed by a word character, `.` or `(`: `anything`, `any.get()`, `any()` are values.
// Known limits (a variable named `any` in these spots counts too): `x < any`, `c ? y : any`,
// `[a, any] = arr`, `f(a, any)`. None in src/ when this was written.
export const ANY_RE = /(?::|<|=>|(?<![|&])[|&](?![|&]))\s*any(?![\w$.(])|\b(?:as|keyof|extends)\s+any(?![\w$.(])|[,[]\s*any(?![\w$.(])(?!\s*[=:])/g;

const REGEX_AFTER_WORD = new Set(["return", "typeof", "instanceof", "in", "of", "new", "delete", "void",
    "throw", "case", "do", "else", "yield", "await"]);
const REGEX_AFTER_PUNCT = new Set("([{,;:=!&|?+-*%<>~^".split("").map((ch) => ch.charCodeAt(0)));

const isIdent = (k) => (k >= 97 && k <= 122) || (k >= 65 && k <= 90) || (k >= 48 && k <= 57) || k === 95 || k === 36;
const isSpace = (k) => k === 32 || k === 9 || k === 10 || k === 13;
const blank = (s, fill = " ") => s.replace(/[^\n]/g, fill);

/** `src` with comments, strings, template text and regex literals replaced by spaces (newlines kept, every
 *  offset too). `lit`: another character for the literals, for a reader that must tell them from nothing
 *  (check-ignored-lib.mjs). */
export function stripNonCode(src, lit = " ") {
    const out = [];
    const n = src.length;
    let i = 0, seg = 0;     // seg: start of the code run not yet copied to `out`
    let last = 0;           // char code of the last significant code character (0: none yet)
    let lastWord = "";      // the identifier that ended at `last`, if any
    const tmplDepth = [];   // brace depth at each open `${` of a template literal
    let braces = 0;
    const skip = (e, fill = lit) => { out.push(src.slice(seg, i), blank(src.slice(i, e), fill)); i = seg = e; };
    while (i < n) {
        const c = src.charCodeAt(i), d = src.charCodeAt(i + 1);
        if (c === 47 && d === 47) {                                   // line comment
            const j = src.indexOf("\n", i);
            skip(j < 0 ? n : j, " "); continue;
        }
        if (c === 47 && d === 42) {                                   // block comment
            const j = src.indexOf("*/", i + 2);
            skip(j < 0 ? n : j + 2, " "); continue;
        }
        if (c === 39 || c === 34) {                                   // '...' "..."
            let j = i + 1;
            while (j < n) { const x = src.charCodeAt(j); if (x === c || x === 10) break; j += x === 92 ? 2 : 1; }
            skip(Math.min(j + 1, n)); last = 97; lastWord = ""; continue;
        }
        if (c === 96 || (c === 125 && tmplDepth.length && tmplDepth[tmplDepth.length - 1] === braces)) {
            // template text: from the backtick (or the `}` closing a `${`) to the closing backtick or a `${`
            if (c === 125) tmplDepth.pop();
            let j = i + 1;
            while (j < n) {
                const x = src.charCodeAt(j);
                if (x === 96 || (x === 36 && src.charCodeAt(j + 1) === 123)) break;
                j += x === 92 ? 2 : 1;
            }
            if (j < n && src.charCodeAt(j) === 36) { tmplDepth.push(braces); skip(j + 2); last = 40; lastWord = ""; continue; }
            skip(Math.min(j + 1, n)); last = 97; lastWord = ""; continue;
        }
        if (c === 47 && (last === 0 || REGEX_AFTER_PUNCT.has(last) || REGEX_AFTER_WORD.has(lastWord))) {
            let j = i + 1, inClass = false;
            while (j < n) {
                const x = src.charCodeAt(j);
                if (x === 10) break;
                if (x === 92) { j += 2; continue; }
                if (x === 91) inClass = true;
                else if (x === 93) inClass = false;
                else if (x === 47 && !inClass) break;
                j++;
            }
            if (j < n && src.charCodeAt(j) === 47) {                  // a regex literal, flags included
                j++;
                while (j < n && isIdent(src.charCodeAt(j))) j++;
                skip(j); last = 97; lastWord = ""; continue;
            }
            // no closing slash on the line: a division after all
        }
        if (isIdent(c)) {
            let j = i + 1;
            while (j < n && isIdent(src.charCodeAt(j))) j++;
            lastWord = src.slice(i, j); last = 97; i = j; continue;
        }
        if (c === 123) braces++;
        else if (c === 125) braces--;
        if (!isSpace(c)) { last = c; lastWord = ""; }
        i++;
    }
    out.push(src.slice(seg));
    return out.join("");
}

/** The explicit `any` in one file's text. */
export function countAny(text) {
    const m = stripNonCode(text).match(ANY_RE);
    return m ? m.length : 0;
}
