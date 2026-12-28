// A note changed in two places from one text: the words typed in the researcher's pane and not saved yet, and a change that
// comes from elsewhere meanwhile (a sync, another plugin). Used by modules/people-notetwice.ts; the parts of a text are its
// top-level blocks (a paragraph, a heading, a list), each as its HTML. Guard: test/unit/note-merge.unit.ts.

/** One place where a text was changed: its parts `[start, end)` have become `parts` (none: taken out; `start === end`: added). */
interface Change { start: number; end: number; parts: string[] }

/** Above this many pairs to compare (2000 parts against 2000), a quicker and coarser comparison: 5000 against 5000 held
 *  the window for a second. */
const PAIRS_MOST = 4e6;

/** The places where `to` differs from `from`, in order; at least one part left as it was stands between two of them. */
function changes(from: readonly string[], to: readonly string[]): Change[] {
    let a = 0, z = 0;
    while (a < from.length && from[a] === to[a]) a++;
    while (z < Math.min(from.length, to.length) - a && from[from.length - 1 - z] === to[to.length - 1 - z]) z++;
    const n = from.length - z, out: Change[] = [];
    let i = a, j = a;
    const same = (p: number, q: number) => {   // from[p] is to[q]: what stands before them, not told yet, is a change
        if (p > i || q > j) out.push({ start: i, end: p, parts: to.slice(j, q) });
        i = p + 1; j = q + 1;
    };
    for (const [p, q] of kept(from.slice(a, n), to.slice(a, to.length - z))) same(a + p, a + q);
    same(n, to.length - z);
    return out;
}

/** The parts of `x` still there in `y`, as pairs of places going up: the longest such row. */
function kept(x: readonly string[], y: readonly string[]): [number, number][] {
    const out: [number, number][] = [], wide = y.length + 1;
    let i = 0, j = 0;
    if (x.length * y.length > PAIRS_MOST) {
        const at = new Map<string, number[]>();
        x.forEach((p, k) => { const l = at.get(p); if (l) l.push(k); else at.set(p, [k]); });
        for (; j < y.length; j++) {
            const l = at.get(y[j]) || [];
            while (l.length && l[0] < i) l.shift();
            if (l.length) { out.push([l[0], j]); i = l[0] + 1; }
        }
        return out;
    }
    // left[i * wide + j]: how many parts of x from i on are still there in y from j on.
    const left = new Uint16Array((x.length + 1) * wide);
    for (i = x.length - 1; i >= 0; i--) for (j = y.length - 1; j >= 0; j--)
        left[i * wide + j] = x[i] === y[j] ? left[(i + 1) * wide + j + 1] + 1 : Math.max(left[(i + 1) * wide + j], left[i * wide + j + 1]);
    for (i = 0, j = 0; i < x.length && j < y.length;) {
        if (x[i] === y[j]) out.push([i++, j++]);
        else if (left[(i + 1) * wide + j] >= left[i * wide + j + 1]) i++;
        else j++;
    }
    return out;
}

/** An empty line: it keeps two paragraphs apart, so it goes only with a copy beside it, not because the other side has one. */
const blank = (html: string) => !/<(img|hr|table|math)\b/i.test(html) && !html.replace(/<[^>]*>|&nbsp;/g, "").trim();

/** The new parts of changes that touch the same parts of the text: all of them, in the order of the parts they stand for, the
 *  other's before mine; one that both wrote at the same place, once (an empty line: see `once`). */
