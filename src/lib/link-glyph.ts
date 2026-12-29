// The links glyph, one source for every surface that says "link" (MJT
// 2026-10-23): Weavero's own icon (src/icons/icon.svg) WITHOUT its needle
// and thread -- the two interlocking chain links only, stroked. Until then
// the link marker was the whole Weavero logo, which read as "Weavero"
// rather than "link"; and Zotero's two-link chain (16/universal/related.svg)
// means Related, so it is never used for links.
//
// Backlinks draw the same chain with an arrow pointing into it from the
// corner the thread used to fill -- a link coming back.
//
// Stroke-based on a 24-unit grid (the logo's). `paint` is any SVG paint:
// `currentColor` for inline SVG that follows the text colour, `context-fill`
// for images whose host exposes `-moz-context-properties: fill` (Zotero's
// own attachment.svg strokes with context-fill the same way), or a hex
// colour where the host paints the image as is.

import { wvSvgEl } from "./svg";
import { WV_LINK_PALETTE } from "./links";

export const WV_LINK_VIEWBOX = "0 0 24 24";

/** The two chain links, verbatim from src/icons/icon.svg. */
export const WV_LINK_CHAIN_PATHS = [
    "M10,12.76c1.65,2.21,4.79,2.66,7,1.01.19-.14.37-.3.54-.47l3-3c1.92-1.99,1.86-5.15-.12-7.07-1.94-1.87-5.01-1.87-6.95,0l-1.72,1.71",
    "M14,10.76c-1.65-2.21-4.79-2.66-7-1.01-.19.14-.37.3-.54.47l-3,3c-1.92,1.99-1.86,5.15.12,7.07,1.94,1.87,5.01,1.87,6.95,0l1.71-1.71",
];

/** Backlinks: the chain shrunk toward the top-left corner (its strokes
 *  widened by the inverse, so they still draw 2 units), and an arrow from
 *  the bottom-right corner pointing up-left into it. Three layouts were
 *  rendered at 16 px (2026-10-23); at full size the chain left room for a
 *  4-unit head only, which rasterised as a blob, and this one keeps a
 *  6.5-unit right-angled head. */
export const WV_BACKLINK_CHAIN_SCALE = 0.78;
export const WV_BACKLINK_ARROW_PATH = "M22,22L14.5,14.5M14.5,21V14.5H21";
/** Links (outgoing, the Links section): the same shrunk chain with the
 *  arrow on the same diagonal pointing OUT of it, its head at the
 *  bottom-right corner -- a link leaving (2026-10-27). */
export const WV_OUTLINK_ARROW_PATH = "M14.5,14.5L22,22M22,15.5V22H15.5";
/** An internal link (both ends in one item; MJT 2026-10-29, "Try option 2
 *  and also option 4 with an icon"): the same shrunk chain with a U-turn in
 *  that corner -- a link that leaves and comes back, at once a Link and a
 *  Backlink of the item. Picked of four corner layouts rendered at 12-16 px
 *  (a circle, a return arrow and a lone loop read as a blob or as refresh). */
export const WV_LOOPLINK_ARROW_PATH = "M14,13.5H18.5A3.25,3.25 0 0 1 18.5,20H13M15.8,17.2L13,20L15.8,22.8";
/** A broken link (its item gone, its group library not in this profile;
 *  the Links header's count, MJT 2026-10-30 "Icon A"): the same shrunk
 *  chain with an x in that corner. Picked of three drawn at 14 px (a corner
 *  "!", the whole chain pulled apart). */
export const WV_BROKENLINK_MARK_PATH = "M15,15L21,21M21,15L15,21";
/** Which mark the chain carries: none (the plain links glyph), `true`
 *  (a backlink, pointing in), "out" (an outgoing link), "loop" (an internal
 *  one) or "broken". */
export type WvLinkGlyphArrow = boolean | "out" | "loop" | "broken" | undefined;

/** The two makes of item link, named with Zotero's words -- a Zotero link
 *  (a zotero:// address; Zotero's "Include Zotero Links") and a note
 *  citation (a citation or an annotation Zotero's note editor writes into a
 *  note) -- each by its own mark alone (MJT 2026-11-02, "For the link types
 *  icons, it is actually difficult to distinguish the 2. Drop the chain
 *  icon, and keep only "z" (lowercase) and """; the chain with a corner Z
 *  or quote mark in dev.144-152): a lowercase z, stroked as the chain is; a
 *  closing quote mark, Zotero's own -- the bottom-right marks of
 *  16/universal/cite.svg, the note editor's Insert Citation icon -- filled,
 *  scaled to the 24-unit grid by WV_CITE_KIND_TRANSFORM. The chain alone
 *  names the Item Links and Backlinks sections. */
