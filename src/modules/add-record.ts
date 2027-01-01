// The saving of a record looked up and not yet saved, for Add, with Zotero's own item saver (addsure149, 2026-12-26). No item is
// built by hand. Why not the lookup's own save: what a printed DOI gives is compared with its reference first; and that save makes
// Zotero's list select each new paper, in whatever tab is in front, and draw its whole pane (the window held 0.15 to 0.29 s for
// each paper of a batch, more than half of it for that). The lookup takes no "do not select" (translate.js, Web's
// _prepareTranslation); the saver does. Guard: test/add-missing.spec.js.

import { wvClearTimeout, wvTimeout } from "../lib/timers";
import type { WvAtTarget } from "../lib/add-target";
import type { WvRecord } from "../lib/record-fit";
import type { WvAmItem } from "./add-missing";

declare const Zotero: {
    Translate: { ItemSaver: { new (o: object): { saveItems(items: object[], progress: () => void, there?: (json: object[], items: WvAmItem[]) => void): Promise<WvAmItem[]> }; ATTACHMENT_MODE_IGNORE: number; ATTACHMENT_MODE_DOWNLOAD: number } };
    Attachments: { importFromURL(o: object): Promise<unknown> };
    Items: { exists(id: number): boolean };
    Libraries: { get(id: number): { filesEditable: boolean } | false };
    MIME: { isWebPageType(type: string): boolean };
    Prefs: { get(k: string): unknown };
    logError(e: unknown): void;
};

interface Att { url?: string; title?: string; mimeType?: string; document?: unknown; snapshot?: boolean }

/** What the record names is waited for this long after the paper is in: a move to another library, and the search of another file, wait
 *  behind it. */
const FILES_MS = 120000;
const files = new WeakMap<WvAmItem, Promise<void>>(), all = new WeakMap<WvAmItem, Promise<void>>();
/** The end of Zotero's download of the file `item`'s record named (arXiv's PDF), well or not, or of the wait for it; null: none under way. */
export const wvAmFileOf = (item: WvAmItem): Promise<void> | null => files.get(item) ?? null;
/** The same of all its record named: the file, then the copy of its web page. */
export const wvAmFilesOf = (item: WvAmItem): Promise<void> | null => all.get(item) ?? null;

/** `record` saved in `t` as Zotero saves what it looks up: its tags automatic, the files and links it names with it (arXiv's
 *  PDF), selected nowhere. Given back as soon as the paper is in the library: its files go on, and one that does not come keeps nobody
 *  waiting for long. The copy of its web page comes last and apart: Zotero's never ends when the page is refused with an empty answer (Zotero
 *  10 and 11, 2026-12-31; a refusal with a page of its own ends at once), and its saver, which makes it before it ends, never ended either: the popup went on saying "Saving to" (addpaper374;
 *  guard: test/add-crossref.spec.js). Open-access files are looked for afterwards (add-missing.ts _wvAmPdfStep). */
export async function wvAmSaveRecord(record: WvRecord, t: WvAtTarget, most = FILES_MS): Promise<WvAmItem[]> {
    const S = Zotero.Translate.ItemSaver, saveOptions = { skipSelect: true };
    const named = ((record.attachments || []) as Att[]).filter((a) => a && a.url && !a.document);
    const isPage = (a: Att) => a.snapshot !== false && Zotero.MIME.isWebPageType(String(a.mimeType || ""));
    // As the saver: none in a group that keeps no files.
    const lib = Zotero.Libraries.get(t.libraryID), pages = Zotero.Prefs.get("automaticSnapshots") && lib && lib.filesEditable ? named.filter(isPage) : [];
    const attachments = named.filter((a) => !isPage(a));
    // Links alone are kept in "ignore" too; "download" would also look for an open-access file, now.
    const mode = attachments.some((a) => a.snapshot !== false) ? S.ATTACHMENT_MODE_DOWNLOAD : S.ATTACHMENT_MODE_IGNORE;
    const saver = new S({ libraryID: t.libraryID, collections: t.collectionID != null ? [t.collectionID] : false, attachmentMode: mode, forceTagType: 1, saveOptions });
    const notes = ((record.notes || []) as Array<string | object>).filter((n) => n).map((n) => (typeof n === "string" ? { note: n } : n));
    const json = [JSON.parse(JSON.stringify({ ...record, notes, attachments })) as WvRecord];
    // Its links are saved after the paper too, and at once: the whole of it.
    if (mode !== S.ATTACHMENT_MODE_DOWNLOAD && !pages.length) return await saver.saveItems(json, () => {});
    let there: WvAmItem[] = [], late = false, ok = (_items: WvAmItem[]) => {}, begin = () => {}, stop = () => {};
    const first = new Promise<WvAmItem[]>((r) => { ok = r; });
    const saved: Promise<WvAmItem[]> = saver.saveItems(json, () => {}, (_json, items) => {
        there = items;
        begin();
        for (const it of items) { files.set(it, fileEnd); all.set(it, end); }
        ok(items);
    });
    // From the paper's arrival, never before it: an end that is over already when it is kept would be found again and again (_wvAmPdfStep).
    const limit = new Promise<void>((r) => { begin = () => { const timer = wvTimeout(() => { late = true; r(); }, most); stop = () => { wvClearTimeout(timer); }; }; });
    // A failure once the paper is in is its file's alone.
    const fileEnd: Promise<void> = Promise.race([limit, saved.then(() => {}, (e: unknown) => { if (there.length) Zotero.logError(e); })]).then(() => { for (const it of there) files.delete(it); });
    const copy = async () => {
        for (const it of there) for (const a of pages) {
            // Too late, or gone meanwhile (moved to another library: a new item there).
            if (late || !Zotero.Items.exists(it.id)) return;
            try { await Zotero.Attachments.importFromURL({ libraryID: t.libraryID, url: a.url, parentItemID: it.id, title: a.title, contentType: a.mimeType, saveOptions }); }
            catch (e) { Zotero.logError(e); }
        }
    };
    const end: Promise<void> = Promise.race([limit, fileEnd.then(copy)]).then(() => { stop(); for (const it of there) all.delete(it); });
    return await (mode === S.ATTACHMENT_MODE_DOWNLOAD ? Promise.race([first, saved]) : saved);
}