function both(mine: readonly Change[], other: readonly Change[]): Part[] {
    // As many parts as before: one stands for each.
    const each = (c: Change) => c.parts.length === c.end - c.start;
    const list = (cs: readonly Change[], my: number) => cs.flatMap((c) => c.parts.map((p, k) => ({ p, c, my, at: c.start + (each(c) ? k : 0), taken: false })));
    const theirs = list(other, 0);
    type New = (typeof theirs)[0];
    const span = (e: New) => each(e.c) ? [e.at, e.at + 1] : [e.c.start, e.c.end];
    const meet = (e: New, f: New) => {
        if (e.c.start === f.c.start && e.c.end === f.c.end) return true;
        const [s, t] = span(e), [u, v] = span(f);
        return s < v && u < t;
    };
    const ours = list(mine, 1).filter((e) => {
        const twin = !blank(e.p) && theirs.find((f) => !f.taken && f.p === e.p && meet(e, f));
        if (twin) twin.taken = true;
        return !twin;
    });
    const added = (e: New) => e.c.start === e.c.end ? 0 : 1;
    return [...theirs, ...ours].sort((e, f) => e.at - f.at || added(e) - added(f) || e.my - f.my).map((e) => ({ p: e.p, my: e.my === 1, c: e.c, two: e.taken }));
}

/** A new part, whether it is mine, the change it comes from, and whether it stands for a copy of each side. */
interface Part { p: string; my: boolean; c: Change; two: boolean }

/** The new parts of changes with nothing unchanged between them: what both sides wrote there is there as often as in the side
 *  that wrote it most, so once, unless one of them has it twice. A save reported as failed can have gone through: the other text
 *  then has my new part already, whatever became of the parts beside it. Only of two changes that touch each other: the same line
 *  added at the two ends of a row of changed parts is two lines. */
function once(parts: readonly Part[], mine: readonly string[], other: readonly string[]): Part[] {
    const out = parts.slice(), often = (l: readonly string[], p: string) => l.filter((x) => x === p).length;
    const most = new Map([...new Set(mine)].filter((p) => other.includes(p)).map((p) => [p, Math.max(often(mine, p), often(other, p))]));
    const touch = (c: Change, d: Change) => c.start <= d.end && d.start <= c.end;
    // First the copies that can go with the parts of each side still in their order: no part, or parts of one side alone, stand
    // between the two. Then the others: the two sides wrote the same parts in another order.
    for (const any of [false, true]) for (let again = true; again;) {
        again = false;
        for (const [p, n] of most) {
            if ((any && blank(p)) || often(out.map((e) => e.p), p) <= n) continue;
            let go = -1, stay = -1;
            for (let k = 0, last = -1; k < out.length && go < 0; k++) {
                if (out[k].p !== p || out[k].two) continue;
                if (last >= 0 && out[last].my !== out[k].my && touch(out[last].c, out[k].c)) {
                    const between = out.slice(last + 1, k), my = between.length > 0 && between.every((e) => e.my);
                    // Past parts of mine alone, the other's copy goes, and mine keeps its place among them; else mine goes.
                    if (any || my || !between.some((e) => e.my)) [go, stay] = out[k].my === my ? [last, k] : [k, last];
                }
                last = k;
            }
            if (go >= 0) { out[stay] = { ...out[stay], two: true }; out.splice(go, 1); again = true; }
        }
    }
    return out;
}

/** `out` with the parts that both texts still have, and it has not: of a part that stood twice, each side took out another copy. As
 *  many as in the side with the fewest, each where a copy stood, one the other side kept first. `gone`: the parts of `was` that are
 *  not in it, and where they would be; `was[k]` is `base[k]`, as the database writes it. */