export type WvRefMark = "zotero" | "cite";
export const WV_ZLINK_KIND_PATH = "M7,9.5H17L7,19.5H17";
export const WV_CITE_KIND_PATH = "M13 12H11V14H12L11.5 15.5H12.5L13 14V12ZM16 12H14V14H15L14.5 15.5H15.5L16 14V12Z";
const WV_CITE_KIND_TRANSFORM = "translate(-28.5,-29.25) scale(3)";

/** `tight`: the box drawn around the mark alone (both marks sit in the
 *  grid's 4-20 square), for a small glyph beside an arrow (the section
 *  rows, 2026-11-03) -- on the full grid a 10-px glyph would show a 4-px z. */
export const WV_REF_MARK_TIGHT_VIEWBOX = "4 5 16 16";

/** The z in the colour a Zotero link's address is written in, wherever it
 *  is drawn -- the Item Links header's count, the hover card's label and
 *  arrow (MJT 2026-11-03, "Make the z icon in the Zotero link color
 *  everywhere"): the `--wv-link-zotero` variable the main window defines
 *  per theme, its light value where a document has none. On the glyph
 *  itself, so a host's own colour (a count's grey, a selected count's
 *  primary text) never reaches it; the quote mark keeps the host's. */
export const WV_ZLINK_MARK_COLOR = "var(--wv-link-zotero, " + WV_LINK_PALETTE.zotero.light + ")";

export function wvRefMarkGlyphEl(doc: any, mark: WvRefMark, opts?: { cls?: string; paint?: string; size?: number; tight?: boolean; stroke?: string }): any {
    const o = opts || {};
    const paint = o.paint || "currentColor";
    const attrs: any = { viewBox: o.tight ? WV_REF_MARK_TIGHT_VIEWBOX : WV_LINK_VIEWBOX, "aria-hidden": "true", fill: "none" };
    if (o.cls) attrs.class = o.cls;
    if (mark === "zotero" && !o.paint) attrs.style = "color: " + WV_ZLINK_MARK_COLOR;
    if (o.size) { attrs.width = o.size; attrs.height = o.size; }
    const svg = wvSvgEl(doc, "svg", attrs);
    if (mark === "cite") wvSvgEl(doc, "path", { d: WV_CITE_KIND_PATH, fill: paint, stroke: "none", transform: WV_CITE_KIND_TRANSFORM }, svg);
    // `stroke`: the z's stroke width in grid units (2.2, the chain's; a
    // 10-px glyph takes 3, or its 1.4-px line fades).
    else wvSvgEl(doc, "path", Object.assign({ d: WV_ZLINK_KIND_PATH, stroke: paint, "stroke-width": o.stroke || "2.2" }, LINE), svg);
    return svg;
}

// Every drawn node carries fill="none" and its stroke ITSELF: the filter
// tiles' `.wv-filter-svg` rule sets `fill: currentColor` on the <svg>,
// which beats the root's presentation attribute and would flood open
// stroke paths (the old rectangle tile set them per child for this).
const LINE = { fill: "none", "stroke-linecap": "round", "stroke-linejoin": "round" };

/** One drawn node: a tag, its attributes, and for a group the chain paths it holds. */
type WvGlyphPart = { tag: string; attrs: Record<string, string>; kids?: string[] };

function parts(paint: string, arrow?: WvLinkGlyphArrow): WvGlyphPart[] {
    const d = arrow === "out" ? WV_OUTLINK_ARROW_PATH : arrow === "loop" ? WV_LOOPLINK_ARROW_PATH : arrow === "broken" ? WV_BROKENLINK_MARK_PATH : arrow ? WV_BACKLINK_ARROW_PATH : null;
    const s = d ? WV_BACKLINK_CHAIN_SCALE : 1;
    const g: any = Object.assign({ stroke: paint, "stroke-width": String(+(2 / s).toFixed(3)) }, LINE);
    if (s !== 1) g.transform = "scale(" + s + ")";
    const out: WvGlyphPart[] = [{ tag: "g", attrs: g, kids: WV_LINK_CHAIN_PATHS }];
    if (d) out.push({ tag: "path", attrs: Object.assign({ d, stroke: paint, "stroke-width": "2" }, LINE) });
    return out;
}

