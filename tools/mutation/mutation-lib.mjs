// The decisions of run.mjs, free of I/O (except specsOf's reads): test/unit/mutation-lib.unit.ts runs them on fixtures.
import { analyzeSource, enclosingDef, exportsOf, parseImports, resolveImport } from "../../scripts/pick-specs-lib.mjs";

// ---------------------------------------------------------------- timed tests

const CLOCK = /\b(?:Date\.now|performance\.now|process\.hrtime)\b/;
const AT_MOST = /\.(?:below|lessThan|lt|most|lte)\(/;

/** The names of a spec's own helpers that read the clock ("const ms = (f) => { const t = performance.now(); ..."). */
export function timedHelpers(/** @type {string} */ spec) {
    const rows = spec.split(/\r?\n/), out = new Set();
    rows.forEach((row, i) => {
        if (!CLOCK.test(row)) return;
        const indent = (/** @type {string} */ s) => (/^\s*/.exec(s) || [""])[0].length;
        for (let k = i, lim = Infinity; k >= 0 && k > i - 12; k--) {
            if (!rows[k].trim() || indent(rows[k]) >= lim) continue;
            lim = indent(rows[k]);
            const m = /^\s*(?:const|let|function)\s+(\w+)\b(?=.*(?:=>|function|\)\s*(?::[^{]*)?\{))/.exec(rows[k]);
            if (m) { out.add(m[1]); break; }
        }
    });
    return [...out];
}

/** Does a test (also) refuse code that takes too long: it reads the clock, itself or through a helper, and sets an upper bound. */
export function isTimed(/** @type {string} */ body, /** @type {string[]} */ helpers) {
    return AT_MOST.test(body) && (CLOCK.test(body) || helpers.some((h) => new RegExp("(?<![\\w.$])" + h + "\\(").test(body)));
}

/** The titles of the tests that failed before Stryker put any fault in, from its log: each on a line with one tab, its message
 *  under it with two. */
export function failedAtStart(/** @type {string} */ log) {
    const clean = log.replace(/\x1b\[[0-9;]*m/g, ""), i = clean.search(/tests failed in the initial test run/);
    if (i < 0) return [];
    return [...clean.slice(i).matchAll(/^\t([^\t\r\n].*)$/gm)].map((m) => m[1].trim());
}

// ---------------------------------------------------------------- which specs

/** For each file, the unit specs that import it (`direct`) and all that reach it (`all`).
 *  @param {string[]} files @param {string[]} specs @param {(p: string) => string | null} read */
export function specsOf(files, specs, read) {
    /** @type {Map<string, string[]>} */
    const deps = new Map();
    const has = (/** @type {string} */ p) => read(p) !== null;
    const of = (/** @type {string} */ f) => {
        const known = deps.get(f);
        if (known) return known;
        const text = read(f) || "", out = new Set();
        // `import type` and `export type` are erased: no code reached.
        for (const m of text.matchAll(/^\s*(?:import|export)\s+(?!type\b)(?:[^;"']*?\sfrom\s*)?["'](\.[^"']+)["']|import\(\s*["'](\.[^"']+)["']/gm)) {
            const r = resolveImport(f, m[1] || m[2], has);
            if (r) out.add(r);
        }
        const l = [...out];
        deps.set(f, l);
        return l;
    };
    /** @type {Map<string, { direct: string[], all: string[] }>} */
    const res = new Map(files.map((f) => [f, { direct: [], all: [] }]));
    for (const s of specs) {
        for (const d of of(s)) res.get(d)?.direct.push(s);
        const seen = new Set([s]), work = [s];
        while (work.length) for (const d of of(/** @type {string} */ (work.pop()))) if (!seen.has(d)) { seen.add(d); work.push(d); }
        for (const f of files) if (seen.has(f)) res.get(f)?.all.push(s);
    }
    return res;
}

// ---------------------------------------------------------------- the faults nobody noticed, one line per missing test

/** @typedef {{ line: number, column: number }} Pos */
/** @typedef {{ id: string, mutatorName: string, replacement?: string, status: string, location: { start: Pos, end: Pos }, coveredBy?: string[] }} Mutant */
/** @typedef {{ line: number, end: number, def: string, code: string, fault: string, neverRun: boolean, score: number, faults: number, specs: string[] }} Hole */

/** The faults of one file that no test noticed, grouped: a block's faults count with the block, a condition's parts with the
 *  condition. Best first. @param {string} source @param {Mutant[]} mutants @param {Map<string, string>} testFile test id -> spec */
export function holesOf(source, mutants, testFile) {
    const starts = [0];
    for (let i = 0; i < source.length; i++) if (source[i] === "\n") starts.push(i + 1);
    const at = (/** @type {Pos} */ p) => starts[p.line - 1] + p.column - 1;
    const rows = source.split(/\r?\n/), defs = analyzeSource(source);
    const left = mutants.filter((m) => m.status === "Survived" || m.status === "NoCoverage")
        .map((m) => ({ m, a: at(m.location.start), b: at(m.location.end) }))
        .sort((x, y) => x.a - y.a || y.b - x.b);
    /** @type {Array<{ a: number, b: number, line: number, of: typeof left }>} */
    const groups = [];
    for (const x of left) {
        const g = groups.find((q) => (x.a >= q.a && x.b <= q.b) || q.line === x.m.location.start.line);
        if (g) { g.of.push(x); g.a = Math.min(g.a, x.a); g.b = Math.max(g.b, x.b); } else groups.push({ a: x.a, b: x.b, line: x.m.location.start.line, of: [x] });
    }
    /** @type {Hole[]} */
    const out = groups.map((g) => {
        const judged = g.of.map((x) => ({ x, ...judge(source, x.m, x.a, x.b) })).sort((p, q) => q.score - p.score || (q.x.b - q.x.a) - (p.x.b - p.x.a));
        // A block that never runs, or can go, says it all: its own parts are not repeated.
        const whole = judged.filter((j) => j.x.m.mutatorName === "BlockStatement").sort((p, q) => (q.x.b - q.x.a) - (p.x.b - p.x.a))[0];
        const best = whole && whole.score >= judged[0].score - 2 ? whole : judged[0], line = best.x.m.location.start.line;
        const also = [...new Set(judged.filter((j) => j !== best && j.score >= 3 && !(best === whole && (j.x.m.status === "NoCoverage" || j.x.a >= whole.x.a))).map((j) => j.fault))].slice(0, 2);
        const specs = new Set(g.of.flatMap((x) => x.m.coveredBy || []).map((t) => testFile.get(t) || "").filter(Boolean));
        return { line, end: Math.max(...g.of.map((x) => x.m.location.end.line)), def: enclosingDef(defs, line - 1) || "", code: rows[line - 1].trim(),
            fault: [best.fault, ...also].join("; also: "), neverRun: best.x.m.status === "NoCoverage", score: best.score, faults: g.of.length, specs: [...specs].sort() };
    });
    return out.sort((p, q) => q.score - p.score || p.line - q.line);
}

const short = (/** @type {string} */ s, n = 90) => { const t = s.replace(/\s+/g, " ").trim(); return t.length > n ? t.slice(0, n - 1) + "…" : t; };
/** A test for "is there anything at all": removing it rarely changes what a user sees. */
const GUARD = /^!*\(?[\w$.!?]+\)?$|\btypeof\b|Array\.isArray|Number\.isFinite|[!=]==?\s*(?:null|undefined)$|\.length$|^\w+\s*(?:<=?|===)\s*-?[01]$/;

/** What a fault does, in words, and how much it is worth reading: 5 a refusal removed ... 0 most likely harmless.
 *  @param {string} src @param {Mutant} m @param {number} a @param {number} b */
export function judge(src, m, a, b) {
    const code = src.slice(a, b), before = src.slice(Math.max(0, a - 60), a), after = src.slice(b, b + 200), never = m.status === "NoCoverage";
    if (m.mutatorName === "BlockStatement") {
        const inside = code.replace(/^\{|\}$/g, "").trim();
        if (/\bcatch\s*(?:\([^)]*\)\s*)?$/.test(before)) return { fault: never ? "never run: what happens after an error" : "what happens after an error can be removed", score: 1 };
        if (never) return { fault: `never run: ${short(inside)}`, score: /^return[^;]*;?$|^[^;]*$/.test(inside) ? 3 : 4 };
        return { fault: `can be removed: ${short(inside)}`, score: 4 };
    }
    if (m.mutatorName !== "ConditionalExpression") return { fault: `${short(code, 50)} → ${short(m.replacement || "", 50)}`, score: 2 };
    const to = m.replacement === "true" || m.replacement === "false" ? m.replacement : "";
    if (!to) return { fault: `a case can be emptied: ${short(code)}`, score: 3 };
    const words = `${short(code)} can always be ${to}${never ? " (never run)" : ""}`;
    if (/;\s*$/.test(before) || /\bwhile\s*\($/.test(before)) return { fault: words, score: 1 };        // a loop's bound
    if (GUARD.test(code.trim())) return { fault: words, score: 0 };
    if (/\bif\s*\($/.test(before)) return { fault: words, score: to === "false" && /^\)\s*\{?\s*(?:return|continue|break|throw)\b/.test(after) ? 5 : 3 };
    return { fault: words, score: 2 };
}

// ---------------------------------------------------------------- the specs that run inside Zotero

/** Which in-Zotero specs may reach a definition: those that name it, or else the nearest caller that a spec names.
 *  By name only, nothing is run. Same names and same limits as scripts/pick-specs-lib.mjs.
 *  @param {Map<string, string>} src @param {Map<string, string>} specs spec name -> text */
export function zoteroSpecs(src, specs) {
    const info = new Map([...src].filter(([p]) => p.endsWith(".ts")).map(([p, t]) => [p, { rows: analyzeSource(t), exports: exportsOf(t), imports: parseImports(t) }]));
    /** @type {Map<string, Array<{ file: string, names: Array<{ imported: string, local: string }> }>>} */
    const importers = new Map();
    for (const [p, inf] of info) for (const imp of inf.imports) {
        const to = resolveImport(p, imp.spec, (/** @type {string} */ c) => info.has(c));
        if (to) importers.set(to, [...(importers.get(to) || []), { file: p, names: imp.names }]);
    }
    /** @type {Map<string, string[]>} */
    const naming = new Map(), users = new Map();
    const word = (/** @type {string} */ n) => new RegExp("(?<![\\w$])" + n.replace(/\$/g, "\\$") + "(?![\\w$])");
    const named = (/** @type {string} */ n) => {
        let l = naming.get(n);
        if (!l) { const re = word(n); l = n.length >= 6 && /^(_|wv[A-Z]|WV_)/.test(n) ? [...specs].filter(([, t]) => re.test(t)).map(([s]) => s) : []; naming.set(n, l); }
        return l;
    };
    const usersIn = (/** @type {string} */ file, /** @type {string} */ n) => {
        const key = file + "\t" + n;
        let l = users.get(key);
        if (!l) {
            const re = word(n), rows = info.get(file)?.rows || [], got = new Set();
            rows.forEach((/** @type {any} */ r, /** @type {number} */ i) => { if (r.code && !r.imp && re.test(r.text)) { const d = enclosingDef(rows, i); if (d) got.add(d); } });
            l = [...got];
            users.set(key, l);
        }
        return l;
    };
    /** @type {Map<string, { specs: string[], through: string }>} */
    const memo = new Map();
    return (/** @type {string} */ file, /** @type {string} */ def) => {
        const key = file + "\t" + def, known = memo.get(key);
        if (known) return known;
        let level = [[file, def]], res = { specs: /** @type {string[]} */ ([]), through: "" };
        const seen = new Set([key]);
        for (let step = 0; def && level.length && step < 6 && !res.specs.length; step++) {
            const hit = level.map(([, n]) => ({ n, l: named(n) })).filter((h) => h.l.length && h.l.length <= 12);
            // Named by many specs through many callers: that says nothing about this line.
            if (new Set(hit.flatMap((h) => h.l)).size > 12) break;
            if (hit.length) { res = { specs: [...new Set(hit.flatMap((h) => h.l))].sort(), through: step ? hit.map((h) => h.n).slice(0, 3).join(", ") : "" }; break; }
            const next = [];
            for (const [f, n] of level) {
                const inFile = usersIn(f, n).map((/** @type {string} */ d) => [f, d]);
                const exp = info.get(f)?.exports.get(n);
                const outside = exp ? (importers.get(f) || []).flatMap((i) => i.names.filter((x) => x.imported === exp).flatMap((x) => usersIn(i.file, x.local).map((/** @type {string} */ d) => [i.file, d]))) : [];
                for (const q of [...inFile, ...outside]) { const k = q[0] + "\t" + q[1]; if (!seen.has(k)) { seen.add(k); next.push(q); } }
            }
            level = next;
        }
        memo.set(key, res);
        return res;
    };
}

// ---------------------------------------------------------------- places seen before, places judged

/** A place without its line number: its function and the text of its line. */
export const placeKey = (/** @type {{ def: string, code: string }} */ h) => h.def + "\t" + h.code.replace(/\s+/g, " ").trim();

/** How often each place occurs. @param {Array<{ def: string, code: string }>} holes @returns {Record<string, number>} */
export function placesOf(holes) {
    /** @type {Record<string, number>} */
    const n = {};
    for (const h of holes) n[placeKey(h)] = (n[placeKey(h)] || 0) + 1;
    return n;
}

/** The places that were not there before. The same line twice in one function, once before: both are given, nobody can tell which
 *  one is new. @template {{ def: string, code: string }} T @param {T[]} holes @param {Record<string, number> | null} before */
export function newPlaces(holes, before) {
    const n = placesOf(holes);
    return holes.filter((h) => !before || n[placeKey(h)] > (before[placeKey(h)] || 0));
}

/** @typedef {{ file: string, in: string, code: string, fault: string, verdict: string, why: string, date: string }} Judged */
export const VERDICTS = ["no difference", "dead code"];
const partsOf = (/** @type {string} */ fault) => fault.split("; also: ");

/** Sets aside the places somebody read and found harmless (judged.json). A place comes back when its line, its function or its
 *  faults are no longer those that were judged. `gone`: entries that match nothing any more.
 *  @template {{ def: string, code: string, fault: string }} T
 *  @param {string} file @param {T[]} holes @param {Judged[]} judged */
export function setAside(file, holes, judged) {
    const mine = judged.filter((j) => j.file === file), used = new Set();
    /** @type {T[]} */
    const open = [];
    /** @type {Array<{ h: T, j: Judged }>} */
    const aside = [];
    for (const h of holes) {
        const j = mine.find((x) => !used.has(x) && placeKey({ def: x.in, code: x.code }) === placeKey(h) && partsOf(h.fault).every((p) => partsOf(x.fault).includes(p)));
        if (j) { used.add(j); aside.push({ h, j }); } else open.push(h);
    }
    return { open, aside, gone: mine.filter((j) => !used.has(j)) };
}

// ---------------------------------------------------------------- the report

/** One hole as one line of Markdown. @param {string} file @param {Hole & { zotero?: { specs: string[], through: string } }} h */
export function holeLine(file, h) {
    const base = (/** @type {string} */ s) => s.replace(/^test\/(?:unit\/)?/, "").replace(/\.(?:unit\.ts|spec\.js)$/, "");
    const some = (/** @type {string[]} */ l, n = 4) => l.slice(0, n).map(base).join(", ") + (l.length > n ? ` and ${l.length - n} more` : "");
    const tick = (/** @type {string} */ s) => "`` " + short(s, 140).replace(/``/g, "` `") + " ``";
    const z = h.zotero && h.zotero.specs.length ? ` In Zotero, perhaps: ${some(h.zotero.specs)}${h.zotero.through ? ` (through ${h.zotero.through})` : ""}.` : "";
    return `- **${file}:${h.line}**${h.def ? ` in ${h.def}` : ""} ${tick(h.code)}\n  ${h.fault}.${h.specs.length ? ` Unit specs that ran it: ${some(h.specs)}.` : " No unit test runs it."}${z}`;
}

/** @param {string} file @param {Array<Hole & { zotero?: { specs: string[], through: string } }>} holes @param {{ tried: number, caught: number, sha: string, date: string }} info
 *  @param {Array<{ h: Hole, j: Judged }>} [aside] @param {Array<{ title: string, file: string }>} [leftOut] */
export function moduleReport(file, holes, info, aside = [], leftOut = []) {
    const read = holes.filter((h) => h.score >= 2), rest = holes.filter((h) => h.score < 2);
    return [`# ${file}`, "", `${info.date}, commit ${info.sha}. Faults tried: ${info.tried}; noticed by a unit test: ${info.caught}.`,
        `Places to read: ${read.length}. Each line is one possible missing test, the most telling first. A fault may also change nothing at all: see tools/mutation/README.md, "Reading a result".`,
        ...(leftOut.length ? ["", `**${leftOut.length} unit tests of its specs did not run**: they fail on Stryker's copy before any fault is in it. A place below may be one they check.`, "",
            ...leftOut.map((t) => `- ${t.file}: ${t.title}`)] : []),
        "", ...(read.length ? read.map((h) => holeLine(file, h)) : ["Nothing worth reading."]),
        ...(rest.length ? ["", `## Most likely harmless (${rest.length})`, "", "Tests for a missing value, loop bounds, what follows an error.", "",
            ...rest.map((h) => `- ${file}:${h.line}: ${h.fault}`)] : []),
        ...(aside.length ? ["", `## Judged already (${aside.length})`, "", "From tools/mutation/judged.json. A place comes back here when its line changes.", "",
            ...aside.map(({ h, j }) => `- ${file}:${h.line} \`\` ${short(h.code, 100)} \`\`: ${j.verdict}. ${j.why}`)] : []), ""].join("\n");
}
