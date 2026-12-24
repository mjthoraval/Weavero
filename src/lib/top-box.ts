/** The highest of a place's boxes ([x1, y1, x2, y2] in PDF points, y grows upward): its first line,
 *  where every landing aims (reader-panels.ts _wvReaderLand). */
export function wvTopBox(rects: number[][]): number[] {
    return rects.reduce((t, r) => Math.max(r[1], r[3]) > Math.max(t[1], t[3]) ? r : t);
}