/** The links glyph on the 16-px grid (micon140, 2026-12-21): the menus, filter tiles, popup
 *  heads and column heads all show it at 16 px, where the 24-unit glyph put each line at
 *  1.33 px, between pixels (design skill §2.3). The plain chain fills the box
 *  (WV_MENU_CHAIN); with an arrow, OUT (Item Links) or IN (Backlinks), it is the section
 *  heads' glyph (WV_HEAD_CHAIN + WV_HEAD_ARROW), so a column, a tile and its section's head
 *  draw the same picture. The internal-link loop and the broken-link x keep the 24-unit
 *  drawing (null): nothing shows them at 16 px. */
function link16Parts(paint: string, arrow?: WvLinkGlyphArrow): WvGlyphPart[] | null {
    if (arrow === "loop" || arrow === "broken") return null;
    const c = arrow ? WV_HEAD_CHAIN : WV_MENU_CHAIN;
    const g = Object.assign({ transform: "translate(" + c.shift + "," + c.shift + ") scale(" + c.scale + ")", stroke: paint,
        "stroke-width": String(+(c.width / c.scale).toFixed(3)) }, LINE);
    const out: WvGlyphPart[] = [{ tag: "g", attrs: g, kids: WV_LINK_CHAIN_PATHS }];
    return arrow ? out.concat(headArrowParts(paint, arrow === "out" ? "out" : "in")) : out;
}

/** Inline <svg> of the links glyph (or the backlinks / outgoing-links
 *  glyph), stroked with `paint` (default currentColor). At 16 px, the 16-px grid. */
export function wvLinkGlyphEl(doc: any, opts?: { cls?: string; paint?: string; backlink?: WvLinkGlyphArrow; size?: number }): any {
    const o = opts || {};
    const paint = o.paint || "currentColor";
    const p16 = o.size === WV_GRID_16 ? link16Parts(paint, o.backlink) : null;
    const attrs: any = { viewBox: p16 ? WV_HEAD_VIEWBOX : WV_LINK_VIEWBOX, "aria-hidden": "true", fill: "none" };
    if (o.cls) attrs.class = o.cls;
    if (o.size) { attrs.width = o.size; attrs.height = o.size; }
    return partsEl(doc, wvSvgEl(doc, "svg", attrs), p16 || parts(paint, o.backlink));
}

/** Has External Link's icon (MJT 2026-10-30, "Make a special icon for Has
 *  External Link" -> "B: box + arrow out", of three drawn at 16 px: the
 *  chain with a globe, this, the chain with a small box-and-arrow): the
 *  usual "leaves the app" mark, a box with an arrow out of its corner. The
 *  chain stays the link marker's and Has Item Links'. Same 24-unit grid
 *  and 2-unit strokes as the chain. */
export const WV_EXTLINK_PATHS = [
    "M14,3.5H20.5V10",
    "M20.5,3.5L11,13",
    "M18,14.5V19.5A1.5,1.5 0 0 1 16.5,21H4.5A1.5,1.5 0 0 1 3,19.5V7.5A1.5,1.5 0 0 1 4.5,6H9.5",
];

/** Has External Link's icon on the 16-px grid (micon140, 2026-12-21): the same box and arrow
 *  drawn for the 16 px every surface shows it at (the filter tiles, the External Links column's
 *  head, its count popup's head) -- in WV_EXTLINK_PATHS's order: the arrow's head, its shaft,
 *  the box (x 1..13, y 3..15, its corners rounded 1 px, open at the top right). Lines 1 px on
 *  half-pixel centres, the shaft 1.4 px as the heads' corner arrows (WV_HEAD_ARROW); the
 *  24-unit glyph at 16 px put each line at 1.33 px, between pixels (design skill §2.3). */
export const WV_EXTLINK_PATHS_16 = [
    "M9.5,1.5H14.5V6.5",
    "M14.5,1.5L7.5,8.5",
    "M12.5,9.5V13.5A1,1 0 0 1 11.5,14.5H2.5A1,1 0 0 1 1.5,13.5V4.5A1,1 0 0 1 2.5,3.5H6.5",
];
const WV_EXTLINK_WIDTHS_16 = ["1", "1.4", "1"];
function ext16Parts(paint: string): WvGlyphPart[] {
    return WV_EXTLINK_PATHS_16.map((d, i) => ({ tag: "path", attrs: { d, stroke: paint, fill: "none", "stroke-linecap": "butt", "stroke-linejoin": "miter", "stroke-width": WV_EXTLINK_WIDTHS_16[i] } }));
}

