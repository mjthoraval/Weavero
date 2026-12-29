// @ts-nocheck -- a Node script; its unit test runs it as it is.
// Every regular expression of a TypeScript file, and the time each takes on texts made to be hard for it.
// A pattern that can read one text in many ways ("A. B." as one run of initials, or as two turns of the loop around
// it) can take three times as long for each author more, and Zotero's window waits for it (refslearn147, 2026-12-26).
// Used by test/unit/regex-times.unit.ts; by hand: node scripts/regex-times.mjs <file.ts>...
import { readFileSync } from "node:fs";
import { basename } from "node:path";
import vm from "node:vm";
import { parseSync } from "oxc-parser";

const walk = (n, f) => {
    if (!n || typeof n !== "object") return;
    if (Array.isArray(n)) { for (const x of n) walk(x, f); return; }
    if (n.type) f(n);
    for (const k in n) if (n[k] && typeof n[k] === "object") walk(n[k], f);
};

function parsed(file, text) {
    const { program, errors } = parseSync(basename(file), text);
    if (errors.length) throw new Error(file + ": " + errors[0].message);
    return program;
}

/** The constants of `program`, by name; a name given twice is not one. */
function constsOf(program, into = new Map()) {
    const seen = new Set();
    walk(program, (n) => {
        if (n.type !== "VariableDeclarator" || n.id.type !== "Identifier" || !n.init) return;
        if (seen.has(n.id.name)) into.delete(n.id.name); else into.set(n.id.name, n.init);
        seen.add(n.id.name);
    });
    return into;
}

/** The file's patterns, `{ line, source, flags }`; those made of parts that are not constants, of the file or of `others`
 *  (the files it takes some from), come in `unknown`. */
export function patternsOf(file, others = []) {
    const text = readFileSync(file, "utf8"), program = parsed(file, text), found = [], unknown = [];
    const consts = new Map();
    for (const o of others) for (const [k, v] of constsOf(parsed(o, readFileSync(o, "utf8")))) consts.set(k, v);
    for (const [k, v] of constsOf(program)) consts.set(k, v);
    const lineAt = (at) => text.slice(0, at).split("\n").length;
    /** The text an expression gives, or null. */
    const value = (n, depth = 0, given = null) => {
        if (!n || depth > 200) return null;
        const v = (x) => value(x, depth + 1, given);
        const named = (x) => (x.type === "Identifier" ? consts.get(x.name) : x);
        switch (n.type) {
            case "Literal": return n.regex ? null : String(n.value);
            case "TSAsExpression": case "ParenthesizedExpression": return v(n.expression);
            case "Identifier": if (given && given.has(n.name)) return given.get(n.name); return consts.has(n.name) ? v(consts.get(n.name)) : null;
            case "BinaryExpression": {
                if (n.operator !== "+") return null;
                const a = v(n.left), b = v(n.right);
                return a === null || b === null ? null : a + b;
            }
            case "TemplateLiteral": {
                const parts = n.quasis.flatMap((q, i) => (i < n.expressions.length ? [q.value.cooked, v(n.expressions[i])] : [q.value.cooked]));
                return parts.includes(null) ? null : parts.join("");
            }
            // Either way: the first is as good as the other here ("\\s+" or "\\s*").
            case "ConditionalExpression": return v(n.consequent);
            // String.raw`...`
            case "TaggedTemplateExpression": {
                if (text.slice(n.tag.start, n.tag.end) !== "String.raw" && !(n.tag.type === "MemberExpression" && n.tag.property.name === "raw")) return null;
                const parts = n.quasi.quasis.flatMap((q, i) => (i < n.quasi.expressions.length ? [q.value.raw, v(n.quasi.expressions[i])] : [q.value.raw]));
                return parts.includes(null) ? null : parts.join("");
            }
            case "MemberExpression": {
                if (n.computed || n.property.name !== "source") return null;
                const o = named(n.object);
                if (!o) return null;
                if (o.type === "Literal" && o.regex) return o.regex.pattern;
                return o.type === "NewExpression" && o.callee.name === "RegExp" ? v(o.arguments[0]) : null;
            }
            case "CallExpression": {
                // ["a", "b"].join("|")
                const c = n.callee;
                // A constant's arrow function of texts: CUE_OF("[Ss]", ...)
                const f = c.type === "Identifier" ? consts.get(c.name) : null;
                if (f && f.type === "ArrowFunctionExpression" && f.body.type !== "BlockStatement" && f.params.every((x) => x.type === "Identifier")) {
                    const args = n.arguments.map(v);
                    return args.includes(null) || args.length !== f.params.length ? null : value(f.body, depth + 1, new Map(f.params.map((x, i) => [x.name, args[i]])));
                }
                if (c.type !== "MemberExpression" || c.property.name !== "join") return null;
                const a = named(c.object), by = n.arguments.length ? v(n.arguments[0]) : ",";
                if (!a || a.type !== "ArrayExpression" || by === null) return null;
                const parts = a.elements.map(v);
                return parts.includes(null) ? null : parts.join(by);
            }
        }
        return null;
    };
    walk(program, (n) => {
        if (n.type === "Literal" && n.regex) found.push({ line: lineAt(n.start), source: n.regex.pattern, flags: n.regex.flags });
        else if ((n.type === "NewExpression" || n.type === "CallExpression") && n.callee.type === "Identifier" && n.callee.name === "RegExp") {
            const a = n.arguments[0], source = a && a.type === "Literal" && a.regex ? a.regex.pattern : value(a), flags = n.arguments.length > 1 ? value(n.arguments[1]) : "";
            if (source === null || flags === null) unknown.push({ line: lineAt(n.start), code: text.slice(n.start, n.end).slice(0, 160) });
            else found.push({ line: lineAt(n.start), source, flags });
        }
    });
    return { found, unknown };
}

