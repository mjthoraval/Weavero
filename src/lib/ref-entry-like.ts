import { wvRefWebBare } from "./ref-web";

/** What of an entry is asked for or compared: its text, its number as printed, its places in the PDF. */
export interface WvEntryAsked { text?: string | null; label?: string | null; rects?: unknown[] | null }

const key = (s: unknown): string => wvRefWebBare(s).toLowerCase().normalize("NFKD").replace(/[^\p{L}\p{N}]+/gu, "");
const num = (s: string | null | undefined): string => (/\d+/.exec(s || "") || [""])[0];

/** The entry of `entries`, a list with places, that is the reference `want` of the same paper's list read elsewhere (its full
 *  text): spaces, signs and hyphens apart, one of the two may stop early. Several that begin alike (the same authors): the one that
 *  goes on alike the longest, then the one with its number. One that only begins alike is another work, unless it has its number.
 *  Null: not there. */
export function wvEntryLike<E extends WvEntryAsked>(entries: readonly E[], want: WvEntryAsked): E | null {
    const w = key(want.text), no = num(want.label);
    let best: E | null = null, top = -1;
    for (const e of entries) {
        if (!e || !e.rects || !e.rects.length) continue;
        const k = key(e.text), [short, long] = k.length < w.length ? [k, w] : [w, k];
        if (short.length < 8 || !long.includes(short.slice(0, 30))) continue;
        let n = 0;
        while (n < short.length && k[n] === w[n]) n++;
        const same = !!no && num(e.label) === no;
        if (!same && n < short.length * 0.6) continue;
        const score = n + (same ? 0.5 : 0);
        if (score > top) { top = score; best = e; }
    }
    return best;
}
