// The pure parts of the Graphical Abstract section (modules/feeds-graphical.ts):
// which pictures a feed abstract carries, the abstract without them, what the
// fetched bytes are, and how big to draw them.
//
// A feed's abstract is publisher HTML (Journal of Fluid Mechanics: a
// `<div class="abstract" data-abstract-type="graphical">` whose first `<p>`
// holds the figure's `<img>`; the formulas of its text are pictures too, and
// stay in the text). It is parsed with a DOMParser of a chrome
// window: such a document is loaded as data -- no script runs and nothing it
// names is fetched -- and only read here.

import { wvIsLocalHost } from "./links";

/** One picture of an abstract: its absolute http(s) address, its alt text, and its size where the feed says both. */
export interface WvGaPic { src: string; alt: string; w?: number; h?: number }

/** An abstract that carries figures: them, and the abstract without them (its formulas kept). */
export interface WvGaParsed { pics: WvGaPic[]; stripped: string }

/** At most this many pictures of one abstract are shown (each its own frame). */
export const WV_GA_MAX_PICS = 4;

/** The full-size view keeps this much of the window free around the picture (px). */
export const WV_GA_LB_MARGIN = 32;

/** A declared width or height at or below this is a tracking pixel, not a
 *  picture (feed services append a 1x1 image to their entries). */
const PIXEL_MAX = 2;

/** `src` as an absolute http(s) address (resolved against `base`, the feed's
 *  own address, as Zotero's abstract resolves it through its <base>), or null:
 *  any other scheme -- data:, file:, chrome:, javascript:, blob: -- is not a
 *  picture this section loads, nor an address with a user name or a password,
 *  nor one of this computer or its local network, unless the feed itself comes
 *  from there. */
export function wvGaPictureURL(src: string | null | undefined, base?: string | null): string | null {
    const s = String(src == null ? "" : src).trim();
    if (!s) return null;
    let u: any = null;
    // A base that is no address itself (a feed without one) leaves an
    // absolute `src` absolute and a relative one unresolvable.
    try { u = base ? new URL(s, base) : null; }
    catch (e) { u = null; }
    if (!u) {
        try { u = new URL(s); }
        catch (e) { return null; }
    }
    if ((u.protocol !== "http:" && u.protocol !== "https:") || u.username || u.password) return null;
    if (wvIsLocalHost(u.hostname)) {
        try { if (!base || new URL(base).host !== u.host) return null; }
        catch (e) { return null; }
    }
    return String(u.href);
}

const declared = (img: any, attr: string): number => {
    const n = parseInt(String(img.getAttribute(attr) || ""), 10);
    return isFinite(n) ? n : 0;
};

/** Nothing left worth showing: no text but white space, no element but <br>. */
const isEmpty = (el: any): boolean => {
    if (String(el.textContent || "").trim()) return false;
    for (const c of Array.from(el.children || []) as any[]) {
        if (String(c.localName || "").toLowerCase() !== "br") return false;
    }
    return true;
};

// ---- figures and formulas (gaformula141, MJT 2026-12-23: "Why the graphical abstract has more than 1 image?") ----
//
// Some feeds send each formula of the abstract's text as a small picture (the Journal of Fluid Mechanics:
// `<span class="inlineFormula"><span class="alternatives"><img class="inline-graphic mathjax-alternative ..."
// src=".../S..._inline1.png"/><span class="mathjax-tex-wrapper"></span></span></span>`). Taken for figures, they
// were shown under the figure and left the sentence without its numbers. A formula belongs to the text: it stays
// where it is, drawn by Zotero's own Abstract. The rules name what a page says of a picture, never a publisher.