function stillThere(out: string[], gone: ReadonlyArray<{ k: number; at: number }>, base: readonly string[], mine: readonly string[], was: readonly string[], now: readonly string[]): string[] {
    const count = (l: readonly string[]) => { const m = new Map<string, number>(); for (const p of l) m.set(p, (m.get(p) || 0) + 1); return (p: string) => m.get(p) || 0; };
    const inBase = count(base), twice = gone.filter(({ k }) => inBase(base[k]) > 1 && !blank(base[k]));
    if (!twice.length) return out;
    const inMine = count(mine), inNow = count(now), inOut = count(out), theirs = new Set(changes(was, now).flatMap((c) => Array.from({ length: c.end - c.start }, (_, n) => c.start + n)));
    const back: Array<{ k: number; at: number }> = [];
    for (const p of new Set(twice.map(({ k }) => base[k]))) {
        const at = twice.filter(({ k }) => base[k] === p), w = was[at[0].k];
        const lack = Math.min(inMine(p), inNow(w)) - inOut(w) - (w === p ? 0 : inOut(p));
        if (lack > 0) back.push(...at.sort((a, b) => Number(theirs.has(a.k)) - Number(theirs.has(b.k)) || a.k - b.k).slice(0, lack));
    }
    for (const { k, at } of back.sort((a, b) => b.at - a.at || b.k - a.k)) out.splice(at, 0, was[k]);
    return out;
}

/** Both changes in one text: `mine`, made from `base`, and `now`, made from `was` (`base` and `was`: the same text, as the
 *  editor and as the database write it). Part by part: what one side changed, added or took out is so in the result; a part
 *  both changed is there in both versions, the other's first; one that a side took out and the other changed stays, changed.
 *  Where there is no telling, it keeps too much rather than too little; what both wrote at one place is there once (`once`), and
 *  of a part that stood twice, one copy taken out on each side, one stays (`stillThere`). */
export function wvNoteMerge(base: readonly string[], mine: readonly string[], was: readonly string[], now: readonly string[]): string[] {
    const ours = changes(base, mine);
    // The two texts do not have the same parts: there is no telling where mine goes.
    if (base.length !== was.length) {
        const there = changes(was, now).flatMap((c) => c.parts);
        return [...now, ...ours.flatMap((c) => c.parts).filter((p) => blank(p) || !there.includes(p) || !there.splice(there.indexOf(p), 1))];
    }
    const all = [...changes(was, now).map((c) => ({ c, my: false })), ...ours.map((c) => ({ c, my: true }))].sort((x, y) => x.c.start - y.c.start || x.c.end - y.c.end);
    const out: string[] = [];
    // The changes that touch, not written yet: their new parts, and what each side wrote.
    let i = 0, news: Part[] = [], my: string[] = [], other: string[] = [];
    // The parts of the text they stand for, and where each would be in the result.
    let from = 0;
    const gone: Array<{ k: number; at: number }> = [];
    const write = () => {
        const done = once(news, my, other), n = out.length;
        for (; from < i; from++) gone.push({ k: from, at: n + done.filter((e) => e.c.end <= from).length });
        out.push(...done.map((e) => e.p)); news = []; my = []; other = [];
    };
    for (let k = 0; k < all.length;) {
        const one = all[k], group = [one], start = one.c.start;
        let end = one.c.end;
        // Two changes that only touch are apart, each in its place; two that only add parts at one place are not.
        for (k++; k < all.length && (all[k].c.start < end || (end === start && all[k].c.end === end)); k++) { group.push(all[k]); end = Math.max(end, all[k].c.end); }
        if (start > i) { write(); out.push(...was.slice(i, start)); from = start; }
        for (const g of group) (g.my ? my : other).push(...g.c.parts);
        news.push(...(group.length > 1 ? both(group.filter((g) => g.my).map((g) => g.c), group.filter((g) => !g.my).map((g) => g.c)) : one.c.parts.map((p) => ({ p, my: one.my, c: one.c, two: false }))));
        i = end;
    }
    write();
    return stillThere([...out, ...was.slice(i)], gone, base, mine, was, now);
}

/** Whether the words of `mine` that `base` does not have are in `now`: another text already made from them. */
export function wvNoteHolds(base: readonly string[], mine: readonly string[], now: readonly string[]): boolean {
    const words = (html: string) => html.replace(/<[^>]*>/g, "").trim();
    const mines = changes(base, mine).flatMap((c) => c.parts).map(words).filter(Boolean);
    return mines.length > 0 && mines.every((w) => now.some((n) => words(n).includes(w)));
}