export function wvExternalLinkGlyphEl(doc: any, opts?: { cls?: string; paint?: string; size?: number }): any {
    const o = opts || {};
    const g16 = o.size === WV_GRID_16;
    const attrs: any = { viewBox: g16 ? WV_HEAD_VIEWBOX : WV_LINK_VIEWBOX, "aria-hidden": "true", fill: "none" };
    if (o.cls) attrs.class = o.cls;
    if (o.size) { attrs.width = o.size; attrs.height = o.size; }
    const svg = wvSvgEl(doc, "svg", attrs);
    if (g16) return partsEl(doc, svg, ext16Parts(o.paint || "currentColor"));
    const g = wvSvgEl(doc, "g", Object.assign({ stroke: o.paint || "currentColor", "stroke-width": "2" }, LINE), svg);
    for (const d of WV_EXTLINK_PATHS) wvSvgEl(doc, "path", { d, fill: "none" }, g);
    return svg;
}

/** The same as an SVG data: URI (the External Links column's header). */
export function wvExternalLinkGlyphUri(paint: string, size: number): string {
    if (size === WV_GRID_16) return "data:image/svg+xml," + encodeURIComponent(svgMarkup(size, WV_HEAD_VIEWBOX, partsMarkup(ext16Parts(paint))));
    const line = Object.keys(LINE).map(k => " " + k + '="' + (LINE as any)[k] + '"').join("");
    return "data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="' + size + '" height="' + size
        + '" viewBox="' + WV_LINK_VIEWBOX + '" fill="none" aria-hidden="true"><g stroke="' + paint + '" stroke-width="2"' + line + ">"
        + WV_EXTLINK_PATHS.map(d => '<path d="' + d + '" fill="none"/>').join("") + "</g></svg>");
}

/** The same glyph as SVG markup (for innerHTML in HTML documents -- the
 *  reader's; chrome XML documents sanitise SVG out of innerHTML, use the
 *  element builder there). At 16 px, the 16-px grid (link16Parts). */
export function wvLinkGlyphMarkup(paint: string, size: number, backlink?: WvLinkGlyphArrow): string {
    const p16 = size === WV_GRID_16 ? link16Parts(paint, backlink) : null;
    return svgMarkup(size, p16 ? WV_HEAD_VIEWBOX : WV_LINK_VIEWBOX, partsMarkup(p16 || parts(paint, backlink)));
}

/** The glyph's drawn nodes alone, painted with `paint` (wvAmberHalfIconUri's `body`). */
export function wvLinkGlyphBody(paint: string, backlink?: WvLinkGlyphArrow): string {
    return partsMarkup(parts(paint, backlink));
}

/** The same glyph as an SVG data: URI (for <img>, column iconPath, CSS
 *  background, menu images). */
export function wvLinkGlyphUri(paint: string, size: number, backlink?: WvLinkGlyphArrow): string {
    return "data:image/svg+xml," + encodeURIComponent(wvLinkGlyphMarkup(paint, size, backlink));
}

/** The size every menu icon, filter tile, popup head and column head shows a glyph at: asked
 *  for at this size, a link glyph is drawn on the 16-px grid, not its 24-unit one scaled. */
const WV_GRID_16 = 16;

function svgMarkup(size: number, viewBox: string, body: string): string {
    return '<svg xmlns="http://www.w3.org/2000/svg" width="' + size + '" height="' + size
        + '" viewBox="' + viewBox + '" fill="none" aria-hidden="true">' + body + "</svg>";
}

function partsMarkup(list: WvGlyphPart[]): string {
    const attr = (o: any) => Object.keys(o).map(k => " " + k + '="' + o[k] + '"').join("");
    return list.map(p => "<" + p.tag + attr(p.attrs) + ">"
        + (p.kids || []).map(d => '<path d="' + d + '" fill="none"/>').join("") + "</" + p.tag + ">").join("");
}

function partsEl(doc: Document, svg: Element, list: WvGlyphPart[]): Element {
    for (const part of list) {
        const el = wvSvgEl(doc, part.tag, part.attrs, svg);
        for (const d of part.kids || []) wvSvgEl(doc, "path", { d, fill: "none" }, el);
    }
    return svg;
}

