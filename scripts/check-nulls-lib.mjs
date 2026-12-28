// The comparison of the "may be missing" check (scripts/check-nulls.mjs): pure, no Node module, so the unit test
// (test/unit/check-nulls.unit.ts) can import it. The rules are documented in check-nulls.mjs.

const ERROR_RE = /^(.+?)\((\d+),(\d+)\): error (TS\d+): /;

/** tsc's output (`--pretty false`): the errors of each file with their lines of text, and what belongs to no file. */
export function parseTsc(text) {
    const files = {}, rest = [];
    let last = null;
    for (const line of String(text).split(/\r?\n/)) {
        const m = ERROR_RE.exec(line);
        if (m) {
            last = { text: [line] };
            (files[m[1].replace(/\\/g, "/")] ??= []).push(last);
        } else if (/^\s/.test(line) && last) last.text.push(line); // the reasons under an error
        else if (line.trim()) { last = null; rest.push(line); }
    }
    return { files, rest };
}

/** A run against the list of the files not ready yet. `bad`: the files that must pass and do not; `ready`: those on
 *  the list with nothing left to repair, or gone. */
export function judge(todo, files) {
    const waiting = new Set(todo);
    return {
        bad: Object.keys(files).filter((f) => !waiting.has(f)).sort(),
        ready: todo.filter((f) => !files[f]),
    };
}
