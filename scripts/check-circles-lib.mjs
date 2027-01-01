// The counter of the circles ratchet (scripts/check-circles.mjs): pure, no Node module, so the unit test
// (test/unit/check-circles.unit.ts) can import it. The rules are documented in check-circles.mjs.

/** What the add-on is bundled from: the entryPoints of zotero-plugin.config.ts. */
export const ENTRIES = ["src/index.ts", "src/doc-layer-worker.ts", "src/prefs/index.ts", "src/note-editor-inject.ts"];

/**
 * The imports that lie inside a circle, of `graph`: { file: [the files it imports] }. A circle is a set of files each of
 * which leads to all the others (Tarjan's strongly connected components); an import of a file by itself is one too.
 * `total`, `files`: how many, and per file that imports; `circles`: the files of each, the biggest first; `places`: per
 * file, what it imports inside its circle.
 */
export function circles(graph) {
    const names = Object.keys(graph).sort(), at = new Map(), low = new Map(), of = new Map(), found = [];
    const stack = [], on = new Set();
    // Without recursion: a chain of imports can be as long as there are files.
    for (const root of names) {
        if (at.has(root)) continue;
        const work = [{ f: root, i: 0 }];
        while (work.length) {
            const top = work[work.length - 1], { f, i } = top;
            if (!i) { at.set(f, at.size); low.set(f, at.get(f)); stack.push(f); on.add(f); }
            const next = (graph[f] || [])[i];
            if (next !== undefined) {
                top.i++;
                if (!at.has(next)) work.push({ f: next, i: 0 });
                else if (on.has(next)) low.set(f, Math.min(low.get(f), at.get(next)));
                continue;
            }
            work.pop();
            if (work.length) { const up = work[work.length - 1].f; low.set(up, Math.min(low.get(up), low.get(f))); }
            if (low.get(f) !== at.get(f)) continue;
            const set = [];
            for (let x; x !== f;) { x = stack.pop(); on.delete(x); set.push(x); of.set(x, found.length); }
            found.push(set.sort());
        }
    }
    const files = {}, places = {};
    let total = 0;
    for (const f of names) {
        const inside = [...new Set(graph[f])].filter((t) => of.get(t) === of.get(f)).sort();
        if (!inside.length) continue;
        places[f] = inside;
        files[f] = inside.length;
        total += inside.length;
    }
    return { total, files, places, circles: found.filter((c) => c.length > 1 || files[c[0]]).sort((a, b) => b.length - a.length || (a[0] < b[0] ? -1 : 1)) };
}
