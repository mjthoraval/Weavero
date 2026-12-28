// The library pane's look for a paper's PDF (modules/refs.ts _wvRefsLibProbe) is kept a few seconds, and nothing draws the
// section again by itself: which looks are out of date when a PDF was read, added, moved or removed (refspane357, 2026-12-27:
// a PDF added to the paper in view, then opened, left References hidden, or saying "no PDF", until another paper was selected
// or Cited By's pass had read the PDF, 90 s later at the earliest). Pure: no Zotero here.

/** One look, by the id of the item it was for: the PDFs it saw (`atts`), what it answered, and whether it is being made
 *  (`busy`: again perhaps, `atts` and the answer are then the last ones). */
export interface WvRefsLook { busy?: boolean; atts?: readonly number[]; att?: number; kind?: string }

const saw = (look: WvRefsLook, id: number): boolean => !!look.atts && look.atts.includes(id);

/** The items whose look PDF `att` of `parent` (0: none) concerns, now that a list of it was written. `read`: a reader read it;
 *  a look that answered with its structure already has that list. */
export function wvLooksOfPdf(looks: ReadonlyMap<number, WvRefsLook>, att: number, parent: number, read?: boolean): number[] {
    const out: number[] = [];
    for (const [item, look] of looks) {
        if (item !== att && !(parent && item === parent) && !saw(look, att)) continue;
        if (read && look.att === att && look.kind === "sdt") continue;
        out.push(item);
    }
    return out;
}

/** The items whose look no longer knows the item's PDFs. `now`: each changed PDF and the item it hangs on (0: none), or null when
 *  it is in the trash or gone -- then of any kind, nothing says any more what it was. A PDF saved with no such change (Zotero
 *  notes the page last read) is no reason to look again; a look being made may have read the item before any of them. */
export function wvLooksMoved(looks: ReadonlyMap<number, WvRefsLook>, now: ReadonlyMap<number, number | null>): number[] {
    const out = new Set<number>();
    if (!looks.size) return [];
    for (const [att, parent] of now) {
        const look = parent ? looks.get(parent) : undefined;
        if (parent && look && !saw(look, att)) out.add(parent);
    }
    for (const [item, look] of looks) {
        if (look.busy && now.size) out.add(item);
        else if (look.atts && look.atts.some((a) => { const p = now.get(a); return p !== undefined && p !== item && a !== item; })) out.add(item);
    }
    return Array.from(out);
}

interface ItemNow { deleted?: boolean; parentItemID?: number | false | null; isPDFAttachment(): boolean }

/** `now` of wvLooksMoved for the changed items `ids`, each asked of `get`; one that cannot be asked is left out alone. */
export function wvPdfsNow(ids: readonly unknown[], get: (id: number) => ItemNow | false | null | undefined): Map<number, number | null> {
    const now = new Map<number, number | null>();
    for (const raw of ids) {
        const id = Number(raw);
        try {
            const it = get(id);
            if (!it || it.deleted) now.set(id, null);
            else if (it.isPDFAttachment()) now.set(id, it.parentItemID || 0);
        } catch (e) {}   // ignored: an item not loaded, nothing is known of it
    }
    return now;
}
