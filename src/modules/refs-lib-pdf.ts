// Module: which of an item's PDFs gives the library pane its References, among those Zotero has read
// (they have a structure cache, `.zotero-sdt-cache`; refs.ts _wvRefsLibProbe).
//
// The first one -- but one whose text cannot be read (signs for letters, a scan) must not hide the list
// of another PDF of the item (twopdf360, 2026-12-30): it is passed over, and is the answer again only
// when no other has a list, so that the section says that the text cannot be read. Once one is
// passed over, only a list with entries ends the search: a supplement without references is no better
// an answer. The same for one whose cache can no longer be used (a page rotated or deleted since Zotero read
// it, a new format) and no list of its full text is known: only another PDF's list is shown instead of it
// (twopdf361, 2026-12-30). An item with one PDF is never read here. A structure is read once for each writing of its
// cache; a list found by the way is kept by its reader (_wvRefsCachedEntries), for the section's own use.

declare const Zotero: { Attachments: { getStorageDirectory(att: unknown): { path: string } } };
declare const PathUtils: { join(...parts: string[]): string };
declare const IOUtils: { stat(path: string): Promise<{ size?: number; lastModified?: number }> };

const KEEP = 200;
/** A cache that could not be used is tried again after this long, as the section does (refs.ts REFS_FAILED_RETRY_MS). */
const RETRY_MS = 30000;
type Said = "list" | "empty" | "unread" | "unusable";
/** Per PDF: the writing of its cache that was read, what came of it, and when. */
const verdicts: Map<number, { stamp: string; said: Said; at: number }> = new Map();

/** What was read of PDF `id` is forgotten (refs.ts _wvRefsForget: its file changed, its cache perhaps not). */
export function wvRefsPdfForget(id: number) { verdicts.delete(id); }

/** `att`'s structure cache as "size:date", null without one. */
async function cacheStamp(att: { id: number }): Promise<string | null> {
    try {
        const st = await IOUtils.stat(PathUtils.join(Zotero.Attachments.getStorageDirectory(att).path, ".zotero-sdt-cache"));
        return st.size + ":" + st.lastModified;
    }
    catch (e) { return null; }   // none: a PDF never opened
}

/** What a PDF's list says of it: null is no answer. */
function saidOf<L extends { length: number }>(l: L | null, noText: (l: L) => boolean): Said {
    return !l ? "unusable" : l.length ? "list" : noText(l) ? "unread" : "empty";
}

/** Of `pdfs`, in their order: `found`, the one with a structure cache whose list is to be shown (0: none), and
 *  `passed`, those before it whose text cannot be read; without a `found`, `broken` is the first whose cache cannot be
 *  used (0: none, or one of `passed` comes before it): the answer when no other PDF has a list. `read` gives a PDF's list from its cache, `stored` the
 *  one of its full text, asked when the cache cannot be used; `noText` says of an empty one that the text cannot be read. */
export async function wvRefsCachedPdf<L extends { length: number }>(pdfs: ReadonlyArray<{ id: number }>, read: (id: number) => Promise<L | null>,
    stored: (id: number) => Promise<L | null>, noText: (l: L) => boolean): Promise<{ found: number; passed: number[]; broken: number }> {
    const passed: number[] = [];
    let broken = 0;
    for (const a of pdfs) {
        const stamp = await cacheStamp(a);
        if (stamp === null) continue;
        if (pdfs.length === 1) return { found: a.id, passed, broken };
        let v = verdicts.get(a.id);
        if (!v || v.stamp !== stamp || (v.said === "unusable" && Date.now() - v.at >= RETRY_MS)) {
            v = { stamp, said: saidOf(await read(a.id), noText), at: Date.now() };
            verdicts.delete(a.id); verdicts.set(a.id, v);
            for (const old of verdicts.keys()) { if (verdicts.size <= KEEP) break; verdicts.delete(old); }
        }
        const said = v.said === "unusable" ? saidOf(await stored(a.id), noText) : v.said;
        if (said === "unread") passed.push(a.id);
        else if (said === "list" || (said === "empty" && !passed.length && !broken)) return { found: a.id, passed, broken: 0 };
        else if (said === "unusable" && !passed.length && !broken) broken = a.id;
    }
    return { found: 0, passed, broken };
}
