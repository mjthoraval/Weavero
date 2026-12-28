// The letter in a pinned collection's or saved search's folder on the left pane's Bookmarks Toolbar (modules/left-pins.ts;
// MJT 2026-12-25 22:57: "the first letter of a collection printed on top of the collection icon would help make it
// recognizable"): which letter, its size and place, the image. Pure; the caller measures the text in its window.
// Guards: test/unit/pin-letter.unit.ts, test/left-pane-pins.spec.js.

export type WvPinKind = "folder" | "search";
/** A text's advance width and its ink above and below the baseline, in em. */
export interface WvPinInk { width: number; ascent: number; descent: number }
export interface WvPinFit { size: number; x: number; y: number }

const SEG = new Intl.Segmenter(undefined, { granularity: "grapheme" });
const LETTER = /^[\p{L}\p{N}]/u;
const EMOJI = /^\p{Emoji_Presentation}|^\p{Extended_Pictographic}\uFE0F|^[0-9#*]\uFE0F?\u20E3/u;
const DASH = /^[-\u2010-\u2015\u2212:]$/;
const SPACE = /^\s+$/;

const graphemes = (s: string): string[] => Array.from(SEG.segment(s), (p) => p.segment);
const isEmoji = (g: string): boolean => EMOJI.test(g);
const isLetter = (g: string): boolean => LETTER.test(g) && !isEmoji(g);

/** `title` from the grapheme that stands for it: after leading spaces and punctuation, and after a prefix of one
 *  character and a dash or colon ("α - Problems": several names share it). A hyphen inside a word ("X-ray") is no prefix. */
function start(title: string, emoji: boolean): string[] {
    const from = (g: string[]): string[] => { const i = g.findIndex((c) => isLetter(c) || (emoji && isEmoji(c))); return i < 0 ? [] : g.slice(i); };
    const g = from(graphemes(title.normalize("NFC")));
    if (!g.length || isEmoji(g[0])) return g;
    let i = 1;
    while (i < g.length && SPACE.test(g[i])) i++;
    if (g[i] !== "\uFF1A" && !(DASH.test(g[i] || "") && SPACE.test(g[i + 1] || ""))) return g;
    const rest = from(g.slice(i + 1));
    return rest.length ? rest : g;
}

/** Upper case, unless that makes several letters of one ("ß"). */
function upper(g: string): string {
    const u = g.toUpperCase();
    return graphemes(u).length === 1 ? u : g;
}

/** The first letter, digit or (unless `emoji` is false) leading emoji of `title`, one whole grapheme; "" without any. */
export function wvPinLetter(title: string, emoji = true): string {
    const g = start(title, emoji);
    return g.length ? upper(g[0]) : "";
}

/** What each pin of a row shows: its letter; an emoji several share, the letter after it; a letter several share, two
 *  letters where `fits(text, index)`. */
export function wvPinMarks(titles: string[], fits: (text: string, i: number) => boolean): string[] {
    const shared = (all: string[], s: string) => all.filter((x) => x === s).length > 1;
    const first = titles.map((t) => wvPinLetter(t));
    const one = first.map((s, i) => isEmoji(s) && shared(first, s) ? wvPinLetter(titles[i], false) || s : s);
    return one.map((s, i) => {
        if (!s || isEmoji(s) || !shared(one, s)) return s;
        const g = start(titles[i], isEmoji(first[i]) ? false : true);
        const second = g.slice(1).find(isLetter);
        return second && fits(s + second, i) ? s + second : s;
    });
}

/** The folder's body inside its lines, on the 20-px grid; a saved search's, left of its magnifier. */
export const WV_PIN_ROOM: Record<WvPinKind, { x: number; y: number; w: number; h: number }> = {
    folder: { x: 2, y: 7, w: 16, h: 10 },
    search: { x: 2, y: 7, w: 10, h: 10 },
};
const SIZE = 11, SIZE_TWO = 10, MIN_TWO = 8.5;

/** Where `text` goes and how large, as measured by `ink`; null when two letters would be too small to read. */
export function wvPinFit(kind: WvPinKind, text: string, ink: (s: string) => WvPinInk): WvPinFit | null {
    const r = WV_PIN_ROOM[kind], m = ink(text);
    const two = graphemes(text).length > 1;
    const size = Math.min(two ? SIZE_TWO : SIZE, (r.w - 0.5) / (m.width || 1), (r.h - 1) / (m.ascent + m.descent || 1));
    if (two && size < MIN_TWO) return null;
    // The first letter's ink sets the height: "Ty" stands on the same line as "Te".
    const f = ink(graphemes(text)[0]);
    return { size: Math.floor(size * 10) / 10, x: r.x + r.w / 2, y: Math.round(r.y + r.h / 2 + size * (f.ascent - f.descent) / 2) };
}

/** Zotero's folder (collection-tree/16 collection.svg, search.svg) redrawn on the 20-px grid: 1-px lines on whole pixels. */
const FOLDER = "M18 4H11L10.276 2.553C10.107 2.214 9.761 2 9.382 2H4.618C4.239 2 3.893 2.214 3.724 2.553L3 4H2C1.448 4 1 4.448 1 5V17C1 17.552 1.448 18 2 18";
const STRIP = "M2 6V5H3C3.379 5 3.725 4.786 3.894 4.447L4.618 3H9.382L10.106 4.447C10.275 4.786 10.621 5 11 5H18V6H2Z";
const BODY: Record<WvPinKind, string> = {
    folder: "H18C18.552 18 19 17.552 19 17V5C19 4.448 18.552 4 18 4ZM18 17H2V7H18V17Z",
    search: "H13V17H2V7H18V11H19V5C19 4.448 18.552 4 18 4Z",
};
const LENS = '<circle cx="16" cy="15" r="2.5" stroke="context-stroke"/><path d="M17.8 16.8L19.6 18.6" stroke="context-stroke"/>';

/** The font of the letter, for the image and for measuring it. */
export const WV_PIN_FONT = "system-ui, sans-serif";

/** The pin's image: the outline in the element's `stroke`, the letter in its `fill` (-moz-context-properties): a
 *  shape cut by the letter, since Zotero 10's Gecko paints a text under context-fill black. An emoji has its own colors
 *  and no Gecko paints it under context-fill: a plain fill, a gray that shows on both themes should the system's font
 *  have the emoji in one color only. */
export function wvPinIconSvg(kind: WvPinKind, text: string, at: WvPinFit): string {
    const mark = (fill: string) => '<text x="' + at.x + '" y="' + at.y + '" text-anchor="middle" font-family="' + WV_PIN_FONT
        + '" font-weight="700" font-size="' + at.size + '" fill="' + fill + '">' + text + "</text>";
    return '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 20 20" fill="none">'
        + '<path fill-rule="evenodd" d="' + FOLDER + BODY[kind] + STRIP + '" fill="context-stroke"/>'
        + (kind === "search" ? LENS : "")
        + (isEmoji(text) ? mark("#808080") : '<mask id="t" maskUnits="userSpaceOnUse" x="0" y="0" width="20" height="20">' + mark("#fff")
            + '</mask><path d="M0 0H20V20H0Z" fill="context-fill" mask="url(#t)"/>')
        + "</svg>";
}