/** A class that says "formula", on a picture or on an inline element around it. */
const MATH_CLASS = /^(?:(?:inline|disp|display)[-_]?(?:graphic|formula|equation|eqn?|math)s?|(?:formula|equation|eqn)s?|maths?|math(?:jax|ml)(?:[-_].*)?|(?:la|ka)?tex(?:[-_].*)?|mwe-math.*)$/i;
/** The same on a block around it (a displayed equation): a whole abstract may sit in a block named "math". */
const MATH_BLOCK_CLASS = /^(?:(?:disp|display)[-_]?(?:formula|equation|math)|formula|equation)$/i;
/** An element that is a formula (MathML, JATS). */
const MATH_TAG = /^(?:(?:mml:)?math|inline-formula|disp-formula|tex-math|mjx-.*)$/i;
/** A file name that numbers a formula: S..._inline1.png, ..._IEq2_HTML.gif, ...-math-0003.png. */
const MATH_FILE = /(?:^|[^a-z0-9])(?:(?:inline|ieq|equ|eqn?|tex)[-_]?\d+|math[-_]\d+)(?:_html)?\.(?:png|gif|jpe?g|svg|webp)$/i;
/** An alt text that is TeX. */
const TEX_ALT = /^\s*(?:\$[^$]+\$\s*$|\\\(|\\\[|\{\\|\\[a-z]+\s*\{)/i;
/** A class or type that says "graphical abstract", on a picture or on anything around it. */
const GRAPHICAL = /^graphical$|graphical[-_]?abstract|abstract[-_]?graphical|visual[-_]?abstract|^toc[-_]?(?:graphic|image|fig(?:ure)?)$/i;
/** A declared height up to this (px) is a line of text's (13 px type at 1.5, with room for exponents). */
const LINE_MAX = 32;
/** Elements that end a sentence's line. */
const BLOCK = /^(?:address|article|aside|blockquote|body|center|dd|div|dl|dt|figcaption|figure|footer|h[1-6]|header|hr|li|main|ol|p|pre|section|table|tbody|td|th|tr|ul)$/;

const nameOf = (n: Node | null): string => String((n && (n as Element).localName) || "").toLowerCase();
const classesOf = (el: Element): string[] => String(el.getAttribute("class") || "").split(/\s+/).filter(Boolean);

/** Whether the address `url` numbers a formula in its file name. */
export function wvGaFormulaURL(url: string): boolean {
    let path = "";
    try { path = new URL(url).pathname; } catch (e) { return false; }
    let file = path.slice(path.lastIndexOf("/") + 1);
    try { file = decodeURIComponent(file); } catch (e) {}
    return MATH_FILE.test(file);
}

/** Whether a picture between the texts `before` and `after` (of one line, "" where there is none) stands in the
 *  middle of a sentence: words before it that end no sentence and introduce nothing, and a sentence that goes on
 *  after it ("ranging from [picture] to"). A capital after it may open a caption or the abstract: not then. */
export function wvGaMidSentence(before: string, after: string): boolean {
    const b = String(before || "").trim(), a = String(after || "").trim();
    return /[\p{L}\p{N},()=<>~\u2013\u2014-]$/u.test(b) && /^[\p{Ll}\p{N},.;:)\]%=<>\u00b0\u00b1\u00d7]/u.test(a);
}

/** The text beside `img` on its own line, one way: up to a <br> or a block. */
function lineText(img: Element, dir: "previousSibling" | "nextSibling"): string {
    let out = "";
    for (let n: Node | null = img; n && !BLOCK.test(nameOf(n)); n = n.parentNode) {
        for (let s: Node | null = n[dir]; s; s = s[dir]) {
            if (s.nodeType === 1) {
                const name = nameOf(s);
                if (name === "br" || BLOCK.test(name) || (s as Element).querySelector("br, p, div")) return out;
            }
            else if (s.nodeType !== 3) continue;
            const t = String(s.textContent || "");
            out = dir === "nextSibling" ? out + t : t + out;
            if (out.trim().length > 40) return out;
        }
    }
    return out;
}

/** The height the feed declares for `img`, px (0: none), in its attribute or its style. */
function lineHeight(img: Element): number {
    const at = String(img.getAttribute("height") || "").trim();
    if (/^\d+(?:\.\d+)?(?:px)?$/i.test(at)) return parseFloat(at);
    const m = /(?:^|;)\s*height\s*:\s*(\d*\.?\d+)\s*(px|pt|r?em|ex)\b/i.exec(String(img.getAttribute("style") || ""));
    if (!m) return 0;
    const unit = m[2].toLowerCase();
    return parseFloat(m[1]) * (unit === "px" ? 1 : unit === "pt" ? 4 / 3 : unit === "ex" ? 6.5 : 13);
}

/** Whether `img` (its address `src`) is a formula of the abstract's text, not a figure. */
function isFormula(img: Element, src: string, body: Element): boolean {
    let inline = true, floats = false;
    for (let el: Element | null = img; el && el !== body; el = el.parentElement) {
        const name = nameOf(el);
        if (BLOCK.test(name)) inline = false;
        if (MATH_TAG.test(name) || classesOf(el).some((c) => (inline ? MATH_CLASS : MATH_BLOCK_CLASS).test(c))) return true;
        if (inline && (/(?:^|;)\s*float\s*:\s*(?:left|right)/i.test(String(el.getAttribute("style") || "")) || /^(?:left|right)$/i.test(String(el.getAttribute("align") || "")))) floats = true;
    }
    if (wvGaFormulaURL(src) || TEX_ALT.test(String(img.getAttribute("alt") || ""))) return true;
    const h = lineHeight(img);
    if (h > 0) return h <= LINE_MAX;
    return !floats && wvGaMidSentence(lineText(img, "previousSibling"), lineText(img, "nextSibling"));
}

/** Whether `img` is in a part of the abstract that says it is the graphical one. */
function inGraphicalPart(img: Element, body: Element): boolean {
    for (let el: Element | null = img; el && el !== body; el = el.parentElement) {
        const says = classesOf(el).concat(["data-abstract-type", "abstract-type", "id"].map((k) => String(el.getAttribute(k) || "").trim()));
        if (says.some((v) => GRAPHICAL.test(v))) return true;
    }
    return false;
}

/** The figures of the abstract `html` (null when it carries none), and the
 *  abstract without them: each figure's <img> removed, with the wrappers it
 *  leaves empty (JFM's `<p style="float: left;">`). Where a part of the abstract
 *  says it is graphical, its figures alone; else every figure. What this section
 *  does not show stays where it is: a formula, an image of another scheme, a
 *  tracking pixel. `Parser`: a window's DOMParser constructor. */
export function wvGaParse(html: string, base: string | null | undefined, Parser: any): WvGaParsed | null {
    const s = String(html == null ? "" : html);
    if (!/<img\b/i.test(s) || typeof Parser !== "function") return null;
    let doc: any = null;
    try { doc = new Parser().parseFromString(s, "text/html"); }
    catch (e) { return null; }
    const body = doc && doc.body;
    if (!body) return null;
    // Told apart before any of them leaves: the text around a picture counts.
    let figures: { img: Element; src: string; w: number; h: number }[] = [];
    for (const img of Array.from(body.querySelectorAll("img")) as Element[]) {
        const src = wvGaPictureURL(img.getAttribute("src"), base);
        if (!src) continue;
        const w = declared(img, "width"), h = declared(img, "height");
        if ((w > 0 && w <= PIXEL_MAX) || (h > 0 && h <= PIXEL_MAX)) continue;
        if (!isFormula(img, src, body)) figures.push({ img, src, w, h });
    }
    const graphical = figures.filter((f) => inGraphicalPart(f.img, body));
    if (graphical.length) figures = graphical;
    const pics: WvGaPic[] = [];
    for (const { img, src, w, h } of figures) {
        // Only what the section shows leaves the abstract: a picture past the
        // section's limit stays in it (the same address twice is shown once).
        const dup = pics.some((p) => p.src === src);
        if (!dup && pics.length >= WV_GA_MAX_PICS) continue;
        if (!dup) pics.push(Object.assign({ src, alt: String(img.getAttribute("alt") || "").replace(/\s+/g, " ").trim() }, w > 0 && h > 0 ? { w, h } : null));
        let up: any = img.parentNode;
        img.remove();
        while (up && up !== body && isEmpty(up)) {
            const next = up.parentNode;
            up.remove();
            up = next;
        }
    }
    if (!pics.length) return null;
    return { pics, stripped: String(body.innerHTML) };
}

// ---- where the abstract starts and ends (gaabsgap141, MJT 2026-12-23: "Where is this vertical space from?") ----
//
// Zotero draws a feed's abstract in a page of its own whose sheet (skin/default/zotero/feedAbstract.css) sets no
// margin: the browser's own apply, 8 px around the page and 1em above and below a paragraph inside a <div> (a
// paragraph right under the body loses its outer one: the page is in quirks mode). A library item's abstract is a
// text field with a few px of padding.

/** The elements the browser gives an outer margin. */
const MARGINS = /^(?:blockquote|center|dl|figure|h[1-6]|ol|p|pre|table|ul)$/;

/** Clears one end of `body`: white space, comments, <br> and empty elements there go, and the first (or last)
 *  blocks, one in the other, lose their outer margin. What stands between two texts is not touched. */
function trimEnd(body: Element, end: "start" | "end"): void {
    let el: Element = body;
    for (;;) {
        const n: Node | null = end === "start" ? el.firstChild : el.lastChild;
        if (!n) {
            // All of it was empty: gone too, and on beside it.
            const up = el === body ? null : el.parentElement;
            if (!up) return;
            up.removeChild(el);
            el = up;
            continue;
        }
        if (n.nodeType !== 1) {
            if (n.nodeType === 3 && String(n.textContent || "").trim()) return;
            el.removeChild(n);
            continue;
        }
        const c = n as HTMLElement, name = nameOf(c);
        if (name === "br" || ((BLOCK.test(name) || name === "span") && name !== "hr" && isEmpty(c))) { el.removeChild(c); continue; }
        if (!BLOCK.test(name)) return;
        if (MARGINS.test(name) || c.style.length) c.style.setProperty(end === "start" ? "margin-block-start" : "margin-block-end", "0");
        if (name === "table" || name === "hr") return;
        el = c;
    }
}

/** The space a library item's abstract has around its text, px: top, right, bottom, left. */
export type WvGaInset = [number, number, number, number];

/** The feed abstract `html` with nothing before its first line nor after its last one but `inset`: what a library
 *  item's abstract has. The spaces between its paragraphs stay. The rule is in a comment inside its <style> (CSS
 *  reads through <!-- -->): Zotero also makes the section's one-line summary out of this html by taking the tags out
 *  (Zotero.Utilities.cleanTags), and a bare rule would be read there as text; so would the "&nbsp;" innerHTML writes for
 *  a no-break space, which Zotero keeps as the character. */
export function wvGaFlush(html: string, inset: WvGaInset, Parser: typeof DOMParser | null | undefined): string {
    const s = String(html == null ? "" : html);
    if (!s.trim() || typeof Parser !== "function") return s;
    const body = new Parser().parseFromString(s, "text/html").body;
    if (!body) return s;
    trimEnd(body, "start");
    trimEnd(body, "end");
    return "<style><!-- body { margin: " + inset.map((v) => (v > 0 ? v : 0) + "px").join(" ") + " } --></style>" + body.innerHTML.replace(/&nbsp;/g, "\u00A0");
}

/** What a picture's bytes are, read from their first bytes (never from the
 *  server's word alone: static hosts send octet-stream): the type and, where
 *  the header says it, the natural size (0 when it does not). SVG is taken
 *  only when the server calls it SVG and it starts as one. null: not a
 *  picture. */
export function wvGaSniff(b: Uint8Array, contentType?: string): { mime: string; w: number; h: number } | null {
    if (!b || !b.length) return null;
    const n = b.length;
    const at = (i: number) => (i < n ? b[i] : 0);
    const ascii = (i: number, len: number) => { let s = ""; for (let k = 0; k < len; k++) s += String.fromCharCode(at(i + k)); return s; };
    const be16 = (i: number) => (at(i) << 8) | at(i + 1);
    const be32 = (i: number) => ((at(i) << 24) >>> 0) + (at(i + 1) << 16) + (at(i + 2) << 8) + at(i + 3);
    const le16 = (i: number) => at(i) | (at(i + 1) << 8);
    const le24 = (i: number) => at(i) | (at(i + 1) << 8) | (at(i + 2) << 16);
    const sane = (w: number, h: number) => (w > 0 && h > 0 && w <= 65535 && h <= 65535 ? [w, h] : [0, 0]);
    // PNG: the signature, then IHDR's width and height.
    if (at(0) === 0x89 && ascii(1, 3) === "PNG" && at(4) === 0x0D && at(5) === 0x0A) {
        const [w, h] = ascii(12, 4) === "IHDR" ? sane(be32(16), be32(20)) : [0, 0];
        return { mime: "image/png", w, h };
    }
    // GIF87a / GIF89a: the logical screen's size.
    if (ascii(0, 4) === "GIF8" && (at(4) === 0x37 || at(4) === 0x39) && at(5) === 0x61) {
        const [w, h] = sane(le16(6), le16(8));
        return { mime: "image/gif", w, h };
    }
    // JPEG: the first start-of-frame marker's size.
    if (at(0) === 0xFF && at(1) === 0xD8 && at(2) === 0xFF) {
        let i = 2, w = 0, h = 0;
        for (let guard = 0; i + 9 < n && guard < 10000; guard++) {
            if (at(i) !== 0xFF) { i++; continue; }
            const m = at(i + 1);
            if (m === 0xFF) { i++; continue; }
            if (m === 0xD8 || m === 0x01 || (m >= 0xD0 && m <= 0xD7)) { i += 2; continue; }
            if (m === 0xD9 || m === 0xDA) break;
            if (m >= 0xC0 && m <= 0xCF && m !== 0xC4 && m !== 0xC8 && m !== 0xCC) {
                [w, h] = sane(be16(i + 7), be16(i + 5));
                break;
            }
            const len = be16(i + 2);
            if (len < 2) break;
            i += 2 + len;
        }
        return { mime: "image/jpeg", w, h };
    }
    // WebP: RIFF....WEBP, then a VP8 / VP8L / VP8X chunk.
    if (ascii(0, 4) === "RIFF" && ascii(8, 4) === "WEBP") {
        const c = ascii(12, 4);
        let w = 0, h = 0;
        if (c === "VP8 ") [w, h] = sane(le16(26) & 0x3FFF, le16(28) & 0x3FFF);
        else if (c === "VP8L") [w, h] = sane(1 + (((at(22) & 0x3F) << 8) | at(21)), 1 + (((at(24) & 0x0F) << 10) | (at(23) << 2) | ((at(22) & 0xC0) >> 6)));
        else if (c === "VP8X") [w, h] = sane(1 + le24(24), 1 + le24(27));
        return { mime: "image/webp", w, h };
    }
    // BMP: the info header's width and height (a negative height is top-down).
    if (ascii(0, 2) === "BM" && n > 26) {
        const w = (at(18) | (at(19) << 8) | (at(20) << 16) | (at(21) << 24));
        const h = (at(22) | (at(23) << 8) | (at(24) << 16) | (at(25) << 24));
        const [sw, sh] = sane(Math.abs(w), Math.abs(h));
        return { mime: "image/bmp", w: sw, h: sh };
    }
    // AVIF: an ISO-BMFF file of brand avif / avis (its size is deep in the boxes).
    if (ascii(4, 4) === "ftyp" && (ascii(8, 4) === "avif" || ascii(8, 4) === "avis")) return { mime: "image/avif", w: 0, h: 0 };
    if (/^\s*image\/svg\+xml\b/i.test(String(contentType || "")) && /<svg[\s>]/i.test(ascii(0, Math.min(n, 1024)))) return { mime: "image/svg+xml", w: 0, h: 0 };
    return null;
}

const B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

/** `bytes` as a data: URI of type `mime` (one of wvGaSniff's). */
export function wvGaDataURI(mime: string, bytes: Uint8Array): string {
    const out: string[] = [];
    let chunk = "";
    const n = bytes.length;
    for (let i = 0; i < n; i += 3) {
        const a = bytes[i], b = i + 1 < n ? bytes[i + 1] : 0, c = i + 2 < n ? bytes[i + 2] : 0;
        chunk += B64[a >> 2] + B64[((a & 3) << 4) | (b >> 4)]
            + (i + 1 < n ? B64[((b & 15) << 2) | (c >> 6)] : "=")
            + (i + 2 < n ? B64[c & 63] : "=");
        if (chunk.length >= 65536) { out.push(chunk); chunk = ""; }
    }
    out.push(chunk);
    return "data:" + mime + ";base64," + out.join("");
}

/** The size to draw a `w` x `h` picture at, inside `maxW` x `maxH`: its own
 *  size when it fits, else scaled down to fit, proportions kept. [0, 0] when
 *  its size is not known. */
export function wvGaFit(w: number, h: number, maxW: number, maxH: number): [number, number] {
    if (!(w > 0 && h > 0) || !(maxW > 0 && maxH > 0)) return [0, 0];
    const k = Math.min(1, maxW / w, maxH / h);
    return [Math.max(1, Math.floor(w * k)), Math.max(1, Math.floor(h * k))];
}

/** `s` as an HTML attribute value (between double quotes). */
export function wvGaAttr(s: string): string {
    return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

// ---- fetched ahead, kept, a place held (gafast140, MJT 2026-12-22 16:54: "The graphical abstracts take time to load.") ----

/** The pictures fetched ahead of the selected row: this many rows the way the user goes, this many the other way. */
export const WV_GA_AHEAD_NEXT = 3, WV_GA_AHEAD_PREV = 1;

/** The rows whose pictures are fetched ahead of row `at` in a list of `count`, in order: the way the user goes first
 *  (`dir` < 0: up), nearest first. */
export function wvGaAheadRows(at: number, count: number, dir: number): number[] {
    const d = dir < 0 ? -1 : 1, out: number[] = [];
    for (let i = 1; i <= WV_GA_AHEAD_NEXT; i++) out.push(at + d * i);
    for (let i = 1; i <= WV_GA_AHEAD_PREV; i++) out.push(at - d * i);
    return out.filter((r) => r >= 0 && r < count);
}

/** What is kept by its size, the least recently used leaving first: at most `maxSize` in all and `maxCount` entries.
 *  The one just put in stays, whatever its size. */
export class WvGaStore<V> {
    private m: Map<string, { v: V; size: number }> = new Map();
    size = 0;
    constructor(private maxSize: number, private maxCount: number) {}
    get count(): number { return this.m.size; }
    /** The value, without counting as a use. */
    peek(k: string): V | null { const e = this.m.get(k); return e ? e.v : null; }
    get(k: string): V | null {
        const e = this.m.get(k);
        if (!e) return null;
        this.m.delete(k);
        this.m.set(k, e);
        return e.v;
    }
    set(k: string, v: V, size: number): void {
        const had = this.m.get(k);
        if (had) { this.size -= had.size; this.m.delete(k); }
        this.m.set(k, { v, size });
        this.size += size;
        for (const [old, e] of Array.from(this.m)) {
            if (old === k || (this.size <= this.maxSize && this.m.size <= this.maxCount)) break;
            this.m.delete(old);
            this.size -= e.size;
        }
    }
    clear(): void { this.m.clear(); this.size = 0; }
}

/** A picture's place before its size is known: `ratio` (height / width) of the last one from the same server, else
 *  half as high as wide; never a tall hole. */
export function wvGaPlaceHeight(width: number, ratio?: number): number {
    if (!(width > 0)) return 150;
    return Math.round(Math.max(40, Math.min(320, width * (ratio && ratio > 0 ? ratio : 0.5))));
}
