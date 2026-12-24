/** Copy As tooltips (MJT 2026-12-19 11:37, option A of the copy-as report): each entry's tooltip
 *  is the text it copies -- its first lines, then "and N more" -- and, for a citation or a
 *  bibliography whose rich version differs from the plain one, a line saying the paste keeps the
 *  formatting where it can. The pure parts, unit-tested in test/unit/copy-tip.unit.ts; url.ts
 *  builds the texts with the same builders as the copies and wires the tooltips. */

/** How many lines (keys, links) or items (citations, bibliography entries) a tooltip shows. */
export const WV_COPY_TIP_MAX = 3;

export interface WvCopyTipHead {
    /** What the tooltip shows of the copied text. */
    head: string;
    /** How many lines or keys it leaves out (0: the whole text). */
    rest: number;
}

/** The first `max` lines of `text` (lines as copied: "\n", or "\r\n"), and how many it leaves out. */
export function wvCopyTipHead(text: string, max: number = WV_COPY_TIP_MAX): WvCopyTipHead {
    const s = String(text || "");
    if (!s) return { head: "", rest: 0 };
    const lines = s.split(/\r?\n/);
    if (lines.length <= max) return { head: s, rest: 0 };
    return { head: lines.slice(0, max).join("\n"), rest: lines.length - max };
}

/** A combined Select link (`.../items?itemKey=K1,K2,...`) cut after its `max`-th key with "…",
 *  and how many keys it leaves out. Any other text: as `wvCopyTipHead`. */
export function wvCopyTipSelectHead(link: string, max: number = WV_COPY_TIP_MAX): WvCopyTipHead {
    const s = String(link || "");
    const m = /^([^\n]*[?&]itemKey=)([^&\n]*)$/.exec(s);
    if (!m) return wvCopyTipHead(s, max);
    const keys = m[2].split(",");
    if (keys.length <= max) return { head: s, rest: 0 };
    return { head: m[1] + keys.slice(0, max).join(",") + ",…", rest: keys.length - max };
}

/** True when a CSL HTML output carries formatting a plain-text paste loses: italic, bold, a
 *  superscript or subscript, a link, or a span with a style (small caps...). */
export function wvCslFormatted(html: string): boolean {
    const s = String(html || "");
    return /<(i|b|em|strong|sup|sub|a)(\s[^>]*)?>/i.test(s) || /<span\s[^>]*\bstyle\s*=\s*["']\s*[^"'\s]/i.test(s);
}

/** The tooltip: the shown text, then the "and N more" line when given, then, after an empty
 *  line, the formatting line when given. Empty when there is no text to show. */
export function wvCopyTipJoin(head: string, moreLine: string | null, formattedLine: string | null): string {
    const s = String(head || "").replace(/\r\n/g, "\n").replace(/\s+$/, "");
    if (!s) return "";
    let out = s;
    if (moreLine) out += "\n" + moreLine;
    if (formattedLine) out += "\n\n" + formattedLine;
    return out;
}