/** The paper glyph of the References and Cited by sections (MJT 2026-11-20, "Implement B
 *  for the references icons", of four pairs drawn beside the Refs plugin's own -- a page
 *  with a list, a page with an arrow in): a page with two lines of text, shrunk toward the
 *  top-left corner as the chain is, and the links glyphs' corner arrow -- OUT of it for
 *  References (what this paper cites), INTO it for Cited by (who cites it), as Item Links
 *  and Backlinks carry theirs. */
export const WV_PAPER_PATHS = ["M3,2H11.5L17,7.5V20H3Z", "M11.5,2V7.5H17", "M6.5,11.5H13.5", "M6.5,15.5H13.5"];

export function wvPaperGlyphUri(paint: string, size: number, arrow: "out" | "in"): string {
    return "data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="' + size + '" height="' + size
        + '" viewBox="' + WV_LINK_VIEWBOX + '" fill="none" aria-hidden="true">'
        + wvPaperGlyphBody(paint, arrow)
        + "</svg>");
}

/** The paper glyph's drawn nodes alone, painted with `paint` (wvAmberHalfIconUri's `body`). */
export function wvPaperGlyphBody(paint: string, arrow: "out" | "in"): string {
    const s = WV_BACKLINK_CHAIN_SCALE;
    const line = Object.keys(LINE).map(k => " " + k + '="' + (LINE as any)[k] + '"').join("");
    return '<g transform="scale(' + s + ')" stroke="' + paint + '" stroke-width="' + (+(2 / s).toFixed(3)) + '"' + line + ">"
        + WV_PAPER_PATHS.map(d => '<path d="' + d + '" fill="none"/>').join("") + "</g>"
        + '<path d="' + (arrow === "out" ? WV_OUTLINK_ARROW_PATH : WV_BACKLINK_ARROW_PATH) + '" stroke="' + paint + '" stroke-width="2"' + line + "/>";
}

/** The References and Cited by SIDE-NAVIGATION icons, drawn on a 20-px grid (MJT
 *  2026-12-20 13:24, "They look ugly. Can you improve?": the 24-unit paper glyph shrunk to
 *  20 px put every line at 1.67 px, between pixels; then 16:37, "Make the icon smaller so
 *  that the arrow is more clear to recognize", "Choose the size to optimize the
 *  sharpness"). A small page in the upper left (x 1..11, y 1..15, its corner folded), and
 *  the arrow apart from it in the lower right: OUT of the page for References, INTO it for
 *  Cited by. Every line 1 px wide on a half-pixel centre, so its edges fall on whole pixels
 *  at 100 %. Nothing crosses the amber cut at y 10 but the page's two sides: both text
 *  lines sit above it, the arrow below. viewBox 0 0 20 20, shown at 20 px (design §2.3). */
export const WV_PAPER_SIDE_VIEWBOX = "0 0 20 20";

/** The side-navigation icons' corner arrow (paper and chain alike): its head 1 px wide on
 *  half-pixel centres, its diagonal shaft 1.6 px (MJT 2026-12-20 21:29, "Increase a bit the
 *  thickness of the center part of the arrow": at 1 px the diagonal read as a thin staircase
 *  beside the head). The shaft stops 0.7 short of the head's corner, so its butt end stays
 *  inside the head's two strokes. */
export const WV_SIDE_ARROW = {
    out: { shaft: "M12.5,12.5L17.8,17.8", head: "M18.5,13.5V18.5H13.5" },
    in: { shaft: "M18.5,18.5L13.2,13.2", head: "M12.5,17.5V12.5H17.5" },
};
export const WV_SIDE_ARROW_SHAFT_WIDTH = 1.6;
function wvSideArrowBody(paint: string, arrow: "out" | "in"): string {
    const a = WV_SIDE_ARROW[arrow];
    const g = ' stroke="' + paint + '" fill="none" stroke-linecap="butt" stroke-linejoin="miter"';
    return '<path d="' + a.shaft + '"' + g + ' stroke-width="' + WV_SIDE_ARROW_SHAFT_WIDTH + '"/>'
        + '<path d="' + a.head + '"' + g + ' stroke-width="1"/>';
}

