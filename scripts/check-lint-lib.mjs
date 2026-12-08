// The tally and comparison of the lint ratchet (scripts/check-lint.mjs): pure, no Node module, so the unit
// test (test/unit/check-lint.unit.ts) can import it. The rules are documented in check-lint.mjs.

/** Type-aware rules: when the baseline holds findings of these and a run has none, the backend did not run. */
export const TYPE_AWARE = [
    "typescript(no-floating-promises)",
    "typescript(no-misused-promises)",
    "typescript(await-thenable)",
    "typescript(no-base-to-string)",
    "typescript(unbound-method)",
    "typescript(switch-exhaustiveness-check)",
];

/** Pseudo-rule: an `oxlint-disable` / `eslint-disable` comment in a file. Each one can hide findings, so
 *  adding one is an increase like a new finding. */
export const DIRECTIVE_RULE = "(disable directive)";
/** Pseudo-rule: a disable directive Oxlint reports as unused (`--report-unused-disable-directives`). */
export const UNUSED_DIRECTIVE_RULE = "(unused disable directive)";

/** A disable directive in a comment: `// oxlint-disable-next-line r`, `/* eslint-disable *\/`, `-line`. */
const DIRECTIVE_RE = /\/[/*]\s*(?:oxlint|eslint)-disable(?:-next-line|-line)?(?![\w-])/g;

/** The number of disable directives in a source text. */
export function countDirectives(text) {
    return (String(text).match(DIRECTIVE_RE) || []).length;
}

/** Pseudo-rule: a FIXED WAIT of FIXED_WAIT_MIN_MS or more in test/ with no `fixed-wait: <why>` comment on its
 *  line or the line above (MJT 2026-11-30, tests that survive a slow machine, part 5). A fixed wait is a guess
 *  about how long something takes, wrong on a loaded machine either way: too short there, wasted time on an
 *  idle one. Wait for the state the test needs (`wvT.waitFor`) instead; where a fixed wait IS the point (the
 *  case under test is time itself, a debounce to let pass), say why in that comment. */
export const FIXED_WAIT_RULE = "(test fixed wait)";
export const FIXED_WAIT_MIN_MS = 100;
/** `sleep(N)`, `wvT.sleep(N)`, `delay(N)`, `Zotero.Promise.delay(N)`: a literal N. */
const SLEEP_CALL_RE = /\b(?:sleep|delay)\(\s*(\d[\d_]*)\s*[,)]/g;
/** The sleep idiom `new Promise((r) => setTimeout(r, N))` (also `win.setTimeout`, any name for `r`). */
const SLEEP_IDIOM_RE = /new Promise\(\s*\(?\s*([A-Za-z_$][\w$]*)\s*\)?\s*=>\s*(?:[\w$.]+\.)?setTimeout\(\s*\1\s*,\s*(\d[\d_]*)\s*\)/g;
const JUSTIFIED_RE = /fixed-wait:/;
const COMMENT_LINE_RE = /^\s*(?:\/\/|\*|\/\*)/;

/** The unjustified fixed waits of `minMs` or more in a source text (see FIXED_WAIT_RULE). Comment lines
 *  (`//`, `*`, `/*`) are prose, not waits. The justification is on the wait's own line, or on the line
 *  above when that line is a comment line (a trailing comment there is about its own code). */
export function countFixedWaits(text, minMs = FIXED_WAIT_MIN_MS) {
    const lines = String(text).split(/\r?\n/);
    let n = 0;
    for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        if (COMMENT_LINE_RE.test(line)) continue;
        const above = i > 0 ? lines[i - 1] : "";
        if (JUSTIFIED_RE.test(line) || (COMMENT_LINE_RE.test(above) && JUSTIFIED_RE.test(above))) continue;
        for (const m of line.matchAll(SLEEP_CALL_RE)) if (Number(m[1].replace(/_/g, "")) >= minMs) n++;
        for (const m of line.matchAll(SLEEP_IDIOM_RE)) if (Number(m[2].replace(/_/g, "")) >= minMs) n++;
    }
    return n;
}

/** The rule a diagnostic counts under: its code, or the unused-directive pseudo-rule (Oxlint gives no code). */
function ruleOf(d) {
    if (d.code) return d.code;
    return /^Unused (?:oxlint|eslint)-disable directive/.test(String(d.message || "")) ? UNUSED_DIRECTIVE_RULE : "(no code)";
}

/**
 * Findings per file and rule, from Oxlint's `-f json` diagnostics, plus the disable directives per file
 * (`{ "src/...": n }`, counted by the caller with countDirectives) under DIRECTIVE_RULE, plus the test files'
 * unjustified fixed waits (`{ "test/...": n }`, countFixedWaits) under FIXED_WAIT_RULE.
 * @param {{ code?: string, message?: string, filename: string }[]} diagnostics
 * @param {Record<string, number>} [directives]
 * @param {Record<string, number>} [fixedWaits]
 * @returns {{ total: number, rules: Record<string, number>, files: Record<string, Record<string, number>> }}
 */
export function tally(diagnostics, directives = {}, fixedWaits = {}) {
    const files = {}, rules = {};
    let total = 0;
    const add = (file, r, n) => {
        const f = String(file).replace(/\\/g, "/").replace(/^\.\//, "");
        (files[f] ??= {})[r] = (files[f][r] || 0) + n;
        rules[r] = (rules[r] || 0) + n;
        total += n;
    };
    for (const d of diagnostics) add(d.filename, ruleOf(d), 1);
    for (const [f, n] of Object.entries(directives)) if (n > 0) add(f, DIRECTIVE_RULE, n);
    for (const [f, n] of Object.entries(fixedWaits)) if (n > 0) add(f, FIXED_WAIT_RULE, n);
    const sortKeys = (o) => Object.fromEntries(Object.keys(o).sort().map((k) => [k, o[k]]));
    const sorted = {};
    for (const f of Object.keys(files).sort()) sorted[f] = sortKeys(files[f]);
    return { total, rules: sortKeys(rules), files: sorted };
}

/**
 * Compare a run with the baseline, per file and rule.
 * A (file, rule) absent from the baseline counts from 0.
 * `rises` lists each (file, rule) that went up; `up` / `down` are the printable lines.
 * @returns {{ up: string[], down: string[], rises: { file: string, rule: string, from: number, to: number }[], backendMissing: boolean }}
 */
export function compare(base, now) {
    const up = [], down = [], rises = [];
    for (const f of [...new Set([...Object.keys(base.files), ...Object.keys(now.files)])].sort()) {
        const a = base.files[f] || {}, b = now.files[f] || {};
        for (const r of [...new Set([...Object.keys(a), ...Object.keys(b)])].sort()) {
            const x = a[r] || 0, y = b[r] || 0;
            if (y > x) { up.push(`  ${f}  ${r}: ${x} -> ${y} (+${y - x})`); rises.push({ file: f, rule: r, from: x, to: y }); }
            else if (y < x) down.push(`  ${f}  ${r}: ${x} -> ${y} (-${x - y})`);
        }
    }
    const sum = (t) => TYPE_AWARE.reduce((s, r) => s + (t.rules[r] || 0), 0);
    return { up, down, rises, backendMissing: sum(base) > 0 && sum(now) === 0 };
}

/**
 * The rules whose total an `--update` would RAISE. Rules new to the baseline (a rule just switched on)
 * are not raises: their first count is the baseline.
 */
export function raisedRules(base, now) {
    const out = [];
    for (const [r, n] of Object.entries(now.rules)) {
        if (r in base.rules && n > base.rules[r]) out.push(`${r}: ${base.rules[r]} -> ${n}`);
    }
    return out;
}

/**
 * The per-file rises of rules already in the baseline, as printable lines: what an `--update` would let
 * through without raising any total (code moved between files, or one finding fixed here and a new one
 * added there). Rules new to the baseline are left out, as in raisedRules().
 */
export function raisedFiles(base, now) {
    return compare(base, now).rises.filter((x) => x.rule in base.rules)
        .map((x) => `  ${x.file}  ${x.rule}: ${x.from} -> ${x.to} (+${x.to - x.from})`);
}

/**
 * What `--update` decides, from the flags given:
 *   - "refuse-raise": a known rule's total goes up and no --allow-raise;
 *   - "refuse-move":  only per-file counts go up (totals stay or fall) and no --allow-move (--allow-raise
 *                     does not stand in for it: there is no raise to record);
 *   - "raise":        a total goes up, with --allow-raise (recorded in the baseline's `raises`);
 *   - "write":        nothing goes up, or only per-file counts with --allow-move.
 * @returns {{ action: "refuse-raise"|"refuse-move"|"raise"|"write", rules: string[], files: string[] }}
 */
export function updateDecision(base, now, { allowMove = false, allowRaise = false } = {}) {
    const rules = base ? raisedRules(base, now) : [];
    const files = base ? raisedFiles(base, now) : [];
    // A rule new to the baseline records its first count without any flag; with --allow-raise it is ALSO
    // recorded in the baseline's `raises` (its reason kept), as the first count of a new pseudo-rule.
    const fresh = base && allowRaise ? newRules(base, now) : [];
    if (rules.length) return { action: allowRaise ? "raise" : "refuse-raise", rules: rules.concat(fresh), files };
    // --allow-raise covers per-file rises only inside a real raise (which also needs a clean src/).
    if (files.length && !allowMove) return { action: "refuse-move", rules, files };
    if (fresh.length) return { action: "raise", rules: fresh, files };
    return { action: "write", rules, files };
}

/** The rules absent from the baseline, with their first count: "rule: 0 -> n". */
export function newRules(base, now) {
    return Object.entries(now.rules).filter(([r, n]) => !(r in base.rules) && n > 0).map(([r, n]) => `${r}: 0 -> ${n}`);
}
