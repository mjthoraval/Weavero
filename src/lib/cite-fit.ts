// The letters one of Zotero's boxes stands on. Its boxes are taller than their letters, upwards: in a table's tight
// rows they hold letters of the row above too, and the text under them starts there ("... Tamsin et al. 2016 | Orbel")
// (regression set, 2026-12-30: 40 citations of one table). Pure: no Zotero, no DOM (test/unit/cite-skipped.unit.ts).

/** How much of the height of `r` lies within `q`, 0 to 1. */
function held(r: number[], q: number[]): number {
    return Math.max(0, Math.min(r[3], q[3]) - Math.max(r[1], q[1])) / Math.max(0.01, r[3] - r[1]);
}

/** The indexes of the letters `rs` (boxes the PDF's way, y up) on the line `box` stands on: the one it holds best,
 *  the lower of two held alike. None on a page turned by 90 degrees, its letters (in reading order) one above the
 *  other: a row is not told by its height there. */
export function wvOnBoxLine(rs: ReadonlyArray<number[]>, box: number[]): number[] {
    const mid = (r: number[], k: number) => (r[k] + r[k + 2]) / 2;
    const turned = rs.filter((r, i) => i > 0 && Math.abs(mid(r, 1) - mid(rs[i - 1], 1)) > Math.abs(mid(r, 0) - mid(rs[i - 1], 0)));
    if (turned.length * 2 > rs.length - 1) return [];
    let best: number[] | null = null, most = 0;
    for (const r of rs) {
        const h = held(r, box);
        if (!best || h > most + 0.1 || (h > most - 0.1 && r[1] < best[1] - 0.5)) { best = r; most = Math.max(h, most); }
    }
    const line = best;
    return line ? rs.map((_r, i) => i).filter((i) => held(rs[i], line) >= 0.5 || held(line, rs[i]) >= 0.5) : [];
}
