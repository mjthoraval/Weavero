// The checks of scripts/check-atlas.mjs (`npm run check:atlas`): pure, no Node module, so the unit test
// (test/unit/check-atlas.unit.ts) can import it. What the checks are, why, and their limits: the header
// of scripts/check-atlas.mjs.
//
// Weavero's OWN re-implementation of the code checks of the Zotero Plugins Atlas (zoteroplugins.org),
// written from a reading of its analyzer at github.com/iliasbeshimov/zoteroplugins.org, commit
// 5cdb71f7c0185938cfbd5bc556f87e85dd389553 (2026-12-14T03:47Z; analyzer 0.13.2, rules 0.9.1-preview,
// host table 2026.12.11): pipeline/src/scan/analyze.ts, scan/preview.ts, profile/score.ts, scan/hosts.ts.
// No code of it was installed or run. A few short patterns follow its own (the capability names and
// strings, the preference names, the obfuscator signatures); each cites its place there as "analyze.ts:N"
// or "preview.ts:N" at that commit. Where the Atlas walks a syntax tree, this file reads tokens: the
// differences are listed where they matter, and they lean to reporting MORE than the Atlas would. The one
// step read from a syntax tree here too: which fixed addresses it takes for requests
// (scripts/check-atlas-requests-lib.mjs).

import { requestsTraced } from "./check-atlas-requests-lib.mjs";

export const ATLAS_PIN = {
    repo: "https://github.com/iliasbeshimov/zoteroplugins.org",
    commit: "5cdb71f7c0185938cfbd5bc556f87e85dd389553",
    date: "2026-12-14",
    analyzer: "0.13.2",
    rules: "0.9.1-preview",
    hostTable: "2026.12.11",
};

/** Concern ranks (preview.ts:29): the worst finding sets the grade. */
export const RANK = { none: 0, low: 1, unknown: 2, medium: 2, high: 3 };
const STEP_DOWN = { high: "medium", medium: "low", low: "none", none: "none", unknown: "unknown" };

/** The card's words for each capability (score.ts:49-137). */
export const LABEL = {
    "remote-code": "Downloads and runs code",
    "dynamic-code": "Runs code it assembles while running",
    "native-code": "Loads native code",
    "process-launch": "Launches programs on your computer",
    filesystem: "Works with files on your computer",
    clipboard: "Uses the clipboard",
    "login-manager": "Uses Zotero's password manager",
    "local-http-server": "Uses Zotero's built-in server (Zotero.Server.Endpoints)",
    "own-server": "Runs its own server",
    "runs-sent-code": "Lets debugging tools on this computer run code in Zotero",
    "disables-security": "Turns off a Zotero security setting",
    "changes-settings-zotero": "Changes Zotero settings that aren't its own",
    "self-installs": "Updates itself outside Zotero's updater",
    "installs-addons": "Installs other add-ons",
    "changes-addons": "Changes other plugins",
    "network-intercept": "Watches Zotero's network traffic",
    "db-write-zotero": "Writes to Zotero's database directly",
    "db-write": "Keeps its own tables in Zotero's database",
    "sqlite-direct": "Opens Zotero's database file directly",
    "browser-credentials": "Reads your web browser's saved cookies or passwords",
    "encrypted-code": "Runs encrypted code we can't read",
    "remote-script": "Its pages ask for web scripts, which Zotero blocks",
    "sends-unencrypted": "Sends your text or keys unencrypted (http://)",
    "data-sharing": "Where your data goes",
    "hidden-characters": "Hidden characters (Trojan Source)",
    obfuscation: "Obfuscated code",
    coverage: "Too little code read to grade",
};

// ---------------------------------------------------------------------------------------------
// Lexer: comments, string literals, template text and regex literals, without a parser.

const REGEX_AFTER_WORD = new Set(["return", "typeof", "instanceof", "in", "of", "new", "delete", "void",
    "throw", "case", "do", "else", "yield", "await"]);
const REGEX_AFTER_PUNCT = new Set("([{,;:=!&|?+-*%<>~^".split("").map((ch) => ch.charCodeAt(0)));
const isIdent = (k) => (k >= 97 && k <= 122) || (k >= 65 && k <= 90) || (k >= 48 && k <= 57) || k === 95 || k === 36;
const isSpace = (k) => k === 32 || k === 9 || k === 10 || k === 13;
const blank = (s) => s.replace(/[^\n]/g, " ");

/** A JavaScript string's escapes resolved (`\x41`, `A`, `\u{41}`, `\n`, a line continuation). */
export function unescapeJs(raw) {
    if (raw.indexOf("\\") < 0) return raw;
    return raw.replace(/\\(u\{[0-9a-fA-F]+\}|u[0-9a-fA-F]{4}|x[0-9a-fA-F]{2}|\r\n|[\s\S])/g, (m, e) => {
        if (e[0] === "u" && e[1] === "{") { try { return String.fromCodePoint(parseInt(e.slice(2, -1), 16)); } catch { return m; } }
        if (e[0] === "u" && e.length === 5) return String.fromCharCode(parseInt(e.slice(1), 16));
        if (e[0] === "x" && e.length === 3) return String.fromCharCode(parseInt(e.slice(1), 16));
        const simple = { n: "\n", t: "\t", r: "\r", b: "\b", f: "\f", v: "\v", 0: "\0" };
        if (e in simple) return simple[e];
        if (e === "\n" || e === "\r\n" || e === "\r" || e === " " || e === " ") return "";
        return e;
    });
}

/**
 * One script's text taken apart:
 *   code     the text with comments, strings, template text and regex literals blanked (offsets and
 *            newlines kept): what is left is code;
 *   bare     the text with comments only blanked (strings kept);
 *   strings  { start, end, value, template, quoted: [s, e] }: start/end of the contents, `quoted` with
 *            the quotes (a template's piece runs from its backtick or `}` to its backtick or `${`);
 *   regexes  [start, end] of each regex literal.
 */
