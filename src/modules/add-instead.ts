// Module: "Add the Preprint Instead" (add-missing.ts _wvAmInstead), its end: which of the two papers stays. The one the first Add
// saved goes to the trash once the other is there, never before, and never a paper that was in the library already. The other can
// come at a later try (Try Again, Add Anyway), and the popup can stay open while the first is read: it goes only if the user has not
// used it, else both stay and the popup says so. Guards: test/unit/add-instead.unit.ts, test/published-versions.spec.js.

import type { WvAmItem, WvAmJob } from "./add-missing";

/** What the end needs of the Add: whether Weavero is off by now, the popup drawn again, a paper no longer watched for a copy. */
export interface WvAmEndHow { gone(): boolean; draw(): void; unwatch(itemID: number): void }

/** What is on `it` beside its own fields: its notes, its files but the PDF Weavero found for it (which may come late), and the
 *  annotations in all its files. */
function onIt(x: Zotero.Item, pdf?: WvAmItem | null): [unknown[], number[], unknown[]] {
    const files = x.getAttachments(true);
    const marks = files.flatMap((id) => { const f = Zotero.Items.get(id) as unknown as Zotero.Item; return f.isFileAttachment() ? f.getAnnotations(true).map((a) => (a as { id?: number }).id ?? a) : []; });
    return [x.getNotes(true), files.filter((id) => !pdf || id !== pdf.id), marks];
}

/** What the user has made of `it`: its last change, collections and tags, and what is on it. "" when it cannot be read, or when
 *  something is on it that this Add did not put there: a note, another file, an annotation. */
function usedOf(it: WvAmItem, pdf?: WvAmItem | null): string {
    try {
        const x = it as unknown as Zotero.Item;
        return onIt(x, pdf).some((l) => l.length) ? "" : JSON.stringify([x.dateModified, x.getCollections(), x.getTags()]);
    }
    catch (e) { Zotero.logError(e as Error); return ""; }
}

/** After a try of `next`, which takes the place of another Add (`instead`). */
export async function wvAmInsteadEnd(next: WvAmJob, how: WvAmEndHow): Promise<void> {
    const by = next.instead, was = !!next.kept;
    if (!by) return;
    try {
        const job = by.job;
        await job.ran;
        for (let c; c !== job.chain;) { c = job.chain; await c; }
        // The one it saved, also when a change of place met another copy (`saved`).
        const mine = job.state === "saved" ? job.item : job.saved;
        // `next` found that very paper: there is no other.
        if (!mine || mine.deleted || mine === next.item || how.gone()) return;
        next.kept = true;
        if (next.state !== "saved" && next.state !== "duplicate") { if (by.was === undefined) by.was = usedOf(mine, job.pdfItem); return; }
        next.instead = undefined;
        // At the first try its place and tags are the popup's own, so only what is on it counts.
        const now = usedOf(mine, job.pdfItem);
        if (!now || (by.was !== undefined && by.was !== now)) return;
        how.unwatch(mine.id);
        mine.deleted = true;
        await mine.saveTx();
        next.kept = false;
    }
    catch (e) { Zotero.logError(e as Error); }
    finally { if (!!next.kept !== was && !how.gone()) how.draw(); }
}
