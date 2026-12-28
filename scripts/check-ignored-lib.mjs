// The counter of the ignored-errors ratchet (scripts/check-ignored.mjs): pure, no Node module, so the unit
// test (test/unit/check-ignored.unit.ts) can import it. The rules are documented in check-ignored.mjs.
import { stripNonCode } from "./check-any-lib.mjs";

/** What stands for a string, a template's text or a regular expression in the stripped source. */
const LIT = "\u0001";
/** A block that does nothing with the error: empty, `;`, `void e;`, `e;`, a bare `return` / `continue` / `break`. */
const NOTHING_RE = /^(?:\s|;|(?:void\s+)?(?!return\b|continue\b|break\b|throw\b|debugger\b)[\w$]+\s*(?:;|$)|return(?:\s+(?:undefined|void\s+[\w$]+))?\s*(?:;|$)|(?:continue|break)\b[ \t]*[\w$]*\s*(?:;|$))*$/;
/** A value written as it is: what a promise's `.catch(() => null)` answers instead of the error. */
const VALUE_RE = new RegExp(`^(?:void\\s+[\\w$]+|undefined|null|true|false|-?\\d[\\w.]*|${LIT}+|\\[\\s*\\]|\\(\\s*\\{\\s*\\}\\s*\\))$`);
const NOOP_RE = /^(?:[\w$]+\.)*_?(?:no-?op|noOp|nothing|ignore)$/;
/** Read for its effect on the layout, and synchronous: no promise dropped. */
const LAYOUT_RE = /\.\s*(?:getBoundingClientRect|getClientRects|getComputedStyle|getPropertyValue)\s*$/;
/** The reason, in a comment: `ignored:` and a few words. */
const REASON_RE = /(?:\/\/|\/\*|^\s*\*).*?\bignored:\s*[^\s*]+\s+[^\s*]+/;
const COMMENT_LINE_RE = /^\s*(?:\/\/|\*|\/\*)/;
const CLOSE = { "(": ")", "[": "]", "{": "}" };

/** The offset just after the bracket that closes the one at `i`; -1 when none does. */
function after(code, i) {
    const open = [];
    for (let k = i; k < code.length; k++) {
        const c = code[k];
        if (CLOSE[c]) open.push(CLOSE[c]);
        else if (c === ")" || c === "]" || c === "}") { if (open.pop() !== c) return -1; if (!open.length) return k + 1; }
    }
    return -1;
}

/** The arguments between the brackets `a` .. `b` (both included), without a last empty one. */
function args(code, a, b) {
    const out = [];
    let from = a + 1;
    for (let k = a + 1; k < b - 1; k++) {
        if (CLOSE[code[k]]) { const e = after(code, k); if (e < 0) break; k = e - 1; }
        else if (code[k] === ",") { out.push(code.slice(from, k)); from = k + 1; }
    }
    out.push(code.slice(from, b - 1));
    if (!out[out.length - 1].trim()) out.pop();
    return out.map((s) => s.trim());
}