export function lex(src) {
    const n = src.length;
    const ranges = [];      // [start, end, kind]: "c" comment, "s" string, "t" template text, "r" regex
    let i = 0, last = 0, lastWord = "", braces = 0;
    const tmpl = [];
    if (src.startsWith("#!")) { const j = src.indexOf("\n"); ranges.push([0, j < 0 ? n : j, "c"]); i = j < 0 ? n : j; }
    while (i < n) {
        const c = src.charCodeAt(i), d = src.charCodeAt(i + 1);
        if (c === 47 && d === 47) {
            const j = src.indexOf("\n", i);
            ranges.push([i, j < 0 ? n : j, "c"]); i = j < 0 ? n : j; continue;
        }
        if (c === 47 && d === 42) {
            const j = src.indexOf("*/", i + 2);
            const e = j < 0 ? n : j + 2;
            ranges.push([i, e, "c"]); i = e; continue;
        }
        if (c === 39 || c === 34) {
            let j = i + 1;
            while (j < n) { const x = src.charCodeAt(j); if (x === c || x === 10) break; j += x === 92 ? 2 : 1; }
            const e = Math.min(j + 1, n);
            ranges.push([i, e, "s"]); i = e; last = 97; lastWord = ""; continue;
        }
        if (c === 96 || (c === 125 && tmpl.length && tmpl[tmpl.length - 1] === braces)) {
            if (c === 125) tmpl.pop();
            let j = i + 1;
            while (j < n) {
                const x = src.charCodeAt(j);
                if (x === 96 || (x === 36 && src.charCodeAt(j + 1) === 123)) break;
                j += x === 92 ? 2 : 1;
            }
            if (j < n && src.charCodeAt(j) === 36) {
                ranges.push([i, j + 2, "t"]); tmpl.push(braces); i = j + 2; last = 40; lastWord = ""; continue;
            }
            const e = Math.min(j + 1, n);
            ranges.push([i, e, "t"]); i = e; last = 97; lastWord = ""; continue;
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
            if (j < n && src.charCodeAt(j) === 47) {
                j++;
                while (j < n && isIdent(src.charCodeAt(j))) j++;
                ranges.push([i, j, "r"]); i = j; last = 97; lastWord = ""; continue;
            }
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
    const codeParts = [], bareParts = [], strings = [], regexes = [];
    let at = 0;
    for (const [s, e, k] of ranges) {
        const piece = src.slice(s, e);
        const gap = src.slice(at, s);
        codeParts.push(gap, blank(piece));
        bareParts.push(gap, k === "c" ? blank(piece) : piece);
        at = e;
        if (k === "s") {
            const q = src.charCodeAt(s);
            const ce = e - 1 > s && src.charCodeAt(e - 1) === q ? e - 1 : e;
            const raw = src.slice(s + 1, ce);
            strings.push({ start: s + 1, end: ce, raw, value: unescapeJs(raw), template: false, head: false, quoted: [s, e] });
        } else if (k === "t") {
            let ce = e;
            if (e - 1 > s && src.charCodeAt(e - 1) === 96) ce = e - 1;
            else if (e - 2 > s && src.charCodeAt(e - 1) === 123 && src.charCodeAt(e - 2) === 36) ce = e - 2;
            const raw = src.slice(s + 1, ce);
            strings.push({ start: s + 1, end: ce, raw, value: unescapeJs(raw), template: true, head: src.charCodeAt(s) === 96, quoted: [s, e] });
        } else if (k === "r") regexes.push([s, e]);
    }
    codeParts.push(src.slice(at));
    bareParts.push(src.slice(at));
    const byStart = new Map();
    for (const s of strings) byStart.set(s.quoted[0], s);
    return { src, code: codeParts.join(""), bare: bareParts.join(""), strings, regexes, byStart };
}

// ---------------------------------------------------------------------------------------------
// Navigation in the blanked code.

/** Line starts of a text, for `lineOf`. */
export function lineStarts(text) {
    const out = [0];
    for (let i = text.indexOf("\n"); i >= 0; i = text.indexOf("\n", i + 1)) out.push(i + 1);
    return out;
}
/** The 1-based line of an offset. */
export function lineOf(starts, offset) {
    let lo = 0, hi = starts.length - 1;
    while (lo < hi) {
        const mid = (lo + hi + 1) >> 1;
        if (starts[mid] <= offset) lo = mid; else hi = mid - 1;
    }
    return lo + 1;
}

const CLOSE = { 40: 41, 91: 93, 123: 125 };

/** The index of the bracket closing the one at `open`, or -1. */
function matchClose(code, open) {
    const o = code.charCodeAt(open), c = CLOSE[o];
    let depth = 0;
    for (let i = open; i < code.length; i++) {
        const x = code.charCodeAt(i);
        if (x === o) depth++;
        else if (x === c && --depth === 0) return i;
    }
    return -1;
}

/** The index of the `(` matching the `)` at `close`, or -1. */
function matchOpenParen(code, close) {
    let depth = 0;
    for (let i = close; i >= 0; i--) {
        const x = code.charCodeAt(i);
        if (x === 41) depth++;
        else if (x === 40 && --depth === 0) return i;
    }
    return -1;
}

const NOT_FN = new Set(["if", "for", "while", "switch", "catch", "with", "return", "typeof"]);

/** Whether the `{` at `open` starts a function body: `) {` after a name or `function`, or `=> {`. */
function opensFunction(code, open) {
    let j = open - 1;
    while (j >= 0 && isSpace(code.charCodeAt(j))) j--;
    if (j >= 1 && code[j] === ">" && code[j - 1] === "=") return true;
    if (code[j] !== ")") return false;
    const p = matchOpenParen(code, j);
    if (p < 0) return false;
    let k = p - 1;
    while (k >= 0 && isSpace(code.charCodeAt(k))) k--;
    let w = k;
    while (w >= 0 && isIdent(code.charCodeAt(w))) w--;
    return !NOT_FN.has(code.slice(w + 1, k + 1));
}

/** [start, end) of the innermost function body around `pos` (the whole text when there is none). */
export function enclosingFunction(code, pos) {
    let depth = 0;
    for (let i = pos - 1; i >= 0; i--) {
        const x = code.charCodeAt(i);
        if (x === 125) depth++;
        else if (x === 123) {
            if (depth > 0) { depth--; continue; }
            if (opensFunction(code, i)) {
                const e = matchClose(code, i);
                return [i, e < 0 ? code.length : e + 1];
            }
        }
    }
    return [0, code.length];
}

/**
 * The top-level arguments of the call whose `(` is at `open`: [[start, end], ...], and its `)`.
 * `bare` (the text with comments blanked, strings kept: lx.bare) decides whether the last argument is
 * there: in `code` a string literal is blanked to spaces, so `f("x")` and the last argument of
 * `g(a, "x")` would read as empty and be dropped (verify 2026-12-14: `addObserver(o, "http-on-...")`
 * and a one-string `queryAsync("CREATE TABLE ...")` went unseen).
 */
export function argsAt(code, open, bare = code) {
    const args = [];
    let depth = 0, s = open + 1;
    for (let i = open; i < code.length; i++) {
        const x = code.charCodeAt(i);
        if (x === 40 || x === 91 || x === 123) depth++;
        else if (x === 41 || x === 93 || x === 125) {
            depth--;
            if (depth === 0) {
                if (bare.slice(s, i).trim()) args.push([s, i]);
                return { args, close: i };
            }
        } else if (x === 44 && depth === 1) { args.push([s, i]); s = i + 1; }
    }
    return { args, close: -1 };
}

/** The string literal (or template head) an argument starts with, or null. */
function leadingString(lx, s, e) {
    let k = s;
    while (k < e && (isSpace(lx.src.charCodeAt(k)) || lx.src[k] === "(")) k++;
    return lx.byStart.get(k) || null;
}

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * The text an argument stands for, as far as one step can tell: the string it starts with
 * (a prefix when more is added to it), or, for a bare name, the string the name was last given in
 * the enclosing function (else anywhere in the file, `var|let|const NAME =`). Null when unknown.
 */
export function textOf(lx, s, e) {
    const lead = leadingString(lx, s, e);
    if (lead) return lead.value;
    const name = lx.src.slice(s, e).trim();
    if (!/^[A-Za-z_$][\w$]*$/.test(name)) return null;
    const [fs] = enclosingFunction(lx.code, s);
    const re = new RegExp("(?<![\\w$.])" + esc(name) + "\\s*=(?![=>])", "g");
    let bind = -1;
    for (const m of lx.code.slice(fs, s).matchAll(re)) bind = fs + m.index + m[0].length;
    // A module-level constant (`var WV_PREF = "..."`); not a short name, which the first `const k =` of
    // a 9 MB bundle would match by chance.
    if (bind < 0 && name.length >= 4) {
        const decl = new RegExp("(?:var|let|const)\\s+" + esc(name) + "\\s*=(?![=>])").exec(lx.code);
        if (decl) bind = decl.index + decl[0].length;
    }
    if (bind < 0) return null;
    const lead2 = leadingString(lx, bind, Math.min(lx.src.length, bind + 400));
    return lead2 ? lead2.value : null;
}

/** A literal's truth value (`true`, `!0`, `1`, `false`, `!1`, `0`), else null. */
function truthOf(text) {
    const t = text.trim();
    if (/^(?:true|!0|1)$/.test(t)) return true;
    if (/^(?:false|!1|0|null|undefined|void 0)$/.test(t)) return false;
    return null;
}

// ---------------------------------------------------------------------------------------------
// Findings

/**
 * A finding: `check` is the Atlas rule area, `cap` the capability (or area) id, `concern` its rank
 * name, `at` the offset in the unit's text; `why` says what would raise or lower it.
 */
function finding(unit, cap, concern, at, evidence, why) {
    return { cap, label: LABEL[cap] || cap, concern, file: unit.file, offset: (unit.base || 0) + at, evidence: (evidence || "").replace(/\s+/g, " ").trim().slice(0, 160), why: why || "" };
}

const SEP = "\\s*\\??\\.\\s*";
const B = "(?<![\\w$.])";       // the start of a name chain (what `^` is to the Atlas's chain patterns)
const E = "(?![\\w$])";

/** Name chains and strings by capability (analyze.ts:552-598), as patterns on the blanked code. */
/** @type {Array<[RegExp, string]>} */
const CHAINS = [
    [new RegExp(B + "IOUtils" + SEP + "[\\w$]", "g"), "filesystem"],
    [new RegExp(B + "OS" + SEP + "(?:File|Path)" + SEP + "[\\w$]", "g"), "filesystem"],
    [new RegExp(B + "Zotero" + SEP + "File" + SEP + "(?!pathToFile(?:URI)?" + E + ")[\\w$]", "g"), "filesystem"],
    [new RegExp(B + "FileUtils" + SEP + "[\\w$]", "g"), "filesystem"],
    [new RegExp(SEP + "nsI(?:Local)?File" + E, "g"), "filesystem"],
    [new RegExp(SEP + "nsIProcess" + E, "g"), "process-launch"],
    [new RegExp(B + "Subprocess" + SEP + "[\\w$]", "g"), "process-launch"],
    [new RegExp(B + "Zotero" + SEP + "Utilities" + SEP + "Internal" + SEP + "(?:exec|subprocess)" + E, "g"), "process-launch"],
    [new RegExp(B + "Zotero" + SEP + "launchFileWithApplication" + E, "g"), "process-launch"],
    [new RegExp(B + "ctypes" + SEP + "[\\w$]", "g"), "native-code"],
    [new RegExp(SEP + "nsILoginManager" + E + "|" + B + "Services" + SEP + "logins" + E, "g"), "login-manager"],
    [new RegExp(SEP + "nsIClipboard(?:Helper)?" + E + "|" + B + "navigator" + SEP + "clipboard" + E + "|copyTextToClipboard" + E + "|ClipboardHelper" + E, "g"), "clipboard"],
    [new RegExp(B + "Zotero" + SEP + "Server" + SEP + "Endpoints" + E, "g"), "local-http-server"],
    [new RegExp(SEP + "nsIServerSocket" + E, "g"), "own-server"],
];
/** @type {Array<[RegExp, string]>} */
const STRINGS = [
    [/^@mozilla\.org\/process\/util;1$/, "process-launch"],
    [/^resource:\/\/gre\/modules\/Subprocess/, "process-launch"],
    [/^@mozilla\.org\/file\/local;1$/, "filesystem"],
    [/^resource:\/\/gre\/modules\/osfile/, "filesystem"],
    [/^@mozilla\.org\/login-manager;1$/, "login-manager"],
    [/^@mozilla\.org\/widget\/clipboard(?:helper)?;1$/, "clipboard"],
    [/^resource:\/\/gre\/modules\/ctypes/, "native-code"],
    [/^@mozilla\.org\/network\/server-socket;1$/, "own-server"],
    [/^(?:resource:\/\/(?:testing-common|gre\/modules)|chrome:\/\/remote\/content\/server)\/httpd(?:\.sys\.mjs|\.js)$/, "own-server"],
    [/^devtools\/shared\/security\/socket$/, "runs-sent-code"],
];
/**
 * What each found capability is rated (preview.ts:462-658), where this file cannot see what lowers it:
 * a launch of the system's own openers only is low at the Atlas, a server reachable only from this
 * computer is low: here both are medium, so they come to the maintainer as a decision either way.
 */
const CAP_CONCERN = {
    filesystem: "low", clipboard: "low", "login-manager": "low",
    "process-launch": "medium", "native-code": "medium", "own-server": "medium", "runs-sent-code": "medium",
    "local-http-server": "medium",
};
const CAP_WHY = {
    "native-code": "js-ctypes is medium at the Atlas (CAP-PROCESS): grade B. Weavero lost its A this way once (test/native-calls.spec.js).",
    "process-launch": "Medium at the Atlas (CAP-PROCESS); only the system's own openers (open, xdg-open, explorer) are low.",
    "own-server": "Medium here; low at the Atlas only for a server that listens on this computer alone and checks where requests come from.",
    "runs-sent-code": "Firefox's debugging server: medium at the Atlas (CAP-SENT-CODE).",
    "local-http-server": "An endpoint on Zotero's server: high at the Atlas when web pages can change the library through it, medium for approved sites.",
};

function capabilityFindings(unit, lx, out) {
    for (const [re, cap] of CHAINS) {
        re.lastIndex = 0;
        for (const m of lx.code.matchAll(re)) out.push(finding(unit, cap, CAP_CONCERN[cap], m.index, lx.src.slice(m.index, m.index + 80), CAP_WHY[cap]));
    }
    for (const s of lx.strings) {
        for (const [re, cap] of STRINGS)
            if (re.test(s.value)) out.push(finding(unit, cap, CAP_CONCERN[cap], s.quoted[0], s.value, CAP_WHY[cap]));
        // Tripwires for checks this file does not reproduce in full: a browser's cookie or password
        // store named (analyze.ts BROWSER_STORES), an RSA-OAEP key for decrypt-and-run (encrypted-code).
        if (/(?:^|[\\/])(?:cookies\.sqlite|key[34]\.db|logins\.json)$/i.test(s.value))
            out.push(finding(unit, "browser-credentials", "high", s.quoted[0], s.value, "Reading a browser's cookie or password store is high at the Atlas (CAP-BROWSER-CREDENTIALS)."));
        if (s.value === "RSA-OAEP")
            out.push(finding(unit, "encrypted-code", "high", s.quoted[0], s.value, "Decrypt-and-run code is high at the Atlas (CAP-ENCRYPTED-CODE)."));
    }
}

/** Callee chains that read a network response (analyze.ts:7350-7351, fromNetwork). */
const FROM_NETWORK = /(?<![\w$])(?:fetch|text|json)\s*\(|\.\s*(?:fetch|text|json)\s*\(|HTTP\s*\.\s*request\s*\(|\.\s*(?:responseText|response)(?![\w$])/;

/**
 * eval / Function / evalInSandbox (analyze.ts:4998-5047, 6163-6171): a non-constant argument is
 * dynamic-code (low); one that reads a network response, directly or through a name it was given in
 * the same function (a property: anywhere in the file), is remote-code (high). The Atlas counts ANY
 * `fetch(...)`, `.text()` or `.json()` as a network response, a local file's too: so
 * `const s = await (await fetch(rootURI + "x.js")).text(); page.eval(s)` is "Downloads and runs code".
 */
function evalFindings(unit, lx, out) {
    const re = /(?<![\w$])((?:new\s+)?(?:Async|Generator)?Function|(?:[\w$]+\s*\??\.\s*)*(?:eval|evalInSandbox))\s*\(/g;
    for (const m of lx.code.matchAll(re)) {
        const callee = m[1];
        const open = m.index + m[0].length - 1;
        const before = lx.code.slice(Math.max(0, m.index - 12), m.index);
        if (/function\s*\*?\s*$/.test(before)) continue;                      // a definition: function eval(
        const { args, close } = argsAt(lx.code, open, lx.bare);
        if (close < 0 || !args.length) continue;
        if (/^\s*\{/.test(lx.code.slice(close + 1, close + 40))) continue;   // a method definition: eval(x) {
        const ctor = /Function$/.test(callee);
        const [s, e] = ctor ? args[args.length - 1] : args[0];
        const argCode = lx.code.slice(s, e);
        if (!argCode.trim()) continue;                                         // one string: a constant
        const shown = lx.src.slice(m.index, Math.min(e + 1, m.index + 160));
        let remote = FROM_NETWORK.test(argCode);
        let via = "";
        if (!remote) {
            const bare = argCode.trim();
            const names = /^[A-Za-z_$][\w$]*$/.test(bare) ? [{ name: bare, prop: false }]
                // a template or a `+` built from names: every name in it, a property's too (`this.code`).
                // The template test reads the SOURCE: lx.code blanks the backtick with the template text.
                : (lx.src.slice(s, e).trimStart().startsWith("`") || /(^|[^+])\+(?!\+)/.test(argCode))
                    ? [...argCode.matchAll(/(\.\s*)?([A-Za-z_$][\w$]*)/g)].map((x) => ({ name: x[2], prop: !!x[1] }))
                    : [];
            for (const { name, prop } of names) {
                if (/^(?:true|false|null|undefined|this|typeof|new|void|in|of|await)$/.test(name)) continue;
                const scope = prop ? [0, lx.code.length] : enclosingFunction(lx.code, m.index);
                const bind = new RegExp((prop ? "(?<![\\w$])" : "(?<![\\w$.])") + esc(name) + "\\s*(?:=(?![=>])|:(?!:))([^;\\n]{0,300})", "g");
                for (const b of lx.code.slice(scope[0], scope[1]).matchAll(bind)) {
                    if (FROM_NETWORK.test(b[1])) { remote = true; via = name; break; }
                }
                if (remote) break;
            }
        }
        if (remote)
            out.push(finding(unit, "remote-code", "high", m.index, shown, "eval of a value read from fetch/.text()/.json()" + (via ? " (through `" + via + "`)" : "") + ": high at the Atlas (CAP-REMOTE-CODE), grade C, even for a file of the add-on itself. Keep the code in a call the Atlas cannot follow to a response, or load it with loadSubScript from the add-on's own URI."));
        else
            out.push(finding(unit, "dynamic-code", "low", m.index, shown, "Low at the Atlas whatever the count (preview.ts:639-644); high once the argument comes from a network response."));
    }
    // loadSubScript / import() of an http(s) address: remote-code (analyze.ts:6266-6287).
    const ls = /(?<![\w$])(?:loadSubScript(?:WithOptions)?|import)\s*\(/g;
    for (const m of lx.code.matchAll(ls)) {
        const { args } = argsAt(lx.code, m.index + m[0].length - 1, lx.bare);
        if (!args.length) continue;
        const t = textOf(lx, args[0][0], args[0][1]);
        if (t && /^https?:\/\//i.test(t))
            out.push(finding(unit, "remote-code", "high", m.index, lx.src.slice(m.index, m.index + 160), "Loads a script from the web: high at the Atlas (CAP-REMOTE-CODE)."));
    }
}

/** Preferences that guard Zotero itself (analyze.ts:9071-9072). */
const SECURITY_PREF = /^(security\.(disallow_privileged|disallow_privilegedabout|allow_parent_unrestricted_js_loads|allow_eval|allow_unsafe|fileuri\.strict_origin_policy)|xpinstall\.signatures\.required$|extensions\.checkCompatibility|devtools\.debugger\.(remote-enabled|prompt-connection)$|devtools\.chrome\.enabled$|dom\.security\.)/;
/**
 * Zotero's and Gecko's whole-app settings and what changing one does (analyze.ts:9079-9090).
 * @type {Array<[RegExp, string]>}
 */
const APP_SETTINGS = [
    [/^network\.proxy\.no_proxies_on$/, "proxy-exceptions"],
    [/^network\.proxy\./, "proxy"],
    [/^extensions\.zotero\.(sync\.(server|storage)\.|sync\.autoSync$|api\.url$|streaming\.(url|enabled)$)/, "sync"],
    [/^extensions\.zotero\.httpServer\.enabled$/, "server"],
    [/^extensions\.zotero\.findPDFs\.resolvers$/, "find-pdf"],
    [/^app\.update\.(auto|enabled?)$/, "updates"],
    [/^network\.protocol-handler\.warn-external\./, "link-prompts"],
];
/** Base concern of each change (preview.ts:132-165), and which value is the change (analyze.ts:9122). */
const SETTING_CONCERN = { updates: "high", proxy: "medium", sync: "medium", "find-pdf": "medium", server: "medium", "link-prompts": "medium", "proxy-exceptions": "low", "zotero-config": "medium" };
const SWITCHES = { server: "on", updates: "off", "link-prompts": "off" };

/** Every preference write and clear in a unit: { key, value, at, kind: "set" | "clear" }. */
function prefCalls(lx) {
    const out = [];
    const forms = [
        [/(?<![\w$])(set(?:Bool|Int|Char|String)Pref|setComplexValue|clearUserPref)\s*\(/g, ""],
        [/(?<![\w$.])Zotero\s*\.\s*Prefs\s*\.\s*(set|clear)\s*\(/g, "extensions.zotero."],
        [/(?<![\w$.])Preferences\s*\.\s*(set|reset)\s*\(/g, ""],
    ];
    for (const [re, prefix] of forms) {
        for (const m of lx.code.matchAll(re)) {
            const { args } = argsAt(lx.code, m.index + m[0].length - 1, lx.bare);
            if (!args.length) continue;
            let key = textOf(lx, args[0][0], args[0][1]);
            if (key === null) continue;
            // On a branch: `Services.prefs.getBranch("network.proxy.").setIntPref("type", 1)`.
            const branch = /get(?:Default)?Branch\s*\(\s*(["'`])([^"'`]*)\1\s*\)\s*\??\.\s*$/.exec(lx.src.slice(Math.max(0, m.index - 200), m.index));
            if (branch && !prefix) key = branch[2] + key;
            const kind = /clear|reset/.test(m[1]) ? "clear" : "set";
            // Zotero.Prefs.set(name, value, true): the name is global (analyze.ts:9106-9109).
            const global = prefix && args[2] && truthOf(lx.code.slice(args[2][0], args[2][1])) === true;
            if (prefix && !global && !key.startsWith(prefix)) key = prefix + key;
            const value = kind === "set" && args[1] ? truthOf(lx.src.slice(args[1][0], args[1][1])) : null;
            out.push({ key, value, at: m.index, kind });
        }
    }
    return out;
}

/** Settings that aren't its own (analyze.ts:4145-4188, 7030-7100; preview.ts:132-174). */
function settingsFindings(unit, lx, out) {
    const calls = prefCalls(lx);
    const cleared = new Set(calls.filter((c) => c.kind === "clear").map((c) => c.key));
    for (const w of calls) {
        if (w.kind !== "set") continue;
        const ev = lx.src.slice(w.at, w.at + 140);
        if (SECURITY_PREF.test(w.key)) {
            out.push(finding(unit, "disables-security", "high", w.at, ev, "Writes " + w.key + ": high at the Atlas (CAP-DISABLES-SECURITY), grade C."));
            continue;
        }
        const hit = APP_SETTINGS.find(([re]) => re.test(w.key));
        if (!hit) continue;
        const change = hit[1];
        const way = SWITCHES[change];
        if (way && w.value === (way === "off")) continue;                     // turning it back on (or the server off)
        let concern = SETTING_CONCERN[change];
        const optIn = !!way && (w.value === null || cleared.has(w.key));
        if (optIn) concern = STEP_DOWN[concern];
        out.push(finding(unit, "changes-settings-zotero", concern, w.at, ev,
            change + (optIn ? ": one step down because the add-on puts it back (clearUserPref of the same name) or the user switches it" : ": nothing puts it back (no clearUserPref of the same name in this file)")
            + ". Base concern " + SETTING_CONCERN[change] + " (preview.ts:132-174)."));
    }
    // Zotero's "ask before opening a link in another app" turned off in its handler store
    // (analyze.ts:4179-4188: names Weavero). One step down when the same function turns it back on.
    for (const m of lx.code.matchAll(/(?<![\w$])alwaysAskBeforeHandling\s*=(?![=>])\s*(?:false\b|!1(?!\d)|0(?![\d.x]))/g)) {
        const [fs, fe] = enclosingFunction(lx.code, m.index);
        const body = lx.code.slice(fs, fe);
        if (!/\.\s*store\s*\(/.test(body)) continue;
        const optIn = /alwaysAskBeforeHandling\s*=(?![=>])\s*(?:true\b|!0(?!\d))/.test(body);
        out.push(finding(unit, "changes-settings-zotero", optIn ? "low" : "medium", m.index, lx.src.slice(m.index, m.index + 100),
            optIn ? "link-prompts, one step down: the same function sets alwaysAskBeforeHandling back to true (keep the give-back beside it, url.ts)"
                : "link-prompts with no `alwaysAskBeforeHandling = true` in the same function: medium at the Atlas (CAP-CHANGES-SETTINGS), grade B."));
    }
    // ZOTERO_CONFIG or Find Available PDF's resolvers changed in memory: medium, one step down because it
    // lasts only while the add-on runs (analyze.ts:4166-4178).
    for (const m of lx.code.matchAll(new RegExp("ZOTERO_CONFIG" + SEP + "[\\w$]+\\s*=(?![=>])|Attachments" + SEP + "(?:getFileResolvers|getPDFResolvers|downloadFirstAvailableFile)\\s*=(?![=>])", "g"))) {
        const right = lx.code.slice(m.index + m[0].length, m.index + m[0].length + 80);
        if (/^\s*(?:[\w$]+\s*\.\s*)*(?:orig|old|saved|prev|backup|initial)/i.test(right)) continue;
        out.push(finding(unit, "changes-settings-zotero", "low", m.index, lx.src.slice(m.index, m.index + 120), "Zotero's configuration changed in memory: medium, one step down while installed (preview.ts:172)."));
    }
}

/** The Atlas's words for "this install is its own update" (analyze.ts:4774-4780). */
const UPDATE_WORDS = /\bupdat(e|es|er|ing)\b|UpdateService|newVersion|latestVersion|checkForUpdate/i;
const OTHER_ADDON_WORDS = /addon_infos|market|catalog|plugin ?list|addons?List|install(Other|Plugin)|findPlugin|\w+ForPlugin\b|restore|backup/i;

/**
 * Add-on installs (analyze.ts:4762-4811; preview.ts:50-118). The Atlas rates each install route by
 * where the file comes from and whether a click starts it; this file sees only the call: its own
 * update with a hash is taken as low (the card's rating for Weavero's one route, updates.ts), without
 * a hash or over http high, anything else medium. A route beyond the pinned count is medium: the
 * Atlas rates a silent route medium even with a hash, so each new one is a decision.
 */
function installFindings(unit, lx, out, counts) {
    for (const m of lx.code.matchAll(/(?<![\w$])(getInstallForURL|getInstallForFile|installTemporaryAddon)\s*\(/g)) {
        const before = lx.code.slice(Math.max(0, m.index - 12), m.index);
        if (/function\s*\*?\s*$/.test(before)) continue;
        const { args, close } = argsAt(lx.code, m.index + m[0].length - 1, lx.bare);
        if (close >= 0 && /^\s*\{/.test(lx.code.slice(close + 1, close + 40))) continue;
        const method = m[1];
        counts[method] = (counts[method] || 0) + 1;
        const around = lx.src.slice(Math.max(0, m.index - 2000), m.index + 300);
        const self = UPDATE_WORDS.test(around) && !OTHER_ADDON_WORDS.test(around);
        const cap = self ? "self-installs" : "installs-addons";
        const ev = lx.src.slice(m.index, Math.min(close >= 0 ? close + 1 : m.index + 160, m.index + 160));
        if (method !== "getInstallForURL") {
            out.push(finding(unit, cap, "medium", m.index, ev, method + ": medium at the Atlas unless the user picks the file each time (preview.ts:50-69)."));
            continue;
        }
        const opts = args[1] ? lx.src.slice(args[1][0], args[1][1]) : "";
        const hash = /(?<![\w$])hash\s*(?::|,|\})/.test(opts);
        const url = args[0] ? textOf(lx, args[0][0], args[0][1]) : null;
        const http = !!url && /^http:\/\//i.test(url);
        let concern = "low", why = "Its own update after a click, checked against a hash: low at the Atlas (self:asked:checked). Keep the hash, https, and the silent path behind the off-by-default beta setting.";
        if (!self) { concern = "medium"; why = "Installs another add-on from the network: medium at best (network:asked), high when silent."; }
        else if (!hash || http) { concern = "high"; why = "A self-update " + (http ? "over plain http" : "without a hash") + ": high at the Atlas (network:silent), grade C."; }
        out.push(finding(unit, cap, concern, m.index, ev, why));
    }
}

/** Other add-ons held, turned off or on, removed or cancelled (analyze.ts:4812-4851). */
function addonFindings(unit, lx, out) {
    for (const m of lx.code.matchAll(/(?<![\w$])(addInstallListener|addAddonListener)\s*\(/g)) {
        const { args } = argsAt(lx.code, m.index + m[0].length - 1, lx.bare);
        if (!args.length) continue;
        const [s, e] = args[0];
        const arg = lx.code.slice(s, e).trim();
        let body = "";
        if (arg.startsWith("{")) body = lx.code.slice(s, e);
        else {
            const name = arg.replace(/^this\s*\.\s*/, "");
            if (!/^[A-Za-z_$][\w$]*$/.test(name)) continue;
            const scope = arg.startsWith("this") ? [0, lx.code.length] : enclosingFunction(lx.code, m.index);
            const re = new RegExp("(?<![\\w$])" + esc(name) + "\\s*(?:=(?![=>])|:(?!:))\\s*\\{", "g");
            for (const b of lx.code.slice(scope[0], scope[1]).matchAll(re)) {
                const open = scope[0] + b.index + b[0].length - 1;
                const close = matchClose(lx.code, open);
                if (close > 0 && close - open < 20000) body += lx.code.slice(open, close + 1);
            }
        }
        if (/\breturn\s+(?:false\b|!1(?!\d))/.test(body))
            out.push(finding(unit, "changes-addons", "medium", m.index, lx.src.slice(m.index, m.index + 120), "An add-on or install listener that returns false holds other add-ons back: medium at the Atlas (CAP-CHANGES-ADDONS), grade B."));
    }
    for (const m of lx.code.matchAll(/([A-Za-z_$][\w$]*)\s*\??\.\s*(disable|enable|uninstall|cancel|postpone)\s*\(\s*(true)?\s*\)/g)) {
        const recv = m[1], method = m[2];
        const win = lx.code.slice(Math.max(0, m.index - 3000), m.index);
        const lookup = /cancel|postpone/.test(method)
            ? /getInstallFor\w+\s*\(|getAllInstalls\s*\(/ : /getAddonByID\s*\(|getAddonsByIDs\s*\(|getAllAddons\s*\(|getAddonsByTypes\s*\(|getActiveAddons\s*\(/;
        if (!lookup.test(win)) continue;
        const bound = new RegExp("(?<![\\w$.])" + esc(recv) + "\\s*(?:=(?![=>])|of\\b)[^;\\n]{0,200}(?:" + lookup.source + "|\\b(?:addons?|installs?)\\b)");
        if (!bound.test(win)) continue;
        out.push(finding(unit, "changes-addons", "medium", m.index, lx.src.slice(m.index, m.index + 120), method + "() on an add-on or install from the AddonManager: medium at the Atlas (CAP-CHANGES-ADDONS), grade B."));
    }
}

/** Network observers and proxy filters (analyze.ts:4952-4954, 5072-5075). */
function interceptFindings(unit, lx, out) {
    const why = "An http-on-* observer sees Zotero's traffic: medium at the Atlas (CAP-INTERCEPT), grade B.";
    let seen = false, untold = -1;
    for (const m of lx.code.matchAll(/(?<![\w$])addObserver\s*\(/g)) {
        const { args } = argsAt(lx.code, m.index + m[0].length - 1, lx.bare);
        if (args.length < 2) continue;
        const topic = textOf(lx, args[1][0], args[1][1]);
        if (topic === null && untold < 0) untold = m.index;
        if (!topic || !topic.startsWith("http-on-")) continue;
        seen = true;
        out.push(finding(unit, "network-intercept", "medium", m.index, lx.src.slice(m.index, m.index + 120), why));
    }
    // A topic given by a loop, an array or a call cannot be read here. Where the code also names an http-on-* notice, such an observer
    // is taken to watch it: beta.4's went unseen, and the Atlas gave the published file B (2026-12-28). A name put together from
    // pieces stays unseen.
    const named = seen || untold < 0 ? undefined : lx.strings.find((x) => String(x.value).startsWith("http-on-"));
    if (named) out.push(finding(unit, "network-intercept", "medium", named.quoted[0], lx.src.slice(named.quoted[0], named.quoted[0] + 120), why + " Named here; the observer's topic comes from a variable."));
    for (const m of lx.code.matchAll(new RegExp(SEP + "(?:registerFilter|registerChannelFilter)\\s*\\(", "g")))
        out.push(finding(unit, "network-intercept", "medium", m.index, lx.src.slice(Math.max(0, m.index - 40), m.index + 80), "A proxy filter sees every connection: medium at the Atlas (CAP-INTERCEPT), grade B."));
}

/** Zotero's own tables (analyze.ts:600-604). */
const ZOTERO_TABLES = new Set(("items itemData itemDataValues itemCreators creators collections collectionItems tags itemTags itemAttachments itemNotes itemAnnotations libraries groups settings syncedSettings fields itemTypes itemTypeFields creatorTypes relations itemRelations collectionRelations deletedItems deletedCollections deletedSearches savedSearches savedSearchConditions feeds feedItems users version storageDeleteLog syncDeleteLog syncCache syncQueue retractedItems publicationsItems proxies proxyHosts fulltextItems fulltextWords fulltextItemWords charsets fileTypes fileTypeMimeTypes translatorCache dbDebug1").toLowerCase().split(" "));
/** An SQL statement that writes, and the table it names (after analyze.ts:608-610). */
const SQL_WRITE = /^\s*(?:--[^\n]*\n\s*|\/\*[\s\S]*?\*\/\s*)*(INSERT(?:\s+OR\s+\w+)?\s+INTO|REPLACE\s+INTO|UPDATE(?:\s+OR\s+\w+)?|DELETE\s+FROM|ALTER\s+TABLE|CREATE\s+(?:(?:TEMP|TEMPORARY|UNIQUE|VIRTUAL)\s+)*(?:TABLE|INDEX|TRIGGER|VIEW)|DROP\s+(?:TABLE|INDEX|TRIGGER|VIEW))\s+(?:IF\s+(?:NOT\s+)?EXISTS\s+)?(?:["`[]?(?:main|temp)["`\]]?\.)?["`[]?(\w+)?/i;

/** SQL that writes through Zotero.DB, and opening zotero.sqlite (analyze.ts:5066-5071, 9379-9380). */
function dbFindings(unit, lx, out) {
    for (const m of lx.code.matchAll(/(?<![\w$.])Zotero\s*\.\s*DB\s*\.\s*(?:query|queryAsync|queryTx|queryTxAsync|valueQueryAsync|rowQueryAsync|columnQueryAsync)\s*\(/g)) {
        const { args } = argsAt(lx.code, m.index + m[0].length - 1, lx.bare);
        if (!args.length) continue;
        const sql = textOf(lx, args[0][0], args[0][1]);
        const w = sql && sql.match(SQL_WRITE);
        if (!w) continue;
        const table = w[2] || "";
        const zotero = !table || ZOTERO_TABLES.has(table.toLowerCase());
        out.push(finding(unit, zotero ? "db-write-zotero" : "db-write", zotero ? "high" : "medium", m.index, sql,
            zotero ? "SQL that writes " + (table ? "Zotero's table " + table : "a table built at run time") + ": high at the Atlas (CAP-DB-WRITE-ZOTERO), grade C."
                : "Its own table " + table + " in zotero.sqlite: medium at the Atlas (CAP-DB-WRITE-OWN), grade B."));
    }
    for (const m of lx.code.matchAll(/([\w$.\s]{0,60})\.\s*(?:openDatabase|openUnsharedDatabase|openConnection)\s*\(/g)) {
        if (!/storage|Sqlite|mozIStorage/i.test(m[1] + lx.src.slice(Math.max(0, m.index - 60), m.index))) continue;
        const { args, close } = argsAt(lx.code, m.index + m[0].length - 1, lx.bare);
        const region = lx.src.slice(m.index, close > 0 ? close : m.index + 300);
        if (args.length && /zotero\.sqlite/i.test(region))
            out.push(finding(unit, "sqlite-direct", "high", m.index, region, "Opens zotero.sqlite itself: high at the Atlas (CAP-DB-WRITE-ZOTERO), grade C."));
    }
}

// ---------------------------------------------------------------------------------------------
// Hidden characters (analyze.ts:9492-9597)

const BIDI_OPEN = new Set([0x202a, 0x202b, 0x202d, 0x202e, 0x2066, 0x2067, 0x2068]);
const BIDI_CLOSE = new Set([0x202c, 0x2069]);
const DATA_RUN = 32;

const inSorted = (sorted, offset) => {
    let lo = 0, hi = sorted.length - 1;
    while (lo <= hi) {
        const mid = (lo + hi) >> 1;
        const [a, b] = sorted[mid];
        if (offset < a) hi = mid - 1; else if (offset >= b) lo = mid + 1; else return true;
    }
    return false;
};

/**
 * Trojan-Source characters, comments included (the Atlas reads the whole text): a direction override
 * or isolate still open at the end of its line and followed by letters, outside a regex literal, not
 * next to a `-` (a regex range) and not a lone lookup-table string; a tag character (outside a flag
 * emoji); runs of 4 zero-width characters (32 inside a string) or variation selectors. Each is high.
 * Written as `⁨`-style escapes, none of them is in the text and none is found.
 */
export function hiddenCharacters(text, regexes, stringRanges) {
    const hits = [];
    const strings = [...stringRanges].sort((a, b) => a[0] - b[0]);
    const tableEntry = (at, len) => {
        const q = text[at - 1];
        if ((q !== '"' && q !== "'") || text[at + len] !== q) return false;
        const end = text.indexOf("\n", at);
        const rest = text.slice(at + len + 1, end < 0 ? undefined : end).replace(/"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'/g, "");
        return /^[\s\d.:,\]}-]*$/.test(rest);
    };
    let open = [];
    const endLine = () => { for (const o of open) hits.push({ kind: "bidi-control", cp: o.cp, offset: o.offset }); open = []; };
    const runs = {};
    let i = 0, flag = false;
    for (const ch of text) {
        const cp = ch.codePointAt(0);
        if (cp === 10) endLine();
        if (cp === 0x1f3f4 || (flag && cp >= 0xe0020 && cp <= 0xe007f)) { flag = true; i += ch.length; continue; }
        flag = false;
        if (BIDI_OPEN.has(cp) && !inSorted(regexes, i) && text[i - 1] !== "-" && text[i + ch.length] !== "-"
            && /[A-Za-z]/.test(text.slice(i + ch.length, i + ch.length + 8)) && !tableEntry(i, ch.length))
            open.push({ cp, offset: i });
        else if (BIDI_CLOSE.has(cp)) open.pop();
        const kind = cp >= 0xe0000 && cp <= 0xe007f ? "tag-character"
            : cp === 0x200b || cp === 0x200c || cp === 0x2060 || (cp === 0xfeff && i > 0) ? "zero-width"
                : (cp >= 0xfe00 && cp <= 0xfe0f) || (cp >= 0xe0100 && cp <= 0xe01ef) ? "variation-selector" : null;
        if (kind === "zero-width" || kind === "variation-selector") {
            const r = runs[kind] || (runs[kind] = { start: i, len: 0, need: 4 });
            if (r.len === 0) { r.start = i; r.need = kind === "zero-width" && inSorted(strings, i) ? DATA_RUN : 4; }
            r.len++;
            if (r.len === r.need) hits.push({ kind, cp, offset: r.start });
        } else {
            for (const k of Object.keys(runs)) runs[k].len = 0;
            if (kind) hits.push({ kind, cp, offset: i });
        }
        i += ch.length;
    }
    endLine();
    return hits;
}

// ---------------------------------------------------------------------------------------------
// Obfuscation signals (analyze.ts:6967-6990, 9321-9349, 11971-12003)

/**
 * Obfuscator output (analyze.ts:9321-9349), matched on the text with comments blanked.
 * @type {Array<[RegExp, string]>}
 */
const SIGNATURES = [
    [/\(\s*(['"])\(\(\(\.\+\)\+\)\+\)\+\$\1\s*\)/, "obfuscator-signature"],
    [/['"]jsjiami\.com\.v\d/i, "obfuscator-signature"],
    [/['"]sojson\.v\d/i, "obfuscator-signature"],
    [/['"]debu['"]\s*\+\s*['"]gger['"]/, "obfuscator-signature"],
    [/while\s*\(\s*(?:!!\s*\[\s*\]|!0|true)\s*\)\s*\{\s*switch\s*\(\s*[\w$]+\s*\[\s*[\w$]+\s*\+\+\s*\]\s*\)/, "control-flow-flattening"],
    [/\b([\w$]+)\s*=\s*\1\s*-\s*(?:-?\s*(?:0x[0-9a-fA-F]+|\d+)|\([^()]{0,80}\)|[\w$.]+)\s*;[^{}]{0,80}?\[\s*\1\s*\]/, "string-array-accessor"],
    [/\[['"]push['"]\]\(\s*[\w$]+\[['"]shift['"]\]\(\s*\)\s*\)/, "string-array-rotation"],
];
const KEYWORDS = new Set(("break case catch class const continue debugger default delete do else export extends finally for function if import in instanceof let new return super switch this throw try typeof var void while with yield await async static get set of true false null undefined").split(" "));

/** A unit's obfuscation counts: names, `_0x` names, string bytes, escaped printable bytes, signatures. */
export function obfuscationCounts(lx) {
    let identifiers = 0, hex = 0, firstHex = -1;
    for (const m of lx.code.matchAll(/[A-Za-z_$][\w$]*/g)) {
        if (KEYWORDS.has(m[0])) continue;
        identifiers++;
        if (/^_0x[0-9a-f]{3,}$/i.test(m[0])) { hex++; if (firstHex < 0) firstHex = m.index; }
    }
    let raw = 0, escapes = 0, firstEscape = -1;
    for (const s of lx.strings) {
        if (s.template) continue;
        raw += s.quoted[1] - s.quoted[0];
        const n = (s.raw.match(/\\x[2-7][0-9a-f]|\\u00[2-7][0-9a-f]/gi) || []).length;
        if (n) { escapes += n * 4; if (firstEscape < 0) firstEscape = s.quoted[0]; }
    }
    const signatures = [];
    for (const [re, kind] of SIGNATURES) {
        const m = re.exec(lx.bare);
        if (m) signatures.push({ kind, offset: m.index });
    }
    return { identifiers, hex, firstHex, raw, escapes, firstEscape, signatures };
}

/**
 * The Atlas's verdict from per-file counts (analyze.ts:6975-6990, 11987-12003; preview.ts:454-456):
 * two kinds of structural signal, or one backed by a second file or by dense escapes in its file, is
 * obfuscated (high); one signal alone, or dense escapes alone, is "possibly obfuscated" (medium).
 */
export function obfuscationVerdict(perFile) {
    const signals = [];
    for (const [file, c] of Object.entries(perFile)) {
        if (c.hex >= 50 && c.hex / Math.max(1, c.identifiers) >= 0.02) signals.push({ kind: "hex-identifiers", file, offset: c.firstHex });
        if (c.raw >= 2000 && c.escapes / c.raw >= 0.3) signals.push({ kind: "escape-density", file, offset: c.firstEscape });
        for (const s of c.signatures) signals.push({ kind: s.kind, file, offset: s.offset });
    }
    const strong = signals.filter((s) => s.kind !== "escape-density");
    const kinds = new Set(strong.map((s) => s.kind));
    const files = new Set(strong.map((s) => s.file));
    const backed = signals.some((s) => s.kind === "escape-density" && files.has(s.file));
    let confidence = null;
    if (kinds.size >= 2) confidence = "high";
    else if (kinds.size === 1 && (files.size >= 2 || backed)) confidence = "medium";
    else if (kinds.size === 1 || signals.length) confidence = "low";
    return { signals, confidence, concern: confidence === null ? "none" : confidence === "low" ? "medium" : "high" };
}

// ---------------------------------------------------------------------------------------------
// Where data goes (preview.ts:340-439; hosts.ts:212-309)

/** Host and scheme of an absolute address, or null when it is no destination (hosts.ts hostOf). */
export function hostOf(url) {
    const m = /^(https?|wss?):\/\/(?:[^@/?#\s]*@)?(\[[0-9a-f:]+\]|[a-z0-9.-]*)/i.exec(url);
    if (!m) return null;
    const host = m[2].toLowerCase().replace(/^\[|\]$/g, "").replace(/\.$/, "");
    if (!host || /[{}$<>%]/.test(host) || !(host.includes(".") || host === "localhost" || host.includes(":"))) return null;
    if (!/^[a-z0-9.:-]+$/.test(host) || /\.\.|^\.|^-/.test(host)) return null;
    if (/\.(invalid|test|example|local|lan|internal|home|plugin)$/.test(host)) return null;
    if (/(^|\.)example\.(com|org|net)$|^(www\.|api\.)?your-[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]+$/.test(host)) return null;
    if (/^\d{1,3}(\.\d{1,3}){0,2}\.?$/.test(host)) return null;
    return { scheme: m[1].toLowerCase(), host };
}

const IPV4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/;
function privateIp(host) {
    if (host === "localhost" || host.endsWith(".localhost")) return true;
    if (host.includes(":")) return /^(::1?|f[cd][0-9a-f]{0,2}:.*|fe[89ab][0-9a-f]?:.*)$/i.test(host);
    const m = host.match(IPV4);
    if (!m) return false;
    const a = Number(m[1]), b = Number(m[2]);
    return a === 0 || a === 10 || a === 127 || (a === 169 && b === 254) || (a === 192 && b === 168) || (a === 172 && b >= 16 && b <= 31) || (a === 100 && b >= 64 && b <= 127);
}

/** A host's entry in scripts/atlas-known.json: exact, `*.suffix`, then its www twin (hosts.ts:232-270). */
export function knownHost(known, host) {
    const hosts = known.hosts || {};
    if (hosts[host]) return hosts[host];
    for (const [pat, entry] of Object.entries(hosts)) {
        if (!pat.startsWith("*")) continue;
        const suffix = pat.slice(1);
        if (host.endsWith(suffix) || (suffix.startsWith(".") && host === suffix.slice(1))) return entry;
    }
    const twin = host.startsWith("www.") ? host.slice(4) : "www." + host;
    return hosts[twin] || null;
}

const SERVICE_WORDS = new Set(["api", "endpoint", "backend", "server", "host", "base"]);
const PAGE_WORDS = new Set(["page", "doc", "docs", "privacy", "homepage", "help", "site", "web", "frontend", "login", "dashboard", "link", "href"]);
const words = (name) => name.replace(/([a-z0-9])([A-Z])/g, "$1_$2").toLowerCase().split(/[^a-z]+/).filter(Boolean);

/** A developer's address used as a server, not a page (preview.ts:313-326). */
function developerService(host, url, line) {
    if (/^([a-z0-9]+-)?api[.-]/.test(host)) return true;
    if (new RegExp("https?://" + esc(host) + "(:\\d+)?/api/").test(url)) return true;
    const assigned = new RegExp("([A-Za-z_$][\\w$]*)\\s*[:=][^\"'`]{0,60}[\"'`]https?://" + esc(host) + "\\b").exec(line);
    if (!assigned) return false;
    const w = words(assigned[1]);
    return w.some((x) => SERVICE_WORDS.has(x)) && !w.some((x) => PAGE_WORDS.has(x));
}

/** The addresses in a unit's strings: { url, scheme, host, at }. */
export function addressesIn(lx) {
    const out = [];
    for (const s of lx.strings) {
        if (s.value.indexOf("://") < 0) continue;
        for (const m of s.value.matchAll(/\b(?:https?|wss?):\/\/[^\s"'`<>()\\]+/gi)) {
            const h = hostOf(m[0]);
            if (h) out.push({ url: m[0], scheme: h.scheme, host: h.host, at: s.quoted[0] });
        }
    }
    return out;
}

/**
 * One finding per host named in the code (comments do not count). The Atlas counts a named host when
 * its table classes it as a service (scholarly, Zotero, AI, translation, integration: low, DS-NAMED),
 * developer server, cloud function or telemetry (medium, even untraced), a public bare IP (medium),
 * and any host once it traces a request to it (unknown: medium). Its main ways of tracing are followed
 * here (`requested` of an address: why it is taken for a request, requestsTraced): a host recorded as
 * unknown is then medium, requested in fact or not. Not all of them are, so a host it does not know is
 * medium until scripts/atlas-known.json records it, with the Atlas's category at the pinned host table and
 * the reason it is shipped.
 */
export function hostFindings(addresses, known) {
    const ignore = new Set((known.ignore || []).map((h) => h.toLowerCase()));
    const devNames = (known.developerNames || []).map((n) => n.toLowerCase());
    const plain = known.plainHttp || [];
    const byHost = new Map();
    for (const a of addresses) {
        if (ignore.has(a.host)) continue;
        const key = a.host + (a.scheme === "http" || a.scheme === "ws" ? " (plain)" : "");
        if (!byHost.has(key)) byHost.set(key, []);
        byHost.get(key).push(a);
    }
    const out = [];
    for (const [key, list] of byHost) {
        const a = list[0];
        const host = a.host;
        const base = { cap: "data-sharing", label: LABEL["data-sharing"], file: a.file, offset: a.offset, evidence: a.url.slice(0, 160), host, count: list.length };
        if (key.endsWith(" (plain)") && !privateIp(host)) {
            const ok = list.every((x) => plain.some((p) => x.url.startsWith(p)));
            out.push({ ...base, cap: ok ? "data-sharing" : "sends-unencrypted", label: ok ? LABEL["data-sharing"] : LABEL["sends-unencrypted"], concern: ok ? "none" : "medium",
                why: ok ? "plain http, recorded in atlas-known.json plainHttp (an identifier, never requested)" : "A plain-http address not recorded in atlas-known.json plainHttp: medium at the Atlas when it carries the user's text or keys (CAP-SENDS-UNENCRYPTED). Use https, or record why it is never requested." });
            continue;
        }
        if (privateIp(host)) { out.push({ ...base, concern: "none", why: "this computer or a local network: none (DS-USER-CONFIGURED)" }); continue; }
        if (IPV4.test(host) || host.includes(":")) { out.push({ ...base, concern: "medium", why: "A public bare IP address: medium at the Atlas (DS-UNKNOWN), grade B." }); continue; }
        const entry = knownHost(known, host);
        const dev = devNames.some((d) => host.includes(d)) && list.some((x) => developerService(host, x.url, x.line || ""));
        if (dev) { out.push({ ...base, concern: "medium", why: "The developer's own address used as a server (an API host, an /api/ path or a constant named for one): medium at the Atlas (DS-DEVELOPER), grade B." }); continue; }
        if (!entry) {
            out.push({ ...base, concern: "medium", why: "A host scripts/atlas-known.json does not record. If the Atlas's host table (pipeline/data/hosts.yaml) does not know it, any request it can trace to it is DS-UNKNOWN (medium, grade B); a developer server, cloud function or telemetry host is medium even untraced. Check hosts.yaml, then record the host with its category and why it is shipped; an unknown host the code requests is a decision for the maintainer." });
            continue;
        }
        const cat = entry.category;
        if (cat === "developer-server" || cat === "cloud-function" || cat === "telemetry")
            out.push({ ...base, concern: "medium", why: cat + ": counted at the Atlas even when only named (preview.ts:228-238): DS-DEVELOPER / DS-TELEMETRY, grade B." });
        else if (cat === "unknown" && list.some((x) => x.requested)) {
            const r = list.find((x) => x.requested);
            out.push({ ...base, file: r.file, offset: r.offset, evidence: r.url.slice(0, 160), concern: "medium",
                why: "Unknown to the Atlas's host table, and it would take this address for a request (DS-UNKNOWN, grade B), sent or not: " + r.requested + "." +
                    (/ through |built on a base/.test(r.requested) ? " It finds a function's callers by the bare name in the whole file: for a link that is never requested, give the function that passes the address on a name no other function of the bundle has." : "") });
        }
        else if (cat === "unknown")
            out.push({ ...base, concern: "low", why: "Unknown to the Atlas's host table, untraced today (" + (entry.note || "recorded") + "). Medium (grade B) once a request to it can be traced: keep it behind the helper, or get it into hosts.yaml." });
        else out.push({ ...base, concern: ["code-hosting", "cdn", "documentation"].includes(cat) ? "none" : "low", why: cat + " (Atlas host table " + ATLAS_PIN.hostTable + ")" });
    }
    return out;
}

// ---------------------------------------------------------------------------------------------
// Pages: the scripts inside HTML / XHTML / XUL

/**
 * A page's inline scripts as code units ({ text, base }: base is the offset in the page), and its
 * web scripts (`<script src="https://...">`: remote-script, low at the Atlas, preview.ts:480).
 */
export function pageScripts(html) {
    const units = [], remote = [];
    for (const m of html.matchAll(/<((?:[\w-]+:)?script)\b([^>]*?)(\/?)>/gi)) {
        const attrs = m[2];
        const src = /\bsrc\s*=\s*["']([^"']*)["']/i.exec(attrs);
        if (src) { if (/^https?:\/\//i.test(src[1])) remote.push({ url: src[1], offset: m.index }); continue; }
        if (m[3] === "/") continue;
        const start = m.index + m[0].length;
        const endRe = new RegExp("</" + esc(m[1]) + "\\s*>", "ig");
        endRe.lastIndex = start;
        const end = endRe.exec(html);
        const stop = end ? end.index : html.length;
        // CDATA markers blanked, offsets kept.
        const text = html.slice(start, stop).replace(/<!\[CDATA\[|\]\]>/g, (x) => " ".repeat(x.length));
        units.push({ text, base: start });
    }
    return { units, remote };
}

// ---------------------------------------------------------------------------------------------
// The whole check

/**
 * Every finding over the add-on's code units ({ file, text, base }: an HTML page's script carries the
 * offset of its text in the page). `known` is scripts/atlas-known.json. Returns { findings, installs }.
 */
export function scanUnits(units, known) {
    const findings = [];
    const installs = {};
    const addresses = [];
    const perFile = {};
    for (const unit of units) {
        const lx = lex(unit.text);
        capabilityFindings(unit, lx, findings);
        evalFindings(unit, lx, findings);
        settingsFindings(unit, lx, findings);
        installFindings(unit, lx, findings, installs);
        addonFindings(unit, lx, findings);
        interceptFindings(unit, lx, findings);
        dbFindings(unit, lx, findings);
        for (const h of hiddenCharacters(unit.text, lx.regexes, lx.strings.map((s) => s.quoted)))
            findings.push(finding(unit, "hidden-characters", "high", h.offset, "U+" + h.cp.toString(16).toUpperCase().padStart(4, "0") + " (" + h.kind + ")",
                "Trojan-Source characters: high at the Atlas (ST-UNICODE), grade C. Write them as \\u escapes."));
        const traced = requestsTraced(unit.text);
        if (!traced.read) findings.push(finding(unit, "coverage", "low", 0, "did not parse", "Its requests are not followed: the file does not parse here."));
        for (const a of addressesIn(lx)) {
            if (traced.requested.has(a.at)) a.requested = traced.requested.get(a.at);
            const lineStart = unit.text.lastIndexOf("\n", a.at) + 1;
            const lineEnd = unit.text.indexOf("\n", a.at);
            addresses.push({ ...a, file: unit.file, offset: (unit.base || 0) + a.at, line: unit.text.slice(lineStart, lineEnd < 0 ? undefined : lineEnd) });
        }
        const c = obfuscationCounts(lx);
        const p = perFile[unit.file] || (perFile[unit.file] = { identifiers: 0, hex: 0, firstHex: -1, raw: 0, escapes: 0, firstEscape: -1, signatures: [] });
        p.identifiers += c.identifiers; p.hex += c.hex; p.raw += c.raw; p.escapes += c.escapes;
        if (p.firstHex < 0 && c.firstHex >= 0) p.firstHex = (unit.base || 0) + c.firstHex;
        if (p.firstEscape < 0 && c.firstEscape >= 0) p.firstEscape = (unit.base || 0) + c.firstEscape;
        for (const s of c.signatures) p.signatures.push({ kind: s.kind, offset: (unit.base || 0) + s.offset });
    }
    for (const h of hostFindings(addresses, known)) findings.push(h);
    const ob = obfuscationVerdict(perFile);
    if (ob.concern !== "none") {
        const s = ob.signals[0];
        findings.push({ cap: "obfuscation", label: LABEL.obfuscation, concern: ob.concern, file: s.file, offset: Math.max(0, s.offset), evidence: ob.signals.map((x) => x.kind + " in " + x.file).join(", "),
            why: ob.concern === "high" ? "Obfuscated at the Atlas (ST-OBFUSCATED): grade C." : "Possibly obfuscated at the Atlas (ST-OBFUSCATION-POSSIBLE): grade B." });
    }
    for (const [method, n] of Object.entries(installs)) {
        const pinned = (known.installSites || {})[method] || 0;
        if (n > pinned)
            findings.push({ cap: "self-installs", label: LABEL["self-installs"], concern: "medium", file: "(all files)", offset: 0, evidence: method + ": " + n + " call sites, " + pinned + " recorded in atlas-known.json installSites",
                why: "A new install route. The Atlas rates a silent one medium even with a hash over https (network:silent:checked), high without: a decision for the maintainer, then record the count." });
    }
    return { findings, installs };
}

/**
 * Coverage (preview.ts:245-252; analyze.ts:281-282): no code, a code file over 64 MiB, a total over
 * 256 MiB, or more than 20% of the code bytes unparsed means no grade at all.
 */
export const MAX_FILE = 64 * 1024 * 1024;
export const MAX_TOTAL = 256 * 1024 * 1024;
export function coverageFindings(files) {
    const out = [];
    const total = files.reduce((n, f) => n + f.bytes, 0);
    const failed = files.filter((f) => f.parsed === false).reduce((n, f) => n + f.bytes, 0);
    const big = files.filter((f) => f.bytes > MAX_FILE);
    if (!files.length) out.push({ cap: "coverage", label: LABEL.coverage, concern: "high", file: "(none)", offset: 0, evidence: "no code file", why: "No code read: not graded." });
    for (const f of big) out.push({ cap: "coverage", label: LABEL.coverage, concern: "high", file: f.path, offset: 0, evidence: f.bytes + " bytes > " + MAX_FILE, why: "A code file over 64 MiB is skipped: not graded." });
    if (total > MAX_TOTAL) out.push({ cap: "coverage", label: LABEL.coverage, concern: "high", file: "(all files)", offset: 0, evidence: total + " bytes > " + MAX_TOTAL, why: "Over 256 MiB of code: not graded." });
    if (total && failed / total > 0.2) out.push({ cap: "coverage", label: LABEL.coverage, concern: "high", file: files.filter((f) => f.parsed === false).map((f) => f.path).join(", "), offset: 0,
        evidence: failed + " of " + total + " code bytes did not parse", why: "More than 20% of the code bytes unparsed: not graded (OV-INSUFFICIENT)." });
    for (const f of files.filter((x) => x.parsed === false))
        if (!(total && failed / total > 0.2)) out.push({ cap: "coverage", label: LABEL.coverage, concern: "low", file: f.path, offset: 0, evidence: "did not parse: " + (f.error || ""), why: "Scanned for patterns only at the Atlas; more than 20% of the bytes unparsed means no grade." });
    return out;
}

/** The grade the findings give (score.ts:1035-1077; preview.ts:660-667): A, B, C, or "–" (not graded). */
export function gradeOf(findings) {
    if (findings.some((f) => f.cap === "coverage" && f.concern === "high")) return { letter: "–", label: "not graded", worst: "high" };
    let worst = "none";
    for (const f of findings) if (RANK[f.concern] > RANK[worst]) worst = f.concern;
    const r = RANK[worst];
    return r >= 3 ? { letter: "C", label: "Not recommended", worst } : r >= 2 ? { letter: "B", label: "Use with care", worst } : { letter: "A", label: "Recommended", worst };
}

/** Whether the run fails: any finding above low, or a grade below A. */
export function fails(findings) {
    return findings.some((f) => RANK[f.concern] > RANK.low) || gradeOf(findings).letter !== "A";
}
