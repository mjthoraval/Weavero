// The mark of a person who has a page in Researchers: the blue person before an author, in the library's Info section
// (modules/people-cmark.ts) and in the researcher page's item pane (modules/people-ipform.ts), one drawing for both
// (MJT 2026-12-25 18:56, of the item pane's names in blue text: "This blue is difficult to read. Why not the same
// identification mark as in the item pane of the library tab?").

import { wvHtmlEl } from "./dom";
import { wvStr } from "./l10n";
import { WvPpRecord, wvPpDisplayName } from "./people-record";

/** The same person, FILLED and drawn to the full box, for the Researchers tab's
 *  icon and the Info section's author mark (16 px, people-cmark.ts) and the
 *  collections-toolbar button (20 px, the size of Zotero's toolbar icons). MJT
 *  2026-11-27, on the thin outline at 9 x 12 px: "Not enough visible. Can it be
 *  larger? Or filled maybe?" -> "Larger and filled"; then, of the Info mark left
 *  in outline: "You forgot to fix this one". */
function wvPpSolid(size: 16 | 20): string {
    const s = size === 20
        ? '<circle cx="10" cy="6" r="3.75"/><path d="M2.5 18.5C2.5 13.8 5.9 11 10 11C14.1 11 17.5 13.8 17.5 18.5Z"/>'
        : '<circle cx="8" cy="4.75" r="3"/><path d="M1.5 15.5C1.5 11.4 4.4 8.9 8 8.9C11.6 8.9 14.5 11.4 14.5 15.5Z"/>';
    return "data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="' + size + '" height="' + size
        + '" viewBox="0 0 ' + size + ' ' + size + '"><g fill="context-fill">' + s + '</g></svg>')
        .replace(/\(/g, "%28").replace(/\)/g, "%29");
}
export const WV_PP_ICON_SOLID = wvPpSolid(16);
export const WV_PP_ICON_SOLID20 = wvPpSolid(20);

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
