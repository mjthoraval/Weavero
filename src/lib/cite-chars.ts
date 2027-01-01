// A PDF page's characters as Zotero's reader hands them over, read once into plain objects for the citations' matcher
// (modules/cite-zones.ts; moved from there, czread370, 2026-12-30). Every read crosses into the reader's compartment.
import type { WvCfChar } from "./cite-find";

type RdNums = ArrayLike<unknown>;
/** One character of the reader's page data. */
export interface RdChar {
    c?: unknown; rect?: RdNums; sup?: unknown; sub?: unknown; fontName?: unknown; fontSize?: unknown;
    spaceAfter?: unknown; lineBreakAfter?: unknown; ignorable?: unknown; flowClass?: unknown;
}

/** A value the reader hands over, as text: a string as it is, a number written, anything
 *  else "" (an object is never stringified as "[object Object]"). */
export function wvCcStr(v: unknown): string {
    return typeof v === "string" ? v : typeof v === "number" ? String(v) : "";
}

/** The basic page's characters, read once into plain objects (every read crosses into the reader). */
const plainOf = new WeakMap<object, WvCfChar[]>();

/** The page's characters, plainly, index for index (a character that cannot be read keeps
 *  its slot, with no rect: the matcher's charIndex is an index into the reader's array). */
export function wvCcPlain(cs: ArrayLike<RdChar> | null | undefined): WvCfChar[] {
    if (!cs || typeof cs !== "object") return [];
    const hit = plainOf.get(cs as object);
    if (hit) return hit;
    const n = Number(cs.length) || 0;
    const out: WvCfChar[] = [];
    for (let i = 0; i < n; i++) {
        let ch: RdChar | undefined;
        try { ch = cs[i]; } catch (e) { ch = undefined; }
        if (!ch) { out.push({ c: "", rect: [NaN, NaN, NaN, NaN] }); continue; }
        const r = ch.rect;
        const fs = Number(ch.fontSize);
        out.push({
            c: wvCcStr(ch.c),
            rect: r ? [Number(r[0]), Number(r[1]), Number(r[2]), Number(r[3])] : [NaN, NaN, NaN, NaN],
            sup: !!ch.sup, sub: !!ch.sub,
            fontName: wvCcStr(ch.fontName) || undefined,
            fontSize: Number.isFinite(fs) && fs > 0 ? fs : undefined,
            spaceAfter: !!ch.spaceAfter, lineBreakAfter: !!ch.lineBreakAfter, ignorable: !!ch.ignorable,
        });
    }
    plainOf.set(cs as object, out);
    return out;
}

/** The matcher's characters: the basic page's, with the composed page's `flowClass` (page
 *  furniture, A7). The composed array is a map of the basic one (applyTextFlowClasses). */
export function wvCcMatch(basic: ArrayLike<RdChar> | null | undefined, composed: ArrayLike<RdChar> | null | undefined): WvCfChar[] {
    const base = wvCcPlain(basic || composed);
    if (!composed || composed === basic || Number(composed.length) !== base.length) return base;
    let out: WvCfChar[] | null = null;
    for (let i = 0; i < base.length; i++) {
        let fc: unknown;
        try { const ch = composed[i]; fc = ch && ch.flowClass; } catch (e) { fc = undefined; }
        if (!fc) continue;
        if (!out) out = base.slice();
        out[i] = { ...base[i], flowClass: wvCcStr(fc) };
    }
    return out || base;
}
