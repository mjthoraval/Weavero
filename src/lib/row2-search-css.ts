// Layout D's row 2, its search end: the magnifier, the funnel ▾ right of it, at the row's end, shown in every
// state; the open field in the same one row, right before the magnifier. ONE copy of the rules for the two states of
// the toolbar (MJT 2026-12-07 ~17:4x on citetab.11: "When hiding the bookmarks toolbar, it is fine to move the
// bookmarks button to the left, but the funnel and search icons should be consistent with the new design in row 1"):
// left-tabs.ts LT_CSS with row 1 shown, bm-layout-v125.ts with the toolbar hidden (bm-layouts.ts
// `data-wv-bm-tb-hidden`). The left-hand buttons keep their own order in each state: only the search end is shared.
//
// Why each rule (from LT_CSS, where they were written; design skill 3.1): Zotero's spacer hidden, never moved -- the
// magnifier's auto start margin takes the room; the funnel right of the magnifier (MJT 2026-12-05: "The Weavero
// design puts the funnel on the right side of the search icon"), shown in every state; the OPEN search stays in the
// one row (MJT on 1.3.0-tablock.2, 2026-12-06: the field took the row's start and the funnel wrapped to a line of its
// own): constants.ts's older rules give the open field a line of its own (wrap, height auto, the field 100% wide,
// 6-px insets) and these undo them -- no wrap, Zotero's 41 px, [field][magnifier][funnel ▾], the field up to Zotero's
// 180 px and giving way first (min-width 0).
//
// Guard: test/left-pane-toolbar-hide.spec.js (shown vs hidden, two windows), test/left-tabs-rows.spec.js.

const Z_COLL_MAG = "#zotero-tb-collections-search, .zotero-tb-collections-search";

/** The rules for the columns `col` (a selector of `#zotero-collections-pane`); `funCol`, the columns whose funnel
 *  they show (default `col`: the Tabs layout's Bookmarks view and the Feeds view keep theirs out, LT_CSS). */
export function wvRow2SearchCss(col: string, funCol?: string): string {
    const fc = funCol || col;
    return `
${col} #zotero-collections-toolbar > spacer:not(#wv-none) { display: none !important; }
${col} #zotero-collections-toolbar > div:has(> :is(${Z_COLL_MAG})):not(#wv-none),
${col} #zotero-collections-toolbar :is(${Z_COLL_MAG}):not(#wv-none) {
    order: 6 !important; margin-inline-start: auto !important; }
${fc} #zotero-collections-toolbar > toolbarbutton.wv-cf-tb-button.wv-cf-tb-button:not(#wv-none) {
    display: flex !important; order: 7 !important; margin-top: 0 !important; margin-inline-start: 0 !important; }
${col} > [id^="zotero-toolbar-collection-tree"]:has(#zotero-collections-search.visible):not(#wv-none) {
    height: 41px !important; min-height: 41px !important; max-height: 41px !important; }
${col} #zotero-collections-toolbar:has(#zotero-collections-search.visible):not(#wv-none) {
    flex-wrap: nowrap !important; height: auto !important; padding-top: 0 !important; padding-bottom: 0 !important; }
${col} #zotero-collections-toolbar:has(#zotero-collections-search.visible) #zotero-collections-search.visible:not(#wv-none) {
    order: 5 !important; flex: 0 1 180px !important; width: auto !important; min-width: 0 !important; max-width: 180px !important;
    margin-top: 0 !important; margin-bottom: 0 !important; margin-inline-start: auto !important; }
${col} #zotero-collections-toolbar:has(#zotero-collections-search.visible) :is(${Z_COLL_MAG}):not(#wv-none) {
    margin-inline-start: 0 !important; }
`;
}
