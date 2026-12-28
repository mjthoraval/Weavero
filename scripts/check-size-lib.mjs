// The comparison of the size ratchet (scripts/check-size.mjs): pure, no Node module, so the unit test
// (test/unit/check-size.unit.ts) can import it. The rules are documented in check-size.mjs.

/** A file under src/ stays under this many lines; one already over it may only shrink. */
export const LIMIT = 1000;
/** What a file may grow between two baselines without a word asked: a bug fix is never held. */
export const MARGIN = 40;

/** The lines of a source text, a last one without its line end included. */
export function countLines(text) {
    const s = String(text);
    if (!s) return 0;
    let n = s.endsWith("\n") ? 0 : 1;
    for (let i = s.indexOf("\n"); i >= 0; i = s.indexOf("\n", i + 1)) n++;
    return n;
}

/** The files over the limit, sorted: what the baseline holds. */
export function bigFiles(sizes) {
    return Object.fromEntries(Object.keys(sizes).sort().filter((f) => sizes[f] > LIMIT).map((f) => [f, sizes[f]]));
}

/**
 * A tree against the baseline. `base`: the files over the limit then (`{ "src/...": lines }`); `sizes`: every
 * file now. Each list holds `{ file, from, to }`; `from` is the baseline's size, or the limit for a file that
 * was under it (or is new).
 *   over:  grown past the margin; near: grown within it; down: shrunk, or gone (`to` 0).
 *   moved: what grew past the margin is no more than what shrank (one margin given for the imports).
 */
export function judge(base, sizes) {
    const over = [], near = [], down = [];
    for (const file of [...new Set([...Object.keys(base), ...Object.keys(sizes)])].sort()) {
        const from = Math.max(base[file] || 0, LIMIT), to = sizes[file] || 0;
        if (to > from) (to > from + MARGIN ? over : near).push({ file, from, to });
        else if (file in base && to < base[file]) down.push({ file, from, to });
    }
    const sum = (list) => list.reduce((n, x) => n + Math.abs(x.to - x.from), 0);
    return { over, near, down, moved: over.length > 0 && sum(over) <= sum(down) + MARGIN };
}

/**
 * The files a new baseline holds, or null when the update is refused (a file past the margin, and no flag for it).
 * A plain update lowers only: a file grown within the margin keeps its line, so that small growths do not add up
 * unseen and branches do not all change the same lines. `cut` (the merge script) takes every size as it is.
 */
export function updated(base, sizes, { cut = false, raise = false, move = false } = {}) {
    if (!base || cut) return bigFiles(sizes);
    const j = judge(base, sizes);
    if (j.over.length && !raise && !(move && j.moved)) return null;
    const out = { ...base };
    for (const { file, to } of j.down) { if (to > LIMIT) out[file] = to; else delete out[file]; }
    for (const { file, to } of j.over) out[file] = to;
    return bigFiles(out);
}
