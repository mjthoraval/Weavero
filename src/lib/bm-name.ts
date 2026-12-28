// Which name a bookmark of a collection or a saved search shows: the target's live one, or the one stored. Used by
// modules/bookmarks.ts _bmShownLabel. Guard: test/unit/bm-name.unit.ts.

export interface WvBmNamed { renamed?: boolean; originalLabel?: string; label?: string; created?: string }

/** The day after 0.14.6, the first version whose rename says so in the bookmark (`renamed`, `originalLabel`). */
const MARKED_SINCE = "2026-06-26";

/** Whether the user may have renamed `bm` without a trace of it: made before that, and no mark. Its stored name is then
 *  shown, as until 1.4.0-beta.3: it may be the user's, and nothing tells it from a collection renamed since. */
export function wvBmNameUnsure(bm: WvBmNamed): boolean {
    return bm.renamed == null && bm.originalLabel == null && !!bm.created && bm.created < MARKED_SINCE;
}