const UNITS = ["Alder, A. B., ", "Alder, A. B.; ", "Alder A. B. ", "Alder A. B., ", "Alder AB, ", "Alder A, ", "A. B. Alder, ", "Alder Birch, A., ", "Alder, Amanda, ", "Alder, ", "Alder ", "ALDER, A. B.; ", "ALDER ",
    "van der Alder, A., ", "Alder-Birch, A.-B., ", "A. ", "A.", "A.-", "A", "Ab", "Ab ", "a", "ab ", "ab-", "a. ", "a, ", "and ", "& ", "al. ", "1", "1 ", "12 ", "1-", "1, ", "1.", "1. ", "(1) ", "[1] ", "[1], ", "[1]", "2001 ",
    "2001, ", "(2001) ", "12 (2001) ", "12, 34 (2001); ", " ", "\u00a0", "\n", "(", ")", "[", "]", "()", ".", ". ", ",", ", ", ";", "/", "/a", "-", "- ", "\u2013", "'", "\u201d", "\"a\" ", "II", "II ", "vol. 1 ", "p. 1 ", "land ", "land", "1and ", "1and", "De ", "De La ", "Du ", "pp. 1-2, ",
    "http://a.b/", "10.1000/a", "10.1000/", "\u738b", "\u738b ", "\u0416. ", "In: ", "no. ", "ed. ", "\u0301", "e\u0301",
    // A space before the separator too, "(0 , 1 , 0 ...": two optional spaces side by side read it in two ways (figout, 2026-12-28).
    "1 , ", "a , ", "1a , ", "A , ", "A1 , ", "1.1 , ", "1 - ", "1 \u2212 ", "a - ", "1 ; ", "1 . "];
// The ways to write a list of authors: a surname, what follows it, the initials or the given name, what follows them.
const mix = (...lists) => lists.reduce((out, l) => out.flatMap((a) => l.map((b) => a + b)), [""]);
const AFTER = [", ", "; ", " ", " & ", " and ", "/", ". ", ": ", ""];
const GIVEN = ["A.", "A. B.", "A.B.", "A", "AB", "A.-B.", "A. -B.", "Ada", "Ada B.", "A .", "\u738b"];
const AUTHORS = [...mix(["Alder"], [", ", " ", ""], GIVEN, AFTER), ...mix(GIVEN, [" ", ""], ["Alder"], AFTER)];
const AUTHORS_MORE = [...mix(["ALDER", "Alder-Birch", "Alder Birch", "van der Alder", "de Alder", "O\u2019Alder"], [", ", " "], GIVEN, AFTER), ...mix(GIVEN, [" "], ["ALDER", "Alder-Birch", "van der Alder"], AFTER)];
const AUTHOR_STARTS = ["", "[1] "];
const STARTS = ["", "Alder, A. B., ", "[1] ", "1 ", "(", "http://", "10.1000/", "Vol. ", "In: ", "p. "];
const ENDS = ["", "!", "(2020, March 4). Rain on roads.", "3 rain and", "J. Drops 12, 34 (2001). Accessed 2015.", "#a", " 1x", "\u0001"];