export function wvPaperSideBody(paint: string, arrow: "out" | "in"): string {
    // MJT 2026-12-20 16:37: "Make the icon smaller so that the arrow is more clear to recognize",
    // "Choose the size to optimize the sharpness": a smaller page (9 x 13 px, x 1.5..10.5,
    // y 1.5..14.5) with the arrow clear of it in the lower right, every line 1 px wide on a
    // half-pixel centre, so each edge falls on whole pixels at 100 % (the screen MJT reads at).
    const g = ' stroke="' + paint + '" stroke-width="1" fill="none" stroke-linejoin="miter"';
    const page = "M1.5,1.5H7.5L10.5,4.5V14.5H1.5Z";
    const fold = "M7.5,1.5V4.5H10.5";
    // MJT 2026-12-20 17:33, "Would a third line in orange work?": a third, shorter line just
    // under the amber cut (y 10.5), so the amber half carries text too.
    const text = "M3.5,6.5H7.5M3.5,8.5H8.5M3.5,10.5H6.5";
    return '<path d="' + page + '"' + g + '/>'
        + '<path d="' + fold + '"' + g + ' stroke-linecap="butt"/>'
        + '<path d="' + text + '"' + g + ' stroke-linecap="butt"/>'
        + wvSideArrowBody(paint, arrow);
}

/** The Item Links and Backlinks SIDE-NAVIGATION icons on the same 20-px grid as the paper
 *  ones (MJT 2026-12-20 17:30, "Could the chain icon also be made sharper?"): the 24-unit
 *  chain at 1.67-px lines blurred beside the redrawn pages. The chain (its two links,
 *  verbatim) scaled into the upper left (x ~1.5..12.5) with 1.25-px lines -- of 1, 1.25 and
 *  1.5 px rendered at 20 px, 1 px read faint and 1.5 px blurred -- and the paper icons'
 *  1-px arrow in the lower right: OUT for Item Links, INTO the chain for Backlinks. */
export function wvLinkSideBody(paint: string, arrow: "out" | "in"): string {
    const s = 0.573;
    return '<g transform="translate(0.12,0.12) scale(' + s + ')" stroke="' + paint + '" stroke-width="' + (+(1.25 / s).toFixed(3)) + '"'
        + ' fill="none" stroke-linecap="round" stroke-linejoin="round">'
        + WV_LINK_CHAIN_PATHS.map(d => '<path d="' + d + '" fill="none"/>').join("") + "</g>"
        + wvSideArrowBody(paint, arrow);
}

/** The item-pane section HEADERS' grid (hicon140): Zotero's own section heads draw 16-px
 *  artwork at 16 px (chrome/skin/default/zotero/itempane/16/*.svg: 1-px lines, edges on whole
 *  pixels, the whole 16 box used -- abstract.svg's frame spans x 0..16, y 2..14), so Weavero's
 *  heads are drawn on that grid too, as their side-navigation icons are on the 20-px one (design
 *  skill §2.3). Until then each head showed its 24-unit glyph at 16 px: 2-unit lines at 1.33 px,
 *  between pixels. Its lower half is amber as in the side navigation (constants.ts
 *  wvAmberHalfIconUri, cut at y 8; MJT 2026-12-24: "Why the icons in the item pane do not have the
 *  orange botom?"), one glyph under one cut: the paper's third line and every arrow lie below it,
 *  and only outlines cross it, with the target's 2-px dot, halved as in the side navigation. The menu
 *  and column glyphs on this same grid stay one colour. */
export const WV_HEAD_VIEWBOX = "0 0 16 16";

/** The headers' corner arrow, the side navigation's (WV_SIDE_ARROW) on the 16-px grid, in the
 *  square x 11..16, y 11..16, a pixel clear of the page (x 1..10, y 0..12; at x 10.5 Cited by's
 *  head touched the page's corner): its head 4-px legs, 1 px wide on half-pixel centres; its shaft
 *  1.4 px (MJT 2026-12-20 21:29, "Increase a bit the thickness of the center part of the arrow"),
 *  stopping short of the head's corner. */
export const WV_HEAD_ARROW = {
    out: { shaft: "M11.5,11.5L14.8,14.8", head: "M15.5,11.5V15.5H11.5" },
    in: { shaft: "M15.5,15.5L12.2,12.2", head: "M11.5,15.5V11.5H15.5" },
};
function headArrowParts(paint: string, arrow: "out" | "in"): WvGlyphPart[] {
    const a = WV_HEAD_ARROW[arrow];
    const g = { stroke: paint, fill: "none", "stroke-linecap": "butt", "stroke-linejoin": "miter" };
    return [{ tag: "path", attrs: Object.assign({ d: a.shaft }, g, { "stroke-width": "1.4" }) },
        { tag: "path", attrs: Object.assign({ d: a.head }, g, { "stroke-width": "1" }) }];
}
function wvHeadArrowBody(paint: string, arrow: "out" | "in"): string {
    return partsMarkup(headArrowParts(paint, arrow));
}

