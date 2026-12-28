// The saving of a record looked up and not yet saved, for Add, with Zotero's own item saver (addsure149, 2026-12-26). No item is
// built by hand. Why not the lookup's own save: what a printed DOI gives is compared with its reference first; and that save makes
// Zotero's list select each new paper, in whatever tab is in front, and draw its whole pane (the window held 0.15 to 0.29 s for
// each paper of a batch, more than half of it for that). The lookup takes no "do not select" (translate.js, Web's
// _prepareTranslation); the saver does. Guard: test/add-missing.spec.js.

import type { WvAtTarget } from "../lib/add-target";
import type { WvRecord } from "../lib/record-fit";
import type { WvAmItem } from "./add-missing";

declare const Zotero: { Translate: { ItemSaver: { new (o: object): { saveItems(items: object[], progress: () => void): Promise<WvAmItem[]> }; ATTACHMENT_MODE_IGNORE: number; ATTACHMENT_MODE_DOWNLOAD: number } } };

interface Att { url?: string; document?: unknown; snapshot?: boolean }

/** `record` saved in `t` as Zotero saves what it looks up: its tags automatic, the files and links it names with it (arXiv's
 *  PDF), selected nowhere. Open-access files are looked for afterwards (add-missing.ts _wvAmPdfStep). */
export async function wvAmSaveRecord(record: WvRecord, t: WvAtTarget): Promise<WvAmItem[]> {
    const S = Zotero.Translate.ItemSaver;
    const files = ((record.attachments || []) as Att[]).filter((a) => a && a.url && !a.document);
    // Links alone are kept in "ignore" too; "download" would also look for an open-access file, now.
    const mode = files.some((a) => a.snapshot !== false) ? S.ATTACHMENT_MODE_DOWNLOAD : S.ATTACHMENT_MODE_IGNORE;
    const saver = new S({ libraryID: t.libraryID, collections: t.collectionID != null ? [t.collectionID] : false, attachmentMode: mode, forceTagType: 1, saveOptions: { skipSelect: true } });
    const notes = ((record.notes || []) as Array<string | object>).filter((n) => n).map((n) => (typeof n === "string" ? { note: n } : n));
    return await saver.saveItems([JSON.parse(JSON.stringify({ ...record, notes, attachments: files })) as WvRecord], () => {});
}
