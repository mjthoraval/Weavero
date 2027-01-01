// The mark of a person who has a page in Researchers: the blue person before an author, in the library's Info section
// (modules/people-cmark.ts) and in the researcher page's item pane (modules/people-ipform.ts), one drawing for both
// (MJT 2026-12-25 18:56, of the item pane's names in blue text: "This blue is difficult to read. Why not the same
// identification mark as in the item pane of the library tab?").

import { wvHtmlEl } from "./dom";
import { wvStr } from "./l10n";
import { WvPpRecord, wvPpDisplayName } from "./people-record";

/** The same person, FILLED and drawn to the full box, for the Info section's author mark (16 px, people-cmark.ts),
 *  all blue, and, its lower half amber, for the Researchers tab's icon and File's entry (16 px) and the
 *  collections-toolbar button (20 px, the size of Zotero's toolbar icons). MJT
 *  2026-11-27, on the thin outline at 9 x 12 px: "Not enough visible. Can it be
 *  larger? Or filled maybe?" -> "Larger and filled"; then, of the Info mark left
 *  in outline: "You forgot to fix this one".
 *  Every edge on a whole pixel, each size on its own grid (MJT 2026-12-30 23:13): at 16 px the head is y 1-7 and the
 *  body y 9-15, x 2-14; at 20 px y 2-10 and y 11-18, x 2-18. The middle, where an icon of Weavero's in Zotero's menus
 *  turns amber (constants.ts wvAmberHalfIconUri), falls between the head and the body in both. */
export function wvPpSolidBody(paint: string, size: 16 | 20 = 16): string {
    return '<g fill="' + paint + '">' + (size === 20
        ? '<circle cx="10" cy="6" r="4"/><path d="M2 18C2 13.9 5.4 11 10 11C14.6 11 18 13.9 18 18Z"/>'
        : '<circle cx="8" cy="4" r="3"/><path d="M2 15C2 11.2 4.6 9 8 9C11.4 9 14 11.2 14 15Z"/>') + "</g>";
}
export const WV_PP_ICON_SOLID = "data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 16 16">'
    + wvPpSolidBody("context-fill") + "</svg>").replace(/\(/g, "%28").replace(/\)/g, "%29");

export const WV_PP_MARK = "wv-pp-cmark";

/** The mark's look for the marks `sel` finds; where it stands is each place's own. */
export const wvPpMarkCSS = (sel: string) => `
${sel} {
  box-sizing: content-box; width: 16px; height: 16px; padding: 1px; border-radius: 4px;
  background: url("${WV_PP_ICON_SOLID}") center / 16px 16px no-repeat; -moz-context-properties: fill; fill: var(--accent-blue, #1a73e8); cursor: pointer;
}
${sel}:hover { background-color: var(--fill-quinary, rgba(127,127,127,.15)); }
${sel}[data-wv-match="initials"] { opacity: 0.5; }
`;

/** The mark of `rec`: a new one, or `mark` brought up to date. `match`: how the author's name is theirs; an initials-only
 *  match is lighter and its tooltip says "maybe". */
export function wvPpMark(doc: Document, rec: WvPpRecord, match: "exact" | "initials", mark?: Element | null): Element {
    const m: Element = mark || wvHtmlEl(doc, "span", WV_PP_MARK);
    m.setAttribute("role", "button");
    m.setAttribute("data-wv-person", rec.id);
    m.setAttribute("data-wv-match", match);
    m.setAttribute("title", wvStr(match === "exact" ? "weavero-people-cmark-tip" : "weavero-people-cmark-tip-maybe", { name: wvPpDisplayName(rec) }));
    return m;
}