/** The References / Cited by HEADER glyph: wvPaperSideBody on the 16-px grid -- the page
 *  (x 1..10, y 0..12, its corner folded) with three text lines, and the arrow apart from it in
 *  the lower right, OUT for References, INTO the page for Cited by. Every line 1 px wide on a
 *  half-pixel centre. */
export function wvPaperHeadBody(paint: string, arrow: "out" | "in"): string {
    const g = ' stroke="' + paint + '" stroke-width="1" fill="none"';
    return '<path d="M1.5,0.5H6.5L9.5,3.5V11.5H1.5Z"' + g + ' stroke-linejoin="miter"/>'
        + '<path d="M6.5,0.5V3.5H9.5"' + g + ' stroke-linecap="butt"/>'
        + '<path d="M3.5,5.5H7.5M3.5,7.5H7.5M3.5,9.5H6.5"' + g + ' stroke-linecap="butt"/>'
        + wvHeadArrowBody(paint, arrow);
}

/** The Item Links / Backlinks HEADER glyph: wvLinkSideBody on the 16-px grid -- the chain (its
 *  two links, verbatim) scaled into the upper left with WV_HEAD_CHAIN_WIDTH-px lines, and the
 *  paper headers' arrow: OUT for Item Links, INTO the chain for Backlinks. */
export const WV_HEAD_CHAIN = { scale: 0.5, shift: 0, width: 1.25 };
export function wvLinkHeadBody(paint: string, arrow: "out" | "in"): string {
    return partsMarkup(link16Parts(paint, arrow === "out" ? "out" : true) || []);
}

/** The Connections glyph (drawing B1), of the menu entry Show Connections and of the item pane's section (MJT 2026-12-27
 *  17:28): this paper, a filled dot, joined to four others, open circles in the corners -- on the 16-px grid of menus and
 *  headers, and on the side navigation's 20-px one, a pixel from its edges. The circles are the same 4 pixels in both, their
 *  edges on whole ones: larger at 20 px, one showed through a locked section's padlock. */
function connBody(paint: string, box: number, dot: number, ring: number, at: number): string {
    const m = box / 2, far = box - at, d = +((ring + 0.5) * Math.SQRT1_2).toFixed(2);
    const g = ' stroke="' + paint + '" stroke-width="1" fill="none"';
    const corners: Array<[number, number]> = [[at, at], [far, at], [at, far], [far, far]];
    return '<path d="' + corners.map(([x, y]) => "M" + m + "," + m + "L" + (x < m ? x + d : x - d) + "," + (y < m ? y + d : y - d)).join("") + '"' + g + "/>"
        + corners.map(([x, y]) => '<circle cx="' + x + '" cy="' + y + '" r="' + ring + '"' + g + "/>").join("")
        + '<circle cx="' + m + '" cy="' + m + '" r="' + dot + '" fill="' + paint + '"/>';
}
export function wvConnHeadBody(paint: string): string { return connBody(paint, 16, 2.5, 1.5, 2); }
export function wvConnSideBody(paint: string): string { return connBody(paint, 20, 3, 1.5, 3); }

/** Zotero's eye (chrome/skin/default/zotero/16/universal/view.svg), its path verbatim: Watch for Citations in the item menu. */
export function wvEyeBody(paint: string): string {
    return '<path fill-rule="evenodd" clip-rule="evenodd" d="M8.00003 12C5.20911 12 2.79758 10.3664 1.67338 8C2.79758 5.6336 5.20911 4 8.00003 4C10.7909 4 13.2025 5.6336 14.3267 8C13.2025 10.3664 10.7909 12 8.00003 12ZM8.00003 3C11.3574 3 14.2317 5.06817 15.4185 8C14.2317 10.9318 11.3574 13 8.00003 13C4.64265 13 1.76832 10.9318 0.581543 8C1.76832 5.06817 4.64265 3 8.00003 3ZM10 8C10 9.10457 9.10457 10 8 10C6.89543 10 6 9.10457 6 8C6 6.89543 6.89543 6 8 6C9.10457 6 10 6.89543 10 8ZM11 8C11 9.65685 9.65685 11 8 11C6.34315 11 5 9.65685 5 8C5 6.34315 6.34315 5 8 5C9.65685 5 11 6.34315 11 8Z" fill="' + paint + '"/>';
}