/** Whether the handler `f` (a promise's `.catch`) drops the error: does nothing, or answers a written value. */
function drops(f) {
    if (NOOP_RE.test(f)) return true;
    let body = "";
    const arrow = /^(?:async\s*)?(?:\([^()]*\)|[\w$]+)\s*(?::\s*[\w$<>[\]|. ]+?)?\s*=>\s*/.exec(f);
    if (arrow) body = f.slice(arrow[0].length);
    else {
        const fn = /^(?:async\s+)?function\s*[\w$]*\s*\([^()]*\)\s*(?::\s*[\w$<>[\]|. ]+?)?\s*(?=\{)/.exec(f);
        if (!fn) return false;
        body = f.slice(fn[0].length);
    }
    body = body.trim();
    if (body[0] !== "{") return VALUE_RE.test(body);
    if (after(body, 0) !== body.length) return false;
    const inner = body.slice(1, -1).trim(), one = /^return\s+([^;]+?)\s*;?$/.exec(inner);
    return NOTHING_RE.test(inner) || (!!one && VALUE_RE.test(one[1]));
}

/** What `void` at `i` (just after the word) is applied to: null when it is no call on this line. */
function dropped(code, i) {
    let k = i;
    while (code[k] === " " || code[k] === "\t") k++;
    const start = k;
    if (code[k] === "(") { k = after(code, k); if (k < 0) return null; }
    else {
        const w = /^(?:await\s+)?[\w$]+/.exec(code.slice(k, k + 200));
        if (!w || /^(?:new|typeof|await|delete|0)\b/.test(w[0])) return null;
        k += w[0].length;
    }
    let calls = 0, last = null;
    for (;;) {
        let j = k;
        while (/\s/.test(code[j] || "")) j++;
        const m = /^(?:!|\?\.(?=[(\[])|\??\.\s*#?[\w$]+)/.exec(code.slice(j, j + 200));
        if (m) { k = j + m[0].length; continue; }
        // A call or an index goes on on the same line; type arguments before a call.
        const t = /^[ \t]*(?:<[\w$<>[\]|,. ]+>)?(?=[(\[])/.exec(code.slice(k, k + 200));
        if (!t) break;
        const a = k + t[0].length, e = after(code, a);
        if (e < 0) return null;
        if (code[a] === "(") {
            calls++;
            const name = /\.\s*([\w$]+)\s*$/.exec(code.slice(start, a - (t[0].trim() ? t[0].trimStart().length : 0)));
            // `.finally` hands the error on: what was there before it still says.
            if (!name || name[1] !== "finally") last = { name: name ? name[1] : "", a, e, before: code.slice(start, a) };
        }
        k = e;
    }
    if (!calls || (last && (LAYOUT_RE.test(last.before) || /^getComputedStyle\s*$/.test(last.before)))) return null;
    // Its errors have a handler: counted there when that one drops them.
    if (last && (last.name === "catch" || (last.name === "then" && args(code, last.a, last.e).length > 1))) return null;
    return { end: k };
}

/**
 * The errors a source text ignores completely, without a reason: `{ kind, line }`, in order.
 * `kind`: "catch" (a try's block), "promise" (`.catch`, the second function of `.then`), "void".
 */
export function ignoredErrors(text) {
    const src = String(text), code = stripNonCode(src, LIT), lines = src.split("\n"), found = [];
    const starts = [0];
    for (let i = src.indexOf("\n"); i >= 0; i = src.indexOf("\n", i + 1)) starts.push(i + 1);
    const lineOf = (o) => { let a = 0, b = starts.length; while (b - a > 1) { const m = (a + b) >> 1; if (starts[m] <= o) a = m; else b = m; } return a; };
    /** Says why: on a line of `from` .. `to`, or on the comment line just above. */
    const says = (from, to) => {
        const a = lineOf(from), b = lineOf(to);
        for (let l = a; l <= b; l++) if (REASON_RE.test(lines[l])) return true;
        for (let l = a - 1; l >= 0 && COMMENT_LINE_RE.test(lines[l]); l--) if (REASON_RE.test(lines[l])) return true;
        return false;
    };
    const add = (kind, from, to) => { if (!says(from, to)) found.push({ kind, line: lineOf(from) + 1, at: from }); };

    for (const m of code.matchAll(/(?<![\w$.])catch\s*(?:\([^)]*\)\s*)?(?=\{)/g)) {
        const a = m.index + m[0].length, e = after(code, a);
        if (e > 0 && NOTHING_RE.test(code.slice(a + 1, e - 1))) add("catch", m.index, e - 1);
    }
    for (const m of code.matchAll(/\.\s*(catch|then)\s*(?=\()/g)) {
        const a = m.index + m[0].length, e = after(code, a);
        if (e < 0) continue;
        const list = args(code, a, e), f = m[1] === "catch" ? list[0] : list[1];
        if (f && drops(f)) add("promise", m.index, e - 1);
    }
    for (const m of code.matchAll(/(?<![\w$.:|&<])void(?![\w$])/g)) {
        const v = dropped(code, m.index + 4);
        if (v) add("void", m.index, m.index);
    }
    return found.sort((x, y) => x.at - y.at).map(({ kind, line }) => ({ kind, line }));
}

/**
 * A run against the baseline (null: none yet), each `{ total, files: { "src/...": n } }`.
 * `up` / `down`: the files whose count changed, as printable lines; `raised`: the total goes up; `moved`: a
 * file goes up though the total does not.
 */
export function judge(base, now) {
    const up = [], down = [];
    if (!base) return { up, down, raised: false, moved: false };
    for (const f of [...new Set([...Object.keys(base.files), ...Object.keys(now.files)])].sort()) {
        const a = base.files[f] || 0, b = now.files[f] || 0;
        if (b > a) up.push(`  ${f}: ${a} -> ${b} (+${b - a})`);
        else if (b < a) down.push(`  ${f}: ${a} -> ${b} (-${a - b})`);
    }
    const raised = now.total > base.total;
    return { up, down, raised, moved: !raised && up.length > 0 };
}
