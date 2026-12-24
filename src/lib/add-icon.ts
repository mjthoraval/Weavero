// The "Add to <target>" icon (refmulti140, MJT 2026-12-20 21:32: "The library icon should get a +
// similar to other add icons"): the target's own tree icon with Zotero's "add" mark.
//
// Zotero's pattern is 16/universal/new-collection.svg (read in the upstream mirror, 2026-12-20):
// folder.svg cut by the disk of radius 4.5 at (11.5, 11.5), a 1-px ring between radii 3.5 and 4.5
// on that circle, and a "+" inside it. So:
//   - a collection target: new-collection.svg itself (its path copied below for inline use);
//   - a library target (My Library and every group: Zotero.Library.prototype.treeViewImage is
//     16/universal/library.svg for both, xpcom/data/library.js; group.js does not override it):
//     library.svg drawn the same way -- cut by the same disk, the same ring and plus.
// One colour, `context-fill` (the menus) or the button's `currentColor` (the rows' inline SVG,
// class "wv-fill"), so both themes follow as Zotero's own icons do. Drawn for 16 px, Zotero's
// own coordinates: the plus's arms on whole pixels as Zotero's.

/** Zotero's 16/universal/library.svg path. */
const LIBRARY_D = "M16 15V16H1V15H16ZM15 14H2V13H3V5H2V3L8.5 0L15 3V5H14V13H15V14ZM3 4H14V3.64L8.5 1.1L3 3.64V4ZM5 5H4V13H5V5ZM7 5H6V13H7V5ZM9 5H8V13H9V5ZM11 5H10V13H11V5ZM13 5H12V13H13V5Z";
/** Zotero's 16/universal/new-collection.svg path (the folder already cut, its ring and plus). */
const NEW_COLLECTION_D = "M13 2H8L7.276 0.553C7.107 0.214 6.761 0 6.382 0H3.618C3.239 0 2.893 0.214 2.724 0.553L2 2H1C0.448 2 0 2.448 0 3V5V11C0 11.552 0.448 12 1 12H7.02746C7.27619 14.25 9.18372 16 11.5 16C13.9853 16 16 13.9853 16 11.5C16 9.93979 15.206 8.56504 14 7.75777V5V3C14 2.448 13.552 2 13 2ZM13 7.25606V5H1V11H7.02746C7.27619 8.75002 9.18372 7 11.5 7C12.026 7 12.5308 7.09023 13 7.25606ZM1 4V3H2C2.379 3 2.725 2.786 2.894 2.447L3.618 1H6.382L7.106 2.447C7.275 2.786 7.621 3 8 3H13V4H1ZM15 11.5C15 13.433 13.433 15 11.5 15C9.567 15 8 13.433 8 11.5C8 9.567 9.567 8 11.5 8C13.433 8 15 9.567 15 11.5ZM12 11H14V12H12V14H11V12H9V11H11V9H12V11Z";
/** The disk new-collection.svg cuts away, as a clip that keeps what is OUTSIDE it (even-odd). */
const CUT_D = "M0 0H16V16H0Z M11.5 7A4.5 4.5 0 1 0 11.5 16A4.5 4.5 0 1 0 11.5 7Z";
/** The ring, radii 3.5 to 4.5, and the plus: new-collection.svg's own. */
const RING_D = "M16 11.5A4.5 4.5 0 1 1 7 11.5A4.5 4.5 0 1 1 16 11.5Z M15 11.5A3.5 3.5 0 1 0 8 11.5A3.5 3.5 0 1 0 15 11.5Z";
const PLUS_D = "M12 11H14V12H12V14H11V12H9V11H11V9H12V11Z";

export type WvAddIconKind = "library" | "collection";

/** Zotero's own file for a collection target (the menus show it as Zotero does). */
export const WV_NEW_COLLECTION_URL = "chrome://zotero/skin/16/universal/new-collection.svg";

/** The icon's shapes as [tag, attrs, children] for `wvSvgEl`, `fill` the paint of every shape
 *  ("context-fill" for an image, "" for an inline SVG whose shapes take the "wv-fill" class),
 *  `clipId` the clip's id -- unique in its document when the SVG is inline. */
export function wvAddIconShapes(kind: WvAddIconKind, clipId: string, fill: string): Array<[string, Record<string, string>, Array<[string, Record<string, string>]>?]> {
    const paint = (a: Record<string, string>): Record<string, string> => (fill ? Object.assign({ fill }, a) : Object.assign({ class: "wv-fill" }, a));
    if (kind === "collection") return [["path", paint({ "fill-rule": "evenodd", "clip-rule": "evenodd", d: NEW_COLLECTION_D })]];
    return [
        ["clipPath", { id: clipId }, [["path", { "clip-rule": "evenodd", d: CUT_D }]]],
        ["path", paint({ "clip-path": "url(#" + clipId + ")", d: LIBRARY_D })],
        ["path", paint({ "fill-rule": "evenodd", d: RING_D })],
        ["path", paint({ d: PLUS_D })],
    ];
}

/** The icon as an SVG file's text (16 x 16, `context-fill`). */
export function wvAddIconSvg(kind: WvAddIconKind): string {
    const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
    const el = (tag: string, attrs: Record<string, string>, kids?: Array<[string, Record<string, string>]>): string =>
        "<" + tag + Object.keys(attrs).map((k) => " " + k + '="' + esc(attrs[k]) + '"').join("") + (kids && kids.length ? ">" + kids.map(([t, a]) => el(t, a)).join("") + "</" + tag + ">" : "/>");
    const body = wvAddIconShapes(kind, "c", "context-fill").map(([t, a, k]) => el(t, a, k)).join("");
    return '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 16 16">' + body + "</svg>";
}

/** The icon for a menu entry or an image: Zotero's new-collection.svg for a collection, the
 *  library's drawn as a data: URI (no external reference inside it). */
export function wvAddIconUrl(kind: WvAddIconKind): string {
    if (kind === "collection") return WV_NEW_COLLECTION_URL;
    return "data:image/svg+xml," + encodeURIComponent(wvAddIconSvg("library"));
}
