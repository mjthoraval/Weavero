/** What a number field of Settings holds when it is left: the whole number typed, brought into min..max; null when it
 *  holds no number (empty, or no number at all): the field then goes back to the value saved, and nothing is saved. */
export function wvNumberTyped(text: string, min: number, max: number): number | null {
    const s = String(text ?? "").trim();
    const n = s ? Math.trunc(Number(s)) : NaN;
    return Number.isNaN(n) ? null : Math.min(max, Math.max(min, n));
}