/** Weavero's own icon (src/icons/icon.svg) for a surface of 16 or 20 px: Weavero's box in the reader's Appearance popup
 *  (reader-looks.ts); it was the item pane's one section's before (MJT 2026-12-25 18:37). The logo's own paths, its lines set in the shown size's
 *  pixels: the needle a little fuller, or its tip and eye fade; the thread kept clear of the eye. Of twelve drawn in
 *  Gecko at both sizes; without the thread, or with a straight needle, it read as a crossed-out link. */
const WV_LOGO_NEEDLE = "M0,0c4.92,3.42,8.62,8.25,12.97,12.33.79.71,2.39,2.54,3.42,2.9.47.24.93.48,1.49.61l-2.05,2.05c-.31-1.03-.77-1.99-1.44-2.78,0,0-2.08-2.14-2.08-2.14C8.25,8.62,3.42,4.92,0,0h0Z";
const WV_LOGO_THREAD = "M12.63,18.34c1.04,3.94,1.89,5.05,2.54,5.03,1.39-.03,1.95-5.04,3.34-5.04,1.4,0,2.04,5.08,3.15,5.04.46-.02,1.08-.91,1.71-5.04";
export function wvLogoUri(size: 16 | 20, ink: string, blue: string): string {
    const w = (px: number) => +(px * 24 / size).toFixed(3), line = Object.keys(LINE).map((k) => " " + k + '="' + (LINE as Record<string, string>)[k] + '"').join("");
    const needle = (paint: string, more: number) => '<path d="' + WV_LOGO_NEEDLE + '" fill="' + paint + '" stroke="' + paint + '" stroke-width="' + more + '"/>'
        + '<ellipse cx="18.52" cy="18.52" rx="1.5" ry="2.78" transform="translate(-7.67 18.52) rotate(-45)" fill="' + (paint === "#000" ? paint : "none") + '" stroke="' + paint + '" stroke-width="' + (1 + more) + '"/>';
    return "data:image/svg+xml," + encodeURIComponent(svgMarkup(size, WV_LINK_VIEWBOX,
        '<mask id="wvlogo" maskUnits="userSpaceOnUse" x="0" y="0" width="24" height="24"><rect width="24" height="24" fill="#fff"/>' + needle("#000", 0.6 + w(0.8)) + "</mask>"
        + '<g stroke="' + ink + '"' + line + ' stroke-width="' + w(1.3) + '">' + WV_LINK_CHAIN_PATHS.map((d) => '<path d="' + d + '"/>').join("") + "</g>"
        + '<path d="' + WV_LOGO_THREAD + '" stroke="' + ink + '"' + line + ' stroke-width="' + w(0.9) + '" mask="url(#wvlogo)"/>'
        + needle(blue, 0.6)));
}

/** The PLAIN chain on the 16-px grid (micon140): the copy-link menu entries, the reader's link
 *  bookmarks, the annotation context menu's link entry. Its two links scaled by 0.75 about the
 *  box's centre (translate 8 - 12 x 0.75 = -1), lines 1.25 px: the chain reaches the box's edges,
 *  as Zotero's own 16-px chain (16/universal/related.svg) spans its width. Of four drawn in
 *  Gecko at 16 px (scale 0.67, 0.7 and 0.75, lines 1 and 1.25 px), the sharpest rings. */
export const WV_MENU_CHAIN = { scale: 0.75, shift: -1, width: 1.25 };

/** The copy-link menu entries' icon ("Copy zotero://select Link",
 *  "Copy zotero://open Link", "Copy Collection Link", "Copy Link to This Page", ...): stroked in
 *  `context-fill`, which Zotero's menu CSS paints like its own menu icons
 *  (scss/components/_menu.scss: `menupopup :is(image, .menu-icon)` exposes
 *  fill, `--fill-secondary`). They carried the Weavero logo until
 *  2026-10-23 (MJT: "Ok" to the links icon). Mixed "Copy As" submenus keep
 *  the logo as the plugin's mark. Drawn on the 16-px grid since micon140 (WV_MENU_CHAIN). */
export const WV_LINK_MENU_ICON = wvLinkGlyphUri("context-fill", 16);
