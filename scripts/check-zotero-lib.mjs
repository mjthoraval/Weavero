// The decisions of `npm run check:zotero` (scripts/check-zotero.mjs): which of Zotero's internal names
// Weavero's source leans on, and what became of each between two Zotero builds. Pure: texts in, findings
// out, no Node module, so test/unit/check-zotero.unit.ts feeds it small invented inputs.
//
// It reads tokens, not a syntax tree (TypeScript 7 has no parser API, and no package is added for this).
// The filter that makes it usable is the comparison itself: a name counts only when the OLDER Zotero has
// it, so Weavero's own names fall out without a list, and a name Weavero also gives to things of its own
// is judged only where it is read off an object that is plainly Zotero's.
import { stripNonCode } from "./check-any-lib.mjs";
import { argsAt, lex, lineStarts, lineOf } from "./check-atlas-lib.mjs";

const IDENT = "[A-Za-z_$][\\w$]*";
const KEYWORDS = new Set(["if", "for", "while", "switch", "catch", "with", "return", "typeof", "function", "super",
    "constructor", "do", "else", "new", "await", "import", "in", "of", "case", "delete", "void", "throw", "yield"]);

// ---------------------------------------------------------------------------------------------
// Zotero's side

/** Which part of Zotero a file of app/omni.ja is, or null for what Weavero does not touch. */
export function partOf(file) {
    if (/^chrome\/content\/(?:zotero\/(?:ace|locale|test|tools)|scaffold)\//.test(file)) return null;
    if (/^chrome\/content\/zotero(?:-platform)?\/.*\.(?:m?jsx?|x?html)$/.test(file)) return "zotero";
    if (/^resource\/reader\/pdf\/(?:build\/pdf|web\/viewer)\.mjs$/.test(file)) return "reader";
    if (/^resource\/reader\/[^/]+\.(?:js|html)$/.test(file)) return "reader";
    if (/^resource\/note-editor\/[^/]+\.(?:js|html)$/.test(file)) return "note-editor";
    if (/^chrome\/(?:skin|content\/zotero-platform)\/.*\.css$/.test(file) || /^resource\/(?:reader|note-editor)\/[^/]+\.css$/.test(file)) return "style";
    if (/^(?:chrome\/locale|localization)\/en-US\/.*\.(?:ftl|dtd|properties)$/.test(file)) return "string";
    if (/^defaults\/preferences\/.*\.js$/.test(file)) return "pref";
    return null;
}

/** The bracket closing each `(` and `{` of a script. */
export function matchBrackets(code) {
    const close = new Map(), stack = [];
    for (let i = 0; i < code.length; i++) {
        const c = code.charCodeAt(i);
        if (c === 40 || c === 123) stack.push(i);
        else if (c === 41 || c === 125) {
            const want = c === 41 ? 40 : 123;
            while (stack.length && code.charCodeAt(stack[stack.length - 1]) !== want) stack.pop();
            if (stack.length) close.set(stack.pop(), i);
        }
    }
    return close;
}

/** The functions of one script: { name, params, start, end } (offsets of the whole definition, body
 *  included). Methods, `function name()`, `name = function`, `name: function`, `name = (a) => {`. */
export function functionsOf(code) {
    const close = matchBrackets(code), out = [];
    const add = (name, start, open) => {
        const shut = close.get(open);
        if (shut === undefined || KEYWORDS.has(name)) return;
        const m = /^\s*(?:=>\s*)?\{/.exec(code.slice(shut + 1, shut + 40));
        if (!m) return;
        const end = close.get(shut + m[0].length);
        if (end !== undefined) out.push({ name, params: code.slice(open + 1, shut).replace(/\s+/g, " ").trim(), start, end: end + 1 });
    };
    for (const m of code.matchAll(new RegExp(`(?<![\\w$.])(#?${IDENT})\\s*\\(`, "g"))) add(m[1], m.index, m.index + m[0].length - 1);
    for (const m of code.matchAll(new RegExp(`(${IDENT})\\s*[:=]\\s*(?:async\\s*)?(?:function\\s*\\*?\\s*(?:${IDENT})?\\s*)?\\(`, "g"))) add(m[1], m.index, m.index + m[0].length - 1);
    return out.sort((a, b) => a.start - b.start);
}

/** The names a script defines: methods and functions, `x.name =`, `name:` keys, class fields. */
export function definedIn(code, fns = functionsOf(code)) {
    const s = new Set(fns.map(f => f.name));
    for (const m of code.matchAll(new RegExp(`\\.\\s*(${IDENT})\\s*=(?![=>])`, "g"))) s.add(m[1]);
    for (const m of code.matchAll(new RegExp(`(?<![\\w$.?])(${IDENT})\\s*:(?!:)`, "g"))) s.add(m[1]);
    for (const m of code.matchAll(new RegExp(`(?:^|[;{}])[ \\t]*(?:static )?(${IDENT})[ \\t]*(?:=(?![=>])|;)`, "gm"))) s.add(m[1]);
    return s;
}

/** The members a script gives its own objects: functions, `this.x =`, `Zotero.X =`, class fields; not the keys
 *  and variables that merely bear the name, nor a short getter that only says the name was removed. */
export function membersIn(code, fns = functionsOf(code)) {
    const s = new Set(fns.filter(f => f.end - f.start > 700 || !/\bthrow\b|warnRemoved|[dD]eprecat/.test(code.slice(f.start, f.end))).map(f => f.name));
    const own = new Set(Array.from(code.matchAll(/\bthis\.([A-Za-z_$][\w$]*)/g), m => m[1]));
    for (const m of code.matchAll(new RegExp(`\\b(?:this|Zotero)\\.(${IDENT})\\s*=(?![=>])`, "g"))) s.add(m[1]);
    for (const m of code.matchAll(new RegExp(`^[ \\t]*(?:static )?(${IDENT})[ \\t]*(?:=(?![=>])[^;]*)?;`, "gm"))) if (own.has(m[1])) s.add(m[1]);
    return s;
}

/** One function's text without comments, on one line; webpack's module numbers taken out. */
export function plainBody(text) {
    return lex(text).bare.replace(/\s+/g, " ").replace(/(_WEBPACK_IMPORTED_MODULE_|__webpack_require__\()\d+/g, "$1N").trim();
}

/** Ids, classes and element names of a page or a script's strings: every word a selector could name. */
const words = (text) => text.match(/[A-Za-z_][\w-]*/g) || [];

/**
 * One Zotero, indexed. `files`: [{ file, text }] (paths as in app/omni.ja); `names`: every path in it (for
 * icons and pages); `platform`: a Set of the names in the Firefox library, null when both have the same
 * Firefox; `library`: a function that gives that Set, asked only about a name that seems gone;
 * `toolkit`: the same for the words of Firefox's own pages and styles (the other omni.ja).
 */
export function indexZotero({ files, names = [], platform = null, library = null, toolkit = null }) {
    const z = { files: new Map(), mentions: new Map(), defs: new Map(), allWords: new Set(), made: new Set(), css: new Set(),
        strings: new Set(), prefs: new Set(), paths: new Set(names), platform, library, toolkit, csp: new Map() };
    for (const { file, text } of files) {
        const part = partOf(file);
        if (!part) continue;
        if (part === "string") {
            const re = file.endsWith(".ftl") ? /^([A-Za-z][\w-]*)\s*=/gm : file.endsWith(".dtd") ? /<!ENTITY\s+([\w.-]+)/g : /^([\w.-]+)\s*=/gm;
            for (const m of text.matchAll(re)) z.strings.add(m[1]);
            continue;
        }
        if (part === "pref") { for (const m of text.matchAll(/pref\(\s*["']([^"']+)["']/g)) z.prefs.add(m[1]); continue; }
        if (part === "style") {
            for (const m of text.matchAll(/--[\w-]+/g)) z.css.add(m[0]);
            for (const w of words(text)) z.allWords.add(w);
            continue;
        }
        for (const w of words(text)) { z.allWords.add(w); z.made.add(w); }
        if (file.endsWith("html")) {
            const m = /<meta[^>]*Content-Security-Policy[^>]*>/i.exec(text);
            z.csp.set(file, m ? (/content\s*=\s*"([^"]*)"|content\s*=\s*'([^']*)'/i.exec(m[0]) || []).slice(1).find(Boolean) || "" : "");
            continue;
        }
        const code = stripNonCode(text);
        const all = functionsOf(code);
        const rec = { file, part, text, code, all, defs: definedIn(code, all), members: membersIn(code, all), fns: null, words: null };
        z.files.set(file, rec);
        for (const m of code.matchAll(/[A-Za-z_$][\w$]*/g)) z.mentions.set(m[0], (z.mentions.get(m[0]) || 0) + 1);
        for (const d of rec.defs) { let a = z.defs.get(d); if (!a) z.defs.set(d, a = []); a.push(file); }
    }
    return z;
}

/** The functions called `name` in one file of an indexed Zotero: { params, body }. */
export function bodiesOf(z, file, name) {
    const f = z.files.get(file);
    if (!f) return [];
    if (!f.fns) {
        f.fns = new Map();
        for (const x of f.all) { let a = f.fns.get(x.name); if (!a) f.fns.set(x.name, a = []); if (!a.some(y => y.end === x.end)) a.push(x); }
    }
    return (f.fns.get(name) || []).map(x => ({ params: x.params, body: plainBody(f.text.slice(x.start, x.end)) }));
}

// ---------------------------------------------------------------------------------------------
// Weavero's side

/** The braces' content of `interface X {…}`, `type X = {…}`, `as {…}` blanked: a type that describes
 *  Zotero's object is not a definition of Weavero's own. */
export function blankTypes(code) {
    const out = code.split("");
    const re = /\binterface\s+[\w$]+[^{;]*\{|\btype\s+[\w$]+(?:<[^>]*>)?\s*=[^{;=]*\{|\bas\s+(?:unknown\s+as\s+)?\{|[\w$)\]?]\s*:\s*\{(?=\s*[\w$]+\??\s*:\s*(?:any|unknown|string|number|boolean)\b)/g;
    for (const m of code.matchAll(re)) {
        let depth = 0, i = m.index + m[0].length - 1;
        for (; i < code.length; i++) {
            if (code[i] === "{") depth++;
            else if (code[i] === "}" && --depth === 0) break;
        }
        for (let k = m.index; k < i; k++) if (out[k] !== "\n") out[k] = " ";
    }
    return out.join("");
}

// The language's own methods: what is passed to them says nothing of Zotero.
const BUILTIN = new Set([Array.prototype, Object, Object.prototype, String.prototype, Map.prototype, Set.prototype, Promise,
    Promise.prototype, JSON, Reflect, Function.prototype, console].flatMap(o => Object.getOwnPropertyNames(o)));

// Objects that are Zotero's whatever the variable: a name read off one of them is always judged.
const ROOTS = "Zotero|ZoteroPane|Zotero_Tabs|ZoteroContextPane|_internalReader|_iframeWindow|collectionsView|itemsView|PDFViewerApplication|pdfDocument|pdfViewer|_primaryView|_lastView|_annotationManager";

/**
 * What one source file uses: { members, own, wraps, strings, passed }.
 *   members  { name, line, recv, block, rooted, called, tested }: `recv` the variable (or last member) it is
 *            read off, `block` the top-level method it stands in, `rooted` read off a ROOTS object, `tested`
 *            the code asks whether it is there (typeof, `in`, `&&`, `||`, `?`, `?.(`);
 *   own      names Weavero gives to things of its own;
 *   wraps    { name, line, recv, block }: members Weavero replaces (wvWrap, `x.name = function`);
 *   strings  { value, line };
 *   passed   { method, key, line, block }: the keys of an object given to a call, `m({ key: … })`.
 */
export function usesOf(text) {
    const lx = lex(text), code = lx.code, starts = lineStarts(text);
    const members = [], own = new Set(), wraps = [];
    // the block: how many times the code came back to depth 0 or 1
    const blockAt = [];
    { let d = 0, b = 0; for (let i = 0; i < code.length; i++) { const c = code[i]; if (c === "{") { d++; if (d <= 2) blockAt.push([i, ++b, titleOf(code, i)]); } else if (c === "}") d--; } }
    const passed = [];
    // an argument as written, or the object literal its variable was given shortly before
    const given = (arg, at) => {
        if (!/^[A-Za-z_$][\w$]*$/.test(arg)) return arg;
        const near = code.slice(Math.max(0, at - 1500), at), l = [...near.matchAll(new RegExp(`\\b(?:let|const)\\s+${arg.replace(/\$/g, "\\$")}\\s*(?::[^=;]*)?=\\s*(?=\\{)`, "g"))].pop();
        return l ? near.slice(l.index + l[0].length) : arg;
    };
    let bi = 0;
    const block = (at) => { while (bi + 1 < blockAt.length && blockAt[bi + 1][0] <= at) bi++; while (bi > 0 && blockAt[bi][0] > at) bi--; return blockAt[bi] ? blockAt[bi][1] : 0; };
    const within = (at) => { block(at); return blockAt[bi] ? blockAt[bi][2] : ""; };
    const root = new RegExp(`(?:^|[^\\w$])(?:${ROOTS})$`);
    for (const m of code.matchAll(new RegExp(`(\\?\\.|\\.(?!\\.))\\s*(${IDENT})`, "g"))) {
        if (m[1] === "." && /[\d.]/.test(code[m.index - 1] || "")) continue;
        const name = m[2], end = m.index + m[0].length;
        if (name.length < 3) continue;
        const before = code.slice(Math.max(0, m.index - 60), m.index).trimEnd().replace(/[!?]$/, "");
        const recv = (/([A-Za-z_$][\w$]*)(?:\(\s*\))?$/.exec(before) || [])[1] || "";
        const after = code.slice(end, end + 24);
        const head = code.slice(Math.max(0, m.index - 90), m.index);
        const call = /^\s*(?:\?\.)?\(/.exec(after);
        let args = 0;
        if (call) {
            const l = argsAt(code, end + call[0].length - 1, lx.bare).args;
            args = l.some(([x, y]) => /^\s*\.\.\./.test(code.slice(x, y))) ? 0 : l.length;
            for (const [x, y] of l) for (const k of keysOf(given(code.slice(x, y).trim(), m.index))) passed.push({ method: name, key: k, line: lineOf(starts, m.index), block: block(m.index) });
        }
        members.push({ name, line: lineOf(starts, m.index), recv, block: block(m.index), rooted: root.test(before),
            called: !!call, args, within: within(m.index),
            tested: /^\s*(?:&&|\|\||\?\?|\?(?!\.)|\?\.|\)\s*(?:&&|\|\||\?|return|\{)|[!=]==?\s*(?:null|undefined)\b)/.test(after) || /\bArray\.isArray\(\s*[\w$.?()!]*$/.test(head) || /typeof\s+[\w$.?()!\s]*$/.test(head) || /[(!&|]\s*!\s*[\w$.?!]*$/.test(head) });
        const as = /^\s*=(?![=>])\s*(.{0,40})/s.exec(code.slice(end, end + 60));
        if (as && recv && recv !== "this" && /^(?:async\b|function\b|\(|[A-Za-z_$][\w$]*\s*(?:;|=>))/.test(as[1])) wraps.push({ name, line: lineOf(starts, m.index), recv, block: block(m.index), assigned: true });
    }
    for (const m of code.matchAll(/\bwvWrap\s*\(\s*([^,]+),/g)) {
        const at = m.index + m[0].length;
        let k = at; while (/\s/.test(text[k])) k++;
        const s = lx.byStart.get(k), recv = (/([A-Za-z_$][\w$]*)$/.exec(m[1].replace(/\s+as\s+.*$/s, "").replace(/\)+$/, "").trim()) || [])[1] || "";
        const names = [];
        if (s) names.push(s.value);
        else {   // the name comes from a loop: for (const m of ["a", "b"])
            const v = (/^([A-Za-z_$][\w$]*)/.exec(text.slice(k)) || [])[1];
            const loop = v && [...lx.bare.slice(Math.max(0, m.index - 3000), m.index).matchAll(new RegExp(`(?:const|let)\\s+${v.replace(/\$/g, "\\$")}\\s+of\\s*\\[([^\\]]*)\\]`, "g"))].pop();
            if (loop) for (const q of loop[1].matchAll(/["']([\w$]+)["']/g)) names.push(q[1]);
        }
        for (const n of names) wraps.push({ name: n, line: lineOf(starts, m.index), recv, block: block(m.index), assigned: false });
    }
    const values = blankTypes(code);
    for (const m of values.matchAll(new RegExp(`(?:^|[{,(])[ \\t]*(${IDENT})[ \\t]*:(?!:)`, "gm"))) own.add(m[1]);
    const shut = matchBrackets(values);
    for (const m of values.matchAll(new RegExp(`(?:^|[{,;}])[ \\t]*(?:async\\s+)?(${IDENT})\\(`, "gm"))) {
        const e = shut.get(m.index + m[0].length - 1);
        if (e !== undefined && !KEYWORDS.has(m[1]) && /^\s*(?::[^{;=()]*)?\{/.test(values.slice(e + 1, e + 200))) own.add(m[1]);
    }
    for (const m of values.matchAll(new RegExp(`\\b(?:let|const|var|function\\*?|class)\\s+(${IDENT})`, "g"))) own.add(m[1]);
    const strings = lx.strings.filter(s => s.value && s.value.length < 60000).map(s => ({ value: s.value, line: lineOf(starts, s.start) }));
    return { members, own, wraps, strings, passed };
}

/** The name of the method whose block opens at `at`, "" when it is none: read from the line it opens on. */
function titleOf(code, at) {
    const line = code.slice(Math.max(code.lastIndexOf("\n", at) + 1, at - 300), at);
    const m = /^\s*(?:(?:export|async|static|function|private|const|let)\s+)*([A-Za-z_$][\w$]*)\s*(?:=[^(]*)?\(/.exec(line);
    return m && !KEYWORDS.has(m[1]) ? m[1] : "";
}

/** The features of Weavero's registry a place in its source serves: those of its file when they are few, else
 *  those whose id shares the most words with the method; none when nothing tells them apart. */
export function featuresAt(features, use) {
    const mine = features.filter(f => (f.modules || []).includes(use.file));
    if (mine.length <= 2) return mine.map(f => f.name);
    const said = new Set((use.within || "").replace(/^_*wv/, "").split(/(?=[A-Z])|_/).map(w => w.toLowerCase().replace(/s$/, "")).filter(w => w.length > 3));
    const score = mine.map(f => [f.name, f.id.split("-").filter(w => said.has(w.replace(/s$/, ""))).length]);
    const top = Math.max(...score.map(x => x[1]));
    const best = top > 0 ? score.filter(x => x[1] === top).map(x => x[0]) : [];
    return best.length <= 2 ? best : [];
}

/** The keys of an object literal given as an argument (its first level), or none. */
export function keysOf(arg) {
    const t = arg.trim();
    if (!t.startsWith("{")) return [];
    const out = [];
    let depth = 0, at = 1;
    for (let i = 0; i < t.length; i++) {
        const c = t[i];
        if (c === "{" || c === "(" || c === "[") depth++;
        else if (c === "}" || c === ")" || c === "]") depth--;
        if ((c === "," && depth === 1) || depth === 0) {
            const m = new RegExp(`^\\s*(${IDENT})\\s*(?::|\\(|$)`).exec(t.slice(at, i));
            if (m) out.push(m[1]);
            at = i + 1;
            if (depth === 0) break;
        }
    }
    return out;
}

/** Every file's uses together: names with their places, wraps, strings; `ownNames` over all files. */
export function indexSource(files) {
    const src = { names: new Map(), wraps: new Map(), strings: [], own: new Set(), groups: new Map(), hooks: new Set(), passed: [] };
    for (const { file, text } of files) {
        const u = usesOf(text);
        for (const n of u.own) src.own.add(n);
        for (const m of u.members) {
            let a = src.names.get(m.name); if (!a) src.names.set(m.name, a = []);
            a.push({ ...m, file });
            if (m.recv) { const k = file + "|" + m.block + "|" + m.recv; let g = src.groups.get(k); if (!g) src.groups.set(k, g = new Set()); g.add(m.name); }
        }
        for (const w of u.wraps) {
            if (w.assigned && (u.own.has(w.name) || /^(?:innerHTML|textContent|value|title|label|checked|hidden|src|href)$/.test(w.name) || !u.members.some(m => m.name === w.name && m.block === w.block && m.line !== w.line))) continue; let a = src.wraps.get(w.name); if (!a) src.wraps.set(w.name, a = []); a.push({ ...w, file }); }
        for (const s of u.strings) src.strings.push({ ...s, file });
        for (const k of u.passed) src.passed.push({ ...k, file });
        // the plugin's entry points Zotero calls by name
        if (/(?:^|\/)bootstrap\.js$/.test(file)) for (const m of text.matchAll(/^(?:async\s+)?function\s+(on[A-Z]\w*)/gm)) src.hooks.add(m[1]);
    }
    return src;
}

// ---------------------------------------------------------------------------------------------
// The comparison

/** Which of Zotero's files the variable of a use most likely comes from: the file that defines the most of
 *  the names read off the same variable in the same method, each name worth less the more files have it.
 *  Null when nothing stands out. */
export function placeOf(src, z, use) {
    const g = src.groups.get(use.file + "|" + use.block + "|" + use.recv) || new Set([use.name]);
    const score = new Map();
    for (const n of new Set([...g, use.name])) {
        const fs = z.defs.get(n);
        if (!fs || fs.length > 12) continue;
        for (const f of fs) score.set(f, (score.get(f) || 0) + 1 / fs.length);
    }
    const best = [...score].filter(([f]) => z.files.get(f).defs.has(use.name)).sort((a, b) => b[1] - a[1]);
    if (!best.length) return null;
    if (best.length === 1 || best[0][1] >= best[1][1] * 1.5) return best[0][0];
    return null;
}

/** Whether Weavero asks for the name before it uses it: every method that uses it also tests it. */
export function asksFirst(uses) {
    const tested = new Set(uses.filter(u => u.tested).map(u => u.file + "|" + u.block));
    return uses.length > 0 && uses.every(u => tested.has(u.file + "|" + u.block));
}

/** Whether a function's new text refuses (throws, or warns that it is going) where the old one did not:
 *  itself, or through a short function of Zotero it did not call before. */
export function nowRefuses(before, after, bodiesByName) {
    if (after.length > 600) return false;
    if (REFUSES.test(after)) return !REFUSES.test(before);
    const calls = (t) => new Set([...t.matchAll(/([A-Za-z_$][\w$]*)\s*\(/g)].map(m => m[1]));
    const old = calls(before);
    for (const n of calls(after)) if (!old.has(n) && !KEYWORDS.has(n) && bodiesByName(n).some(x => x.length < 1500 && /\bthrow\b/.test(x) && /deprecat|removed|no longer|instead/i.test(x))) return true;
    return false;
}

const REFUSES = /\bthrow\b|deprecat|\bremoved\b|no longer/i;

/**
 * What became of what Weavero uses, from the older Zotero `a` to the newer `b`:
 *   gone     { kind, name, uses, tested, why }
 *   moved    { name, file, uses, now, wrapped }    another object has it, the old one hands it on: reading it
 *            works, replacing it there does not
 *   refuses  { name, file, uses, before, after }   still there, but it now throws or warns
 *   fewer    { name, file, uses, before, after }   called with an argument it no longer takes
 *   changed  { name, file, uses, before, after }   a method Weavero wraps, or a caller of its hooks
 *   fine     how many names were looked at and found as before
 *   unjudged names Weavero also uses for its own things, gone from Zotero: counted, listed with --all
 */
export function compareZotero(src, a, b) {
    const gone = [], refuses = [], changed = [], unjudged = [];
    let fine = 0;
    const goneNames = new Set();
    for (const [name, uses] of src.names) {
        const inA = a.mentions.get(name) || 0, defA = a.defs.has(name);
        const platA = !!(a.platform && a.platform.has(name)), platB = !platA || b.platform.has(name);
        if (!inA && !platA) continue;
        const inB = b.mentions.get(name) || 0;
        const lostHere = inA > 0 && inB === 0, lostPlatform = platA && !platB && (inA > 0 || /[a-z][A-Z]/.test(name));
        if (!inA && !lostPlatform) continue;
        // a name of the platform is gone when the platform lost it; Zotero's when no script has it any more
        const lost = lostPlatform ? !b.defs.has(name) : lostHere && !(b.library && !isFunction(a, name) && b.library().has(name));
        if (!lost) { fine++; continue; }
        if (!lostPlatform && !defA && a.library && !a.library().has(name)) { unjudged.push(name); continue; }   // of another system's Firefox
        const mine = src.own.has(name);
        const judged = mine ? uses.filter(u => u.rooted) : uses;
        if (!judged.length) { unjudged.push(name); continue; }
        goneNames.add(name);
        gone.push({ kind: lostPlatform ? "platform" : "name", name, uses: judged, tested: asksFirst(judged), files: a.defs.get(name) || [] });
    }
    // still mentioned somewhere, but gone from the object it is read off
    const left = [], moved = [];
    for (const [name, uses] of src.names) {
        if (goneNames.has(name) || !a.defs.has(name)) continue;
        const by = new Map();
        for (const u of uses) {
            if (src.own.has(name) && !u.rooted && !uses.some(w => w.rooted)) continue;
            const f = placeOf(src, a, u);
            if (!f && /_|[a-z][A-Z]/.test(name) && !membersOf(b, name).length && membersOf(a, name).length) { let l = by.get(""); if (!l) by.set("", l = []); l.push(u); continue; }
            if (!f || !a.files.get(f).members.has(name) || !b.files.has(f) || b.files.get(f).members.has(name)) continue;
            let l = by.get(f); if (!l) by.set(f, l = []); l.push(u);
        }
        if (!by.size || (b.library && b.library().has(name))) continue;   // a DOM name: any object may have it
        for (const [f, l] of by) {
            const rec = { kind: "left", name, file: f, uses: l, tested: asksFirst(l), now: membersOf(b, name).slice(0, 4) };
            // the file still names it in a list of strings: it hands it on to another object
            const forwarded = !!f && new RegExp(`["']${name.replace(/\$/g, "\\$")}["']`).test(b.files.get(f).text);
            if (forwarded) moved.push({ ...rec, wrapped: (src.wraps.get(name) || []).filter(w => placeOf(src, a, w) === f) });
            else left.push(rec);
        }
    }
    gone.push(...left);
    // the keys Weavero passes in a call, which no script reads any more in a file that has the method
    const keys = new Map();
    const reads = (z, f, key) => { const r = z.files.get(f); return (r.words ||= new Set(r.code.match(/[A-Za-z_$][\w$]*/g) || [])).has(key); };
    for (const k of src.passed) {
        const files = a.defs.get(k.method);
        if (BUILTIN.has(k.method) || !files || files.length > 12) continue;
        // read in a file that has the method, and no longer in any that has it
        if (!files.some(f => reads(a, f, k.key)) || !b.defs.has(k.method) || b.defs.get(k.method).some(f => reads(b, f, k.key))) continue;
        const id = k.method + " " + k.key;
        let e = keys.get(id); if (!e) keys.set(id, e = { kind: "key", name: k.key, method: k.method, uses: [], tested: false }); e.uses.push(k);
    }
    gone.push(...keys.values());
    // called with more arguments than it takes now
    const fewer = [];
    for (const [name, uses] of src.names) {
        const files = a.defs.get(name);
        if (!files || files.length > 6 || goneNames.has(name) || !uses.some(u => u.called && u.args)) continue;
        for (const f of files) {
            const x = bodiesOf(a, f, name), y = bodiesOf(b, f, name);
            if (x.length !== 1 || y.length !== 1 || /\.\.\./.test(y[0].params) || /\barguments\b/.test(y[0].body)) continue;
            const was = countParams(x[0].params), is = countParams(y[0].params);
            if (is >= was) continue;
            const l = uses.filter(u => u.called && u.args > is && u.args <= was && (!src.own.has(name) || u.rooted) && (files.length === 1 || placeOf(src, a, u) === f));
            if (l.length) fewer.push({ name, file: f, uses: l, tested: false, before: x[0], after: y[0] });
        }
    }
    // called, and now refuses
    for (const [name, uses] of src.names) {
        const files = a.defs.get(name);
        if (!files || files.length > 8 || !uses.some(u => u.called) || goneNames.has(name)) continue;
        for (const f of files) {
            const x = bodiesOf(a, f, name), y = bodiesOf(b, f, name);
            if (x.length !== 1 || y.length !== 1 || x[0].body === y[0].body) continue;
            if (!nowRefuses(x[0].body, y[0].body, (n) => (b.defs.get(n) || []).length > 3 ? [] : (b.defs.get(n) || []).flatMap(g => bodiesOf(b, g, n).map(v => v.body)))) continue;
            const l = uses.filter(u => u.called && (!src.own.has(name) || u.rooted) && (files.length === 1 || [f, null].includes(placeOf(src, a, u))));
            if (l.length) refuses.push({ name, file: f, uses: l, tested: false, before: x[0], after: y[0] });
        }
    }
    // wrapped, and different now
    let wrapsFine = 0;
    for (const [name, wraps] of src.wraps) {
        if (!a.defs.has(name)) continue;
        const places = new Map();
        for (const w of wraps) { const f = placeOf(src, a, w); if (!f) continue; let l = places.get(f); if (!l) places.set(f, l = []); l.push(w); }
        for (const [f, l] of places) {
            const x = bodiesOf(a, f, name), y = bodiesOf(b, f, name);
            if (!x.length || !y.length) continue;
            if (x.map(v => v.body).join("\n") === y.map(v => v.body).join("\n")) { wrapsFine++; continue; }
            const i = Math.max(0, x.findIndex((v, k) => !y[k] || y[k].body !== v.body));
            changed.push({ kind: "wrapped", name, file: f, uses: l, before: x[i] || x[0], after: y[i] || y[0] });
        }
    }
    // the functions of Zotero that call the plugin's entry points
    for (const hook of src.hooks) {
        const callers = (z) => {
            const out = new Map();
            for (const [f, rec] of z.files) {
                if (rec.part !== "zotero" || !rec.text.includes(hook)) continue;
                const fns = rec.all;
                for (let i = rec.text.indexOf(hook); i >= 0; i = rec.text.indexOf(hook, i + 1)) {
                    const fn = fns.filter(x => x.start <= i && i < x.end).pop();
                    if (!fn || lex(rec.text.slice(fn.start, fn.end)).bare.indexOf(hook) < 0) continue;
                    out.set(f + "#" + fn.name, { params: fn.params, body: plainBody(rec.text.slice(fn.start, fn.end)) });
                }
            }
            return out;
        };
        const x = callers(a), y = callers(b);
        for (const k of new Set([...x.keys(), ...y.keys()])) {
            const v = x.get(k), w = y.get(k);
            if (v && w && v.body === w.body) continue;
            const [file, name] = k.split("#");
            changed.push({ kind: "hook", name: hook, file, caller: name, uses: [], before: v || null, after: w || null });
        }
    }
    // the security rule of a page Weavero works in
    for (const [page, rule] of b.csp) {
        if (!a.csp.has(page) || a.csp.get(page) === rule || partOf(page) === "zotero") continue;
        changed.push({ kind: "csp", name: page, file: page, uses: [], before: { params: "", body: a.csp.get(page) || "(none)" }, after: { params: "", body: rule || "(none)" } });
    }
    const str = compareStrings(src, a, b);
    gone.push(...str.gone); fine += str.fine;
    return { gone, moved, refuses, fewer, changed, fine, wrapsFine, unjudged };
}

/** How many parameters a function's list names. */
export function countParams(params) {
    if (!params.trim()) return 0;
    let depth = 0, n = 1;
    for (const c of params) { if ("([{".includes(c)) depth++; else if (")]}".includes(c)) depth--; else if (c === "," && !depth) n++; }
    return n;
}

/** Zotero's files whose objects have a member of that name. */
const membersOf = (z, name) => (z.defs.get(name) || []).filter(f => z.files.get(f).members.has(name));

/** Whether one of Zotero's scripts has a function of that name (not only a key or a value). */
const isFunction = (z, name) => (z.defs.get(name) || []).some(f => z.files.get(f).all.some(x => x.name === name));

/** The strings: message ids, icons and pages, preferences, CSS variables, ids / classes / element names. */
export function compareStrings(src, a, b) {
    const seen = new Map(); let fine = 0;
    const hit = (kind, name, s) => { const k = kind + " " + name; let e = seen.get(k); if (!e) seen.set(k, e = { kind, name, uses: [], tested: false }); e.uses.push({ file: s.file, line: s.line }); };
    const ok = new Set();
    const judge = (kind, name, s, inA, inB) => { if (!inA) return; if (inB) { const k = kind + " " + name; if (!ok.has(k)) { ok.add(k); fine++; } } else hit(kind, name, s); };
    const path = (u) => u.replace(/^chrome:\/\/zotero\/skin\//, "chrome/skin/default/zotero/").replace(/^chrome:\/\/zotero\/content\//, "chrome/content/zotero/").replace(/^resource:\/\/zotero\//, "resource/");
    for (const s of src.strings) {
        const v = s.value;
        if (/^[A-Za-z][\w.-]{3,}$/.test(v) && /[.-]/.test(v)) {
            judge("message", v, s, a.strings.has(v), b.strings.has(v));
            const p = v.startsWith("extensions.zotero.") ? v : "extensions.zotero." + v;
            judge("preference", v, s, a.prefs.has(p) || a.prefs.has(v), b.prefs.has(p) || b.prefs.has(v));
        }
        for (const m of v.matchAll(/(?:chrome|resource):\/\/zotero\/[\w./@-]+\.\w+/g)) judge("file", m[0], s, a.paths.has(path(m[0])), b.paths.has(path(m[0])));
        for (const m of v.matchAll(/var\(\s*(--[\w-]+)/g)) judge("css variable", m[1], s, a.css.has(m[1]), b.css.has(m[1]));
        for (const m of v.matchAll(/(?<![\w/:])[#.]([A-Za-z][\w-]*)(?=[\s.#:>,+~[{)]|$)/g)) {
            const w = m[1];
            if (/^(?:wv|weavero)-/i.test(w) || !/[-_]|[a-z][A-Z]/.test(w)) continue;
            // a class only a style names was perhaps never on any element: not a loss
            judge("id or class", w, s, a.made.has(w) || !!(a.toolkit && a.allWords.has(w) && !b.allWords.has(w) && a.toolkit().has(w)), b.allWords.has(w) || !!(b.toolkit && b.toolkit().has(w)));
        }
    }
    return { gone: [...seen.values()], fine };
}

// ---------------------------------------------------------------------------------------------
// The answer, as text

/** Where two texts part, with some words before and after: [older, newer]. */
export function differ(x, y, width = 90) {
    let i = 0; while (i < x.length && x[i] === y[i]) i++;
    let k = 0; while (k < Math.min(x.length, y.length) - i && x[x.length - 1 - k] === y[y.length - 1 - k]) k++;
    const from = Math.max(0, x.lastIndexOf(" ", Math.max(0, i - 25)) + 1);
    const cut = (t) => { const s = t.slice(from, Math.min(t.length - k + 15, from + width)); return (from ? "… " : "") + s + (from + s.length < t.length ? " …" : ""); };
    return [cut(x), cut(y)];
}

const basename = (f) => f.slice(f.lastIndexOf("/") + 1);
const brief = (s) => s.length > 48 ? s.slice(0, s.lastIndexOf(" ", 48)).replace(/[ ,(:]+$/, "") + " …" : s;
/** One entry per name, with the files that say it. */
const merged = (l) => [...new Set(l.map(g => g.name))].map(n => l.filter(g => g.name === n)).map(v => ({ ...v[0], files: v.map(g => g.file), uses: v.flatMap(g => g.uses) }));

/** The first line of an answer: what kind of list follows. Never "compatible": only that nothing obvious has gone. */
export function heading(from, to, breaks) {
    const major = (v) => String(v).split(".")[0];
    if (major(from) !== major(to)) return `A MAJOR STEP, Zotero ${major(from)} to ${major(to)}: a list to read, not a verdict. Weavero's source may serve both, so many lines are names only the older one needs.`;
    return breaks ? `${breaks} ${breaks === 1 ? "name" : "names"} to look at first.` : "Nothing obvious has gone.";
}

/** The findings as a person reads them: what breaks first, by feature; then what to look at; then the counts. */
export function report(r, { features = [], all = false } = {}) {
    const out = [], say = (s = "") => out.push(s);
    const places = (l) => { const s = [...new Set(l.map(u => u.file + ":" + u.line))]; return (all ? s : s.slice(0, 3)).join(", ") + (!all && s.length > 3 ? ` and ${s.length - 3} more` : ""); };
    const short = (f) => basename(f), were = (g) => g.now && g.now.length ? ", now in " + g.now.map(short).join(", ") : "";
    const whose = (x) => { const s = [...new Set(x.uses.flatMap(u => featuresAt(features, u)))]; return s.length ? s.slice(0, 2).map(brief).join("; ") + (s.length > 2 ? ` and ${s.length - 2} more` : "") : [...new Set(x.uses.map(u => short(u.file)))].slice(0, 3).join(", "); };
    const KIND = { platform: "Firefox no longer has it", name: "no script of Zotero has it any more", key: "", message: "the text id has gone", preference: "the preference has no default any more",
        file: "the file has gone", "css variable": "no style sets it any more", "id or class": "no page or style has it any more" };
    const what = (g) => g.kind === "key" ? `${g.method}() no longer reads it` : g.kind === "left" ? (g.file ? "left " + short(g.file) : "no object has it any more") + were(g) : KIND[g.kind];
    const asked = r.gone.filter(g => g.tested), handed = r.moved.filter(m => !m.wrapped.length);
    const breaks = [
        ...r.gone.filter(g => !g.tested).map(g => ({ g, text: `${g.name}: ${what(g)}` })),
        ...merged(r.refuses).map(g => ({ g, text: `${g.name}(): now throws or warns (${g.files.map(short).join(", ")})` })),
        ...r.fewer.map(g => ({ g, text: `${g.name}(${g.before.params}): takes only (${g.after.params}) now (${short(g.file)})` })),
        ...r.moved.filter(m => m.wrapped.length).map(g => ({ g: { ...g, uses: g.wrapped }, text: `${g.name}: left ${short(g.file)}${were(g)}; Weavero replaces it in the old place, where Zotero may no longer call it` })),
    ].map(x => ({ ...x, whose: whose(x.g) }));
    const count = new Map(); for (const x of breaks) count.set(x.whose, (count.get(x.whose) || 0) + 1);
    say(`GONE, and used without asking first: ${breaks.length}`);
    for (const w of [...count].sort((x, y) => y[1] - x[1])) { say("  " + w[0]); for (const x of breaks) if (x.whose === w[0]) say(`    ${x.text}\n        ${places(x.g.uses)}`); }
    if (asked.length) { say(`\nGONE, but Weavero asks first (is the other way still right?): ${asked.length}`); for (const g of asked) say(`    ${g.name}: ${what(g)}\n        ${places(g.uses)}`); }
    if (handed.length) say(`\nMOVED, still answered in the old place: ${handed.length}\n    ${handed.map(g => g.name + were(g).replace(", now in", " ->")).join("\n    ")}`);
    say(`\nCHANGED, a method Weavero wraps or a page or caller it works with: ${r.changed.length}`);
    for (const x of r.changed) {
        say(`    ${x.kind === "csp" ? "the security rule of " + x.name : x.kind === "hook" ? `${x.name}, called by ${x.caller}() in ${short(x.file)}` : `${x.name}() in ${short(x.file)}`}${x.uses.length ? "   " + places(x.uses) : ""}`);
        const b = x.before ? x.before.body : "(did not call it)", a = x.after ? x.after.body : "(no longer calls it)";
        const [o, n] = all ? [b, a] : differ(b, a);
        say(`        was  ${o}\n        now  ${n}`);
    }
    say(`\nAs before: ${r.fine} names and ${r.wrapsFine} wrapped methods.${r.unjudged.length ? ` Not judged (Weavero has things of the same name): ${r.unjudged.length}${all ? ": " + r.unjudged.join(" ") : ""}.` : ""}`);
    say("A name that is still there may behave otherwise: this is a list to read, never a proof that Weavero works.");
    return { text: out.join("\n"), breaks: breaks.length };
}
