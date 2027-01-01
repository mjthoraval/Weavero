// Module: what the pages of Weavero's own tabs give up while another tab is shown.
//
// Zotero keeps the content of every tab laid out in #tabs-deck and only hides it. Gecko lays the WHOLE window out before each style read that
// follows a change, as long as one element of the document is a size container, shown or not (nsPresContext::UpdateContainerQueryStyles, the
// same in Firefox 140 and 153): with Researchers open behind a reader, every row of Zotero's Info section cost a layout of its own, 1.5 s and
// more at a tab switch (2026-12-30). So a page that is not on screen has no container; `content-visibility` would not do, the elements still
// count. In a split view the pages that are not in it have no box at all (tab-split.ts).
//
// A new page with a container gets its attribute here. Guard: test/page-containers.spec.js.

/** The attributes of those pages, on the tab's content. */
const PAGES = ["data-wv-people", "data-wv-libover"];

export const WV_AWAY_CSS = `#tabs-deck:not([wv-tsplit]) > :is(${PAGES.map((a) => "[" + a + "]").join(", ")}):not(.deck-selected) * { container-type: normal !important; }
`;