// Run apart with a time limit: a pattern of the bad kind would never come back.
const RUN = `
(() => {
    const all = /[gy]/.test(P.flags), rx = new RegExp(P.source, P.flags.replace(/[gy]/g, "") + (all ? "g" : ""));
    const one = (t) => {
        const t0 = now();
        rx.lastIndex = 0;
        if (!all) rx.exec(t);
        else for (let m, n = 0; n < 2000 && (m = rx.exec(t)); n++) if (m[0] === "") rx.lastIndex++;
        return now() - t0;
    };
    const best = (t) => { let b = one(t); for (let i = 0; i < 2 && b > FLOOR; i++) b = Math.min(b, one(t)); return b; };
    for (const [units, starts] of SETS) for (const u of units) for (const s of starts) for (const e of ENDS) {
        S.at = JSON.stringify([s, u, e]);
        // The longest first: when that is quick, the shorter ones are.
        for (let i = SIZES.length - 2; i >= 0; i--) {
            const long = best(s + u.repeat(SIZES[i + 1]) + e);
            if (long <= FLOOR) break;
            const short = best(s + u.repeat(SIZES[i]) + e);
            if (long > TIMES * short && long > S.worst) { S.worst = long; S.short = short; S.n = SIZES[i + 1]; S.where = S.at; }
            if (S.worst > 50) return;
        }
    }
})()`;

/** A group that repeats: without one no pattern reads the turns of a list of authors in several ways. */
const LOOP = /\)(?:[*+]|\{\d*,\d*\})/;

/** Where twice the length takes more than `times` the time, above `floor` ms: null when nowhere. `stopped`: over `limit` ms in all. */
export function worstOf(p, { sizes = [10, 20, 40], times = 6, floor = 3, limit = 20000, more = false } = {}) {
    const S = { at: "", worst: 0, short: 0, n: 0, where: "" };
    const box = vm.createContext({ P: p, S, SETS: [[UNITS, STARTS], ...(more || LOOP.test(p.source) ? [[AUTHORS, AUTHOR_STARTS]] : []), ...(more ? [[AUTHORS_MORE, AUTHOR_STARTS]] : [])], ENDS, SIZES: sizes, TIMES: times, FLOOR: floor, now: () => performance.now() });
    try { vm.runInContext(RUN, box, { timeout: limit }); }
    catch (e) {
        if (e && e.code === "ERR_SCRIPT_EXECUTION_TIMEOUT") return { stopped: true, where: S.at, ms: limit };
        throw e;
    }
    return S.worst ? { stopped: false, where: S.where, n: S.n, ms: S.worst, half: S.short } : null;
}

if (process.argv[1] && basename(process.argv[1]) === "regex-times.mjs" && process.argv.length > 2) {
    for (const f of process.argv.slice(2)) {
        const { found, unknown } = patternsOf(f, process.argv.slice(2)), t0 = performance.now();
        let bad = 0;
        for (const p of found) {
            const w = worstOf(p, { more: true });
            if (!w) continue;
            bad++;
            console.log(`${basename(f)}:${p.line} ${w.stopped ? "STOPPED after " + w.ms + " ms" : w.half.toFixed(1) + " -> " + w.ms.toFixed(1) + " ms at " + w.n} ${w.where} /${p.source.slice(0, 110)}/${p.flags}`);
        }
        console.log(`== ${basename(f)}: ${found.length} patterns, ${bad} too slow, ${unknown.length} not known, ${Math.round(performance.now() - t0)} ms`);
        for (const u of unknown) console.log("   not known: line " + u.line + " " + u.code);
    }
}
